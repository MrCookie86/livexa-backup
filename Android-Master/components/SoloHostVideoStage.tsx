import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { useTracks, VideoTrack } from '@livekit/react-native';
import { Track } from 'livekit-client';

export default function SoloHostVideoStage({ mirror = false }: { mirror?: boolean }) {
  const tracks = useTracks(
    [Track.Source.Camera],
    { onlySubscribed: false }
  );

  console.log('SOLO_HOST_CAMERA:', tracks.map(t => ({
    identity: t.participant?.identity,
    isLocal: t.participant?.isLocal,
    source: t.source,
    hasTrack: !!t.publication?.track
  })));

  const localTrack = tracks.find(
    track => track.participant?.isLocal &&
             track.source === Track.Source.Camera
  );

  return (
    <View style={styles.container}>
      {localTrack ? (
        <VideoTrack
          trackRef={localTrack}
          mirror={mirror}
          style={{ flex: 1, width: "100%", height: "100%" }}
        />
      ) : (
        <Text style={styles.placeholder}>Starting camera...</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, width: "100%", height: "100%",
    backgroundColor: '#000000',
  },
  placeholder: {
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 200,
  },
});
