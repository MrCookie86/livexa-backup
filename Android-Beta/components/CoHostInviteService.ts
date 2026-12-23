import { getConnectedLiveHostIds } from './LiveKitTokenClient';
import { supabase } from '../supabaseClient';

export type CoHostInvite = {
  id: string;
  room_name: string;
  inviter_id: string;
  invitee_id: string;
  status: string;
  created_at: string;
  responded_at: string | null;
};

export async function sendCoHostInvite(
  roomName: string,
  inviteeId: string
): Promise<CoHostInvite> {
  const { data: auth, error: authError } = await supabase.auth.getUser();

  if (authError || !auth.user) {
    throw new Error('Login required');
  }

  if (!roomName.trim()) {
    throw new Error('Active LIVE room required');
  }

  if (auth.user.id === inviteeId) {
    throw new Error('Cannot invite yourself');
  }

  // SOLO_COHOST_ACTIVE_HOST_CHECK_V1
  const { data: activeHost, error: activeHostError } = await supabase
    .from('live_rooms')
    .select('id')
    .eq('host_id', inviteeId)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (activeHostError) throw new Error(activeHostError.message);
  if (!activeHost) {
    throw new Error('This creator is not currently LIVE.');
  }
    // COHOST_INVITE_CONNECTED_CHECK_V1
  const connectedHosts = await getConnectedLiveHostIds();

  if (!connectedHosts.has(inviteeId)) {
    throw new Error('This creator is not currently LIVE.');
  }
const { data, error } = await supabase
    .from('live_invites')
    .insert({
      room_name: roomName,
      inviter_id: auth.user.id,
      invitee_id: inviteeId,
      invite_type: 'cohost',
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as CoHostInvite;
}

export async function getCoHostInvites(
  userId: string
): Promise<CoHostInvite[]> {
  const { data, error } = await supabase
    .from('live_invites')
    .select('*')
    .eq('invitee_id', userId)
    .eq('invite_type', 'cohost')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as CoHostInvite[];
}

export async function respondToCoHostInvite(
  inviteId: string,
  accept: boolean
): Promise<CoHostInvite> {
  const { data, error } = await supabase
    .from('live_invites')
    .update({
      status: accept ? 'accepted' : 'rejected',
    })
    .eq('id', inviteId)
    .eq('status', 'pending')
    .select('*')
    .single();

  if (error) throw error;
  return data as CoHostInvite;
}
