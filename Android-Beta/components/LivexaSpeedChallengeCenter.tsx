import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { supabase } from '../supabaseClient';

type Side = {
  kind: 'gifters' | 'points';
  target: number;
  progress: number;
  multiplier: 2 | 3;
  starts_at: number;
  mission_ends_at: number;
  completed: boolean;
  boost_until: number | null;
  revoked: boolean;
};
type Snapshot = {
  match_id: string;
  server_now: number;
  host: Side | null;
  opponent: Side | null;
  received: number;
};
const integer = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value);
function readSide(value: unknown): Side | null {
  if (!value || typeof value !== 'object') return null;
  const s = value as Record<string, unknown>;
  if ((s.kind !== 'gifters' && s.kind !== 'points') ||
      !integer(s.target) || s.target < 1 || s.target > 1000000 ||
      !integer(s.progress) || s.progress < 0 || s.progress > s.target ||
      (s.multiplier !== 2 && s.multiplier !== 3) ||
      !integer(s.starts_at) || !integer(s.mission_ends_at) ||
      s.mission_ends_at <= s.starts_at ||
      typeof s.completed !== 'boolean' || typeof s.revoked !== 'boolean' ||
      (s.completed ? !integer(s.boost_until) : s.boost_until !== null)) return null;
  return s as Side;
}
function readSnapshot(value: unknown, id: string): Snapshot | null {
  if (!value || typeof value !== 'object') return null;
  const x = value as Record<string, unknown>;
  if (x.match_id !== id || !integer(x.server_now)) return null;
  const host = readSide(x.host);
  const opponent = readSide(x.opponent);
  // Both teams share a mission definition or neither is displayed.
  if ((host === null) !== (opponent === null) ||
      (host && opponent && (host.kind !== opponent.kind ||
        host.target !== opponent.target || host.multiplier !== opponent.multiplier ||
        host.starts_at !== opponent.starts_at || host.mission_ends_at !== opponent.mission_ends_at))) return null;
  return { match_id: id, server_now: x.server_now, host, opponent, received: Date.now() };
}
function present(s: Side | null, now: number) {
  if (!s || now < s.starts_at) return null;
  const seconds = (end: number) => Math.max(0, Math.ceil((end - now) / 1000));
  if (s.completed && !s.revoked && s.boost_until !== null && now < s.boost_until)
    return { text: `×${s.multiplier} · ${seconds(s.boost_until)}s`, phase: 'boost' as const };
  if (!s.completed && now < s.mission_ends_at)
    return { text: `${s.progress}/${s.target} · ${seconds(s.mission_ends_at)}s`, phase: 'mission' as const };
  return null;
}

export default function LivexaSpeedChallengeCenter({ matchId, leftIsHost }: {
  matchId: string; leftIsHost: boolean;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let cancelled = false;
    let pending: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    setSnapshot(null);
    const poll = async () => {
      let next = 4000;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 6000);
      try {
        const { data, error } = await supabase.rpc('livexa_speed06_state', {
          p_match_id: matchId,
        }).abortSignal(controller.signal);
        if (cancelled) return;
        const s = error ? null : readSnapshot(data, matchId);
        setSnapshot(s);
        setNow(Date.now());
        if (!s) next = 8000;
        else if (present(s.host, s.server_now) || present(s.opponent, s.server_now)) next = 1500;
      } catch {
        if (!cancelled) setSnapshot(null);
        next = 8000;
      } finally {
        clearTimeout(timeout);
        if (!cancelled) pending = setTimeout(() => { void poll(); }, next);
      }
    };
    void poll();
    return () => {
      cancelled = true;
      if (pending !== undefined) clearTimeout(pending);
      controller?.abort();
    };
  }, [matchId]);
  const hasMission = Boolean(snapshot?.host || snapshot?.opponent);
  useEffect(() => {
    if (!hasMission) return;
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, [hasMission]);

  if (!snapshot || snapshot.match_id !== matchId ||
      now < snapshot.received || now - snapshot.received > 9000) return null;
  const serverNow = snapshot.server_now + (now - snapshot.received);
  const l = present(leftIsHost ? snapshot.host : snapshot.opponent, serverNow);
  const r = present(leftIsHost ? snapshot.opponent : snapshot.host, serverNow);
  if (!l && !r) return null;
  const mission = snapshot.host?.kind ?? snapshot.opponent?.kind;
  const target = snapshot.host?.multiplier ?? snapshot.opponent?.multiplier;
  return (
    <View pointerEvents="none" style={styles.center}
      accessibilityLabel={`Speed challenge, ${mission}, left ${l?.text ?? 'inactive'}, right ${r?.text ?? 'inactive'}`}>
      <Text allowFontScaling={false} numberOfLines={1} style={styles.heading}>
        {l?.phase === 'mission' || r?.phase === 'mission'
          ? `⚡ ×${target} ${mission === 'gifters' ? 'GIFTERS' : 'POINTS'}` : '⚡ SPEED BOOST'}
      </Text>
      <View style={styles.row}>
        <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.72} numberOfLines={1}
          style={[styles.side, styles.left, l?.phase === 'boost' && styles.boost]}>{l?.text ?? '—'}</Text>
        <View style={styles.rule} />
        <Text allowFontScaling={false} adjustsFontSizeToFit minimumFontScale={0.72} numberOfLines={1}
          style={[styles.side, styles.right, r?.phase === 'boost' && styles.boost]}>{r?.text ?? '—'}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  center: {
    flex: 1, minWidth: 0, maxWidth: 154, height: 32, marginHorizontal: 3,
    borderWidth: 1, borderColor: 'rgba(88,236,171,0.55)', borderRadius: 10,
    backgroundColor: 'rgba(7,28,30,0.92)', justifyContent: 'center',
    paddingHorizontal: 3, overflow: 'hidden',
  },
  heading: { color: '#B6FFDB', textAlign: 'center', fontSize: 9, fontWeight: '800', lineHeight: 12 },
  row: { flexDirection: 'row', alignItems: 'center', height: 13 },
  side: { flex: 1, minWidth: 0, textAlign: 'center', fontSize: 9, lineHeight: 12, fontWeight: '800' },
  left: { color: '#83FBC4' },
  right: { color: '#A5D9FF' },
  boost: { color: '#FFE19A' },
  rule: { width: 1, height: 10, backgroundColor: 'rgba(180,240,226,0.30)' },
});
