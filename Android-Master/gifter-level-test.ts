import { GIFTER_LEVELS, getGifterLevel, getGifterLevelProgress } from './LiveSocial-GifterRankingEngine';

for (const item of GIFTER_LEVELS) {
  const coins = item.minLifetimeCoins;
  const result = getGifterLevel(coins);
  const progress = getGifterLevelProgress(coins);

  console.log(
    `Lv ${result.level} | Coins: ${coins.toLocaleString()} | Badge: ${result.badgeName} | Next: ${progress.coinsNeededForNextLevel}`
  );
}
