import type { GiftPresentation } from './GiftStudioCatalog';
import type { RemoteGift } from './RemoteGiftCatalogEngine';

const categories = new Set([
  'Popular', 'Standard', 'Luxury', 'Love',
  'Special', 'Exclusive', 'Legend',
]);

const rarities = new Set([
  'Common', 'Rare', 'Epic', 'Legendary',
]);

export function mapRemoteGift(
  gift: RemoteGift
): GiftPresentation | null {
  if (
    !categories.has(gift.category) ||
    !rarities.has(gift.rarity)
  ) {
    return null;
  }

  return {
    id: gift.gift_id,
    name: gift.display_name,
    category: gift.category as GiftPresentation['category'],
    rarity: gift.rarity as GiftPresentation['rarity'],
    icon: '',
    durationMs: gift.duration_ms,
    sendable: true,
    assetReady: true,
    assetImageSource: { uri: gift.thumbnailUri },
    remoteAsset: {
      version: gift.asset_version,
      thumbnailUri: gift.thumbnailUri,
      animationUri: gift.animationUri,
      audioUri: gift.audioUri,
    },
  };
}

