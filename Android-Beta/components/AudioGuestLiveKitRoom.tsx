import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { AudioSession, LiveKitRoom } from '@livekit/react-native';
import {
  getLiveKitConnection,
  type LiveKitConnection,
} from './LiveKitTokenClient';

type Props = {
  roomName: string;
  children: React.ReactNode;
};

export default function AudioGuestLiveKitRoom({
  roomName,
  children,
}: Props) {
  const [connection, setConnection] =
    useState<LiveKitConnection | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    setConnection(null);
    setError('');

    getLiveKitConnection(roomName)
      .then(result => {
        if (result.role !== 'guest') {
          throw new Error('Audio Guest permission required');
        }

        if (mounted) setConnection(result);
      })
      .catch(err => {
        if (mounted) {
          setError(err?.message || 'Unable to join audio guest room');
        }
      });

    return () => {
      mounted = false;
    };
  }, [roomName]);

  useEffect(() => {
    void AudioSession.startAudioSession();

    return () => {
      void AudioSession.stopAudioSession();
    };
  }, []);

  if (error) {
    return (
      <View style={{ padding: 20 }}>
        <Text style={{ color: '#FF6666' }}>{error}</Text>
      </View>
    );
  }

  if (!connection) {
    return (
      <View style={{ padding: 20 }}>
        <ActivityIndicator color="#19F45B" />
        <Text style={{ color: '#FFFFFF', marginTop: 10 }}>
          Connecting audio guest...
        </Text>
      </View>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={connection.wsUrl}
      token={connection.token}
      connect
      audio={false}
      video={false}
      options={{ adaptiveStream: true, dynacast: true }}
    >
      {children}
    </LiveKitRoom>
  );
}


