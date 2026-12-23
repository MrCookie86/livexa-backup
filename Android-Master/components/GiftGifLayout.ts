/**
 * Live Social GIF overlay layout presets.
 * IMPORTANT: new GIFs automatically use DEFAULT_LAYOUT. Add a preset ONLY if
 * a gift needs bespoke art direction; the playback engine never needs edits.
 * Existing styles are preserved from CinematicGiftEventRenderer-V7R3.tsx.
 */
import type { ImageStyle } from 'react-native';

export type GiftGifLayout = {
  imageStyle: ImageStyle;
  contentFit: 'fill' | 'contain';
  backend: 'expo' | 'react-native';
};

const DEFAULT_LAYOUT: GiftGifLayout = {
  imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '68%' },
  contentFit: 'contain',
  backend: 'expo',
};

const LEGACY_LAYOUTS: Record<string, GiftGifLayout> = {
  'unicorn': {
    imageStyle: { width: '96%', height: '82%', transform: [{ scale: 1.8 }, { translateY: 90 }] },
    contentFit: 'contain', backend: 'react-native',
  },
  'husky': {
    imageStyle: { width: '96%', height: '82%', transform: [{ scale: 1.8 }, { translateY: 90 }] },
    contentFit: 'contain', backend: 'react-native',
  },
  'astronaut': {
    imageStyle: { width: '92%', height: '76%', transform: [{ scale: 1.8 }, { translateY: 90 }] },
    contentFit: 'contain', backend: 'react-native',
  },
  'burj-khalifa': {
    imageStyle: { position: 'absolute', left: '-35%', bottom: 0, width: '170%', height: '68%' },
    contentFit: 'contain', backend: 'expo',
  },
  'burj-khalifa-water-fireworks': {
    imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '68%' },
    contentFit: 'fill', backend: 'expo',
  },
  'white-snow-lion': {
    imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '100%' },
    contentFit: 'fill', backend: 'expo',
  },
  'white-arabian-royal': {
    imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '100%', transform: [{ translateY: 300 }] },
    contentFit: 'contain', backend: 'expo',
  },
  'jet-dubai-green-spill': {
    imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '68%' },
    contentFit: 'fill', backend: 'expo',
  },
  'dubai-desert-safari': {
    imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '68%' },
    contentFit: 'fill', backend: 'expo',
  },
  'atlantis-dubai-romantic': {
    imageStyle: { position: 'absolute', left: 0, bottom: 0, width: '100%', height: '68%' },
    contentFit: 'fill', backend: 'expo',
  },
};

export function getGiftGifLayout(giftId: string): GiftGifLayout {
  return LEGACY_LAYOUTS[giftId] ?? DEFAULT_LAYOUT;
}
