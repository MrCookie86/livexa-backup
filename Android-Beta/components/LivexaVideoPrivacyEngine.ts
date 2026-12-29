import { supabase } from '../supabaseClient';

export const VIDEO_BUCKET = 'livexa-video-posts';

const SIGNED_URL_TTL = 300;

type VideoPost = {
  video_url: string | null;
  thumbnail_url: string | null;
  video_object_path?: string | null;
  thumbnail_object_path?: string | null;
};

// Share only concurrent signing requests for the same authenticated user,
// access token and exact object set. Never retain completed authorization grants.
const pendingSigning = new Map<string, Promise<Map<string, string>>>();

async function signPaths(paths: string[], scope: string): Promise<Map<string, string>> {
  const key = JSON.stringify([scope, paths]);
  const existing = pendingSigning.get(key);
  if (existing) return existing;
  const task = (async () => {
    const urls = new Map<string, string>();
    for (let index = 0; index < paths.length; index += 100) {
      const { data, error } = await supabase.storage.from(VIDEO_BUCKET)
        .createSignedUrls(paths.slice(index, index + 100), SIGNED_URL_TTL);
      if (error) throw error;
      for (const entry of data ?? []) {
        if (entry.path && entry.signedUrl && !entry.error) urls.set(entry.path, entry.signedUrl);
      }
    }
    return urls;
  })();
  pendingSigning.set(key, task);
  try { return await task; }
  finally { if (pendingSigning.get(key) === task) pendingSigning.delete(key); }
}

export async function resolveVideoPosts<T extends VideoPost>(
  posts: T[]
): Promise<T[]> {
  if (!posts.length) return [];

  const { data: auth, error: authError } =
    await supabase.auth.getUser();

  if (authError || !auth.user) {
    throw new Error('Please sign in again.');
  }

  const uid = auth.user.id;

  const paths = Array.from(new Set(
    posts.flatMap(post => [
      post.video_object_path,
      post.thumbnail_object_path,
    ]).filter((path): path is string => !!path)
  ));

  const session = await supabase.auth.getSession();
  if (session.error || session.data.session?.user.id !== uid) {
    throw new Error('Account changed.');
  }
  const token = session.data.session.access_token;
  const urls = await signPaths(paths.sort(), JSON.stringify([uid, token]));

  const { data: current, error: currentError } =
    await supabase.auth.getUser();

  if (currentError || current.user?.id !== uid) {
    throw new Error('Account changed.');
  }

  const finalSession = await supabase.auth.getSession();
  if (finalSession.error || finalSession.data.session?.user.id !== uid ||
      finalSession.data.session.access_token !== token) {
    throw new Error('Account session changed.');
  }

  return posts.map(post => ({
    ...post,
    video_url: post.video_object_path
      ? urls.get(post.video_object_path) ?? null
      : null,
    thumbnail_url: post.thumbnail_object_path
      ? urls.get(post.thumbnail_object_path) ?? null
      : null,
  }));
}
// Feed-only fast path: the root policy gate, ranked/post RLS checks and
// preference RPC are authoritative; storage signs against the current JWT.
// Unlike the general resolver (unchanged above), no duplicate remote getUser
// round trips are needed. Never reuse a lease across a token/account change.
export async function resolveAuthorizedFeedVideoPosts<T extends VideoPost>(
  posts: T[], expectedUserId: string, expectedToken: string,
): Promise<T[]> {
  const verify = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session || data.session.user.is_anonymous ||
        data.session.user.id !== expectedUserId || data.session.access_token !== expectedToken) {
      throw new Error('Account session changed.');
    }
  };
  await verify();
  const paths = Array.from(new Set(posts.flatMap(post => [
    post.video_object_path, post.thumbnail_object_path,
  ]).filter((path): path is string => !!path)));
  const urls = await signPaths(paths.sort(), JSON.stringify([expectedUserId, expectedToken]));
  await verify();
  return posts.map(post => ({
    ...post,
    video_url: post.video_object_path ? urls.get(post.video_object_path) ?? null : null,
    thumbnail_url: post.thumbnail_object_path ? urls.get(post.thumbnail_object_path) ?? null : null,
  }));
}
