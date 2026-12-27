// NET01: disk cache is available only after a successful cold-start purge.
// Never persist feed rows, signed URLs, or an offline authorization grant.
let prepared = false;
let revoked = false;
let owner: string | null = null;
export function markLivexaFeedCachePrepared() { prepared = true; }
export function canUseLivexaFeedCache(userId: string | undefined): boolean {
  if (!prepared || revoked || !userId) return false;
  if (owner === null) owner = userId;
  if (owner !== userId) { revoked = true; return false; }
  return true;
}
export function revokeLivexaFeedCache() {
  revoked = true;
  prepared = false;
}
