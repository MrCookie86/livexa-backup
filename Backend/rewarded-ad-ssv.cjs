'use strict';

const crypto = require('node:crypto');

const GOOGLE_KEYS_URL =
  'https://www.gstatic.com/admob/reward/verifier-keys.json';

const KEY_CACHE_TTL = 60 * 60 * 1000;

let cachedKeys = new Map();
let cacheExpiresAt = 0;
let refreshPromise = null;
let lastRefreshAt = 0;

async function refreshGoogleKeys() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    lastRefreshAt = Date.now();

    const response = await fetch(GOOGLE_KEYS_URL, {
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });

    if (!response.ok) {
      throw new Error('Google verification keys unavailable');
    }

    const payload = await response.json();
    const keys = new Map();

    for (const entry of payload.keys || []) {
      const key = crypto.createPublicKey(entry.pem);

      if (key.asymmetricKeyType !== 'ec') {
        throw new Error('Invalid Google verification key');
      }

      keys.set(String(entry.keyId), key);
    }

    if (!keys.size) {
      throw new Error('No Google verification keys available');
    }

    cachedKeys = keys;
    cacheExpiresAt = Date.now() + KEY_CACHE_TTL;
  })();

  try {
    await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

async function getGoogleKey(keyId) {
  if (Date.now() >= cacheExpiresAt) {
    await refreshGoogleKeys();
  }

  if (
    !cachedKeys.has(keyId) &&
    Date.now() - lastRefreshAt >= 60000
  ) {
    await refreshGoogleKeys();
  }

  const key = cachedKeys.get(keyId);

  if (!key) {
    throw new Error('Unknown Google verification key');
  }

  return key;
}

async function verifyRewardedAdSignature(rawUrl) {
  if (
    typeof rawUrl !== 'string' ||
    rawUrl.length > 8192 ||
    rawUrl.includes('#')
  ) {
    throw new Error('Invalid callback URL');
  }

  const queryIndex = rawUrl.indexOf('?');

  if (queryIndex < 0) {
    throw new Error('Missing callback query');
  }

  const rawQuery = rawUrl.slice(queryIndex + 1);

  const match = rawQuery.match(
    /^(.+)&signature=([A-Za-z0-9_-]+={0,2})&key_id=([0-9]{1,20})$/
  );

  if (!match) {
    throw new Error('Invalid callback signature format');
  }

  const [, signedContent, encodedSignature, keyId] = match;

  const params = new URLSearchParams(signedContent);
  const seen = new Set();

  for (const [name] of params) {
    if (
      seen.has(name) ||
      name === 'signature' ||
      name === 'key_id'
    ) {
      throw new Error('Duplicate or invalid callback parameter');
    }

    seen.add(name);
  }

  const key = await getGoogleKey(keyId);

  const signature = Buffer.from(
    encodedSignature,
    'base64url'
  );

  const valid = crypto.verify(
    'sha256',
    Buffer.from(signedContent, 'utf8'),
    {
      key,
      dsaEncoding: 'der',
    },
    signature
  );

  if (!valid) {
    throw new Error('Invalid Google callback signature');
  }

  return {
    params,
    keyId,
    signatureVerifiedAt: new Date().toISOString(),
  };
}

function parseVerifiedRewardedAd(verified) {
  const { params, keyId, signatureVerifiedAt } = verified;

  const sessionId = params.get('custom_data');
  const userId = params.get('user_id');
  const transactionId = params.get('transaction_id');
  const adUnit = params.get('ad_unit');
  const rewardAmount = params.get('reward_amount');
  const rewardItem = params.get('reward_item');
  const timestamp = params.get('timestamp');

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!sessionId || !uuidPattern.test(sessionId)) {
    throw new Error('Invalid reward session ID');
  }

  if (!userId || !uuidPattern.test(userId)) {
    throw new Error('Invalid reward user ID');
  }

  if (
    !transactionId ||
    !transactionId.trim() ||
    transactionId.length > 256
  ) {
    throw new Error('Invalid provider transaction ID');
  }

  if (!adUnit || !/^[0-9]{1,30}$/.test(adUnit)) {
    throw new Error('Invalid advertisement unit');
  }

  if (!rewardAmount || !/^[0-9]{1,10}$/.test(rewardAmount)) {
    throw new Error('Invalid provider reward amount');
  }

  const amount = Number(rewardAmount);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Invalid provider reward amount');
  }

  if (
    !rewardItem ||
    !rewardItem.trim() ||
    rewardItem.length > 128
  ) {
    throw new Error('Invalid provider reward item');
  }

  if (!timestamp || !/^[0-9]{13}$/.test(timestamp)) {
    throw new Error('Invalid provider timestamp');
  }

  const eventTime = Number(timestamp);

  if (
    !Number.isSafeInteger(eventTime) ||
    eventTime > Date.now()
  ) {
    throw new Error('Invalid advertisement event time');
  }

  return {
    sessionId,
    userId,
    transactionId,
    adUnit,
    rewardAmount: amount,
    rewardItem,
    providerEventAt: new Date(eventTime).toISOString(),
    signatureKeyId: keyId,
    signatureVerifiedAt,
  };
}

function createRewardedAdSSVHandler(supabaseAdmin) {
  return async function handleRewardedAdSSV(req, res) {
    const respond = (status, body) => {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(body));
    };

    if (req.method !== 'GET') {
      return respond(405, { error: 'Method not allowed' });
    }

    let verified;

    try {
      verified = await verifyRewardedAdSignature(req.url);
    } catch (error) {
      const message = error.message || '';

      if (
        message.startsWith('Invalid') ||
        message.startsWith('Missing') ||
        message.startsWith('Duplicate')
      ) {
        return respond(400, { error: 'Invalid callback' });
      }

      return respond(503, {
        error: 'Verification temporarily unavailable',
      });
    }

    let callback;

    try {
      callback = parseVerifiedRewardedAd(verified);
    } catch {
      return respond(400, {
        error: 'Invalid callback parameters',
      });
    }

    try {
      const { data, error } = await supabaseAdmin.rpc(
        'ingest_verified_rewarded_ad',
        {
          p_session_id: callback.sessionId,
          p_user_id: callback.userId,
          p_transaction_id: callback.transactionId,
          p_ad_unit: callback.adUnit,
          p_reward_amount: callback.rewardAmount,
          p_reward_item: callback.rewardItem,
          p_event_at: callback.providerEventAt,
          p_signature_key_id: callback.signatureKeyId,
          p_signature_verified_at: callback.signatureVerifiedAt,
        }
      );

      if (error) {
        console.warn('[RewardedAdsSSV] Ingestion failed:', error.code);

        return respond(503, {
          error: 'Callback ingestion unsuccessful',
        });
      }

      if (
        !data?.callback_id ||
        !['accepted', 'already_received'].includes(data.status)
      ) {
        return respond(503, {
          error: 'Callback not accepted',
        });
      }

      return respond(200, { received: true });

    } catch {
      return respond(503, {
        error: 'Callback temporarily unavailable',
      });
    }
  };
}

module.exports = {
  verifyRewardedAdSignature,
  parseVerifiedRewardedAd,
  createRewardedAdSSVHandler,
};
