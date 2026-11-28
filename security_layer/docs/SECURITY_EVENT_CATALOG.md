# Suggested eGaming event catalog

| Event type | When to emit | Suggested severity |
|---|---|---|
| auth.login_failed | Invalid user/password or rejected auth | medium |
| auth.login_success | Successful privileged/admin login | low |
| auth.token_invalid | Invalid/expired token | medium |
| agent.registered | Approved agent enrollment | low |
| agent.unknown | Unknown agent sends telemetry | high |
| agent.command_dispatch | Server sends a control command | medium |
| admin.privileged_action | Admin changes PC/account/wallet state | medium |
| db.auth_failure | Database authentication rejected | high |
| runtime.suspicious_process | Sensor detects suspicious process | high |
| security.policy_violation | Access control / policy failure | high |

Never include passwords, raw access tokens, session cookies, payment data, or full command payloads.
Use pseudonymous IDs where possible and define a retention policy for event attributes.
