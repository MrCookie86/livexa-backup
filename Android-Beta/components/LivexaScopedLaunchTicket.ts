// One short-lived, in-memory, single-use speculative request. No persistent token cache.
export function launchScope(account: string, room: string, viewerHost?: string, streamHint?: string): string {
  return JSON.stringify([account, room, viewerHost ?? null, streamHint ?? null]);
}
export type ScopedLaunchTicket<T> = {
  consume: (scope: string, signal?: AbortSignal) => Promise<T | null>;
  cancel: () => void;
};
export function createScopedLaunchTicket<T>(
  scope: string,
  request: (signal: AbortSignal) => Promise<T>,
  maxAgeMs = 25000,
  now: () => number = Date.now,
): ScopedLaunchTicket<T> {
  const controller = new AbortController();
  const started = now();
  let used = false;
  let pending: Promise<T | null> | null = Promise.resolve().then(() => request(controller.signal)).catch(() => null);
  const cancel = () => {
    clearTimeout(expiry);
    controller.abort();
    pending = null;
  };
  const expiry = setTimeout(cancel, maxAgeMs);
  return {
    cancel,
    async consume(expectedScope, signal) {
      if (scope !== expectedScope || used || !pending || controller.signal.aborted ||
          signal?.aborted || now() - started >= maxAgeMs) return null;
      used = true;
      const task = pending;
      pending = null;
      const abort = () => controller.abort();
      signal?.addEventListener('abort', abort);
      if (signal?.aborted) abort();
      try {
        const result = await task;
        return controller.signal.aborted || signal?.aborted || now() - started >= maxAgeMs ? null : result;
      } finally {
        clearTimeout(expiry);
        signal?.removeEventListener('abort', abort);
      }
    },
  };
}
