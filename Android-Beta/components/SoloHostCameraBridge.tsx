import React, { useEffect } from 'react';
import { useRoomContext } from '@livekit/react-native';
import { LocalVideoTrack, Track } from 'livekit-client';

type Props = {
  onController: (controller: (() => Promise<void>) | null) => void;
  onModeController?: (controller: ((enabled: boolean) => Promise<void>) | null) => void;
};

export default function SoloHostCameraBridge({ onController, onModeController }: Props) {
  const room = useRoomContext();

  useEffect(() => {
    if (!onModeController) return;

    const setCameraMode = async (enabled: boolean) => {
      await room.localParticipant.setCameraEnabled(enabled);
    };

    onModeController(setCameraMode);
    return () => onModeController(null);
  }, [room, onModeController]);

  useEffect(() => {
    const flip = async () => {
      const track = room.localParticipant.getTrackPublication(
        Track.Source.Camera
      )?.track as LocalVideoTrack | undefined;

      if (!track || track.isMuted) {
        throw new Error('LIVE camera is not ready.');
      }

      const current = track.mediaStreamTrack.getSettings?.().facingMode;
      const next = current === 'environment' ? 'user' : 'environment';

      await track.restartTrack({ facingMode: next, resolution: { width: 1280, height: 720, frameRate: 30 } });
    };

    onController(flip);
    return () => onController(null);
  }, [room, onController]);

  return null;
}