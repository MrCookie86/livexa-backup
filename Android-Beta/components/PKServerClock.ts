import { useEffect } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabaseClient';

// One clock per app process. Estimate server time at the request midpoint.
let anchor: { serverMs: number; monoMs: number } | null = null;
let pending: Promise<void> | null = null;
let lastAttempt = -Infinity;
const mono = () => performance.now();
export function pkServerNow(): number {
  return anchor ? anchor.serverMs + (mono() - anchor.monoMs) : Date.now();
}
export function syncPKClock(force = false): Promise<void> {
  if (pending) return pending;
  if (mono() - lastAttempt < (force ? 2000 : 30000)) return Promise.resolve();
  lastAttempt = mono();
  pending = (async () => {
    try {
      const start = mono();
      const { data, error } = await supabase.rpc('livexa_pk_server_clock');
      const end = mono();
      const serverMs = Number(data);
      if (error || data == null || !Number.isFinite(serverMs) || serverMs <= 0 || end - start > 3000) return;
      anchor = { serverMs: serverMs + (end - start) / 2, monoMs: end };
    } catch { /* Retain last valid clock; server still controls settlement. */ }
  })().finally(() => { pending = null; });
  return pending;
}
export function usePKClock(active: boolean, matchKey?: string | null): void {
  useEffect(() => {
    if (!active) return;
    void syncPKClock(true);
    const timer = setInterval(() => { void syncPKClock(); }, 5000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void syncPKClock(true);
    });
    return () => { clearInterval(timer); sub.remove(); };
  }, [active, matchKey]);
}
export function pkElapsed(startMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - startMs) / 1000));
}
