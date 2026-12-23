$ErrorActionPreference = "Stop"

$project = "I:\LiveSocial-New"
$tokenDir = "I:\LiveKit-Token-API"
$livekitDir = "I:\LiveKit-Server"
$logs = Join-Path $project "server-logs"

New-Item -ItemType Directory -Force -Path $logs | Out-Null

function IsRunning([int]$port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

function Launch($name, $file, $arguments, $workingDir) {
    $safeName = $name -replace '\s+', '-'

    Start-Process -FilePath $file `
        -ArgumentList $arguments `
        -WorkingDirectory $workingDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput "$logs\$safeName.log" `
        -RedirectStandardError "$logs\$safeName-error.log"

    Write-Host "STARTING: $name"
}

Write-Host "`n=== LIVE SOCIAL SERVER STARTUP ===`n"

# 1. Supabase
if (IsRunning 54321) {
    Write-Host "RUNNING: Supabase"
} else {
    Launch "Supabase" $env:ComSpec `
        "/c npx.cmd supabase start" $project
}

# 2. LiveKit Media
if ((IsRunning 7880) -and (IsRunning 7881)) {
    Write-Host "RUNNING: LiveKit Media"
} else {
    $key = ""
    $secret = ""

    Get-Content "$tokenDir\.env" | ForEach-Object {
        if ($_ -match '^\s*LIVEKIT_API_KEY=(.*)$') {
            $key = $matches[1].Trim().Trim('"', "'")
        }
        if ($_ -match '^\s*LIVEKIT_API_SECRET=(.*)$') {
            $secret = $matches[1].Trim().Trim('"', "'")
        }
    }

    if (-not $key -or -not $secret) {
        throw "LiveKit credentials missing from Token API .env"
    }

    $env:LIVEKIT_KEYS = "${key}: ${secret}"

    Launch "LiveKit-Media" `
        "$livekitDir\livekit-server.exe" `
        "--config livekit-tcp-test.yaml" `
        $livekitDir
}

# 3. Token API + LIVEXA Firebase Push
if (IsRunning 8788) {
    Write-Host "RUNNING: LiveKit Token API"
} else {
    $firebaseCredentials = Join-Path $env:LOCALAPPDATA "LIVEXA-Secrets\firebase-service-account.json"

    if (-not (Test-Path $firebaseCredentials -PathType Leaf)) {
        throw "LIVEXA Firebase credentials file missing."
    }

    $env:GOOGLE_APPLICATION_CREDENTIALS = $firebaseCredentials
    $env:LIVEXA_PUSH_VERIFICATION_ENABLED = "true"
    $env:LIVEXA_PUSH_WORKER_ENABLED = "true"

    Launch "Token-API" "node.exe" `
        "--env-file=.env server.cjs" $tokenDir

    Write-Host "ENABLED: LIVEXA Firebase Push"
}

Write-Host "`nStartup commands completed."
Write-Host "Existing servers were left untouched."
Write-Host "Logs: $logs"
