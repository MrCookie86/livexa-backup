import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRoomContext } from '@livekit/react-native';
import { RoomEvent } from 'livekit-client';

export default function LivexaLiveRecoveryBridge({ recovering, onReconnecting, onReconnected, onDisconnected }: {
  recovering: boolean; onReconnecting: () => void; onReconnected: () => void; onDisconnected: (reason?: unknown) => void;
}) {
  const room = useRoomContext();
  const callbacks = useRef({onReconnecting, onReconnected, onDisconnected});
  callbacks.current = {onReconnecting, onReconnected, onDisconnected};
  useEffect(() => {
    const reconnecting = () => callbacks.current.onReconnecting();
    const reconnected = () => { if (room.state === 'connected') callbacks.current.onReconnected(); };
    const disconnected = (reason?: unknown) => callbacks.current.onDisconnected(reason);
    const stateChanged = () => { if (room.state === 'reconnecting') reconnecting(); };
    room.on(RoomEvent.ConnectionStateChanged, stateChanged);
    room.on(RoomEvent.Reconnecting, reconnecting);
    room.on(RoomEvent.Reconnected, reconnected);
    room.on(RoomEvent.Disconnected, disconnected);
    return () => {
      room.off(RoomEvent.ConnectionStateChanged, stateChanged);
      room.off(RoomEvent.Reconnecting, reconnecting);
      room.off(RoomEvent.Reconnected, reconnected);
      room.off(RoomEvent.Disconnected, disconnected);
    };
  }, [room]);
  if (!recovering) return null;
  return <View pointerEvents="none" style={styles.notice} accessibilityLiveRegion="polite">
    <ActivityIndicator size="small" color="#19F45B" />
    <Text style={styles.text}>Reconnecting LIVE…</Text>
  </View>;
}
const styles = StyleSheet.create({
  notice: { position: 'absolute', top: '44%', alignSelf: 'center', zIndex: 90, elevation: 5,
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  text: { color: '#FFFFFF', fontSize: 12 },
});
