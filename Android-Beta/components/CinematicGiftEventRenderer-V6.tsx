import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type CinematicGiftPresentation = {
  id: string;
  name: string;
  icon: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  animation?: string;
  sound?: string;
  durationMs?: number;
  assetVideo?: string;
  assetSound?: string;
  environment?: string;
  entryDirection?: 'left' | 'right' | 'center';
  assetReady?: boolean;
};

type Props = {
  visible: boolean;
  gift: CinematicGiftPresentation | null;
  quantity?: number;
  onDismiss?: () => void;
};

const RARITY_META = {
  Common: {
    glow: 'rgba(255,255,255,0.18)',
    border: 'rgba(255,255,255,0.28)',
    label: 'COMMON',
  },
  Rare: {
    glow: 'rgba(70,170,255,0.22)',
    border: 'rgba(70,170,255,0.52)',
    label: 'RARE',
  },
  Epic: {
    glow: 'rgba(168,92,255,0.24)',
    border: 'rgba(168,92,255,0.56)',
    label: 'EPIC',
  },
  Legendary: {
    glow: 'rgba(255,190,62,0.25)',
    border: 'rgba(255,190,62,0.62)',
    label: 'LEGENDARY',
  },
} as const;

/**
 * Presentation-only renderer.
 *
 * It does not create, score, or send gifts. The existing LiveGiftEngine
 * remains the source of truth for gift events and PK points.
 *
 * Missing cinematic assets intentionally fall back to the registered icon.
 * This keeps the renderer safe until real gift video/VFX assets are added.
 */
export default function CinematicGiftEventRenderer({
  visible,
  gift,
  quantity = 1,
  onDismiss,
}: Props) {
  const scale = useRef(new Animated.Value(0.72)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.72)).current;
  const travelX = useRef(new Animated.Value(0)).current;
  const travelY = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rarity = useMemo(
    () => RARITY_META[gift?.rarity ?? 'Common'],
    [gift?.rarity],
  );

  useEffect(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    if (!visible || !gift) {
      opacity.setValue(0);
      scale.setValue(0.72);
      glowScale.setValue(0.72);
      travelX.setValue(0);
      travelY.setValue(0);
      return;
    }

    opacity.setValue(0);
    scale.setValue(0.72);
    glowScale.setValue(0.72);
    const entry = gift.entryDirection ?? 'center';
    travelX.setValue(entry === 'right' ? 90 : entry === 'left' ? -90 : 0);
    travelY.setValue(entry === 'center' ? 18 : 0);

    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        friction: 6,
        tension: 72,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(glowScale, {
        toValue: 1.18,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.spring(travelX, { toValue: 0, useNativeDriver: true, friction: 7, tension: 70 }),
      Animated.spring(travelY, { toValue: 0, useNativeDriver: true, friction: 7, tension: 70 }),
    ]).start();

    const duration = Math.max(1200, gift.durationMs ?? 2200);

    timer.current = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          onDismiss?.();
        }
      });
    }, duration);

    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [visible, gift, onDismiss, opacity, scale, glowScale, travelX, travelY]);

  if (!visible || !gift) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          opacity,
          transform: [{ scale }, { translateX: travelX }, { translateY: travelY }],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.outerGlow,
          {
            backgroundColor: rarity.glow,
            transform: [{ scale: glowScale }],
          },
        ]}
      />

      <View
        style={[
          styles.card,
          {
            borderColor: rarity.border,
          },
        ]}
      >
        <View style={styles.iconShell}>
          <Text style={styles.icon}>{gift.icon}</Text>
        </View>

        <Text style={styles.name}>{gift.name}</Text>

        <View style={styles.metaRow}>
          <Text style={styles.rarity}>{rarity.label}</Text>
          {quantity > 1 ? (
            <Text style={styles.combo}>COMBO ×{quantity}</Text>
          ) : null}
        </View>

        {gift.environment ? (
          <Text style={styles.environment}>{gift.environment.toUpperCase()}</Text>
        ) : null}

        {gift.animation || gift.sound ? (
          <Text style={styles.engineMeta}>
            {gift.animation ? 'ANIM' : ''}
            {gift.animation && gift.sound ? '  •  ' : ''}
            {gift.sound ? 'SFX' : ''}
          </Text>
        ) : null}

        {gift.assetVideo ? (
          <Text style={styles.assetPath}>VIDEO {gift.assetReady ? 'READY' : 'HOOK'} • {gift.entryDirection ?? 'center'} ENTRY</Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 205,
    zIndex: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGlow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    opacity: 0.9,
  },
  card: {
    minWidth: 154,
    minHeight: 154,
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderRadius: 28,
    backgroundColor: 'rgba(7,10,16,0.92)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 0 },
    elevation: 18,
  },
  iconShell: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
  },
  icon: {
    fontSize: 50,
  },
  name: {
    marginTop: 8,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  metaRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rarity: {
    color: '#DDE4EE',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  combo: {
    color: '#8DFFB7',
    fontSize: 10,
    fontWeight: '900',
  },
  environment: { marginTop: 5, color: "#FFFFFF", fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  assetPath: { marginTop: 5, color: "rgba(255,255,255,0.38)", fontSize: 6.5, fontWeight: "800", letterSpacing: 0.5 },
  engineMeta: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.42)',
    fontSize: 7,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
});
