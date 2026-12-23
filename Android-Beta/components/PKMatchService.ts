import { supabase } from '../supabaseClient';

export type PKMatch = {
  id: string;
  room_id: string;
  host_id: string;
  opponent_id: string;
  initiator_id?: string | null;
  invitation_expires_at?: string | null;
  host_score: number;
  opponent_score: number;
  status: 'pending' | 'active' | 'ended' | 'cancelled';
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
};

export async function getPendingPKInvitations(userId: string) {
  const { data, error } = await supabase
    .from('pk_matches')
    .select('*, live_rooms!pk_matches_room_id_fkey!inner(status)')
    .or(`host_id.eq.${userId},opponent_id.eq.${userId}`)
    .neq('initiator_id', userId)
    .gt('invitation_expires_at', new Date().toISOString())
    .eq('status', 'pending')
    .eq('live_rooms.status', 'active')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as PKMatch[];
}

export async function acceptPKInvitation(matchId: string) {
  const { data, error } = await supabase.rpc('accept_pk_match', {
    p_match_id: matchId,
  });

  if (error) throw error;
  return data === true;
}

export async function rejectPKInvitation(matchId: string) {
  const { data, error } = await supabase.rpc('reject_pk_match', {
    p_match_id: matchId,
  });

  if (error) throw error;
  return data === true;
}

export async function createPKInvitation(
  roomId: string,
  opponentId: string
): Promise<PKMatch> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Login required');
  }

  if (authData.user.id === opponentId) {
    throw new Error('Cannot invite yourself');
  }

  const { data, error } = await supabase
    .from('pk_matches')
    .insert({
      room_id: roomId,
      host_id: authData.user.id,
      opponent_id: opponentId,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw error;

  return data as PKMatch;
}

export type PKOpponentProfile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

export async function searchPKOpponents(
  username: string
): Promise<PKOpponentProfile[]> {
  const query = username.trim().replace(/^@/, '');

  if (query.length < 2) return [];

  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    throw new Error('Login required');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .ilike('username', `%${query.replace(/[%_\\]/g, '\\$&')}%`)
    .neq('id', authData.user.id)
    .limit(15);

  if (error) throw error;

  return (data ?? []) as PKOpponentProfile[];
}

export async function getPKLiveRoomName(roomId: string): Promise<string> {
  const { data, error } = await supabase
    .from('live_rooms')
    .select('room_name')
    .eq('id', roomId)
    .eq('status', 'active')
    .single();

  if (error) throw error;
  if (!data?.room_name) throw new Error('Active PK room not found');

  return data.room_name;
}
// Only the original LIVE host may request a rematch after a verified ended match.
export async function requestPKRematch(previousMatchId: string): Promise<string> {
  const { data, error } = await supabase.rpc('request_pk_rematch', {
    p_previous_match_id: previousMatchId,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== 'string' || !data) throw new Error('Rematch invitation not confirmed');
  return data;
}
