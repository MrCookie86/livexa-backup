'use strict';
// Generated from the original signed session-binding functions.
// Secret is supplied by the private Durable Object environment.
const {resolveLiveAccountId}=require('./livexa-live-identity.cjs');
const livexaIsPreviewIdentity=identity=>typeof identity==='string'&&/^lxp1:/i.test(identity);
function createSessionBinding(secret){
function livexaCreateLiveSessionBinding(
  userId,
  roomName,
  sessionId
) {
  const crypto = require('node:crypto');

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
      secret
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


return {livexaCreateLiveSessionBinding,livexaVerifyLiveSessionBinding,livexaResolveParticipantSession};
}
module.exports={createSessionBinding,livexaIsPreviewIdentity};
