import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import PKSpeedChallengeOverlay from './PKSpeedChallengeOverlay';
import {
  startPKChallenge,
  recordPKGifter,
  getPKMultiplier,
  getPKChallengeProgress,
  type PKSpeedChallenge,
} from './PKSpeedChallengeEngine';

export default function PKSpeedChallengeTestMode({
  onMultiplierChange,
}: {
  onMultiplierChange?: (multiplier: 1 | 2 | 3) => void;
}) {
  const [challenge, setChallenge] = useState<PKSpeedChallenge | null>(null);
  const [now, setNow] = useState(Date.now());
  const senderNumber = useRef(0);
  const [testPoints, setTestPoints] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    const addTestPoints = () => {
    const multiplier = getPKMultiplier(challenge, Date.now());
    setTestPoints(prev => prev + 100 * multiplier);
  };

  return () => clearInterval(timer);
  }, []);

  const activeMultiplier = getPKMultiplier(challenge, now);

  useEffect(() => {
    onMultiplierChange?.(activeMultiplier);
  }, [activeMultiplier, onMultiplierChange]);
  if (!__DEV__) return null;

  const boosting = challenge?.completed === true &&
    now < challenge.boostEndsAt;

  const missionActive = !!challenge &&
    !challenge.completed &&
    now < challenge.expiresAt;

  const visible = boosting || missionActive;

  const progress = challenge
    ? getPKChallengeProgress(challenge)
    : { current: 0, target: 3, completed: false };

  const deadline = boosting
    ? challenge!.boostEndsAt
    : challenge?.expiresAt ?? 0;

  const secondsLeft = visible
    ? Math.ceil(Math.max(0, deadline - now) / 1000)
    : 0;

  const startTest = (multiplier: 2 | 3) => {
    senderNumber.current = 0;
    setTestPoints(0);
    const time = Date.now();
    setNow(time);
    setChallenge(startPKChallenge('host', multiplier, time));
  };

  const addGifter = () => {
    const time = Date.now();
    setNow(time);
    setChallenge(prev => {
      if (!prev || prev.completed || time >= prev.expiresAt) return prev;
      senderNumber.current += 1;
      return recordPKGifter(
        prev,
        `test-user-${senderNumber.current}`,
        time
      );
    });
  };

  const addTestPoints = () => {
    const multiplier = getPKMultiplier(challenge, Date.now());
    setTestPoints(prev => prev + 100 * multiplier);
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 100,
      }}
    >
      <PKSpeedChallengeOverlay
        visible={visible}
        multiplier={challenge?.multiplier ?? 2}
        phase={boosting ? 'boost' : 'mission'}
        current={progress.current}
        target={progress.target}
        secondsLeft={secondsLeft}
      />
      <View pointerEvents="none" style={{
        position: 'absolute',
        bottom: 52,
        alignSelf: 'center',
        backgroundColor: '#111827',
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 7,
      }}>
        <Text style={{ color: '#19F45B', fontWeight: '900' }}>
          TEST PK POINTS: {testPoints.toLocaleString()}
          {'  '}({getPKMultiplier(challenge, now)}x)
        </Text>
      </View>


      <View
        style={{
          position: 'absolute',
          bottom: 10,
          alignSelf: 'center',
          flexDirection: 'row',
          gap: 6,
        }}
      >
        {([
          { label: 'Test 2x', action: () => startTest(2) },
          { label: 'Test 3x', action: () => startTest(3) },
          { label: 'Add Gifter', action: addGifter },
          { label: '+100 Points', action: addTestPoints },
        ]).map(item => (
          <Pressable
            key={item.label}
            onPress={item.action}
            style={{
              backgroundColor: '#17291E',
              borderColor: '#19F45B',
              borderWidth: 1,
              borderRadius: 8,
              paddingHorizontal: 9,
              paddingVertical: 7,
            }}
          >
            <Text style={{
              color: '#FFFFFF',
              fontSize: 10,
              fontWeight: 'bold',
            }}>
              {item.label === 'Add Gifter' ? 'Add Gifter (' + progress.current + '/' + progress.target + ')' : item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
