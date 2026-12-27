import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useTracks, VideoTrack } from '@livekit/react-native';
import { Track } from 'livekit-client';

export default function SoloHostVideoStage({ mirror = false }: { mirror?: boolean }) {
  const tracks = useTracks(
    [Track.Source.Camera],
    { onlySubscribed: false }
  );

  const localTrack = tracks.find(
    track => track.participant?.isLocal &&
             track.source === Track.Source.Camera && !!track.publication?.track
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
        <ActivityIndicator color="#19F45B" size="small" style={styles.placeholder} accessibilityLabel="Starting camera" />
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
    position: 'absolute',
    top: '50%',
    alignSelf: 'center',
  },
});
