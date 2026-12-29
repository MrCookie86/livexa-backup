import { getConnectedLiveHostIds, type ConnectedLiveHostIds } from './LiveKitTokenClient';
import { supabase } from '../supabaseClient';

export type ActiveLiveHost = {
  roomId: string;
  roomName: string;
  hostId: string;
  mode: 'solo' | 'multiGuest' | 'pk';
  username: string;
  displayName: string;
  avatarUrl: string | null;
  liveTitle?: string | null;
  liveTopic?: string | null;
  liveCoverUrl?: string | null;
};

// Exact target entry only. RLS reads and authenticated presence verification overlap;
// no room is returned until all original access facts agree.
export async function getExactEntryLiveHost(
  expectedAccount: string, roomName: string, hostId: string, roomId: string
): Promise<ActiveLiveHost | null> {
  if (!expectedAccount || expectedAccount === hostId) return null;
  const { data: initial, error: initialError } = await supabase.auth.getSession();
  if (initialError || initial.session?.user.id !== expectedAccount) return null;
  const [connected, roomResult, profileResult] = await Promise.all([
    getConnectedLiveHostIds(),
    supabase.from('live_rooms').select('id, room_name, host_id, mode, created_at')
      .eq('id', roomId).eq('room_name', roomName).eq('host_id', hostId)
      .eq('status', 'active').is('ended_at', null).maybeSingle(),
    supabase.from('profiles').select('id, username, display_name, avatar_url').eq('id', hostId).maybeSingle(),
  ]);
  if (roomResult.error) throw new Error(roomResult.error.message);
  if (profileResult.error) throw new Error(profileResult.error.message);
  const verified = connected.rooms.get(roomId);
  const row = roomResult.data;
  if (!row || !verified || verified.hostId !== hostId || verified.roomName !== roomName ||
      row.id !== roomId || row.host_id !== hostId || row.room_name !== roomName ||
      !['solo', 'multiGuest', 'pk'].includes(row.mode)) return null;
  const { data: current, error: currentError } = await supabase.auth.getSession();
  if (currentError || current.session?.user.id !== expectedAccount) return null;
  const profile = profileResult.data;
  const avatar = profile?.avatar_url ?? null;
  return {
    roomId, roomName, hostId, mode: row.mode as ActiveLiveHost['mode'],
    username: profile?.username ?? '', displayName: profile?.display_name ?? 'Live Creator',
    avatarUrl: avatar && /^https?:\/\//i.test(avatar) ? avatar : null,
    liveTitle: null, liveTopic: null, liveCoverUrl: null,
  };
}

export async function getActiveLiveHosts(
  roomName?: string,
  includeMetadata = false,
  connectedHostIds?: ReadonlySet<string>,
  scope: 'forYou' | 'following' | 'inbox' = 'forYou',
  targetHostId?: string,
  skipRanking = false
): Promise<ActiveLiveHost[]> {
  // CLIVE03: always intersect database rows with exact verified room IDs.
  const connectedRooms = connectedHostIds && 'rooms' in connectedHostIds
    ? (connectedHostIds as ConnectedLiveHostIds).rooms
    : (await getConnectedLiveHostIds()).rooms;
  if (!connectedRooms.size) return [];
  // LIVEXA_PERSONALIZED_DISCOVERY_V1
  let rankingOwnerId: string | undefined;
  let rankedRoomIds: string[] | undefined;

  if (!roomName && !targetHostId && connectedHostIds && !skipRanking) {
    const candidates = Array.from(connectedHostIds).filter(
      id => Array.from(connectedRooms.values()).some(room => room.hostId === id) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    );

    if (!candidates.length) return [];

    const { data: auth, error: authError } =
      await supabase.auth.getSession();

    rankingOwnerId = auth.session?.user.id;

    if (authError || !rankingOwnerId) {
      throw new Error('Login required');
    }

    const { data: ranking, error: rankingError } =
      await supabase.rpc(
        scope === 'forYou'
          ? 'livexa_rank_live_discovery'
          : 'livexa_rank_social_live_discovery',
        {
          p_expected_user_id: rankingOwnerId,
          p_connected_host_ids: candidates,
          p_limit: 50,
          ...(scope !== 'forYou' ? { p_scope: scope } : {}),
        }
      );

    if (rankingError) {
      throw new Error(rankingError.message);
    }

    const rows = (ranking ?? []) as {
      room_id: string;
      rank_position: number;
    }[];

    rankedRoomIds = Array.from(new Set(
      [...rows]
        .sort((a, b) => a.rank_position - b.rank_position)
        .map(row => row.room_id)
        .filter(id => connectedRooms.has(id))
    ));

    if (!rankedRoomIds.length) return [];
  }

  let query = supabase
    .from('live_rooms')
    .select('id, room_name, host_id, mode, created_at')
    .eq('status', 'active')
    .is('ended_at', null)
    .in('id', rankedRoomIds ?? Array.from(connectedRooms.keys()));

  if (targetHostId) query = query.eq('host_id', targetHostId);
  if (roomName) {
    query = query.eq('room_name', roomName);
  } else if (rankedRoomIds) {
    query = query.in('id', rankedRoomIds);
  }

  const { data: rooms, error: roomError } = await query
    .order('created_at', { ascending: false })
    .limit(50);

  if (roomError) throw new Error(roomError.message);
  if (!rooms?.length) return [];
  const exactRooms = rooms.filter(room => {
    const verified = connectedRooms.get(room.id);
    return verified !== undefined && verified.hostId === room.host_id && verified.roomName === room.room_name;
  });
  if (!exactRooms.length) return [];

  if (rankedRoomIds) {
    const positions = new Map(
      rankedRoomIds.map((id, index) => [id, index])
    );

    exactRooms.sort((a, b) =>
      (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER)
    );
  }

  const hostIds = [...new Set(exactRooms.map(room => room.host_id))];

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', hostIds);

  if (profileError) throw new Error(profileError.message);

  const profileMap = new Map(
    (profiles ?? []).map(profile => [profile.id, profile])
  );

  // LIVEXA_DISCOVERY_METADATA_V1

  type MetadataRow = {
    live_room_id: string;
    title: string;
    topic: string | null;
    cover_path: string | null;
  };

  const metadataByRoom = new Map<string, MetadataRow>();
  const signedCovers = new Map<string, string>();

  if (includeMetadata) {
    try {
      const { data, error } = await supabase
        .from('livexa_live_metadata')
        .select('live_room_id, title, topic, cover_path')
        .in('live_room_id', exactRooms.map(room => room.id));

      if (error) throw error;

      const metadata = (data ?? []) as MetadataRow[];

      for (const item of metadata) {
        metadataByRoom.set(item.live_room_id, item);
      }

      const paths = Array.from(new Set(
        metadata
          .map(item => item.cover_path)
          .filter((path): path is string => !!path)
      ));

      if (paths.length) {
        const { data: signed, error: signedError } =
          await supabase.storage
            .from('livexa-live-covers')
            .createSignedUrls(paths, 180);

        if (signedError) throw signedError;

        for (const item of signed ?? []) {
          if (!item.error && item.path && item.signedUrl) {
            signedCovers.set(item.path, item.signedUrl);
          }
        }
      }
    } catch (error) {
      console.warn(
        '[LiveDiscovery] Metadata unavailable:',
        error
      );
    }
  }

  if (rankingOwnerId) {
    const { data: currentAuth, error: authError } =
      await supabase.auth.getSession();

    if (
      authError ||
      currentAuth.session?.user.id !== rankingOwnerId
    ) {
      throw new Error('Account changed');
    }
  }

  return exactRooms.map(room => {
    const profile = profileMap.get(room.host_id);

    const avatar = profile?.avatar_url ?? null;
    const safeAvatar =
      avatar && /^https?:\/\//i.test(avatar) ? avatar : null;

    return {
      roomId: room.id,
      roomName: room.room_name,
      hostId: room.host_id,
      mode: room.mode as ActiveLiveHost['mode'],
      username: profile?.username ?? '',
      displayName: profile?.display_name ?? 'Live Creator',
      avatarUrl: safeAvatar,
      liveTitle:
        metadataByRoom.get(room.id)?.title ?? null,
      liveTopic:
        metadataByRoom.get(room.id)?.topic ?? null,
      liveCoverUrl:
        signedCovers.get(
          metadataByRoom.get(room.id)?.cover_path ?? ''
        ) ?? null,
    };
  });
}

