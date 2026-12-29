// Pure policy used by the disk engine and executable contract tests.
export const FEED_CACHE_ENTRY_LIMIT = 4;
export const FEED_CACHE_FILE_LIMIT = 10 * 1024 * 1024;
export const FEED_CACHE_TTL = 12 * 60 * 60 * 1000;
export type FeedDiskMeta = { size: number; etag: string; savedAt: number };
export function validFeedDiskMeta(value: unknown, now: number): value is FeedDiskMeta {
  if (!value || typeof value !== 'object') return false;
  const m = value as FeedDiskMeta;
  return Number.isSafeInteger(m.size) && m.size > 0 && m.size <= FEED_CACHE_FILE_LIMIT &&
    typeof m.etag === 'string' && /^"[^"\r\n]{1,128}"$/.test(m.etag) &&
    Number.isFinite(m.savedAt) && m.savedAt <= now && now - m.savedAt < FEED_CACHE_TTL;
}
export function feedCacheObject(uri: string, projectUrl: string): string | null {
  try {
    const u = new URL(uri);
    const project = new URL(projectUrl);
    const prefix = '/storage/v1/object/sign/livexa-video-posts/';
    if (u.protocol !== 'https:' || u.origin !== project.origin || u.username || u.password || u.hash ||
        !u.pathname.startsWith(prefix) || !/[?&]token=[^&]+/.test(uri)) return null;
    // Only immutable, timestamp-based MP4 uploads produced by LIVEXA's publisher.
    const path = decodeURIComponent(u.pathname.slice(prefix.length));
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9]{10,16}\.mp4$/i.test(path)) return null;
    return u.origin + prefix + path;
  } catch { return null; }
}
export function sameFeedObject(meta: FeedDiskMeta, size: number, etag: string | null) {
  return meta.size === size && meta.etag === etag;
}
