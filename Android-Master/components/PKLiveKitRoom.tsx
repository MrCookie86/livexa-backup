import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { notifyLiveKitVerifiedGift } from './SoloLiveGiftsEngine';
import { View, Text, StyleSheet } from 'react-native';
import { AudioSession, LiveKitRoom, useRoomContext } from '@livekit/react-native';
import { RoomEvent, type LocalParticipant } from 'livekit-client';
import {
  getLiveKitConnection,
  LiveKitConnection,
  type LiveViewerRequest,
} from './LiveKitTokenClient';

type Props = {
  roomName: string | null | undefined;
  children: React.ReactNode;
  onConnectedRoomName?: (name: string, connection: LiveKitConnection) => void;
  viewerRequest?: LiveViewerRequest;
  onConnectionLost?: () => void;
  onLocalParticipant?: (participant: LocalParticipant | null) => void;
  hostVideoEnabled?: boolean;
};


// AUDIO_GUEST_PARTICIPANT_BRIDGE_V1
function AudioGuestParticipantBridge({
  onParticipant,
}: {
  onParticipant: (participant: LocalParticipant | null) => void;
}) {
  const room = useRoomContext();
  const callbackRef = React.useRef(onParticipant);

  React.useEffect(() => {
    callbackRef.current = onParticipant;
  }, [onParticipant]);

  React.useEffect(() => {
    callbackRef.current(room.localParticipant);
    return () => callbackRef.current(null);
  }, [room]);

  return null;
}

// VERIFIED_GIFT_LIVEKIT_BRIDGE_V1
// Receive-only foundation. No gift playback or payment changes.
function VerifiedGiftLiveKitBridge() {
  const room = useRoomContext();

  useEffect(() => {
    const onDataReceived = (
      _payload: Uint8Array,
      participant: any,
      _kind: any,
      topic?: string
    ) => {
      if (topic !== 'live-social.verified-gift.v1') return;

      // Only accept packets originating from the LiveKit server API.
      // A normal participant cannot authorize a paid gift.
      if (participant || _payload.length > 1500) return;

      try {
        const message = JSON.parse(
          String.fromCharCode(...Array.from(_payload))
        );

        if (
          message?.version !== 1 ||
          message?.type !== 'verified-gift' ||
          typeof message?.roomName !== 'string' ||
          !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(message.roomName) ||
          (message.streamRoomName ?? message.roomName) !== room.name ||
          typeof message?.transactionId !== 'string'
        ) return;

        notifyLiveKitVerifiedGift(message.roomName, message.transactionId);

        console.log('[GiftLiveKit] Verified event forwarded:', {
          transactionId: message.transactionId,
        });
      } catch {
        console.warn('[GiftLiveKit] Invalid packet ignored');
      }
    };

    room.on(RoomEvent.DataReceived, onDataReceived);

    return () => {
      room.off(RoomEvent.DataReceived, onDataReceived);
    };
  }, [room]);

  return null;
}
// LCS01: serialize native audio operations across room remounts.
let audioQueue: Promise<void> = Promise.resolve();
let audioOwners = 0;
function queueAudio(start: boolean) {
  audioQueue = audioQueue.then(async () => {
    if (start) await AudioSession.startAudioSession();
    else await AudioSession.stopAudioSession();
  }).catch(err => { console.warn('[LCS01] Audio lifecycle failed:', err); });
}

export default function PKLiveKitRoom(props: Props) {
  // Preserve the exact origin and viewer request; never reuse a token across hosts.
  const scope = JSON.stringify([props.roomName, props.viewerRequest?.hostId, props.viewerRequest?.streamHint]);
  return <ScopedPKLiveKitRoom key={scope} {...props} />;
}

function ScopedPKLiveKitRoom({ roomName, children, onConnectedRoomName, onConnectionLost, onLocalParticipant, hostVideoEnabled = true, viewerRequest }: Props) {
  const [connection, setConnection] = useState<LiveKitConnection | null>(null);
  const [error, setError] = useState('');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAttempt = useRef<number | null>(null);
  const clearRetry = () => {
    if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
  };
  const scheduleRetry = (attempt: number) => {
    if (activeAttempt.current !== attempt) return;
    clearRetry();
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (activeAttempt.current !== attempt) return;
      activeAttempt.current = null;
      setConnection(null);
      setReconnectAttempt(prev => prev + 1);
    }, 2500);
  };

  useLayoutEffect(() => {
    activeAttempt.current = reconnectAttempt;
    return () => {
      activeAttempt.current = null;
      clearRetry();
    };
  }, [reconnectAttempt]);

  const handleDisconnected = () => {
    if (activeAttempt.current !== reconnectAttempt) return;
    onConnectionLost?.();
    console.warn('[PKLiveKit] Disconnected; scheduling recovery');
    scheduleRetry(reconnectAttempt);
  };

  useEffect(() => {
    if (!roomName) return;
    let mounted = true;
    setConnection(null);
    setError('');
    getLiveKitConnection(roomName, viewerRequest)
      .then(result => {
        if (!mounted || activeAttempt.current !== reconnectAttempt) return;
        console.log('[CoHostLiveKit] Token received:', {
          roomName, connectedRoomName: result.roomName, role: result.role, wsUrl: result.wsUrl,
        });
        setConnection(result);
      })
      .catch(err => {
        if (!mounted || activeAttempt.current !== reconnectAttempt) return;
        console.warn('[PKLiveKit] Token failed; retrying:', err?.message);
        setError('Connection interrupted. Reconnecting...');
        scheduleRetry(reconnectAttempt);
      });
    return () => { mounted = false; };
  }, [roomName, reconnectAttempt, viewerRequest?.hostId, viewerRequest?.streamHint]);

  useEffect(() => {
    if (!roomName) return;
    if (++audioOwners === 1) queueAudio(true);
    return () => {
      if (--audioOwners === 0) queueAudio(false);
    };
  }, [roomName]);

  if (!roomName) {
    return <>{children}</>;
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>{error}</Text>
      </View>
    );
  }

  if (!connection) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>Connecting PK video...</Text>
      </View>
    );
  }

  return (
    <LiveKitRoom
      key={`${roomName}-${reconnectAttempt}`}
      onDisconnected={handleDisconnected}
      onConnected={() => {
        if (activeAttempt.current !== reconnectAttempt) return;
        clearRetry();
        console.log('[PKLiveKit] Connection restored');
        onConnectedRoomName?.(connection.roomName, connection);
      }}

      serverUrl={connection.wsUrl}
      token={connection.token}
      connect
      audio={connection.role === 'host'}
      video={connection.role === 'host' && hostVideoEnabled}
      options={connection.role === 'viewer' ? { adaptiveStream: false, dynacast: false } : { adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: { width: 1280, height: 720, frameRate: 30 } }, publishDefaults: { simulcast: true, videoEncoding: { maxBitrate: 2000000, maxFramerate: 30 } } }}
    >
      {onLocalParticipant ? (
        <AudioGuestParticipantBridge onParticipant={onLocalParticipant} />
      ) : null}
      <VerifiedGiftLiveKitBridge />
      {children}
    </LiveKitRoom>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#080510',
  },
  message: {
    color: '#FFFFFF',
    fontSize: 15,
  },
});






