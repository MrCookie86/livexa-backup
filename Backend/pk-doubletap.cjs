const crypto = require('node:crypto');

// LIVEXA_PK_SESSION_IDENTITY_V1
const {
  createLiveMediaIdentity
} = require('./livexa-live-identity.cjs');

const recentRequests = new Map();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROOM_PATTERN = /^live-social-[a-zA-Z0-9-]{3,110}$/;

function createPKDoubleTapHandler({
  supabase,
  supabaseAdmin,
  livekitRoomService,
  verifySessionUser,
  verifyLiveSessionBinding
}) {
  if (typeof verifyLiveSessionBinding !== 'function') {
    throw new Error('LIVE session binding verifier required');
  }
  // LIVEXA_CENTRAL_ENDPOINT_SESSION_GUARD_V1
  if (typeof verifySessionUser !== 'function') {
    throw new Error('Central session verifier required');
  }
  return async function handlePKDoubleTap(req, res, sendJSON) {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: authData, error: authError } =
        await verifySessionUser(match[1]);

      const actorId = authData?.user?.id;

      if (authError || !actorId || authData.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      // LIVEXA_PK_POLICY_ACCESS_GUARD_V1
      const {
        data: policyAllowed,
        error: policyError
      } = await supabaseAdmin.rpc(
        'livexa_user_policy_access_allowed',
        { p_user_id: actorId }
      );

      if (
        policyError ||
        typeof policyAllowed !== 'boolean'
      ) {
        return sendJSON(res, 503, {
          error: 'Policy verification unavailable'
        });
      }

      if (policyAllowed !== true) {
        return sendJSON(res, 403, {
          error: 'Policy acceptance required',
          code: 'LIVEXA_POLICY_ACCEPTANCE_REQUIRED'
        });
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk.toString('utf8');
        if (body.length > 2048) {
          return sendJSON(res, 413, { error: 'Request too large' });
        }
      }

      let input;
      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, { error: 'Invalid JSON' });
      }

      const roomName = input?.roomName;
      const requestId = input?.requestId;

      if (
        typeof roomName !== 'string' ||
        !ROOM_PATTERN.test(roomName) ||
        typeof requestId !== 'string' ||
        !UUID_PATTERN.test(requestId)
      ) {
        return sendJSON(res, 400, { error: 'Invalid request' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('id,host_id,status')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;

      if (!room) {
        return sendJSON(res, 404, { error: 'Active room not found' });
      }

      const participants = await livekitRoomService.listParticipants(roomName);

      // JWT has already passed central authentication.
      const claims = JSON.parse(
        Buffer.from(
          match[1].split('.')[1],
          'base64url'
        ).toString('utf8')
      );

      const sessionId = claims.session_id;

      const expectedIdentity = createLiveMediaIdentity(
        actorId,
        sessionId,
        process.env.LIVEKIT_API_SECRET
      );

      const viewer = participants.find(participant => {
        const identityMatches =
          participant.identity === expectedIdentity ||
          participant.identity === actorId;

        if (!identityMatches) return false;

        return verifyLiveSessionBinding(
          actorId,
          roomName,
          participant.metadata
        ) === sessionId;
      });

      if (!viewer) {
        return sendJSON(res, 403, {
          error: 'LiveKit participant not connected'
        });
      }

      const isBroadcaster = viewer.permission?.canPublish === true;

      if (!isBroadcaster && viewer.permission?.canPublish !== false) {
        return sendJSON(res, 403, {
          error: 'Participant permission unavailable'
        });
      }

      // Attribution comes from the connected LiveKit participant metadata,
      // not from the camera panel or a client-supplied recipient.
      let originMetadata;

      if (isBroadcaster) {
        // Broadcasters must own exactly one active LIVE room.
        const { data: ownRooms, error: ownRoomError } = await supabaseAdmin
          .from('live_rooms')
          .select('room_name')
          .eq('host_id', actorId)
          .eq('status', 'active')
          .limit(2);

        if (ownRoomError) throw ownRoomError;

        if (!ownRooms || ownRooms.length !== 1) {
          return sendJSON(res, 403, {
            error: 'Broadcaster origin room ambiguous or unavailable'
          });
        }

        originMetadata = {
          lsOriginRoomName: ownRooms[0].room_name,
          lsOriginHostId: actorId
        };
      } else {
        try {
          originMetadata = JSON.parse(viewer.metadata || '{}');
        } catch {
          return sendJSON(res, 403, {
            error: 'Invalid viewer attribution'
          });
        }
      }

      const originName = originMetadata?.lsOriginRoomName;
      const originHostId = originMetadata?.lsOriginHostId;

      if (
        typeof originName !== 'string' ||
        !ROOM_PATTERN.test(originName) ||
        typeof originHostId !== 'string' ||
        !UUID_PATTERN.test(originHostId)
      ) {
        return sendJSON(res, 403, { error: 'Viewer origin missing' });
      }

      const { data: originRoom, error: originError } =
        await supabaseAdmin
          .from('live_rooms')
          .select('id,room_name,host_id,status')
          .eq('room_name', originName)
          .eq('status', 'active')
          .maybeSingle();

      if (originError) throw originError;

      if (!originRoom || originRoom.host_id !== originHostId) {
        return sendJSON(res, 403, { error: 'Viewer origin not verified' });
      }
      const { data: matches, error: matchError } = await supabaseAdmin
        .from('pk_matches')
        .select('id,host_id,opponent_id,status,started_at')
        .eq('room_id', room.id)
        .eq('status', 'active')
        .limit(2);

      if (matchError) throw matchError;

      if (!matches || matches.length !== 1) {
        return sendJSON(res, 409, { error: 'No unique active PK match' });
      }

      const pkMatch = matches[0];
      if (
        (isBroadcaster
          ? actorId !== pkMatch.host_id && actorId !== pkMatch.opponent_id
          : originMetadata.lsMatchId !== pkMatch.id) ||
        (originRoom.host_id !== pkMatch.host_id &&
         originRoom.host_id !== pkMatch.opponent_id)
      ) {
        return sendJSON(res, 403, { error: 'PK viewer attribution mismatch' });
      }


      if (
        room.host_id !== pkMatch.host_id &&
        room.host_id !== pkMatch.opponent_id
      ) {
        return sendJSON(res, 403, { error: 'Invalid PK room owner' });
      }

      const startedAt = Date.parse(pkMatch.started_at);
      const now = Date.now();

      if (
        !Number.isFinite(startedAt) ||
        now < startedAt ||
        now >= startedAt + 240000
      ) {
        return sendJSON(res, 409, { error: 'PK scoring window closed' });
      }

      // This endpoint currently credits the verified room owner only.
      // Do not use it for opponent-origin viewers until attribution exists.
      const rateKey = `${actorId}:${room.id}`;
      const lastRequest = recentRequests.get(rateKey) || 0;

      if (now - lastRequest < 500) {
        return sendJSON(res, 429, { error: 'Too many taps' });
      }

      recentRequests.set(rateKey, now);

      if (recentRequests.size > 10000) {
        for (const [key, timestamp] of recentRequests) {
          if (now - timestamp > 60000) recentRequests.delete(key);
        }
      }

      const { data, error } = await supabaseAdmin.rpc(
        'pk_award_verified_double_tap_v2',
        {
          p_stream_room_name: roomName,
          p_origin_room_name: originRoom.room_name,
          p_actor_id: actorId,
          p_request_id: requestId
        }
      );

      if (error) {
        console.error('[PKDoubleTap] RPC failed:', error.message);
        return sendJSON(res, 409, { error: 'PK scoring rejected' });
      }

      return sendJSON(res, 200, data);
    } catch (error) {
      console.error('[PKDoubleTap] Error:', error?.message);
      return sendJSON(res, 500, { error: 'Double Tap request failed' });
    }
  };
}

module.exports = { createPKDoubleTapHandler };
