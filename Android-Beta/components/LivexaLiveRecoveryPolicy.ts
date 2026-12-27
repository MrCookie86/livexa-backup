// NET05: bounded retry decisions, independent of React Native or SDK.
export const LIVE_RETRY_WINDOW_MS = 120_000;
export const LIVE_MAX_RETRIES = 7;

export class LiveTokenError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) { super(message); this.name = 'LiveTokenError'; this.retryable = retryable; }
}

export function retryableHttp(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export function retryableAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const detail = error as {name?: unknown; status?: unknown};
  return detail.name === 'AuthRetryableFetchError' ||
    (typeof detail.status === 'number' && retryableHttp(detail.status));
}

export function retryableTokenError(error: unknown): boolean {
  if (error instanceof LiveTokenError) return error.retryable;
  const message = error instanceof Error ? error.message : '';
  return !/^(LIVE account changed|Please sign in again\.|LIVE viewer route verification failed|LIVE request cancelled|LIVE launch role or room mismatch|Audio Guest permission required|LIVE role changed|LIVE account unavailable)/i.test(message);
}

export function retryableDisconnect(reason: string | undefined): boolean {
  // Never automatically rejoin after removal, room closure, or identity conflict.
  const normalized = reason?.toUpperCase().replace(/[^A-Z]/g, '') ?? '';
  return !['CLIENTINITIATED','DUPLICATEIDENTITY','PARTICIPANTREMOVED','ROOMDELETED','ROOMCLOSED',
    'USERREJECTED','USERUNAVAILABLE','SIPTRUNKFAILURE'].includes(normalized);
}

export function createLiveRecoveryBudget(now: () => number = Date.now, random: () => number = Math.random) {
  let started: number | null = null;
  let retries = 0;
  return {
    nextDelay(): number | null {
      const time = now();
      if (started === null) started = time;
      if (retries >= LIVE_MAX_RETRIES || time - started >= LIVE_RETRY_WINDOW_MS || time < started) return null;
      const delay = Math.min(10_000, 700 * 2 ** retries + Math.floor(random() * 350));
      if (time - started + delay >= LIVE_RETRY_WINDOW_MS) return null;
      retries++;
      return delay;
    },
    canAttempt(): boolean {
      return started !== null && now() >= started && now() - started < LIVE_RETRY_WINDOW_MS;
    },
    reset() { started = null; retries = 0; },
  };
}

// Deduplicate SDK Connected/Reconnected/Disconnected callbacks per transport.
export function createLiveTransportGate() {
  let ready = false;
  let connectedOnce = false;
  return {
    hasConnected: () => connectedOnce,
    isReady: () => ready,
    connect(): 'initial' | 'resumed' | null {
      if (ready) return null;
      const event = connectedOnce ? 'resumed' : 'initial';
      connectedOnce = true;
      ready = true;
      return event;
    },
    lose(): boolean {
      if (!ready) return false;
      ready = false;
      return true;
    },
    reset() { ready = false; connectedOnce = false; },
  };
}
