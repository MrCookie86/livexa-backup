// Live Social - Universal VAP Asset Registry
// Automatically generated

export const VAP_GIFT_ASSETS: Record<string, number> = {
  'universe-transparent-test-v1': require('../assets/gifts-vap/universe-transparent-test-v1.mp4'),
};

export function getVapGiftAsset(giftId: string): number | undefined {
  return VAP_GIFT_ASSETS[giftId];
}
