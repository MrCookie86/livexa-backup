/**
 * Live Social — Premium Gifter Ranking Engine
 * Gifter levels 1–50. Level 50 threshold: 97,500,000 lifetime eligible gift coins.
 * Ranking points are validated gift coins, never PK battle points.
 *
 * Important: client-side deduplication is not a financial security boundary.
 * Enforce authorization, idempotency, and refund/reversal handling on the trusted server.
 */

export type LeaderboardPeriod = "daily" | "weekly" | "lifetime";

export type GifterTier =
  | "Newcomer"
  | "Supporter"
  | "Rising"
  | "Elite"
  | "Diamond Royal"
  | "Legendary"
  | "Mythic";

export type GifterLevel = {
  level: number;
  minLifetimeCoins: number;
  tier: GifterTier;
  title: string;
  badgeId: string;
  badgeName: string;
  badgeMotif: string;
  accent: string;
  reward: string;
};

export type GifterProfile = {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  lifetimeCoins: number;
  dailyCoins: number;
  weeklyCoins: number;
  lifetimeGiftCount: number;
  level: number;
};

export type GiftTransaction = {
  transactionId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string;
  giftId: string;
  quantity: number;
  coinValuePerGift: number;
  createdAt: string;
  valid: boolean;
};

export type LeaderboardEntry = GifterProfile & {
  rank: number;
  periodCoins: number;
};

export type LeaderboardResult = {
  period: LeaderboardPeriod;
  entries: LeaderboardEntry[];
  generatedAt: string;
};

export type GifterLevelProgress = {
  current: GifterLevel;
  next: GifterLevel | null;
  lifetimeCoins: number;
  coinsIntoLevel: number;
  coinsNeededForNextLevel: number;
  progressPercent: number;
  isMaxLevel: boolean;
};

export type GiftApplyResult = {
  profile: GifterProfile;
  applied: boolean;
  reason: "applied" | "invalid" | "wrong_sender" | "duplicate" | "invalid_amount";
  addedCoins: number;
};

export type GifterLedgerState = {
  profile: GifterProfile;
  seenTransactionIds: ReadonlySet<string>;
};

type LevelDefinition = Omit<GifterLevel, "level" | "badgeId">;

/**
 * Thresholds are cumulative lifetime coins spent on eligible gifts.
 * Badge entries are distinct identities/metadata; artwork must be supplied by UI assets.
 * Rewards here describe unlocks and do not grant wallet coins or real-money value automatically.
 */
