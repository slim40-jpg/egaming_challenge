# Flask integration

1. Copy `security_events.py` into the Python package used by `server.py` and/or `cloud_server.py`.
2. Install `requests` (see `requirements-addition.txt`).
3. Configure the environment variables in the Flask service:

```powershell
$env:SECOPS_COLLECTOR_URL = "http://127.0.0.1:8088"
$env:SECOPS_COLLECTOR_TOKEN = "<same token as COLLECTOR_API_TOKEN>"
```

If Flask itself runs in Docker Compose on the same Docker network, use
`http://collector:8088` instead of `127.0.0.1`.

Example at an authentication failure branch:

```python
from security_events import emit_security_event

emit_security_event(
    source="cloud-server",
    event_type="auth.login_failed",
    severity="medium",
    message="Authentication rejected",
    attributes={"remote_ip": request.remote_addr, "username": username}
)
```

Example when an unregistered gaming PC sends telemetry:

```python
emit_security_event(
    source="local-server",
    event_type="agent.unknown",
    severity="high",
    message="Telemetry received from an unregistered agent",
    attributes={"agent_id": received_agent_id, "remote_ip": request.remote_addr}
)
```

Example for a privileged admin action:

```python
emit_security_event(
    source="cloud-server",
    event_type="admin.privileged_action",
    severity="medium",
    message="Admin changed PC maintenance status",
    attributes={"actor_id": admin_id, "pc_id": pc_id, "action": "maintenance"}
)
```

Do not send passwords, authorization headers, JWTs, session cookies, API keys,
full SQL statements, or full command payloads. Do not log unnecessary player PII.
The helper is best-effort: it has a short timeout and does not block the game flow.
For production, send these events over TLS and use a separate token per service.
