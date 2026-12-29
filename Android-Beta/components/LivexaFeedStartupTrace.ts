// Local elapsed-time markers only: no account IDs, tokens, signed URLs or captions.
const processStart = Date.now();
export function feedStartupTrace(stage: string, started = processStart) {
  console.log('[LIVEXA_INSTANT_FEED]', stage, Math.max(0, Date.now() - started), 'ms');
}
