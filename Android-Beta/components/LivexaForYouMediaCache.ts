import { supabase } from '../supabaseClient';
import { resolveVideoPosts } from './LivexaVideoPrivacyEngine';
import { isFreshProfileVideoUrl } from './LivexaProfilePlayerPool';
import { revokeLivexaFeedCache } from './LivexaFeedCacheSession';
import { clearVideoCacheAsync } from 'expo-video';
import { Platform } from 'react-native';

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
let generation = 0;

// The auth event callback performs no Supabase calls. Clear signed URL grants
// synchronously; best-effort disk purge follows native player disposal.
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || (cacheOwner !== null && session?.user.id !== cacheOwner)) {
    cache.clear();
    cacheOwner = null;
    generation++;
    revokeLivexaFeedCache();
    if (Platform.OS === 'android') {
      const purge = async (attempt: number) => {
        try { await clearVideoCacheAsync(); }
        catch {
          if (attempt < 3) setTimeout(() => { void purge(attempt + 1); }, 2000 * (attempt + 1));
        }
      };
      setTimeout(() => { void purge(0); }, 1000);
    }
  }
});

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

  const requestedGeneration = generation;
  const auth = await supabase.auth.getSession();

  if (
    auth.error || requestedGeneration !== generation ||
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
      cacheOwner !== expectedUserId || requestedGeneration !== generation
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
    cacheOwner !== expectedUserId || requestedGeneration !== generation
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