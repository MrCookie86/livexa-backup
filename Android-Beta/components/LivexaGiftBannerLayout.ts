// GIFTANIM01: display-only geometry. All positions are measured in window dp.
export type GiftRect = { x: number; y: number; width: number; height: number };
export type GiftMode = 'soloHost' | 'soloViewer' | 'multiGuest' | 'paired';
export const GIFT_ROW_HEIGHT = 34;
export const GIFT_ROW_GAP = 4;
export const GIFT_PROTECTED_GAP = 8;
export const GIFT_MAX_VISIBLE = 3;
const valid = (r?: GiftRect): r is GiftRect => !!r &&
  [r.x, r.y, r.width, r.height].every(Number.isFinite) && r.width > 0 && r.height > 0;
export function calculateGiftLane(input: {
  root?: GiftRect; camera?: GiftRect; comments?: GiftRect; rank?: GiftRect;
  mode: GiftMode; requireRank?: boolean;
}) {
  const { root, camera, comments, rank, mode, requireRank } = input;
  const paired = mode === 'paired';
  const multi = mode === 'multiGuest';
  if (!valid(root) || (!valid(comments) && !valid(rank)) ||
      (requireRank && !valid(rank)) || ((paired || multi) && !valid(camera))) return null;
  const left = Math.max(root.x + 12, valid(camera) ? camera.x + 8 : root.x + 12);
  const maxRight = Math.min(root.x + root.width - 12,
    valid(camera) ? camera.x + camera.width / (paired ? 2 : 1) - 6 : Infinity);
  const width = Math.floor(Math.min(root.width * 0.45, maxRight - left));
  if (width < 110) return null;
  const upper = Math.max(root.y + 150, valid(camera) ? camera.y + (paired ? 48 : 4) : root.y + 150);
  // Preserve existing camera name/follow badge at the bottom of a paired or guest tile.
  const protectedTop = Math.min(valid(comments) ? comments.y : Infinity,
    valid(rank) ? rank.y : Infinity,
    valid(camera) ? camera.y + camera.height - (paired || multi ? 36 : 0) : Infinity);
  const bottom = Math.min(protectedTop - GIFT_PROTECTED_GAP, root.y + root.height);
  const capacity = Math.max(0, Math.min(GIFT_MAX_VISIBLE,
    Math.floor((bottom - upper + GIFT_ROW_GAP) / (GIFT_ROW_HEIGHT + GIFT_ROW_GAP))));
  if (!capacity) return null;
  return { left: left - root.x, bottom: root.y + root.height - bottom, width, capacity };
}
