// LIVEXA universal cinematic layout: no playback, transport or audio logic.
import { LOCAL_CINEMATIC_GIFT_METRICS } from './UniversalGiftFrameMetrics';

export const CINEMATIC_GIFT_BOTTOM_DP = 100;

export function isUniversalCinematicGift(gift: { id: string } | null | undefined): boolean {
  return Boolean(gift && Object.prototype.hasOwnProperty.call(LOCAL_CINEMATIC_GIFT_METRICS, gift.id));
}

export function calculateCinematicGiftFrame(
  sourceWidth: number,
  sourceHeight: number,
  screenWidth: number,
  screenHeight: number,
  transparentBottom = 0,
  bottomInset = CINEMATIC_GIFT_BOTTOM_DP,
) {
  const availableHeight = screenHeight - bottomInset;
  if (![sourceWidth, sourceHeight, screenWidth, availableHeight].every(v => Number.isFinite(v) && v > 0)) return null;
  const scale = Math.min(screenWidth / sourceWidth, availableHeight / sourceHeight);
  return {
    position: 'absolute' as const,
    left: (screenWidth - sourceWidth * scale) / 2,
    bottom: bottomInset - transparentBottom * scale,
    width: sourceWidth * scale,
    height: sourceHeight * scale,
  };
}

export function getUniversalCinematicGiftFrame(giftId: string, screenWidth: number, screenHeight: number) {
  const metrics = LOCAL_CINEMATIC_GIFT_METRICS[giftId];
  const bottomInset = (giftId === 'dream-balloons' || giftId === 'love-balloon-festival' || giftId === 'royal-camel-caravan' || giftId === 'peach-heart-island' || giftId === 'adventure-coaster' || giftId === 'turkey-gift-express' || giftId === 'dj-cat' || giftId === 'royal-star-palace' || giftId === 'crystal-heart-island' || giftId === 'harbour-bridge' || giftId === 'exclusive-luxury-jets' || giftId === 'jet-dubai-green-spill' || giftId === 'hero-bear-squad' || giftId === 'thunder-hammer' || giftId === 'hero-bear' || giftId === 'pink-pearl' || giftId === 'bubble-puffer' || giftId === 'cosmic-heart-flight' || giftId === 'mystic-fox-heart' || giftId === 'sky-bomber-squad' || giftId === 'cosmic-meteor' || giftId === 'royal-peacock' || giftId === 'mystic-turtle' || giftId === 'royal-swan' || giftId === 'happy-corgi' || giftId === 'pirate-captain' || giftId === 'coral-fish' || giftId === 'love-capsule' || giftId === 'sky-pirate-ship' || giftId === 'mystic-blue-cat' || giftId === 'golden-dust' || giftId === 'exclusive-dolphin' || giftId === 'fire-phoenix' || giftId === 'golden-phoenix-scepter' || giftId === 'solar-temple' || giftId === 'arnold-the-warrior' || giftId === 'guard-of-snow-princess' || giftId === 'futuristic-whale' || giftId === 'ocean-whale' || giftId === 'exclusive-falcon' || giftId === 'legend-lion' || giftId === 'snow-fox' || giftId === 'dinosaur' || giftId === 'snowmoon-umbrella' || giftId === 'exclusive-dragon' || giftId === 'robotic-octopus' || giftId === 'royal-lion-cub' || giftId === 'legendary-sword' || giftId === 'royal-kingdom' || giftId === 'exclusive-cheetah' || giftId === 'desert-riders' || giftId === 'futuristic-city' || giftId === 'mystical-arena' || giftId === 'desert-warrior' || giftId === 'wolf-moon' || giftId === 'supercar-transparent-test-v1' || giftId === 'legend-desert-falcon' || giftId === 'snow-leopard' || giftId === 'arabian-lion' || giftId === 'black-swan' || giftId === 'mystic-sorcerer')
    ? 0
    : CINEMATIC_GIFT_BOTTOM_DP;

  return metrics
    ? calculateCinematicGiftFrame(
        metrics.width,
        metrics.height,
        screenWidth,
        screenHeight,
        metrics.transparentBottom,
        bottomInset,
      )
    : null;
}
