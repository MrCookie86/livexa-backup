import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  Image,
} from 'react-native';
import { Audio, Video, ResizeMode } from 'expo-av';

export type CinematicGiftPresentation = {
  id: string;
  name: string;
  icon: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  animation?: string;
  sound?: string;
  durationMs?: number;
  assetVideoSource?: any;
  assetImageSource?: any;
  assetSoundSource?: any;
  environment?: string;
  entryDirection?: 'left' | 'right' | 'center';
  assetReady?: boolean;
};

type Props = {
  visible: boolean;
  gift: CinematicGiftPresentation | null;
  quantity?: number;
  onDismiss?: () => void;
  previewOnly?: boolean;
};

const RARITY_META = {
  Common: { glow: 'rgba(255,255,255,0.18)', border: 'rgba(255,255,255,0.28)', label: 'COMMON' },
  Rare: { glow: 'rgba(70,170,255,0.22)', border: 'rgba(70,170,255,0.52)', label: 'RARE' },
  Epic: { glow: 'rgba(168,92,255,0.24)', border: 'rgba(168,92,255,0.56)', label: 'EPIC' },
  Legendary: { glow: 'rgba(255,190,62,0.25)', border: 'rgba(255,190,62,0.62)', label: 'LEGENDARY' },
} as const;

export default function CinematicGiftEventRenderer({
  visible,
  gift,
  quantity = 1,
  onDismiss,
  previewOnly = false,
}: Props) {
  const scale = useRef(new Animated.Value(0.78)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.72)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  const rarity = useMemo(
    () => RARITY_META[gift?.rarity ?? 'Common'],
    [gift?.rarity],
  );

  useEffect(() => {
    let cancelled = false;

    const cleanupSound = async () => {
      if (soundRef.current) {
        try {
          await soundRef.current.stopAsync();
        } catch {}
        try {
          await soundRef.current.unloadAsync();
        } catch {}
        soundRef.current = null;
      }
    };

    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    if (!visible || !gift) {
      opacity.setValue(0);
      scale.setValue(0.78);
      glowScale.setValue(0.72);
      translateX.setValue(0);
      void cleanupSound();
      return () => {
        cancelled = true;
        void cleanupSound();
      };
    }

    const direction = gift.entryDirection ?? 'center';
    const fromX = direction === 'right' ? 420 : direction === 'left' ? -420 : 0;
    translateX.setValue(fromX);
    opacity.setValue(0);
    scale.setValue(0.88);
    glowScale.setValue(0.72);

    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        friction: 6,
        tension: 72,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 0,
        duration: direction === 'center' ? 260 : 520,
        useNativeDriver: true,
      }),
      Animated.timing(glowScale, {
        toValue: 1.2,
        duration: 620,
        useNativeDriver: true,
      }),
    ]).start();

    if (gift.assetSoundSource) {
      Audio.Sound.createAsync(gift.assetSoundSource, { shouldPlay: true })
        .then(({ sound }) => {
          if (cancelled) {
            void sound.unloadAsync();
            return;
          }
          soundRef.current = sound;
        })
        .catch(() => {});
    }

    const duration = Math.max(1200, gift.durationMs ?? 2200);
    timer.current = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          void cleanupSound();
          if (!previewOnly) onDismiss?.();
          else onDismiss?.();
        }
      });
    }, duration);

    return () => {
      cancelled = true;
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      void cleanupSound();
    };
  }, [visible, gift, onDismiss, opacity, scale, glowScale, translateX, previewOnly]);

  if (!visible || !gift) return null;

  const hasVideo = Boolean(gift.assetVideoSource && gift.assetReady);
  const hasImage = Boolean(gift.assetImageSource && gift.assetReady);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        { opacity, transform: [{ translateX }, { scale }] },
      ]}
    >
      <Animated.View
        style={[
          styles.outerGlow,
          { backgroundColor: rarity.glow, transform: [{ scale: glowScale }] },
        ]}
      />

      {hasVideo ? (
        <View style={styles.videoStage}>
          <Video
            source={gift.assetVideoSource}
            style={styles.video}
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay
            isLooping={false}
            useNativeControls={false}
          />
          <View style={styles.videoLabel}>
            <Text style={styles.videoLabelText}>
              {gift.name}{gift.environment ? ` • ${gift.environment}` : ''}
            </Text>
          </View>
        </View>
      ) : hasImage ? (
        <View style={styles.transparentImageStage}>
          <Image
            source={gift.assetImageSource}
            style={styles.transparentImage}
            resizeMode="contain"
          />
        </View>
      ) : (
        <View style={[styles.card, { borderColor: rarity.border }]}>
          <View style={styles.iconShell}>
            <Text style={styles.icon}>{gift.icon}</Text>
          </View>
          <Text style={styles.name}>{gift.name}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.rarity}>{rarity.label}</Text>
            {quantity > 1 ? <Text style={styles.combo}>COMBO ×{quantity}</Text> : null}
          </View>
          {gift.animation || gift.sound ? (
            <Text style={styles.engineMeta}>
              {gift.animation ? 'ANIM' : ''}{gift.animation && gift.sound ? '  •  ' : ''}{gift.sound ? 'SFX' : ''}
            </Text>
          ) : null}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 175,
    zIndex: 95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.9,
  },
  videoStage: {
    width: '86%',
    height: 360,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  transparentImageStage: {
    width: '72%',
    height: 430,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  transparentImage: {
    width: '100%',
    height: '100%',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  videoLabel: {
    position: 'absolute',
    bottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(5,8,13,0.72)',
  },
  videoLabelText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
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
    width: 82, height: 82, borderRadius: 41,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.20)',
  },
  icon: { fontSize: 50 },
  name: { marginTop: 8, color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  metaRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 8 },
  rarity: { color: '#DDE4EE', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  combo: { color: '#8DFFB7', fontSize: 10, fontWeight: '900' },
  engineMeta: { marginTop: 6, color: 'rgba(255,255,255,0.42)', fontSize: 7, fontWeight: '800', letterSpacing: 0.7 },
});
