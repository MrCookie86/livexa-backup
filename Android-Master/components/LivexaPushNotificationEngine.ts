import { Platform, AppState } from 'react-native';
import { supabase } from '../supabaseClient';

import {
  getLivexaPushInstallationIdentity,
  createLivexaPushRequestId,
} from './LivexaPushInstallationIdentity';

import {
  beginLivexaPushChallenge,
  confirmLivexaPushChallengeResponse,
  cancelLivexaPushChallenge,
} from './LivexaPushChallengeReceiver';

// LIVEXA_SECURE_PUSH_REGISTRATION_V2

const PUSH_NATIVE_ENABLED = true;

const API_BASE =
  process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '';

let generation = 0;

let logoutInProgress = false;

let currentToken: string | null = null;

let tokenListener: { remove: () => void } | null = null;

let observedUserId: string | null = null;

let tokenRefreshTimer:
  ReturnType<typeof setTimeout> | null = null;

function stopTokenObservation(): void {

  tokenListener?.remove();

  tokenListener = null;

  observedUserId = null;

  if (tokenRefreshTimer) {
    clearTimeout(tokenRefreshTimer);
    tokenRefreshTimer = null;
  }
}

function observeTokenChanges(userId: string): void {

  observedUserId = userId;

  if (tokenListener) return;

  const Notifications =
    require('expo-notifications') as
      typeof import('expo-notifications');

  tokenListener = Notifications.addPushTokenListener(
    token => {

      if (
        logoutInProgress ||
        token.type !== 'android' ||
        typeof token.data !== 'string' ||
        token.data === currentToken ||
        !observedUserId
      ) {
        return;
      }

      verifiedBinding = null;

      if (tokenRefreshTimer) {
        clearTimeout(tokenRefreshTimer);
      }

      tokenRefreshTimer = setTimeout(() => {

        tokenRefreshTimer = null;

        const userId = observedUserId;

        if (!userId || logoutInProgress) return;

        void (async () => {

          if (registrationTask) {
            await registrationTask;
          }

          if (
            logoutInProgress ||
            observedUserId !== userId
          ) {
            return;
          }

          verifiedBinding = null;

          if (AppState.currentState === 'active') {
            await registerLivexaPushDevice(userId);
          }

        })().catch(() => {
          console.warn('[LivexaPush] Token refresh deferred');
        });

      }, 16000);
    }
  );
}

async function suspendInstallationNotifications():
  Promise<boolean> {

  verifiedBinding = null;

  const identity =
    await getLivexaPushInstallationIdentity();

  const { data, error } = await supabase.rpc(
    'livexa_deactivate_push_installation',
    {
      p_installation_id: identity.installationId,
      p_installation_secret: identity.installationSecret,
    }
  );

  if (error || data !== true) return false;

  currentToken = null;

  return true;
}

let registrationTask: Promise<boolean> | null = null;

let registrationUserId: string | null = null;

// LIVEXA_PUSH_REGISTRATION_SESSION_V1
let registrationSessionId: string | null = null;

let activeController: AbortController | null = null;

// LIVEXA_PUSH_CHALLENGE_COOLDOWN_V1
let challengeCooldown: {
  userId: string;
  sessionId: string;
  token: string;
  retryAfter: number;
} | null = null;

let verifiedBinding: {
  userId: string;
  sessionId: string;
  token: string;
  verifiedAt: number;
} | null = null;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isCurrent(requestGeneration: number): boolean {
  return (
    !logoutInProgress &&
    requestGeneration === generation
  );
}

async function getCurrentSession(expectedUserId: string) {

  const { data, error } = await supabase.auth.getSession();

  const session = data.session;

  if (
    error ||
    !session ||
    session.user.id !== expectedUserId
  ) {
    return null;
  }

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims(session.access_token);

  const claims = claimsData?.claims;

  if (
    claimsError ||
    claims?.sub !== expectedUserId ||
    typeof claims?.session_id !== 'string' ||
    !UUID_PATTERN.test(claims.session_id)
  ) {
    return null;
  }

  return {
    accessToken: session.access_token,
    userId: expectedUserId,
    sessionId: claims.session_id,
  };
}

