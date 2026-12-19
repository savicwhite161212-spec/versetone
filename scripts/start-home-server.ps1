param(
  [switch]$EnablePublicAccess
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $root ".env.home"
$examplePath = Join-Path $root ".env.home.example"

function New-SecureHex([int]$byteCount) {
  $bytes = New-Object byte[] $byteCount
  $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $generator.GetBytes($bytes)
  } finally {
    $generator.Dispose()
  }
  return ([BitConverter]::ToString($bytes) -replace "-", "").ToLowerInvariant()
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Docker Desktop is required. Install and start Docker Desktop, then retry."
}
docker compose version *> $null
if ($LASTEXITCODE -ne 0) {
  throw "Docker Compose v2 is required."
}

if ($EnablePublicAccess -and -not (Get-Command tailscale -ErrorAction SilentlyContinue)) {
  throw "Tailscale is required for public access. Install it and sign in first."
}

if (-not (Test-Path -LiteralPath $envPath)) {
  Copy-Item -LiteralPath $examplePath -Destination $envPath
  $contents = Get-Content -LiteralPath $envPath -Raw
  $contents = [regex]::Replace(
    $contents,
    "(?m)^SESSION_SECRET=.*$",
    "SESSION_SECRET=$(New-SecureHex 32)"
  )
  $contents = [regex]::Replace(
    $contents,
    "(?m)^REDIS_PASSWORD=.*$",
    "REDIS_PASSWORD=$(New-SecureHex 32)"
  )
  [System.IO.File]::WriteAllText(
    $envPath,
    $contents,
    [System.Text.UTF8Encoding]::new($false)
  )
  Write-Host "Created .env.home with private session and database credentials."
}

Push-Location $root
try {
  docker compose --env-file .env.home -f compose.home.yaml up -d --build
  if ($LASTEXITCODE -ne 0) {
    throw "The home server failed to start. Check Docker Desktop and .env.home."
  }

  $health = Invoke-RestMethod -Uri "http://127.0.0.1:7860/api/health" -TimeoutSec 20
  if (-not $health.ok) {
    throw "The home server started but its health check did not pass."
  }
  Write-Host "Versetone home server is running at http://127.0.0.1:7860."

  if ($EnablePublicAccess) {
    $statusText = tailscale status --json
    if ($LASTEXITCODE -ne 0) {
      throw "Tailscale is not connected. Sign in, then retry."
    }
    $status = $statusText | ConvertFrom-Json
    $dnsName = ([string]$status.Self.DNSName).TrimEnd(".")
    if (-not $dnsName.EndsWith(".ts.net")) {
      throw "Tailscale did not provide a stable HTTPS hostname for this device."
    }

    tailscale funnel --bg http://127.0.0.1:7860
    if ($LASTEXITCODE -ne 0) {
      throw "Tailscale Funnel could not expose the home server. Enable Funnel for this device in Tailscale."
    }
    $backendUrl = "https://$dnsName"
    Write-Host "Public API endpoint: $backendUrl"
    Write-Host "Set VERSETONE_HOME_SERVER_URL to this URL in Vercel Production, then redeploy."
    Write-Host "Keep this PC and the server running; the Vercel website domain will not change."
  }
} finally {
  Pop-Location
}
