param(
  [Parameter(Mandatory=$true)][string]$ImageRef,
  [string]$OutputDirectory = ".\reports"
)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
docker image inspect $ImageRef *> $null
if ($LASTEXITCODE -ne 0) { throw "Image not found locally: $ImageRef. Build it first." }

docker run --rm `
  -v /var/run/docker.sock:/var/run/docker.sock `
  -v trivy-cache:/root/.cache/ `
  -v "${PWD}\${OutputDirectory}:/reports" `
  aquasec/trivy:0.76.2 image `
  --scanners vuln,secret,misconfig `
  --severity HIGH,CRITICAL `
  --exit-code 1 `
  --format table `
  --output /reports/image-scan.txt `
  $ImageRef
if ($LASTEXITCODE -ne 0) {
  Write-Host "Trivy found HIGH/CRITICAL findings or the scan failed. Inspect $OutputDirectory\image-scan.txt"
  exit $LASTEXITCODE
}
