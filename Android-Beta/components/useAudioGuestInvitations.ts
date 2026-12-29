import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

export type AudioGuestInvite = {
  id: string;
  room_name: string;
  inviter_id: string;
  invitee_id: string;
  seat_number: number;
  status: string;
};

export function useAudioGuestInvitations(userId: string | null) {
  const [pendingInvite, setPendingInvite] =
    useState<AudioGuestInvite | null>(null);

  useEffect(() => {
    if (!userId) {
      setPendingInvite(null);
      return;
    }

    let mounted = true;

    const refresh = async () => {
      const { data, error } = await supabase
        .from('live_invites')
        .select('id, room_name, inviter_id, invitee_id, seat_number, status')
        .eq('invitee_id', userId)
        .eq('invite_type', 'multi_guest')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) {
        console.warn('AUDIO_GUEST_INVITE_FETCH_ERROR', error.message);
        return;
      }

      if (mounted) {
        setPendingInvite((data?.[0] ?? null) as AudioGuestInvite | null);
      }
    };

    void refresh();

    const channel = supabase
      .channel(`audio-guest-invites-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'live_invites',
          filter: `invitee_id=eq.${userId}`,
        },
        () => { void refresh(); }
      )
      .subscribe();

    return () => {
      mounted = false;
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  return pendingInvite;
}
