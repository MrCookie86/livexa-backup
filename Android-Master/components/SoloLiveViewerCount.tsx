// LIVEXA_ANDROID_IDENTITY_COMPATIBILITY_V1
import { resolveLiveAccountId } from './LivexaLiveIdentity';
import React, { useEffect } from 'react';
import { useRoomContext } from '@livekit/react-native';
import { ConnectionState, RoomEvent } from 'livekit-client';

export default function SoloLiveViewerCount({
  onCount,
  excludeHost = false,
  hostId,
}: {
  onCount: (count: number | null) => void;
  excludeHost?: boolean;
  hostId?: string;
}) {
  const room = useRoomContext();

  useEffect(() => {
    const update = () => {
      if (room.state !== ConnectionState.Connected) {
        onCount(null);
        return;
      }

      // Local Host is not included.
      if (excludeHost) {
        if (!hostId || !room.remoteParticipants.has(hostId)) {
          onCount(null);
          return;
        }

        const remoteViewers = Array.from(room.remoteParticipants.values())
          .map(participant => resolveLiveAccountId(participant.identity)).filter((id): id is string => id !== null && id !== hostId).filter((id, index, ids) => ids.indexOf(id) === index).length;

        onCount(remoteViewers + 1);
      } else {
        onCount(room.remoteParticipants.size);
      }
    };

    room.on(RoomEvent.ParticipantConnected, update);
    room.on(RoomEvent.ParticipantDisconnected, update);
    room.on(RoomEvent.Connected, update);
    room.on(RoomEvent.Disconnected, update);
    room.on(RoomEvent.Reconnected, update);
    room.on(RoomEvent.Reconnecting, update);

    update();

    return () => {
      room.off(RoomEvent.ParticipantConnected, update);
      room.off(RoomEvent.ParticipantDisconnected, update);
      room.off(RoomEvent.Connected, update);
      room.off(RoomEvent.Disconnected, update);
      room.off(RoomEvent.Reconnected, update);
      room.off(RoomEvent.Reconnecting, update);
    };
  }, [room, onCount, excludeHost, hostId]);

  return null;
}