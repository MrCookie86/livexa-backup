import React, { useEffect } from 'react';
import { useRoomContext } from '@livekit/react-native';
import { ParticipantEvent } from 'livekit-client';

type Props = {
  onController: (toggle: (() => Promise<void>) | null) => void;
  onStatus: (enabled: boolean) => void;
};

export default function SoloHostMicBridge({
  onController,
  onStatus,
}: Props) {
  const room = useRoomContext();
  const participant = room.localParticipant;

  useEffect(() => {
    const sync = () => {
      onStatus(participant.isMicrophoneEnabled);
    };

    const toggle = async () => {
      await participant.setMicrophoneEnabled(
        !participant.isMicrophoneEnabled
      );
      sync();
    };

    participant.on(ParticipantEvent.TrackMuted, sync);
    participant.on(ParticipantEvent.TrackUnmuted, sync);

    onController(toggle);
    sync();

    return () => {
      participant.off(ParticipantEvent.TrackMuted, sync);
      participant.off(ParticipantEvent.TrackUnmuted, sync);
      onController(null);
    };
  }, [participant, onController, onStatus]);

  return null;
}
