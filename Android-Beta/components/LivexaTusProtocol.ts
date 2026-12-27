// NET01: bounded, sequential TUS chunks; no overwrite or persisted credentials.
export const LIVEXA_TUS_CHUNK = 6 * 1024 * 1024;
const RETRY_DELAYS = [1000, 3000, 5000, 10000, 20000];
type RequestFn = (url: string, method: string, headers: Record<string, string>, body?: ArrayBuffer) => Promise<Response>;
type WaitFn = (ms: number) => Promise<void>;
class TransferError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) { super(message); this.retryable = retryable; }
}
function statusError(response: Response) {
  const code = response.status;
  return new TransferError('Video upload HTTP ' + code, code === 408 || code === 423 || code === 429 || code >= 500);
}
function offsetOf(response: Response, total: number): number {
  const raw = response.headers.get('Upload-Offset');
  const value = raw !== null && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < 0 || value > total) throw new TransferError('Invalid upload offset.', false);
  return value;
}
function metadataValue(value: string) {
  // Bucket/object/MIME strings are intentionally ASCII; reject anything else.
  if (!/^[\x20-\x7e]+$/.test(value)) throw new TransferError('Invalid upload metadata.', false);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < value.length; i += 3) {
    const a = value.charCodeAt(i), b = value.charCodeAt(i + 1) || 0, c = value.charCodeAt(i + 2) || 0;
    result += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)]
      + (i + 1 < value.length ? alphabet[((b & 15) << 2) | (c >> 6)] : '=')
      + (i + 2 < value.length ? alphabet[c & 63] : '=');
  }
  return result;
}
export function livexaTusEndpoint(projectUrl: string) {
  const project = new URL(projectUrl);
  const match = /^([a-z0-9]+)\.supabase\.co$/.exec(project.hostname);
  if (project.protocol !== 'https:' || !match || project.port || project.username || project.password || project.pathname !== '/' || project.search || project.hash) {
    throw new Error('Hosted Supabase upload endpoint is not configured.');
  }
  return 'https://' + match[1] + '.storage.supabase.co/storage/v1/upload/resumable';
}
export async function uploadTusBytes({
  endpoint, bucket, path, mime, bytes, request, wait, onProgress,
}: {
  endpoint: string; bucket: string; path: string; mime: string; bytes: ArrayBuffer;
  request: RequestFn; wait: WaitFn; onProgress?: (done: number, total: number) => void;
}) {
  const total = bytes.byteLength;
  if (!total) throw new Error('Empty upload.');
  const base = new URL(endpoint);
  const version = {'Tus-Resumable': '1.0.0'};
  const metadata = [
    ['bucketName', bucket], ['objectName', path], ['contentType', mime], ['cacheControl', '3600'],
  ].map(([name, value]) => name + ' ' + metadataValue(value)).join(',');
  // Create without bytes: on an ambiguous creation failure do not retry or publish.
  const created = await request(endpoint, 'POST', {
    ...version, 'Upload-Length': String(total), 'Upload-Metadata': metadata,
  });
  if (created.status !== 201) throw statusError(created);
  const location = created.headers.get('Location');
  if (!location) throw new TransferError('Upload location missing.', false);
  const target = new URL(location, endpoint);
  if (target.origin !== base.origin || target.username || target.password || target.hash ||
      !target.pathname.startsWith(base.pathname + '/')) throw new TransferError('Untrusted upload location.', false);
  const uploadUrl = target.href;
  let offset = 0;
  let failures = 0;
  let verifyOffset = false;
  onProgress?.(0, total);
  while (offset < total) {
    try {
      if (verifyOffset) {
        const head = await request(uploadUrl, 'HEAD', version);
        if (!head.ok) throw statusError(head);
        const confirmed = offsetOf(head, total);
        const length = head.headers.get('Upload-Length');
        if (length !== null && length !== String(total)) throw new TransferError('Upload length changed.', false);
        if (confirmed < offset || confirmed > Math.min(total, offset + LIVEXA_TUS_CHUNK)) {
          throw new TransferError('Unexpected upload offset.', false);
        }
        if (confirmed > offset) failures = 0;
        offset = confirmed;
        onProgress?.(offset, total);
        verifyOffset = false;
        if (offset === total) break;
      }
      const end = Math.min(total, offset + LIVEXA_TUS_CHUNK);
      const response = await request(uploadUrl, 'PATCH', {
        ...version, 'Content-Type': 'application/offset+octet-stream',
        'Upload-Offset': String(offset),
      }, bytes.slice(offset, end));
      if (response.status !== 204) throw statusError(response);
      const confirmed = offsetOf(response, total);
      if (confirmed !== end) throw new TransferError('Unexpected completed chunk offset.', false);
      offset = confirmed;
      failures = 0;
      onProgress?.(offset, total);
    } catch (error) {
      // No retry for authorization, malformed responses, or invalid offsets.
      if (error instanceof TransferError && !error.retryable) throw error;
      if (!(error instanceof TransferError) && !(error instanceof TypeError) &&
          !(error instanceof Error && error.name === 'AbortError')) throw error;
      if (failures >= RETRY_DELAYS.length) throw new Error('Upload interrupted. Please retry when your connection improves.');
      await wait(RETRY_DELAYS[failures++]);
      verifyOffset = true;
    }
  }
}
