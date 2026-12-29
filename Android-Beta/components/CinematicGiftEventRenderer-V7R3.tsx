import { prepareRemoteGiftAsset } from './RemoteVapCacheEngine';
import { getCloudGift, resolveCloudGiftAsset } from './LivexaCloudGiftResolver';
import { retainRemoteGiftAsset } from './RemoteVapCacheEngine';
import { prepareRemoteGiftAudio } from './RemoteGiftAudioCacheEngine';
import { Platform } from 'react-native';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useAudioPlayer } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import ReliableGiftGif from './ReliableGiftGif';
import LiveSocialVapPlayer from './LiveSocialVapPlayer';
import { getVapGiftAsset } from './VapGiftAssetRegistry';
import GreenScreenGiftRenderer from './GreenScreenGiftRenderer';
import { UniversalGiftOverlayPortal, useUniversalGiftOverlayAvailable, useUniversalGiftCanvasSize } from './UniversalCinematicGiftOverlay';
import { getUniversalCinematicGiftFrame } from './UniversalGiftFrame';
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
  remoteAsset?: {
    version: number;
    thumbnailUri: string;
    animationUri: string;
    audioUri: string | null;
  };
};

type Props = {
  visible: boolean;
  gift: CinematicGiftPresentation | null;
  quantity?: number;
  onDismiss?: (reason?: 'gif-load-timeout') => void;
  onVisualReady?: () => void;
  onCloudVapFallback?: () => void;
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

function CinematicGiftEventRendererCore({
  visible,
  gift,
  quantity = 1,
  onDismiss,
  onVisualReady,
  onCloudVapFallback,
}: Props) {
  const canvas = useUniversalGiftCanvasSize();
  const overlayAvailable = useUniversalGiftOverlayAvailable();
  const scale = useRef(new Animated.Value(0.82)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.72)).current;
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gifLoadedRef = useRef(false);
  const gifTimerStartRef = useRef<(() => void) | null>(null);
  const gifWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visualReadyOnceRef = useRef(false);
  const [vapFailed, setVapFailed] = React.useState(false);

  React.useEffect(() => {
    setVapFailed(false);
  }, [gift]);
  const markImageReady = () => {
    if (gifLoadedRef.current) return;
    gifLoadedRef.current = true;
    gifTimerStartRef.current?.();
    if (!visualReadyOnceRef.current) {
      visualReadyOnceRef.current = true;
      onVisualReady?.();
    }
  };

  // Start empty. The active gift source is attached explicitly when the gift changes.
  const videoPlayer = useVideoPlayer(null);
  const audioPlayer = useAudioPlayer(null);

  const rarity = useMemo(
    () => RARITY_META[gift?.rarity ?? 'Common'],
    [gift?.rarity],
  );

  useEffect(() => {
    let cancelled = false; let releaseAudioCache: (() => void) | undefined;
    // Keep sound prepared, but never start it before the visual timeline starts.
    let visualStarted = false;
    let audioPrepared = false;
    const playPreparedAudio = () => {
      if (!cancelled && visualStarted && audioPrepared) {
        try { audioPlayer.play(); }
        catch (error) { console.warn('[GiftRenderer] audio start failed', error); }
      }
    };
    gifLoadedRef.current = false;
    visualReadyOnceRef.current = false;
    gifTimerStartRef.current = null;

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

      // Show GIF/image overlay without waiting for audio preparation.
      if (gift.assetImageSource && !resolvedVideoSource) {
        opacity.setValue(1);
        scale.setValue(1);
      }

      // Prepare sound early, but start it only when the visual's duration starts.
      // A slow sound preparation never delays the visible gift or its queue.
      if (gift.assetSoundSource || gift.remoteAsset?.audioUri) {
        void (async () => {
          try {
            // REMOTE_GIFT_AUDIO_V1
            let soundSource = gift.assetSoundSource;

            if (!cancelled && gift.remoteAsset?.audioUri) {
              releaseAudioCache = retainRemoteGiftAsset(gift.id, gift.remoteAsset.version, "m4a");
              const localUri = await prepareRemoteGiftAudio(
                gift.id,
                gift.remoteAsset.version,
                gift.remoteAsset.audioUri
              );

              soundSource = { uri: localUri };
            }

            if (cancelled || !soundSource) return;

            audioPlayer.replace(soundSource);
            await audioPlayer.seekTo(0);
            if (cancelled) return;
            audioPrepared = true;
            playPreparedAudio();
          } catch (error) {
            if (!cancelled) console.warn('[GiftRenderer] audio preparation failed', error);
          }
        })();
      }

      if (cancelled) return;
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

      const startDismissTimer = () => {
        if (cancelled || dismissTimer.current) return;
        if (gifWatchdogRef.current) {
          clearTimeout(gifWatchdogRef.current);
          gifWatchdogRef.current = null;
        }
        console.log('[GiftLifecycle] Duration started:', gift.id);
        visualStarted = true;
        playPreparedAudio();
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
            onDismiss?.();
          }
        });
        }, duration);
      };

      if (gift.assetImageSource && !resolvedVideoSource) {
        gifTimerStartRef.current = startDismissTimer;

        if (gifLoadedRef.current) {
          startDismissTimer();
        } else {
          console.log('[GiftLifecycle] Waiting for GIF:', gift.id);
          gifWatchdogRef.current = setTimeout(() => {
            if (cancelled || gifLoadedRef.current) return;
            console.warn('[GiftLifecycle] GIF load timeout:', gift.id);
            onDismiss?.('gif-load-timeout');
          }, 30000);
        }
      } else {
        startDismissTimer();
      }
    };

    void playGift();

    return () => {
      cancelled = true; releaseAudioCache?.();
      gifTimerStartRef.current = null;
      if (gifWatchdogRef.current) {
        clearTimeout(gifWatchdogRef.current);
        gifWatchdogRef.current = null;
      }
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

  const universalFrame = overlayAvailable
    ? getUniversalCinematicGiftFrame(gift.id, canvas.width, canvas.height) ?? (gift.remoteAsset || gift.assetVideoSource || getVapGiftAsset(gift.id) || (gift.durationMs ?? 0) > 3000 ? { position: 'absolute' as const, left: 0, bottom: 0, width: canvas.width, height: canvas.height } : null)
    : null;
  const hasVideo = Boolean(gift.assetVideoSource);

  // LIVEXA_GSYNC09_SMALL_COMBO_COUNTER_V1
  const showSmallCombo =
    quantity > 1 &&
    typeof gift.durationMs === 'number' &&
    gift.durationMs > 0 &&
    gift.durationMs <= 3000 &&
    !hasVideo &&
    !gift.remoteAsset &&
    !getVapGiftAsset(gift.id);
  // REMOTE_VAP_SOURCE_V1
  const vapAsset =
    gift.remoteAsset?.animationUri ?? getVapGiftAsset(gift.id);

  const useVap =
    Platform.OS === 'android' &&
    Boolean(vapAsset) &&
    !vapFailed &&
    !hasVideo &&
    !((globalThis as any).__LiveSocialVapFailedGifts?.has(gift.id));

  const vapLayout = universalFrame ?? (
    gift.id === 'white-snow-lion'
      ? styles.portraitSpecialImage
      : gift.id === 'supercar-transparent-test-v1'
        ? styles.supercarRaisedImage
        : gift.id === 'burj-khalifa'
          ? styles.burjKhalifaImage
          : gift.id === 'burj-khalifa-water-fireworks'
            ? [styles.whiteArabianRoyalImage, { bottom: 85 }]
            : styles.burjReferenceImage);

  const visual = (
    <Animated.View
      pointerEvents="none"
      onLayout={universalFrame ? event => {
        if (__DEV__) console.log('[UniversalGiftLayout]', { giftId: gift.id, root: event.nativeEvent.layout, frame: universalFrame });
      } : undefined}
      style={[
        styles.overlay,
        !universalFrame && (gift.id === 'unicorn' || gift.id === 'burj-khalifa' || gift.id === 'white-arabian-royal') ? styles.unicornOverlay : null,
        {
          opacity:
            gift.id === 'burj-khalifa-water-fireworks' ||
            gift.id === 'legend-black-tiger' || gift.id === 'legend-cosmic-kingdom' || gift.id === 'legend-luxury-yacht' || gift.id === 'legend-jungle-kingdom' || gift.id === 'legend-royal-car' || gift.id === 'legend-desert-falcon' || gift.id === 'exclusive-space-shuttle' || gift.id === 'exclusive-kitten-leopard' || gift.id === 'exclusive-astronaut-rocket' || gift.id === 'exclusive-dolphin' || gift.id === 'exclusive-falcon' || gift.id === 'exclusive-luxury-jets' || gift.id === 'exclusive-cheetah' || gift.id === 'exclusive-royal-kitten' || gift.id === 'exclusive-dragon' || gift.id === 'exclusive-sky-whale' || gift.id === 'exclusive-superbike' || gift.id === 'white-snow-lion' ||
            gift.id === 'atlantis-dubai-romantic' || gift.id === 'luxury-villa'
              ? 1
              : opacity,
          transform: universalFrame ? [] : [{ scale }],
        },
      ]}
    >
      {gift.id !== 'rose' && gift.id !== 'legend-lion' && gift.id !== 'rose' && gift.id !== 'supercar-transparent-test-v1' && gift.id !== 'universe-transparent-test-v1' && gift.id !== 'white-snow-lion' && gift.id !== "astronaut" && gift.id !== "unicorn" && gift.id !== "burj-khalifa" && gift.id !== "burj-khalifa-water-fireworks" && gift.id !== "dubai-desert-safari" && gift.id !== "luxury-villa" && !gift.id.startsWith('basic-') && !gift.assetImageSource ? (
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
          style={universalFrame ?? styles.video}
          paused={!visible}
        />
      ) : hasVideo ? (
        <VideoView
          player={videoPlayer}
          style={(universalFrame ?? (gift.id === 'legend-lion' ? styles.whiteArabianRoyalImage : styles.video)) as any}
          contentFit="contain"
          nativeControls={false}
        />
      ) : useVap && vapAsset ? (
        <View style={vapLayout as any} pointerEvents="none">
          <LiveSocialVapPlayer
            key={gift.id}
            source={vapAsset}
            remoteGiftId={typeof vapAsset === 'string' && gift.remoteAsset ? gift.id : undefined}
            remoteVersion={typeof vapAsset === 'string' ? gift.remoteAsset?.version : undefined}
            onStarted={() => {
              console.log('[VAP] Playback started:', gift.id);
              markImageReady();
            }}
            onCompleted={() => {
              console.log('[VAP] Playback completed:', gift.id);

              if (dismissTimer.current) {
                clearTimeout(dismissTimer.current);
                dismissTimer.current = null;
              }

              if (gifWatchdogRef.current) {
                clearTimeout(gifWatchdogRef.current);
                gifWatchdogRef.current = null;
              }

              onDismiss?.();
            }}
            onError={(message) => {
              console.warn('[VAP] GIF fallback:', gift.id, message);

              if (message === 'VAP startup timeout' && !gift.remoteAsset) {
                ((globalThis as any).__LiveSocialVapFailedGifts ??= new Set<string>()).add(gift.id);
                console.warn('[VAPProtection] Individual GIF fallback enabled:', gift.id);
              }
              if (onCloudVapFallback) {
                onCloudVapFallback();
                return;
              }
              setVapFailed(true);
            }}
          />
        </View>
      ) : gift.assetImageSource ? (
        gift.id === 'burj-khalifa-water-fireworks' ? (
          <ReliableGiftGif
            key={gift.id}
            giftId={gift.id}
            source={gift.assetImageSource}
            style={(universalFrame ?? [styles.whiteArabianRoyalImage, { bottom: 85 }]) as any}
            onReady={markImageReady}
          />
        ) : gift.id === 'legend-lion' ? (
          <ExpoImage
            key={gift.id}
            source={gift.assetImageSource}
            style={(universalFrame ?? styles.burjReferenceImage) as any}
            contentFit="contain"
            contentPosition="bottom"
            onLayout={e => console.log("[LionFrame]", e.nativeEvent.layout)}
            
            autoplay
            onLoad={() => { console.log('[LionGIF] loaded'); markImageReady(); }}
            onError={(event) => console.log('[LionGIF] error', event)}
          />
        ) : gift.id === 'luxury-villa' ? (
          <ReliableGiftGif
            key={gift.id}
            giftId={gift.id}
            source={gift.assetImageSource}
            style={(universalFrame ?? styles.burjReferenceImage) as any}
            onReady={markImageReady}
          />
        ) : gift.id === 'dubai-desert-safari' ? (
          <ReliableGiftGif
            key={gift.id}
            giftId={gift.id}
            source={gift.assetImageSource}
            style={(universalFrame ?? styles.burjReferenceImage) as any}
            onReady={() => {
              markImageReady();
            }}
          />
        ) : (gift.id === 'crystal-heart' || gift.id === 'money-gun' || gift.id === 'fireworks' || gift.id === 'legend-black-tiger' || gift.id === 'legend-cosmic-kingdom' || gift.id === 'legend-luxury-yacht' || gift.id === 'legend-jungle-kingdom' || gift.id === 'legend-royal-car' || gift.id === 'legend-desert-falcon' || gift.id === 'exclusive-space-shuttle' || gift.id === 'exclusive-kitten-leopard' || gift.id === 'exclusive-astronaut-rocket' || gift.id === 'exclusive-dolphin' || gift.id === 'exclusive-falcon' || gift.id === 'exclusive-luxury-jets' || gift.id === 'exclusive-cheetah' || gift.id === 'exclusive-royal-kitten' || gift.id === 'exclusive-dragon' || gift.id === 'exclusive-sky-whale' || gift.id === 'exclusive-superbike' || gift.id === 'white-snow-lion' || gift.id === 'white-arabian-royal' || gift.id === 'jet-dubai-green-spill' || gift.id === 'bullet-train' || gift.id === 'wolf-moon' || gift.id === 'eagle' || gift.id === 'dubai-desert-safari' || gift.id === 'atlantis-dubai-romantic' || gift.id === 'luxury-villa' || gift.id === 'luxury-villa' || gift.id === 'burj-khalifa-water-fireworks') ? (
          <ExpoImage
            key={gift.id}
            source={gift.assetImageSource}
            style={(universalFrame ?? (gift.id === "white-snow-lion" ? styles.portraitSpecialImage : styles.burjReferenceImage)) as any}
            resizeMode={universalFrame ? undefined : gift.id === "white-snow-lion" ? "stretch" : "contain"}
            contentFit={universalFrame ? "contain" : undefined}
            contentPosition={universalFrame ? "bottom" : undefined}
            autoplay
            onLoad={() => {
              console.log('[SpecialGift] GIF loaded:', gift.id);
              markImageReady();
            }}
            onError={(event) => console.log('[SpecialGift] GIF error:', gift.id, event)}
          />
        ) : gift.id === 'burj-khalifa' ? (
          <ExpoImage
            key={gift.id}
            source={gift.assetImageSource}
            style={(universalFrame ?? styles.burjKhalifaImage) as any}
            resizeMode={universalFrame ? undefined : "contain"}
            contentFit={universalFrame ? "contain" : undefined}
            contentPosition={universalFrame ? "bottom" : undefined}
            autoplay
            onLoad={() => { console.log('[BurjImageLoad] loaded'); markImageReady(); }}
            onError={(event) => console.log('[BurjImageLoad] error', event)}
          />
        ) : (
          <Image
            source={gift.assetImageSource}
            style={(universalFrame ?? (gift.id === 'supercar-transparent-test-v1' ? styles.supercarRaisedImage : styles.burjReferenceImage)) as any}
            resizeMode={universalFrame ? "contain" : gift.id === "supercar-transparent-test-v1" ? "stretch" : "contain"}
            onLoad={markImageReady}
            onError={e => console.warn('[GiftRenderer] Image load error:', gift.id, e.nativeEvent.error)}
          />
        )
      ) : (
        <View style={gift.id === 'rose' ? styles.roseReferenceShell : [styles.iconShell, { borderColor: rarity.border }]}>
          <Text style={gift.id === 'rose' ? styles.roseReferenceGlyph : styles.icon}>{gift.icon}</Text>
        </View>
      )}

      {gift.id !== 'rose' && gift.id !== 'supercar-transparent-test-v1' && gift.id !== 'universe-transparent-test-v1' && gift.id !== 'white-snow-lion' && gift.id !== 'unicorn' && gift.id !== 'astronaut' && gift.id !== 'burj-khalifa' && gift.id !== 'burj-khalifa-water-fireworks' && gift.id !== 'white-arabian-royal' && gift.id !== 'jet-dubai-green-spill' && gift.id !== 'dubai-desert-safari' && gift.id !== 'luxury-villa' && gift.id !== 'rose' && gift.id !== 'legend-lion' && !gift.id.startsWith('basic-') && !gift.assetImageSource ? (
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
            {quantity > 1 && !showSmallCombo ? (
              <Text style={styles.combo}>COMBO x{quantity}</Text>
            ) : null}
          </View>
        </View>
      ) : null}
      {showSmallCombo ? (
        <View style={styles.smallComboBadge}>
          <Text style={styles.smallComboText}>
            x{quantity}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );

  return universalFrame ? (
    <UniversalGiftOverlayPortal>{visual}</UniversalGiftOverlayPortal>
  ) : visual;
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
  standardGiftCommentsImage: {
    position: 'absolute',
    left: '5%',
    bottom: '0%',
    width: '90%',
    height: '55%',
  },
  basicGiftCommentsImage: {
    position: 'absolute',
    left: '25%',
    bottom: '16%',
    width: '50%',
    height: '25%',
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
  universeWideImage: {
    position: 'absolute',
    left: 0,
    bottom: 64,
    width: '100%',
    height: '62%',
  },
  jetDubaiFullScreen: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '68%',
  },
  burjCompactImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '45%',
  },
  supercarShortImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '50%',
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
    bottom: -80,
    width: '100%',
    height: '68%',
  },
  supercarCompactImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '68%',
    transform: [{ translateY: 0 }],
  },
  dolphinFullWidthImage: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: '68%',
  },
  legendLionImage: {
    position: 'absolute',
    left: 0,
    bottom: 75,
    width: '100%',
    aspectRatio: 560 / 355,
  },
  supercarRaisedImage: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 125,
    width: '100%',
    height: '52%',
  },
  portraitSpecialImage: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 125,
    width: '100%',
    height: '52%',
    transform: [{ translateY: 120 }],
  },
  burjReferenceImage: {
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
  astronautCosmicImage: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 0,
    width: '65%',
    height: '65%',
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
  smallComboBadge: {
    position: 'absolute',
    right: '12%',
    bottom: '28%',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 18,
    backgroundColor: 'rgba(7,10,16,0.82)',
    borderWidth: 1,
    borderColor: '#36E58C',
    zIndex: 230,
  },
  smallComboText: {
    color: '#8DFFB7',
    fontSize: 22,
    fontWeight: '900',
  },
  combo: {
    color: '#8DFFB7',
    fontSize: 10,
    fontWeight: '900',
  },
});


























































































