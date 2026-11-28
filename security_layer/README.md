# eGaming SecOps Lab

A sidecar SecOps stack for the eGaming platform (Flask cloud/local servers, PostgreSQL, Windows C++ agents).

## What is included

- `collector/`: Flask security-event collector with bearer-token authentication, validation, PostgreSQL persistence, basic detections, and Prometheus metrics.
- `integrations/flask/`: helper to emit security events from an existing Flask service.
- `integrations/cpp/`: Windows C++ WinHTTP example that posts an agent event.
- `prometheus/` and `grafana/`: metrics scraping and a provisioned starter dashboard.
- `trivy/`: PowerShell image/filesystem scanning scripts.
- `falco/`: starter Falco rules (run only on a supported Linux runtime).
- `suricata/`: starter Suricata local rules (requires a supported packet-capture interface).
- `tests/`: safe local tests for detections and collector authentication.
- `docs/`: integration and incident-response notes.

## Architecture

Existing eGaming services -> HTTPS/internal network -> SecOps collector -> PostgreSQL
                                                     |-> Prometheus -> Grafana
                                                     |-> detection records / alerts

Wazuh is a separate optional SIEM stage. The official single-node Docker stack has an 8 GB RAM minimum; on an 8 GB Windows laptop, do not run it simultaneously with this stack and your application. See `docs/WAZUH_OPTIONAL.md`.

## Safety and scope

This is a local defensive lab. The response engine records incidents and prints/logs alerts; it does NOT automatically disable PCs, kill processes, change firewall rules, or block player accounts. Any disruptive response should require human approval and a separate, audited control-plane integration.

Do not expose the collector, Grafana, PostgreSQL, or monitoring ports directly to the public Internet. The Compose ports bind to `127.0.0.1`.

## Requirements

- Windows 11 + Docker Desktop using Linux containers / WSL2
- Docker Compose v2 (`docker compose version`)
- Python 3.11+ only if running tests locally (Docker handles the service runtime)
- 2 GB free disk space initially

## Step 1 — Configure secrets

In PowerShell, from this folder:

```powershell
Copy-Item .env.example .env
notepad .env
```

Change `COLLECTOR_API_TOKEN` and `POSTGRES_PASSWORD` to long random values. For a quick local random token:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

Use the output as `COLLECTOR_API_TOKEN`. Do not commit `.env`.

## Step 2 — Start the core stack

```powershell
docker compose up -d --build
docker compose ps
docker compose logs -f collector
```

Open:
- Collector health: http://127.0.0.1:8088/health
- Prometheus: http://127.0.0.1:9090
- Grafana: http://127.0.0.1:3000 (credentials from `.env`)

## Step 3 — Send a test security event

```powershell
$token = (Get-Content .env | Where-Object { $_ -match '^COLLECTOR_API_TOKEN=' }) -replace '^COLLECTOR_API_TOKEN=', ''
$body = @{
  source = "local-server"
  event_type = "auth.login_failed"
  severity = "medium"
  message = "Controlled test: invalid login"
  attributes = @{ username = "lab-user"; remote_ip = "192.0.2.10" }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method Post `
  -Uri "http://127.0.0.1:8088/v1/events" `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType "application/json" -Body $body
```

Expected: JSON response with `accepted: true`. The collector persists the event and evaluates detections.

## Step 4 — Run safe detection tests

```powershell
docker compose exec collector python -m unittest discover -s tests -v
```

Or from the project root with Python installed:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r collector/requirements-dev.txt
$env:PYTHONPATH = "collector"
python -m unittest discover -s tests -v
```

## Step 5 — Scan your application image with Trivy

Build your existing eGaming image first, then:

```powershell
.\trivy\scan-image.ps1 -ImageRef "egaming-local:latest"
```

Scan source files:

```powershell
.\trivy\scan-fs.ps1 -TargetPath ".."
```

The scripts fail on HIGH/CRITICAL findings by default. Use the report to fix vulnerable base images and dependencies; do not blindly suppress findings.

## Step 6 — Integrate your Flask servers

See `integrations/flask/README.md`. Add the helper to both `server.py` and `cloud_server.py` and emit events for:
- login success/failure
- invalid/expired JWT
- agent registration / unknown agent
- privileged admin actions
- command dispatch
- database connection failures

Your existing architecture remains unchanged: agents discover the local server over UDP, send telemetry to it, and receive commands from the server. The helper only emits a security event; it does not change telemetry or command flow.

## Step 7 — Integrate the C++ Windows agent

See `integrations/cpp/README.md`. The sample uses WinHTTP and posts an authenticated JSON event. Adapt it to your existing agent lifecycle; do not send passwords, JWTs, API keys, or full command contents as event attributes.

## Step 8 — Optional sensors

- Falco rules: `falco/`. Run on a supported Linux host/runtime. Docker Desktop's WSL2 backend does not guarantee that a Falco container can observe the host kernel or all container syscalls.
- Suricata rules: `suricata/`. Configure packet capture on a supported Linux interface. A Docker bridge capture on Windows Desktop is not automatically equivalent to physical-interface visibility.
- Wazuh: follow `docs/WAZUH_OPTIONAL.md`. Treat it as a separate stage because of RAM usage.

## Useful commands

```powershell
docker compose logs -f collector
docker compose logs --tail 100 postgres
docker compose down
docker compose down -v   # DELETES lab database data; use only when you intend to reset
```

## Event contract

`POST /v1/events`, `Authorization: Bearer <COLLECTOR_API_TOKEN>`

```json
{
  "source": "local-server",
  "event_type": "auth.login_failed",
  "severity": "medium",
  "message": "Login rejected",
  "attributes": {
    "username": "demo",
    "remote_ip": "192.0.2.10"
  }
}
```

Allowed severity values: `low`, `medium`, `high`, `critical`.
Never include secrets or sensitive personal data in `attributes`.
