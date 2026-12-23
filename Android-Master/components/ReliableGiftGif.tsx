import React from 'react';
import { Image as ExpoImage } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

type Props = {
  giftId: string;
  source: any;
  style: StyleProp<ImageStyle>;
  onReady?: () => void;
};

export default function ReliableGiftGif({
  giftId,
  source,
  style,
  onReady,
}: Props) {
  return (
    <ExpoImage
      source={source}
      style={style}
      contentFit="contain"
      cachePolicy="memory-disk"
      autoplay={true}
      onLoadStart={() =>
        console.log('[GIFEngine] Loading:', giftId)
      }
      onLoad={(event) => {
        console.log('[GIFEngine] Loaded:', {
          giftId,
          isAnimated: event.source?.isAnimated,
          width: event.source?.width,
          height: event.source?.height,
        });

        onReady?.();

      }}
      onDisplay={() => {
        console.log('[GIFEngine] Displayed:', giftId);
        onReady?.();
      }}
      onError={(event) =>
        console.warn('[GIFEngine] Load error:', giftId, event.error)
      }
    />
  );
}