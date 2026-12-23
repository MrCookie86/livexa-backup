import { supabase } from '../supabaseClient';

type RefreshListener = (ownerId: string) => void;

const listeners = new Set<RefreshListener>();

export function subscribeForYouRefresh(
  listener: RefreshListener
) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export async function refreshForYouRecommendations(
  expectedOwnerId: string
) {
  const before = await supabase.auth.getSession();

  if (
    before.error ||
    before.data.session?.user.id !== expectedOwnerId
  ) {
    throw new Error('Account session changed');
  }

  const { data, error } = await supabase.rpc(
    'livexa_refresh_for_you',
    {
      p_expected_user_id: expectedOwnerId,
    }
  );

  if (error) throw error;

  if (
    typeof data !== 'string' ||
    !Number.isFinite(Date.parse(data))
  ) {
    throw new Error('Invalid refresh confirmation');
  }

  const after = await supabase.auth.getSession();

  if (
    after.error ||
    after.data.session?.user.id !== expectedOwnerId
  ) {
    throw new Error('Account session changed');
  }

  for (const listener of Array.from(listeners)) {
    try {
      listener(expectedOwnerId);
    } catch {
      // A local listener must not invalidate a saved reset.
    }
  }

  return data;
}