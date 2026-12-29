import { PK_SCORE_TOP, PK_SCORE_HEIGHT } from './LivexaPKLayout';
import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import LivexaPKSlimScoreBar from './LivexaPKSlimScoreBar';
import TimeMakerPulse from './TimeMakerPulse';
import { pkServerNow, pkElapsed, usePKClock } from './PKServerClock';
import type { ViewerPKState } from './LiveKitTokenClient';

// VIEWER_PK_HOST_STYLE_V2
export default function ViewerPKScoreboard({
  pk,
  primaryHostId,
  ended = false,
  mistSeconds = 0,
}: {
  pk: ViewerPKState;
  primaryHostId: string;
  ended?: boolean;
  mistSeconds?: number;
}) {
  usePKClock(true, pk.matchId);
  const [now, setNow] = useState(pkServerNow);

  useEffect(() => {
    setNow(pkServerNow());
    const timer = setInterval(() => setNow(pkServerNow()), 200);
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

  const startedMs = Date.parse(pk.startedAt);
  const remaining = ended ? 0 : Number.isFinite(startedMs)
    ? Math.max(0, 240 + (pk.timeMakerSeconds ?? 0) - pkElapsed(startedMs, now))
    : 0;

  const timeText =
    `${String(Math.floor(remaining / 60)).padStart(2, '0')}:` +
    `${String(remaining % 60).padStart(2, '0')}`;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: PK_SCORE_TOP,
        left: 0,
        right: 0,
        height: PK_SCORE_HEIGHT,
        zIndex: 30,
      }}
    >
      <LivexaPKSlimScoreBar left={leftScore} right={rightScore} mistSeconds={!ended&&remaining>0?mistSeconds:0}/>

      <TimeMakerPulse matchId={pk.matchId} extra={pk.timeMakerSeconds ?? 0} active={!ended}/>
      <View style={{
        position: 'absolute',
        top: -24,
        alignSelf: 'center',
        width: 54,
        height: 22,
        backgroundColor: 'rgba(4,24,20,0.88)',
        borderRadius: 11,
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
