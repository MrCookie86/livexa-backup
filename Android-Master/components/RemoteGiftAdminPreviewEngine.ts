import { supabase } from '../supabaseClient';
import type { RemoteGift } from './RemoteGiftCatalogEngine';

export async function loadAdminGiftPreview(
  giftId: string
): Promise<RemoteGift> {
  if (!__DEV__) {
    throw new Error('Development preview only');
  }

  const { data, error } = await supabase.rpc(
    'admin_get_remote_gift_preview',
    { p_gift_id: giftId }
  );

  if (error) throw error;

  const gift = data?.[0];

  if (!gift?.thumbnail_url || !gift?.animation_url) {
    throw new Error('Draft gift assets unavailable');
  }

  const sign = async (path: string): Promise<string> => {
    const { data, error } = await supabase.storage
      .from('gift-assets')
      .createSignedUrl(path, 300);

    if (error) throw error;

    if (!data?.signedUrl) {
      throw new Error('Preview URL unavailable');
    }

    return data.signedUrl;
  };

  const [thumbnailUri, animationUri, audioUri] =
    await Promise.all([
      sign(gift.thumbnail_url),
      sign(gift.animation_url),
      gift.audio_url
        ? sign(gift.audio_url)
        : Promise.resolve(null),
    ]);

  return {
    ...gift,
    thumbnailUri,
    animationUri,
    audioUri,
  };
}
