import { useEffect } from 'react';
import { Platform, AppState } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { useVideoPlayer } from 'expo-video';
import { isFreshProfileVideoUrl } from './LivexaProfilePlayerPool';
import { canUseLivexaFeedCache } from './LivexaFeedCacheSession';
import { bufferHealthy, offlineLength, OFFLINE_MIN_RATE } from './LivexaOfflineWindowPolicy';
import { FEED_CACHE_ENTRY_LIMIT, validFeedDiskMeta, feedCacheObject, sameFeedObject, type FeedDiskMeta } from './LivexaFeedDiskPolicy';
import { feedStartupTrace } from './LivexaFeedStartupTrace';

type FeedPlayer = ReturnType<typeof useVideoPlayer>;
type CacheFiles = { video: File; meta: File; partial: File };
type CacheLease = { uri: string; release: () => void };
let transferredBudget = 0;
const transferLimit = 20 * 1024 * 1024;
const pins = new Map<string, number>();
const attempted = new Set<string>();
let diskPrepared = false;
let directory: Directory | null = null;
let directoryOwner: string | null = null;
let transfer: AbortController | null = null;
const rootDirectory = () => new Directory(Paths.cache, 'livexa-private-feed-v2');
const safeRemove = (entry: File | Directory) => { try { if (entry.exists) entry.delete(); } catch {} };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// No synchronous bulk deletion or enumeration in the app's startup path.
export function prepareLivexaOfflineDirectory() {
  diskPrepared = Platform.OS === 'android';
}
export function purgeLivexaOfflineCache() {
  diskPrepared = false;
  transfer?.abort();
  directory = null;
  directoryOwner = null;
  // Purge after mounted native readers have had a chance to dispose.
  setTimeout(() => safeRemove(rootDirectory()), 1000);
  setTimeout(() => safeRemove(rootDirectory()), 5000);
}
export function purgeLegacyFeedDirectory() {
  safeRemove(new Directory(Paths.cache, 'livexa-session-feed-v1'));
}
function permitted(owner: string | undefined, lease: string | null): owner is string {
  return diskPrepared && Platform.OS === 'android' && !!owner && uuid.test(owner) &&
    !!lease && isFreshProfileVideoUrl(lease) && canUseLivexaFeedCache(owner) &&
    !!feedCacheObject(lease, process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
}
function readMeta(file: File): FeedDiskMeta | null {
  if (!file.exists || file.size <= 0 || file.size > 1024) return null;
  try {
    const meta: unknown = JSON.parse(file.textSync());
    return validFeedDiskMeta(meta, Date.now()) ? meta : null;
  } catch { return null; }
}
function paths(dir: Directory, key: string): CacheFiles {
  return { video: new File(dir, key + '.mp4'), meta: new File(dir, key + '.json'), partial: new File(dir, key + '.part') };
}
function drop(files: CacheFiles) {
  if (pins.has(files.video.uri)) return;
  safeRemove(files.video); safeRemove(files.meta); safeRemove(files.partial);
}
function entries(dir: Directory) {
  const keys = new Set<string>();
  for (const item of dir.list()) {
    const key = item instanceof File ? item.name.match(/^([0-9a-f]{64})\.(mp4|json|part)$/)?.[1] : undefined;
    if (!key) { safeRemove(item); if (item.exists) throw new Error('Cache cleanup failed'); continue; }
    keys.add(key);
  }
  const valid: { files: CacheFiles; meta: FeedDiskMeta }[] = [];
  for (const key of keys) {
    const files = paths(dir, key);
    const meta = readMeta(files.meta);
    if (!meta || !files.video.exists || files.video.size !== meta.size) {
      drop(files);
      if (files.video.exists || files.meta.exists || files.partial.exists) throw new Error('Cache cleanup deferred');
    } else {
      safeRemove(files.partial);
      if (files.partial.exists) throw new Error('Cache cleanup failed');
      valid.push({ files, meta });
    }
  }
  return valid.sort((a,b) => a.meta.savedAt - b.meta.savedAt);
}
function ownerDirectory(owner: string): Directory {
  if (directory && directoryOwner === owner && directory.exists) return directory;
  const root = rootDirectory();
  if (!root.exists) root.create();
  // No account may read a previous account's directory.
  for (const item of root.list()) {
    if (!(item instanceof Directory) || item.name !== owner) {
      safeRemove(item);
      if (item.exists) throw new Error('Cache account cleanup failed');
    }
  }
  const next = new Directory(root, owner);
  if (!next.exists) next.create();
  const valid = entries(next);
  while (valid.length > FEED_CACHE_ENTRY_LIMIT) {
    const old = valid.shift()!.files;
    drop(old);
    if (old.video.exists) throw new Error('Cache limit cleanup failed');
  }
  directory = next;
  directoryOwner = owner;
  return next;
}
async function cachePaths(owner: string, lease: string) {
  const object = feedCacheObject(lease, process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
  if (!object || !permitted(owner, lease)) return null;
  const key = await digestStringAsync(CryptoDigestAlgorithm.SHA256, JSON.stringify([owner, object]));
  if (!permitted(owner, lease) || !/^[0-9a-f]{64}$/i.test(key)) return null;
  return { key: key.toLowerCase(), dir: ownerDirectory(owner) };
}
async function head(lease: string, signal: AbortSignal): Promise<{ size: number; etag: string } | null> {
  const response = await fetch(lease, { method: 'HEAD', signal, headers: { 'Cache-Control': 'no-cache' } });
  const size = offlineLength(response.headers.get('content-length'));
  const etag = response.headers.get('etag');
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if ((type !== 'video/mp4' && type !== 'application/octet-stream') || !response.ok || (response.url && response.url !== lease) || !size || !etag ||
      !validFeedDiskMeta({ size, etag, savedAt: Date.now() }, Date.now())) return null;
  return { size, etag };
}
// A disk hit is usable ONLY following freshly authorized metadata + a
// server-signed lease, with strong ETag/size verified by a bounded live HEAD.
// Nothing on disk is treated as an authorization grant.
export async function getCachedFeedSource(owner: string | undefined, lease: string): Promise<CacheLease | null> {
  if (!permitted(owner, lease)) return null;
  try {
    const result = await cachePaths(owner, lease);
    if (!result) return null;
    const files = paths(result.dir, result.key);
    const meta = readMeta(files.meta);
    if (!meta || !files.video.exists || files.video.size !== meta.size) return null;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const verified = await Promise.race([
      head(lease, controller.signal).catch(() => null),
      new Promise<null>(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 650); }),
    ]).finally(() => { if (timer !== undefined) clearTimeout(timer); });
    if (!verified || !permitted(owner, lease) || controller.signal.aborted ||
        !sameFeedObject(meta, verified.size, verified.etag) ||
        !files.video.exists || files.video.size !== meta.size) return null;
    const uri = files.video.uri;
    pins.set(uri, (pins.get(uri) ?? 0) + 1);
    let released = false;
    feedStartupTrace('verified_disk_hit');
    return { uri, release: () => {
      if (released) return;
      released = true;
      const count = (pins.get(uri) ?? 1) - 1;
      if (count <= 0) pins.delete(uri); else pins.set(uri, count);
    }};
  } catch { return null; }
}

