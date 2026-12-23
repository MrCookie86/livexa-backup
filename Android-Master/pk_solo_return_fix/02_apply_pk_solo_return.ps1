# Production-oriented, fail-closed installer. Does not restart any server.
param(
  [string]$Project = 'I:\LiveSocial-New',
  [string]$TokenDir = 'I:\LiveKit-Token-API',
  [string]$Container = 'supabase_db_LiveSocial-New'
)
$ErrorActionPreference = 'Stop'
$app = Join-Path $Project 'App.tsx'
$battle = Join-Path $Project 'PKBattleScreen.tsx'
$hook = Join-Path $Project 'components\useAcceptedCoHost.ts'
$server = Join-Path $TokenDir 'server.cjs'
$sql = Join-Path $PSScriptRoot '01_pk_solo_return.sql'
$paths = @($app, $battle, $hook, $server)
foreach ($p in ($paths + @($sql))) {
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "STOP: Missing $p" }
}

$original = @{}
$patched = @{}
foreach ($p in $paths) {
  $original[$p] = [IO.File]::ReadAllText($p)
  $patched[$p] = $original[$p].Replace("`r`n", "`n")
}

function Replace-ExactlyOnce([string]$path, [string]$old, [string]$new, [string]$label) {
  $s = [string]$patched[$path]
  $i = $s.IndexOf($old, [StringComparison]::Ordinal)
  if ($i -lt 0 -or $s.IndexOf($old, $i + $old.Length, [StringComparison]::Ordinal) -ge 0) {
    throw "STOP: Unexpected $label source; no source or database changed."
  }
  $patched[$path] = $s.Substring(0, $i) + $new + $s.Substring($i + $old.Length)
}

