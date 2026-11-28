import unittest
from detections import DetectionEngine

class DetectionTests(unittest.TestCase):
    def test_unknown_agent_creates_high_incident(self):
        engine = DetectionEngine()
        event = {
            "source": "local-server",
            "event_type": "agent.unknown",
            "severity": "high",
            "message": "unknown agent",
            "attributes": {"agent_id": "lab-agent-unknown"}
        }
        incidents = engine.evaluate(event)
        self.assertEqual(incidents[0]["rule_id"], "SEC-AGENT-001")
        self.assertEqual(incidents[0]["severity"], "high")

    def test_privileged_action_creates_audit_incident(self):
        engine = DetectionEngine()
        event = {
            "source": "cloud-server",
            "event_type": "admin.privileged_action",
            "severity": "medium",
            "message": "admin changed status",
            "attributes": {"actor_id": "lab-admin"}
        }
        incidents = engine.evaluate(event)
        self.assertEqual(incidents[0]["rule_id"], "SEC-AUDIT-001")

    def test_failed_logins_threshold(self):
        engine = DetectionEngine()
        event = {
            "source": "cloud-server",
            "event_type": "auth.login_failed",
            "severity": "medium",
            "message": "login rejected",
            "attributes": {"remote_ip": "192.0.2.55"}
        }
        all_incidents = []
        for _ in range(5):
            all_incidents.extend(engine.evaluate(event))
        self.assertTrue(any(i["rule_id"] == "SEC-AUTH-001" for i in all_incidents))

if __name__ == "__main__":
    unittest.main()
