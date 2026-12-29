import { PK_CAMERA_TOP } from './LivexaPKLayout';
import React from 'react';
import { Text, View } from 'react-native';
import ViewerPKScoreboard from './ViewerPKScoreboard';
import ViewerPKTop3 from './ViewerPKTop3';
import type { ViewerPKState } from './LiveKitTokenClient';


type Props = {
  pk: ViewerPKState;
  primaryHostId: string;
  ended?: boolean;
  mistSeconds?: number;
};

// VIEWER_PK_PRESENTATION_V1
// Viewer-only presentation. Never changes PK state or LiveKit.
export default function ViewerPKPresentation({
  pk,
  primaryHostId,
  ended = false,
  mistSeconds = 0,
}: Props) {
  const primaryIsHost = pk.hostId === primaryHostId;

  const winBadge = (
    score: number,
    side: 'left' | 'right'
  ) => (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: PK_CAMERA_TOP + 10,
        ...(side === 'left' ? { left: 10 } : { right: 10 }),
        minWidth: 64,
        height: 24,
        backgroundColor: 'rgba(5,18,24,0.76)',
        flexDirection: 'row', gap: 5,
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
      <ViewerPKScoreboard
        mistSeconds={mistSeconds}
        pk={pk}
        primaryHostId={primaryHostId}
        ended={ended}
      />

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
        ended={ended}
      />
    </>
  );
}