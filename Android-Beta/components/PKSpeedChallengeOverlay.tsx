import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

type Props = {
  visible: boolean;
  multiplier: 2 | 3;
  phase: 'mission' | 'boost';
  current: number;
  target: number;
  secondsLeft: number;
};

export default function PKSpeedChallengeOverlay({
  visible,
  multiplier,
  phase,
  current,
  target,
  secondsLeft,
}: Props) {
  if (!visible) return null;

  const boosting = phase === 'boost';

  return (
    <View pointerEvents="none" style={styles.container}>
      <View style={styles.badge}>
        <Text style={styles.multiplier}>{multiplier}x</Text>

        <View style={styles.content}>
          <Text style={styles.title}>
            {boosting ? 'GIFT POINTS BOOST' : 'SPEED CHALLENGE'}
          </Text>
          <Text style={styles.subtitle}>
            {boosting
              ? 'Bonus points active'
              : `${current}/${target} unique gifters`}
          </Text>
        </View>

        <Text style={styles.timer}>
          {`00:${String(Math.max(0, secondsLeft)).padStart(2, '0')}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 115,
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 50,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 24,
    backgroundColor: 'rgba(95,22,42,0.94)',
    borderWidth: 1,
    borderColor: '#F87991',
  },
  multiplier: {
    color: '#FFD46B',
    fontSize: 22,
    fontWeight: '900',
    marginRight: 10,
  },
  content: {
    marginRight: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  subtitle: {
    color: '#FFDDE5',
    fontSize: 10,
    marginTop: 2,
  },
  timer: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
});
