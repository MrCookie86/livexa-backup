import RewardedAdButton from "./RewardedAdButton";
import { WATCH_EARN_DIAGNOSTIC_ENABLED } from "./WatchEarnDiagnosticFlag";
import React from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import LiveAudienceControls from './LiveAudienceControls';

type Props = {
  displayName: string;
  avatarUrl: string | null;
  watchingCount: number | null;
  audienceOrigin?: string | null;
  audienceStream?: string | null;
  likes?: number | null;
  onProfilePress?: () => void;
  onClose: () => void;
  isHost: boolean;
};

export default function SharedLiveHeader({
  displayName,
  avatarUrl,
  watchingCount,
  audienceOrigin,
  audienceStream,
  likes = null,
  onProfilePress,
  onClose,
  isHost,
}: Props) {
  const handleClose = () => {
    if (!isHost) {
      onClose();
      return;
    }

    Alert.alert(
      'End your LIVE?',
      'Your LIVE broadcast will end for all viewers.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'End LIVE', style: 'destructive', onPress: onClose },
      ]
    );
  };

  return (
    <View style={styles.header}>
      <Pressable style={styles.profile} onPress={onProfilePress} disabled={!onProfilePress} accessibilityRole="button" accessibilityLabel="Open LIVE profile">
        <View style={styles.avatar}>
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.avatarImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="person" size={20} color="#FFFFFF" />
          )}
        </View>
        <Text numberOfLines={1} style={styles.name}>
          {displayName?.trim() || 'Live Creator'}
        </Text>
      </Pressable>

      <View style={styles.actions}>
        <View style={styles.pill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>

        {WATCH_EARN_DIAGNOSTIC_ENABLED && !isHost && <RewardedAdButton />}

        {audienceOrigin !== undefined || audienceStream !== undefined ? (
          <LiveAudienceControls origin={audienceOrigin} stream={audienceStream}/>
        ) : watchingCount !== null && (
          <View style={styles.pill}>
            <Ionicons name="eye-outline" size={12} color="#FFFFFF" />
            <Text style={styles.count}>{watchingCount}</Text>
          </View>
        )}

        <Pressable
          onPress={handleClose}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel={isHost ? 'End LIVE' : 'Leave LIVE'}
        >
          <Ionicons name="close" size={23} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* SHARED_LIVE_LIKES_V1 */}
      {likes !== null && (
        <View style={{
          position: 'absolute',
          top: 56,
          left: 8,
          height: 28,
          paddingHorizontal: 9,
          borderRadius: 14,
          backgroundColor: 'rgba(5,10,13,0.72)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.14)',
          flexDirection: 'row',
          alignItems: 'center',
        }}>
          <Ionicons name="heart" size={13} color="#FF4D78" />
          <Text style={{
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '900',
            marginLeft: 5,
          }}>
            {likes.toLocaleString()}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    top: 32,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingRight: 7,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(10,16,20,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    maxWidth: 105,
    flexShrink: 1,
    marginLeft: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pill: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(5,10,13,0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#19F45B',
    marginRight: 6,
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  count: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(5,10,13,0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});


