// LIVEXA_ANDROID_IDENTITY_COMPATIBILITY_V1
import { matchesLiveAccount } from './LivexaLiveIdentity';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTracks, VideoTrack } from '@livekit/react-native';
import { Track } from 'livekit-client';
import { supabase } from '../supabaseClient';

type Props = {
  hostId: string;
  opponentId?: string;
  side: 'host' | 'opponent';
};

// PK_REAL_DP_FALLBACK_V1
export default function PKLiveVideoTile({
  hostId,
  opponentId,
  side,
}: Props) {
  const participantId =
    side === 'host' ? hostId : opponentId;

  const [profileAvatar, setProfileAvatar] =
    useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setProfileAvatar(null);

    if (!participantId) return;

    const loadAvatar = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', participantId)
        .maybeSingle();

      if (!active) return;

      if (!error) {
        setProfileAvatar(data?.avatar_url || null);
      }
    };

    void loadAvatar();

    return () => {
      active = false;
    };
  }, [participantId]);

  const tracks = useTracks(
    [Track.Source.Camera],
    { onlySubscribed: false }
  );

  const selectedTrack = tracks.find(
    track =>
      track.source === Track.Source.Camera &&
      matchesLiveAccount(track.participant?.identity, participantId)
  );

  const cameraAvailable =
    !!selectedTrack &&
    !selectedTrack.publication?.isMuted &&
    !!selectedTrack.publication?.track;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {cameraAvailable && selectedTrack ? (
        <VideoTrack
          trackRef={selectedTrack}
          style={StyleSheet.absoluteFill}
        />
      ) : profileAvatar ? (
        <Image
          source={{ uri: profileAvatar }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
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
      )}
    </View>
  );
}
