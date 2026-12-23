import { supabase } from '../supabaseClient';

export type LivexaHostNotificationSetting =
  'live_enabled' | 'posts_enabled';

export type LivexaHostNotificationPreferences = {
  live_enabled: boolean;
  posts_enabled: boolean;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireAccount(hostId: string) {

  if (!UUID_PATTERN.test(hostId)) {
    throw new Error('Invalid account.');
  }

  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user || data.user.is_anonymous) {
    throw new Error('Please sign in again.');
  }

  if (data.user.id === hostId) {
    throw new Error('Self notifications are unavailable.');
  }

  return data.user.id;
}

function parsePreferences(
  data: unknown
): LivexaHostNotificationPreferences {

  const value = Array.isArray(data) ? data[0] : data;

  if (!value || typeof value !== 'object') {
    throw new Error('Host preferences unavailable.');
  }

  const row = value as Record<string, unknown>;

  if (
    typeof row.live_enabled !== 'boolean' ||
    typeof row.posts_enabled !== 'boolean'
  ) {
    throw new Error('Invalid host notification preferences.');
  }

  return {
    live_enabled: row.live_enabled,
    posts_enabled: row.posts_enabled,
  };
}

export async function getLivexaHostNotificationPreferences(
  hostId: string
): Promise<LivexaHostNotificationPreferences> {

  const userId = await requireAccount(hostId);

  const { data, error } = await supabase.rpc(
    'livexa_get_host_push_preferences',
    { p_host_id: hostId }
  );

  if (error) {
    throw new Error(
      'Unable to load notification preferences for this account.'
    );
  }

  if (await requireAccount(hostId) !== userId) {
    throw new Error('Account session changed.');
  }

  return parsePreferences(data);
}

export async function setLivexaHostNotificationPreference(
  hostId: string,
  setting: LivexaHostNotificationSetting,
  enabled: boolean
): Promise<LivexaHostNotificationPreferences> {

  if (
    !['live_enabled', 'posts_enabled'].includes(setting) ||
    typeof enabled !== 'boolean'
  ) {
    throw new Error('Invalid notification preference.');
  }

  const userId = await requireAccount(hostId);

  const { error } = await supabase.rpc(
    'livexa_set_host_push_preference',
    {
      p_host_id: hostId,
      p_setting: setting,
      p_enabled: enabled,
    }
  );

  if (error) {
    throw new Error('Unable to save host notification preference.');
  }

  if (await requireAccount(hostId) !== userId) {
    throw new Error('Account session changed.');
  }

  const result =
    await getLivexaHostNotificationPreferences(hostId);

  if (await requireAccount(hostId) !== userId) {
    throw new Error('Account session changed.');
  }

  return result;
}