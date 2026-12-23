'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.join(__dirname, '..', 'audit_src');
const app = fs.readFileSync(path.join(root, 'App', 'App.tsx'), 'utf8');
const battle = fs.readFileSync(path.join(root, 'App', 'PKBattleScreen.tsx'), 'utf8');
const hook = fs.readFileSync(path.join(root, 'App', 'components', 'useAcceptedCoHost.ts'), 'utf8');
const server = fs.readFileSync(path.join(root, 'TokenAPI', 'server.cjs'), 'utf8');
const sql = fs.readFileSync(path.join(__dirname, '01_pk_solo_return.sql'), 'utf8');
const ps = fs.readFileSync(path.join(__dirname, '02_apply_pk_solo_return.ps1'), 'utf8');

const exactlyOnce = (source, snippet) => {
  assert.equal(source.split(snippet).length - 1, 1, `anchor absent/duplicate: ${snippet}`);
};
exactlyOnce(app, '  const [activeCoHost, setActiveCoHost] = useState<{ roomName: string; hostId: string } | null>(null);');
exactlyOnce(app, '        onClose={() => {\n          setAcceptedPKHostId(null);\n          setAcceptedPKRoom(null);\n          setActiveTab(\'SoloLive\');\n        }}\n        onRematchRequested=');
exactlyOnce(battle, '  onClose?: () => void;');
exactlyOnce(battle, '    pkCutNavigatedRef.current = true;\n    onClose?.();');
exactlyOnce(hook, ".eq('status', 'accepted')\n          .order('responded_at'");
exactlyOnce(server, ".eq('invitee_id', authData.user.id)\n        .eq('invite_type', 'cohost')\n        .eq('status', 'accepted')\n        .limit(1);");
exactlyOnce(server, ".eq('invitee_id', guestUserId)\n        .eq('invite_type', 'cohost')\n        .eq('status', 'accepted')\n        .limit(1);");
assert.match(ps, /onPKCutReturn/);
assert.match(ps, /setActiveCoHost\(null\)/);
assert.match(ps, /setPkClosedCoHostInviteId\(acceptedHostInvite\?\.id \?\? null\)/);
assert.match(sql, /OLD\.status = 'active' AND NEW\.status = 'cancelled'/);
assert.match(sql, /i\.cohost_ended_at IS NULL/);
assert.match(sql, /DROP TRIGGER|CREATE TRIGGER/);
assert.doesNotMatch(sql, /gift_wallets|gift_transactions|pk_score|DELETE FROM/);
assert.doesNotMatch(ps, /Set-Content.*Gift|Remove-Item.*App\.tsx/);
console.log('PASS: PK cancellation/Co-Host gating anchors and scope (offline, not runtime tested)');
