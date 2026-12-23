import { supabase } from '../supabaseClient';
import { VIDEO_BUCKET } from './LivexaVideoPrivacyEngine';

type Visibility = 'account' | 'only_me';

export async function setOwnVideoVisibility(
  userId: string,
  postId: string,
  visibility: Visibility,
) {
  const { error } = await supabase.rpc(
    'livexa_set_own_video_visibility',
    {
      p_expected_user_id: userId,
      p_post_id: postId,
      p_visibility: visibility,
    }
  );

  if (error) throw error;
}

export async function deleteOwnVideo(
  userId: string,
  postId: string,
) {
  const { error } = await supabase.rpc(
    'livexa_delete_own_video',
    {
      p_expected_user_id: userId,
      p_post_id: postId,
    }
  );

  if (error) throw error;
}

const cleanupRequests = new Map<string, Promise<boolean>>();

export function cleanupDeletedVideoMedia(userId: string): Promise<boolean> {
  const existing = cleanupRequests.get(userId);
  if (existing) return existing;

  const task = (async () => {
    try {
      const { data: auth } = await supabase.auth.getSession();

      if (auth.session?.user.id !== userId) return false;

      const { data, error } = await supabase.rpc(
        'livexa_pending_video_cleanup',
        { p_expected_user_id: userId }
      );

      if (error) throw error;

      const paths = (data ?? []).map(
        (row: { object_path: string }) => row.object_path
      ).filter((path: string) => path.startsWith(`${userId}/`));

      if (!paths.length) return true;

      const { data: current } = await supabase.auth.getSession();

      if (current.session?.user.id !== userId) return false;

      // Storage API removes actual media, not just database metadata.
      await supabase.storage.from(VIDEO_BUCKET).remove(paths);

      const { error: finishError } = await supabase.rpc(
        'livexa_finish_video_cleanup',
        {
          p_expected_user_id: userId,
          p_paths: paths,
        }
      );

      if (finishError) throw finishError;

      const { data: remaining, error: remainingError } = await supabase.rpc(
        'livexa_pending_video_cleanup',
        { p_expected_user_id: userId }
      );

      if (remainingError) throw remainingError;

      return !remaining?.length;
    } catch {
      // A durable cleanup receipt is kept for the next retry.
      return false;
    }
  })();

  cleanupRequests.set(userId, task);

  void task.finally(() => {
    cleanupRequests.delete(userId);
  });

  return task;
}