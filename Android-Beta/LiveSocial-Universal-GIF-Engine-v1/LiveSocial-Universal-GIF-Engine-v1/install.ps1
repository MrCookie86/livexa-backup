param(
    [string]$ProjectRoot = 'I:\LiveSocial-New'
)
$ErrorActionPreference = 'Stop'

# This patch was built for the EXACT renderer uploaded by the user.
# Refuse to overwrite independently changed project code.
$expectedOldSha256 = 'B047383A10C6F5EEFAF5068C791868EF43B3F4430D80A76A242D29915775F5FF'
$renderer = Join-Path $ProjectRoot 'components\CinematicGiftEventRenderer-V7R3.tsx'
$src = Join-Path $PSScriptRoot 'components\CinematicGiftEventRenderer-V7R3.tsx'
$engine = Join-Path $ProjectRoot 'components\GiftGifEngine.tsx'
$layout = Join-Path $ProjectRoot 'components\GiftGifLayout.ts'
$validator = Join-Path $ProjectRoot 'tools\check-gift-gifs.cjs'

if (!(Test-Path -LiteralPath $renderer)) { throw "Project renderer missing: $renderer" }
if (!(Test-Path -LiteralPath (Join-Path $ProjectRoot 'package.json'))) { throw 'package.json missing' }
if (!(Test-Path -LiteralPath (Join-Path $ProjectRoot 'node_modules\expo-image'))) { throw 'expo-image dependency not installed' }
if (!(Test-Path -LiteralPath (Join-Path $ProjectRoot 'node_modules\expo-asset'))) { throw 'expo-asset dependency not installed' }
$actual = (Get-FileHash -LiteralPath $renderer -Algorithm SHA256).Hash
if ($actual -ne $expectedOldSha256) {
    throw "STOP: Your renderer has changed since upload. Expected $expectedOldSha256, found $actual. Nothing was modified."
}
foreach ($f in @($engine, $layout, $validator)) {
    if (Test-Path -LiteralPath $f) { throw "STOP: A patch file already exists: $f. No changes made." }
}
$backupRoot = Join-Path $ProjectRoot 'backups'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = Join-Path $backupRoot "GifEngine-v1-$stamp"
New-Item -ItemType Directory -Path $backup -Force | Out-Null
Copy-Item -LiteralPath $renderer -Destination (Join-Path $backup 'CinematicGiftEventRenderer-V7R3.tsx')

try {
    $toolsDir = Split-Path $validator -Parent
    if (!(Test-Path $toolsDir)) { New-Item -ItemType Directory -Path $toolsDir -Force | Out-Null }
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'components\GiftGifEngine.tsx') -Destination $engine
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'components\GiftGifLayout.ts') -Destination $layout
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'tools\check-gift-gifs.cjs') -Destination $validator
    Copy-Item -LiteralPath $src -Destination $renderer -Force
    $expectedNew = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash
    $actualNew = (Get-FileHash -LiteralPath $renderer -Algorithm SHA256).Hash
    if ($actualNew -ne $expectedNew) { throw 'Post-copy hash validation failed' }
    Set-Content -LiteralPath (Join-Path $backup 'README.txt') -Value 'This folder holds original renderer. Run rollback.ps1 -ProjectRoot ... to revert.' -Encoding UTF8
    Write-Host 'SUCCESS: Shared GIF Animation Engine installed.' -ForegroundColor Green
    Write-Host 'One common renderer now handles every registered image asset.'
    Write-Host "Original renderer saved: $backup"
    Write-Host 'Gift registry, GIF assets, PK scoring and LiveKit NOT changed.'
    Write-Host 'Run: node tools\check-gift-gifs.cjs (from project root)'
} catch {
    Copy-Item -LiteralPath (Join-Path $backup 'CinematicGiftEventRenderer-V7R3.tsx') -Destination $renderer -Force
    foreach ($f in @($engine, $layout, $validator)) {
        if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force }
    }
    throw "Install failed; original renderer restored. $($_.Exception.Message)"
}