// One background fill; never attempt during initial buffering, weak
// transfer conditions, swipes, backgrounding, or a competing standby load.
export function usePersistentFeedFill(current: string | null, owner: string | undefined,
  player: FeedPlayer | null, standby: FeedPlayer | null, needsStandby: boolean, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !current || !player || !permitted(owner, current)) return;
    let stopped = false;
    let finished = false;
    let mine: AbortController | null = null;
    const started = Date.now();
    const healthy = () => {
      try {
        return !stopped && permitted(owner, current) && AppState.currentState === 'active' &&
          player.status === 'readyToPlay' && player.playing &&
          bufferHealthy(player.bufferedPosition, player.currentTime, player.duration) &&
          (!needsStandby || standby?.status === 'readyToPlay');
      } catch { return false; }
    };
    const tick = async () => {
      if (finished || transfer || transferredBudget >= transferLimit || Date.now() - started < 4000 || !healthy()) return;
      finished = true;
      const controller = new AbortController();
      mine = controller;
      transfer = controller;
      let files: CacheFiles | null = null;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let speedTimer: ReturnType<typeof setInterval> | undefined;
      let committed = false;
      let moved = false;
      try {
        const result = await cachePaths(owner, current);
        if (!result || !healthy() || controller.signal.aborted) return;
        if (attempted.has(result.key)) return;
        attempted.add(result.key);
        while (attempted.size > 128) { const first = attempted.values().next(); if (first.done) break; attempted.delete(first.value); }
        files = paths(result.dir, result.key);
        const previous = readMeta(files.meta);
        if (pins.has(files.video.uri) || (previous && files.video.exists && files.video.size === previous.size)) return;
        const existing = entries(result.dir);
        while (existing.length >= FEED_CACHE_ENTRY_LIMIT) {
          const next = existing.findIndex(entry => !pins.has(entry.files.video.uri));
          if (next < 0) return;
          const [old] = existing.splice(next, 1);
          drop(old.files);
          if (old.files.video.exists) return;
        }
        drop(files);
        timer = setTimeout(() => controller.abort(), 2500);
        const before = await head(current, controller.signal);
        clearTimeout(timer); timer = undefined;
        if (!before || !healthy() || controller.signal.aborted || transferredBudget + before.size > transferLimit) return;
        // Reserve the entire transfer even if it is aborted.
        transferredBudget += before.size;
        let bytes = 0;
        const transferStarted = Date.now();
        timer = setTimeout(() => controller.abort(), 20000);
        speedTimer = setInterval(() => {
          const elapsed = (Date.now() - transferStarted) / 1000;
          if (!healthy() || (elapsed >= 3 && bytes / elapsed < OFFLINE_MIN_RATE)) controller.abort();
        }, 500);
        const output = await File.downloadFileAsync(current, files.partial, {
          signal: controller.signal,
          headers: { 'If-Match': before.etag },
          onProgress: progress => {
            bytes = progress.bytesWritten;
            if (bytes > before.size || !healthy()) controller.abort();
          },
        });
        if (!healthy() || controller.signal.aborted || output.uri !== files.partial.uri ||
            !output.exists || output.size !== before.size) return;
        const after = await head(current, controller.signal);
        if (!after || !healthy() || controller.signal.aborted ||
            before.etag !== after.etag || before.size !== after.size) return;
        output.moveSync(files.video);
        moved = true;
        const meta: FeedDiskMeta = { ...after, savedAt: Date.now() };
        files.meta.create();
        files.meta.write(JSON.stringify(meta));
        committed = true;
        feedStartupTrace('disk_fill_complete', transferStarted);
      } catch { /* Optional cache never interrupts foreground streaming. */ }
      finally {
        if (timer !== undefined) clearTimeout(timer);
        if (speedTimer !== undefined) clearInterval(speedTimer);
        if (files && !committed) { safeRemove(files.partial); if (moved) drop(files); }
        if (transfer === controller) transfer = null;
        mine = null;
      }
    };
    const pulse = setInterval(() => {
      if (mine && !healthy()) mine.abort();
      if (!mine) void tick();
    }, 1000);
    return () => { stopped = true; clearInterval(pulse); mine?.abort(); };
  }, [current, owner, player, standby, needsStandby, enabled]);
}
