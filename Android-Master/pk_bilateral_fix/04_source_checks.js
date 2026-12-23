// Read-only package checks against extracted audit ZIP source (not Android/DB tests).
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..', 'audit_src', 'App');
const app = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const service = fs.readFileSync(path.join(root, 'components', 'PKMatchService.ts'), 'utf8').replace(/\r\n/g, '\n');
const sql = fs.readFileSync(path.join(__dirname, '01_pk_bilateral.sql'), 'utf8');
const installer = fs.readFileSync(path.join(__dirname, '02_apply_pk_bilateral.ps1'), 'utf8');

const once = (text, needle) => assert.equal(text.split(needle).length - 1, 1, `Expected one ${needle}`);
once(app, '  // DIRECT_CONNECTED_PK_START_V2');
once(app, '  // While the invited creator is in the SoloLive early-return branch,');
once(app, '  const [selectedChat, setSelectedChat]');
once(service, "    .eq('opponent_id', userId)\n    .eq('status', 'pending')");
once(service, '  opponent_id: string;\n');

assert.match(sql, /v_caller NOT IN \(v_host_id, v_guest_id\)/);
assert.match(sql, /m\.initiator_id <> auth\.uid\(\)/);
assert.match(sql, /v_match\.status = 'active'/);
assert.match(sql, /v_match\.initiator_id/);
assert.match(sql, /m\.invitation_expires_at > now\(\)/);
assert.match(sql, /WHERE m\.room_id = v_room_id AND m\.status = 'pending'/);
assert.match(sql, /FOR UPDATE/);
assert.match(installer, /Copy-Item -LiteralPath \$appPath -Destination \$appBackup/);
assert.match(installer, /-v ON_ERROR_STOP=1/);
assert.match(installer, /Get-Content -LiteralPath \$sqlPath -Raw/);

console.log('PASS: Source anchors and PK authorization/state safeguards (static checks only)');
