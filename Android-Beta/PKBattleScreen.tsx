import { LivexaGiftBoundaryView } from './components/LivexaGiftBannerGeometry';
import { createRTG01Refresh } from './components/RTG01Refresh';
import {PU07HostGlove} from './components/LivexaPKGlove';
import LivexaLiveGoalHeader from './components/LivexaLiveGoalHeader';
import LiveAudienceControls from './components/LiveAudienceControls';
// PK_SESSION_CAMERA_MODE_V1
import { getHostCameraMode, setHostCameraMode } from './components/HostCameraModeSession';
import { useHostLiveCommentDisplay } from './components/LivexaLiveSettingsEngine';
import GifterLevelUpCelebration, {
  type GifterLevelUpEvent,
} from './components/GifterLevelUpCelebration';
import { createPKGiftNotificationChannel } from './components/PKGiftNotificationChannel';
import SoloPremiumEntrance from './components/SoloPremiumEntrance';
import type { VerifiedGiftComment } from './components/SoloLiveGiftReceiver';
import { useLivexaGiftBannerPool } from './components/LivexaGiftBannerRail';
import type { PremiumEntranceEvent } from './components/SoloPremiumEntrance';
import { cancelActivePKMatch } from './components/PKCutService';
import PKOpponentInviteModal from './components/PKOpponentInviteModal';
import PKLiveKitRoom from './components/PKLiveKitRoom';
import { Platform as EnhancePlatform } from 'react-native';
import { LivexaEnhanceSheet } from './components/LivexaBeautyPanel';
import PKLiveVideoTile from './components/PKLiveVideoTile';
import PKOpponentGiftReceiver from './components/PKOpponentGiftReceiver';
import LiveProfileBottomSheet from './components/LiveProfileBottomSheet';
import LivexaPKMVPResult from './components/LivexaPKMVPResult';
import LivexaPKPowerupCelebration from './components/LivexaPKPowerupCelebration';
import CoinsWalletScreen from './components/CoinsWalletScreen';
import React, { useEffect, useRef, useState } from 'react';

import { Alert,

  Modal,

  View,

  ScrollView,

  Text,

  Image,

  Pressable,

  StyleSheet,

  Dimensions,

  Animated,



} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useLocalParticipant } from '@livekit/react-native';
import { getGifterLevelProgress } from './LiveSocial-GifterRankingEngine';

import { CameraView, useCameraPermissions } from 'expo-camera';



import { createLiveGiftEvent, getPkPointsForGift } from './components/LiveGiftEngine';

import CinematicGiftEventRenderer, { CinematicGiftPresentation } from './components/CinematicGiftEventRenderer-V7R3';
import { UniversalGiftOverlayHost } from './components/UniversalCinematicGiftOverlay';
import { isUniversalCinematicGift } from './components/UniversalGiftFrame';



import GiftSendEngine from './components/GiftSendEngine';
import { GIFT_PRESENTATION_CATALOG, GIFT_STUDIO_CATALOG } from './components/GiftStudioCatalog';
import SharedLiveGiftStudio from './components/SharedLiveGiftStudio';
import WorldwideHostRankingModal from './components/WorldwideHostRankingModal';
import PKSpeedChallengeTestMode from './components/PKSpeedChallengeTestMode';
import LivexaSpeedChallengeCenter from './components/LivexaSpeedChallengeCenter';
import { loadPKVerifiedState, sendVerifiedPKGift, finishVerifiedPKMatchIfDue, createPKGiftRequestId, loadPKWinStreaks, type PKVerifiedState } from './components/PKVerifiedGiftService';
import { requestPKRematch, getPendingPKInvitations, getPKLiveRoomName, type PKMatch } from './components/PKMatchService';
import PKIncomingInviteModal from './components/PKIncomingInviteModal';
import { supabase } from './supabaseClient';

const { width, height } = Dimensions.get('window');



