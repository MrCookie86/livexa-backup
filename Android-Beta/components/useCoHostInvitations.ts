import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import {
  CoHostInvite,
  getCoHostInvites,
} from './CoHostInviteService';

export function useCoHostInvitations(userId: string | null) {
  const [pendingInvite, setPendingInvite] = useState<CoHostInvite | null>(null);

  useEffect(() => {
    if (!userId) {
      setPendingInvite(null);
      return;
    }

    let mounted = true;

    const refresh = async () => {
      try {
        const invites = await getCoHostInvites(userId);
        if (mounted) {
          setPendingInvite(invites[0] ?? null);
        }
      } catch (error) {
        console.warn('COHOST_INVITE_CHECK_FAILED', error);
      }
    };

    void refresh();

    const channel = supabase
      .channel(`cohost-invites-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'live_invites',
          filter: `invitee_id=eq.${userId}`,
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
  }, [userId]);

  return pendingInvite;
}
