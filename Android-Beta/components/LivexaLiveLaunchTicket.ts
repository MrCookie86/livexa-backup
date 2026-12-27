import { supabase } from '../supabaseClient';
import { getLiveKitConnection, type LiveKitConnection, type LiveViewerRequest } from './LiveKitTokenClient';
import { createScopedLaunchTicket, launchScope, type ScopedLaunchTicket } from './LivexaScopedLaunchTicket';

export type LiveLaunchTicket = ScopedLaunchTicket<LiveKitConnection>;

async function requireAccount(expectedUserId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user.id !== expectedUserId) throw new Error('LIVE account changed');
}

export function startLiveLaunchTicket(owner: string, room: string, viewer?: LiveViewerRequest): LiveLaunchTicket {
  return createScopedLaunchTicket(launchScope(owner, room, viewer?.hostId, viewer?.streamHint), async signal => {
    await requireAccount(owner);
    if (signal.aborted) throw new Error('LIVE request cancelled');
    const result = await getLiveKitConnection(room, viewer, signal);
    await requireAccount(owner);
    if (viewer ? result.role !== 'viewer' || result.originRoomName !== room || result.originHostId !== viewer.hostId
        : result.role !== 'host' || result.roomName !== room) throw new Error('LIVE launch role or room mismatch');
    return result;
  });
}

export async function getLiveLaunchConnection(
  room: string, viewer: LiveViewerRequest | undefined,
  ticket: LiveLaunchTicket | undefined, signal: AbortSignal,
): Promise<LiveKitConnection> {
  if (ticket && !signal.aborted) {
    const { data, error } = await supabase.auth.getSession();
    const owner = data.session?.user.id;
    if (!error && owner) {
      const result = await ticket.consume(launchScope(owner, room, viewer?.hostId, viewer?.streamHint), signal);
      if (result && !signal.aborted) {
        await requireAccount(owner);
        if (signal.aborted) throw new Error('LIVE request cancelled');
        return result;
      }
    }
  }
  if (signal.aborted) throw new Error('LIVE request cancelled');
  return getLiveKitConnection(room, viewer, signal);
}
