import React, { useEffect } from 'react';
import { useRoomContext } from '@livekit/react-native';

type Props = {
  cameraEnabled: boolean;
};

export default function MultiGuestHostCameraControl({
  cameraEnabled,
}: Props) {
  const room = useRoomContext();

  useEffect(() => {
    let active = true;

    const syncCamera = async () => {
      try {
        if (!active) return;

        await room.localParticipant.setCameraEnabled(cameraEnabled);
      } catch (error: any) {
        console.warn(
          'MULTI_GUEST_HOST_CAMERA_ERROR:',
          error?.message || error
        );
      }
    };

    void syncCamera();

    return () => {
      active = false;
    };
  }, [room, cameraEnabled]);

  return null;
}
