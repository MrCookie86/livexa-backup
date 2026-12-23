import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  getGifterCelebrationTheme,
} from './GifterLevelUpCelebrationConfig';

const CELEBRATION_ARTWORK = {
  emerald: require('../assets/GifterCelebrations/gifter_celebration_lv02_09.png'),
  'purple-green': require('../assets/GifterCelebrations/gifter_celebration_lv10_19.png'),
  'royal-gold': require('../assets/GifterCelebrations/gifter_celebration_lv20_29.png'),
  'royal-platinum': require('../assets/GifterCelebrations/gifter_celebration_lv30_39.png'),
  legendary: require('../assets/GifterCelebrations/gifter_celebration_lv40_50.png'),
} as const;

const ARTWORK_W = 340;
const ARTWORK_H = 340;

export type GifterLevelUpEvent = {
  id: string;
  username: string;
  previousLevel: number;
  newLevel: number;
  badgeSource: ImageSourcePropType;
  avatarUrl?: string | null;
};

type Props = {
  event: GifterLevelUpEvent | null;
  onComplete: (eventId: string) => void;
};

type ClipProps = {
  source: ImageSourcePropType;
  left: number;
  top: number;
  width: number;
  height: number;
  imageLeft?: number;
  imageTop?: number;
  style?: any;
};

function ArtworkClip({
  source,
  left,
  top,
  width,
  height,
  imageLeft = 0,
  imageTop = 0,
  style,
}: ClipProps) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left,
          top,
          width,
          height,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Image
        source={source}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: imageLeft,
          top: imageTop,
          width: ARTWORK_W,
          height: ARTWORK_H,
        }}
      />
    </Animated.View>
  );
}

