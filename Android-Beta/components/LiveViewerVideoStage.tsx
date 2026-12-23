// LIVEXA_ANDROID_IDENTITY_COMPATIBILITY_V1
import { matchesLiveAccount } from './LivexaLiveIdentity';
import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { useTracks, VideoTrack } from '@livekit/react-native';
import { Track } from 'livekit-client';

type Props = {
  hostId: string;
  avatarUrl?: string | null;
};

export default function LiveViewerVideoStage({ hostId, avatarUrl }: Props) {
  const tracks = useTracks(
    [Track.Source.Camera],
    { onlySubscribed: false }
  );

  React.useEffect(() => {
    console.log('[VIEWER_CAMERA_TRACKS]', tracks.map(t => ({
      identity: t.participant?.identity,
      source: t.source,
      subscribed: t.publication?.isSubscribed,
      hasTrack: !!t.publication?.track
    })));
  }, [tracks]);
  const hostTrack =
    tracks.find(
      track =>
        track.source === Track.Source.Camera &&
        !track.participant?.isLocal &&
        matchesLiveAccount(track.participant?.identity, hostId)
    ) ??
    tracks.find(
      track =>
        track.source === Track.Source.Camera &&
        !track.participant?.isLocal
    );

  // VIEWER_VIDEO_QUALITY_V1
  React.useEffect(() => {
    const track = hostTrack?.publication?.track;
    if (!track) return;

    const timer = setInterval(async () => {
      try {
        const report = await track.getRTCStatsReport();

        report?.forEach((s: any) => {
          if (s.type === 'inbound-rtp' &&
              (s.kind === 'video' || s.mediaType === 'video')) {
            console.log('[LIVE_VIDEO_QUALITY]', JSON.stringify({
              width: s.frameWidth,
              height: s.frameHeight,
              fps: s.framesPerSecond,
              bytesReceived: s.bytesReceived,
              packetsLost: s.packetsLost,
              framesDropped: s.framesDropped
            }));
          }
        });
      } catch (e) {
        console.warn('[LIVE_VIDEO_QUALITY]', e);
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [hostTrack?.publication?.track]);

  // VIEWER_CAMERA_DP_SYNC_V1
  const cameraReady =
    !!hostTrack?.publication?.track &&
    !hostTrack.publication.isMuted;

  return (
    <View style={styles.container}>
      {cameraReady && hostTrack ? (
        <VideoTrack
          trackRef={hostTrack}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.message}>Camera off</Text>
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#080510',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    color: '#FFFFFF',
    fontSize: 14,
  },
});



