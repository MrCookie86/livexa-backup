import { supabase } from '../supabaseClient';

export const VIDEO_BUCKET = 'livexa-video-posts';

const SIGNED_URL_TTL = 300;

type VideoPost = {
  video_url: string | null;
  thumbnail_url: string | null;
  video_object_path?: string | null;
  thumbnail_object_path?: string | null;
};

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

  const urls = new Map<string, string>();

  for (let index = 0; index < paths.length; index += 100) {
    const batch = paths.slice(index, index + 100);

    const { data, error } = await supabase.storage
      .from(VIDEO_BUCKET)
      .createSignedUrls(batch, SIGNED_URL_TTL);

    if (error) throw error;

    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl && !entry.error) {
        urls.set(entry.path, entry.signedUrl);
      }
    }
  }

  const { data: current, error: currentError } =
    await supabase.auth.getUser();

  if (currentError || current.user?.id !== uid) {
    throw new Error('Account changed.');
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