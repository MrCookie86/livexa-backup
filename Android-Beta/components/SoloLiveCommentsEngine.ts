import { supabase } from '../supabaseClient';
import { waitForLiveRealtimeAccess } from './LivexaLiveRealtimeAccess';

// SOLO_LIVE_COMMENTS_ENGINE_V1

export type SoloRealtimeComment = {
  id: string;
  userId?: string;
  text: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  gifterLevel?: number;
};

export function createSoloLiveCommentsChannel(
  roomName: string,
  onComment: (comment: SoloRealtimeComment) => void,
  onPremiumEntrance?: (eventId: string) => void
) {
  if (!/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName)) {
    throw new Error('Invalid LIVE room name');
  }

  let connected = false;
  let closed = false;

  const channel = supabase.channel(
    `solo-live-comments:${roomName}`,
    {
      config: {
        private: true, broadcast: { self: true },
      },
    }
  );

  // Only the server record supplies identity and comment content.
  const receive = async (payload: any, kind: string) => {
    if (closed || typeof payload?.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.id)) return;
    const { data, error } = await supabase.rpc('livexa_verify_comment_identity_v1', {
      p_room: roomName, p_id: payload.id, p_kind: kind,
    });
    if (closed || error || !data || data.id !== payload.id) return;
    onComment(data as SoloRealtimeComment);
  };
  channel.on('broadcast', { event: 'comment' }, ({ payload }) => {
    void receive(payload, 'comment').catch(error => console.warn('[LiveCommentVerify]', error));
  });
  channel.on('broadcast', { event: 'viewer_join' }, ({ payload }) => {
    void receive(payload, 'viewer_join').catch(error => console.warn('[LiveCommentVerify]', error));
  });
  const register = async (comment: SoloRealtimeComment, kind: string) => {
    const { data, error } = await supabase.rpc('livexa_register_comment_identity_v1', {
      p_room: roomName, p_text: comment.text.trim(), p_kind: kind,
      p_level: Number.isInteger(comment.gifterLevel) ? comment.gifterLevel : null,
    });
    if (error || typeof data !== 'string' || closed) throw new Error(error?.message || 'Comment registration failed.');
    return { id: data };
  };
  // Premium entrance broadcasts only the server-created event ID.
  channel.on(
    'broadcast',
    { event: 'premium_entrance' },
    ({ payload }) => {
      if (
        typeof payload?.eventId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.eventId)
      ) return;

      onPremiumEntrance?.(payload.eventId);
    }
  );
  void waitForLiveRealtimeAccess(roomName, () => closed)
    .then(allowed => {
      if (!allowed || closed) return;
      channel.subscribe(status => {
        connected = !closed && status === 'SUBSCRIBED';
      });
    })
    .catch(error => console.warn('[LiveCommentsAccess]', error));

  return {
    async sendPremiumEntrance(eventId: string) {
      if (!connected) {
        throw new Error('LIVE comments are not connected.');
      }

      const result = await channel.send({
        type: 'broadcast',
        event: 'premium_entrance',
        payload: { eventId },
      });

      if (result !== 'ok') {
        throw new Error('Premium entrance broadcast failed.');
      }
    },
    async send(comment: SoloRealtimeComment) {
      if (!connected) {
        throw new Error('LIVE comments are not connected.');
      }

      const text = comment.text.trim();

      if (!text || text.length > 300) {
        throw new Error('Comment must be 1–300 characters.');
      }

      const result = await channel.send({
        type: 'broadcast',
        event: 'comment',
        payload: await register({ ...comment, text }, 'comment'),
      });

      if (result !== 'ok') {
        throw new Error('Unable to send LIVE comment.');
      }
    },

    async sendViewerJoin(comment: SoloRealtimeComment) {
      if (!connected) {
        await new Promise<void>((resolve, reject) => {
          let attempts = 0;
          const timer = setInterval(() => {
            if (connected) {
              clearInterval(timer);
              resolve();
            } else if (++attempts >= 30) {
              clearInterval(timer);
              reject(new Error('LIVE comments connection unavailable.'));
            }
          }, 200);
        });
      }

      if (comment.text !== 'joined the LIVE') {
        throw new Error('Invalid viewer join notification.');
      }

      const result = await channel.send({
        type: 'broadcast',
        event: 'viewer_join',
        payload: await register(comment, 'viewer_join'),
      });

      if (result !== 'ok') {
        throw new Error('Unable to broadcast viewer join.');
      }
    },
    close() {
      closed = true;
      connected = false;
      return supabase.removeChannel(channel);
    },
  };
}