type LiveComment = {
  userId?: string;
  id: string;
  text: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

type PKBattleScreenProps = {
  hostUserId?: string | null;
  liveRoomId?: string | null;
  liveGoalRoomId?: string | null;
  liveKitRoomName?: string | null;

  onClose?: () => void;
  onPKCutReturn?: () => void;
  onRematchRequested?: (newPendingMatchId: string) => void;
  onRematchAccepted?: (match: PKMatch) => void;

  onGuests?: () => void;
  onShareLive?: () => void;

  leftScore?: number;

  rightScore?: number;

  startedAt?: number | null;

  liveComments?: LiveComment[];
  onVerifiedGiftComment?: (gift: VerifiedGiftComment) => void;
  premiumEntranceEvent?: PremiumEntranceEvent | null;
  onPremiumEntranceComplete?: (id: string) => void;
  onSendComment?: (text: string) => void;
  liveLikes?: number;
  onLiveLike?: () => void;
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;

  gifterLifetimeCoins?: number;
};







const PK_GIFTER_BADGE_IMAGES = [
  require('./assets/GifterBadges/gifter_lv_01.png'),
  require('./assets/GifterBadges/gifter_lv_02.png'),
  require('./assets/GifterBadges/gifter_lv_03.png'),
  require('./assets/GifterBadges/gifter_lv_04.png'),
  require('./assets/GifterBadges/gifter_lv_05.png'),
  require('./assets/GifterBadges/gifter_lv_06.png'),
  require('./assets/GifterBadges/gifter_lv_07.png'),
  require('./assets/GifterBadges/gifter_lv_08.png'),
  require('./assets/GifterBadges/gifter_lv_09.png'),
  require('./assets/GifterBadges/gifter_lv_10.png'),
  require('./assets/GifterBadges/gifter_lv_11.png'),
  require('./assets/GifterBadges/gifter_lv_12.png'),
  require('./assets/GifterBadges/gifter_lv_13.png'),
  require('./assets/GifterBadges/gifter_lv_14.png'),
  require('./assets/GifterBadges/gifter_lv_15.png'),
  require('./assets/GifterBadges/gifter_lv_16.png'),
  require('./assets/GifterBadges/gifter_lv_17.png'),
  require('./assets/GifterBadges/gifter_lv_18.png'),
  require('./assets/GifterBadges/gifter_lv_19.png'),
  require('./assets/GifterBadges/gifter_lv_20.png'),
  require('./assets/GifterBadges/gifter_lv_21.png'),
  require('./assets/GifterBadges/gifter_lv_22.png'),
  require('./assets/GifterBadges/gifter_lv_23.png'),
  require('./assets/GifterBadges/gifter_lv_24.png'),
  require('./assets/GifterBadges/gifter_lv_25.png'),
  require('./assets/GifterBadges/gifter_lv_26.png'),
  require('./assets/GifterBadges/gifter_lv_27.png'),
  require('./assets/GifterBadges/gifter_lv_28.png'),
  require('./assets/GifterBadges/gifter_lv_29.png'),
  require('./assets/GifterBadges/gifter_lv_30.png'),
  require('./assets/GifterBadges/gifter_lv_31.png'),
  require('./assets/GifterBadges/gifter_lv_32.png'),
  require('./assets/GifterBadges/gifter_lv_33.png'),
  require('./assets/GifterBadges/gifter_lv_34.png'),
  require('./assets/GifterBadges/gifter_lv_35.png'),
  require('./assets/GifterBadges/gifter_lv_36.png'),
  require('./assets/GifterBadges/gifter_lv_37.png'),
  require('./assets/GifterBadges/gifter_lv_38.png'),
  require('./assets/GifterBadges/gifter_lv_39.png'),
  require('./assets/GifterBadges/gifter_lv_40.png'),
  require('./assets/GifterBadges/gifter_lv_41.png'),
  require('./assets/GifterBadges/gifter_lv_42.png'),
  require('./assets/GifterBadges/gifter_lv_43.png'),
  require('./assets/GifterBadges/gifter_lv_44.png'),
  require('./assets/GifterBadges/gifter_lv_45.png'),
  require('./assets/GifterBadges/gifter_lv_46.png'),
  require('./assets/GifterBadges/gifter_lv_47.png'),
  require('./assets/GifterBadges/gifter_lv_48.png'),
  require('./assets/GifterBadges/gifter_lv_49.png'),
  require('./assets/GifterBadges/gifter_lv_50.png'),
];

function PKPrivateSelfMic({ userId }: { userId: string }) {
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  if (localParticipant.identity !== userId || !localParticipant.permissions?.canPublish) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isMicrophoneEnabled ? 'Mute my microphone' : 'Unmute my microphone'}
      accessibilityState={{ disabled: pending }}
      disabled={pending}
      onPress={async (event) => {
        event.stopPropagation();
        if (busy.current) return;
        busy.current = true;
        setPending(true);
        try {
          await localParticipant.setMicrophoneEnabled(!localParticipant.isMicrophoneEnabled);
        } catch {
          Alert.alert('Microphone', 'Unable to change microphone. Please try again.');
        } finally {
          busy.current = false;
          setPending(false);
        }
      }}
      style={{ position: 'absolute', right: 2, bottom: 0, width: 44, height: 44,
        alignItems: 'center', justifyContent: 'center', zIndex: 20 }}
    >
      <View pointerEvents="none" style={{ width: 23, height: 23, borderRadius: 12,
        backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={isMicrophoneEnabled ? 'mic-outline' : 'mic-off-outline'}
          size={15} color={isMicrophoneEnabled ? '#FFFFFF' : '#FF6969'} />
      </View>
    </Pressable>
  );
}

export default function PKBattleScreen({
  hostUserId,
  liveRoomId,
  liveGoalRoomId,
  liveKitRoomName,
  onClose,
  onPKCutReturn,
  onRematchRequested,
  onRematchAccepted,
  onGuests,
  onShareLive,
  leftScore = 0,
  rightScore = 0,
  startedAt = null,
  liveComments = [],
  onVerifiedGiftComment,
  premiumEntranceEvent,
  onPremiumEntranceComplete,
  onSendComment,
  liveLikes = 0,
  username,
  displayName,
  avatarUrl,
  gifterLifetimeCoins = 0,
}: PKBattleScreenProps) {

  const [permission, requestPermission] = useCameraPermissions();
  const [pkInviteVisible, setPkInviteVisible] = useState(false);
  const [pkRematchInviteVisible, setPkRematchInviteVisible] = useState(false);
  const [pkRematchPendingMatch, setPkRematchPendingMatch] = useState<PKMatch | null>(null);
  const [opponentProfileName, setOpponentProfileName] = useState<string | null>(null);
  const [pkRankingVisible, setPkRankingVisible] = useState(false);
  const [pkHeaderRank, setPkHeaderRank] = useState<{ period: 'weekly' | 'hourly'; position: number } | null>(null);
  const [pkInteractVisible, setPkInteractVisible] = useState(false);
  const [pkEnhanceOpen, setPkEnhanceOpen] = useState(false);
  // PK_CAMERA_DP_SWITCH_V2
  const pkCameraParticipantRef = useRef<
    import('livekit-client').LocalParticipant | null
  >(null);

  const [pkLocalParticipantId, setPkLocalParticipantId] =
    useState<string | null>(null);

  const [pkCameraMode, setPkCameraMode] =
    useState<'camera' | 'dp'>(getHostCameraMode);

  const [pkCameraModeBusy, setPkCameraModeBusy] = useState(false);

  const [verifiedPKState, setVerifiedPKState] = useState<PKVerifiedState | null>(null);

  const pkCanControlCamera =
    !!pkLocalParticipantId &&
    !!verifiedPKState &&
    (
      pkLocalParticipantId === verifiedPKState.host_id ||
      pkLocalParticipantId === verifiedPKState.opponent_id
    );

  const switchPKCameraMode = async () => {
    if (pkCameraModeBusy || !pkCanControlCamera) return;

    const participant = pkCameraParticipantRef.current;

    if (!participant ||
        participant.identity !== pkLocalParticipantId) {
      Alert.alert('Camera', 'PK camera is not connected yet.');
      return;
    }

    const nextMode = pkCameraMode === 'camera' ? 'dp' : 'camera';

    setPkCameraModeBusy(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError ||
          authData.user?.id !== participant.identity) {
        throw new Error('Only the current PK host can control their camera.');
      }

      if (nextMode === 'dp') {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('avatar_url')
          .eq('id', participant.identity)
          .maybeSingle();

        if (profileError) throw profileError;

        if (!profile?.avatar_url) {
          Alert.alert(
            'Profile Photo',
            'Please set your profile photo before using DP LIVE.'
          );
          return;
        }
      }

      // Camera only: microphone remains unchanged.
      await participant.setCameraEnabled(nextMode === 'camera');

      if (pkCameraParticipantRef.current === participant) {
        setPkCameraMode(nextMode);
        setHostCameraMode(nextMode);
      }
    } catch (error: any) {
      Alert.alert(
        'Camera / DP LIVE',
        error?.message ?? 'Unable to switch camera.'
      );
    } finally {
      setPkCameraModeBusy(false);
    }
  };

  const gifterProgress = getGifterLevelProgress(
    Math.max(0, Number(gifterLifetimeCoins) || 0),
  );

  const [elapsed, setElapsed] = useState(0);

  const [battleEnded, setBattleEnded] = useState(false);

  const [battleResultVisible, setBattleResultVisible] = useState(false);

  const [battleWinner, setBattleWinner] = useState<'left' | 'right' | 'tie' | null>(null);

  const leftScoreRef = useRef(leftScore);

  const rightScoreRef = useRef(rightScore);

  const [pkLeftScore, setPkLeftScore] = useState(leftScore);

  const [pkRightScore, setPkRightScore] = useState(rightScore);
  const [pkWinStreaks, setPkWinStreaks] = useState<{
    matchId: string;
    host: number;
    opponent: number;
  } | null>(null);
  const previousVerifiedMatchIdRef = useRef<string | null>(null);
  const [pkCurrentUserId, setPkCurrentUserId] = useState<string | null>(null);

  const [pkShowComments, setPkShowComments] =
    useHostLiveCommentDisplay(pkCurrentUserId);
  const [pkCrystalUserId, setPkCrystalUserId] = useState<string | null>(null);
  // PK_REAL_OPPONENT_FOLLOW_V1
  const [pkFollowedId, setPkFollowedId] = useState<string | null>(null);
  const [pkFollowLoaded, setPkFollowLoaded] = useState(false);
  const [pkFollowBusy, setPkFollowBusy] = useState(false);

  const pkFollowTargetId =
    verifiedPKState && pkCurrentUserId
      ? pkCurrentUserId === verifiedPKState.host_id
        ? verifiedPKState.opponent_id
        : pkCurrentUserId === verifiedPKState.opponent_id
          ? verifiedPKState.host_id
          : null
      : null;

  useEffect(() => {
    let active = true;
    setPkFollowLoaded(false);
    setPkFollowedId(null);

    if (!pkCurrentUserId || !pkFollowTargetId) {
      return () => { active = false; };
    }

    const loadFollow = async () => {
      const { data, error } = await supabase
        .from('profile_follows')
        .select('following_id')
        .eq('follower_id', pkCurrentUserId)
        .eq('following_id', pkFollowTargetId)
        .limit(1);

      if (!active) return;

      if (error) {
        console.warn('[PKFollow]', error.message);
        return;
      }

      setPkFollowedId(data?.length ? pkFollowTargetId : null);
      setPkFollowLoaded(true);
    };

    void loadFollow();
    return () => { active = false; };
  }, [pkCurrentUserId, pkFollowTargetId]);

  const followPKOpponent = async () => {
    if (
      !pkFollowLoaded ||
      !pkCurrentUserId ||
      !pkFollowTargetId ||
      pkFollowTargetId === pkCurrentUserId ||
      pkFollowedId === pkFollowTargetId ||
      pkFollowBusy
    ) return;

    setPkFollowBusy(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || authData.user?.id !== pkCurrentUserId) {
        throw new Error('Please sign in again.');
      }

      const { error } = await supabase
        .from('profile_follows')
        .upsert(
          {
            follower_id: pkCurrentUserId,
            following_id: pkFollowTargetId,
          },
          { onConflict: 'follower_id,following_id' }
        );

      if (error) throw error;

      setPkFollowedId(pkFollowTargetId);
    } catch (error: any) {
      Alert.alert(
        'Follow',
        error?.message ?? 'Unable to follow this host.'
      );
    } finally {
      setPkFollowBusy(false);
    }
  };
  const [rematchBusy, setRematchBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void supabase.auth.getUser().then(({data}) => {
      if (alive) setPkCurrentUserId(data.user?.id ?? null);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const requestRematch = async () => {
    if (rematchBusy || !verifiedPKState || verifiedPKState.status !== 'ended') return;
    setRematchBusy(true);
    try {
      const pendingId = await requestPKRematch(verifiedPKState.match_id);
      if (onRematchRequested) onRematchRequested(pendingId);
      else Alert.alert('Rematch invitation sent', 'Return to Co-host to await acceptance.');
    } catch (error: any) {
      Alert.alert('Rematch failed', error?.message ?? 'Could not request rematch.');
    } finally {
      setRematchBusy(false);
    }
  };

  // PK_REAL_OPPONENT_NAME_V1
  useEffect(() => {
    const opponentId = pkCurrentUserId === verifiedPKState?.opponent_id ? verifiedPKState?.host_id : verifiedPKState?.opponent_id;
    let cancelled = false;

    setOpponentProfileName(null);
    if (!opponentId) return;

    const loadOpponentName = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, username')
        .eq('id', opponentId)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        console.warn('[PK] Opponent profile unavailable:', error.message);
        return;
      }

      setOpponentProfileName(
        data?.display_name?.trim() || data?.username?.trim() || null
      );
    };

    void loadOpponentName();

    return () => {
      cancelled = true;
    };
  }, [verifiedPKState?.opponent_id, pkCurrentUserId]);

  // PK_REAL_WEEKLY_HOURLY_BADGE_V1
  useEffect(() => {
    if (!pkCurrentUserId) {
      setPkHeaderRank(null);
      return;
    }

    let cancelled = false;

    const loadRank = async () => {
      try {
        const [weekly, hourly] = await Promise.all([
          supabase.rpc('get_worldwide_host_ranking', { p_period: 'weekly' }),
          supabase.rpc('get_worldwide_host_ranking', { p_period: 'hourly' }),
        ]);

        if (cancelled) return;

        if (weekly.error || hourly.error) {
          setPkHeaderRank(null);
          return;
        }

        const findRank = (rows: any) => {
          const entry = Array.isArray(rows)
            ? rows.find((item: any) => item.host_id === pkCurrentUserId)
            : null;

          const position = Number(entry?.rank_position);

          return Number.isInteger(position) && position > 0
            ? position
            : null;
        };

        const weeklyPosition = findRank(weekly.data);
        const hourlyPosition = findRank(hourly.data);

        if (weeklyPosition !== null) {
          setPkHeaderRank({ period: 'weekly', position: weeklyPosition });
        } else if (hourlyPosition !== null) {
          setPkHeaderRank({ period: 'hourly', position: hourlyPosition });
        } else {
          setPkHeaderRank(null);
        }
      } catch {
        if (!cancelled) setPkHeaderRank(null);
      }
    };

    setPkHeaderRank(null);
    void loadRank();

    const interval = setInterval(() => { void loadRank(); }, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [pkCurrentUserId]);
  // PK_REMATCH_RECEIVER_V1
  // Host B listens for verified pending rematch invitations.
  useEffect(() => {
    if (
      verifiedPKState?.status !== 'ended' ||
      !pkCurrentUserId ||
      ![verifiedPKState.host_id, verifiedPKState.opponent_id].includes(pkCurrentUserId) ||
      !liveKitRoomName
    ) {
      setPkRematchInviteVisible(false);
      return;
    }

    let cancelled = false;
    let busy = false;

    const check = async () => {
      if (busy || cancelled) return;
      busy = true;

      try {
        const pending = await getPendingPKInvitations(pkCurrentUserId);

        for (const match of pending) {
          if (
            !((match.host_id === verifiedPKState.host_id && match.opponent_id === verifiedPKState.opponent_id) || (match.host_id === verifiedPKState.opponent_id && match.opponent_id === verifiedPKState.host_id)) ||
            !match.initiator_id ||
            match.initiator_id === pkCurrentUserId
          ) continue;

          const { data: originalPK, error: roomError } = await supabase.from('pk_matches').select('room_id').eq('id', verifiedPKState.match_id).single();

          if (roomError) throw roomError;
          if (!cancelled && originalPK?.room_id === match.room_id) {
            setPkRematchPendingMatch(match);
            setPkRematchInviteVisible(true);
            return;
          }
        }

        if (!cancelled) setPkRematchInviteVisible(false);
      } catch (error) {
        if (!cancelled) {
          console.warn('[PKRematch] Invitation check failed:', error);
        }
      } finally {
        busy = false;
      }
    };

    void check();
    const timer = setInterval(() => { void check(); }, 3500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    pkCurrentUserId,
    liveKitRoomName,
    verifiedPKState?.match_id,
    verifiedPKState?.status,
    verifiedPKState?.host_id,
    verifiedPKState?.opponent_id,
  ]);
  const pkCutBusyRef = useRef(false);
  const pkCutNavigatedRef = useRef(false);

  const returnFromCancelledPK = () => {
    if (pkCutNavigatedRef.current) return;
    pkCutNavigatedRef.current = true;
    if (onPKCutReturn) onPKCutReturn();
    else onClose?.();
  };

  const handlePKCut = async () => {
    if (pkCutBusyRef.current) return;

    // PK_POWER_CUT_ENDED_SAFE_V1
    if (!liveKitRoomName || !verifiedPKState) {
      Alert.alert('PK Exit', 'Verified PK session not available.');
      return;
    }

    if (verifiedPKState.status === 'ended') {
      returnFromCancelledPK();
      return;
    }

    if (verifiedPKState.status !== 'active') {
      Alert.alert('PK Exit', 'PK session is not ready to disconnect.');
      return;
    }

    pkCutBusyRef.current = true;

    try {
      await cancelActivePKMatch(verifiedPKState.match_id);
      returnFromCancelledPK();
    } catch (error: any) {
      Alert.alert(
        'PK Exit',
        error?.message ?? 'Unable to cancel PK match.'
      );
    } finally {
      pkCutBusyRef.current = false;
    }
  };

  // PK_COHOST_DISCONNECT_DETECTOR_V1
  // Detect shared Co-host disconnect without ending either Solo LIVE.
  useEffect(() => {
    if (
      !liveKitRoomName ||
      !verifiedPKState?.host_id ||
      !verifiedPKState?.opponent_id ||
      !['active', 'ended'].includes(verifiedPKState.status)
    ) return;

    let alive = true;
    let busy = false;

    const checkDisconnect = async () => {
      if (!alive || busy || pkCutNavigatedRef.current) return;
      busy = true;

      try {
        const { data, error } = await supabase
          .from('live_invites')
          .select('inviter_id, invitee_id, cohost_ended_at')
          .eq('room_name', liveKitRoomName)
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .order('responded_at', { ascending: false })
          .limit(20);

        if (error) throw error;
        if (!alive) return;

        const hostId = verifiedPKState.host_id;
        const opponentId = verifiedPKState.opponent_id;

        const invite = (data ?? []).find(i =>
          (i.inviter_id === hostId && i.invitee_id === opponentId) ||
          (i.inviter_id === opponentId && i.invitee_id === hostId)
        );

        if (invite?.cohost_ended_at) {
          console.log('[PKCut] Shared Co-host disconnect detected');
          returnFromCancelledPK();
        }
      } catch (error: any) {
        if (alive) {
          console.warn('[PKCut] Disconnect check failed:', error?.message ?? error);
        }
      } finally {
        busy = false;
      }
    };

    void checkDisconnect();
    const timer = setInterval(() => { void checkDisconnect(); }, 2500);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [
    liveKitRoomName,
    verifiedPKState?.host_id,
    verifiedPKState?.opponent_id,
    verifiedPKState?.status,
  ]);

  // Detect cancellation by the other PK participant.
  // This read uses the existing participant-only RLS policy.
  useEffect(() => {
    if (!liveKitRoomName ||
        !verifiedPKState?.match_id ||
        verifiedPKState.status !== 'active') return;

    let alive = true;
    let busy = false;
    const matchId = verifiedPKState.match_id;

    const checkCancellation = async () => {
      if (busy || !alive) return;
      busy = true;

      try {
        const { data, error } = await supabase
          .from('pk_matches')
          .select('status')
          .eq('id', matchId)
          .maybeSingle();

        if (!alive) return;

        if (error) {
          console.warn('[PKCut] Status check:', error.message);
          return;
        }

        if (data?.status === 'cancelled') {
          returnFromCancelledPK();
        }
      } catch (error) {
        if (alive) console.warn('[PKCut] Poll failed:', error);
      } finally {
        busy = false;
      }
    };

    void checkCancellation();
    const timer = setInterval(() => {
      void checkCancellation();
    }, 2500);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [liveKitRoomName, verifiedPKState?.match_id, verifiedPKState?.status]);

  const paidRequestIdsRef = useRef<Map<string, string>>(new Map());
  const paidGiftInFlightRef = useRef<Set<string>>(new Set());
  const pkRefreshRef = useRef<(() => void) | null>(null);
  // Read authoritative match scores and contributor IDs from Supabase.
  useEffect(() => {
    if (!liveKitRoomName) return;
    let alive = true;
    let streakBusy = false;
    let streakKey = "";
    let streakAt = 0;
    let deadlineTimer: ReturnType<typeof setTimeout> | null = null;
    const refresh = async () => {
      try {
        let state = await loadPKVerifiedState(liveKitRoomName);
        if (!alive) return;
        // A result is settled only by server time and authoritative DB scores.
        if (state.status === 'active' && state.started_at) {
          const startMs = Date.parse(state.started_at);
          if (Number.isFinite(startMs) && Date.now() >= startMs + 4 * 60 * 1000) {
            // A skewed client clock must not hide current scores on early rejection.
            try { state = await finishVerifiedPKMatchIfDue(state.match_id); }
            catch (error) { if (alive) console.warn('[RTG01] Settlement pending:', String(error)); }
          }
        }
        if (!alive) return;
        // PK_REMATCH_MATCH_ID_RESET_V1
        if (previousVerifiedMatchIdRef.current !== state.match_id) {
          if (previousVerifiedMatchIdRef.current !== null && state.status === 'active') {
            setElapsed(0);
            setBattleEnded(false);
            setBattleWinner(null);
            setBattleResultVisible(false);
          }
          previousVerifiedMatchIdRef.current = state.match_id;
        }
        if (state.started_at && Number.isFinite(Date.parse(state.started_at))) {
          battleStartedAtRef.current = Date.parse(state.started_at);
        }
        console.log('[PKRematchDebug]', {
          status: state.status,
          matchId: state.match_id,
          hostId: state.host_id,
          roomName: liveKitRoomName,
        });
        setVerifiedPKState(state);
        if (state.status === 'ended') {
          setBattleEnded(true);
          setBattleWinner(state.host_score > state.opponent_score ? 'left' : state.opponent_score > state.host_score ? 'right' : 'tie');
        }
        setPkLeftScore(state.host_score);
        setPkRightScore(state.opponent_score);
        setSupporterRanking(state.host_top3.map(x => ({ id: x.sender_id, points: Number(x.points), gifts: Number(x.gifts) })));
        setOpponentSupporterRanking(state.opponent_top3.map(x => ({ id: x.sender_id, points: Number(x.points), gifts: Number(x.gifts) })));
        // Ancillary win history never blocks authoritative score painting.
        const nextStreakKey = state.match_id + ':' + state.status + ':' +
          (state.status === 'ended' ? state.host_score + ':' + state.opponent_score : '');
        if (!streakBusy && (nextStreakKey !== streakKey || Date.now() - streakAt >= 10000)) {
          streakBusy = true;
          const matchId = state.match_id;
          void loadPKWinStreaks(matchId).then(streaks => {
            if (!alive || previousVerifiedMatchIdRef.current !== matchId) return;
            streakKey = nextStreakKey;
            streakAt = Date.now();
            setPkWinStreaks({ matchId, host: streaks.host_win_streak, opponent: streaks.opponent_win_streak });
          }).catch(error => {
            if (alive) console.warn('[PKWinStreak] Load failed:', String(error));
          }).finally(() => { streakBusy = false; });
        }
        if (deadlineTimer !== null) clearTimeout(deadlineTimer);
        deadlineTimer = null;
        if (state.status === 'active' && state.started_at) {
          const delay = Date.parse(state.started_at) + 240000 - Date.now();
          if (Number.isFinite(delay) && delay > 0) {
            deadlineTimer = setTimeout(scheduler.request, delay);
          }
        }
      } catch (error) {
        if (alive) console.warn('[PKVerified] State unavailable:', { roomName: liveKitRoomName, error: String(error) });
      }
    };
    const scheduler = createRTG01Refresh(refresh);
    pkRefreshRef.current = scheduler.request;
    scheduler.request();
    const timer = setInterval(scheduler.request, 1500);
    return () => {
      alive = false;
      scheduler.stop();
      if (pkRefreshRef.current === scheduler.request) pkRefreshRef.current = null;
      clearInterval(timer);
      if (deadlineTimer !== null) clearTimeout(deadlineTimer);
    };
  }, [liveKitRoomName]);
  useEffect(() => {
    const matchId = verifiedPKState?.match_id;
    if (!liveKitRoomName || !matchId) return;
    const channel = supabase.channel('rtg01-host-' + matchId + '-' + Math.random())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pk_matches', filter: 'id=eq.' + matchId },
        () => pkRefreshRef.current?.())
      .subscribe(status => { if (status === 'SUBSCRIBED') pkRefreshRef.current?.(); });
    return () => { void supabase.removeChannel(channel); };
  }, [liveKitRoomName, verifiedPKState?.match_id]);
  const [pkLevelUpQueue, setPkLevelUpQueue] =
    useState<GifterLevelUpEvent[]>([]);

  const [activePKLevelUp, setActivePKLevelUp] =
    useState<GifterLevelUpEvent | null>(null);

  const seenPKLevelUpsRef = useRef(new Set<string>());

  useEffect(() => {
    if (!activePKLevelUp && pkLevelUpQueue.length > 0) {
      setActivePKLevelUp(pkLevelUpQueue[0]);
      setPkLevelUpQueue(previous => previous.slice(1));
    }
  }, [activePKLevelUp, pkLevelUpQueue]);
  useEffect(() => {
    setPkLevelUpQueue([]);
    setActivePKLevelUp(null);
    seenPKLevelUpsRef.current.clear();
  }, [liveKitRoomName]);
  const pkGiftNotificationRef = useRef<
    ReturnType<typeof createPKGiftNotificationChannel> | null
  >(null);

  const paidGiftBannerPool = useLivexaGiftBannerPool();
  const pkGiftCommentRef = useRef(onVerifiedGiftComment);
  pkGiftCommentRef.current = onVerifiedGiftComment;
  // Shared duplicate protection for local payment and realtime broadcast.
  const emittedPKGiftCommentsRef = useRef(new Set<string>());

  useEffect(() => {
    emittedPKGiftCommentsRef.current.clear();
  }, [liveKitRoomName]);

  const emitVerifiedPKGiftComment = (gift: VerifiedGiftComment) => {
    if (emittedPKGiftCommentsRef.current.has(gift.transactionId)) return;
    emittedPKGiftCommentsRef.current.add(gift.transactionId);
    pkRefreshRef.current?.();
    pkGiftCommentRef.current?.(gift);
  };

  useEffect(() => {
    if (!liveKitRoomName) return;

    let closed = false;
    const seen = new Set<string>();
    const processing = new Set<string>();

    const channel = createPKGiftNotificationChannel(
      liveKitRoomName,
      async transactionId => {
        if (closed || seen.has(transactionId) || processing.has(transactionId)) return;
        processing.add(transactionId);

        try {
          const { data, error } = await supabase.rpc(
            'verify_pk_gift_notification',
            {
              p_transaction_id: transactionId,
              p_room_name: liveKitRoomName,
            }
          );

          if (closed || error) return;

          const v = Array.isArray(data) ? data[0] : data;

          if (
            v?.transaction_id !== transactionId ||
            !Number.isInteger(v.quantity) ||
            v.quantity < 1 ||
            !Number.isInteger(v.gifter_level) ||
            v.gifter_level < 1 ||
            v.gifter_level > 50
          ) return;

          seen.add(transactionId);

          const gift = GIFT_PRESENTATION_CATALOG.find(
            item => item.id === v.gift_id
          );

          // Trigger celebration only for a server-verified level increase.
          if (
            Number.isInteger(v.previous_level) &&
            Number.isInteger(v.gifter_level) &&
            v.gifter_level > v.previous_level &&
            v.gifter_level <= 50 &&
            !seenPKLevelUpsRef.current.has(transactionId)
          ) {
            seenPKLevelUpsRef.current.add(transactionId);

            setPkLevelUpQueue(previous => [
              ...previous,
              {
                id: transactionId,
                username: v.display_name || v.username || 'Viewer',
                previousLevel: v.previous_level,
                newLevel: v.gifter_level,
                badgeSource: PK_GIFTER_BADGE_IMAGES[v.gifter_level - 1],
              },
            ]);
          }
          emitVerifiedPKGiftComment({
            transactionId,
            giftId: v.gift_id,
            giftName: gift?.name ?? v.gift_id,
            quantity: v.quantity,
            senderId: v.sender_id,
            roomName: liveKitRoomName ?? undefined,
            commentMode: 'pk',
            recipientId: v.recipient_id,
            username: v.username,
            displayName: v.display_name,
            avatarUrl: v.avatar_url,
            gifterLevel: v.gifter_level,
          });
        } catch (error) {
          console.warn('[PKGiftNotification]', error);
        } finally {
          processing.delete(transactionId);
        }
      }
    );

    pkGiftNotificationRef.current = channel;

    return () => {
      closed = true;
      if (pkGiftNotificationRef.current === channel) {
        pkGiftNotificationRef.current = null;
      }
      void channel.close();
    };
  }, [liveKitRoomName]);
  const payForVerifiedPKGift = async (giftId: string, quantity: number, side: 'host' | 'guest') => {
    if (!liveKitRoomName || verifiedPKState?.status !== 'active' || battleEnded) {
      throw new Error('Verified active PK match required');
    }
    const key = `${giftId}:${quantity}:${side}`;
    if (paidGiftInFlightRef.current.has(key)) {
      throw new Error('This gift payment is already processing');
    }
    const requestId = paidRequestIdsRef.current.get(key) ?? createPKGiftRequestId();
    paidRequestIdsRef.current.set(key, requestId);
    paidGiftInFlightRef.current.add(key);
    const notificationChannel = pkGiftNotificationRef.current;
    try {
      const transactionId = await sendVerifiedPKGift(liveKitRoomName, giftId, quantity, side, requestId);
      pkRefreshRef.current?.();

      // RTG06: verified transaction ID can be broadcast while comment lookup runs.
      // Never use a replacement room's channel; neither task starts another debit.
      const broadcastStartedAt = Date.now();
      const broadcast = (async () => {
        try {
          if (notificationChannel && pkGiftNotificationRef.current === notificationChannel) {
            await notificationChannel.send(transactionId);
            if (__DEV__) console.log('[RTG06] PK_NOTIFY_MS', Date.now() - broadcastStartedAt);
          }
        } catch (error) {
          console.warn('[PKGiftNotification] Broadcast failed:', error);
        }
      })();
      try {
      const { data, error } = await supabase.rpc(
        'verify_pk_gift_notification',
        {
          p_transaction_id: transactionId,
          p_room_name: liveKitRoomName,
        }
      );

      if (!error && pkGiftNotificationRef.current === notificationChannel) {
        const verified = Array.isArray(data) ? data[0] : data;

        if (
          verified?.transaction_id === transactionId &&
          verified.gift_id === giftId &&
          verified.quantity === quantity
        ) {
          const gift = GIFT_PRESENTATION_CATALOG.find(
            item => item.id === giftId
          );

          emitVerifiedPKGiftComment({
            transactionId,
            giftId,
            giftName: gift?.name ?? giftId,
            quantity,
            senderId: verified.sender_id,
            roomName: liveKitRoomName ?? undefined,
            commentMode: 'pk',
            recipientId: verified.recipient_id,
            username: verified.username,
            displayName: verified.display_name,
            avatarUrl: verified.avatar_url,
            gifterLevel: verified.gifter_level,
          });
        }
      }
      } catch (error) {
        console.warn('[PKGiftNotification] Confirmed payment; comment lookup failed:', error);
      }
      await broadcast;
      // Debit was confirmed; only then allow a new key for subsequent deliberate sends.
      paidRequestIdsRef.current.delete(key);

      return transactionId;
    } finally {
      // An uncertain network error retains the same idempotency key for retry.
      paidGiftInFlightRef.current.delete(key);
    }
  };

  const roseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [roseBlinkQueue, setRoseBlinkQueue] = useState<number[]>([]);

  const roseBlinkScale = useRef(new Animated.Value(0.78)).current;

  const roseBlinkOpacity = useRef(new Animated.Value(0)).current;

  const [supporterRanking, setSupporterRanking] = useState<Array<{

    id: string;

    points: number;

    gifts: number;

  }>>([]);

  const [opponentSupporterRanking, setOpponentSupporterRanking] = useState<Array<{

    id: string;

    points: number;

    gifts: number;

  }>>([]);

  // PK_TOP3_REAL_AVATARS_V1
  const [pkContributorAvatars, setPkContributorAvatars] =
    useState<Record<string, string>>({});

  const pkContributorIds = Array.from(
    new Set(
      [...supporterRanking, ...opponentSupporterRanking]
        .map((supporter) => supporter.id)
        .filter((id) => id && id !== 'current-user')
    )
  ).sort().join('|');

  useEffect(() => {
    let cancelled = false;

    const loadContributorAvatars = async () => {
      const ids = pkContributorIds ? pkContributorIds.split('|') : [];

      if (ids.length === 0) {
        setPkContributorAvatars({});
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, avatar_url')
        .in('id', ids);

      if (cancelled) return;

      if (error) {
        console.warn('[PK Top3] Avatar lookup failed:', error.message);
        setPkContributorAvatars({});
        return;
      }

      const avatars: Record<string, string> = {};

      for (const profile of data ?? []) {
        if (profile.id && profile.avatar_url) {
          avatars[profile.id] = profile.avatar_url;
        }
      }

      setPkContributorAvatars(avatars);
    };

    void loadContributorAvatars();

    return () => {
      cancelled = true;
    };
  }, [pkContributorIds]);


  const [activeSupporterGift, setActiveSupporterGift] = useState<{

    id: string;

    icon: string;

    quantity: number;

  } | null>(null);

  const [giftPanelVisible, setGiftPanelVisible] = useState(false);
  const [sharedGiftStudioVisible, setSharedGiftStudioVisible] = useState(false);
  const [pkCoinsWalletVisible, setPkCoinsWalletVisible] = useState(false);

  const [selectedGiftId, setSelectedGiftId] = useState('rose');

  const [giftQuantity, setGiftQuantity] = useState(1);

  const [giftRecipient, setGiftRecipient] = useState<'host' | 'guest'>('host');

  const [giftCategory, setGiftCategory] = useState('Popular');

  const [giftQueue, setGiftQueue] = useState<Array<{ gift: CinematicGiftPresentation; quantity: number }>>([]);

  const [activeGift, setActiveGift] = useState<CinematicGiftPresentation | null>(null);

  const [activeGiftQuantity, setActiveGiftQuantity] = useState(1);

  const [giftRendererVisible, setGiftRendererVisible] = useState(false);
  const [sharedGiftAnimationVisible, setSharedGiftAnimationVisible] = useState(false);
  const [sharedCinematicGiftVisible, setSharedCinematicGiftVisible] = useState(false);

  const giftRendererBusyRef = useRef(false);
  const giftQueueRef = useRef<Array<{ gift: CinematicGiftPresentation; quantity: number }>>([]);
  const roseEventIdRef = useRef(0);

  const giftSendEngineRef = useRef<GiftSendEngine<CinematicGiftPresentation> | null>(null);

  // Comments are supplied by AppContent shared LIVE state.
  const commentsScrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    // Keep the newest PK comments visible as new messages arrive.
    requestAnimationFrame(() => commentsScrollRef.current?.scrollToEnd({ animated: true }));
  }, [liveComments.length, liveComments[liveComments.length - 1]?.id, liveComments[liveComments.length - 1]?.text]);

  if (!giftSendEngineRef.current) {

    giftSendEngineRef.current = new GiftSendEngine<CinematicGiftPresentation>({

      onGiftSend: (payload) => {

        // All gifts use the shared live-comment UI and authenticated profile.
        onSendComment?.(
  "sent a " + payload.gift.name + " " +
  payload.gift.icon + " x" + String(payload.quantity)
);

        if (payload.gift.id === 'rose') {

          sendRoseGift(payload.quantity);

          return;

        }



        if (giftRendererBusyRef.current) {

          giftQueueRef.current.push({
            gift: payload.gift,
            quantity: payload.quantity,
          });
          setGiftQueue([...giftQueueRef.current]);

          return;

        }



        giftRendererBusyRef.current = true;
        setActiveGift(payload.gift);

        setActiveGiftQuantity(payload.quantity);

        setGiftRendererVisible(true);

      },

    });

  }





  // TASK #5 - PK Battle feature

  const FEVER_THRESHOLD = 100;

  const FEVER_DURATION_MS = 8000;

  const FEVER_MULTIPLIER = 2;

  const [feverProgress, setFeverProgress] = useState(0);

  const [feverActive, setFeverActive] = useState(false);

  const [feverMultiplier, setFeverMultiplier] = useState(1);
  const [speedTestMultiplier, setSpeedTestMultiplier] = useState<1 | 2 | 3>(1);

  const feverPulse = useRef(new Animated.Value(1)).current;

  const feverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const feverPulseAnimation = useRef<Animated.CompositeAnimation | null>(null);

  // Verified Co-host PK: reuse the existing premium score-bar pulse.
  // The Supabase boost state remains authoritative for scoring.
  const verifiedBoostActive =
    verifiedPKState?.status === 'active' &&
    ((verifiedPKState.host_boost?.multiplier ?? 1) > 1 ||
     (verifiedPKState.opponent_boost?.multiplier ?? 1) > 1);

  useEffect(() => {
    if (!verifiedPKState || !verifiedBoostActive) return;

    feverPulse.setValue(1);

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(feverPulse, {
          toValue: 1.02,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(feverPulse, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => {
      animation.stop();
      feverPulse.setValue(1);
    };
  }, [verifiedBoostActive, feverPulse]);




  const activateFever = () => {

    if (feverTimer.current) clearTimeout(feverTimer.current);

    feverPulseAnimation.current?.stop();



    setFeverActive(true);

    setFeverMultiplier(FEVER_MULTIPLIER);

    setFeverProgress(1);



    feverPulse.setValue(1);



    feverPulseAnimation.current = Animated.loop(

      Animated.sequence([

        Animated.parallel([

          Animated.timing(feverPulse, { toValue: 1.02, duration: 450, useNativeDriver: true }),

        ]),

        Animated.parallel([

          Animated.timing(feverPulse, { toValue: 1, duration: 450, useNativeDriver: true }),

        ]),

      ]),

    );

    feverPulseAnimation.current.start();



    feverTimer.current = setTimeout(() => {

      feverPulseAnimation.current?.stop();

      setFeverActive(false);

      setFeverMultiplier(1);

      setFeverProgress(0);

    }, FEVER_DURATION_MS);

  };



  useEffect(() => {

    return () => {

      if (feverTimer.current) clearTimeout(feverTimer.current);

      feverPulseAnimation.current?.stop();

      if (roseTimerRef.current) clearTimeout(roseTimerRef.current);

    };

  }, []);



  // Each Rose send is its own visual event. Rapid sends are queued rather than

  // cancelling the previous blink, so 3 sends produce 3 blinks, 4 sends 4 blinks.

  useEffect(() => {

    if (roseBlinkQueue.length === 0) return;



    roseBlinkScale.setValue(0.72);

    roseBlinkOpacity.setValue(0);



    Animated.parallel([

      Animated.spring(roseBlinkScale, {

        toValue: 1,

        useNativeDriver: true,

        friction: 7,

        tension: 85,

      }),

      Animated.timing(roseBlinkOpacity, {

        toValue: 1,

        duration: 120,

        useNativeDriver: true,

      }),

    ]).start(() => {

      setTimeout(() => {

        Animated.timing(roseBlinkOpacity, {

          toValue: 0,

          duration: 100,

          useNativeDriver: true,

        }).start(({ finished }) => {

          roseBlinkOpacity.setValue(0);

          if (finished) {

            setRoseBlinkQueue((prev) => prev.slice(1));

          }

        });

      }, 140);

    });

  }, [roseBlinkQueue, roseBlinkOpacity, roseBlinkScale]);



  const BATTLE_DURATION_SECONDS = 4 * 60;

  // Current App.tsx opens PKBattleScreen without startedAt.

  // Keep a local start timestamp in a ref; if a real battle supplies

  // startedAt, that timestamp remains authoritative.

  const localBattleStartedAtRef = useRef<number>(startedAt ?? Date.now());

  const battleStartedAtRef = useRef<number>(startedAt ?? localBattleStartedAtRef.current);



  useEffect(() => {

    if (startedAt != null) {

      battleStartedAtRef.current = startedAt;

      lastTapTimeRef.current = 0;
      lastRightTapTimeRef.current = 0;

    }

  }, [startedAt]);



  useEffect(() => {

    leftScoreRef.current = pkLeftScore;

    rightScoreRef.current = pkRightScore;

  }, [pkLeftScore, pkRightScore]);



  // Keep externally supplied score updates synchronized without inventing

  // opponent data. Local gift scoring remains in the existing gift engine.

  useEffect(() => {

    if (leftScore !== leftScoreRef.current) {

      leftScoreRef.current = leftScore;

      setPkLeftScore(leftScore);

    }

    if (rightScore !== rightScoreRef.current) {

      rightScoreRef.current = rightScore;

      setPkRightScore(rightScore);

    }

  }, [leftScore, rightScore]);



  useEffect(() => {

    if (!battleEnded) {

      setBattleResultVisible(false);

      return;

    }
    // MVP: keep verified result visible for five seconds.
    setBattleResultVisible(true);
    const resultTimer = setTimeout(() => {
      setBattleResultVisible(false);
    }, liveKitRoomName ? 5000 : 3000);
    return () => clearTimeout(resultTimer);

  }, [battleEnded, liveKitRoomName, verifiedPKState?.match_id, verifiedPKState?.status]);



  useEffect(() => {

    setElapsed(0);

    setBattleEnded(false);

    setBattleWinner(null);



    const update = () => {

      const nextElapsed = Math.min(

        BATTLE_DURATION_SECONDS,

        Math.max(0, Math.floor((Date.now() - battleStartedAtRef.current) / 1000)),

      );



      setElapsed(nextElapsed);



      if (nextElapsed >= BATTLE_DURATION_SECONDS && !liveKitRoomName) {

        // Demo mode only. Verified matches wait for server settlement.
        setBattleEnded(true);

        const left = leftScoreRef.current;

        const right = rightScoreRef.current;

        setBattleWinner(left > right ? 'left' : right > left ? 'right' : 'tie');

      }

    };



    update();

    const timer = setInterval(update, 1000);



    return () => clearInterval(timer);

  }, []);



  const formatTime = (seconds: number) => {

    const remaining = Math.max(0, BATTLE_DURATION_SECONDS - seconds);

    const minutes = Math.floor(remaining / 60);

    const secs = remaining % 60;

    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  };



  const lastTapTimeRef = useRef(0);
  const lastRightTapTimeRef = useRef(0);

  const doubleTapHeartScale = useRef(new Animated.Value(1)).current;

  const floatingHeartOneY = useRef(new Animated.Value(0)).current;

  const floatingHeartTwoY = useRef(new Animated.Value(0)).current;

  const floatingHeartThreeY = useRef(new Animated.Value(0)).current;



  const handleDoubleTap = (side: 'left' | 'right') => {

    // Local host camera feedback must never award self-likes or PK points.
    const now = Date.now();

    const activeTapTimeRef = side === 'left' ? lastTapTimeRef : lastRightTapTimeRef;

    if (activeTapTimeRef.current > 0 && now - activeTapTimeRef.current >= 0 && now - activeTapTimeRef.current <= 300) {

      activeTapTimeRef.current = 0;

      doubleTapHeartScale.setValue(1);

      Animated.sequence([

        Animated.timing(doubleTapHeartScale, { toValue: 1.35, duration: 100, useNativeDriver: true }),

        Animated.timing(doubleTapHeartScale, { toValue: 1, duration: 220, useNativeDriver: true }),

      ]).start();

      floatingHeartOneY.setValue(0);

      floatingHeartTwoY.setValue(0);

      floatingHeartThreeY.setValue(0);

      Animated.parallel([

        Animated.timing(floatingHeartOneY, { toValue: -95, duration: 850, useNativeDriver: true }),

        Animated.timing(floatingHeartTwoY, { toValue: -125, duration: 950, useNativeDriver: true }),

        Animated.timing(floatingHeartThreeY, { toValue: -110, duration: 900, useNativeDriver: true }),

      ]).start();


    } else {

      activeTapTimeRef.current = now;

    }

  };



  const sendRoseGift = (quantity: number, recipientOverride: 'host' | 'guest' = giftRecipient) => {

    console.log('[GiftDebug] sendRoseGift CALLED', { quantity, selectedGiftId, battleEnded });

    if (battleEnded) return;
    if (liveKitRoomName && !verifiedPKState) {
      Alert.alert('PK gifts unavailable', 'Waiting for verified active PK match.');
      return;
    }
    if (verifiedPKState) {
      void payForVerifiedPKGift('rose', quantity, recipientOverride)
        .then(() => {
          if (paidGiftBannerPool) return;
          const rose = GIFT_PRESENTATION_CATALOG.find(g => g.id === 'rose');
          if (rose) {
            setActiveGift(rose);
            setActiveGiftQuantity(Math.max(1, Math.min(quantity,100)));
            setGiftRendererVisible(true);
          }
        })
        .catch((error) => Alert.alert('Gift not sent', error?.message ?? 'Payment failed'));
      return;
    }

    const safeQuantity = Math.max(1, Math.min(quantity, 100));

    setGiftPanelVisible(false);



    const rosePresentation = GIFT_PRESENTATION_CATALOG.find((gift) => gift.id === 'rose');

    if (!rosePresentation?.sendable) return;



    const roseGift = {

      id: rosePresentation.id, name: rosePresentation.name, icon: rosePresentation.icon,

      value: 1, animation: rosePresentation.animation, assetVideoSource: rosePresentation.assetVideoSource, assetSoundSource: rosePresentation.assetSoundSource, assetImageSource: rosePresentation.assetImageSource, environment: rosePresentation.environment, entryDirection: rosePresentation.entryDirection, assetReady: rosePresentation.assetReady,

    };

    const giftEvent = createLiveGiftEvent({

      eventId: `rose-${Date.now()}-${safeQuantity}`, mode: 'pk', senderId: 'current-user',

      recipient: { id: recipientOverride === 'host' ? 'you' : 'guest', type: recipientOverride },

      gift: roseGift, quantity: safeQuantity,

    });

    const basePoints = getPkPointsForGift(giftEvent);



    // Fever charge is earned from normal gift points. Once the meter reaches

    // 100%, Fever activates for 8s and new gifts score at 2x.

    if (!feverActive) {

      const nextFeverProgress = feverProgress + basePoints;

      if (nextFeverProgress >= FEVER_THRESHOLD) {

        setFeverProgress(1);

        activateFever();

      } else {

        setFeverProgress(nextFeverProgress / FEVER_THRESHOLD);

      }

    }



    const scoredPoints = basePoints * Math.max(feverActive ? feverMultiplier : 1, __DEV__ ? speedTestMultiplier : 1);

    if (recipientOverride === 'guest') {
      setPkRightScore((prev) => prev + scoredPoints);
    } else {
      setPkLeftScore((prev) => prev + scoredPoints);
    }

    // Temporary supporter activity is separate from the permanent Top-3 ranking.

    // Rapid sends accumulate in the visible Rose activity count, while each send

    // remains a separate queued blink.

    setActiveSupporterGift((prev) => ({

      id: 'current-user',

      icon: String.fromCodePoint(0x1F339),

      quantity: (prev?.quantity ?? 0) + safeQuantity,

    }));

    if (roseTimerRef.current) clearTimeout(roseTimerRef.current);

    roseTimerRef.current = setTimeout(() => {

      setActiveSupporterGift(null);

    }, 2200);



    // One function call = one Rose blink. Rapid calls accumulate in the queue.

    setRoseBlinkQueue((prev) => [...prev, Date.now()]);









  };



  const handleGiftRendererDismiss = () => {
    const next = giftQueueRef.current.shift();

    setGiftQueue([...giftQueueRef.current]);

    if (next) {
      giftRendererBusyRef.current = true;
      setActiveGift(next.gift);
      setActiveGiftQuantity(next.quantity);
      setGiftRendererVisible(true);
    } else {
      giftRendererBusyRef.current = false;
      setGiftRendererVisible(false);
      setActiveGift(null);
      setActiveGiftQuantity(1);
    }
  };



  const previewSelectedGift = () => {

    const selectedGift = GIFT_PRESENTATION_CATALOG.find((gift) => gift.id === selectedGiftId);

    if (!selectedGift || !selectedGift.assetReady || selectedGift.sendable) return;

    const presentation: CinematicGiftPresentation = {

      id: selectedGift.id, name: selectedGift.name, icon: selectedGift.icon,

      rarity: selectedGift.rarity, animation: selectedGift.animation,

      sound: selectedGift.sound, durationMs: selectedGift.durationMs,

      assetVideoSource: selectedGift.assetVideoSource, assetSoundSource: selectedGift.assetSoundSource,

      assetImageSource: selectedGift.assetImageSource,

      environment: selectedGift.environment, entryDirection: selectedGift.entryDirection,

      assetReady: selectedGift.assetReady,

    };

    setGiftPanelVisible(false);

    setActiveGift(presentation);

    setActiveGiftQuantity(1);

    setGiftRendererVisible(true);

  };



  const sendGiftFromStudio = (giftId?: string) => {

    if (battleEnded) return;
    if (liveKitRoomName && !verifiedPKState) {
      Alert.alert('PK gifts unavailable', 'Waiting for verified active PK match.');
      return;
    }

    const selectedGift = GIFT_PRESENTATION_CATALOG.find((gift) => gift.id === (giftId ?? selectedGiftId));

    if (!selectedGift || !selectedGift.assetReady || !selectedGift.sendable) return;

    const presentation: CinematicGiftPresentation = {

      id: selectedGift.id, name: selectedGift.name, icon: selectedGift.icon,

      rarity: selectedGift.rarity, animation: selectedGift.animation,

      sound: selectedGift.sound, durationMs: selectedGift.durationMs,

      assetVideoSource: selectedGift.assetVideoSource, assetSoundSource: selectedGift.assetSoundSource,

      assetImageSource: selectedGift.assetImageSource, environment: selectedGift.environment,

      entryDirection: selectedGift.entryDirection, assetReady: selectedGift.assetReady,

    };

    setGiftPanelVisible(false);
    if (verifiedPKState) {
      void payForVerifiedPKGift(presentation.id, giftQuantity, giftRecipient)
        .then(() => {
          if (presentation.id === 'rose' && paidGiftBannerPool) return;
          setActiveGift(presentation);
          setActiveGiftQuantity(giftQuantity);
          setGiftRendererVisible(true);
        })
        .catch((error) => Alert.alert('Gift not sent', error?.message ?? 'Payment failed'));
      return;
    }
    giftSendEngineRef.current?.send(presentation, giftQuantity, giftRecipient);

  };



  const selectedPresentation = GIFT_PRESENTATION_CATALOG.find((gift) => gift.id === selectedGiftId) ?? GIFT_PRESENTATION_CATALOG[0];



  // PK_LOCAL_HOST_LEFT_DISPLAY_V1
  const pkSwapSides =
    !!verifiedPKState &&
    pkCurrentUserId === verifiedPKState.opponent_id;

  // PK_PRIVATE_SELF_MIC_V1
  const pkSelfMicVisible = pkCanControlCamera &&
    pkCurrentUserId === pkLocalParticipantId;

  const handlePKVideoTileTap = (side: 'left' | 'right') => {
    if (!pkCurrentUserId) return;
    const leftId = pkSwapSides ? verifiedPKState?.opponent_id : (verifiedPKState?.host_id ?? hostUserId);
    const rightId = pkSwapSides ? verifiedPKState?.host_id : verifiedPKState?.opponent_id;
    const targetId = side === 'left' ? leftId : rightId;
    if (!targetId) return;
    if (targetId === pkCurrentUserId) {
      handleDoubleTap(side);
    } else if (targetId === pkFollowTargetId) {
      lastTapTimeRef.current = 0;
      lastRightTapTimeRef.current = 0;
      setPkCrystalUserId(targetId);
    }
  };

  const displayPkLeftScore =
    pkSwapSides ? pkRightScore : pkLeftScore;
  const displayPkRightScore =
    pkSwapSides ? pkLeftScore : pkRightScore;
  const totalScore = displayPkLeftScore + displayPkRightScore;

  const rawLeftRatio = totalScore > 0 ? displayPkLeftScore / totalScore : 0.5;

  const rawRightRatio = totalScore > 0 ? displayPkRightScore / totalScore : 0.5;

  const minVisibleRatio = totalScore > 0 ? 0.08 : 0.5;

  const leftRatioBase = Math.max(minVisibleRatio, rawLeftRatio);

  const rightRatioBase = Math.max(minVisibleRatio, rawRightRatio);

  const ratioTotal = leftRatioBase + rightRatioBase;

  const leftRatio = leftRatioBase / ratioTotal;

  const rightRatio = rightRatioBase / ratioTotal;

  const rawScoreRatio = totalScore > 0 ? displayPkLeftScore / totalScore : 0.5;

  const scoreEmojiLeft = Math.max(10, Math.min(90, (rawScoreRatio * 100) + (displayPkLeftScore >= displayPkRightScore ? 4 : -4)));



  return (

    <View style={styles.screen}>

      <PKOpponentInviteModal
  visible={pkInviteVisible}
  roomId={liveRoomId ?? null}
  onClose={() => setPkInviteVisible(false)}
/>
      {/* PK_REMATCH_INVITATION_MODAL_V1 */}
      <PKIncomingInviteModal
        visible={pkRematchInviteVisible}

        hostId={verifiedPKState?.host_id}
        coHostOpponentId={verifiedPKState?.opponent_id}
        roomName={liveKitRoomName ?? undefined}
        onClose={() => setPkRematchInviteVisible(false)}
        onAccepted={(match) => {
          setPkRematchInviteVisible(false);
          onRematchAccepted?.(match);
        }}
      />
            <LiveProfileBottomSheet
        visible={pkCrystalUserId !== null}
        userId={pkCrystalUserId}
        onClose={() => setPkCrystalUserId(null)}
      />
      <LivexaLiveGoalHeader
        roomId={liveGoalRoomId}
        isHost={true}
      />

      {/* PK_SOLO_MATCHED_HEADER_V1 */}
      <View style={styles.topHeader}>
        <Pressable style={styles.profileCluster} onPress={() => { if (pkCurrentUserId) setPkCrystalUserId(pkCurrentUserId); }} accessibilityRole="button" accessibilityLabel="Open PK host Crystal Profile">
          <View style={styles.profileAvatar}>
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 42, height: 42, borderRadius: 21 }}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="person" size={20} color="#FFFFFF" />
            )}
          </View>
          <View style={styles.profileText}>
            <Text style={styles.profileName} numberOfLines={1}>
              {displayName?.trim() || username || 'Live Creator'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <View style={styles.pkSoloLiveBadge}>
            <View style={styles.pkSoloLiveDot} />
            <Text style={styles.pkSoloLiveText}>LIVE</Text>
          </View>

          <LiveAudienceControls origin={liveGoalRoomId} stream={liveKitRoomName}/>
          <Pressable
            onPress={() => { Alert.alert(
              'End LIVE',
              'End your LIVE session?',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'End LIVE', style: 'destructive', onPress: () => onClose?.() },
              ]
            ); }}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
      <View style={styles.metaRow}>

        {/* PK_REAL_WEEKLY_HOURLY_BADGE_V1 */}
        {pkHeaderRank && (
          <Pressable
            onPress={() => setPkRankingVisible(true)}
            style={styles.weeklyPill}
          >
            <Ionicons name="flame" size={14} color="#FFD21F" />
            <View style={{flexShrink:1,minWidth:0}}>
              <Text numberOfLines={1} style={styles.weeklyTitle}>
                {pkHeaderRank.period === 'weekly' ? 'Weekly' : 'Hourly'} No. {pkHeaderRank.position}
              </Text>
            </View>
          </Pressable>
        )}

        <View style={styles.metaPill}>

          <Ionicons name="planet-outline" size={17} color="#FFFFFF" />

          <Text style={styles.metaText}>Explore</Text>

          <Ionicons name="chevron-forward" size={15} color="#FFFFFF" />

        </View>


      </View>



      {liveKitRoomName && verifiedPKState?.status==='active' && !battleEnded && pkCurrentUserId &&
        [verifiedPKState.host_id,verifiedPKState.opponent_id].includes(pkCurrentUserId) && (
          <PU07HostGlove
            key={verifiedPKState.match_id+'|'+pkCurrentUserId+'|'+liveKitRoomName}
            matchId={verifiedPKState.match_id}
            streamRoomName={liveKitRoomName}
            uid={pkCurrentUserId}
            studioOpen={sharedGiftStudioVisible}
          />
      )}

      <Animated.View

        style={[

          styles.scoreBar,
          battleEnded && !battleResultVisible && { opacity: 0 },

          (feverActive || verifiedBoostActive) && styles.scoreBarFever,

          (feverActive || verifiedBoostActive) && { transform: [{ scale: feverPulse }] },

        ]}

      >

        <View style={[styles.scorePink, { width: `${leftRatio * 100}%` }]} />

        <View style={[styles.scoreBlue, { width: `${rightRatio * 100}%` }]} />

        <View style={styles.scoreLeft}>

          <Text style={styles.scoreValue}>

            {displayPkLeftScore > 0 ? displayPkLeftScore.toLocaleString() : '--'}

          </Text>

        </View>

        <View style={styles.scoreRight}>

          <Text style={styles.scoreValue}>

            {displayPkRightScore > 0 ? displayPkRightScore.toLocaleString() : '--'}

          </Text>

        </View>

        <View style={[styles.scoreEmoji, { left: `${scoreEmojiLeft}%` }]}><Ionicons name="happy-outline" size={25} color="#FFD700" /></View>

        <View style={styles.timerBadge}>

          <Text style={styles.timerText}>

            {formatTime(elapsed)}

          </Text>

        </View>

      </Animated.View>



      {/* Verified PK boost badges; sourced from Supabase, never from the dev 3x toggle. */}
      {verifiedPKState?.status === 'active' &&
       ((verifiedPKState.host_boost?.multiplier ?? 1) > 1 ||
        (verifiedPKState.opponent_boost?.multiplier ?? 1) > 1) && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 152, left: 10, right: 10,
          flexDirection: 'row', justifyContent: 'space-between', zIndex: 65 }}>
          {(['host', 'opponent'] as const).map((side) => {
            const boost = side === 'host' ? verifiedPKState.host_boost : verifiedPKState.opponent_boost;
            return (
              <View key={side} style={{ minWidth: 48, paddingHorizontal: 7, paddingVertical: 3,
                borderRadius: 9, backgroundColor: boost && boost.multiplier > 1 ? 'rgba(20,15,34,0.88)' : 'transparent' }}>
                {boost && boost.multiplier > 1 ? (
                  <Text style={{ color: '#FFD76A', fontSize: 11, fontWeight: '900' }}>
                    {boost.multiplier}x BOOST
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      <LivexaGiftBoundaryView boundary="camera" style={styles.battleArea}>
        <PKLiveKitRoom
  roomName={liveKitRoomName}
  hostVideoEnabled={pkCameraMode === 'camera'}
  onLocalParticipant={(participant) => {
    pkCameraParticipantRef.current = participant;
    setPkLocalParticipantId(participant?.identity ?? null);
    // Preserve existing session Camera/DP preference.
  }}
>
{__DEV__ && !verifiedPKState && <PKSpeedChallengeTestMode onMultiplierChange={setSpeedTestMultiplier} />}

        <View style={{ flex: 1, flexDirection: "row" }}>
        <Pressable style={styles.playerPanel} onPress={() => handlePKVideoTileTap('left')}>

          {permission?.granted ? (

            liveKitRoomName && hostUserId ? (<PKLiveVideoTile hostId={verifiedPKState?.host_id ?? hostUserId} opponentId={verifiedPKState?.opponent_id} side={pkSwapSides ? "opponent" : "host"} />) : (<CameraView style={StyleSheet.absoluteFill} facing="front" />)

          ) : (

            <View style={styles.cameraPermission}>

              <Ionicons name="videocam-outline" size={36} color="#FFFFFF" />

              <Text style={styles.permissionTitle}>Camera access required</Text>

              <Pressable onPress={requestPermission} style={styles.enableButton}>

                <Text style={styles.enableText}>Enable Camera</Text>

              </Pressable>

            </View>

          )}

          <View pointerEvents="none" style={styles.leftTint} />

          <View style={[styles.winBadgeLeft, { display: (pkWinStreaks != null && pkWinStreaks.matchId === verifiedPKState?.match_id) ? "flex" : "none" }]}>

            <Text style={styles.winText}>WIN</Text>

            <Text style={styles.winCount}>

              {`x ${(pkWinStreaks != null && pkWinStreaks.matchId === verifiedPKState?.match_id) ? (pkSwapSides ? pkWinStreaks.opponent : pkWinStreaks.host) : 0}`}

            </Text>

          </View>

          {activeSupporterGift && (

            <View pointerEvents="none" style={styles.supporterGiftActivity}>

              <View style={styles.supporterActivityAvatar}>

                <Ionicons name="person" size={15} color="#FFFFFF" />

              </View>

              <Animated.Text

                style={[

                  styles.supporterActivityIcon,

                  {

                    opacity: roseBlinkOpacity,

                    transform: [{ scale: roseBlinkScale }],

                  },

                ]}

              >{String.fromCodePoint(0x1F339)}</Animated.Text>

              <Text style={styles.supporterActivityQuantity}>x{activeSupporterGift.quantity}</Text>

            </View>

          )}
          <View style={styles.nameBadgeLeft}>
            <View style={styles.onlineDot} />
            <Text style={styles.nameBadgeText} numberOfLines={1}>
              {displayName?.trim() || username || 'Live Creator'}
            </Text>
          </View>
          {pkSelfMicVisible && pkCurrentUserId && liveKitRoomName && (
            <PKPrivateSelfMic userId={pkCurrentUserId} />
          )}
</Pressable>



        <View style={[styles.playerPanel, styles.rightPanel]}>

          {liveKitRoomName && hostUserId ? (
            <PKLiveVideoTile hostId={verifiedPKState?.host_id ?? hostUserId} opponentId={verifiedPKState?.opponent_id} side={pkSwapSides ? "host" : "opponent"} />
          ) : (
            <Image
              source={require('./assets/pk-opponent-model-preview.png')}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              accessibilityLabel="Temporary opponent model preview"
            />
          )}
          <View pointerEvents="none" style={styles.opponentPhotoShade} />
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => handlePKVideoTileTap('right')}
            accessibilityRole="button"
            accessibilityLabel="Open opponent LIVE profile"
          />

          <View style={[styles.winBadgeRight, { display: (pkWinStreaks != null && pkWinStreaks.matchId === verifiedPKState?.match_id) ? "flex" : "none" }]}>

            <Text style={styles.winText}>WIN</Text>

            <Text style={styles.winCount}>

              {`x ${(pkWinStreaks != null && pkWinStreaks.matchId === verifiedPKState?.match_id) ? (pkSwapSides ? pkWinStreaks.host : pkWinStreaks.opponent) : 0}`}

            </Text>

          </View>
          <View style={styles.nameBadgeRight}>
            <Text style={styles.nameBadgeText} numberOfLines={1}>{opponentProfileName || ""}</Text>
            {pkFollowLoaded &&
             pkFollowTargetId &&
             pkFollowTargetId !== pkCurrentUserId &&
             pkFollowedId !== pkFollowTargetId && (
              <Pressable
                disabled={pkFollowBusy}
                onPress={() => { void followPKOpponent(); }}
                hitSlop={10}
                style={styles.addCircle}
                accessibilityRole="button"
                accessibilityLabel="Follow opponent"
              >
                <Text style={styles.addText}>
                  {pkFollowBusy ? '...' : '+'}
                </Text>
              </Pressable>
            )}
          </View>
          {/* Server-verified opponent gifts: compact badge above their name;
              never render the opponent's fullscreen gift on this PK host. */}
          {verifiedPKState?.status === 'active' && pkFollowTargetId && (
            <PKOpponentGiftReceiver
              opponentId={pkFollowTargetId}
              excludeRoomName={null}
              display="badge"
              align="right"
            />
          )}
</View>

              </View>
        </PKLiveKitRoom>
      </LivexaGiftBoundaryView>

      <LivexaGiftBoundaryView boundary="rank" style={styles.supporterRankingRow}>
        {/* PK_COMPACT_CENTER_REMATCH_V1 */}
        {verifiedPKState?.status === 'ended' &&
         !!pkCurrentUserId &&
         [verifiedPKState.host_id, verifiedPKState.opponent_id].includes(pkCurrentUserId) &&
         !!onRematchRequested && (
          <Pressable
            disabled={rematchBusy}
            onPress={() => { void requestRematch(); }}
            style={{
              position: 'absolute',
              left: '50%',
              top: 3,
              transform: [{ translateX: -37 }],
              width: 74,
              height: 28,
              borderRadius: 18,
              backgroundColor: '#E92843',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 120,
              elevation: 120,
              opacity: rematchBusy ? 0.6 : 1,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
              {rematchBusy ? 'Sending...' : 'Rematch'}
            </Text>
          </Pressable>
        )}
        <View style={[styles.supporterTopThreeLeft, { gap: 0, columnGap: 0, flexDirection: 'row-reverse', justifyContent: 'flex-start' }]}>

            {[0, 1, 2].map((rankingIndex) => {

              const supporter = (pkSwapSides ? opponentSupporterRanking : supporterRanking)[rankingIndex];

              const rank = rankingIndex + 1;

              return (

                <Pressable key={`host-supporter-slot-${rank}`} style={[styles.supporterCircleSlot, { width: 30, height: 34, marginHorizontal: 0, marginLeft: rankingIndex === 0 ? 0 : 3, zIndex: 3 - rankingIndex }]}
        disabled={!(typeof supporter?.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(supporter.id))}
        onPress={(event) => {
          event.stopPropagation();
          if (typeof supporter?.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(supporter.id)) {
            setPkCrystalUserId(supporter.id);
          }
        }}
      >

                  <View style={[
  styles.supporterCircle,
  rank === 1 && styles.supporterCircleMvp,
  {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: rank === 1 ? '#F7C94B' : rank === 2 ? '#C9D8E4' : '#C88A52',
    backgroundColor: 'rgba(12,16,24,0.78)',
  },
]}>

                    {supporter && pkContributorAvatars[supporter.id] ? (
  <Image
    source={{ uri: pkContributorAvatars[supporter.id] }}
    style={{
      width: '100%',
      height: '100%',
      borderRadius: 15,
    }}
  />
) : (
  <Ionicons
    name="person"
    size={17}
    color={supporter ? '#FFFFFF' : 'rgba(255,255,255,0.32)'}
  />
)}

                </View>

                  

              </Pressable>

              );

            })}

        </View>



        {verifiedPKState?.status === 'active' && !battleEnded && liveKitRoomName && (
          <LivexaSpeedChallengeCenter
            key={verifiedPKState.match_id}
            matchId={verifiedPKState.match_id}
            leftIsHost={!pkSwapSides}
          />
        )}
        <View style={[styles.supporterTopThreeRight, { gap: 0, columnGap: 0, justifyContent: 'flex-end' }]}>

            {[0, 1, 2].map((index) => {

              const supporter = (pkSwapSides ? supporterRanking : opponentSupporterRanking)[index];

              const rank = index + 1;

              return (

                <Pressable key={`opponent-supporter-slot-${rank}`} style={[styles.supporterCircleSlot, { width: 30, height: 34, marginHorizontal: 0, marginLeft: index === 0 ? 0 : 3, zIndex: 3 - index }]}
        disabled={!(typeof supporter?.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(supporter.id))}
        onPress={(event) => {
          event.stopPropagation();
          if (typeof supporter?.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(supporter.id)) {
            setPkCrystalUserId(supporter.id);
          }
        }}
      >

                  <View style={[
  styles.supporterCircle,
  rank === 1 && styles.supporterCircleMvp,
  {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: rank === 1 ? '#F7C94B' : rank === 2 ? '#C9D8E4' : '#C88A52',
    backgroundColor: 'rgba(12,16,24,0.78)',
  },
]}>

                    {supporter && pkContributorAvatars[supporter.id] ? (
  <Image
    source={{ uri: pkContributorAvatars[supporter.id] }}
    style={{
      width: '100%',
      height: '100%',
      borderRadius: 15,
    }}
  />
) : (
  <Ionicons
    name="person"
    size={17}
    color={supporter ? '#FFFFFF' : 'rgba(255,255,255,0.32)'}
  />
)}

                </View>

                  

              </Pressable>

              );

            })}

        </View>



      </LivexaGiftBoundaryView>

            
      {pkShowComments && liveComments.length > 0 &&
        (!giftRendererVisible || isUniversalCinematicGift(activeGift)) &&
        (!sharedGiftAnimationVisible || sharedCinematicGiftVisible) && (

        <LivexaGiftBoundaryView boundary="comments" style={styles.commentsArea}>
          <ScrollView
            ref={commentsScrollRef}
            style={styles.commentsScroll}
            contentContainerStyle={styles.commentsScrollContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            onContentSizeChange={() => requestAnimationFrame(() => commentsScrollRef.current?.scrollToEnd({ animated: true }))}
          >
            {liveComments.slice(-5).map((comment) => (
              <View key={comment.id} style={styles.commentBubble}>
                <Pressable style={styles.commentAvatar} disabled={!comment.userId} onPress={(e) => { e.stopPropagation(); if (comment.userId) setPkCrystalUserId(comment.userId); }} accessibilityRole="button" accessibilityLabel="Open commenter profile">
                  {comment.avatarUrl ? (
                    <Image source={{ uri: comment.avatarUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} />
                  ) : (
                    <Ionicons name="person" size={16} color="rgba(255,255,255,0.78)" />
                  )}
                </Pressable>
                <View style={styles.commentBubbleText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
                    {Number((comment as any).gifterLevel) >= 1 && Number((comment as any).gifterLevel) <= 50 && (
                      <Image
                        source={PK_GIFTER_BADGE_IMAGES[Math.floor(Number((comment as any).gifterLevel)) - 1]}
                        style={{ width: 54, height: 24, marginRight: 5 }}
                        resizeMode="contain"
                      />
                    )}
                    <Text onPress={comment.userId ? (e) => { e.stopPropagation(); if (comment.userId) setPkCrystalUserId(comment.userId); } : undefined} accessibilityRole={comment.userId ? "button" : undefined} style={styles.commentUser}>
                      {Number((comment as any).gifterLevel) > 50 && (
                        <Text style={styles.commentGifterBadge}>
                          {' Lv'}
                          {Math.min(50, Math.max(1, Math.floor(Number((comment as any).gifterLevel) || 1)))}
                          {' '}
                        </Text>
                      )}
                      {comment.displayName?.trim() || 'Live User'}
                    </Text>
                  </View>
                  <Text style={styles.commentsText}>{comment.text}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </LivexaGiftBoundaryView>

      )}



      <Animated.View pointerEvents="none" style={[styles.floatingHearts, { transform: [{ scale: doubleTapHeartScale }] }]}>

        <Animated.Text style={[styles.floatHeartOne, { transform: [{ translateY: floatingHeartOneY }], opacity: floatingHeartOneY.interpolate({ inputRange: [-95, 0], outputRange: [0, 1] }) }]}>{`\u2665`}</Animated.Text>

        <Animated.Text style={[styles.floatHeartTwo, { transform: [{ translateY: floatingHeartTwoY }], opacity: floatingHeartTwoY.interpolate({ inputRange: [-125, 0], outputRange: [0, 1] }) }]}>{`\u2665`}</Animated.Text>

        <Animated.Text style={[styles.floatHeartThree, { transform: [{ translateY: floatingHeartThreeY }], opacity: floatingHeartThreeY.interpolate({ inputRange: [-110, 0], outputRange: [0, 1] }) }]}>{`\u2665`}</Animated.Text>

      </Animated.View>



      <Pressable style={styles.heartButton}>

        <Ionicons name="heart" size={24} color="#20E070" />

      </Pressable>



      {/* PU04: keep mounted across the observed active-to-ended transition. */}
      {liveKitRoomName && verifiedPKState &&
        (verifiedPKState.status === 'active' || verifiedPKState.status === 'ended') && (
          <LivexaPKPowerupCelebration
            key={'pu04-' + verifiedPKState.match_id}
            matchId={verifiedPKState.match_id}
            status={verifiedPKState.status}
            sideId={pkCurrentUserId}
            hostId={verifiedPKState.host_id}
            opponentId={verifiedPKState.opponent_id}
            hostScore={verifiedPKState.host_score}
            opponentScore={verifiedPKState.opponent_score}
            resultReady={battleEnded}
            isHost={true}
          />
      )}

      {battleEnded && battleResultVisible && verifiedPKState?.status === 'ended' && (
        <LivexaPKMVPResult
          key={verifiedPKState.match_id}
          leftScore={pkSwapSides ? verifiedPKState.opponent_score : verifiedPKState.host_score}
          rightScore={pkSwapSides ? verifiedPKState.host_score : verifiedPKState.opponent_score}
          left={pkSwapSides ? verifiedPKState.opponent_top3 : verifiedPKState.host_top3}
          right={pkSwapSides ? verifiedPKState.host_top3 : verifiedPKState.opponent_top3}
          onProfile={setPkCrystalUserId}
        />
      )}

      {battleEnded && battleResultVisible && !liveKitRoomName && (

        <View pointerEvents="box-none" style={styles.battleResultOverlay}>

          <View style={styles.battleResultCard}>

            <View style={styles.battleResultCrownWrap}>

              <Ionicons name="trophy" size={32} color="#FFD76A" />

            </View>

            <View style={styles.battleResultHeadingRow}>

              <View style={styles.battleResultLine} />

              <Text style={styles.battleResultTitle}>

                {battleWinner === 'tie' ? 'BATTLE DRAW' : 'BATTLE ENDED'}

              </Text>

              <View style={styles.battleResultLine} />

            </View>



            <View style={styles.battleResultWinnerRow}>

              <Ionicons name="leaf" size={30} color="#FFD76A" style={styles.battleResultLeafLeft} />

              <Text style={[styles.battleResultWinnerGreen, battleWinner !== 'left' && styles.battleResultWinnerMuted]}>

                {battleWinner === 'left' ? 'YOU' : battleWinner === 'right' ? 'OPPONENT' : 'TIE'}

              </Text>

              {battleWinner !== 'tie' ? (

                <Text style={styles.battleResultWinnerBlue}>WIN</Text>

              ) : null}

              <Ionicons name="leaf" size={30} color="#FFD76A" style={styles.battleResultLeafRight} />

            </View>



            <View style={styles.battleResultScores}>

              <View style={styles.battleResultScoreBoxLeft}>

                <Text style={styles.battleResultScore}>{pkLeftScore.toLocaleString()}</Text>

              </View>

              <Text style={styles.battleResultVs}>VS</Text>

              <View style={styles.battleResultScoreBoxRight}>

                <Text style={styles.battleResultScore}>{pkRightScore.toLocaleString()}</Text>

              </View>

            </View>



            <View style={styles.battleResultBottomOrnament}>

              <View style={styles.battleResultGoldLine} />

              <Ionicons name="star" size={13} color="#FFD76A" />

              <View style={styles.battleResultGoldLine} />

            </View>

          </View>

        </View>

      )}

      <GifterLevelUpCelebration
        event={activePKLevelUp}
        onComplete={id => {
          setActivePKLevelUp(current =>
            current?.id === id ? null : current
          );
        }}
      />
      <SoloPremiumEntrance
        event={premiumEntranceEvent ?? null}
        onComplete={id => onPremiumEntranceComplete?.(id)}
      />
      <CinematicGiftEventRenderer

        visible={giftRendererVisible}

        gift={activeGift}

        quantity={activeGiftQuantity}

        onDismiss={handleGiftRendererDismiss}

      />



      <CoinsWalletScreen visible={pkCoinsWalletVisible} onClose={() => setPkCoinsWalletVisible(false)} />
      <SharedLiveGiftStudio
        onRechargePress={() => { setSharedGiftStudioVisible(false); setPkCoinsWalletVisible(true); }}
        visible={sharedGiftStudioVisible}
        paidComboScope={liveKitRoomName && verifiedPKState?.status === 'active' && !battleEnded ? liveKitRoomName : null}
        onClose={() => setSharedGiftStudioVisible(false)}
        onSendComment={onSendComment}
        gifterLifetimeCoins={gifterLifetimeCoins}
        onRendererVisibilityChange={(visible, cinematic) => {
          setSharedGiftAnimationVisible(visible);
          setSharedCinematicGiftVisible(visible && Boolean(cinematic));
        }}
        onAuthorizeGift={liveKitRoomName ? async (gift, quantity, recipient) => {
          await payForVerifiedPKGift(gift.id, quantity, recipient);
        } : undefined}
        onGiftSent={(gift, quantity, recipient) => {
          // A server-confirmed gift is counted by the DB trigger; never add local points twice.
          if (verifiedPKState) return false;
          if (gift.id === 'rose') {
            sendRoseGift(quantity, recipient);
            return true;
          }

          // Local PK test only; payment verification comes later.
          if (__DEV__) {
            const giftEvent = createLiveGiftEvent({
              eventId: `legend-test-${Date.now()}-${gift.id}`,
              mode: 'pk',
              senderId: 'local-test-user',
              recipient: { id: recipient, type: recipient },
              gift: {
                id: gift.id,
                name: gift.name,
                icon: gift.icon,
                value: 0,
              },
              quantity,
            });

            const basePoints = getPkPointsForGift(giftEvent);

            if (basePoints > 0) {
              const multiplier = Math.max(
                feverActive ? feverMultiplier : 1,
                speedTestMultiplier
              );

              const scoredPoints = basePoints * multiplier;

              if (recipient === 'guest') {
                setPkRightScore(prev => prev + scoredPoints);
              } else {
                setPkLeftScore(prev => prev + scoredPoints);
              }
            }
          }

          return false;
        }}
      />

      {giftPanelVisible && (

        <Modal transparent visible={giftPanelVisible} animationType="none" statusBarTranslucent onRequestClose={() => setGiftPanelVisible(false)}>

        <View pointerEvents="box-none" style={styles.giftPanelLayer}>

          <Pressable style={styles.giftPanelBackdrop} onPress={() => setGiftPanelVisible(false)} />

          <View pointerEvents="auto" style={styles.giftPanel} onStartShouldSetResponder={() => false} onResponderGrant={() => console.log("[GiftDebug] PANEL GRANT")}>

            <View style={styles.giftPanelHandle} />
            
            {/* GIFTER_DIAMOND_STRIP */}
            <View
              style={{
                marginHorizontal: 14,
                marginTop: 6,
                marginBottom: 8,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: '#285B3B',
                backgroundColor: '#111A14',
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#173B25',
                  borderWidth: 1,
                  borderColor: '#38C96B',
                  marginRight: 9,
                }}
              >
                <Ionicons name="diamond" size={18} color="#55E889" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', flex: 1 }}>
                    Lv. {gifterProgress.current.level}
                  </Text>
                  <Text style={{ color: '#65E98F', fontSize: 10, fontWeight: '800', marginLeft: 6 }}>
                    {gifterProgress.isMaxLevel ? 'MAX' : `${gifterProgress.coinsNeededForNextLevel.toLocaleString()} to go`}
                  </Text>
                </View>
                <View style={{ height: 4, borderRadius: 5, backgroundColor: '#29362D', overflow: 'hidden', marginTop: 6 }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${gifterProgress.progressPercent}%`,
                      borderRadius: 5,
                      backgroundColor: '#39D875',
                    }}
                  />
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#65E98F" style={{ marginLeft: 7 }} />
            </View>
            <View style={styles.giftPanelHeader}>

              <View>

                <Text style={styles.giftPanelTitle}>Premium Gift Studio</Text>

                <Text style={styles.giftPanelSubtitle}>Preview, choose quantity, then send</Text>

              </View>

              <Pressable style={styles.giftPanelClose} onPress={() => setGiftPanelVisible(false)}>

                <Ionicons name="close" size={20} color="#FFFFFF" />

              </Pressable>

            </View>



            <View style={styles.giftCategoryRow}>

              {Array.from(new Set(GIFT_STUDIO_CATALOG.filter((gift) => gift.assetReady).map((gift) => gift.category))).map((category) => (

                <Pressable

                  key={category}

                  onPress={() => {

                    setGiftCategory(category);

                    const firstGift = GIFT_PRESENTATION_CATALOG.find((gift) => gift.category === category && gift.assetReady); setSelectedGiftId(firstGift?.id ?? '');

                  }}

                  style={[styles.giftCategory, giftCategory === category && styles.giftCategoryActive]}

                >

                  <Text

                    style={[

                      styles.giftCategoryText,

                      giftCategory === category && styles.giftCategoryTextActive,

                    ]}

                  >

                    {category}

                  </Text>

                </Pressable>

              ))}

            </View>

<ScrollView style={styles.giftGridScroll} contentContainerStyle={styles.giftGrid} showsVerticalScrollIndicator={false} nestedScrollEnabled>

              {GIFT_STUDIO_CATALOG.filter((gift) => gift.category === giftCategory && gift.assetReady).map((gift) => (

                <Pressable

                  key={gift.id}

                  onPress={() => { setSelectedGiftId(gift.id); if (gift.sendable) sendGiftFromStudio(gift.id); }}

                  style={[styles.giftCard, selectedGiftId === gift.id && styles.giftCardSelected, !gift.assetReady && !gift.sendable && styles.giftCardLocked]}

                >

                  <View style={[styles.giftGlow, !gift.assetReady && styles.giftGlowLocked]}>

                    {((gift.id === "astronaut" || gift.id === "unicorn" || gift.id === "husky")) && gift.assetImageSource ? <Image source={gift.assetImageSource} style={{width:50,height:50,borderRadius:25}} resizeMode="contain" /> : <Text style={styles.giftCardIcon}>{gift.icon}</Text>}

                  </View>

                  <Text style={styles.giftCardName}>{gift.name}</Text>

                  <Text style={styles.giftCardValue}>{gift.rarity}</Text>

                </Pressable>

              ))}

            </ScrollView>



            {!selectedPresentation.sendable && selectedPresentation.assetReady && selectedPresentation.id !== "astronaut" ? (

              <Pressable style={styles.previewGiftButton} onPress={previewSelectedGift}>

                <Ionicons name="play-circle" size={18} color="#FFFFFF" />

                <Text style={styles.previewGiftText}>Preview Cinematic Gift</Text>

              </Pressable>

            ) : null}



            <View style={styles.giftSendRow}>

              <View style={styles.quantityBox}>

                <Text style={styles.quantityLabel}>Quantity</Text>

                <View style={styles.quantityControls}>

                  <Pressable onPress={() => setGiftQuantity((q) => Math.max(1, q - 1))} style={styles.quantityButton}>

                    <Text style={styles.quantityButtonText}>-</Text>

                  </Pressable>

                  <Text style={styles.quantityValue}>{giftQuantity}</Text>

                  <Pressable onPress={() => setGiftQuantity((q) => Math.min(100, q + 1))} style={styles.quantityButton}>

                    <Text style={styles.quantityButtonText}>+</Text>

                  </Pressable>

                </View>

              </View>

            </View>

          </View>

        </View>

      {/* GIFT_SEND_TOUCH_TARGET_V1 */}

      <Pressable

        testID="gift-send-touch-target"

        pointerEvents="auto"

        onPress={() => sendGiftFromStudio()}

        style={{

          position: 'absolute',

          right: 22,

          bottom: 22,

          width: 150,

          height: 42,

          zIndex: 999,

        }}

      />

      </Modal>

      )}



      {/* PK_HOST_RESULT_CONTROLS_V1 */}
{verifiedPKState &&
 (verifiedPKState.status === 'active' ||
  verifiedPKState.status === 'ended') &&
 pkCurrentUserId &&
 (pkCurrentUserId === verifiedPKState.host_id ||
  pkCurrentUserId === verifiedPKState.opponent_id) ? (
  <View style={{
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 60,
  }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
      <Pressable onPress={() => setPkInviteVisible(true)} hitSlop={10}>
        <Ionicons name="link-outline" size={24} color="#D5D5DF" />
      </Pressable>

      <Pressable onPress={() => onGuests?.()} disabled={!onGuests} hitSlop={10}>
        <Ionicons name="people-outline" size={24} color={onGuests ? '#D5D5DF' : '#777783'} />
      </Pressable>
    </View>

    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 23 }}>
      <Pressable onPress={() => onShareLive?.()} disabled={!onShareLive} hitSlop={10}>
        <Ionicons name="share-social-outline" size={25} color="#D5D5DF" />
      </Pressable>

      <Pressable onPress={() => setPkInteractVisible(true)} hitSlop={10}>
        <Ionicons name="color-wand-outline" size={24} color="#D5D5DF" />
      </Pressable>

{/* PK_POWER_VISIBLE_AFTER_END_V1 */}
{(verifiedPKState.status === 'active' || verifiedPKState.status === 'ended') && (
      <Pressable
        onPress={() => {
          Alert.alert(
            'End PK Match',
            'Do you want to exit this PK match?',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'End PK', style: 'destructive',
                onPress: () => { void handlePKCut(); } },
            ]
          );
        }}
        hitSlop={10}
      >
        <Ionicons name="power-outline" size={25} color="#D5D5DF" />
      </Pressable>
)}

      <Pressable onPress={() => setPkInteractVisible(true)} hitSlop={10}>
        <Ionicons name="ellipsis-horizontal" size={25} color="#D5D5DF" />
      </Pressable>
    </View>
  </View>
) : (null)}{pkInteractVisible && (
        <View style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          zIndex: 90,
        }}>
          <Pressable
            onPress={() => setPkInteractVisible(false)}
            style={{
              position: 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.56)',
            }}
          />
          <View style={{
            position: 'absolute',
            left: 0, right: 0, bottom: 0,
            backgroundColor: '#13101E',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            padding: 20,
            paddingBottom: 80,
          }}>
            <Text style={{
              color: '#FFFFFF',
              fontSize: 20,
              fontWeight: '800',
              marginBottom: 22,
            }}>
              Interact
            </Text>
             {EnhancePlatform.OS === 'android' && pkCanControlCamera && pkCameraMode === 'camera' && (
               <Pressable
                 onPress={() => { setPkInteractVisible(false); setPkEnhanceOpen(true); }}
                 style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                 <Ionicons name="sparkles-outline" size={23} color="#19F45B" />
                 <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>Enhance</Text>
               </Pressable>
             )}
             {/* PK_CAMERA_DP_SWITCH_V2 */}
             {pkCanControlCamera && (
               <Pressable
                 disabled={pkCameraModeBusy}
                 onPress={() => { void switchPKCameraMode(); }}
                 style={{
                   minHeight: 60,
                   flexDirection: 'row',
                   alignItems: 'center',
                   justifyContent: 'space-between',
                 }}
               >
                 <View>
                   <Text style={{ color: '#FFFFFF', fontSize: 14 }}>
                     Camera / DP LIVE
                   </Text>
                   <Text style={{
                     color: '#A8A5B4',
                     fontSize: 11,
                     marginTop: 3,
                   }}>
                     {pkCameraModeBusy
                       ? 'Switching...'
                       : pkCameraMode === 'dp'
                         ? 'Profile photo active'
                         : 'Live camera active'}
                   </Text>
                 </View>
                 <Ionicons
                   name={pkCameraMode === 'dp'
                     ? 'person-circle'
                     : 'videocam'}
                   size={27}
                   color={pkCameraMode === 'dp'
                     ? '#FE2C85'
                     : '#FFFFFF'}
                 />
               </Pressable>
             )}
            <Pressable
              onPress={() => setPkShowComments(v => !v)}
              style={{
                minHeight: 60,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 14 }}>
                Show LIVE Comments
              </Text>
              <Ionicons
                name={pkShowComments ? 'toggle' : 'toggle-outline'}
                size={32}
                color={pkShowComments ? '#FE2C85' : '#AAAAAA'}
              />
            </Pressable>
          </View>
        </View>
      )}
      <LivexaEnhanceSheet visible={pkEnhanceOpen && pkCanControlCamera && pkCameraMode === 'camera'} onClose={() => setPkEnhanceOpen(false)} />
      <WorldwideHostRankingModal
        visible={pkRankingVisible}
        onClose={() => setPkRankingVisible(false)}
      />
      <UniversalGiftOverlayHost layer={56} />

    </View>

  );

}



const styles = StyleSheet.create({

  screen: { flex: 1, backgroundColor: '#02060B' },



  topHeader: {
    position: 'absolute',
    top: 32,
    left: 14,
    right: 14,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingRight: 7,
  },
  profileAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(5,29,28,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(89,224,185,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: { marginLeft: 8, minWidth: 0, flex: 1 },
  profileName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    maxWidth: 105,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pkSoloLiveBadge: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(5,29,28,0.84)',
    borderWidth: 1,
    borderColor: 'rgba(89,224,185,0.32)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  pkSoloLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#19F45B',
    marginRight: 6,
  },
  pkSoloLiveText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(5,29,28,0.84)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {

    position: 'absolute', top: 76, left: 14, right: 14, zIndex: 35,

    flexDirection: 'row', justifyContent: 'space-between',

  },

  weeklyPill: {
    minHeight: 22, height: 22, maxWidth: Math.max(64, width / 2 - 60), paddingHorizontal: 7, borderRadius: 11,
    backgroundColor: 'rgba(5,29,38,0.86)', borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)', flexDirection: 'row',
    alignItems: 'center', gap: 4,
    shadowColor: 'transparent', shadowOpacity: 0,
    shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 0,
  },

  weeklyIcon: { fontSize: 19 },

  weeklyTitle: { color: '#FFF', fontSize: 11, fontWeight: '900' },

  weeklySub: { color: 'rgba(255,255,255,0.52)', fontSize: 8, marginTop: 2 },



  metaPill: {
    marginLeft: 'auto',
    minHeight: 22, height: 22, maxWidth: Math.max(64, width / 2 - 60), paddingHorizontal: 7, borderRadius: 11,
    backgroundColor: 'rgba(5,29,38,0.86)', borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)', flexDirection: 'row',
    alignItems: 'center', gap: 4,
    shadowColor: 'transparent', shadowOpacity: 0,
    shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 0,
  },

  metaIcon: { fontSize: 16 },

  metaText: { color: '#FFF', fontSize: 11, fontWeight: '800' },



  scoreBar: {

    position: 'absolute', top: 124, left: 0, right: 0, height: 22,

    borderRadius: 8, overflow: 'visible', backgroundColor: '#1769D5',

    flexDirection: 'row', zIndex: 30,

  },

  scorePink: {

    position: 'absolute', left: 0, top: 0, bottom: 0,

    backgroundColor: '#078C43', borderTopLeftRadius: 8, borderBottomLeftRadius: 8,

  },

  scoreBlue: {

    position: 'absolute', right: 0, top: 0, bottom: 0,

    backgroundColor: '#1769D5', borderTopRightRadius: 8, borderBottomRightRadius: 8,

  },

  scoreLeft: { flex: 1, justifyContent: 'center', paddingLeft: 20 },

  scoreRight: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 20 },

  scoreValue: { color: '#FFF', fontSize: 17, fontWeight: '900' },

  scoreBarFever: {

    shadowColor: '#FF1680',

    shadowOpacity: 0.72,

    shadowRadius: 16,

    elevation: 12,

  },

  scoreEmoji: { position: 'absolute', top: -6, marginLeft: -30, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 0, borderColor: 'rgba(255,255,255,0.24)', shadowColor: '#FFFFFF', shadowOpacity: 0, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 0, zIndex: 50 },

  scoreEmojiText: { fontSize: 27, lineHeight: 32 },

  timerBadge: {

    position: 'absolute', top: 18, left: '50%', marginLeft: -47,

    minWidth: 94, height: 24, paddingHorizontal: 10,

    borderBottomLeftRadius: 13, borderBottomRightRadius: 13,

    backgroundColor: 'rgba(4,24,20,0.88)', alignItems: 'center', justifyContent: 'center',

  },

  timerText: { color: '#FFF', fontSize: 10, fontWeight: '900' },







  battleArea: {

    position: 'absolute', top: 146, left: 0, right: 0,

    height: (width - 18) * 0.94, flexDirection: 'row',

    overflow: 'hidden', borderRadius: 0, backgroundColor: '#0B0E15',

  },

  playerPanel: {

    flex: 1, overflow: 'hidden', backgroundColor: '#10131A',

    borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.16)',

  },

  rightPanel: { borderRightWidth: 0, backgroundColor: '#0C0F17' },

  leftTint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10,185,95,0.04)' },



  cameraPermission: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },

  permissionTitle: { color: '#FFF', fontSize: 13, fontWeight: '800', textAlign: 'center', marginTop: 10 },

  enableButton: {

    marginTop: 12, height: 38, paddingHorizontal: 16, borderRadius: 19,

    backgroundColor: '#FF1680', alignItems: 'center', justifyContent: 'center',

  },

  enableText: { color: '#FFF', fontSize: 11, fontWeight: '900' },



  opponentPhotoShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(4,7,12,0.08)',
  },
  opponentEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },

  opponentCircle: {

    width: 66, height: 66, borderRadius: 33, backgroundColor: 'rgba(255,255,255,0.055)',

    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',

    alignItems: 'center', justifyContent: 'center', marginBottom: 12,

  },

  waitingTitle: { color: '#FFF', fontSize: 14, fontWeight: '900', textAlign: 'center' },

  waitingSubtitle: { color: '#7D8795', fontSize: 10, marginTop: 2, textAlign: 'center' },



  winBadgeLeft: {

    position: 'absolute', top: 10, left: 10, minWidth: 82, height: 32,

    paddingHorizontal: 11, borderRadius: 18, backgroundColor: 'transparent',

    borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)',

    flexDirection: 'row', alignItems: 'center', gap: 6,

  },

  winBadgeRight: {

    position: 'absolute', top: 10, right: 10, minWidth: 82, height: 32,

    paddingHorizontal: 11, borderRadius: 18, backgroundColor: 'transparent',

    borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)',

    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,

  },

  winText: { color: '#FFE7A0', fontSize: 11, fontWeight: '900', fontStyle: 'italic' },

  winCount: { color: '#FFF', fontSize: 11, fontWeight: '900' },



  supporterGiftActivity: {

    position: 'absolute', left: 12, right: 12, bottom: 76, height: 40,

    paddingHorizontal: 7, borderRadius: 20,

    backgroundColor: 'rgba(3,7,12,0.82)', borderWidth: 1,

    borderColor: 'rgba(255,255,255,0.14)',

    flexDirection: 'row', alignItems: 'center',

  },

  supporterActivityAvatar: {

    width: 28, height: 28, borderRadius: 14, backgroundColor: '#242A35',

    alignItems: 'center', justifyContent: 'center',

    borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',

    marginRight: 7,

  },

  supporterActivityIcon: { fontSize: 21, lineHeight: 24, marginRight: 5 },

  supporterActivityQuantity: {

    color: '#8DFFB7', fontSize: 11, fontWeight: '900',

  },



  // Reference-matched: host Top-3 stays compact on the host side;

  // opponent Top-3 stays compact on the opponent side. They do not stretch

  // across the full panel width.

  supporterTopThreeLeft: {

    height: 34,

    flexDirection: 'row', alignItems: 'center', gap: 9,

  },

  supporterTopThreeRight: {

    height: 34,

    flexDirection: 'row', alignItems: 'center', gap: 9,

  },

  supporterCircleSlot: {

    width: 32, height: 32, alignItems: 'center', justifyContent: 'center',

  },

  supporterCircle: {

    width: 30, height: 30, borderRadius: 15,

    backgroundColor: 'rgba(25,31,42,0.92)',

    borderWidth: 1, borderColor: 'rgba(89,224,185,0.48)',

    alignItems: 'center', justifyContent: 'center',

  },

  supporterCircleMvp: {

    borderColor: 'rgba(255,215,106,0.72)',

    borderWidth: 1.5,

  },

  supporterRankDot: {

    position: 'absolute', right: -2, bottom: -2,

    width: 14, height: 14, borderRadius: 7,

    backgroundColor: 'rgba(12,15,22,0.96)',

    borderWidth: 1, borderColor: 'rgba(255,215,106,0.58)',

    alignItems: 'center', justifyContent: 'center',

  },

  supporterRankDotText: {

    color: '#FFD76A', fontSize: 7, fontWeight: '900',

  },



  nameBadgeLeft: {

    position: 'absolute', left: 10, bottom: 2, minHeight: 28,

    paddingHorizontal: 10, borderRadius: 16, backgroundColor: 'transparent',

    flexDirection: 'row', alignItems: 'center',

  },

  nameBadgeRight: {

    position: 'absolute', right: 10, bottom: 2, minHeight: 28,

    paddingLeft: 10, paddingRight: 4, borderRadius: 16, backgroundColor: 'transparent',

    flexDirection: 'row', alignItems: 'center', gap: 5,

  },

  nameBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '900' },

  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#19F45B', marginRight: 6 },

  addCircle: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },

  addText: { color: '#FF1680', fontSize: 14, lineHeight: 18, fontWeight: '900' },



  liveGiftToast: {

    minWidth: 190, maxWidth: 250, height: 48, paddingHorizontal: 10,

    borderRadius: 24, backgroundColor: 'rgba(11,8,20,0.92)',

    borderWidth: 1, borderColor: 'rgba(255,22,128,0.72)',

    shadowColor: '#FF1680', shadowOpacity: 0.42, shadowRadius: 14,

    elevation: 10, flexDirection: 'row', alignItems: 'center',

  },

  liveGiftAvatar: {

    width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,22,128,0.18)',

    alignItems: 'center', justifyContent: 'center', marginRight: 8,

  },

  liveGiftRose: { fontSize: 22 },

  liveGiftTextBlock: { flex: 1 },

  liveGiftTitle: { color: '#FFF', fontSize: 10, fontWeight: '900' },

  liveGiftSubtitle: { color: '#B9C0CB', fontSize: 8, marginTop: 2 },

  comboPill: {

    minWidth: 38, height: 28, paddingHorizontal: 7, borderRadius: 14,

    backgroundColor: 'rgba(32,224,112,0.16)', borderWidth: 1,

    borderColor: 'rgba(32,224,112,0.45)', alignItems: 'center', justifyContent: 'center',

  },

  liveGiftQuantity: { color: '#8DFFB7', fontSize: 12, fontWeight: '900' },

  supporterRankingRow: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 146 + (width - 18) * 0.94 + 4,
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 54,
  },
  commentsArea: {
    position: 'absolute',
    left: 14,
    right: 72,
    // Start just below the Top-3 row and leave room for five compact comments.
    top: 146 + (width - 18) * 0.94 + 40,
    bottom: 104,
    zIndex: 55,
    elevation: 0,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  commentsScroll: {
    flex: 1,
  },
  commentsScrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingTop: 8,
    paddingBottom: 8,
  },

  commentBubble: {
    alignSelf: 'flex-start',
    maxWidth: width * 0.88,
    minHeight: 38,
    marginBottom: 10,
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0,
  },

  commentAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  commentBubbleText: {
    flexShrink: 1,
    paddingRight: 4,
  },

  commentUser: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },

  commentGifterBadge: {
    color: '#DDE7FF',
    fontSize: 10,
    fontWeight: '800',
    backgroundColor: 'rgba(48,74,130,0.65)',
  },

  commentsText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 21,
  },

  floatingHearts: {

    position: 'absolute', right: 24, bottom: 198, width: 48, height: 130, zIndex: 16,

    alignItems: 'center', justifyContent: 'flex-end',

  },

  floatHeartOne: { color: '#20E070', fontSize: 25, opacity: 0.78, marginBottom: 8 },

  floatHeartTwo: { color: '#FF5BA8', fontSize: 18, opacity: 0.58, marginRight: 22, marginBottom: 10 },

  floatHeartThree: { color: '#8B7CFF', fontSize: 15, opacity: 0.52, marginLeft: 22 },



  heartButton: {

    position: 'absolute', right: 18, bottom: 140, width: 48, height: 48,

    borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.42)',

    alignItems: 'center', justifyContent: 'center', zIndex: 18,

  },

  giftPanelLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 120, justifyContent: 'flex-end' },

    giftPanelBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.58)' },

  giftPanel: {

    height: height * 0.50,

    marginHorizontal: 8, marginBottom: 8, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 14,

    borderRadius: 26, backgroundColor: 'rgba(9,16,20,0.94)', borderWidth: 1,

    borderColor: 'rgba(141,255,183,0.20)', shadowColor: '#20E070', shadowOpacity: 0.45, shadowRadius: 24, elevation: 24,

  },

  giftPanelHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: 12 },

  giftPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },

  giftPanelTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', letterSpacing: 0.15 },

  giftPanelSubtitle: { color: '#8791A0', fontSize: 9, marginTop: 3 },

  giftPanelClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },

  giftCategoryRow: { flexDirection: 'row', marginTop: 12, marginBottom: 14, gap: 9 },

  giftCategory: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.055)', alignItems: 'center', justifyContent: 'center' },

  giftCategoryActive: { backgroundColor: 'rgba(32,224,112,0.22)', borderWidth: 1, borderColor: 'rgba(141,255,183,0.62)', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3 },

  giftCategoryText: { color: '#8C95A3', fontSize: 9, fontWeight: '800' },

  giftCategoryTextActive: { color: '#8DFFB7' },

  giftRecipientRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },

  giftSectionLabel: { color: '#DDE3EA', fontSize: 10, fontWeight: '800' },

  recipientSwitch: { flexDirection: 'row', gap: 6 },

  recipientChip: { height: 30, paddingHorizontal: 10, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.055)' },

  recipientChipActive: { backgroundColor: 'rgba(17,157,255,0.18)', borderWidth: 1, borderColor: 'rgba(17,157,255,0.5)' },

  recipientChipText: { color: '#FFF', fontSize: 8, fontWeight: '900' },

  giftGridScroll: { flex: 1, minHeight: 0, marginTop: 1 },
  giftGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 9, rowGap: 12 },

  giftCard: { width: '23.5%', minHeight: 106, borderRadius: 20, padding: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.065)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.11)', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },

  giftCardSelected: { borderColor: 'rgba(32,224,112,0.75)', backgroundColor: 'rgba(32,224,112,0.08)' },

  giftCardLocked: { opacity: 0.58 },

  giftGlow: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(32,224,112,0.12)', borderWidth: 1, borderColor: 'rgba(141,255,183,0.28)', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 4 },

  giftGlowLocked: { backgroundColor: 'rgba(255,255,255,0.035)', borderColor: 'rgba(255,255,255,0.10)' },

  giftCardIcon: { fontSize: 31 },

  giftCardName: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', marginTop: 7, letterSpacing: 0.15, textAlign: 'center' },

  giftCardValue: { color: 'rgba(141,255,183,0.72)', fontSize: 7, fontWeight: '700', marginTop: 3, letterSpacing: 0.35, textAlign: 'center' },

  lockedGiftCard: { flex: 1, minHeight: 104, borderRadius: 18, padding: 10, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.025)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },

  lockedGiftIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.04)' },

  lockedGiftName: { color: '#7F8795', fontSize: 10, fontWeight: '900', marginTop: 6 },

  lockedGiftValue: { color: '#5E6673', fontSize: 8, marginTop: 2 },

  verifiedGiftPill: {

    marginTop: 2, height: 18, paddingHorizontal: 7, borderRadius: 9,

    flexDirection: 'row', alignItems: 'center', gap: 3,

    backgroundColor: 'rgba(32,224,112,0.10)',

    borderWidth: 1, borderColor: 'rgba(32,224,112,0.30)',

  },

  verifiedGiftText: { color: '#8DFFB7', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },

  lockedGiftPillText: { color: '#7F8795' },

  categoryEmptyCard: {

    minHeight: 104, borderRadius: 18, padding: 14, flexDirection: 'row',

    alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.035)',

    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',

  },

  categoryEmptyIcon: {

    width: 54, height: 54, borderRadius: 27, alignItems: 'center',

    justifyContent: 'center', backgroundColor: 'rgba(32,224,112,0.08)',

    borderWidth: 1, borderColor: 'rgba(32,224,112,0.22)',

  },

  categoryEmptyText: { flex: 1, marginLeft: 12 },

  categoryEmptyTitle: { color: '#FFF', fontSize: 12, fontWeight: '900' },

  categoryEmptySubtitle: { color: '#7F8795', fontSize: 9, lineHeight: 14, marginTop: 5 },

  giftPreviewCard: { minHeight: 92, marginBottom: 10, padding: 10, borderRadius: 20, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.045)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },

  giftPreviewGlow: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(32,224,112,0.09)', borderWidth: 1, borderColor: 'rgba(32,224,112,0.28)', shadowColor: '#20E070', shadowOpacity: 0.32, shadowRadius: 14, elevation: 8 },

  giftPreviewIcon: { fontSize: 38 },

  giftPreviewCopy: { flex: 1, marginLeft: 12 },

  giftPreviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },

  giftPreviewTitle: { color: '#FFF', fontSize: 13, fontWeight: '900' },

  previewRarityPill: { height: 18, paddingHorizontal: 7, borderRadius: 9, backgroundColor: 'rgba(255,190,62,0.10)', borderWidth: 1, borderColor: 'rgba(255,190,62,0.25)', alignItems: 'center', justifyContent: 'center' },

  previewRarityText: { color: '#FFD77A', fontSize: 6, fontWeight: '900', letterSpacing: 0.7 },

  giftPreviewSubtitle: { color: '#B9C0CB', fontSize: 8, marginTop: 5 },

  giftPreviewMeta: { color: '#8DFFB7', fontSize: 7, fontWeight: '800', marginTop: 5 },

  queueBadge: { color: '#FFFFFF', fontSize: 7, fontWeight: '900', letterSpacing: 0.6 },

  giftSendRow: { position: 'absolute', left: 14, right: 14, bottom: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  quantityBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  quantityLabel: { color: '#8B94A2', fontSize: 9, fontWeight: '800' },

  quantityControls: { flexDirection: 'row', alignItems: 'center', height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.07)', paddingHorizontal: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },

  quantityButton: { width: 29, height: 29, borderRadius: 15, backgroundColor: 'rgba(141,255,183,0.10)', borderWidth: 1, borderColor: 'rgba(141,255,183,0.18)', alignItems: 'center', justifyContent: 'center' },

  quantityButtonText: { color: '#FFF', fontSize: 18, lineHeight: 20, fontWeight: '800' },

  quantityValue: { minWidth: 28, textAlign: 'center', color: '#FFF', fontSize: 11, fontWeight: '900' },

  previewGiftButton: {

    height: 42,

    marginTop: 10,

    borderRadius: 21,

    paddingHorizontal: 18,

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'center',

    gap: 8,

    backgroundColor: 'rgba(255,255,255,0.10)',

    borderWidth: 1,

    borderColor: 'rgba(255,255,255,0.20)',

  },

  previewGiftText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },

  sendGiftButton: { height: 42, paddingHorizontal: 18, borderRadius: 21, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#20E070', borderWidth: 1, borderColor: 'rgba(141,255,183,0.55)', shadowOpacity: 0.20, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },

  sendGiftText: { color: '#07120B', fontSize: 10, fontWeight: '900' },

  battleResultOverlay: {

    position: 'absolute',

    left: 0,

    right: 0,

    top: 0,

    bottom: 0,

    alignItems: 'center',

    justifyContent: 'center',

    zIndex: 110,

  },

  battleResultCard: {

    width: Math.min(width * 0.66, 390),

    minHeight: 214,

    paddingHorizontal: 12,

    paddingTop: 13,

    paddingBottom: 10,

    borderRadius: 24,

    backgroundColor: 'rgba(3,9,15,0.94)',

    borderWidth: 2,

    borderColor: '#20E070',

    alignItems: 'center',

    shadowColor: '#20E070',

    shadowOpacity: 0.45,

    shadowRadius: 22,

    elevation: 18,

  },

  battleResultCrownWrap: {

    position: 'absolute',

    top: -22,

    width: 60,

    height: 44,

    borderRadius: 22,

    backgroundColor: 'rgba(3,9,15,0.96)',

    alignItems: 'center',

    justifyContent: 'center',

    borderWidth: 1,

    borderColor: 'rgba(255,215,106,0.55)',

  },

  battleResultHeadingRow: {

    marginTop: 2,

    width: '100%',

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'center',

    gap: 10,

  },

  battleResultLine: {

    flex: 1,

    height: 1,

    backgroundColor: 'rgba(255,255,255,0.55)',

  },

  battleResultTitle: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 1.6 },

  battleResultWinnerRow: {

    marginTop: 7,

    width: '100%',

    minHeight: 42,

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'center',

    gap: 4,

  },

  battleResultWinnerGreen: {

    color: '#39F56F',

    fontSize: 25,

    lineHeight: 29,

    fontWeight: '900',

    fontStyle: 'italic',

    textShadowColor: 'rgba(32,224,112,0.75)',

    textShadowOffset: { width: 0, height: 0 },

    textShadowRadius: 10,

  },

  battleResultWinnerBlue: {

    color: '#42B8FF',

    fontSize: 25,

    lineHeight: 29,

    fontWeight: '900',

    fontStyle: 'italic',

    textShadowColor: 'rgba(17,157,255,0.85)',

    textShadowOffset: { width: 0, height: 0 },

    textShadowRadius: 10,

  },

  battleResultWinnerMuted: { color: '#42B8FF' },

  battleResultLeafLeft: { transform: [{ rotate: '-32deg' }], marginRight: 0 },

  battleResultLeafRight: { transform: [{ rotate: '32deg' }], marginLeft: 0 },

  battleResultScores: {

    marginTop: 2,

    width: '100%',

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'center',

    gap: 7,

  },

  battleResultScoreBoxLeft: {

    width: 78, height: 42, borderRadius: 13,

    backgroundColor: 'rgba(32,224,112,0.08)',

    borderWidth: 2, borderColor: '#20E070',

    alignItems: 'center', justifyContent: 'center',

    shadowColor: '#20E070', shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,

  },

  battleResultScoreBoxRight: {

    width: 78, height: 42, borderRadius: 13,

    backgroundColor: 'rgba(17,157,255,0.08)',

    borderWidth: 2, borderColor: '#119DFF',

    alignItems: 'center', justifyContent: 'center',

    shadowColor: '#119DFF', shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,

  },

  battleResultScore: { color: '#FFFFFF', fontSize: 19, fontWeight: '900' },

  battleResultVs: { color: '#FFD76A', fontSize: 14, fontWeight: '900', fontStyle: 'italic' },

  battleResultBottomOrnament: {

    marginTop: 7, width: '68%', flexDirection: 'row', alignItems: 'center', gap: 6,

  },

  battleResultGoldLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,215,106,0.75)' },



  bottomControlsWrap: { position: 'absolute', left: 8, right: 8, bottom: 18, zIndex: 60 },

});
