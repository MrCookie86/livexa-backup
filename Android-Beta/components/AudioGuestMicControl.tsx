import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoomContext } from '@livekit/react-native';
import { ParticipantEvent } from 'livekit-client';

export default function AudioGuestMicControl() {
  const room = useRoomContext();
  const participant = room.localParticipant;

  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sync = () => {
      setEnabled(participant.isMicrophoneEnabled);
    };

    participant.on(ParticipantEvent.TrackMuted, sync);
    participant.on(ParticipantEvent.TrackUnmuted, sync);

    sync();

    return () => {
      participant.off(ParticipantEvent.TrackMuted, sync);
      participant.off(ParticipantEvent.TrackUnmuted, sync);
    };
  }, [participant]);

  const toggleMic = async () => {
    if (busy) return;
    if (!participant.isMicrophoneEnabled &&
        (room.state !== 'connected' || participant.permissions?.canPublish !== true)) return;

    setBusy(true);

    try {
      await participant.setMicrophoneEnabled(
        !participant.isMicrophoneEnabled
      );

      setEnabled(participant.isMicrophoneEnabled);
    } catch (error: any) {
      Alert.alert(
        'Guest Microphone',
        error?.message || 'Unable to change microphone.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ alignItems: 'center', marginBottom: 24 }}>
      <Pressable
        onPress={() => void toggleMic()}
        disabled={busy}
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: '#17252A',
          borderWidth: 2,
          borderColor: enabled ? '#19F45B' : '#FE2C55',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={enabled ? 'mic' : 'mic-off'}
          size={30}
          color={enabled ? '#19F45B' : '#FE2C55'}
        />
      </Pressable>

      <Text style={{
        color: '#FFFFFF',
        marginTop: 9,
        fontWeight: '700',
      }}>
        {enabled ? 'Mic On' : 'Mic Off'}
      </Text>
    </View>
  );
}
