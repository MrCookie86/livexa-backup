import { Platform } from 'react-native';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SECRET_PATTERN = /^[0-9a-f]{64}$/;

type ChallengeContext = {
  requestId: string;
  installationId: string;
  recipientId: string;
  sessionId: string;
};

type DeviceChallenge = ChallengeContext & {
  challengeId: string;
  secret: string;
};

type ChallengeResponse = {
  accepted: boolean;
  requestId: string;
  challengeId: string;
  expiresInSeconds: number;
};

type PendingChallenge = {
  context: ChallengeContext;
  expectedChallengeId: string | null;
  bufferedChallenge: DeviceChallenge | null;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (value: DeviceChallenge | null) => void;
};

let pending: PendingChallenge | null = null;

let subscription: {
  remove: () => void;
} | null = null;

function finish(
  value: DeviceChallenge | null
): void {

  const current = pending;

  if (!current) return;

  pending = null;

  clearTimeout(current.timer);

  current.bufferedChallenge = null;

  current.resolve(value);
}

function tryComplete(): void {

  const current = pending;

  if (!current) return;

  if (Date.now() >= current.expiresAt) {
    finish(null);
    return;
  }

  const challenge = current.bufferedChallenge;

  if (
    challenge &&
    current.expectedChallengeId &&
    challenge.challengeId ===
      current.expectedChallengeId
  ) {
    finish(challenge);
  }
}

function receiveChallenge(
  data: Record<string, unknown>
): void {

  const current = pending;

  if (!current) return;

  if (Date.now() >= current.expiresAt) {
    finish(null);
    return;
  }

  if (
    data.type !== 'livexa_device_verification' ||
    data.requestId !== current.context.requestId ||
    data.installationId !==
      current.context.installationId ||
    data.recipientId !== current.context.recipientId ||
    data.sessionId !== current.context.sessionId ||
    typeof data.challengeId !== 'string' ||
    !UUID_PATTERN.test(data.challengeId) ||
    typeof data.secret !== 'string' ||
    !SECRET_PATTERN.test(data.secret)
  ) {
    return;
  }

  if (
    current.expectedChallengeId &&
    data.challengeId !== current.expectedChallengeId
  ) {
    return;
  }

  current.bufferedChallenge = {
    ...current.context,
    challengeId: data.challengeId,
    secret: data.secret,
  };

  tryComplete();
}

function ensureListener(): void {

  if (subscription) return;

  if (Platform.OS !== 'android') {
    throw new Error('Unsupported challenge platform');
  }

  const Notifications =
    require('expo-notifications') as
      typeof import('expo-notifications');

  subscription =
    Notifications.addNotificationReceivedListener(
      notification => {

        const data =
          notification.request.content.data;

        if (data && typeof data === 'object') {
          receiveChallenge(data);
        }
      }
    );
}

export function beginLivexaPushChallenge(
  context: ChallengeContext
): Promise<DeviceChallenge | null> {

  if (
    !UUID_PATTERN.test(context.requestId) ||
    !UUID_PATTERN.test(context.installationId) ||
    !UUID_PATTERN.test(context.recipientId) ||
    !UUID_PATTERN.test(context.sessionId)
  ) {
    throw new Error('Invalid challenge context');
  }

  finish(null);

  ensureListener();

  return new Promise(resolve => {

    const timer = setTimeout(() => {

      if (
        pending?.context.requestId ===
        context.requestId
      ) {
        finish(null);
      }

    }, 120000);

    pending = {
      context: { ...context },
      expectedChallengeId: null,
      bufferedChallenge: null,
      expiresAt: Date.now() + 120000,
      timer,
      resolve,
    };
  });
}

export function confirmLivexaPushChallengeResponse(
  response: ChallengeResponse
): boolean {

  const current = pending;

  if (!current) return false;

  if (
    response?.requestId !== current.context.requestId
  ) {
    return false;
  }

  if (
    response.accepted !== true ||
    typeof response.challengeId !== 'string' ||
    !UUID_PATTERN.test(response.challengeId) ||
    !Number.isFinite(response.expiresInSeconds) ||
    response.expiresInSeconds <= 0 ||
    response.expiresInSeconds > 120
  ) {
    finish(null);
    return false;
  }

  current.expectedChallengeId =
    response.challengeId;

  current.expiresAt = Math.min(
    current.expiresAt,
    Date.now() + response.expiresInSeconds * 1000
  );

  if (
    current.bufferedChallenge &&
    current.bufferedChallenge.challengeId !==
      current.expectedChallengeId
  ) {
    current.bufferedChallenge = null;
  }

  tryComplete();

  return true;
}

export function cancelLivexaPushChallenge(
  requestId?: string
): void {

  if (
    requestId &&
    pending?.context.requestId !== requestId
  ) {
    return;
  }

  finish(null);
}

export function disposeLivexaPushChallengeReceiver():
  void {

  finish(null);

  subscription?.remove();

  subscription = null;
}