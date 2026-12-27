import { useEffect, useRef, useState } from 'react';
import { Platform, AppState } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import { useVideoPlayer } from 'expo-video';
import { isFreshProfileVideoUrl } from './LivexaProfilePlayerPool';
import { canUseLivexaFeedCache } from './LivexaFeedCacheSession';
import { bufferHealthy, createOfflineBudget, offlineLength, OFFLINE_MIN_RATE, OFFLINE_WINDOW_LIMIT } from './LivexaOfflineWindowPolicy';

type FeedPlayer = ReturnType<typeof useVideoPlayer>;
type Entry = { uri: string; file: File };
const budget = createOfflineBudget();
const cacheDirectoryName = 'livexa-session-feed-v1';

function rootDirectory() { return new Directory(Paths.cache, cacheDirectoryName); }
// Called only at process startup, before playback. Fail closed on cleanup failure.
let diskPrepared = false;
export function prepareLivexaOfflineDirectory() {
  if (Platform.OS !== 'android') return;
  try {
    const root = rootDirectory();
    if (root.exists) root.delete();
    root.create();
    diskPrepared = true;
  } catch { diskPrepared = false; }
}
function remove(file: File) { try { if (file.exists) file.delete(); } catch {} }
function clearDirectory(dir: Directory | null) { try { if (dir?.exists) dir.delete(); } catch {} }

export function useOfflineFeedWindow({
  candidates, current, ownerId, enabled, player,
}: {
  candidates: string[]; current: string | null; ownerId?: string; enabled: boolean; player: FeedPlayer;
}) {
  const files = useRef(new Map<string, Entry>());
  const tried = useRef(new Set<string>());
  const directory = useRef<Directory | null>(null);
  const sameOwner = useRef<string | undefined>(undefined);
  const [, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const scope = JSON.stringify(candidates);
  // Retain only this mounted feed's entries; never persist an index or a signed URL.
  useEffect(() => {
    sameOwner.current = ownerId;
    return () => {
      files.current.clear();
      tried.current.clear();
      sameOwner.current = undefined;
      const old = directory.current;
      directory.current = null;
      clearDirectory(old);
    };
  }, [ownerId]);

  useEffect(() => {
    if (!enabled || !ownerId || Platform.OS !== 'android' || !diskPrepared || !canUseLivexaFeedCache(ownerId)) return;
    let cancelled = false;
    let running = false;
    let controller: AbortController | null = null;
    let timedOut = false;
    let nextStart = Date.now() + 2500;
    // Scope includes only exact, already authorized, fresh signed URLs.
    const allowed = new Set<string>(JSON.parse(scope));
    const prune = () => {
      let changed = false;
      for (const [uri, entry] of files.current) {
        if (!isFreshProfileVideoUrl(uri) || (uri !== current && !allowed.has(uri))) {
          files.current.delete(uri);
          remove(entry.file);
          changed = true;
        }
      }
      if (changed && !cancelled) refresh(v => v + 1);
    };
    const healthy = () => {
      try {
        return !cancelled && AppState.currentState === 'active' && sameOwner.current === ownerId &&
          canUseLivexaFeedCache(ownerId) && !!current && isFreshProfileVideoUrl(current) &&
          player.status === 'readyToPlay' && player.playing && bufferHealthy(player.bufferedPosition, player.currentTime, player.duration);
      } catch { return false; }
    };
    const downloadNext = async () => {
      if (running || inFlight.current || budget.exhausted() || Date.now() < nextStart || !healthy()) return;
      prune();
      if (files.current.size >= OFFLINE_WINDOW_LIMIT) return;
      const uri = Array.from(allowed).find(url => !files.current.has(url) && !tried.current.has(url) && isFreshProfileVideoUrl(url));
      if (!uri) return;
      tried.current.add(uri);
      running = true;
      inFlight.current = true;
      timedOut = false;
      const task = new AbortController();
      controller = task;
      let target: File | null = null;
      let complete = false;
      let timeout: ReturnType<typeof setTimeout> | null = null;
      try {
        timeout = setTimeout(() => task.abort(), 2500);
        const header = await fetch(uri, { method: 'HEAD', signal: task.signal });
        clearTimeout(timeout); timeout = null;
        const size = offlineLength(header.headers.get('content-length'));
        // Refuse unknown/oversize content, redirects and non-success responses.
        if (!header.ok || !size || (header.url && header.url !== uri) || !healthy() || task.signal.aborted || !budget.reserve(size)) return;
        if (!directory.current) {
          const folder = new Directory(rootDirectory(), randomUUID());
          folder.create();
          directory.current = folder;
        }
        target = new File(directory.current, randomUUID() + '.mp4');
        setBusy(true);
        const started = Date.now();
        let received = 0;
        timeout = setTimeout(() => { timedOut = true; task.abort(); }, 20000);
        const speedTimer = setInterval(() => {
          const elapsed = (Date.now() - started) / 1000;
          if (!healthy() || (elapsed >= 3 && received / elapsed < OFFLINE_MIN_RATE)) { timedOut = true; task.abort(); }
        }, 500);
        try {
          const output = await File.downloadFileAsync(uri, target, {
            signal: task.signal,
            onProgress: progress => {
              received = progress.bytesWritten;
              if (received > size || !healthy()) task.abort();
            },
          });
          if (!cancelled && !task.signal.aborted && sameOwner.current === ownerId &&
              canUseLivexaFeedCache(ownerId) && isFreshProfileVideoUrl(uri) &&
              output.uri === target.uri && output.exists && output.size === size) {
            files.current.set(uri, { uri, file: output });
            complete = true;
            refresh(v => v + 1);
          }
        } finally { clearInterval(speedTimer); }
      } catch { /* Network/cache failures never block primary streaming. */ }
      finally {
        if (timeout !== null) clearTimeout(timeout);
        if (target && !complete) remove(target);
        if (controller === task) controller = null;
        running = false;
        inFlight.current = false;
        nextStart = Date.now() + (timedOut ? 15000 : 1700);
        if (!cancelled) setBusy(false);
      }
    };
    // Polling reads only local player state. One transfer at a time.
    const pulse = setInterval(() => {
      prune();
      if (running && !healthy()) controller?.abort();
      if (!running) void downloadNext();
    }, 500);
    setBusy(false);
    return () => { cancelled = true; clearInterval(pulse); controller?.abort(); };
  }, [enabled, ownerId, current, scope, player]);

  const lookup = (uri: string | null) => {
    if (!enabled || !uri || !ownerId || sameOwner.current !== ownerId ||
        !diskPrepared || !isFreshProfileVideoUrl(uri) || !canUseLivexaFeedCache(ownerId)) return null;
    const cached = files.current.get(uri);
    try { return cached?.file.exists ? cached.file.uri : null; } catch { return null; }
  };
  return { lookup, busy };
}
