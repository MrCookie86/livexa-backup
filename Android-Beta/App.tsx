import { pkCommentsTop } from './components/LivexaPKLayout';
import { cinematicCameraEnd } from './components/UniversalGiftFrame';
import { LivexaGiftBoundaryView } from './components/LivexaGiftBannerGeometry';
import { createRTG01Refresh } from './components/RTG01Refresh';
import {usePU06Glove, PU06GloveHeader, type GloveSelection, type GloveScope} from './components/LivexaPKGlove';
import LivexaPolicyAcceptanceScreen from './components/LivexaPolicyAcceptanceScreen';
import {
  activateLivexaLiveMetadata,
  cleanupOwnEndedLivexaLiveCovers,
  type LiveMetadataDraft,
} from './components/LivexaLiveMetadataEngine';
import LivexaLiveGoalHeader from './components/LivexaLiveGoalHeader';
import LivexaLiveGoalEditor, { type LiveGoalDraft } from './components/LivexaLiveGoalEditor';
import LivexaProfileVideoPager from './components/LivexaProfileVideoPager';
import { isFreshProfileVideoUrl } from './components/LivexaProfilePlayerPool';
import LivexaProfilePostViewer, {
  type LivexaProfilePostViewerProps,
} from './components/LivexaProfilePostViewer';
import { AppState as LivexaMediaAppState } from 'react-native';
import { VIDEO_BUCKET, resolveVideoPosts } from './components/LivexaVideoPrivacyEngine';
import { useLivexaWatchHistory } from './components/LivexaActivityEngine';
import {
  setOwnVideoVisibility,
  deleteOwnVideo,
  cleanupDeletedVideoMedia,
} from './components/LivexaOwnVideoEngine';
import { LivexaMentionSuggestions } from './components/LivexaMentions';
import { LivexaTagPicker, type LivexaTaggedPerson } from './components/LivexaTags';
import LivexaGlobalSearchScreen from './components/LivexaGlobalSearchScreen';
import type { LivexaSearchLiveTarget } from './components/LivexaGlobalSearchEngine';
import {
  getFollowStatus,
  performFollowAction,
  type FollowStatus,
} from './components/LivexaFollowRequestEngine';

// LIVEXA_ANDROID_IDENTITY_COMPATIBILITY_V1
import { matchesLiveAccount, resolveLiveAccountId } from './components/LivexaLiveIdentity';
import LivexaHostNotificationSheet from './components/LivexaHostNotificationSheet';
import { useHostLiveCommentDisplay } from './components/LivexaLiveSettingsEngine';
import {useImage as useLvSkiaImage} from '@shopify/react-native-skia';
import LivexaColorPanel from './components/LivexaColorPanel';
import LivexaDraftsScreen from './components/LivexaDraftsScreen';
import {draftFile, saveVideoDraft, deleteDraft, type DraftRecord, type DraftPostFields, type VideoDraftInput, type DraftVideoLayer} from './components/LivexaDraftEngine';
import RewardedAdButton from "./components/RewardedAdButton";
import { WATCH_EARN_DIAGNOSTIC_ENABLED } from "./components/WatchEarnDiagnosticFlag";


import { postPKTime, getViewerPKState, type ViewerPKResultState, type ViewerPKState } from './components/LiveKitTokenClient';
import LivexaPKMVPResult from './components/LivexaPKMVPResult';
import LivexaPKPowerupCelebration from './components/LivexaPKPowerupCelebration';
// HOST_CAMERA_SESSION_STORE_V1

import { sendRealGift } from './components/RealGiftPaymentEngine';
import { giftRealtimeEnabled, warmGiftRealtime, closeGiftRealtime } from './components/LivexaGiftRealtime';
import { getGiftThumbnailSource } from './components/GiftThumbnailSource';
import GifterLevelUpCelebration, {
  type GifterLevelUpEvent,
} from './components/GifterLevelUpCelebration';
import SoloPremiumEntrance, {
  type PremiumEntranceEvent,
} from './components/SoloPremiumEntrance';
import { GIFT_PRESENTATION_CATALOG } from './components/GiftStudioCatalog';
import SoloLiveGiftReceiver, { type VerifiedGiftComment } from './components/SoloLiveGiftReceiver';
import { requireViewerGiftChannel, type ViewerGiftScope, type ViewerGiftChannelRecord } from './components/LivexaViewerGiftGate';
import { useLivexaGiftComments } from './components/useLivexaGiftComments';
import type { LivexaLiveComment } from './components/LivexaGiftCommentCombo';
import { UniversalGiftOverlayProvider, UniversalGiftOverlayHost } from './components/UniversalCinematicGiftOverlay';
import PKOpponentGiftReceiver from './components/PKOpponentGiftReceiver';
import { LivexaGiftBannerProvider, LivexaGiftBannerHost } from './components/LivexaGiftBannerRail';
import MultiGuestRecipientGiftIcon from './components/MultiGuestRecipientGiftIcon';
import { createSoloLiveCommentsChannel } from './components/SoloLiveCommentsEngine';
import LivexaLiveWatchTracker from './components/LivexaLiveWatchTracker';
import SoloHostCameraBridge from './components/SoloHostCameraBridge';
import { getHostCameraMode, setHostCameraMode, resetHostCameraMode } from './components/HostCameraModeSession';
import SoloHostMicBridge from './components/SoloHostMicBridge';
import SoloHostMicControl from './components/SoloHostMicControl';
import SoloHostVideoStage from './components/SoloHostVideoStage';
import MultiGuestHostCameraControl from './components/MultiGuestHostCameraControl';
import MultiGuestVoiceIndicator from './components/MultiGuestVoiceIndicator';
import { useMultiGuestFollow } from './components/useMultiGuestFollow';
import SharedLiveHeader from './components/SharedLiveHeader';
import { LivexaEnhanceSheet } from './components/LivexaBeautyPanel';
import LivexaBeautyPreview, { type BeautyPreviewHandle } from './components/LivexaBeautyPreview';
import LiveAudienceControls from './components/LiveAudienceControls';
import MultiGuestViewerStage from './components/MultiGuestViewerStage';
import type { ViewerAudioGuestSeat } from './components/MultiGuestViewerStage';

import { sendVerifiedPKDoubleTap } from './components/PKDoubleTapService';
import LiveViewerVideoStage from './components/LiveViewerVideoStage';
import LiveDiscoveryVideoPreview from './components/LiveDiscoveryVideoPreview';
import PKIncomingInviteModal from './components/PKIncomingInviteModal';
import CoHostIncomingInviteModal from './components/CoHostIncomingInviteModal';
import PKLiveKitRoom from './components/PKLiveKitRoom';
import CoHostVideoStage from './components/CoHostVideoStage';

import {usePKMist} from './components/LivexaPKMist';
import ViewerPKPresentation from './components/ViewerPKPresentation';
import { useCoHostInvitations } from './components/useCoHostInvitations';
import { useAcceptedCoHost } from './components/useAcceptedCoHost';
import { useAudioGuestInvitations } from './components/useAudioGuestInvitations';
import AudioGuestIncomingInviteModal from './components/AudioGuestIncomingInviteModal';
import AudioGuestLiveKitRoom from './components/AudioGuestLiveKitRoom';
import AudioGuestMicControl from './components/AudioGuestMicControl';
import { getPKLiveRoomName, createPKInvitation, getPendingPKInvitations } from './components/PKMatchService';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import PhotoCreateScreen from './components/PhotoCreateScreen';
import StoryComposer from './components/StoryComposer';
import Slider from '@react-native-community/slider';

import { VideoView, useVideoPlayer } from 'expo-video';

import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
const GALLERY_PENDING_PAYMENT_STORAGE_V1 =
  'live_social_gallery_pending_payment_v1';

type GalleryPendingPayment = {
  senderId: string;
  transactionId?: string;
  key: string;
  giftId: string;
  quantity: number;
  recipientId: string;
  roomId: string;
};

const galleryPaymentStorageKey = (senderId: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(senderId)) {
    throw new Error('Invalid Gallery sender');
  }
  return `${GALLERY_PENDING_PAYMENT_STORAGE_V1}:${senderId}`;
};

const saveGalleryPendingPayment = async (
  payment: GalleryPendingPayment
) => {
  await AsyncStorage.setItem(
    galleryPaymentStorageKey(payment.senderId),
    JSON.stringify(payment)
  );
};

const loadGalleryPendingPayment = async (
  senderId: string
): Promise<GalleryPendingPayment | null> => {
  const raw = await AsyncStorage.getItem(
    galleryPaymentStorageKey(senderId)
  );

  if (!raw) return null;

  const data = JSON.parse(raw);

  if (
    data?.senderId !== senderId ||
    typeof data.key !== 'string' ||
    typeof data.giftId !== 'string' ||
    !Number.isInteger(data.quantity) ||
    data.quantity < 1 ||
    data.quantity > 100 ||
    typeof data.recipientId !== 'string' ||
    typeof data.roomId !== 'string'
  ) {
    throw new Error('Invalid stored Gallery payment');
  }

  return data as GalleryPendingPayment;
};

const clearGalleryPendingPayment = async (
  senderId: string
) => {
  await AsyncStorage.removeItem(
    galleryPaymentStorageKey(senderId)
  );
};
const loadGalleryArchivedDeliveries = async (
  senderId: string
): Promise<Array<GalleryPendingPayment & { transactionId: string }>> => {
  const prefix = galleryPaymentStorageKey(senderId) + ':delivery:';
  const keys = (await AsyncStorage.getAllKeys())
    .filter(key => key.startsWith(prefix));

  if (keys.length === 0) return [];

  const entries = await AsyncStorage.multiGet(keys);
  const deliveries: Array<
    GalleryPendingPayment & { transactionId: string }
  > = [];

  for (const [key, raw] of entries) {
    if (!raw) continue;

    try {
      const value = JSON.parse(raw);

      if (
        value?.senderId === senderId &&
        typeof value.transactionId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.transactionId) &&
        key === prefix + value.transactionId &&
        typeof value.key === 'string' &&
        typeof value.giftId === 'string' &&
        Number.isInteger(value.quantity) &&
        value.quantity >= 1 &&
        value.quantity <= 100 &&
        typeof value.recipientId === 'string' &&
        typeof value.roomId === 'string'
      ) {
        deliveries.push(value);
      }
    } catch {
      console.warn('[GalleryRecovery] Invalid archived record');
    }
  }

  return deliveries;
};
const lookupGalleryPendingTransaction = async (
  payment: GalleryPendingPayment
): Promise<{
  transactionId: string;
  status: string;
  visualReady: boolean;
} | null> => {
  const { data, error } = await supabase
    .from('gift_transactions')
    .select('transaction_id,status,recipient_id,gift_id,quantity,room_id')
    .eq('sender_id', payment.senderId)
    .eq('idempotency_key', payment.key)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  if (
    data.recipient_id !== payment.recipientId ||
    data.gift_id !== payment.giftId ||
    data.quantity !== payment.quantity ||
    data.room_id !== payment.roomId
  ) {
    throw new Error('Stored Gallery payment does not match transaction.');
  }

  const { data: visual, error: visualError } = await supabase.rpc(
    'get_gallery_visual_ready_status',
    { p_transaction_id: data.transaction_id }
  );

  if (visualError) throw new Error(visualError.message);

  return {
    transactionId: data.transaction_id,
    status: data.status,
    visualReady: visual === true,
  };
};

import { supabase } from './supabaseClient';
import { createLivexaPushTapCoordinator } from './components/LivexaPushTapCoordinator';
import { startLivexaPushResponseListener } from './components/LivexaPushResponseListener';
import type { LivexaPushNavigationTarget } from './components/LivexaPushNavigationResolver';
import type { LivexaAuthorizedPushTap } from './components/LivexaPushTapSecurity';
import {
  registerLivexaPushDevice,
  deactivateLivexaPushDevice, finishLivexaPushLogout,
} from './components/LivexaPushNotificationEngine';
import { startOnlinePresence } from './components/OnlinePresenceEngine';
import { startAccountRestriction } from './components/AccountRestrictionEngine';
import { getConnectedLiveHostIds, getViewerCoHostSession } from './components/LiveKitTokenClient';
import { startLiveLaunchTicket, type LiveLaunchTicket } from './components/LivexaLiveLaunchTicket';
import { getActiveLiveHosts, getExactEntryLiveHost, ActiveLiveHost } from './components/LiveDiscoveryEngine';
import { startLiveRoomSession, endLiveRoomSession } from './components/LiveRoomSessionEngine';
import WorldwideHostRankingModal from './components/WorldwideHostRankingModal';
import { getGifterLevel, getGifterLevelProgress } from './LiveSocial-GifterRankingEngine';
// PK_ACTUAL_SCREEN_VERIFIED_GIFTS_V1
// Both PK hosts publish in one media stage, but each paid transaction belongs
// to a verified origin LIVE room. Subscribe to those actual rooms on the
// PKBattleScreen; SoloLiveScreen is not mounted in activeTab PKBattle.
type PKVerifiedGiftScreenProps =
  React.ComponentProps<typeof import('./PKBattleScreen').default> & {
    pkGiftHostIds?: Array<string | null | undefined>;
    pkLocalHostId?: string | null;
  };

function PKBattleScreen({ pkGiftHostIds, pkLocalHostId, ...screenProps }: PKVerifiedGiftScreenProps) {
  const Screen = require('./PKBattleScreen').default as typeof import('./PKBattleScreen').default;
  // Fullscreen cinematic playback only for this device's own LIVE room.
  // The opposing host's verified paid gifts render as a compact badge inside
  // PKBattleScreen, directly above the opponent's name.
  const ownHostId = pkLocalHostId && (pkGiftHostIds ?? []).includes(pkLocalHostId)
    ? pkLocalHostId : null;
  return (
    <UniversalGiftOverlayProvider>
    <LivexaGiftBannerProvider scope={'pk:' + (ownHostId ?? '')}>
    <View style={{ flex: 1 }}>
      <Screen {...screenProps} />
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}
      >
        {ownHostId ? (
          <PKOpponentGiftReceiver
            key={'verified-pk:' + ownHostId}
            opponentId={ownHostId}
            excludeRoomName={null}
          />
        ) : null}
      </View>
      <LivexaGiftBannerHost mode="paired" layer={1001} pkRecipientId={ownHostId} />
    </View>
    </LivexaGiftBannerProvider>
    </UniversalGiftOverlayProvider>
  );
}
import ForYouFeed from './ForYouFeed';
import { feedStartupTrace } from './components/LivexaFeedStartupTrace';
const MemoForYouFeed = React.memo(ForYouFeed);
import LiveBottomControls from './components/LiveBottomControls';
import CoHostInviteSheet from './components/CoHostInviteSheet';
function SharedLiveGiftStudio(
  props: React.ComponentProps<typeof import('./components/SharedLiveGiftStudio').default>
) {
  const Studio = require('./components/SharedLiveGiftStudio').default as
    typeof import('./components/SharedLiveGiftStudio').default;

  return <Studio {...props} />;
}
import CoinsWalletScreen from './components/CoinsWalletScreen';
import LiveSocialSettingsScreen from './components/LiveSocialSettingsScreen';
import ProfileFollowListScreen from './components/ProfileFollowListScreen';
import LiveProfileBottomSheet from './components/LiveProfileBottomSheet';
import InboxScreen, { InboxChatScreen, type InboxItem } from './LiveSocial-InboxScreen.image-voice-working';
import FollowingScreen from './FollowingScreen';
import AuthScreen from './AuthScreen';
import { ActivityIndicator, Alert, Share, BackHandler, Dimensions, View, Text, Pressable, StyleSheet, Platform, ScrollView, Image, TextInput, SafeAreaView, StatusBar, Modal, Animated, Easing } from 'react-native';

const GIFTER_BADGE_IMAGES = [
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
] as const;

function GiftCommentThumbnail({ giftId }: { giftId: string }) {
  const gift = GIFT_PRESENTATION_CATALOG.find(item => item.id === giftId);

  if (!gift || !gift.assetImageSource) return null;

  return (
    <Image
      source={getGiftThumbnailSource(gift.assetImageSource)}
      resizeMode="contain"
      style={{ width: 30, height: 30, marginRight: 6 }}
    />
  );
}
type LiveComment = LivexaLiveComment;

function FloatingLiveReaction({ emoji, onComplete }: { emoji: string; onComplete: () => void }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 1350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished) onComplete(); });
    return () => animation.stop();
  }, [onComplete, progress]);

  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', bottom: 0, right: 0,
      opacity: progress.interpolate({ inputRange: [0, 0.68, 1], outputRange: [0, 1, 0] }),
      transform: [
        { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -190] }) },
        { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -24 + Math.random() * 48] }) },
        { scale: progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.55, 1.15, 0.8] }) },
      ],
    }}>
      <Text style={{ fontSize: 29, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 5 }}>{emoji}</Text>
    </Animated.View>
  );
}

const { width } = Dimensions.get('window');

function DiscoverCreatorsScreen({ onClose, onOpenProfile }: { onClose: () => void; onOpenProfile: (userId: string) => void }) {
  const [creators, setCreators] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const loadCreators = async () => {
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) return;

      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, followers_count')
        .neq('id', authData.user.id)
        .not('username', 'ilike', 'anon_%')
        .order('followers_count', { ascending: false })
        .limit(30);

      if (error) {
        console.error('DISCOVER_CREATORS_ERROR:', error.message);
        return;
      }

      const { data: follows } = await supabase
        .from('profile_follows')
        .select('following_id')
        .eq('follower_id', authData.user.id);

      const { data: requests, error: requestError } = await supabase
        .from('livexa_follow_requests')
        .select('target_id')
        .eq('requester_id', authData.user.id)
        .in('target_id', (profiles ?? []).map(p => p.id));

      if (requestError) throw requestError;

      const requestedIds = new Set(
        (requests ?? []).map(row => row.target_id)
      );

      const followingIds = new Set(
        (follows ?? []).map((row) => row.following_id)
      );

      setCreators(
        (profiles ?? []).map((profile) => ({
          ...profile,
          isFollowing: followingIds.has(profile.id),
          isRequested: !followingIds.has(profile.id) &&
            requestedIds.has(profile.id),
        }))
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCreators();
  }, []);

  const handleFollow = async (creator: any) => {
    if (actionId || creator.isFollowing) return;

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) return;

    setActionId(creator.id);

    let status;

    try {
      status = await performFollowAction(
        authData.user.id,
        creator.id,
        creator.isRequested ? 'cancel' : 'follow'
      );
    } catch (error) {
      console.error('DISCOVER_FOLLOW_ERROR:', error);
      return;
    } finally {
      setActionId(null);
    }

    setCreators((current) =>
      current.map((item) =>
        item.id === creator.id
          ? {
              ...item,
              isFollowing: status === 'following',
              isRequested: status === 'requested',
              followers_count:
                Number(item.followers_count ?? 0) +
                (status === 'following' && !item.isFollowing ? 1 : 0),
            }
          : item
      )
    );

    console.log('DISCOVER_FOLLOW_OK:', {
      followingId: creator.id,
    });
  };

  return (
    <View
      style={{
        position: 'absolute',
        top: 128,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#03070B',
      }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: 14,
          paddingBottom: 120,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginBottom: 18,
          }}
        >
          <Pressable
            onPress={onClose}
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: '#0B1117',
              borderWidth: 1,
              borderColor: '#25313A',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 12,
            }}
          >
            <Ionicons
              name="arrow-back"
              size={21}
              color="#FFFFFF"
            />
          </Pressable>

          <View>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 22,
                fontWeight: '900',
              }}
            >
              Discover Creators
            </Text>

            <Text
              style={{
                color: '#697580',
                fontSize: 12,
                marginTop: 4,
              }}
            >
              Find people you may want to follow
            </Text>
          </View>
        </View>

        {loading ? (
          <View
            style={{
              paddingVertical: 80,
              alignItems: 'center',
            }}
          >
            <ActivityIndicator
              size="small"
              color="#19F45B"
            />
          </View>
        ) : creators.length === 0 ? (
          <View
            style={{
              paddingVertical: 70,
              alignItems: 'center',
            }}
          >
            <Ionicons
              name="people-outline"
              size={44}
              color="#19F45B"
            />

            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 16,
                fontWeight: '800',
                marginTop: 14,
              }}
            >
              No creators found
            </Text>
          </View>
        ) : (
          <View
            style={{
              borderRadius: 22,
              overflow: 'hidden',
              backgroundColor: '#091016',
              borderWidth: 1,
              borderColor: '#17242D',
            }}
          >
            {creators.map((creator, index) => (
              <Pressable
                key={creator.id}
                onPress={() => { console.log('CREATOR_PROFILE_TAP:', creator.id); onOpenProfile(creator.id); }}
                style={{
                  minHeight: 82,
                  padding: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderBottomWidth:
                    index < creators.length - 1 ? 1 : 0,
                  borderBottomColor: '#152129',
                }}
              >
                {creator.avatar_url ? (
                  <Image
                    source={{ uri: creator.avatar_url }}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 28,
                      borderWidth: 2,
                      borderColor: '#19F45B',
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 28,
                      backgroundColor: '#16221C',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name="person"
                      size={25}
                      color="#7C8A84"
                    />
                  </View>
                )}

                <View
                  style={{
                    flex: 1,
                    marginLeft: 12,
                    marginRight: 8,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: '800',
                    }}
                  >
                    {creator.display_name ||
                      creator.username ||
                      'Creator'}
                  </Text>

                  <Text
                    numberOfLines={1}
                    style={{
                      color: '#7F8B95',
                      fontSize: 12,
                      marginTop: 4,
                    }}
                  >
                    @{creator.username}
                  </Text>

                  <Text
                    style={{
                      color: '#59666F',
                      fontSize: 10,
                      marginTop: 3,
                    }}
                  >
                    {Number(
                      creator.followers_count ?? 0
                    ).toLocaleString()}{' '}
                    followers
                  </Text>
                </View>

                <Pressable
                  disabled={
                    creator.isFollowing ||
                    actionId === creator.id
                  }
                  onPress={() => handleFollow(creator)}
                  style={{
                    minWidth: 88,
                    height: 37,
                    borderRadius: 19,
                    backgroundColor: creator.isFollowing
                      ? '#101A15'
                      : '#19F45B',
                    borderWidth: 1,
                    borderColor: '#19F45B',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {actionId === creator.id ? (
                    <ActivityIndicator
                      size="small"
                      color="#031006"
                    />
                  ) : (
                    <Text
                      style={{
                        color: creator.isFollowing
                          ? '#19F45B'
                          : '#031006',
                        fontSize: 12,
                        fontWeight: '900',
                      }}
                    >
                      {creator.isFollowing
                        ? 'Following'
                        : creator.isRequested
                          ? 'Requested'
                          : 'Follow'}
                    </Text>
                  )}
                </Pressable>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
export default function App() {
  React.useEffect(() => {
    console.log('[RENDER_TIMING] App mounted');
  }, []);

  return <AppContent />;
}

function AppContent() {
  const [authChecked, setAuthChecked] = useState(false);
  // LIVE_SHARE_LINK_RECEIVER_V1
  const [sharedLiveRoomName, setSharedLiveRoomName] = useState<string | null>(null);

  React.useEffect(() => {
    const { Linking } = require('react-native');

    const handleLiveUrl = ({ url }: { url: string }) => {
      const match = /^livesocial:\/\/live\/([^?#]+)/i.exec(url);
      if (!match) return;

      try {
        const roomName = decodeURIComponent(match[1]);
        if (!roomName.startsWith('live-social-')) return;

        setIntegratedLiveOrigin(null);
        setSharedLiveRoomName(roomName);
        setActiveTab('Live');
      } catch (error) {
        console.warn('[LIVE_SHARE] Invalid link', error);
      }
    };

    const subscription = Linking.addEventListener('url', handleLiveUrl);

    Linking.getInitialURL()
      .then((url: string | null) => {
        if (url) handleLiveUrl({ url });
      })
      .catch(console.warn);

    return () => subscription.remove();
  }, []);

  const [authSession, setAuthSession] = useState<any>(null);

  const presenceUserId = authSession?.user?.id;

  // LIVEXA_PUSH_SESSION_ISOLATION_V1
  const [pushVerifiedSession, setPushVerifiedSession] =
    useState<{ userId: string; sessionId: string } | null>(null);

  const pushSessionRef = useRef<{
    userId: string;
    sessionId: string;
  } | null>(null);

  // LIVEXA_PUSH_SESSION_TRANSITION_V1
  const [pushVerifiedToken, setPushVerifiedToken] =
    useState<string | null>(null);

  const pushSessionReady = Boolean(
    authSession?.access_token &&
    pushVerifiedToken === authSession.access_token &&
    pushVerifiedSession?.userId === presenceUserId
  );

  useEffect(() => {

    let cancelled = false;

    const token = authSession?.access_token;
    const userId = authSession?.user?.id;

    if (!token || !userId || authSession?.user?.is_anonymous) {

      pushSessionRef.current = null;
      setPushVerifiedSession(null);
      setPushVerifiedToken(null);

      return;
    }

    void (async () => {

      try {

        const { data, error } =
          await supabase.auth.getClaims(token);

        if (cancelled) return;

        const claims = data?.claims;

        if (
          error ||
          claims?.sub !== userId ||
          typeof claims?.session_id !== 'string' ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            claims.session_id
          )
        ) {
          pushSessionRef.current = null;
          setPushVerifiedSession(null);
          return;
        }

        const next = {
          userId,
          sessionId: claims.session_id,
        };

        pushSessionRef.current = next;
        setPushVerifiedToken(token);

        setPushVerifiedSession(previous =>
          previous !== null && previous.userId === next.userId &&
          previous.sessionId === next.sessionId
            ? previous
            : next
        );

      } catch {

        if (!cancelled) {
          pushSessionRef.current = null;
          setPushVerifiedSession(null);
        }
      }

    })();

    return () => {
      cancelled = true;
    };

  }, [authSession?.access_token, presenceUserId]);

  const pushSessionId =
    pushVerifiedSession?.userId === presenceUserId
      ? pushVerifiedSession?.sessionId ?? null
      : null;

  // LIVEXA_POLICY_ACCESS_GATE_V2
  const policyUserId = authSession?.user?.id ?? null;

  const policySessionKey = JSON.stringify([
    policyUserId,
    pushSessionId ?? null,
  ]);
  const policyAccessToken: string | null = authSession?.access_token ?? null;

  const [policyGate, setPolicyGate] = useState<{
    userId: string | null;
    accessToken: string | null;
    status: 'checking' | 'allowed' | 'required' | 'error';
  }>({
    userId: null,
    accessToken: null,
    status: 'checking',
  });

  const [policyGateReload, setPolicyGateReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let busy = false;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let policyAbort: AbortController | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    const clearRetry = () => {
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
    };
    const scheduleRetry = () => {
      clearRetry();
      if (cancelled || LivexaMediaAppState.currentState !== 'active') return;
      const delay = Math.min(30000, 2000 * Math.pow(2, Math.min(failures++, 4)));
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void checkPolicyAccess();
      }, delay);
    };

    const updateStatus = (
      status: 'checking' | 'allowed' | 'required' | 'error'
    ) => {
      if (cancelled) return;

      setPolicyGate(previous => {
        if (
          previous.userId === policyUserId &&
          previous.accessToken === policyAccessToken &&
          previous.status === status
        ) {
          return previous;
        }

        return {
          userId: policyUserId,
          accessToken: policyAccessToken,
          status,
        };
      });
    };

    updateStatus('checking');

    if (!policyUserId || !policyAccessToken) {
      return () => {
        cancelled = true;
      };
    }

    const checkPolicyAccess = async () => {
      if (cancelled || busy) return;

      clearRetry();
      busy = true;
      let expired = false;
      const controller = new AbortController();
      policyAbort = controller;

      timeout = setTimeout(() => {
        expired = true;
        controller.abort();
        updateStatus('error');
      }, 12000);

      try {
        const policyStarted = Date.now();
        // Bind the request/result to the actual authenticated token, not the
        // asynchronously obtained push session ID. Never reuse another grant.
        const before = await supabase.auth.getSession();
        if (cancelled || expired) return;
        if (before.error || !before.data.session || before.data.session.user.id !== policyUserId ||
            before.data.session.access_token !== policyAccessToken) {
          updateStatus('error');
          return;
        }
        const { data, error, status } = await supabase.rpc(
          'livexa_get_policy_access_state'
        ).abortSignal(controller.signal);

        if (cancelled || expired) return;
        const after = await supabase.auth.getSession();
        if (cancelled || expired) return;
        if (after.error || !after.data.session || after.data.session.user.id !== policyUserId ||
            after.data.session.access_token !== policyAccessToken) {
          updateStatus('error');
          return;
        }
        feedStartupTrace('policy_response', policyStarted);
        if (error) {
          updateStatus('error');
          if (status === 0 || status === 408 || status === 429 || status >= 500) scheduleRetry();
          return;
        }
        failures = 0;

        updateStatus(
          data?.access_allowed === true
            ? 'allowed'
            : data?.acceptance_required === true
              ? 'required'
              : 'error'
        );
      } catch {
        if (!cancelled && !expired) {
          updateStatus('error');
          scheduleRetry();
        }
      } finally {
        if (timeout !== null) {
          clearTimeout(timeout);
          timeout = null;
        }

        busy = false;
        if (expired && !cancelled) scheduleRetry();
      }
    };

    void checkPolicyAccess();

    const timer = setInterval(() => {
      if (LivexaMediaAppState.currentState === 'active') {
        void checkPolicyAccess();
      }
    }, 60000);

    const subscription =
      LivexaMediaAppState.addEventListener(
        'change',
        state => {
          if (state === 'active') {
            void checkPolicyAccess();
          } else {
            clearRetry();
          }
        }
      );

    return () => {
      cancelled = true;
      policyAbort?.abort();
      clearRetry();

      clearInterval(timer);

      if (timeout !== null) {
        clearTimeout(timeout);
      }

      subscription.remove();
    };
  }, [policyUserId, policyAccessToken, policyGateReload]);

  // LIVEXA_POLICY_BACKGROUND_LIFECYCLE_V1
  const policyBackgroundAllowed =
    policyUserId !== null &&
    policyGate.userId === policyUserId &&
    policyGate.accessToken === policyAccessToken &&
    policyAccessToken !== null &&
    policyGate.status === 'allowed';

  // LIVEXA_PUSH_AUTH_V1
  useEffect(() => {
    if (
      !policyBackgroundAllowed ||
      !presenceUserId ||
      !pushSessionId ||
      Platform.OS !== 'android'
    ) return;

    const uid = presenceUserId;

    // LIVEXA_BACKGROUND_PUSH_REGISTRATION_V1
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const appState = require('react-native').AppState;

    const cancelScheduledRefresh = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const refresh = () => {
      if (disposed || timer !== null) return;

      timer = setTimeout(() => {
        timer = null;

        if (disposed || appState.currentState !== 'active') {
          return;
        }

        void registerLivexaPushDevice(uid).catch(() => {
          console.warn('[LivexaPush] Background registration deferred');
        });
      }, 3000);
    };

    refresh();

    const subscription = appState.addEventListener(
      'change',
      (state: string) => {
        if (state === 'active') {
          refresh();
        } else {
          cancelScheduledRefresh();
        }
      }
    );

    return () => {
      disposed = true;
      cancelScheduledRefresh();
      subscription.remove();
    };
  }, [presenceUserId, pushSessionId, policyBackgroundAllowed]);

  // S09.3: global unread count from RLS-protected messages, never payload arithmetic.
  const [inboxUnread, setInboxUnread] = useState<{uid:string; count:number} | null>(null);
  useEffect(() => {
    if (!presenceUserId || !policyBackgroundAllowed) { setInboxUnread(null); return; }
    const uid = presenceUserId;
    let disposed = false, busy = false, pending = false;
    const lifecycle = require('react-native').AppState;
    let active = lifecycle.currentState === 'active';
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let failures = 0;
    const refresh = async () => {
      if (disposed || !active) return;
      if (busy) { pending = true; return; }
      busy = true;
      pending = false;
      const request = new AbortController();
      controller = request;
      const deadline = setTimeout(() => request.abort(), 12000);
      try {
        const { count, error } = await supabase.from('messages')
          .select('id', { count: 'exact', head: true })
          .neq('sender_id', uid).is('read_at', null).abortSignal(request.signal);
        if (error) throw error;
        if (!disposed && active && !request.signal.aborted && count !== null) {
          failures = 0;
          setInboxUnread(previous =>
            previous !== null && previous.uid === uid && previous.count === count ? previous : {uid, count});
        }
      } catch (error) {
        if (!disposed && active) {
          failures = Math.min(failures + 1, 5);
          pending = true;
          console.warn('[InboxUnread]', error);
        }
      } finally {
        clearTimeout(deadline);
        controller = null;
        busy = false;
        if (pending && !disposed && active) schedule();
      }
    };
    const schedule = () => {
      if (disposed) return;
      pending = true;
      if (!active || busy || timer !== null) return;
      const delay = failures ? Math.min(30000, 1000 * 2 ** failures) : 750;
      timer = setTimeout(() => { timer = null; void refresh(); }, delay);
    };
    const channel = supabase.channel(`livexa-global-unread:${uid}:${Date.now()}`)
      .on('postgres_changes', {event:'INSERT',schema:'public',table:'messages'}, schedule)
      .on('postgres_changes', {event:'UPDATE',schema:'public',table:'messages'}, schedule)
      .on('postgres_changes', {event:'DELETE',schema:'public',table:'messages'}, schedule)
      .on('postgres_changes', {event:'INSERT',schema:'public',table:'conversation_members',filter:`user_id=eq.${uid}`}, schedule)
      .subscribe(status => { if (status === 'SUBSCRIBED') schedule(); });
    const appState = lifecycle.addEventListener('change', (state:string) => {
      active = state === 'active';
      if (active) { failures = 0; schedule(); }
      else {
        if (timer !== null) { clearTimeout(timer); timer = null; }
        controller?.abort();
      }
    });
    schedule();
    return () => {
      disposed = true;
      if (timer !== null) clearTimeout(timer);
      controller?.abort();
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [presenceUserId, policyBackgroundAllowed, policySessionKey]);

  // LIVEXA_SESSION_SPECIFIC_REMOTE_LOGOUT_V1
  useEffect(() => {
    if (!presenceUserId || !pushSessionId) return;

    let disposed = false;

    const stop = startAccountRestriction(
      presenceUserId,
      pushSessionId,
      async (status, isCurrentSession) => {
        if (disposed || !(await isCurrentSession())) return;

        try {
          // Disconnect locally before attempting network cleanup.
          supabase.realtime.disconnect();

          await supabase.removeAllChannels();

          if (disposed || !(await isCurrentSession())) return;

          const { error } = await supabase.auth.signOut({
            scope: 'local'
          });

          if (error) {
            console.warn(
              '[AccountRestriction] Logout failed:',
              error.message
            );
            return;
          }

          Alert.alert(
            status === 'banned'
              ? 'Account Restricted'
              : 'Session Ended',
            status === 'banned'
              ? 'Your account has been restricted. Please contact support.'
              : 'This device session is no longer active. Please log in again.'
          );
        } catch {
          console.warn('[AccountRestriction] Cleanup failed');
        }
      }
    );

    return () => {
      disposed = true;
      stop();
    };
  }, [presenceUserId, pushSessionId]);


  useEffect(() => {
    if (!presenceUserId || !policyBackgroundAllowed) return;
    return startOnlinePresence(presenceUserId);
  }, [presenceUserId, policyBackgroundAllowed, policySessionKey]);
  // LIVEXA_BF04_PROFILE_ACCOUNT_SCOPE
  const profileViewerId: string | null = authSession?.user?.id ?? null;
  const [selectedProfileRoute, setSelectedProfileRoute] = useState<{
    viewerId: string;
    targetId: string;
  } | null>(null);
  const selectedProfileUserId =
    selectedProfileRoute && selectedProfileRoute.viewerId === profileViewerId
      ? selectedProfileRoute.targetId
      : null;
  const setSelectedProfileUserId = React.useCallback((targetId: string | null) => {
    setSelectedProfileRoute(targetId && profileViewerId
      ? { viewerId: profileViewerId, targetId }
      : null);
  }, [profileViewerId]);
  useEffect(() => {
    setSelectedProfileRoute(null);
  }, [profileViewerId]);
  const [liveProfile, setLiveProfile] = useState<{
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    gifterLevel: number;
    lifetimeGiftCoins: number;
  }>({
    username: null,
    displayName: null,
    avatarUrl: null,
    gifterLevel: 1,
    lifetimeGiftCoins: 0,
  });

  useEffect(() => {
    let mounted = true;
    let authEventSeen = false;

    const authTimeout = setTimeout(() => {
      if (mounted) {
        console.warn('AUTH_STARTUP_TIMEOUT: continuing startup');
        console.log('[AUTH_TIMING] Session timeout');
        setAuthChecked(true);
      }
    }, 8000);

    const authStart = Date.now();
    console.log('[AUTH_TIMING] Session request started');
    supabase.auth.getSession().then(({ data, error }) => {
      console.log('[AUTH_TIMING] Session resolved:', Date.now() - authStart, 'ms');
      if (error) {
        console.error('SUPABASE_AUTH_ERROR:', error.message);
      }

      if (mounted && !authEventSeen) {
        clearTimeout(authTimeout);
        setAuthSession(data.session?.user?.is_anonymous ? null : (data.session ?? null));
        setAuthChecked(true);
        feedStartupTrace('auth_session_ready');
      }
    }).catch((error) => {
      console.error('SUPABASE_AUTH_STARTUP_ERROR:', error);
      if (mounted) {
        clearTimeout(authTimeout);
        setAuthChecked(true);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) {
          authEventSeen = true;
          clearTimeout(authTimeout);
          setAuthSession(session?.user?.is_anonymous ? null : session);
          setAuthChecked(true);
        }
      }
    );

    return () => {
      mounted = false;
      clearTimeout(authTimeout);
      authListener.subscription.unsubscribe();
    };
  }, []);
  const liveProfileOwnerRef = useRef<string | null>(null);
  useEffect(() => {
    let mounted = true;
    const userId = authSession?.user?.id;

    if (liveProfileOwnerRef.current !== (userId ?? null)) {
      liveProfileOwnerRef.current = userId ?? null;
      setLiveProfile({ username: null, displayName: null, avatarUrl: null, gifterLevel: 1, lifetimeGiftCoins: 0 });
    }
    if (!userId) {
      setLiveProfile({
        username: null,
        displayName: null,
        avatarUrl: null,
        gifterLevel: 1,
        lifetimeGiftCoins: 0,
      });
      return () => {
        mounted = false;
      };
    }

    const loadLiveProfile = async () => {
      // LIVEXA_PARALLEL_PROFILE_STARTUP_V1
      const [profileResult, walletResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('username, display_name, avatar_url')
          .eq('id', userId)
          .maybeSingle(),

        supabase
          .from('gift_wallets')
          .select('lifetime_spent_gift_coins')
          .eq('user_id', userId)
          .maybeSingle(),
      ]);

      if (!mounted) return;

      const { data, error } = profileResult;
      const { data: walletData, error: walletError } = walletResult;

      if (error) {
        console.error('LIVE_PROFILE_LOAD_ERROR:', error.message);
        return;
      }

      if (walletError) {
        console.warn('GIFTER_LEVEL_LOAD_WARNING:', walletError.message);
      }
      if (!mounted) return;

      const username = data?.username?.trim() ?? '';
      const lifetimeGiftCoins = Number(walletData?.lifetime_spent_gift_coins ?? 0);
      const gifterLevel = getGifterLevel(
        Number.isFinite(lifetimeGiftCoins) ? lifetimeGiftCoins : 0,
      ).level;

      setLiveProfile({
        username: username.toLowerCase().startsWith('anon_')
          ? null
          : username || null,
        displayName: data?.display_name?.trim() || null,
        avatarUrl: data?.avatar_url || null,
        gifterLevel,
        lifetimeGiftCoins: Number.isFinite(lifetimeGiftCoins) ? lifetimeGiftCoins : 0,
      });
    };

    // Do not compete with the initial policy verification on weak networks.
    if (policyBackgroundAllowed) void loadLiveProfile();

    return () => {
      mounted = false;
    };
  }, [authSession?.user?.id, policyBackgroundAllowed]);

  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0;
  const { width: deviceWidth } = Dimensions.get('window');

  const androidBottomInset = Platform.OS === 'android'
    ? Math.max(52, Math.min(72, deviceWidth * 0.095))
    : 0;

  const [activeTab, setActiveTab] = useState('For You');
  const pendingCoHostInvite = useCoHostInvitations(policyBackgroundAllowed ? authSession?.user?.id ?? null : null);
  const pendingAudioGuestInvite = useAudioGuestInvitations(policyBackgroundAllowed ? authSession?.user?.id ?? null : null);
  const [dismissedAudioGuestInviteId, setDismissedAudioGuestInviteId] = useState<string | null>(null);
  // AUDIO_GUEST_ACCEPTED_ROOM_V1
  const [acceptedAudioGuestRoom, setAcceptedAudioGuestRoom] = useState<string | null>(null);
  const [dismissedCoHostInviteId, setDismissedCoHostInviteId] = useState<string | null>(null);
  const registeredLiveRoomRef = useRef<string | null>(null);
  const registeredLiveRoomIdRef = useRef<string | null>(null);
  const [registeredLiveRoomId, setRegisteredLiveRoomId] = useState<string | null>(null);
  const [acceptedPKHostId, setAcceptedPKHostId] = useState<string | null>(null);
  const [acceptedPKRoom, setAcceptedPKRoom] = useState<{
    roomName: string;
    roomId: string;
  } | null>(null);
  const acceptedHostInvite = useAcceptedCoHost(
    authSession?.user?.id ?? null,
    registeredLiveRoomId ? registeredLiveRoomRef.current : null
  );
  const [activeCoHost, setActiveCoHost] = useState<{ roomName: string; hostId: string; opponentId: string } | null>(null);
  const [pkClosedCoHostInviteId, setPkClosedCoHostInviteId] = useState<string | null>(null);
  const connectedCoHost = activeCoHost ?? (
    acceptedHostInvite && acceptedHostInvite.id !== pkClosedCoHostInviteId
      ? {
          roomName: acceptedHostInvite.room_name,
          hostId: acceptedHostInvite.inviter_id,
          opponentId: acceptedHostInvite.invitee_id,
        }
      : null
  );
  // COHOST_PRE_PK_DISCONNECT_SYNC_V1
  useEffect(() => {
    if (activeTab !== 'SoloLive' || !activeCoHost) return;

    let cancelled = false;

    const checkDisconnect = async () => {
      try {
        const { data, error } = await supabase
          .from('live_invites')
          .select('id, cohost_ended_at')
          .eq('room_name', activeCoHost.roomName)
          .eq('inviter_id', activeCoHost.hostId)
          .eq('invitee_id', activeCoHost.opponentId)
          .eq('invite_type', 'cohost')
          .eq('status', 'accepted')
          .order('responded_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) throw error;
        if (cancelled || !data?.cohost_ended_at) return;

        setPkClosedCoHostInviteId(data.id);
        setActiveCoHost(null);
        setCoHostPKPendingMatchId(null);
        setPkInvitationsVisible(false);
        console.log('[CoHost] Shared disconnect detected - Solo LIVE preserved');
      } catch (error: any) {
        console.warn('[CoHost] Disconnect check failed:', error?.message ?? error);
      }
    };

    void checkDisconnect();
    const interval = setInterval(() => { void checkDisconnect(); }, 2500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeTab, activeCoHost]);
  const liveStartBusyRef = useRef(false);
  const hostLaunchRef = useRef<LiveLaunchTicket | null>(null);
  useEffect(() => () => { hostLaunchRef.current?.cancel(); hostLaunchRef.current = null; }, [authSession?.user?.id]);
  const liveEndBusyRef = useRef(false);

  // SOLO_HOST_SUMMARY_V1
  const [hostLiveSummary, setHostLiveSummary] = useState<{
    durationSeconds: number | null;
    totalUniqueViewers: number | null;
    totalReceivedCoins: number | null;
  } | null>(null);

  const handleStartRegisteredLive = async (
    goalDraft?: LiveGoalDraft | null,
    metadataDraft?: LiveMetadataDraft | null
  ) => {
    console.log('GO_LIVE_STATE:', {
      busy: liveStartBusyRef.current,
      roomRegistered: !!registeredLiveRoomRef.current,
    });
    if (liveStartBusyRef.current || registeredLiveRoomRef.current) return false;

    liveStartBusyRef.current = true;

    const roomName = `live-social-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    try {
      const session = await startLiveRoomSession(roomName, 'solo');
      hostLaunchRef.current?.cancel();
      hostLaunchRef.current = startLiveLaunchTicket(session.hostId, session.roomName);

      // Independent optional setup requests overlap one exact, single-use host token request.
      const activateGoal = async () => {
      if (goalDraft?.items.length) {
        try {
          const { data: goalId, error: goalError } =
            await supabase.rpc('livexa_save_live_goal', {
              p_live_room_id: session.roomId,
              p_description: goalDraft.description,
              p_items: goalDraft.items,
              p_show_on_live: goalDraft.showOnLive,
            });

          if (goalError) throw goalError;

          if (!goalId) {
            throw new Error('Goal activation not confirmed');
          }

          console.log('[LiveGoal] Activated:', goalId);
        } catch (goalError: any) {
          console.warn(
            '[LiveGoal] Activation failed:',
            goalError?.message ?? goalError
          );

          Alert.alert(
            'LIVE Goal',
            'Your LIVE can continue, but the goal could not be confirmed.'
          );
        }
      }
      };

      const activateMetadata = async () => {
      if (metadataDraft) {
        try {
          const result = await activateLivexaLiveMetadata(
            session.roomId,
            session.hostId,
            metadataDraft
          );

          console.log('[LiveMetadata] Activated');

          if (result.coverWarning) {
            Alert.alert(
              'LIVE cover',
              'Your LIVE will continue without a custom cover. ' +
              result.coverWarning
            );
          }
        } catch (error: any) {
          console.warn(
            '[LiveMetadata] Activation failed:',
            error?.message ?? error
          );

          Alert.alert(
            'LIVE setup',
            'LIVE title, topic or cover could not be confirmed.'
          );
        }
      }
      };

      await Promise.all([activateGoal(), activateMetadata()]);
      const currentAuth = await supabase.auth.getSession();
      if (currentAuth.error || currentAuth.data.session?.user.id !== session.hostId) {
        hostLaunchRef.current?.cancel();
        hostLaunchRef.current = null;
        throw new Error('Account changed while preparing LIVE.');
      }

      // FRESH_SOLO_COHOST_RESET_V1
      setActiveCoHost(null);
      setPkClosedCoHostInviteId(null);
      setCoHostPKPendingMatchId(null);
      setAcceptedPKRoom(null);
      setAcceptedPKHostId(null);
      resetHostCameraMode();
      registeredLiveRoomRef.current = session.roomName;
       registeredLiveRoomIdRef.current = session.roomId;
       setRegisteredLiveRoomId(session.roomId);

      setActiveTab('SoloLive');
      // Old-cover cleanup is unrelated to camera and transport initialization.
      setTimeout(() => { if (registeredLiveRoomRef.current === session.roomName) void cleanupOwnEndedLivexaLiveCovers(); }, 2000);
      return true;
    } catch (error: any) {
      hostLaunchRef.current?.cancel();
      hostLaunchRef.current = null;
      Alert.alert('LIVE Setup Error', error?.message ?? 'Unable to register LIVE room.');
      return false;
    } finally {
      liveStartBusyRef.current = false;
    }
  };

  const handleEndRegisteredLive = async () => {
    if (liveEndBusyRef.current) return;
    liveEndBusyRef.current = true;
    hostLaunchRef.current?.cancel();
    hostLaunchRef.current = null;

    try {
      const roomName = registeredLiveRoomRef.current;

      if (roomName) {
        await endLiveRoomSession(roomName);

        void cleanupOwnEndedLivexaLiveCovers();

        let summary: {
          durationSeconds: number | null;
          totalUniqueViewers: number | null;
          totalReceivedCoins: number | null;
        } = {
          durationSeconds: null,
          totalUniqueViewers: null,
          totalReceivedCoins: null,
        };

        try {
          const { data, error } = await supabase.rpc(
            'get_solo_live_summary',
            { p_room_name: roomName }
          );

          if (error) throw error;

          const result = Array.isArray(data) ? data[0] : data;

          if (result) {
            summary = {
              durationSeconds: Number(result.duration_seconds),
              totalUniqueViewers: Number(result.total_unique_viewers),
              totalReceivedCoins: Number(result.total_received_coins),
            };
          }
        } catch (summaryError) {
          console.warn('[SoloHost] Summary unavailable:', summaryError);
        }

        setHostLiveSummary(summary);
      }

      // SOLO_END_COHOST_RESET_V1
      setActiveCoHost(null);
      setPkClosedCoHostInviteId(null);
      setCoHostPKPendingMatchId(null);
      setAcceptedPKRoom(null);
      setAcceptedPKHostId(null);
      registeredLiveRoomRef.current = null;
      registeredLiveRoomIdRef.current = null;
      setRegisteredLiveRoomId(null);
      setActiveTab('For You');
    } catch (error: any) {
      Alert.alert(
        'End LIVE Error',
        error?.message ?? 'Unable to end LIVE room.'
      );
    } finally {
      liveEndBusyRef.current = false;
    }
  };
  const [liveComments, setLiveComments] = useState<LiveComment[]>([]);
  const appendHostGiftComment = useLivexaGiftComments(registeredLiveRoomId ?? acceptedPKRoom?.roomId, setLiveComments);
  const seenPremiumEntranceIdsRef = useRef(new Set<string>());
  React.useEffect(() => {
    setPremiumEntranceQueue([]);
    setActivePremiumEntrance(null);
    seenPremiumEntranceIdsRef.current.clear();
  }, [registeredLiveRoomId]);
  const [premiumEntranceQueue, setPremiumEntranceQueue] =
    useState<PremiumEntranceEvent[]>([]);
  const [activePremiumEntrance, setActivePremiumEntrance] =
    useState<PremiumEntranceEvent | null>(null);
  React.useEffect(() => {
    if (!activePremiumEntrance && premiumEntranceQueue.length > 0) {
      setActivePremiumEntrance(premiumEntranceQueue[0]);
    }
  }, [activePremiumEntrance, premiumEntranceQueue]);


  // SOLO_HOST_REALTIME_COMMENTS_V1
  const soloCommentsChannelRef = useRef<
    ReturnType<typeof createSoloLiveCommentsChannel> | null
  >(null);

  React.useEffect(() => {
    if (!registeredLiveRoomId) return;

    const roomName = registeredLiveRoomRef.current;
    if (!roomName) return;

    let closed = false;
    setLiveComments([]);

    const channel = createSoloLiveCommentsChannel(
      roomName,
      (comment) => {
        if (closed) return;

        setLiveComments(previous => {
          if (previous.some(item => item.id === comment.id)) {
            return previous;
          }

          return [...previous.slice(-49), comment];
        });
      },
      async eventId => {
        if (closed) return;

        const { data, error } = await supabase.rpc(
          'verify_solo_premium_entrance',
          {
            p_event_id: eventId,
            p_room_name: roomName,
          }
        );

        if (closed || error) return;

        const result = Array.isArray(data) ? data[0] : data;

        if (
          !result ||
          result.event_id !== eventId ||
          !Number.isInteger(result.gifter_level) ||
          result.gifter_level < 25 ||
          result.gifter_level > 50
        ) return;

        if (seenPremiumEntranceIdsRef.current.has(eventId)) return;
        seenPremiumEntranceIdsRef.current.add(eventId);

        setPremiumEntranceQueue(previous => {
          if (previous.some(item => item.id === eventId)) {
            return previous;
          }

          return [...previous, {
            id: eventId,
            username: result.display_name || result.username || 'Viewer',
            level: result.gifter_level,
            badgeSource: GIFTER_BADGE_IMAGES[result.gifter_level - 1],
          }];
        });
      }
    );

    soloCommentsChannelRef.current = channel;

    return () => {
      closed = true;

      if (soloCommentsChannelRef.current === channel) {
        soloCommentsChannelRef.current = null;
      }

      void channel.close();
    };
  }, [registeredLiveRoomId]);

  const [liveLikes, setLiveLikes] = useState(0);
    // SOLO_REAL_LIKES_HOST_V1
  // Host displays only the authoritative Supabase LIVE like count.
  const handleLiveLike = () => {
    // Host cannot add likes to their own LIVE.
  };

  React.useEffect(() => {
    if (!registeredLiveRoomId || !['SoloLive', 'BottomLive', 'PKBattle'].includes(activeTab)) return;

    let cancelled = false;
    let busy = false;

    const refreshLikes = async () => {
      if (busy) return;
      busy = true;

      try {
        const { data, error } = await supabase.rpc(
          'get_live_like_count',
          { p_room_id: registeredLiveRoomId }
        );

        if (error) throw error;
        if (!cancelled) setLiveLikes(Number(data ?? 0));
      } catch (error) {
        console.warn('[SoloLive] Likes refresh failed:', error);
      } finally {
        busy = false;
      }
    };

    setLiveLikes(0);
    void refreshLikes();

    const interval = setInterval(() => {
      void refreshLikes();
    }, 2500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [registeredLiveRoomId, activeTab]);
  const handleSendLiveComment = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const channel = soloCommentsChannelRef.current;

    if (!channel) {
      Alert.alert('LIVE Comments', 'Comments are not connected.');
      return;
    }

    void channel.send({
      id: "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.floor(Math.random() * 16); return (c === "x" ? r : ((r & 3) | 8)).toString(16); }),
      text: trimmed,
      username: liveProfile.username,
      displayName: liveProfile.displayName,
      avatarUrl: liveProfile.avatarUrl,
      gifterLevel: liveProfile.gifterLevel,
    }).catch(error => {
      Alert.alert(
        'LIVE Comments',
        String(error?.message ?? error)
      );
    });
  };
  const [selectedCreateVideoUri, setSelectedCreateVideoUri] = useState<string | null>(null);
  const [createVideoColorResult, setCreateVideoColorResult] = useState<{
    sourceUri: string; outputUri: string; color: LvFilter; userId: string;
  } | null>(null);
  const [photoDraft, setPhotoDraft] = useState<{uri: string | null; gallery: boolean}>({uri:null,gallery:false});
  const [openedCreationDraft,setOpenedCreationDraft]=useState<DraftRecord|null>(null);
  const [videoDraftPost,setVideoDraftPost]=useState<DraftPostFields|null>(null);
  const creationOwnerRef=useRef<string|null>(authSession?.user?.id??null);
  const previousCreationOwnerRef=useRef<string|null>(authSession?.user?.id??null);
  creationOwnerRef.current=authSession?.user?.id??null;
  const ownerCreationDraft=openedCreationDraft?.owner===authSession?.user?.id?openedCreationDraft:null;
  useEffect(()=>{
    const owner=authSession?.user?.id??null;
    if(previousCreationOwnerRef.current!==owner){
      previousCreationOwnerRef.current=owner;
      setOpenedCreationDraft(null);setVideoDraftPost(null);
      setCreateVideoColorResult(null);setSelectedCreateVideoUri(null);
      setPhotoDraft({uri:null,gallery:false});
      setActiveTab(tab=>['Create','CreateDrafts','CreateVideo','CreatePhoto','EditVideo','PostVideo'].includes(tab)?'For You':tab);
    }
  },[authSession?.user?.id]);
  const ownerVideoDraft=ownerCreationDraft?.data.kind==='video'?ownerCreationDraft.data:null;
  const clearCreationDraft=()=>{setOpenedCreationDraft(null);setVideoDraftPost(null);};
  const showCreationDrafts=()=>{
    if(creationOwnerRef.current!==authSession?.user?.id)return;
    clearCreationDraft();setCreateVideoColorResult(null);setSelectedCreateVideoUri(null);
    setPhotoDraft({uri:null,gallery:false});setActiveTab('CreateDrafts');
  };
  const openCreationDraft=(record:DraftRecord)=>{
    if(record.owner!==creationOwnerRef.current)return;
    setOpenedCreationDraft(record);
    setCreateVideoColorResult(null);
    if(record.data.kind==='photo'){
      setSelectedCreateVideoUri(null);setVideoDraftPost(null);
      setPhotoDraft({uri:null,gallery:false});setActiveTab('CreatePhoto');
      return;
    }
    const source=draftFile(record,record.data.source);
    setSelectedCreateVideoUri(source);setVideoDraftPost(record.data.post);
    if(record.data.stage==='post'&&record.data.output){
      setCreateVideoColorResult({sourceUri:source,outputUri:draftFile(record,record.data.output),color:record.data.color,userId:record.owner});
      setActiveTab('PostVideo');
    }else setActiveTab('EditVideo');
  };
  const saveCreationVideoDraft=async(input:VideoDraftInput)=>{
    const owner=authSession?.user?.id;
    if(!owner)throw new Error('Sign in to save drafts.');
    await saveVideoDraft(owner,{...input,post:input.post??videoDraftPost??ownerVideoDraft?.post},ownerCreationDraft?.id);
    showCreationDrafts();
  };
  const removePublishedCreationDraft=async()=>{
    if(ownerCreationDraft&&authSession?.user?.id===ownerCreationDraft.owner){
      try{await deleteDraft(ownerCreationDraft.owner,ownerCreationDraft.id);}catch{console.warn('[Drafts] Published video draft cleanup failed');}
    }
  };


  const handlePickCreateVideo = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Gallery Access', 'Allow photo and video access to select a video.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        clearCreationDraft();setCreateVideoColorResult(null);
        setSelectedCreateVideoUri(result.assets[0].uri);
        setActiveTab('CreateVideo');
      }
    } catch (error: any) {
      console.warn('CREATE_GALLERY_PICKER_ERROR:', error?.message ?? error);
      Alert.alert('Gallery Error', 'Unable to open your video gallery. Please try again.');
    }
  };
  const [showSearch, setShowSearch] = useState(false);
  const [searchLiveTarget, setSearchLiveTarget] =
    useState<LivexaSearchLiveTarget | null>(null);

  const [integratedLiveOrigin, setIntegratedLiveOrigin] =
    useState<'Inbox' | 'For You' | 'Following' | null>(null);

  const openIntegratedLive = React.useCallback((
    target: LivexaSearchLiveTarget,
    origin: 'Inbox' | 'For You' | 'Following'
  ) => {
    if (presenceUserId !== target.userId || target.hostId === target.userId) return;

    setSharedLiveRoomName(null);
    setIntegratedLiveOrigin(origin);
    setSearchLiveTarget(target);
    setActiveTab('Live');
  }, [presenceUserId]);
  const [pkInvitationsVisible, setPkInvitationsVisible] = useState(false);
  // COHOST PK BRIDGE: invitation is distinct from co-host connection.
  // Reuse PKBattleScreen only once a PK invitation has been accepted.
  const [coHostPKPendingMatchId, setCoHostPKPendingMatchId] = useState<string | null>(null);
  const coHostPKCreatingRef = useRef(false);

  // PK_BILATERAL_REQUEST_V1: Either verified Co-Host can invite; DB decides.
  const startPKWithConnectedCoHost = async () => {
    if (!connectedCoHost?.roomName || !authSession?.user?.id) {
      Alert.alert('PK Match', 'An active Co-host session is required.');
      return;
    }
    if (coHostPKCreatingRef.current) return;
    coHostPKCreatingRef.current = true;
    try {
      const { data, error } = await supabase.rpc('request_connected_pk_match', {
        p_room_name: connectedCoHost.roomName,
      });
      if (error) throw error;
      const result = data as {
        outcome?: 'created' | 'outgoing_pending' | 'incoming_pending' | 'active';
        matchId?: string;
        roomId?: string;
        hostId?: string;
      } | null;
      if (!result?.matchId || !result.roomId || result.hostId !== connectedCoHost.hostId) {
        throw new Error('PK room verification failed');
      }
      if (result.outcome === 'incoming_pending') {
        setPkInvitationsVisible(true);
      } else if (result.outcome === 'active') {
        Alert.alert('PK Match', 'A PK match is already active in this Co-host LIVE.');
      } else if (result.outcome === 'created' || result.outcome === 'outgoing_pending') {
        setCoHostPKPendingMatchId(result.matchId);
        setAcceptedPKHostId(result.hostId);
        Alert.alert('PK Invitation', 'Waiting for the other creator to accept.');
      } else {
        throw new Error('Unexpected PK invitation response');
      }
    } catch (error: any) {
      console.warn('[ConnectedPK] Invitation failed', error);
      Alert.alert('PK Match', error?.message ?? 'Unable to send invitation');
    } finally {
      coHostPKCreatingRef.current = false;
    }
  };
  useEffect(() => {
    if (!coHostPKPendingMatchId || !connectedCoHost || activeTab !== 'SoloLive') return;
    let cancelled = false;
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      try {
        const { data, error } = await supabase.from('pk_matches')
          .select('status, host_id, opponent_id, room_id, opponent_live_room_id')
          .eq('id', coHostPKPendingMatchId).single();
        if (error) throw error;
        if (cancelled) return;
        if (data?.status === 'active') {
          const ownId = authSession?.user?.id;
          const ownRoom = registeredLiveRoomRef.current;
          const ownRoomId = registeredLiveRoomIdRef.current;
          if (!ownId || !ownRoom || !ownRoomId ||
              data.host_id !== connectedCoHost.hostId ||
              data.opponent_id !== connectedCoHost.opponentId ||
              ![data.host_id, data.opponent_id].includes(ownId)) {
            throw new Error('PK origin verification failed');
          }
          // The opponent may be the initiator, not just the acceptor.
          if (ownId === data.opponent_id && data.opponent_live_room_id !== ownRoomId) {
            const { data: bound, error: bindError } = await supabase.rpc(
              'pk_bind_opponent_live_room',
              { p_match_id: coHostPKPendingMatchId, p_room_name: ownRoom }
            );
            if (bindError || bound !== true) throw bindError ?? new Error('PK opponent origin not bound');
          }
          if (cancelled || registeredLiveRoomIdRef.current !== ownRoomId) return;
          setCoHostPKPendingMatchId(null);
          setAcceptedPKRoom({ roomId: data.room_id, roomName: connectedCoHost.roomName });
          setAcceptedPKHostId(data.host_id);
          setActiveTab('PKBattle');
        } else if (
          data?.status === 'ended' ||
          data?.status === 'cancelled' ||
          data?.status === 'rejected'
        ) {
          setCoHostPKPendingMatchId(null);
        }
      } catch (error) {
        console.warn('[CoHostPK] Match status read failed', error);
      } finally {
        busy = false;
      }
    };
    void check();
    const interval = setInterval(() => { void check(); }, 2500);
    return () => { cancelled = true; clearInterval(interval); };
  }, [coHostPKPendingMatchId, connectedCoHost?.roomName, activeTab]);

  // While the invited creator is in the SoloLive early-return branch,
  // the old home-screen PK modal is not mounted. Detect PK invitations here.
  useEffect(() => {
    if (activeTab !== 'SoloLive' || !connectedCoHost || !authSession?.user?.id) return;
    let cancelled = false;
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      try {
        const invites = await getPendingPKInvitations(authSession.user.id);
        for (const match of invites) {
          // PK_BIDIRECTIONAL_RECEIVER_V1
          const pair = [connectedCoHost.hostId, connectedCoHost.opponentId];
          if (
            match.host_id === match.opponent_id ||
            !pair.includes(match.host_id) ||
            !pair.includes(match.opponent_id)
          ) continue;

          const { data: pkRoom, error: roomError } = await supabase
            .from('live_rooms')
            .select('room_name, host_id, status')
            .eq('id', match.room_id)
            .maybeSingle();

          if (roomError || !pkRoom ||
              pkRoom.host_id !== match.host_id ||
              pkRoom.status !== 'active') continue;

          if (match.host_id === connectedCoHost.hostId &&
              pkRoom.room_name !== connectedCoHost.roomName) continue;

          if (!cancelled) {
            setPkInvitationsVisible(true);
            return;
          }
        }
      } catch (error) {
        if (!cancelled) console.warn('[CoHostPK] Invitation read failed', error);
      } finally {
        busy = false;
      }
    };
    void check();
    const interval = setInterval(() => { void check(); }, 3500);
    return () => { cancelled = true; clearInterval(interval); };
  }, [activeTab, connectedCoHost?.roomName, connectedCoHost?.hostId, authSession?.user?.id]);

  const [selectedChat, setSelectedChat] = useState<InboxItem | null>(null);
  const [discoverCreatorsReturnTab, setDiscoverCreatorsReturnTab] = useState('Following');
  const [storyReturnTab, setStoryReturnTab] = useState<'Create' | 'Inbox'>('Create');
  const [profileReturnTab, setProfileReturnTab] = useState('Following');
  const [profileSettingsVisible, setProfileSettingsVisible] = useState(false);

  // LIVEXA_UNIVERSAL_PUSH_NAVIGATION_V1
  const [pushPostTarget, setPushPostTarget] = useState<{
    postId: string;
    recipientId: string;
    eventId: string;
    openComments: boolean;
  } | null>(null);

  const [pushActivityTarget, setPushActivityTarget] = useState<{
    notificationId: string;
    recipientId: string;
    eventId: string;
  } | null>(null);

  const [pushLiveTarget, setPushLiveTarget] = useState<{
    roomId: string;
    roomName: string;
    hostId: string;
    recipientId: string;
    eventId: string;
  } | null>(null);

  const [pushFeedKey, setPushFeedKey] = useState('normal-feed');

  const pushAccountRef = useRef<string | null>(null);

  const pushCanNavigateRef = useRef(false);

  const pushNavigateRef = useRef<(
    target: LivexaPushNavigationTarget,
    event: LivexaAuthorizedPushTap
  ) => boolean>(() => false);

  const pushCoordinatorRef = useRef<
    ReturnType<typeof createLivexaPushTapCoordinator> | null
  >(null);

  pushAccountRef.current = authSession?.user?.id ?? null;

  pushCanNavigateRef.current = Boolean(
    authSession?.user?.id &&
    pushSessionId &&
    pushSessionReady &&
    !registeredLiveRoomRef.current &&
    !registeredLiveRoomId &&
    !acceptedAudioGuestRoom &&
    !acceptedPKRoom &&
    !connectedCoHost &&
    !liveStartBusyRef.current &&
    !liveEndBusyRef.current &&
    !profileSettingsVisible &&
    !['SoloLive','MultiGuest','PKBattle','Create','CreateStory','CreateVideo','CreatePhoto','EditVideo','PostVideo','CreateDrafts'].includes(activeTab)
  );

  pushNavigateRef.current = (target, event) => {

    if (
      !pushCanNavigateRef.current ||
      registeredLiveRoomRef.current ||
      liveStartBusyRef.current ||
      liveEndBusyRef.current ||
      pushAccountRef.current !== event.recipientId ||
      pushSessionRef.current?.userId !== event.recipientId ||
      pushSessionRef.current?.sessionId !== event.sessionId
    ) return false;

    setPushPostTarget(null);
    setPushActivityTarget(null);
    setPushLiveTarget(null);

    switch (target.screen) {

      case 'Chat':
        setSelectedChat(target.contact);
        setActiveTab('Chat');
        return true;

      case 'Profile':
        setSelectedProfileUserId(target.userId);
        setProfileReturnTab('Inbox');
        setActiveTab('Profile');
        return true;

      case 'Post':
        setPushFeedKey(event.eventId);
        setPushPostTarget({
          postId: target.postId,
          recipientId: event.recipientId,
          eventId: event.eventId,
          openComments: target.openComments,
        });
        setActiveTab('For You');
        return true;

      case 'Activity':
        setPushActivityTarget({
          notificationId: target.notificationId,
          recipientId: event.recipientId,
          eventId: event.eventId,
        });
        setActiveTab('Inbox');
        return true;

      case 'Live':
        setIntegratedLiveOrigin(null);
        setSharedLiveRoomName(null);
        setPushLiveTarget({
          roomId: target.host.roomId,
          roomName: target.host.roomName,
          hostId: target.host.hostId,
          recipientId: event.recipientId,
          eventId: event.eventId,
        });
        setActiveTab('Live');
        return true;

      default:
        return false;
    }
  };

  useEffect(() => {

    const coordinator = createLivexaPushTapCoordinator(
      () => pushCanNavigateRef.current,
      (target, event) => pushNavigateRef.current(target, event)
    );

    pushCoordinatorRef.current = coordinator;

    return () => {
      coordinator.dispose();
      pushCoordinatorRef.current = null;
    };

  }, []);

  useEffect(() => {

    pushCoordinatorRef.current?.reset();

    setPushPostTarget(null);
    setPushActivityTarget(null);
    setPushLiveTarget(null);
    setPushFeedKey('normal-feed');

  }, [authSession?.user?.id, pushSessionId]);

  useEffect(() => {

    if (!pushCanNavigateRef.current) return;

    void pushCoordinatorRef.current?.resumeDeferred();

  }, [
    activeTab,
    registeredLiveRoomId,
    acceptedAudioGuestRoom,
    acceptedPKRoom,
    connectedCoHost,
    profileSettingsVisible,
    pushSessionReady,
    pushSessionId,
  ]);

  // LIVEXA_PUSH_RESPONSE_LIFECYCLE_V1
  useEffect(() => {

    const userId = authSession?.user?.id;

    if (!userId || !pushSessionId) return;

    const sessionId = pushSessionId;

    // Keep disabled until controlled native activation.
    const PUSH_RESPONSE_ENABLED = true;

    let cancelled = false;

    const stop = startLivexaPushResponseListener(
      PUSH_RESPONSE_ENABLED,
      async (payload) => {

        if (
          cancelled ||
          pushAccountRef.current !== userId ||
          pushSessionRef.current?.userId !== userId ||
          pushSessionRef.current?.sessionId !== sessionId
        ) return false;

        const coordinator = pushCoordinatorRef.current;

        if (!coordinator) return false;

        return coordinator.handleTap(payload);

      }
    );

    return () => {
      cancelled = true;
      stop();
      pushCoordinatorRef.current?.reset();
    };

  }, [authSession?.user?.id, pushSessionId]);

  const consumePushActivity = React.useCallback((eventId: string) => {
    setPushActivityTarget(current =>
      current?.eventId === eventId ? null : current
    );
  }, []);

  const consumePushLive = React.useCallback((eventId: string) => {
    setPushLiveTarget(current =>
      current?.eventId === eventId ? null : current
    );
  }, []);

  const consumePushPost = React.useCallback((_eventId: string) => {
    // Keep the loaded target stable until the feed is left.
    // Clearing it here would reload the ordinary feed.
  }, []);

  useEffect(() => {

    if (activeTab !== 'For You') {
      setPushPostTarget(null);
      setPushFeedKey('normal-feed');
    }

    if (activeTab !== 'Inbox') {
      setPushActivityTarget(null);
    }

    if (activeTab !== 'Live') {
      setPushLiveTarget(null);
      setIntegratedLiveOrigin(null);
    }

  }, [activeTab]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeTab === 'CreateDrafts') { setActiveTab('Create'); return true; }
      if (activeTab === 'Chat') {
        setActiveTab('Inbox');
        return true;
      }

      if (activeTab !== 'For You') {
        setActiveTab('For You');
        return true;
      }

      return false;
    });

    return () => subscription.remove();
  }, [activeTab]);


  const handleStartChat = async (targetUserId: string) => {
    if (!targetUserId || targetUserId === authSession?.user?.id) return;

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const currentUserId = authData.user?.id;
      if (!currentUserId) throw new Error('Please sign in again to send a message.');

      const { data: conversationId, error: conversationError } = await supabase.rpc(
        'livexa_get_or_create_direct_chat',
        { p_target_user_id: targetUserId },
      );
      if (conversationError) throw conversationError;
      if (!conversationId || typeof conversationId !== 'string') throw new Error('Conversation ID was not created.');

      const { data: targetProfile, error: targetProfileError } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', targetUserId)
        .single();
      if (targetProfileError) throw targetProfileError;

      setSelectedChat({
        id: conversationId,
        kind: 'chat',
        category: 'Chats',
        name: targetProfile.display_name?.trim() || targetProfile.username?.trim() || 'User',
        preview: 'No messages yet',
        time: 'now',
        unread: 0,
        avatarUrl: targetProfile.avatar_url ?? undefined,
        userId: targetUserId,
        conversationId,
      });
      setActiveTab('Chat');
    } catch (error: any) {
      console.error('START_REAL_CHAT_ERROR:', error?.message ?? error);
      Alert.alert('Unable to start chat', error?.message ?? 'Please try again.');
    }
  };

  // PERF01E: stable feed and navigation props across unrelated root updates.
  const feedIsFollowing = activeTab === 'Following' || (activeTab === 'Live' && integratedLiveOrigin === 'Following');
  const navHome = React.useCallback(() => setActiveTab('For You'), []);
  const navFollowing = React.useCallback(() => setActiveTab('Following'), []);
  const navInbox = React.useCallback(() => setActiveTab('Inbox'), []);
  const navProfile = React.useCallback(() => { setSelectedProfileUserId(null); setActiveTab('Profile'); }, [setSelectedProfileUserId]);
  const feedSearch = React.useCallback(() => setShowSearch(true), []);
  const feedPremium = React.useCallback(() => setActiveTab('Premium'), []);
  const feedLive = React.useCallback(() => setActiveTab('Live'), []);
  const feedPeople = React.useCallback(() => setActiveTab('FollowingPeople'), []);
  const feedDiscover = React.useCallback(() => { setDiscoverCreatorsReturnTab('Following'); setActiveTab('DiscoverCreators'); }, []);
  const feedOpenLive = React.useCallback((target: LivexaSearchLiveTarget) => openIntegratedLive(target, feedIsFollowing ? 'Following' : 'For You'), [openIntegratedLive, feedIsFollowing]);
  const feedOpenProfile = React.useCallback((userId: string) => {
    setSelectedProfileUserId(userId);
    if (feedIsFollowing) setProfileReturnTab('Following');
    setActiveTab('Profile');
  }, [setSelectedProfileUserId, feedIsFollowing]);

  // LIVEXA_POLICY_SECURE_LOGOUT_V1
  const policyLogoutBusyRef = useRef(false);

  const logoutFromPolicyGate = async () => {
    if (policyLogoutBusyRef.current) return;

    policyLogoutBusyRef.current = true;

    try {
      const closed = await deactivateLivexaPushDevice();

      if (!closed) {
        console.warn('[PolicyLogout] Server session closure unavailable');
      }

      const { error } = await supabase.auth.signOut({
        scope: 'local',
      });

      if (error) throw error;

      if (!closed) {
        Alert.alert(
          'Logged out',
          'Device session cleanup could not be confirmed.'
        );
      }
    } catch {
      Alert.alert(
        'Unable to log out',
        'Please check your connection and try again.'
      );
    } finally {
      finishLivexaPushLogout();
      policyLogoutBusyRef.current = false;
    }
  };

  if (!authChecked) {
    return (
      <View style={{ flex: 1, backgroundColor: '#020506', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#19F45B" />
      </View>
    );
  }

  if (!authSession) {
    return <AuthScreen />;
  }
  if (
    policyGate.userId !== policyUserId ||
    policyGate.accessToken !== policyAccessToken ||
    !policyAccessToken ||
    policyGate.status === 'checking'
  ) {
    return (
      <View style={{
        flex: 1,
        backgroundColor: '#080B12',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <ActivityIndicator size="large" color="#19F45B" />
      </View>
    );
  }

  if (policyGate.status === 'error') {
    return (
      <View style={{
        flex: 1,
        backgroundColor: '#080B12',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
      }}>
        <Text style={{
          color: '#FFFFFF',
          fontSize: 20,
          fontWeight: '800',
          marginBottom: 14,
        }}>
          Unable to verify access
        </Text>

        <Text style={{
          color: '#9CA8B5',
          textAlign: 'center',
          marginBottom: 24,
        }}>
          Please check your connection and try again.
        </Text>

        <Pressable
          onPress={() => setPolicyGateReload(v => v + 1)}
          style={{
            backgroundColor: '#19F45B',
            paddingHorizontal: 32,
            paddingVertical: 15,
            borderRadius: 14,
          }}
        >
          <Text style={{
            color: '#031008',
            fontWeight: '900',
          }}>
            Try again
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            void logoutFromPolicyGate();
          }}
          style={{ padding: 20 }}
        >
          <Text style={{ color: '#9CA8B5' }}>
            Log out
          </Text>
        </Pressable>
      </View>
    );
  }

  if (policyGate.status === 'required') {
    return (
      <LivexaPolicyAcceptanceScreen
        key={policySessionKey}
        onAccepted={() => {
          setPolicyGateReload(v => v + 1);
        }}
        onLogout={() => {
          void logoutFromPolicyGate();
        }}
      />
    );
  }

  // SOLO_HOST_SUMMARY_SCREEN_V1
  if (hostLiveSummary) {
    const duration = hostLiveSummary.durationSeconds;
    const durationText = duration === null
      ? 'Unavailable'
      : `${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m ${duration % 60}s`;

    return (
      <View style={{
        flex: 1,
        backgroundColor: '#080610',
        justifyContent: 'center',
        paddingHorizontal: 28,
      }}>
        <Text style={{
          color: '#FF3B80',
          fontSize: 16,
          textAlign: 'center',
          fontWeight: '700',
          marginBottom: 14,
        }}>
          LIVE ENDED
        </Text>

        <Text style={{
          color: '#FFFFFF',
          fontSize: 32,
          fontWeight: '800',
          textAlign: 'center',
          marginBottom: 10,
        }}>
          Your LIVE Summary
        </Text>

        <Text style={{
          color: '#A7A1BA',
          textAlign: 'center',
          fontSize: 14,
          marginBottom: 38,
        }}>
          Thank you for going LIVE!
        </Text>

        <View style={{
          backgroundColor: '#171321',
          borderRadius: 24,
          padding: 24,
          gap: 26,
          borderWidth: 1,
          borderColor: '#34243F',
        }}>
          <View>
            <Text style={{ color: '#A7A1BA', fontSize: 14 }}>
              Total Unique Viewers
            </Text>
            <Text style={{
              color: '#FFFFFF',
              fontSize: 34,
              fontWeight: '800',
              marginTop: 5,
            }}>
              {hostLiveSummary.totalUniqueViewers === null
                ? 'Unavailable'
                : hostLiveSummary.totalUniqueViewers.toLocaleString()}
            </Text>
          </View>

          <View>
            <Text style={{ color: '#A7A1BA', fontSize: 14 }}>
              LIVE Duration
            </Text>
            <Text style={{
              color: '#FFFFFF',
              fontSize: 28,
              fontWeight: '700',
              marginTop: 5,
            }}>
              {durationText}
            </Text>
          </View>

          <View>
            <Text style={{ color: '#A7A1BA', fontSize: 14 }}>
              Gift Coins Received
            </Text>
            <Text style={{
              color: '#FFD66B',
              fontSize: 34,
              fontWeight: '800',
              marginTop: 5,
            }}>
              {hostLiveSummary.totalReceivedCoins === null
                ? 'Unavailable'
                : hostLiveSummary.totalReceivedCoins.toLocaleString()}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => setHostLiveSummary(null)}
          style={{
            backgroundColor: '#FE2C55',
            paddingVertical: 17,
            borderRadius: 28,
            alignItems: 'center',
            marginTop: 36,
          }}
        >
          <Text style={{
            color: '#FFFFFF',
            fontWeight: '800',
            fontSize: 17,
          }}>
            Done
          </Text>
        </Pressable>
      </View>
    );
  }
  if (activeTab === 'CreateStory') {
    return (
      <View style={{ flex: 1, backgroundColor: '#080808' }}>
        <StoryComposer
          onClose={() => setActiveTab(storyReturnTab)}
          onPublished={() => Alert.alert('Story published', 'Your story is available for 24 hours.')}
          avatarUrl={liveProfile.avatarUrl}
          onPostMode={() => setActiveTab('Create')}
          onLive={() => setActiveTab('LiveSetup')}
        />
      </View>
    );
  }
  if (activeTab === 'DiscoverCreators') {
    return (
      <DiscoverCreatorsScreen
        onClose={() => setActiveTab(discoverCreatorsReturnTab)}
        onOpenProfile={(userId) => {
          setSelectedProfileUserId(userId);
          setProfileReturnTab('DiscoverCreators');
          setActiveTab('Profile');
        }}
      />
    );
  }
  if (activeTab === 'LiveSetup') {
    return (
      <LiveSetupScreen
        onClose={() => setActiveTab('Create')}
        onGoLive={handleStartRegisteredLive}
      />
    );
  }

  if (activeTab === 'SoloLive') {
    return (
      <>
      <SoloLiveScreen
        onClose={() => {
          if (activeCoHost && !registeredLiveRoomId) {
            setActiveCoHost(null);
            setActiveTab('For You');
          } else {
            void handleEndRegisteredLive();
          }
        }}
        liveKitRoomName={registeredLiveRoomRef.current}
        hostLaunchTicket={hostLaunchRef.current ?? undefined}
        connectedCoHost={connectedCoHost}
        rankingHostUserId={authSession?.user?.id ?? null}
        profileUserId={authSession?.user?.id ?? null}

        onGuests={async () => {
  const roomName = registeredLiveRoomRef.current;
  if (!roomName) return;

  try {
    const { data, error } = await supabase.rpc('set_live_room_mode', {
      p_room_name: roomName,
      p_mode: 'multiGuest',
    });

    if (error) throw error;
    if (data !== true) throw new Error('LIVE mode update was not accepted');

    setActiveTab('BottomLive');
  } catch (error: any) {
    Alert.alert('Multi-Guest', error?.message ?? 'Could not switch LIVE mode');
  }
}}
        // COHOST_LEAVE_TOOLBAR_V1
        onLeaveCoHost={() => {
          Alert.alert(
            'Leave Co-host',
            'Leave Co-hosting and return both hosts to their Solo LIVE sessions?',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Leave',
                onPress: () => {
                  void (async () => {
                    try {
                      const cohost = connectedCoHost;
                      if (!cohost) throw new Error('Co-host session not found');

                      const { data: invite, error: findError } = await supabase
                        .from('live_invites')
                        .select('id')
                        .eq('room_name', cohost.roomName)
                        .eq('inviter_id', cohost.hostId)
                        .eq('invitee_id', cohost.opponentId)
                        .eq('invite_type', 'cohost')
                        .eq('status', 'accepted')
                        .is('cohost_ended_at', null)
                        .order('responded_at', { ascending: false })
                        .limit(1)
                        .maybeSingle();

                      if (findError) throw findError;
                      if (!invite?.id) throw new Error('Active Co-host invitation not found');

                      const { data, error } = await supabase.rpc(
                        'pk_disconnect_cohost',
                        { p_invite_id: invite.id }
                      );

                      if (error) throw error;
                      if (data !== true) throw new Error('Co-host disconnect not confirmed');

                      setPkClosedCoHostInviteId(invite.id);
                      setActiveCoHost(null);
                      setCoHostPKPendingMatchId(null);
                      setPkInvitationsVisible(false);
                      setActiveTab('SoloLive');

                      console.log('[CoHostLeave] Returned to original Solo LIVE');
                    } catch (error: any) {
                      Alert.alert(
                        'Leave Co-host',
                        error?.message ?? 'Unable to disconnect Co-host session'
                      );
                    }
                  })();
                },
              },
            ]
          );
        }}
        onStartPK={() => {
          if (connectedCoHost) { void startPKWithConnectedCoHost(); }
          else {
  Alert.alert(
    'PK Match',
    'Connect with another host before starting PK.'
  );
}
        }}
        liveComments={liveComments}
        onVerifiedGiftComment={appendHostGiftComment}
        premiumEntranceEvent={activePremiumEntrance}
        onPremiumEntranceComplete={id => {
          setPremiumEntranceQueue(previous =>
            previous.filter(item => item.id !== id)
          );
          setActivePremiumEntrance(current =>
            current?.id === id ? null : current
          );
        }}
        onSendComment={handleSendLiveComment}
        liveLikes={liveLikes}
        onLiveLike={handleLiveLike}
        username={liveProfile.username}
        displayName={liveProfile.displayName}
        avatarUrl={liveProfile.avatarUrl}
        gifterLifetimeCoins={liveProfile.lifetimeGiftCoins}
      />
      <CoHostIncomingInviteModal
        visible={!!pendingCoHostInvite && pendingCoHostInvite.id !== dismissedCoHostInviteId}
        pendingInvite={pendingCoHostInvite}
        onClose={() => setDismissedCoHostInviteId(pendingCoHostInvite?.id ?? null)}
        onAccepted={(invite) => {
          setActiveCoHost({
            roomName: invite.room_name,
            hostId: invite.inviter_id,
            opponentId: invite.invitee_id,
          });
          setDismissedCoHostInviteId(invite.id);
          setActiveTab('SoloLive');
        }}
      />
      <PKIncomingInviteModal
        visible={pkInvitationsVisible}
        hostId={connectedCoHost?.hostId}
        roomName={connectedCoHost?.roomName}
        coHostOpponentId={connectedCoHost?.opponentId}
        onClose={() => setPkInvitationsVisible(false)}
        onAccepted={(match) => {
          // PK_OPPONENT_ORIGINAL_ROOM_BIND_V1
          void (async () => {
            try {
              const cohost = connectedCoHost;
              const originalRoom = registeredLiveRoomRef.current;

              // PK_BIDIRECTIONAL_ACCEPT_BIND_V1
              const currentUserId = authSession?.user?.id;

              if (
                !cohost ||
                match.host_id !== cohost.hostId ||
                match.opponent_id !== cohost.opponentId ||
                !currentUserId ||
                ![cohost.hostId, cohost.opponentId].includes(currentUserId)
              ) {
                throw new Error('Current Co-host session does not match PK invitation');
              }

              if (!originalRoom || !registeredLiveRoomId) {
                throw new Error('Your original Solo LIVE room is unavailable');
              }

              // The shared-room host is already mapped by match.room_id.
              // Only the original Co-host opponent binds their own Solo room.
              if (currentUserId === cohost.opponentId) {
                const { data, error } = await supabase.rpc(
                  'pk_bind_opponent_live_room',
                  {
                    p_match_id: match.id,
                    p_room_name: originalRoom,
                  }
                );

                if (error) throw error;
                if (data !== true) {
                  throw new Error('Opponent LIVE room binding not confirmed');
                }
              }

              console.log('[PKRoomBind] PK participants verified');

              setAcceptedPKRoom({
                roomId: match.room_id,
                roomName: cohost.roomName,
              });
              setAcceptedPKHostId(match.host_id);
              setPkInvitationsVisible(false);
              setActiveTab('PKBattle');

            } catch (error: any) {
              console.warn('[PKRoomBind] Failed:', error?.message ?? error);
              Alert.alert(
                'PK Match',
                error?.message ?? 'Unable to verify original Solo LIVE room'
              );
            }
          })();
        }}
      />
      </>
    );
  }

  // AUDIO_GUEST_LIVE_ROUTE_V1
  if (activeTab === 'AudioGuestLive' && acceptedAudioGuestRoom) {
    return (
      <AudioGuestLiveKitRoom roomName={acceptedAudioGuestRoom}>
        <View style={{
          flex: 1,
          backgroundColor: '#05070A',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}>
          <Text style={{
            color: '#FFFFFF',
            fontSize: 22,
            fontWeight: '800',
            marginBottom: 12,
          }}>
            Audio Guest Connected
          </Text>
          <Text style={{
            color: '#AAB8B5',
            textAlign: 'center',
            marginBottom: 24,
          }}>
            Audio-only guest seat. Camera disabled.
            Microphone is initially muted.
          </Text>
          {/* AUDIO_GUEST_MIC_BUTTON_V1 */}
          <AudioGuestMicControl />
          <Pressable
            onPress={async () => {
              // AUDIO_GUEST_LEAVE_API_V1
              try {
                const { data, error } = await supabase.auth.getSession();

                if (error || !data.session?.access_token ||
                    !data.session.user?.id) {
                  throw new Error('Please sign in again.');
                }

                const response = await fetch(
                  (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/audio-guests/remove',
                  {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify({
                      roomName: acceptedAudioGuestRoom,
                      guestUserId: data.session.user.id,
                    }),
                  }
                );

                const result = await response.json().catch(() => ({}));

                if (!response.ok) {
                  throw new Error(
                    result?.error || 'Could not leave audio room.'
                  );
                }

                setAcceptedAudioGuestRoom(null);
                setActiveTab('For You');
              } catch (error: any) {
                Alert.alert(
                  'Leave Audio Room',
                  error?.message || 'Unable to leave. Please try again.'
                );
              }
            }}
            style={{
              backgroundColor: '#354247',
              borderRadius: 14,
              paddingHorizontal: 24,
              paddingVertical: 14,
            }}
          >
            <Text style={{
              color: '#FFFFFF',
              fontWeight: '700',
            }}>
              Leave Audio Room
            </Text>
          </Pressable>
        </View>
      </AudioGuestLiveKitRoom>
    );
  }
  if (activeTab === 'BottomLive') {
    return (
      <BottomLiveScreen
            hostProfileUserId={authSession?.user?.id ?? null}
            onEndLive={() => { void handleEndRegisteredLive(); }}
        sharedLiveRoomName={registeredLiveRoomRef.current}
        onClose={async () => {
          const roomName = registeredLiveRoomRef.current;
          if (!roomName) {
            Alert.alert('Solo Live', 'Active LIVE room not found');
            return;
          }

          try {
            const { data, error } = await supabase.rpc('set_live_room_mode', {
              p_room_name: roomName,
              p_mode: 'solo',
            });

            if (error) throw error;
            if (data !== true) {
              throw new Error('LIVE mode update failed');
            }

            setActiveTab('SoloLive');
          } catch (error: any) {
            Alert.alert('Solo Live', error?.message ?? 'Mode switch failed');
          }
        }}
        onStartPK={() => Alert.alert(
  'PK Match',
  'Connect with another host before starting PK.'
)}
        liveComments={liveComments}
        onVerifiedGiftComment={appendHostGiftComment}
        premiumEntranceEvent={activePremiumEntrance}
        onPremiumEntranceComplete={id => {
          setPremiumEntranceQueue(previous =>
            previous.filter(item => item.id !== id)
          );
          setActivePremiumEntrance(current =>
            current?.id === id ? null : current
          );
        }}
        onSendComment={handleSendLiveComment}
        liveLikes={liveLikes}
        onLiveLike={handleLiveLike}
        username={liveProfile.username}
        displayName={liveProfile.displayName}
        avatarUrl={liveProfile.avatarUrl}
        gifterLifetimeCoins={liveProfile.lifetimeGiftCoins}
      />
    );
  }

  if (activeTab === 'PKBattle') {
    return (
      <PKBattleScreen
        liveGoalRoomId={registeredLiveRoomId}
        pkGiftHostIds={[
          connectedCoHost?.hostId,
          connectedCoHost?.opponentId,
          acceptedPKHostId,
          authSession?.user?.id,
        ]}
        pkLocalHostId={authSession?.user?.id ?? null}
        onShareLive={async () => {
  try {
    const roomName = registeredLiveRoomRef.current;
    if (!roomName) {
      Alert.alert('LIVE Share', 'Your original LIVE room is unavailable.');
      return;
    }

    const { shareActiveLive } = await import('./components/LiveShareEngine');
    await shareActiveLive(roomName);
  } catch (error: any) {
    Alert.alert('LIVE Share', error?.message ?? 'Unable to share LIVE.');
  }
}}
        hostUserId={connectedCoHost?.hostId ?? acceptedPKHostId ?? authSession?.user?.id ?? null}
        liveRoomId={acceptedPKRoom?.roomId ?? registeredLiveRoomId}
        liveKitRoomName={connectedCoHost?.roomName ?? acceptedPKRoom?.roomName ?? registeredLiveRoomRef.current}
        onClose={() => {
          // PK_TOP_X_SHARED_EXIT_V1
          void (async () => {
            try {
              const cohost = connectedCoHost;

              if (!cohost) {
                throw new Error('Current Co-host session not found');
              }

              const { data: invite, error: findError } = await supabase
                .from('live_invites')
                .select('id')
                .eq('room_name', cohost.roomName)
                .eq('inviter_id', cohost.hostId)
                .eq('invitee_id', cohost.opponentId)
                .eq('invite_type', 'cohost')
                .eq('status', 'accepted')
                .order('responded_at', { ascending: false })
                .limit(1)
                .maybeSingle();

              if (findError) throw findError;
              if (!invite?.id) {
                throw new Error('Co-host invitation not found');
              }

              const { data, error } = await supabase.rpc(
                'pk_disconnect_cohost',
                { p_invite_id: invite.id }
              );

              if (error) throw error;
              if (data !== true) {
                throw new Error('Shared disconnect not confirmed');
              }

              console.log('[PKTopX] Shared disconnect confirmed');

              await handleEndRegisteredLive();
            } catch (error: any) {
              console.warn('[PKTopX] Exit failed:', error?.message ?? error);
              Alert.alert(
                'End LIVE',
                error?.message ?? 'Unable to disconnect PK session'
              );
            }
          })();
        }}
onPKCutReturn={() => {
          // PK_SHARED_DISCONNECT_V1
          void (async () => {
            try {
              const cohost = connectedCoHost;
              if (!cohost) throw new Error('Co-host session not found');

              const { data: invite, error: findError } = await supabase
                .from('live_invites')
                .select('id')
                .eq('room_name', cohost.roomName)
                .eq('inviter_id', cohost.hostId)
                .eq('invitee_id', cohost.opponentId)
                .eq('invite_type', 'cohost')
                .eq('status', 'accepted')
                .order('responded_at', { ascending: false })
                .limit(1)
                .maybeSingle();

              if (findError) throw findError;
              if (!invite?.id) throw new Error('Accepted Co-host invitation not found');

              const { data, error } = await supabase.rpc(
                'pk_disconnect_cohost',
                { p_invite_id: invite.id }
              );

              if (error) throw error;
              if (data !== true) throw new Error('Co-host disconnect not confirmed');

              console.log('[PKCut] Shared Co-host disconnect confirmed');
            } catch (error: any) {
              console.warn('[PKCut] Shared disconnect failed:', error?.message ?? error);
            }
          })();
          // This path runs ONLY after a DB-confirmed PK cancellation.
          setPkClosedCoHostInviteId(acceptedHostInvite?.id ?? null);
          setActiveCoHost(null);
          setCoHostPKPendingMatchId(null);
          setAcceptedPKHostId(null);
          setAcceptedPKRoom(null);
          setPkInvitationsVisible(false);
          setActiveTab('SoloLive');
          console.log('[PKCut] Returned to original Solo LIVE');
        }}
        onRematchAccepted={(match) => {
          // PK_REMATCH_IN_PLACE_V1
          console.log('[PKRematch] Accepted:', match.id);
        }}
        onRematchRequested={(newMatchId) => {
          // Stay on PK screen while the invitation is pending.
          console.log('[PKRematch] Invitation sent:', newMatchId);
        }}
        liveComments={liveComments}
        onVerifiedGiftComment={appendHostGiftComment}
        premiumEntranceEvent={activePremiumEntrance}
        onPremiumEntranceComplete={id => {
          setPremiumEntranceQueue(previous =>
            previous.filter(item => item.id !== id)
          );
          setActivePremiumEntrance(current =>
            current?.id === id ? null : current
          );
        }}
        onSendComment={handleSendLiveComment}
        liveLikes={liveLikes}
        onLiveLike={handleLiveLike}
        username={liveProfile.username}
        displayName={liveProfile.displayName}
        avatarUrl={liveProfile.avatarUrl}
          gifterLifetimeCoins={liveProfile.lifetimeGiftCoins}
      />
    );
  }

  if (showSearch) {
    return (
      <LivexaGlobalSearchScreen
        key={authSession.user.id}
        userId={authSession.user.id}
        onClose={() => setShowSearch(false)}
        onOpenProfile={id => {
          setShowSearch(false);
          setSelectedProfileUserId(id);
          setProfileReturnTab(activeTab);
          setActiveTab('Profile');
        }}
        onOpenLive={target => {
          setIntegratedLiveOrigin(null);
          setShowSearch(false);
          setSharedLiveRoomName(null);
          setSearchLiveTarget(target);
          setActiveTab('Live');
        }}
      />
    );
  }

  return (
    <View style={styles.safe}>
      <ExpoStatusBar style="light" />
      {/* AUDIO_GUEST_INCOMING_MODAL_V1 */}
      <AudioGuestIncomingInviteModal
        visible={
          !!pendingAudioGuestInvite &&
          pendingAudioGuestInvite.id !== dismissedAudioGuestInviteId
        }
        pendingInvite={pendingAudioGuestInvite}
        onClose={() =>
          setDismissedAudioGuestInviteId(pendingAudioGuestInvite?.id ?? null)
        }
        onAccepted={(invite) => {
          setDismissedAudioGuestInviteId(invite.id);
          // AUDIO_GUEST_REUSE_VIEWER_LIVE_V1
          setAcceptedAudioGuestRoom(invite.room_name);
          setSharedLiveRoomName(invite.room_name);
          setActiveTab('Live');
        }}
      />

      <PKIncomingInviteModal
        visible={pkInvitationsVisible}
        onClose={() => setPkInvitationsVisible(false)}
        onAccepted={async (match) => {
          try {
            const roomName = await getPKLiveRoomName(match.room_id);
            // Keep the original LIVE room untouched.
            // Store the shared PK room separately.
            setAcceptedPKRoom({
              roomName,
              roomId: match.room_id,
            });
            setAcceptedPKHostId(match.host_id);
            setPkInvitationsVisible(false);
            setActiveTab('PKBattle');
          } catch (error: any) {
            Alert.alert('PK Connection', error?.message ?? 'Unable to find PK room.');
          }
        }}
      />

      <View style={styles.container}>

        {activeTab !== 'Profile' && activeTab !== 'For You' && activeTab !== 'Following' && activeTab !== 'Create' && activeTab !== 'CreateVideo' && activeTab !== 'CreatePhoto' && activeTab !== 'CreateDrafts' && activeTab !== 'EditVideo' && activeTab !== 'PostVideo' && activeTab !== 'Inbox' && activeTab !== 'Chat' && (
          <>
            {/* HEADER */}
            <View style={[
              styles.header,
              activeTab === 'Following' && {
                height: 64 + topInset,
                paddingTop: topInset,
              },
            ]}>
              <View style={styles.logoRow}>
                <Text style={styles.logoLive}>LIVE</Text>
                <Text style={styles.logoSocial}>XA</Text>
              </View>

              <View style={styles.headerIcons}>
                <Pressable
                  style={styles.iconButton}
                  onPress={() => setShowSearch(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Search"
                >
                  <Ionicons name='search' size={26} color='#FFFFFF' />
                </Pressable>

                <Pressable
                  style={styles.iconButton}
                  onPress={() => setActiveTab('Inbox')}
                  accessibilityRole="button"
                  accessibilityLabel="Notifications"
                >
                  <Ionicons name='notifications-outline' size={25} color='#FFFFFF' />
                </Pressable>
                {activeTab !== 'Following' && (
                  <>
                <Pressable
                  style={styles.iconButton}
                  onPress={() => setPkInvitationsVisible(true)}
                  accessibilityRole="button"
                  accessibilityLabel="PK Invitations"
                >
                  <Ionicons name="people-circle-outline" size={26} color="#E5B4FF" />
                </Pressable>

                <Pressable style={styles.crownButton} onPress={() => setActiveTab('Premium')}>
                  <Ionicons name='diamond-outline' size={25} color='#FFD84D' />
                </Pressable>
                  </>
                )}
              </View>
            </View>

            {/* TOP TABS */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ height: 50, flexGrow: 0, flexShrink: 0 }}
contentContainerStyle={styles.tabs}
            >
              {['For You', 'Following', 'Live', 'Nearby'].map(
                (tab, index) => (
                  <Pressable key={tab} style={styles.tab} onPress={() => setActiveTab(tab)}>
                    <Text
                      style={[
                        styles.tabText,
                        tab === activeTab && styles.activeTabText,
                      ]}
                    >
                      {tab}
                    </Text>

                    {tab === activeTab && <View style={styles.activeIndicator} />}
                  </Pressable>
                ),
              )}
            </ScrollView>
          </>
        )}

        {activeTab === 'SoloLive' ? (
          <SoloLiveScreen onClose={() => setActiveTab('For You')} onStartPK={() => Alert.alert(
  'PK Match',
  'Connect with another host before starting PK.'
)} username={liveProfile.username} displayName={liveProfile.displayName} avatarUrl={liveProfile.avatarUrl} gifterLifetimeCoins={liveProfile.lifetimeGiftCoins} />
        ) : activeTab === 'Create' ? (
          <CreateVideoScreen
            selectedVideoUri={selectedCreateVideoUri}
            onGallery={handlePickCreateVideo}
            onDrafts={showCreationDrafts}
            onPhoto={(uri) => { clearCreationDraft();setPhotoDraft({uri,gallery:false}); setActiveTab('CreatePhoto'); }}
            onPhotoGallery={() => { clearCreationDraft();setPhotoDraft({uri:null,gallery:true}); setActiveTab('CreatePhoto'); }}
            onOpenStory={() => { setStoryReturnTab('Create'); setActiveTab('CreateStory'); }}
            onVideoTrimmed={(uri) => {
              clearCreationDraft();setCreateVideoColorResult(null);
              setSelectedCreateVideoUri(uri);
              setActiveTab('EditVideo');
            }} onOpenLive={() => setActiveTab("LiveSetup")}
            onClose={() => setActiveTab('For You')}
          />
        ) : activeTab === 'CreateDrafts' ? (
          <LivexaDraftsScreen key={authSession.user.id} owner={authSession.user.id} onClose={()=>setActiveTab('Create')} onOpen={openCreationDraft}/>
        ) : activeTab === 'CreatePhoto' && (!openedCreationDraft||ownerCreationDraft) ? (
          <PhotoCreateScreen key={ownerCreationDraft?.id??'new-photo'} owner={authSession.user.id} initialDraft={ownerCreationDraft?.data.kind==='photo'?ownerCreationDraft:null} onDraftSaved={showCreationDrafts} initialUri={photoDraft.uri} openGallery={photoDraft.gallery} onBackToCamera={() => { clearCreationDraft();setPhotoDraft({uri:null,gallery:false}); setActiveTab('Create'); }} onClose={() => { clearCreationDraft();setPhotoDraft({uri:null,gallery:false}); setActiveTab('For You'); }} />
        ) : activeTab === 'CreateVideo' ? (
          <CreateVideoScreen
            selectedVideoUri={selectedCreateVideoUri}
            onGallery={handlePickCreateVideo}
            onDrafts={showCreationDrafts}
            onPhoto={(uri) => { clearCreationDraft();setPhotoDraft({uri,gallery:false}); setActiveTab('CreatePhoto'); }}
            onPhotoGallery={() => { clearCreationDraft();setPhotoDraft({uri:null,gallery:true}); setActiveTab('CreatePhoto'); }}
            onOpenStory={() => { setStoryReturnTab('Create'); setActiveTab('CreateStory'); }}
            onVideoTrimmed={(uri) => {
              clearCreationDraft();setCreateVideoColorResult(null);
              setSelectedCreateVideoUri(uri);
              setActiveTab('EditVideo');
            }}
            onClose={() => {
              setSelectedCreateVideoUri(null);
              setActiveTab('Create');
            }}
          />
        ) : activeTab === 'EditVideo' && selectedCreateVideoUri && (!openedCreationDraft||ownerCreationDraft) ? (
          <EditVideoScreen
            uri={selectedCreateVideoUri}
            initialColor={createVideoColorResult?.sourceUri === selectedCreateVideoUri && createVideoColorResult.userId === authSession?.user?.id ? createVideoColorResult.color : ownerVideoDraft?.color}
            initialLayers={!createVideoColorResult&&ownerVideoDraft?.stage==='editor'?ownerVideoDraft.layers:undefined}
            onSaveDraft={saveCreationVideoDraft}
            onBack={() => { setCreateVideoColorResult(null); setActiveTab('CreateVideo'); }}
            onNext={(outputUri, color) => {
              setCreateVideoColorResult({sourceUri: selectedCreateVideoUri, outputUri, color, userId: authSession.user.id});
              setActiveTab('PostVideo');
            }}
          />
        ) : activeTab === 'PostVideo' && selectedCreateVideoUri && createVideoColorResult?.sourceUri === selectedCreateVideoUri && createVideoColorResult.userId === authSession?.user?.id ? (
          <PostVideoScreen
            uri={createVideoColorResult.outputUri}
            initialPost={videoDraftPost??ownerVideoDraft?.post}
            onBack={(post) => {setVideoDraftPost(post);setActiveTab('EditVideo');}}
            onSaveDraft={async(post,thumbnailUri)=>saveCreationVideoDraft({
              stage:'post',sourceUri:selectedCreateVideoUri,outputUri:createVideoColorResult.outputUri,
              color:createVideoColorResult.color,layers:[],post,thumbnailUri,
            })}
            onPublished={removePublishedCreationDraft}
            onClose={() => {
              clearCreationDraft();setCreateVideoColorResult(null);
              setSelectedCreateVideoUri(null);
              setActiveTab('For You');
            }}
          />
        ) : activeTab === 'BottomLive' ? (
          <BottomLiveScreen
            liveLikes={liveLikes}
            hostProfileUserId={authSession?.user?.id ?? null}
            onEndLive={() => { void handleEndRegisteredLive(); }}
        sharedLiveRoomName={registeredLiveRoomRef.current}
            onClose={async () => {
              const roomName = registeredLiveRoomRef.current;

              if (!roomName) {
                Alert.alert('Solo Live', 'Active LIVE room not found');
                return;
              }

              try {
                const { data, error } = await supabase.rpc('set_live_room_mode', {
                  p_room_name: roomName,
                  p_mode: 'solo',
                });

                if (error) throw error;
                if (data !== true) throw new Error('LIVE mode update failed');

                setActiveTab('SoloLive');
              } catch (error: any) {
                Alert.alert('Solo Live', error?.message ?? 'Mode switch failed');
              }
            }}
            username={liveProfile.username}
            displayName={liveProfile.displayName}
            avatarUrl={liveProfile.avatarUrl}
            gifterLifetimeCoins={liveProfile.lifetimeGiftCoins}
          />
        ) : activeTab === 'PKBattle' ? (
          <PKBattleScreen
        liveLikes={liveLikes}
        liveGoalRoomId={registeredLiveRoomId}
        pkGiftHostIds={[
          connectedCoHost?.hostId,
          connectedCoHost?.opponentId,
          acceptedPKHostId,
          authSession?.user?.id,
        ]}
        pkLocalHostId={authSession?.user?.id ?? null}
        onShareLive={async () => {
  try {
    const roomName = registeredLiveRoomRef.current;
    if (!roomName) {
      Alert.alert('LIVE Share', 'Your original LIVE room is unavailable.');
      return;
    }

    const { shareActiveLive } = await import('./components/LiveShareEngine');
    await shareActiveLive(roomName);
  } catch (error: any) {
    Alert.alert('LIVE Share', error?.message ?? 'Unable to share LIVE.');
  }
}}
        hostUserId={acceptedPKHostId ?? authSession?.user?.id ?? null}
        liveRoomId={registeredLiveRoomId}
        liveKitRoomName={registeredLiveRoomRef.current}
        onRematchRequested={(newMatchId) => {
          console.log('[PKRematch] Invitation sent:', newMatchId);
        }}
            onClose={() => setActiveTab('SoloLive')}
            username={liveProfile.username}
            displayName={liveProfile.displayName}
            avatarUrl={liveProfile.avatarUrl}
          gifterLifetimeCoins={liveProfile.lifetimeGiftCoins}
          />
        ) : activeTab === 'Premium' ? (
          <PremiumScreen onClose={() => setActiveTab('For You')} />
        ) : activeTab === 'Profile' ? (
          <ProfileScreen key={authSession.user.id + ":" + (selectedProfileUserId ?? authSession.user.id)} viewerId={authSession.user.id} userId={selectedProfileUserId ?? authSession.user.id} onBack={() => { setSelectedProfileUserId(null); setActiveTab(profileReturnTab); }} onOpenFavoritePost={postId => {
  const recipientId = authSession.user.id;
  const eventId = 'favorite-' + postId + '-' + Date.now();
  setPushFeedKey(eventId);
  setPushPostTarget({postId, recipientId, eventId, openComments:false});
  setActiveTab('For You');
}} onMessage={handleStartChat} onSettingsVisibilityChange={setProfileSettingsVisible} onOpenFollowProfile={(id) => { setSelectedProfileUserId(id); setActiveTab('Profile'); }} />
        ) : activeTab === 'DiscoverCreators' ? (
          <DiscoverCreatorsScreen onClose={() => setActiveTab(discoverCreatorsReturnTab)} onOpenProfile={(userId) => { setSelectedProfileUserId(userId); setActiveTab('Profile'); }} />
        ) : activeTab === 'Inbox' ? (
          <InboxScreen
            onOpenActivityPost={target => {
              if (authSession?.user?.id !== target.recipientId) return;

              setPushActivityTarget(null);
              setPushFeedKey(target.eventId);
              setPushPostTarget(target);
              setActiveTab('For You');
            }}
            onOpenIntegratedLive={target =>
              openIntegratedLive(target, 'Inbox')
            }
            pushActivityTarget={pushActivityTarget}
            onPushActivityConsumed={consumePushActivity}
            onOpenProfile={(userId)=>{setSelectedProfileUserId(userId);setProfileReturnTab("Inbox");setActiveTab("Profile");}}
            onCreateStory={() => { setStoryReturnTab('Inbox'); setActiveTab('CreateStory'); }}
            onCreateGroup={() => { setDiscoverCreatorsReturnTab('Inbox'); setActiveTab('DiscoverCreators'); }}
            onOpenChat={(item) => {
              setSelectedChat(item);
              setActiveTab('Chat');
            }}
          />
        ) : activeTab === 'Chat' && selectedChat ? (
          <InboxChatScreen
            contact={selectedChat}
            onBack={() => setActiveTab('Inbox')}
            onOpenProfile={(userId) => {
              setSelectedProfileUserId(userId);
              setProfileReturnTab('Chat');
              setActiveTab('Profile');
            }}
          />
        ) : activeTab === 'FollowingPeople' ? (
          <FollowingScreen
            onDiscover={() => {
              setDiscoverCreatorsReturnTab('FollowingPeople');
              setActiveTab('DiscoverCreators');
            }}
            onOpenProfile={(userId) => {
              setSelectedProfileUserId(userId);
              setProfileReturnTab('FollowingPeople');
              setActiveTab('Profile');
            }}
          />
        ) : activeTab === 'Popular' ? (
          <PopularScreen />
        ) : activeTab === 'Live' ? (
          <LiveScreen
  viewerAccountId={authSession?.user?.id ?? null}
  searchLiveTarget={searchLiveTarget}
  onIntegratedLiveExit={integratedLiveOrigin ? () => {
    setSearchLiveTarget(null);
    setActiveTab(integratedLiveOrigin);
    setIntegratedLiveOrigin(null);
  } : undefined}
  onSearchLiveConsumed={id =>
    setSearchLiveTarget(current =>
      current?.roomId === id ? null : current
    )
  }
  sharedRoomName={sharedLiveRoomName}
  pushLiveTarget={pushLiveTarget}
  onPushLiveConsumed={consumePushLive}
  acceptedAudioGuestRoom={acceptedAudioGuestRoom}
  onAudioGuestLeft={() => setAcceptedAudioGuestRoom(null)}
/>
        ) : activeTab === 'Nearby' ? (
          <NearbyScreen />
        ) : (
          null
        )}


        {/* ILD11: preserve the originating feed only during integrated LIVE. */}
        {(activeTab === 'For You' || activeTab === 'Following' ||
          (activeTab === 'Live' && (integratedLiveOrigin === 'For You' || integratedLiveOrigin === 'Following'))) && (
          <View style={activeTab === 'Live' ? { display: 'none' } : { flex: 1 }}
            pointerEvents={activeTab === 'Live' ? 'none' : 'auto'}
            importantForAccessibility={activeTab === 'Live' ? 'no-hide-descendants' : 'auto'}>
          <MemoForYouFeed
            key={(authSession?.user?.id ?? '') + ':' + ((activeTab === 'Following' || (activeTab === 'Live' && integratedLiveOrigin === 'Following')) ? 'following-feed' : pushFeedKey)}
            feedMode={(activeTab === 'Following' || (activeTab === 'Live' && integratedLiveOrigin === 'Following')) ? 'following' : 'forYou'}
            suspended={activeTab === 'Live'}
            liveFeedOwnerId={authSession?.user?.id}
            onOpenIntegratedLive={feedOpenLive}
            pushPostTarget={(activeTab === 'Following' || (activeTab === 'Live' && integratedLiveOrigin === 'Following')) ? null : pushPostTarget}
            onOpenForYou={navHome}
            onDiscoverCreators={feedDiscover}
            onOpenFollowingPeople={feedPeople}
            onPushPostConsumed={consumePushPost}
            topInset={topInset}
            onSearch={feedSearch}
            onNotifications={navInbox}
            onPremium={feedPremium}
            onOpenLive={feedLive}
            onOpenFollowing={navFollowing}
            onOpenProfile={feedOpenProfile}
          />
          </View>
        )}

        {false && (
          <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >

          {/* FEATURED LIVE AREA */}
          <View style={styles.featuredCard}>

            <View style={styles.featuredTop}>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>

              <Pressable style={styles.categoryButton}>
                <Ionicons name='grid-outline' size={18} color='#FFFFFF' />
                <Text style={styles.categoryText}>Category</Text>
                <Ionicons name='chevron-forward' size={18} color='#FFFFFF' />
              </Pressable>
            </View>

            {/* FEATURED MEDIA PLACEHOLDER */}
            <View style={styles.mediaArea}>
              <View
                style={{
                  width: 92,
                  height: 92,
                  borderRadius: 30,
                  backgroundColor: '#111B23',
                  borderWidth: 1,
                  borderColor: '#263640',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name="radio-outline"
                  size={42}
                  color="#19F45B"
                />
              </View>

              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: 18,
                  fontWeight: '800',
                  marginTop: 18,
                }}
              >
                Live creators are here
              </Text>

              <Text
                style={{
                  color: '#71808B',
                  fontSize: 13,
                  marginTop: 7,
                  textAlign: 'center',
                  maxWidth: 250,
                }}
              >
                Featured live streams will appear here.
              </Text>
            </View>

            {/* RIGHT ACTIONS */}
            <View style={styles.sideActions}>
              <Pressable style={styles.sideButton}>
                <Ionicons name='heart-outline' size={27} color='#FFFFFF' />
              </Pressable>

              <Pressable style={styles.sideButton}>
                <Ionicons name='chatbubble-outline' size={25} color='#FFFFFF' />
              </Pressable>

              <Pressable style={styles.sideButton}>
                <Ionicons name='share-social-outline' size={26} color='#FFFFFF' />
              </Pressable>

              <Pressable style={styles.sideButton}>
                <Ionicons name='ellipsis-horizontal' size={27} color='#FFFFFF' />
              </Pressable>
            </View>

            {/* EMPTY CREATOR AREA */}
            <View style={styles.creatorArea}>
              <View style={styles.emptyAvatar} />

              <View style={styles.creatorInfo}>
                <View style={styles.namePlaceholder} />
                <View style={styles.subPlaceholder} />
              </View>
            </View>

          </View>

          {/* SECTION */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Popular Live</Text>

            <Pressable onPress={() => setActiveTab('Popular')}>
              <Text style={styles.seeAll}>See All {'\u203A'}</Text>
            </Pressable>
          </View>

          {/* POPULAR LIVE EMPTY STATE */}
          <View
            style={{
              height: 220,
              borderRadius: 18,
              backgroundColor: '#0B1117',
              borderWidth: 1,
              borderColor: '#1B2630',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 20,
            }}
          >
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 22,
                backgroundColor: '#111B23',
                borderWidth: 1,
                borderColor: '#263640',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="flame-outline"
                size={32}
                color="#19F45B"
              />
            </View>

            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 17,
                fontWeight: '800',
                marginTop: 14,
              }}
            >
              Popular LIVE
            </Text>

            <Text
              style={{
                color: '#71808B',
                fontSize: 13,
                marginTop: 6,
                textAlign: 'center',
                maxWidth: 260,
              }}
            >
              Popular live creators will appear here.
            </Text>
          </View>

          <View style={{ height: 145 }} />
          </ScrollView>

        )}

        {/* BOTTOM NAVIGATION */}
        {!profileSettingsVisible && activeTab !== 'Create' && activeTab !== 'CreateVideo' && activeTab !== 'CreatePhoto' && activeTab !== 'CreateDrafts' && activeTab !== 'EditVideo' && activeTab !== 'Chat' && activeTab !== 'PostVideo' && (
        <View
          style={[
            styles.bottomNav,
            Platform.OS === 'android' && styles.bottomNavAndroid,
            {
              height: 94,
              paddingBottom: 10,
              marginBottom: Platform.OS === 'android' ? androidBottomInset : 0,
              transform: [{ translateY: Platform.OS === 'android' ? 22 : 0 }],
            },
          ]}
        >

          <NavItem icon="home" label="Home" active={activeTab === 'For You'} onPress={navHome} />

          <NavItem icon="people-outline" label="Following" active={activeTab === 'Following'} onPress={navFollowing} />

          <Pressable style={styles.createButton} onPress={() => setActiveTab('Create')}>
            <Text style={styles.createPlus}>+</Text>
          </Pressable>

          <NavItem icon="mail-outline" label="Inbox" unread={inboxUnread?.uid === presenceUserId ? inboxUnread?.count : undefined} active={activeTab === 'Inbox'} onPress={navInbox} />

          <NavItem icon="person-outline" label="Profile" active={activeTab === 'Profile'} onPress={navProfile} />

        </View>
        )}

      </View>
    </View>
  );
}

function SoloLiveScreen({
  onClose,
  onGuests,
  onStartPK,
  onLeaveCoHost,
  liveComments = [],
  onSendComment,
  liveLikes = 0,
  onLiveLike,
  username,
  displayName,
  avatarUrl,
  gifterLifetimeCoins = 0,
  liveKitRoomName,
  hostLaunchTicket,
  onVerifiedGiftComment,
  premiumEntranceEvent,
  onPremiumEntranceComplete,
  connectedCoHost,
  rankingHostUserId,
  profileUserId,
}: {
  onClose: () => void;
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  gifterLifetimeCoins?: number;
  liveKitRoomName?: string | null;
  hostLaunchTicket?: LiveLaunchTicket;
  connectedCoHost?: { roomName: string; hostId: string; opponentId: string } | null;
  rankingHostUserId?: string | null;
  // SOLO_LIVE_PROFILE_ID_V1
  profileUserId?: string | null;
  onGuests?: () => void;
  onStartPK?: () => void;
  onLeaveCoHost?: () => void;
  liveComments?: LiveComment[];
  onSendComment?: (text: string) => void;
  liveLikes?: number;
  onLiveLike?: () => void;
  onVerifiedGiftComment?: (gift: VerifiedGiftComment) => void;
  premiumEntranceEvent?: PremiumEntranceEvent | null;
  onPremiumEntranceComplete?: (id: string) => void;
}) {
  // SOLO_CRYSTAL_PROFILE_POPUP_V1
  const [soloProfileVisible, setSoloProfileVisible] = useState(false);
  const [coHostCrystalUserId, setCoHostCrystalUserId] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [soloEnhanceOpen, setSoloEnhanceOpen] = useState(false);
  // COHOST_REAL_RANKING_BADGE_V2
  const [cohostRank, setCohostRank] = useState<{
    period: 'weekly' | 'hourly';
    position: number;
  } | null>(null);
  const [cohostRankVisible, setCohostRankVisible] = useState(false);

  useEffect(() => {
    if (!connectedCoHost || !rankingHostUserId) {
      setCohostRank(null);
      return;
    }

    let cancelled = false;

    const refreshRank = async () => {
      try {
        const [weekly, hourly] = await Promise.all([
          supabase.rpc('get_worldwide_host_ranking', { p_period: 'weekly' }),
          supabase.rpc('get_worldwide_host_ranking', { p_period: 'hourly' }),
        ]);

        if (cancelled) return;

        const findRank = (result: any) => {
          if (result.error || !Array.isArray(result.data)) return null;
          const entry = result.data.find(
            (row: any) => row.host_id === rankingHostUserId
          );
          const position = Number(entry?.rank_position);
          return Number.isInteger(position) && position > 0
            ? position : null;
        };

        const w = findRank(weekly);
        const h = findRank(hourly);

        setCohostRank(
          w !== null
            ? { period: 'weekly', position: w }
            : h !== null
              ? { period: 'hourly', position: h }
              : null
        );
      } catch {
        if (!cancelled) setCohostRank(null);
      }
    };

    setCohostRank(null);
    void refreshRank();
    const timer = setInterval(() => { void refreshRank(); }, 60000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [connectedCoHost?.roomName, rankingHostUserId]);

  // SOLO_REAL_WATCHING_COUNT_V1
  // SOLO_INTERACT_PREMIUM_V1
  const [showSoloInteract, setShowSoloInteract] = useState(false);
  const [showSoloComments, setShowSoloComments] =
    useHostLiveCommentDisplay(profileUserId);
  // SOLO_FLIP_CAMERA_V1
  const soloFlipRef = React.useRef<(() => Promise<void>) | null>(null);
  const [soloFlipBusy, setSoloFlipBusy] = React.useState(false);

  const registerSoloFlip = React.useCallback(
    (fn: (() => Promise<void>) | null) => {
      soloFlipRef.current = fn;
    }, []
  );
  // SOLO_MIRROR_VIDEO_V1
  const [soloMirror, setSoloMirror] = useState(false);
  const [soloHostCameraMode, setSoloHostCameraMode] = useState<'camera' | 'dp'>(getHostCameraMode);

  const soloCameraModeRef = React.useRef<((enabled: boolean) => Promise<void>) | null>(null);
  const [soloCameraModeBusy, setSoloCameraModeBusy] = React.useState(false);

  const registerSoloCameraMode = React.useCallback(
    (controller: ((enabled: boolean) => Promise<void>) | null) => {
      soloCameraModeRef.current = controller;
    }, []
  );
  // SOLO_MORE_REAL_MIC_V1
  const soloMicControllerRef = React.useRef<(() => Promise<void>) | null>(null);
  const [soloMicEnabled, setSoloMicEnabled] = React.useState(false);
  const [soloMicBusy, setSoloMicBusy] = React.useState(false);

  const registerSoloMic = React.useCallback(
    (controller: (() => Promise<void>) | null) => {
      soloMicControllerRef.current = controller;
    }, []
  );

  const updateSoloMic = React.useCallback(
    (enabled: boolean) => setSoloMicEnabled(enabled), []
  );
  const [coHostInviteVisible, setCoHostInviteVisible] = useState(false);
  const [soloRankingVisible, setSoloRankingVisible] = useState(false);
  const [giftStudioVisible, setGiftStudioVisible] = useState(false);
  const [coinsWalletVisible, setCoinsWalletVisible] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<Array<{ id: string; emoji: string }>>([]);

  // SOLO_REAL_VIEWER_HEARTS_V1
  // Animate only increases in the authoritative LIVE likes count.
  const lastVerifiedLikesRef = React.useRef<number | null>(null);
  const lastVerifiedLikesRoomRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const roomName = liveKitRoomName ?? null;

    if (lastVerifiedLikesRoomRef.current !== roomName) {
      lastVerifiedLikesRoomRef.current = roomName;
      lastVerifiedLikesRef.current = null;
    }

    if (!roomName || connectedCoHost) return;

    const currentCount = Number(liveLikes);

    if (!Number.isFinite(currentCount) || currentCount < 0) return;

    const previousCount = lastVerifiedLikesRef.current;
    lastVerifiedLikesRef.current = currentCount;

    // First reading establishes the baseline, not a new reaction.
    if (previousCount === null || currentCount <= previousCount) return;

    // Every animation represents a real increase in backend count.
    // Cap visual bursts to avoid overloading low-memory Android devices.
    const burstCount = Math.min(3, currentCount - previousCount);

    const reactions = Array.from({ length: burstCount }, (_, index) => ({
      id: `${Date.now()}-${currentCount}-${index}`,
      emoji: '\u{1F496}',
    }));

    setFloatingReactions(current => [
      ...current.slice(-5),
      ...reactions,
    ]);
  }, [liveLikes, liveKitRoomName, connectedCoHost]);
  const commentsScrollRef = useRef<ScrollView | null>(null);
  const lastLikeTapRef = useRef(0);
  // SOLO_HOST_NO_FAKE_HEARTS_V1
  // Host taps must never create likes or artificial reactions.
  const handleSoloLiveTap = () => {};
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission) {
    return <View style={{ flex: 1, backgroundColor: '#05070A' }} />;
  }

  if (!permission.granted) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#05070A',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 28,
        }}
      >
        <ExpoStatusBar style="light" />
        <Ionicons name="videocam-outline" size={48} color="#FFFFFF" />
        <Text style={{ color: '#FFFFFF', fontSize: 21, fontWeight: '800', marginTop: 16 }}>
          Camera access required
        </Text>
        <Text
          style={{
            color: '#8E969F',
            fontSize: 14,
            textAlign: 'center',
            marginTop: 8,
            lineHeight: 20,
          }}
        >
          Allow camera access to start your live video.
        </Text>
        <Pressable
          onPress={requestPermission}
          style={{
            marginTop: 22,
            height: 48,
            paddingHorizontal: 25,
            borderRadius: 24,
            backgroundColor: '#19F45B',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#031008', fontSize: 15, fontWeight: '900' }}>
            Allow Camera
          </Text>
        </Pressable>
<Pressable onPress={onClose} style={{ marginTop: 12, padding: 10 }}>
          <Text style={{ color: '#AAB2BC', fontSize: 14 }}>Close</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <UniversalGiftOverlayProvider>
    <LivexaGiftBannerProvider scope={'solo:' + (liveKitRoomName ?? connectedCoHost?.roomName ?? '')}>
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <ExpoStatusBar style="light" />

      {/* #8 SOLO LIVE - full-screen camera stage */}
      {connectedCoHost ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          {/* COHOST_CAMERA_MIC_BRIDGE_FIX_V2 */}
<PKLiveKitRoom
  roomName={connectedCoHost.roomName}
  hostVideoEnabled={soloHostCameraMode === 'camera'}
>
  <CoHostVideoStage
    hostId={connectedCoHost.hostId}
    opponentId={connectedCoHost.opponentId}
    primaryHostId={profileUserId ?? null}
    primaryTapScope={connectedCoHost.roomName}
    giftBadgeHostId={connectedCoHost.opponentId}
    giftBadgeExcludeRoomName={liveKitRoomName ?? connectedCoHost.roomName}
    onOpenHostProfile={(userId) => {
      if (!profileUserId || userId === profileUserId) return;
      setCoHostCrystalUserId(userId);
      setSoloProfileVisible(true);
    }}
  />
  {/* PK_REAL_GIFT_PAIR_RECEIVERS_V1: verified paid gifts from BOTH real LIVE rooms */}
  <SoloLiveGiftReceiver
    roomName={liveKitRoomName ?? connectedCoHost.roomName}
    badgeImages={GIFTER_BADGE_IMAGES}
    onGiftComment={onVerifiedGiftComment}
  />
  <SoloHostCameraBridge
    onController={registerSoloFlip}
    onModeController={registerSoloCameraMode}
  />
  <SoloHostMicBridge
    onController={registerSoloMic}
    onStatus={updateSoloMic}
  />
</PKLiveKitRoom>
        </View>
      ) : liveKitRoomName ? (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          <PKLiveKitRoom roomName={liveKitRoomName} launchTicket={hostLaunchTicket} hostVideoEnabled={soloHostCameraMode === "camera"}>
            {soloHostCameraMode === 'camera' ? (
              <SoloHostVideoStage mirror={soloMirror} />
            ) : (
              <View style={{ flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }}>
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                ) : (
                  <Text style={{ color: '#FFFFFF' }}>Profile photo not set</Text>
                )}
              </View>
            )}
            <SoloLiveGiftReceiver
  roomName={liveKitRoomName}
  badgeImages={GIFTER_BADGE_IMAGES}
  onGiftComment={onVerifiedGiftComment}
/>
<SoloPremiumEntrance
  event={premiumEntranceEvent ?? null}
  onComplete={id => onPremiumEntranceComplete?.(id)}
/>


            <SoloHostCameraBridge onController={registerSoloFlip} onModeController={registerSoloCameraMode} />
            <SoloHostMicBridge onController={registerSoloMic} onStatus={updateSoloMic} />

          </PKLiveKitRoom>
        </View>
      ) : (
        <CameraView
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          facing="front"
        />
      )}


      {/* DOUBLE-TAP LIKE AREA */}
      {/* COHOST_FOLLOW_OVERLAY_TOUCH_FIX_V1 */}
      <Pressable
        pointerEvents={connectedCoHost ? 'none' : 'auto'}
        onPress={handleSoloLiveTap}
        style={{
          position: 'absolute',
          top: 120,
          left: 0,
          right: 0,
          bottom: 205,
          zIndex: 5,
        }}
      />

      {/* TOP CREATOR / LIVE BAR */}
      <View
        style={{
          position: 'absolute',
          top: 32,
          left: 14,
          right: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 60,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            flex: 1,
            minWidth: 0,
            paddingRight: 7,
          }}
        >
          <Pressable
            disabled={!profileUserId}
            onPress={() => setSoloProfileVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open LIVE profile"
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: 'rgba(10,16,20,0.72)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 42, height: 42, borderRadius: 21 }}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="person" size={20} color="#FFFFFF" />
            )}
          </Pressable>

          <View style={{ marginLeft: 8, minWidth: 0, flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text
                numberOfLines={1}
                style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900', maxWidth: 105 }}
              >
                {displayName?.trim() || username || 'Live Creator'}
              </Text>
              {/* SOLO_HOST_HEADER_CLEANUP_V1: no unverified badge */}
            </View>

          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
          }}
        >
          <View
            style={{
              height: 32,
              paddingHorizontal: 10,
              borderRadius: 16,
              backgroundColor: 'rgba(5,10,13,0.70)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.13)',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: '#19F45B',
                marginRight: 6,
              }}
            />
            <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '900' }}>
              LIVE
            </Text>
          </View>
          <LiveAudienceControls origin={liveKitRoomName} stream={connectedCoHost?.roomName ?? liveKitRoomName} />

          <Pressable
            onPress={() => {
              // SOLO_END_LIVE_CONFIRM_V2
              Alert.alert(
                'End your LIVE?',
                'Your LIVE broadcast will end for all viewers.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'End LIVE', style: 'destructive', onPress: onClose },
                ]
              );
            }}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: 'rgba(5,10,13,0.70)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.13)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={23} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
<LivexaLiveGoalHeader
        roomName={liveKitRoomName}
        isHost={true}
      />
</View>

      {/* SMALL VIEWER AVATAR STRIP / LIVE CONTEXT */}
      <View
        style={{
          position: 'absolute',
          top: 88,
          left: 14,
          right: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 8,
          zIndex: 60,
        }}
      >
        {connectedCoHost && cohostRank && (
          <Pressable
            onPress={() => setCohostRankVisible(true)}
            style={{
              height: 28,
              paddingHorizontal: 9,
              borderRadius: 14,
              backgroundColor: 'rgba(5,10,13,0.72)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.14)',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Ionicons name="flame" size={14} color="#FFD21F" />
            <Text style={{
              color: '#FFFFFF',
              fontSize: 10,
              fontWeight: '800',
              marginLeft: 5,
            }}>
              {cohostRank.period === 'weekly' ? 'Weekly' : 'Hourly'} No. {cohostRank.position}
            </Text>
          </Pressable>
        )}
        <View
          style={{
            height: 28, paddingLeft: 0,
            paddingRight: 0,
            borderRadius: 17,
            backgroundColor: 'transparent',
            borderWidth: 0,
            borderColor: 'rgba(255,255,255,0.15)',
            shadowColor: 'transparent',
            shadowOpacity: 0,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 2 },
            elevation: 0,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >

          <View
            style={{
              marginLeft: 0,
              height: 28,
              paddingHorizontal: 9,
              borderRadius: 14,
              backgroundColor: 'rgba(5,10,13,0.72)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.14)',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Ionicons name="heart" size={13} color="#FF3B62" />
            <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900', marginLeft: 5 }}>
              {liveLikes.toLocaleString()}
            </Text>
          </View>
        </View>




      </View>

      {/* TAP-TRIGGERED FLOATING REACTIONS */}
      <View pointerEvents="none" style={{ position: 'absolute', right: 42, bottom: 178, width: 58, height: 220, zIndex: 15 }}>
        {floatingReactions.map((reaction) => (
          <FloatingLiveReaction
            key={reaction.id}
            emoji={reaction.emoji}
            onComplete={() => setFloatingReactions((current) => current.filter((item) => item.id !== reaction.id))}
          />
        ))}
      </View>

      {/* LIVE COMMENTS */}
      <LivexaGiftBoundaryView boundary="comments" pointerEvents="none" style={{ position: "absolute", left: 14, width: 1, height: 1, bottom: 349 }} />
      {showSoloComments && liveComments.length > 0 && (
        <View
          style={{
            position: 'absolute',
            left: 14,
            bottom: 100,
            width: '72%',
            height: 250,
            zIndex: 40,
          }}
        >
          <ScrollView
            ref={commentsScrollRef}
            style={{ flex: 1, backgroundColor: 'transparent' }}
            contentContainerStyle={{ justifyContent: 'flex-end', paddingBottom: 2 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => commentsScrollRef.current?.scrollToEnd({ animated: true })}
          >
          {liveComments.slice(-5).map((comment) => (
            <View
              key={comment.id}
              style={{
                alignSelf: 'flex-start',
                maxWidth: '100%',
                backgroundColor: 'transparent',
                borderRadius: 0,
                paddingHorizontal: 0,
                paddingVertical: 0,
                marginBottom: 10,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Pressable disabled={!comment.userId} onPress={(e) => { e.stopPropagation(); if (comment.userId) { setCoHostCrystalUserId(comment.userId); setSoloProfileVisible(true); } }} accessibilityRole="button" accessibilityLabel="Open commenter profile">
{comment.avatarUrl ? (
                <Image source={{ uri: comment.avatarUrl }} style={{ width: 38, height: 38, borderRadius: 19, marginRight: 8 }} />
              ) : (
                <View style={{ width: 38, height: 38, borderRadius: 19, marginRight: 8, backgroundColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="person" size={17} color="#FFFFFF" />
                </View>
              )}
</Pressable>
              <View style={{ flexShrink: 1 }}>
                <Text onPress={comment.userId ? (e) => { e.stopPropagation(); if (comment.userId) { setCoHostCrystalUserId(comment.userId); setSoloProfileVisible(true); } } : undefined} accessibilityRole={comment.userId ? "button" : undefined} style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginBottom: 2 }}>
                  {Number(comment.gifterLevel) >= 1 &&
 Number(comment.gifterLevel) <= 50 ? (
  <Image
    source={GIFTER_BADGE_IMAGES[
      Math.floor(Number(comment.gifterLevel)) - 1
    ]}
    style={{ width: 54, height: 24, marginRight: 5 }}
    resizeMode="contain"
  />
) : Number(comment.gifterLevel) > 50 ? (
  <Text style={{ color: '#DDE7FF', fontSize: 10, fontWeight: '800' }}>
    {' Lv'}
    {Math.floor(Number(comment.gifterLevel))}
    {' '}
  </Text>
) : null}
                  {comment.displayName?.trim() || 'Live User'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
  {comment.giftId ? (
    <GiftCommentThumbnail giftId={comment.giftId} />
  ) : null}
  <Text style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 21, fontWeight: '500', flexShrink: 1 }}>
    {comment.text}
  </Text>
</View>
              </View>
            </View>
          ))}
          </ScrollView>
        </View>
      )}

      <CoHostInviteSheet
        visible={coHostInviteVisible}
        roomName={liveKitRoomName ?? null}
        onClose={() => setCoHostInviteVisible(false)}
      />
      {/* SOLO_TIKTOK_REFERENCE_TOOLBAR_FINAL */}
<View style={{
  position: 'absolute',
  left: 8,
  right: 8,
  bottom: 62,
  padding: 5, gap: 4, borderRadius: 20, backgroundColor: 'rgba(8,26,34,0.94)', borderWidth: 1, borderColor: 'rgba(111,220,201,0.30)',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  zIndex: 50,
}}>
  {([
    ['people-outline', '+Hosts', () => setCoHostInviteVisible(true)],
    ...(onGuests ? ([['people-circle-outline', '+Guests', () => onGuests()]] as const) : []),
    ...(connectedCoHost && onStartPK
      ? ([['flash-outline', 'Match', () => onStartPK()]] as const)
      : []),
    ...(connectedCoHost
      ? ([['exit-outline', 'Leave', () => onLeaveCoHost?.()]] as const)
      : ([['options-outline', 'Interact', () => setShowSoloInteract(true)]] as const)),
    ['share-social-outline', 'Share', async () => {
      try {
        if (!liveKitRoomName) return;
        const rooms = await getActiveLiveHosts(liveKitRoomName);
        if (!rooms.some(r => r.roomName === liveKitRoomName)) {
          Alert.alert('LIVE Share', 'This LIVE is no longer active.');
          return;
        }
        const { shareActiveLive } = await import('./components/LiveShareEngine');
        await shareActiveLive(liveKitRoomName);
      } catch (error: any) {
        Alert.alert('LIVE Share', error?.message ?? 'Unable to share LIVE.');
      }
    }],
    ['ellipsis-horizontal', 'More', () => setShowMore(true)],
  ] as const).map(([icon, label, action]) => (
    <Pressable
      key={label}
      onPress={action}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 46, borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 0,
        backgroundColor: 'rgba(153,225,199,0.08)',
      }}
    >
      <Ionicons name={icon} size={23} color="#FFFFFF" />
      <Text style={{
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '500',
        marginTop: 4,
        textAlign: 'center',
      }}>
        {label}
      </Text>
    </Pressable>
  ))}
</View>
<SharedLiveGiftStudio onRechargePress={() => { setGiftStudioVisible(false); setTimeout(() => setCoinsWalletVisible(true), 350); }} visible={giftStudioVisible} onClose={() => setGiftStudioVisible(false)} onSendComment={onSendComment} gifterLifetimeCoins={gifterLifetimeCoins} />
      <WorldwideHostRankingModal visible={cohostRankVisible} onClose={() => setCohostRankVisible(false)} />
      <CoinsWalletScreen visible={coinsWalletVisible} onClose={() => setCoinsWalletVisible(false)} />


      {/* Premium Solo LIVE Interact bottom sheet */}
      {showSoloInteract && (
        <View style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          zIndex: 90,
        }}>
          <Pressable
            onPress={() => setShowSoloInteract(false)}
            style={{
              position: 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.56)',
            }}
          />

          <View style={{
            position: 'absolute',
            bottom: 0, left: 0, right: 0,
            backgroundColor: '#13101E',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: 90, // SOLO_INTERACT_SAFE_AREA_V1
            borderTopWidth: 1,
            borderColor: 'rgba(255,255,255,0.12)',
          }}>
            <View style={{
              width: 42,
              height: 4,
              borderRadius: 4,
              backgroundColor: '#555164',
              alignSelf: 'center',
              marginBottom: 18,
            }} />

            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 22,
            }}>
              <Text style={{
                color: '#FFFFFF',
                fontSize: 20,
                fontWeight: '800',
              }}>
                Interact
              </Text>
              <Pressable onPress={() => setShowSoloInteract(false)}>
                <Ionicons name="close-circle" size={27} color="#A7A0B6" />
              </Pressable>
            </View>

            <Pressable
              onPress={() => setShowSoloComments(value => !value)}
              style={{
                minHeight: 76,
                paddingHorizontal: 15,
                borderRadius: 19,
                backgroundColor: 'rgba(255,255,255,0.055)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.09)',
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <View style={{
                width: 43,
                height: 43,
                borderRadius: 14,
                backgroundColor: 'rgba(255,69,173,0.15)',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={23}
                  color="#FF79D5"
                />
              </View>

              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: '800',
                }}>
                  Show LIVE Comments
                </Text>
                <Text style={{
                  color: '#A8A0B7',
                  fontSize: 11,
                  marginTop: 4,
                }}>
                  Show or hide comments on your screen
                </Text>
              </View>

              <View style={{
                width: 48,
                height: 28,
                borderRadius: 16,
                paddingHorizontal: 3,
                justifyContent: 'center',
                alignItems: showSoloComments ? 'flex-end' : 'flex-start',
                backgroundColor: showSoloComments ? '#FE2C85' : '#50495D',
              }}>
                <View style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: '#FFFFFF',
                }} />
              </View>
            </Pressable>
          </View>
        </View>
      )}
      <LivexaEnhanceSheet visible={soloEnhanceOpen} onClose={() => setSoloEnhanceOpen(false)} />
      {showMore && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 80 }}>
          <Pressable onPress={() => setShowMore(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.10)' }} />
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 14, paddingBottom: 80, backgroundColor: 'rgba(5,18,10,0.40)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900' }}>More</Text>
              <Pressable onPress={() => setShowMore(false)}><Ionicons name="close" size={23} color="#FFFFFF" /></Pressable>
            </View>
              {Platform.OS === 'android' && soloHostCameraMode === 'camera' && (
                <Pressable onPress={() => { setShowMore(false); setSoloEnhanceOpen(true); }}
                  style={{ minHeight: 48, borderRadius: 14, paddingHorizontal: 14, backgroundColor: 'rgba(25,244,91,0.11)', flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="sparkles-outline" size={23} color="#19F45B" />
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginLeft: 12 }}>Enhance</Text>
                </Pressable>
              )}
                          {connectedCoHost && (
                <Pressable
                  onPress={() => {
                    setShowMore(false);
                    setShowSoloInteract(true);
                  }}
                  style={{
                    minHeight: 58,
                    paddingHorizontal: 14,
                    marginVertical: 8,
                    borderRadius: 16,
                    backgroundColor: 'rgba(255,255,255,0.07)',
                    flexDirection: 'row',
                    alignItems: 'center',
                  }}
                >
                  <Ionicons name="options-outline" size={24} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginLeft: 12 }}>
                    Interact
                  </Text>
                </Pressable>
              )}
              {/* Real LiveKit Mic control */}
              <Pressable
                disabled={soloMicBusy}
                onPress={async () => {
                  const toggle = soloMicControllerRef.current;
                  if (!toggle) {
                    Alert.alert('Microphone', 'LIVE microphone not connected yet.');
                    return;
                  }
                  setSoloMicBusy(true);
                  try {
                    await toggle();
                  } catch (error: any) {
                    Alert.alert('Microphone', error?.message ?? 'Mic control failed');
                  } finally {
                    setSoloMicBusy(false);
                  }
                }}
                style={{
                  minHeight: 62,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  marginVertical: 8,
                  backgroundColor: 'rgba(255,255,255,0.07)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons
                    name={soloMicEnabled ? 'mic-outline' : 'mic-off-outline'}
                    size={24}
                    color="#FFFFFF"
                  />
                  <Text style={{
                    color: '#FFFFFF',
                    fontSize: 14,
                    fontWeight: '700',
                    marginLeft: 12,
                  }}>
                    Mute Microphone
                  </Text>
                </View>
                <View style={{
                  width: 45,
                  height: 27,
                  borderRadius: 14,
                  paddingHorizontal: 3,
                  justifyContent: 'center',
                  backgroundColor: soloMicEnabled ? '#454850' : '#FE2C55',
                  alignItems: soloMicEnabled ? 'flex-start' : 'flex-end',
                }}>
                  <View style={{
                    width: 21,
                    height: 21,
                    borderRadius: 11,
                    backgroundColor: '#FFFFFF',
                  }} />
                </View>
              </Pressable>
              <Pressable
                onPress={() => setSoloMirror(value => !value)}
                style={{
                  minHeight: 58,
                  paddingHorizontal: 14,
                  marginTop: 8,
                  borderRadius: 16,
                  backgroundColor: 'rgba(255,255,255,0.065)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="swap-horizontal-outline" size={23} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', marginLeft: 12, fontSize: 14, fontWeight: '700' }}>
                    Mirror Video
                  </Text>
                </View>
                <View style={{
                  width: 45,
                  height: 27,
                  borderRadius: 14,
                  paddingHorizontal: 3,
                  justifyContent: 'center',
                  alignItems: soloMirror ? 'flex-end' : 'flex-start',
                  backgroundColor: soloMirror ? '#FE2C55' : '#454850',
                }}>
                  <View style={{
                    width: 21,
                    height: 21,
                    borderRadius: 11,
                    backgroundColor: '#FFFFFF',
                  }} />
                </View>
              </Pressable>
              {/* SOLO CAMERA / DP LIVE MODE */}
              <Pressable
                disabled={soloCameraModeBusy}
                onPress={async () => {
                  if (soloCameraModeBusy) return;

                  if (soloHostCameraMode === 'camera' && !avatarUrl) {
                    Alert.alert('Profile Photo', 'Please set your profile photo before using DP LIVE.');
                    return;
                  }

                  const controller = soloCameraModeRef.current;
                  if (!controller) {
                    Alert.alert('Camera', 'LIVE camera is not connected yet.');
                    return;
                  }

                  const nextMode = soloHostCameraMode === 'camera' ? 'dp' : 'camera';

                  setSoloCameraModeBusy(true);
                  try {
                    await controller(nextMode === 'camera');
                    setSoloHostCameraMode(nextMode);
                    setHostCameraMode(nextMode);
                  } catch (error: any) {
                    Alert.alert('Camera / DP LIVE', error?.message ?? 'Unable to change LIVE mode.');
                  } finally {
                    setSoloCameraModeBusy(false);
                  }
                }}
                style={{
                  minHeight: 58,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  marginTop: 8,
                  backgroundColor: 'rgba(255,255,255,0.065)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons
                    name={soloHostCameraMode === 'camera' ? 'camera-outline' : 'person-circle-outline'}
                    size={24}
                    color="#FFFFFF"
                  />
                  <Text style={{
                    color: '#FFFFFF',
                    marginLeft: 12,
                    fontSize: 14,
                    fontWeight: '700',
                  }}>
                    {soloCameraModeBusy ? 'Switching...' : 'DP LIVE'}
                  </Text>
                </View>
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                  {soloHostCameraMode === 'dp' ? 'ON' : 'OFF'}
                </Text>
              </Pressable>

              {/* Real LiveKit front/back camera switch */}
              <Pressable
                disabled={soloFlipBusy}
                onPress={async () => {
                  const flip = soloFlipRef.current;
                  if (!flip) {
                    Alert.alert('Camera', 'LIVE camera is not connected yet.');
                    return;
                  }

                  setSoloFlipBusy(true);
                  try {
                    await flip();
                  } catch (error: any) {
                    Alert.alert('Flip Camera', error?.message ?? 'Camera switch failed');
                  } finally {
                    setSoloFlipBusy(false);
                  }
                }}
                style={{
                  minHeight: 58,
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  marginTop: 8,
                  backgroundColor: 'rgba(255,255,255,0.065)',
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Ionicons name="camera-reverse-outline" size={24} color="#FFFFFF" />
                <Text style={{
                  color: '#FFFFFF',
                  marginLeft: 12,
                  fontSize: 14,
                  fontWeight: '700',
                }}>
                  {soloFlipBusy ? 'Switching Camera...' : 'Flip Camera'}
                </Text>
              </Pressable>

          </View>
        </View>
      )}
          <WorldwideHostRankingModal
        visible={soloRankingVisible}
        onClose={() => setSoloRankingVisible(false)}
      />

      <LiveProfileBottomSheet
        visible={soloProfileVisible}
        userId={coHostCrystalUserId ?? profileUserId ?? null}
        onClose={() => { setSoloProfileVisible(false); setCoHostCrystalUserId(null); }}
      />
      <UniversalGiftOverlayHost layer={48} />
      <LivexaGiftBannerHost mode={connectedCoHost ? "paired" : "soloHost"} />
    </View>
    </LivexaGiftBannerProvider>
    </UniversalGiftOverlayProvider>
  );
}

function LiveSetupScreen({
  onClose,
  onGoLive,
}: {
  onClose: () => void;
  onGoLive: (
    goalDraft?: LiveGoalDraft | null,
    metadataDraft?: LiveMetadataDraft | null
  ) => boolean | Promise<boolean>;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [title, setTitle] = useState('Going LIVE on LIVEXA');

  // LIVEXA_PRELIVE_COVER_TOPIC_V1
  const [liveCoverAsset, setLiveCoverAsset] =
    useState<ImagePicker.ImagePickerAsset | null>(null);

  const [coverBusy, setCoverBusy] = useState(false);

  const [liveTopic, setLiveTopic] =
    useState<string | null>(null);

  const [topicPickerVisible, setTopicPickerVisible] =
    useState(false);

  const liveTopics = [
    'Just Chatting',
    'Music',
    'Entertainment',
    'Gaming',
    'Talent',
    'Lifestyle',
    'Beauty & Fashion',
    'Food',
    'Travel',
    'Sports',
    'Education',
    'Other',
  ];

  const selectLiveCover = async () => {
    if (coverBusy) return;

    setCoverBusy(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Cover access',
          'Allow gallery access to select a LIVE cover.'
        );
        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [3, 4],
          quality: 0.8,
        });

      if (!result.canceled && result.assets.length) {
        const asset = result.assets[0];

        if (asset.fileSize && asset.fileSize > 5242880) {
          Alert.alert(
            'LIVE cover',
            'Please select an image smaller than 5 MB.'
          );
          return;
        }

        setLiveCoverAsset(asset);
      }
    } catch (error: any) {
      Alert.alert(
        'LIVE cover',
        error?.message ?? 'Unable to select cover.'
      );
    } finally {
      setCoverBusy(false);
    }
  };

  const openCoverOptions = () => {
    if (coverBusy) return;

    if (!liveCoverAsset) {
      void selectLiveCover();
      return;
    }

    Alert.alert(
      'LIVE cover',
      'Manage your LIVE cover',
      [
        {
          text: 'Change cover',
          onPress: () => { void selectLiveCover(); },
        },
        {
          text: 'Remove cover',
          style: 'destructive',
          onPress: () => setLiveCoverAsset(null),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };
  const [visibility, setVisibility] = useState<'Public' | 'Friends'>('Public');
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('front');
  const [preliveEnhanceOpen, setPreliveEnhanceOpen] = useState(false);
  const [preliveStarting, setPreliveStarting] = useState(false);
  const preliveStartLock = useRef(false);
  const preliveCamera = useRef<BeautyPreviewHandle | null>(null);
  const [previewVersion, setPreviewVersion] = useState(0);
  const preliveMounted = useRef(true);
  useEffect(() => {
    preliveMounted.current = true;
    return () => { preliveMounted.current = false; };
  }, []);
  const [micEnabled, setMicEnabled] = useState(true);
  const [goalEditorVisible, setGoalEditorVisible] = useState(false);
  const [liveGoalDraft, setLiveGoalDraft] = useState<LiveGoalDraft | null>(null);

  if (!permission) {
    return <View style={{ flex: 1, backgroundColor: '#05080B' }} />;
  }

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: '#05080B', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <ExpoStatusBar style="light" />
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 26,
            backgroundColor: '#10191E',
            borderWidth: 1,
            borderColor: '#2A3941',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="videocam-outline" size={34} color="#19F45B" />
        </View>
        <Text style={{ color: '#FFFFFF', fontSize: 21, fontWeight: '900', marginTop: 18 }}>
          Camera access required
        </Text>
        <Text
          style={{
            color: '#929DA5',
            fontSize: 14,
            textAlign: 'center',
            lineHeight: 21,
            marginTop: 8,
          }}
        >
          Allow camera access to preview your LIVE before you start.
        </Text>
        <Pressable
          onPress={requestPermission}
          style={{
            marginTop: 22,
            height: 50,
            paddingHorizontal: 28,
            borderRadius: 25,
            backgroundColor: '#19F45B',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#031008', fontSize: 15, fontWeight: '900' }}>Allow Camera</Text>
        </Pressable>
        <Pressable onPress={onClose} style={{ marginTop: 10, padding: 10 }}>
          <Text style={{ color: '#AAB3BA', fontSize: 14, fontWeight: '700' }}>Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#05080B' }}>
      <ExpoStatusBar style="light" />

      {/* TOP CAMERA STAGE - separate from setup area */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: '#05080B',
          overflow: 'hidden',
        }}
      >
        {Platform.OS === 'android' ? (
          <LivexaBeautyPreview key={previewVersion} facing={cameraFacing} ref={preliveCamera} />
        ) : (
          <CameraView style={{ flex: 1 }} facing={cameraFacing} />
        )}


        {/* CLEAN LIVE HEADER */}
        <View style={{
          position: 'absolute',
          top: 48,
          left: 22,
          right: 22,
          zIndex: 15,
        }}>
          <Pressable
            onPress={onClose}
            style={{ width: 42, height: 48, justifyContent: 'center' }}
          >
            <Ionicons name="close" size={32} color="#FFFFFF" />
          </Pressable>

          <View style={{
            marginTop: 18,
            minHeight: 112,
            borderRadius: 12,
            backgroundColor: 'rgba(28,28,28,0.30)',
            flexDirection: 'row',
            padding: 10,
            alignItems: 'flex-start',
          }}>
            <Pressable
              onPress={openCoverOptions}
              disabled={coverBusy}
              style={{
                width: 80,
                height: 92,
                backgroundColor: 'rgba(0,0,0,0.30)',
                borderRadius: 8,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {liveCoverAsset ? (
                <>
                  <Image
                    source={{ uri: liveCoverAsset.uri }}
                    style={{
                      position: 'absolute',
                      width: '100%',
                      height: '100%',
                    }}
                    resizeMode="cover"
                  />

                  <View style={{
                    position: 'absolute',
                    bottom: 4,
                    right: 4,
                    backgroundColor: 'rgba(0,0,0,0.65)',
                    borderRadius: 12,
                    padding: 4,
                  }}>
                    <Ionicons
                      name="create-outline"
                      size={15}
                      color="#FFFFFF"
                    />
                  </View>
                </>
              ) : (
                <>
                  <Ionicons
                    name="camera-outline"
                    size={27}
                    color="#FFFFFF"
                  />
                  <Text style={{
                    color: '#FFFFFF',
                    fontSize: 11,
                    marginTop: 7,
                  }}>
                    {coverBusy ? 'Opening...' : 'Add cover'}
                  </Text>
                </>
              )}
            </Pressable>

            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={120}
              placeholder="Add LIVE title"
              placeholderTextColor="#DDDDDD"
              style={{
                flex: 1,
                color: '#FFFFFF',
                fontSize: 16,
                fontWeight: '700',
                marginLeft: 12,
                paddingTop: 6,
              }}
            />
            <Ionicons name="create-outline" size={21} color="#FFFFFF" />
          </View>

          <View style={{ flexDirection: 'row', gap: 9, marginTop: 10 }}>
            <Pressable onPress={() => setTopicPickerVisible(true)} style={{
              flex: 1,
              height: 43,
              backgroundColor: 'rgba(28,28,28,0.30)',
              borderRadius: 7,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 12,
            }}>
              <Ionicons name="pricetag-outline" size={18} color="#FFD455" />
              <Text numberOfLines={1} style={{ color: '#FFFFFF', marginLeft: 8, flexShrink: 1 }}>
                {liveTopic ?? 'Add topic'}
              </Text>
            </Pressable>

            <Pressable onPress={() => setGoalEditorVisible(true)} style={{
              flex: 1,
              height: 43,
              backgroundColor: 'rgba(28,28,28,0.30)',
              borderRadius: 7,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 12,
            }}>
              <Text style={{ fontSize: 19, lineHeight: 23 }}>🎯</Text>
              <Text style={{ color: '#FFFFFF', marginLeft: 8 }}>
                {liveGoalDraft ? 'LIVE goal added' : 'Add LIVE goal'}
              </Text>
            </Pressable>
          </View>
        </View>
        {Platform.OS === 'android' && !preliveStarting && (
          <View style={{ position: 'absolute', right: 14, top: '43%', zIndex: 16, alignItems: 'center', gap: 15 }}>
            <Pressable accessibilityLabel="Enhance camera" onPress={() => setPreliveEnhanceOpen(true)}
              style={{ alignItems: 'center', padding: 5, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.28)' }}>
              <Ionicons name="sparkles-outline" size={28} color="#19F45B" />
              <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>Enhance</Text>
            </Pressable>
            <Pressable accessibilityLabel="Flip camera" onPress={() => setCameraFacing(v => v === 'front' ? 'back' : 'front')} style={{ alignItems: 'center', padding: 5 }}>
              <Ionicons name="camera-reverse-outline" size={27} color="#FFF" />
              <Text style={{ color: '#FFF', fontSize: 11 }}>Flip</Text>
            </Pressable>
          </View>
        )}
      </View>
      <LivexaEnhanceSheet visible={preliveEnhanceOpen} onClose={() => setPreliveEnhanceOpen(false)} />
{/* BOTTOM SETUP AREA */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 20,
          backgroundColor: 'rgba(0,0,0,0.18)',
          paddingHorizontal: 18,
          paddingTop: 18,
          paddingBottom: 37,
        }}
      >
        {/* FLOATING LIVE CONTROLS */}
        <View style={{ marginTop: 15 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {[
              ...(Platform.OS === 'android' ? [] : [{ icon: 'camera-reverse-outline', label: 'Flip', action: 'flip' }, { icon: 'sparkles-outline', label: 'Effects', action: undefined }]),
              { icon: 'settings-outline', label: 'Settings' },
              { icon: 'share-outline', label: 'Share' },
            ].map((item) => (
              <Pressable
                key={item.label}
                disabled={!item.action}
                onPress={() => {

                  if (item.action === 'flip') {
                    setCameraFacing(v => v === 'front' ? 'back' : 'front');
                  }
                }}
                style={{ alignItems: 'center', opacity: item.action ? 1 : 0.6 }}
              >
                <Ionicons name={item.icon as any} size={27} color="#FFFFFF" />
                <Text style={{ color: '#FFF', fontSize: 11, marginTop: 5 }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 20 }}>


            <Pressable onPress={() => setMicEnabled(v => !v)} style={{ alignItems: 'center' }}>
              <Ionicons name={micEnabled ? 'mic-outline' : 'mic-off-outline'} size={27} color="#FFFFFF" />
              <Text style={{ color: '#FFF', fontSize: 11, marginTop: 5 }}>{micEnabled ? 'Mic On' : 'Mic Off'}</Text>
            </Pressable>
          </View>
        </View>
{/* PRIMARY ACTION */}
        <Pressable
          disabled={preliveStarting}
          onPress={async () => {
            if (preliveStartLock.current) return;
            preliveStartLock.current = true;
            setPreliveStarting(true);
            setPreliveEnhanceOpen(false);
            let liveStarted = false;
            try {
              await preliveCamera.current?.stop();
              if (!preliveMounted.current) return;
              liveStarted = await onGoLive(liveGoalDraft, {
                title: title.trim(),
                topic: liveTopic,
                coverUri: liveCoverAsset?.uri ?? null,
              });
            } catch (error) {
              console.warn('[LIVEXABeauty] Camera handoff failed', error);
              Alert.alert('LIVE setup', 'Could not release preview camera. Please try again.');
            } finally {
              if (preliveMounted.current && !liveStarted) {
                setPreviewVersion(v => v + 1);
                setPreliveStarting(false);
                preliveStartLock.current = false;
              }
            }
          }}
          style={{
            height: 52,
            width: '80%',
            alignSelf: 'center',
            borderRadius: 20,
            marginTop: 13,
            backgroundColor: '#19F45B',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            shadowColor: '#19F45B',
            shadowOpacity: 0.40,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 10,
          }}
        >
          <View
            style={{
              width: 31,
              height: 31,
              borderRadius: 16,
              backgroundColor: 'rgba(3,16,8,0.13)',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 9,
            }}
          >
            <Ionicons name="radio" size={17} color="#031008" />
          </View>
          <Text style={{ color: '#031008', fontSize: 18, fontWeight: '900', letterSpacing: 0.2 }}>
            GO LIVE
          </Text>
        </Pressable>

        <Text
          style={{
            color: '#58656E',
            fontSize: 9,
            textAlign: 'center',
            marginTop: 8,
            fontWeight: '700',
          }}
        >
          You can change your LIVE settings after starting.
        </Text>
      </View>
      <Modal
        visible={topicPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTopicPickerVisible(false)}
      >
        <View style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: 'rgba(0,0,0,0.60)',
        }}>
          <View style={{
            maxHeight: '75%',
            backgroundColor: '#101619',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 20,
            paddingBottom: 32,
          }}>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
            }}>
              <Text style={{
                color: '#FFFFFF',
                fontSize: 22,
                fontWeight: '800',
              }}>
                Add topic
              </Text>

              <Pressable
                onPress={() => setTopicPickerVisible(false)}
                hitSlop={12}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color="#FFFFFF"
                />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
            >
              {liveTopics.map(topic => {
                const selected = liveTopic === topic;

                return (
                  <Pressable
                    key={topic}
                    onPress={() => {
                      setLiveTopic(topic);
                      setTopicPickerVisible(false);
                    }}
                    style={{
                      minHeight: 48,
                      borderRadius: 10,
                      marginBottom: 6,
                      paddingHorizontal: 14,
                      backgroundColor: selected
                        ? '#183322' : '#1C2428',
                      borderWidth: 1,
                      borderColor: selected
                        ? '#19F45B' : '#30383D',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: '600',
                    }}>
                      {topic}
                    </Text>

                    {selected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color="#19F45B"
                      />
                    )}
                  </Pressable>
                );
              })}

              {liveTopic && (
                <Pressable
                  onPress={() => {
                    setLiveTopic(null);
                    setTopicPickerVisible(false);
                  }}
                  style={{
                    padding: 16,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#FF7777' }}>
                    Remove topic
                  </Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <LivexaLiveGoalEditor
        visible={goalEditorVisible}
        value={liveGoalDraft}
        onClose={() => setGoalEditorVisible(false)}
        onSave={draft => {
          setLiveGoalDraft(draft);
          setGoalEditorVisible(false);
        }}
      />
</View>
  );
}

function CreateScreen({ onSelect, onGallery, topInset = 0 }: { onSelect: (tab: string) => void; onGallery: () => void; topInset?: number }) {
  const quickActions = [
    { icon: 'grid-outline', label: 'Templates' },
    { icon: 'color-wand-outline', label: 'AI Tools' },
    { icon: 'document-text-outline', label: 'Drafts' },
    { icon: 'images-outline', label: 'Gallery' },
  ];

  const renderHeroCard = ({
    title,
    subtitle,
    image,
    icon,
    iconColor,
    onPress,
    live,
  }: {
    title: string;
    subtitle: string;
    image: string;
    icon: string;
    iconColor: string;
    onPress: () => void;
    live?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        height: 242,
        borderRadius: 24,
        overflow: 'hidden',
        marginBottom: 14,
        backgroundColor: '#0B151B',
        borderWidth: 1,
        borderColor: live ? '#3A2450' : '#24434A',
        opacity: pressed ? 0.94 : 1,
      })}
    >
      <Image
        source={{ uri: image }}
        resizeMode="cover"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: live ? 'rgba(16,5,31,0.70)' : 'rgba(4,22,27,0.66)' }} />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: live ? '#A56CFF' : '#19F45B' }} />
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 150, backgroundColor: live ? 'rgba(12,5,23,0.72)' : 'rgba(3,16,19,0.72)' }} />

      <View style={{ flex: 1, padding: 22, justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'flex-end' }}>
          <View style={{
            width: 72,
            height: 72,
            borderRadius: 24,
            backgroundColor: live ? 'rgba(15,24,36,0.82)' : 'rgba(225,255,237,0.94)',
            borderWidth: 1,
            borderColor: live ? 'rgba(180,115,255,0.45)' : 'rgba(255,255,255,0.75)',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Ionicons name={icon as any} size={36} color={iconColor} />
          </View>
        </View>

        <View style={{ paddingRight: 58 }}>
          {live && (
            <View style={{
              alignSelf: 'flex-start',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 12,
              backgroundColor: 'rgba(25,244,91,0.15)',
              borderWidth: 1,
              borderColor: 'rgba(25,244,91,0.35)',
              marginBottom: 8,
            }}>
              <Text style={{ color: '#19F45B', fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>LIVE NOW</Text>
            </View>
          )}
          <Text style={{ color: '#FFFFFF', fontSize: 27, fontWeight: '900', letterSpacing: -0.5 }}>
            {title}
          </Text>
          <Text style={{ color: '#D0D8DD', fontSize: 14, marginTop: 5, lineHeight: 20 }}>
            {subtitle}
          </Text>
        </View>

        <View style={{
          position: 'absolute',
          right: 20,
          bottom: 20,
          width: 54,
          height: 54,
          borderRadius: 27,
          backgroundColor: '#19F45B',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#19F45B',
          shadowOpacity: 0.45,
          shadowRadius: 14,
          elevation: 10,
        }}>
          <Ionicons name="chevron-forward" size={28} color="#041009" />
        </View>
      </View>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#03070B' }}>
      <View style={{
        height: 86 + topInset,
        paddingTop: topInset,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#17222A',
      }}>
        <Pressable
          onPress={() => onSelect('For You')}
          style={{
            position: 'absolute',
            left: 18,
            top: topInset + 17,
            width: 50,
            height: 50,
            borderRadius: 25,
            backgroundColor: '#111920',
            borderWidth: 1,
            borderColor: '#26343D',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </Pressable>
        <Text style={{ color: '#FFFFFF', fontSize: 26, fontWeight: '900', letterSpacing: -0.4 }}>
          Create
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18, flexGrow: 1 }}
      >
        {renderHeroCard({
          title: 'Create Video',
          subtitle: 'Record, edit and share amazing videos',
          image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=88',
          icon: 'videocam',
          iconColor: '#19F45B',
          onPress: () => onSelect('CreateVideo'),
        })}

        {renderHeroCard({
          title: 'Go LIVE',
          subtitle: 'Connect with your audience in real time',
          image: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=88',
          icon: 'radio-outline',
          iconColor: '#19F45B',
          live: true,
          onPress: () => onSelect('LiveSetup'),
        })}

        <View style={{ flex: 1, minHeight: 8 }} />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 2 }}>
          {quickActions.map((item) => (
            <Pressable
              key={item.label}
              onPress={item.label === 'Gallery' ? onGallery : undefined}
              style={{
                flex: 1,
                minHeight: 92,
                borderRadius: 18,
                backgroundColor: '#0C141A',
                borderWidth: 1,
                borderColor: '#1E2B34',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 5,
              }}
            >
              <Ionicons name={item.icon as any} size={24} color="#F1F5F7" />
              <Text style={{ color: '#B8C1C8', fontSize: 11, fontWeight: '800', marginTop: 9 }}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}


const videoTextFonts = {
  Classic: {fontFamily:'sans-serif',fontWeight:'normal',fontStyle:'normal'},
  Strong: {fontFamily:'sans-serif',fontWeight:'bold',fontStyle:'normal'},
  Elegance: {fontFamily:'serif',fontWeight:'normal',fontStyle:'italic'},
  Retro: {fontFamily:'monospace',fontWeight:'normal',fontStyle:'normal'},
  Vintage: {fontFamily:'serif',fontWeight:'bold',fontStyle:'normal'},
} as const;
import StickerDrawer from './components/StickerDrawer';
import StickerInteractiveLayer from './components/StickerInteractiveLayer';
type VideoTextLayer = {stickerId?:string;id:number; text:string; color:string; font:keyof typeof videoTextFonts; x:number; y:number; size:number; rotation:number};
import {videoColorDefaults as lvFilterDefault, videoColorPipeline as lvColorPipeline, videoColorEdited as lvFilterEdited, type VideoColorState as LvFilter} from './components/VideoAdjustmentEngine';
function EditVideoScreen({ uri, initialColor, initialLayers, onSaveDraft, onBack, onNext }: { uri: string; initialColor?: LvFilter; initialLayers?: DraftVideoLayer[]; onSaveDraft:(input:VideoDraftInput)=>Promise<void>; onBack: () => void; onNext: (outputUri: string, color: LvFilter) => void }) {
  const player = useVideoPlayer(null, (p) => { p.loop = true; p.timeUpdateEventInterval = .25; });
  const [filter,setFilter]=useState<LvFilter>(initialColor??lvFilterDefault);
  const [filterPanel,setFilterPanel]=useState<'Filters'|'Adjust'|null>(null);
  const previousFilter=useRef(lvFilterDefault);
  const filterActivated=useRef(!!initialColor&&lvFilterEdited(initialColor));
  const [thumb,setThumb]=useState<string|null>(null);
  const thumbImage=useLvSkiaImage(thumb);
  const [playback,setPlayback]=useState({time:0,duration:0,playing:true});
  const [filterFailed,setFilterFailed]=useState(false);
  const colorPlayer=player as unknown as {
    setLivexaColorPipeline?:(matrix:number[])=>Promise<void>;
    exportLivexaColorVideo?:(sourceUri:string, matrix:number[])=>Promise<string>;
    cancelLivexaColorExport?:()=>Promise<void>;
  };
  const nativeFilter=colorPlayer.setLivexaColorPipeline;
  const [exporting,setExporting]=useState(false);
  const exportLock=useRef(false);
  const exportCancelled=useRef(false);
  const editorAlive=useRef(true);
  useEffect(()=>{
    editorAlive.current=true;
    return ()=>{
      editorAlive.current=false;
      exportCancelled.current=true;
      if(exportLock.current&&colorPlayer.cancelLivexaColorExport){
        try { void colorPlayer.cancelLivexaColorExport().catch(()=>{}); } catch {}
      }
    };
  },[player]);
  const [filterReady,setFilterReady]=useState(false);
  useEffect(()=>{
    let alive=true;
    setFilterReady(false);
    void (async()=>{
      try {
        let ready=false;
        if(Platform.OS==='android'&&nativeFilter){
          try {
            // ExoPlayer's effect pipeline must be configured before the media is prepared.
            await nativeFilter.call(player,lvColorPipeline(initialColor??lvFilterDefault));
            ready=true;
          }catch(e){console.warn('[LIVEXA-FILTER] Preview initialization failed:',e);}
        }
        if(!alive)return;
        if(initialColor&&lvFilterEdited(initialColor)&&!ready)setFilterFailed(true);
        await player.replaceAsync(uri);
        if(alive){setFilterReady(ready);player.play();}
      } catch {
        if(alive)Alert.alert('Video unavailable','Could not prepare the selected video. Please return and retry.');
      }
    })();
    return()=>{alive=false;};
  },[player,uri]);
  useEffect(()=>{let alive=true;void import('expo-video-thumbnails').then(m=>m.getThumbnailAsync(uri,{time:0,quality:.5})).then(v=>{if(alive)setThumb(v.uri);}).catch(()=>{});return()=>{alive=false;};},[uri]);
  useEffect(()=>{const tick=()=>setPlayback({time:player.currentTime||0,duration:player.duration||0,playing:player.playing});const a=player.addListener('timeUpdate',tick);const b=player.addListener('playingChange',tick);tick();return()=>{a.remove();b.remove();};},[player]);
  useEffect(()=>{if(!nativeFilter||Platform.OS!=='android'||!filterActivated.current||exportLock.current)return;let active=true;const timer=setTimeout(()=>{void nativeFilter.call(player,lvColorPipeline(filter)).then(()=>{if(active)setFilterFailed(false);}).catch(()=>{if(active)setFilterFailed(true);});},90);return()=>{active=false;clearTimeout(timer);};},[player,filter,filterPanel]);
  const openFilter=(panel:'Filters'|'Adjust')=>{
    if(exportLock.current)return;
    if(filterPanel){setFilterPanel(panel);return;}
    if(Platform.OS!=='android'||!nativeFilter||!filterReady){
      Alert.alert('Video filters','Filter preview is unavailable in this build, or the video is still loading.');
      return;
    }
    filterActivated.current=true;previousFilter.current=filter;setFilterFailed(false);setSelected(null);setFilterPanel(panel);
  };
  const closeFilter=(apply:boolean)=>{if(!apply)setFilter(previousFilter.current);setFilterPanel(null);};
  const fmt=(n:number)=>`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`;
  const [layers,setLayers] = useState<VideoTextLayer[]>(initialLayers??[]);
  const [savingDraft,setSavingDraft]=useState(false);
  const draftLock=useRef(false);
  const [stickerPanel,setStickerPanel]=useState(false);
  const [draft,setDraft] = useState<VideoTextLayer|null>(null);
  const [stage,setStage] = useState({width:0,height:0});
  const [ratio,setRatio] = useState(0);
  const [selected,setSelected] = useState<number|null>(null);
  const [bounds,setBounds]=useState<Record<number,{width:number;height:number}>>({});
  const serial = useRef(Math.max(0,...(initialLayers??[]).map(l=>l.id)));
  const gesture = useRef<{base:VideoTextLayer; latest:VideoTextLayer; x:number;y:number;distance:number;angle:number;count:number;moved:boolean}|null>(null);
  const wasPlaying = useRef(false);
  useEffect(()=>{
    const update=(tracks:readonly {size:{width:number;height:number}}[])=>{const s=tracks[0]?.size;if(s?.width>0&&s?.height>0)setRatio(s.width/s.height);};
    update(player.availableVideoTracks);
    const sub=player.addListener('sourceLoad',e=>update(e.availableVideoTracks));
    return ()=>sub.remove();
  },[player]);
  const w=ratio>0?Math.min(stage.width,stage.height*ratio):0;
  const h=ratio>0?w/ratio:0;
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
  const change=(v:VideoTextLayer)=>setLayers(old=>old.map(l=>l.id===v.id?v:l));
  const geometry=(e:any)=>{const a=e.nativeEvent.touches[0],b=e.nativeEvent.touches[1];if(!a)return null;return {count:b?2:1,x:b?(a.pageX+b.pageX)/2:a.pageX,y:b?(a.pageY+b.pageY)/2:a.pageY,distance:b?Math.max(1,Math.hypot(b.pageX-a.pageX,b.pageY-a.pageY)):1,angle:b?Math.atan2(b.pageY-a.pageY,b.pageX-a.pageX)*180/Math.PI:0};};
  const begin=(v?:VideoTextLayer)=>{if(!v&&layers.filter(l=>!l.stickerId).length>=8){Alert.alert('Text limit','Up to 8 text layers per video.');return;}wasPlaying.current=player.playing;player.pause();setDraft(v??{id:++serial.current,text:'',color:'#ffffff',font:'Classic',x:.5,y:.5,size:6,rotation:0});};
  const finish=(save:boolean)=>{if(save&&draft){const v={...draft,text:draft.text.trim()};if(v.text){setLayers(old=>old.some(l=>l.id===v.id)?old.map(l=>l.id===v.id?v:l):[...old,v]);setSelected(v.id);} }setDraft(null);if(wasPlaying.current)player.play();};
  const addSticker=(id:string)=>{if(layers.filter(l=>l.stickerId).length>=12){Alert.alert('Sticker limit','Up to 12 stickers per video.');return;}const v:VideoTextLayer={id:++serial.current,stickerId:id,text:id,color:'#fff',font:'Classic',x:.5,y:.5,size:22,rotation:0};setLayers(old=>[...old,v]);setSelected(v.id);};
  const removeSticker=(id:number)=>{setLayers(old=>old.filter(l=>l.id!==id));setSelected(null);};
  const leave=()=>{if(exportLock.current||draftLock.current)return;if(draft){finish(false);return;}if(stickerPanel){setStickerPanel(false);setSelected(null);return;}if(filterPanel){closeFilter(false);return;}if(layers.length||lvFilterEdited(filter)){Alert.alert('Discard edits?','Returning to Trim will remove current text, sticker and filter edits.',[{text:'Cancel',style:'cancel'},{text:'Discard',style:'destructive',onPress:onBack}]);}else onBack();};
  useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{leave();return true;});return ()=>sub.remove();});
  const next=async()=>{
    if(exportLock.current||draftLock.current)return;
    if(stickerPanel){setStickerPanel(false);setSelected(null);return;}
    if(filterPanel){Alert.alert('Apply or cancel filters first');return;}
    if(layers.length){Alert.alert('Video layers','Video text and sticker export is not available yet. Remove these layers before publishing.');return;}
    if(!lvFilterEdited(filter)){onNext(uri,{...lvFilterDefault});return;}
    if(filterFailed){Alert.alert('Filter preview failed','Reset the color settings or reopen this video.');return;}
    if(Platform.OS!=='android'||!colorPlayer.exportLivexaColorVideo){
      Alert.alert('Video filter export','The updated Android build is required to publish color-edited video. Your original will not be posted instead.');
      return;
    }
    exportLock.current=true;
    exportCancelled.current=false;
    setExporting(true);
    const wasPlaying=player.playing;
    const returnTime=player.currentTime;
    player.pause();
    try{
      // Free the preview decoder before Transformer needs hardware decoder/encoder resources.
      await player.replaceAsync(null);
      if(!editorAlive.current||exportCancelled.current)throw new Error('Video export cancelled.');
      const result=await colorPlayer.exportLivexaColorVideo(uri,lvColorPipeline(filter));
      if(!editorAlive.current||exportCancelled.current)throw new Error('Video export cancelled.');
      if(typeof result!=='string'||!result.startsWith('file:'))throw new Error('Edited MP4 unavailable.');
      onNext(result,{...filter});
    }catch(e:any){
      if(editorAlive.current){
        if(!exportCancelled.current&&e?.code!=='LIVEXA_EXPORT_CANCELLED'){
          Alert.alert('Video export failed',String(e?.message??'Please retry. The original video was not published.').slice(0,240));
        }
        try{
          await player.replaceAsync(uri);
          if(editorAlive.current){
            player.currentTime=returnTime;
            if(wasPlaying)player.play();
          }
        }catch{
          if(editorAlive.current){setFilterFailed(true);Alert.alert('Preview unavailable','Return to the editor and reopen the video.');}
        }
      }
    }finally{
      exportLock.current=false;
      if(editorAlive.current)setExporting(false);
    }
  };
  const saveDraft=async()=>{
    if(exportLock.current||draftLock.current||draft||filterPanel||stickerPanel||gesture.current)return;
    draftLock.current=true;setSavingDraft(true);
    const playing=player.playing;player.pause();
    try{await onSaveDraft({stage:'editor',sourceUri:uri,thumbnailUri:thumb??undefined,color:{...filter},layers:layers.map(layer=>({...layer}))});}
    catch(e:any){if(editorAlive.current){Alert.alert('Draft not saved',String(e?.message??'Please retry.'));if(playing)player.play();}}
    finally{draftLock.current=false;if(editorAlive.current)setSavingDraft(false);}
  };
  const tool=(label:string,icon:any,action:()=>void)=><Pressable accessibilityLabel={label} onPress={action} style={{alignItems:'center',width:60,paddingVertical:8,borderRadius:12,borderWidth:label==='Stickers'&&stickerPanel?1:0,borderColor:'#19F45B'}}><View style={{padding:5}}><Ionicons name={icon} size={25} color="white"/></View><Text style={{color:'white',fontSize:11,fontWeight:'700',textShadowColor:'#000',textShadowRadius:3}}>{label}</Text></Pressable>;
  return (
    <View style={{ flex: 1, backgroundColor: '#000', paddingTop: Math.max(12, StatusBar.currentHeight ?? 0), paddingBottom: Platform.OS === 'android' ? 52 : 0 }}>
      <ExpoStatusBar style="light" />
      <View style={{ height: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable disabled={exporting||savingDraft} onPress={leave} hitSlop={12}><Ionicons name="chevron-back" size={28} color="#fff" /></Pressable>
        <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>{draft?'Edit text':<Text>LIV<Text style={{color:'#19F45B'}}>EX</Text>A</Text>}</Text>
        {draft?<Pressable onPress={()=>finish(true)} hitSlop={10}><Text style={{color:'white',fontWeight:'800'}}>Done</Text></Pressable>:<View style={{flexDirection:'row',gap:8,alignItems:'center'}}>{!filterPanel&&!stickerPanel&&!exporting&&<Pressable disabled={savingDraft} onPress={()=>void saveDraft()} accessibilityLabel="Save video draft"><Text style={{color:'#19F45B',fontSize:12,fontWeight:'800'}}>{savingDraft?'Saving...':'Draft'}</Text></Pressable>}<Pressable disabled={exporting||savingDraft} onPress={()=>void next()} style={{backgroundColor:'#19F45B',borderRadius:15,paddingHorizontal:18,paddingVertical:9}}><Text style={{color:'#071008',fontWeight:'800'}}>{exporting?'Saving...':'Next'}</Text></Pressable></View>}
      </View>
      <View onLayout={e=>setStage(e.nativeEvent.layout)} style={{flex:1,minHeight:80}}>
        <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls={false} surfaceType="textureView" />
        {w>0&&h>0&&<View pointerEvents="box-none" style={{position:'absolute',width:w,height:h,left:(stage.width-w)/2,top:(stage.height-h)/2,overflow:'hidden'}}>
          {layers.filter(v=>v.id!==draft?.id).map(v=>v.stickerId?<StickerInteractiveLayer key={v.id} id={v.stickerId} pose={v} frameW={w} frameH={h} selected={selected===v.id&&!draft&&!filterPanel} disabled={!!draft||!!filterPanel||savingDraft||exporting} onSelect={()=>setSelected(v.id)} onDelete={()=>removeSticker(v.id)} onCommit={pose=>change({...v,...pose})}/>:<View key={v.id} pointerEvents={draft||filterPanel||stickerPanel||savingDraft||exporting?'none':'auto'}
            onStartShouldSetResponder={()=>!draft&&!filterPanel&&(!stickerPanel||!!v.stickerId)} onResponderTerminationRequest={()=>false}
            onResponderGrant={e=>{const g=geometry(e);if(g){setSelected(v.id);gesture.current={...g,base:v,latest:v,moved:false};}}}
            onResponderMove={e=>{const d=gesture.current,g=geometry(e);if(!d||!g||d.base.id!==v.id)return;if(g.count!==d.count){gesture.current={...g,base:d.latest,latest:d.latest,moved:true};return;}const dx=g.x-d.x,dy=g.y-d.y;if(Math.abs(dx)+Math.abs(dy)>3||g.count===2)d.moved=true;if(!d.moved)return;const a=g.angle-d.angle;const next={...d.base,x:clamp(d.base.x+dx/w,.04,.96),y:clamp(d.base.y+dy/h,.04,.96),size:clamp(d.base.size*(g.count===2?g.distance/d.distance:1),d.base.stickerId?6:3,d.base.stickerId?65:15),rotation:d.base.rotation+(g.count===2?((a+540)%360)-180:0)};d.latest=next;change(next);}}
            onResponderRelease={()=>{const d=gesture.current;gesture.current=null;if(d&&!d.moved&&!d.latest.stickerId)begin(d.latest);}}
            onResponderTerminate={()=>{gesture.current=null;}}
            onLayout={e=>{const {width,height}=e.nativeEvent.layout;setBounds(old=>old[v.id]?.width===width&&old[v.id]?.height===height?old:{...old,[v.id]:{width,height}});}} style={{position:'absolute',maxWidth:w*.86,minWidth:44,minHeight:44,left:v.x*w-(bounds[v.id]?.width??44)/2,top:v.y*h-(bounds[v.id]?.height??44)/2,alignItems:'center',justifyContent:'center',transform:[{rotate:`${v.rotation}deg`}]}}>
            <Text style={{color:v.color,...videoTextFonts[v.font],fontSize:Math.min(w,h)*v.size/100,textAlign:'center',textShadowColor:'#000',textShadowRadius:3,borderWidth:selected===v.id&&!draft?1:0,borderColor:'#ffffff66',padding:4}}>{v.text}</Text>
          </View>)}
          {draft&&<View pointerEvents="none" style={{position:'absolute',left:0,width:w,top:Math.max(0,draft.y*h-Math.min(w,h)*draft.size/100*.65),alignItems:'center'}}><Text style={{color:draft.color,...videoTextFonts[draft.font],fontSize:Math.min(w,h)*draft.size/100,textAlign:'center',textShadowColor:'#000',textShadowRadius:3,transform:[{rotate:`${draft.rotation}deg`}]}}>{draft.text}</Text></View>}
        </View>}
        {!draft&&!filterPanel&&!exporting&&!savingDraft&&<View style={{position:'absolute',right:8,top:10,alignItems:'center',gap:4}}>{tool('Trim','cut-outline',leave)}{tool('Text','text-outline',()=>{if(filterPanel||stickerPanel)return;if(!w||!h){Alert.alert('Video loading','Wait until the video is ready.');return;}begin();})}{tool('Filters','color-filter-outline',()=>{if(!stickerPanel)openFilter('Filters');})}{tool('Adjust','options-outline',()=>{if(!stickerPanel)openFilter('Adjust');})}{tool('Stickers','happy-outline',()=>{if(filterPanel)return;if(!w||!h){Alert.alert('Video loading','Wait until the video is ready.');return;}setStickerPanel(v=>!v);setSelected(null);})}{!filterPanel&&!stickerPanel&&selected!==null&&layers.some(l=>l.id===selected)&&tool('Delete','trash-outline',()=>{setLayers(old=>old.filter(l=>l.id!==selected));setSelected(null);})}</View>}
      </View>
      {draft?<View style={{padding:12,gap:10,backgroundColor:'#151515'}}>
        <TextInput autoFocus multiline maxLength={100} value={draft.text} onChangeText={text=>setDraft(d=>d?{...d,text:text.split('\n').slice(0,4).join('\n')}:d)} placeholder="Type text" placeholderTextColor="#aaa" style={{color:draft.color,...videoTextFonts[draft.font],fontSize:Math.max(18,Math.min(w,h)*draft.size/100),minHeight:64,maxHeight:110,textAlign:'center',backgroundColor:'#303030',borderRadius:8,padding:8}}/>
        <ScrollView horizontal keyboardShouldPersistTaps="always" contentContainerStyle={{gap:8}}>{(Object.keys(videoTextFonts) as (keyof typeof videoTextFonts)[]).map(font=><Pressable key={font} onPress={()=>setDraft(d=>d?{...d,font}:d)} style={{padding:10,borderRadius:8,borderWidth:1,borderColor:draft.font===font?'white':'#555'}}><Text style={{color:'white',...videoTextFonts[font]}}>{font}</Text></Pressable>)}</ScrollView>
        <ScrollView horizontal keyboardShouldPersistTaps="always" contentContainerStyle={{gap:10}}>{['#ffffff','#000000','#ff4545','#ff9e37','#ffdb45','#19F45B','#36c4e7','#5579ff','#ad68ff','#ff5c75'].map(color=><Pressable key={color} accessibilityLabel={color} onPress={()=>setDraft(d=>d?{...d,color}:d)} style={{width:30,height:30,borderRadius:15,backgroundColor:color,borderWidth:2,borderColor:draft.color===color?'#19F45B':'#777'}}/>)}</ScrollView>
        <View style={{flexDirection:'row',justifyContent:'space-around'}}>{[-1,1].map(n=><Pressable key={n} onPress={()=>setDraft(d=>d?{...d,size:clamp(d.size+n,3,15)}:d)} style={{padding:10}}><Text style={{color:'white'}}>A {n<0?'-':'+'}</Text></Pressable>)}<Pressable onPress={()=>finish(false)} style={{padding:10}}><Text style={{color:'white'}}>Cancel</Text></Pressable></View>
      </View>:<>
        <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:14,gap:9,height:38}}>
          <Pressable disabled={exporting||savingDraft} accessibilityLabel="Play/Pause" onPress={()=>player.playing?player.pause():player.play()}><Ionicons name={playback.playing?'pause':'play'} size={21} color="white"/></Pressable>
          <Text style={{color:'white',fontSize:11}}>{fmt(playback.time)} / {fmt(playback.duration)}</Text>
          <Slider disabled={exporting||savingDraft} style={{flex:1}} minimumValue={0} maximumValue={Math.max(.01,playback.duration)} value={Math.min(playback.time,Math.max(.01,playback.duration))} minimumTrackTintColor="white" maximumTrackTintColor="#555" thumbTintColor="white" onSlidingComplete={v=>{player.currentTime=v;}}/>
        </View>
        {stickerPanel&&<StickerDrawer onPick={addSticker} onClose={()=>{setStickerPanel(false);setSelected(null);}} onDelete={selected!==null&&layers.some(l=>l.id===selected&&l.stickerId)?()=>removeSticker(selected):undefined}/>}
        {filterPanel&&<LivexaColorPanel mode="video" tab={filterPanel} value={filter} source={thumbImage}
          onTab={setFilterPanel} onChange={setFilter}
          onCancel={()=>closeFilter(false)} onApply={()=>closeFilter(true)}
          canApply={!filterFailed||!lvFilterEdited(filter)} error={filterFailed?'Preview failed. Reset or cancel and retry.':undefined}
        />}
        {savingDraft&&<View style={{alignItems:'center',padding:8}}><ActivityIndicator color="#19F45B"/></View>}
        {exporting&&<View style={{alignItems:'center',gap:6,padding:14}}><ActivityIndicator color="#19F45B"/><Text style={{color:'#fff'}}>Rendering edited video...</Text><Pressable onPress={()=>{exportCancelled.current=true;try{void colorPlayer.cancelLivexaColorExport?.().catch(()=>{});}catch{}}}><Text style={{color:'#b8c6ca',padding:8}}>Cancel</Text></Pressable></View>}
        {!filterPanel&&!stickerPanel&&!exporting&&layers.length>0&&<Text style={{color:'#aaa',fontSize:11,textAlign:'center'}}>Video text and sticker export pending</Text>}
      </>}

    </View>
  );
}

function PostVideoScreen({ uri, initialPost, onSaveDraft, onPublished, onBack, onClose }: { uri: string; initialPost?:DraftPostFields|null; onSaveDraft:(post:DraftPostFields,thumbnailUri?:string)=>Promise<void>; onPublished:()=>Promise<void>; onBack:(post:DraftPostFields)=>void; onClose: () => void }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; });
  const [caption, setCaption] = useState(initialPost?.caption??'');
  const [taggedPeople, setTaggedPeople] = useState<LivexaTaggedPerson[]>(initialPost?.tags??[]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [phase, setPhase] = useState('');
  const [duration, setDuration] = useState(0);
  const [coverTime, setCoverTime] = useState<number | null>(initialPost?.coverTime??null);
  const [savingDraft,setSavingDraft]=useState(false);
  const draftLock=useRef(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const publishingRef = useRef(false);
  const publishedRef = useRef(false);
  useEffect(() => {
    const update = (value: number) => { if (Number.isFinite(value) && value > 0) { setDuration(value); player.currentTime = Math.max(0,Math.min(initialPost?.coverTime??value/2,value)); } };
    update(player.duration);
    const sub = player.addListener('sourceLoad', (event) => update(Number(event.duration)));
    return () => sub.remove();
  }, [player]);
  const handlePublish = async () => {
    if (publishingRef.current || publishedRef.current || draftLock.current) return;
    publishingRef.current = true;
    setIsPublishing(true);
    setPhase('Preparing video...');
    let preparedVideo: import('./components/LivexaVideoCompressionEngine').LivexaCompressionResult | null = null;
    let cleanupVideo: typeof import('./components/LivexaVideoCompressionEngine').cleanupLivexaCompressedVideo | null = null;

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authData.user;
      if (!user || user.is_anonymous) {
        throw new Error('Please sign in with your account before publishing.');
      }

      const extensionMatch = uri.split('?')[0].match(/\.(mp4|mov|m4v)$/i);
      const extension = (extensionMatch?.[1] ?? 'mp4').toLowerCase();
      const contentType = extension === 'mov' ? 'video/quicktime' : 'video/mp4';
      if (extension !== 'mp4') {
        throw new Error('Please select an MP4 video.');
      }

      const objectPath = `${user.id}/${Date.now()}.${extension}`;

      const compression = await import('./components/LivexaVideoCompressionEngine');
      cleanupVideo = compression.cleanupLivexaCompressedVideo;
      player.pause();

      setPhase('Optimizing video...');
      preparedVideo = await compression.prepareLivexaVideo(uri);

      const uploadUri = preparedVideo.uri;

      if (preparedVideo.compressed && !/\.mp4$/i.test(uploadUri.split('?')[0])) {
        throw new Error('Unexpected compressed video format.');
      }

      const verifiedAuth = await supabase.auth.getUser();

      if (verifiedAuth.error || verifiedAuth.data.user?.id !== user.id) {
        throw new Error('Account changed. Please retry.');
      }

      console.log('[VIDEO_COMPRESSION]', {
        compressed: preparedVideo.compressed,
        originalBytes: preparedVideo.originalBytes,
        outputBytes: preparedVideo.outputBytes,
      });

      const fileResponse = await fetch(uploadUri);
      if (!fileResponse.ok) throw new Error('Could not read the selected video. Please select it again.');
      // React Native may label local file URI blobs as text/plain even when the
      // selected asset is a video. Upload raw bytes and set the verified MIME type.
      const videoBytes = await fileResponse.arrayBuffer();
      if (!videoBytes.byteLength) throw new Error('The selected video is empty or unavailable.');

      setPhase('Uploading video...');
      const { uploadLivexaVideo } = await import('./components/LivexaResumableVideoUpload');
      await uploadLivexaVideo(VIDEO_BUCKET, objectPath, videoBytes, contentType, user.id, (done, total) => {
        setPhase('Uploading video... ' + Math.floor(done * 100 / total) + '%');
      });

      const videoUrl = `livexa-private:${objectPath}`;

      // Generate a real thumbnail from the middle of the selected video.
      // Thumbnail failure must not prevent the video itself from publishing.
      let thumbnailUrl: string | null = null;
      let thumbnailObjectPath: string | null = null;
      try {
        const durationSeconds = Number(player.duration);
        const middleTimeMs = Number.isFinite(durationSeconds) && durationSeconds > 0
          ? Math.max(0, Math.floor((durationSeconds * 1000) / 2))
          : 1000;
        const thumbnail = await (await import('expo-video-thumbnails')).getThumbnailAsync(uploadUri, {
          time: coverTime === null ? middleTimeMs : Math.max(0, Math.min(Math.floor(coverTime * 1000), Math.max(0, Math.floor(durationSeconds * 1000) - 100))),
          quality: 0.85,
        });
        const thumbnailResponse = await fetch(thumbnail.uri);
        if (!thumbnailResponse.ok) {
          throw new Error('Could not read the generated thumbnail image.');
        }
        const thumbnailBytes = await thumbnailResponse.arrayBuffer();
        if (!thumbnailBytes.byteLength) {
          throw new Error('The generated thumbnail image is empty.');
        }

        const thumbnailPath = `${user.id}/thumbnails/${Date.now()}.jpg`;
        const { error: thumbnailUploadError } = await supabase.storage
          .from(VIDEO_BUCKET)
          .upload(thumbnailPath, thumbnailBytes, {
            contentType: 'image/jpeg',
            upsert: false,
          });
        if (thumbnailUploadError) throw thumbnailUploadError;

        thumbnailObjectPath = thumbnailPath;
        thumbnailUrl = `livexa-private:${thumbnailPath}`;
      } catch (thumbnailError: any) {
        console.warn(
          'POST_VIDEO_THUMBNAIL_ERROR:',
          thumbnailError?.message ?? thumbnailError
        );
      }

      setPhase('Publishing...');
      const tagIds = taggedPeople.map(person => person.target_id);

      const { error: postError, data: taggedResult } = tagIds.length
        ? await supabase.rpc('livexa_publish_tagged_video', {
            p_expected_user_id: user.id,
            p_video_url: videoUrl,
            p_thumbnail_url: thumbnailUrl,
            p_video_object_path: objectPath,
            p_thumbnail_object_path: thumbnailObjectPath,
            p_caption: caption.trim(),
            p_target_ids: tagIds,
          })
        : await supabase.from('posts').insert({
            user_id: user.id,
            video_url: videoUrl,
            thumbnail_url: thumbnailUrl,
            video_object_path: objectPath,
            thumbnail_object_path: thumbnailObjectPath,
            caption: caption.trim(),
          });

      const tagConfirmation = taggedResult as { tagged_count?: number } | null;
      if (postError) {
        console.error('[POST_DB_DIAGNOSTIC]', JSON.stringify({
          userId: user.id,
          code: postError.code,
          message: postError.message,
          details: postError.details,
          hint: postError.hint
        }));
        throw postError;
      }

      publishedRef.current = true;
      setPublished(true);
      try{await onPublished();}catch{}
      Alert.alert(
        'Posted successfully',
        tagIds.length && (tagConfirmation?.tagged_count ?? 0) < tagIds.length
          ? 'Your video was published. Some tags were unavailable or not permitted.'
          : 'Your video has been published to LIVEXA.',
        [
        { text: 'OK', onPress: onClose },
      ]);
    } catch (error: any) {
      console.error('POST_VIDEO_PUBLISH_ERROR:', error?.message ?? error);
      Alert.alert(
        'Could not publish video',
        error?.message ?? 'Please check your connection and try again. If the video uploaded but the post failed, an unused file may remain in Storage.'
      );
    } finally {
      if (preparedVideo && cleanupVideo) {
        cleanupVideo(preparedVideo);
      }
      publishingRef.current = false;
      setIsPublishing(false);
    }
  };

  const busy = isPublishing || published || savingDraft;
  const postFields=():DraftPostFields=>({caption,tags:taggedPeople,coverTime});
  const saveDraft=async()=>{
    if(publishingRef.current||publishedRef.current||draftLock.current)return;
    draftLock.current=true;setSavingDraft(true);
    try{
      let thumbnailUri:string|undefined;
      try{thumbnailUri=(await (await import('expo-video-thumbnails')).getThumbnailAsync(uri,{time:Math.round((coverTime??Math.max(0,duration/2))*1000),quality:.5})).uri;}catch{}
      await onSaveDraft(postFields(),thumbnailUri);
    }catch(e:any){Alert.alert('Draft not saved',String(e?.message??'Please retry.'));}
    finally{draftLock.current=false;setSavingDraft(false);}
  };
  const confirmPublish = () => {
    if (publishingRef.current || publishedRef.current || draftLock.current) return;
    Alert.alert('Publish public video?', 'This video will be publicly visible. Private audiences are not available yet.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Post', onPress: () => { void handlePublish(); } },
    ]);
  };
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: Math.max(12, StatusBar.currentHeight ?? 0), paddingBottom: Platform.OS === 'android' ? 52 : 0 }}>
      <ExpoStatusBar style="dark" />
      <View style={{ height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, justifyContent: 'space-between' }}>
        <Pressable disabled={busy} onPress={()=>onBack(postFields())} hitSlop={12}><Ionicons name="chevron-back" size={28} color="#151515" /></Pressable>
        <Text style={{ fontSize: 19, fontWeight: '800', color: '#151515' }}>Post</Text>
        <Pressable disabled={busy} onPress={onClose} hitSlop={12}><Ionicons name="close" size={26} color="#151515" /></Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
          <TextInput editable={!busy} value={caption} onChangeText={setCaption} placeholder="Add a description..." placeholderTextColor="#777" multiline maxLength={220} style={{ flex: 1, minHeight: 120, color: '#151515', fontSize: 16, textAlignVertical: 'top' }} />
          <Pressable disabled={busy || duration <= 0} onPress={() => { const t = coverTime ?? duration / 2; setCoverTime(t); player.currentTime = t; setCoverOpen(v => !v); }} style={{ width: 92, height: 130, backgroundColor: '#161616', borderRadius: 8, overflow: 'hidden' }}>
            <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} />
            <Text style={{ position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center', color: '#fff', backgroundColor: '#000a', padding: 8, fontWeight: '700' }}>Edit cover</Text>
          </Pressable>
        </View>
        <Text style={{ color: '#777', textAlign: 'right', fontSize: 12, marginTop: 6 }}>{caption.length}/220</Text>

        <LivexaMentionSuggestions
          value={caption}
          onChangeText={setCaption}
          enabled={!busy}
          maxLength={220}
        />
        {coverOpen && duration > 0 && <View style={{ paddingVertical: 12 }}>
          <Text style={{ color: '#151515', fontWeight: '700' }}>Choose cover frame - {(coverTime ?? duration / 2).toFixed(1)}s</Text>
          <Slider disabled={busy} minimumValue={0} maximumValue={Math.max(0.01, duration - 0.1)} value={Math.min(coverTime ?? duration / 2, Math.max(0.01, duration - 0.1))} minimumTrackTintColor="#19B952" onValueChange={t => { setCoverTime(t); player.currentTime = t; }} />
          <Pressable onPress={() => setCoverOpen(false)}><Text style={{ color: '#087B35', fontWeight: '700', textAlign: 'right' }}>Done</Text></Pressable>
        </View>}
        <View style={{ flexDirection: 'row', gap: 8, marginVertical: 10 }}>
          {['# Hashtags', '@ Mention'].map(label => <Pressable key={label} disabled={busy} onPress={() => setCaption(v => (v + (v ? ' ' : '') + label[0]).slice(0, 220))} style={{ backgroundColor: '#F0F0F0', borderRadius: 6, padding: 10 }}><Text style={{ color: '#222', fontWeight: '600' }}>{label}</Text></Pressable>)}
        </View>
        <View style={{ marginTop: 4, marginBottom: 12 }}>
          <LivexaTagPicker
            selected={taggedPeople}
            onChange={setTaggedPeople}
            enabled={!busy}
          />
        </View>

        <View style={{ height: 1, backgroundColor: '#e5e5e5' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 18 }}><Ionicons name="globe-outline" size={23} color="#222" /><Text style={{ flex: 1, fontSize: 16, color: '#222' }}>Who can watch this video</Text><Text style={{ color: '#555' }}>Everyone</Text></View>
        <Text style={{ color: '#666', fontSize: 13, lineHeight: 19 }}>Public video - visible to everyone. Private audiences are not yet available.</Text>
      </ScrollView>
      <View style={{ padding: 12, borderTopWidth: 1, borderColor: '#eee' }}>
        {isPublishing && <Text accessibilityLiveRegion="polite" style={{ color: '#444', textAlign: 'center', marginBottom: 10 }}>{phase}</Text>}
        <View style={{flexDirection:'row',gap:10}}>
        <Pressable disabled={busy} onPress={()=>void saveDraft()} style={{height:52,flex:1,backgroundColor:'#eaf0eb',borderRadius:8,alignItems:'center',justifyContent:'center',opacity:busy ? .6 : 1}}>
          {savingDraft?<ActivityIndicator color="#071008"/>:<Text style={{fontSize:16,fontWeight:'800',color:'#153022'}}>Draft</Text>}
        </Pressable>
        <Pressable disabled={busy} onPress={confirmPublish} style={{ flex:2,height: 52, borderRadius: 8, backgroundColor: '#19F45B', opacity: busy ? 0.6 : 1, justifyContent: 'center', alignItems: 'center' }}>
          {isPublishing ? <ActivityIndicator color="#071008" /> : <Text style={{ fontSize: 17, fontWeight: '800', color: '#071008' }}>{published ? 'Posted' : 'Post'}</Text>}
        </Pressable>
        </View>
        {published && <Pressable onPress={onClose} style={{ padding: 12 }}><Text style={{ color: '#222', textAlign: 'center' }}>Back to feed</Text></Pressable>}
      </View>
    </View>
  );
}

function SelectedCreateVideoPreview({ uri, onClose, onTrimmed }: { uri: string; onClose: () => void; onTrimmed?: (uri: string) => void }) {
  const player = useVideoPlayer(uri, (p) => {
    p.timeUpdateEventInterval = 0.25;
    p.play();
  });

  const [trimOpen,setTrimOpen]=useState(false);
  const [duration, setDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [frames, setFrames] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    setFrames([]);
    if (!trimOpen || duration <= 0) return;
    void (async () => {
      try {
        const thumbnails = await import('expo-video-thumbnails');
        const next: string[] = [];
        for (let index = 0; index < 6; index++) {
          if (cancelled) return;
          const frame = await thumbnails.getThumbnailAsync(uri, {
            time: Math.floor(Math.max(0, duration * 1000 - 100) * index / 5),
            quality: 0.35,
          });
          next.push(frame.uri);
        }
        if (!cancelled) setFrames(next);
      } catch (error) { if (!cancelled) console.warn('[PostTrim] Filmstrip unavailable', error); }
    })();
    return () => { cancelled = true; };
  }, [uri, duration, trimOpen]);


  useEffect(() => {
    const update = (seconds: number) => {
      if (!Number.isFinite(seconds) || seconds <= 0) return;
      setDuration(seconds);
      setStartSec(0);
      setEndSec(seconds);
    };
    update(Number(player.duration));
    const sub = player.addListener('sourceLoad', (event) => update(Number(event.duration)));
    return () => sub.remove();
  }, [player]);

  const formatTime = (seconds: number) => {
    const safe = Math.max(0, Math.floor(seconds));
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
  };

  const saveTrimmedVideo = async () => {
    if (saving) return;
    if (duration <= 0 || endSec <= startSec) {
      setMessage('Please select a valid video range.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      if (startSec === 0 && Math.abs(endSec - duration) < 0.05) {
        onTrimmed?.(uri);
        return;
      }
      const available = await (await import('react-native-lossless-trim')).isAvailable();
      if (!available) {
        setMessage('Video trimming is unavailable in this build. A native development build may be required.');
        return;
      }

      const result = await (await import('react-native-lossless-trim')).trimAsync(uri, {
        startMs: Math.round(startSec * 1000),
        endMs: Math.round(endSec * 1000),
      });

      if (!result?.uri) {
        setMessage('Trim failed. Please try again.');
        return;
      }

      onTrimmed?.(result.uri);
      setMessage('Trim completed successfully.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to trim this video.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#080808', paddingTop: Math.max(12, StatusBar.currentHeight ?? 0), paddingBottom: Platform.OS === 'android' ? 52 : 0 }}>
      <ExpoStatusBar style="light" />
      <VideoView
        player={player}
        style={{ flex: 1 }}
        nativeControls={trimOpen}
        contentFit="contain"
      />

      <Pressable
        onPress={onClose}
        style={{
          position: 'absolute',
          top: Math.max(12, StatusBar.currentHeight ?? 0) + 8,
          left: 12,
          zIndex: 10,
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: '#182128',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="close" size={25} color="#FFFFFF" />
      </Pressable>

      {!trimOpen&&<Pressable disabled={saving} onPress={()=>{player.pause();setTrimOpen(true);}} style={{position:'absolute',right:12,top:Math.max(12,StatusBar.currentHeight??0)+18,alignItems:'center',padding:8}}><Ionicons name="cut-outline" size={26} color="white"/><Text style={{color:'white',fontSize:11,fontWeight:'700'}}>Trim</Text></Pressable>}
      {trimOpen?<View style={{ padding: 14, backgroundColor: '#141414', gap: 6 }}>
      <Pressable disabled={saving} onPress={()=>{setStartSec(0);setEndSec(duration);setTrimOpen(false);player.currentTime=0;player.play();}}><Text style={{color:'white',textAlign:'right'}}>Cancel trim</Text></Pressable>
        <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '700' }}>
          Trim Video
        </Text>

        {frames.length === 6 && <View style={{ height: 48, flexDirection: 'row', borderRadius: 5, overflow: 'hidden', backgroundColor: '#222' }}>
          {frames.map((frame, index) => <Image key={index} source={{ uri: frame }} style={{ flex: 1, height: 48 }} resizeMode="cover" />)}
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: `${Math.max(0, startSec / duration * 100)}%`, right: `${Math.max(0, (1 - endSec / duration) * 100)}%`, borderWidth: 2, borderColor: '#19F45B', borderRadius: 4 }} />
        </View>}
        <Text style={{ color: '#AAB8C2' }}>
          Start: {formatTime(startSec)}
        </Text>
        <Slider
          minimumValue={0}
          maximumValue={Math.max(duration, 1)}
          value={startSec}
          minimumTrackTintColor="#19F45B"
          maximumTrackTintColor="#34434D"
          thumbTintColor="#19F45B"
          onValueChange={(value) => {
            const next = Math.min(value, Math.max(0, endSec - 0.5));
            setStartSec(next);
            player.currentTime = next;
          }}
        />

        <Text style={{ color: '#AAB8C2' }}>
          End: {formatTime(endSec)} / {formatTime(duration)}
        </Text>
        <Slider
          minimumValue={0}
          maximumValue={Math.max(duration, 1)}
          value={endSec}
          minimumTrackTintColor="#19F45B"
          maximumTrackTintColor="#34434D"
          thumbTintColor="#19F45B"
          onValueChange={(value) => {
            const next = Math.max(value, Math.min(duration, startSec + 0.5));
            setEndSec(next);
            player.currentTime = startSec;
          }}
        />

        {Boolean(message) && (
          <Text style={{ color: message.includes('successfully') ? '#19F45B' : '#FFB4A9' }}>
            {message}
          </Text>
        )}

        <Pressable
          onPress={saveTrimmedVideo}
          disabled={saving || duration <= 0}
          style={{
            minHeight: 46,
            borderRadius: 8,
            backgroundColor: saving || duration <= 0 ? '#315044' : '#19F45B',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 4,
          }}
        >
          <Text style={{ color: '#06120B', fontSize: 16, fontWeight: '800' }}>
            {saving ? 'Trimming...' : startSec === 0 && Math.abs(endSec - duration) < 0.05 ? 'Next' : 'Save Trimmed Video'}
          </Text>
        </Pressable>
      </View>:<View style={{padding:12}}>{Boolean(message)&&<Text style={{color:'#FFB4A9'}}>{message}</Text>}<Pressable disabled={saving||duration<=0} onPress={saveTrimmedVideo} style={{height:50,backgroundColor:'#19F45B',borderRadius:8,alignItems:'center',justifyContent:'center',opacity:duration<=0?.5:1}}><Text style={{color:'#071008',fontWeight:'800'}}>Next</Text></Pressable></View>}
    </View>
  );
}

function CreateVideoScreen({ onClose, selectedVideoUri, onVideoTrimmed, onOpenLive, onGallery, onPhoto, onPhotoGallery, onOpenStory, onDrafts }: { onClose: () => void; selectedVideoUri?: string | null; onVideoTrimmed: (uri: string) => void; onOpenLive?: () => void; onGallery: () => void; onPhoto: (uri: string) => void; onPhotoGallery: () => void; onOpenStory?: () => void; onDrafts?:()=>void }) {
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [mode, setMode] = useState<'picture' | 'video'>('picture');
  const [recording, setRecording] = useState(false);
  const [ready, setReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraVersion, setCameraVersion] = useState(0);
  const [cameraMounted, setCameraMounted] = useState(true);
  const [capturing, setCapturing] = useState(false);
  const recordingRef = useRef(false);
  const startingRef = useRef(false);
  const generationRef = useRef(0);
  const readyRef = useRef(false);
  const switchingRef = useRef(false);
  const activeRef = useRef(true);
  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; readyRef.current = false; };
  }, []);
  const changeCamera = (nextMode: 'picture' | 'video', nextFacing: 'front' | 'back') => {
    if (startingRef.current || recordingRef.current || switchingRef.current) return;
    switchingRef.current = true;
    readyRef.current = false;
    generationRef.current += 1;
    setReady(false);
    setCameraError(false);
    setCameraMounted(false);
    setMode(nextMode);
    setFacing(nextFacing);
    setCameraVersion(generationRef.current);
  };
  // Commit an unmounted camera before requesting the next native session.
  useEffect(() => {
    if (cameraMounted || !permission?.granted || selectedVideoUri) return;
    const generation = cameraVersion;
    const timer = setTimeout(() => {
      if (activeRef.current && generationRef.current === generation) setCameraMounted(true);
    }, 650);
    return () => clearTimeout(timer);
  }, [cameraMounted, cameraVersion, permission?.granted, selectedVideoUri]);
  // Never infer readiness from a timer; timeout only exposes recovery.
  useEffect(() => {
    if (!cameraMounted || !permission?.granted || selectedVideoUri || ready || cameraError) return;
    const generation = cameraVersion;
    const timer = setTimeout(() => {
      if (!activeRef.current || generationRef.current !== generation || readyRef.current) return;
      switchingRef.current = false;
      setCameraError(true);
      console.warn('[CreateCamera] native readiness timeout', mode, facing, generation);
    }, 10000);
    return () => clearTimeout(timer);
  }, [cameraMounted, cameraVersion, permission?.granted, selectedVideoUri, ready, cameraError, mode, facing]);
  const capture = async () => {
    if (recordingRef.current) { cameraRef.current?.stopRecording(); return; }
    if (!cameraRef.current || !readyRef.current || startingRef.current || switchingRef.current) return;
    const camera = cameraRef.current;
    const generation = generationRef.current;
    const current = () => activeRef.current && generationRef.current === generation && cameraRef.current === camera;
    startingRef.current = true;
    setCapturing(true);
    try {
      if (mode === 'picture') {
        const photo = await camera.takePictureAsync({ quality: 1 });
        if (current() && photo?.uri) onPhoto(photo.uri);
      } else {
        const mic = micPermission?.granted ? micPermission : await requestMicPermission();
        if (!current()) return;
        if (!mic.granted) { Alert.alert('Microphone access', 'Allow microphone access to record video with sound.'); return; }
        recordingRef.current = true;
        setRecording(true);
        setCapturing(false);
        const result = await camera.recordAsync({ maxDuration: 60 });
        if (current() && result?.uri) onVideoTrimmed(result.uri);
      }
    } catch (error) {
      if (current()) Alert.alert(mode === 'picture' ? 'Photo capture failed' : 'Recording failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      startingRef.current = false;
      recordingRef.current = false;
      if (activeRef.current) { setRecording(false); setCapturing(false); }
    }
  };
  if (selectedVideoUri) return <SelectedCreateVideoPreview uri={selectedVideoUri} onClose={onClose} onTrimmed={onVideoTrimmed} />;
  return (
    <View style={{ flex: 1, backgroundColor: '#000', paddingTop: Math.max(12, StatusBar.currentHeight ?? 0), paddingBottom: Platform.OS === 'android' ? 52 : 0 }}>
      <ExpoStatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: '#161616' }}>
        {permission?.granted ? (cameraMounted ? <CameraView key={cameraVersion} ref={cameraRef} style={{ flex: 1, width: '100%' }} mode={mode} facing={facing} videoQuality="720p" videoStabilizationMode="off" onCameraReady={() => {
          if (!activeRef.current || generationRef.current !== cameraVersion) return;
          readyRef.current = true; switchingRef.current = false; setReady(true); setCameraError(false);
        }} onMountError={(event) => {
          if (!activeRef.current || generationRef.current !== cameraVersion) return;
          readyRef.current = false; switchingRef.current = false; setReady(false); setCameraError(true);
          console.warn('[CreateCamera] mount error', mode, facing, event);
        }} /> : <View style={{ flex: 1 }} />) : <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Ionicons name="videocam-outline" size={48} color="#fff" />
          <Text style={{ color: '#fff', marginVertical: 10, textAlign: 'center' }}>Allow camera access to record a video, or upload from your gallery.</Text>
          <Pressable onPress={() => { void requestPermission(); }} style={{ padding: 14, backgroundColor: '#19F45B', borderRadius: 8 }}><Text style={{ color: '#071008', fontWeight: '800' }}>Allow camera</Text></Pressable>
        </View>}
        {permission?.granted && (!ready || cameraError) && <View pointerEvents="box-none" style={{position:'absolute',top:'42%',left:20,right:20,alignItems:'center'}}><Text style={{color:'#fff',backgroundColor:'#0009',padding:10}}>{cameraError?'Camera unavailable':'Starting camera...'}</Text>{cameraError && <Pressable disabled={capturing||recording} onPress={()=>changeCamera(mode,facing)} style={{padding:12}}><Text style={{color:'#19F45B',fontWeight:'700'}}>Retry camera</Text></Pressable>}</View>}
        <Pressable disabled={recording || capturing} onPress={onClose} style={{ position: 'absolute', top: 12, left: 12, padding: 8, backgroundColor: '#0008', borderRadius: 25 }}><Ionicons name="close" size={32} color="#fff" /></Pressable>
        {permission?.granted && <Pressable disabled={recording || capturing || (!ready && !cameraError)} onPress={() => changeCamera(mode, facing === 'front' ? 'back' : 'front')} style={{ position: 'absolute', top: 12, right: 12, alignItems: 'center', padding: 8, backgroundColor: '#0008', borderRadius: 14 }}><Ionicons name="sync-outline" size={29} color="#fff" /><Text style={{ color: '#fff', fontSize: 11 }}>Flip</Text></Pressable>}
        <View style={{ position: 'absolute', bottom: 24, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
          {onDrafts?<Pressable accessibilityLabel="Open drafts" disabled={recording||capturing} onPress={onDrafts} style={{width:72,alignItems:'center',padding:6,backgroundColor:'#0008',borderRadius:12}}><Ionicons name="document-text-outline" size={30} color="#fff"/><Text style={{color:'#fff',fontSize:11,marginTop:4}}>Drafts</Text></Pressable>:<View style={{ width: 72 }} />}
          <Pressable disabled={!permission?.granted || (!ready && !recording) || capturing} onPress={() => { void capture(); }} style={{ width: 82, height: 82, borderRadius: 41, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: ready ? 1 : 0.5 }}><View style={{ width: recording ? 32 : 64, height: recording ? 32 : 64, borderRadius: recording ? 8 : 32, backgroundColor: mode === 'picture' ? '#fff' : '#19F45B' }} /></Pressable>
          <Pressable disabled={recording || capturing} onPress={mode === 'picture' ? onPhotoGallery : onGallery} style={{ width: 72, alignItems: 'center', padding: 6, backgroundColor: '#0008', borderRadius: 12 }}><Ionicons name="images-outline" size={32} color="#fff" /><Text style={{ color: '#fff', marginTop: 5 }}>Upload</Text></Pressable>
        </View>
      </View>
      <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
        {(['picture','video'] as const).map(value => <Pressable key={value} disabled={recording || capturing || (!ready && !cameraError && !!permission?.granted)} onPress={()=>{if(mode!==value) { if(permission?.granted) changeCamera(value,facing); else setMode(value); }}} style={{alignItems:'center',paddingVertical:8}}><Text style={{color:mode===value?'#fff':'#aaa',fontWeight:mode===value?'800':'500',fontSize:17}}>{value==='picture'?'Photo':'Video'}</Text>{mode===value&&<View style={{width:5,height:5,borderRadius:3,backgroundColor:'#19F45B',marginTop:5}}/>}</Pressable>)}
        {onOpenStory && <Pressable disabled={recording || capturing} onPress={onOpenStory} accessibilityRole="button" accessibilityLabel="Create story"><Text style={{ color: '#aaa', fontSize: 17 }}>Story</Text></Pressable>}
        {onOpenLive && <Pressable disabled={recording || capturing} onPress={onOpenLive}><Text style={{ color: '#aaa', fontSize: 17 }}>LIVE</Text></Pressable>}
      </View>
    </View>
  );
}

function BottomLiveScreen({
  sharedLiveRoomName,
  onClose,
  onEndLive,
  onStartPK,
  onLeaveCoHost,
  liveComments = [],
  onVerifiedGiftComment,
  premiumEntranceEvent,
  onPremiumEntranceComplete,
  onSendComment,
  liveLikes = 0,
  onLiveLike,
  username,
  displayName,
  avatarUrl,
  hostProfileUserId,
  gifterLifetimeCoins = 0,
}: {
  sharedLiveRoomName?: string | null;
  onClose: () => void;
  onEndLive: () => void;
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  hostProfileUserId?: string | null;
  gifterLifetimeCoins?: number;
  onStartPK?: () => void;
  onLeaveCoHost?: () => void;
  liveComments?: LiveComment[];
  onVerifiedGiftComment?: (gift: VerifiedGiftComment) => void;
  premiumEntranceEvent?: PremiumEntranceEvent | null;
  onPremiumEntranceComplete?: (id: string) => void;
  onSendComment?: (text: string) => void;
  liveLikes?: number;
  onLiveLike?: () => void;
}) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [hostCrystalProfileVisible, setHostCrystalProfileVisible] = useState(false);
  const [multiEnhanceOpen, setMultiEnhanceOpen] = useState(false);
  const [multiCommentProfileId, setMultiCommentProfileId] = useState<string | null>(null);
  // Host can choose to show their profile photo instead of live camera.
  const [hostCameraMode, setHostCameraMode] = useState(true);

  const [showMultiGuestComments, setShowMultiGuestComments] =
    useHostLiveCommentDisplay(hostProfileUserId);
  const [giftStudioVisible, setGiftStudioVisible] = useState(false);
  // MULTIGUEST_HOST_GIFTER_PROGRESS_SYNC_V1
  const [hostGifterLifetimeCoins, setHostGifterLifetimeCoins] = useState(gifterLifetimeCoins);
  React.useEffect(() => {
    setHostGifterLifetimeCoins(gifterLifetimeCoins);
  }, [gifterLifetimeCoins]);
  // MULTIGUEST_GIFT_RECIPIENT_STATE_V1
  const [guestGiftRecipient, setGuestGiftRecipient] = useState<{
    userId: string;
    name: string;
  } | null>(null);
  // MULTIGUEST_HOST_GIFT_CHANNEL_REF_V1
  const hostGuestGiftChannelRef = useRef<{
    sendPaidGift: (transactionId: string) => Promise<void>;
  } | null>(null);
  const [coinsWalletVisible, setCoinsWalletVisible] = useState(false);
  const [multiGuestRankingVisible, setMultiGuestRankingVisible] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [soloSwitchBusy, setSoloSwitchBusy] = useState(false);
  const soloSwitchBusyRef = useRef(false);
  // AUDIO_GUEST_SELECTED_SEAT_V1
  const [selectedAudioSeat, setSelectedAudioSeat] = useState<number | null>(null);
  const [inviteUsers, setInviteUsers] = useState<any[]>([]);
  // AUDIO_GUEST_REAL_SEATS_V1
  const [audioGuestSeats, setAudioGuestSeats] = useState<Array<{
    seatNumber: number;
    userId: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    points?: number;
  }>>([]);
  // MULTIGUEST_RECIPIENT_ICON_HOST_V1
  const [recipientGiftIcon, setRecipientGiftIcon] = useState<VerifiedGiftComment | null>(null);

  React.useEffect(() => {
    if (!recipientGiftIcon) return;
    const timer = setTimeout(() => setRecipientGiftIcon(null), 2000);
    return () => clearTimeout(timer);
  }, [recipientGiftIcon]);
  // MULTIGUEST_HOST_FOLLOW_PLUS_V1
  const hostGuestFollow = useMultiGuestFollow(
    audioGuestSeats.map(seat => seat.userId)
  );
  // MULTIGUEST_GUEST_CONTROL_POPUP_V1
  const [guestControlSeat, setGuestControlSeat] =
    useState<(typeof audioGuestSeats)[number] | null>(null);
    // MULTIGUEST_HOST_MIC_MUTE_V1
  const [guestMuteBusy, setGuestMuteBusy] = useState(false);

  const handleHostGuestMute = async (
    target: (typeof audioGuestSeats)[number]
  ) => {
    if (guestMuteBusy) return;

    setGuestMuteBusy(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session?.access_token) {
        throw new Error('Please sign in again.');
      }

      const response = await fetch(
        (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/audio-guests/mute',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            roomName: liveRoomNameRef.current,
            guestUserId: target.userId,
          }),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result?.success !== true) {
        throw new Error(result?.error || 'Guest microphone mute failed.');
      }

      setGuestControlSeat(null);
    } catch (error: any) {
      Alert.alert(
        'Mute Guest',
        error?.message || 'Unable to mute guest microphone.'
      );
    } finally {
      setGuestMuteBusy(false);
    }
  };
// MULTIGUEST_HOST_DISCONNECT_V1
  const [guestDisconnectBusy, setGuestDisconnectBusy] = useState(false);

  const handleHostGuestDisconnect = async (
    target: (typeof audioGuestSeats)[number]
  ) => {
    if (guestDisconnectBusy) return;

    setGuestDisconnectBusy(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session?.access_token) {
        throw new Error('Please sign in again.');
      }

      const response = await fetch(
        (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/audio-guests/remove',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            roomName: liveRoomNameRef.current,
            guestUserId: target.userId,
          }),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result?.success !== true) {
        throw new Error(result?.error || 'Guest disconnect failed.');
      }

      setAudioGuestSeats(current =>
        current.filter(seat => seat.userId !== target.userId)
      );

      setGuestControlSeat(null);
    } catch (error: any) {
      Alert.alert(
        'Disconnect Guest',
        error?.message || 'Unable to disconnect guest.'
      );
    } finally {
      setGuestDisconnectBusy(false);
    }
  };
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSendingId, setInviteSendingId] = useState<string | null>(null);
  // Keep one room identifier for all invitations sent during this host screen session.
  const liveRoomNameRef = useRef(sharedLiveRoomName ?? `live-social-${Date.now()}`);
  // MULTIGUEST_SWITCH_TO_SOLO_SAFE_V1
  const handleSwitchToSolo = async () => {
    if (soloSwitchBusyRef.current) return;

    soloSwitchBusyRef.current = true;
    setSoloSwitchBusy(true);

    try {
      const roomName = sharedLiveRoomName;
      if (!roomName) throw new Error('Active LIVE room not found.');

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken) {
        throw new Error('Please sign in again.');
      }

      const apiBase = (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '');
      const authHeaders = { Authorization: `Bearer ${accessToken}` };

      const loadSeats = async (): Promise<Array<{ userId: string }>> => {
        const response = await fetch(
          `${apiBase}/api/audio-guests/seats?roomName=${encodeURIComponent(roomName)}`,
          { headers: authHeaders }
        );
        const result = await response.json().catch(() => ({}));

        if (!response.ok || !Array.isArray(result?.guests)) {
          throw new Error(result?.error || 'Unable to verify guest seats.');
        }
        return result.guests;
      };

      const guests = await loadSeats();

      for (const guest of guests) {
        if (!guest?.userId) {
          throw new Error('Invalid guest identity. Switch cancelled.');
        }

        const response = await fetch(`${apiBase}/api/audio-guests/remove`, {
          method: 'POST',
          headers: {
            ...authHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            roomName,
            guestUserId: guest.userId,
          }),
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result?.success !== true) {
          throw new Error(result?.error || 'Guest removal failed.');
        }
      }

      const remainingGuests = await loadSeats();

      if (remainingGuests.length > 0) {
        throw new Error(
          `${remainingGuests.length} guest seat(s) remain. Please retry.`
        );
      }

      setAudioGuestSeats([]);
      setGuestControlSeat(null);

      await Promise.resolve(onClose());

    } catch (error: any) {
      Alert.alert(
        'Switch to Solo LIVE',
        error?.message || 'Guest cleanup failed. LIVE mode was not changed.'
      );
    } finally {
      soloSwitchBusyRef.current = false;
      setSoloSwitchBusy(false);
    }
  };
  const [multiGuestRecipient, setMultiGuestRecipient] = useState<{
    id: string;
    type: 'host' | 'guest';
  } | null>({
    id: 'host',
    type: 'host',
  });
  const multiGuestCommentsScrollRef = useRef<ScrollView | null>(null);
  // AUDIO_GUEST_SEATS_FETCH_V1
  useEffect(() => {
    if (!sharedLiveRoomName) return;

    let mounted = true;

    const loadAudioGuestSeats = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session?.access_token) {
          throw new Error('Guest seat authentication required');
        }

        const response = await fetch(
          `${(process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || "").replace(/\/+$/, "")}/api/audio-guests/seats?roomName=${encodeURIComponent(sharedLiveRoomName)}`,
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error('Could not load audio guest seats');
        }

        const result = await response.json();

        if (!Array.isArray(result.guests)) {
          throw new Error('Invalid guest seats response');
        }

        if (mounted) {
          setAudioGuestSeats(result.guests);
        }
      } catch (error) {
        console.error('AUDIO_GUEST_SEATS_FETCH_ERROR:', error);
      }
    };

    // AUDIO_GUEST_SEATS_AUTO_REFRESH_V1
    let loading = false;

    const refreshSeats = async () => {
      if (loading || !mounted) return;
      loading = true;
      try {
        await loadAudioGuestSeats();
      } finally {
        loading = false;
      }
    };

    void refreshSeats();

    const refreshTimer = setInterval(() => {
      void refreshSeats();
    }, 1000);

    return () => {
      mounted = false;
      clearInterval(refreshTimer);
    };
  }, [sharedLiveRoomName]);


  useEffect(() => {
    if (!inviteOpen) return;
    let mounted = true;
    const loadInviteUsers = async () => {
      setInviteLoading(true);
      setInviteError('');
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) throw new Error('Please sign in again to invite a guest.');
        // MULTIGUEST_CONNECTED_VIEWERS_INVITE_LIST_V1
        if (!sharedLiveRoomName) {
          throw new Error('Active LIVE room unavailable');
        }

        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError || !sessionData.session?.access_token) {
          throw new Error('Please sign in again to invite a guest.');
        }

        const response = await fetch(
          `${(process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || "").replace(/\/+$/, "")}/api/audio-guests/connected-viewers?roomName=${encodeURIComponent(sharedLiveRoomName)}`,
          {
            headers: {
              Authorization: `Bearer ${sessionData.session.access_token}`,
            },
          }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(result.error || 'Could not load LIVE viewers');
        }

        if (!Array.isArray(result.users)) {
          throw new Error('Invalid LIVE viewers response');
        }

        if (mounted) setInviteUsers(result.users);
      } catch (error: any) {
        if (mounted) setInviteError(error?.message || 'Could not load creators. Please try again.');
      } finally {
        if (mounted) setInviteLoading(false);
      }
    };
    loadInviteUsers();
    return () => { mounted = false; };
  }, [inviteOpen, sharedLiveRoomName]);

  const lastMultiGuestLikeTapRef = useRef(0);
  const handleMultiGuestLikeTap = () => {
    const now = Date.now();
    if (now - lastMultiGuestLikeTapRef.current <= 300) {
      lastMultiGuestLikeTapRef.current = 0;
      onLiveLike?.();
    } else {
      lastMultiGuestLikeTapRef.current = now;
    }
  };
  return (
    <DelayedMultiGuestLiveKitRoom roomName={sharedLiveRoomName ?? ''}>
      {/* MULTIGUEST_HOST_LIVEKIT_V1 */}
      {/* MULTIGUEST_HOST_AUDIO_V1 */}
      <MultiGuestHostCameraControl cameraEnabled={hostCameraMode && !!cameraPermission?.granted} />
      <UniversalGiftOverlayProvider>
    <LivexaGiftBannerProvider scope={'multi:' + (sharedLiveRoomName ?? '')}>
      <View style={styles.multiGuestScreen}>

      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
<LivexaLiveGoalHeader
        roomName={sharedLiveRoomName}
        isHost={true}
      />
</View>

      {/* MULTIGUEST_HOST_SHARED_SOLO_HEADER_V1 */}
<View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
<SharedLiveHeader
  displayName={displayName?.trim() || username || 'Live Creator'}
  avatarUrl={avatarUrl ?? null}
  onProfilePress={hostProfileUserId ? () => setHostCrystalProfileVisible(true) : undefined}
  watchingCount={null}
  audienceOrigin={sharedLiveRoomName}
  audienceStream={sharedLiveRoomName}
  likes={liveLikes}
  isHost={true}
  onClose={onEndLive}
/>
</View>
<View style={styles.multiGuestStage}>

        <LivexaGiftBoundaryView boundary="camera" style={styles.multiGuestHost}>
          {recipientGiftIcon?.recipientType === 'host' ? (
            <MultiGuestRecipientGiftIcon giftId={recipientGiftIcon.giftId} />
          ) : null}
          {hostCameraMode && cameraPermission?.granted ? (
            <SoloHostVideoStage />
          ) : (
            <View style={[styles.multiGuestEmpty, { paddingHorizontal: 16 }]}>
              {/* MULTIGUEST_HOST_DP_FULL_SLOT_V1 */}
              {avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              ) : (
                <View style={[StyleSheet.absoluteFill, {
                  backgroundColor: '#202830',
                  alignItems: 'center',
                  justifyContent: 'center',
                }]}>
                  <Ionicons name="person" size={64} color="#FFFFFF" />
                </View>
              )}
              {!cameraPermission?.granted && hostCameraMode && (
                <Pressable
                  onPress={requestCameraPermission}
                  style={{ marginTop: 12, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: '#19F45B' }}
                >
                  <Text style={{ color: '#031008', fontSize: 11, fontWeight: '900' }}>Enable Camera</Text>
                </Pressable>
              )}
            </View>
          )}
          <Pressable
            onPress={() => setHostCameraMode((enabled) => !enabled)}
            style={{ position: 'absolute', right: 8, top: 8, zIndex: 5, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.68)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
            accessibilityRole="button"
            accessibilityLabel={hostCameraMode ? 'Switch to profile photo mode' : 'Switch to camera mode'}
          >
            <Ionicons name={hostCameraMode ? 'person-circle-outline' : 'videocam-outline'} size={15} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{hostCameraMode ? 'DP' : 'Camera'}</Text>
          </Pressable>
          <Pressable onPress={handleMultiGuestLikeTap} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 56, zIndex: 3 }} />
          <View style={styles.multiGuestHostBadge}>
            <Ionicons name="person" size={15} color="#FFFFFF" />
            <Text style={styles.multiGuestHostBadgeText} numberOfLines={1}>
              {displayName?.trim() || username || 'Host'}
            </Text>
          </View>
        </LivexaGiftBoundaryView>

        <View style={styles.multiGuestGrid}>
          {Array.from({ length: 6 }).map((_, index) => {
            const guest = audioGuestSeats.find(
              (seat) => seat.seatNumber === index + 1
            );

            return (
              <Pressable
                key={index}
                onPress={() => {
                  if (!guest) {
                    setSelectedAudioSeat(index + 1);
                    setInviteOpen(true);
                  } else {
                    setGuestControlSeat(guest);
                  }
                }}
                style={styles.multiGuestSlot}
              >
                {guest ? (
                  <>
                    {/* MULTIGUEST_HOST_FULL_SLOT_DP_V1 */}
                    {guest.avatarUrl ? (
                      <Image
                        source={{ uri: guest.avatarUrl }}
                        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={[StyleSheet.absoluteFill, {
                        backgroundColor: '#223038',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }]}>
                        <Ionicons name="person" size={27} color="#FFFFFF" />
                      </View>
                    )}

                    {recipientGiftIcon?.recipientType === 'guest' &&
                     recipientGiftIcon.recipientId === guest.userId ? (
                      <MultiGuestRecipientGiftIcon giftId={recipientGiftIcon.giftId} />
                    ) : null}
                    {/* MULTIGUEST_HOST_FOLLOW_PLUS_V1 */}
                    {hostGuestFollow.ready &&
                     hostGuestFollow.myId !== null &&
                     guest.userId !== hostGuestFollow.myId &&
                     !hostGuestFollow.followingIds.includes(guest.userId) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Follow guest"
                        disabled={hostGuestFollow.busyId !== null}
                        onPress={event => {
                          event.stopPropagation();
                          void hostGuestFollow.follow(guest.userId);
                        }}
                        hitSlop={3}
                        style={{
                          position: 'absolute',
                          top: 5,
                          right: 5,
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: '#FE2C55',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 12,
                        }}
                      >
                        <Text style={{
                          color: '#FFFFFF',
                          fontSize: 18,
                          fontWeight: '900',
                          lineHeight: 21,
                        }}>+</Text>
                      </Pressable>
                    ) : null}
{/* MULTIGUEST_HOST_POINTS_BADGE_V1 */}
                    <View style={{
                      position: 'absolute',
                      top: 5,
                      left: 5,
                      zIndex: 6,
                      backgroundColor: 'rgba(0,0,0,0.72)',
                      borderRadius: 10,
                      paddingHorizontal: 6,
                      paddingVertical: 3,
                    }}>
                      <Text style={{
                        color: '#FFFFFF',
                        fontSize: 10,
                        fontWeight: '800',
                      }}>
                        {(() => {
                          const value = Math.max(0, Number(guest.points ?? 0));
                          if (value >= 1000000) {
                            return `${Number((value / 1000000).toFixed(1))}M`;
                          }
                          if (value >= 1000) {
                            return `${Number((value / 1000).toFixed(1))}K`;
                          }
                          return String(Math.floor(value));
                        })()}
                      </Text>
                    </View>
                    <View style={{
                      position: 'absolute',
                      bottom: 27,
                      right: 5,
                      zIndex: 5,
                    }}>
                      <MultiGuestVoiceIndicator userId={guest.userId} />
                    </View>
                    <Text
                      style={[styles.multiGuestInvite, { position: 'absolute', bottom: 3, alignSelf: 'center', zIndex: 5, textShadowColor: '#000000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } }]}
                      numberOfLines={1}
                    >
                      {guest.displayName?.trim() ||
                        guest.username ||
                        'Guest'}
                    </Text>

                  </>
                ) : (
                  <>
                    <View style={styles.multiGuestSlotPlus}>
                      <Ionicons name="add" size={27} color="#FFFFFF" />
                    </View>
                    <Text style={styles.multiGuestInvite}>
                      Invite guest
                    </Text>
                  </>
                )}
              </Pressable>
            );
          })}
        </View>

      </View>
      {/* MULTIGUEST_GUEST_CONTROL_POPUP_V1 */}
      <Modal
        visible={!!guestControlSeat}
        transparent
        animationType="slide"
        onRequestClose={() => setGuestControlSeat(null)}
      >
        <View style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: 'rgba(0,0,0,0.65)',
        }}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setGuestControlSeat(null)}
          />
          <View style={{
            backgroundColor: '#101820',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 20,
            paddingBottom: 66,
            borderTopWidth: 1,
            borderColor: '#30414C',
          }}>
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 22,
            }}>
              {guestControlSeat?.avatarUrl ? (
                <Image
                  source={{ uri: guestControlSeat.avatarUrl }}
                  style={{ width: 48, height: 48, borderRadius: 24 }}
                />
              ) : (
                <View style={{
                  width: 48, height: 48, borderRadius: 24,
                  backgroundColor: '#263743',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Ionicons name="person" size={25} color="#FFFFFF" />
                </View>
              )}
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{
                  color: '#FFFFFF', fontSize: 16, fontWeight: '700',
                }} numberOfLines={1}>
                  {guestControlSeat?.displayName?.trim() ||
                    guestControlSeat?.username || 'Guest'}
                </Text>
                <Text style={{ color: '#A8B5BF', fontSize: 12 }}>
                  Guest Seat {guestControlSeat?.seatNumber}
                </Text>
              </View>
              <Pressable
                onPress={() => setGuestControlSeat(null)}
                hitSlop={10}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-around',
            }}>
              {([
                { label: 'Gift Box', icon: 'gift-outline', color: '#F5BF57' },
                { label: 'Microphone', icon: 'mic-outline', color: '#4CDE91' },
                { label: 'Disconnect', icon: 'close-circle-outline', color: '#FF6979' },
              ] as const).map(item => (
                <Pressable
                  key={item.label}
                  onPress={() => {
                    if (item.label === 'Disconnect') {
                      if (guestDisconnectBusy || !guestControlSeat) return;

                      const target = guestControlSeat;

                      Alert.alert(
                        'Disconnect Guest',
                        `Remove ${target.displayName?.trim() || target.username || 'Guest'} from this LIVE seat?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Disconnect',
                            style: 'destructive',
                            onPress: () => {
                              void handleHostGuestDisconnect(target);
                            },
                          },
                        ]
                      );
                    } else if (item.label === 'Microphone') {
                      if (guestMuteBusy || !guestControlSeat) return;

                      const target = guestControlSeat;

                      Alert.alert(
                        'Mute Guest',
                        `Mute ${target.displayName?.trim() || target.username || 'Guest'}?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Mute',
                            onPress: () => {
                              void handleHostGuestMute(target);
                            },
                          },
                        ]
                      );
                    } else if (item.label === 'Gift Box') {
                      // MULTIGUEST_HOST_GIFT_BOX_BUTTON_V1
                      if (!guestControlSeat || guestMuteBusy ||
                          guestDisconnectBusy) return;

                      const target = guestControlSeat;

                      const stillSeated = audioGuestSeats.some(
                        seat => seat.userId === target.userId &&
                          seat.seatNumber === target.seatNumber
                      );

                      if (!stillSeated) {
                        Alert.alert('Gift Box', 'Guest is no longer seated.');
                        setGuestControlSeat(null);
                        return;
                      }

                      setGuestGiftRecipient({
                        userId: target.userId,
                        name: target.displayName?.trim() ||
                          target.username || 'Guest',
                      });

                      setGuestControlSeat(null);
                      setGiftStudioVisible(true);
                    } else {
                      return;
                    }
                  }}
                  disabled={guestDisconnectBusy}
                  style={{ alignItems: 'center', width: '31%' }}
                >
                  <View style={{
                    width: 66, height: 66,
                    borderRadius: 18,
                    backgroundColor: '#253441',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <Ionicons
                      name={item.icon}
                      size={29}
                      color={item.color}
                    />
                  </View>
                  <Text style={{
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: '600',
                    marginTop: 9,
                  }}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={inviteOpen} transparent animationType="slide" onRequestClose={() => setInviteOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.62)' }}>
          <Pressable onPress={() => setInviteOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ maxHeight: '78%', minHeight: 300, backgroundColor: '#0A1015', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 18, paddingHorizontal: 16, paddingBottom: 28, borderWidth: 1, borderColor: '#26343D' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '900' }}>Invite Guest</Text>
              <Pressable onPress={() => setInviteOpen(false)} hitSlop={10} style={{ padding: 5 }}>
                <Ionicons name="close" size={25} color="#FFFFFF" />
              </Pressable>
            </View>
            <Text style={{ color: '#87939D', fontSize: 12, marginBottom: 14 }}>Choose a creator to invite to your LIVE.</Text>
            {inviteLoading ? (
              <View style={{ paddingVertical: 38, alignItems: 'center' }}>
                <ActivityIndicator size="small" color="#19F45B" />
                <Text style={{ color: '#A8B2BA', marginTop: 10, fontSize: 12 }}>Loading creators...</Text>
              </View>
            ) : inviteError ? (
              <View style={{ paddingVertical: 24 }}>
                <Text style={{ color: '#FF8095', fontSize: 13, textAlign: 'center' }}>{inviteError}</Text>
                <Pressable onPress={() => { setInviteOpen(false); setTimeout(() => setInviteOpen(true), 100); }} style={{ alignSelf: 'center', marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: '#19F45B' }}>
                  <Text style={{ color: '#06120A', fontWeight: '900' }}>Try again</Text>
                </Pressable>
              </View>
            ) : inviteUsers.length === 0 ? (
              <Text style={{ color: '#A8B2BA', textAlign: 'center', paddingVertical: 32 }}>No creators found.</Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {inviteUsers.map((user) => (
                  <View key={user.id} style={{ minHeight: 66, flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#1C2830' }}>
                    {user.avatar_url ? (
                      <Image source={{ uri: user.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#172129' }} />
                    ) : (
                      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#17251D', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="person" size={21} color="#19F45B" />
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: 11, marginRight: 8 }}>
                      <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>{user.display_name?.trim() || user.username || 'Creator'}</Text>
                      <Text numberOfLines={1} style={{ color: '#81909A', fontSize: 11, marginTop: 3 }}>@{user.username || 'creator'}</Text>
                    </View>
                    <Pressable
                      disabled={inviteSendingId !== null}
                      onPress={async () => {
                        if (inviteSendingId) return;
                        setInviteSendingId(user.id);
                        try {
                          // Read the current Supabase session and refresh it when it is
                          // missing or close to expiry before calling the invite API.
                          let { data: sessionData, error: sessionError } = await supabase.auth.getSession();
                          if (sessionError) throw sessionError;
                          let session = sessionData.session;
                          const expiresSoon = !session?.expires_at || session.expires_at <= Math.floor(Date.now() / 1000) + 60;
                          if (!session?.access_token || expiresSoon) {
                            const refreshed = await supabase.auth.refreshSession();
                            if (refreshed.error) throw refreshed.error;
                            session = refreshed.data.session;
                          }
                          if (!session?.user?.id || !session.access_token) {
                            throw new Error('Your sign-in session has expired. Please sign out and sign in again.');
                          }

                          const sendInvite = async (accessToken: string) => {
                            const response = await fetch(
                              (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/audio-guests/invite',
                              {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${accessToken}`,
                                },
                                body: JSON.stringify({
                                  roomName: liveRoomNameRef.current,
                                  guestUserId: user.id,
                                   seatNumber: selectedAudioSeat,
                                 }),
                              },
                            );
                            const result = await response.json().catch(() => ({}));
                            return { response, result };
                          };

                          let { response, result } = await sendInvite(session.access_token);
                          const authFailure = response.status === 401 || /invalid or expired session|session expired/i.test(String(result?.error || ''));
                          if (authFailure) {
                            const refreshed = await supabase.auth.refreshSession();
                            if (refreshed.error || !refreshed.data.session?.access_token) {
                              throw new Error('Your sign-in session has expired. Please sign out and sign in again.');
                            }
                            session = refreshed.data.session;
                            ({ response, result } = await sendInvite(session.access_token));
                          }
                          if (!response.ok) {
                            throw new Error(result?.error || 'Could not send the invitation.');
                          }

                          Alert.alert(
                            'Invitation sent',
                            `Your invitation was sent to ${user.display_name?.trim() || user.username || 'this creator'}.`,
                          );
                          setInviteOpen(false);
                        } catch (error: any) {
                          console.error('MULTI_GUEST_INVITE_SEND_ERROR:', error?.message ?? error);
                          Alert.alert('Invite failed', error?.message || 'Could not send the invitation. Please try again.');
                        } finally {
                          setInviteSendingId(null);
                        }
                      }}
                      style={{ backgroundColor: inviteSendingId ? '#526159' : '#19F45B', paddingHorizontal: 15, paddingVertical: 9, borderRadius: 18, minWidth: 72, alignItems: 'center' }}
                    >
                      {inviteSendingId === user.id ? (
                        <ActivityIndicator size="small" color="#06120A" />
                      ) : (
                        <Text style={{ color: '#06120A', fontSize: 11, fontWeight: '900' }}>Invite</Text>
                      )}
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {showMultiGuestComments && (
      <LivexaGiftBoundaryView boundary="comments" style={styles.multiGuestComments}>
        {liveComments.length === 0 ? (
          <Text style={styles.multiGuestEmptyComment}>
            Live comments will appear here.
          </Text>
        ) : (
          <ScrollView
            ref={multiGuestCommentsScrollRef}
            style={{ flex: 1, backgroundColor: 'transparent' }}
            contentContainerStyle={{ justifyContent: 'flex-end', paddingBottom: 2 }}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            onContentSizeChange={() => multiGuestCommentsScrollRef.current?.scrollToEnd({ animated: true })}
          >
          {liveComments.slice(-50).map((comment) => (
            <View
              key={comment.id}
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                maxWidth: '100%',
                marginBottom: 10,
                paddingHorizontal: 0,
                paddingVertical: 0,
                borderRadius: 18,
                backgroundColor: 'transparent',
              }}
            >
              <Pressable disabled={!comment.userId} onPress={(e) => { e.stopPropagation(); if (comment.userId) { setMultiCommentProfileId(comment.userId); } }} accessibilityRole="button" accessibilityLabel="Open commenter profile">
{comment.avatarUrl ? (
                <Image source={{ uri: comment.avatarUrl }} style={{ width: 38, height: 38, borderRadius: 19, marginRight: 8 }} />
              ) : (
                <View style={{ width: 38, height: 38, borderRadius: 19, marginRight: 8, backgroundColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="person" size={17} color="#FFFFFF" />
                </View>
              )}
</Pressable>
              <View style={{ flexShrink: 1 }}>
                <Text onPress={comment.userId ? (e) => { e.stopPropagation(); if (comment.userId) { setMultiCommentProfileId(comment.userId); } } : undefined} accessibilityRole={comment.userId ? "button" : undefined} style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginBottom: 2 }}>
                  {Number(comment.gifterLevel) >= 1 &&
 Number(comment.gifterLevel) <= 50 ? (
  <Image
    source={GIFTER_BADGE_IMAGES[
      Math.floor(Number(comment.gifterLevel)) - 1
    ]}
    style={{ width: 54, height: 24, marginRight: 5 }}
    resizeMode="contain"
  />
) : Number(comment.gifterLevel) > 50 ? (
  <Text style={{ color: '#DDE7FF', fontSize: 10, fontWeight: '800' }}>
    {' Lv'}
    {Math.min(50, Math.floor(Number(comment.gifterLevel)))}
    {' '}
  </Text>
) : null}
                  {comment.displayName?.trim() || 'Live User'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
  {comment.giftId ? (
    <GiftCommentThumbnail giftId={comment.giftId} />
  ) : null}
  <Text style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 21, fontWeight: '500', flexShrink: 1 }}>
    {comment.text}
  </Text>
</View>
              </View>
            </View>
          ))}
          </ScrollView>
        )}
      </LivexaGiftBoundaryView>
      )}

            <LiveBottomControls bottomOffset={44} hostMicControl hideRoseGift hideCommentInput /* MULTIGUEST_HOST_HIDE_COMMENT_INPUT_V1 */ /* MULTIGUEST_HOST_HIDE_ROSE_GIFT_V1 */ onMore={() => setMultiGuestRecipient({ id: 'tools', type: 'host' })} onSendComment={onSendComment} />

      {/* MULTIGUEST_HOST_REAL_GIFT_PAYMENT_V1 */}
      <SharedLiveGiftStudio
        visible={giftStudioVisible}
        paidComboScope={liveRoomNameRef.current}
        onClose={() => {
          setGiftStudioVisible(false);
          setGuestGiftRecipient(null);
        }}
        onRechargePress={() => {
          setGiftStudioVisible(false);
          setCoinsWalletVisible(true);
        }}
        onSendComment={onSendComment}
        gifterLifetimeCoins={hostGifterLifetimeCoins}
        lockedGuestRecipient={guestGiftRecipient}
        onAuthorizeGift={async (gift, quantity) => {
          const recipientId = guestGiftRecipient?.userId;

          if (!recipientId) {
            throw new Error('Select a guest to send a gift.');
          }

          const { data, error } = await supabase.auth.getUser();

          if (error || !data.user) {
            throw new Error('Please sign in again.');
          }

          if (data.user.id === recipientId) {
            throw new Error('You cannot gift yourself.');
          }

          const { sendRealGift } =
            await import('./components/RealGiftPaymentEngine');

          const payment = await sendRealGift({
            recipientId,
            giftId: gift.id,
            quantity,
            roomId: liveRoomNameRef.current,
            idempotencyKey: require('expo-crypto').randomUUID(),
          });

          if (Number.isSafeInteger(payment.lifetimeSpentGiftCoins)) {
            setHostGifterLifetimeCoins(payment.lifetimeSpentGiftCoins);
          }

          // MULTIGUEST_HOST_PAID_GIFT_BROADCAST_V1
          // Retry delivery only. Never charge coins again.
          let delivered = false;

          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              const channel = hostGuestGiftChannelRef.current;

              if (!channel) {
                throw new Error('Guest gift channel unavailable');
              }

              await channel.sendPaidGift(payment.transactionId);
              delivered = true;
              break;
            } catch (broadcastError) {
              console.warn(
                '[MultiGuestGifts] Host broadcast failed:',
                attempt,
                payment.transactionId,
                broadcastError
              );

              if (attempt < 3) {
                await new Promise<void>(resolve =>
                  setTimeout(resolve, 1000)
                );
              }
            }
          }

          if (!delivered) {
            console.warn(
              '[MultiGuestGifts] Paid gift delivery not confirmed:',
              payment.transactionId
            );
          }
        }}
      />
      {sharedLiveRoomName ? (
        <SoloLiveGiftReceiver
          roomName={sharedLiveRoomName}
          roomMode={"multiGuest" /* MULTIGUEST_GIFT_RECEIVERS_CONNECTED_V1 */}
          onChannel={channel => {
            hostGuestGiftChannelRef.current = channel;
          }}
          badgeImages={GIFTER_BADGE_IMAGES}
          onGiftComment={gift => {
            if (gift.giftId !== 'rose') setRecipientGiftIcon(gift);
            onVerifiedGiftComment?.(gift);
          }}
        />
      ) : null}
      <SoloPremiumEntrance
          placement="multiGuest"
        event={premiumEntranceEvent ?? null}
        onComplete={id => onPremiumEntranceComplete?.(id)}
      />
      <CoinsWalletScreen visible={coinsWalletVisible} onClose={() => setCoinsWalletVisible(false)} />

      {soloSwitchBusy && (
        <View
          pointerEvents="auto"
          style={{
            position: 'absolute',
            top: 0, left: 0, right: 0, bottom: 0,
            zIndex: 120,
            elevation: 120,
            backgroundColor: 'rgba(0,0,0,0.62)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{
            paddingHorizontal: 26,
            paddingVertical: 22,
            borderRadius: 20,
            backgroundColor: '#101820',
            alignItems: 'center',
          }}>
            <ActivityIndicator size="large" color="#19F45B" />
            <Text style={{
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: '800',
              marginTop: 12,
            }}>
              Switching to Solo LIVE...
            </Text>
            <Text style={{ color: '#AAB4BC', fontSize: 11, marginTop: 5 }}>
              Disconnecting guest seats safely
            </Text>
          </View>
        </View>
      )}
      <LivexaEnhanceSheet visible={multiEnhanceOpen} onClose={() => setMultiEnhanceOpen(false)} />
      {multiGuestRecipient?.id === 'tools' && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 80 }}>
          <Pressable onPress={() => setMultiGuestRecipient(null)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.32)' }} />
          <View style={{ position: 'absolute', left: 14, right: 14, bottom: 78, borderRadius: 24, padding: 14, backgroundColor: 'rgba(9,15,19,0.96)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900' }}>Live Tools</Text>
              <Pressable onPress={() => setMultiGuestRecipient(null)}><Ionicons name="close" size={23} color="#FFFFFF" /></Pressable>
            </View>
            {[
              ...(Platform.OS === 'android' && hostCameraMode ? [
                ['sparkles-outline', 'Enhance', 'AI beauty and one-tap looks', () => { setMultiGuestRecipient(null); setMultiEnhanceOpen(true); }],
              ] : []),
              ['people-outline', 'Guests', 'Invite or manage guests', () => setMultiGuestRecipient(null)],
              ['person-add-outline', 'Co-host', 'Invite a creator to co-host', () => setMultiGuestRecipient(null)],
              ['flash-outline', 'Start Match (PK)', 'Start a LIVE match', () => { setMultiGuestRecipient(null); onStartPK?.(); }],
              ['people-circle-outline', 'Team Match', 'Start team match', () => setMultiGuestRecipient(null)],
              ['chatbubbles-outline', showMultiGuestComments ? 'Hide LIVE comments' : 'Show LIVE comments', 'Display on your own screen only', () => {
                setShowMultiGuestComments(value => !value);
                setMultiGuestRecipient(null);
              }],
              ['arrow-back-circle-outline', 'Switch to Solo LIVE', 'Close guest seats and continue LIVE', () => {
                setMultiGuestRecipient(null);
                Alert.alert(
                  'Switch to Solo LIVE',
                  'Connected guests will be disconnected. Your LIVE will continue.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Switch to Solo', onPress: () => {
                      void handleSwitchToSolo();
                    }},
                  ]
                );
              }],
            ].map(([icon, title, subtitle, action]) => (
              <Pressable key={title as string} onPress={action as () => void} style={{ minHeight: 58, borderRadius: 16, marginTop: 7, paddingHorizontal: 13, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: title === 'Start Match (PK)' ? 'rgba(255,55,164,0.16)' : 'rgba(25,244,91,0.10)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={icon as any} size={21} color={title === 'Start Match (PK)' ? '#FF4DB8' : '#19F45B'} />
                </View>
                <View style={{ flex: 1, marginLeft: 11 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>{title as string}</Text>
                  <Text style={{ color: '#89949D', fontSize: 10, marginTop: 2 }}>{subtitle as string}</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color="#66717A" />
              </Pressable>
            ))}
          </View>
        </View>
      )}

          <WorldwideHostRankingModal
        visible={multiGuestRankingVisible}
        onClose={() => setMultiGuestRankingVisible(false)}
      />

      <LiveProfileBottomSheet
        visible={hostCrystalProfileVisible || multiCommentProfileId !== null}
        userId={multiCommentProfileId ?? hostProfileUserId ?? null}
        onClose={() => { setMultiCommentProfileId(null); setHostCrystalProfileVisible(false); }}
      />

      <UniversalGiftOverlayHost layer={48} />
      <LivexaGiftBannerHost mode="multiGuest" />
      </View>
      </LivexaGiftBannerProvider>
    </UniversalGiftOverlayProvider>
    </DelayedMultiGuestLiveKitRoom>
  );
}

function PremiumScreen({ onClose }: { onClose: () => void }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#05070A' }}>
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 16,
      }}>
        <Pressable
          onPress={onClose}
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: '#11171D',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </Pressable>

        <Text style={{
          flex: 1,
          color: '#FFFFFF',
          fontSize: 21,
          fontWeight: '800',
          textAlign: 'center',
          marginRight: 42,
        }}>
          Premium
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 18, paddingBottom: 40 }}
      >
        <View style={{
          borderRadius: 24,
          padding: 24,
          backgroundColor: '#111820',
          borderWidth: 1,
          borderColor: '#26323B',
          alignItems: 'center',
        }}>
          <View style={{
            width: 76,
            height: 76,
            borderRadius: 24,
            backgroundColor: '#19170D',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: '#5A4B1D',
          }}>
            <Ionicons name="diamond" size={40} color="#FFD84D" />
          </View>

          <Text style={{
            color: '#FFFFFF',
            fontSize: 27,
            fontWeight: '900',
            marginTop: 18,
          }}>
            LIVEXA Premium
          </Text>

          <Text style={{
            color: '#8E9AA5',
            fontSize: 15,
            lineHeight: 22,
            textAlign: 'center',
            marginTop: 9,
          }}>
            Unlock a more premium LIVEXA experience.
          </Text>
        </View>

        <Text style={{
          color: '#FFFFFF',
          fontSize: 20,
          fontWeight: '800',
          marginTop: 28,
          marginBottom: 14,
        }}>
          Premium features
        </Text>

        {[
          ['sparkles-outline', 'Premium profile experience', 'Enhanced profile presentation and premium styling.'],
          ['videocam-outline', 'Premium LIVE tools', 'More advanced tools for your live sessions.'],
          ['gift-outline', 'Exclusive gift experience', 'Premium gift visuals and special effects.'],
          ['color-wand-outline', 'Creator customization', 'More ways to personalize your LIVEXA experience.'],
        ].map(([icon, title, description]) => (
          <View
            key={title}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#0D1319',
              borderRadius: 18,
              padding: 16,
              marginBottom: 11,
              borderWidth: 1,
              borderColor: '#1B2630',
            }}
          >
            <View style={{
              width: 48,
              height: 48,
              borderRadius: 15,
              backgroundColor: '#101D18',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Ionicons name={icon as any} size={23} color="#B8FF65" />
            </View>

            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={{
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: '800',
              }}>
                {title}
              </Text>

              <Text style={{
                color: '#7F8B95',
                fontSize: 13,
                lineHeight: 19,
                marginTop: 4,
              }}>
                {description}
              </Text>
            </View>
          </View>
        ))}

        <View style={{
          marginTop: 16,
          padding: 18,
          borderRadius: 20,
          backgroundColor: '#0C1511',
          borderWidth: 1,
          borderColor: '#243A2C',
        }}>
          <Text style={{
            color: '#B8FF65',
            fontSize: 13,
            fontWeight: '800',
            letterSpacing: 0.5,
          }}>
            COMING SOON
          </Text>

          <Text style={{
            color: '#FFFFFF',
            fontSize: 18,
            fontWeight: '800',
            marginTop: 7,
          }}>
            Premium plans
          </Text>

          <Text style={{
            color: '#7F8B95',
            fontSize: 13,
            lineHeight: 19,
            marginTop: 5,
          }}>
            Subscription options will be connected when the premium system is ready.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function NearbyScreen() {
  const [filter, setFilter] = useState('Nearby');

  return (
    <View style={{ flex: 1, backgroundColor: '#05080B' }}>
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View>
          <Text style={{ color: '#FFFFFF', fontSize: 27, fontWeight: '800' }}>
            Nearby
          </Text>
          <Text style={{ color: '#71808B', fontSize: 13, marginTop: 5 }}>
            Discover creators around you
          </Text>
        </View>

        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: '#101820',
            borderWidth: 1,
            borderColor: '#263640',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="location-outline" size={22} color="#19F45B" />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 18,
          gap: 10,
        }}
      >
        {['Nearby', 'Live Now', 'Creators'].map((item) => (
          <Pressable
            key={item}
            onPress={() => setFilter(item)}
            style={{
              height: 38,
              paddingHorizontal: 18,
              borderRadius: 20,
              backgroundColor: filter === item ? '#19F45B' : '#101820',
              borderWidth: 1,
              borderColor: filter === item ? '#19F45B' : '#263640',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                color: filter === item ? '#03070B' : '#AAB2BC',
                fontSize: 13,
                fontWeight: '700',
              }}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View
        style={{
          flex: 1,
          marginHorizontal: 20,
          marginBottom: 24,
          borderRadius: 20,
          backgroundColor: '#0B1117',
          borderWidth: 1,
          borderColor: '#1B2630',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 30,
        }}
      >
        <View
          style={{
            width: 78,
            height: 78,
            borderRadius: 26,
            backgroundColor: '#111B23',
            borderWidth: 1,
            borderColor: '#263640',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="location-outline" size={36} color="#19F45B" />
        </View>

        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 19,
            fontWeight: '800',
            marginTop: 18,
            textAlign: 'center',
          }}
        >
          {filter} content
        </Text>

        <Text
          style={{
            color: '#71808B',
            fontSize: 13,
            lineHeight: 20,
            marginTop: 8,
            textAlign: 'center',
            maxWidth: 280,
          }}
        >
          Nearby creators and live streams will appear here when real data is available.
        </Text>
      </View>
    </View>
  );
}

function LiveScreen({
  viewerAccountId,
  onIntegratedLiveExit,
  searchLiveTarget,
  onSearchLiveConsumed,
  pushLiveTarget,
  onPushLiveConsumed,
  sharedRoomName,
  acceptedAudioGuestRoom,
  onAudioGuestLeft,
}: {
  viewerAccountId: string | null;
  onIntegratedLiveExit?: () => void;
  searchLiveTarget?: LivexaSearchLiveTarget | null;
  onSearchLiveConsumed?: (roomId: string) => void;
  sharedRoomName?: string | null;
  pushLiveTarget?: {
    roomId: string;
    roomName: string;
    hostId: string;
    recipientId: string;
    eventId: string;
  } | null;
  onPushLiveConsumed?: (eventId: string) => void;
  acceptedAudioGuestRoom?: string | null;
  onAudioGuestLeft?: () => void;
}) {
  const [filter, setFilter] = useState('All');
  const [selectedLiveHost, setSelectedLiveHost] = useState<ActiveLiveHost | null>(null);
  // CLIVE06: bounded exact-room presence retry; never admit an unverified host.
  const resolveEntryHost = async (roomName?: string, hostId?: string, roomId?: string) => {
    const account = viewerAccountRef.current;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (!account || viewerAccountRef.current !== account) return null;
      const host = roomName && hostId && roomId
        ? await getExactEntryLiveHost(account, roomName, hostId, roomId)
        : (await getActiveLiveHosts(roomName, false, undefined, 'forYou', hostId)).find(item =>
          (!hostId || item.hostId === hostId) && (!roomId || item.roomId === roomId) && item.hostId !== account);
      if (viewerAccountRef.current !== account) return null;
      if (host) return host;
      if (attempt < 3) await new Promise<void>(resolve => setTimeout(resolve, 2000));
    }
    return null;
  };
  const [viewerEntryGeneration, setViewerEntryGeneration] = useState(0);
  const viewerLaunchRef = useRef<LiveLaunchTicket | null>(null);
  const viewerAccountRef = useRef(viewerAccountId);
  viewerAccountRef.current = viewerAccountId;
  const selectViewerHost = (host: ActiveLiveHost) => {
    const entryAccount = viewerAccountRef.current;
    if (!entryAccount || host.hostId === entryAccount) {
      Alert.alert('LIVE unavailable', 'You cannot join your own LIVE as a viewer.');
      return;
    }
    if (selectedLiveHost?.roomName !== host.roomName) {
      setViewerGiftStudioVisible(false);
      setViewerGuestGiftRecipient(null);
      setViewerGalleryGiftSelection(null);
    }
    if (selectedLiveHost?.roomId !== host.roomId) {
      viewerLaunchRef.current?.cancel();
      // Exact room is already verified by the existing entry/list path.
      viewerLaunchRef.current = acceptedAudioGuestRoom === host.roomName
        ? null : startLiveLaunchTicket(entryAccount, host.roomName, { hostId: host.hostId });
      setViewerEntryGeneration(n => n + 1);
    }
    setSelectedLiveHost(host);
  };
  React.useEffect(() => {
    setSelectedLiveHost(null);
    return () => { viewerLaunchRef.current?.cancel(); viewerLaunchRef.current = null; };
  }, [viewerAccountId]);

  const closeSelectedLiveViewer = () => {
    viewerLaunchRef.current?.cancel();
    viewerLaunchRef.current = null;
    setViewerCommentProfileId(null);
    setSelectedLiveHost(null);
    onIntegratedLiveExit?.();
  };
  const [previousPKLiveHost, setPreviousPKLiveHost] = useState<ActiveLiveHost | null>(null);
  const [viewerCommentProfileId, setViewerCommentProfileId] = useState<string | null>(null);
  const [viewerProfileUserId, setViewerProfileUserId] = useState<string | null>(null); // MULTIGUEST_VIEWER_CRYSTAL_PROFILE_V1
  // AUDIO_GUEST_VIEWER_MIC_CONTROL_V1
  const [audioGuestParticipant, setAudioGuestParticipant] =
    useState<import('livekit-client').LocalParticipant | null>(null);
  const [audioGuestMicBusy, setAudioGuestMicBusy] = useState(false);
  const [audioGuestMicEnabled, setAudioGuestMicEnabled] = useState(false);

  // AUDIO_GUEST_VIEWER_LEAVE_V1
  const [audioGuestLeaving, setAudioGuestLeaving] = useState(false);

  const handleLeaveAudioGuestSeat = async () => {
    if (!acceptedAudioGuestRoom || audioGuestLeaving) return;

    setAudioGuestLeaving(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session?.access_token ||
          !data.session.user?.id) {
        throw new Error('Please sign in again.');
      }

      const response = await fetch(
        (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/audio-guests/remove',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            roomName: acceptedAudioGuestRoom,
            guestUserId: data.session.user.id,
          }),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result?.error || 'Unable to leave guest seat.');
      }

      setAudioGuestParticipant(null);
      setAudioGuestMicEnabled(false);
      onAudioGuestLeft?.();

      // Existing PKLiveKitRoom reconnects after server disconnect.
      // Its next token request uses normal viewer permissions.
    } catch (error: any) {
      Alert.alert(
        'Leave Guest Seat',
        error?.message || 'Unable to leave guest seat.'
      );
    } finally {
      setAudioGuestLeaving(false);
    }
  };
  const handleAudioGuestMicToggle = async () => {
    if (!audioGuestParticipant || audioGuestMicBusy ||
        !selectedLiveHost ||
        acceptedAudioGuestRoom !== selectedLiveHost.roomName) return;

    // LIVE01: never request microphone publishing on a viewer grant.
    if (!audioGuestParticipant.isMicrophoneEnabled &&
        audioGuestParticipant.permissions?.canPublish !== true) {
      return;
    }
    setAudioGuestMicBusy(true);
    try {
      await audioGuestParticipant.setMicrophoneEnabled(
        !audioGuestParticipant.isMicrophoneEnabled
      );
      setAudioGuestMicEnabled(audioGuestParticipant.isMicrophoneEnabled);
    } catch (error: any) {
      Alert.alert('Guest Microphone', error?.message || 'Microphone failed.');
    } finally {
      setAudioGuestMicBusy(false);
    }
  };
  // MULTIGUEST_VIEWER_MODE_SYNC_V1
  React.useEffect(() => {
    const roomName = selectedLiveHost?.roomName;
    const hostId = selectedLiveHost?.hostId;
    if (!roomName || !hostId) return;

    let cancelled = false;
    let loading = false;

    const refreshMode = async () => {
      if (cancelled || loading) return;
      loading = true;

      try {
        const { data, error } = await supabase
          .from('live_rooms')
          .select('mode, status')
          .eq('room_name', roomName)
          .eq('host_id', hostId)
          .maybeSingle();

        if (error) throw error;
        if (cancelled) return;

        // VIEWER_AUTO_LIVE_END_V1
        if (data?.status === 'ended') {
          setSelectedLiveHost(previous => {
            if (
              previous?.roomName === roomName &&
              previous?.hostId === hostId
            ) {
              return null;
            }

            return previous;
          });

          return;
        }

        if (data?.status !== 'active') return;

        const mode = data.mode;

        if (
          mode !== 'solo' &&
          mode !== 'multiGuest' &&
          mode !== 'pk'
        ) return;

        setSelectedLiveHost(previous => {
          if (
            !previous ||
            previous.roomName !== roomName ||
            previous.hostId !== hostId ||
            previous.mode === mode
          ) return previous;

          return { ...previous, mode };
        });
      } catch (error) {
        if (!cancelled) {
          console.warn('[ViewerModeSync]', error);
        }
      } finally {
        loading = false;
      }
    };

    void refreshMode();

    const timer = setInterval(() => {
      void refreshMode();
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedLiveHost?.roomName, selectedLiveHost?.hostId]);

  // MULTIGUEST_VIEWER_REAL_SEATS_V1
  const [viewerAudioGuestSeats, setViewerAudioGuestSeats] =
    useState<ViewerAudioGuestSeat[]>([]);

  React.useEffect(() => {
    setViewerAudioGuestSeats([]);

    if (!selectedLiveHost?.roomName ||
        selectedLiveHost.mode !== 'multiGuest') return;

    const roomName = selectedLiveHost.roomName;
    let cancelled = false;
    let loading = false;

    const loadSeats = async () => {
      if (loading || cancelled) return;
      loading = true;

      try {
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session?.access_token) {
          throw new Error('Guest seat authentication required');
        }

        const response = await fetch(
          `${(process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || "").replace(/\/+$/, "")}/api/audio-guests/seats?roomName=${encodeURIComponent(roomName)}`,
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error('Guest seats request failed');
        }

        const result = await response.json();

        if (!Array.isArray(result.guests)) {
          throw new Error('Invalid guest seats response');
        }

        if (!cancelled) {
          setViewerAudioGuestSeats(result.guests);
        }
      } catch (error) {
        if (!cancelled) {
          console.warn('[MultiGuestViewer] Seats:', error);
        }
      } finally {
        loading = false;
      }
    };

    void loadSeats();
    const timer = setInterval(() => { void loadSeats(); }, 3000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedLiveHost?.roomName, selectedLiveHost?.mode]);
  const [viewerGiftStudioVisible, setViewerGiftStudioVisible] = useState(false);
  const [viewerGalleryGiftSelection, setViewerGalleryGiftSelection] = useState<{
    giftId: string;
    quantity: number;
  } | null>(null);

  const viewerGalleryPaymentRequestRef = useRef<{
    key: string;
    giftId: string;
    quantity: number;
    recipientId: string;
    roomId: string;
  } | null>(null);

  const [viewerGalleryPaymentRecoveryPending, setViewerGalleryPaymentRecoveryPending] =
    useState(false);
  // MULTIGUEST_VIEWER_GIFT_RECIPIENT_V1
  const [viewerGuestGiftRecipient, setViewerGuestGiftRecipient] = useState<{
    userId: string;
    name: string;
  } | null>(null);

  // VIEWER_REAL_GIFTER_LEVEL_V1
  const [viewerGifterLifetimeCoins, setViewerGifterLifetimeCoins] = useState(0);

  // REAL_GIFTER_LEVEL_UP_EVENT_V1
  const [viewerLevelUpEvent, setViewerLevelUpEvent] = useState<{
    id: string;
    previousLevel: number;
    newLevel: number;
  } | null>(null);

  const [senderCelebration, setSenderCelebration] =
    useState<GifterLevelUpEvent | null>(null);

  React.useEffect(() => {
    if (!viewerLevelUpEvent || !selectedLiveHost?.roomName) return;

    let cancelled = false;
    const transaction = viewerLevelUpEvent;

    void Promise.resolve(supabase.rpc('verify_solo_gifter_level_up', {
      p_transaction_id: transaction.id,
      p_room_name: selectedLiveHost.roomName,
    })).then(async ({ data, error }) => {
      if (cancelled || error) return;

      const result = Array.isArray(data) ? data[0] : data;
      const level = result?.new_level;
      const name = result?.display_name || result?.username;

      if (
        result?.transaction_id !== transaction.id ||
        result?.previous_level !== transaction.previousLevel ||
        level !== transaction.newLevel ||
        !Number.isInteger(level) ||
        level < 2 || level > 50 ||
        typeof name !== 'string' || !name.trim()
      ) return;

      const { data: authData } = await supabase.auth.getUser();
      let avatarUrl: string | null = null;

      if (authData?.user?.id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('avatar_url')
          .eq('id', authData.user.id)
          .maybeSingle();

        if (cancelled) return;
        avatarUrl = profileData?.avatar_url ?? null;
      }

      setSenderCelebration({
        id: transaction.id,
        username: name.trim(),
        previousLevel: transaction.previousLevel,
        newLevel: level,
        badgeSource: GIFTER_BADGE_IMAGES[level - 1],
        avatarUrl,
      });
    }).catch(error => {
      console.warn('[SenderCelebration]', error);
    });

    return () => { cancelled = true; };
  }, [viewerLevelUpEvent?.id, selectedLiveHost?.roomName]);
  React.useEffect(() => {
    setSenderCelebration(null);
    setViewerLevelUpEvent(null);
  }, [selectedLiveHost?.roomName]);
  const refreshViewerGifterCoins = async () => {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw new Error('Authentication required');

    const { data, error } = await supabase
      .from('gift_wallets')
      .select('lifetime_spent_gift_coins')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (error) throw error;

    const lifetimeCoins = Math.max(
      0,
      Number(data?.lifetime_spent_gift_coins ?? 0) || 0
    );

    setViewerGifterLifetimeCoins(lifetimeCoins);
    return lifetimeCoins;
  };

  React.useEffect(() => {
    if (!viewerGiftStudioVisible) return;
    void refreshViewerGifterCoins().catch(error => {
      console.warn('[GifterLevel] Wallet refresh failed:', error);
    });
  }, [viewerGiftStudioVisible]);


  // SOLO_VIEWER_SUMMARY_STATE_V1
  const [viewerEndedSummary, setViewerEndedSummary] = useState<{
    durationSeconds: number | null;
    totalUniqueViewers: number | null;
    mySentCoins: number | null;
  } | null>(null);
  // SOLO_VIEWER_AUTO_DISCONNECT_V1
  React.useEffect(() => {
    const roomName = selectedLiveHost?.roomName;
    if (!roomName) return;

    let cancelled = false;
    let checking = false;

    const checkRoomStatus = async () => {
      if (cancelled || checking) return;
      checking = true;

      try {
        const { data, error } = await supabase.rpc(
          'get_live_room_status',
          { p_room_name: roomName }
        );

        if (error) throw error;

        const room = Array.isArray(data) ? data[0] : data;

        if (!cancelled && room?.room_status === 'ended') {
          console.log('[SoloViewer] Host ended LIVE:', roomName);

          let summary = {
            durationSeconds: null as number | null,
            totalUniqueViewers: null as number | null,
            mySentCoins: null as number | null,
          };

          try {
            const { data: summaryData, error: summaryError } =
              await supabase.rpc('get_solo_live_summary', {
                p_room_name: roomName,
              });

            if (summaryError) throw summaryError;

            const result = Array.isArray(summaryData)
              ? summaryData[0]
              : summaryData;

            if (result) {
              summary = {
                durationSeconds: Number(result.duration_seconds),
                totalUniqueViewers: Number(result.total_unique_viewers),
                mySentCoins: Number(result.my_sent_coins),
              };
            }
          } catch (summaryError) {
            console.warn('[SoloViewer] Summary unavailable:', summaryError);
          }

          if (!cancelled) {
            setViewerEndedSummary(summary);
            setViewerGiftStudioVisible(false);
            closeSelectedLiveViewer();
          }
        }
      } catch (error) {
        console.warn('[SoloViewer] Room status check failed:', error);
      } finally {
        checking = false;
      }
    };

    void checkRoomStatus();

    const interval = setInterval(() => {
      void checkRoomStatus();
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [selectedLiveHost?.roomName]);


  // SOLO_VIEWER_REALTIME_COMMENTS_V1
  // MULTIGUEST_VIEWER_RECIPIENT_ICON_V1
  const [viewerRecipientGiftIcon, setViewerRecipientGiftIcon] =
    useState<VerifiedGiftComment | null>(null);

  React.useEffect(() => {
    if (!viewerRecipientGiftIcon) return;
    const timer = setTimeout(() => setViewerRecipientGiftIcon(null), 2000);
    return () => clearTimeout(timer);
  }, [viewerRecipientGiftIcon]);
  const [viewerComments, setViewerComments] = useState<LiveComment[]>([]);
  const appendViewerGiftComment = useLivexaGiftComments(selectedLiveHost?.roomName, setViewerComments);
  const seenPremiumEntranceIdsRef = useRef(new Set<string>());
  const [premiumEntranceQueue, setPremiumEntranceQueue] =
    useState<PremiumEntranceEvent[]>([]);
  const [activePremiumEntrance, setActivePremiumEntrance] =
    useState<PremiumEntranceEvent | null>(null);
  React.useEffect(() => {
    if (!activePremiumEntrance && premiumEntranceQueue.length > 0) {
      setActivePremiumEntrance(premiumEntranceQueue[0]);
    }
  }, [activePremiumEntrance, premiumEntranceQueue]);

  const viewerLikeScope = JSON.stringify([viewerAccountId ?? null, selectedLiveHost?.roomId ?? null, selectedLiveHost?.hostId ?? null, viewerEntryGeneration]);
  const [viewerLikeReading, setViewerLikeReading] = useState<{ scope: string; count: number } | null>(null);
  const viewerLiveLikes = viewerLikeReading?.scope === viewerLikeScope ? viewerLikeReading.count : null;
  const viewerLikeScopeRef = useRef<string | null>(viewerLikeScope);
  viewerLikeScopeRef.current = viewerLikeScope;
  React.useEffect(() => {
    viewerLikeScopeRef.current = viewerLikeScope;
    return () => { if (viewerLikeScopeRef.current === viewerLikeScope) viewerLikeScopeRef.current = null; };
  }, [viewerLikeScope]);
  const viewerLikePending = useRef<string | null>(null);
  const [viewerHeart, setViewerHeart] = useState<{ scope: string; id: number } | null>(null);
  const clearViewerHeart = React.useCallback(() => setViewerHeart(null), []);

  // SOLO_VIEWER_REAL_LIKES_V1
  React.useEffect(() => {
    const roomId = selectedLiveHost?.roomId;
    const scope = viewerLikeScope;

    if (!roomId || !viewerAccountId) {
      setViewerLikeReading(null);
      return;
    }

    let cancelled = false;
    let busy = false;

    setViewerLikeReading(null);

    const refreshViewerLikes = async () => {
      if (busy) return;
      busy = true;

      try {
        const { data, error } = await supabase.rpc(
          'get_live_like_count',
          { p_room_id: roomId }
        );

        if (error) throw error;

        if (!cancelled && viewerLikeScopeRef.current === scope && data != null) {
          const count = Number(data);
          if (Number.isSafeInteger(count) && count >= 0) setViewerLikeReading(previous => ({ scope, count: Math.max(previous?.scope === scope ? previous.count : 0, count) }));
        }
      } catch (error) {
        console.warn('[SoloViewer] Likes refresh failed:', error);
        // Keep the last verified count during transient network errors.
      } finally {
        busy = false;
      }
    };

    void refreshViewerLikes();

    const interval = setInterval(() => {
      void refreshViewerLikes();
    }, 2500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [viewerLikeScope, selectedLiveHost?.roomId, viewerAccountId]);
  // One viewer-join announcement per LIVE room session.
  React.useEffect(() => {
    setPremiumEntranceQueue([]);
    setActivePremiumEntrance(null);
    seenPremiumEntranceIdsRef.current.clear();
  }, [selectedLiveHost?.roomName]);
  const viewerJoinAnnouncementRef = useRef<string | null>(null);

  React.useEffect(() => {
    viewerJoinAnnouncementRef.current = null;
  }, [selectedLiveHost?.roomName]);
  const viewerGiftChannelRef = useRef<ViewerGiftChannelRecord | null>(null);

  const viewerCommentsChannelRef = useRef<
    ReturnType<typeof createSoloLiveCommentsChannel> | null
  >(null);

  React.useEffect(() => {
    const roomName = selectedLiveHost?.roomName;

    if (!roomName) {
      setViewerComments([]);
      return;
    }

    let closed = false;
    setViewerComments([]);

    const channel = createSoloLiveCommentsChannel(
      roomName,
      comment => {
        if (closed) return;

        setViewerComments(previous => {
          if (previous.some(item => item.id === comment.id)) return previous;
          return [...previous.slice(-49), comment];
        });
      },
      async eventId => {
        if (closed) return;

        const { data, error } = await supabase.rpc(
          'verify_solo_premium_entrance',
          {
            p_event_id: eventId,
            p_room_name: roomName,
          }
        );

        if (closed || error) return;

        const result = Array.isArray(data) ? data[0] : data;

        if (
          !result ||
          result.event_id !== eventId ||
          !Number.isInteger(result.gifter_level) ||
          result.gifter_level < 25 ||
          result.gifter_level > 50
        ) return;

        if (seenPremiumEntranceIdsRef.current.has(eventId)) return;
        seenPremiumEntranceIdsRef.current.add(eventId);

        setPremiumEntranceQueue(previous => {
          if (previous.some(item => item.id === eventId)) {
            return previous;
          }

          return [...previous, {
            id: eventId,
            username: result.display_name || result.username || 'Viewer',
            level: result.gifter_level,
            badgeSource: GIFTER_BADGE_IMAGES[result.gifter_level - 1],
          }];
        });
      }
    );

    viewerCommentsChannelRef.current = channel;

    return () => {
      closed = true;
      if (viewerCommentsChannelRef.current === channel) {
        viewerCommentsChannelRef.current = null;
      }
      void channel.close();
    };
  }, [selectedLiveHost?.roomName]);

  const handleViewerSendComment = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const channel = viewerCommentsChannelRef.current;
    if (!channel) {
      Alert.alert('LIVE Comments', 'Comments are not connected.');
      return;
    }

    void (async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;

      if (!user) throw new Error('Please sign in again.');

      const { data: profile } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_url')
        .eq('id', user.id)
        .maybeSingle();

      const { data: viewerWallet, error: viewerWalletError } = await supabase
          .from('gift_wallets')
          .select('lifetime_spent_gift_coins')
          .eq('user_id', user.id)
          .maybeSingle();

        if (viewerWalletError) {
          console.warn('VIEWER_GIFTER_LEVEL_ERROR:', viewerWalletError.message);
        }

        const viewerGifterLevel = viewerWalletError
          ? undefined
          : viewerWallet
            ? getGifterLevel(Number(viewerWallet.lifetime_spent_gift_coins ?? 0)).level
            : 1;

        await channel.send({
        id: "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.floor(Math.random() * 16); return (c === "x" ? r : ((r & 3) | 8)).toString(16); }),
        text: trimmed,
        username: profile?.username ?? null,
        displayName: profile?.display_name ?? null,
        avatarUrl: profile?.avatar_url ?? null,
         gifterLevel: viewerGifterLevel,
      });
    })().catch(error => {
      Alert.alert('LIVE Comments', String(error?.message ?? error));
    });
  };

  React.useEffect(() => {
    if (!sharedRoomName) return;

    let cancelled = false;

    getActiveLiveHosts(sharedRoomName)
      .then((hosts) => {
        if (cancelled) return;

        const host = hosts.find(h => h.roomName === sharedRoomName);

        if (host) {
          selectViewerHost(host);
        } else {
          Alert.alert('LIVE unavailable', 'This LIVE is no longer active or is not in the current LIVE list.');
        }
      })
      .catch(error => {
        if (!cancelled) {
          Alert.alert('LIVE Error', String(error?.message ?? error));
        }
      });

    return () => { cancelled = true; };
  }, [sharedRoomName]);
  // LIVEXA_GLOBAL_SEARCH_LIVE_V1
  React.useEffect(() => {
    const target = searchLiveTarget;
    if (!target) return;

    if (acceptedAudioGuestRoom || pushLiveTarget) {
      onSearchLiveConsumed?.(target.roomId);
      return;
    }

    let cancelled = false;

    const openSearchLive = async () => {
      try {
        const { data: allowed, error } = await supabase.rpc(
          'livexa_validate_search_live',
          {
            p_expected_user_id: target.userId,
            p_room_id: target.roomId,
            p_host_id: target.hostId,
            p_room_name: target.roomName,
          }
        );

        if (error || allowed !== true) {
          throw new Error('LIVE unavailable');
        }

        const host = await resolveEntryHost(target.roomName, target.hostId, target.roomId);

        const { data: auth } = await supabase.auth.getSession();

        if (cancelled || auth.session?.user.id !== target.userId) return;

        if (!host) {
          throw new Error('LIVE unavailable');
        }

        selectViewerHost(host);
      } catch {
        if (!cancelled) {
          Alert.alert('LIVE unavailable', 'This LIVE is no longer accessible.');
          onIntegratedLiveExit?.();
        }
      } finally {
        if (!cancelled) {
          onSearchLiveConsumed?.(target.roomId);
        }
      }
    };

    void openSearchLive();

    return () => { cancelled = true; };
  }, [searchLiveTarget, acceptedAudioGuestRoom, pushLiveTarget]);

  // LIVEXA_PUSH_LIVE_TARGET_V1
  const consumedPushLiveRef = useRef<string | null>(null);

  React.useEffect(() => {

    const target = pushLiveTarget;

    if (!target || acceptedAudioGuestRoom) return;

    if (consumedPushLiveRef.current === target.eventId) {
      return;
    }

    let cancelled = false;

    const openVerifiedLive = async () => {

      try {

        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          authError ||
          auth.user?.id !== target.recipientId
        ) return;

        const hosts =
          await getActiveLiveHosts(target.roomName);

        const host = hosts.find(item =>
          item.roomId === target.roomId &&
          item.roomName === target.roomName &&
          item.hostId === target.hostId
        );

        const connectedIds =
          await getConnectedLiveHostIds();

        if (cancelled) return;

        if (!host || !connectedIds.has(target.hostId)) {

          Alert.alert(
            'LIVE unavailable',
            'This LIVE is no longer available.'
          );

          return;
        }

        const { data: latestRoom, error: roomError } =
          await supabase
            .from('live_rooms')
            .select('id')
            .eq('id', target.roomId)
            .eq('room_name', target.roomName)
            .eq('host_id', target.hostId)
            .eq('status', 'active')
            .is('ended_at', null)
            .maybeSingle();

        const { data: latestAuth } =
          await supabase.auth.getUser();

        if (
          cancelled ||
          latestAuth.user?.id !== target.recipientId
        ) return;

        if (roomError || !latestRoom) {

          Alert.alert(
            'LIVE unavailable',
            'This LIVE is no longer available.'
          );

          return;
        }

        consumedPushLiveRef.current = target.eventId;

        selectViewerHost(host);

      } catch {

        if (!cancelled) {
          Alert.alert(
            'LIVE unavailable',
            'Unable to verify this LIVE.'
          );
        }

      } finally {

        if (!cancelled) {
          onPushLiveConsumed?.(target.eventId);
        }

      }
    };

    void openVerifiedLive();

    return () => {
      cancelled = true;
    };

  }, [
    pushLiveTarget,
    acceptedAudioGuestRoom,
    onPushLiveConsumed,
  ]);

  // LUS01: presentation polling never owns the media connection.
  const [viewerCoHostSession, setViewerCoHostSession] =
    useState<Awaited<ReturnType<typeof getViewerCoHostSession>>>(null);
  const [viewerPKState, setViewerPKState] = useState<ViewerPKResultState | null>(null);
  const [viewerResultMatch, setViewerResultMatch] = useState<string | null>(null);
  useEffect(() => {
    if (viewerPKState?.status !== 'ended') {
      setViewerResultMatch(null);
      return;
    }
    setViewerResultMatch(viewerPKState.matchId);
    const timer = setTimeout(() => setViewerResultMatch(null), 3000);
    return () => clearTimeout(timer);
  }, [viewerPKState?.matchId, viewerPKState?.status]);
  const viewerResultVisible = viewerPKState?.status === 'ended' &&
    viewerResultMatch === viewerPKState.matchId;

  const viewerPKRefreshRef = useRef<(() => void) | null>(null);
  const viewerOriginKey = JSON.stringify([viewerAccountId, viewerEntryGeneration,
    selectedLiveHost?.roomId, selectedLiveHost?.roomName, selectedLiveHost?.hostId,
    acceptedAudioGuestRoom === selectedLiveHost?.roomName ? 'guest' : 'viewer']);
  const [viewerTopology, setViewerTopology] = useState<{
    key: string; stream: string; match: string | null;
  } | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    let last = '', consecutive = 0;
    const hostId = selectedLiveHost?.hostId;
    const origin = selectedLiveHost?.roomName;
    setViewerCoHostSession(previous => hostId && previous &&
      [previous.hostId, previous.opponentId].includes(hostId) ? previous : null);
    setViewerPKState(previous => hostId && previous &&
      [previous.hostId, previous.opponentId].includes(hostId) ? previous : null);
    setViewerTopology(null);
    if (!hostId || !origin || acceptedAudioGuestRoom === origin) return;
    const refresh = async () => {
      if (cancelled) return;
      try {
        const session = await getViewerCoHostSession(hostId);
        if (cancelled) return;
        if (session && ![session.hostId, session.opponentId].includes(hostId)) {
          throw new Error('Co-host participant mismatch');
        }
        const result = session ? await getViewerPKState(hostId, true) : null;
        if (cancelled) return;
        const pk = session && result && result.roomName === session.roomName &&
          ((result.hostId === session.hostId && result.opponentId === session.opponentId) ||
           (result.hostId === session.opponentId && result.opponentId === session.hostId)) ? result : null;
        const stream = session?.roomName ?? origin;
        const match = pk?.status === 'active' ? pk.matchId : null;
        const fact = JSON.stringify([stream, match]);
        consecutive = fact === last ? consecutive + 1 : 1;
        last = fact;
        // Scores update normally; absent/transient topology requires two reads.
        if (session || consecutive >= 2) setViewerCoHostSession(previous =>
          previous?.roomName === session?.roomName && previous?.hostId === session?.hostId &&
          previous?.opponentId === session?.opponentId ? previous : session);
        if (pk || consecutive >= 2) {
          setViewerPKState(previous =>
            pk?.status === 'ended' && previous?.matchId !== pk.matchId ? null : pk);
        }
        if (consecutive >= 2) setViewerTopology(previous =>
          previous?.key === viewerOriginKey && previous.stream === stream && previous.match === match
            ? previous : { key: viewerOriginKey, stream, match });
      } catch (error) {
        consecutive = 0;
        last = '';
        if (!cancelled) console.warn('[LIVE topology] Verification failed:', String(error));
      }
    };
    const scheduler = createRTG01Refresh(refresh, 750);
    viewerPKRefreshRef.current = scheduler.request;
    scheduler.request();
    const timer = setInterval(scheduler.request, 2500);
    return () => {
      cancelled = true; scheduler.stop(); clearInterval(timer);
      if (viewerPKRefreshRef.current === scheduler.request) viewerPKRefreshRef.current = null;
    };
  }, [viewerOriginKey]);
  React.useEffect(() => {
    const matchId = viewerPKState?.matchId;
    if (!matchId || !viewerPKState || !selectedLiveHost ||
        ![viewerPKState.hostId, viewerPKState.opponentId].includes(selectedLiveHost.hostId)) return;
    const channel = supabase.channel('rtg01-viewer-' + matchId + '-' + Math.random())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pk_matches', filter: 'id=eq.' + matchId },
        () => viewerPKRefreshRef.current?.())
      .subscribe(status => { if (status === 'SUBSCRIBED') viewerPKRefreshRef.current?.(); });
    return () => { void supabase.removeChannel(channel); };
  }, [viewerOriginKey, viewerPKState?.matchId]);
  const [viewerPKRoute, setViewerPKRoute] = useState<{
    originRoomName: string;
    streamRoomName: string;
    originHostId?: string;
    matchId?: string | null;
    routeKey: string;
  } | null>(null);
  // Explicit host switches still exchange the signed origin-specific token.
  // Poll scores and harmless re-reads must not unmount the media room.
  const viewerRouteMatchId = viewerPKState?.status === 'active' &&
    selectedLiveHost && [viewerPKState.hostId, viewerPKState.opponentId].includes(selectedLiveHost.hostId)
    ? viewerPKState.matchId : null;
  const [viewerTransportRevision, setViewerTransportRevision] = useState(0);
  const viewerRouteKey = JSON.stringify([viewerOriginKey, viewerTransportRevision]);
  const viewerRouteKeyRef = useRef(viewerRouteKey);
  viewerRouteKeyRef.current = viewerRouteKey;
  const lastTopologyAttempt = useRef('');
  React.useEffect(() => {
    if (!viewerPKRoute || viewerPKRoute.routeKey !== viewerRouteKey ||
        !viewerTopology || viewerTopology.key !== viewerOriginKey) return;
    if (viewerPKRoute.streamRoomName === viewerTopology.stream &&
        (viewerPKRoute.matchId ?? null) === viewerTopology.match) {
      lastTopologyAttempt.current = '';
      return;
    }
    const signature = JSON.stringify(viewerTopology);
    if (lastTopologyAttempt.current === signature) return;
    lastTopologyAttempt.current = signature;
    setViewerTransportRevision(n => n + 1);
  }, [viewerTopology, viewerPKRoute, viewerRouteKey, viewerOriginKey]);
  React.useEffect(() => { setViewerPKRoute(null); }, [viewerRouteKey]);
  // CLIVE02: a queued send carries its original account, host, recipient,
  // origin room and transport generation. It may never retarget after a switch.
  const giftScopeSignature = JSON.stringify([viewerRouteKey, viewerAccountId,
    selectedLiveHost?.hostId, selectedLiveHost?.mode, viewerGuestGiftRecipient?.userId]);
  const giftScopeEpochRef = useRef({ signature: giftScopeSignature, epoch: 0 });
  if (giftScopeEpochRef.current.signature !== giftScopeSignature) {
    giftScopeEpochRef.current = { signature: giftScopeSignature, epoch: giftScopeEpochRef.current.epoch + 1 };
  }
  const viewerGiftScope: ViewerGiftScope | null = selectedLiveHost && viewerAccountId ? {
    epoch: giftScopeEpochRef.current.epoch,
    accountId: viewerAccountId,
    hostId: selectedLiveHost.hostId,
    recipientId: selectedLiveHost.mode === 'multiGuest' && viewerGuestGiftRecipient
      ? viewerGuestGiftRecipient.userId : selectedLiveHost.hostId,
    roomName: selectedLiveHost.roomName,
    mode: selectedLiveHost.mode === 'multiGuest' ? 'multiGuest' : 'solo',
    routeKey: viewerRouteKey,
  } : null;
  const viewerGiftScopeRef = useRef<ViewerGiftScope | null>(viewerGiftScope);
  viewerGiftScopeRef.current = viewerGiftScope;
  React.useEffect(() => {
    if (!giftRealtimeEnabled || !viewerGiftScope) return;
    const {roomName,accountId}=viewerGiftScope;
    const warm=()=>{void warmGiftRealtime(roomName,accountId).catch(()=>{});};
    warm();
    const timer=setInterval(warm,20000);
    return ()=>{clearInterval(timer);closeGiftRealtime();};
  }, [viewerGiftScope?.roomName,viewerGiftScope?.accountId]);
  const viewerGiftConnectedRouteRef = useRef<string | null>(null);
  const viewerGiftPendingNoticeRef = useRef(0);
  const rtgPendingPKDeliveryRef = useRef(0);
  const getReadyViewerGiftChannel = (expected: ViewerGiftScope | null) =>
    requireViewerGiftChannel(expected, viewerGiftScopeRef.current,
      viewerGiftConnectedRouteRef.current, viewerGiftChannelRef.current);
  // PU06B: only the verified connected viewer's origin side.
  const gloveScope: GloveScope | null =
    selectedLiveHost && selectedLiveHost.mode !== 'multiGuest' && !acceptedAudioGuestRoom &&
    viewerCoHostSession && viewerPKState?.status === 'active' &&
    viewerPKRoute?.originRoomName === selectedLiveHost.roomName &&
    viewerPKRoute.routeKey === viewerRouteKey &&
    viewerPKRoute.originHostId === selectedLiveHost.hostId && viewerPKRoute.matchId === viewerPKState.matchId &&
    viewerPKRoute.streamRoomName === viewerPKState.roomName &&
    viewerPKState.roomName === viewerCoHostSession.roomName &&
    ((viewerPKState.hostId === viewerCoHostSession.hostId && viewerPKState.opponentId === viewerCoHostSession.opponentId) ||
     (viewerPKState.hostId === viewerCoHostSession.opponentId && viewerPKState.opponentId === viewerCoHostSession.hostId)) &&
    [viewerPKState.hostId,viewerPKState.opponentId].includes(selectedLiveHost.hostId)
      ? { matchId:viewerPKState.matchId, originRoomName:viewerPKRoute.originRoomName,
          streamRoomName:viewerPKRoute.streamRoomName, creatorId:selectedLiveHost.hostId } : null;
  const glove = usePU06Glove(gloveScope);
  const mist = usePKMist(gloveScope);
  const timeLock = useRef(false);
  const [timeBusy,setTimeBusy] = useState(false);
  const [boostSelection,setBoostSelection]=useState<GloveSelection|null>(null);
  React.useEffect(()=>{if(!viewerGiftStudioVisible)setBoostSelection(null);},[viewerGiftStudioVisible]);
  const openBoostStudio=(selection:GloveSelection)=>{
    if(viewerGiftStudioVisible||viewerGalleryPaymentRecoveryPending)return;
    setViewerGuestGiftRecipient(null);
    setViewerGalleryGiftSelection(null);
    setBoostSelection(selection);
    setViewerGiftStudioVisible(true);
  };
  const viewerLastTapRef = useRef(0);
  const viewerLastAwardRef = useRef(0);
  React.useEffect(() => {
    viewerLastTapRef.current = 0;
    viewerLastAwardRef.current = 0;
  }, [viewerLikeScope, selectedLiveHost?.roomName, viewerPKRoute?.streamRoomName]);

  const handleViewerVideoTap = () => {
    const now = Date.now();
    const previousTap = viewerLastTapRef.current;
    viewerLastTapRef.current = now;

    // Two taps within 320ms qualify as one Double Tap.
    if (now - previousTap > 320) return;

    viewerLastTapRef.current = 0;

    // Avoid repeated scoring requests from accidental rapid taps.
    if (now - viewerLastAwardRef.current < 600) return;

    const account = viewerAccountRef.current;
    const roomId = selectedLiveHost?.roomId;
    const hostId = selectedLiveHost?.hostId;
    if (!account || !roomId || !hostId || account === hostId ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomId)) return;
    viewerLastAwardRef.current = now;
    const scope = viewerLikeScope;
    // One in-flight ordinary like per viewer room; no optimistic counter or self-like.
    if (viewerLikePending.current !== scope) {
      viewerLikePending.current = scope;
      void (async () => {
        try {
          const { data, error } = await supabase.rpc('send_live_like', { p_room_id: roomId });
          if (error || data == null || viewerLikeScopeRef.current !== scope || viewerAccountRef.current !== account) return;
          const count = Number(data);
          if (Number.isSafeInteger(count) && count >= 0) {
            setViewerLikeReading(previous => ({ scope, count: Math.max(previous?.scope === scope ? previous.count : 0, count) }));
            if (!viewerCoHostSession || selectedLiveHost?.mode === 'multiGuest') setViewerHeart({ scope, id: now });
          }
        } catch { /* No fake likes when offline or denied. */ }
        finally { if (viewerLikePending.current === scope) viewerLikePending.current = null; }
      })();
    }

    // Preserve the existing PK award service and its verified origin/match scope.
    const originalRoomName = selectedLiveHost?.roomName;
    if (!originalRoomName ||
        viewerPKRoute?.originRoomName !== originalRoomName ||
        viewerPKRoute.routeKey !== viewerRouteKey ||
        viewerPKRoute.originHostId !== hostId ||
        !viewerRouteMatchId || viewerPKRoute.matchId !== viewerRouteMatchId ||
        !viewerPKRoute.streamRoomName) return;
    void sendVerifiedPKDoubleTap(
      viewerPKRoute.streamRoomName,
      require('expo-crypto').randomUUID()
    ).catch(error => {
      console.log('[ViewerPKTap] No verified PK award:', String(error));
    });
  };

  const [activeHosts, setActiveHosts] = useState<ActiveLiveHost[]>([]);
  const [loadingHosts, setLoadingHosts] = useState(false);
  const [hostsError, setHostsError] = useState('');

  // LIVEXA_DISCOVERY_COVER_RENEWAL_V1
  const discoveryRefreshBusyRef = useRef(false);

  const refreshHosts = async (silent = false) => {
    if (discoveryRefreshBusyRef.current) return;
    discoveryRefreshBusyRef.current = true;

    if (!silent) {
      setLoadingHosts(true);
      setHostsError('');
    }

    try {
      const connectedHostIds = await getConnectedLiveHostIds();

      const hosts = await getActiveLiveHosts(
        undefined,
        true,
        connectedHostIds
      );
      const seenHostIds = new Set<string>();
      const verifiedHosts = hosts.filter(host => {
        if (host.hostId === viewerAccountRef.current || !connectedHostIds.has(host.hostId)) return false;
        if (seenHostIds.has(host.hostId)) return false;
        seenHostIds.add(host.hostId);
        return true;
      });
      setActiveHosts(verifiedHosts);
      setHostsError('');
    } catch (error: any) {
      if (!silent) {
        setHostsError(error?.message ?? 'Unable to load LIVE hosts');
      } else {
        console.warn('[LiveDiscovery] Silent refresh unavailable');

        // Failed presence verification is not proof that old LIVE cards are active.
        setActiveHosts([]);
      }
    } finally {
      discoveryRefreshBusyRef.current = false;

      if (!silent) {
        setLoadingHosts(false);
      }
    }
  };

  // LIVE_DISCOVERY_RETURN_REFRESH_V1
  useEffect(() => {
    if (selectedLiveHost !== null || onIntegratedLiveExit || searchLiveTarget || pushLiveTarget) return;

    void refreshHosts();

    const timer = setInterval(() => {
      if (LivexaMediaAppState.currentState === 'active') {
        void refreshHosts(true);
      }
    }, 120000);

    const appStateSubscription =
      LivexaMediaAppState.addEventListener(
        'change',
        nextState => {
          if (nextState === 'active') {
            void refreshHosts(true);
          }
        }
      );

    return () => {
      clearInterval(timer);
      appStateSubscription.remove();
    };
  }, [selectedLiveHost, !!onIntegratedLiveExit, searchLiveTarget, pushLiveTarget]);

  return (
    <View style={{ flex: 1, backgroundColor: '#05080B' }}>
      {(onIntegratedLiveExit || searchLiveTarget || pushLiveTarget) ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color="#19F45B" />
          <Text style={{ color: '#FFFFFF', marginTop: 12 }}>Connecting LIVE...</Text>
          {onIntegratedLiveExit ? <Pressable onPress={closeSelectedLiveViewer} style={{ padding: 16 }}>
            <Text style={{ color: '#FFFFFF' }}>Cancel</Text>
          </Pressable> : null}
        </View>
      ) : (<>
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 5,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View>
          <Text style={{ color: '#FFFFFF', fontSize: 19, fontWeight: '800' }}>
            LIVE
          </Text>
          <Text style={{ color: '#71808B', fontSize: 13, marginTop: 5 }}>
            Watch creators live right now
          </Text>
        </View>

        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: '#101820',
            borderWidth: 1,
            borderColor: '#263640',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="radio-outline" size={22} color="#19F45B" />
        </View>
      </View>

      <View style={{ flexDirection: "row", paddingHorizontal: 16, paddingVertical: 6, gap: 8 }}>
        {['All', 'Following', 'Nearby'].map((item) => (
          <Pressable
            key={item}
            onPress={() => setFilter(item)}
            style={{
              height: 31,
              paddingHorizontal: 12,
              borderRadius: 20,
              backgroundColor: filter === item ? '#19F45B' : '#101820',
              borderWidth: 1,
              borderColor: filter === item ? '#19F45B' : '#263640',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                color: filter === item ? '#03070B' : '#AAB2BC',
                fontSize: 13,
                fontWeight: '700',
              }}
            >
              {item}
            </Text>
          </Pressable>
        ))}
</View>

            <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
      >
        <Pressable
          onPress={() => { void refreshHosts(); }}
          style={{ alignSelf: 'flex-end', marginBottom: 14, flexDirection: 'row', alignItems: 'center' }}
        >
          <Ionicons name="refresh" size={18} color="#19F45B" />
          <Text style={{ color: '#19F45B', marginLeft: 6, fontSize: 12 }}>Refresh</Text>
        </Pressable>

        {loadingHosts ? (
          <ActivityIndicator color="#19F45B" size="large" style={{ marginTop: 65 }} />
        ) : hostsError ? (
          <Text style={{ color: '#FF718C', textAlign: 'center', marginTop: 55 }}>
            {hostsError}
          </Text>
        ) : activeHosts.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 90 }}>
            <Ionicons name="radio-outline" size={48} color="#71808B" />
            <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 14 }}>
              No LIVE creators right now
            </Text>
          </View>
        ) : (
          activeHosts.map(host => (
  <Pressable
    key={host.roomName}
    onPress={() => selectViewerHost(host)}
    accessibilityRole="button"
    accessibilityLabel={`Watch ${host.displayName || host.username} LIVE`}
    style={{
      width: '100%',
      height: 390,
      marginBottom: 18,
      borderRadius: 22,
      overflow: 'hidden',
      backgroundColor: '#10101A',
      borderWidth: 1,
      borderColor: '#322547',
    }}
  >
    {(host.liveCoverUrl || host.avatarUrl) ? (
      <Image
        source={{
          uri: host.liveCoverUrl || host.avatarUrl || undefined
        }}
        onError={() => {
          if (!host.liveCoverUrl) return;

          setActiveHosts(previous =>
            previous.map(item =>
              item.roomId === host.roomId &&
              item.liveCoverUrl === host.liveCoverUrl
                ? { ...item, liveCoverUrl: null }
                : item
            )
          );
        }}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
    ) : (
      <View style={{
        ...StyleSheet.absoluteFill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#171124',
      }}>
        <Ionicons name="videocam-outline" size={52} color="#645477" />
      </View>
    )}

    {!host.liveCoverUrl &&
      selectedLiveHost === null &&
      activeHosts[0]?.roomName === host.roomName && (
        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        >
          <LiveDiscoveryVideoPreview
            roomName={host.roomName}
            hostId={host.hostId}
          />
        </View>
      )}
    <View style={{
      position: 'absolute',
      top: 15,
      left: 15,
      backgroundColor: '#19F45B',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 9,
    }}>
      <Text style={{ color: '#031008', fontWeight: '900', fontSize: 12 }}>
        LIVE
      </Text>
    </View>

    <View style={{
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      padding: 18,
      paddingTop: 26,
      backgroundColor: 'rgba(8,5,18,0.86)',
    }}>
      {!!host.liveTopic && (
        <View style={{
          alignSelf: 'flex-start',
          borderRadius: 12,
          backgroundColor: 'rgba(25,244,91,0.14)',
          paddingHorizontal: 9,
          paddingVertical: 4,
          marginBottom: 7,
        }}>
          <Text style={{
            color: '#19F45B',
            fontSize: 11,
            fontWeight: '700',
          }}>
            {host.liveTopic}
          </Text>
        </View>
      )}

      {!!host.liveTitle && (
        <Text
          numberOfLines={2}
          style={{
            color: '#FFFFFF',
            fontSize: 21,
            fontWeight: '900',
            marginBottom: 6,
          }}
        >
          {host.liveTitle}
        </Text>
      )}

      <Text style={{ color: '#FFFFFF', fontSize: host.liveTitle ? 15 : 19, fontWeight: '900' }}>
        {host.displayName || 'Live Creator'}
      </Text>
      <Text style={{ color: '#D0C5DE', fontSize: 13, marginTop: 5 }}>
        @{host.username}
      </Text>
      <Text style={{ color: '#19F45B', fontSize: 12, marginTop: 9, fontWeight: '700' }}>
        Watch LIVE
      </Text>
    </View>
  </Pressable>
))
        )}
      </ScrollView>

      </>)}
      {/* LIVE_SOCIAL_PREMIUM_VIEWER_V1 */}
      <Modal
        visible={selectedLiveHost !== null}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeSelectedLiveViewer}
      >
        <UniversalGiftOverlayProvider>
    <LivexaGiftBannerProvider scope={'viewer:' + (selectedLiveHost?.roomName ?? '')}>
        <View style={{ flex: 1, backgroundColor: '#05050B' }}>
          {selectedLiveHost && selectedLiveHost.hostId !== viewerAccountId && viewerAccountId && (
            <>
              <View style={StyleSheet.absoluteFill} pointerEvents={selectedLiveHost.mode === 'multiGuest' || !!viewerCoHostSession ? 'box-none' : 'none'}>
                 <PKLiveKitRoom
                  key={viewerRouteKey}
                  roomName={selectedLiveHost.roomName}
                  launchTicket={viewerLaunchRef.current ?? undefined}
                  joiningPlaceholder={selectedLiveHost.avatarUrl ? (
                    <Image source={{ uri: selectedLiveHost.avatarUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  ) : undefined}
                  viewerRequest={acceptedAudioGuestRoom === selectedLiveHost.roomName ? undefined : {
                    hostId: selectedLiveHost.hostId,
                  }}
                    onLocalParticipant={(participant) => {
                      setAudioGuestParticipant(participant);
                      setAudioGuestMicEnabled(
                        participant?.isMicrophoneEnabled ?? false
                      );
                    }}
                  onConnectedRoomName={(name, connection, resumed) => {
                    if (viewerRouteKeyRef.current !== viewerRouteKey) return;
                    const isGuest = acceptedAudioGuestRoom === selectedLiveHost.roomName;
                    if (!isGuest && (connection.role !== 'viewer' ||
                      connection.originRoomName !== selectedLiveHost.roomName ||
                      connection.originHostId !== selectedLiveHost.hostId)) {
                      viewerGiftConnectedRouteRef.current = null;
                      setViewerPKRoute(null);
                      return;
                    }
                    // Keep gifts blocked if confirmed topology already changed while the SDK was recovering.
                    const resumeRouteChanged = resumed && viewerTopology?.key === viewerOriginKey &&
                      (viewerTopology.stream !== name || viewerTopology.match !== (connection.matchId ?? null));
                    viewerGiftConnectedRouteRef.current = resumeRouteChanged ? null : viewerRouteKey;
                    setViewerPKRoute({
                      originRoomName: connection.originRoomName ?? selectedLiveHost.roomName,
                      originHostId: connection.originHostId,
                      matchId: connection.matchId,
                      routeKey: viewerRouteKey,
                      streamRoomName: name,
                    });
                    // SDK resume: restore the exact verified route, not another join announcement.
                    if (resumed) return;
                    console.log('[SoloViewer] Connected callback fired:', name);
                    void Promise.resolve(supabase.rpc('record_live_viewer_join', {
                      p_room_name: selectedLiveHost.roomName,
                    })).then(async ({ data, error }) => {
                      if (error) {
                        console.warn('[SoloViewer] Join tracking failed:', error.message);
                      } else if (data !== true) {
                        console.warn('[SoloViewer] Join was not recorded:', selectedLiveHost.roomName);
                      } else {
                        console.log('[SoloViewer] Join recorded successfully:', selectedLiveHost.roomName);

                        const joinRoomName = selectedLiveHost.roomName;

                        if (viewerJoinAnnouncementRef.current !== joinRoomName) {
                          viewerJoinAnnouncementRef.current = joinRoomName;

                          void (async () => {
                            try {
                              const { data: authData, error: authError } =
                                await supabase.auth.getUser();

                              if (authError || !authData.user) {
                                throw new Error('Viewer authentication unavailable.');
                              }

                              const user = authData.user;

                              const { data: profile, error: profileError } = await supabase
                                .from('profiles')
                                .select('username, display_name, avatar_url')
                                .eq('id', user.id)
                                .maybeSingle();

                              if (profileError || !profile) {
                                throw new Error('Viewer profile unavailable.');
                              }

                              const { data: wallet, error: walletError } = await supabase
                                .from('gift_wallets')
                                .select('lifetime_spent_gift_coins')
                                .eq('user_id', user.id)
                                .maybeSingle();

                              if (walletError) {
                                throw new Error('Gifter Level unavailable.');
                              }

                              const gifterLevel = getGifterLevel(
                                Number(wallet?.lifetime_spent_gift_coins ?? 0)
                              ).level;

                              const channel = viewerCommentsChannelRef.current;

                              if (!channel) {
                                throw new Error('LIVE comments channel unavailable.');
                              }

                              await channel.sendViewerJoin({
                                id: require('expo-crypto').randomUUID(),
                                text: 'joined the LIVE',
                                username: profile.username,
                                displayName: profile.display_name,
                                avatarUrl: profile.avatar_url,
                                gifterLevel,
                              });

                              console.log('[SoloViewer] Join notification sent.');

                              // Register premium entrance using verified backend level.
                              const { data: entranceId, error: entranceError } =
                                await supabase.rpc('register_solo_premium_entrance', {
                                  p_room_name: joinRoomName,
                                });

                              if (entranceError) {
                                console.warn(
                                  '[PremiumEntrance] Registration failed:',
                                  entranceError.message
                                );
                              } else if (
                                typeof entranceId === 'string' &&
                                entranceId.length > 0
                              ) {
                                await channel.sendPremiumEntrance(entranceId);
                                console.log('[PremiumEntrance] Event broadcast.');
                              }
                            } catch (joinError) {
                              if (viewerJoinAnnouncementRef.current === joinRoomName) {
                                viewerJoinAnnouncementRef.current = null;
                              }

                              console.warn(
                                '[SoloViewer] Join announcement failed:',
                                joinError
                              );
                            }
                          })();
                        }
                      }
                    }).catch(error => {
                      console.warn('[SoloViewer] Join tracking error:', error);
                    });

                  }}
                  onConnectionLost={() => {
                    if (viewerRouteKeyRef.current === viewerRouteKey) {
                      viewerGiftConnectedRouteRef.current = null;
                      setViewerPKRoute(null);
                    }
                  }}
                >
                  {selectedLiveHost.mode === 'multiGuest' ? (
  <MultiGuestViewerStage
    onPrimaryVideoTap={handleViewerVideoTap}
    hostId={selectedLiveHost.hostId}
    avatarUrl={selectedLiveHost.avatarUrl}
    guests={viewerAudioGuestSeats}
    onOpenGuestProfile={(userId) => {
      if (userId) setViewerProfileUserId(userId);
    }}
    recipientGift={viewerRecipientGiftIcon}

    onSelectGiftGuest={(guest) => { /* MULTIGUEST_VIEWER_GIFT_OPEN_V1 */
      const stillSeated = viewerAudioGuestSeats.some(
        seat => seat.userId === guest.userId &&
          seat.seatNumber === guest.seatNumber
      );

      if (!stillSeated) {
        Alert.alert('Gift Box', 'Guest is no longer seated.');
        return;
      }

      if (matchesLiveAccount(audioGuestParticipant?.identity, guest.userId)) {
        Alert.alert('Gift Box', 'You cannot gift yourself.');
        return;
      }

      setViewerGuestGiftRecipient({
        userId: guest.userId,
        name: guest.displayName?.trim() ||
          guest.username || 'Guest',
      });

      setBoostSelection(null);
      setViewerGiftStudioVisible(true);
    }}
    localGuestUserId={(acceptedAudioGuestRoom === selectedLiveHost.roomName) ? resolveLiveAccountId(audioGuestParticipant?.identity) : null}
    onToggleOwnMic={handleAudioGuestMicToggle}
    onLeaveOwnSeat={handleLeaveAudioGuestSeat}
    ownMicBusy={audioGuestMicBusy}
  />
) : (
  viewerCoHostSession &&
  acceptedAudioGuestRoom !== selectedLiveHost.roomName ? (

    <View style={{ flex: 1 }}>
    <CoHostVideoStage
      hostId={selectedLiveHost.hostId}
      pkLayout={viewerPKState?.roomName === viewerCoHostSession.roomName && (viewerPKState?.status === 'active' || viewerResultVisible)}
      forceHostLeft
      primaryHostId={selectedLiveHost.hostId}
      primaryTapScope={selectedLiveHost.roomName}
      onPrimaryVideoTap={handleViewerVideoTap}
      giftBadgeHostId={viewerPKState?.status === 'active' ? (
        viewerCoHostSession.hostId === selectedLiveHost.hostId
          ? viewerCoHostSession.opponentId : viewerCoHostSession.hostId
      ) : null}
      giftBadgeExcludeRoomName={selectedLiveHost.roomName}
      opponentId={
        viewerCoHostSession.hostId === selectedLiveHost.hostId
          ? viewerCoHostSession.opponentId
          : viewerCoHostSession.hostId
      }
      onOpenHostProfile={(userId) => {
        if (userId === selectedLiveHost.hostId) return;
        viewerLastTapRef.current = 0;
        setViewerProfileUserId(userId);
      }}
    />
      {viewerPKState?.roomName === viewerCoHostSession.roomName &&
       (viewerPKState.status === 'active' || viewerResultVisible) && (
        <React.Fragment>

        {viewerPKState.status === 'active' && gloveScope && <PU06GloveHeader key={gloveScope.matchId+'|'+gloveScope.creatorId} glove={glove} onOpen={openBoostStudio} studioOpen={viewerGiftStudioVisible}/>}
</React.Fragment>
      )}
      {/* PU04: current origin side, never the opposite camera tile. */}
      {viewerPKState?.roomName === viewerCoHostSession.roomName &&
        (viewerPKState.status === 'active' || viewerPKState.status === 'ended') && (
          <LivexaPKPowerupCelebration
            key={'pu04-' + viewerPKState.matchId + '-' + selectedLiveHost.hostId}
            matchId={viewerPKState.matchId}
            status={viewerPKState.status}
            sideId={selectedLiveHost.hostId}
            hostId={viewerPKState.hostId}
            opponentId={viewerPKState.opponentId}
            hostScore={viewerPKState.hostScore}
            opponentScore={viewerPKState.opponentScore}
            resultReady={viewerPKState.status === 'ended'}
            isHost={false}
          />
      )}
      {viewerPKState?.roomName === viewerCoHostSession.roomName &&
       viewerResultVisible && (
        <LivexaPKMVPResult
          key={viewerPKState.matchId}
          leftScore={viewerPKState.hostId === selectedLiveHost.hostId ? viewerPKState.hostScore : viewerPKState.opponentScore}
          rightScore={viewerPKState.hostId === selectedLiveHost.hostId ? viewerPKState.opponentScore : viewerPKState.hostScore}
          left={viewerPKState.hostId === selectedLiveHost.hostId ? viewerPKState.hostTop3 : viewerPKState.opponentTop3}
          right={viewerPKState.hostId === selectedLiveHost.hostId ? viewerPKState.opponentTop3 : viewerPKState.hostTop3}
          onProfile={setViewerProfileUserId}
        />
      )}
    </View>
  ) : (
    <LiveViewerVideoStage
      hostId={selectedLiveHost.hostId}
      avatarUrl={selectedLiveHost.avatarUrl}
    />
  )
)}
                  <SoloLiveGiftReceiver
                    roomName={selectedLiveHost.roomName}
                    roomMode={selectedLiveHost.mode === 'multiGuest' ? 'multiGuest' : 'solo'}
                    onGiftComment={gift => {
                       if (selectedLiveHost.mode === 'multiGuest' && gift.giftId !== 'rose') {
                         setViewerRecipientGiftIcon(gift);
                       }
                      appendViewerGiftComment(gift);
                      if (viewerPKState?.status === 'active') viewerPKRefreshRef.current?.();
                    }}
                    badgeImages={GIFTER_BADGE_IMAGES}
                    onChannel={(channel) => {
                      if (viewerRouteKeyRef.current !== viewerRouteKey) return;
                      viewerGiftChannelRef.current = channel ? { routeKey: viewerRouteKey, channel } : null;
                    }}
                  />
<SoloPremiumEntrance
  placement={selectedLiveHost.mode === 'multiGuest' ? 'multiGuest' : 'solo'}
        event={activePremiumEntrance}
  onComplete={id => {
    setPremiumEntranceQueue(previous =>
      previous.filter(item => item.id !== id)
    );
    setActivePremiumEntrance(current =>
      current?.id === id ? null : current
    );
  }}
/>

                  <LivexaLiveWatchTracker
                    roomName={selectedLiveHost.roomName}
                    hostId={selectedLiveHost.hostId}
                  />

</PKLiveKitRoom>
              </View>

              {viewerCoHostSession &&
                acceptedAudioGuestRoom !== selectedLiveHost.roomName &&
                selectedLiveHost.mode !== 'multiGuest' &&
                viewerPKState?.roomName === viewerCoHostSession.roomName &&
                (viewerPKState.status === 'active' || viewerResultVisible) && (
                  <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
                    <ViewerPKPresentation
          pk={viewerPKState as ViewerPKState}
          primaryHostId={selectedLiveHost.hostId}
          ended={viewerResultVisible}
          mistSeconds={mist.seconds}
        />
                  </View>
              )}

              <Pressable
                style={StyleSheet.absoluteFill}
                pointerEvents={selectedLiveHost.mode === 'multiGuest' || !!viewerCoHostSession ? 'none' : 'auto'}
                onPress={handleViewerVideoTap}
              />

              <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
<LivexaLiveGoalHeader
                roomName={selectedLiveHost.roomName}
                isHost={false}
              />
</View>

              {/* MULTIGUEST_VIEWER_SHARED_HEADER_V1 */}
{selectedLiveHost.mode === 'multiGuest' ? (
  <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
<SharedLiveHeader
    displayName={selectedLiveHost.displayName}
    avatarUrl={selectedLiveHost.avatarUrl}
    onProfilePress={() => setViewerProfileUserId(selectedLiveHost.hostId)}
    watchingCount={null}
    audienceOrigin={selectedLiveHost.roomName}
    audienceStream={viewerPKRoute && viewerPKRoute.originRoomName === selectedLiveHost.roomName ? viewerPKRoute.streamRoomName : selectedLiveHost.roomName}
    likes={viewerLiveLikes}
    isHost={false}
    onClose={closeSelectedLiveViewer}
  />
</View>
) : (
<View style={{
                position: 'absolute',
                top: 32,
                left: 14,
                right: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                zIndex: 60,
              }}>
                <Pressable onPress={() => selectedLiveHost?.hostId && setViewerProfileUserId(selectedLiveHost.hostId)} accessibilityRole="button" accessibilityLabel="Open host LIVE profile" style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  flex: 1,
                  minWidth: 0,
                  marginRight: 7,
                }}>
                  <View style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: 'rgba(10,16,20,0.72)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}>
                    {selectedLiveHost.avatarUrl ? (
                      <Image
                        source={{ uri: selectedLiveHost.avatarUrl }}
                        style={{ width: 42, height: 42, borderRadius: 21 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons name="person" size={20} color="#FFFFFF" />
                    )}
                  </View>

                  <Text numberOfLines={1} style={{
                    color: '#FFFFFF',
                    fontSize: 14,
                    fontWeight: '900',
                    marginLeft: 8,
                    flexShrink: 1,
                  }}>
                    {selectedLiveHost.displayName || 'Live Creator'}
                  </Text>
                </Pressable>

                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                }}>
                  <View style={{
                    height: 32,
                    paddingHorizontal: 10,
                    borderRadius: 16,
                    backgroundColor: 'rgba(5,10,13,0.70)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.13)',
                    flexDirection: 'row',
                    alignItems: 'center',
                  }}>
                    <View style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: '#19F45B',
                      marginRight: 6,
                    }} />
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 9,
                      fontWeight: '900',
                    }}>
                      LIVE
                    </Text>
                  </View>

                  {WATCH_EARN_DIAGNOSTIC_ENABLED && <RewardedAdButton />}

                  <LiveAudienceControls
                    origin={selectedLiveHost.roomName}
                    stream={viewerPKRoute && viewerPKRoute.originRoomName === selectedLiveHost.roomName ? viewerPKRoute.streamRoomName : (viewerCoHostSession && acceptedAudioGuestRoom !== selectedLiveHost.roomName ? viewerCoHostSession.roomName : selectedLiveHost.roomName)}
                  />

                  <Pressable
                    onPress={closeSelectedLiveViewer}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: 'rgba(5,10,13,0.70)',
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.13)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="close" size={23} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>


)}
{selectedLiveHost.mode !== 'multiGuest' && viewerLiveLikes !== null && (
                <View style={{
                  position: 'absolute',
                  top: viewerCoHostSession && viewerPKState?.status === 'active' && viewerPKState.roomName === viewerCoHostSession.roomName ? 76 : 88,
                  left: 14,
                  zIndex: 60,
                  height: viewerCoHostSession && viewerPKState?.status === 'active' && viewerPKState.roomName === viewerCoHostSession.roomName ? 22 : 28,
                  paddingHorizontal: 9,
                  borderRadius: 14,
                  backgroundColor: 'rgba(5,10,13,0.72)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.14)',
                  flexDirection: 'row',
                  alignItems: 'center',
                }}>
                  <Ionicons name="heart" size={13} color="#FF3B62" />
                  <Text style={{
                    color: '#FFFFFF',
                    fontSize: 10,
                    fontWeight: '900',
                    marginLeft: 5,
                  }}>
                    {viewerLiveLikes.toLocaleString()}
                  </Text>
                </View>
              )}

{viewerHeart && viewerHeart.scope === viewerLikeScope && (
  <View pointerEvents="none" style={{position:'absolute',right:32,bottom:155,width:58,height:180,zIndex:24}}>
    <FloatingLiveReaction key={viewerHeart.id} emoji="❤️" onComplete={clearViewerHeart}/>
  </View>
)}
<LivexaGiftBoundaryView boundary="comments" style={{
                position: 'absolute', left: 14, right: 14, bottom: selectedLiveHost.mode === 'multiGuest' ? 108 : 125,
                // MULTIGUEST_VIEWER_COMMENTS_POSITION_V1
                ...(selectedLiveHost.mode === 'multiGuest' ? {
                  top: cinematicCameraEnd(width) + 8,
                  overflow: 'hidden' as const,
                  justifyContent: 'flex-end' as const,
                } : viewerCoHostSession && viewerPKState?.roomName === viewerCoHostSession.roomName && (viewerPKState?.status === 'active' || viewerResultVisible) ? {
                  top: pkCommentsTop(width),
                  overflow: 'hidden' as const,
                } : {}),
                zIndex: 20,
              }} pointerEvents="box-none">
                {/* MULTIGUEST_VIEWER_COMMENTS_SCROLL_V3 */}
                <ScrollView
                  style={{ flex: 1 }}
                  scrollEnabled={selectedLiveHost.mode === 'multiGuest'}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled
                  contentContainerStyle={{
                    flexGrow: 1,
                    justifyContent: 'flex-end',
                  }}
                >
                {viewerComments.length === 0 ? (
                  <Text style={{
                    color: 'rgba(255,255,255,0.75)',
                    fontSize: 12,
                    marginBottom: 8,
                  }}>
                    {`Welcome to ${selectedLiveHost.displayName || 'this'} LIVE`}
                  </Text>
                ) : (
                  viewerComments.slice(selectedLiveHost.mode === 'multiGuest' ? -50 : -5).map(comment => (
                    <View key={comment.id} style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      marginBottom: 10,
                      maxWidth: '100%',
                    }}>
                      <Pressable disabled={!comment.userId} onPress={(e) => { e.stopPropagation(); if (comment.userId) { setViewerCommentProfileId(comment.userId); } }} accessibilityRole="button" accessibilityLabel="Open commenter profile">
{comment.avatarUrl ? (
                        <Image
                          source={{ uri: comment.avatarUrl }}
                          style={{ width: 38, height: 38, borderRadius: 19, marginRight: 8 }}
                        />
                      ) : (
                        <View style={{
                          width: 38, height: 38, borderRadius: 19,
                          marginRight: 8, backgroundColor: 'rgba(255,255,255,0.10)',
                          alignItems: 'center', justifyContent: 'center',
                        }}>
                          <Ionicons name="person" size={17} color="#FFFFFF" />
                        </View>
                      )}
</Pressable>
                      <View style={{ flexShrink: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          {Number.isFinite(comment.gifterLevel) &&
                           Number(comment.gifterLevel) >= 1 &&
                           Number(comment.gifterLevel) <= 50 ? (
                            <Image
                              source={GIFTER_BADGE_IMAGES[Math.floor(Number(comment.gifterLevel)) - 1]}
                              style={{ width: 54, height: 24, marginRight: 5 }}
                              resizeMode="contain"
                            />
                          ) : null}
                          <Text onPress={comment.userId ? (e) => { e.stopPropagation(); if (comment.userId) { setViewerCommentProfileId(comment.userId); } } : undefined} accessibilityRole={comment.userId ? "button" : undefined} style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', flexShrink: 1 }}>
                            {comment.displayName || comment.username || 'Viewer'}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
  {comment.giftId ? (
    <GiftCommentThumbnail giftId={comment.giftId} />
  ) : null}
  <Text style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 21, fontWeight: '500', flexShrink: 1 }}>
    {comment.text}
  </Text>
</View>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
              </LivexaGiftBoundaryView>

{/* PK_VIEWER_RETURN_BUTTON_V1 */}
{previousPKLiveHost && selectedLiveHost &&
 previousPKLiveHost.hostId !== selectedLiveHost.hostId && (
  <Pressable
    onPress={async () => {
      try {
        const expectedRoute = viewerRouteKeyRef.current;
        const previous = await resolveEntryHost(previousPKLiveHost.roomName,
          previousPKLiveHost.hostId, previousPKLiveHost.roomId);

        if (viewerRouteKeyRef.current !== expectedRoute) return;
        if (!previous) {
          Alert.alert('LIVE unavailable', 'Unable to verify the previous host. Please try again.');
          return;
        }

        selectViewerHost(previous);
        setPreviousPKLiveHost(null);
      } catch (error) {
        Alert.alert('LIVE Error', String(error));
      }
    }}
    style={{
      position: 'absolute',
      left: 12,
      bottom: 85,
      zIndex: 50,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#12BBD0',
      borderRadius: 24,
      paddingHorizontal: 8,
      paddingVertical: 5,
    }}
    accessibilityRole="button"
    accessibilityLabel="Return to previous LIVE"
  >
    <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
    {previousPKLiveHost.avatarUrl ? (
      <Image
        source={{ uri: previousPKLiveHost.avatarUrl }}
        style={{
          width: 27,
          height: 27,
          borderRadius: 14,
          marginLeft: 5,
        }}
      />
    ) : (
      <Ionicons name="person-circle" size={27} color="#FFFFFF" />
    )}
  </Pressable>
)}
<LiveBottomControls
                 onSendComment={handleViewerSendComment}
                  viewerKeyboardMode={true}
                 onGift={() => {
                    // MULTIGUEST_VIEWER_BOTTOM_HOST_GIFT_V1
                    setViewerGuestGiftRecipient(null);
                    setBoostSelection(null);
                    setViewerGiftStudioVisible(true);
                  }}
                  onRose={() => {
                    setViewerGuestGiftRecipient(null);
                    setBoostSelection(null);
                    setViewerGiftStudioVisible(true);
                  }}
              />
            </>
          )}
        <SharedLiveGiftStudio
        boostMode={boostSelection!==null}
        boostAvailable={!!boostSelection && glove.active?.activationId===boostSelection.activationId && glove.active?.uid===boostSelection.uid}
        gloveBusy={glove.busy}
        gloveActive={!!glove.active}
        onGloveActivate={gloveScope ? async (id,uid)=>{
          if(viewerGalleryGiftSelection||viewerGuestGiftRecipient||viewerGalleryPaymentRecoveryPending)throw new Error('Close Gallery first.');
          await glove.activate(id,uid);
          setViewerGiftStudioVisible(false);
        } : undefined}
        onGloveRecover={glove.recover}
        timeBusy={timeBusy}
        onTimeActivate={gloveScope ? async (id,uid)=>{
          if(timeLock.current || viewerGalleryGiftSelection || viewerGuestGiftRecipient || viewerGalleryPaymentRecoveryPending)throw Error('Time-Maker unavailable');
          timeLock.current=true;setTimeBusy(true);
          try { await postPKTime({...gloveScope,inventoryId:id},uid); viewerPKRefreshRef.current?.(); }
          finally {timeLock.current=false;setTimeBusy(false);}
        }:undefined}
        mistBusy={mist.busy}
        onMistActivate={gloveScope ? async (id,uid)=>{
          if(viewerGalleryGiftSelection||viewerGuestGiftRecipient||viewerGalleryPaymentRecoveryPending)throw Error("Close Gallery first.");
          await mist.activate(id,uid);setViewerGiftStudioVisible(false);
        }:undefined}
        backpackCreatorId={selectedLiveHost?.hostId ?? null}
        backpackOriginRoomName={selectedLiveHost?.roomName ?? null}
        backpackPK={
          gloveScope && selectedLiveHost &&
          selectedLiveHost.mode !== 'multiGuest' &&
          !acceptedAudioGuestRoom &&
          !viewerGuestGiftRecipient &&
          !viewerGalleryGiftSelection &&
          viewerCoHostSession &&
          viewerPKState?.status === 'active' &&
          viewerPKState.roomName === viewerCoHostSession.roomName &&
          ((viewerPKState.hostId === viewerCoHostSession.hostId &&
            viewerPKState.opponentId === viewerCoHostSession.opponentId) ||
           (viewerPKState.hostId === viewerCoHostSession.opponentId &&
            viewerPKState.opponentId === viewerCoHostSession.hostId)) &&
          (selectedLiveHost.hostId === viewerPKState.hostId ||
           selectedLiveHost.hostId === viewerPKState.opponentId)
            ? { creatorId: selectedLiveHost.hostId,
                endsAt: Date.parse(viewerPKState.startedAt) + (240 + (viewerPKState.timeMakerSeconds ?? 0))*1000,
                hostId: viewerPKState.hostId,
                opponentId: viewerPKState.opponentId }
            : null
        }
        devPreviewRoomName={selectedLiveHost?.roomName ?? null}
        initialGiftId={viewerGalleryGiftSelection?.giftId}
        initialQuantity={viewerGalleryGiftSelection?.quantity}
        onGalleryTakeoverConfirm={async (giftId, quantity) => {
          if (!selectedLiveHost || !viewerGalleryGiftSelection) {
            throw new Error('LIVE gift selection unavailable.');
          }

          const recipientId =
            selectedLiveHost.mode === 'multiGuest' &&
            viewerGuestGiftRecipient
              ? viewerGuestGiftRecipient.userId
              : selectedLiveHost.hostId;

          const { data: quotes, error: quoteError } =
            await supabase.rpc('get_live_gallery_takeover_quote', {
              p_user_id: recipientId,
              p_gift_id: giftId,
            });

          if (quoteError) throw quoteError;

          const quote = Array.isArray(quotes) ? quotes[0] : quotes;
          const latestQuantity = Number(quote?.required_quantity);

          if (
            !quote ||
            giftId !== viewerGalleryGiftSelection.giftId ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            !Number.isSafeInteger(latestQuantity) ||
            latestQuantity < 0 ||
            quantity !== Math.max(1, latestQuantity)
          ) {
            throw new Error(
              'Top Gifter ranking changed. Reopen Gallery for updated quantity.'
            );
          }

          const { data: priceRow, error: priceError } =
            await supabase
              .from('gift_catalog')
              .select('coin_price')
              .eq('gift_id', giftId)
              .single();

          if (priceError) throw priceError;

          if (quantity > 100) {
            throw new Error(
              'Title takeover requires more than 100 gifts. ' +
              'This combo exceeds the current payment limit.'
            );
          }

          const price = Number(priceRow?.coin_price);
          const total = price * quantity;

          if (
            !Number.isSafeInteger(price) ||
            price <= 0 ||
            !Number.isSafeInteger(total) ||
            total <= 0
          ) {
            throw new Error('Valid gift price unavailable.');
          }

          return await new Promise<boolean>(resolve => {
            Alert.alert(
              'Confirm Gallery Gift',
              `Quantity: ${quantity}\nTotal: ${total.toLocaleString('en-US')} coins\n\nSend this combo gift?`,
              [
                {
                  text: 'Cancel',
                  style: 'cancel',
                  onPress: () => resolve(false),
                },
                {
                  text: 'Send',
                  onPress: () => resolve(true),
                },
              ],
              {
                cancelable: true,
                onDismiss: () => resolve(false),
              }
            );
          });
        }}
        gifterLifetimeCoins={viewerGifterLifetimeCoins}
        hostOnlyRecipient={!!boostSelection || selectedLiveHost?.mode === 'multiGuest' /* MULTIGUEST_VIEWER_HOST_ONLY_GIFT_UI_V1 */}
        visible={viewerGiftStudioVisible && selectedLiveHost !== null}
        paidComboScope={selectedLiveHost?.roomName ?? null}
        realtimeGiftSend={giftRealtimeEnabled && !boostSelection && !viewerGalleryGiftSelection}
        onClose={() => {
          setViewerGiftStudioVisible(false);
          setViewerGuestGiftRecipient(null);
          setViewerGalleryGiftSelection(null);
        }}
        lockedGuestRecipient={
          selectedLiveHost?.mode === 'multiGuest'
            ? viewerGuestGiftRecipient
            : null
        }
        onAuthorizeGift={async (gift, quantity) => {
          // MULTIGUEST_VIEWER_PAYMENT_NULL_GUARD_V1
          if (!selectedLiveHost?.hostId || !selectedLiveHost.roomName || !viewerGiftScope) {
            throw new Error('LIVE host not available.');
          }
          const paymentScope = viewerGiftScope;
          if (selectedLiveHost.mode === 'multiGuest' && viewerGuestGiftRecipient &&
              !viewerAudioGuestSeats.some(seat => seat.userId === viewerGuestGiftRecipient.userId))
            throw new Error('Selected guest is no longer seated.');
          // No wallet debit or Gallery reservation before transport readiness.
          getReadyViewerGiftChannel(paymentScope);
          // MULTIGUEST_VIEWER_PAID_GUEST_RECIPIENT_V1
          if (selectedLiveHost.mode === 'multiGuest' &&
              viewerGuestGiftRecipient && !giftRealtimeEnabled) {
            const { data: auth, error: authError } =
              await supabase.auth.getUser();

            if (authError || !auth.user ||
                auth.user.id === viewerGuestGiftRecipient.userId) {
              throw new Error('You cannot gift yourself.');
            }

            const stillSeated = viewerAudioGuestSeats.some(
              seat => seat.userId === viewerGuestGiftRecipient.userId
            );

            if (!stillSeated) {
              throw new Error('Selected guest is no longer seated.');
            }
          }



          // GALLERY_ATOMIC_PAYMENT_ROUTE_V2
          // Gallery takeover uses atomic ranking validation and payment.
          const gallerySelection = viewerGalleryGiftSelection;

          if (gallerySelection && (
            gift.id !== gallerySelection.giftId ||
            quantity !== gallerySelection.quantity
          )) {
            throw new Error('Gallery gift selection changed.');
          }

          const recipientId =
            selectedLiveHost.mode === 'multiGuest' && viewerGuestGiftRecipient
              ? viewerGuestGiftRecipient.userId
              : selectedLiveHost.hostId;

          if(boostSelection && (gallerySelection || viewerGuestGiftRecipient || recipientId!==boostSelection.creatorId))
            throw new Error('Boost recipient changed. No payment started.');
          const pending = viewerGalleryPaymentRequestRef.current;

          if (gallerySelection && pending && (
            pending.giftId !== gift.id ||
            pending.quantity !== quantity ||
            pending.recipientId !== recipientId ||
            pending.roomId !== selectedLiveHost.roomName
          )) {
            throw new Error(
              'Previous Gallery payment is unresolved. Do not start another payment.'
            );
          }

          const paymentKey = gallerySelection
            ? (pending?.key ?? require('expo-crypto').randomUUID())
            : require('expo-crypto').randomUUID();

          if (gallerySelection && !pending) {
            viewerGalleryPaymentRequestRef.current = {
              key: paymentKey,
              giftId: gift.id,
              quantity,
              recipientId,
              roomId: selectedLiveHost.roomName,
            };
          }

          const paymentRequest = {
            recipientId,
            giftId: gift.id,
            quantity,
            roomId: selectedLiveHost.roomName,
            idempotencyKey: paymentKey,
          };

          // Resolve the existing module before the final synchronous readiness check.
          const galleryEngine = gallerySelection
            ? await import('./components/RealGiftPaymentEngine') : null;
          let newGalleryRecordOwner: string | null = null;
          // GALLERY_PERSIST_BEFORE_PAYMENT_V1
          if (gallerySelection) {
            const { data: auth, error: authError } =
              await supabase.auth.getUser();

            if (authError || !auth.user) {
              throw new Error('Gallery payment requires authentication.');
            }

            const senderId = auth.user.id;
            if (senderId !== paymentScope.accountId) throw new Error('LIVE account changed.');
            const stored = await loadGalleryPendingPayment(senderId);

            if (stored) {
              if (
                stored.key !== paymentKey ||
                stored.giftId !== gift.id ||
                stored.quantity !== quantity ||
                stored.recipientId !== recipientId ||
                stored.roomId !== selectedLiveHost.roomName
              ) {
                throw new Error(
                  'A previous Gallery payment needs recovery. No new payment started.'
                );
              }
            } else {
              getReadyViewerGiftChannel(paymentScope);
              await saveGalleryPendingPayment({
                senderId,
                key: paymentKey,
                giftId: gift.id,
                quantity,
                recipientId,
                roomId: selectedLiveHost.roomName,
              });
              newGalleryRecordOwner = senderId;
            }
          }

          try {
            // Recheck after every awaited Gallery/guest preflight; route or
            // account may have changed while the studio was waiting.
            if (gallerySelection || boostSelection) {
              const { data: paymentAuth, error: paymentAuthError } = await supabase.auth.getSession();
              if (paymentAuthError || paymentAuth.session?.user.id !== paymentScope.accountId)
                throw new Error('LIVE account changed. No payment started.');
            }
            getReadyViewerGiftChannel(paymentScope);
          } catch (error) {
            // Only clean up a record that THIS invocation just created,
            // before entering ANY payment function. Never remove older or
            // potentially charged records.
            if (newGalleryRecordOwner) {
              try {
                const saved = await loadGalleryPendingPayment(newGalleryRecordOwner);
                if (saved && saved.key === paymentKey && !saved.transactionId &&
                    saved.roomId === paymentScope.roomName &&
                    saved.recipientId === paymentScope.recipientId) {
                  await clearGalleryPendingPayment(newGalleryRecordOwner);
                  if (viewerGalleryPaymentRequestRef.current?.key === paymentKey)
                    viewerGalleryPaymentRequestRef.current = null;
                }
              } catch (cleanupError) {
                console.warn('[GalleryPayment] Pre-debit reservation cleanup failed:', cleanupError);
              }
            }
            throw error;
          }
          if (gallerySelection && !galleryEngine) throw new Error('Gallery payment unavailable.');
          // RTG06: ordinary solo-viewer gifts may release Studio after confirmed debit.
          // Active PK retains the exact reviewed route/match guard. Special modes wait.
          const fastPKDelivery = !gallerySelection && !boostSelection &&
            (paymentScope.mode === 'solo' || giftRealtimeEnabled) && (
              viewerPKState?.status !== 'active' || (
                viewerPKRoute?.routeKey === paymentScope.routeKey &&
                viewerPKRoute?.matchId === viewerPKState.matchId
              )
            );
          let reservedDelivery = false;
          const payment = boostSelection
            ? await glove.send(boostSelection,gift.id,quantity,recipientId)
            : gallerySelection && galleryEngine
            ? await galleryEngine.sendLiveGalleryTakeoverGift(paymentRequest)
            : await sendRealGift(paymentRequest, authenticatedUserId => {
              if (authenticatedUserId !== paymentScope.accountId ||
                  viewerAccountRef.current !== paymentScope.accountId)
                throw new Error('LIVE account changed. No payment started.');
              getReadyViewerGiftChannel(paymentScope);
              if (fastPKDelivery) {
                if (rtgPendingPKDeliveryRef.current >= (giftRealtimeEnabled ? 8 : 4))
                  throw new Error('Gift delivery is catching up. No payment started.');
                rtgPendingPKDeliveryRef.current += 1;
                reservedDelivery = true;
              }
            }, {owner: paymentScope.accountId, mode: paymentScope.mode}).catch(error => {
              if (reservedDelivery) rtgPendingPKDeliveryRef.current -= 1;
              throw error;
            });

          // Do not wait for comments, animation or transport to read committed scores.
          if (viewerGiftScopeRef.current?.epoch === paymentScope.epoch &&
              viewerGiftScopeRef.current?.routeKey === paymentScope.routeKey &&
              viewerGiftScopeRef.current?.accountId === paymentScope.accountId &&
              viewerPKState?.status === 'active') viewerPKRefreshRef.current?.();

          // GALLERY_PAYMENT_CONFIRMED_V4
          // Save verified transaction ID for delivery recovery.
          if (gallerySelection && payment.transactionId) {
            try {
              const { data: auth, error: authError } =
                await supabase.auth.getUser();

              if (authError || !auth.user) {
                throw new Error('Gallery payment owner unavailable.');
              }

              const pending = await loadGalleryPendingPayment(
                auth.user.id
              );

              if (!pending ||
                  pending.key !== paymentRequest.idempotencyKey ||
                  pending.recipientId !== paymentRequest.recipientId ||
                  pending.giftId !== paymentRequest.giftId ||
                  pending.quantity !== paymentRequest.quantity ||
                  pending.roomId !== paymentRequest.roomId) {
                throw new Error('Gallery payment recovery record mismatch.');
              }

              await saveGalleryPendingPayment({
                ...pending,
                transactionId: payment.transactionId,
              });
            } catch (recoveryError) {
              console.warn(
                '[GalleryPayment] Transaction recovery save failed:',
                payment.transactionId,
                recoveryError
              );
            }
          }
           // VERIFIED_GIFT_LIVEKIT_PUBLISH_V1
           // Publish only after successful payment. Never charge again.
           if (!giftRealtimeEnabled || gallerySelection || boostSelection) void (async () => {
             try {
               const { data: sessionData } = await supabase.auth.getSession();
               const accessToken = sessionData.session?.access_token;
               if (!accessToken) return;

               const response = await fetch(
                 (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/gifts/publish-verified',
                 {
                   method: 'POST',
                   headers: {
                     'Content-Type': 'application/json',
                     Authorization: `Bearer ${accessToken}`,
                   },
                   body: JSON.stringify({
                     transactionId: payment.transactionId,
                     roomName: selectedLiveHost.roomName,
                     roomMode: selectedLiveHost.mode === 'multiGuest'
                       ? 'multiGuest'
                       : 'solo',
                   }),
                 }
               );

               if (!response.ok) {
                 const errorBody = await response.text();
                 console.warn('[GiftLiveKit] Publish failed:', response.status, errorBody);
               }
             } catch (error) {
               console.warn('[GiftLiveKit] Publish unavailable:', error);
             }
           })();

                      // Level-up is calculated from this confirmed transaction.
           // SENDER_VERIFIED_GIFT_COMMENT_V1
           // Show the sender's paid gift in their own LIVE comments.
           if (selectedLiveHost.mode === 'solo') {
              // MULTIGUEST_SKIP_SOLO_COMMENT_RPC_V1
              void Promise.resolve(supabase.rpc('verify_solo_gift_comment', {
             p_transaction_id: payment.transactionId,
             p_room_name: selectedLiveHost.roomName,
           })).then(({ data, error }) => {
             if (error) {
               console.warn('[SenderGiftComment]', error.message);
               return;
             }

             const result = Array.isArray(data) ? data[0] : data;
             console.log('[SenderGiftComment] Verification result', {
               hasResult: !!result,
               transactionMatches: result?.transaction_id === payment.transactionId,
               giftMatches: result?.gift_id === gift.id,
               quantityMatches: result?.quantity === quantity,
               gifterLevel: result?.gifter_level,
             });

             if (
               !result ||
               result.transaction_id !== payment.transactionId ||
               result.gift_id !== gift.id ||
               result.quantity !== quantity ||
               typeof result.sender_id !== 'string' || !result.sender_id ||
               !Number.isInteger(result.gifter_level) ||
               result.gifter_level < 1 ||
               result.gifter_level > 50
             ) return;

             appendViewerGiftComment({
               transactionId: result.transaction_id,
               roomName: selectedLiveHost.roomName,
               commentMode: 'solo',
               senderId: result.sender_id,
               giftId: result.gift_id,
               giftName: gift.name,
               quantity: result.quantity,
               username: result.username ?? null,
               displayName: result.display_name ?? null,
               avatarUrl: result.avatar_url ?? null,
               gifterLevel: result.gifter_level,
             });
           }).catch(error => {
             console.warn('[SenderGiftComment]', error);
           });
            }
            const lifetimeAfter = payment.lifetimeSpentGiftCoins;
           const chargedCoins = payment.chargedTotalCoins;

           if (
             Number.isSafeInteger(lifetimeAfter) &&
             Number.isSafeInteger(chargedCoins) &&
             chargedCoins > 0 &&
             lifetimeAfter >= chargedCoins
           ) {
             const previousLevel = getGifterLevel(
               lifetimeAfter - chargedCoins
             ).level;

             const newLevel = getGifterLevel(lifetimeAfter).level;

             if (newLevel > previousLevel) {
               setViewerLevelUpEvent({
                 id: payment.transactionId,
                 previousLevel,
                 newLevel,
               });

               console.log(
                 '[GifterLevel] Confirmed transaction level-up:',
                 previousLevel, '->', newLevel
               );
             }
           }

           // Keep existing Gift Studio progress synchronized.
           if (giftRealtimeEnabled && !gallerySelection && !boostSelection) {
             if (
               viewerAccountRef.current === paymentScope.accountId &&
               viewerGiftScopeRef.current?.epoch === paymentScope.epoch &&
               Number.isSafeInteger(lifetimeAfter) &&
               lifetimeAfter >= 0
             ) {
               setViewerGifterLifetimeCoins(previous =>
                 Math.max(previous, lifetimeAfter)
               );
             }
           } else {
             void refreshViewerGifterCoins().catch(error => {
               console.warn('[GifterLevel] Post-gift refresh failed:', error);
             });
           }
          const deliverConfirmedGift = async () => {
          const deliveryStartedAt = Date.now();
          // Payment confirmed. Retry only the SAME transaction ID.
          // Never call sendRealGift again during retries.
          let delivered = false;

          for (let attempt = 1; attempt <= 3; attempt++) {
            if (viewerGiftScopeRef.current?.routeKey !== paymentScope.routeKey ||
                viewerGiftScopeRef.current?.accountId !== paymentScope.accountId ||
                viewerGiftScopeRef.current?.epoch !== paymentScope.epoch) break;
            try {
              // Already paid: only send immutable transaction ID in its
              // original scope. Never use the new host's channel.
              const channel = getReadyViewerGiftChannel(paymentScope);
              await channel.sendPaidGift(payment.transactionId);
              if (__DEV__) console.log('[RTG06] DELIVERY_CONFIRMED_MS', Date.now() - deliveryStartedAt);
              delivered = true;
              break;
            } catch (broadcastError) {
              console.warn(
                '[SoloGifts] Broadcast attempt failed:',
                attempt,
                payment.transactionId,
                broadcastError
              );

              if (attempt < 3) {
                await new Promise<void>(resolve =>
                  setTimeout(resolve, 1000)
                );
              }
            }
          }

          if (!delivered) {
            console.warn(
              '[SoloGifts] Paid gift delivery not confirmed:',
              payment.transactionId
            );
            if (viewerAccountRef.current === paymentScope.accountId &&
                Date.now() - viewerGiftPendingNoticeRef.current >= 10000) {
              viewerGiftPendingNoticeRef.current = Date.now();
              Alert.alert('Gift payment confirmed',
                'Coins were charged for the original LIVE. Delivery confirmation is pending. Do not resend to retry.');
            }
          }
          };
          if (reservedDelivery) {
            // Same immutable transaction retry; never start another debit here.
            void deliverConfirmedGift().catch(error => {
              console.warn('[RTG01] Confirmed gift delivery pending:', String(error));
            }).finally(() => { rtgPendingPKDeliveryRef.current -= 1; });
          } else {
            await deliverConfirmedGift();
          }
        }}
      />
        <UniversalGiftOverlayHost layer={48} />
      <LivexaGiftBannerHost mode={selectedLiveHost?.mode === "multiGuest" ? "multiGuest" : viewerCoHostSession ? "paired" : "soloViewer"} pkRecipientId={viewerPKState?.status === "active" && selectedLiveHost?.mode !== "multiGuest" ? selectedLiveHost?.hostId ?? null : undefined} />
</View>
        </LivexaGiftBannerProvider>
    </UniversalGiftOverlayProvider>
      </Modal>


      <LiveProfileBottomSheet visible={viewerCommentProfileId !== null && selectedLiveHost !== null} userId={viewerCommentProfileId} onClose={() => setViewerCommentProfileId(null)} />
      <LiveProfileBottomSheet
        visible={viewerProfileUserId !== null}
        userId={viewerProfileUserId}
        onClose={() => setViewerProfileUserId(null)}
        // PK_VIEWER_WATCH_LIVE_V1
        onWatchLivePress={
          viewerCoHostSession &&
          viewerProfileUserId !== selectedLiveHost?.hostId &&
          (
            viewerProfileUserId === viewerCoHostSession.hostId ||
            viewerProfileUserId === viewerCoHostSession.opponentId
          )
            ? async () => {
          const targetId = viewerProfileUserId;
          const currentHost = selectedLiveHost;

          if (!targetId || !currentHost || targetId === currentHost.hostId) return;

          try {
            const expectedRoute = viewerRouteKeyRef.current;
            const target = await resolveEntryHost(undefined, targetId);
            if (viewerRouteKeyRef.current !== expectedRoute) return;

            if (!target || target.mode === 'multiGuest') {
              Alert.alert('LIVE unavailable', 'This host is no longer LIVE.');
              return;
            }

            setPreviousPKLiveHost(currentHost);
            setViewerProfileUserId(null);
            selectViewerHost(target);
          } catch (error) {
            Alert.alert('LIVE Error', String(error));
          }
            } : undefined}
        onGalleryGiftPress={async (giftId) => {
          if (!viewerProfileUserId || !selectedLiveHost) return;

          // Only allow gifting the actual LIVE host or selected seated guest.
          const recipientId = selectedLiveHost.mode === 'multiGuest' &&
            viewerGuestGiftRecipient
              ? viewerGuestGiftRecipient.userId
              : selectedLiveHost.hostId;

          // GALLERY_PENDING_RECOVERY_PREFLIGHT_V1
          // Never start a new takeover while a previous request is unresolved.
          try {
            const { data: auth, error: authError } =
              await supabase.auth.getUser();

            if (authError || !auth.user) {
              throw new Error('Authentication required.');
            }

            const pending = await loadGalleryPendingPayment(auth.user.id);

            if (pending) {
              const previous = await lookupGalleryPendingTransaction(pending);

              if (previous?.status === 'completed') {
                // Preserve completed payment before allowing another gift.
                const recoveryKey =
                  galleryPaymentStorageKey(auth.user.id) +
                  ':delivery:' + previous.transactionId;

                await AsyncStorage.setItem(
                  recoveryKey,
                  JSON.stringify({
                    ...pending,
                    transactionId: previous.transactionId,
                    visualReady: previous.visualReady,
                  })
                );

                await clearGalleryPendingPayment(auth.user.id);
                viewerGalleryPaymentRequestRef.current = null;

                // Completed payment is archived, not charged again.
                // Continue to the new Gallery quote.
              } else {
                Alert.alert(
                  'Previous Gift Needs Recovery',
                  'A previous Gallery payment is unresolved. No new coins will be deducted.'
                );
                return;
              }
            }
          } catch (recoveryError: any) {
            Alert.alert(
              'Gallery Recovery',
              recoveryError?.message ?? 'Unable to verify previous payment.'
            );
            return;
          }

          // GALLERY_ARCHIVED_DELIVERY_RETRY_V1
          // Recovery broadcasts an existing paid transaction only.
          // Never blocks a new Gallery selection or charges coins.
          void (async () => {
            try {
              const { data: auth } = await supabase.auth.getUser();
              if (!auth.user) return;

              const archives = await loadGalleryArchivedDeliveries(
                auth.user.id
              );

              for (const archived of archives) {
                if (
                  archived.roomId !== selectedLiveHost.roomName ||
                  archived.recipientId !== recipientId
                ) continue;

                const archiveKey =
                  galleryPaymentStorageKey(auth.user.id) +
                  ':delivery:' + archived.transactionId;

                const verified =
                  await lookupGalleryPendingTransaction(archived);

                if (verified?.status !== 'completed') continue;

                if (verified.visualReady) {
                  await AsyncStorage.removeItem(archiveKey);
                  continue;
                }

                const raw = await AsyncStorage.getItem(archiveKey);
                if (!raw) continue;

                const saved = JSON.parse(raw);
                const lastRetry = Number(saved.lastRetryAt) || 0;

                if (Date.now() - lastRetry < 120000) continue;

                const scope = viewerGiftScopeRef.current;
                if (!scope || scope.roomName !== archived.roomId ||
                    scope.recipientId !== archived.recipientId || scope.accountId !== auth.user.id) continue;
                let channel;
                try { channel = getReadyViewerGiftChannel(scope); }
                catch { continue; }

                await AsyncStorage.setItem(
                  archiveKey,
                  JSON.stringify({
                    ...saved,
                    lastRetryAt: Date.now(),
                  })
                );

                // Revalidate after asynchronous archive access.
                if (getReadyViewerGiftChannel(scope) !== channel) continue;
                await channel.sendPaidGift(verified.transactionId);

                console.log(
                  '[GalleryRecovery] Existing gift broadcast retried:',
                  verified.transactionId
                );
              }
            } catch (error) {
              console.warn(
                '[GalleryRecovery] Archived delivery retry:',
                error
              );
            }
          })();
          if (viewerProfileUserId !== recipientId) {
            Alert.alert(
              'Gift unavailable',
              'Open the LIVE recipient profile to send a Gallery gift.'
            );
            return;
          }

          const { data, error } = await supabase.rpc(
            'get_live_gallery_takeover_quote',
            {
              p_user_id: recipientId,
              p_gift_id: giftId,
            }
          );

          if (error) {
            Alert.alert('Gift Gallery', error.message);
            return;
          }

          const quote = Array.isArray(data) ? data[0] : data;
          if (!quote) return;

          const quantity = Number(quote.required_quantity);

          setViewerGalleryGiftSelection({
            giftId,
            quantity: Number.isSafeInteger(quantity) && quantity > 0
              ? quantity
              : 1,
          });

          setViewerProfileUserId(null);
          setBoostSelection(null);
          setViewerGiftStudioVisible(true);
        }}
      />
    </View>
  );
}

function PopularScreen() {
  const [filter, setFilter] = useState('Trending');

  return (
    <View style={{ flex: 1, backgroundColor: '#05080B' }}>
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View>
          <Text style={{ color: '#FFFFFF', fontSize: 27, fontWeight: '800' }}>
            Popular LIVE
          </Text>
          <Text style={{ color: '#71808B', fontSize: 13, marginTop: 5 }}>
            Discover what is happening now
          </Text>
        </View>

        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: '#101820',
            borderWidth: 1,
            borderColor: '#263640',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="options-outline" size={22} color="#FFFFFF" />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 18,
          gap: 10,
        }}
      >
        {['Trending', 'New', 'Rising'].map((item) => (
          <Pressable
            key={item}
            onPress={() => setFilter(item)}
            style={{
              height: 38,
              paddingHorizontal: 18,
              borderRadius: 20,
              backgroundColor: filter === item ? '#19F45B' : '#101820',
              borderWidth: 1,
              borderColor: filter === item ? '#19F45B' : '#263640',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                color: filter === item ? '#03070B' : '#AAB2BC',
                fontSize: 13,
                fontWeight: '700',
              }}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View
        style={{
          flex: 1,
          marginHorizontal: 20,
          marginBottom: 24,
          borderRadius: 20,
          backgroundColor: '#0B1117',
          borderWidth: 1,
          borderColor: '#1B2630',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 30,
        }}
      >
        <View
          style={{
            width: 78,
            height: 78,
            borderRadius: 26,
            backgroundColor: '#111B23',
            borderWidth: 1,
            borderColor: '#263640',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="flame-outline" size={36} color="#19F45B" />
        </View>

        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 19,
            fontWeight: '800',
            marginTop: 18,
            textAlign: 'center',
          }}
        >
          {filter} LIVE streams
        </Text>

        <Text
          style={{
            color: '#71808B',
            fontSize: 13,
            lineHeight: 20,
            marginTop: 8,
            textAlign: 'center',
            maxWidth: 280,
          }}
        >
          Live creators will appear here when real streams are available.
        </Text>
      </View>

    </View>
  );
}

function NotificationsScreen({ onClose }: { onClose: () => void }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1, backgroundColor: '#05080B' }}>
        <View
          style={{
            height: 72,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <Pressable
            onPress={onClose}
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: '#101820',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </Pressable>

          <Text style={{ color: '#FFFFFF', fontSize: 25, fontWeight: '800' }}>
            Notifications
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 30,
          }}
        >
          <View
            style={{
              width: 78,
              height: 78,
              borderRadius: 26,
              backgroundColor: '#111B23',
              borderWidth: 1,
              borderColor: '#263640',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="notifications-outline"
              size={36}
              color="#19F45B"
            />
          </View>

          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 19,
              fontWeight: '800',
              marginTop: 18,
              textAlign: 'center',
            }}
          >
            No notifications yet
          </Text>

          <Text
            style={{
              color: '#71808B',
              fontSize: 13,
              lineHeight: 20,
              marginTop: 8,
              textAlign: 'center',
              maxWidth: 280,
            }}
          >
            Your follows, LIVE alerts, gifts and other activity will appear here.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const NavItem = React.memo(function NavItem({
  icon,
  label,
  active = false,
  onPress,
  unread,
}: {
  icon: any;
  label: string;
  active?: boolean;
  unread?: number;
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.navItem} onPress={onPress}>
      <View style={{position:'relative'}}>
        <Ionicons name={icon} size={26} color={active ? '#19F45B' : '#AAB2BC'} />
        {!!unread && unread > 0 && <View pointerEvents="none" style={{position:'absolute',top:-5,right:-14,minWidth:18,height:18,paddingHorizontal:4,borderRadius:9,backgroundColor:'#FF3158',alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:'#fff',fontSize:10,fontWeight:'800'}}>{unread > 99 ? '99+' : unread}</Text>
        </View>}
      </View>
      <Text style={[styles.navLabel, active && styles.activeNav]}>{label}</Text>
    </Pressable>
  );
});
function ProfileScreen({ userId, viewerId, onBack, onMessage, onSettingsVisibilityChange, onOpenFollowProfile, onOpenFavoritePost }: { onOpenFavoritePost?: (postId: string) => void; viewerId: string; userId: string | null; onBack?: () => void; onMessage?: (userId: string) => void | Promise<void>; onSettingsVisibilityChange?: (visible: boolean) => void; onOpenFollowProfile?: (userId: string) => void }) {
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [notificationHostId, setNotificationHostId] = useState<string | null>(null);
  const [showProfileMore, setShowProfileMore] = useState(false);
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const [followListVisible, setFollowListVisible] = useState(false);
  const [followListTab, setFollowListTab] = useState<'Followers' | 'Following'>('Followers');
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [profileCover, setProfileCover] = useState<string | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileUsername, setProfileUsername] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileLocation, setProfileLocation] = useState('');
  const [profileGender, setProfileGender] = useState('');
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  // LIVEXA_BF01_INSTANT_FOLLOW_V1
  // Confirmed state alone controls account-content access and notification preferences.
  const [confirmedFollow, setConfirmedFollow] = useState<{
    actorId: string;
    targetId: string;
    status: FollowStatus;
  } | null>(null);
  const confirmedFollowRef = useRef<typeof confirmedFollow>(null);
  const isFollowing = confirmedFollow?.targetId === userId &&
    confirmedFollow?.status === 'following';
  const [pendingFollow, setPendingFollow] = useState<{
    targetId: string;
    status: FollowStatus | 'pending';
    followerCount: number | null;
  } | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [followNeedsRecheck, setFollowNeedsRecheck] = useState(false);
  const followActionLock = useRef(false);
  const followRevision = useRef(0);
  const followMounted = useRef(false);

  useEffect(() => {
    followMounted.current = true;
    return () => {
      followMounted.current = false;
      followRevision.current += 1;
    };
  }, []);

  // LIVEXA_MUTUAL_FRIEND_STATUS_V1
  const [reverseFollow, setReverseFollow] = useState<{
    targetId: string;
    follows: boolean;
  } | null>(null);

  const followsMe =
    reverseFollow?.targetId === userId &&
    reverseFollow?.follows === true;

  useEffect(() => {
    if (!userId || !viewerId || userId === viewerId) return;

    let cancelled = false;
    let busy = false;

    const refreshRelationship = async () => {
      if (cancelled || busy || followActionLock.current ||
          LivexaMediaAppState.currentState !== 'active') return;
      busy = true;
      const revision = followRevision.current;

      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        const me = authData.user?.id;

        if (authError || !me || me !== viewerId || me === userId || cancelled) return;

        const [status, reverse] = await Promise.all([
          getFollowStatus(me, userId),
          supabase
            .from('profile_follows')
            .select('follower_id')
            .eq('follower_id', userId)
            .eq('following_id', me)
            .maybeSingle(),
        ]);

        if (cancelled || followActionLock.current ||
            revision !== followRevision.current) return;

        if (!reverse.error) {
          const follows = Boolean(reverse.data);
          setReverseFollow(previous =>
            previous?.targetId === userId && previous.follows === follows
              ? previous : { targetId: userId, follows });
        }

        const verified = { actorId: me, targetId: userId, status };
        confirmedFollowRef.current = verified;
        setConfirmedFollow(previous =>
          previous?.actorId === me && previous.targetId === userId && previous.status === status
            ? previous : verified);
        setFollowNeedsRecheck(false);

      } catch (error) {
        console.warn('[ProfileRelationship]', error);
      } finally {
        busy = false;
      }
    };

    void refreshRelationship();

    const timer = setInterval(() => {
      if (LivexaMediaAppState.currentState === 'active' && !followBusy) {
        void refreshRelationship();
      }
    }, 3000);

    const subscription = LivexaMediaAppState.addEventListener('change', state => {
      if (state === 'active') void refreshRelationship();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [userId, viewerId, followBusy]);
  const shareProfileLock = useRef(false);

  useEffect(() => {
    setNotificationHostId(null);
  }, [userId, profileUserId, isOwnProfile, isFollowing]);
  const [profileStats, setProfileStats] = useState({
    followers: 0,
    following: 0,
    videos: 0,
    likes: 0,
  });

  // LIVEXA_PROFILE_REALTIME_STATS_V1
  const [profileStatsReady, setProfileStatsReady] = useState(false);
  const refreshProfileStatsRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    let busy = false;
    let pending = false;
    let realtimeHealthy = false;
    let lastVerifiedAt = 0;
    let lastAttemptAt = 0;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;

    const refreshStats = async () => {
      if (cancelled) return;

      if (busy) {
        pending = true;
        return;
      }

      if (LivexaMediaAppState.currentState !== 'active' ||
          followActionLock.current) return;

      busy = true;
      lastAttemptAt = Date.now();
      const revision = followRevision.current;

      try {
        const { data, error } = await supabase.rpc(
          'livexa_get_realtime_profile_stats',
          { p_profile_id: userId }
        );

        if (cancelled || error || !data?.[0] ||
            followActionLock.current || revision !== followRevision.current) return;

        const stats = data[0];

        // LIVEXA_BF03A_VERIFIED_STATS: never substitute a fake zero for missing data.
        const readCount = (value: unknown): number | null => {
          if (
            typeof value !== 'number' &&
            !(typeof value === 'string' && /^\d+$/.test(value))
          ) return null;
          const count = Number(value);
          return Number.isSafeInteger(count) && count >= 0 ? count : null;
        };
        const followers = readCount(stats.followers);
        const following = readCount(stats.following);
        const likes = readCount(stats.likes);
        if (followers === null || following === null || likes === null) return;

        setProfileStats(previous =>
          previous.followers === followers && previous.following === following && previous.likes === likes
            ? previous : { ...previous, followers, following, likes });
        lastVerifiedAt = Date.now();
        setProfileStatsReady(true);
      } catch {
        // Preserve the last verified statistics.
      } finally {
        busy = false;

        if (pending && !cancelled) {
          pending = false;
          void refreshStats();
        }
      }
    };

    const scheduleStats = () => {
      if (cancelled || refreshTimer !== null) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        void refreshStats();
      }, 150);
    };

    refreshProfileStatsRef.current = scheduleStats;

    const channel = supabase
      .channel(
        `livexa-profile-stats-${userId}-${Math.random().toString(36).slice(2)}`
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'livexa_profile_stats_signal',
          filter: `profile_id=eq.${userId}`,
        },
        scheduleStats
      )
      .subscribe(status => {
        realtimeHealthy = status === 'SUBSCRIBED';
        if (realtimeHealthy) scheduleStats();
      });

    void refreshStats();

    // Realtime-first; reconcile periodically even if a signal was missed.
    const fallback = setInterval(() => {
      const now = Date.now();
      const stale = !lastVerifiedAt || now - lastVerifiedAt >= 120000;
      if ((!realtimeHealthy || stale) && now - lastAttemptAt >= 15000) {
        scheduleStats();
      }
    }, 5000);

    const appStateSubscription =
      LivexaMediaAppState.addEventListener('change', state => {
        if (state === 'active') {
          void refreshStats();
        }
      });

    return () => {
      cancelled = true;
      refreshProfileStatsRef.current = () => {};
      clearInterval(fallback);
      if (refreshTimer !== null) clearTimeout(refreshTimer);
      appStateSubscription.remove();
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const [profilePosts, setProfilePosts] = useState<any[]>([]);
  const [profileAccess, setProfileAccess] = useState<{ ownerId: string; privateAccount: boolean; allowed: boolean } | null>(null);
  const profileLocked = Boolean(profileAccess && profileAccess.ownerId === userId && profileAccess.privateAccount && !profileAccess.allowed);
  const visibleProfilePosts = profileLocked ? [] : profilePosts.filter(post => post.user_id === userId);
  const [selectedProfilePost, setSelectedProfilePost] = useState<any | null>(null);
  const [profilePostsRevision, setProfilePostsRevision] = useState(0);
  const [managingVideo, setManagingVideo] = useState(false);
  const videoManagementLock = useRef(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [gifterLifetimeCoins, setGifterLifetimeCoins] = useState(0);

  // Load the videos belonging to the profile currently being viewed.
  useEffect(() => {
    setProfileAccess(null);
    setProfilePosts([]);
    setSelectedProfilePost(null);
    if (!userId) {
      setProfilePosts([]);
      setProfileLoading(false);
      return;
    }

    let cancelled = false;

    const refreshProfileAccess = async () => {
      try {
        const { data: initial } = await supabase.auth.getSession();
        const owner = initial.session?.user.id;
        if (!owner || cancelled) return;
        const [privacy, access] = await Promise.all([
          supabase.rpc('livexa_is_private_account', { p_user_id: userId }),
          supabase.rpc('livexa_can_view_account_content', { p_owner_id: userId }),
        ]);
        const { data: current } = await supabase.auth.getSession();
        if (cancelled || current.session?.user.id !== owner || privacy.error || access.error) return;
        if (typeof privacy.data === 'boolean' && typeof access.data === 'boolean') {
          setProfileAccess({ ownerId: String(userId), privateAccount: privacy.data, allowed: access.data });
        }
      } catch {
        // Content access is enforced by the database.
      }
    };

    const loadProfilePosts = async () => {
      setProfileLoading(true);
      void refreshProfileAccess();

      try {
        const { data, error } = await supabase
          .from('posts')
          .select('id, user_id, video_url, thumbnail_url, video_object_path, thumbnail_object_path, caption, created_at, visibility, views_count')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (cancelled) return;

        const posts = await resolveVideoPosts(data ?? []);
        if (cancelled) return;
        const postIds = posts.map((post: { id: string }) => post.id);
        setProfilePosts(posts);

        setProfileStats(previous => ({ ...previous, videos: postIds.length })); refreshProfileStatsRef.current(); console.log('PROFILE_POSTS_LOADED:', { userId, count: posts.length });
      } catch (error: any) {
        if (!cancelled) {
          console.error('PROFILE_POSTS_LOAD_ERROR:', error?.message ?? error);
          setProfilePosts([]);
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };

    loadProfilePosts();

    // LIVEXA_PROFILE_SIGNED_REFRESH_V1
    let refreshBusy = false;

    const refreshProfileMedia = async () => {
      if (
        cancelled ||
        refreshBusy ||
        LivexaMediaAppState.currentState !== 'active'
      ) return;

      refreshBusy = true;
      void refreshProfileAccess();

      try {
        const { data: auth } = await supabase.auth.getUser();
        const ownerId = auth.user?.id;

        if (!ownerId || cancelled) return;

        const { data, error } = await supabase
          .from('posts')
          .select('id,user_id,video_url,thumbnail_url,video_object_path,thumbnail_object_path,caption,created_at,visibility, views_count')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (error) throw error;

        const posts = await resolveVideoPosts(data ?? []);
        const { data: currentAuth } = await supabase.auth.getUser();

        if (cancelled || currentAuth.user?.id !== ownerId) return;

        setProfilePosts(posts);

        const allowedIds = new Set(
          posts.filter(post => !!post.video_url).map(post => post.id)
        );

        setSelectedProfilePost((previous: any) =>
          previous && !allowedIds.has(previous.id)
            ? null
            : previous
        );

      } catch {
        // Retry on the next scheduled refresh.
      } finally {
        refreshBusy = false;
      }
    };

    const refreshTimer = setInterval(
      refreshProfileMedia,
      180000
    );

    const refreshSubscription = LivexaMediaAppState.addEventListener(
      'change',
      state => {
        if (state === 'active') {
          void refreshProfileMedia();
        }
      }
    );

    return () => {
      cancelled = true;
      clearInterval(refreshTimer);
      refreshSubscription.remove();
    };
  }, [userId, isFollowing, profilePostsRevision]);

  // LIVEXA_OWN_VIDEO_MANAGEMENT_V1
  useEffect(() => {
    if (isOwnProfile && userId && profileUserId === userId) {
      void cleanupDeletedVideoMedia(userId);
    }
  }, [isOwnProfile, userId, profileUserId]);

  const applyOwnVideoAction = async (
    postId: string,
    action: 'only_me' | 'account' | 'delete'
  ) => {
    if (!userId || !isOwnProfile || videoManagementLock.current) return;

    const expectedUser = userId;

    videoManagementLock.current = true;
    setManagingVideo(true);

    try {
      const { data: auth, error } = await supabase.auth.getUser();

      if (error || auth.user?.id !== expectedUser) {
        throw new Error('Account session changed.');
      }

      if (action === 'delete') {
        await deleteOwnVideo(expectedUser, postId);

        setSelectedProfilePost(null);
        setProfilePosts(previous =>
          previous.filter(post => post.id !== postId)
        );
        setProfilePostsRevision(value => value + 1);

        const cleaned = await cleanupDeletedVideoMedia(expectedUser);

        Alert.alert(
          'Video deleted',
          cleaned
            ? 'The video has been removed from your profile and its media deleted.'
            : 'The post has been removed. Remaining private media cleanup will retry when you open your profile.'
        );
      } else {
        await setOwnVideoVisibility(expectedUser, postId, action);

        setSelectedProfilePost(null);
        setProfilePosts(previous =>
          previous.map(post => post.id === postId
            ? { ...post, visibility: action }
            : post
          )
        );
        setProfilePostsRevision(value => value + 1);

        Alert.alert(
          action === 'only_me' ? 'Video is private' : 'Visibility restored',
          action === 'only_me'
            ? 'Only you can access this video.'
            : 'This video now follows your account privacy settings.'
        );
      }
    } catch (error: any) {
      Alert.alert(
        'Unable to update video',
        error?.message || 'Please try again.'
      );
    } finally {
      videoManagementLock.current = false;
      setManagingVideo(false);
    }
  };

  const openOwnVideoMenu = () => {
    const post = selectedProfilePost;

    if (
      !post || !userId ||
      !isOwnProfile ||
      profileUserId !== userId ||
      post.user_id !== userId ||
      managingVideo
    ) return;

    const isPrivate = post.visibility === 'only_me';

    Alert.alert(
      'Manage video',
      isPrivate ? 'Visibility: Only me' : 'Visibility: Account audience',
      [
        {
          text: isPrivate ? 'Restore visibility' : 'Make private',
          onPress: () => void applyOwnVideoAction(
            post.id,
            isPrivate ? 'account' : 'only_me'
          ),
        },
        {
          text: 'Delete video',
          style: 'destructive',
          onPress: () => Alert.alert(
            'Permanently delete video?',
            'This video and its associated comments and likes will be removed. This action cannot be undone.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => void applyOwnVideoAction(post.id, 'delete'),
              },
            ]
          ),
        },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const pickProfileImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });

    if (!result.canceled && result.assets.length > 0) {
      setProfileImage(result.assets[0].uri);
    }
  };

  useEffect(() => {
    if (!userId) return;

    const loadProfile = async () => {
      setGifterLifetimeCoins(0);
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user || authData.user.id !== viewerId) {
          console.log('PROFILE_AUTH_NOT_FOUND_OR_CHANGED');
          return;
        }

        const profileId = userId;
      setIsOwnProfile(profileId === authData.user.id);
        console.log('PROFILE_RUNTIME_AUTH:', { userId, isOwnProfile: profileId === authData.user.id });
        setProfileUserId(userId);

        // The relationship and realtime-stat effects own their verified snapshots.
        // Do not let a second load overwrite a more recent Follow action.
        refreshProfileStatsRef.current();

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('username, display_name, avatar_url, bio, cover_url')
          .eq('id', profileId)
          .maybeSingle();

        if (profileError) {
          console.log(
            'PROFILE_SUPABASE_LOAD_ERROR:',
            profileError.message
          );
          return;
        }

        if (profile) {
          console.log('PROFILE_DB_DATA:', { userId, found: true });
          setProfileName(profile.display_name ?? '');
          setProfileUsername(
  profile.username?.trim().toLowerCase().startsWith('anon_')
    ? ''
    : profile.username ?? ''
);
          setProfileBio(profile.bio ?? '');
          console.log('PROFILE_IMAGE_DIAGNOSTIC', {
  hasAvatar: Boolean(profile.avatar_url),
  avatarIsLocal: profile.avatar_url?.startsWith('file:') ?? false,
  avatarIsRemote: profile.avatar_url?.startsWith('http') ?? false,
});
setProfileImage(profile.avatar_url ?? null);
        }

        const { data: gifterWallet, error: gifterWalletError } = await supabase
          .from('gift_wallets')
          .select('lifetime_spent_gift_coins')
          .eq('user_id', profileId)
          .maybeSingle();

        if (gifterWalletError) {
          console.warn('PROFILE_GIFTER_WALLET_WARNING:', gifterWalletError.message);
        }

        setGifterLifetimeCoins(
          Math.max(0, Number(gifterWallet?.lifetime_spent_gift_coins ?? 0) || 0)
        );
        const saved = await AsyncStorage.getItem(
          'liveSocialProfile:' + userId
        );

        if (saved) {
          const data = JSON.parse(saved);
          setProfileLocation(data.location ?? '');
          setProfileGender(data.gender ?? '');
          setProfileCover(profile?.cover_url || null);

          if (!profile?.avatar_url && data.image) {
            setProfileImage(data.image);
          }
        }

        console.log('PROFILE_ACCOUNT_DATA_OK:', { userId });
      } catch (error) {
        console.log('PROFILE_LOAD_ERROR:', error);
      }
    };

    loadProfile();
  }, [userId]);
  const visibleFollow = pendingFollow && pendingFollow.targetId === userId
    ? pendingFollow.status
    : confirmedFollow && confirmedFollow.targetId === userId
      ? confirmedFollow.status
      : null;
  const followButtonReady = Boolean(
    confirmedFollow && confirmedFollow.targetId === userId &&
    profileUserId === userId && !isOwnProfile && !followNeedsRecheck
  );
  const followButtonSelected =
    visibleFollow === 'following' || visibleFollow === 'requested';
  const followButtonLabel = visibleFollow === null
    ? 'Checking...'
    : visibleFollow === 'pending'
      ? 'Working...'
    : visibleFollow === 'requested'
      ? 'Requested'
      : visibleFollow === 'following'
        ? (followsMe ? 'Friends' : 'Following')
        : followsMe ? 'Follow back' : 'Follow';
  const visibleFollowerCount =
    pendingFollow && pendingFollow.targetId === userId && pendingFollow.followerCount !== null
      ? pendingFollow.followerCount
      : profileStats.followers;

  const handleProfileFollow = async () => {
    const current = confirmedFollowRef.current;
    if (!current || !profileUserId || isOwnProfile ||
        followActionLock.current || current.targetId !== profileUserId ||
        current.targetId !== userId || current.actorId === current.targetId) return;

    // Synchronous lock: repeated taps cannot queue another mutation.
    followActionLock.current = true;
    const revision = ++followRevision.current;
    const action = current.status === 'following' ? 'unfollow'
      : current.status === 'requested' ? 'cancel' : 'follow';
    // Privacy unknown: show neutral feedback, never guess public access.
    const prediction: FollowStatus | 'pending' = action !== 'follow'
      ? 'not_following'
      : profileAccess?.ownerId !== current.targetId
        ? 'pending'
        : profileAccess.privateAccount ? 'requested' : 'following';
    const countFor = (status: FollowStatus | 'pending') =>
      !profileStatsReady || status === 'pending' ? null
        : Math.max(0, profileStats.followers +
          Number(status === 'following') - Number(current.status === 'following'));
    setPendingFollow({
      targetId: current.targetId,
      status: prediction,
      followerCount: countFor(prediction),
    });
    setFollowBusy(true);

    try {
      // Engine still verifies the authenticated user before and after the RPC.
      const nextStatus = await performFollowAction(
        current.actorId,
        current.targetId,
        action
      );

      if (!followMounted.current || revision !== followRevision.current) return;
      const verified = { ...current, status: nextStatus };
      confirmedFollowRef.current = verified;
      setConfirmedFollow(verified);
      const count = countFor(nextStatus);
      if (count !== null) {
        setProfileStats(previous => ({ ...previous, followers: count }));
      }
    } catch (error) {
      if (!followMounted.current || revision !== followRevision.current) return;
      // Remove optimistic UI. Reconcile before allowing another action because
      // a lost network response may have occurred after a server commit.
      confirmedFollowRef.current = null;
      setFollowNeedsRecheck(true);
      Alert.alert('Follow', 'Unable to confirm the change. Please try again.');
      console.log('PROFILE_FOLLOW_ACTION_ERROR', error);
    } finally {
      followActionLock.current = false;
      if (followMounted.current && revision === followRevision.current) {
        // Invalidate in-flight reads started during the mutation as well.
        followRevision.current += 1;
        setPendingFollow(null);
        setFollowBusy(false);
        refreshProfileStatsRef.current();
      }
    }
  };

  const [activeProfileTab, setActiveProfileTab] = useState('Videos');

  const canViewPrivateCollection =
    isOwnProfile &&
    profileUserId === userId &&
    !profileLocked;

  const [favoritePosts, setFavoritePosts] = useState<any[]>([]);
  const [favoriteError, setFavoriteError] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  useEffect(() => {
    setFavoritePosts([]);
    if (activeProfileTab !== 'Favorites' || !canViewPrivateCollection || !userId) return;
    let active = true;
    setFavoriteLoading(true);
    setFavoriteError(false);
    void (async () => {
      try {
        const auth = await supabase.auth.getUser();
        if (auth.data.user?.id !== userId) throw Error('Session changed');
        const all: any[] = [];
        for (let offset = 0; active; offset += 100) {
          const result = await supabase.rpc('livexa_get_my_favorite_videos', {p_expected_user_id:userId,p_limit:100,p_offset:offset});
          if (result.error) throw result.error;
          const ids = (result.data ?? []).map((row:any)=>row.post_id);
          if (!ids.length) break;
          const posts = await supabase.from('posts').select('id,user_id,video_url,thumbnail_url,video_object_path,thumbnail_object_path,caption,created_at,visibility,views_count').in('id',ids);
          if (posts.error) throw posts.error;
          const resolved = await resolveVideoPosts(posts.data ?? []);
          for (const id of ids) { const post = resolved.find((row:any)=>row.id===id); if(post?.video_url) all.push(post); }
          if(ids.length < 100) break;
        }
        const current = await supabase.auth.getUser();
        if(active && current.data.user?.id===userId) setFavoritePosts(all);
      } catch { if(active) setFavoriteError(true); }
      finally { if(active) setFavoriteLoading(false); }
    })();
    return () => { active=false; };
  }, [activeProfileTab, canViewPrivateCollection, userId]);

  // LIVEXA_REPOST_CATALOG_R05B
  const [repostCatalog, setRepostCatalog] = useState<any[]>([]);
  const [repostCatalogLoading, setRepostCatalogLoading] = useState(false);
  const [repostCatalogError, setRepostCatalogError] = useState(false);
  const [repostCatalogRevision, setRepostCatalogRevision] = useState(0);
  const [selectedRepost, setSelectedRepost] = useState<any | null>(null);
  const repostCatalogRequest = useRef(0);
  const repostOpenRequest = useRef(0);

  useEffect(() => {
    const request = ++repostCatalogRequest.current;
    ++repostOpenRequest.current;
    setSelectedRepost(null);
    setRepostCatalog([]);
    setRepostCatalogError(false);
    if (activeProfileTab !== 'Reposts' || !userId || profileLocked) {
      setRepostCatalogLoading(false);
      return;
    }
    let active = true;
    let busy = false;
    const current = () => active && request === repostCatalogRequest.current;
    const load = async () => {
      if (!current() || busy) return;
      busy = true;
      try {
        const auth = await supabase.auth.getUser();
        const uid = auth.data.user?.id;
        if (auth.error || !uid) throw Error('Session unavailable');
        const all: any[] = [];
        const seen = new Set<string>();
        for (let offset = 0; current(); offset += 100) {
          const result = await supabase.rpc('livexa_get_profile_reposts', {
            p_expected_user_id: uid, p_profile_id: userId, p_limit: 100, p_offset: offset,
          });
          if (result.error || !Array.isArray(result.data)) throw Error('Catalog unavailable');
          const ids: string[] = result.data.map((row:any) => row.post_id);
          if (!ids.length) break;
          const posts = await supabase.from('posts')
            .select('id,user_id,video_url,thumbnail_url,video_object_path,thumbnail_object_path,caption,created_at,visibility,views_count')
            .in('id', ids).eq('visibility', 'account');
          if (posts.error) throw posts.error;
          const resolved = await resolveVideoPosts(posts.data ?? []);
          for (const id of ids) {
            const post = resolved.find((row:any) => row.id === id);
            if (post?.video_url && !seen.has(id)) { seen.add(id); all.push(post); }
          }
          if (ids.length < 100) break;
        }
        const latest = await supabase.auth.getUser();
        if (!current()) return;
        if (latest.error || latest.data.user?.id !== uid) throw Error('Session changed');
        setRepostCatalog(all);
        setRepostCatalogError(false);
        setSelectedRepost((previous:any) => previous && all.some(p => p.id === previous.id) ? previous : null);
      } catch {
        if (current()) {
          ++repostOpenRequest.current;
          setRepostCatalog([]);
          setSelectedRepost(null);
          setRepostCatalogError(true);
        }
      } finally {
        busy = false;
        if (current()) setRepostCatalogLoading(false);
      }
    };
    setRepostCatalogLoading(true);
    void load();
    const timer = setInterval(() => {
      if (LivexaMediaAppState.currentState === 'active') void load();
    }, 180000);
    const subscription = LivexaMediaAppState.addEventListener('change', state => {
      if (state === 'active') void load();
    });
    return () => {
      active = false;
      ++repostCatalogRequest.current;
      ++repostOpenRequest.current;
      clearInterval(timer);
      subscription.remove();
    };
  }, [activeProfileTab, userId, profileLocked, isFollowing, repostCatalogRevision]);

  const closeRepostVideo = () => {
    ++repostOpenRequest.current;
    setSelectedRepost(null);
    setRepostCatalogRevision(n => n + 1);
  };

  const openRepostVideo = async (targetId: string): Promise<boolean> => {
    const post = repostCatalog.find(row => row.id === targetId);
    if (!post || !userId || profileLocked || activeProfileTab !== 'Reposts') return false;
    const request = ++repostOpenRequest.current;
    try {
      const auth = await supabase.auth.getUser();
      const uid = auth.data.user?.id;
      if (auth.error || !uid) return false;
      const [profilePermission, videoPermission] = await Promise.all([
        supabase.rpc('livexa_can_view_account_content', {p_owner_id:userId}),
        supabase.rpc('livexa_can_view_video_post', {p_post_id:targetId}),
      ]);
      if ((uid !== userId && (profilePermission.error || profilePermission.data !== true)) ||
          videoPermission.error || videoPermission.data !== true) return false;
      // Refresh the original post and media permissions, never use the reposter as owner.
      const fresh = await supabase.from('posts')
        .select('id,user_id,video_url,thumbnail_url,video_object_path,thumbnail_object_path,caption,created_at,visibility,views_count')
        .eq('id',targetId).eq('visibility','account').maybeSingle();
      if (fresh.error || !fresh.data) return false;
      const [resolved] = await resolveVideoPosts([fresh.data]);
      if (!resolved?.video_url) return false;
      const creator = await supabase.from('profiles').select('username,display_name,avatar_url')
        .eq('id',resolved.user_id).maybeSingle();
      const latest = await supabase.auth.getUser();
      if (latest.error || latest.data.user?.id !== uid || request !== repostOpenRequest.current) return false;
      setSelectedRepost({...resolved, originalCreator:creator.data ?? null});
      return true;
    } catch { return false; }
  };

  const displayedProfilePosts =
    activeProfileTab === 'Private'
      ? (
          canViewPrivateCollection
            ? profilePosts.filter(post =>
                post.user_id === userId &&
                post.visibility === 'only_me'
              )
            : []
        )
      : visibleProfilePosts.filter(post =>
          post.visibility !== 'only_me'
        );

  useEffect(() => {
    if (
      (activeProfileTab === 'Private' || activeProfileTab === 'Favorites') &&
      !canViewPrivateCollection
    ) {
      setActiveProfileTab('Videos');
    }
  }, [activeProfileTab, canViewPrivateCollection]);

  const profilePagerRequest = useRef(0);

  useEffect(() => {
    if (!selectedProfilePost) {
      profilePagerRequest.current++;
    }
  }, [selectedProfilePost]);

  const navigateProfileVideo = async (
    targetId: string
  ): Promise<boolean> => {
    if (
      videoManagementLock.current ||
      profileLocked ||
      !selectedProfilePost
    ) return false;

    const currentId = selectedProfilePost.id;
    const request = ++profilePagerRequest.current;

    if (targetId === currentId) return true;

    const nextPost = displayedProfilePosts.find(
      post => post.id === targetId
    );

    if (!nextPost || nextPost.user_id !== userId) {
      return false;
    }

    if (
      nextPost.visibility === 'only_me' &&
      (
        !isOwnProfile ||
        profileUserId !== userId
      )
    ) return false;

    try {
      const initialAuth = await supabase.auth.getSession();
      const viewerId = initialAuth.data.session?.user.id;

      if (!viewerId) return false;

      const permission = await supabase.rpc(
        'livexa_can_view_video_post',
        { p_post_id: targetId }
      );

      if (
        permission.error ||
        permission.data !== true ||
        request !== profilePagerRequest.current
      ) {
        return false;
      }

      const resolved = isFreshProfileVideoUrl(nextPost.video_url)
        ? nextPost
        : (await resolveVideoPosts([nextPost]))[0];

      const currentAuth = await supabase.auth.getSession();

      if (currentAuth.data.session?.user.id !== viewerId) {
        return false;
      }

      if (
        !resolved?.video_url ||
        resolved.user_id !== userId ||
        request !== profilePagerRequest.current ||
        videoManagementLock.current
      ) {
        return false;
      }

      setSelectedProfilePost((previous: any) => {
        if (
          !previous ||
          previous.id !== currentId ||
          previous.user_id !== userId ||
          request !== profilePagerRequest.current
        ) {
          return previous;
        }

        return resolved;
      });

      return true;

    } catch {
      return false;
    }
  };

  const tabs = [
    { icon: 'grid-outline', label: 'Videos' },
    { icon: 'repeat', label: 'Reposts' },
    { icon: 'bookmark-outline', label: 'Favorites' },
    // Liked videos stays hidden until a real liked-post query and access policy exist.
    { icon: 'lock-closed-outline', label: 'Private' },
  ];

  if (isEditingProfile) {
    return (
      <View style={{ flex: 1, backgroundColor: '#03070A' }}>
        <View
          style={{
            height: 64,
            paddingHorizontal: 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottomWidth: 1,
            borderBottomColor: '#182129',
          }}
        >
          <Pressable
            onPress={() => setIsEditingProfile(false)}
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#19F45B" />
          </Pressable>

          <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
            Edit Profile
          </Text>

          <View style={{ width: 44 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 22, paddingBottom: 40 }}
        >
          <View style={{ alignItems: 'center', marginBottom: 30 }}>
            <View
              style={{
                width: 112,
                height: 112,
                borderRadius: 56,
                backgroundColor: '#101A22',
                borderWidth: 3,
                borderColor: '#19F45B',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {profileImage ? (
                <Image
                  source={{ uri: profileImage }}
                  style={{ width: '100%', height: '100%' }}
                />
              ) : (
                <Ionicons name="person-outline" size={50} color="#697580" />
              )}
            </View>

            <Pressable
              onPress={pickProfileImage}
              style={{
                marginTop: 14,
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: '#121A21',
                borderWidth: 1,
                borderColor: '#26313A',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                Change Photo
              </Text>
            </Pressable>

          </View>

          <View style={{ gap: 14 }}>
            {[
              ['Name', profileName, setProfileName],
              ['Username', profileUsername, setProfileUsername],
              ['Bio', profileBio, setProfileBio],
            ].map(([field, value, setter]: any) => (
              <View key={field}>
                <Text
                  style={{
                    color: '#AAB4BE',
                    fontSize: 13,
                    fontWeight: '700',
                    marginBottom: 7,
                  }}
                >
                  {field}
                </Text>

                <TextInput
                  value={value}
                  onChangeText={setter}
                  placeholder={
                    field === 'Name'
                      ? 'Enter your name'
                      : field === 'Username'
                      ? 'Enter your username'
                      : 'Tell people about yourself'
                  }
                  placeholderTextColor="#596570"
                  multiline={field === 'Bio'}
                  textAlignVertical={field === 'Bio' ? 'top' : 'center'}
                  autoCapitalize={field === 'Username' ? 'none' : 'sentences'}
                  autoCorrect={field !== 'Username'}
                  style={{
                    minHeight: field === 'Bio' ? 100 : 52,
                    borderRadius: 14,
                    backgroundColor: '#0D151C',
                    borderWidth: 1,
                    borderColor: '#202C35',
                    paddingHorizontal: 15,
                    paddingVertical: field === 'Bio' ? 14 : 0,
                    color: '#FFFFFF',
                    fontSize: 15,
                  }}
                />
              </View>
            ))}
          </View>

          <Pressable
            onPress={async () => {
              try {
                const { data: authData, error: authError } =
                  await supabase.auth.getUser();

                if (authError || !authData.user) {
                  console.log('PROFILE_SAVE_AUTH_NOT_FOUND');
                  return;
                }

                const userId = authData.user.id;

                                // PROFILE_AVATAR_UPLOAD_V2
                let savedAvatarUrl = profileImage;

                if (savedAvatarUrl && !/^https?:\/\//i.test(savedAvatarUrl)) {
                  const extension = (
                    savedAvatarUrl.split('?')[0].match(/\.(jpg|jpeg|png|webp)$/i)?.[1] ?? 'jpg'
                  ).toLowerCase();

                  const contentType =
                    extension === 'png' ? 'image/png' :
                    extension === 'webp' ? 'image/webp' :
                    'image/jpeg';

                  const response = await fetch(savedAvatarUrl);
                  if (!response.ok) throw new Error('Unable to read profile photo.');

                  const bytes = await response.arrayBuffer();
                  if (!bytes.byteLength) throw new Error('Profile photo is empty.');

                  const objectPath = `${userId}/avatars/${Date.now()}.${extension}`;

                  const { error: uploadError } = await supabase.storage
                    .from('Live Social')
                    .upload(objectPath, bytes, {
                      contentType,
                      upsert: false,
                    });

                  if (uploadError) throw uploadError;

                  const { data: urlData } = supabase.storage
                    .from('Live Social')
                    .getPublicUrl(objectPath);

                  if (!urlData.publicUrl) {
                    throw new Error('Profile photo URL unavailable.');
                  }

                  savedAvatarUrl = urlData.publicUrl;
                }
                                // PROFILE_COVER_UPLOAD_V1
                let savedCoverUrl = profileCover;

                if (savedCoverUrl && !/^https?:\/\//i.test(savedCoverUrl)) {
                  const extension = (
                    savedCoverUrl.split('?')[0].match(/\.(jpg|jpeg|png|webp)$/i)?.[1] ?? 'jpg'
                  ).toLowerCase();

                  const contentType =
                    extension === 'png' ? 'image/png' :
                    extension === 'webp' ? 'image/webp' :
                    'image/jpeg';

                  const response = await fetch(savedCoverUrl);
                  if (!response.ok) throw new Error('Unable to read cover image.');

                  const bytes = await response.arrayBuffer();
                  if (!bytes.byteLength) throw new Error('Cover image is empty.');

                  const objectPath = `${userId}/covers/${Date.now()}.${extension}`;

                  const { error: uploadError } = await supabase.storage
                    .from('Live Social')
                    .upload(objectPath, bytes, {
                      contentType,
                      upsert: false,
                    });

                  if (uploadError) throw uploadError;

                  const { data: urlData } = supabase.storage
                    .from('Live Social')
                    .getPublicUrl(objectPath);

                  if (!urlData.publicUrl) {
                    throw new Error('Cover image URL unavailable.');
                  }

                  savedCoverUrl = urlData.publicUrl;
                }
const { error: profileError } = await supabase
                  .from('profiles')
                  .update({
                    display_name: profileName,
                    username: profileUsername.trim().toLowerCase(),
                    bio: profileBio,
                    avatar_url: savedAvatarUrl,
                    cover_url: savedCoverUrl,
                  })
                  .eq('id', userId);

                if (profileError) {
                  console.log(
                    'PROFILE_SUPABASE_SAVE_ERROR:',
                    profileError.message
                  );
                  return;
                }

                await AsyncStorage.setItem(
                  'liveSocialProfile:' + userId,
                  JSON.stringify({
                    location: profileLocation,
                    gender: profileGender,
                    image: profileImage,
                    cover: savedCoverUrl,
                  })
                );


                setIsEditingProfile(false);

                console.log('PROFILE_ACCOUNT_SAVE_OK:', { userId });
              } catch (error) {
                console.log('PROFILE_SAVE_ERROR:', error);
                  Alert.alert(
                    'Profile Save Failed',
                    error instanceof Error ? error.message : String(error)
                  );
              }
            }}
            style={{
              height: 52,
              marginTop: 28,
              borderRadius: 14,
              backgroundColor: '#19F45B',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#031006', fontSize: 16, fontWeight: '800' }}>
              Done
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const gifterProgress = getGifterLevelProgress(gifterLifetimeCoins);
  const displayName = profileName;
  const displayUsername = profileUsername;

  // LIVEXA_SHARED_PROFILE_SHARE_V1
  const handleShareProfile = async () => {
    if (shareProfileLock.current) return;

    if (!isOwnProfile || !profileUserId || profileUserId !== userId) {
      return;
    }

    shareProfileLock.current = true;

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || auth.user?.id !== profileUserId) {
        throw new Error('Account session changed.');
      }

      const { data: verifiedProfile, error: profileError } =
        await supabase
          .from('profiles')
          .select('username')
          .eq('id', auth.user.id)
          .maybeSingle();

      if (profileError) throw profileError;

      const username =
        typeof verifiedProfile?.username === 'string'
          ? verifiedProfile.username.trim().replace(/^@+/, '')
          : '';

      if (!username || username.toLowerCase().startsWith('anon_')) {
        Alert.alert(
          'Share Profile',
          'Please set your username before sharing your profile.'
        );
        return;
      }

      await Share.share({
        title: 'LIVEXA Profile',
        message: `Find me on LIVEXA: @${username}`,
      });

    } catch (error) {
      console.warn('LIVEXA_PROFILE_SHARE_ERROR:', error);

      Alert.alert(
        'Unable to share profile',
        'Please try again.'
      );
    } finally {
      shareProfileLock.current = false;
    }
  };
  const displayBio = profileBio;

  return (
    <View style={{ flex: 1, backgroundColor: '#020506' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
      >
        {/* LIVEXA_BF03_COMPACT_PROFILE_V1 */}
        <View style={{ backgroundColor: '#020506', paddingHorizontal: 18, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) + 4 : 12 }}>
          <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {isOwnProfile ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="play-outline" size={25} color="#19F45B" />
                <Text style={{ color: '#FFFFFF', fontSize: 21, fontWeight: '900' }}>LIVEXA</Text>
              </View>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => onBack?.()} style={{ width: 40, height: 42, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chevron-back" size={27} color="#FFFFFF" />
              </Pressable>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {!isOwnProfile &&
                isFollowing &&
                !!profileUserId &&
                profileUserId === userId && (
                  <Pressable
                    disabled={followBusy}
                    onPress={() => setNotificationHostId(profileUserId)}
                    accessibilityRole="button"
                    accessibilityLabel="Account notification preferences"
                    style={{
                      width: 38,
                      height: 42,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name="notifications-outline"
                      size={27}
                      color="#19F45B"
                    />
                  </Pressable>
              )}

              {notificationHostId &&
                notificationHostId === userId &&
                notificationHostId === profileUserId &&
                !isOwnProfile &&
                isFollowing && (
                  <LivexaHostNotificationSheet
                    key={notificationHostId}
                    visible={true}
                    hostId={notificationHostId}
                    onClose={() => setNotificationHostId(null)}
                  />
              )}
              {isOwnProfile && profileUserId === userId && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Settings and privacy"
                  onPress={() => {
                    setShowProfileSettings(true);
                    onSettingsVisibilityChange?.(true);
                  }}
                  style={{ width: 38, height: 42, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="menu-outline" size={27} color="#19F45B" />
                </Pressable>
              )}
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8, marginBottom: 16 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={2} style={{ color: '#FFFFFF', fontSize: 26, lineHeight: 32, fontWeight: '900' }}>{displayName || 'Profile'}</Text>
              {displayUsername ? <Text numberOfLines={1} style={{ color: '#C7CDD2', fontSize: 14, marginTop: 4 }}>@{displayUsername}</Text> : null}
            </View>
            <View style={{ width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderColor: '#19F45B', backgroundColor: '#07100C', padding: 3 }}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} resizeMode="cover" style={{ width: '100%', height: '100%', borderRadius: 43 }} />
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person-outline" size={38} color="#697580" /></View>
              )}
            </View>
          </View>

          {/* Three equal stats columns, kept on one line */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            {[
              [profileStats.following, 'Following'],
              [visibleFollowerCount, 'Followers'],
              [profileStats.likes, 'Likes'],
            ].map(([value, label], index) => (
              <React.Fragment key={label}>
                {index > 0 ? <View style={{ width: 1, height: 38, backgroundColor: 'rgba(174,184,192,0.38)', marginHorizontal: 8 }} /> : null}
                <Pressable
                   disabled={label === 'Likes'}
                   onPress={() => {
                     if (label === 'Followers' || label === 'Following') {
                       setFollowListTab(label as 'Followers' | 'Following');
                       setFollowListVisible(true);
                     }
                   }}
                   style={{ flex: 1, minWidth: 0, alignItems: 'center' }}
                 >
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: '#FFFFFF', fontSize: 19, lineHeight: 23, fontWeight: '900' }}>
                    {profileStatsReady ? Number(value).toLocaleString() : '\u2014'}
                  </Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: '#D0D5D9', fontSize: 12, lineHeight: 17, marginTop: 2 }}>
                    {label}
                  </Text>
                </Pressable>
              </React.Fragment>
            ))}
          </View>

          {displayBio ? (
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 14,
                lineHeight: 20,
                textAlign: 'center',
                marginBottom: 4,
              }}
            >
              {displayBio}
            </Text>
          ) : null}
        </View>

        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            paddingHorizontal: 18,
            marginTop: 12,
          }}
        >
          {!isOwnProfile && (
          <Pressable onPress={handleProfileFollow}
            disabled={followBusy || !followButtonReady}
            accessibilityRole="button"
            accessibilityState={{ disabled: followBusy || !followButtonReady, busy: followBusy }}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 12,
              backgroundColor: followButtonSelected ? '#111C18' : '#19F45B',
              borderWidth: 1,
              borderColor: followButtonSelected ? '#315340' : '#19F45B',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !followButtonReady && !followBusy ? 0.65 : 1,
            }}
          >
            <Text
              style={{
                color: followButtonSelected ? '#19F45B' : '#021006',
                fontSize: 14,
                fontWeight: '700',
              }}
            >{followButtonLabel}</Text>
          </Pressable>
          )}

          {!isOwnProfile && (
          <Pressable
            onPress={() => profileUserId && onMessage?.(profileUserId)}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 12,
              backgroundColor: '#141B22',
              borderWidth: 1,
              borderColor: '#303D47',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 6,
            }}
          >
            <Ionicons name="paper-plane" size={17} color="#FFFFFF" />
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: '700',
              }}
            >
              Message
            </Text>
          </Pressable>
          )}

          {isOwnProfile && (
          <Pressable
            onPress={() => setIsEditingProfile(true)}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            style={{
              flex: 1,
              height: 44,
              borderRadius: 10,
              backgroundColor: '#192128',
              borderWidth: 1,
              borderColor: '#34414A',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: '800',
              }}
            >
              Edit profile
            </Text>
          </Pressable>
          )}
          {isOwnProfile && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share profile"
              onPress={handleShareProfile}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 10,
                backgroundColor: '#192128',
                borderWidth: 1,
                borderColor: '#34414A',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 7,
              }}
            >
              <Ionicons
                name="share-outline"
                size={17}
                color="#FFFFFF"
              />
              <Text style={{
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: '800',
              }}>
                Share profile
              </Text>
            </Pressable>
          )}
        </View>

        <View
          style={{
            flexDirection: 'row',
            marginTop: 12,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: '#172126',
          }}
        >
          {tabs.filter(tab =>
            (tab.label !== 'Private' && tab.label !== 'Favorites') || canViewPrivateCollection
          ).map((tab) => {
            const isActive = activeProfileTab === tab.label;

            return (
              <Pressable
                key={tab.label}
                onPress={() => setActiveProfileTab(tab.label)}
                style={{
                  flex: 1,
                  height: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={22}
                  color={isActive ? '#FFFFFF' : '#8A949C'}
                />

                <Text
                  style={{
                    color: isActive ? '#FFFFFF' : '#8A949C',
                    fontSize: 14,
                    fontWeight: isActive ? '800' : '600',
                    marginTop: 5,
                  }}
                >
                  {tab.label}
                </Text>

                {isActive && (
                  <View
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      width: '82%',
                      height: 3,
                      borderRadius: 3,
                      backgroundColor: '#19F45B',
                    }}
                  />
                )}
              </Pressable>
            );
          })}
        </View>

        {(
          activeProfileTab === 'Videos' ||
          (
            activeProfileTab === 'Private' &&
            canViewPrivateCollection
          )
        ) && (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              backgroundColor: '#020506',
            }}
          >
            {displayedProfilePosts.map((post) => {
              const imageUri = post.thumbnail_url || null;

              return (
                <Pressable
                  key={post.id}
                  onPress={async () => {
                    try {
                      const [resolved] = await resolveVideoPosts([post]);

                      if (!resolved?.video_url) {
                        Alert.alert('Video unavailable');
                        return;
                      }

                      setSelectedProfilePost(resolved);
                    } catch {
                      Alert.alert('Video unavailable', 'Please try again.');
                    }
                  }}
                  style={{
                    width: '33.3333%',
                    aspectRatio: 0.73,
                    padding: 1,
                  }}
                >
                  {imageUri ? (
                    <Image
                      source={{ uri: imageUri }}
                      resizeMode="cover"
                      style={{
                        width: '100%',
                        height: '100%',
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        width: '100%',
                        height: '100%',
                        backgroundColor: '#0B1216',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name="play-circle-outline" size={38} color="#19F45B" />
                    </View>
                  )}
                  {post.visibility === 'only_me' && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 7,
                        paddingVertical: 5,
                        borderRadius: 9,
                        backgroundColor: 'rgba(0,0,0,0.75)',
                      }}
                    >
                      <Ionicons name="lock-closed" size={12} color="#19F45B" />
                      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '700' }}>
                        Only me
                      </Text>
                    </View>
                  )}

                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute', display: 'none',
                      right: 8,
                      bottom: 8,
                      backgroundColor: 'rgba(0,0,0,0.55)',
                      borderRadius: 12,
                      padding: 3,
                    }}
                  >
                    <Ionicons name="play" size={16} color="#FFFFFF" />
                  </View>
                                  {typeof post.views_count === 'number' &&
                    Number.isFinite(post.views_count) &&
                    post.views_count >= 0 && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: 5,
                        bottom: 6,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 5,
                        paddingVertical: 3,
                        borderRadius: 5,
                        backgroundColor: 'rgba(0,0,0,0.30)',
                      }}
                    >
                      <Ionicons
                        name="play-outline"
                        size={15}
                        color="#19F45B"
                      />
                      <Text
                        style={{
                          color: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: '700',
                          textShadowColor: '#000000',
                          textShadowOffset: {
                            width: 0,
                            height: 1,
                          },
                          textShadowRadius: 4,
                        }}
                      >
                        {post.views_count >= 1000000
                          ? (Math.floor(post.views_count / 100000) / 10)
                              .toString() + 'M'
                          : post.views_count >= 1000
                            ? (Math.floor(post.views_count / 100) / 10)
                                .toString() + 'K'
                            : post.views_count.toString()}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}

            {!profileLoading && displayedProfilePosts.length === 0 && (
              <View
                style={{
                  width: '100%',
                  minHeight: 260,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={profileLocked || activeProfileTab === "Private" ? "lock-closed-outline" : "videocam-outline"} size={42} color="#19F45B" />
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: 17,
                    fontWeight: '800',
                    marginTop: 14,
                  }}
                >
                  {profileLocked
                    ? "This account is private"
                    : activeProfileTab === "Private"
                      ? "No private videos yet"
                      : "No videos yet"}
                </Text>
              </View>
            )}
          </View>
        )}

        {activeProfileTab === 'Reposts' && (
          <View style={{flexDirection:'row',flexWrap:'wrap'}}>
            {profileLocked ? <Text style={{color:'#FFFFFF',textAlign:'center',width:'100%',padding:30}}>This account is private</Text>
            : repostCatalogLoading ? <ActivityIndicator color="#19F45B" style={{width:'100%',marginTop:30}}/>
            : repostCatalogError ? <Pressable style={{width:'100%',padding:30}} onPress={()=>setRepostCatalogRevision(n=>n+1)}><Text style={{color:'#FFFFFF',textAlign:'center'}}>Reposts unavailable. Tap to retry.</Text></Pressable>
            : !repostCatalog.length ? <Text style={{color:'#FFFFFF',textAlign:'center',width:'100%',padding:30}}>No reposted videos yet</Text>
            : repostCatalog.map(post => (
              <Pressable key={post.id} style={{width:'33.3333%',aspectRatio:0.73,padding:1}} onPress={async()=>{
                if (!(await openRepostVideo(post.id))) Alert.alert('Video unavailable');
              }}>
                {post.thumbnail_url ? <Image source={{uri:post.thumbnail_url}} style={{width:'100%',height:'100%'}} resizeMode="cover"/> : <View style={{flex:1,backgroundColor:'#101820',alignItems:'center',justifyContent:'center'}}><Ionicons name="play-outline" size={28} color="#FFFFFF"/></View>}
              </Pressable>
            ))}
          </View>
        )}
        {activeProfileTab === 'Favorites' && canViewPrivateCollection && (
          <View style={{flexDirection:'row',flexWrap:'wrap'}}>
            {favoriteLoading ? <ActivityIndicator color="#19F45B" style={{width:'100%',marginTop:30}}/> : favoriteError || !favoritePosts.length ? <Text style={{color:'#FFFFFF',textAlign:'center',width:'100%',padding:30}}>{favoriteError ? 'Unable to load favorites. Reopen this tab.' : 'No favorite videos yet'}</Text> : favoritePosts.map(post => (
              <Pressable key={post.id} style={{width:'33.3333%',aspectRatio:0.73,padding:1}} onPress={async()=>{
                const auth=await supabase.auth.getUser();
                if(auth.data.user?.id!==userId)return;
                const permission=await supabase.rpc('livexa_can_view_video_post',{p_post_id:post.id});
                if(permission.error || permission.data!==true){Alert.alert('Video unavailable');return;}
                onOpenFavoritePost?.(post.id);
              }}>
                {post.thumbnail_url ? <Image source={{uri:post.thumbnail_url}} style={{width:'100%',height:'100%'}} resizeMode="cover"/> : <View style={{flex:1,backgroundColor:'#101820',alignItems:'center',justifyContent:'center'}}><Ionicons name="play-outline" size={28} color="#FFFFFF"/></View>}
              </Pressable>
            ))}
          </View>
        )}
        {/* All selectable profile collections above use real data. */}
        {showProfileMore && (
          <Pressable
            onPress={() => setShowProfileMore(false)}
            style={{
              position: 'absolute',
              top: 68,
              right: 18,
              zIndex: 50,
            }}
          >
            <View
              style={{
                width: 210,
                borderRadius: 16,
                backgroundColor: '#10171B',
                borderWidth: 1,
                borderColor: '#2B363D',
                paddingVertical: 8,
              }}
            >
              <Pressable
                onPress={() => setShowProfileMore(false)}
                style={{ paddingHorizontal: 18, paddingVertical: 14 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>
                  Account Settings
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowProfileMore(false)}
                style={{ paddingHorizontal: 18, paddingVertical: 14 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>
                  Privacy
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowProfileMore(false)}
                style={{ paddingHorizontal: 18, paddingVertical: 14 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>
                  Help & Support
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setShowProfileMore(false);

                  const { error } = await (async () => {
              try {
                await deactivateLivexaPushDevice();
                return await supabase.auth.signOut({
                  scope: 'local'
                });
              } finally {
                finishLivexaPushLogout();
              }
            })();

                  if (error) {
                    console.error('AUTH_LOGOUT_ERROR:', error.message);
                  } else {
                    console.log('AUTH_LOGOUT_OK');
                  }
                }}
                style={{ paddingHorizontal: 18, paddingVertical: 14 }}
              >
                <Text style={{ color: '#FF6B76', fontSize: 15, fontWeight: '800' }}>
                  Log Out
                </Text>
              </Pressable>
            </View>
          </Pressable>
        )}
        <Modal
          visible={!!selectedProfilePost && selectedProfilePost.user_id === userId && !profileLocked}
          animationType="fade"
          presentationStyle="fullScreen"
          onRequestClose={() => { if (!videoManagementLock.current) setSelectedProfilePost(null); }}
        >
          <View style={{ flex: 1, backgroundColor: '#000000' }}>

            {selectedProfilePost?.video_url && !profileLocked && selectedProfilePost.user_id === userId ? (
              <LivexaProfileVideoPager
                posts={
                  displayedProfilePosts.some(
                    post => post.id === selectedProfilePost.id
                  )
                    ? displayedProfilePosts
                    : [selectedProfilePost]
                }
                selectedId={selectedProfilePost.id}
                selectedUri={selectedProfilePost.video_url}
                onSelect={navigateProfileVideo}
                renderActive={preparedPlayer => (
              <ProfilePostVideoPlayer
                key={selectedProfilePost.id}
                postId={selectedProfilePost.id}
                uri={selectedProfilePost.video_url}
                player={preparedPlayer}
                thumbnailUri={selectedProfilePost.thumbnail_url}
                ownerId={selectedProfilePost.user_id}
                ownerAvatar={profileImage}
                ownerName={profileName}
                ownerUsername={profileUsername}
                initialCaption={selectedProfilePost.caption ?? ''}
                visibility={selectedProfilePost.visibility}
                managing={managingVideo}

                onManage={
                  isOwnProfile &&
                  profileUserId === userId &&
                  selectedProfilePost.user_id === userId
                    ? openOwnVideoMenu
                    : undefined
                }
                onOpenProfile={id => {
                  if (videoManagementLock.current) return;
                  setSelectedProfilePost(null);
                  if (id !== userId) onOpenFollowProfile?.(id);
                }}
                onClose={() => {
                  if (!videoManagementLock.current) {
                    setSelectedProfilePost(null);
                  }
                }}
              />
                )}
              />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#FFFFFF' }}>Video URL is unavailable.</Text>
              </View>
            )}
          </View>
        </Modal>
        <Modal visible={!!selectedRepost && activeProfileTab === 'Reposts' && !profileLocked}
          animationType="fade" presentationStyle="fullScreen" onRequestClose={closeRepostVideo}>
          <View style={{flex:1,backgroundColor:'#000000'}}>
            {selectedRepost?.video_url && activeProfileTab === 'Reposts' && !profileLocked && (
              <LivexaProfileVideoPager
                posts={repostCatalog}
                selectedId={selectedRepost.id}
                selectedUri={selectedRepost.video_url}
                onSelect={openRepostVideo}
                renderActive={preparedPlayer=>(
                  <ProfilePostVideoPlayer
                    key={selectedRepost.id}
                    postId={selectedRepost.id}
                    uri={selectedRepost.video_url}
                    player={preparedPlayer}
                    thumbnailUri={selectedRepost.thumbnail_url}
                    ownerId={selectedRepost.user_id}
                    ownerAvatar={selectedRepost.originalCreator?.avatar_url ?? null}
                    ownerName={selectedRepost.originalCreator?.display_name ?? undefined}
                    ownerUsername={selectedRepost.originalCreator?.username ?? undefined}
                    initialCaption={selectedRepost.caption ?? ''}
                    visibility={selectedRepost.visibility}
                    onRepostResult={result=>{
                      if (!result.reposted && result.uid === userId) {
                        setRepostCatalog(previous=>previous.filter(post=>post.id!==result.postId));
                        closeRepostVideo();
                      }
                    }}
                    onOpenProfile={id=>{
                      closeRepostVideo();
                      if (id!==userId) onOpenFollowProfile?.(id);
                    }}
                    onClose={closeRepostVideo}
                  />
                )}
              />
            )}
          </View>
        </Modal>
      </ScrollView>
        <ProfileFollowListScreen
          visible={followListVisible}
          userId={userId ?? ''}
          initialTab={followListTab}
          onClose={() => setFollowListVisible(false)}
          onOpenProfile={(id) => {
            setFollowListVisible(false);
            onOpenFollowProfile?.(id);
          }}
        />
        <LiveSocialSettingsScreen
          visible={showProfileSettings && isOwnProfile && profileUserId === userId}
          onClose={() => { setShowProfileSettings(false); onSettingsVisibilityChange?.(false); }}
          onShareProfile={handleShareProfile}
          onLogout={async () => {
            setShowProfileSettings(false);
            onSettingsVisibilityChange?.(false);
            const { error } = await (async () => {
              try {
                await deactivateLivexaPushDevice();
                return await supabase.auth.signOut({
                  scope: 'local'
                });
              } finally {
                finishLivexaPushLogout();
              }
            })();
            if (error) {
              console.error('AUTH_LOGOUT_ERROR:', error.message);
            } else {
              console.log('AUTH_LOGOUT_OK');
            }
          }}
        />

    </View>
  );
}

function ProfilePostVideoPlayer(
  props: Omit<LivexaProfilePostViewerProps, 'onFirstFrame'>
) {
  const recordWatchFrame = useLivexaWatchHistory(props.postId);

  return (
    <LivexaProfilePostViewer
      {...props}
      onFirstFrame={recordWatchFrame}
    />
  );
}
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#03070B',
  },

  container: {
    flex: 1,
    backgroundColor: '#03070B',
  },

  /* HEADER */

  header: {
    height: 78,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoLive: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: '800',
  },

  logoSocial: {
    color: '#19F45B',
    fontSize: 29,
    fontWeight: '800',
  },

  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  iconButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchIcon: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '300',
  },

  bellIcon: {
    color: '#FFFFFF',
    fontSize: 22,
  },

  crownButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#14120B',
    alignItems: 'center',
    justifyContent: 'center',
  },

  crownIcon: {
    color: '#F4C84A',
    fontSize: 21,
  },

  /* TABS */

  tabs: {
    paddingHorizontal: 18,
    gap: 29,
  },

  tab: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabText: {
    color: '#737B85',
    fontSize: 15,
    fontWeight: '600',
  },

  activeTabText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 32,
    height: 3,
    borderRadius: 3,
    backgroundColor: '#19F45B',
  },

  /* CONTENT */

  content: {
    paddingHorizontal: 8,
    paddingTop: 8,
  },

  featuredCard: {
    width: '100%',
    height: width * 1.22,
    maxHeight: 570,
    minHeight: 450,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0B1117',
    borderWidth: 1,
    borderColor: '#1B2630',
  },

  featuredTop: {
    position: 'absolute',
    zIndex: 5,
    top: 15,
    left: 15,
    right: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  liveBadge: {
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: '#15E94F',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
  },

  liveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },

  categoryButton: {
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(4,8,12,0.86)',
    borderWidth: 1,
    borderColor: '#3B4650',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  categoryIcon: {
    color: '#FFFFFF',
    fontSize: 15,
  },

  categoryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  arrow: {
    color: '#FFFFFF',
    fontSize: 21,
  },

  /* MEDIA */

  mediaArea: {
    flex: 1,
    backgroundColor: '#0D151C',
    alignItems: 'center',
    justifyContent: 'center',
  },

  mediaPlus: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: '#27343F',
    alignItems: 'center',
    justifyContent: 'center',
  },

  plus: {
    color: '#34424D',
    fontSize: 34,
    fontWeight: '200',
  },

  /* SIDE ACTIONS */

  sideActions: {
    position: 'absolute',
    right: 13,
    bottom: 98,
    alignItems: 'center',
    gap: 16,
  },

  sideButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sideIcon: {
    color: '#FFFFFF',
    fontSize: 29,
  },

  moreIcon: {
    color: '#FFFFFF',
    fontSize: 20,
    letterSpacing: 2,
  },

  /* CREATOR */

  creatorArea: {
    position: 'absolute',
    left: 17,
    right: 65,
    bottom: 17,
    flexDirection: 'row',
    alignItems: 'center',
  },

  emptyAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#17222B',
    borderWidth: 1,
    borderColor: '#33414D',
  },

  creatorInfo: {
    marginLeft: 10,
    gap: 7,
  },

  namePlaceholder: {
    width: 115,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#25323D',
  },

  subPlaceholder: {
    width: 175,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#1B2730',
  },

  /* SECTION */

  sectionHeader: {
    height: 70,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
  },

  seeAll: {
    marginLeft: 'auto',
    color: '#9AA3AC',
    fontSize: 14,
    fontWeight: '600',
  },

  /* GRID */

  grid: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 2,
  },

  liveCard: {
    flex: 1,
    height: 205,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0B1218',
    borderWidth: 1,
    borderColor: '#202C36',
  },

  smallLiveBadge: {
    position: 'absolute',
    zIndex: 5,
    top: 8,
    left: 8,
    height: 25,
    paddingHorizontal: 7,
    borderRadius: 7,
    backgroundColor: '#14DF4D',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  smallDot: {
    width: 6,
    height: 6,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },

  smallLiveText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },

  smallMedia: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#101920',
  },

  smallPlus: {
    color: '#283640',
    fontSize: 24,
  },

  smallInfo: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 11,
    gap: 6,
  },

  smallName: {
    width: '70%',
    height: 9,
    borderRadius: 5,
    backgroundColor: '#25323C',
  },

  smallSub: {
    width: '45%',
    height: 7,
    borderRadius: 4,
    backgroundColor: '#1B2730',
  },

  /* BOTTOM NAV */

  bottomNav:{height:82,paddingHorizontal:8,paddingTop:5,paddingBottom:10,backgroundColor:'#05090D',borderTopWidth:1,borderTopColor:'rgba(54,70,80,0.55)',borderTopLeftRadius:22,borderTopRightRadius:22,flexDirection:'row',alignItems:'center',justifyContent:'space-around'},bottomNavAndroid:{paddingBottom:8,marginBottom:0},navItem:{flex:1,height:64,alignItems:'center',justifyContent:'center',gap:4},navIcon: {
    color: '#7D8791',
    fontSize: 22,
  },

  navLabel:{color:'#AAB2BC',fontSize:11,fontWeight:'600'},activeNav: {
    color: '#19F45B',
  },

  multiGuestScreen:{flex:1,backgroundColor:'#05070A'},
  multiGuestTop:{position:'absolute',top:38,left:14,right:14,zIndex:20},
  multiGuestProfile:{flexDirection:'row',alignItems:'center'},multiGuestAvatar:{width:44,height:44,borderRadius:22,backgroundColor:'#202830',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#3A444E'},
  multiGuestProfileInfo:{marginLeft:9},
  multiGuestNameRow:{flexDirection:'row',alignItems:'center',gap:5},
  multiGuestName:{color:'#FFFFFF',fontSize:15,fontWeight:'800'},
  multiGuestMeta:{color:'#19F45B',fontSize:11,fontWeight:'800',marginTop:2},
  multiGuestFollow:{marginLeft:7,paddingHorizontal:10,paddingVertical:6,borderRadius:14,backgroundColor:'#FE2C55'},
  multiGuestFollowText:{color:'#FFFFFF',fontSize:10,fontWeight:'800'},
  multiGuestTopActions:{flexDirection:'row',alignItems:'center',marginTop:12,gap:8},
  multiGuestPill:{height:34,paddingHorizontal:11,borderRadius:17,backgroundColor: 'transparent',borderWidth: 0,borderColor:'rgba(255,245,170,1)',flexDirection:'row',alignItems:'center',gap:6,shadowColor:'#FFD60A',shadowOpacity: 0,shadowRadius:8,shadowOffset:{width:0,height:2},elevation: 0},
  multiGuestExplore:{height:34,paddingHorizontal:11,borderRadius:17,backgroundColor: 'transparent',borderWidth: 0,borderColor:'rgba(255,180,215,1)',flexDirection:'row',alignItems:'center',gap:5,shadowColor:'#FF2D8D',shadowOpacity: 0,shadowRadius:8,shadowOffset:{width:0,height:2},elevation: 0},
  multiGuestPillText:{color:'#FFFFFF',fontSize:12,fontWeight:'700'},
  multiGuestClose:{marginLeft:'auto',width:44,height:44,borderRadius:22,backgroundColor:'rgba(0,0,0,0.55)',alignItems:'center',justifyContent:'center'},

  // MULTIGUEST_FULL_WIDTH_V2
  multiGuestStage:{height:cinematicCameraEnd(width)+50,paddingTop: width * 0.333 + 40,
    // MULTIGUEST_STAGE_MOVE_UP_V1
    transform: [{ translateY: -50 }],paddingBottom:0,paddingHorizontal:0,flexDirection:'row',gap:6},
  multiGuestHost:{width:'55%',borderRadius:16,overflow:'hidden',backgroundColor:'#081D22',borderWidth:1,borderColor:'rgba(65,191,165,0.55)',position:'relative'},
  multiGuestEmpty:{flex:1,alignItems:'center',justifyContent:'center'},
  multiGuestHostBadge:{position:'absolute',left:9,bottom:9,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,paddingVertical:6,borderRadius:13,backgroundColor:'rgba(0,0,0,0.58)'},
  multiGuestHostBadgeText:{color:'#FFFFFF',fontSize:11,fontWeight:'700'},

  multiGuestGrid:{flex:1,flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignContent:'space-between',gap:0},
  multiGuestSlot:{width:'48.5%',height:'31.8%',borderRadius:13,backgroundColor:'rgba(8,37,39,0.94)',borderWidth:1,borderColor:'rgba(65,191,165,0.48)',alignItems:'center',justifyContent:'center'},
  multiGuestSlotPlus:{width:42,height:42,borderRadius:21,backgroundColor:'rgba(20,83,77,0.62)',borderWidth:1,borderColor:'rgba(89,224,185,0.35)',alignItems:'center',justifyContent:'center'},
  multiGuestInvite:{color:'#B9D5E8',fontSize:10,fontWeight:'700',marginTop:7},

  // MULTIGUEST_HOST_COMMENTS_MATCH_V1
  multiGuestComments:{position:'absolute',left:14,right:14,top:cinematicCameraEnd(width)+8,bottom:108,overflow:'hidden',justifyContent:'flex-end',zIndex:45},
  multiGuestEmptyComment:{color:'#7F8993',fontSize:12},

  multiGuestBottom:{position:'absolute',left:14,right:14,bottom:14,flexDirection:'row',alignItems:'flex-end',gap:8},
  multiGuestInput:{flex:1,minHeight:46,borderRadius:23,backgroundColor:'rgba(255,255,255,0.10)',borderWidth:1,borderColor:'rgba(255,255,255,0.16)',paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  multiGuestInputText:{color:'#858E97',fontSize:13},
  multiGuestAction:{width:43,alignItems:'center',justifyContent:'center',gap:3},
  multiGuestActionText:{color:'#FFFFFF',fontSize:9,fontWeight:'600'},
  soloLiveScreen:{flex:1,backgroundColor:'#05070A'},
  soloLiveTop:{position:'absolute',top:18,left:16,right:16,zIndex:10},
  soloLiveTitle:{color:'#FFFFFF',fontSize:16,fontWeight:'800',letterSpacing:1},
  soloLiveCenter:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:35},
  soloLiveMainText:{color:'#FFFFFF',fontSize:24,fontWeight:'800',marginTop:14},
  soloLiveSubText:{color:'#AAB2BC',fontSize:14,textAlign:'center',lineHeight:21,marginTop:8},
  soloLiveBottom:{position:'absolute',left:16,right:16,bottom:24,flexDirection:'row',alignItems:'center',gap:18},
  soloLiveComment:{flex:1,height:44,borderRadius:22,backgroundColor:'rgba(255,255,255,0.10)',borderWidth:1,borderColor:'rgba(255,255,255,0.16)',color:'#8E969F',paddingHorizontal:18,paddingTop:12,fontSize:14},  createButton:{width:54,height:48,borderRadius:17,backgroundColor:'#19F45B',borderWidth:1,borderColor:'rgba(255,255,255,0.7)',alignItems:'center',justifyContent:'center',elevation:10,shadowColor:'#19F45B',shadowOpacity:0.38,shadowRadius:10,shadowOffset:{width:0,height:3}},createPlus: {
    color: '#031008',
    fontSize: 30,
    fontWeight: '300',
    lineHeight: 34,
  },
});






































































































































































function DelayedMultiGuestLiveKitRoom({
  roomName,
  children,
}: {
  roomName: string;
  children: Parameters<typeof PKLiveKitRoom>[0]['children'];
}) {
  const [readyScope, setReadyScope] = useState<string | null>(null);
  const multiLaunchRef = useRef<LiveLaunchTicket | null>(null);

  useEffect(() => {
    let active = true;
    const deadline = Date.now() + 2000;
    setReadyScope(null);
    multiLaunchRef.current?.cancel();
    multiLaunchRef.current = null;
    // Keep the existing native camera-release guard; use its wait for token work.
    if (roomName) void supabase.auth.getSession().then(({data, error}) => {
      if (!active || error || !data.session?.user.id || Date.now() >= deadline) return;
      multiLaunchRef.current = startLiveLaunchTicket(data.session.user.id, roomName);
    }).catch(() => {});
    const timer = setTimeout(() => setReadyScope(roomName), 2000);
    return () => {
      active = false; clearTimeout(timer);
      multiLaunchRef.current?.cancel(); multiLaunchRef.current = null;
    };
  }, [roomName]);

  if (readyScope !== roomName) {
    return (
      <View style={{
        flex: 1,
        backgroundColor: '#05070A',
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        <ActivityIndicator size="small" color="#19F45B" accessibilityLabel="Preparing Multi-Guest LIVE" />
      </View>
    );
  }

  return (
    <PKLiveKitRoom roomName={roomName} launchTicket={multiLaunchRef.current ?? undefined}>
      {children}
    </PKLiveKitRoom>
  );
}
