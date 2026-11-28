# Incident response playbook

## 1. Triage

1. Open Grafana and inspect event/incident rates.
2. Query recent incidents:
   ```powershell
   $headers = @{ Authorization = "Bearer <COLLECTOR_API_TOKEN>" }
   Invoke-RestMethod http://127.0.0.1:8088/v1/incidents -Headers $headers
   ```
3. Record incident ID, timestamp, source, rule ID, severity, and related gaming-house/agent identifier.
4. Preserve relevant application and OS logs before restarting containers.

## 2. Initial playbooks

### SEC-AUTH-001 — repeated login failures
- Check whether the source IP belongs to a test client, venue network, or unknown origin.
- Correlate with application authentication logs and reverse-proxy logs.
- Review rate limiting, MFA, and account lockout policy.
- Do not automatically ban an IP based only on this lab rule; NAT can cause false positives.

### SEC-AGENT-001 — unknown gaming agent
- Verify the agent ID against the server-side inventory.
- Check enrollment state and certificate/token validity.
- Compare the agent's PC identity and venue assignment.
- Do not accept commands from an unregistered agent.

### SEC-AUDIT-001 — privileged operation
- Verify the actor, authorization decision, target PC, and approved maintenance/change ticket.
- Preserve the audit record.
- Escalate unexpected actions to the platform administrator.

## 3. Containment principles

This lab does not execute disruptive containment. For production, implement a separate authenticated control plane with:
- explicit human approval,
- per-action authorization,
- immutable audit trail,
- expiry/rollback,
- least-privilege credentials,
- tested recovery procedure.

Never kill arbitrary processes or disable a gaming PC solely because one detection fired.
