// NET02: bounded, process-local speculative download budget.
export const OFFLINE_FILE_LIMIT = 10 * 1024 * 1024;
export const OFFLINE_WINDOW_LIMIT = 5;
export const OFFLINE_TRANSFER_LIMIT = OFFLINE_FILE_LIMIT * OFFLINE_WINDOW_LIMIT;
export const OFFLINE_MIN_RATE = 768 * 1024;
export function offlineLength(header: string | null): number {
  if (!header || !/^[0-9]+$/.test(header)) return 0;
  const size = Number(header);
  return Number.isSafeInteger(size) && size > 0 && size <= OFFLINE_FILE_LIMIT ? size : 0;
}
export function offlineWindowIndexes(index: number, count: number): number[] {
  if (!Number.isSafeInteger(index) || index < 0 || !Number.isSafeInteger(count)) return [];
  return Array.from({length: Math.min(OFFLINE_WINDOW_LIMIT, Math.max(0, count - index - 1))}, (_, i) => index + i + 1);
}
export function bufferHealthy(position: number, current: number, duration: number) {
  return Number.isFinite(position) && Number.isFinite(current) && position >= 0 &&
    (position - current >= 5 || (Number.isFinite(duration) && duration > 0 && position >= duration - 0.15));
}
export function createOfflineBudget() {
  let used = 0;
  return {
    reserve(bytes: number) {
      if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > OFFLINE_FILE_LIMIT || used + bytes > OFFLINE_TRANSFER_LIMIT) return false;
      used += bytes;
      return true;
    },
    exhausted() { return used >= OFFLINE_TRANSFER_LIMIT; },
  };
}
