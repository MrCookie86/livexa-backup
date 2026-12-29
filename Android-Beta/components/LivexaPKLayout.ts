import { cinematicCameraEnd } from './UniversalGiftFrame';

export const PK_SCORE_TOP = 124;
export const PK_SCORE_HEIGHT = 12;
export const PK_CAMERA_TOP = PK_SCORE_TOP + PK_SCORE_HEIGHT;
export const PK_RANK_HEIGHT = 34;
export const pkRankTop = (width: number) => cinematicCameraEnd(width);
export const pkCameraHeight = (width: number) => pkRankTop(width) - PK_CAMERA_TOP;
export const pkCommentsTop = (width: number) => pkRankTop(width) + PK_RANK_HEIGHT + 4;