# Host A's hook may have a stale accepted invite for a few seconds after cut.
# Mask exactly that invite ID; a NEW accepted invite may still join later.
$oldState = @'
  const [activeCoHost, setActiveCoHost] = useState<{ roomName: string; hostId: string; opponentId: string } | null>(null);
  const connectedCoHost = activeCoHost ?? (
    acceptedHostInvite
'@
$newState = @'
  const [activeCoHost, setActiveCoHost] = useState<{ roomName: string; hostId: string; opponentId: string } | null>(null);
  const [pkClosedCoHostInviteId, setPkClosedCoHostInviteId] = useState<string | null>(null);
  const connectedCoHost = activeCoHost ?? (
    acceptedHostInvite && acceptedHostInvite.id !== pkClosedCoHostInviteId
'@
Replace-ExactlyOnce $app $oldState $newState 'Co-Host state'

$oldClose = @'
        onClose={() => {
          setAcceptedPKHostId(null);
          setAcceptedPKRoom(null);
          setActiveTab('SoloLive');
        }}
        onRematchRequested=
'@
$newClose = @'
        onClose={() => {
          setAcceptedPKHostId(null);
          setAcceptedPKRoom(null);
          setActiveTab('SoloLive');
        }}
        onPKCutReturn={() => {
          // This path runs ONLY after a DB-confirmed PK cancellation.
          setPkClosedCoHostInviteId(acceptedHostInvite?.id ?? null);
          setActiveCoHost(null);
          setCoHostPKPendingMatchId(null);
          setAcceptedPKHostId(null);
          setAcceptedPKRoom(null);
          setPkInvitationsVisible(false);
          setActiveTab('SoloLive');
          console.log('[PKCut] Returned to original Solo LIVE');
        }}
        onRematchRequested=
'@
Replace-ExactlyOnce $app $oldClose $newClose 'PK cut navigation'

Replace-ExactlyOnce $battle '  onClose?: () => void;' "  onClose?: () => void;`n  onPKCutReturn?: () => void;" 'PKBattle prop'
Replace-ExactlyOnce $battle "  onClose,`n  onRematchRequested," "  onClose,`n  onPKCutReturn,`n  onRematchRequested," 'PKBattle destructure'
Replace-ExactlyOnce $battle "    pkCutNavigatedRef.current = true;`n    onClose?.();" "    pkCutNavigatedRef.current = true;`n    if (onPKCutReturn) onPKCutReturn();`n    else onClose?.();" 'PK cancellation callback'

$oldHook = @'
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .order('responded_at', { ascending: false })
'@
$newHook = @'
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .is('cohost_ended_at', null)
          .order('responded_at', { ascending: false })
'@
Replace-ExactlyOnce $hook $oldHook $newHook 'accepted Co-Host hook'

$oldServer = @'
        .eq('invitee_id', authData.user.id)
        .eq('invite_type', 'cohost')
        .eq('status', 'accepted')
        .limit(1);
'@
$newServer = @'
        .eq('invitee_id', authData.user.id)
        .eq('invite_type', 'cohost')
        .eq('status', 'accepted')
        .is('cohost_ended_at', null)
        .limit(1);
'@
Replace-ExactlyOnce $server $oldServer $newServer 'LiveKit Co-Host authorization'

$oldGuestGuard = @'
        .eq('invitee_id', guestUserId)
        .eq('invite_type', 'cohost')
        .eq('status', 'accepted')
        .limit(1);
'@
$newGuestGuard = @'
        .eq('invitee_id', guestUserId)
        .eq('invite_type', 'cohost')
        .eq('status', 'accepted')
        .is('cohost_ended_at', null)
        .limit(1);
'@
Replace-ExactlyOnce $server $oldGuestGuard $newGuestGuard 'Co-Host participant guard'

# Validate staged Node syntax before any DB or source writes.
$stagedServer = Join-Path ([IO.Path]::GetTempPath()) ('pk-solo-return-' + [guid]::NewGuid().ToString('N') + '.cjs')
try {
  [IO.File]::WriteAllText($stagedServer, [string]$patched[$server], [Text.UTF8Encoding]::new($false))
  & node.exe --check $stagedServer
  if ($LASTEXITCODE -ne 0) { throw 'STOP: Staged Token API syntax invalid. No changes.' }
} finally {
  if (Test-Path -LiteralPath $stagedServer) { Remove-Item -LiteralPath $stagedServer }
}

$backupDir = Join-Path $Project ('pk-solo-return-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backupDir | Out-Null
Copy-Item -LiteralPath $app -Destination (Join-Path $backupDir 'App.tsx')
Copy-Item -LiteralPath $battle -Destination (Join-Path $backupDir 'PKBattleScreen.tsx')
Copy-Item -LiteralPath $hook -Destination (Join-Path $backupDir 'useAcceptedCoHost.ts')
Copy-Item -LiteralPath $server -Destination (Join-Path $backupDir 'server.cjs')

$rollbackSql = Join-Path $backupDir 'restore-pk-solo-return.sql'
[IO.File]::WriteAllText($rollbackSql,
  "BEGIN;`nDROP TRIGGER IF EXISTS live_social_pk_cancel_releases_cohost_v1 ON public.pk_matches;`nDROP FUNCTION IF EXISTS public.live_social_end_cohost_on_pk_cancel();`n",
  [Text.UTF8Encoding]::new($false))
foreach ($signature in @('public.request_connected_pk_match(text)','public.accept_pk_match(uuid)')) {
  $query = "SELECT pg_get_functiondef(to_regprocedure('$signature'))"
  $definition = (& docker.exe exec $Container psql -U postgres -d postgres -X -At -c $query) -join "`n"
  if ($LASTEXITCODE -ne 0 -or $definition -notmatch 'CREATE OR REPLACE FUNCTION') {
    throw "STOP: Could not back up $signature. Source/DB untouched; backup $backupDir"
  }
  [IO.File]::AppendAllText($rollbackSql, $definition + "`n", [Text.UTF8Encoding]::new($false))
}
[IO.File]::AppendAllText($rollbackSql, "COMMIT;`n", [Text.UTF8Encoding]::new($false))

Get-Content -LiteralPath $sql -Raw |
  docker.exe exec -i $Container psql -U postgres -d postgres -X -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw "STOP: SQL migration failed; app/source files untouched. Backup: $backupDir" }

try {
  foreach ($p in $paths) {
    $updated = [string]$patched[$p]
    if ($original[$p].Contains("`r`n")) { $updated = $updated.Replace("`n", "`r`n") }
    [IO.File]::WriteAllText($p, $updated, [Text.UTF8Encoding]::new($false))
  }
} catch {
  Copy-Item -LiteralPath (Join-Path $backupDir 'App.tsx') -Destination $app -Force
  Copy-Item -LiteralPath (Join-Path $backupDir 'PKBattleScreen.tsx') -Destination $battle -Force
  Copy-Item -LiteralPath (Join-Path $backupDir 'useAcceptedCoHost.ts') -Destination $hook -Force
  Copy-Item -LiteralPath (Join-Path $backupDir 'server.cjs') -Destination $server -Force
  Get-Content -LiteralPath $rollbackSql -Raw |
    docker.exe exec -i $Container psql -U postgres -d postgres -X -v ON_ERROR_STOP=1
  if ($LASTEXITCODE -ne 0) { Write-Warning "SQL rollback needs manual review: $rollbackSql" }
  throw
}

Write-Host "SUCCESS: PK cut -> Solo LIVE patch installed. Backup: $backupDir" -ForegroundColor Green
Write-Host 'Restart ONLY Token API to activate authorization change.' -ForegroundColor Yellow
