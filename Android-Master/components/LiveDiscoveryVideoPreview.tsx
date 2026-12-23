// LIVEXA_ANDROID_IDENTITY_COMPATIBILITY_V1
import { matchesLiveAccount } from './LivexaLiveIdentity';
import React from 'react';
import { View, StyleSheet, Image, Text } from 'react-native';
import { supabase } from '../supabaseClient';
import type { ActiveLiveHost } from './LiveDiscoveryEngine';
import { LiveKitRoom, useTracks, VideoTrack } from '@livekit/react-native';
import { Track, RemoteTrackPublication, VideoQuality } from 'livekit-client';
import {
  getLiveKitPreviewConnection,
  LiveKitPreviewConnection,
  getViewerCoHostSession,
  getViewerPKState,
  type ViewerPKState,
} from './LiveKitTokenClient';

type Props = {
  roomName: string;
  hostId: string;
  transparentFallback?: boolean;
  feedHost?: ActiveLiveHost;
};

function CameraOnlyPreview({ hostId, transparentFallback }: { hostId: string; transparentFallback?: boolean }) {
  const tracks = useTracks(
    [Track.Source.Camera],
    { onlySubscribed: false }
  );

  const hostTrack =
    tracks.find(t =>
      matchesLiveAccount(t.participant?.identity, hostId) &&
      !t.participant?.isLocal
    );

  React.useEffect(() => {
    const publication = hostTrack?.publication;
    if (!(publication instanceof RemoteTrackPublication)) return;
    if (transparentFallback || !publication.isSubscribed) {
      void publication.setSubscribed(true);
    }
    publication.setVideoQuality(VideoQuality.MEDIUM);
    if (transparentFallback) {
      return () => { void publication.setSubscribed(false); };
    }
  }, [hostTrack?.publication, transparentFallback]);

  if (!hostTrack?.publication?.isSubscribed || !hostTrack.publication.track || (transparentFallback && hostTrack.publication.isMuted)) {
    return null;
  }

  return (
    <VideoTrack
      trackRef={hostTrack}
      style={StyleSheet.absoluteFill}
    />
  );
}

