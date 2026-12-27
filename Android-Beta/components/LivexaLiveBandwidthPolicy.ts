// NET04: stable receive-side quality ceiling; no camera, microphone, or subscription changes.
export type LiveBandwidthMode = 'normal' | 'medium' | 'low';
export type LiveLinkQuality = 'excellent' | 'good' | 'poor' | 'lost' | 'unknown';
export function createLiveBandwidthPolicy() {
  let mode: LiveBandwidthMode = 'normal';
  let candidate: LiveBandwidthMode | null = null;
  let since = 0;
  return {
    update(quality: LiveLinkQuality, now: number): LiveBandwidthMode {
      // Unknown values and disconnected intervals must not count toward a transition.
      const target: LiveBandwidthMode | null =
        quality === 'lost' ? 'low' :
        quality === 'poor' ? (mode === 'low' ? 'low' : 'medium') :
        quality === 'good' || quality === 'excellent' ? 'normal' : null;
      if (!Number.isFinite(now) || target === null || target === mode) {
        candidate = null;
        return mode;
      }
      if (candidate !== target || now < since) {
        candidate = target;
        since = now;
        return mode;
      }
      const holdMs = target === 'low' ? 2000 : target === 'medium' ? 4000 : 14000;
      if (now - since >= holdMs) {
        mode = target;
        candidate = null;
      }
      return mode;
    },
    suspend() { candidate = null; },
  };
}
export function liveReceiveDimensions(mode: LiveBandwidthMode, sourceWidth = 1280, sourceHeight = 720) {
  const portrait = sourceHeight > sourceWidth;
  if (mode === 'normal') {
    // Restore at least the original 720p ceiling. Adaptive Stream remains in charge.
    return { width: Math.max(portrait ? 720 : 1280, sourceWidth), height: Math.max(portrait ? 1280 : 720, sourceHeight) };
  }
  return mode === 'medium'
    ? (portrait ? {width: 360, height: 640} : {width: 640, height: 360})
    : (portrait ? {width: 180, height: 320} : {width: 320, height: 180});
}
