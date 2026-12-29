import React from 'react';
import {
  Image,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
} from 'react-native';

type Props = {
  source: ImageSourcePropType;
  style: StyleProp<ImageStyle>;
};

export default function GiftGifRenderer({
  source,
  style,
}: Props) {
  return (
    <Image
      source={source}
      style={style}
      resizeMode="contain"
      fadeDuration={0}
      onLoad={() => console.log('[GiftGifRenderer] Loaded')}
      onError={(event) =>
        console.warn('[GiftGifRenderer] Error', event.nativeEvent)
      }
    />
  );
}
