'use strict';

const { randomUUID } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { DataPacket_Kind } = require('livekit-server-sdk');

const TOPIC = 'live-social.verified-gift.v1';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROOM_RE = /^live-social-[a-zA-Z0-9-]{3,110}$/;

function createVerifiedGiftPublisher({
  supabase,
  supabaseAdmin,
  livekitRoomService,
  verifySessionUser,
  resolveGiftTransport
}) {
  // LIVEXA_CENTRAL_ENDPOINT_SESSION_GUARD_V1
  if (typeof verifySessionUser !== 'function') {
    throw new Error('Central session verifier required');
  }
  if (typeof resolveGiftTransport !== 'function') throw new Error('Verified gift transport resolver required');
  return async function handleVerifiedGiftPublish(req, res, sendJSON) {
    let claimToken = null;
    let transactionId = null;
    let publishedToLiveKit = false;

    try {
      const match = /^Bearer\s+(\S+)$/i.exec(
        req.headers.authorization || ''
      );

      if (!match) {
        return sendJSON(res, 401, {
          error: 'Authentication required'
        });
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk.toString('utf8');

        if (body.length > 4096) {
          return sendJSON(res, 413, {
            error: 'Request too large'
          });
        }
      }

      let input;

      try {
        input = JSON.parse(body);
      } catch {
        return sendJSON(res, 400, {
          error: 'Invalid JSON'
        });
      }

      transactionId = input?.transactionId;
      const roomName = input?.roomName;

      if (
        typeof transactionId !== 'string' ||
        !UUID_RE.test(transactionId) ||
        typeof roomName !== 'string' ||
        !ROOM_RE.test(roomName)
      ) {
        return sendJSON(res, 400, {
          error: 'Invalid gift request'
        });
      }

      const { data: auth, error: authError } =
        await verifySessionUser(match[1]);

      if (
        authError ||
        !auth?.user ||
        auth.user.is_anonymous
      ) {
        return sendJSON(res, 401, {
          error: 'Invalid user session'
        });
      }

      const senderId = auth.user.id;

      // Never trust gift details supplied by the client.
      const { data: transaction, error: transactionError } =
        await supabaseAdmin
          .from('gift_transactions')
          .select(
            'transaction_id,sender_id,recipient_id,gift_id,' +
            'quantity,total_coin_cost,room_id,status'
          )
          .eq('transaction_id', transactionId)
          .eq('sender_id', senderId)
          .maybeSingle();

      if (transactionError) {
        throw transactionError;
      }

      if (
        !transaction ||
        transaction.status !== 'completed' ||
        transaction.room_id !== roomName ||
        !Number.isSafeInteger(Number(transaction.total_coin_cost)) ||
        Number(transaction.total_coin_cost) <= 0 ||
        !Number.isInteger(transaction.quantity) ||
        transaction.quantity < 1 ||
        transaction.quantity > 100
      ) {
        return sendJSON(res, 403, {
          error: 'Verified paid gift not available'
        });
      }

      const { data: room, error: roomError } =
        await supabaseAdmin
          .from('live_rooms')
          .select('room_name,host_id,mode,status,ended_at')
          .eq('room_name', roomName)
          .eq('status', 'active')
          .is('ended_at', null)
          .maybeSingle();

      if (roomError) {
        throw roomError;
      }

      if (
        !room ||
        !['solo', 'multiGuest', 'pk'].includes(room.mode)
      ) {
        return sendJSON(res, 403, {
          error: 'LIVE room not active'
        });
      }

      if (
        ['solo', 'pk'].includes(room.mode) &&
        transaction.recipient_id !== room.host_id
      ) {
        return sendJSON(res, 403, {
          error: 'Invalid LIVE gift recipient'
        });
      }

      const rpcName = room.mode === 'multiGuest'
        ? 'verify_multiguest_live_gift'
        : 'verify_solo_live_gift';

      // Execute verification with the authenticated sender's JWT.
      // SECURITY DEFINER RPC requires auth.uid() to be present.
      // Keep service-role ownership checks above unchanged.
      const userVerifier = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_PUBLISHABLE_KEY,
        {
          global: {
            headers: {
              Authorization: `Bearer ${match[1]}`
            }
          },
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
          }
        }
      );

      const { data: verifiedData, error: verifyError } =
        await userVerifier.rpc(rpcName, {
          p_transaction_id: transactionId,
          p_room_name: roomName
        });

      if (verifyError) {
        throw verifyError;
      }

      const verified = Array.isArray(verifiedData)
        ? verifiedData[0]
        : verifiedData;

      if (
        !verified ||
        verified.transaction_id !== transactionId ||
        verified.room_name !== roomName ||
        verified.gift_id !== transaction.gift_id ||
        Number(verified.quantity) !== transaction.quantity
      ) {
        return sendJSON(res, 403, {
          error: 'Gift verification failed'
        });
      }

      // The RPC also enforces Multi-Guest recipient validity.
      if (room.mode === 'multiGuest' &&
          verified.recipient_id &&
          verified.recipient_id !== transaction.recipient_id) {
        return sendJSON(res, 403, {
          error: 'Recipient verification failed'
        });
      }

      // CLIVE04: preserve the original financial/verification room.
      // Resolve media delivery from server-observed publishers only.
      const streamRoomName = await resolveGiftTransport(roomName, room.host_id);
      if (typeof streamRoomName !== 'string' || !ROOM_RE.test(streamRoomName)) {
        return sendJSON(res, 503, { error: 'Verified LIVE gift transport unavailable' });
      }

      claimToken = randomUUID();

      const { data: claimed, error: claimError } =
        await supabaseAdmin.rpc(
          'claim_gift_livekit_publication',
          {
            p_transaction_id: transactionId,
            p_room_name: roomName,
            p_claim_token: claimToken
          }
        );

      if (claimError) {
        throw claimError;
      }

      if (claimed !== true) {
        return sendJSON(res, 409, {
          error: 'Gift already published or being processed'
        });
      }

      const event = {
        version: 1,
        type: 'verified-gift',
        transactionId,
        roomName,
        streamRoomName,
        giftId: verified.gift_id,
        quantity: Number(verified.quantity),
        issuedAt: Date.now()
      };

      await livekitRoomService.sendData(
        streamRoomName,
        Buffer.from(JSON.stringify(event), 'utf8'),
        DataPacket_Kind.RELIABLE,
        { topic: TOPIC }
      );

      publishedToLiveKit = true;

      const { data: finalized, error: finalError } =
        await supabaseAdmin
          .from('gift_livekit_publications')
          .update({
            status: 'published',
            published_at: new Date().toISOString(),
            lease_until: null,
            updated_at: new Date().toISOString()
          })
          .eq('transaction_id', transactionId)
          .eq('claim_token', claimToken)
          .eq('status', 'publishing')
          .select('transaction_id');

      if (finalError || finalized?.length !== 1) {
        throw finalError ||
          new Error('Publication finalization failed');
      }

      return sendJSON(res, 200, {
        ok: true,
        transactionId,
        published: true
      });

    } catch (error) {
      console.error('[GiftPublisher] Failed:', {
        transactionId,
        message: error?.message
      });

      // Only release the claim when publication did NOT succeed.
      if (claimToken && transactionId && !publishedToLiveKit) {
        try {
          await supabaseAdmin
            .from('gift_livekit_publications')
            .update({
              status: 'pending',
              lease_until: null,
              updated_at: new Date().toISOString()
            })
            .eq('transaction_id', transactionId)
            .eq('claim_token', claimToken)
            .eq('status', 'publishing');
        } catch (releaseError) {
          console.warn(
            '[GiftPublisher] Claim release failed',
            releaseError
          );
        }
      }

      return sendJSON(res, 503, {
        error: 'Gift publication temporarily unavailable'
      });
    }
  };
}

module.exports = { createVerifiedGiftPublisher };