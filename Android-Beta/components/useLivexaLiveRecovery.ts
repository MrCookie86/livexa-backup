import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { DisconnectReason } from 'livekit-client';
import { supabase } from '../supabaseClient';
import { getLiveLaunchConnection, type LiveLaunchTicket } from './LivexaLiveLaunchTicket';
import { type LiveKitConnection, type LiveViewerRequest } from './LiveKitTokenClient';
import { createLiveRecoveryBudget, createLiveTransportGate, retryableDisconnect, retryableTokenError, retryableAuthError, LiveTokenError } from './LivexaLiveRecoveryPolicy';

type Status = 'joining' | 'ready' | 'recovering' | 'retry' | 'stopped';
type Options = {
  roomName: string | null | undefined;
  viewerRequest?: LiveViewerRequest;
  launchTicket?: LiveLaunchTicket;
  expectedRole?: LiveKitConnection['role'];
  onLost?: () => void;
  onReady?: (connection: LiveKitConnection, resumed: boolean) => void;
};

function disconnectName(reason: unknown): string | undefined {
  if (typeof reason === 'string') return reason;
  if (typeof reason === 'number') {
    const name = (DisconnectReason as unknown as Record<string, unknown>)[String(reason)];
    return typeof name === 'string' ? name : undefined;
  }
  return undefined;
}