async function withGiftDeadline<T>(
  task: Promise<T>,
  milliseconds: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      task,
      new Promise<T>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Gift preparation timeout')),
          milliseconds
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default function CinematicGiftEventRenderer(props: Props) {
  const { visible, gift } = props;

  const [prepared, setPrepared] = React.useState<{
    original: CinematicGiftPresentation;
    presentation: CinematicGiftPresentation;
    mode: 'mp4' | 'gif' | 'local';
  } | null>(null);

  const fallbackRequest = React.useRef<(() => void) | null>(null);

  const cloud = gift ? getCloudGift(gift.id) : null;
  const hasMp4 = Boolean(cloud?.assets.some(a => a.type === 'mp4'));
  const hasGif = Boolean(cloud?.assets.some(a => a.type === 'gif'));
  const useCloud = hasMp4 || hasGif;

  React.useEffect(() => {
    if (!visible || !gift || !cloud || !useCloud) return;

    let cancelled = false;
    let fallbackStarted = false;
    let releaseGif: (() => void) | undefined;

    const audioTask = withGiftDeadline(
      resolveCloudGiftAsset(gift.id, 'm4a'),
      5000
    ).catch(() => null);

    const showLocal = () => {
      if (cancelled) return;

      setPrepared({
        original: gift,
        presentation: gift,
        mode: 'local',
      });
    };

    const showGif = async () => {
      if (cancelled || fallbackStarted) return;
      fallbackStarted = true;

      setPrepared(null);

      if (!hasGif) {
        showLocal();
        return;
      }

      try {
        const gifUri = await withGiftDeadline(
          resolveCloudGiftAsset(gift.id, 'gif'),
          8000
        );

        if (cancelled) return;
        if (!gifUri) throw new Error('Missing cloud GIF');

        releaseGif = retainRemoteGiftAsset(
          gift.id, cloud.version, 'gif'
        );

        const localGif = await withGiftDeadline(
          prepareRemoteGiftAsset(
            gift.id, cloud.version, gifUri, 'gif'
          ),
          25000
        );

        const audioUri = await audioTask;

        if (cancelled) return;

        setPrepared({
          original: gift,
          mode: 'gif',
          presentation: {
            ...gift,
            assetImageSource: { uri: localGif },
            assetVideoSource: undefined,
            remoteAsset: {
              version: cloud.version,
              animationUri: '',
              audioUri,
              thumbnailUri: gift.remoteAsset?.thumbnailUri ?? '',
            },
          },
        });

        console.log('[CloudGift] GIF_READY:', gift.id);
      } catch (error) {
        console.warn('[CloudGift] GIF unavailable:', gift.id, error);
        showLocal();
      }
    };

    fallbackRequest.current = () => {
      void showGif();
    };

    const prepare = async () => {
      if (!hasMp4 || Platform.OS !== 'android') {
        await showGif();
        return;
      }

      try {
        const animationUri = await withGiftDeadline(
          resolveCloudGiftAsset(gift.id, 'mp4'),
          8000
        );

        const audioUri = await audioTask;

        if (cancelled) return;
        if (!animationUri) throw new Error('Missing cloud MP4');

        if ((globalThis as any).__LiveSocialVapFailedGifts?.has(gift.id)) {
          await showGif();
          return;
        }

        setPrepared({
          original: gift,
          mode: 'mp4',
          presentation: {
            ...gift,
            assetVideoSource: undefined,
            remoteAsset: {
              version: cloud.version,
              animationUri,
              audioUri,
              thumbnailUri: gift.remoteAsset?.thumbnailUri ?? '',
            },
          },
        });

        console.log('[CloudGift] MP4_FIRST:', gift.id);
      } catch {
        await showGif();
      }
    };

    void prepare();

    return () => {
      cancelled = true;
      fallbackRequest.current = null;
      releaseGif?.();
      setPrepared(null);
    };
  }, [visible, gift, cloud, useCloud, hasMp4, hasGif]);

  if (visible && gift && useCloud) {
    if (prepared?.original !== gift) return null;

    return (
      <CinematicGiftEventRendererCore
        key={`${gift.id}:${prepared.mode}`}
        {...props}
        gift={prepared.presentation}
        onCloudVapFallback={
          prepared.mode === 'mp4'
            ? () => fallbackRequest.current?.()
            : undefined
        }
      />
    );
  }

  return <CinematicGiftEventRendererCore {...props} />;
}