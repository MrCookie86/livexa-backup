import { PK_CAMERA_TOP, pkCameraHeight } from './LivexaPKLayout';
import { cinematicCameraEnd } from './UniversalGiftFrame';
import { LivexaGiftBoundaryView } from './LivexaGiftBannerGeometry';
import { getFollowStatus, performFollowAction } from './LivexaFollowRequestEngine';

function confirmLivexaFollowCancellation(): Promise<boolean> {
  return new Promise(resolve => {
    Alert.alert(
      'Follow request pending',
      'Would you like to cancel your follow request?',
      [
        { text: 'Keep request', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Cancel request', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: false }
    );
  });
}

// LIVEXA_ANDROID_IDENTITY_COMPATIBILITY_V1
import { matchesLiveAccount } from './LivexaLiveIdentity';
import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text, Dimensions, Pressable, Alert, Image, Animated } from 'react-native';
import { useTracks, VideoTrack } from '@livekit/react-native';
import { Track } from 'livekit-client';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import PKOpponentGiftReceiver from './PKOpponentGiftReceiver';

type Props = {
  hostId: string;
  opponentId: string;
  forceHostLeft?: boolean;
  pkLayout?: boolean;
  primaryHostId?: string | null;
  primaryTapScope?: string | null;
  onPrimaryVideoTap?: () => void;
  onOpenHostProfile?: (userId: string) => void;
  giftBadgeHostId?: string | null;
  giftBadgeExcludeRoomName?: string | null;
};

// COHOST_REAL_NAMES_V1
export default function CoHostVideoStage({ hostId, opponentId, onOpenHostProfile, forceHostLeft = false, pkLayout = false, giftBadgeHostId, giftBadgeExcludeRoomName, primaryHostId, primaryTapScope, onPrimaryVideoTap }: Props) {
  // COHOST_REAL_DP_FALLBACK_V1
  const [names, setNames] = useState<Record<string, string>>({});
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  // COHOST_REAL_FOLLOW_V1
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [followedIds, setFollowedIds] = useState<string[]>([]);
  const [followLoaded, setFollowLoaded] = useState(false);
  const [followBusyId, setFollowBusyId] = useState<string | null>(null);

  // PK_PRIMARY_TILE_TAP_V1: local camera feedback is not a verified LIVE like.
  const primaryId = primaryHostId !== undefined
    ? primaryHostId
    : forceHostLeft ? hostId : currentUserId;
  const primaryTapRef = useRef<{ key: string; time: number } | null>(null);
  const tapFeedback = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    primaryTapRef.current = null;
    tapFeedback.stopAnimation();
    tapFeedback.setValue(0);
    return () => tapFeedback.stopAnimation();
  }, [primaryId, hostId, opponentId, primaryTapScope, tapFeedback]);

  const handleTileTap = (targetId: string) => {
    // Do not open any profile when the primary participant is not known yet.
    if (!primaryId || ![hostId, opponentId].includes(primaryId) ||
        ![hostId, opponentId].includes(targetId)) return;
    if (targetId !== primaryId) {
      primaryTapRef.current = null;
      onOpenHostProfile?.(targetId);
      return;
    }

    // Viewer callback retains the existing verified double-tap scoring path.
    // Host has no callback, so self-taps are purely local gesture feedback.
    const key = (primaryTapScope ?? '') + ':' + primaryId;
    const now = Date.now();
    const previous = primaryTapRef.current;
    onPrimaryVideoTap?.();
    if (!previous || previous.key !== key || now - previous.time > 320 ||
        now - previous.time < 0) {
      primaryTapRef.current = { key, time: now };
      return;
    }
    primaryTapRef.current = null;
    tapFeedback.stopAnimation();
    tapFeedback.setValue(0);
    Animated.timing(tapFeedback, {
      toValue: 1, duration: 650, useNativeDriver: true,
    }).start();
  };

  const renderTapFeedback = (targetId: string) => targetId === primaryId ? (
    <Animated.View pointerEvents="none" style={{
      ...StyleSheet.absoluteFill,
      alignItems: 'center', justifyContent: 'center', zIndex: 8,
      opacity: tapFeedback.interpolate({ inputRange: [0, 0.15, 0.5, 1], outputRange: [0, 1, 0.85, 0] }),
      transform: [{ scale: tapFeedback.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.15, 1] }) }],
    }}>
      <Ionicons name="heart" size={56} color="#FF528A" />
    </Animated.View>
  ) : null;

  const labelForTile = (targetId: string) => targetId === primaryId
    ? 'Double tap for heart'
    : 'Open opponent LIVE profile';

  useEffect(() => {
    let active = true;

    const loadFollows = async () => {
      setFollowLoaded(false);
      setCurrentUserId(null);
      setFollowedIds([]);

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (!active) return;

      if (authError || !authData.user) return;

      const userId = authData.user.id;

      const { data, error } = await supabase
        .from('profile_follows')
        .select('following_id')
        .eq('follower_id', userId)
        .in('following_id', [hostId, opponentId].filter(Boolean));

      if (!active) return;

      if (error) {
        console.warn('[CoHostFollow]', error.message);
        return;
      }

      setCurrentUserId(userId);
      setFollowedIds((data ?? []).map(row => row.following_id));
      setFollowLoaded(true);
    };

    void loadFollows();

    return () => {
      active = false;
    };
  }, [hostId, opponentId]);

  const followCoHost = async (targetId: string) => {
    if (!followLoaded ||
        !currentUserId ||
        targetId === currentUserId ||
        followedIds.includes(targetId) ||
        followBusyId) return;

    setFollowBusyId(targetId);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || authData.user?.id !== currentUserId) {
        throw new Error('Please sign in again.');
      }

      const status = await getFollowStatus(currentUserId, targetId);

      if (status === 'requested') {
        const cancel = await confirmLivexaFollowCancellation();

        if (!cancel) return;

        await performFollowAction(currentUserId, targetId, 'cancel');
        return;
      }

      const result = status === 'following'
        ? status
        : await performFollowAction(currentUserId, targetId, 'follow');

      if (result === 'requested') {
        Alert.alert('Request sent', 'Waiting for account approval.');
        return;
      }

      if (result === 'following') {
        setFollowedIds(previous =>
          previous.includes(targetId)
            ? previous
            : [...previous, targetId]
        );
      }
    } catch (error: any) {
      Alert.alert(
        'Follow',
        error?.message ?? 'Unable to follow this host.'
      );
    } finally {
      setFollowBusyId(null);
    }
  };

  const renderNameBadge = (targetId: string, side: 'left' | 'right') => {
    const name = names[targetId];
    if (!name) return null;

    const showFollow =
      followLoaded &&
      currentUserId !== null &&
      currentUserId !== targetId &&
      !followedIds.includes(targetId);

    return (
      <View style={[styles.nameBadge, side === 'right' && styles.opponentNameBadge]}>
        <Pressable
          onPress={() => handleTileTap(targetId)}
          disabled={!onOpenHostProfile}
          accessibilityRole="button"
          accessibilityLabel={labelForTile(targetId)}
        >
          <Text style={styles.nameText} numberOfLines={1}>
            {name}
          </Text>
        </Pressable>

        {showFollow && (
          <Pressable
            disabled={followBusyId !== null}
            onPress={() => { void followCoHost(targetId); }}
            hitSlop={8}
            style={styles.followButton}
          >
            <Text style={styles.followText}>
              {followBusyId === targetId ? '...' : '+'}
            </Text>
          </Pressable>
        )}
      </View>
    );
  };


  useEffect(() => {
    let active = true;
    setNames({});
    setAvatars({});

    const loadNames = async () => {
      const ids = [...new Set([hostId, opponentId].filter(Boolean))];
      if (!ids.length) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, username, avatar_url')
        .in('id', ids);

      if (!active) return;

      if (error) {
        console.warn('[CoHostNames]', error.message);
        return;
      }

      const result: Record<string, string> = {};
      const avatarResult: Record<string, string> = {};

      for (const profile of data ?? []) {
        const display = profile.display_name?.trim();
        const username = profile.username?.trim();
        const name = display ||
          (username && !username.toLowerCase().startsWith('anon_')
            ? username : null);

        if (name) result[profile.id] = name;
        if (profile.avatar_url) avatarResult[profile.id] = profile.avatar_url;
      }

      setNames(result);
      setAvatars(avatarResult);
    };

    void loadNames();

    return () => {
      active = false;
    };
  }, [hostId, opponentId]);

  const tracks = useTracks(
    [Track.Source.Camera],
    { onlySubscribed: false }
  );

  // COHOST_LOCAL_LEFT_V1
  // Each authenticated host sees their own camera on the left.
  const leftId = forceHostLeft ? hostId : (primaryId === opponentId ? opponentId : hostId);
  const rightId = leftId === hostId ? opponentId : hostId;

  const leftTrack = tracks.find(
    track => matchesLiveAccount(track.participant?.identity, leftId)
  );

  const rightTrack = tracks.find(
    track => matchesLiveAccount(track.participant?.identity, rightId)
  );

  const renderHostMedia = (
    track: typeof leftTrack,
    participantId: string
  ) => {
    const cameraAvailable =
      !!track &&
      !track.publication?.isMuted &&
      !!track.publication?.track;

    if (cameraAvailable && track) {
      return (
        <VideoTrack
          trackRef={track}
          style={StyleSheet.absoluteFill}
        />
      );
    }

    const avatar = avatars[participantId];

    if (avatar) {
      return (
        <Image
          source={{ uri: avatar }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      );
    }

    return (
      <View style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: '#10121B',
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}>
        <Ionicons
          name="person"
          size={44}
          color="rgba(255,255,255,0.35)"
        />
      </View>
    );
  };

  // COHOST_FOLLOW_TOUCH_FIX_V1
  return (
    <LivexaGiftBoundaryView boundary="camera" style={[styles.stage, pkLayout && {top: PK_CAMERA_TOP, height: pkCameraHeight(width)}]}>
      <View style={styles.panel}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {renderHostMedia(leftTrack, leftId)}
        </View>

        {/* PK_VIDEO_TAP_PROFILE_V1 */}
        {onOpenHostProfile && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => handleTileTap(leftId)}
            accessibilityRole="button"
            accessibilityLabel={labelForTile(leftId)}
          />
        )}
        {renderTapFeedback(leftId)}
        {renderNameBadge(leftId, 'left')}
        {giftBadgeHostId === leftId && (
          <PKOpponentGiftReceiver
            opponentId={leftId}
            excludeRoomName={giftBadgeExcludeRoomName}
            display="badge"
            align="left"
          />
        )}
      </View>

      <View style={styles.panel}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {renderHostMedia(rightTrack, rightId)}
        </View>

        {onOpenHostProfile && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => handleTileTap(rightId)}
            accessibilityRole="button"
            accessibilityLabel={labelForTile(rightId)}
          />
        )}
        {renderTapFeedback(rightId)}
        {renderNameBadge(rightId, 'right')}
        {giftBadgeHostId === rightId && (
          <PKOpponentGiftReceiver
            opponentId={rightId}
            excludeRoomName={giftBadgeExcludeRoomName}
            display="badge"
            align="right"
          />
        )}
      </View>
    </LivexaGiftBoundaryView>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  stage: {
    position: 'absolute',
    top: 146,
    left: 0,
    right: 0,
    height: cinematicCameraEnd(width) - 180,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: '#0B0E15',
  },
  panel: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#110B1D',
  },
  placeholder: {
    color: '#FFFFFF',
    fontSize: 13,
  },
  // COHOST_HOST_B_RIGHT_CORNER_V1
  opponentNameBadge: {
    left: undefined,
    right: 8,
  },
  nameBadge: {
    position: 'absolute',
    bottom: 4,
    left: 8,
    zIndex: 20,
    elevation: 20,
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(5,18,24,0.76)',
  },
  nameText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  followButton: {
    width: 20,
    height: 20,
    marginLeft: 5,
    borderRadius: 10,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  followText: {
    color: '#FF1680',
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 18,
    textAlign: 'center',
  },
});

