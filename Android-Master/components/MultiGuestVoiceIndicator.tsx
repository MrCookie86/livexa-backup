// LIVEXA_MULTI_GUEST_VOICE_IDENTITY_V1
import { matchesLiveAccount } from './LivexaLiveIdentity';

import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRoomContext } from '@livekit/react-native';
import { RoomEvent, Track } from 'livekit-client';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  userId: string;
  children?: React.ReactNode;
  onToggleMic?: () => void;
  micBusy?: boolean;
};

export default function MultiGuestVoiceIndicator({
  userId,
  children,
  onToggleMic,
  micBusy = false,
}: Props) {
  const room = useRoomContext();
  const [status, setStatus] = useState({
    connected: false,
    micOn: false,
    speaking: false,
  });

  useEffect(() => {
    const update = () => {
      const participant = matchesLiveAccount(
        room.localParticipant.identity,
        userId
      )
        ? room.localParticipant
        : Array.from(room.remoteParticipants.values()).find(
            item => matchesLiveAccount(item.identity, userId)
          );
      const mic = participant?.getTrackPublication(Track.Source.Microphone);

      const connected = !!participant;
      const micOn = connected && !!mic && !mic.isMuted;

      setStatus({
        connected,
        micOn,
        speaking: micOn && !!participant?.isSpeaking,
      });
    };

    const events = [
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.ActiveSpeakersChanged,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
    ];

    events.forEach(event => room.on(event, update));
    update();

    return () => {
      events.forEach(event => room.off(event, update));
    };
  }, [room, userId]);

  return (
    <View pointerEvents="box-none" style={{ alignItems: 'center' }}>
      {children ? (
        <View
          style={{
            borderRadius: 40,
            padding: 3,
            borderWidth: status.speaking ? 3 : 0,
            borderColor: '#19F45B',
            backgroundColor: status.speaking
              ? 'rgba(25,244,91,0.16)'
              : 'transparent',
          }}
        >
          {children}
        </View>
      ) : null}
      {/* MULTIGUEST_SLOT_MIC_CONTROL_V1 */}
      <Pressable
        disabled={!onToggleMic || micBusy}
        onPress={onToggleMic}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        marginTop: 4,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 12,
        backgroundColor: status.speaking
          ? 'rgba(25,244,91,0.24)'
          : 'rgba(0,0,0,0.55)',
        borderWidth: status.speaking ? 1 : 0,
        borderColor: '#19F45B',
      }}
    >
      <Ionicons
        name={status.micOn ? 'mic' : 'mic-off'}
        size={12}
        color={status.speaking ? '#19F45B' : '#FFFFFF'}
      />
      </Pressable>
    </View>
  );
}


