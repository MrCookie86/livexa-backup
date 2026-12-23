// RTG01: coalesce invalidations; one authoritative request at a time.
export function createRTG01Refresh(run: () => Promise<void>, minGap = 400) {
  let stopped = false;
  let running = false;
  let dirty = false;
  let lastStart = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const request = () => {
    if (stopped) return;
    dirty = true;
    if (running || timer !== null) return;
    const wait = Math.max(0, minGap - (Date.now() - lastStart));
    timer = setTimeout(async () => {
      timer = null;
      if (stopped || !dirty) return;
      dirty = false;
      running = true;
      lastStart = Date.now();
      try { await run(); }
      catch (error) { console.warn('[RTG01] Refresh failed:', String(error)); }
      finally {
        running = false;
        if (dirty && !stopped) request();
      }
    }, wait);
  };
  return {
    request,
    stop() {
      stopped = true;
      dirty = false;
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}
