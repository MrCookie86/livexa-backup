# OFFLINE REVIEW PACKAGE: Run only after approving SQL migration and checking
# its compatibility with your Docker Postgres schema. One-window operation.
# Scope: App.tsx, PKMatchService.ts and exactly three PK database functions.
param(
  [string]$Project = 'I:\LiveSocial-New',
  [string]$Container = 'supabase_db_LiveSocial-New'
)
$ErrorActionPreference = 'Stop'
$appPath = Join-Path $Project 'App.tsx'
$servicePath = Join-Path $Project 'components\PKMatchService.ts'
$sqlPath = Join-Path $PSScriptRoot '01_pk_bilateral.sql'
foreach ($p in @($appPath, $servicePath, $sqlPath)) {
  if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { throw "Missing file: $p" }
}

$source = @{}
$patched = @{}
foreach ($p in @($appPath, $servicePath)) {
  $source[$p] = [IO.File]::ReadAllText($p)
  $patched[$p] = $source[$p].Replace("`r`n", "`n")
}

function Replace-Once([string]$path, [string]$old, [string]$new, [string]$label) {
  $s = [string]$patched[$path]
  $i = $s.IndexOf($old, [StringComparison]::Ordinal)
  if ($i -lt 0 -or $s.IndexOf($old, $i + $old.Length, [StringComparison]::Ordinal) -ge 0) {
    throw "Source mismatch in $label. No files or database changed."
  }
  $patched[$path] = $s.Substring(0, $i) + $new + $s.Substring($i + $old.Length)
}

$s = [string]$patched[$appPath]
$begin = $s.IndexOf('  // DIRECT_CONNECTED_PK_START_V2', [StringComparison]::Ordinal)
$end = $s.IndexOf('  useEffect(() => {', $begin, [StringComparison]::Ordinal)
if ($begin -lt 0 -or $end -le $begin) { throw 'PK request section mismatch. No changes.' }
$replacement = @'
  // PK_BILATERAL_REQUEST_V1: Either verified Co-Host can invite; DB decides.
  const startPKWithConnectedCoHost = async () => {
    if (!connectedCoHost?.roomName || !authSession?.user?.id) {
      Alert.alert('PK Match', 'An active Co-host session is required.');
      return;
    }
    if (coHostPKCreatingRef.current) return;
    coHostPKCreatingRef.current = true;
    try {
      const { data, error } = await supabase.rpc('request_connected_pk_match', {
        p_room_name: connectedCoHost.roomName,
      });
      if (error) throw error;
      const result = data as {
        outcome?: 'created' | 'outgoing_pending' | 'incoming_pending' | 'active';
        matchId?: string;
        roomId?: string;
        hostId?: string;
      } | null;
      if (!result?.matchId || !result.roomId || result.hostId !== connectedCoHost.hostId) {
        throw new Error('PK room verification failed');
      }
      if (result.outcome === 'incoming_pending') {
        setPkInvitationsVisible(true);
      } else if (result.outcome === 'active') {
        Alert.alert('PK Match', 'A PK match is already active in this Co-host LIVE.');
      } else if (result.outcome === 'created' || result.outcome === 'outgoing_pending') {
        setCoHostPKPendingMatchId(result.matchId);
        setAcceptedPKHostId(result.hostId);
        Alert.alert('PK Invitation', 'Waiting for the other creator to accept.');
      } else {
        throw new Error('Unexpected PK invitation response');
      }
    } catch (error: any) {
      console.warn('[ConnectedPK] Invitation failed', error);
      Alert.alert('PK Match', error?.message ?? 'Unable to send invitation');
    } finally {
      coHostPKCreatingRef.current = false;
    }
  };
'@
$patched[$appPath] = $s.Substring(0, $begin) + $replacement + "`n" + $s.Substring($end)

