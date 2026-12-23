param(
    [Parameter(Mandatory=$true)]
    [string]$PlanFile
)

$ErrorActionPreference = "Stop"

$root = (Get-Location).Path
$planPath = Join-Path $root $PlanFile

if (-not (Test-Path $planPath)) {
    throw "AUTOCHANGE STOPPED: Plan file not found: $PlanFile"
}

$plan = Get-Content $planPath -Raw | ConvertFrom-Json

if (-not $plan.edits -or $plan.edits.Count -eq 0) {
    throw "AUTOCHANGE STOPPED: No edits defined."
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupRoot = Join-Path $root ".autobackups\$timestamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

$changedFiles = @()

foreach ($edit in $plan.edits) {

    $relativePath = [string]$edit.path
    $path = Join-Path $root $relativePath

    if (-not (Test-Path $path)) {
        throw "AUTOCHANGE STOPPED: File not found: $relativePath"
    }

    $content = [System.IO.File]::ReadAllText((Resolve-Path $path).Path)
    $find = [string]$edit.find
    $replace = [string]$edit.replace

    $count = ([regex]::Matches(
        $content,
        [regex]::Escape($find)
    )).Count

    if ($count -eq 0) {
        throw "AUTOCHANGE STOPPED: No exact match in $relativePath"
    }

    if ($count -gt 1) {
        throw "AUTOCHANGE STOPPED: $count matches in $relativePath. Refusing to guess."
    }

    $backupPath = Join-Path $backupRoot $relativePath
    $backupDir = Split-Path $backupPath -Parent
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

    Copy-Item $path $backupPath -Force

    $newContent = $content.Replace($find, $replace)

    [System.IO.File]::WriteAllText(
        (Resolve-Path $path).Path,
        $newContent,
        (New-Object System.Text.UTF8Encoding($false))
    )

    $verify = [System.IO.File]::ReadAllText((Resolve-Path $path).Path)

    if (-not $verify.Contains($replace)) {
        throw "AUTOCHANGE ERROR: Verification failed in $relativePath"
    }

    $changedFiles += $relativePath
}

Write-Host ""
Write-Host "====================================" -ForegroundColor Cyan
Write-Host " LIV SOCIAL AUTOCHANGE COMPLETE" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "Files changed : $($changedFiles.Count)"
Write-Host "Backup        : $backupRoot"
Write-Host ""

foreach ($file in $changedFiles) {
    Write-Host "  ✓ $file" -ForegroundColor Green
}

Write-Host ""
Write-Host "Verification   : PASSED" -ForegroundColor Green