// LIVEXA_FEED_MODE_PREVIEW_V1
type PreviewGuest = {
  seat_number: number;
  user_id: string | null;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

type PreviewPerson = {
  id: string;
  name: string;
  avatar: string | null;
};

type PreviewStage =
  | { kind: 'solo'; roomName: string }
  | { kind: 'multiGuest'; roomName: string; guests: PreviewGuest[] }
  | { kind: 'pair'; roomName: string; opponent: PreviewPerson; pk: ViewerPKState | null };

function safeAvatar(value: unknown): string | null {
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : null;
}

async function canPreviewPerson(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('livexa_can_view_account_content', {
    p_owner_id: id,
  });
  return !error && data === true;
}

function useFeedPreviewStage(feedHost?: ActiveLiveHost): PreviewStage | null {
  const hostId = feedHost?.hostId;
  const roomName = feedHost?.roomName;
  const mode = feedHost?.mode;
  const key = hostId && roomName && mode ? hostId + ':' + roomName + ':' + mode : null;
  const [state, setState] = React.useState<{ key: string; stage: PreviewStage } | null>(null);

  React.useEffect(() => {
    setState(null);
    if (!key || !hostId || !roomName || !mode) return;
    let cancelled = false;
    let busy = false;

    const refresh = async () => {
      if (busy || cancelled) return;
      busy = true;
      try {
        const { data: auth, error: authError } = await supabase.auth.getSession();
        const ownerId = auth.session?.user.id;
        if (authError || !ownerId || !await canPreviewPerson(hostId)) {
          if (!cancelled) setState(null);
          return;
        }

        let stage: PreviewStage;
        if (mode === 'multiGuest') {
          const { data, error } = await supabase.rpc('livexa_get_preview_guest_seats', {
            p_room_name: roomName,
          });
          if (error || !Array.isArray(data)) throw new Error('Guest preview unavailable');
          const guests = (data as PreviewGuest[]).filter(g =>
            Number.isInteger(g.seat_number) && g.seat_number >= 1 && g.seat_number <= 6
          );
          stage = { kind: 'multiGuest', roomName, guests };
        } else {
          // The discovery room's stored mode can still be solo during a co-host/PK session.
          const session = await getViewerCoHostSession(hostId);
          if (!session) {
            if (mode === 'pk') {
              if (!cancelled) setState(null);
              return;
            }
            stage = { kind: 'solo', roomName };
          } else {
            if (session.hostId !== hostId && session.opponentId !== hostId) {
              throw new Error('Unexpected co-host preview');
            }
            const opponentId = session.hostId === hostId ? session.opponentId : session.hostId;
            if (!await canPreviewPerson(opponentId)) {
              if (!cancelled) setState(null);
              return;
            }
            const { data: profile, error: profileError } = await supabase
              .from('profiles')
              .select('display_name, username, avatar_url')
              .eq('id', opponentId)
              .maybeSingle();
            if (profileError) throw profileError;
            const pk = await getViewerPKState(hostId);
            const verifiedPk = pk?.roomName === session.roomName &&
              pk.status === 'active' &&
              ((pk.hostId === hostId && pk.opponentId === opponentId) ||
               (pk.opponentId === hostId && pk.hostId === opponentId)) ? pk : null;
            stage = {
              kind: 'pair',
              roomName: session.roomName,
              opponent: {
                id: opponentId,
                name: profile?.display_name || profile?.username || 'Co-host',
                avatar: safeAvatar(profile?.avatar_url),
              },
              pk: verifiedPk,
            };
          }
        }

        const current = await supabase.auth.getSession();
        if (!cancelled && !current.error && current.data.session?.user.id === ownerId) {
          setState({ key, stage });
        } else if (!cancelled) {
          setState(null);
        }
      } catch (error) {
        if (!cancelled) {
          setState(null);
          console.warn('[FeedLivePreview] Stage unavailable');
        }
      } finally {
        busy = false;
      }
    };

    void refresh();
    const timer = setInterval(() => { void refresh(); }, 3000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [hostId, roomName, mode, key]);

  return state && state.key === key ? state.stage : null;
}

function PreviewCameraTile({ person }: { person: PreviewPerson }) {
  return (
    <View style={modeStyles.cameraTile}>
      {person.avatar ? (
        <Image source={{ uri: person.avatar }} resizeMode="contain" style={StyleSheet.absoluteFill} />
      ) : null}
      <CameraOnlyPreview hostId={person.id} transparentFallback />
      <Text numberOfLines={1} style={modeStyles.personLabel}>{person.name}</Text>
    </View>
  );
}

function PreviewPKScore({ pk, primaryId }: { pk: ViewerPKState; primaryId: string }) {
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pk.matchId]);

  const left = primaryId === pk.hostId ? pk.hostScore : pk.opponentScore;
  const right = primaryId === pk.hostId ? pk.opponentScore : pk.hostScore;
  const sum = Math.max(0, left) + Math.max(0, right);
  const share = sum > 0 ? Math.max(0, left) / sum : 0.5;
  const start = Date.parse(pk.startedAt);
  // Existing PKBattleScreen uses a 4-minute battle duration.
  const seconds = Number.isFinite(start) ? Math.max(0, 240 - Math.max(0, Math.floor((now - start) / 1000))) : null;
  const timeLabel = seconds === null ? '' : String(Math.floor(seconds / 60)) + ':' + String(seconds % 60).padStart(2, '0');

  return (
    <View style={modeStyles.scoreBox}>
      <View style={modeStyles.scoreLabels}>
        <Text style={modeStyles.scoreText}>{left}</Text>
        <Text style={modeStyles.modeText}>PK {timeLabel}</Text>
        <Text style={modeStyles.scoreText}>{right}</Text>
      </View>
      <View style={modeStyles.scoreBar}>
        <View style={{ flex: share, backgroundColor: '#FF386B' }} />
        <View style={{ flex: 1 - share, backgroundColor: '#258BFF' }} />
      </View>
    </View>
  );
}

function ModePreviewStage({ host, stage }: { host: ActiveLiveHost; stage: PreviewStage }) {
  if (stage.kind === 'solo') return <CameraOnlyPreview hostId={host.hostId} transparentFallback />;

  const primary: PreviewPerson = {
    id: host.hostId, name: host.displayName, avatar: safeAvatar(host.avatarUrl),
  };

  return (
    <View style={modeStyles.canvas} pointerEvents="none">
      <View style={modeStyles.stageLabel}>
        <Text style={modeStyles.modeText}>{stage.kind === 'multiGuest' ? 'MULTI-GUEST LIVE' : stage.pk ? 'PK BATTLE' : 'CO-HOST LIVE'}</Text>
      </View>
      {stage.kind === 'pair' ? (
        <>
          <View style={modeStyles.pair}>
            <PreviewCameraTile person={primary} />
            <PreviewCameraTile person={stage.opponent} />
          </View>
          {stage.pk ? <PreviewPKScore pk={stage.pk} primaryId={host.hostId} /> : null}
        </>
      ) : (
        <View style={modeStyles.multi}>
          <PreviewCameraTile person={primary} />
          <View style={modeStyles.guestGrid}>
            {[0, 1, 2].map(row => (
              <View key={row} style={modeStyles.guestRow}>
                {[row * 2 + 1, row * 2 + 2].map(seat => {
                  const guest = stage.guests.find(g => g.seat_number === seat);
                  const avatar = safeAvatar(guest?.avatar_url);
                  const name = guest ? guest.display_name || guest.username || 'Guest' : '';
                  return (
                    <View style={modeStyles.guestTile} key={seat}>
                      {avatar ? <Image source={{ uri: avatar }} style={modeStyles.guestAvatar} resizeMode="cover" /> : (
                        <Text style={modeStyles.seatText}>{guest ? name.charAt(0).toUpperCase() : '+'}</Text>
                      )}
                      <Text numberOfLines={1} style={modeStyles.personLabel}>{guest ? name : 'Seat ' + seat}</Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const modeStyles = StyleSheet.create({
  canvas: { ...StyleSheet.absoluteFill, backgroundColor: '#030504', justifyContent: 'center', paddingTop: 112, paddingBottom: 142, paddingHorizontal: 5 },
  stageLabel: { alignSelf: 'center', marginBottom: 9, paddingHorizontal: 10, paddingVertical: 4 },
  modeText: { color: '#F4FFF8', fontWeight: '800', fontSize: 12 },
  pair: { flexDirection: 'row', width: '100%', aspectRatio: 0.91, flexShrink: 1, minHeight: 0, gap: 3 },
  multi: { flexDirection: 'row', width: '100%', aspectRatio: 0.91, flexShrink: 1, minHeight: 0, gap: 4 },
  cameraTile: { flex: 1, backgroundColor: '#090D0B', borderRadius: 10, borderWidth: 1, borderColor: '#276E43', overflow: 'hidden' },
  guestGrid: { flex: 1, gap: 4 },
  guestRow: { flex: 1, flexDirection: 'row', gap: 4 },
  guestTile: { flex: 1, borderRadius: 9, overflow: 'hidden', backgroundColor: '#111815', alignItems: 'center', justifyContent: 'center', paddingBottom: 15 },
  guestAvatar: { width: '70%', aspectRatio: 1, borderRadius: 100, borderWidth: 1, borderColor: '#2B9D58' },
  seatText: { color: '#74877B', fontSize: 22, fontWeight: '600' },
  personLabel: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 5, backgroundColor: 'rgba(0,0,0,0.58)', color: '#FFFFFF', fontSize: 10, fontWeight: '700', textAlign: 'center' },
  scoreBox: { paddingHorizontal: 5, paddingVertical: 6, backgroundColor: '#101512', borderRadius: 8, marginBottom: 5 },
  scoreLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  scoreText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  scoreBar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' },
});

export default function LiveDiscoveryVideoPreview({
  roomName,
  hostId,
  transparentFallback = false,
  feedHost,
}: Props) {
  const stage = useFeedPreviewStage(feedHost);
  const requestedRoom = feedHost ? stage?.roomName : roomName;
  const modeAware = !!feedHost;
  const previewKey = `${requestedRoom ?? ''}:${hostId}:${modeAware ? 'feed' : 'discovery'}`;

  const [preview, setPreview] = React.useState<{
    key: string;
    connection: LiveKitPreviewConnection;
  } | null>(null);

  React.useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | null = null;

    setPreview(null);
    if (!requestedRoom) return;

    const request = async () => {
      try {
        const result = await getLiveKitPreviewConnection(requestedRoom, controller.signal);
        if (!active || controller.signal.aborted) return;
        if (modeAware && result.roomName !== requestedRoom) {
          throw new Error('LIVE route changed');
        }
        setPreview({ key: previewKey, connection: result });
      } catch (error: any) {
        if (!active || controller.signal.aborted) return;
        console.warn('[LiveDiscoveryPreview] Connection unavailable:', error?.message);
        if (modeAware) retry = setTimeout(() => { void request(); }, 3000);
      }
    };

    void request();
    return () => {
      active = false;
      controller.abort();
      if (retry !== null) clearTimeout(retry);
    };
  }, [requestedRoom, previewKey, modeAware]);

  const connection =
    preview?.key === previewKey
      ? preview.connection
      : null;

  if (!connection || (feedHost && !stage)) return null;

  return (
    <View style={[styles.container, transparentFallback && { backgroundColor: 'transparent' }]}>
      <LiveKitRoom
        key={previewKey}
        serverUrl={connection.wsUrl}
        token={connection.token}
        connect
        audio={false}
        video={false}
        connectOptions={{
          autoSubscribe: false,
        }}
        options={{
          adaptiveStream: false,
        }}
      >
        {feedHost && stage
          ? <ModePreviewStage host={feedHost} stage={stage} />
          : <CameraOnlyPreview hostId={hostId} transparentFallback={transparentFallback} />}

      </LiveKitRoom>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#080510',
    overflow: 'hidden',
  },
});
