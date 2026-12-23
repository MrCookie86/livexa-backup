param(
    [Parameter(Mandatory=$true)]
    [string]$Path,

    [Parameter(Mandatory=$true)]
    [string]$Find,

    [Parameter(Mandatory=$true)]
    [string]$Replace
)

$ErrorActionPreference = "Stop"

$fullPath = (Resolve-Path $Path).Path
$content = [System.IO.File]::ReadAllText($fullPath)

$matches = [regex]::Matches(
    $content,
    [regex]::Escape($Find)
)

$count = $matches.Count

if ($count -eq 0) {
    throw "SAFE-EDIT STOPPED: No exact match found. No changes made."
}

if ($count -gt 1) {
    throw "SAFE-EDIT STOPPED: Found $count matches. Refusing to guess. No changes made."
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$directory = Split-Path $fullPath -Parent
$fileName = Split-Path $fullPath -Leaf
$baseName = [System.IO.Path]::GetFileNameWithoutExtension($fileName)
$extension = [System.IO.Path]::GetExtension($fileName)

$backupPath = Join-Path $directory "$baseName.backup-$timestamp$extension"

Copy-Item $fullPath $backupPath -Force

$newContent = $content.Replace($Find, $Replace)

[System.IO.File]::WriteAllText(
    $fullPath,
    $newContent,
    (New-Object System.Text.UTF8Encoding($false))
)

$verifyContent = [System.IO.File]::ReadAllText($fullPath)

if (-not $verifyContent.Contains($Replace)) {
    throw "SAFE-EDIT ERROR: New code was not found after replacement."
}

Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host " SMART SAFE EDIT COMPLETE" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "File   : $fullPath"
Write-Host "Backup : $backupPath"
Write-Host "Match  : EXACTLY 1"
Write-Host "Verify : PASSED"