async function registerDeviceInternal(
  expectedUserId: string,
  expectedSessionId: string,
  requestGeneration: number
): Promise<boolean> {

  if (
    !PUSH_NATIVE_ENABLED ||
    Platform.OS !== 'android' ||
    AppState.currentState !== 'active' ||
    !API_BASE
  ) {
    return false;
  }

  let requestId: string | undefined;

  let controller: AbortController | null = null;

  let requestTimer:
    ReturnType<typeof setTimeout> | undefined;

  try {

    const Notifications =
      require('expo-notifications') as
        typeof import('expo-notifications');

    // LIVEXA_UNIVERSAL_NOTIFICATION_CHANNELS_V2
    const channels = [
      {
        id: 'livexa-messages',
        name: 'Direct Messages',
        importance: Notifications.AndroidImportance.HIGH,
      },
      {
        id: 'livexa-live',
        name: 'Following Hosts LIVE',
        importance: Notifications.AndroidImportance.HIGH,
      },
      {
        id: 'livexa-social',
        name: 'Followers, Likes and Comments',
        importance: Notifications.AndroidImportance.DEFAULT,
      },
      {
        id: 'livexa-stories',
        name: 'Story Interactions',
        importance: Notifications.AndroidImportance.DEFAULT,
      },
      {
        id: 'livexa-posts',
        name: 'Following Accounts New Posts',
        importance: Notifications.AndroidImportance.DEFAULT,
      },
    ];

    for (const channel of channels) {
      await Notifications.setNotificationChannelAsync(
        channel.id,
        {
          name: channel.name,
          importance: channel.importance,
          vibrationPattern: [0, 250, 150, 250],
        }
      );
    }



    let permission =
      await Notifications.getPermissionsAsync();

    if (!isCurrent(requestGeneration)) return false;

    if (!permission.granted && permission.canAskAgain) {
      permission =
        await Notifications.requestPermissionsAsync();
    }

    if (!isCurrent(requestGeneration)) return false;

    if (!permission.granted) {

      stopTokenObservation();

      await suspendInstallationNotifications();

      return false;
    }

    observeTokenChanges(expectedUserId);

    const result =
      await Notifications.getDevicePushTokenAsync();

    if (
      result.type !== 'android' ||
      typeof result.data !== 'string' ||
      !isCurrent(requestGeneration)
    ) {
      return false;
    }

    const token = result.data;

    const session =
      await getCurrentSession(expectedUserId);

    if (
      !session ||
      session.sessionId !== expectedSessionId ||
      !isCurrent(requestGeneration)
    ) {
      return false;
    }

    // Avoid repeated challenges during normal foreground use.

    if (
      verifiedBinding?.userId === session.userId &&
      verifiedBinding.sessionId === session.sessionId &&
      verifiedBinding.token === token &&
      Date.now() - verifiedBinding.verifiedAt < 300000
    ) {
      return true;
    }

    const identity =
      await getLivexaPushInstallationIdentity();

    if (!isCurrent(requestGeneration)) return false;

    // LIVEXA_EXISTING_PUSH_BINDING_V1
    const { data: existingBinding, error: bindingError } =
      await supabase.rpc(
        'livexa_confirm_push_binding',
        {
          p_installation_id: identity.installationId,
          p_installation_secret: identity.installationSecret,
          p_token: token,
        }
      );

    if (!isCurrent(requestGeneration)) return false;

    // A network or RPC failure is not proof that
    // the existing device binding is invalid.
    if (bindingError) return false;

    const bindingSession =
      await getCurrentSession(expectedUserId);

    if (
      !bindingSession ||
      bindingSession.sessionId !== expectedSessionId ||
      !isCurrent(requestGeneration)
    ) {
      return false;
    }

    if (existingBinding === true) {
      currentToken = token;

      verifiedBinding = {
        userId: session.userId,
        sessionId: session.sessionId,
        token,
        verifiedAt: Date.now(),
      };

      challengeCooldown = null;

      console.log('[LivexaPush] Existing device binding confirmed');

      return true;
    }

    if (existingBinding !== false) return false;

    if (
      challengeCooldown?.userId === session.userId &&
      challengeCooldown.sessionId === session.sessionId &&
      challengeCooldown.token === token &&
      Date.now() < challengeCooldown.retryAfter
    ) {
      return false;
    }

    // Prevent repeated challenge requests after failures.
    challengeCooldown = {
      userId: session.userId,
      sessionId: session.sessionId,
      token,
      retryAfter: Date.now() + 600000,
    };

    requestId = createLivexaPushRequestId();

    const challengeTask = beginLivexaPushChallenge({
      requestId,
      installationId: identity.installationId,
      recipientId: session.userId,
      sessionId: session.sessionId,
    });

    controller = new AbortController();

    activeController = controller;

    requestTimer = setTimeout(
      () => controller?.abort(),
      30000
    );

    const response = await fetch(
      API_BASE.replace(/\/+$/, '') +
        '/api/push/device/challenge',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          installationId: identity.installationId,
          installationSecretHash:
            identity.installationSecretHash,
          requestId,
          token,
        }),
        signal: controller.signal,
      }
    );

    clearTimeout(requestTimer);

    if (
      !response.ok ||
      !isCurrent(requestGeneration)
    ) {
      return false;
    }

    const responseData = await response.json();

    if (
      !isCurrent(requestGeneration) ||
      !confirmLivexaPushChallengeResponse(responseData)
    ) {
      return false;
    }

    const challenge = await challengeTask;

    if (
      !challenge ||
      !isCurrent(requestGeneration)
    ) {
      return false;
    }

    const latestSession =
      await getCurrentSession(expectedUserId);

    if (
      !latestSession ||
      latestSession.sessionId !== session.sessionId ||
      !isCurrent(requestGeneration)
    ) {
      return false;
    }

    const latestPermission =
      await Notifications.getPermissionsAsync();

    if (!isCurrent(requestGeneration)) return false;

    if (!latestPermission.granted) {

      stopTokenObservation();

      await suspendInstallationNotifications();

      return false;
    }

    const { data: verified, error } = await supabase.rpc(
      'livexa_verify_push_device',
      {
        p_challenge_id: challenge.challengeId,
        p_installation_id: identity.installationId,
        p_secret: challenge.secret,
        p_installation_secret:
          identity.installationSecret,
      }
    );

    if (error || verified !== true) return false;

    const confirmedSession =
      await getCurrentSession(expectedUserId);

    if (
      !confirmedSession ||
      confirmedSession.sessionId !== expectedSessionId ||
      !isCurrent(requestGeneration)
    ) return false;

    // Retain token for cleanup even if logout began
    // while the verification RPC was in flight.

    currentToken = token;

    if (!isCurrent(requestGeneration)) {
      return false;
    }

    verifiedBinding = {
      userId: session.userId,
      sessionId: session.sessionId,
      token,
      verifiedAt: Date.now(),
    };

    challengeCooldown = null;

    console.log('[LivexaPush] Device verified');

    return true;

  } catch {

    console.warn('[LivexaPush] Verification unavailable');

    return false;

  } finally {

    if (requestTimer) clearTimeout(requestTimer);

    if (requestId) {
      cancelLivexaPushChallenge(requestId);
    }

    if (activeController === controller) {
      activeController = null;
    }
  }
}

