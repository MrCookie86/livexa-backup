import { supabase } from '../supabaseClient';
import type { RemoteGift } from './RemoteGiftCatalogEngine';

export async function loadDevTestGift(
  giftId: string
): Promise<RemoteGift | null> {
  if (!__DEV__ || giftId !== 'admin-vap-test-v2') {
    return null;
  }

  const { data, error } = await supabase.rpc(
    'get_dev_test_gift',
    { p_gift_id: giftId }
  );

  if (error) throw error;

  const gift = data?.[0];

  if (!gift?.thumbnail_url || !gift?.animation_url) {
    return null;
  }

  const sign = async (path: string): Promise<string> => {
    const { data, error } = await supabase.storage
      .from('gift-assets')
      .createSignedUrl(path, 300);

    if (error) throw error;
    if (!data?.signedUrl) throw new Error('Asset URL missing');

    return data.signedUrl;
  };

  const [thumbnailUri, animationUri, audioUri] =
    await Promise.all([
      sign(gift.thumbnail_url),
      sign(gift.animation_url),
      gift.audio_url ? sign(gift.audio_url) : Promise.resolve(null),
    ]);

  return {
    ...gift,
    thumbnailUri,
    animationUri,
    audioUri,
  };
}