const LEVEL_DEFINITIONS: readonly LevelDefinition[] = [
  { minLifetimeCoins: 0, tier: "Newcomer", title: "First Spark", badgeName: "Spark Diamond", badgeMotif: "Spark", accent: "#A8C7D8", reward: "Starter profile badge" },
  { minLifetimeCoins: 8, tier: "Newcomer", title: "Bright Start", badgeName: "Tiny Prism", badgeMotif: "Prism", accent: "#B7D9F2", reward: "Bright Start badge" },
  { minLifetimeCoins: 18, tier: "Newcomer", title: "Kind Heart", badgeName: "Heart Crystal", badgeMotif: "Heart", accent: "#FF7CA8", reward: "Heart crystal badge" },
  { minLifetimeCoins: 34, tier: "Supporter", title: "Silver Supporter", badgeName: "Silver Kite", badgeMotif: "Kite", accent: "#C5D0DF", reward: "Silver profile badge" },
  { minLifetimeCoins: 56, tier: "Supporter", title: "Blue Flame", badgeName: "Blue Flame", badgeMotif: "Flame", accent: "#67C7FF", reward: "Blue flame badge" },
  { minLifetimeCoins: 90, tier: "Supporter", title: "Golden Pulse", badgeName: "Golden Pulse", badgeMotif: "Pulse", accent: "#F8D36A", reward: "Gold pulse badge" },
  { minLifetimeCoins: 140, tier: "Supporter", title: "Emerald Wish", badgeName: "Emerald Wish", badgeMotif: "Wish", accent: "#55D6A0", reward: "Emerald badge" },
  { minLifetimeCoins: 220, tier: "Supporter", title: "Crystal Wing", badgeName: "Crystal Wing", badgeMotif: "Wing", accent: "#8BDCF5", reward: "Wing badge" },
  { minLifetimeCoins: 340, tier: "Supporter", title: "Royal Shard", badgeName: "Royal Shard", badgeMotif: "Shard", accent: "#B79AFF", reward: "Royal shard badge" },
  { minLifetimeCoins: 530, tier: "Supporter", title: "Diamond Initiate", badgeName: "Diamond Crest", badgeMotif: "Crest", accent: "#76E0F2", reward: "Diamond crest badge" },

  { minLifetimeCoins: 820, tier: "Rising", title: "Rising Star", badgeName: "Star Diamond", badgeMotif: "Star", accent: "#7EDBFF", reward: "Rising Star badge" },
  { minLifetimeCoins: 1260, tier: "Rising", title: "Luminous Heart", badgeName: "Luminous Heart", badgeMotif: "LuminousHeart", accent: "#FF8EBB", reward: "Luminous heart badge" },
  { minLifetimeCoins: 1920, tier: "Rising", title: "Aurora Keeper", badgeName: "Aurora Crown", badgeMotif: "Aurora", accent: "#8EE7D1", reward: "Aurora badge" },
  { minLifetimeCoins: 2840, tier: "Rising", title: "Moon Guardian", badgeName: "Moon Diamond", badgeMotif: "Moon", accent: "#C1B5FF", reward: "Moon guardian badge" },
  { minLifetimeCoins: 4340, tier: "Rising", title: "Comet Rider", badgeName: "Comet Diamond", badgeMotif: "Comet", accent: "#FFA978", reward: "Comet badge" },
  { minLifetimeCoins: 6420, tier: "Rising", title: "Ocean Jewel", badgeName: "Ocean Jewel", badgeMotif: "Wave", accent: "#4FC9E8", reward: "Ocean jewel badge" },
  { minLifetimeCoins: 9280, tier: "Rising", title: "Solar Guardian", badgeName: "Solar Shield", badgeMotif: "Shield", accent: "#FFD36D", reward: "Solar shield badge" },
  { minLifetimeCoins: 13500, tier: "Rising", title: "Celestial Bloom", badgeName: "Celestial Bloom", badgeMotif: "Bloom", accent: "#E5A5FF", reward: "Celestial badge" },
  { minLifetimeCoins: 19400, tier: "Rising", title: "Infinity Seeker", badgeName: "Infinity Prism", badgeMotif: "Infinity", accent: "#9BB9FF", reward: "Infinity badge" },
  { minLifetimeCoins: 27800, tier: "Rising", title: "Diamond Vanguard", badgeName: "Vanguard Diamond", badgeMotif: "Vanguard", accent: "#79E8E0", reward: "Vanguard badge" },

  { minLifetimeCoins: 39600, tier: "Elite", title: "Elite Guardian", badgeName: "Guardian Diamond", badgeMotif: "Guardian", accent: "#65DDBA", reward: "Elite guardian badge" },
  { minLifetimeCoins: 54600, tier: "Elite", title: "Royal Comet", badgeName: "Royal Comet", badgeMotif: "RoyalComet", accent: "#C3A0FF", reward: "Royal comet badge" },
  { minLifetimeCoins: 75800, tier: "Elite", title: "Imperial Flame", badgeName: "Imperial Flame", badgeMotif: "ImperialFlame", accent: "#FF986D", reward: "Imperial flame badge" },
  { minLifetimeCoins: 105000, tier: "Elite", title: "Prism Sovereign", badgeName: "Prism Sovereign", badgeMotif: "Sovereign", accent: "#8AD8FF", reward: "Sovereign badge" },
  { minLifetimeCoins: 144000, tier: "Elite", title: "Star Monarch", badgeName: "Star Monarch", badgeMotif: "Monarch", accent: "#F9D879", reward: "Monarch badge" },
  { minLifetimeCoins: 196000, tier: "Elite", title: "Radiant Phoenix", badgeName: "Radiant Phoenix", badgeMotif: "Phoenix", accent: "#FF8C91", reward: "Phoenix badge" },
  { minLifetimeCoins: 265000, tier: "Elite", title: "Crystal Empress", badgeName: "Crystal Empress", badgeMotif: "Empress", accent: "#E7A9FF", reward: "Empress badge" },
  { minLifetimeCoins: 357000, tier: "Elite", title: "Astral Dragon", badgeName: "Astral Dragon", badgeMotif: "Dragon", accent: "#86B8FF", reward: "Dragon badge" },
  { minLifetimeCoins: 478000, tier: "Elite", title: "Diamond Overlord", badgeName: "Diamond Overlord", badgeMotif: "Overlord", accent: "#82E6E8", reward: "Overlord badge" },
  { minLifetimeCoins: 637000, tier: "Elite", title: "Eternal Royal", badgeName: "Eternal Royal", badgeMotif: "Eternal", accent: "#FFD27A", reward: "Eternal royal badge" },

  { minLifetimeCoins: 845000, tier: "Diamond Royal", title: "Diamond Royal I", badgeName: "Royal Diamond I", badgeMotif: "RoyalI", accent: "#80DFF5", reward: "Diamond Royal badge" },
  { minLifetimeCoins: 1120000, tier: "Diamond Royal", title: "Diamond Royal II", badgeName: "Royal Diamond II", badgeMotif: "RoyalII", accent: "#8BCEFF", reward: "Royal frame unlock eligibility" },
  { minLifetimeCoins: 1470000, tier: "Diamond Royal", title: "Diamond Royal III", badgeName: "Royal Diamond III", badgeMotif: "RoyalIII", accent: "#9CB6FF", reward: "Royal badge variant" },
  { minLifetimeCoins: 1920000, tier: "Diamond Royal", title: "Diamond Royal IV", badgeName: "Royal Diamond IV", badgeMotif: "RoyalIV", accent: "#B5A5FF", reward: "Royal profile accent" },
  { minLifetimeCoins: 2500000, tier: "Diamond Royal", title: "Diamond Royal V", badgeName: "Royal Diamond V", badgeMotif: "RoyalV", accent: "#D5A5FF", reward: "Royal badge variant" },
  { minLifetimeCoins: 3230000, tier: "Diamond Royal", title: "Diamond Royal VI", badgeName: "Royal Diamond VI", badgeMotif: "RoyalVI", accent: "#F2A5E3", reward: "Royal entry-effect eligibility" },
  { minLifetimeCoins: 4180000, tier: "Diamond Royal", title: "Diamond Royal VII", badgeName: "Royal Diamond VII", badgeMotif: "RoyalVII", accent: "#FFAFBE", reward: "Royal badge variant" },
  { minLifetimeCoins: 5180000, tier: "Diamond Royal", title: "Diamond Royal VIII", badgeName: "Royal Diamond VIII", badgeMotif: "RoyalVIII", accent: "#FFC28F", reward: "Royal frame variant" },
  { minLifetimeCoins: 6890000, tier: "Diamond Royal", title: "Diamond Royal IX", badgeName: "Royal Diamond IX", badgeMotif: "RoyalIX", accent: "#F7D777", reward: "Royal badge variant" },
  { minLifetimeCoins: 8780000, tier: "Diamond Royal", title: "Diamond Royal X", badgeName: "Royal Diamond X", badgeMotif: "RoyalX", accent: "#A8F0C8", reward: "Diamond Royal X milestone badge" },

  { minLifetimeCoins: 11200000, tier: "Legendary", title: "Legendary Phoenix", badgeName: "Legendary Phoenix", badgeMotif: "LegendPhoenix", accent: "#FF956D", reward: "Legendary badge" },
  { minLifetimeCoins: 14100000, tier: "Legendary", title: "Legendary Dragon", badgeName: "Legendary Dragon", badgeMotif: "LegendDragon", accent: "#FFB36B", reward: "Legendary frame eligibility" },
  { minLifetimeCoins: 17800000, tier: "Legendary", title: "Legendary Eclipse", badgeName: "Legendary Eclipse", badgeMotif: "Eclipse", accent: "#B3A0FF", reward: "Eclipse badge" },
  { minLifetimeCoins: 22300000, tier: "Legendary", title: "Legendary Nova", badgeName: "Legendary Nova", badgeMotif: "Nova", accent: "#82DFFF", reward: "Nova badge" },
  { minLifetimeCoins: 30000000, tier: "Legendary", title: "Legendary Sovereign", badgeName: "Legendary Sovereign", badgeMotif: "LegendSovereign", accent: "#F5D477", reward: "Sovereign badge" },
  { minLifetimeCoins: 37500000, tier: "Legendary", title: "Legendary Infinity", badgeName: "Legendary Infinity", badgeMotif: "LegendInfinity", accent: "#A4F0D0", reward: "Infinity frame eligibility" },
  { minLifetimeCoins: 47500000, tier: "Legendary", title: "Legendary Celestial", badgeName: "Legendary Celestial", badgeMotif: "Celestial", accent: "#D3A8FF", reward: "Celestial badge" },

  { minLifetimeCoins: 60000000, tier: "Mythic", title: "Mythic Starforged", badgeName: "Mythic Starforged", badgeMotif: "Starforged", accent: "#9AEAFF", reward: "Mythic badge" },
  { minLifetimeCoins: 75000000, tier: "Mythic", title: "Mythic Eternal", badgeName: "Mythic Eternal", badgeMotif: "MythEternal", accent: "#D6B5FF", reward: "Mythic frame eligibility" },
  { minLifetimeCoins: 97500000, tier: "Mythic", title: "Mythic Legend", badgeName: "Mythic Legend", badgeMotif: "MythicLegend", accent: "#FFE18A", reward: "Level 50 Mythic Legend badge" },
];

