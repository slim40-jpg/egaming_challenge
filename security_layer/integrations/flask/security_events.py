"""Drop-in event helper for the existing Flask cloud/local server."""
import os
import requests

SECOPS_URL = os.getenv("SECOPS_COLLECTOR_URL", "http://127.0.0.1:8088")
SECOPS_TOKEN = os.getenv("SECOPS_COLLECTOR_TOKEN", "")

def emit_security_event(source, event_type, severity, message, attributes=None):
    """Best-effort telemetry. Never let collector downtime break gameplay."""
    if not SECOPS_TOKEN:
        return False
    payload = {
        "source": source,
        "event_type": event_type,
        "severity": severity,
        "message": message[:500],
        "attributes": attributes or {}
    }
    try:
        response = requests.post(
            f"{SECOPS_URL}/v1/events",
            json=payload,
            headers={"Authorization": f"Bearer {SECOPS_TOKEN}"},
            timeout=2
        )
        return response.status_code == 202
    except requests.RequestException:
        # Log locally without exposing credentials or request headers.
        return False
