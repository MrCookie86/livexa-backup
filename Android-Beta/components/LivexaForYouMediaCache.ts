import { supabase } from '../supabaseClient';
import { resolveVideoPosts } from './LivexaVideoPrivacyEngine';
import { isFreshProfileVideoUrl } from './LivexaProfilePlayerPool';

type MediaPost = {
  id: string;
  user_id: string;
  video_url: string | null;
  thumbnail_url: string | null;
  video_object_path?: string | null;
  thumbnail_object_path?: string | null;
};

type CachedMedia = {
  video: string;
  thumbnail: string | null;
};

const cache = new Map<string, CachedMedia>();
let cacheOwner: string | null = null;

const MAX_CACHE = 80;

function postKey(post: MediaPost) {
  return JSON.stringify([
    post.id,
    post.user_id,
    post.video_object_path ?? null,
    post.thumbnail_object_path ?? null,
  ]);
}

export async function resolveForYouStartupMedia<
  T extends MediaPost
>(
  posts: T[],
  expectedUserId: string
): Promise<T[]> {
  if (!posts.length) return [];

  const auth = await supabase.auth.getSession();

  if (
    auth.error ||
    auth.data.session?.user.id !== expectedUserId
  ) {
    throw new Error('Account session changed.');
  }

  if (cacheOwner !== expectedUserId) {
    cache.clear();
    cacheOwner = expectedUserId;
  }

  const results = new Map<string, T>();
  const missing: T[] = [];

  for (const post of posts) {
    const key = postKey(post);
    const media = cache.get(key);

    const valid =
      !!post.video_object_path &&
      !!media &&
      isFreshProfileVideoUrl(media.video) &&
      (
        !post.thumbnail_object_path ||
        isFreshProfileVideoUrl(media.thumbnail)
      );

    if (valid && media) {
      results.set(post.id, {
        ...post,
        video_url: media.video,
        thumbnail_url: media.thumbnail,
      });

      // Keep recently used entries near the end.
      cache.delete(key);
      cache.set(key, media);

    } else {
      cache.delete(key);
      missing.push(post);
    }
  }

  if (missing.length) {
    const resolved = await resolveVideoPosts(missing);

    const current = await supabase.auth.getSession();

    if (
      current.data.session?.user.id !== expectedUserId ||
      cacheOwner !== expectedUserId
    ) {
      throw new Error('Account session changed.');
    }

    for (const post of resolved) {
      results.set(post.id, post);

      if (
        post.video_object_path &&
        isFreshProfileVideoUrl(post.video_url)
      ) {
        cache.set(postKey(post), {
          video: post.video_url,
          thumbnail: post.thumbnail_url,
        });
      }
    }
  }

  while (cache.size > MAX_CACHE) {
    const first = cache.keys().next();

    if (first.done) break;

    cache.delete(first.value);
  }

  const finalAuth = await supabase.auth.getSession();

  if (
    finalAuth.data.session?.user.id !== expectedUserId ||
    cacheOwner !== expectedUserId
  ) {
    throw new Error('Account session changed.');
  }

  return posts.map(post =>
    results.get(post.id) ?? {
      ...post,
      video_url: null,
      thumbnail_url: null,
    }
  );
}