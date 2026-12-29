// LIVEXA universal cinematic layout: no playback, transport or audio logic.
import { LOCAL_CINEMATIC_GIFT_METRICS } from './UniversalGiftFrameMetrics';

export const CINEMATIC_GIFT_BOTTOM_DP = 0;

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
  const padding = Math.max(0, Math.min(sourceHeight - 1, transparentBottom));
  const scale = Math.min(screenWidth / sourceWidth, availableHeight / (sourceHeight - padding));
  return {
    position: 'absolute' as const,
    left: (screenWidth - sourceWidth * scale) / 2,
    bottom: bottomInset - padding * scale,
    width: sourceWidth * scale,
    height: sourceHeight * scale,
  };
}

export function getUniversalCinematicGiftFrame(giftId: string, screenWidth: number, screenHeight: number) {
  const metrics = LOCAL_CINEMATIC_GIFT_METRICS[giftId];
  const bottomInset = CINEMATIC_GIFT_BOTTOM_DP;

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

// Shared screen-relative camera end; Solo uses the same virtual line.
export function cinematicCameraEnd(width: number) {
  return 180 + Math.max(0, width - 18) * 0.94;
}
