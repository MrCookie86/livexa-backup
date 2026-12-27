import LivexaBeautyCameraBridge from './LivexaBeautyCameraBridge';
import LivexaLiveBandwidthBridge from './LivexaLiveBandwidthBridge';
import { type LiveLaunchTicket } from './LivexaLiveLaunchTicket';
import { useLivexaLiveRecovery } from './useLivexaLiveRecovery';
import LivexaLiveRecoveryBridge from './LivexaLiveRecoveryBridge';
import React, { useEffect } from 'react';
import { notifyLiveKitVerifiedGift } from './SoloLiveGiftsEngine';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { AudioSession, LiveKitRoom, useRoomContext } from '@livekit/react-native';
import { RoomEvent, type LocalParticipant } from 'livekit-client';
import {
  LiveKitConnection,
  type LiveViewerRequest,
} from './LiveKitTokenClient';

type Props = {
  roomName: string | null | undefined;
  children: React.ReactNode;
  onConnectedRoomName?: (name: string, connection: LiveKitConnection, resumed?: boolean) => void;
  viewerRequest?: LiveViewerRequest;
  onConnectionLost?: () => void;
  onLocalParticipant?: (participant: LocalParticipant | null) => void;
  hostVideoEnabled?: boolean;
  launchTicket?: LiveLaunchTicket;
  joiningPlaceholder?: React.ReactNode;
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
    const sync = () => {
      callbackRef.current(room.state === 'connected' ? room.localParticipant : null);
    };
    room.on(RoomEvent.ConnectionStateChanged, sync);
    sync();
    return () => {
      room.off(RoomEvent.ConnectionStateChanged, sync);
      callbackRef.current(null);
    };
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

function ScopedPKLiveKitRoom({ roomName, children, onConnectedRoomName, onConnectionLost, onLocalParticipant, hostVideoEnabled = true, viewerRequest, launchTicket, joiningPlaceholder }: Props) {
  const recovery = useLivexaLiveRecovery({
    roomName, viewerRequest, launchTicket,
    onLost: onConnectionLost,
    onReady: (result, resumed) => onConnectedRoomName?.(result.roomName, result, resumed),
  });
  const { connection, status, error, attempt: reconnectAttempt } = recovery;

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
        <Text style={styles.message} onPress={status === 'retry' ? recovery.retry : undefined}>{error}</Text>
      </View>
    );
  }

  if (!connection) {
    return (
      <View style={styles.center}>
        {joiningPlaceholder}
        <ActivityIndicator color="#19F45B" size="small" accessibilityLabel={status === 'recovering' ? "Reconnecting LIVE" : "Joining LIVE"} />
      </View>
    );
  }

  return (
    <LiveKitRoom
      key={`${roomName}-${reconnectAttempt}`}
      onDisconnected={recovery.onDisconnected}
      onConnected={recovery.onConnected}

      serverUrl={connection.wsUrl}
      token={connection.token}
      connect
      audio={connection.role === 'host'}
      video={connection.role === 'host' && hostVideoEnabled}
      options={connection.role === 'viewer' ? { adaptiveStream: true, dynacast: false } : { adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: { width: 1280, height: 720, frameRate: 30 } }, publishDefaults: { simulcast: true, videoEncoding: { maxBitrate: 2000000, maxFramerate: 30 } } }}
    >
      <LivexaLiveBandwidthBridge />
      {onLocalParticipant ? (
        <AudioGuestParticipantBridge onParticipant={onLocalParticipant} />
      ) : null}
      <VerifiedGiftLiveKitBridge />
      {connection.role === 'host' ? <LivexaBeautyCameraBridge /> : null}
      {children}
      <LivexaLiveRecoveryBridge recovering={status === 'recovering'}
        onReconnecting={recovery.onReconnecting} onReconnected={recovery.onConnected}
        onDisconnected={recovery.onDisconnected} />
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






