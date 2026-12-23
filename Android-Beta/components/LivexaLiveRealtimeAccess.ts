import { supabase } from '../supabaseClient';

export async function waitForLiveRealtimeAccess(
  roomName: string,
  isClosed: () => boolean
): Promise<boolean> {
  const { data: initial } = await supabase.auth.getSession();
  const token = initial.session?.access_token;

  if (!token) return false;

  for (let attempt = 0; attempt < 40; attempt++) {
    if (isClosed()) return false;

    const { data: current } = await supabase.auth.getSession();
    if (current.session?.access_token !== token) return false;

    const { data, error } = await supabase.rpc(
      'livexa_can_access_live_realtime',
      { p_room_name: roomName }
    );

    if (isClosed()) return false;

    if (!error && data === true) {
      const { data: latest } = await supabase.auth.getSession();
      return !isClosed() &&
        latest.session?.access_token === token;
    }

    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return false;
}