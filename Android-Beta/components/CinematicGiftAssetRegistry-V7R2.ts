import lionTransparent from '../assets/lion-gift-transparent.gif';

export type CinematicGiftAsset = {
  id: string;
  name: string;
  category: 'Popular' | 'Luxury' | 'Love' | 'Special';
  icon: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  animation?: string;
  sound?: string;
  durationMs?: number;
  sendable: boolean;
  assetVideo?: string;
  assetSound?: string;
  assetImageSource?: any;
  environment?: string;
  entryDirection?: 'left' | 'right' | 'center';
  assetReady: boolean;
};

// Presentation/asset registry only. Lion remains preview-only.
// LiveGiftEngine remains the source of truth for sendability and PK scoring.
export const CINEMATIC_GIFT_ASSET_REGISTRY: CinematicGiftAsset[] = [
  {
    id: 'rose', name: 'Rose', category: 'Popular', icon: '🌹', rarity: 'Common',
    animation: 'rose-pop', sound: 'rose', durationMs: 2200, sendable: true,
    assetReady: true,
  },
  {
    id: 'premium-placeholder', name: 'Premium Gift', category: 'Luxury', icon: '✨',
    rarity: 'Legendary', sendable: false, assetReady: false,
  },
  {
    id: 'lion', name: 'Lion', category: 'Luxury', icon: '🦁', rarity: 'Legendary',
    animation: 'lion-transparent-preview', sound: 'lion-roar', durationMs: 8000, sendable: false,
    assetImageSource: lionTransparent,
    environment: 'Jungle', entryDirection: 'right', assetReady: true,
  },
  {
    id: 'falcon', name: 'Falcon', category: 'Special', icon: '🦅', rarity: 'Epic',
    animation: 'falcon-cinematic', sound: 'falcon-swoop', durationMs: 6500, sendable: false,
    environment: 'Desert', entryDirection: 'right', assetReady: false,
  },
  {
    id: 'tiger', name: 'White Tiger', category: 'Love', icon: '🐯', rarity: 'Legendary',
    animation: 'tiger-cinematic', sound: 'tiger-roar', durationMs: 7500, sendable: false,
    environment: 'Snow', entryDirection: 'left', assetReady: false,
  },
  {
    id: 'jet', name: 'Jet', category: 'Special', icon: '✈️', rarity: 'Legendary',
    animation: 'jet-cinematic', sound: 'jet-pass', durationMs: 6000, sendable: false,
    environment: 'Sky', entryDirection: 'right', assetReady: false,
  },
];
