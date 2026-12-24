import { supabase } from '../supabaseClient';

type CloudAsset = {
  path: string;
  bytes: number;
  sha256: string;
  type: string;
};

type CloudGift = {
  version: number;
  assets: CloudAsset[];
};

const manifest = require('./LivexaCloudGiftManifest.json') as Record<string, CloudGift>;

const pending = new Map<string, Promise<string>>();
const signed = new Map<string, {
  uri: string;
  expires: number;
}>();

export function getCloudGift(giftId: string): CloudGift | null {
  return Object.prototype.hasOwnProperty.call(manifest, giftId)
    ? manifest[giftId]
    : null;
}

export async function resolveCloudGiftAsset(
  giftId: string,
  kind: 'mp4' | 'gif' | 'm4a' | 'png'
): Promise<string | null> {
  const gift = getCloudGift(giftId);
  if (!gift) return null;

  const matches = gift.assets.filter(
    asset => asset.type.toLowerCase() === kind
  );

  if (!matches.length) return null;

  if (matches.length !== 1) {
    throw new Error('Ambiguous cloud gift asset');
  }

  const asset = matches[0];

  if (!asset.path.startsWith('bulk-v1/') ||
      asset.path.includes('..')) {
    throw new Error('Invalid cloud gift path');
  }

  const key = asset.path;
  const cached = signed.get(key);

  if (cached && cached.expires > Date.now()) {
    return cached.uri;
  }

  const existing = pending.get(key);
  if (existing) return existing;

  const task = (async () => {
    const { data, error } = await supabase.storage
      .from('gift-assets')
      .createSignedUrl(asset.path, 3600);

    if (error || !data?.signedUrl) {
      throw new Error('Cloud gift authorization failed');
    }

    signed.set(key, {
      uri: data.signedUrl,
      expires: Date.now() + 3300000,
    });

    return data.signedUrl;
  })();

  pending.set(key, task);

  try {
    return await task;
  } finally {
    pending.delete(key);
  }
}