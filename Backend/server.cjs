const http = require('node:http');
const { createClient } = require('@supabase/supabase-js');
const { AccessToken, RoomServiceClient, WebhookReceiver } = require('livekit-server-sdk');
const { createPKDoubleTapHandler } = require('./pk-doubletap.cjs');
const { resolvePKViewerRoute } = require('./pk-viewer-routing.cjs');
const { resolveStrictViewerRoute } = require('./livexa-strict-viewer-route.cjs');
const { createLivePresence } = require('./livexa-live-presence.cjs');
const { GUEST_ABSENCE_GRACE_MS, observeAbsence, absenceDue, pruneAbsence, clearRoomAbsence, TemporaryLiveRouteError } = require('./livexa-live-recovery-policy.cjs');
const { createVerifiedGiftPublisher } = require('./gift-publisher.cjs');

const required = [
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
  'LIVEKIT_WS_URL'
];

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing configuration: ${key}`);
  }
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
);

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
);

const livekitHttpUrl = process.env.LIVEKIT_WS_URL
  .replace(/^wss:/, 'https:')
  .replace(/^ws:/, 'http:');

const livekitRoomService = new RoomServiceClient(
  livekitHttpUrl,
  process.env.LIVEKIT_API_KEY,
  process.env.LIVEKIT_API_SECRET
);
const livexaLivePresence = process.env.LIVEXA_CLOUDFLARE_RUNTIME === 'true'
  ? require('./cloud-presence-client.cjs').createPresenceClient()
  : createLivePresence({
      admin: supabaseAdmin, roomService: livekitRoomService,
      resolveBinding: livexaResolveParticipantSession,
      isPreview: livexaIsPreviewIdentity
    });
const sendJSON = (res, status, data) => {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
};

// LIVEXA_PU05_GLOVE_V1
const {createGloveHandler,paths:livexaGlovePaths}=require('./livexa-pk-glove.cjs');
const handleLivexaGlove=createGloveHandler({
  admin:supabaseAdmin,roomService:livekitRoomService,
  verifyUser:livexaGetPolicyVerifiedSessionUser,
  resolveBinding:livexaResolveParticipantSession,
  isPreview:livexaIsPreviewIdentity,
  resolveRoute:resolvePKViewerRoute,
  userClient:jwt=>createClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{
    accessToken:async()=>jwt,
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  })
});
const handlePKDoubleTap = createPKDoubleTapHandler({
  supabase,
  supabaseAdmin,
  livekitRoomService,
  verifySessionUser: livexaGetVerifiedSessionUser,
  verifyLiveSessionBinding: livexaVerifyLiveSessionBinding
});
// AUDIO_GUEST_AUTO_RELEASE_V4
const audioGuestMissingSinceV4 = new Map();
const audioGuestReleaseInFlightNET06 = new Set();
const handleVerifiedGiftPublish = createVerifiedGiftPublisher({
  supabase,
  supabaseAdmin,
  livekitRoomService,
  verifySessionUser: livexaGetVerifiedSessionUser,
  resolveGiftTransport: livexaLivePresence.resolveGiftTransport
});

const { createRewardedAdSSVHandler } =
  require('./rewarded-ad-ssv.cjs');

const handleRewardedAdSSV =
  createRewardedAdSSVHandler(supabaseAdmin);

/* LIVEXA_PUSH_DEVICE_ENDPOINT_V1 */

let livexaDeviceVerification = null;

async function getLivexaDeviceVerification() {

  if (process.env.LIVEXA_CLOUDFLARE_RUNTIME === 'true') {
    const {createConfiguredMessaging}=require('./cloud-firebase.cjs');
    const messaging=createConfiguredMessaging();
    // Verify OAuth before creating a device challenge in the database.
    await messaging.getAccessToken();
    return require('./push-device-verification.cjs').createPushDeviceVerification(supabaseAdmin,messaging);
  }

  if (livexaDeviceVerification) {
    return livexaDeviceVerification;
  }

  const {
    initializeApp,
    applicationDefault,
    getApps
  } = require('firebase-admin/app');

  const {
    getMessaging
  } = require('firebase-admin/messaging');

  const {
    createPushDeviceVerification
  } = require('./push-device-verification.cjs');

  const firebaseApp =
    getApps().find(app => app.name === 'livexa-push') ||
    initializeApp({
      credential: applicationDefault(),
      projectId: 'livexa'
    }, 'livexa-push');

  livexaDeviceVerification =
    createPushDeviceVerification(
      supabaseAdmin,
      getMessaging(firebaseApp)
    );

  return livexaDeviceVerification;
}

const server = http.createServer(async (req, res) => {

  if (
    req.url === '/api/push/device/challenge' &&
    req.method === 'POST'
  ) {

    if (
      process.env.LIVEXA_PUSH_VERIFICATION_ENABLED !== 'true'
    ) {
      return sendJSON(res, 503, {
        error: 'Push verification unavailable'
      });
    }

    try {

      const bearer = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!bearer) {
        return sendJSON(res, 401, {
          error: 'Authentication required'
        });
      }

      const jwt = bearer[1];

      const {
        data: authData,
        error: authError
      } = await livexaGetVerifiedSessionUser(jwt);

      if (
        authError ||
        !authData?.user ||
        authData.user.is_anonymous
      ) {
        return sendJSON(res, 401, {
          error: 'Invalid user session'
        });
      }

      const userId = authData.user.id;

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      let claims;

      try {

        const parts = jwt.split('.');

        if (parts.length !== 3) {
          throw new Error('Invalid JWT');
        }

        claims = JSON.parse(
          Buffer.from(
            parts[1],
            'base64url'
          ).toString('utf8')
        );

      } catch {
        return sendJSON(res, 401, {
          error: 'Invalid session claims'
        });
      }

      const sessionId = claims?.session_id;

      if (
        claims?.sub !== userId ||
        claims?.role !== 'authenticated' ||
        typeof sessionId !== 'string' ||
        !uuidPattern.test(sessionId)
      ) {
        return sendJSON(res, 401, {
          error: 'Invalid session binding'
        });
      }

      const {
        data: sessionActive,
        error: sessionError
      } = await supabaseAdmin.rpc(
        'livexa_push_session_is_active',
        {
          p_user_id: userId,
          p_session_id: sessionId
        }
      );

      if (sessionError) {
        return sendJSON(res, 503, {
          error: 'Session verification unavailable'
        });
      }

      if (sessionActive !== true) {
        return sendJSON(res, 403, {
          error: 'Inactive or restricted session'
        });
      }

      const chunks = [];
      let size = 0;

      for await (const chunk of req) {

        size += chunk.length;

        if (size > 8192) {
          return sendJSON(res, 413, {
            error: 'Request too large'
          });
        }

        chunks.push(chunk);
      }

      let input;

      try {

        input = JSON.parse(
          Buffer.concat(chunks).toString('utf8')
        );

      } catch {
        return sendJSON(res, 400, {
          error: 'Invalid JSON'
        });
      }

      const {
        installationId,
        installationSecretHash,
        requestId,
        token
      } = input || {};

      if (
        typeof installationId !== 'string' ||
        !uuidPattern.test(installationId) ||
        typeof installationSecretHash !== 'string' ||
        !/^[0-9a-f]{64}$/.test(installationSecretHash) ||
        typeof requestId !== 'string' ||
        !uuidPattern.test(requestId) ||
        typeof token !== 'string' ||
        token.length < 20 ||
        token.length > 4096 ||
        /\s/.test(token)
      ) {
        return sendJSON(res, 400, {
          error: 'Invalid device verification request'
        });
      }

      const verification =
        await getLivexaDeviceVerification();

      const result =
        await verification.requestChallenge({
          userId,
          sessionId,
          installationId,
          installationSecretHash,
          requestId,
          token
        });

      return sendJSON(res, 202, result);

    } catch {

      console.warn(
        '[LIVEXA_PUSH] Device verification request unsuccessful'
      );

      return sendJSON(res, 503, {
        error: 'Device verification unavailable or rate limited'
      });
    }
  }


  if (req.url?.split('?')[0] === '/api/rewarded-ads/ssv') {
    return handleRewardedAdSSV(req, res);
  }
  // LIVEKIT_BAN_WEBHOOK_V1
  if (req.url === '/api/livekit/webhook' && req.method === 'POST') {
    try {
      const chunks = [];
      let size = 0;

      for await (const chunk of req) {
        size += chunk.length;

        if (size > 1048576) {
          return sendJSON(res, 413, { error: 'Payload too large' });
        }

        chunks.push(chunk);
      }

      const body = Buffer.concat(chunks).toString('utf8');

      const receiver = new WebhookReceiver(
        process.env.LIVEKIT_API_KEY,
        process.env.LIVEKIT_API_SECRET
      );

      let event;

      try {
        event = await receiver.receive(
          body,
          req.headers.authorization || ''
        );
      } catch {
        return sendJSON(res, 401, {
          error: 'Invalid webhook signature'
        });
      }

      if (
        event.event === 'participant_joined' &&
        event.participant?.identity &&
        event.room?.name
      ) {
        const userId = resolveLiveAccountId(
          event.participant.identity
        );

        if (!userId) {
          await livexaEnforceJoinedSession(
            event.room.name,
            event.participant
          );

          return sendJSON(res, 200, { success: true });
        }

        const { data, error } =
          await supabaseAdmin.auth.admin.getUserById(userId);

        if (error || !data?.user) {
          throw new Error('Account verification failed');
        }

        const bannedUntil = data.user.banned_until;

        if (bannedUntil && Date.parse(bannedUntil) > Date.now()) {
          await livexaRemoveAccountParticipants(
            event.room.name,
            userId
          );

          console.log('[BanWebhook] Restricted participant removed');
        } else {
          // LIVEXA_LIVE_JOIN_SESSION_GUARD_V1
          await livexaEnforceJoinedSession(
            event.room.name,
            event.participant
          );

          await livexaEnforceSinglePublisher(
            event.room.name,
            event.participant
          );
        }
      }

      return sendJSON(res, 200, { success: true });

    } catch (error) {
      console.error('[BanWebhook]', error.message);

      return sendJSON(res, 503, {
        error: 'Webhook processing failed'
      });
    }
  }

  if (req.url === '/api/gifts/publish-verified' && req.method === 'POST') {
    return handleVerifiedGiftPublish(req, res, sendJSON);
  }

  if (req.url === '/health' && req.method === 'GET') {
    return sendJSON(res, 200, { status: 'ok' });
  }

  if (livexaGlovePaths.has(req.url)) {
    return handleLivexaGlove(req,res,sendJSON);
  }
  if (req.url === '/api/pk/double-tap' && req.method === 'POST') {
    return handlePKDoubleTap(req, res, sendJSON);
  }
  // VIEWER_PK_STATE_READONLY_V1
  // Authenticated, verified Co-host PK state. No mutations.
  if (req.method === 'GET' &&
      req.url?.startsWith('/api/livekit/viewer-pk-state?')) {
    try {
      const bearer = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!bearer) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: authData, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(bearer[1]);

      if (authError || !authData?.user || authData.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid user session' });
      }

      const url = new URL(req.url, 'http://localhost');
      const hostId = url.searchParams.get('hostId');

      if (!hostId ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(hostId)) {
        return sendJSON(res, 400, { error: 'Invalid host ID' });
      }

      const { data: activeRooms, error: activeError } =
        await supabaseAdmin
          .from('live_rooms')
          .select('id')
          .eq('host_id', hostId)
          .eq('status', 'active')
          .limit(1);

      if (activeError) throw activeError;

      if (!activeRooms?.length) {
        return sendJSON(res, 200, { pk: null });
      }

      const { data: invites, error: inviteError } =
        await supabaseAdmin
          .from('live_invites')
          .select('room_name, inviter_id, invitee_id')
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .is('cohost_ended_at', null)
          .or(`inviter_id.eq.${hostId},invitee_id.eq.${hostId}`)
          .order('responded_at', { ascending: false })
          .limit(10);

      if (inviteError) throw inviteError;

      for (const invite of invites || []) {
        const { data: sharedRooms, error: sharedError } =
          await supabaseAdmin
            .from('live_rooms')
            .select('id')
            .eq('room_name', invite.room_name)
            .eq('host_id', invite.inviter_id)
            .eq('status', 'active')
            .limit(1);

        if (sharedError) throw sharedError;
        if (!sharedRooms?.length) continue;

        const participants =
          await livekitRoomService.listParticipants(invite.room_name);

        if (!participants.some(p => matchesLiveAccount(p.identity, invite.inviter_id)) ||
            !participants.some(p => matchesLiveAccount(p.identity, invite.invitee_id))) {
          continue;
        }

        const { data: matches, error: pkError } =
          await supabaseAdmin
            .from('pk_matches')
            .select(
              'id, room_id, host_id, opponent_id, status, started_at, ended_at, host_score, opponent_score, time_maker_seconds'
            )
            .eq('room_id', sharedRooms[0].id)
            .eq('host_id', invite.inviter_id)
            .eq('opponent_id', invite.invitee_id)
            // MVP: opt-in final state, never change the legacy active-only route.
            .or(url.searchParams.get('includeResult') === '1'
              ? 'status.eq.active,and(status.eq.ended,ended_at.gte.' + new Date(Date.now() - 20000).toISOString() + ')'
              : 'status.eq.active')
            .order('started_at', { ascending: false, nullsFirst: false })
            .limit(1);

        if (pkError) throw pkError;

        if (matches?.length) {
          const pk = matches[0];
          // VIEWER_PK_TOP3_VERIFIED_V1
          // Same verified ledger/transaction rules as Host PK.
          const getTop3 = async () => {
            const ledger = [];
            const pageSize = 500;

            for (let offset = 0; ; offset += pageSize) {
              const { data, error } = await supabaseAdmin
                .from('pk_gift_score_ledger')
                .select('sender_id,recipient_id,transaction_id')
                .eq('match_id', pk.id)
                .is('voided_at', null)
                .range(offset, offset + pageSize - 1);

              if (error) throw error;
              ledger.push(...(data || []));
              if (!data || data.length < pageSize) break;
            }

            const transactionIds = [
              ...new Set(ledger.map(x => x.transaction_id))
            ];

            const completed = new Map();

            for (let i = 0; i < transactionIds.length; i += 100) {
              const ids = transactionIds.slice(i, i + 100);

              const { data, error } = await supabaseAdmin
                .from('gift_transactions')
                .select(
                  'transaction_id,sender_id,recipient_id,total_coin_cost'
                )
                .in('transaction_id', ids)
                .eq('status', 'completed');

              if (error) throw error;

              for (const tx of data || []) {
                completed.set(
                  JSON.stringify([
                    tx.transaction_id,
                    tx.sender_id,
                    tx.recipient_id
                  ]),
                  tx
                );
              }
            }

            const rankings = new Map();

            for (const entry of ledger) {
              const tx = completed.get(JSON.stringify([
                entry.transaction_id,
                entry.sender_id,
                entry.recipient_id
              ]));

              if (!tx) continue;

              const recipient = entry.recipient_id;

              if (recipient !== pk.host_id &&
                  recipient !== pk.opponent_id) continue;

              const key = JSON.stringify([
                recipient,
                entry.sender_id
              ]);

              const current = rankings.get(key) || {
                sender_id: entry.sender_id,
                recipient_id: recipient,
                points: 0,
                transactionIds: new Set()
              };

              current.points += Number(tx.total_coin_cost) || 0;
              current.transactionIds.add(entry.transaction_id);
              rankings.set(key, current);
            }

            const top3For = (recipientId) =>
              [...rankings.values()]
                .filter(x => x.recipient_id === recipientId)
                .sort((a, b) =>
                  b.points - a.points ||
                  a.sender_id.localeCompare(b.sender_id)
                )
                .slice(0, 3)
                .map(x => ({
                  sender_id: x.sender_id,
                  points: x.points,
                  gifts: x.transactionIds.size
                }));

            return {
              hostTop3: top3For(pk.host_id),
              opponentTop3: top3For(pk.opponent_id)
            };
          };


          // VIEWER_PK_REAL_WIN_STREAK_V1
          const getVerifiedWinStreak = async (userId) => {
            let streak = 0;
            let offset = 0;
            const pageSize = 100;

            while (true) {
              const { data, error } = await supabaseAdmin
                .from('pk_matches')
                .select('host_id,opponent_id,host_score,opponent_score,ended_at')
                .eq('status', 'ended')
                .not('ended_at', 'is', null)
                .or(`host_id.eq.${userId},opponent_id.eq.${userId}`)
                .order('ended_at', { ascending: false })
                .range(offset, offset + pageSize - 1);

              if (error) throw error;
              if (!data?.length) return streak;

              for (const match of data) {
                const ownScore = match.host_id === userId
                  ? Number(match.host_score)
                  : Number(match.opponent_score);

                const rivalScore = match.host_id === userId
                  ? Number(match.opponent_score)
                  : Number(match.host_score);

                if (!Number.isFinite(ownScore) ||
                    !Number.isFinite(rivalScore)) {
                  throw new Error('Invalid PK result in win history');
                }

                if (ownScore <= rivalScore) return streak;
                streak++;
              }

              if (data.length < pageSize) return streak;
              offset += pageSize;
            }
          };

          // RTG01: independent reads run together, not in a serial chain.
          const [verifiedTop3, hostWinStreak, opponentWinStreak] =
            await Promise.all([
              getTop3(),
              getVerifiedWinStreak(pk.host_id),
              getVerifiedWinStreak(pk.opponent_id)
            ]);


          return sendJSON(res, 200, {
            pk: {
              matchId: pk.id,
              roomName: invite.room_name,
              hostId: pk.host_id,
              opponentId: pk.opponent_id,
              status: pk.status,
              startedAt: pk.started_at,
              timeMakerSeconds: pk.time_maker_seconds,
              endedAt: pk.ended_at,
              hostScore: Number(pk.host_score) || 0,
              opponentScore: Number(pk.opponent_score) || 0,
              hostWinStreak,
              opponentWinStreak,
              hostTop3: verifiedTop3.hostTop3,
              opponentTop3: verifiedTop3.opponentTop3
            }
          });
        }
      }

      return sendJSON(res, 200, { pk: null });

    } catch (error) {
      console.error('VIEWER_PK_STATE_ERROR:', error.message);
      return sendJSON(res, 500, {
        error: 'Unable to verify Viewer PK state'
      });
    }
  }
  // VIEWER_COHOST_SESSION_V1
  // Read-only, authenticated resolution of an active shared Co-host room.
  if (req.method === 'GET' &&
      req.url?.startsWith('/api/livekit/viewer-cohost-session?')) {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: authData, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !authData?.user || authData.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid user session' });
      }

      const url = new URL(req.url, 'http://localhost');
      const hostId = url.searchParams.get('hostId');

      if (!hostId || !/^[0-9a-f-]{36}$/i.test(hostId)) {
        return sendJSON(res, 400, { error: 'Invalid host ID' });
      }

      const { data: activeRooms, error: activeError } =
        await supabaseAdmin
          .from('live_rooms')
          .select('id, room_name, host_id')
          .eq('host_id', hostId)
          .eq('status', 'active')
          .limit(1);

      if (activeError) throw activeError;

      if (!activeRooms?.length) {
        return sendJSON(res, 200, { session: null });
      }

      const { data: invites, error: inviteError } =
        await supabaseAdmin
          .from('live_invites')
          .select('room_name, inviter_id, invitee_id')
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .is('cohost_ended_at', null)
          .or(`inviter_id.eq.${hostId},invitee_id.eq.${hostId}`)
          .order('responded_at', { ascending: false })
          .limit(10);

      if (inviteError) throw inviteError;

      for (const invite of invites || []) {
        const { data: sharedRooms, error: sharedError } =
          await supabaseAdmin
            .from('live_rooms')
            .select('id')
            .eq('room_name', invite.room_name)
            .eq('host_id', invite.inviter_id)
            .eq('status', 'active')
            .limit(1);

        if (sharedError) throw sharedError;
        if (!sharedRooms?.length) continue;

        const participants =
          await livekitRoomService.listParticipants(invite.room_name);

        const hasHost = participants.some(
          p => matchesLiveAccount(p.identity, invite.inviter_id)
        );
        const hasOpponent = participants.some(
          p => matchesLiveAccount(p.identity, invite.invitee_id)
        );

        if (hasHost && hasOpponent) {
          return sendJSON(res, 200, {
            session: {
              roomName: invite.room_name,
              hostId: invite.inviter_id,
              opponentId: invite.invitee_id
            }
          });
        }
      }

      return sendJSON(res, 200, { session: null });

    } catch (error) {
      console.error('VIEWER_COHOST_SESSION_ERROR:', error.message);
      return sendJSON(res, 500, {
        error: 'Unable to verify Co-host session'
      });
    }
  }
  // LIVE_CONNECTED_HOSTS_V1
  // Authenticated, read-only verification of actual camera-publishing hosts.
  if (req.url === '/api/livekit/active-hosts' && req.method === 'GET') {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: authData, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !authData?.user || authData.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid user session' });
      }

      // CLIVE03: no stale row can inherit a different room's host presence.
      const connectedRooms = await livexaLivePresence.discovery();
      // Room names are returned only for creators the authenticated requester
      // may view. Preserve own-host lookup for the existing Share action.
      const presenceUserClient = createClient(
        process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, {
          accessToken: async () => match[1],
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
        });
      const rooms = [];
      for (let i = 0; i < connectedRooms.length; i += 10) {
        const allowed = await Promise.all(connectedRooms.slice(i, i+10).map(async room => {
          if (room.hostId === authData.user.id) return room;
          const { data, error } = await presenceUserClient.rpc('livexa_can_view_account_content', {
            p_owner_id: room.hostId
          });
          return !error && data === true ? room : null;
        }));
        rooms.push(...allowed.filter(Boolean));
      }
      return sendJSON(res, 200, {
        hostIds: [...new Set(rooms.map(room => room.hostId))],
        rooms
      });

    } catch (error) {
      console.error('LIVE_HOST_VERIFICATION_ERROR:', error.message);
      return sendJSON(res, 500, {
        error: 'LIVE verification unavailable'
      });
    }
  }
  // AUDIO_GUEST_HOST_MUTE_V1
  if (req.url === '/api/audio-guests/mute' && req.method === 'POST') {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk.toString('utf8');

        if (body.length > 4096) {
          return sendJSON(res, 413, { error: 'Request too large' });
        }
      }

      let input;

      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, { error: 'Invalid JSON' });
      }

      const { roomName, guestUserId } = input || {};

      const validUUID =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (
        typeof roomName !== 'string' ||
        !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName) ||
        typeof guestUserId !== 'string' ||
        !validUUID.test(guestUserId)
      ) {
        return sendJSON(res, 400, { error: 'Invalid mute request' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('id, host_id, mode')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;

      if (!room) {
        return sendJSON(res, 404, { error: 'Active room not found' });
      }

      if (room.host_id !== auth.user.id || room.mode !== 'multiGuest') {
        return sendJSON(res, 403, {
          error: 'Only the Multi-Guest host can mute guests'
        });
      }

      if (guestUserId === room.host_id) {
        return sendJSON(res, 403, { error: 'Cannot mute host' });
      }

      const { data: seat, error: seatError } = await supabaseAdmin
        .from('live_audio_guest_seats')
        .select('id')
        .eq('room_id', room.id)
        .eq('guest_user_id', guestUserId)
        .maybeSingle();

      if (seatError) throw seatError;

      if (!seat) {
        return sendJSON(res, 404, { error: 'Guest seat not found' });
      }

      const participants =
        await livekitRoomService.listParticipants(roomName);

      const participant = participants.find(
        item => matchesLiveAccount(item.identity, guestUserId)
      );

      if (!participant) {
        return sendJSON(res, 404, { error: 'Guest is not connected' });
      }

      const micTrack = (participant.tracks || []).find(
        track => track.source === 2
      );

      if (!micTrack) {
        return sendJSON(res, 409, {
          error: 'Guest has no published microphone track'
        });
      }

      if (!micTrack.muted) {
        await livekitRoomService.mutePublishedTrack(
          roomName,
          guestUserId,
          micTrack.sid,
          true
        );
      }

      return sendJSON(res, 200, {
        success: true,
        muted: true,
        guestUserId
      });

    } catch (error) {
      console.error('AUDIO_GUEST_HOST_MUTE_ERROR:', error?.message);

      return sendJSON(res, 500, {
        error: 'Unable to mute guest microphone'
      });
    }
  }
  // AUDIO_GUEST_REMOVE_V1
  if (req.url === '/api/audio-guests/remove' && req.method === 'POST') {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk.toString('utf8');

        if (body.length > 4096) {
          return sendJSON(res, 413, { error: 'Request too large' });
        }
      }

      let input;

      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, { error: 'Invalid JSON' });
      }

      const { roomName, guestUserId } = input || {};

      const validUUID =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (
        typeof roomName !== 'string' ||
        !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName) ||
        typeof guestUserId !== 'string' ||
        !validUUID.test(guestUserId)
      ) {
        return sendJSON(res, 400, { error: 'Invalid removal request' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('id, room_name, host_id')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;

      if (!room) {
        return sendJSON(res, 404, { error: 'Active room not found' });
      }

      const isHost = room.host_id === auth.user.id;
      const isSelf = guestUserId === auth.user.id;

      if (!isHost && !isSelf) {
        return sendJSON(res, 403, {
          error: 'Only host or guest themselves may remove a guest'
        });
      }

      if (guestUserId === room.host_id) {
        return sendJSON(res, 403, { error: 'Cannot remove host' });
      }

      const { data: seat, error: seatError } = await supabaseAdmin
        .from('live_audio_guest_seats')
        .select('id, seat_number')
        .eq('room_id', room.id)
        .eq('guest_user_id', guestUserId)
        .maybeSingle();

      if (seatError) throw seatError;

      if (!seat) {
        return sendJSON(res, 404, { error: 'Guest seat not found' });
      }

      // Verify guest is not a PK opponent or accepted co-host.
      const { data: pkMatch, error: pkError } = await supabaseAdmin
        .from('pk_matches')
        .select('id')
        .eq('room_id', room.id)
        .eq('opponent_id', guestUserId)
        .eq('status', 'active')
        .limit(1);

      if (pkError) throw pkError;

      const { data: cohosts, error: cohostError } = await supabaseAdmin
        .from('live_invites')
        .select('id')
        .eq('room_name', room.room_name)
        .eq('invitee_id', guestUserId)
        .eq('invite_type', 'cohost')
        .eq('status', 'accepted')
        .is('cohost_ended_at', null)
        .limit(1);

      if (cohostError) throw cohostError;

      if (pkMatch?.length || cohosts?.length) {
        return sendJSON(res, 409, {
          error: 'Cannot remove PK or Co-host participant through guest API'
        });
      }

      // AUDIO_GUEST_INVITE_REVOKE_V1
      // Revoke accepted invitations before disconnecting the guest.
      const { error: revokeError } = await supabaseAdmin
        .from('live_invites')
        .update({ status: 'revoked' })
        .eq('room_name', room.room_name)
        .eq('invitee_id', guestUserId)
        .eq('invite_type', 'multi_guest')
        .eq('status', 'accepted');

      if (revokeError) throw revokeError;

      // Revoke active participant access before releasing the seat.
      // A disconnected guest must reconnect as viewer.
      try {
        await livexaRemoveAccountParticipants(
          room.room_name,
          guestUserId
        );
      } catch (error) {
        const message = String(error?.message || '');

        // Participant may already be disconnected.
        if (!/not found|does not exist|not connected/i.test(message)) {
          throw error;
        }
      }

      const { data: removed, error: deleteError } = await supabaseAdmin
        .from('live_audio_guest_seats')
        .delete()
        .eq('id', seat.id)
        .eq('room_id', room.id)
        .eq('guest_user_id', guestUserId)
        .select('id')
        .maybeSingle();

      if (deleteError) throw deleteError;

      if (!removed) {
        return sendJSON(res, 409, {
          error: 'Guest seat was already removed'
        });
      }

      return sendJSON(res, 200, {
        success: true,
        seatNumber: seat.seat_number,
        guestUserId
      });

    } catch (error) {
      console.error('AUDIO_GUEST_REMOVE_ERROR:', error?.message);
      return sendJSON(res, 500, {
        error: 'Guest removal failed'
      });
    }
  }
  // AUDIO_GUEST_RESPOND_V1
  if (req.url === '/api/audio-guests/respond' && req.method === 'POST') {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid user session' });
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk.toString('utf8');

        if (body.length > 4096) {
          return sendJSON(res, 413, { error: 'Request too large' });
        }
      }

      let input;

      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, { error: 'Invalid JSON' });
      }

      const { inviteId, accept } = input || {};
      const validUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (typeof inviteId !== 'string' ||
          !validUUID.test(inviteId) ||
          typeof accept !== 'boolean') {
        return sendJSON(res, 400, { error: 'Invalid invitation response' });
      }

      const { data: invite, error: inviteError } = await supabaseAdmin
        .from('live_invites')
        .select('id, room_name, inviter_id, invitee_id, status, seat_number')
        .eq('id', inviteId)
        .eq('invite_type', 'multi_guest')
        .eq('status', 'pending')
        .maybeSingle();

      if (inviteError) throw inviteError;

      if (!invite) {
        return sendJSON(res, 404, { error: 'Pending invitation not found' });
      }

      if (invite.invitee_id !== auth.user.id) {
        return sendJSON(res, 403, { error: 'Only invited guest can respond' });
      }

      if (accept) {
        const { data: room, error: roomError } = await supabaseAdmin
          .from('live_rooms')
          .select('id, host_id')
          .eq('room_name', invite.room_name)
          .eq('status', 'active')
          .maybeSingle();

        if (roomError) throw roomError;

        if (!room || room.host_id !== invite.inviter_id) {
          return sendJSON(res, 409, { error: 'LIVE invitation is no longer valid' });
        }
      }

      const { data: updated, error: updateError } = await supabaseAdmin
        .from('live_invites')
        .update({
          status: accept ? 'accepted' : 'rejected',
          responded_at: new Date().toISOString()
        })
        .eq('id', inviteId)
        .eq('invite_type', 'multi_guest')
        .eq('invitee_id', auth.user.id)
        .eq('status', 'pending')
        .select('id, room_name, invite_type, status, responded_at')
        .maybeSingle();

      if (updateError) throw updateError;

      if (!updated) {
        return sendJSON(res, 409, { error: 'Invitation already handled' });
      }

      // AUDIO_GUEST_ACCEPT_AUTO_ASSIGN_V1
      if (accept) {
        const seatNumber = invite.seat_number;

        if (!Number.isInteger(seatNumber) ||
            seatNumber < 1 || seatNumber > 6) {
          await supabaseAdmin.from('live_invites')
            .update({ status: 'revoked' })
            .eq('id', inviteId).eq('status', 'accepted');

          return sendJSON(res, 409, {
            error: 'Invitation has no valid seat'
          });
        }

        const { data: room, error: roomError } = await supabaseAdmin
          .from('live_rooms')
          .select('id, host_id')
          .eq('room_name', invite.room_name)
          .eq('status', 'active')
          .maybeSingle();

        if (roomError) throw roomError;

        const assignment = room && room.host_id === invite.inviter_id
          ? await supabaseAdmin
              .from('live_audio_guest_seats')
              .insert({
                room_id: room.id,
                seat_number: seatNumber,
                guest_user_id: auth.user.id
              })
              .select('id, seat_number, guest_user_id')
              .single()
          : { data: null, error: { message: 'Room inactive' } };

        if (assignment.error) {
          const { error: revokeError } = await supabaseAdmin
            .from('live_invites')
            .update({ status: 'revoked' })
            .eq('id', inviteId)
            .eq('status', 'accepted');

          if (revokeError) throw revokeError;

          return sendJSON(res, 409, {
            error: 'Guest seat unavailable. Ask host to invite again.'
          });
        }

        return sendJSON(res, 200, {
          success: true,
          invite: updated,
          seat: assignment.data
        });
      }

      return sendJSON(res, 200, {
        success: true,
        invite: updated
      });

    } catch (error) {
      console.error('AUDIO_GUEST_RESPOND_ERROR:', error?.message);
      return sendJSON(res, 500, { error: 'Invitation response failed' });
    }
  }
  // LIVEXA_LIVE_AUDIENCE_V1
  if (req.method === 'GET' && req.url?.startsWith('/api/live/audience?')) {
    const { createLiveAudienceHandler } = require('./livexa-live-audience.cjs');
    return createLiveAudienceHandler({
      supabaseAdmin, livekitRoomService,
      verifyUser: livexaGetPolicyVerifiedSessionUser,
      verifyBinding: livexaVerifyLiveSessionBinding,
      resolveAccount: resolveLiveAccountId,
      isPreview: livexaIsPreviewIdentity
    })(req, res, sendJSON);
  }
  // AUDIO_GUEST_CONNECTED_VIEWERS_LIST_V1
  if (req.method === 'GET' &&
      req.url?.startsWith('/api/audio-guests/connected-viewers?')) {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      const url = new URL(req.url, 'http://localhost');
      const roomName = url.searchParams.get('roomName');

      if (!roomName ||
          !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName)) {
        return sendJSON(res, 400, { error: 'Invalid room name' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('host_id')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;

      if (!room) {
        return sendJSON(res, 404, { error: 'Active LIVE not found' });
      }

      if (room.host_id !== auth.user.id) {
        return sendJSON(res, 403, { error: 'Host permission required' });
      }

      let participants;
      try {
        participants = await livekitRoomService.listParticipants(roomName);
      } catch (error) {
        console.error('CONNECTED_VIEWERS_LIVEKIT_ERROR:', error?.message);
        return sendJSON(res, 503, { error: 'Viewer verification unavailable' });
      }

      if (!participants.some(p => matchesLiveAccount(p.identity, room.host_id))) {
        return sendJSON(res, 409, { error: 'LIVE host not connected' });
      }

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const viewerIds = [...new Set(
        participants
          .filter(p => !livexaIsPreviewIdentity(p.identity))
          .map(p => resolveLiveAccountId(p.identity))
          .filter(id =>
            typeof id === 'string' &&
            uuidPattern.test(id) &&
            id !== room.host_id
          )
      )];

      if (viewerIds.length === 0) {
        return sendJSON(res, 200, { users: [] });
      }

      const { data: profiles, error: profilesError } =
        await supabaseAdmin
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', viewerIds);

      if (profilesError) throw profilesError;

      return sendJSON(res, 200, {
        users: profiles || []
      });

    } catch (error) {
      console.error('CONNECTED_VIEWERS_LIST_ERROR:', error?.message);
      return sendJSON(res, 500, {
        error: 'Could not load connected viewers'
      });
    }
  }
  // AUDIO_GUEST_INVITE_V1
  if (req.url === '/api/audio-guests/invite' && req.method === 'POST') {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk.toString('utf8');

        if (body.length > 4096) {
          return sendJSON(res, 413, { error: 'Request too large' });
        }
      }

      let input;

      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, { error: 'Invalid JSON' });
      }

      const { roomName, guestUserId, seatNumber } = input || {};

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (
        typeof roomName !== 'string' ||
        !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName) ||
        typeof guestUserId !== 'string' ||
        !uuidPattern.test(guestUserId) ||
        !Number.isInteger(seatNumber) ||
        seatNumber < 1 ||
        seatNumber > 6
      ) {
        return sendJSON(res, 400, { error: 'Invalid invitation request' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('id, host_id')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;

      if (!room) {
        return sendJSON(res, 404, { error: 'Active LIVE room not found' });
      }

      if (room.host_id !== auth.user.id) {
        return sendJSON(res, 403, { error: 'Host permission required' });
      }

      if (guestUserId === auth.user.id) {
        return sendJSON(res, 400, { error: 'Cannot invite yourself' });
      }

      // AUDIO_GUEST_CONNECTED_VIEWER_VERIFY_V1
      // Invitations require a real participant in this exact LIVE room.
      let connectedParticipants;
      try {
        connectedParticipants = await livekitRoomService.listParticipants(roomName);
      } catch (error) {
        console.error('AUDIO_GUEST_PRESENCE_ERROR:', error?.message);
        return sendJSON(res, 503, { error: 'LIVE viewer verification unavailable' });
      }

      const connectedHost = connectedParticipants.some(
        participant => matchesLiveAccount(participant.identity, room.host_id)
      );
      if (!connectedHost) {
        return sendJSON(res, 409, { error: 'LIVE host is not connected' });
      }

      const connectedViewer = connectedParticipants.some(
        participant =>
          matchesLiveAccount(participant.identity, guestUserId) &&
          !matchesLiveAccount(participant.identity, room.host_id)
      );

      if (!connectedViewer) {
        return sendJSON(res, 409, {
          error: 'Guest must be connected to your current LIVE'
        });
      }

      const { data: guestLookup, error: guestError } =
        await supabaseAdmin.auth.admin.getUserById(guestUserId);

      if (guestError || !guestLookup?.user ||
          guestLookup.user.is_anonymous) {
        return sendJSON(res, 404, { error: 'Guest account not found' });
      }

      const { data: existing, error: existingError } = await supabaseAdmin
        .from('live_invites')
        .select('id')
        .eq('room_name', roomName)
        .eq('invitee_id', guestUserId)
        .eq('invite_type', 'multi_guest')
        .eq('status', 'pending')
        .limit(1);

      if (existingError) throw existingError;

      if (existing?.length) {
        return sendJSON(res, 409, {
          error: 'Guest already has a pending invitation'
        });
      }

      const { data: invite, error: inviteError } = await supabaseAdmin
        .from('live_invites')
        .insert({
          room_name: roomName,
          inviter_id: auth.user.id,
          invitee_id: guestUserId,
          invite_type: 'multi_guest',
          seat_number: seatNumber,
          status: 'pending'
        })
        .select('id, room_name, invitee_id, invite_type, status')
        .single();

      if (inviteError) throw inviteError;

      return sendJSON(res, 201, {
        success: true,
        invite
      });

    } catch (error) {
      console.error('AUDIO_GUEST_INVITE_ERROR:', error?.message);
      return sendJSON(res, 500, {
        error: 'Audio guest invitation failed'
      });
    }
  }
  // AUDIO_GUEST_SEATS_READ_V1
  if (req.method === 'GET' &&
      req.url?.startsWith('/api/audio-guests/seats?')) {
    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, { error: 'Authentication required' });
      }

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(match[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      const url = new URL(req.url, 'http://localhost');
      const roomName = url.searchParams.get('roomName');

      if (!roomName ||
          !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName)) {
        return sendJSON(res, 400, { error: 'Invalid room name' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('id')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;
      if (!room) {
        return sendJSON(res, 404, { error: 'Active room not found' });
      }

      const { data: seats, error: seatError } = await supabaseAdmin
        .from('live_audio_guest_seats')
        .select('id, seat_number, guest_user_id')
        .eq('room_id', room.id)
        .order('seat_number', { ascending: true });

      if (seatError) throw seatError;

      // AUDIO_GUEST_AUTO_RELEASE_V4
      // This state persists between authenticated polling requests.
      const absentSince = audioGuestMissingSinceV4;

      let connected;
      try {
        connected = await livekitRoomService.listParticipants(roomName);
      } catch (error) {
        clearRoomAbsence(absentSince, room.id);
        throw new Error(
          'LiveKit presence verification failed: ' + error.message
        );
      }

      if (!Array.isArray(connected)) {
        clearRoomAbsence(absentSince, room.id);
        throw new Error('Invalid participant list');
      }
      const now = Date.now();
      pruneAbsence(absentSince, now);
      const connectedIds = new Set(
        connected
          .filter(participant => !livexaIsPreviewIdentity(participant.identity))
          .map(participant => resolveLiveAccountId(participant.identity))
          .filter(Boolean)
      );

      const retainedSeats = [];

      for (const seat of seats || []) {
        const key = `${room.id}:${seat.id}:${seat.guest_user_id}`;

        if (connectedIds.has(seat.guest_user_id)) {
          absentSince.delete(key);
          retainedSeats.push(seat);
          continue;
        }

        // NET06: never release a guest before continuous, spaced absence evidence
        // exceeds the client's recovery budget. Manual leave/remove is unchanged.
        if (!observeAbsence(absentSince, key, now, GUEST_ABSENCE_GRACE_MS) ||
            audioGuestReleaseInFlightNET06.has(key)) {
          retainedSeats.push(seat);
          continue;
        }

        audioGuestReleaseInFlightNET06.add(key);
        try {
          // Verify again before modifying database state.
          let latest;
          try {
            latest = await livekitRoomService.listParticipants(roomName);
            if (!Array.isArray(latest)) throw new Error('Invalid participant list');
          } catch (error) {
            clearRoomAbsence(absentSince, room.id);
            throw error;
          }

          if (latest.some(p => matchesLiveAccount(p.identity, seat.guest_user_id))) {
            absentSince.delete(key);
            retainedSeats.push(seat);
            continue;
          }

          // A concurrent successful poll may have cleared the absence record.
          if (!absenceDue(absentSince, key, Date.now(), GUEST_ABSENCE_GRACE_MS)) {
            retainedSeats.push(seat);
            continue;
          }

          const { error: revokeError } = await supabaseAdmin
            .from('live_invites')
            .update({ status: 'revoked' })
            .eq('room_name', roomName)
            .eq('invitee_id', seat.guest_user_id)
            .eq('invite_type', 'multi_guest')
            .eq('seat_number', seat.seat_number)
            .eq('status', 'accepted');

          if (revokeError) throw revokeError;

          const { error: deleteError } = await supabaseAdmin
            .from('live_audio_guest_seats')
            .delete()
            .eq('id', seat.id)
            .eq('room_id', room.id)
            .eq('guest_user_id', seat.guest_user_id);

          if (deleteError) throw deleteError;

          absentSince.delete(key);

          console.log(
            'AUDIO_GUEST_AUTO_RELEASE_V4:',
            roomName,
            seat.seat_number
          );
        } finally {
          audioGuestReleaseInFlightNET06.delete(key);
        }
      }
      const ids = retainedSeats.map(s => s.guest_user_id);
      let profiles = [];

      if (ids.length) {
        const result = await supabaseAdmin
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', ids);

        if (result.error) throw result.error;
        profiles = result.data || [];
      }

      const profileMap = new Map(
        profiles.map(profile => [profile.id, profile])
      );

      // MULTIGUEST_VERIFIED_SLOT_POINTS_V1
      const { data: pointRows, error: pointError } =
        await supabaseAdmin.rpc('get_multi_guest_seat_points', {
          p_room_name: roomName
        });

      if (pointError) throw pointError;

      const guestPointsMap = new Map(
        (pointRows || []).map(row => [
          row.guest_user_id,
          Number(row.points || 0)
        ])
      );
      const guests = retainedSeats.map(seat => {
        const profile = profileMap.get(seat.guest_user_id);

        return {
          seatNumber: seat.seat_number,
          userId: seat.guest_user_id,
          username: profile?.username ?? null,
          displayName: profile?.display_name ?? null,
          avatarUrl: profile?.avatar_url ?? null,
          points: guestPointsMap.get(seat.guest_user_id) ?? 0
        };
      });

      return sendJSON(res, 200, { guests });

    } catch (error) {
      console.error('AUDIO_GUEST_SEATS_READ_ERROR:', error?.message);
      return sendJSON(res, 500, {
        error: 'Unable to load guest seats'
      });
    }
  }
  // AUDIO_GUEST_SEAT_ASSIGN_V1
  if (req.url === '/api/audio-guests/assign' && req.method === 'POST') {
    try {
      const authMatch = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
      if (!authMatch) return sendJSON(res, 401, { error: 'Authentication required' });

      const { data: auth, error: authError } =
        await livexaGetPolicyVerifiedSessionUser(authMatch[1]);

      if (authError || !auth?.user || auth.user.is_anonymous) {
        return sendJSON(res, 401, { error: 'Invalid session' });
      }

      let body = '';
      for await (const chunk of req) {
        body += chunk.toString('utf8');
        if (body.length > 4096) {
          return sendJSON(res, 413, { error: 'Request too large' });
        }
      }

      let input;
      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, { error: 'Invalid JSON' });
      }

      const { roomName, guestUserId, seatNumber } = input || {};
      const validUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (typeof roomName !== 'string' ||
          !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName) ||
          typeof guestUserId !== 'string' ||
          !validUUID.test(guestUserId) ||
          !Number.isInteger(seatNumber) ||
          seatNumber < 1 || seatNumber > 6) {
        return sendJSON(res, 400, { error: 'Invalid guest seat request' });
      }

      const { data: room, error: roomError } = await supabaseAdmin
        .from('live_rooms')
        .select('id, host_id')
        .eq('room_name', roomName)
        .eq('status', 'active')
        .maybeSingle();

      if (roomError) throw roomError;
      if (!room) return sendJSON(res, 404, { error: 'Active room not found' });

      if (room.host_id !== auth.user.id) {
        return sendJSON(res, 403, { error: 'Only the host can assign seats' });
      }

      if (guestUserId === auth.user.id) {
        return sendJSON(res, 400, { error: 'Host cannot occupy a guest seat' });
      }

      const { data: invite, error: inviteError } = await supabaseAdmin
        .from('live_invites')
        .select('id')
        .eq('room_name', roomName)
        .eq('inviter_id', room.host_id)
        .eq('invitee_id', guestUserId)
        .eq('invite_type', 'multi_guest')
        .eq('status', 'accepted')
        .eq('seat_number', seatNumber)
        .limit(1);

      if (inviteError) throw inviteError;
      if (!invite?.length) {
        return sendJSON(res, 403, { error: 'Accepted audio guest invitation required' });
      }

      const { data: seat, error: seatError } = await supabaseAdmin
        .from('live_audio_guest_seats')
        .insert({
          room_id: room.id,
          seat_number: seatNumber,
          guest_user_id: guestUserId
        })
        .select('id, room_id, seat_number, guest_user_id')
        .single();

      if (seatError) {
        if (seatError.code === '23505') {
          return sendJSON(res, 409, { error: 'Seat or guest already assigned' });
        }
        throw seatError;
      }

      return sendJSON(res, 201, { success: true, seat });
    } catch (error) {
      console.error('AUDIO_GUEST_ASSIGN_ERROR:', error?.message);
      return sendJSON(res, 500, { error: 'Guest assignment failed' });
    }
  }
  if (req.url !== '/api/livekit/token' || req.method !== 'POST') {
    return sendJSON(res, 404, { error: 'Not found' });
  }

  try {
    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(\S+)$/i.exec(authHeader);

    if (!match) {
      return sendJSON(res, 401, { error: 'Authentication required' });
    }

    let body = '';

    for await (const chunk of req) {
      body += chunk.toString('utf8');

      if (body.length > 4096) {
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

    // LIVEXA_PREVIEW_TOKEN_V1
    const isPreview = input?.purpose === 'preview';
    const isExplicitViewer = input?.purpose === 'viewer';

    if (
      typeof roomName !== 'string' ||
      !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName)
    ) {
      return sendJSON(res, 400, { error: 'Invalid room name' });
    }

    const jwt = match[1];

    const { data: authData, error: authError } =
      await livexaGetVerifiedSessionUser(jwt);

    if (authError || !authData?.user || authData.user.is_anonymous) {
      return sendJSON(res, 401, { error: 'Invalid user session' });
    }

    // LIVE_TOKEN_BAN_GUARD_V1
    const { data: accountCheck, error: accountCheckError } =
      await supabaseAdmin.auth.admin.getUserById(authData.user.id);

    if (accountCheckError || !accountCheck?.user) {
      return sendJSON(res, 503, {
        error: 'Account verification unavailable'
      });
    }

    const bannedUntil = accountCheck.user.banned_until;

    if (bannedUntil && Date.parse(bannedUntil) > Date.now()) {
      return sendJSON(res, 403, {
        error: 'Account restricted'
      });
    }


    const userClient = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_PUBLISHABLE_KEY,
      {
        accessToken: async () => jwt,
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      }
    );

    // LIVEXA_LIVE_TOKEN_POLICY_GUARD_V1
    const {
      data: policyAccess,
      error: policyAccessError
    } = await userClient.rpc(
      'livexa_get_policy_access_state'
    );

    if (
      policyAccessError ||
      typeof policyAccess?.access_allowed !== 'boolean'
    ) {
      return sendJSON(res, 503, {
        error: 'Policy access verification unavailable'
      });
    }

    if (policyAccess.access_allowed !== true) {
      return sendJSON(res, 403, {
        error: 'Policy acceptance required',
        code: 'LIVEXA_POLICY_ACCEPTANCE_REQUIRED'
      });
    }

    const { data: room, error: roomError } = await supabaseAdmin.from('live_rooms')
      .select('id, room_name, host_id, status')
      .eq('room_name', roomName)
      .eq('status', 'active')
      .maybeSingle();

    if (roomError) {
      console.error('ROOM_LOOKUP_ERROR:', roomError.message);
      return sendJSON(res, 500, { error: 'Room lookup failed' });
    }

    if (!room) {
      return sendJSON(res, 404, { error: 'Active LIVE room not found' });
    }

    const isHost = room.host_id === authData.user.id;
    if (isExplicitViewer && isHost) return sendJSON(res, 403, { error: 'Own LIVE viewer join prohibited' });

    // Only an accepted PK opponent may publish alongside the host.
    let isPKOpponent = false;

    if (!isHost) {
      const { data: pkMatch, error: pkError } = await supabaseAdmin
        .from('pk_matches')
        .select('id')
        .eq('room_id', room.id)
        .eq('opponent_id', authData.user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (pkError) {
        console.error('PK_PERMISSION_ERROR:', pkError.message);
        return sendJSON(res, 500, { error: 'PK permission check failed' });
      }

      isPKOpponent = !!pkMatch;
    }

    // An accepted co-host may publish in the exact invited LIVE room.
    let isAcceptedCoHost = false;

    if (!isHost) {
      const { data: coHostInvite, error: coHostError } = await supabaseAdmin
        .from('live_invites')
        .select('id')
        .eq('room_name', room.room_name)
        .eq('inviter_id', room.host_id)
        .eq('invitee_id', authData.user.id)
        .eq('invite_type', 'cohost')
        .eq('status', 'accepted')
        .is('cohost_ended_at', null)
        .limit(1);

      if (coHostError) {
        console.error('COHOST_PERMISSION_ERROR:', coHostError.message);
        return sendJSON(res, 500, { error: 'Co-host permission check failed' });
      }

      isAcceptedCoHost = (coHostInvite ?? []).length > 0;
    }

    // AUDIO_GUEST_MIC_ONLY_V1
    const isPrimaryPublisher = isHost || isPKOpponent || isAcceptedCoHost;
    let isApprovedAudioGuest = false;

    if (!isPrimaryPublisher) {
      const { data: seats, error: seatError } = await supabaseAdmin
        .from('live_audio_guest_seats')
        .select('id')
        .eq('room_id', room.id)
        .eq('guest_user_id', authData.user.id)
        .limit(1);

      if (seatError) {
        console.error('AUDIO_GUEST_SEAT_CHECK:', seatError.message);
        return sendJSON(res, 500, { error: 'Guest seat verification failed' });
      }

      if (seats?.length) {
        const { data: invites, error: inviteError } = await supabaseAdmin
          .from('live_invites')
          .select('id')
          .eq('room_name', room.room_name)
          .eq('inviter_id', room.host_id)
          .eq('invitee_id', authData.user.id)
          .eq('invite_type', 'multi_guest')
          .eq('status', 'accepted')
          .limit(1);

        if (inviteError) {
          console.error('AUDIO_GUEST_INVITE_CHECK:', inviteError.message);
          return sendJSON(res, 500, { error: 'Guest invitation verification failed' });
        }

        isApprovedAudioGuest = !!invites?.length;
      }
    }

    const canPublish = isPrimaryPublisher || isApprovedAudioGuest;

    if (isPreview) {
      if (canPublish) {
        return sendJSON(res, 403, {
          error: 'Preview unavailable for LIVE publishers'
        });
      }

      const { data: allowed, error: privacyError } =
        await userClient.rpc(
          'livexa_can_view_account_content',
          { p_owner_id: room.host_id }
        );

      if (privacyError || allowed !== true) {
        return sendJSON(res, 403, {
          error: 'LIVE preview unavailable'
        });
      }
    }

    // Route viewers to the shared PK stream while preserving original host.
    if (isExplicitViewer && canPublish) {
      return sendJSON(res, 403, { error: 'Publisher cannot use viewer route' });
    }
    let viewerRoute;
    if (isExplicitViewer) {
      try {
        viewerRoute = await resolveStrictViewerRoute({
          admin: supabaseAdmin, userClient, roomService: livekitRoomService,
          resolveRoute: resolvePKViewerRoute, resolveBinding: livexaResolveParticipantSession,
          isPreview: livexaIsPreviewIdentity, actorId: authData.user.id,
          origin: room, streamHint: input?.streamHint
        });
      } catch (error) {
        if (error instanceof TemporaryLiveRouteError) {
          return sendJSON(res, 503, { error: 'LIVE creator temporarily unavailable', code: 'LIVE_MEDIA_RECOVERING' });
        }
        console.warn('[StrictViewerRoute]', error?.message);
        return sendJSON(res, 403, { error: 'LIVE viewer route unavailable' });
      }
    } else {
      viewerRoute = !canPublish ? await resolvePKViewerRoute(supabaseAdmin, roomName) : null;
    }

    const streamRoomName = viewerRoute?.streamRoomName ?? room.room_name;

    // LIVEXA_PREVIEW_ROUTED_PRIVACY_V1
    if (isPreview && streamRoomName !== room.room_name) {
      const { data: streamRoom, error: streamError } =
        await supabaseAdmin
          .from('live_rooms')
          .select('id, host_id')
          .eq('room_name', streamRoomName)
          .eq('status', 'active')
          .maybeSingle();

      if (streamError || !streamRoom) {
        return sendJSON(res, 403, {
          error: 'LIVE preview unavailable'
        });
      }

      if (streamRoom.host_id === authData.user.id) {
        return sendJSON(res, 403, {
          error: 'Own LIVE preview unavailable'
        });
      }

      const { data: streamAllowed, error: streamPrivacyError } =
        await userClient.rpc(
          'livexa_can_view_account_content',
          { p_owner_id: streamRoom.host_id }
        );

      if (streamPrivacyError || streamAllowed !== true) {
        return sendJSON(res, 403, {
          error: 'LIVE preview unavailable'
        });
      }
    }

    // LIVEXA_DUPLICATE_PUBLISHER_GUARD_V1
    const verifiedSessionId = JSON.parse(
      Buffer.from(
        jwt.split('.')[1],
        'base64url'
      ).toString('utf8')
    ).session_id;

    const mediaIdentity = require('./livexa-live-identity.cjs')
      [isPreview
        ? 'createLivePreviewIdentity'
        : 'createLiveMediaIdentity'](
        authData.user.id,
        verifiedSessionId,
        process.env.LIVEKIT_API_SECRET
      );

    if (canPublish) {
      let connectedPublishers;

      try {
        connectedPublishers =
          await livekitRoomService.listParticipants(
            streamRoomName
          );
      } catch (error) {
        if (/not found|does not exist/i.test(
          String(error?.message || '')
        )) {
          connectedPublishers = [];
        } else {
          return sendJSON(res, 503, {
            error: 'LIVE publisher verification unavailable'
          });
        }
      }

      const conflictingPublisher = connectedPublishers.some(
        participant => {
          if (!matchesLiveAccount(
            participant.identity,
            authData.user.id
          )) {
            return false;
          }

          if (participant.permission?.canPublish !== true) {
            return false;
          }

          const binding = livexaResolveParticipantSession(
            streamRoomName,
            participant
          );

          return !binding ||
            binding.sessionId !== verifiedSessionId;
        }
      );

      if (conflictingPublisher) {
        return sendJSON(res, 409, {
          error: 'Your account is already broadcasting from another device',
          code: 'LIVE_PUBLISHER_SESSION_CONFLICT'
        });
      }
    }


    // CLIVE03: prevent a new publisher token racing normal disconnect closure.
    if (isPrimaryPublisher && !isPreview) {
      if (process.env.LIVEXA_CLOUDFLARE_RUNTIME === 'true') {
        if (!await livexaLivePresence.reservePublisher(authData.user.id)) {
          return sendJSON(res, 503, { error: 'Previous LIVE is closing; please retry' });
        }
      } else {
        if (livexaLivePresence.isClosing(authData.user.id)) {
          return sendJSON(res, 503, { error: 'Previous LIVE is closing; please retry' });
        }
        livexaLivePresence.notePublisherToken(authData.user.id);
      }
      const { data: currentRoom, error: currentRoomError } = await supabaseAdmin
        .from('live_rooms').select('id').eq('id',room.id)
        .eq('status','active').is('ended_at',null).maybeSingle();
      if (currentRoomError) return sendJSON(res, 503, { error: 'LIVE room verification temporarily unavailable' });
      if (!currentRoom) return sendJSON(res, 409, { error: 'LIVE session no longer active' });
    }
    const token = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      {
        identity: mediaIdentity,
        ttl: (isPreview || isApprovedAudioGuest) ? '2m' : '10m',
        // LIVEXA_LIVE_SESSION_METADATA_V1
        metadata: JSON.stringify({
          ...livexaCreateLiveSessionBinding(
            authData.user.id,
            streamRoomName,
            JSON.parse(
              Buffer.from(
                jwt.split('.')[1],
                'base64url'
              ).toString('utf8')
            ).session_id
          ),
          ...(viewerRoute
            ? {
                lsOriginRoomName: viewerRoute.originRoomName,
                lsOriginHostId: viewerRoute.originHostId,
                lsMatchId: viewerRoute.matchId
              }
            : {})
        })
      }
    );

    token.addGrant({
      roomJoin: true,
      room: streamRoomName,
      canPublish: !isPreview && canPublish,
      ...(isPreview ? { hidden: true } : {}),
      ...(isApprovedAudioGuest ? { canPublishSources: [2] /* TrackSource.MICROPHONE */ } : {}),
      canSubscribe: true,
      canPublishData: !isPreview && isPrimaryPublisher,
      canUpdateOwnMetadata: false
    });

    const signedToken = await token.toJwt();

    return sendJSON(res, 200, {
      token: signedToken,
      wsUrl: process.env.LIVEKIT_WS_URL,
      role: isPreview ? 'preview' : (isApprovedAudioGuest ? 'guest' : (canPublish ? 'host' : 'viewer')),
      roomName: streamRoomName,
      originHostId: viewerRoute?.originHostId ?? null,
      originRoomName: viewerRoute?.originRoomName ?? null,
      matchId: viewerRoute?.matchId ?? null
    });

  } catch (error) {
    console.error('TOKEN_API_ERROR:', error?.message);
    return sendJSON(res, 500, { error: 'Token request failed' });
  }
});

const port = Number(process.env.PORT || 8788);

// LIVEXA_PUSH_WORKER_LIFECYCLE_V1

let livexaPushWorkerTimer = null;
let livexaPushWorkerStopped = true;
let livexaPushWorkerTask = null;

function startLivexaPushWorker() {

    if (
        process.env.LIVEXA_PUSH_WORKER_ENABLED !== 'true'
    ) {
        console.log('[LivexaPush] Worker disabled');
        return;
    }

    if (!livexaPushWorkerStopped) return;

    let engine;

    try {

        const {
            createPushEngine
        } = require('./push-notification-engine.cjs');

        engine = createPushEngine(
            supabaseAdmin,
            livekitRoomService
        );

        if (
            !engine ||
            typeof engine.runOnce !== 'function'
        ) {
            throw new Error('Invalid Push Engine');
        }

    } catch {

        console.error(
            '[LivexaPush] Worker initialization failed'
        );

        return;
    }

    livexaPushWorkerStopped = false;

    const runCycle = async () => {

        livexaPushWorkerTimer = null;

        if (livexaPushWorkerStopped) return;

        try {

            livexaPushWorkerTask =
                Promise.resolve().then(
                    () => engine.runOnce()
                );

            await livexaPushWorkerTask;

        } catch {

            console.error(
                '[LivexaPush] Worker cycle failed'
            );

        } finally {

            livexaPushWorkerTask = null;

            if (!livexaPushWorkerStopped) {

                livexaPushWorkerTimer =
                    setTimeout(runCycle, 3000);

                livexaPushWorkerTimer.unref?.();
            }
        }
    };

    livexaPushWorkerTimer =
        setTimeout(runCycle, 1000);

    livexaPushWorkerTimer.unref?.();

    console.log('[LivexaPush] Worker started');
}

function stopLivexaPushWorker() {

    livexaPushWorkerStopped = true;

    if (livexaPushWorkerTimer) {

        clearTimeout(livexaPushWorkerTimer);
        livexaPushWorkerTimer = null;
    }

    return livexaPushWorkerTask ||
        Promise.resolve();
}

// LIVEXA_LIVE_SESSION_MONITOR_V1
let livexaLiveSessionTimer = null;
let livexaLiveSessionStopped = true;
let livexaLiveSessionTask = null;

function startLivexaLiveSessionMonitor() {
    if (!livexaLiveSessionStopped) return;

    livexaLiveSessionStopped = false;

    const runCycle = async () => {
        livexaLiveSessionTimer = null;

        if (livexaLiveSessionStopped) return;

        livexaLiveSessionTask = (async () => {
            const rooms =
                await livekitRoomService.listRooms();

            for (const room of rooms) {
                if (livexaLiveSessionStopped) break;

                if (
                    !room.name ||
                    !room.name.startsWith('live-social-')
                ) {
                    continue;
                }

                try {
                    const participants =
                        await livekitRoomService.listParticipants(
                            room.name
                        );

                    await livexaVerifyRoomSessions(
                        room.name,
                        participants
                    );

                    await livexaReconcileRoomPublishers(
                        room.name
                    );
                } catch {
                    console.warn(
                        '[LiveSessionMonitor] Room verification failed'
                    );
                }
            }
            if (!livexaLiveSessionStopped) {
                try {
                    await livexaLivePresence.reconcile();
                } catch (error) {
                    console.warn('[LivePresence] Reconciliation skipped:', error?.message);
                }
            }
        })();

        try {
            await livexaLiveSessionTask;
        } catch {
            console.warn(
                '[LiveSessionMonitor] Verification cycle failed'
            );
        } finally {
            livexaLiveSessionTask = null;

            if (!livexaLiveSessionStopped) {
                livexaLiveSessionTimer =
                    setTimeout(runCycle, 10000);

                livexaLiveSessionTimer.unref?.();
            }
        }
    };

    livexaLiveSessionTimer =
        setTimeout(runCycle, 10000);

    livexaLiveSessionTimer.unref?.();

    console.log('[LiveSessionMonitor] Started');
}

function stopLivexaLiveSessionMonitor() {
    livexaLiveSessionStopped = true;

    if (livexaLiveSessionTimer) {
        clearTimeout(livexaLiveSessionTimer);
        livexaLiveSessionTimer = null;
    }

    return livexaLiveSessionTask || Promise.resolve();
}

// LIVEXA_CREATOR_REWARD_WORKER_V2
let livexaRewardTimer = null;
let livexaRewardStopped = true;
let livexaRewardTask = null;

function startLivexaRewardWorker() {
    if (!livexaRewardStopped) return;
    livexaRewardStopped = false;
    let firstResult = true;

    const runCycle = async () => {
        livexaRewardTimer = null;
        if (livexaRewardStopped) return;

        livexaRewardTask = (async () => {
            const controller = new AbortController();
            const timeout = setTimeout(
                () => controller.abort(), 15000
            );

            try {
                const { data, error } = await supabaseAdmin
                    .rpc('livexa_process_reward_jobs_v2', {
                        p_limit: 10
                    })
                    .abortSignal(controller.signal);

                if (error) throw error;

                const result = Array.isArray(data)
                    ? data[0] : data;

                if (!result) {
                    throw new Error('Invalid worker result');
                }

                if (
                    firstResult ||
                    result.settled_jobs ||
                    result.failed_jobs ||
                    result.delivered_notifications ||
                    result.failed_notifications
                ) {
                    console.log('[CreatorRewards]', result);
                    firstResult = false;
                }
            } catch (error) {
                console.warn(
                    '[CreatorRewards] Worker cycle failed; retrying',
                    error?.code || error?.name || 'UNKNOWN'
                );
            } finally {
                clearTimeout(timeout);
            }
        })();

        try {
            await livexaRewardTask;
        } finally {
            livexaRewardTask = null;

            if (!livexaRewardStopped) {
                livexaRewardTimer = setTimeout(runCycle, 5000);
                livexaRewardTimer.unref?.();
            }
        }
    };

    livexaRewardTimer = setTimeout(runCycle, 1000);
    livexaRewardTimer.unref?.();

    console.log('[CreatorRewards] Worker started');
}

function stopLivexaRewardWorker() {
    livexaRewardStopped = true;

    if (livexaRewardTimer) {
        clearTimeout(livexaRewardTimer);
        livexaRewardTimer = null;
    }

    return livexaRewardTask || Promise.resolve();
}

if (process.env.LIVEXA_CLOUDFLARE_RUNTIME !== 'true') { server.once('listening', startLivexaRewardWorker); }

server.once('close', () => {
    void stopLivexaRewardWorker().catch(() => {});
});

if (process.env.LIVEXA_CLOUDFLARE_RUNTIME !== 'true') { server.once('listening', startLivexaLiveSessionMonitor); }

server.once('close', () => {
    void stopLivexaLiveSessionMonitor().catch(() => {});
});

if (process.env.LIVEXA_CLOUDFLARE_RUNTIME !== 'true') { server.once('listening', startLivexaPushWorker); }

server.once('close', () => {

    void stopLivexaPushWorker().catch(() => {});

});

// LIVEXA_PUSH_GRACEFUL_SHUTDOWN_V1
let livexaServerShuttingDown = false;

async function shutdownLivexaServer(signal) {
    if (livexaServerShuttingDown) return;

    livexaServerShuttingDown = true;

    console.log("[LIVEXA] Graceful shutdown:", signal);

    const deadline = setTimeout(() => {
        console.error("[LIVEXA] Shutdown deadline reached");
        process.exit(1);
    }, 30000);

    try {
        // Stop scheduling new push jobs immediately.
        const workerDrain = Promise.all([
            stopLivexaPushWorker(),
            stopLivexaLiveSessionMonitor(),
            stopLivexaRewardWorker()
        ]);

        // Stop accepting new HTTP connections.
        const serverDrain = new Promise((resolve, reject) => {
            server.close(error => {
                if (error) reject(error);
                else resolve();
            });
        });

        server.closeIdleConnections?.();

        await Promise.all([
            workerDrain,
            serverDrain
        ]);

        clearTimeout(deadline);

        console.log("[LIVEXA] Graceful shutdown completed");

        process.exit(0);

    } catch {
        clearTimeout(deadline);

        console.error("[LIVEXA] Graceful shutdown interrupted");

        process.exit(1);
    }
}

if (process.env.LIVEXA_CLOUDFLARE_RUNTIME === 'true') {
  // Cloudflare virtual port, no OS listener or process signal hooks.
  server.listen(port);
} else {
  process.once("SIGINT", () => {
      void shutdownLivexaServer("SIGINT");
  });

  process.once("SIGTERM", () => {
      void shutdownLivexaServer("SIGTERM");
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`LiveKit Token API listening on port ${port}`);
  });
}

// LIVEXA_CENTRAL_SESSION_GUARD_V1
// LIVEXA_AUXILIARY_POLICY_GUARD_V1
async function livexaGetPolicyVerifiedSessionUser(jwt) {
  const result = await livexaGetVerifiedSessionUser(jwt);

  if (result.error || !result.data?.user) {
    return result;
  }

  const denied = () => ({
    data: { user: null },
    error: {
      message: 'Policy access unavailable or denied',
      status: 403
    }
  });

  try {
    const { data: allowed, error } =
      await supabaseAdmin.rpc(
        'livexa_user_policy_access_allowed',
        {
          p_user_id: result.data.user.id
        }
      );

    if (error || allowed !== true) {
      return denied();
    }

    return result;
  } catch {
    return denied();
  }
}

async function livexaGetVerifiedSessionUser(jwt) {
  const denied = () => ({
    data: { user: null },
    error: {
      message: 'Invalid or revoked session',
      status: 401
    }
  });

  try {
    if (typeof jwt !== 'string' || !jwt) {
      return denied();
    }

    // Verify the original access token first.
    const result = await supabase.auth.getUser(jwt);

    if (
      result.error ||
      !result.data?.user ||
      result.data.user.is_anonymous
    ) {
      return denied();
    }

    const parts = jwt.split('.');

    if (parts.length !== 3) {
      return denied();
    }

    // Read claims only after successful token verification.
    const claims = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8')
    );

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      claims.sub !== result.data.user.id ||
      typeof claims.session_id !== 'string' ||
      !uuidPattern.test(claims.session_id)
    ) {
      return denied();
    }

    const { data: active, error: sessionError } =
      await supabaseAdmin.rpc(
        'livexa_push_session_is_active',
        {
          p_user_id: result.data.user.id,
          p_session_id: claims.session_id
        }
      );

    if (sessionError || active !== true) {
      return denied();
    }

    return result;

  } catch {
    return denied();
  }
}

// LIVEXA_SIGNED_LIVE_SESSION_BINDING_V1
function livexaCreateLiveSessionBinding(
  userId,
  roomName,
  sessionId
) {
  const crypto = require('node:crypto');
  const secret = process.env.LIVEKIT_API_SECRET;

  if (!secret || !userId || !roomName || !sessionId) {
    throw new Error('LIVE session binding unavailable');
  }

  const payload = JSON.stringify([
    'livexa-live-session-v1',
    userId,
    roomName,
    sessionId
  ]);

  const signature = crypto
    .createHmac('sha256', secret)
    .update(payload, 'utf8')
    .digest('hex');

  return {
    livexaSessionId: sessionId,
    livexaSessionSignature: signature
  };
}

function livexaVerifyLiveSessionBinding(
  userId,
  roomName,
  metadata
) {
  try {
    const crypto = require('node:crypto');
    const parsed = JSON.parse(metadata || '{}');

    if (
      typeof parsed.livexaSessionId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(parsed.livexaSessionId) ||
      typeof parsed.livexaSessionSignature !== 'string' ||
      !/^[0-9a-f]{64}$/.test(parsed.livexaSessionSignature)
    ) {
      return null;
    }

    const expected = livexaCreateLiveSessionBinding(
      userId,
      roomName,
      parsed.livexaSessionId
    );

    const valid = crypto.timingSafeEqual(
      Buffer.from(expected.livexaSessionSignature, 'hex'),
      Buffer.from(parsed.livexaSessionSignature, 'hex')
    );

    return valid ? parsed.livexaSessionId : null;

  } catch {
    return null;
  }
}

/* LIVEXA_SESSION_SPECIFIC_REVOCATION_V2 */

function livexaResolveParticipantSession(roomName, participant) {
  const identity = participant?.identity;
  const userId = resolveLiveAccountId(identity);

  if (!userId) return null;

  const sessionId = livexaVerifyLiveSessionBinding(
    userId,
    roomName,
    participant.metadata
  );

  if (!sessionId) return null;

  const identityEngine = require('./livexa-live-identity.cjs');
  const expectedIdentity = identityEngine
    [livexaIsPreviewIdentity(identity)
      ? 'createLivePreviewIdentity'
      : 'createLiveMediaIdentity'](
      userId,
      sessionId,
      process.env.LIVEKIT_API_SECRET
    );

  if (identity !== expectedIdentity) {
    return null;
  }

  return {
    userId,
    sessionId,
    identity,
    legacy: identity === userId
  };
}

// LIVEXA_COMBINED_LIVE_POLICY_GUARD_V1
async function livexaEnforceJoinedSession(roomName, participant) {
  if (
    !roomName?.startsWith('live-social-') ||
    !participant?.identity ||
    !participant?.sid
  ) {
    return;
  }

  const identity = participant.identity;

  const binding = livexaResolveParticipantSession(
    roomName,
    participant
  );

  if (binding) {
    const { data: active, error } =
      await supabaseAdmin.rpc(
        'livexa_live_session_policy_allowed',
        {
          p_user_id: binding.userId,
          p_session_id: binding.sessionId
        }
      );

    if (error || typeof active !== 'boolean') {
      throw new Error('LIVE session verification unavailable');
    }

    if (active === true) return;
  }

  // LIVEXA_STRICT_MEDIA_IDENTITY_ACTIVATION_V1
  // Legacy and unsigned identities are no longer authorized.

  let current;

  try {
    current = await livekitRoomService.getParticipant(
      roomName,
      identity
    );
  } catch (error) {
    if (/not found|does not exist|not connected/i.test(
      String(error?.message || '')
    )) {
      return;
    }

    throw error;
  }

  if (!current || current.sid !== participant.sid) {
    return;
  }

  const currentBinding = livexaResolveParticipantSession(
    roomName,
    current
  );

  if (currentBinding) {
    const { data: active, error } =
      await supabaseAdmin.rpc(
        'livexa_live_session_policy_allowed',
        {
          p_user_id: currentBinding.userId,
          p_session_id: currentBinding.sessionId
        }
      );

    if (error || typeof active !== 'boolean') {
      throw new Error('LIVE session revalidation unavailable');
    }

    if (active === true) return;
  }

  await livekitRoomService.removeParticipant(
    roomName,
    identity
  );

  console.log('[LiveSessionGuard] Unauthorized media session removed');
}

// LIVEXA_BATCH_LIVE_SESSION_MONITOR_V1
async function livexaVerifyRoomSessions(roomName, participants) {
    const candidates = [];

    for (const participant of participants) {
        const userId = resolveLiveAccountId(
            participant?.identity
        );

        if (!participant?.identity || !participant?.sid) continue;

        if (!userId) {
            try {
                await livexaEnforceJoinedSession(
                    roomName,
                    participant
                );
            } catch {
                console.warn(
                    '[LiveSessionMonitor] Invalid identity removal failed'
                );
            }

            continue;
        }

        const sessionId = livexaResolveParticipantSession(
            roomName,
            participant
        )?.sessionId;

        if (!sessionId) {
            try {
                await livexaEnforceJoinedSession(
                    roomName,
                    participant
                );
            } catch {
                console.warn(
                    '[LiveSessionMonitor] Invalid binding enforcement failed'
                );
            }

            continue;
        }

        candidates.push({
            participant,
            user_id: userId,
            session_id: sessionId
        });
    }

    for (let offset = 0; offset < candidates.length; offset += 500) {
        if (livexaLiveSessionStopped) return;

        const batch = candidates.slice(offset, offset + 500);

        const { data, error } = await supabaseAdmin.rpc(
            'livexa_verify_live_sessions',
            {
                p_sessions: batch.map(item => ({
                    user_id: item.user_id,
                    session_id: item.session_id
                }))
            }
        );

        if (error || !Array.isArray(data)) {
            throw new Error('Batch LIVE verification unavailable');
        }

        const results = new Map(
            data.map(item => [
                `${item.user_id}:${item.session_id}`,
                item.is_active
            ])
        );

        for (const item of batch) {
            if (livexaLiveSessionStopped) return;

            const key = `${item.user_id}:${item.session_id}`;

            // LIVEXA_MONITOR_EXPLICIT_ALLOW_V1
            if (results.get(key) === true) continue;

            try {
                await livexaEnforceJoinedSession(
                    roomName,
                    item.participant
                );
            } catch {
                console.warn(
                    '[LiveSessionMonitor] Revocation enforcement failed'
                );
            }
        }
    }
}



// LIVEXA_SERVER_IDENTITY_COMPATIBILITY_V1
// LIVEXA_PREVIEW_SESSION_SECURITY_V1
function livexaIsPreviewIdentity(identity) {
  return typeof identity === 'string' &&
    /^lxp1:/i.test(identity);
}

function matchesLiveAccount(identity, accountId) {
  if (livexaIsPreviewIdentity(identity)) return false;

  return require('./livexa-live-identity.cjs')
    .matchesLiveAccount(identity, accountId);
}


// LIVEXA_SERVER_ACCOUNT_NORMALIZATION_V1
function resolveLiveAccountId(identity) {
  return require('./livexa-live-identity.cjs')
    .resolveLiveAccountId(identity);
}


// LIVEXA_ACCOUNT_PARTICIPANT_REMOVAL_V1
async function livexaRemoveAccountParticipants(
  roomName,
  accountId
) {
  if (
    !roomName ||
    !accountId ||
    resolveLiveAccountId(accountId) !== accountId
  ) {
    throw new Error('Invalid account removal request');
  }

  const participants =
    await livekitRoomService.listParticipants(roomName);

  const identities = [...new Set(
    participants
      .filter(participant =>
        require('./livexa-live-identity.cjs')
          .matchesLiveAccount(
            participant.identity,
            accountId
          )
      )
      .map(participant => participant.identity)
  )];

  let removed = 0;
  const failures = [];

  for (const identity of identities) {
    try {
      await livekitRoomService.removeParticipant(
        roomName,
        identity
      );

      removed += 1;
    } catch (error) {
      const message = String(error?.message || '');

      if (
        !/not found|does not exist|not connected/i.test(
          message
        )
      ) {
        failures.push(error);
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(
      'Account participant removal incomplete'
    );
  }

  return removed;
}


// LIVEXA_JOIN_PUBLISHER_ENFORCEMENT_V1
async function livexaEnforceSinglePublisher(roomName, joined) {
  if (
    !roomName?.startsWith('live-social-') ||
    !joined?.identity
  ) {
    return;
  }

  const accountId = resolveLiveAccountId(joined.identity);

  if (!accountId) return;

  const participants =
    await livekitRoomService.listParticipants(roomName);

  const publishers = [];

  for (const participant of participants) {
    if (
      participant.permission?.canPublish !== true ||
      !matchesLiveAccount(participant.identity, accountId)
    ) {
      continue;
    }

    const binding = livexaResolveParticipantSession(
      roomName,
      participant
    );

    if (!binding) continue;

    const { data: active, error } =
      await supabaseAdmin.rpc(
        'livexa_push_session_is_active',
        {
          p_user_id: binding.userId,
          p_session_id: binding.sessionId
        }
      );

    if (error) {
      throw new Error('Publisher session verification unavailable');
    }

    if (active === true) {
      publishers.push(participant);
    }
  }

  if (publishers.length < 2) return;

  // Deterministic winner for simultaneous join events.
  publishers.sort((a, b) => {
    const first = Number(a.joinedAt || 0);
    const second = Number(b.joinedAt || 0);

    if (first !== second) return first - second;

    return a.identity < b.identity
      ? -1
      : a.identity > b.identity ? 1 : 0;
  });

  const winner = publishers[0];

  for (const participant of publishers.slice(1)) {
    let current;
    let retained;

    try {
      current = await livekitRoomService.getParticipant(
        roomName,
        participant.identity
      );

      retained = await livekitRoomService.getParticipant(
        roomName,
        winner.identity
      );
    } catch (error) {
      if (/not found|does not exist|not connected/i.test(
        String(error?.message || '')
      )) {
        continue;
      }

      throw error;
    }

    if (
      !current ||
      current.sid !== participant.sid ||
      current.permission?.canPublish !== true ||
      !retained ||
      retained.sid !== winner.sid ||
      retained.permission?.canPublish !== true
    ) {
      continue;
    }

    try {
      await livekitRoomService.removeParticipant(
        roomName,
        current.identity
      );

      console.log('[LivePublisherGuard] Duplicate publisher removed');
    } catch (error) {
      if (!/not found|does not exist|not connected/i.test(
        String(error?.message || '')
      )) {
        throw error;
      }
    }
  }
}


// LIVEXA_PERIODIC_PUBLISHER_RECONCILIATION_V1
async function livexaReconcileRoomPublishers(roomName) {
  if (livexaLiveSessionStopped) return;

  const participants =
    await livekitRoomService.listParticipants(roomName);

  const groups = new Map();

  for (const participant of participants) {
    if (participant.permission?.canPublish !== true) {
      continue;
    }

    const binding = livexaResolveParticipantSession(
      roomName,
      participant
    );

    if (!binding) continue;

    const group = groups.get(binding.userId) || [];

    group.push(participant);
    groups.set(binding.userId, group);
  }

  for (const group of groups.values()) {
    if (livexaLiveSessionStopped) return;

    if (group.length < 2) continue;

    await livexaEnforceSinglePublisher(
      roomName,
      group[0]
    );
  }
}