// LIVEXA_INTEGRATED_LIVE_V1
export async function getIntegratedLiveHosts(
  scope: 'forYou' | 'following' | 'inbox'
): Promise<{
  ownerId: string;
  hosts: ActiveLiveHost[];
}> {
  const { data: auth, error } = await supabase.auth.getSession();
  const ownerId = auth.session?.user.id;

  if (error || !ownerId) {
    throw new Error('Login required');
  }

  const connected = await getConnectedLiveHostIds();

  const hosts = await getActiveLiveHosts(
    undefined,
    scope !== 'inbox',
    connected,
    scope
  );

  const current = await supabase.auth.getSession();

  if (current.error || current.data.session?.user.id !== ownerId) {
    throw new Error('Account changed');
  }

  return {
    ownerId,
    hosts: hosts.filter(host =>
      host.hostId !== ownerId && connected.has(host.hostId)
    ),
  };
}

// COHOST_LIVE_CANDIDATES_V1
export async function getCoHostLiveCandidates() {
  const { data: auth, error: authError } = await supabase.auth.getUser();

  if (authError || !auth.user) {
    throw new Error('Login required');
  }

  const myId = auth.user.id;

  const connectedIds = await getConnectedLiveHostIds();

  // COHOST_CONNECTED_ONLY_V1
  const activeHosts = (await getActiveLiveHosts(undefined, false, connectedIds, 'forYou', undefined, true))
    .filter(host => connectedIds.has(host.hostId))
    .filter(host => host.hostId !== myId);

  const { data: following, error: followingError } = await supabase
    .from('profile_follows')
    .select('following_id')
    .eq('follower_id', myId);

  if (followingError) throw new Error(followingError.message);

  const followingIds = [
    ...new Set((following ?? []).map(row => row.following_id))
  ];

  const mutualIds = new Set<string>();

  if (followingIds.length > 0) {
    const { data: followers, error: followersError } = await supabase
      .from('profile_follows')
      .select('follower_id')
      .eq('following_id', myId)
      .in('follower_id', followingIds);

    if (followersError) throw new Error(followersError.message);

    for (const row of followers ?? []) {
      mutualIds.add(row.follower_id);
    }
  }

  const seen = new Set<string>();
  const friends: typeof activeHosts = [];
  const suggested: typeof activeHosts = [];

  for (const host of activeHosts) {
    if (seen.has(host.hostId)) continue;

    seen.add(host.hostId);

    if (mutualIds.has(host.hostId)) {
      friends.push(host);
    } else {
      suggested.push(host);
    }
  }

  return { friends, suggested };
}
