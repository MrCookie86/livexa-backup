import { Alert as LivexaFollowAlert } from 'react-native';
import { getFollowStatus, performFollowAction } from './LivexaFollowRequestEngine';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabaseClient';

// MULTIGUEST_REAL_FOLLOW_V1
export function useMultiGuestFollow(guestIds: string[]) {
  const key = useMemo(
    () => [...new Set(guestIds.filter(Boolean))].sort().join(','),
    [guestIds.join(',')]
  );

  const [myId, setMyId] = useState<string | null>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const { data: auth, error: authError } =
      await supabase.auth.getUser();

    if (authError || !auth.user) {
      setMyId(null);
      setFollowingIds([]);
      setReady(false);
      return;
    }

    const id = auth.user.id;
    setMyId(id);

    const ids = key.split(',').filter(Boolean);

    if (!ids.length) {
      setFollowingIds([]);
      setReady(true);
      return;
    }

    const { data, error } = await supabase
      .from('profile_follows')
      .select('following_id')
      .eq('follower_id', id)
      .in('following_id', ids);

    if (error) {
      console.warn('[MultiGuestFollow] Read failed:', error.message);
      setReady(false);
      return;
    }

    setFollowingIds((data ?? []).map(row => row.following_id));
    setReady(true);
  }, [key]);

  useEffect(() => {
    let active = true;
    setReady(false);

    const sync = () => {
      if (active) void refresh();
    };

    sync();

    const channel = supabase
      .channel('multiguest-follow-' + Math.random().toString(36).slice(2))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profile_follows',
        },
        sync
      )
      .subscribe();

    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state === 'active') sync();
      }
    );

    // Reconcile missed DELETE events while LIVE remains open.
    const timer = setInterval(sync, 15000);

    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  const follow = useCallback(async (guestId: string) => {
    if (!ready || !myId || guestId === myId ||
        followingIds.includes(guestId) || busyId) return;

    setBusyId(guestId);

    try {
      const status = await getFollowStatus(myId, guestId);

      if (status === 'requested') {
        const cancel = await new Promise<boolean>(resolve => {
          LivexaFollowAlert.alert(
            'Follow request pending',
            'Would you like to cancel your follow request?',
            [
              { text: 'Keep request', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Cancel request', style: 'destructive', onPress: () => resolve(true) },
            ],
            { cancelable: false }
          );
        });

        if (cancel) {
          await performFollowAction(myId, guestId, 'cancel');
        }
      } else if (status !== 'following') {
        const result = await performFollowAction(myId, guestId, 'follow');

        if (result === 'requested') {
          LivexaFollowAlert.alert(
            'Request sent',
            'Waiting for account approval.'
          );
        }
      }

      await refresh();
    } catch (error: any) {
      console.warn('[MultiGuestFollow] Follow failed:', error?.message);
    } finally {
      setBusyId(null);
    }
  }, [ready, myId, followingIds, busyId, refresh]);

  return {
    myId,
    ready,
    busyId,
    followingIds,
    follow,
  };
}