export const GIFTER_LEVELS: readonly GifterLevel[] = LEVEL_DEFINITIONS.map(
  (definition, index) => ({
    ...definition,
    level: index + 1,
    badgeId: `live-social-gifter-${String(index + 1).padStart(2, "0")}`,
  }),
);

export function getGifterLevel(lifetimeCoins: number): GifterLevel {
  const safeCoins = Number.isFinite(lifetimeCoins)
    ? Math.max(0, Math.floor(lifetimeCoins))
    : 0;

  let result = GIFTER_LEVELS[0];
  for (const level of GIFTER_LEVELS) {
    if (safeCoins >= level.minLifetimeCoins) result = level;
    else break;
  }
  return result;
}

export function getGifterLevelProgress(lifetimeCoins: number): GifterLevelProgress {
  const safeCoins = Number.isFinite(lifetimeCoins)
    ? Math.max(0, Math.floor(lifetimeCoins))
    : 0;
  const current = getGifterLevel(safeCoins);
  const next = GIFTER_LEVELS[current.level] ?? null;

  if (!next) {
    return {
      current,
      next: null,
      lifetimeCoins: safeCoins,
      coinsIntoLevel: Math.max(0, safeCoins - current.minLifetimeCoins),
      coinsNeededForNextLevel: 0,
      progressPercent: 100,
      isMaxLevel: true,
    };
  }

  const levelRange = next.minLifetimeCoins - current.minLifetimeCoins;
  const coinsIntoLevel = Math.max(0, safeCoins - current.minLifetimeCoins);
  return {
    current,
    next,
    lifetimeCoins: safeCoins,
    coinsIntoLevel,
    coinsNeededForNextLevel: Math.max(0, next.minLifetimeCoins - safeCoins),
    progressPercent: levelRange > 0
      ? Math.max(0, Math.min(100, (coinsIntoLevel / levelRange) * 100))
      : 100,
    isMaxLevel: false,
  };
}

