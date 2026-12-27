import { supabase } from '../supabaseClient';
import { LIVEXA_TUS_CHUNK, livexaTusEndpoint, uploadTusBytes } from './LivexaTusProtocol';

// The publishing caller must verify getUser() before invoking this helper.
// The server validates the user's JWT and applies existing storage policies.
export async function uploadLivexaVideo(
  bucket: 'livexa-video-posts' | 'livexa-stories',
  path: string,
  bytes: ArrayBuffer,
  mime: string,
  expectedUserId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  if (!path.startsWith(expectedUserId + '/') || !bytes.byteLength) throw new Error('Invalid video upload.');
  const session = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session || data.session.user.id !== expectedUserId || !data.session.access_token) {
      throw new Error('Account changed. Please sign in again.');
    }
    return data.session.access_token;
  };
  await session();
  if (bytes.byteLength <= LIVEXA_TUS_CHUNK) {
    const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: mime, upsert: false });
    if (error) throw error;
    await session();
    onProgress?.(bytes.byteLength, bytes.byteLength);
    return;
  }
  const endpoint = livexaTusEndpoint(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!publishableKey) throw new Error('Storage configuration unavailable.');
  await uploadTusBytes({
    endpoint, bucket, path, mime, bytes, onProgress,
    wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
    request: async (url, method, headers, body) => {
      const token = await session();
      const controller = new AbortController();
      // Allow slow 6 MiB transfers rather than cancelling them after a short UI timeout.
      const timeout = setTimeout(() => controller.abort(), 300000);
      try {
        const response = await fetch(url, {
          method, headers: { ...headers, Authorization: 'Bearer ' + token, apikey: publishableKey },
          ...(body ? { body } : {}), signal: controller.signal,
        });
        await session();
        return response;
      } finally { clearTimeout(timeout); }
    },
  });
  await session();
}
