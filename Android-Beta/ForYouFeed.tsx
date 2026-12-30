import LivexaRepostSheet, { LivexaOwnRepostLabel, type LivexaRepostResult } from './components/LivexaRepostSheet';
import { ActivityIndicator as LivexaStartupIndicator } from 'react-native';
import {
  resolveForYouStartupMedia,
} from './components/LivexaForYouMediaCache';
import { resolveVideoPosts } from './components/LivexaVideoPrivacyEngine';
import { isFreshProfileVideoUrl } from './components/LivexaProfilePlayerPool';
import { canUseLivexaFeedCache } from './components/LivexaFeedCacheSession';
import { feedCacheObject, validFeedDiskMeta, FEED_CACHE_TTL } from './components/LivexaFeedDiskPolicy';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { getCachedFeedSource } from './components/LivexaOfflineFeedWindow';
import { feedStartupTrace } from './components/LivexaFeedStartupTrace';
import { useLivexaWatchHistory } from './components/LivexaActivityEngine';
import { useLivexaRecommendationWatch } from './components/LivexaRecommendationWatchEngine';

import { subscribeForYouRefresh } from './components/LivexaRecommendationRefreshEngine';
import { LivexaMentionSuggestions, LivexaMentionText } from './components/LivexaMentions';
import { LivexaTaggedPeople } from './components/LivexaTags';
import {
  getLivexaFeedKeywords,
  matchesFeedKeyword,
} from './components/LivexaContentPreferencesEngine';
import { getFollowStatus, performFollowAction } from './components/LivexaFollowRequestEngine';
import RewardedAdPlayer from "./components/RewardedAdPlayer";
import { WATCH_EARN_DIAGNOSTIC_ENABLED } from "./components/WatchEarnDiagnosticFlag";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Alert } from 'react-native';
import { getActiveLiveHosts, getIntegratedLiveHosts, type ActiveLiveHost } from './components/LiveDiscoveryEngine';
import LiveDiscoveryVideoPreview from './components/LiveDiscoveryVideoPreview';
import type { LivexaSearchLiveTarget } from './components/LivexaGlobalSearchEngine';
import { getConnectedLiveHostIds } from './components/LiveKitTokenClient';















import { Ionicons } from '@expo/vector-icons';















import {















  View,



  Animated,















  Text,















  StyleSheet,















  Image,















  Pressable,















  useWindowDimensions,















  Platform,















  StatusBar,















  Modal as RNModal,















  KeyboardAvoidingView,















  FlatList,















  TextInput,















  Share,







  PanResponder,















} from 'react-native';















import { supabase } from './supabaseClient';















import { useVideoPlayer, VideoView } from 'expo-video';















type LivexaReposter = { post_id: string; reposter_id: string; reposter_username: string | null; reposter_display_name: string | null; reposter_avatar_url: string | null };
type FeedItem = {
  reposter?: LivexaReposter;















  id: string;















  userId?: string;
  recommendationOwnerId?: string;















  video: string;
  thumbnail?: string;















  avatar: string;















  username: string;















  displayName: string;















  caption: string;















  hashtags: string;















  sound: string;















  likes: string;















  comments: string;















  shares: string;















  viewers: string;















};















// Temporary local/demo content only. Replace with Supabase/API data later.















const FEED: FeedItem[] = [















  {















    id: 'demo-1',















    video: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=92',
















    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=88',















    username: '@ayesha_khan',















    displayName: 'Ayesha Khan',















    caption: 'Beautiful day!',















    hashtags: '#livesocial #foryou #music',















    sound: 'Original Sound - Ayesha',
    likes: '124K',















    comments: '320',















    shares: '1.2K',















    viewers: '12.4K',















  },















];















// LIVEXA_INTEGRATED_LIVE_FEED_V1
type MixedFeedPage =
  | { kind: 'video'; key: string; video: FeedItem; videoIndex: number }
  | { kind: 'live'; key: string; host: ActiveLiveHost };

function buildMixedFeed(videos: FeedItem[], hosts: ActiveLiveHost[]): MixedFeedPage[] {
  const pages: MixedFeedPage[] = [];
  let liveIndex = 0;
  videos.forEach((video, videoIndex) => {
    pages.push({ kind: 'video', key: 'video:' + video.id, video, videoIndex });
    if ((videoIndex + 1) % 5 === 0 && liveIndex < hosts.length) {
      const host = hosts[liveIndex++];
      pages.push({ kind: 'live', key: 'live:' + host.roomId, host });
    }
  });
  // Short/empty feeds can still surface real LIVE rooms.
  if (videos.length < 5) {
    for (const host of hosts.slice(0, videos.length ? 1 : 5)) {
      pages.push({ kind: 'live', key: 'live:' + host.roomId, host });
    }
  }
  return pages;
}

// LIVEXA_LIVE_FEED_VISUAL_V3
function IntegratedLivePage({ host, active, width, height, onPress }: {
  host: ActiveLiveHost; active: boolean; width: number; height: number; onPress: () => void;
}) {
  const cover = host.avatarUrl || host.liveCoverUrl;
  return (
    <View style={{ width, height, backgroundColor: '#030504', overflow: 'hidden' }}>
      {cover ? <Image source={{ uri: cover }} style={[StyleSheet.absoluteFill, { top: 88, bottom: 126 }]} resizeMode="contain" /> : null}
      {active && <LiveDiscoveryVideoPreview roomName={host.roomName} hostId={host.hostId} transparentFallback feedHost={host} />}
      <View pointerEvents="none" style={liveFeedVisualStyles.headerShade} />
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={'Join LIVE: ' + host.displayName}
        style={[StyleSheet.absoluteFill, liveFeedVisualStyles.touchArea]}>
        <View style={liveFeedVisualStyles.footer}>
          <View style={liveFeedVisualStyles.hostRow}>
            {!!host.avatarUrl && <Image source={{ uri: host.avatarUrl }} style={liveFeedVisualStyles.avatar} />}
            <View style={liveFeedVisualStyles.hostInfo}>
              <Text numberOfLines={1} style={liveFeedVisualStyles.hostName}>{host.displayName}</Text>
              <Text numberOfLines={1} style={liveFeedVisualStyles.title}>{host.liveTitle || (host.mode === 'multiGuest' ? 'Multi-Guest LIVE' : host.mode === 'pk' ? 'PK Battle LIVE' : 'LIVE on LIVEXA')}</Text>
            </View>
          </View>
          <View style={liveFeedVisualStyles.watchRow}>
            <Ionicons name="play-circle-outline" size={23} color="#FFFFFF" />
            <Text style={liveFeedVisualStyles.watchText}>Watch LIVE</Text>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const liveFeedVisualStyles = StyleSheet.create({
  headerShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 94, backgroundColor: 'rgba(0,0,0,0.68)' },
  touchArea: { justifyContent: 'flex-end' },
  footer: { backgroundColor: 'rgba(0,0,0,0.86)', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14, gap: 12 },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: '#20F566' },
  hostInfo: { flex: 1, minWidth: 0 },
  hostName: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  title: { color: '#C8D1CD', fontSize: 12, marginTop: 3 },
  watchRow: { alignSelf: 'center', width: '78%', minHeight: 46, borderRadius: 24, backgroundColor: '#087C30', borderWidth: 1.5, borderColor: '#32FF70', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 5, shadowColor: '#20F566', shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 2 } },
  watchText: { color: '#FFFFFF', fontWeight: '800', fontSize: 17 },
});

type Props = {
  suspended?: boolean;
  liveFeedOwnerId?: string;
  onOpenIntegratedLive?: (target: LivexaSearchLiveTarget) => void;
  // LIVEXA_PUSH_POST_TARGET_V1
  pushPostTarget?: {
    postId: string;
    recipientId: string;
    eventId: string;
    openComments: boolean;
  } | null;
  onPushPostConsumed?: (eventId: string) => void;
  onOpenProfile?: (userId: string) => void;















  onSearch?: () => void;















  onNotifications?: () => void;















  onPremium?: () => void;
  onOpenLive?: () => void;
  onOpenFollowing?: () => void;
  onOpenForYou?: () => void;
  onDiscoverCreators?: () => void;
  onOpenFollowingPeople?: () => void;
  feedMode?: 'forYou' | 'following';















  topInset?: number;















};















// Feed-level slots persist across page changes. Source work is serialized per slot.
type FeedPlayer = ReturnType<typeof useVideoPlayer>;
// Keep speculative buffering bounded; foreground gets more headroom.
// Android-only tuning: preserve native iOS buffering defaults.
function applyFeedBufferPolicy(player: FeedPlayer, playing: boolean) {
  if (Platform.OS !== 'android') return;
  player.bufferOptions = {
    preferredForwardBufferDuration: playing ? 6 : 2,
    minBufferForPlayback: 0.6,
    maxBufferBytes: playing ? 10 * 1024 * 1024 : 2 * 1024 * 1024,
    prioritizeTimeOverSizeThreshold: false,
  };
}
// The slot identity is the authorized lease, NOT the eventual disk filename.
// Promoting the standby never replaces a ready player merely because a cache
// download finished. Disk-source failure falls back to the same fresh lease.
// Native cache is optional: a live lease and strong server validator are required.
async function verifiedNativeFeedSource(uri: string, owner?: string) {
  const plain = { uri, useCaching: false };
  const allowed = () => Platform.OS === 'android' && !!owner &&
    isFreshProfileVideoUrl(uri) && canUseLivexaFeedCache(owner);
  const object = feedCacheObject(uri, process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
  if (!object || !allowed()) return plain;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      fetch(uri, { method: 'HEAD', signal: controller.signal, headers: { 'Cache-Control': 'no-cache' } }),
      new Promise<null>(resolve => { timer = setTimeout(() => { controller.abort(); resolve(null); }, 350); }),
    ]);
    if (!response?.ok || controller.signal.aborted || !allowed() || (response.url && response.url !== uri)) return plain;
    const size = Number(response.headers.get('content-length'));
    const etag = response.headers.get('etag');
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if ((type !== 'video/mp4' && type !== 'application/octet-stream') || !etag ||
        !validFeedDiskMeta({ size, etag, savedAt: Date.now() }, Date.now())) return plain;
    const key = await digestStringAsync(CryptoDigestAlgorithm.SHA256,
      JSON.stringify([owner, object, size, etag, Math.floor(Date.now() / FEED_CACHE_TTL)]));
    if (!allowed() || !/^[a-f0-9]{64}$/i.test(key)) return plain;
    return { uri, useCaching: true, headers: { 'X-Livexa-Local-Cache-Key': key.toLowerCase(), 'If-Match': etag } };
  } catch { return plain; }
  finally { if (timer !== undefined) clearTimeout(timer); }
}
function useFeedSlot(player: FeedPlayer, uri: string | null, playing: boolean, cacheOwner?: string) {
  const [loaded, setLoaded] = useState<string | null>(null);
  const actual = useRef<string | null>(null);
  const actualOwner = useRef<string | undefined>(undefined);
  const nativeCached = useRef(false);
  const local = useRef<Awaited<ReturnType<typeof getCachedFeedSource>>>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  useEffect(() => {
    const token = ++generation.current;
    let fallbackBusy = false;
    const active = () => generation.current === token;
    const fresh = () => !!uri && isFreshProfileVideoUrl(uri);
    if (!playing || actual.current !== uri || actualOwner.current !== cacheOwner) {
      try { player.pause(); } catch {}
    }
    const releaseLocal = () => { local.current?.release(); local.current = null; };
    const remote = async () => {
      releaseLocal();
      nativeCached.current = false;
      await player.replaceAsync(uri && fresh() ? { uri, useCaching: false } : null);
    };
    const fallback = () => {
      if (!active() || fallbackBusy || (!local.current && !nativeCached.current) || actual.current !== uri || !fresh()) return;
      fallbackBusy = true;
      queue.current = queue.current.catch(() => {}).then(async () => {
        if (!active() || (!local.current && !nativeCached.current) || !fresh()) return;
        try {
          await remote();
          if (active() && fresh() && playing) player.play();
          feedStartupTrace('disk_source_fallback');
        } catch {
          actual.current = null;
          if (active()) setLoaded(null);
        }
      });
    };
    const status = player.addListener('statusChange', event => {
      if (event.status === 'error') fallback();
    });
    queue.current = queue.current.catch(() => {}).then(async () => {
      if (!active()) return;
      try {
        if (uri && !fresh()) { player.pause(); setLoaded(null); return; }
        if (uri) applyFeedBufferPolicy(player, playing);
        if (actual.current !== uri || actualOwner.current !== cacheOwner) {
          setLoaded(null);
          player.pause();
          actual.current = null;
          releaseLocal();
          const source = uri ? await getCachedFeedSource(cacheOwner, uri) : null;
          if (!active() || (uri && !fresh()) || (source && !canUseLivexaFeedCache(cacheOwner))) { source?.release(); return; }
          local.current = source;
          try {
            const prepared = uri ? (source ? { uri: source.uri, useCaching: false } : await verifiedNativeFeedSource(uri, cacheOwner)) : null;
            if (!active() || (uri && !fresh()) || (prepared?.useCaching && !canUseLivexaFeedCache(cacheOwner))) { releaseLocal(); return; }
            nativeCached.current = !!prepared?.useCaching;
            await player.replaceAsync(prepared);
          } catch (error) {
            if ((!local.current && !nativeCached.current) || !active() || !fresh()) throw error;
            await remote();
          }
          actual.current = uri;
          actualOwner.current = cacheOwner;
        }
        if (!active()) return;
        if (uri && (!fresh() || ((local.current || nativeCached.current) && !canUseLivexaFeedCache(cacheOwner)))) { player.pause(); releaseLocal(); actual.current = null; setLoaded(null); return; }
        setLoaded(uri);
        if (playing && uri) player.play(); else player.pause();
        if ((local.current || nativeCached.current) && player.status === 'error') fallback();
      } catch {
        actual.current = null;
        releaseLocal();
        if (active()) {
          setLoaded(null);
          console.warn('[SmartFeed] Source preparation failed');
        }
      }
    });
    return () => { generation.current++; status.remove(); };
  }, [player, uri, playing, cacheOwner]);
  useEffect(() => () => { local.current?.release(); local.current = null; }, []);
  return loaded === uri && uri !== null && actualOwner.current === cacheOwner && isFreshProfileVideoUrl(uri) && (!nativeCached.current || canUseLivexaFeedCache(cacheOwner)) ? player : null;
}
function feedVideoUri(item?: FeedItem): string | null {
  return item && !item.id.startsWith('demo-') && item.video ? item.video : null;
}