export async function registerLivexaPushDevice(
  expectedUserId: string
): Promise<boolean> {

  if (
    !PUSH_NATIVE_ENABLED ||
    logoutInProgress ||
    !UUID_PATTERN.test(expectedUserId)
  ) {
    return false;
  }

  const session = await getCurrentSession(expectedUserId)
    .catch(() => null);

  if (!session || logoutInProgress) return false;

  if (registrationTask) {

    if (
      registrationUserId === expectedUserId &&
      registrationSessionId === session.sessionId
    ) {
      return registrationTask;
    }

    verifiedBinding = null;
    stopTokenObservation();

    generation += 1;

    activeController?.abort();

    cancelLivexaPushChallenge();

    await registrationTask;

    if (logoutInProgress) return false;

    return registerLivexaPushDevice(expectedUserId);
  }

  const requestGeneration = generation;

  registrationUserId = expectedUserId;
  registrationSessionId = session.sessionId;

  const task = registerDeviceInternal(
    expectedUserId,
    session.sessionId,
    requestGeneration
  );

  registrationTask = task;

  try {
    return await task;
  } finally {

    if (registrationTask === task) {
      registrationTask = null;
      registrationUserId = null;
      registrationSessionId = null;
    }
  }
}

export async function deactivateLivexaPushDevice():
  Promise<boolean> {

  generation += 1;

  logoutInProgress = true;

  stopTokenObservation();

  verifiedBinding = null;

  activeController?.abort();

  cancelLivexaPushChallenge();

  try {

    if (registrationTask) {
      await registrationTask;
    }

    if (
      !PUSH_NATIVE_ENABLED ||
      Platform.OS !== 'android'
    ) {
      return true;
    }

    const { data, error } = await supabase.rpc(
      'livexa_close_current_push_session'
    );

    if (error || data !== true) {
      console.warn('[LivexaPush] Session closure unavailable');
      return false;
    }

    currentToken = null;

    return true;

  } catch {

    console.warn('[LivexaPush] Session closure failed');

    return false;
  }
}

// Keep registration suspended until authentication
// logout has completed or failed.

export function finishLivexaPushLogout(): void {

  generation += 1;

  verifiedBinding = null;

  currentToken = null;

  challengeCooldown = null;

  logoutInProgress = false;
}
