import { Platform } from 'react-native';
import { supabase } from '../supabaseClient';

type NotificationsModule =
  typeof import('expo-notifications');

type NotificationResponse =
  import('expo-notifications').NotificationResponse;

type ResponseHandler = (
  payload: unknown
) => Promise<boolean>;

const SUPPORTED_EVENTS = new Set([
  'direct_message',
  'follow',
  'post_like',
  'post_comment',
  'story_reaction',
  'following_live',
  'following_post',
]);

export function startLivexaPushResponseListener(
  enabled: boolean,
  onResponse: ResponseHandler
): () => void {

  if (!enabled || Platform.OS !== 'android') {
    return () => {};
  }

  let disposed = false;

  let subscription: {
    remove: () => void;
  } | null = null;

  let notifications: NotificationsModule;

  const handled = new Set<string>();

  let queue: Promise<void> = Promise.resolve();

  // LIVEXA_PUSH_COLD_START_REPLAY_V1
  const clearProcessedResponse = async (
    response: NotificationResponse
  ): Promise<void> => {
    if (disposed) return;

    try {
      const latest =
        await notifications.getLastNotificationResponseAsync();

      if (disposed || !latest) return;

      const originalRequest =
        response.notification.request;

      const latestRequest =
        latest.notification.request;

      if (
        latestRequest.identifier !== originalRequest.identifier ||
        latest.actionIdentifier !== response.actionIdentifier
      ) return;

      await notifications.clearLastNotificationResponseAsync();

    } catch {
      // Native cleanup failure must not crash navigation.
    }
  };

  const processResponse = async (
    response: NotificationResponse
  ) => {

    if (disposed) return;

    if (
      response.actionIdentifier !==
      notifications.DEFAULT_ACTION_IDENTIFIER
    ) return;

    const request = response.notification.request;
    const payload = request.content.data;

    if (!payload || typeof payload !== 'object') {
      return;
    }

    if (
      typeof payload.type !== 'string' ||
      !SUPPORTED_EVENTS.has(payload.type)
    ) return;

    if (
      typeof payload.eventId !== 'string' ||
      typeof payload.sessionId !== 'string' ||
      typeof payload.recipientId !== 'string'
    ) return;

    const key =
      payload.sessionId + ':' + payload.eventId;

    if (handled.has(key)) return;

    handled.add(key);

    if (handled.size > 256) {
      const oldest = handled.values().next().value;

      if (oldest !== undefined) {
        handled.delete(oldest);
      }
    }

    try {

      await onResponse(payload);

    } catch {

      // Navigation must fail closed.

    }
  };

  const enqueue = (
    response: NotificationResponse
  ) => {

    if (disposed) return;

    queue = queue
      .then(async () => {
        if (disposed) return;

        try {
          await processResponse(response);
        } finally {
          await clearProcessedResponse(response);
        }
      })
      .catch(() => {});

  };

  try {

    notifications =
      require('expo-notifications') as NotificationsModule;

    // LIVEXA_PUSH_FOREGROUND_PRESENTATION_V1
    notifications.setNotificationHandler({
      handleNotification: async notification => {

        const silent = {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };

        try {
          if (disposed) return silent;

          const payload =
            notification.request.content.data;

          if (
            !payload ||
            typeof payload.type !== 'string' ||
            !SUPPORTED_EVENTS.has(payload.type) ||
            typeof payload.eventId !== 'string' ||
            typeof payload.recipientId !== 'string' ||
            typeof payload.sessionId !== 'string'
          ) return silent;

          const { data, error } =
            await supabase.auth.getSession();

          const session = data.session;

          if (
            disposed ||
            error ||
            !session ||
            session.user.is_anonymous ||
            session.user.id !== payload.recipientId
          ) return silent;

          const verified =
            await supabase.auth.getClaims(
              session.access_token
            );

          if (
            disposed ||
            verified.error ||
            verified.data?.claims?.sub !==
              payload.recipientId ||
            verified.data?.claims?.session_id !==
              payload.sessionId
          ) return silent;

          const latest =
            await supabase.auth.getSession();

          if (
            disposed ||
            latest.error ||
            latest.data.session?.access_token !==
              session.access_token
          ) return silent;

          return {
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          };

        } catch {
          return silent;
        }
      },
    });

    subscription =
      notifications.addNotificationResponseReceivedListener(
        enqueue
      );

    void notifications
      .getLastNotificationResponseAsync()
      .then(response => {

        if (!disposed && response) {
          enqueue(response);
        }

      })
      .catch(() => {});

  } catch {

    subscription?.remove();
    subscription = null;
    disposed = true;

  }

  return () => {

    disposed = true;
    subscription?.remove();
    subscription = null;

    try {
      notifications?.setNotificationHandler(null);
    } catch {
      // Native cleanup must not interrupt logout.
    }

    handled.clear();

  };
}