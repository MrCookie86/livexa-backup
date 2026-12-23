import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

export type PremiumEntranceEvent = {
  id: string;
  username: string;
  level: number;
  badgeSource: ImageSourcePropType;
};

type Props = {
  event: PremiumEntranceEvent | null;
  onComplete: (id: string) => void;
  placement?: 'solo' | 'multiGuest';
};

const getTheme = (level: number) => {
  if (level === 50) return {
    base: '#151019', edge: '#FFD36E',
    light: '#FFF0B0', accent: '#BD842E',
  };
  if (level >= 45) return {
    base: '#304B70', edge: '#C8F2FF',
    light: '#FFFFFF', accent: '#77D8FA',
  };
  if (level >= 40) return {
    base: '#781333', edge: '#FF759E',
    light: '#FFD1DC', accent: '#EF356B',
  };
  if (level >= 35) return {
    base: '#765014', edge: '#FFE19B',
    light: '#FFF2CB', accent: '#DDA637',
  };
  if (level >= 30) return {
    base: '#123E8A', edge: '#64D6FF',
    light: '#C6F5FF', accent: '#1689DC',
  };
  return {
    base: '#4B176F', edge: '#DD8CFF',
    light: '#F6D6FF', accent: '#AC35E9',
  };
};

export default function SoloPremiumEntrance({
  event,
  onComplete,
  placement = 'solo',
}: Props) {
  const slide = useRef(new Animated.Value(-480)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(-100)).current;
  const sparkle = useRef(new Animated.Value(0.3)).current;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!event || event.level < 25 || event.level > 50) return;

    const id = event.id;
    slide.setValue(-480);
    opacity.setValue(0);
    shine.setValue(-100);
    sparkle.setValue(0.3);

    const shimmerAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, {
          toValue: 520,
          duration: 1700,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shine, {
          toValue: -100,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    const sparkleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkle, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(sparkle, {
          toValue: 0.35,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );

    const mainAnimation = Animated.sequence([
      Animated.parallel([
        Animated.timing(slide, {
          toValue: 0,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(3300),
      Animated.parallel([
        Animated.timing(slide, {
          toValue: -480,
          duration: 440,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 370,
          useNativeDriver: true,
        }),
      ]),
    ]);

    shimmerAnimation.start();
    sparkleAnimation.start();

    mainAnimation.start(({ finished }) => {
      if (finished) onCompleteRef.current(id);
    });

    return () => {
      mainAnimation.stop();
      shimmerAnimation.stop();
      sparkleAnimation.stop();
    };
  }, [event?.id, slide, opacity, shine, sparkle]);

  if (!event || event.level < 25 || event.level > 50) {
    return null;
  }

  const theme = getTheme(event.level);

  return (
    <View pointerEvents="none" style={[styles.overlay, placement === 'multiGuest' && { top: require('react-native').Dimensions.get('window').width * 1.40 - 50 + 8, bottom: undefined, zIndex: 9999, elevation: 9999 }]}>
      <Animated.View
        style={[
          styles.banner, { height: 30, alignSelf: 'flex-start', maxWidth: '85%', paddingLeft: 4, paddingRight: 4 },
          {
            backgroundColor: theme.base + 'B3',
            borderColor: theme.edge,
            opacity,
            transform: [{ translateX: slide }],
          },
        ]}
      >
        {/* Metallic base highlights */}
        <View
          style={[
            styles.lowerGlow,
            { backgroundColor: theme.accent },
          ]}
        />
        <View
          style={[
            styles.topLine,
            { backgroundColor: theme.edge },
          ]}
        />
        <View
          style={[
            styles.bottomLine,
            { backgroundColor: theme.accent },
          ]}
        />

        {/* Moving cinematic light sweep */}
        <Animated.View
          style={[
            styles.shineGroup,
            { transform: [{ translateX: shine }] },
          ]}
        >
          <View style={styles.shineOuter} />
          <View
            style={[
              styles.shineCore,
              { backgroundColor: theme.light },
            ]}
          />
          <View style={styles.shineOuter} />
        </Animated.View>

        <Image
          source={event.badgeSource}
          style={[styles.badge, { width: 45, height: 32, marginRight: 3 }]}
          resizeMode="contain"
        />

        <View style={[styles.message, { flex: 0, maxWidth: '58%' }]}>
          <Text
            numberOfLines={1}
            style={styles.username}
          >
            {event.username}
          </Text>
          <Text numberOfLines={1} style={styles.entryText}>
            entered LIVE
          </Text>
        </View>

        <View
          style={[
            styles.levelPill, { paddingHorizontal: 3, paddingVertical: 0, marginLeft: 2 },
            { borderColor: theme.edge },
          ]}
        >
          <Text
            style={[
              styles.levelText,
              { color: theme.light },
            ]}
          >
            Lv.{event.level}
          </Text>
        </View>

        <Animated.View
          style={[
            styles.gemArea, { width: 14, height: 24, marginLeft: 1 },
            { opacity: sparkle },
          ]}
        >
          <Text
            style={[
              styles.gem,
              {
                color: theme.light,
                textShadowColor: theme.edge,
              },
            ]}
          >
            {'\u2726'}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 365,
    height: 38,
    zIndex: 110,
    elevation: 110,
    justifyContent: 'center',
  },
  banner: {
    height: 34,
    marginRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 7,
    paddingRight: 6,
    borderTopRightRadius: 17,
    borderBottomRightRadius: 17,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  lowerGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 15,
    opacity: 0.32,
  },
  topLine: {
    position: 'absolute',
    left: 0,
    right: 9,
    top: 0,
    height: 1,
    opacity: 0.95,
  },
  bottomLine: {
    position: 'absolute',
    left: 0,
    right: 12,
    bottom: 0,
    height: 1,
    opacity: 0.8,
  },
  shineGroup: {
    position: 'absolute',
    left: 0,
    top: 1,
    bottom: 1,
    width: 54,
    flexDirection: 'row',
    alignItems: 'stretch',
    opacity: 0.64,
  },
  shineOuter: {
    width: 21,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  shineCore: {
    width: 12,
    opacity: 0.46,
  },
  badge: {
    width: 65,
    height: 48,
    marginRight: 5,
    zIndex: 1,
  },
  message: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 1,
  },
  username: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    flexShrink: 1,
  },
  entryText: {
    color: '#F5E9FF',
    fontSize: 10,
    fontWeight: '600',
  },
  levelPill: {
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginLeft: 4,
    zIndex: 1,
  },
  levelText: {
    fontSize: 10,
    fontWeight: '900',
  },
  gemArea: {
    width: 23,
    height: 29,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 3,
    zIndex: 1,
  },
  gem: {
    fontSize: 20,
    fontWeight: '900',
    textShadowRadius: 9,
    textAlign: 'center',
  },
});