// One hook instance per exact room/request scope. SDK retains ownership of in-room
// reconnects; this hook exchanges a fresh token only after a terminal transport exit.
export function useLivexaLiveRecovery(options: Options) {
  const { roomName, viewerRequest, launchTicket, expectedRole } = options;
  const callbacks = useRef(options);
  callbacks.current = options;
  const [connection, setConnection] = useState<LiveKitConnection | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>('joining');
  const [error, setError] = useState('');
  const active = useRef<number | null>(null);
  const owner = useRef<string | null>(null);
  const role = useRef<LiveKitConnection['role'] | null>(null);
  const blocked = useRef(false);
  const gate = useRef(createLiveTransportGate());
  const abortRef = useRef<AbortController | null>(null);
  const budget = useRef(createLiveRecoveryBudget());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stableTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ attempt: number; due: number } | null>(null);
  const lastAttemptAt = useRef(0);
  const clearTimer = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  const clearStable = () => {
    if (stableTimer.current !== null) clearTimeout(stableTimer.current);
    stableTimer.current = null;
  };
  const lost = () => {
    clearStable();
    if (!gate.current.lose()) return;
    callbacks.current.onLost?.();
  };
  const stop = (message: string, manual: boolean) => {
    clearTimer(); pending.current = null;
    active.current = null;
    abortRef.current?.abort();
    lost();
    setConnection(null);
    setError(message);
    setStatus(manual ? 'retry' : 'stopped');
  };
  const beginNext = () => {
    clearTimer(); pending.current = null;
    active.current = null;
    abortRef.current?.abort();
    lost();
    setConnection(null);
    setError('');
    setStatus('recovering');
    setAttempt(n => n + 1);
  };
  const arm = () => {
    clearTimer();
    const next = pending.current;
    if (!next || blocked.current || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
    const delay = Math.max(0, next.due - Date.now());
    timer.current = setTimeout(() => {
      timer.current = null;
      if (pending.current !== next || active.current !== next.attempt || blocked.current) return;
      if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      if (!budget.current.canAttempt()) { stop('Connection unavailable. Tap to retry or reopen LIVE.', true); return; }
      beginNext();
    }, delay);
  };
  const schedule = (generation: number) => {
    if (active.current !== generation || blocked.current || pending.current) return;
    const delay = budget.current.nextDelay();
    if (delay === null) { stop('Connection unavailable. Tap to retry or reopen LIVE.', true); return; }
    setStatus('recovering');
    setError('');
    pending.current = { attempt: generation, due: Date.now() + delay };
    arm();
  };

  useLayoutEffect(() => {
    active.current = attempt;
    gate.current.reset();
    return () => { active.current = null; clearTimer(); clearStable(); pending.current = null; };
  }, [attempt]);

  useEffect(() => {
    if (!roomName) return;
    let mounted = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted || owner.current === null || session?.user.id === owner.current) return;
      blocked.current = true;
      stop('LIVE account changed. Reopen LIVE.', false);
    });
    let previous = AppState.currentState;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background' || state === 'inactive') clearTimer();
      else if (state === 'active' && previous !== 'active' && pending.current) {
        // Wake a pending retry promptly, not an already-running SDK connection.
        pending.current.due = Math.min(pending.current.due, Math.max(Date.now(), lastAttemptAt.current + 1000));
        arm();
      }
      previous = state;
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
      sub.remove();
      clearTimer(); pending.current = null; abortRef.current?.abort();
    };
  }, [roomName]);

  useEffect(() => {
    if (!roomName || blocked.current) return;
    const requestedRoom = roomName;
    let mounted = true;
    const controller = new AbortController();
    abortRef.current = controller;
    lastAttemptAt.current = Date.now();
    const current = () => mounted && active.current === attempt && !controller.signal.aborted && !blocked.current;
    const request = async () => {
      const { data, error: authError } = await supabase.auth.getSession();
      if (!current()) return;
      const account = data.session?.user.id;
      if (retryableAuthError(authError)) throw new LiveTokenError('LIVE authorization temporarily unavailable', true);
      if (!account || authError || (owner.current !== null && owner.current !== account)) {
        throw new LiveTokenError('LIVE account unavailable. Reopen LIVE.', false);
      }
      owner.current = account;
      // Only terminal host remounts wait for native release; first join and SDK resume do not wait.
      if (attempt > 0 && role.current === 'host') {
        await new Promise<void>(resolve => setTimeout(resolve, 300));
        if (!current()) return;
      }
      const result = await getLiveLaunchConnection(requestedRoom, viewerRequest, attempt === 0 ? launchTicket : undefined, controller.signal);
      if (!current()) return;
      const auth = await supabase.auth.getSession();
      if (!current()) return;
      if (retryableAuthError(auth.error)) throw new LiveTokenError('LIVE authorization temporarily unavailable', true);
      if (auth.error || auth.data.session?.user.id !== account) throw new LiveTokenError('LIVE account changed. Reopen LIVE.', false);
      if ((expectedRole && result.role !== expectedRole) || (role.current && result.role !== role.current)) {
        throw new LiveTokenError('LIVE permission changed. Reopen LIVE.', false);
      }
      role.current = result.role;
      setConnection(result);
    };
    void request().catch(err => {
      if (!current()) return;
      if (!retryableTokenError(err)) {
        blocked.current = true;
        stop('Unable to join LIVE. Reopen LIVE to verify access.', false);
        return;
      }
      console.warn('[LIVE_RECOVERY] token request interrupted');
      schedule(attempt);
    });
    return () => { mounted = false; controller.abort(); if (abortRef.current === controller) abortRef.current = null; };
  }, [roomName, attempt, viewerRequest?.hostId, viewerRequest?.streamHint, expectedRole]);

  const onDisconnected = (reason?: unknown) => {
    if (active.current !== attempt || blocked.current) return;
    lost();
    if (!retryableDisconnect(disconnectName(reason))) {
      blocked.current = true;
      stop('LIVE connection closed. Reopen LIVE to verify access.', false);
      return;
    }
    if (pending.current) return;
    // No disconnected video or stale connected route while waiting for fresh token.
    // Keep the old SDK room mounted until the retry timer actually fires.
    schedule(attempt);
  };
  const onReconnecting = () => {
    if (active.current !== attempt || blocked.current || pending.current || !gate.current.hasConnected()) return;
    lost();
    setStatus('recovering');
  };
  const onConnected = () => {
    if (active.current !== attempt || blocked.current || !connection) return;
    const event = gate.current.connect();
    if (event === null) return;
    clearTimer(); pending.current = null;
    // Reset only after a stable connection, preventing rapid disconnect flaps from
    // creating an unlimited sequence of fresh token requests.
    clearStable();
    stableTimer.current = setTimeout(() => {
      stableTimer.current = null;
      if (active.current === attempt && gate.current.isReady() && !blocked.current) budget.current.reset();
    }, 15_000);
    setError('');
    setStatus('ready');
    callbacks.current.onReady?.(connection, event === 'resumed');
  };
  const retry = () => {
    if (status !== 'retry' || blocked.current || pending.current) return;
    budget.current.reset();
    beginNext();
  };
  return { connection, attempt, status, error, retry, onConnected, onDisconnected, onReconnecting };
}