// Stop playback before the signed lease expires, including when offline.
// Do not persist the lease or extend it on a failed network refresh.
function useFreshFeedUri(uri: string | null): string | null {
  const [, invalidate] = useState(0);
  useEffect(() => {
    if (!uri || !isFreshProfileVideoUrl(uri)) return;
    const timer = setInterval(() => {
      if (!isFreshProfileVideoUrl(uri)) {
        clearInterval(timer);
        invalidate(previous => previous + 1);
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [uri]);
  return isFreshProfileVideoUrl(uri) ? uri : null;
}

function useSmartFeedPlayers(items: FeedItem[], index: number, enabled: boolean, ownerId?: string) {
  const a = useVideoPlayer(null, p => { p.loop = true; p.pause(); });
  const b = useVideoPlayer(null, p => { p.loop = true; p.pause(); });
  const current = useFreshFeedUri(enabled ? feedVideoUri(items[index]) : null);
  const next = useFreshFeedUri(enabled ? feedVideoUri(items[index + 1]) : null);
  const [preloadKey, setPreloadKey] = useState('');
  const key = current && next ? JSON.stringify([index, current, next]) : '';
  const currentOwner = items[index]?.recommendationOwnerId === ownerId ? ownerId : undefined;
  const standbyOwner = items[index + 1]?.recommendationOwnerId === ownerId ? ownerId : undefined;
  const even = index % 2 === 0;
  const standby = key && preloadKey === key ? next : null;
  const slotA = useFeedSlot(a, even ? current : standby, even && !!current, even ? currentOwner : standbyOwner);
  const slotB = useFeedSlot(b, even ? standby : current, !even && !!current, even ? standbyOwner : currentOwner);
  const active = even ? slotA : slotB;

  // At most one standby. Start only after foreground playback is ready,
  // and don't repeatedly tear down the same buffered source on status events.
  useEffect(() => {
    if (!key || !active || preloadKey === key) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = () => { if (timer !== null) clearTimeout(timer); timer = null; };
    const check = () => {
      if (active.status !== 'readyToPlay' || !active.playing) { stop(); return; }
      if (timer !== null) return;
      timer = setTimeout(() => {
        timer = null;
        if (active.status === 'readyToPlay' && active.playing) setPreloadKey(key);
      }, 350);
    };
    const status = active.addListener('statusChange', check);
    const playing = active.addListener('playingChange', check);
    check();
    return () => { stop(); status.remove(); playing.remove(); };
  }, [active, key, preloadKey]);
  // BW07-H: do not download a second full copy while the player streams.
  // Existing authorized disk hits remain available; standby promotion is unchanged.
  return active;
}
type FeedVideoPageProps = {
  item: FeedItem;
  player: FeedPlayer | null;
  active: boolean;
  width: number;
  height: number;
  onDoubleTapLike: () => void;
  onFirstFrame?: () => void;
  onNotInterested?: () => void;
};

// Only the active page attaches a VideoView; the Feed owns both players.
function FeedVideoPage(props: FeedVideoPageProps) {
  const { item, active, width, height } = props;
  if (!active || !props.player || !item.video || item.id.startsWith('demo-')) {
    const preview = item.thumbnail || (item.id.startsWith('demo-') ? item.video : undefined);
    return (
      <View style={{ width, height, backgroundColor: '#080C10' }}>
        {preview ? <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} resizeMode="cover" /> :
          active && item.video ? <LivexaStartupIndicator style={StyleSheet.absoluteFill} size="small" color="#65717A" /> : null}
      </View>
    );
  }
  return <ActiveFeedVideoPage key={item.id + ':' + item.video} {...props} player={props.player} />;
}

function ActiveFeedVideoPage({ item, player, active, width, height, onDoubleTapLike, onNotInterested, onFirstFrame }: FeedVideoPageProps & { player: FeedPlayer }) {
  // This component is keyed by post/source. Never reveal an empty video surface
  // while the native player is preparing its first frame.
  const [firstFrameRendered, setFirstFrameRendered] = useState(false);
  const enteredAt = useRef(Date.now());
  const frameLogged = useRef(false);
  const recordWatchFrame = useLivexaWatchHistory(item.id);

  const recordRecommendationFrame =
    useLivexaRecommendationWatch(
      item.id,
      item.recommendationOwnerId,
      player
    );
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartScale = useRef(new Animated.Value(0.35)).current;
  const heartOpacity = useRef(new Animated.Value(0)).current;


  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      heartScale.stopAnimation();
      heartOpacity.stopAnimation();
    };
  }, [heartScale, heartOpacity]);

  const togglePlayback = () => {
    if (!active) return;
    if (!player.playing) { player.play(); return; }
    player.pause();
  };

  const animateLikeHeart = () => {
    heartScale.stopAnimation();
    heartOpacity.stopAnimation();
    heartScale.setValue(0.35);
    heartOpacity.setValue(1);

    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.12,
        friction: 5,
        useNativeDriver: true,
      }),
      Animated.spring(heartScale, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.delay(180),
      Animated.timing(heartOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleVideoPress = () => {
    if (!active) return;

    if (tapTimerRef.current !== null) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      onDoubleTapLike();
      animateLikeHeart();
      return;
    }

    tapTimerRef.current = setTimeout(() => {
      tapTimerRef.current = null;
      togglePlayback();
    }, 260);
  };

  return (
    <View style={{ width, height, backgroundColor: '#080C10' }}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={handleVideoPress}

        delayLongPress={500}

        onLongPress={
          onNotInterested
            ? () => {
                if (!active) return;

                if (tapTimerRef.current !== null) {
                  clearTimeout(tapTimerRef.current);
                  tapTimerRef.current = null;
                }

                onNotInterested();
              }
            : undefined
        }
      >
        <View style={styles.video} pointerEvents="none">
          <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType={Platform.OS === 'android' ? 'textureView' : undefined} onFirstFrameRender={() => { if (!active) return; setFirstFrameRendered(true); if (!frameLogged.current) { frameLogged.current = true; feedStartupTrace('video_frame', enteredAt.current); onFirstFrame?.(); } recordWatchFrame(); recordRecommendationFrame(); }} />
          {!firstFrameRendered && (item.thumbnail ? (
            <Image source={{ uri: item.thumbnail }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : <LivexaStartupIndicator style={StyleSheet.absoluteFill} size="small" color="#65717A" />)}
        </View>
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 100,
            height: 100,
            marginLeft: -50,
            marginTop: -50,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: heartOpacity,
            transform: [{ scale: heartScale }],
          }}
        >
          <Text style={{ fontSize: 84 }}>Ã¢ÂÂ¤Ã¯Â¸Â</Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}export default function ForYouFeed({ onSearch, onNotifications, onPremium, onOpenLive, onOpenFollowing, onOpenForYou, onDiscoverCreators, onOpenFollowingPeople, suspended = false, liveFeedOwnerId, onOpenIntegratedLive, feedMode = 'forYou', onOpenProfile, topInset: topInsetProp, pushPostTarget, onPushPostConsumed }: Props) {
  // LIVEXA_FOLLOWING_VIDEO_MODE_V1
  const followingMode = feedMode === 'following';

  const [demoAdVisible, setDemoAdVisible] = useState(false);
  const [appForeground, setFeedForeground] = useState(AppState.currentState === 'active');
  const feedForeground = appForeground && !suspended;
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;
  const returnLiveAnchor = useRef<{ key: string; index: number } | null>(null);
  useEffect(() => {
    const sync = () => setFeedForeground(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', state => setFeedForeground(state === 'active'));
    sync();
    return () => subscription.remove();
  }, []);

  // LIVE_DISCOVERY_BLINK_V1
  const [hasVerifiedLiveHost, setHasVerifiedLiveHost] = useState(false);
  const liveDotOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!feedForeground) return;
    let active = true;
    let busy = false;

    const checkLiveHosts = async () => {
      if (busy) return;
      busy = true;
      try {
        const hosts = await getActiveLiveHosts();

        if (!active) return;

        if (hosts.length === 0) {
          setHasVerifiedLiveHost(false);
          return;
        }

        const connectedIds = await getConnectedLiveHostIds();

        if (active) {
          setHasVerifiedLiveHost(
            hosts.some(host => connectedIds.has(host.hostId))
          );
        }
      } catch (error) {
        if (active) {
          setHasVerifiedLiveHost(false);
        }
        console.warn('[HomeLiveIndicator] Verification failed:', error);
      } finally { busy = false; }
    };

    const initialTimer = setTimeout(checkLiveHosts, 3500);

    const timer = setInterval(() => {
      void checkLiveHosts();
    }, 20000);

    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(timer);
    };
  }, [feedForeground]);

  useEffect(() => {
    if (!hasVerifiedLiveHost) {
      liveDotOpacity.setValue(1);
      return;
    }

    const blinking = Animated.loop(
      Animated.sequence([
        Animated.timing(liveDotOpacity, {
          toValue: 0.15,
          duration: 550,
          useNativeDriver: true,
        }),
        Animated.timing(liveDotOpacity, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
      ])
    );

    blinking.start();

    return () => {
      blinking.stop();
      liveDotOpacity.setValue(1);
    };
  }, [hasVerifiedLiveHost, liveDotOpacity]);
















  const { width, height } = useWindowDimensions();
  const [pageHeight, setPageHeight] = useState(height);















  const androidTopInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0;















  const [liked, setLiked] = useState(false);















  const [likeCount, setLikeCount] = useState<number | null>(null);















  const [followed, setFollowed] = useState(false);
  const [followRequested, setFollowRequested] = useState(false);
  const [followActionBusy, setFollowActionBusy] = useState(false);
  const followActionLock = useRef(false);















  const [commentOpen, setCommentOpen] = useState(false);







  const [commentText, setCommentText] = useState('');







  const [commentRows, setCommentRows] = useState<any[]>([]);







  const [commentCount, setCommentCount] = useState<number | null>(null);







  const [commentLoading, setCommentLoading] = useState(false);







  const [shareCount, setShareCount] = useState<number | null>(null);















  const [mediaFailed, setMediaFailed] = useState(false);















  const [remoteItems, setRemoteItems] = useState<FeedItem[]>([]);







  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedLiveKey, setSelectedLiveKey] = useState<string | null>(null);
  const [visibleLiveKey, setVisibleLiveKey] = useState<string | null>(null);
  const mixedPagesRef = useRef<MixedFeedPage[]>([]);
  const mixedOffsetForVideo = (index: number) => {
    const page = mixedPagesRef.current.findIndex(p => p.kind === 'video' && p.videoIndex === index);
    return (page >= 0 ? page : index) * pageHeight;
  };

  // LIVEXA_NOT_INTERESTED_UI_V1
  const recommendationListRef =
    useRef<FlatList<MixedFeedPage>>(null);

  const locallyHiddenRef =
    useRef<Set<string>>(new Set());

  const feedbackGenerationRef = useRef(0);

  const feedbackBusyRef = useRef(false);

  const pendingFeedbackScroll =
    useRef<number | null>(null);

  const recommendationCursorRef = useRef({
    items: remoteItems,
    index: activeIndex,
  });

  useEffect(() => {
    recommendationCursorRef.current = {
      items: remoteItems,
      index: activeIndex,
    };
  }, [remoteItems, activeIndex]);

  useEffect(() => {
    return () => {
      feedbackGenerationRef.current++;
    };
  }, []);

  useEffect(() => {
    if (pendingFeedbackScroll.current === null) {
      return;
    }

    const generation = feedbackGenerationRef.current;

    const frame = requestAnimationFrame(() => {
      if (
        generation !== feedbackGenerationRef.current ||
        pendingFeedbackScroll.current === null
      ) {
        return;
      }

      const index = Math.max(
        0,
        Math.min(
          pendingFeedbackScroll.current,
          remoteItems.length - 1
        )
      );

      pendingFeedbackScroll.current = null;

      if (remoteItems.length) {
        recommendationListRef.current?.scrollToOffset({
          offset: mixedOffsetForVideo(index),
          animated: false,
        });

        setSelectedLiveKey(null);
        setVisibleLiveKey(null);
        setActiveIndex(index);
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [remoteItems, activeIndex, pageHeight]);







  const [remoteItem, setRemoteItem] = useState<FeedItem | null>(null);















  const formatLikeCount = (value: number) => {















    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;















    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;















    return String(value);















  };















  const formatCount = (value: number | null | undefined) => {







    const count = value ?? 0;







    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;







    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;







    return String(count);







  };















  const handleLike = async () => {















    if (!item?.id) return;















    const { data: userData, error: userError } = await supabase.auth.getUser();















    if (userError || !userData.user) {















      console.log('FOR_YOU_LIKE_NO_USER');















      return;















    }















    const userId = userData.user.id;















    const postId = item.id;















    const nextLiked = !liked;















    setLiked(nextLiked);















    if (nextLiked) {















      const { error } = await supabase















        .from('post_likes')















        .insert({ post_id: postId, user_id: userId });















      if (error && error.code !== '23505') {















        console.error('FOR_YOU_LIKE_INSERT_ERROR:', error.message);















        setLiked(false);















        return;















      }















    } else {















      const { error } = await supabase















        .from('post_likes')















        .delete()















        .eq('post_id', postId)















        .eq('user_id', userId);















      if (error) {















        console.error('FOR_YOU_LIKE_DELETE_ERROR:', error.message);















        setLiked(true);















        return;















      }















    }















    const { data: verifiedLikePost, error: countError } = await supabase















      .from('posts')
        .select('likes_count')
        .eq('id', postId)
        .maybeSingle();















    if (countError) {















      console.error('FOR_YOU_LIKE_COUNT_ERROR:', countError.message);















      return;















    }















    if (!verifiedLikePost || typeof verifiedLikePost.likes_count !== 'number') return;
    const nextCount = Math.max(0, verifiedLikePost.likes_count);















    setLikeCount(nextCount);















    setRemoteItem(prev =>















      prev && prev.id === postId















        ? { ...prev, likes: formatLikeCount(nextCount) }















        : prev















    );















    console.log('FOR_YOU_LIKE_OK:', {















      postId,















      liked: nextLiked,















      count: nextCount,















    });















  };















  const loadActivePostState = async (postId: string, creatorId?: string) => {







    const { data: userData } = await supabase.auth.getUser();







    if (!userData.user) return;















    const [likeResult, countResult, followResult, postResult] = await Promise.all([







      supabase







        .from('post_likes')







        .select('id')







        .eq('post_id', postId)







        .eq('user_id', userData.user.id)







        .maybeSingle(),







      supabase







        .from('posts')
        .select('likes_count')
        .eq('id', postId)
        .maybeSingle(),







      creatorId
        ? getFollowStatus(userData.user.id, creatorId)
        : Promise.resolve('not_following' as const),







      supabase







        .from('posts')







        .select('comments_count, shares_count')







        .eq('id', postId)







        .maybeSingle(),







    ]);















    setLiked(Boolean(likeResult.data));







    if (!countResult.error && typeof countResult.data?.likes_count === 'number') {
      setLikeCount(Math.max(0, countResult.data.likes_count));
    } else {
      setLikeCount(null);
    }







    setFollowed(followResult === 'following');
    setFollowRequested(followResult === 'requested');







    setCommentCount(postResult.data?.comments_count ?? 0);







    setShareCount(postResult.data?.shares_count ?? 0);







  };















  // LIVEXA_PUSH_POST_UNAVAILABLE_V1
  const [pushPostFailureId, setPushPostFailureId] =
    useState<string | null>(null);

  const [feedLoadState, setFeedLoadState] =
    useState<'loading' | 'ready' | 'empty' | 'filtered' | 'error'>('loading');

  const [feedReloadKey, setFeedReloadKey] = useState(0);
  const firstFrameCallbackRef = useRef<(() => void) | null>(null);

  const recommendationFeedOwnerRef =
    useRef<string | null>(null);

  useEffect(() => {
    return subscribeForYouRefresh(ownerId => {
      if (
        !pushPostTarget &&
        recommendationFeedOwnerRef.current === ownerId
      ) {
        setFeedReloadKey(value => value + 1);
      }
    });
  }, [pushPostTarget]);

  // LIVEXA_CONTINUOUS_FEED_V1
  const pageLoaderRef = useRef<(() => void) | null>(null);
  const [paginationReady, setPaginationReady] = useState(false);

  useEffect(() => {
    // LIVEXA_PUSH_POST_LOADING_V1
    let cancelled = false;
    let deferredTimer: ReturnType<typeof setTimeout> | null = null;
    let firstFrameSeen = false;
    let deferredWork: (() => void) | null = null;
    const runDeferred = () => {
      if (deferredTimer !== null) clearTimeout(deferredTimer);
      deferredTimer = null;
      const work = deferredWork;
      deferredWork = null;
      if (!cancelled) work?.();
    };

    async function loadForYouPosts() {
      recommendationFeedOwnerRef.current = null;
      feedbackGenerationRef.current++;
      feedbackBusyRef.current = false;
      locallyHiddenRef.current.clear();
      pendingFeedbackScroll.current = null;
      pageLoaderRef.current = null;
      setPaginationReady(false);
      const target = pushPostTarget;
      const startupStarted = Date.now();
      feedStartupTrace('feed_load_started');
      firstFrameCallbackRef.current = () => {
        if (cancelled || firstFrameSeen) return;
        firstFrameSeen = true;
        feedStartupTrace('first_feed_frame', startupStarted);
        feedStartupTrace('first_frame_from_process');
        runDeferred();
      };

      setFeedLoadState('loading');
      setRemoteItems([]);
      setRemoteItem(null);
      setSelectedLiveKey(null);
      setVisibleLiveKey(null);
      setActiveIndex(0);

      const unavailable = () => {
        if (!cancelled && target) {
          setPushPostFailureId(target.eventId);
        }
      };

      if (target) {
        setPushPostFailureId(null);
      }

      if (target) {
        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          authError ||
          auth.user?.id !== target.recipientId
        ) {
          unavailable();
          return;
        }
      }







      const initialAuth = await supabase.auth.getSession();
      const feedOwner = initialAuth.data.session?.user.id;

      if (cancelled) return;

      recommendationFeedOwnerRef.current =
        feedOwner ?? null;

      if (initialAuth.error || !feedOwner) {
        throw new Error('Please sign in again.');
      }

      const buildPostsQuery = () => supabase







        .from('posts')







        .select(`







          id,







          user_id,







          video_url,
          video_object_path,
          thumbnail_object_path,







          thumbnail_url,







          caption,







          likes_count,







          comments_count,







          shares_count,







          views_count,







          created_at,
        user_id,







          profiles (







            username,







            display_name,







            avatar_url







          )







        `)







        .eq('visibility', 'account')
        ;

      const queryRecentPosts = async (limit: number) => {
        const result = await buildPostsQuery()
          .order('created_at', { ascending: false })
          .limit(limit);

        // Explicit notification links remain accessible.
        if (
          target ||
          result.error ||
          !result.data?.length
        ) {
          return result;
        }

        const { data: allowed, error } =
          await supabase.rpc(
            'livexa_filter_recommendation_posts',
            {
              p_expected_user_id: feedOwner,
              p_post_ids: result.data.map(post => post.id),
            }
          );

        if (error) throw error;

        if (!Array.isArray(allowed)) {
          throw new Error(
            'Invalid recommendation preference response'
          );
        }

        const allowedIds = new Set(allowed);

        return {
          ...result,
          data: result.data.filter(
            post =>
              allowedIds.has(post.id) &&
              !locallyHiddenRef.current.has(post.id)
          ),
        };
      };
      // LIVEXA_PERSONALIZED_RANKING_V1
      let rankedFeedUsed = false;

      const queryRankedPosts = async (excludedIds?: string[], initialLimit = 12) => {
        try {
          const { data: ranking, error: rankingError } =
            await supabase.rpc(
              followingMode
                ? 'livexa_rank_following_feed'
                : excludedIds
                  ? 'livexa_rank_for_you_page'
                  : 'livexa_rank_for_you',
              {
                p_expected_user_id: feedOwner,
                p_limit: excludedIds
                  ? Math.min(15, 1000 - excludedIds.length)
                  : followingMode ? 120 : initialLimit,
                ...(excludedIds
                  ? { p_excluded_post_ids: excludedIds }
                  : {}),
              }
            );

          if (cancelled) {
            return { data: [], error: null };
          }

          if (rankingError) throw rankingError;

          if (
            !Array.isArray(ranking) ||
            ranking.length > 120
          ) {
            throw new Error('Invalid ranking response');
          }

          const UUID =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

          const validated: {
            id: string;
            position: number;
          }[] = [];

          const seen = new Set<string>();

          for (const entry of ranking as unknown[]) {
            if (!entry || typeof entry !== 'object') {
              throw new Error('Invalid ranking entry');
            }

            const row = entry as {
              post_id?: unknown;
              rank_position?: unknown;
            };

            if (
              typeof row.post_id !== 'string' ||
              !UUID.test(row.post_id) ||
              typeof row.rank_position !== 'number' ||
              !Number.isSafeInteger(row.rank_position) ||
              row.rank_position < 1 ||
              seen.has(row.post_id)
            ) {
              throw new Error('Invalid ranked video');
            }

            seen.add(row.post_id);

            validated.push({
              id: row.post_id,
              position: row.rank_position,
            });
          }

          validated.sort(
            (a, b) => a.position - b.position
          );

          if (
            validated.some(
              (row, index) => row.position !== index + 1
            )
          ) {
            throw new Error('Invalid ranking positions');
          }

          const rankedIds = validated.map(row => row.id);

          if (!rankedIds.length) {
            rankedFeedUsed = true;

            return {
              data: [],
              error: null,
            };
          }

          // Keep post fetches bounded and preserve RLS.
          const batches: string[][] = [];

          for (
            let index = 0;
            index < rankedIds.length;
            index += 60
          ) {
            batches.push(
              rankedIds.slice(index, index + 60)
            );
          }

          const responses = await Promise.all(
            batches.map(ids =>
              buildPostsQuery().in('id', ids)
            )
          );

          const failed = responses.find(
            response => !!response.error
          );

          if (failed?.error) {
            throw failed.error;
          }

          const rows = responses.flatMap(
            response => response.data ?? []
          );

          const byId = new Map(
            rows.map(row => [row.id, row] as const)
          );

          // SQL IN queries do not guarantee ranking order.
          const ordered = rankedIds.flatMap(id => {
            const row = byId.get(id);
            return row ? [row] : [];
          });

          rankedFeedUsed = true;

          console.log('[FOR_YOU_RANKING]', {
            mode: excludedIds ? 'personalized_page' : 'personalized',
            ranked: rankedIds.length,
            accessible: ordered.length,
            // Do not include post IDs in performance diagnostics.
          });

          return {
            data: ordered,
            error: null,
          };

        } catch (error) {
          if (cancelled) {
            return { data: [], error: null };
          }

          const code =
            error && typeof error === 'object'
              ? (error as { code?: string }).code
              : undefined;

          if (
            followingMode ||
            code === '42501' ||
            code === 'PGRST301'
          ) {
            throw error;
          }

          const current = await supabase.auth.getSession();

          if (
            cancelled ||
            current.data.session?.user.id !== feedOwner
          ) {
            return { data: [], error: null };
          }

          console.warn(
            '[FOR_YOU_RANKING] chronological fallback',
            error
          );

          if (excludedIds) throw error;

          // Preserve existing feed availability on a
          // non-authorization recommendation failure.
          return queryRecentPosts(120);
        }
      };

      // NET01: fetch independent ranking, content preferences and repost metadata concurrently.
      // The existing RLS + recommendation filter still runs for every repost.
      const loadReposts = async () => {
        if (target || pushPostTarget || followingMode) return null;
        try {
          const reposts = await supabase.rpc('livexa_get_feed_reposts', {
            p_expected_user_id: feedOwner, p_limit: 10, p_offset: 0,
          });
          if (reposts.error) throw reposts.error;
          const rows: LivexaReposter[] = Array.isArray(reposts.data) ? reposts.data.filter((r: LivexaReposter) => !!r.post_id && !!r.reposter_id && !!(r.reposter_username || r.reposter_display_name)) : [];
          if (!rows.length || cancelled) return null;
          const ids = rows.map(r => r.post_id);
          const [allowed, posts] = await Promise.all([
            supabase.rpc('livexa_filter_recommendation_posts', {p_expected_user_id: feedOwner, p_post_ids: ids}),
            buildPostsQuery().in('id', ids),
          ]);
          if (allowed.error || !Array.isArray(allowed.data)) throw Error('Repost preference check failed');
          if (posts.error) throw posts.error;
          const current = await supabase.auth.getSession();
          if (cancelled || current.data.session?.user.id !== feedOwner) return null;
          return { rows, allowed: new Set(allowed.data), posts: posts.data ?? [] };
        } catch (e) {
          console.warn('[LIVEXA_REPOST_FEED]', e);
          return null;
        }
      };

      // Ranking and content preferences are required. Reposts are optional,
      // so neither their request nor their response is on the startup path.
      const [initialPosts, preferenceResult] = await Promise.all([
        target ? queryRecentPosts(30) : queryRankedPosts(),
        getLivexaFeedKeywords(feedOwner)
          .then(preferences => ({
            ownerId: preferences.ownerId,
            keywords: preferences.keywords,
            failed: false,
          }))
          .catch(() => ({ ownerId: null, keywords: [] as string[], failed: true })),
      ]);
      feedStartupTrace('ranking_and_preferences', startupStarted);

      if (cancelled) return;
      const preferencesValid =
        !preferenceResult.failed &&
        preferenceResult.ownerId === feedOwner;

      if (!preferencesValid && !target) {
        throw new Error('Content preferences unavailable');
      }

      const keywords = preferencesValid ? preferenceResult.keywords : [];
      const onlyRequestedPost = !preferencesValid;

      let { data, error } = initialPosts;
      const repostById = new Map<string, LivexaReposter>();
      let expandedRank = false;
      // A small first batch must not misreport an empty feed when RLS or
      // keyword filtering removed every item. Fall back to the existing
      // full ranking once, still via the same server authorization.
      const expandRank = async () => {
        expandedRank = true;
        const extended = await queryRankedPosts(undefined, 120);
        data = extended.data;
        error = extended.error;
      };
      if (!target && !followingMode && rankedFeedUsed && !error &&
          !(data ?? []).some(post => !matchesFeedKeyword(post.caption, keywords))) {
        await expandRank();
      }

      if (
        !error &&
        !rankedFeedUsed &&
        keywords.length > 0 &&
        data?.length === 30 &&
        data.filter(post =>
          !matchesFeedKeyword(post.caption, keywords)
        ).length < 30
      ) {
        const extended = await queryRecentPosts(120);
        data = extended.data;
        error = extended.error;
      }

      if (cancelled) return;

      if (cancelled) return;

      if (pushPostTarget) {
        const { data: exactPost, error: exactError } =
          await supabase
            .from('posts')
            .select(`
              id,user_id,video_url,thumbnail_url,video_object_path,thumbnail_object_path,caption,
              likes_count,comments_count,shares_count,
              views_count,created_at,
              profiles(username,display_name,avatar_url)
            `)
            .eq('visibility', 'account')
            .eq('id', pushPostTarget.postId)
            .maybeSingle();

        const { data: latest } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          exactError ||
          !exactPost?.video_url?.trim() ||
          latest.user?.id !== pushPostTarget.recipientId
        ) {
          unavailable();
          return;
        }

        if (!data) data = [];

        error = null;

        const remaining = data.filter(
          post => post.id !== exactPost.id
        );

        data.splice(0, data.length, exactPost, ...remaining);
      }















      if (error) {







        console.error('FOR_YOU_POSTS_ERROR:', error.message);
        setFeedLoadState('error');







        return;







      }















      if (!data?.length) {







        console.log('FOR_YOU_POSTS_EMPTY');
        setFeedLoadState('empty');







        return;







      }















      // LIVEXA_CONTENT_KEYWORD_FILTER_V1
      let matchingPosts = data.filter(post =>
        post.id === target?.postId ||
        (
          !onlyRequestedPost &&
          !matchesFeedKeyword(post.caption, keywords)
        )
      ).slice(0, 30);

      if (matchingPosts.length === 0) {
        setFeedLoadState('filtered');
        return;
      }

      // Sign a small ordered window. If the first object was deleted or
      // denied, advance in bounded batches rather than blocking on 30 signs.
      let remainingPosts = target ? [] : matchingPosts.slice(0);
      let resolvedPosts: typeof matchingPosts = [];
      if (target) {
        resolvedPosts = await resolveVideoPosts(matchingPosts);
      } else {
        const signNext = async () => {
          while (!cancelled && remainingPosts.length) {
            const batch = remainingPosts.slice(0, 3);
            remainingPosts = remainingPosts.slice(3);
            const signed = await resolveForYouStartupMedia(batch, feedOwner);
            if (signed.some(post => !!post.video_url)) return signed;
          }
          return [];
        };
        resolvedPosts = await signNext();
        if (!cancelled && !resolvedPosts.length && !expandedRank && rankedFeedUsed && !followingMode) {
          await expandRank();
          if (error) throw error;
          matchingPosts = (data ?? []).filter(post => !matchesFeedKeyword(post.caption, keywords)).slice(0, 30);
          remainingPosts = matchingPosts.slice();
          resolvedPosts = await signNext();
        }
      }
      if (cancelled) return;
      feedStartupTrace('initial_media_signed', startupStarted);

      const sessionCheck = await supabase.auth.getSession();

      if (
        cancelled ||
        sessionCheck.data.session?.user.id !== feedOwner
      ) return;

      if (cancelled) return;

      const playablePosts = resolvedPosts.filter(
        post => !!post.video_url
      );

      if (
        pushPostTarget &&
        !playablePosts.some(post => post.id === pushPostTarget.postId)
      ) {
        unavailable();
        return;
      }

      if (!playablePosts.length) {
        setRemoteItems([]);
        setFeedLoadState('empty');
        return;
      }

      const mapFeedPosts = (
        rows: typeof resolvedPosts
      ): FeedItem[] => rows
        .filter(
          post =>
            !!post.video_url &&
            !locallyHiddenRef.current.has(post.id)
        )
        .map((post: any) => {







        const profile = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;







        return {







          id: post.id,







          userId: post.user_id,
          recommendationOwnerId: target ? undefined : feedOwner,
          reposter: repostById.get(post.id),







          video: post.video_url,
          thumbnail: post.thumbnail_url || undefined,








          avatar: profile?.avatar_url || FEED[0].avatar,







          username: profile?.username ? `@${profile.username}` : FEED[0].username,







          displayName: profile?.display_name || FEED[0].displayName,







          caption: post.caption || '',







          hashtags: FEED[0].hashtags,







          sound: FEED[0].sound,







          likes: formatCount(post.likes_count),







          comments: formatCount(post.comments_count),







          shares: formatCount(post.shares_count),







          viewers: formatCount(post.views_count),







        };







      });

      const mappedItems = mapFeedPosts(playablePosts);

      const paginationEnabled =
        !target && rankedFeedUsed;

      const excludedPosts = new Set<string>(
        matchingPosts.map(post => post.id)
      );

      let pageBusy = false;
      let pageFinished = false;
      let retryAfter = 0;

      if (paginationEnabled) {
        pageLoaderRef.current = () => {
          if (
            cancelled ||
            pageBusy ||
            pageFinished ||
            Date.now() < retryAfter ||
            AppState.currentState !== 'active'
          ) {
            return;
          }

          pageBusy = true;

          void (async () => {
            try {
              for (
                let attempt = 0;
                attempt < 3;
                attempt++
              ) {
                if (
                  cancelled ||
                  excludedPosts.size >= 1000 ||
                  AppState.currentState !== 'active'
                ) {
                  if (excludedPosts.size >= 1000) {
                    pageFinished = true;
                  }

                  return;
                }

                const current =
                  await supabase.auth.getSession();

                if (
                  cancelled ||
                  current.data.session?.user.id !== feedOwner
                ) {
                  return;
                }

                const [next, preferences]: [Awaited<ReturnType<typeof queryRankedPosts>>, { ownerId: string; keywords: string[] }] =
                  await Promise.all([
                    queryRankedPosts(
                      Array.from(excludedPosts)
                    ),
                    getLivexaFeedKeywords(feedOwner),
                  ]);

                if (
                  cancelled ||
                  preferences.ownerId !== feedOwner
                ) {
                  return;
                }

                if (next.error) throw next.error;

                const candidates = (
                  next.data ?? []
                ).filter(
                  post => !excludedPosts.has(post.id)
                );

                if (!candidates.length) {
                  pageFinished = true;

                  console.log(
                    '[FOR_YOU_PAGE] No additional videos'
                  );

                  return;
                }

                const eligible = candidates.filter(
                  post => !matchesFeedKeyword(
                    post.caption,
                    preferences.keywords
                  )
                );

                const resolved = eligible.length
                  ? await resolveForYouStartupMedia(
                      eligible,
                      feedOwner
                    )
                  : [];

                const latest =
                  await supabase.auth.getSession();

                if (
                  cancelled ||
                  latest.data.session?.user.id !== feedOwner
                ) {
                  return;
                }

                for (const post of candidates) {
                  excludedPosts.add(post.id);
                }

                const additions = mapFeedPosts(resolved);

                if (!additions.length) {
                  continue;
                }

                setRemoteItems(previous => {
                  if (!previous.length) return previous;

                  const existing = new Set(
                    previous.map(post => post.id)
                  );

                  return [
                    ...previous,
                    ...additions.filter(
                      post =>
                        !existing.has(post.id) &&
                        !locallyHiddenRef.current.has(post.id)
                    ),
                  ];
                });

                console.log('[FOR_YOU_PAGE]', {
                  appended: additions.length,
                  excluded: excludedPosts.size,
                });

                return;
              }

              // Avoid repeatedly requesting only filtered
              // or unplayable videos.
              pageFinished = true;

            } catch (error) {
              retryAfter = Date.now() + 5000;

              console.warn(
                '[FOR_YOU_PAGE] Load failed',
                error
              );

            } finally {
              pageBusy = false;
            }
          })();
        };
      }

      if (
        paginationEnabled &&
        remainingPosts.length === 0
      ) {
        setPaginationReady(true);
      }
      if (cancelled) return;

      setRemoteItems(mappedItems);
      setFeedLoadState('ready');

      console.log('[FOR_YOU_STARTUP]', {
        initialVideos: mappedItems.length,
        milliseconds: Date.now() - startupStarted,
      });

      if (!target) {
        const deferred = remainingPosts;
        deferredWork = () => {
          void (async () => {
            try {
              if (deferred.length) {
                const rows = await resolveForYouStartupMedia(deferred, feedOwner);
                const current = await supabase.auth.getSession();
                if (cancelled || current.error || current.data.session?.user.id !== feedOwner) return;
                const additions = mapFeedPosts(rows);
                setRemoteItems(previous => {
                  if (!previous.length) return previous;
                  const existing = new Set(previous.map(post => post.id));
                  return [...previous, ...additions.filter(post => !existing.has(post.id) && !locallyHiddenRef.current.has(post.id))];
                });
              }
            } catch { /* The first authorized page remains playable. */ }
            finally { if (!cancelled && paginationEnabled) setPaginationReady(true); }

            if (cancelled || followingMode || !preferencesValid || AppState.currentState !== 'active') return;
            try {
              const result = await loadReposts();
              if (!result || cancelled) return;
              const byId = new Map(result.posts.map(p => [p.id, p] as const));
              const additions = result.rows.flatMap(r => {
                const post = byId.get(r.post_id);
                if (!post || !result.allowed.has(post.id) || locallyHiddenRef.current.has(post.id) ||
                    matchesFeedKeyword(post.caption, keywords)) return [];
                repostById.set(post.id, r);
                return [post];
              }).slice(0, 3);
              const rows = await resolveForYouStartupMedia(additions, feedOwner);
              const current = await supabase.auth.getSession();
              if (cancelled || current.error || current.data.session?.user.id !== feedOwner) return;
              const mapped = mapFeedPosts(rows);
              for (const entry of mapped) excludedPosts.add(entry.id);
              setRemoteItems(previous => {
                if (!previous.length) return previous;
                const existing = new Set(previous.map(post => post.id));
                // Annotate existing posts without moving the user's active page.
                return [...previous.map(post => repostById.has(post.id) ? { ...post, reposter: repostById.get(post.id) } : post),
                  ...mapped.filter(post => !existing.has(post.id) && !locallyHiddenRef.current.has(post.id))];
              });
            } catch { /* Repost decorations are noncritical. */ }
          })();
        };
        // If rendering fails, still load the next authorized items; never
        // permanently suspend pagination waiting for a frame.
        if (firstFrameSeen) runDeferred();
        else deferredTimer = setTimeout(runDeferred, 2000);
      }

      setActiveIndex(0);







      setRemoteItem(mappedItems[0]);







      setMediaFailed(false);







      // Active-item effect owns engagement state loading (avoid duplicate startup queries).















      console.log('FOR_YOU_POSTS_OK:', { count: mappedItems.length });







    }















    void loadForYouPosts().catch(() => {
      if (!cancelled) {
        setFeedLoadState(current =>
          current === 'ready' ? current : 'error'
        );
      }
      if (!cancelled && pushPostTarget) {
        setPushPostFailureId(pushPostTarget.eventId);
      }
    });

    return () => {
      cancelled = true;
      if (deferredTimer !== null) clearTimeout(deferredTimer);
      deferredWork = null;
      firstFrameCallbackRef.current = null;
    };
  }, [pushPostTarget, feedReloadKey, followingMode]);















  const handleFollow = async () => {
    if (!item?.userId || followActionLock.current) return;

    const followingId = item.userId;
    followActionLock.current = true;
    setFollowActionBusy(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) return;

      const followerId = userData.user.id;

      if (followerId === followingId) return;

      const currentStatus = await getFollowStatus(
        followerId,
        followingId
      );

      const status = await performFollowAction(
        followerId,
        followingId,
        currentStatus === 'following'
          ? 'unfollow'
          : currentStatus === 'requested'
            ? 'cancel'
            : 'follow'
      );

      if (followTargetRef.current === followingId) {
        setFollowed(status === 'following');
        setFollowRequested(status === 'requested');
      }

      if (followingMode && status !== 'following') {
        setFeedReloadKey(value => value + 1);
      }
    } catch (error) {
      console.error('FOR_YOU_FOLLOW_ACTION_ERROR:', error);
    } finally {
      followActionLock.current = false;
      setFollowActionBusy(false);
    }
  };


  const loadComments = async () => {







    if (!item?.id) return;







    setCommentLoading(true);







    const { data, error } = await supabase







      .from('post_comments')







      .select(`







        id,







        comment_text,







        created_at,
        user_id,







        profiles (







          username,







          display_name,







          avatar_url







        )







      `)







      .eq('post_id', item.id)







      .order('created_at', { ascending: true });







    setCommentLoading(false);







    if (error) {







      console.error('FOR_YOU_COMMENTS_ERROR:', error.message);







      return;







    }







    setCommentRows(data ?? []);







  };















  const openComments = async () => {







    setCommentOpen(true);







    await loadComments();







  };















  // LIVEXA_PUSH_POST_COMMENTS_V1
  const consumedPushPostRef = useRef<string | null>(null);

  useEffect(() => {

    const target = pushPostTarget;

    if (!target || !remoteItem) return;

    if (remoteItem.id !== target.postId) return;

    if (activeIndex !== 0) return;

    if (remoteItems[0]?.id !== target.postId) return;

    if (consumedPushPostRef.current === target.eventId) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {

      try {

        const { data, error } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          error ||
          data.user?.id !== target.recipientId
        ) return;

        if (consumedPushPostRef.current === target.eventId) {
          return;
        }

        consumedPushPostRef.current = target.eventId;

        if (target.openComments) {
          await openComments();
        }

        if (!cancelled) {
          onPushPostConsumed?.(target.eventId);
        }

      } catch {

        // Do not open an alternative post.

      }

    }, 250);

    return () => {

      cancelled = true;
      clearTimeout(timer);

    };

  }, [
    pushPostTarget,
    remoteItem?.id,
    remoteItems,
    activeIndex,
    onPushPostConsumed,
  ]);

  const submitComment = async () => {







    const body = commentText.trim();







    if (!body || !item?.id) return;















    const { data: userData, error: userError } = await supabase.auth.getUser();







    if (userError || !userData.user) return;















    const { error } = await supabase







      .from('post_comments')







      .insert({







        post_id: item.id,







        user_id: userData.user.id,







        comment_text: body,







      });















    if (error) {







      console.error('FOR_YOU_COMMENT_INSERT_ERROR:', error.message);







      return;







    }















    setCommentText('');







    const nextCount = (commentCount ?? 0) + 1;







    setCommentCount(nextCount);







    setRemoteItem(prev =>







      prev && prev.id === item.id







        ? { ...prev, comments: formatLikeCount(nextCount) }







        : prev







    );







    await loadComments();







  };















  const handleShare = async () => {
    if (!item?.id) return;

    try {
      await Share.share({
        message: `${item.caption}
${item.video}`,
      });
    } catch (error) {
      console.error('FOR_YOU_SHARE_ERROR:', error);
      return;
    }

    const { data, error } = await supabase.rpc(
      'increment_post_shares',
      { p_post_id: item.id }
    );

    if (error || data === null || data === undefined) {
      console.error('FOR_YOU_SHARE_COUNT_ERROR:', error?.message ?? 'No share count returned');
      return;
    }

    const nextCount = Number(data);

    setShareCount(nextCount);

    setRemoteItem(prev =>
      prev && prev.id === item.id
        ? { ...prev, shares: formatLikeCount(nextCount) }
        : prev
    );

    console.log('FOR_YOU_SHARE_OK:', {
      postId: item.id,
      count: nextCount,
    });
  };















  const handleView = async () => {
    if (!item?.id || item.id === 'demo-1') return;

    const { data, error } = await supabase.rpc(
      'increment_post_views',
      { p_post_id: item.id }
    );

    if (error || data === null || data === undefined) {
      console.error('FOR_YOU_VIEW_ERROR:', error?.message ?? 'No view count returned');
      return;
    }

    const nextCount = Number(data);

    setRemoteItem(prev =>
      prev && prev.id === item.id
        ? { ...prev, viewers: formatCount(nextCount) }
        : prev
    );

    console.log('FOR_YOU_VIEW_OK:', {
      postId: item.id,
      count: nextCount,
    });
  };















  const item = remoteItem ?? FEED[0];
  const followTargetRef = useRef(item?.userId);
  followTargetRef.current = item?.userId;
  const [repostTarget,setRepostTarget]=useState<string|null>(null);
  const [ownRepost,setOwnRepost]=useState<LivexaRepostResult|null>(null);
  useEffect(()=>{setOwnRepost(null);},[item.id]);
  const ownReposted=ownRepost?.postId===item.id && ownRepost.reposted;
  useEffect(()=>{setRepostTarget(null);},[item.id,suspended,feedMode]);
  const [savedVideo, setSavedVideo] = useState<{id:string;favorite:boolean;count:number}|null>(null);
  const favoriteLock = useRef(false);
  const favoriteGeneration = useRef(0);
  useEffect(()=>{
    const generation=++favoriteGeneration.current;
    setSavedVideo(null);
    if(!remoteItem || item.id.startsWith('demo-'))return;
    void (async()=>{
      try {
        const auth=await supabase.auth.getUser();
        if(!auth.data.user)return;
        const r=await supabase.rpc('livexa_get_video_favorite_state',{p_expected_user_id:auth.data.user.id,p_post_id:item.id});
        if(generation===favoriteGeneration.current && !r.error && r.data)setSavedVideo({id:item.id,favorite:r.data.favorite===true,count:Number(r.data.favorite_count)});
      } catch {}
    })();
    return ()=>{favoriteGeneration.current++;};
  },[remoteItem?.id,item.id]);
  const toggleFeedFavorite=async()=>{
    if(favoriteLock.current || !savedVideo || savedVideo.id!==item.id)return;
    favoriteLock.current=true;
    const generation=favoriteGeneration.current;
    try {
      const auth=await supabase.auth.getUser();
      if(!auth.data.user || generation!==favoriteGeneration.current)return;
      const r=await supabase.rpc('livexa_set_video_favorite',{p_expected_user_id:auth.data.user.id,p_post_id:item.id,p_enabled:!savedVideo.favorite});
      if(r.error)throw r.error;
      if(generation===favoriteGeneration.current && r.data)setSavedVideo({id:item.id,favorite:r.data.favorite===true,count:Number(r.data.favorite_count)});
    } catch(e){console.warn('FAVORITE_ACTION_ERROR',e);}
    finally{favoriteLock.current=false;}
  };
  const pushPostUnavailable = Boolean(
    pushPostTarget &&
    pushPostFailureId === pushPostTarget.eventId
  );

  const pushPostLoading = Boolean(
    pushPostTarget &&
    remoteItems[0]?.id !== pushPostTarget.postId
  );

  const [showStartupIndicator, setShowStartupIndicator] = useState(false);

  useEffect(() => {
    setShowStartupIndicator(false);

    if (feedLoadState !== 'loading') return;

    const timer = setTimeout(() => { setShowStartupIndicator(true); }, 0);

    return () => clearTimeout(timer);
  }, [feedLoadState]);

  const pushPostBlocked =
    pushPostUnavailable || pushPostLoading;

  const openRecommendationFeedback = (
    entry: FeedItem
  ) => {
    const ownerId = entry.recommendationOwnerId;

    if (
      !ownerId ||
      pushPostTarget ||
      feedbackBusyRef.current ||
      locallyHiddenRef.current.has(entry.id)
    ) {
      return;
    }

    const generation = feedbackGenerationRef.current;

    const stillCurrent = () =>
      generation === feedbackGenerationRef.current;

    const undo = async () => {
      if (!stillCurrent() || feedbackBusyRef.current) {
        return;
      }

      feedbackBusyRef.current = true;

      try {
        const { data, error } = await supabase.rpc(
          'livexa_undo_not_interested',
          {
            p_expected_user_id: ownerId,
            p_post_id: entry.id,
          }
        );

        if (error || data !== true) {
          throw error ?? new Error('Undo failed');
        }

        if (stillCurrent()) {
          Alert.alert(
            'Feedback undone',
            'This video can appear in future recommendations.'
          );
        }

      } catch {
        if (stillCurrent()) {
          Alert.alert(
            'Unable to undo',
            'Please try again later.'
          );
        }

      } finally {
        if (stillCurrent()) {
          feedbackBusyRef.current = false;
        }
      }
    };

    const mark = async () => {
      if (!stillCurrent() || feedbackBusyRef.current) {
        return;
      }

      feedbackBusyRef.current = true;

      try {
        const { data, error } = await supabase.rpc(
          'livexa_mark_not_interested',
          {
            p_expected_user_id: ownerId,
            p_post_id: entry.id,
          }
        );

        if (error || data !== true) {
          throw error ?? new Error('Feedback failed');
        }

        if (!stillCurrent()) return;

        locallyHiddenRef.current.add(entry.id);

        const cursor = recommendationCursorRef.current;

        const removedIndex = cursor.items.findIndex(
          post => post.id === entry.id
        );

        const remaining = cursor.items.filter(
          post => post.id !== entry.id
        );

        let nextIndex = cursor.index;

        if (
          removedIndex >= 0 &&
          removedIndex < cursor.index
        ) {
          nextIndex--;
        }

        nextIndex = Math.max(
          0,
          Math.min(nextIndex, remaining.length - 1)
        );

        if (removedIndex >= 0) {
          pendingFeedbackScroll.current =
            remaining.length ? nextIndex : null;

          setRemoteItems(previous =>
            previous.filter(
              post => post.id !== entry.id
            )
          );

          setActiveIndex(nextIndex);

          setRemoteItem(
            remaining[nextIndex] ?? null
          );

          setMediaFailed(false);
        }

        Alert.alert(
          'Feedback saved',
          'We will recommend fewer videos like this.',
          [
            {
              text: 'Undo',
              onPress: () => { void undo(); },
            },
            {
              text: 'Done',
              style: 'cancel',
            },
          ]
        );

      } catch {
        if (stillCurrent()) {
          Alert.alert(
            'Unable to save feedback',
            'Please try again.'
          );
        }

      } finally {
        if (stillCurrent()) {
          feedbackBusyRef.current = false;
        }
      }
    };

    Alert.alert(
      'Content preferences',
      'Manage what appears in your For You feed.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Not interested',
          onPress: () => { void mark(); },
        },
      ]
    );
  };

  const feedData =
    pushPostBlocked || feedLoadState !== 'ready'
      ? []
      : remoteItems;

  const [liveRoster, setLiveRoster] = useState<{ ownerId: string; scope: string; hosts: ActiveLiveHost[] } | null>(null);
  const [liveRosterReady, setLiveRosterReady] = useState(false);
  const [liveRosterSettled, setLiveRosterSettled] = useState(false);
  const liveFeedEnabled = Boolean(liveFeedOwnerId && onOpenIntegratedLive && !pushPostTarget);
  useEffect(() => {
    setLiveRosterReady(false);
    setLiveRosterSettled(false);
    if (!liveFeedEnabled || !feedForeground || !liveFeedOwnerId) return;
    let cancelled = false;
    let busy = false;
    const refresh = async () => {
      if (busy) return;
      busy = true;
      try {
        const result = await getIntegratedLiveHosts(feedMode);
        if (cancelled || result.ownerId !== liveFeedOwnerId) return;
        const unique = new Map<string, ActiveLiveHost>();
        for (const host of result.hosts) {
          if (!unique.has(host.roomId)) unique.set(host.roomId, host);
        }
        setLiveRoster(previous => {
          const ranked = Array.from(unique.values()).slice(0, 10);
          if (previous?.ownerId !== result.ownerId || previous.scope !== feedMode) {
            return { ownerId: result.ownerId, scope: feedMode, hosts: ranked };
          }
          const remaining = new Map(ranked.map(host => [host.roomId, host]));
          const stable = previous.hosts.flatMap(host => {
            const current = remaining.get(host.roomId);
            if (!current) return [];
            remaining.delete(host.roomId);
            return [current];
          });
          return { ownerId: result.ownerId, scope: feedMode, hosts: [...stable, ...remaining.values()] };
        });
        setLiveRosterReady(true);
        setLiveRosterSettled(true);
      } catch {
        if (!cancelled) { setLiveRoster(null); setLiveRosterReady(false); setLiveRosterSettled(true); }
      } finally {
        busy = false;
      }
    };
    const startupTimer = setTimeout(refresh, returnLiveAnchor.current ? 0 : 2500);
    const timer = setInterval(refresh, 15000);
    return () => { cancelled = true; clearTimeout(startupTimer); clearInterval(timer); };
  }, [liveFeedEnabled, liveFeedOwnerId, feedMode, feedForeground, feedReloadKey]);

  // Keep video records separate from LIVE pages, including signed media refresh.
  const mixedPages = useMemo(() => {
    const hosts = liveFeedEnabled && liveRoster && liveRoster.ownerId === liveFeedOwnerId && liveRoster.scope === feedMode
      && (feedLoadState === 'ready' || feedLoadState === 'empty')
      ? liveRoster.hosts : [];
    return buildMixedFeed(feedData, hosts);
  }, [feedData, liveFeedEnabled, liveRoster, liveFeedOwnerId, feedMode, feedLoadState]);
  const livePage = mixedPages.find(p => p.kind === 'live' && p.key === selectedLiveKey)
    ?? (feedData.length === 0 ? mixedPages.find(p => p.kind === 'live') : undefined);
  const activeLive = livePage?.kind === 'live' ? livePage : null;
  const activePageKey = activeLive?.key ?? (feedData[activeIndex] ? 'video:' + feedData[activeIndex].id : null);
  const pageStructure = JSON.stringify(mixedPages.map(p => p.key));
  const previousStructure = useRef<string | null>(null);
  const previousPageKey = useRef<string | null>(null);
  const latestPageKey = useRef(activePageKey);
  latestPageKey.current = activePageKey;
  useLayoutEffect(() => {
    const previous = mixedPagesRef.current;
    mixedPagesRef.current = mixedPages;
    if (previousStructure.current !== pageStructure) {
      const target = latestPageKey.current;
      const oldIndex = previous.findIndex(p => p.key === previousPageKey.current);
      const nextIndex = mixedPages.findIndex(p => p.key === target);
      if (oldIndex >= 0 && nextIndex >= 0 && oldIndex !== nextIndex) {
        recommendationListRef.current?.scrollToOffset({ offset: nextIndex * pageHeight, animated: false });
      }
      previousStructure.current = pageStructure;
    }
    previousPageKey.current = activePageKey;
  }, [mixedPages, pageStructure, activePageKey, pageHeight]);
  useEffect(() => {
    if (selectedLiveKey && !mixedPages.some(p => p.key === selectedLiveKey)) {
      setSelectedLiveKey(null);
      setVisibleLiveKey(null);
    }
  }, [mixedPages, selectedLiveKey]);

  // ILD11: restore by stable room key, or nearest surviving page.
  useLayoutEffect(() => {
    const anchor = returnLiveAnchor.current;
    if (suspended || !liveRosterSettled || !anchor) return;
    if (!mixedPages.length) { returnLiveAnchor.current = null; return; }
    const exact = mixedPages.findIndex(page => page.key === anchor.key);
    const index = exact >= 0 ? exact : Math.min(anchor.index, mixedPages.length - 1);
    const page = mixedPages[index];
    const frame = requestAnimationFrame(() => {
      if (suspendedRef.current || !recommendationListRef.current) return;
      recommendationListRef.current.scrollToOffset({ offset: index * pageHeight, animated: false });
      if (page.kind === 'live') {
        setSelectedLiveKey(page.key);
        setVisibleLiveKey(page.key);
      } else {
        setSelectedLiveKey(null);
        setVisibleLiveKey(null);
        setActiveIndex(page.videoIndex);
        setMediaFailed(false);
      }
      returnLiveAnchor.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [suspended, liveRosterSettled, mixedPages, pageHeight]);

  const smartPlayer = useSmartFeedPlayers(
    feedData,
    activeIndex,
    feedForeground && !demoAdVisible && !pushPostBlocked && !activeLive,
    liveFeedOwnerId
  );
  useEffect(() => {
    if (
      paginationReady &&
      feedForeground &&
      !demoAdVisible &&
      !pushPostTarget &&
      feedLoadState === 'ready' &&
      remoteItems.length > 0 &&
      remoteItems.length - activeIndex <= 4
    ) {
      pageLoaderRef.current?.();
    }
  }, [
    paginationReady,
    feedForeground,
    demoAdVisible,
    pushPostTarget,
    feedLoadState,
    remoteItems.length,
    activeIndex,
  ]);

  const feedViewabilityConfig = useRef({ itemVisiblePercentThreshold: 75 }).current;
  const onFeedViewableItemsChanged = useRef(
    (info: { viewableItems: Array<{ item: MixedFeedPage; index: number | null; isViewable?: boolean | null }> }) => {
      if (suspendedRef.current || returnLiveAnchor.current) return;
      const visible = info.viewableItems.find(token => token.isViewable && token.index !== null);
      const page = visible && mixedPagesRef.current.find(p => p.key === visible.item.key);
      if (!page) { setVisibleLiveKey(null); return; }
      if (page.kind === 'live') {
        setSelectedLiveKey(page.key);
        setVisibleLiveKey(page.key);
      } else {
        setSelectedLiveKey(null);
        setVisibleLiveKey(null);
        setActiveIndex(page.videoIndex);
        setMediaFailed(false);
      }
    },
  ).current;

  useEffect(() => {
    const selectedItem = feedData[activeIndex];
    if (selectedItem) {
      setRemoteItem((current) => current?.id === selectedItem.id ? current : selectedItem);
    }
  }, [activeIndex, remoteItems]);

  // LIVEXA_FEED_SIGNED_REFRESH_V2_PAGINATION
  const signedFeedIds = remoteItems.map(entry => entry.id).join(',');

  const signedFeedIdsRef = useRef('');

  useEffect(() => {
    signedFeedIdsRef.current = signedFeedIds;
  }, [signedFeedIds]);

  useEffect(() => {
    let cancelled = false;
    let busy = false;

    const refreshSignedMedia = async () => {
      if (
        cancelled ||
        busy ||
        AppState.currentState !== 'active'
      ) {
        return;
      }

      const requestedIds = signedFeedIdsRef.current
        .split(',')
        .filter(Boolean);

      if (!requestedIds.length) return;

      const requested = new Set(requestedIds);

      busy = true;

      try {
        const { data: auth } =
          await supabase.auth.getUser();

        const ownerId = auth.user?.id;

        if (!ownerId || cancelled) return;

        const lookup = (ids: string[]) =>
          supabase
            .from('posts')
            .select('id,video_url,thumbnail_url,video_object_path,thumbnail_object_path')
            .eq('visibility', 'account')
            .in('id', ids);

        type Rows = NonNullable<
          Awaited<ReturnType<typeof lookup>>['data']
        >;

        const rows: Rows = [];

        for (
          let index = 0;
          index < requestedIds.length;
          index += 60
        ) {
          if (cancelled) return;

          const { data, error } = await lookup(
            requestedIds.slice(index, index + 60)
          );

          if (error) throw error;

          rows.push(...(data ?? []));
        }

        const resolved = await resolveVideoPosts(rows);

        const { data: currentAuth } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          currentAuth.user?.id !== ownerId
        ) {
          return;
        }

        const media = new Map(
          resolved.map(post => [post.id, post])
        );

        const updateMedia = (
          entry: FeedItem
        ): FeedItem => {
          // Newly appended videos belong to a later batch.
          if (!requested.has(entry.id)) {
            return entry;
          }

          const post = media.get(entry.id);

          return {
            ...entry,
            video: post?.video_url ?? '',
            thumbnail: post?.thumbnail_url ?? undefined,
          };
        };

        const allowed = (entry: FeedItem) =>
          !requested.has(entry.id) ||
          Boolean(media.get(entry.id)?.video_url);

        const allowedCount =
          signedFeedIdsRef.current
            .split(',')
            .filter(id =>
              !!id &&
              (
                !requested.has(id) ||
                Boolean(media.get(id)?.video_url)
              )
            ).length;

        setRemoteItems(previous =>
          previous.filter(allowed).map(updateMedia)
        );

        setActiveIndex(previous =>
          Math.max(
            0,
            Math.min(previous, allowedCount - 1)
          )
        );

        setRemoteItem(previous =>
          previous && allowed(previous)
            ? updateMedia(previous)
            : null
        );

      } catch {
        // Existing signed URLs retain their original expiry.
      } finally {
        busy = false;
      }
    };

    const timer = setInterval(
      refreshSignedMedia,
      180000
    );

    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state === 'active') {
          void refreshSignedMedia();
        }
      }
    );

    return () => {
      cancelled = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [pushPostTarget, feedReloadKey]);















  useEffect(() => {







    if (!item?.id) return;







    setMediaFailed(false);







    setCommentOpen(false);







    setCommentText('');







    if (item.id.startsWith('demo-')) return;

    loadActivePostState(item.id, item.userId);







    handleView();







  }, [item.id]);















  // Keep the native VideoView completely static. During the gesture we animate



  // a normal React-Native image preview of the destination post over it. Once



  // the preview reaches the screen edge, we switch the single video player.



  // This gives us a real finger-following page transition without transforming



  // the Android native video surface (which previously caused black screens).



  const swipePreviewY = useRef(new Animated.Value(0)).current;



  const swipePreviewOpacity = useRef(new Animated.Value(0)).current;



  const [swipeTargetIndex, setSwipeTargetIndex] = useState(activeIndex);



  const swipeDirection = useRef<1 | -1>(1);



  const swipePreviewVisible = useRef(false);







  const panResponder = useMemo(() =>



    PanResponder.create({



      onMoveShouldSetPanResponder: (_event, gesture) =>



        remoteItems.length > 1 &&



        Math.abs(gesture.dy) > 7 &&



        Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.08,
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        remoteItems.length > 1 &&
        Math.abs(gesture.dy) > 7 &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.08,







      onPanResponderGrant: () => {
        console.log('SWIPE_DEBUG: GRANT');



        swipePreviewVisible.current = false;



        setSwipeTargetIndex(activeIndex);



        swipePreviewY.stopAnimation();



        swipePreviewOpacity.stopAnimation();



        swipePreviewY.setValue(0);



        swipePreviewOpacity.setValue(0);



      },







      onPanResponderMove: (_event, gesture) => {



        if (remoteItems.length < 2) return;







        const direction: 1 | -1 = gesture.dy < 0 ? 1 : -1;



        const candidateIndex = Math.max(



          0,



          Math.min(remoteItems.length - 1, activeIndex + direction)



        );







        if (candidateIndex === activeIndex) {



          swipePreviewVisible.current = false;



          swipePreviewOpacity.setValue(0);



          swipePreviewY.setValue(0);



          return;



        }







        swipeDirection.current = direction;



        setSwipeTargetIndex(candidateIndex);



        swipePreviewVisible.current = true;



        swipePreviewOpacity.setValue(1);







        // Destination starts one full screen away and follows the finger.



        const raw = gesture.dy;



        const destinationY = direction === 1 ? height + raw : -height + raw;



        const clamped = direction === 1



          ? Math.max(0, Math.min(height, destinationY))



          : Math.min(0, Math.max(-height, destinationY));







        swipePreviewY.setValue(clamped);



      },







      onPanResponderRelease: (_event, gesture) => {
        console.log('SWIPE_DEBUG: RELEASE', gesture.dy, gesture.vy);



        if (remoteItems.length < 2) {



          swipePreviewVisible.current = false;



          Animated.parallel([



            Animated.spring(swipePreviewY, { toValue: 0, useNativeDriver: true, tension: 120, friction: 16 }),



            Animated.timing(swipePreviewOpacity, { toValue: 0, duration: 140, useNativeDriver: true }),



          ]).start();



          return;



        }







        const direction: 1 | -1 = gesture.dy < 0 ? 1 : -1;



        const nextIndex = Math.max(



          0,



          Math.min(remoteItems.length - 1, activeIndex + direction)



        );



        const distance = Math.abs(gesture.dy);



        const velocity = Math.abs(gesture.vy);



        const threshold = Math.max(35, height * 0.08);



        const shouldMove =



          nextIndex !== activeIndex &&



          (distance >= threshold || velocity >= 0.7);







        if (!shouldMove) {



          swipePreviewVisible.current = false;



          Animated.parallel([



            Animated.spring(swipePreviewY, { toValue: 0, useNativeDriver: true, tension: 120, friction: 16 }),



            Animated.timing(swipePreviewOpacity, { toValue: 0, duration: 140, useNativeDriver: true }),



          ]).start();



          return;



        }







        swipeDirection.current = direction;



        setSwipeTargetIndex(nextIndex);



        swipePreviewVisible.current = true;



        const target = direction === 1 ? -height : height;







        Animated.spring(swipePreviewY, {

          toValue: target,

          useNativeDriver: true,

          tension: 180,

          friction: 22,

        }).start(({ finished }) => {



          if (!finished) return;







          const nextFeedItem = remoteItems[nextIndex];



          setActiveIndex(nextIndex);



          setRemoteItem(nextFeedItem);



          setMediaFailed(false);







          // Hide the preview only after the new single player is selected.



          requestAnimationFrame(() => {



            swipePreviewVisible.current = false;



            setSwipeTargetIndex(nextIndex);



            Animated.timing(swipePreviewOpacity, { toValue: 0, duration: 160, useNativeDriver: true }).start();



            swipePreviewY.setValue(0);



          });







          console.log('FOR_YOU_SMOOTH_SWIPE:', {



            from: activeIndex,



            to: nextIndex,



            postId: nextFeedItem.id,



          });



        });



      },







      onPanResponderTerminate: () => {



        swipePreviewVisible.current = false;



        Animated.parallel([



          Animated.spring(swipePreviewY, {



          toValue: 0,



          useNativeDriver: true,



          tension: 120,



          friction: 16,



          }),



          Animated.timing(swipePreviewOpacity, { toValue: 0, duration: 140, useNativeDriver: true }),



        ]).start();



      },



    }),



    [remoteItems, activeIndex, height, swipePreviewY, swipePreviewOpacity]



  );















  const compact = width < 360;















  const narrow = width < 390;















  const horizontal = Math.max(12, Math.min(20, width * 0.043));















  const topInset = Math.max(androidTopInset, topInsetProp ?? 0) + 6;















  const headerHeight = compact ? 52 : 58;















  const bottomNavReserve = compact ? 112 : 120;















  const actionSize = compact ? 30 : narrow ? 32 : 34;















  const actionGap = compact ? 10 : narrow ? 12 : Math.min(15, height * 0.017);















  if (!pushPostTarget && feedLoadState === 'loading') {
    return (
      <View style={{
        flex: 1,
        backgroundColor: '#080C10',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        {showStartupIndicator && (
          <>
            <LivexaStartupIndicator size="small" color="#65717A" />
            <Text style={{ color: '#A4AEB7', marginTop: 10, fontSize: 13 }}>Loading videos...</Text>
          </>
        )}
      </View>
    );
  }

  if (pushPostBlocked) {
    return (
      <View style={{
        flex: 1,
        backgroundColor: '#080C10',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
      }}>
        <Text style={{
          color: '#FFFFFF',
          fontSize: 19,
          fontWeight: '700',
          textAlign: 'center',
        }}>
          {pushPostUnavailable
            ? 'Video unavailable'
            : 'Loading video...'}
        </Text>
        <Text style={{
          color: '#9CA3AF',
          fontSize: 14,
          marginTop: 10,
          textAlign: 'center',
        }}>
          {pushPostUnavailable
            ? 'This video could not be opened. It may have been removed or is temporarily unavailable.'
            : 'Opening the original notification video.'}
        </Text>
      </View>
    );
  }

  if (mixedPages.length === 0) {
    return (
      <View style={{
        flex: 1,
        backgroundColor: '#080C10',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
      }}>
        <Ionicons
          name={
            feedLoadState === 'filtered'
              ? 'options-outline'
              : 'videocam-outline'
          }
          size={42}
          color="#19F45B"
        />

        <Text style={{
          color: '#FFFFFF',
          fontSize: 19,
          fontWeight: '800',
          textAlign: 'center',
          marginTop: 18,
        }}>
          {feedLoadState === 'loading'
            ? ''
            : feedLoadState === 'filtered'
              ? 'No matching videos'
              : feedLoadState === 'error'
                ? 'Unable to load your feed'
                : followingMode ? 'No following videos yet' : 'No videos available'}
        </Text>

        {feedLoadState === 'filtered' && (
          <Text style={{
            color: '#929BA9',
            textAlign: 'center',
            marginTop: 10,
            lineHeight: 20,
          }}>
            Your keyword filters excluded the available
            videos in this feed. You can update your filters
            in Settings and privacy.
          </Text>
        )}

        {feedLoadState !== 'loading' && (
          <Pressable
            onPress={() => setFeedReloadKey(value => value + 1)}
            style={{
              paddingHorizontal: 24,
              paddingVertical: 13,
              borderRadius: 14,
              backgroundColor: '#19F45B',
              marginTop: 22,
            }}
          >
            <Text style={{
              color: '#031008',
              fontWeight: '800',
            }}>
              Refresh feed
            </Text>
          </Pressable>
        )}

        {followingMode ? (
          <>
            {onDiscoverCreators && feedLoadState === 'empty' && (
              <Pressable
                onPress={onDiscoverCreators}
                style={{ padding: 18 }}
              >
                <Text style={{ color: '#19F45B', fontWeight: '700' }}>
                  Find creators
                </Text>
              </Pressable>
            )}

            {onOpenFollowingPeople && feedLoadState === 'empty' && (
              <Pressable
                onPress={onOpenFollowingPeople}
                style={{ padding: 12 }}
              >
                <Text style={{ color: '#F5F7FA' }}>
                  Following accounts
                </Text>
              </Pressable>
            )}

            {onOpenForYou && (
              <Pressable
                onPress={onOpenForYou}
                style={{ padding: 12 }}
              >
                <Text style={{ color: '#F5F7FA' }}>
                  Back to For You
                </Text>
              </Pressable>
            )}
          </>
        ) : onOpenFollowing && (
          <Pressable
            onPress={onOpenFollowing}
            style={{ padding: 18 }}
          >
            <Text style={{ color: '#F5F7FA' }}>
              Open Following
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.screen} onLayout={(event) => { const measured = event.nativeEvent.layout.height; if (measured > 0 && measured !== pageHeight) setPageHeight(measured); }}>
      {repostTarget===item.id && remoteItem && !suspended && <LivexaRepostSheet key={item.id} postId={item.id} ownerId={item.userId} onRepostChanged={setOwnRepost} onClose={()=>setRepostTarget(null)} onShare={()=>{setRepostTarget(null);void handleShare();}}/>}
      <FlatList
        ref={recommendationListRef}
        data={mixedPages}
        extraData={{ smartPlayer, activePageKey, visibleLiveKey, feedForeground, demoAdVisible, liveRosterReady }}
        keyExtractor={page => page.key}
        renderItem={({ item: page }) => page.kind === 'live' ? (
          <IntegratedLivePage
            host={page.host}
            width={width}
            height={pageHeight}
            active={feedForeground && liveRosterReady && !demoAdVisible && activeLive?.key === page.key && visibleLiveKey === page.key}
            onPress={() => {
              if (!liveFeedOwnerId || !liveRosterReady || activeLive?.key !== page.key) return;
              returnLiveAnchor.current = { key: page.key, index: Math.max(0, mixedPagesRef.current.findIndex(entry => entry.key === page.key)) };
              setLiveRosterReady(false);
              setLiveRosterSettled(false);
              setVisibleLiveKey(null);
              onOpenIntegratedLive?.({
                userId: liveFeedOwnerId,
                roomId: page.host.roomId,
                roomName: page.host.roomName,
                hostId: page.host.hostId,
              });
            }}
          />
        ) : (
          <FeedVideoPage
            item={page.video}
            player={!activeLive && page.videoIndex === activeIndex ? smartPlayer : null}
            active={feedForeground && !demoAdVisible && !activeLive && page.videoIndex === activeIndex}
            width={width}
            height={pageHeight}
            onFirstFrame={() => firstFrameCallbackRef.current?.()}
            onNotInterested={
              page.video.recommendationOwnerId
                ? () => openRecommendationFeedback(page.video)
                : undefined
            }

            onDoubleTapLike={() => {
              if (!liked) void handleLike();
            }}
          />
        )}
        pagingEnabled
        decelerationRate="fast"
        disableIntervalMomentum
        showsVerticalScrollIndicator={false}
        bounces={false}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        getItemLayout={(_, index) => ({
          length: pageHeight,
          offset: pageHeight * index,
          index,
        })}
        onViewableItemsChanged={onFeedViewableItemsChanged}
        viewabilityConfig={feedViewabilityConfig}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.videoShade} pointerEvents="none" />















      <View style={styles.topShade} pointerEvents="none" />















      <View style={styles.bottomShade} pointerEvents="none" />















      <View style={[styles.topBar, { top: topInset, height: headerHeight, paddingHorizontal: horizontal }]}>















        <View style={styles.brandWrap}>















          <Text style={[styles.brandLive, compact && styles.brandCompact]}>LIVE</Text>















          <Text style={[styles.brandSocial, compact && styles.brandCompact]}>XA</Text>















        </View>















        <View style={[styles.feedTabs, compact && styles.feedTabsCompact]}>















          <Pressable style={styles.tabWrap} onPress={onOpenFollowing}>















            <Text style={followingMode ? styles.activeTab : styles.inactiveTab}>Following</Text>
            {followingMode && <View style={styles.activeUnderline} />}















          </Pressable>















          <Pressable style={styles.tabWrap} onPress={onOpenForYou}>
            <Text style={followingMode ? styles.inactiveTab : styles.activeTab}>For You</Text>















            {!followingMode && <View style={styles.activeUnderline} />}















          </Pressable>















        </View>















        <View style={styles.topActions}>















          <Pressable style={styles.topIconButton} onPress={onSearch}>















            <Ionicons name="search-outline" size={compact ? 21 : 24} color="#FFF" />















          </Pressable>















          <Pressable style={styles.topIconButton} onPress={onNotifications}>















            <Ionicons name="notifications-outline" size={compact ? 21 : 24} color="#FFF" />















          </Pressable>































        </View>















      </View>















      <View style={[styles.liveContext, { left: horizontal, top: topInset + headerHeight + 9 }]}>















        <Pressable style={styles.liveBadge} onPress={onOpenLive} accessibilityRole="button" accessibilityLabel="Browse live hosts">















          {hasVerifiedLiveHost ? (
  <Animated.View
    style={[
      styles.liveDot,
      {
        backgroundColor: '#FF304F',
        opacity: liveDotOpacity,
      },
    ]}
  />
) : (
  <View style={styles.liveDot} />
)}















          <Text style={styles.liveText}>LIVE</Text>















        </Pressable>















{!activeLive && (
        <View style={styles.viewerPill}>















          <Ionicons name="eye-outline" size={13} color="#FFF" />















          <Text style={styles.viewerText}>{item.viewers}</Text>















        </View>
        )}















      </View>















      {!activeLive && __DEV__ && WATCH_EARN_DIAGNOSTIC_ENABLED && (
        <>
          <Pressable
            onPress={() => setDemoAdVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Watch and Earn Demo Ad"
            style={{
              position: "absolute",
              top: 105,
              right: 15,
              zIndex: 30,
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "#17140D",
              borderColor: "#D9B354",
              borderWidth: 1.3,
              borderRadius: 25,
              paddingHorizontal: 6,
              paddingVertical: 4,
              gap: 5,
              elevation: 5,
            }}
          >
            <View style={{
              width: 21,
              height: 21,
              borderRadius: 11,
              backgroundColor: "#F2CD70",
              alignItems: "center",
              justifyContent: "center",
            }}>
              <Text style={{
                color: "#211808",
                fontSize: 11,
                fontWeight: "900",
              }}>
                {"\u25B6"}
              </Text>
            </View>

            <View>
              <Text style={{
                color: "#FFE3A0",
                fontSize: 10,
                fontWeight: "900",
              }}>
                Watch & Earn
              </Text>

              <Text style={{
                color: "#BBA477",
                fontSize: 7,
                fontWeight: "700",
                marginTop: 1,
              }}>
                DEMO AD
              </Text>
            </View>
          </Pressable>

          {demoAdVisible && (
            <RewardedAdPlayer
              visible={demoAdVisible}
              onClose={() => setDemoAdVisible(false)}
            />
          )}
        </>
      )}

      {!activeLive && (<>
      <View style={[styles.rightActions, { right: Math.max(9, width * 0.026), bottom: bottomNavReserve, gap: actionGap }]}>















        <Pressable style={styles.profileAction} onPress={handleFollow} disabled={followActionBusy} accessibilityState={{ busy: followActionBusy, disabled: followActionBusy }}>















          <Pressable onPress={() => { if (item.userId) onOpenProfile?.(item.userId); }}>
          <View style={styles.avatarRing}>















            <Image source={{ uri: item.avatar }} style={styles.avatar} />















          </View>
          </Pressable>
        </Pressable>















          <View style={[styles.followBadge, (followed || followRequested) && styles.followedBadge]}>















            <Text style={styles.followPlus} textBreakStrategy="simple">{followActionBusy ? '\u2026' : followed ? '\u2713' : followRequested ? '\u2026' : '+'}</Text>















          </View>






























        <Pressable style={styles.action} onPress={handleLike}>















            <Ionicons name={liked ? 'heart' : 'heart-outline'} size={actionSize} color={liked ? '#FF3B67' : '#FFF'} />















            <Text style={styles.count}>{likeCount === null ? item.likes : formatLikeCount(likeCount)}</Text>















        </Pressable>















        <Pressable style={styles.action} onPress={openComments}>















          <Ionicons name="chatbubble-outline" size={actionSize - 2} color="#FFF" />















          <Text style={styles.count}>{commentCount === null ? item.comments : formatCount(commentCount)}</Text>















        </Pressable>















        <Pressable style={styles.action} disabled={!savedVideo || savedVideo.id!==item.id} onPress={toggleFeedFavorite} accessibilityLabel="Favorite video">
          <Ionicons name={savedVideo?.id===item.id && savedVideo.favorite ? 'bookmark' : 'bookmark-outline'} size={actionSize} color={savedVideo?.id===item.id && savedVideo.favorite ? '#19F45B' : '#FFFFFF'}/>
          <Text style={styles.count}>{savedVideo?.id===item.id ? formatCount(savedVideo.count) : ''}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={()=>{if(remoteItem && !item.id.startsWith('demo-'))setRepostTarget(item.id);}}>















          <Ionicons name="arrow-redo-outline" size={actionSize} color="#FFF" />















          <Text style={styles.count}>{shareCount === null ? item.shares : formatCount(shareCount)}</Text>















        </Pressable>































        <View style={styles.musicDisc}>















          <Ionicons name="musical-notes" size={compact ? 17 : 19} color="#FFF" />















        </View>















      </View>















      <View style={[styles.bottomInfo, { left: horizontal, right: Math.max(82, width * 0.20), bottom: compact ? 18 : 22 }]}>















        {ownReposted && <LivexaOwnRepostLabel avatar={ownRepost?.avatar ?? null}/>}
        {!ownReposted && item.reposter && !followingMode && (
          <Pressable accessibilityRole="button" onPress={(event)=>{event.stopPropagation(); onOpenProfile?.(item.reposter!.reposter_id);}} style={{flexDirection:'row',alignItems:'center',gap:6,marginBottom:6,alignSelf:'flex-start',maxWidth:'90%'}}>
            {item.reposter.reposter_avatar_url ? <Image source={{uri:item.reposter.reposter_avatar_url}} style={{width:24,height:24,borderRadius:12}}/> : <View style={{width:24,height:24,borderRadius:12,backgroundColor:'#444',alignItems:'center',justifyContent:'center'}}><Ionicons name="person" size={14} color="#fff"/></View>}
            <Text numberOfLines={1} style={{color:'#fff',fontSize:12,fontWeight:'600',flexShrink:1}}>{item.reposter.reposter_username ? '@'+item.reposter.reposter_username.replace(/^@/,'') : item.reposter.reposter_display_name} reposted</Text>
          </Pressable>
        )}
        <View style={styles.creatorRow}>















          <Text
            numberOfLines={1}
            style={styles.creator}
            accessibilityRole="button"
            onPress={(event) => {
              event.stopPropagation();
              if (item.userId) onOpenProfile?.(item.userId);
            }}
          >{item.username}</Text>















          <View style={styles.verifiedBadge}><Ionicons name="checkmark" size={10} color="#031008" /></View>















        </View>















        <LivexaMentionText
  kind="video"
  sourceId={item.id}
  text={Array.from(item.caption || '').slice(0, 220).join('')}
  style={styles.caption}
  numberOfLines={2}
  onOpenProfile={onOpenProfile}
/>
<LivexaTaggedPeople
  kind="video"
  sourceId={item.id}
  onOpenProfile={onOpenProfile}
/>















        <Text numberOfLines={1} textBreakStrategy="simple" style={styles.hashtags}>{Array.from(item.hashtags || '').slice(0, 220).join('')}</Text>















        <View style={styles.soundRow}>















          <Ionicons name="musical-notes" size={15} color="#FFF" />















          <Text numberOfLines={1} textBreakStrategy="simple" style={styles.soundText}>{Array.from(item.sound || '').slice(0, 120).join('')}</Text>















        </View>















      </View>















      </>)}
<RNModal















        visible={commentOpen && !activeLive}















        transparent















        animationType="slide"















        onRequestClose={() => setCommentOpen(false)}















      >















        <KeyboardAvoidingView















          style={styles.commentModalRoot}















          behavior="padding"















        >















          <Pressable















            style={styles.commentBackdrop}















            onPress={() => setCommentOpen(false)}















          />















          <View style={styles.commentSheet}>















            <View style={styles.commentHeader}>















              <Text style={styles.commentTitle}>















                Comments {commentCount === null ? '' : `(${commentCount})`}















              </Text>















              <Pressable onPress={() => setCommentOpen(false)}>















                <Ionicons name="close" size={24} color="#FFF" />















              </Pressable>















            </View>















            <FlatList















              data={commentRows}















              keyExtractor={(row) => row.id}















              style={styles.commentList}















              contentContainerStyle={styles.commentListContent}















              ListEmptyComponent={















                <View style={styles.emptyComments}>















                  <Ionicons name="chatbubble-ellipses-outline" size={34} color="rgba(255,255,255,0.35)" />















                  <Text style={styles.emptyCommentsText}>















                    {commentLoading ? 'Loading comments...' : 'Be the first to comment'}















                  </Text>















                </View>















              }















              renderItem={({ item: row }) => {















                const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;















                return (















                  <View style={styles.commentRow}>















                    <Pressable onPress={() => { if (row.user_id) onOpenProfile?.(row.user_id); }}>
                    <Image















                      source={{















                        uri:















                          profile?.avatar_url ||















                          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80',















                      }}















                      style={styles.commentAvatar}















                    />
                    </Pressable>















                    <View style={styles.commentBody}>















                      <Text style={styles.commentUser}>















                        {profile?.display_name || profile?.username || 'LIVEXA User'}















                      </Text>















                      <LivexaMentionText
  kind="comment"
  sourceId={row.id}
  text={row.comment_text}
  style={styles.commentText}
  onOpenProfile={onOpenProfile}
/>















                    </View>















                  </View>















                );















              }}















            />















            <LivexaMentionSuggestions
              value={commentText}
              onChangeText={setCommentText}
              enabled={commentOpen}
            />
            <View style={styles.commentComposer}>















              <TextInput















                value={commentText}















                onChangeText={setCommentText}















                placeholder="Add a comment..."















                placeholderTextColor="rgba(255,255,255,0.45)"















                style={styles.commentInput}















                multiline















                maxLength={500}















              />















              <Pressable















                style={[















                  styles.commentSend,















                  !commentText.trim() && styles.commentSendDisabled,















                ]}















                onPress={submitComment}















                disabled={!commentText.trim()}















              >















                <Ionicons name="send" size={18} color="#031008" />















              </Pressable>















            </View>















          </View>















        </KeyboardAvoidingView>















      </RNModal>















    </View>















  );















}















const styles = StyleSheet.create({















  screen: { flex: 1, minHeight: 0, backgroundColor: '#03070B', overflow: 'hidden' },















  video: { position: 'absolute',
top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#080C10' },



  swipePreview: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', zIndex: 3 },



  swipeTransitionVeil: { ...StyleSheet.absoluteFill, zIndex: 2, backgroundColor: '#03070B' },















  fakeMedia: { ...StyleSheet.absoluteFill, backgroundColor: '#17211F', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },















  fakeGlowA: { position: 'absolute', width: 340, height: 520, borderRadius: 260, backgroundColor: 'rgba(25,244,91,0.14)', top: -100, left: -120, transform: [{ rotate: '-18deg' }] },















  fakeGlowB: { position: 'absolute', width: 280, height: 480, borderRadius: 240, backgroundColor: 'rgba(94,71,40,0.48)', bottom: -90, right: -100, transform: [{ rotate: '20deg' }] },















  fakePortrait: { width: 235, height: 370, borderRadius: 118, marginTop: 80, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4C3A31', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },















  fakeHair: { position: 'absolute', width: 218, height: 315, borderRadius: 110, backgroundColor: '#171313', top: 20 },















  fakeFace: { width: 122, height: 164, borderRadius: 62, backgroundColor: '#C88F6F', marginTop: -20, alignItems: 'center', paddingTop: 62 },















  fakeEyeRow: { flexDirection: 'row', gap: 31 },















  fakeEye: { width: 9, height: 5, borderRadius: 5, backgroundColor: '#271D1A' },















  fakeSmile: { marginTop: 32, width: 30, height: 11, borderBottomWidth: 2, borderBottomColor: '#6D332E', borderRadius: 20 },















  fakeMediaLabel: { position: 'absolute', left: 18, bottom: 150, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(3,8,5,0.62)', borderWidth: 1, borderColor: 'rgba(25,244,91,0.35)' },















  fakeMediaLabelText: { color: '#FFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },















  videoShade: { display: 'none' },















  topShade: { display: 'none' },















  bottomShade: { display: 'none' },















  topBar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 20 },















  brandWrap: { flexDirection: 'row', alignItems: 'center', minWidth: 90 },















  brandLive: { color: '#FFF', fontSize: 21, fontWeight: '900', letterSpacing: -0.9 },















  brandSocial: { color: '#19F45B', fontSize: 21, fontWeight: '900', letterSpacing: -0.9 },















  brandCompact: { fontSize: 18 },















  feedTabs: { position: 'absolute', left: '50%', transform: [{ translateX: -52 }], flexDirection: 'row', alignItems: 'center', gap: 17 },















  feedTabsCompact: { transform: [{ translateX: -45 }], gap: 13 },















  tabWrap: { height: 48, alignItems: 'center', justifyContent: 'center' },















  inactiveTab: { color: 'rgba(255,255,255,0.76)', fontSize: 14, fontWeight: '600' },















  activeTab: { color: '#FFF', fontSize: 14, fontWeight: '900' },















  activeUnderline: { position: 'absolute', bottom: 3, width: 32, height: 3, borderRadius: 3, backgroundColor: '#19F45B' },















  topActions: { minWidth: 96, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 1 },















  topIconButton: { width: 30, height: 40, alignItems: 'center', justifyContent: 'center' },















  crownButton: { width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(8,12,14,0.66)', borderWidth: 1, borderColor: 'rgba(255,216,90,0.25)', alignItems: 'center', justifyContent: 'center' },















  liveContext: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 7, zIndex: 12 },















  liveBadge: { height: 27, paddingHorizontal: 9, borderRadius: 9, backgroundColor: '#16E951', flexDirection: 'row', alignItems: 'center', gap: 5 },















  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFF' },















  liveText: { color: '#031008', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },















  viewerPill: { height: 27, paddingHorizontal: 9, borderRadius: 9, backgroundColor: 'rgba(5,8,10,0.58)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', flexDirection: 'row', alignItems: 'center', gap: 4 },















  viewerText: { color: '#FFF', fontSize: 10, fontWeight: '800' },















  rightActions: { position: 'absolute', alignItems: 'center', zIndex: 20 },















  profileAction: { width: 50, height: 57, alignItems: 'center', justifyContent: 'center' },















  avatarRing: { width: 48, height: 48, borderRadius: 24, padding: 2, backgroundColor: '#FFF' },















  avatar: { width: '100%', height: '100%', borderRadius: 21, backgroundColor: '#39434A' },















  followBadge: { position: 'absolute', bottom: -1, width: 21, height: 21, borderRadius: 11, backgroundColor: '#19F45B', borderWidth: 2, borderColor: '#07100B', alignItems: 'center', justifyContent: 'center' },















  followedBadge: { backgroundColor: '#FFF' },















  followPlus: { color: '#031008', fontSize: 15, fontWeight: '900', lineHeight: 17 },















  action: { minWidth: 48, alignItems: 'center', justifyContent: 'center' },















  count: { marginTop: 3, color: '#FFF', fontSize: 11, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.65)', textShadowRadius: 4 },















  musicDisc: { marginTop: 2, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(8,10,12,0.66)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.20)', alignItems: 'center', justifyContent: 'center' },















  bottomInfo: { position: 'absolute', zIndex: 20 },















  creatorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },















  creator: { color: '#FFF', fontSize: 16, fontWeight: '900' },















  verifiedBadge: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#19F45B', alignItems: 'center', justifyContent: 'center' },















  caption: { color: '#FFF', fontSize: 14, fontWeight: '600', lineHeight: 19 },















  hashtags: { color: '#FFF', fontSize: 13, fontWeight: '700', marginTop: 2 },















  soundRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7, gap: 6 },















  soundText: { color: '#FFF', fontSize: 12, fontWeight: '600', flexShrink: 1 },















  commentModalRoot: { flex: 1, justifyContent: 'flex-end' },















  commentBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.58)' },















  commentSheet: {
    position: 'relative',















    height: '64%',















    backgroundColor: '#08100C',















    borderTopLeftRadius: 24,















    borderTopRightRadius: 24,















    borderTopWidth: 1,















    borderColor: 'rgba(25,244,91,0.20)',















    paddingTop: 14,















    paddingHorizontal: 16,















  },















  commentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },















  commentTitle: { color: '#FFF', fontSize: 17, fontWeight: '900' },















  commentList: { flex: 1 },















  commentListContent: { paddingBottom: 86 },















  emptyComments: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 90, gap: 8 },















  emptyCommentsText: { color: 'rgba(255,255,255,0.55)', fontSize: 13, fontWeight: '600' },















  commentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9 },















  commentAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1A2420' },















  commentBody: { flex: 1, paddingTop: 1 },















  commentUser: { color: 'rgba(255,255,255,0.62)', fontSize: 11, fontWeight: '800', marginBottom: 2 },















  commentText: { color: '#FFF', fontSize: 14, lineHeight: 19 },















  commentComposer: {
    marginBottom: 24,
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Platform.OS === 'android' ? 8 : 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 22 : 18,
    backgroundColor: '#08100C',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    zIndex: 10,
  },

  commentInput: {















    flex: 1,















    minHeight: 42,















    maxHeight: 100,















    borderRadius: 18,















    paddingHorizontal: 14,















    paddingVertical: 11,















    color: '#FFF',















    backgroundColor: 'rgba(255,255,255,0.08)',















    borderWidth: 1,















    borderColor: 'rgba(255,255,255,0.10)',















    fontSize: 14,















  },















  commentSend: {















    width: 42,















    height: 42,















    borderRadius: 22,















    backgroundColor: '#19F45B',















    alignItems: 'center',















    justifyContent: 'center',















  },















  commentSendDisabled: { opacity: 0.45 },















});
