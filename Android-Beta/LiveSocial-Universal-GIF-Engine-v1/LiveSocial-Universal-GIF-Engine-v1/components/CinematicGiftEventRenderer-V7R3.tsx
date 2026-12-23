import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import GiftGifEngine from './GiftGifEngine';
import { getGiftGifLayout } from './GiftGifLayout';
import { useAudioPlayer } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import GreenScreenGiftRenderer from './GreenScreenGiftRenderer';
export type CinematicGiftPresentation = {
  id: string;
  name: string;
  icon: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  animation?: string;
  sound?: string;
  durationMs?: number;
  assetVideoSource?: any;
  assetSoundSource?: any;
  assetImageSource?: any;
  environment?: string;
  entryDirection?: string;
  assetReady?: boolean;
  renderMode?: string;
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

export default function CinematicGiftEventRenderer({
  visible,
  gift,
  quantity = 1,
  onDismiss,
}: Props) {
  const scale = useRef(new Animated.Value(0.82)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.72)).current;
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Queued identical gift objects also need a fresh GIF instance after dismissal.
  const [gifReplayCycle, setGifReplayCycle] = useState(0);

  // Start empty. The active gift source is attached explicitly when the gift changes.
  const videoPlayer = useVideoPlayer(null);
  const audioPlayer = useAudioPlayer(null);

  const rarity = useMemo(
    () => RARITY_META[gift?.rarity ?? 'Common'],
    [gift?.rarity],
  );

  useEffect(() => {
    let cancelled = false;

    if (dismissTimer.current) {
      clearTimeout(dismissTimer.current);
      dismissTimer.current = null;
    }

    const playGift = async () => {
      // Always stop the previous gift before loading the next one.
      try {
        videoPlayer.pause();
      } catch {}

      try {
        audioPlayer.pause();
      } catch {}
  if (!visible || !gift) {
        opacity.setValue(0);
        scale.setValue(0.82);
        glowScale.setValue(0.72);
        return;
      }

      opacity.setValue(0);
      scale.setValue(0.82);
      glowScale.setValue(0.72);

      // IMPORTANT:
      // Use the real cinematic video whenever it exists.
      // Lion has a known local project asset, so use it even if the registry
      // does not currently expose assetVideoSource.
      // Lion uses a pre-keyed transparent GIF. This avoids runtime chroma-keying
      // and therefore does not depend on Skia for the gift overlay.
      const resolvedVideoSource = gift.assetVideoSource;

      if (resolvedVideoSource) {
        try {
          await videoPlayer.replaceAsync(resolvedVideoSource);
          if (!cancelled) {
            videoPlayer.currentTime = 0;
            videoPlayer.play();
          }
        } catch (error) {
          console.warn('[GiftRenderer] video load/play failed', error);
        }
      }

      // Prepare audio before launching the visual animation.
      if (gift.assetSoundSource) {
        try {
          audioPlayer.replace(gift.assetSoundSource);
          await audioPlayer.seekTo(0);
        } catch (error) {
          console.warn('[GiftRenderer] audio load/seek failed', error);
        }
      }

      if (cancelled) return;

      if (gift.assetSoundSource) {
        try {
          audioPlayer.play();
        } catch (error) {
          console.warn('[GiftRenderer] audio play failed', error);
        }
      }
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
      ]).start();

      const duration = Math.max(1200, gift.durationMs ?? 8200);

      dismissTimer.current = setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: 280,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) {
            try {
              videoPlayer.pause();
            } catch {}
            try {
              audioPlayer.pause();
            } catch {}
            setGifReplayCycle((n) => n + 1);
            onDismiss?.();
          }
        });
      }, duration);
    };

    void playGift();

    return () => {
      cancelled = true;
      if (dismissTimer.current) {
        clearTimeout(dismissTimer.current);
        dismissTimer.current = null;
      }
      try {
        videoPlayer.pause();
      } catch {}
      try {
        audioPlayer.pause();
      } catch {}
    };
  }, [visible, gift, videoPlayer, audioPlayer]);
  if (!visible || !gift) {
    return null;
  }

  const hasVideo = Boolean(gift.assetVideoSource);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        gift.id === 'unicorn' || gift.id === 'burj-khalifa' || gift.id === 'dubai-desert-safari' || gift.id === 'white-arabian-royal' ? styles.unicornOverlay : null,
        {
          opacity:
            gift.id === 'burj-khalifa-water-fireworks' ||
            gift.id === 'white-snow-lion' ||
            gift.id === 'atlantis-dubai-romantic'
              ? 1
              : opacity,
          transform: [{ scale }],
        },
      ]}
    >
      {gift.id !== "astronaut" && gift.id !== "unicorn" && gift.id !== "burj-khalifa" && gift.id !== "burj-khalifa-water-fireworks" && gift.id !== "dubai-desert-safari" ? (
          <Animated.View
            style={[
              styles.outerGlow,
              {
                backgroundColor: rarity.glow,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
        ) : null}

      {gift.renderMode === 'chroma-key' && gift.assetVideoSource ? (
        <GreenScreenGiftRenderer
          sourceModule={gift.assetVideoSource}
          style={styles.video}
          paused={!visible}
        />
      ) : hasVideo ? (
        <VideoView
          player={videoPlayer}
          style={styles.video}
          contentFit="contain"
          nativeControls={false}
        />
      ) : gift.assetImageSource ? (
        <GiftGifEngine
          key={`${gift.id}:${gifReplayCycle}`}
          giftId={gift.id}
          source={gift.assetImageSource}
          eventIdentity={gift}
          style={getGiftGifLayout(gift.id).imageStyle}
          contentFit={getGiftGifLayout(gift.id).contentFit}
          backend={getGiftGifLayout(gift.id).backend}
        />
      ) : (
        <View style={gift.id === 'rose' ? styles.roseReferenceShell : [styles.iconShell, { borderColor: rarity.border }]}>
          <Text style={gift.id === 'rose' ? styles.roseReferenceGlyph : styles.icon}>{gift.icon}</Text>
        </View>
      )}

      {gift.id !== 'unicorn' && gift.id !== 'astronaut' && gift.id !== 'burj-khalifa' && gift.id !== 'burj-khalifa-water-fireworks' && gift.id !== 'white-arabian-royal' && gift.id !== 'jet-dubai-green-spill' && gift.id !== 'dubai-desert-safari' ? (
        <View
          style={[
            styles.labelCard,
            {
              borderColor: rarity.border,
            },
          ]}
        >
          <Text style={styles.name}>{gift.name}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.rarity}>{rarity.label}</Text>
            {quantity > 1 ? (
              <Text style={styles.combo}>COMBO ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â{quantity}</Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGlow: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.38,
  },
  video: {
    width: '92%',
    height: '68%',
  },
  image: {
    width: '78%',
    height: '62%',
  },
  jetDubaiFullScreen: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '68%',
  },
  dubaiDesertSafariImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '68%',
  },
  burjKhalifaWaterFireworksImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '68%',
  },
  whiteSnowLionImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  whiteArabianRoyalImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    transform: [{ translateY: 300 }],
  },
  burjKhalifaImage: {
    position: 'absolute',
    left: '-35%',
    bottom: 0,
    width: '170%',
    height: '68%',
  },
  astronautImage: {
    width: '92%',
    height: '76%',
    transform: [{ scale: 1.8 }, { translateY: 90 }],
  },
  unicornOverlay: {
    justifyContent: 'flex-end',
    paddingBottom: 0,
    transform: [{ translateY: 300 }],
  },
  unicornImage: {
    width: '96%',
    height: '82%',
    transform: [{ scale: 1.8 }, { translateY: 90 }],
  },
  lionGif: {
    width: '72%',
    height: '58%',
  },
  roseReferenceShell: {
    position: 'absolute',
    left: '28.5%',
    top: '42.2%',
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
    zIndex: 220,
  },
  roseReferenceGlyph: {
    fontSize: 48,
    lineHeight: 58,
    textAlign: 'center',
  },  iconShell: {
    width: 150,
    height: 150,
    borderRadius: 75,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,10,16,0.92)',
    borderWidth: 1,
  },
  icon: {
    fontSize: 82,
  },
  labelCard: {
    position: 'absolute',
    bottom: 175,
    minWidth: 150,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: 'rgba(7,10,16,0.88)',
    borderWidth: 1,
    alignItems: 'center',
  },
  name: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  metaRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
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
});















































































