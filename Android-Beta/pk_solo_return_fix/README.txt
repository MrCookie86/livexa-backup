LIVE SOCIAL: PK Cut -> Both Solo LIVE (reviewed offline package)

What changes
 - App.tsx: reset Co-Host overlay state only after a confirmed PK cancellation.
 - PKBattleScreen.tsx: separate PK cut callback from normal match-close callback.
 - components/useAcceptedCoHost.ts: ignore server-ended Co-Host invitations.
 - I:\LiveKit-Token-API\server.cjs: stop issuing Co-Host publisher tokens for ended sessions.
 - Supabase: add nullable live_invites.cohost_ended_at and a trigger on ACTIVE ->
   CANCELLED pk_matches. Preserves accepted-invitation history and existing LIVE.
 - Restrict existing bilateral request_connected_pk_match / accept_pk_match RPCs
   so an ended Co-Host session cannot initiate or accept a fresh PK invite.

What is preserved
 Wallet, Gift Studio, media/GIFs, PK scoring, solo room records, LIVE rooms,
 current PK invitation 30-second TTL, normal PK result/rematch UI.

Deliberate behavior
 Either host pressing PK X cancels match. DB trigger ends just that accepted
 Co-Host session. Both clients receive/detect cancellation and return to their
 existing Solo LIVE rooms without ending their streams.
 After an ordinary completed PK result, the existing result/close flow is kept.

Limits
 Tested with offline static assertions and zip integrity only. Windows
 PowerShell, Docker schema, and real devices cannot be run from this workspace.
 Running Token API must be restarted after successful installation (not Supabase,
 LiveKit, or Metro). Existing issued LiveKit tokens may remain valid until expiry;
 legitimate clients leave the shared room when PK is cut.

Install (one PowerShell window)
  Set-Location I:\LiveSocial-New\pk_solo_return_fix
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\02_apply_pk_solo_return.ps1

If any preflight check fails, stop. Do not force patch or edit DB manually.
Installer writes source only after SQL transaction succeeds and makes a
timestamped, lightweight backup. It does not remove anything from DB.

Rollback
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\03_rollback_pk_solo_return.ps1 -BackupDir 'I:\LiveSocial-New\pk-solo-return-backup-YYYYMMDD-HHMMSS'
The additive column stays to retain real history. Restart only Token API
after rollback.

Quick two-device test: A initiates / B accepts, A presses PK X, then both
return to their own full-screen Solo LIVE cameras. Repeat with B pressing X.