export default function GifterLevelUpCelebration({
  event,
  onComplete,
}: Props) {
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const contentScale = useRef(new Animated.Value(0.82)).current;
  const contentLift = useRef(new Animated.Value(18)).current;
  const haloPulse = useRef(new Animated.Value(0.92)).current;
  const haloOpacity = useRef(new Animated.Value(0.55)).current;
  const sparkleOpacity = useRef(new Animated.Value(0.25)).current;
  const shimmerX = useRef(new Animated.Value(-180)).current;

  const leftWingRotate = useRef(new Animated.Value(0)).current;
  const rightWingRotate = useRef(new Animated.Value(0)).current;
  const leftWingLift = useRef(new Animated.Value(0)).current;
  const rightWingLift = useRef(new Animated.Value(0)).current;

  const crownFloat = useRef(new Animated.Value(0)).current;
  const crownGlow = useRef(new Animated.Value(0.95)).current;

  const baseDriftY = useRef(new Animated.Value(0)).current;
  const ringPulse = useRef(new Animated.Value(0.95)).current;
  const badgePulse = useRef(new Animated.Value(0.96)).current;

  const lionLeftScale = useRef(new Animated.Value(1)).current;
  const lionRightScale = useRef(new Animated.Value(1)).current;
  const lionLeftTilt = useRef(new Animated.Value(0)).current;
  const lionRightTilt = useRef(new Animated.Value(0)).current;

  const theme = event
    ? getGifterCelebrationTheme(event.newLevel)
    : null;

  const artworkSource = useMemo(() => {
    if (!theme) return null;
    return CELEBRATION_ARTWORK[theme.tier];
  }, [theme]);

  useEffect(() => {
    if (!event || !theme || !artworkSource) return;

    const eventId = event.id;
    const duration = theme.durationMs;

    overlayOpacity.setValue(0);
    contentScale.setValue(0.82);
    contentLift.setValue(18);
    haloPulse.setValue(0.92);
    haloOpacity.setValue(0.55);
    sparkleOpacity.setValue(0.25);
    shimmerX.setValue(-180);

    leftWingRotate.setValue(0);
    rightWingRotate.setValue(0);
    leftWingLift.setValue(0);
    rightWingLift.setValue(0);

    crownFloat.setValue(0);
    crownGlow.setValue(0.95);

    baseDriftY.setValue(0);
    ringPulse.setValue(0.95);
    badgePulse.setValue(0.96);

    lionLeftScale.setValue(1);
    lionRightScale.setValue(1);
    lionLeftTilt.setValue(0);
    lionRightTilt.setValue(0);

    const entrance = Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.spring(contentScale, {
        toValue: 1,
        tension: 60,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(contentLift, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const ambient = Animated.parallel([
      Animated.loop(
        Animated.sequence([
          Animated.timing(haloPulse, {
            toValue: 1.06,
            duration: 700,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(haloPulse, {
            toValue: 0.92,
            duration: 700,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(haloOpacity, {
            toValue: 0.9,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.5,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(baseDriftY, {
            toValue: -4,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(baseDriftY, {
            toValue: 4,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(ringPulse, {
            toValue: 1.05,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ringPulse, {
            toValue: 0.95,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(sparkleOpacity, {
            toValue: 0.8,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(sparkleOpacity, {
            toValue: 0.3,
            duration: 700,
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.timing(shimmerX, {
          toValue: 220,
          duration: 1500,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ),
    ]);

    const wingMotion = Animated.parallel([
      Animated.loop(
        Animated.sequence([
          Animated.timing(leftWingRotate, {
            toValue: -1,
            duration: 420,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(leftWingRotate, {
            toValue: 1,
            duration: 420,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(leftWingRotate, {
            toValue: 0,
            duration: 320,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(rightWingRotate, {
            toValue: 1,
            duration: 420,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(rightWingRotate, {
            toValue: -1,
            duration: 420,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(rightWingRotate, {
            toValue: 0,
            duration: 320,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(leftWingLift, {
            toValue: -4,
            duration: 520,
            useNativeDriver: true,
          }),
          Animated.timing(leftWingLift, {
            toValue: 2,
            duration: 520,
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(rightWingLift, {
            toValue: -4,
            duration: 520,
            useNativeDriver: true,
          }),
          Animated.timing(rightWingLift, {
            toValue: 2,
            duration: 520,
            useNativeDriver: true,
          }),
        ])
      ),
    ]);

    const crownMotion = Animated.parallel([
      Animated.loop(
        Animated.sequence([
          Animated.timing(crownFloat, {
            toValue: -5,
            duration: 850,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(crownFloat, {
            toValue: 2,
            duration: 850,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(crownGlow, {
            toValue: 1.06,
            duration: 650,
            useNativeDriver: true,
          }),
          Animated.timing(crownGlow, {
            toValue: 0.95,
            duration: 650,
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(badgePulse, {
            toValue: 1.04,
            duration: 550,
            useNativeDriver: true,
          }),
          Animated.timing(badgePulse, {
            toValue: 0.96,
            duration: 550,
            useNativeDriver: true,
          }),
        ])
      ),
    ]);

    const lionMotion = Animated.parallel([
      Animated.loop(
        Animated.sequence([
          Animated.timing(lionLeftScale, {
            toValue: 1.04,
            duration: 520,
            useNativeDriver: true,
          }),
          Animated.timing(lionLeftScale, {
            toValue: 0.99,
            duration: 520,
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(lionRightScale, {
            toValue: 1.04,
            duration: 520,
            useNativeDriver: true,
          }),
          Animated.timing(lionRightScale, {
            toValue: 0.99,
            duration: 520,
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(lionLeftTilt, {
            toValue: -1,
            duration: 650,
            useNativeDriver: true,
          }),
          Animated.timing(lionLeftTilt, {
            toValue: 1,
            duration: 650,
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(lionRightTilt, {
            toValue: 1,
            duration: 650,
            useNativeDriver: true,
          }),
          Animated.timing(lionRightTilt, {
            toValue: -1,
            duration: 650,
            useNativeDriver: true,
          }),
        ])
      ),
    ]);

    entrance.start();
    ambient.start();
    wingMotion.start();
    crownMotion.start();
    if (theme.tier === 'legendary') {
      lionMotion.start();
    }

    const hideTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(contentScale, {
          toValue: 0.94,
          duration: 260,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) onComplete(eventId);
      });
    }, Math.max(1200, duration - 220));

    return () => {
      clearTimeout(hideTimer);
      entrance.stop();
      ambient.stop();
      wingMotion.stop();
      crownMotion.stop();
      lionMotion.stop();
      overlayOpacity.stopAnimation();
      contentScale.stopAnimation();
      contentLift.stopAnimation();
      haloPulse.stopAnimation();
      haloOpacity.stopAnimation();
      sparkleOpacity.stopAnimation();
      shimmerX.stopAnimation();
      leftWingRotate.stopAnimation();
      rightWingRotate.stopAnimation();
      leftWingLift.stopAnimation();
      rightWingLift.stopAnimation();
      crownFloat.stopAnimation();
      crownGlow.stopAnimation();
      baseDriftY.stopAnimation();
      ringPulse.stopAnimation();
      badgePulse.stopAnimation();
      lionLeftScale.stopAnimation();
      lionRightScale.stopAnimation();
      lionLeftTilt.stopAnimation();
      lionRightTilt.stopAnimation();
    };
  }, [event?.id, artworkSource, onComplete, theme]);

  if (!event || !theme || !artworkSource) return null;

  const leftWingRotateDeg = leftWingRotate.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-6deg', '0deg', '4deg'],
  });

  const rightWingRotateDeg = rightWingRotate.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-4deg', '0deg', '6deg'],
  });

  const lionLeftTiltDeg = lionLeftTilt.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-4deg', '0deg', '3deg'],
  });

  const lionRightTiltDeg = lionRightTilt.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-3deg', '0deg', '4deg'],
  });

  return (
    <View pointerEvents="none" style={styles.overlay}>
      <Animated.View
        style={[
          styles.backdrop,
          { opacity: overlayOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 1],
            })
          },
        ]}
      />

      <Animated.View
        style={[
          styles.wrapper,
          {
            opacity: overlayOpacity,
            transform: [
              { translateY: Animated.add(contentLift, baseDriftY) },
              { scale: contentScale },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.halo,
            {
              borderColor: theme.glowColor,
              shadowColor: theme.glowColor,
              opacity: haloOpacity,
              transform: [{ scale: haloPulse }],
            },
          ]}
        />

        <Animated.View
          style={[
            styles.outerRing,
            {
              borderColor: theme.primaryColor,
              transform: [{ scale: ringPulse }],
            },
          ]}
        />

        <View style={styles.artStage}>
          <ArtworkClip
            source={artworkSource}
            left={88}
            top={0}
            width={164}
            height={92}
            style={{
              transform: [
                { translateY: crownFloat },
                { scale: crownGlow },
              ],
            }}
          />

          <ArtworkClip
            source={artworkSource}
            left={0}
            top={54}
            width={126}
            height={122}
            style={{
              transform: [
                { translateY: leftWingLift },
                { rotate: leftWingRotateDeg },
              ],
            }}
          />

          <ArtworkClip
            source={artworkSource}
            left={214}
            top={54}
            width={126}
            height={122}
            style={{
              transform: [
                { translateY: rightWingLift },
                { rotate: rightWingRotateDeg },
              ],
            }}
          />

          <ArtworkClip
            source={artworkSource}
            left={36}
            top={42}
            width={268}
            height={190}
            style={{
              opacity: 0.94,
            }}
          />

          {theme.tier === 'legendary' ? (
            <>
              <ArtworkClip
                source={artworkSource}
                left={18}
                top={148}
                width={100}
                height={120}
                style={{
                  transform: [
                    { scale: lionLeftScale },
                    { rotate: lionLeftTiltDeg },
                  ],
                }}
              />
              <ArtworkClip
                source={artworkSource}
                left={222}
                top={148}
                width={100}
                height={120}
                style={{
                  transform: [
                    { scale: lionRightScale },
                    { rotate: lionRightTiltDeg },
                  ],
                }}
              />
            </>
          ) : null}
          <Animated.View
            style={[
              styles.shimmer,
              {
                opacity: sparkleOpacity,
                transform: [{ translateX: shimmerX }, { rotate: '18deg' }],
              },
            ]}
          />

        </View>

        <Animated.View
          style={[
            styles.badgeContainer,
            {
              borderColor: theme.primaryColor,
              shadowColor: theme.glowColor,
              transform: [{ scale: badgePulse }],
            },
          ]}
        >
          {event.avatarUrl ? (
            <Image
              source={{ uri: event.avatarUrl }}
              resizeMode="cover"
              onError={(e) => console.warn(
                '[GifterAvatar] Image load failed',
                e.nativeEvent.error
              )}
              style={{
                width: 140,
                height: 140,
                borderRadius: 70,
              }}
            />
          ) : (
            <Image
              source={event.badgeSource}
              style={styles.badge}
              resizeMode="contain"
            />
          )}
        </Animated.View>

        {event.avatarUrl ? (
          <Image
            source={event.badgeSource}
            resizeMode="contain"
            style={{
              width: 112,
              height: 64,
              marginTop: -4,
              marginBottom: 8,
            }}
          />
        ) : null}
        <Text style={[styles.heading, { color: theme.primaryColor }]}>
          Congratulations!
        </Text>

        <Text style={styles.username} numberOfLines={1}>
          {event.username}
        </Text>

        <Text style={styles.level}>
          Gifter Level {event.newLevel}
        </Text>

        {theme.milestone ? (
          <Text style={[styles.milestone, { color: theme.secondaryColor }]}>
            MILESTONE ACHIEVED
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 120,
    elevation: 120,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  wrapper: {
    width: '88%',
    maxWidth: 360,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 18,
  },
  halo: {
    position: 'absolute',
    width: 252,
    height: 252,
    borderRadius: 126,
    borderWidth: 3,
    shadowOpacity: 0.9,
    shadowRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  outerRing: {
    position: 'absolute',
    width: 286,
    height: 286,
    borderRadius: 143,
    borderWidth: 1.5,
    opacity: 0.22,
  },
  artStage: {
    width: ARTWORK_W,
    height: 240,
    marginTop: -8,
    marginBottom: 8,
  },
  shimmer: {
    position: 'absolute',
    top: 18,
    left: 0,
    width: 72,
    height: 220,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 40,
  },
  badgeContainer: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 2.2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(7,16,15,0.94)',
    marginBottom: 16,
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  badge: {
    width: 134,
    height: 108,
  },
  heading: {
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
  },
  username: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 10,
    maxWidth: '100%',
  },
  level: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 6,
  },
  milestone: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 10,
  },
});



