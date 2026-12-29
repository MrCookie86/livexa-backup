import { supabase } from '../supabaseClient';
import { resolveAuthorizedFeedVideoPosts } from './LivexaVideoPrivacyEngine';
import { revokeLivexaFeedCache } from './LivexaFeedCacheSession';
import { purgeLivexaOfflineCache } from './LivexaOfflineFeedWindow';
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
let cacheOwner: string | null = null;
let generation = 0;

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || (cacheOwner !== null && session?.user.id !== cacheOwner)) {
    cacheOwner = null;
    generation++;
    revokeLivexaFeedCache();
    purgeLivexaOfflineCache();
    if (Platform.OS === 'android') {
      const purge = async (attempt: number) => {
        try { await clearVideoCacheAsync(); }
        catch { if (attempt < 3) setTimeout(() => { void purge(attempt + 1); }, 2000 * (attempt + 1)); }
      };
      setTimeout(() => { void purge(0); }, 1000);
    }
  }
});

// The caller has just retrieved ranked rows through RLS and checked content
// preferences. Storage signing still occurs on every request; no saved URL
// or disk file can grant access. Auth/account changes invalidate in-flight work.
export async function resolveForYouStartupMedia<T extends MediaPost>(
  posts: T[], expectedUserId: string
): Promise<T[]> {
  if (!posts.length) return [];
  const requestedGeneration = generation;
  const auth = await supabase.auth.getSession();
  if (auth.error || requestedGeneration !== generation ||
      !auth.data.session || auth.data.session.user.id !== expectedUserId) throw new Error('Account session changed.');
  cacheOwner = expectedUserId;
  const resolved = await resolveAuthorizedFeedVideoPosts(posts, expectedUserId, auth.data.session.access_token);
  if (cacheOwner !== expectedUserId || requestedGeneration !== generation) throw new Error('Account session changed.');
  return resolved;
}
