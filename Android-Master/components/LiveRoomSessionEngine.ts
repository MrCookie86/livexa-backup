import { supabase } from '../supabaseClient';

export type LiveRoomMode = 'solo' | 'multiGuest' | 'pk';

export type LiveRoomSession = {
  roomId: string;
  roomName: string;
  hostId: string;
};

export async function startLiveRoomSession(
  roomName: string,
  mode: LiveRoomMode = 'solo'
): Promise<LiveRoomSession> {

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Authentication required');
  }

  const { data, error } = await supabase.rpc(
    'start_live_room',
    {
      p_room_name: roomName,
      p_mode: mode,
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  if (!data || typeof data !== 'string') {
    throw new Error('LIVE room registration failed');
  }

  return {
    roomId: data,
    roomName,
    hostId: authData.user.id,
  };
}

export async function endLiveRoomSession(
  roomName: string
): Promise<void> {

  const { data, error } = await supabase.rpc(
    'end_live_room',
    {
      p_room_name: roomName,
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  if (data !== true) {
    throw new Error('LIVE room was not ended');
  }
}