import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoomContext } from '@livekit/react-native';
import { ParticipantEvent } from 'livekit-client';

export default function SoloHostMicControl() {
  const room = useRoomContext();
  const participant = room.localParticipant;
  const [enabled, setEnabled] = useState(participant.isMicrophoneEnabled);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sync = () => setEnabled(participant.isMicrophoneEnabled);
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
    setBusy(true);
    try {
      await participant.setMicrophoneEnabled(!participant.isMicrophoneEnabled);
      setEnabled(participant.isMicrophoneEnabled);
    } catch (error: any) {
      Alert.alert('Microphone', error?.message ?? 'Microphone control failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{
      position: 'absolute',
      bottom: 12,
      left: 14,
      zIndex: 60,
      alignItems: 'center',
    }}>
      <Pressable
        onPress={toggleMic}
        disabled={busy}
        style={{
          width: 48, height: 48, borderRadius: 24,
          backgroundColor: 'rgba(18,13,30,0.82)',
          borderWidth: 1,
          borderColor: enabled ? '#A855F7' : '#FE2C55',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={enabled ? 'mic' : 'mic-off'}
          size={25}
          color={enabled ? '#FFFFFF' : '#FE2C55'}
        />
      </Pressable>
      <Text style={{
        color: '#FFFFFF',
        fontSize: 10,
        marginTop: 5,
        fontWeight: '700',
      }}>
        {enabled ? 'Mic On' : 'Muted'}
      </Text>
    </View>
  );
}
