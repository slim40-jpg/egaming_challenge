import json
import logging
import os
import time
from functools import wraps

import psycopg
from flask import Flask, jsonify, request
from prometheus_client import Counter, generate_latest, CONTENT_TYPE_LATEST

from detections import DetectionEngine

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
log = logging.getLogger("secops-collector")

app = Flask(__name__)
engine = DetectionEngine()
EVENTS_TOTAL = Counter("secops_events_total", "Accepted security events", ["event_type", "severity"])
INCIDENTS_TOTAL = Counter("secops_incidents_total", "Incidents generated", ["rule_id", "severity"])
AUTH_FAILURES_TOTAL = Counter("secops_collector_auth_failures_total", "Rejected collector authentication attempts")

ALLOWED_SEVERITIES = {"low", "medium", "high", "critical"}
REQUIRED_FIELDS = {"source", "event_type", "severity", "message"}
MAX_BODY_BYTES = 16 * 1024

def db_connect():
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=5)

def initialize_db():
    with db_connect() as conn:
        with conn.cursor() as cur:
            cur.execute(open("schema.sql", encoding="utf-8").read())

def require_token(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        expected = os.getenv("COLLECTOR_API_TOKEN", "")
        supplied = request.headers.get("Authorization", "")
        if not expected or supplied != f"Bearer {expected}":
            AUTH_FAILURES_TOTAL.inc()
            return jsonify(error="unauthorized"), 401
        return fn(*args, **kwargs)
    return wrapper

def validate_event(data):
    if not isinstance(data, dict) or not REQUIRED_FIELDS.issubset(data):
        return None, "Required fields: source, event_type, severity, message"
    for key in ("source", "event_type", "severity", "message"):
        if not isinstance(data[key], str) or not data[key].strip():
            return None, f"{key} must be a non-empty string"
    if len(data["source"]) > 80 or len(data["event_type"]) > 100 or len(data["message"]) > 500:
        return None, "Field exceeds maximum length"
    if data["severity"] not in ALLOWED_SEVERITIES:
        return None, "severity must be low, medium, high, or critical"
    attrs = data.get("attributes", {})
    if not isinstance(attrs, dict):
        return None, "attributes must be a JSON object"
    if len(json.dumps(attrs)) > 8000:
        return None, "attributes too large"
    return {
        "source": data["source"].strip(),
        "event_type": data["event_type"].strip(),
        "severity": data["severity"],
        "message": data["message"].strip(),
        "attributes": attrs
    }, None

@app.get("/health")
def health():
    return jsonify(status="ok", service="egaming-secops-collector")

@app.get("/metrics")
def metrics():
    return generate_latest(), 200, {"Content-Type": CONTENT_TYPE_LATEST}

@app.post("/v1/events")
@require_token
def ingest_event():
    if request.content_length and request.content_length > MAX_BODY_BYTES:
        return jsonify(error="payload too large"), 413
    data, error = validate_event(request.get_json(silent=True))
    if error:
        return jsonify(error=error), 400

    incidents = engine.evaluate(data)
    try:
        with db_connect() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO security_events
                    (source,event_type,severity,message,attributes)
                    VALUES (%s,%s,%s,%s,%s::jsonb) RETURNING id""",
                    (data["source"], data["event_type"], data["severity"],
                     data["message"], json.dumps(data["attributes"]))
                )
                event_id = cur.fetchone()[0]
                incident_ids = []
                for inc in incidents:
                    cur.execute(
                        """INSERT INTO security_incidents
                        (rule_id,severity,title,description,source)
                        VALUES (%s,%s,%s,%s,%s) RETURNING id""",
                        (inc["rule_id"], inc["severity"], inc["title"],
                         inc["description"], inc["source"])
                    )
                    incident_ids.append(cur.fetchone()[0])
    except Exception:
        log.exception("Database write failed")
        return jsonify(error="event storage unavailable"), 503

    EVENTS_TOTAL.labels(data["event_type"], data["severity"]).inc()
    for inc in incidents:
        INCIDENTS_TOTAL.labels(inc["rule_id"], inc["severity"]).inc()
        log.warning("SECURITY INCIDENT %s: %s", inc["rule_id"], inc["title"])

    return jsonify(accepted=True, event_id=event_id, incidents=incident_ids), 202

@app.get("/v1/incidents")
@require_token
def list_incidents():
    try:
        with db_connect() as conn:
            rows = conn.execute(
                """SELECT id,created_at,rule_id,severity,title,description,source,status
                   FROM security_incidents ORDER BY created_at DESC LIMIT 100"""
            ).fetchall()
        return jsonify(incidents=[
            dict(id=r[0], created_at=r[1].isoformat(), rule_id=r[2], severity=r[3],
                 title=r[4], description=r[5], source=r[6], status=r[7]) for r in rows
        ])
    except Exception:
        log.exception("Incident query failed")
        return jsonify(error="incident store unavailable"), 503

@app.before_request
def request_size_guard():
    if request.content_length and request.content_length > MAX_BODY_BYTES:
        return jsonify(error="payload too large"), 413

# Initialize schema when DB becomes available.
for attempt in range(20):
    try:
        initialize_db()
        break
    except Exception as exc:
        log.warning("Waiting for database (%s/20): %s", attempt + 1, exc)
        time.sleep(2)
else:
    raise RuntimeError("Could not initialize database")
