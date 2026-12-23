import { supabase } from '../supabaseClient';

import {
  getLivexaPushInstallationIdentity,
} from './LivexaPushInstallationIdentity';

export type LivexaPushEventType =
  | 'direct_message'
  | 'follow'
  | 'post_like'
  | 'post_comment'
  | 'story_reaction'
  | 'following_live'
  | 'following_post';

export type LivexaAuthorizedPushTap = {
  eventId: string;
  type: LivexaPushEventType;
  entityId: string;
  actorId: string;
  recipientId: string;
  sessionId: string;
  installationId: string;
  bindingVersion: string;
  messageId: string | null;
  conversationId: string | null;
  notificationId: string | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EVENT_TYPES = new Set<string>([
  'direct_message',
  'follow',
  'post_like',
  'post_comment',
  'story_reaction',
  'following_live',
  'following_post',
]);

const inFlight = new Set<string>();

function isUUID(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    UUID_PATTERN.test(value)
  );
}

async function getVerifiedSession() {

  const { data, error } =
    await supabase.auth.getSession();

  if (error || !data.session) return null;

  const session = data.session;

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims(session.access_token);

  const claims = claimsData?.claims;

  if (
    claimsError ||
    !claims ||
    !isUUID(claims.sub) ||
    !isUUID(claims.session_id) ||
    claims.sub !== session.user.id ||
    session.user.is_anonymous
  ) return null;

  return {
    userId: claims.sub,
    sessionId: claims.session_id,
  };
}

function parsePayload(
  input: unknown
): LivexaAuthorizedPushTap | null {

  if (!input || typeof input !== 'object') {
    return null;
  }

  const row = input as Record<string, unknown>;

  if (
    typeof row.type !== 'string' ||
    !EVENT_TYPES.has(row.type) ||
    !isUUID(row.eventId) ||
    !isUUID(row.entityId) ||
    !isUUID(row.actorId) ||
    !isUUID(row.recipientId) ||
    !isUUID(row.sessionId) ||
    !isUUID(row.installationId) ||
    !isUUID(row.bindingVersion) ||
    row.actorId === row.recipientId
  ) return null;

  const messageId =
    isUUID(row.messageId) ? row.messageId : null;

  const conversationId =
    isUUID(row.conversationId) ? row.conversationId : null;

  const notificationId =
    isUUID(row.notificationId) ? row.notificationId : null;

  if (
    row.type === 'direct_message' &&
    (!messageId || !conversationId)
  ) return null;

  return {
    eventId: row.eventId,
    type: row.type as LivexaPushEventType,
    entityId: row.entityId,
    actorId: row.actorId,
    recipientId: row.recipientId,
    sessionId: row.sessionId,
    installationId: row.installationId,
    bindingVersion: row.bindingVersion,
    messageId,
    conversationId,
    notificationId,
  };
}

function sameSession(
  session: Awaited<ReturnType<typeof getVerifiedSession>>,
  event: LivexaAuthorizedPushTap
) {
  return (
    !!session &&
    session.userId === event.recipientId &&
    session.sessionId === event.sessionId
  );
}

function sameEvent(
  first: LivexaAuthorizedPushTap,
  second: LivexaAuthorizedPushTap
) {
  return (
    first.eventId === second.eventId &&
    first.type === second.type &&
    first.entityId === second.entityId &&
    first.actorId === second.actorId &&
    first.recipientId === second.recipientId &&
    first.sessionId === second.sessionId &&
    first.installationId === second.installationId &&
    first.bindingVersion === second.bindingVersion &&
    first.messageId === second.messageId &&
    first.conversationId === second.conversationId &&
    first.notificationId === second.notificationId
  );
}

export async function isLivexaPushTapSessionCurrent(
  event: LivexaAuthorizedPushTap
): Promise<boolean> {

  try {
    return sameSession(
      await getVerifiedSession(),
      event
    );
  } catch {
    return false;
  }
}

export async function authorizeLivexaPushTap(
  input: unknown
): Promise<LivexaAuthorizedPushTap | null> {

  const payload = parsePayload(input);

  if (!payload) return null;

  const key =
    payload.sessionId + ':' + payload.eventId;

  if (inFlight.has(key)) return null;

  inFlight.add(key);

  try {

    const session = await getVerifiedSession();

    if (!sameSession(session, payload)) {
      return null;
    }

    const identity =
      await getLivexaPushInstallationIdentity();

    if (
      identity.installationId !== payload.installationId
    ) return null;

    const retryDelays = [0, 500, 1500];

    for (const delay of retryDelays) {

      if (delay > 0) {
        await new Promise<void>(resolve => {
          setTimeout(resolve, delay);
        });
      }

      if (
        !sameSession(
          await getVerifiedSession(),
          payload
        )
      ) return null;

      const { data, error } = await supabase.rpc(
        'livexa_authorize_push_tap',
        {
          p_event_id: payload.eventId,
          p_installation_id: identity.installationId,
          p_binding_version: payload.bindingVersion,
          p_installation_secret: identity.installationSecret,
        }
      );

      if (error) return null;

      if (!data) continue;

      const verified = parsePayload(data);

      if (
        !verified ||
        !sameEvent(payload, verified)
      ) return null;

      if (
        !sameSession(
          await getVerifiedSession(),
          verified
        )
      ) return null;

      return verified;
    }

    return null;

  } catch {

    return null;

  } finally {

    inFlight.delete(key);

  }
}