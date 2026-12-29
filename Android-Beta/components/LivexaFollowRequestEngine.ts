import { supabase } from '../supabaseClient';

export type FollowStatus =
  | 'not_following'
  | 'requested'
  | 'following';

export type FollowAction =
  | 'follow'
  | 'cancel'
  | 'unfollow';

async function verifyUser(expectedUserId: string) {
  const { data, error } = await supabase.auth.getUser();

  if (error || data.user?.id !== expectedUserId) {
    throw new Error('Please sign in again.');
  }
}

// Response ownership check only; authorization remains server-side.
async function verifyResponseOwner(expectedUserId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user.id !== expectedUserId) {
    throw new Error('Please sign in again.');
  }
}

export async function getFollowStatus(
  expectedUserId: string,
  targetId: string
): Promise<FollowStatus> {
  await verifyUser(expectedUserId);

  if (expectedUserId === targetId) {
    return 'not_following';
  }

  const [relation, request] = await Promise.all([
    supabase
      .from('profile_follows')
      .select('following_id')
      .eq('follower_id', expectedUserId)
      .eq('following_id', targetId)
      .maybeSingle(),

    supabase
      .from('livexa_follow_requests')
      .select('id')
      .eq('requester_id', expectedUserId)
      .eq('target_id', targetId)
      .maybeSingle(),
  ]);

  if (relation.error) throw relation.error;
  if (request.error) throw request.error;

  await verifyResponseOwner(expectedUserId);

  if (relation.data) return 'following';
  if (request.data) return 'requested';

  return 'not_following';
}

const pendingActions = new Set<string>();

export async function performFollowAction(
  expectedUserId: string,
  targetId: string,
  action: FollowAction
): Promise<FollowStatus> {
  if (!targetId || expectedUserId === targetId) {
    throw new Error('Invalid follow target.');
  }

  const key = `${expectedUserId}:${targetId}`;

  if (pendingActions.has(key)) {
    throw new Error('Follow action already in progress.');
  }

  pendingActions.add(key);

  try {
    await verifyUser(expectedUserId);

    const { data, error } = await supabase.rpc(
      'livexa_follow_action',
      {
        p_target_id: targetId,
        p_action: action,
      }
    );

    if (error) throw error;

    await verifyResponseOwner(expectedUserId);

    if (
      data !== 'following' &&
      data !== 'requested' &&
      data !== 'not_following'
    ) {
      throw new Error('Invalid follow response.');
    }

    return data;
  } finally {
    pendingActions.delete(key);
  }
}

export async function respondFollowRequest(
  expectedUserId: string,
  requesterId: string,
  accept: boolean
): Promise<'accepted' | 'deleted' | 'not_found'> {
  await verifyUser(expectedUserId);

  const { data, error } = await supabase.rpc(
    'livexa_respond_follow_request',
    {
      p_requester_id: requesterId,
      p_accept: accept,
    }
  );

  if (error) throw error;

  await verifyResponseOwner(expectedUserId);

  if (
    data !== 'accepted' &&
    data !== 'deleted' &&
    data !== 'not_found'
  ) {
    throw new Error('Invalid follow request response.');
  }

  return data;
}

export function followStatusLabel(status: FollowStatus) {
  if (status === 'following') return 'Following';
  if (status === 'requested') return 'Requested';
  return 'Follow';
}