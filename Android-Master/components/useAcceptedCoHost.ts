import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import type { CoHostInvite } from './CoHostInviteService';

export function useAcceptedCoHost(
  userId: string | null,
  roomName: string | null
) {
  const [acceptedInvite, setAcceptedInvite] =
    useState<CoHostInvite | null>(null);

  useEffect(() => {
    if (!userId || !roomName) {
      setAcceptedInvite(null);
      return;
    }

    let mounted = true;

    const refresh = async () => {
      try {
        const { data, error } = await supabase
          .from('live_invites')
          .select('*')
          .eq('inviter_id', userId)
          .eq('room_name', roomName)
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .is('cohost_ended_at', null)
          .order('responded_at', { ascending: false })
          .limit(1);

        if (error) throw error;

        if (mounted) {
          setAcceptedInvite(data?.[0] ?? null);
        }
      } catch (error) {
        console.warn('COHOST_ACCEPT_CHECK_FAILED', error);
      }
    };

    void refresh();

    const channel = supabase
      .channel(`accepted-cohost-${userId}-${roomName}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'live_invites',
          filter: `inviter_id=eq.${userId}`,
        },
        () => {
          void refresh();
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      void supabase.removeChannel(channel);
    };
  }, [userId, roomName]);

  return acceptedInvite;
}
