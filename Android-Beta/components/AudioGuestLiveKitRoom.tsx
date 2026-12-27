import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { AudioSession, LiveKitRoom } from '@livekit/react-native';
import LivexaLiveBandwidthBridge from './LivexaLiveBandwidthBridge';
import { useLivexaLiveRecovery } from './useLivexaLiveRecovery';
import LivexaLiveRecoveryBridge from './LivexaLiveRecoveryBridge';

type Props = {
  roomName: string;
  children: React.ReactNode;
};

export default function AudioGuestLiveKitRoom(props: Props) {
  return <ScopedAudioGuestLiveKitRoom key={props.roomName} {...props} />;
}
function ScopedAudioGuestLiveKitRoom({ roomName, children }: Props) {
  const recovery = useLivexaLiveRecovery({ roomName, expectedRole: 'guest' });
  const { connection, status, error, attempt } = recovery;

  useEffect(() => {
    void AudioSession.startAudioSession();

    return () => {
      void AudioSession.stopAudioSession();
    };
  }, []);

  if (error) {
    return (
      <View style={{ padding: 20 }}>
        <Text style={{ color: '#FF6666' }} onPress={status === 'retry' ? recovery.retry : undefined}>{error}</Text>
      </View>
    );
  }

  if (!connection) {
    return (
      <View style={{ padding: 20 }}>
        <ActivityIndicator color="#19F45B" />
        <Text style={{ color: '#FFFFFF', marginTop: 10 }}>
          {status === 'recovering' ? 'Reconnecting audio guest…' : 'Connecting audio guest…'}
        </Text>
      </View>
    );
  }

  return (
    <LiveKitRoom
      key={attempt}
      onConnected={recovery.onConnected}
      onDisconnected={recovery.onDisconnected}
      serverUrl={connection.wsUrl}
      token={connection.token}
      connect
      audio={false}
      video={false}
      options={{ adaptiveStream: true, dynacast: true }}
    >
      <LivexaLiveBandwidthBridge />
      {children}
      <LivexaLiveRecoveryBridge recovering={status === 'recovering'}
        onReconnecting={recovery.onReconnecting} onReconnected={recovery.onConnected}
        onDisconnected={recovery.onDisconnected} />
    </LiveKitRoom>
  );
}


