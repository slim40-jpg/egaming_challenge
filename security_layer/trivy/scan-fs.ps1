param(
  [string]$TargetPath = ".",
  [string]$OutputDirectory = ".\reports"
)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$absoluteTarget = (Resolve-Path $TargetPath).Path
docker run --rm `
  -v "${absoluteTarget}:/src:ro" `
  -v trivy-cache:/root/.cache/ `
  -v "${PWD}\${OutputDirectory}:/reports" `
  aquasec/trivy:0.76.2 fs `
  --scanners vuln,secret,misconfig `
  --severity HIGH,CRITICAL `
  --exit-code 1 `
  --format table `
  --output /reports/filesystem-scan.txt `
  /src
if ($LASTEXITCODE -ne 0) {
  Write-Host "Trivy found HIGH/CRITICAL findings or the scan failed. Inspect $OutputDirectory\filesystem-scan.txt"
  exit $LASTEXITCODE
}
