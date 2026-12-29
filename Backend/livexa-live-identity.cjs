'use strict';

const crypto = require('node:crypto');

const UUID =
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const accountPattern = new RegExp(`^${UUID}$`, 'i');

const mediaPattern = new RegExp(
  `^lx1:(${UUID}):([0-9a-f]{64})$`,
  'i'
);

function resolveLiveAccountId(identity) {
  if (typeof identity !== 'string') return null;

  if (accountPattern.test(identity)) {
    return identity.toLowerCase();
  }

  const match = mediaPattern.exec(identity);

  if (match) return match[1].toLowerCase();

  const previewPattern = new RegExp(
    `^lxp1:(${UUID}):([0-9a-f]{64})$`,
    'i'
  );

  const previewMatch = previewPattern.exec(identity);

  return previewMatch
    ? previewMatch[1].toLowerCase()
    : null;
}

function createLiveMediaIdentity(userId, sessionId, secret) {
  if (
    typeof userId !== 'string' ||
    typeof sessionId !== 'string' ||
    !accountPattern.test(userId) ||
    !accountPattern.test(sessionId) ||
    typeof secret !== 'string' ||
    !secret
  ) {
    throw new Error('Invalid LIVE identity input');
  }

  const account = userId.toLowerCase();

  const reference = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify([
      'livexa-media-identity-v1',
      account,
      sessionId.toLowerCase()
    ]))
    .digest('hex');

  return `lx1:${account}:${reference}`;
}

function createLivePreviewIdentity(userId, sessionId, secret) {
  if (
    typeof userId !== 'string' ||
    typeof sessionId !== 'string' ||
    !accountPattern.test(userId) ||
    !accountPattern.test(sessionId) ||
    typeof secret !== 'string' ||
    !secret
  ) {
    throw new Error('Invalid LIVE preview identity input');
  }

  const account = userId.toLowerCase();

  const reference = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify([
      'livexa-preview-identity-v1',
      account,
      sessionId.toLowerCase()
    ]))
    .digest('hex');

  return `lxp1:${account}:${reference}`;
}

function matchesLiveAccount(identity, accountId) {
  if (typeof accountId !== 'string') return false;

  const resolved = resolveLiveAccountId(identity);

  return resolved !== null &&
    resolved === accountId.toLowerCase();
}

module.exports = {
  resolveLiveAccountId,
  createLiveMediaIdentity,
  createLivePreviewIdentity,
  matchesLiveAccount
};
