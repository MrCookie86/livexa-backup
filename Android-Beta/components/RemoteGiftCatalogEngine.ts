import { supabase } from '../supabaseClient';

export type RemoteGiftRecord = {
  gift_id: string;
  display_name: string;
  category: string;
  rarity: string;
  coin_price: number;
  thumbnail_url: string;
  animation_url: string;
  audio_url: string | null;
  duration_ms: number;
  display_order: number;
  asset_version: number;
};

export type RemoteGift = RemoteGiftRecord & {
  thumbnailUri: string;
  animationUri: string;
  audioUri: string | null;
};

const BUCKET = 'gift-assets';
const SIGNED_URL_TTL = 3600;

function validGift(gift: RemoteGiftRecord): boolean {
  if (
    !/^[a-z0-9][a-z0-9-]{2,79}$/.test(gift.gift_id) ||
    !gift.display_name ||
    !Number.isSafeInteger(gift.coin_price) ||
    gift.coin_price <= 0 ||
    !Number.isSafeInteger(gift.duration_ms) ||
    gift.duration_ms <= 0 ||
    !Number.isSafeInteger(gift.asset_version) ||
    gift.asset_version <= 0
  ) {
    return false;
  }

  const prefix = `${gift.gift_id}/v${gift.asset_version}/`;

  return (
    [
      `${prefix}thumbnail.png`,
      `${prefix}thumbnail.webp`,
    ].includes(gift.thumbnail_url) &&
    gift.animation_url === `${prefix}animation.mp4` &&
    (
      gift.audio_url === null ||
      [
        `${prefix}audio.mp3`,
        `${prefix}audio.m4a`,
      ].includes(gift.audio_url)
    )
  );
}

export async function loadRemoteGiftCatalog(): Promise<RemoteGift[]> {
  const { data, error } = await supabase.rpc(
    'get_remote_gift_catalog'
  );

  if (error) {
    throw new Error(error.message);
  }

  const gifts = ((data ?? []) as RemoteGiftRecord[])
    .filter(validGift);

  if (!gifts.length) return [];

  const paths = Array.from(new Set(
    gifts.flatMap(gift => [
      gift.thumbnail_url,
      gift.animation_url,
      ...(gift.audio_url ? [gift.audio_url] : []),
    ])
  ));

  const { data: signed, error: signError } =
    await supabase.storage
      .from(BUCKET)
      .createSignedUrls(paths, SIGNED_URL_TTL);

  if (signError) {
    throw new Error(signError.message);
  }

  const urls = new Map<string, string>();

  for (const item of signed ?? []) {
    if (!item.error && item.path && item.signedUrl) {
      urls.set(item.path, item.signedUrl);
    }
  }

  const result: RemoteGift[] = [];

  for (const gift of gifts) {
    const thumbnailUri = urls.get(gift.thumbnail_url);
    const animationUri = urls.get(gift.animation_url);
    const audioUri = gift.audio_url
      ? urls.get(gift.audio_url)
      : null;

    if (
      !thumbnailUri ||
      !animationUri ||
      (gift.audio_url && !audioUri)
    ) {
      continue;
    }

    result.push({
      ...gift,
      thumbnailUri,
      animationUri,
      audioUri: audioUri ?? null,
    });
  }

  return result;
}
