import React from 'react';
import { Dimensions, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ViewerPKScoreboard from './ViewerPKScoreboard';
import ViewerPKTop3 from './ViewerPKTop3';
import type { ViewerPKState } from './LiveKitTokenClient';

const { width } = Dimensions.get('window');
const cameraBottom = 146 + (width - 18) * 0.94;

type Props = {
  pk: ViewerPKState;
  primaryHostId: string;
};

// VIEWER_PK_PRESENTATION_V1
// Viewer-only presentation. Never changes PK state or LiveKit.
export default function ViewerPKPresentation({
  pk,
  primaryHostId,
}: Props) {
  const primaryIsHost = pk.hostId === primaryHostId;

  const leftScore = primaryIsHost
    ? pk.hostScore
    : pk.opponentScore;

  const rightScore = primaryIsHost
    ? pk.opponentScore
    : pk.hostScore;

  const winBadge = (
    score: number,
    side: 'left' | 'right'
  ) => (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 156,
        ...(side === 'left' ? { left: 10 } : { right: 10 }),
        minWidth: 82,
        height: 32,
        paddingHorizontal: 11,
        borderRadius: 18,
        zIndex: 40,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{
        color: '#FFE7A0',
        fontSize: 11,
        fontWeight: '900',
        fontStyle: 'italic',
      }}>
        WIN
      </Text>
      <Text style={{
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '900',
      }}>
        x {Math.max(0, score).toLocaleString()}
      </Text>
    </View>
  );

  return (
    <>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 91,
          right: 14,
          zIndex: 35,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          height: 34,
          borderRadius: 17,
          backgroundColor: 'rgba(15,18,25,0.72)',
        }}
      >
        <Ionicons
          name="planet-outline"
          size={17}
          color="#FFFFFF"
        />
        <Text style={{
          color: '#FFFFFF',
          fontSize: 12,
          fontWeight: '700',
          marginHorizontal: 6,
        }}>
          Explore
        </Text>
        <Ionicons
          name="chevron-forward"
          size={15}
          color="#FFFFFF"
        />
      </View>

      <ViewerPKScoreboard
        pk={pk}
        primaryHostId={primaryHostId}
      />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 121,
          alignSelf: 'center',
          zIndex: 41,
        }}
      >
        <Ionicons
          name="happy-outline"
          size={25}
          color="#FFD700"
        />
      </View>

      {winBadge(
        primaryIsHost ? pk.hostWinStreak : pk.opponentWinStreak,
        'left'
      )}
      {winBadge(
        primaryIsHost ? pk.opponentWinStreak : pk.hostWinStreak,
        'right'
      )}

      <ViewerPKTop3
        pk={pk}
        primaryHostId={primaryHostId}
      />
    </>
  );
}