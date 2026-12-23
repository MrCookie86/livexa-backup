export type GifterCelebrationTier =
  | 'emerald'
  | 'purple-green'
  | 'royal-gold'
  | 'royal-platinum'
  | 'legendary';

export type GifterCelebrationTheme = {
  tier: GifterCelebrationTier;
  durationMs: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  milestone: boolean;
};

export const GIFTER_CELEBRATION_MILESTONES = [
  10, 20, 25, 30, 40, 50
] as const;

export function getGifterCelebrationTheme(
  level: number
): GifterCelebrationTheme | null {
  if (!Number.isInteger(level) || level < 2 || level > 50) {
    return null;
  }

  const milestone =
    GIFTER_CELEBRATION_MILESTONES.some(value => value === level);

  if (level <= 9) {
    return {
      tier: 'emerald',
      durationMs: 2000,
      primaryColor: '#00D978',
      secondaryColor: '#D9E5E8',
      glowColor: '#00FF87',
      milestone,
    };
  }

  if (level <= 19) {
    return {
      tier: 'purple-green',
      durationMs: 3000,
      primaryColor: '#9B45FF',
      secondaryColor: '#00E68A',
      glowColor: '#B958FF',
      milestone,
    };
  }

  if (level <= 29) {
    return {
      tier: 'royal-gold',
      durationMs: 4000,
      primaryColor: '#F5C451',
      secondaryColor: '#00CC77',
      glowColor: '#FFD66B',
      milestone,
    };
  }

  if (level <= 39) {
    return {
      tier: 'royal-platinum',
      durationMs: 5000,
      primaryColor: '#DDE9F1',
      secondaryColor: '#00DB89',
      glowColor: '#C1F7EC',
      milestone,
    };
  }

  return {
    tier: 'legendary',
    durationMs: 6000,
    primaryColor: '#8B35E8',
    secondaryColor: '#E82754',
    glowColor: '#FF4178',
    milestone,
  };
}