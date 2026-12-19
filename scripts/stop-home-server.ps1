$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

if (Get-Command tailscale -ErrorAction SilentlyContinue) {
  tailscale funnel --https=443 http://127.0.0.1:7860 off
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "Funnel was not active or could not be disabled."
  }
}

Push-Location $root
try {
  docker compose --env-file .env.home -f compose.home.yaml down
  if ($LASTEXITCODE -ne 0) {
    throw "The home server could not be stopped."
  }
  Write-Host "Versetone is stopped. Its local Redis data volume was preserved."
} finally {
  Pop-Location
}
