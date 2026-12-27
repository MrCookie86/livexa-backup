import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import type { ViewerPKState } from './LiveKitTokenClient';

// VIEWER_PK_HOST_STYLE_V2
export default function ViewerPKScoreboard({
  pk,
  primaryHostId,
}: {
  pk: ViewerPKState;
  primaryHostId: string;
}) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pk.matchId]);

  const primaryIsHost = pk.hostId === primaryHostId;

  const leftScore = Math.max(
    0,
    primaryIsHost ? pk.hostScore : pk.opponentScore
  );
  const rightScore = Math.max(
    0,
    primaryIsHost ? pk.opponentScore : pk.hostScore
  );

  const total = leftScore + rightScore;
  const leftRatio = total > 0 ? leftScore / total : 0.5;
  const rightRatio = 1 - leftRatio;

  const startedMs = Date.parse(pk.startedAt);
  const remaining = Number.isFinite(startedMs)
    ? Math.max(0, 240 - Math.floor((now - startedMs) / 1000))
    : 0;

  const timeText =
    `${String(Math.floor(remaining / 60)).padStart(2, '0')}:` +
    `${String(remaining % 60).padStart(2, '0')}`;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 124,
        left: 0,
        right: 0,
        height: 22,
        zIndex: 30,
      }}
    >
      <View style={{
        height: 22,
        flexDirection: 'row',
        backgroundColor: '#1769D5',
        borderRadius: 8,
        overflow: 'hidden',
      }}>
        <View style={{
          width: `${leftRatio * 100}%`,
          backgroundColor: '#078C43',
        }} />
        <View style={{
          width: `${rightRatio * 100}%`,
          backgroundColor: '#1769D5',
        }} />
      </View>

      <View style={{
        position: 'absolute',
        top: 0,
        left: 20,
        right: 20,
        height: 22,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '900' }}>
          {leftScore > 0 ? leftScore.toLocaleString() : '--'}
        </Text>
        <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '900' }}>
          {rightScore > 0 ? rightScore.toLocaleString() : '--'}
        </Text>
      </View>

      <View style={{
        position: 'absolute',
        top: 22,
        alignSelf: 'center',
        minWidth: 94,
        height: 24,
        backgroundColor: 'rgba(4,24,20,0.88)',
        borderBottomLeftRadius: 13,
        borderBottomRightRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
          {timeText}
        </Text>
      </View>
    </View>
  );
}