# The invitation listener must run for Host A as well as Host B.
$s = [string]$patched[$appPath]
$begin = $s.IndexOf('  // While the invited creator is in the SoloLive early-return branch,', [StringComparison]::Ordinal)
$end = $s.IndexOf('  const [selectedChat, setSelectedChat]', $begin, [StringComparison]::Ordinal)
if ($begin -lt 0 -or $end -le $begin) { throw 'PK invitation listener mismatch. No changes.' }
$listener = $s.Substring($begin, $end - $begin)
$listener = $listener.Replace('!activeCoHost || registeredLiveRoomId ||', '!connectedCoHost ||')
$listener = $listener.Replace('activeCoHost.hostId', 'connectedCoHost.hostId')
$listener = $listener.Replace('activeCoHost.roomName', 'connectedCoHost.roomName')
$listener = $listener.Replace('activeCoHost?.roomName', 'connectedCoHost?.roomName')
$listener = $listener.Replace('[activeTab, connectedCoHost?.roomName, registeredLiveRoomId, authSession?.user?.id]', '[activeTab, connectedCoHost?.roomName, connectedCoHost?.hostId, authSession?.user?.id]')
if ($listener.Contains('activeCoHost') -or $listener.Contains('registeredLiveRoomId')) {
  throw 'PK listener source unexpected. No changes.'
}
$patched[$appPath] = $s.Substring(0, $begin) + $listener + $s.Substring($end)

Replace-Once $servicePath "  opponent_id: string;`n" "  opponent_id: string;`n  initiator_id?: string | null;`n  invitation_expires_at?: string | null;`n" 'PKMatch type'
Replace-Once $servicePath "    .eq('opponent_id', userId)`n    .eq('status', 'pending')" "    .or(``host_id.eq.`${userId},opponent_id.eq.`${userId}``)`n    .neq('initiator_id', userId)`n    .gt('invitation_expires_at', new Date().toISOString())`n    .eq('status', 'pending')" 'incoming PK invitations'

$backupDir = Join-Path $Project ('pk-bilateral-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backupDir | Out-Null
$appBackup = Join-Path $backupDir 'App.tsx'
$serviceBackup = Join-Path $backupDir 'PKMatchService.ts'
Copy-Item -LiteralPath $appPath -Destination $appBackup
Copy-Item -LiteralPath $servicePath -Destination $serviceBackup

# Backup definitions before modifying any database function.
$functionNames = @('start_connected_pk_match','accept_pk_match','reject_pk_match')
$backupSql = Join-Path $backupDir 'restore-original-pk-functions.sql'
[IO.File]::WriteAllText($backupSql, "BEGIN;`n", [Text.UTF8Encoding]::new($false))
foreach ($name in $functionNames) {
  $query = "SELECT pg_get_functiondef(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='$name'"
  $definition = (& docker.exe exec $Container psql -U postgres -d postgres -X -At -c $query) -join "`n"
  if ($LASTEXITCODE -ne 0 -or $definition -notmatch 'CREATE OR REPLACE FUNCTION') {
    throw "Could not back up original $name. No changes applied."
  }
  [IO.File]::AppendAllText($backupSql, $definition + "`n", [Text.UTF8Encoding]::new($false))
}
[IO.File]::AppendAllText($backupSql, "COMMIT;`n", [Text.UTF8Encoding]::new($false))

# SQL is transactional: any SQL error stops application before committing.
Get-Content -LiteralPath $sqlPath -Raw |
  docker.exe exec -i $Container psql -U postgres -d postgres -X -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw "PK SQL migration failed. App files untouched. Backup: $backupDir" }

try {
  foreach ($p in @($appPath, $servicePath)) {
    $new = [string]$patched[$p]
    if ($source[$p].Contains("`r`n")) { $new = $new.Replace("`n", "`r`n") }
    [IO.File]::WriteAllText($p, $new, [Text.UTF8Encoding]::new($false))
  }
} catch {
  Copy-Item -LiteralPath $appBackup -Destination $appPath -Force
  Copy-Item -LiteralPath $serviceBackup -Destination $servicePath -Force
  try {
    Get-Content -LiteralPath $backupSql -Raw |
      docker.exe exec -i $Container psql -U postgres -d postgres -X -v ON_ERROR_STOP=1
    if ($LASTEXITCODE -ne 0) { throw 'SQL function restore failed' }
    Write-Warning 'Client files and original PK RPCs restored. New additive columns retained.'
  } catch {
    Write-Warning "Client files restored; automatic SQL rollback failed. Restore manually from $backupSql"
  }
  throw
}
Write-Host "SUCCESS: Bilateral PK invitation code and migration applied. Backup: $backupDir" -ForegroundColor Green
