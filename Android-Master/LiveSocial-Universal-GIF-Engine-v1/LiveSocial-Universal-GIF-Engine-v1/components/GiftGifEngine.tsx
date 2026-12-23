/**
 * Live Social universal GIF playback adapter.
 *
 * - Original encoded GIF bytes are never converted or modified.
 * - New registry GIFs use Expo Image by default without any gift-specific code.
 * - Each new gift event re-mounts a fresh native image for reliable replay.
 * - If Expo Image cannot decode a bundled asset as animated, retries a local
 *   file URI via expo-asset, then falls back once to React Native Image.
 * - Native decoder status is logged; we NEVER claim movement from onLoad alone.
 *
 * Note: the Android decoder must still support the particular GIF. Invalid or
 * very memory-intensive files cannot be made compatible by JS alone.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import { Image as ExpoImage } from 'expo-image';
import {
  Image as RNImage,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
} from 'react-native';

export type GifBackend = 'expo' | 'react-native';
type Mode = 'bundled' | 'local-file' | 'react-native';

type Props = {
  giftId: string;
  source: ImageSourcePropType;
  style: StyleProp<ImageStyle>;
  /** Presentation object identity distinguishes sequential sends of same ID. */
  eventIdentity: object;
  backend?: GifBackend;
  contentFit?: 'fill' | 'contain';
};

const localGifUriCache = new Map<number, string>();

async function getOriginalGifFileUri(source: ImageSourcePropType): Promise<string | null> {
  if (typeof source !== 'number') return null;
  const cached = localGifUriCache.get(source);
  if (cached) return cached;
  const asset = Asset.fromModule(source);
  await asset.downloadAsync();
  const uri = asset.localUri;
  if (uri) localGifUriCache.set(source, uri);
  return uri ?? null;
}

export default function GiftGifEngine({
  giftId,
  source,
  style,
  eventIdentity,
  backend = 'expo',
  contentFit = 'contain',
}: Props) {
  const imageRef = useRef<ExpoImage>(null);
  const previousIdentity = useRef(eventIdentity);
  const latestIdentity = useRef(eventIdentity);
  latestIdentity.current = eventIdentity;
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<Mode>(backend === 'react-native' ? 'react-native' : 'bundled');
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [animationLoaded, setAnimationLoaded] = useState(false);

  // Called only after Expo has refused/failed to decode the encoded GIF.
  // This intentionally avoids an expensive file copy during every normal send.
  const retryFromLocalFile = () => {
    if (mode !== 'bundled') {
      // Do not update the Glide view synchronously from native onLoad/onError.
      requestAnimationFrame(() => setMode('react-native'));
      return;
    }
    if (typeof source !== 'number') {
      console.warn('[GiftGifEngine] No bundled module for local retry', giftId);
      requestAnimationFrame(() => setMode('react-native'));
      return;
    }
    const requestedFor = eventIdentity;
    void getOriginalGifFileUri(source).then(
      (uri) => {
        if (latestIdentity.current !== requestedFor) return;
        if (uri) {
          console.log('[GiftGifEngine] retry encoded GIF from local file', giftId);
          setLocalUri(uri);
          setAnimationLoaded(false);
          setMode('local-file');
        } else {
          console.warn('[GiftGifEngine] No GIF file URI', giftId);
          setMode('react-native');
        }
      },
      (error) => {
        if (latestIdentity.current !== requestedFor) return;
        console.warn('[GiftGifEngine] Asset URI failed', giftId, error);
        setMode('react-native');
      },
    );
  };

  // Fresh gift events (including repeated sends with the same ID) restart GIF.
  useEffect(() => {
    if (previousIdentity.current !== eventIdentity) {
      previousIdentity.current = eventIdentity;
      setAttempt((n) => n + 1);
      setLocalUri(null);
      setAnimationLoaded(false);
      setMode(backend === 'react-native' ? 'react-native' : 'bundled');
    }
  }, [eventIdentity, backend]);

  // Start after the load callback, never directly from Glide's load callback.
  useEffect(() => {
    if (!animationLoaded || mode === 'react-native') return;
    let active = true;
    void imageRef.current?.startAnimating().then(
      () => {
        if (active) console.log('[GiftGifEngine] native playback requested', giftId);
      },
      (error) => {
        if (!active) return;
        console.warn('[GiftGifEngine] startAnimating failed', giftId, error);
        retryFromLocalFile();
      },
    );
    return () => { active = false; };
  }, [animationLoaded, mode, attempt, giftId]);

  const replayKey = `${giftId}:${attempt}:${mode}`;

  if (mode === 'react-native') {
    return (
      <RNImage
        key={replayKey}
        source={source}
        style={style}
        resizeMode={contentFit === 'fill' ? 'stretch' : 'contain'}
        fadeDuration={0}
        onLoad={() => console.log('[GiftGifEngine] RN Image loaded', giftId)}
        onError={(event) =>
          console.warn('[GiftGifEngine] RN Image failed', giftId, event.nativeEvent)
        }
      />
    );
  }

  return (
    <ExpoImage
      key={replayKey}
      ref={imageRef}
      source={mode === 'local-file' && localUri ? { uri: localUri } : source}
      style={style}
      contentFit={contentFit}
      cachePolicy="none"
      transition={0}
      autoplay
      recyclingKey={replayKey}
      onLoad={(event) => {
        console.log('[GiftGifEngine] decoded', {
          giftId,
          path: mode,
          isAnimated: event.source?.isAnimated,
          width: event.source?.width,
          height: event.source?.height,
        });
        if (event.source?.isAnimated === false) {
          console.warn('[GiftGifEngine] Native decoder returned static image', giftId, mode);
          retryFromLocalFile();
        } else if (event.source?.isAnimated === true) {
          setAnimationLoaded(true);
        } else {
          console.warn('[GiftGifEngine] Native animation status unknown', giftId);
        }
      }}
      onError={(event) => {
        console.warn('[GiftGifEngine] GIF load error', giftId, mode, event.error);
        retryFromLocalFile();
      }}
    />
  );
}
