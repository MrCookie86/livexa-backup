export type PKMultiplier = 1 | 2 | 3;
export type PKTeam = 'host' | 'guest';

export type PKSpeedChallenge = {
  team: PKTeam;
  multiplier: 2 | 3;
  startedAt: number;
  expiresAt: number;
  boostEndsAt: number;
  gifters: string[];
  completed: boolean;
};

export const MISSION_DURATION_MS = 15000;
export const BOOST_DURATION_MS = 30000;

export function startPKChallenge(
  team: PKTeam,
  multiplier: 2 | 3,
  now = Date.now()
): PKSpeedChallenge {
  return {
    team,
    multiplier,
    startedAt: now,
    expiresAt: now + MISSION_DURATION_MS,
    boostEndsAt: 0,
    gifters: [],
    completed: false,
  };
}

export function recordPKGifter(
  challenge: PKSpeedChallenge,
  senderId: string,
  now = Date.now()
): PKSpeedChallenge {
  if (
    !senderId ||
    challenge.completed ||
    now >= challenge.expiresAt ||
    challenge.gifters.includes(senderId)
  ) return challenge;

  const gifters = [...challenge.gifters, senderId];
  const target = challenge.multiplier === 2 ? 3 : 5;
  const completed = gifters.length >= target;

  return {
    ...challenge,
    gifters,
    completed,
    boostEndsAt: completed ? now + BOOST_DURATION_MS : 0,
  };
}

export function getPKMultiplier(
  challenge: PKSpeedChallenge | null,
  now = Date.now()
): PKMultiplier {
  if (
    !challenge ||
    !challenge.completed ||
    now >= challenge.boostEndsAt
  ) return 1;

  return challenge.multiplier;
}

export function getPKChallengeProgress(
  challenge: PKSpeedChallenge
) {
  const target = challenge.multiplier === 2 ? 3 : 5;

  return {
    current: challenge.gifters.length,
    target,
    completed: challenge.completed,
  };
}
