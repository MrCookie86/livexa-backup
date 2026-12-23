import { supabase } from '../supabaseClient';
import { getConnectedLiveHostIds } from './LiveKitTokenClient';
import { resolveVideoPosts } from './LivexaVideoPrivacyEngine';

export type SearchKind = 'users' | 'videos' | 'live' | 'hashtags';

export type SearchRow = {
  result_id: string;
  owner_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  caption: string | null;
  room_name: string | null;
  mode: string | null;
  thumbnail?: string | null;
};

export type LivexaSearchLiveTarget = {
  userId: string;
  roomId: string;
  hostId: string;
  roomName: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function searchLivexa(
  userId: string,
  query: string,
  kind: SearchKind,
  page = 0,
  limit = 26,
): Promise<SearchRow[]> {
  const verifiedLive = kind === 'live' ? await getConnectedLiveHostIds() : null;
  const connected = verifiedLive ? Array.from(verifiedLive).filter(id => UUID.test(id) && id !== userId) : [];

  const { data, error } = await supabase.rpc(
    'livexa_global_search',
    {
      p_expected_user_id: userId,
      p_query: query,
      p_kind: kind,
      p_offset: page * 25,
      p_limit: limit,
      p_connected_host_ids: connected,
    }
  );

  if (error) throw error;

  let rows = (data ?? []) as SearchRow[];
  if (kind === 'live') rows = rows.filter(row => {
    const verified = verifiedLive?.rooms.get(row.result_id);
    return row.owner_id !== userId && verified?.hostId === row.owner_id && verified.roomName === row.room_name;
  });

  if ((kind === 'videos' || kind === 'hashtags') && rows.length) {
    const { data: posts, error: mediaError } = await supabase
      .from('posts')
      .select('id,thumbnail_url,thumbnail_object_path')
      .in('id', rows.map(row => row.result_id));

    if (mediaError) throw mediaError;

    const allowed = new Set((posts ?? []).map(post => post.id));
    rows = rows.filter(row => allowed.has(row.result_id));

    try {
      const signed = await resolveVideoPosts(
        (posts ?? []).map(post => ({
          ...post,
          video_url: null,
          video_object_path: null,
        }))
      );

      const images = new Map<string, string | null>(
        signed.map(post => [post.id, post.thumbnail_url])
      );

      rows = rows.map(row => ({
        ...row,
        thumbnail: images.get(row.result_id) ?? null,
      }));
    } catch {
      // Thumbnail failure must not prevent accessible search results.
    }
  }

  const { data: auth } = await supabase.auth.getSession();

  if (auth.session?.user.id !== userId) {
    throw new Error('Account changed.');
  }

  return rows;
}

export async function recordLivexaSearch(userId: string, query: string) {
  const { error } = await supabase.rpc(
    'livexa_record_search_history',
    { p_expected_user_id: userId, p_query: query }
  );

  if (error) throw error;
}

export async function getLivexaSearchHistory(userId: string) {
  const { data, error } = await supabase
    .from('livexa_search_history')
    .select('normalized_query,query,last_searched_at')
    .eq('user_id', userId)
    .order('last_searched_at', { ascending: false })
    .limit(100);

  if (error) throw error;

  return (data ?? []) as {
    normalized_query: string;
    query: string;
    last_searched_at: string;
  }[];
}

export async function clearLivexaSearchHistory(userId: string, query?: string) {
  const { error } = await supabase.rpc(
    'livexa_clear_search_history',
    {
      p_expected_user_id: userId,
      p_query: query ?? null,
    }
  );

  if (error) throw error;
}