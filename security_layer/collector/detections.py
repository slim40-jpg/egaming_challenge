"""Small deterministic detections for the lab. These are examples, not a replacement for a SIEM."""
from collections import defaultdict, deque
from datetime import datetime, timezone, timedelta

class DetectionEngine:
    def __init__(self):
        self.failed_logins = defaultdict(deque)
        self.seen_agents = set()

    def evaluate(self, event):
        now = datetime.now(timezone.utc)
        incidents = []
        etype = event["event_type"]
        attrs = event["attributes"]
        src = event["source"]

        if etype == "auth.login_failed":
            key = str(attrs.get("remote_ip", "unknown"))
            q = self.failed_logins[key]
            q.append(now)
            while q and q[0] < now - timedelta(minutes=5):
                q.popleft()
            if len(q) >= 5:
                incidents.append({
                    "rule_id": "SEC-AUTH-001",
                    "severity": "high",
                    "title": "Repeated login failures",
                    "description": f"At least five failed logins from {key} within five minutes.",
                    "source": src
                })

        if etype == "agent.registered":
            agent_id = str(attrs.get("agent_id", ""))
            if agent_id:
                self.seen_agents.add(agent_id)

        if etype == "agent.unknown":
            incidents.append({
                "rule_id": "SEC-AGENT-001",
                "severity": "high",
                "title": "Unknown gaming agent",
                "description": "An agent attempted to communicate without being recognized by the server.",
                "source": src
            })

        if etype in {"admin.privileged_action", "agent.command_dispatch"}:
            incidents.append({
                "rule_id": "SEC-AUDIT-001",
                "severity": "medium",
                "title": "Privileged operation observed",
                "description": f"Sensitive operation event observed: {etype}. Review actor and authorization.",
                "source": src
            })

        if etype in {"runtime.suspicious_process", "db.auth_failure", "security.policy_violation"}:
            incidents.append({
                "rule_id": "SEC-GENERIC-001",
                "severity": event["severity"] if event["severity"] in {"high", "critical"} else "high",
                "title": "Security-sensitive event",
                "description": event["message"],
                "source": src
            })

        return incidents
