LIVE SOCIAL — BILATERAL PK INVITATION FIX (REVIEW BEFORE APPLY)

Status: OFFLINE PATCH PACKAGE ONLY. NOT DEPLOYED TO WINDOWS OR DOCKER DB.

Changes
1. 01_pk_bilateral.sql adds initiator_id + invitation_expires_at to
   public.pk_matches. Existing PK scores, gifts, and completed matches are
   not rewritten. Legacy pending invitations receive Host-A initiator and
   their original creation-time-based expiration.
2. New authenticated request_connected_pk_match(roomName) SQL RPC accepts
   either party of an accepted Co-Host invitation; uses row-level locking
   and one pending/active match per room. It returns:
   created, outgoing_pending, incoming_pending, or active.
3. Existing accept_pk_match and reject_pk_match RPCs are kept with the
   same signatures; only the invited recipient can act on unexpired requests.
4. App.tsx Match action calls this RPC for Host A or Host B. Incoming requests
   open the existing PK invitation modal, outgoing requests wait for acceptance.
5. PKMatchService.ts queries both participants, excluding the initiator,
   and only shows unexpired pending invitations.

Intentional policy choice: pending PK invitations expire after 30 seconds.
TikTok's private timing is unknown; this timeout is NOT claimed as TikTok's.
No fake matches/score/Gifts are generated.

Preserves existing Solo, Co-Host cameras, PKBattleScreen, scoring, wallet,
Gift Studio and animation files. No dependency install or native rebuild.

REVIEW / PRECONDITIONS
- Confirm this ZIP matches current App.tsx and PKMatchService.ts; the installer
  stops before writing anything if source anchors are not unique.
- Postgres public.pk_matches must include created_at, room_id, host_id,
  opponent_id, status, started_at. public.live_rooms needs ended_at.
- Existing pk_matches status must accept 'cancelled'.
- Supabase Docker container must be running and backed up.
- Installed Windows project should already contain previous core fix that
  made both cameras work and replaced the temporary PK auto-join guard.
- Existing Co-Host permission is database-confirmed acceptance, NOT an
  independent real-time LiveKit presence check for each creator.

AFTER USER APPROVAL ONLY
Unzip into I:\LiveSocial-New\pk_bilateral_fix, then run in the same
PowerShell window:

  Set-Location 'I:\LiveSocial-New\pk_bilateral_fix'
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\02_apply_pk_bilateral.ps1

The installer saves App.tsx, PKMatchService.ts, and the existing definitions
of the three PK SQL RPCs in I:\LiveSocial-New\pk-bilateral-backup-DATE.
It validates source anchors before any DB or file edits; SQL executes in one
transaction with ON_ERROR_STOP. On file write failure it attempts rollback.

ROLLBACK (only if needed; use exact printed backup path)

  powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\03_rollback_pk_bilateral.ps1 -BackupDir 'I:\LiveSocial-New\pk-bilateral-backup-YYYYMMDD-HHMMSS'

Schema columns are intentionally left in place on rollback; dropping them
would destroy real invitation metadata.

SHORT TEST (two accounts, same Co-Host LIVE)
1. Solo -> Co-Host: cameras remain side-by-side.
2. Host A Match -> Host B gets Accept/Reject -> Accept -> both in PK screen.
3. End PK; start fresh eligible Co-Host match from Host B -> Host A accepts.
4. Reject case: other host can request again after reject.
5. Repeated Match tap while pending creates no duplicate; while active it
   reports active match. After 30 sec old pending is expired and can be retried.
6. Check existing PK points/Gifts/scorebar/timer unaffected.

VERIFICATION LIMIT
- Offline static source checks passed against the uploaded ZIP.
- No live Docker database, Android runtime, TS compiler or PowerShell engine
  was available to execute the migration or installation in this environment.
- Review and approval are required before running against the real DB.