export function getDailyPeriodKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Monday-based UTC week key. */
export function getWeeklyPeriodKey(date = new Date()): string {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function safeNonNegativeInteger(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/** Backward-compatible; call only after the transaction has been validated and deduplicated. */
export function applyGiftTransaction(profile: GifterProfile, tx: GiftTransaction): GifterProfile {
  if (!tx.valid || tx.senderId !== profile.userId) return profile;

  const quantity = safeNonNegativeInteger(tx.quantity);
  const coinValue = safeNonNegativeInteger(tx.coinValuePerGift);
  const addedCoins = quantity * coinValue;
  if (!Number.isSafeInteger(addedCoins) || addedCoins <= 0) return profile;

  const lifetimeCoins = safeNonNegativeInteger(profile.lifetimeCoins) + addedCoins;
  return {
    ...profile,
    lifetimeCoins,
    dailyCoins: safeNonNegativeInteger(profile.dailyCoins) + addedCoins,
    weeklyCoins: safeNonNegativeInteger(profile.weeklyCoins) + addedCoins,
    lifetimeGiftCount: safeNonNegativeInteger(profile.lifetimeGiftCount) + quantity,
    level: getGifterLevel(lifetimeCoins).level,
  };
}

/** In-memory idempotent helper. Persist state and enforce uniqueness on the server for production. */
export function applyGiftTransactionOnce(
  state: GifterLedgerState,
  tx: GiftTransaction,
): { state: GifterLedgerState; result: GiftApplyResult } {
  const unchanged = (reason: GiftApplyResult["reason"]) => ({
    state,
    result: { profile: state.profile, applied: false, reason, addedCoins: 0 } as GiftApplyResult,
  });

  if (!tx.valid) return unchanged("invalid");
  if (tx.senderId !== state.profile.userId) return unchanged("wrong_sender");
  const transactionId = tx.transactionId.trim();
  if (!transactionId) return unchanged("invalid");
  if (state.seenTransactionIds.has(transactionId)) return unchanged("duplicate");

  const quantity = safeNonNegativeInteger(tx.quantity);
  const coinValue = safeNonNegativeInteger(tx.coinValuePerGift);
  const addedCoins = quantity * coinValue;
  if (!Number.isSafeInteger(addedCoins) || addedCoins <= 0) return unchanged("invalid_amount");

  const profile = applyGiftTransaction(state.profile, tx);
  const seenTransactionIds = new Set(state.seenTransactionIds);
  seenTransactionIds.add(transactionId);
  return {
    state: { profile, seenTransactionIds },
    result: { profile, applied: true, reason: "applied", addedCoins },
  };
}

/** Compatibility helper: records an ID in a copied set; it does not apply a gift. */
export function acceptTransactionId(
  seenTransactionIds: ReadonlySet<string>,
  transactionId: string,
): Set<string> {
  const next = new Set(seenTransactionIds);
  const normalizedId = transactionId.trim();
  if (normalizedId) next.add(normalizedId);
  return next;
}

export function buildLeaderboard(
  profiles: readonly GifterProfile[],
  period: LeaderboardPeriod,
  limit = 100,
): LeaderboardResult {
  const safeLimit = Math.max(1, Math.min(100, safeNonNegativeInteger(limit)));
  const periodCoins = (profile: GifterProfile): number => {
    if (period === "daily") return safeNonNegativeInteger(profile.dailyCoins);
    if (period === "weekly") return safeNonNegativeInteger(profile.weeklyCoins);
    return safeNonNegativeInteger(profile.lifetimeCoins);
  };

  const sorted = [...profiles].sort((a, b) => {
    const difference = periodCoins(b) - periodCoins(a);
    if (difference !== 0) return difference;
    const lifetimeDifference =
      safeNonNegativeInteger(b.lifetimeCoins) - safeNonNegativeInteger(a.lifetimeCoins);
    if (lifetimeDifference !== 0) return lifetimeDifference;
    return a.userId.localeCompare(b.userId);
  });

  return {
    period,
    entries: sorted.slice(0, safeLimit).map((profile, index) => ({
      ...profile,
      level: getGifterLevel(profile.lifetimeCoins).level,
      rank: index + 1,
      periodCoins: periodCoins(profile),
    })),
    generatedAt: new Date().toISOString(),
  };
}

export function resetDaily(profile: GifterProfile): GifterProfile {
  return { ...profile, dailyCoins: 0 };
}

export function resetWeekly(profile: GifterProfile): GifterProfile {
  return { ...profile, weeklyCoins: 0 };
}

/** LIVE entry policy: levels 1–24 use a standard join; levels 25–50 use premium slide-in. */
export type GifterEntryPresentation = {
  level: number;
  badgeId: string;
  badgeName: string;
  tier: GifterTier;
  premium: boolean;
  animation: "standard" | "premium-slide-in";
  accent: string;
};

export function getGifterEntryPresentation(lifetimeCoins: number): GifterEntryPresentation {
  const level = getGifterLevel(lifetimeCoins);
  const premium = level.level >= 25;
  return {
    level: level.level,
    badgeId: level.badgeId,
    badgeName: level.badgeName,
    tier: level.tier,
    premium,
    animation: premium ? "premium-slide-in" : "standard",
    accent: level.accent,
  };
}

/**
 * In-memory per-room join queue helper. UI should render one entry at a time and
 * call complete() after its animation ends. For production multi-device
 * deduplication, use a server-issued join event ID/session key as eventId.
 */
export type GifterJoinEntry = {
  eventId: string;
  roomId: string;
  userId: string;
  displayName: string;
  lifetimeCoins: number;
};

export class GifterEntryQueue {
  private pending: GifterJoinEntry[] = [];
  private active: GifterJoinEntry | null = null;
  private seenEventIds = new Set<string>();
  private eventRoomById = new Map<string, string>();
  private presentUsersByRoom = new Map<string, Set<string>>();

  /**
   * Adds one room join event to the visual queue.
   * Duplicate event IDs and duplicate user/room presence are ignored.
   * This is UI-level protection only; it is not a trusted-server security boundary.
   */
  enqueue(entry: GifterJoinEntry): boolean {
    const eventId = entry.eventId.trim();
    const userId = entry.userId.trim();
    const roomId = entry.roomId.trim();

    if (!eventId || !userId || !roomId || this.seenEventIds.has(eventId)) {
      return false;
    }

    let presentUsers = this.presentUsersByRoom.get(roomId);
    if (!presentUsers) {
      presentUsers = new Set<string>();
      this.presentUsersByRoom.set(roomId, presentUsers);
    }

    // A reconnect/repeated callback must not animate the same viewer twice
    // while they are already considered present in this room.
    if (presentUsers.has(userId)) return false;

    const lifetimeCoins = Number.isFinite(entry.lifetimeCoins)
      ? Math.max(0, Math.floor(entry.lifetimeCoins))
      : 0;

    this.seenEventIds.add(eventId);
    this.eventRoomById.set(eventId, roomId);
    presentUsers.add(userId);
    this.pending.push({
      ...entry,
      eventId,
      roomId,
      userId,
      displayName: entry.displayName.trim() || 'Viewer',
      lifetimeCoins,
    });

    return true;
  }

  /** Returns the current animation, or activates the next queued entry. */
  peek(): GifterJoinEntry | null {
    if (!this.active) this.active = this.pending.shift() ?? null;
    return this.active;
  }

  /** Complete the active animation and activate the next one, if any. */
  complete(eventId: string): GifterJoinEntry | null {
    if (this.active?.eventId === eventId) this.active = null;
    return this.peek();
  }

  /**
   * Call when a participant leaves. It frees their room-presence key, removes
   * queued entries for that participant, and advances the visual queue if the
   * participant's own animation was active. The viewer may enter again later.
   */
  leaveUser(roomId: string, userId: string): GifterJoinEntry | null {
    const safeRoomId = roomId.trim();
    const safeUserId = userId.trim();
    if (!safeRoomId || !safeUserId) return this.peek();

    const presentUsers = this.presentUsersByRoom.get(safeRoomId);
    presentUsers?.delete(safeUserId);
    if (presentUsers?.size === 0) this.presentUsersByRoom.delete(safeRoomId);

    this.pending = this.pending.filter(
      (entry) => entry.roomId !== safeRoomId || entry.userId !== safeUserId,
    );

    if (this.active?.roomId === safeRoomId && this.active.userId === safeUserId) {
      this.active = null;
    }

    return this.peek();
  }

  get size(): number {
    return this.pending.length + (this.active ? 1 : 0);
  }

  /** Clear all queue and deduplication state belonging to a closed room. */
  clearRoom(roomId: string): void {
    const safeRoomId = roomId.trim();
    if (!safeRoomId) return;

    this.pending = this.pending.filter((entry) => entry.roomId !== safeRoomId);
    if (this.active?.roomId === safeRoomId) this.active = null;
    this.presentUsersByRoom.delete(safeRoomId);

    for (const [eventId, eventRoomId] of this.eventRoomById) {
      if (eventRoomId === safeRoomId) {
        this.eventRoomById.delete(eventId);
        this.seenEventIds.delete(eventId);
      }
    }
  }
}
