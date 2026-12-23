import { supabase } from '../supabaseClient';

export type LivexaNotificationSetting =
  | 'push_enabled'
  | 'direct_messages'
  | 'new_followers'
  | 'post_likes'
  | 'post_comments'
  | 'comment_replies'
  | 'story_reactions'
  | 'story_replies'
  | 'following_live'
  | 'following_posts';

export type LivexaNotificationPreferences =
  Record<LivexaNotificationSetting, boolean> & {
    muted_until: string | null;
  };

export type LivexaMuteMinutes =
  0 | 15 | 60 | 480 | 1440 | 10080;

const preferenceKeys: LivexaNotificationSetting[] = [
  'push_enabled',
  'direct_messages',
  'new_followers',
  'post_likes',
  'post_comments',
  'comment_replies',
  'story_reactions',
  'story_replies',
  'following_live',
  'following_posts',
];

function parsePreferences(
  data: unknown
): LivexaNotificationPreferences {

  const value = Array.isArray(data) ? data[0] : data;

  if (!value || typeof value !== 'object') {
    throw new Error('Notification preferences unavailable.');
  }

  const row = value as Record<string, unknown>;

  for (const key of preferenceKeys) {
    if (typeof row[key] !== 'boolean') {
      throw new Error('Invalid notification preferences.');
    }
  }

  if (
    row.muted_until !== null &&
    (
      typeof row.muted_until !== 'string' ||
      !Number.isFinite(Date.parse(row.muted_until))
    )
  ) {
    throw new Error('Invalid notification mute state.');
  }

  return row as LivexaNotificationPreferences;
}

async function requireCurrentUser(): Promise<string> {

  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user || data.user.is_anonymous) {
    throw new Error('Please sign in again.');
  }

  return data.user.id;
}

async function verifySameUser(userId: string) {

  const currentUserId = await requireCurrentUser();

  if (currentUserId !== userId) {
    throw new Error('Account session changed.');
  }
}

export async function getLivexaNotificationPreferences():
  Promise<LivexaNotificationPreferences> {

  const userId = await requireCurrentUser();

  const { data, error } = await supabase.rpc(
    'livexa_get_push_preferences'
  );

  if (error) {
    throw new Error('Unable to load notification preferences.');
  }

  await verifySameUser(userId);

  return parsePreferences(data);
}

export async function setLivexaNotificationPreference(
  setting: LivexaNotificationSetting,
  enabled: boolean
): Promise<LivexaNotificationPreferences> {

  if (
    !preferenceKeys.includes(setting) ||
    typeof enabled !== 'boolean'
  ) {
    throw new Error('Invalid notification setting.');
  }

  const userId = await requireCurrentUser();

  const { error } = await supabase.rpc(
    'livexa_set_push_preference',
    {
      p_setting: setting,
      p_enabled: enabled,
    }
  );

  if (error) {
    throw new Error('Unable to save notification preference.');
  }

  await verifySameUser(userId);

  const preferences =
    await getLivexaNotificationPreferences();

  await verifySameUser(userId);

  return preferences;
}

export async function setLivexaNotificationMute(
  minutes: LivexaMuteMinutes
): Promise<LivexaNotificationPreferences> {

  if (![0, 15, 60, 480, 1440, 10080].includes(minutes)) {
    throw new Error('Invalid notification mute duration.');
  }

  const userId = await requireCurrentUser();

  const { error } = await supabase.rpc(
    'livexa_set_push_mute',
    { p_minutes: minutes }
  );

  if (error) {
    throw new Error('Unable to update notification mute.');
  }

  await verifySameUser(userId);

  const preferences =
    await getLivexaNotificationPreferences();

  await verifySameUser(userId);

  return preferences;
}