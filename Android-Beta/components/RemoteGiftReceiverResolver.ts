import { loadRemoteGiftCatalog } from './RemoteGiftCatalogEngine';
import { mapRemoteGift } from './RemoteGiftPresentationMapper';
import { loadDevTestGift } from './RemoteGiftTestLoader';
import { loadAdminGiftPreview } from './RemoteGiftAdminPreviewEngine';
import type { CinematicGiftPresentation } from './CinematicGiftEventRenderer-V7R3';

export async function resolveRemoteGift(
  giftId: string
): Promise<CinematicGiftPresentation | null> {
  if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(giftId)) {
    return null;
  }

  // SECURE_DEV_TEST_RESOLUTION_V1
  if (__DEV__ && giftId === 'admin-vap-test-v2') {
    try {
      const remote = await loadDevTestGift(giftId);
      return remote ? mapRemoteGift(remote) ?? null : null;
    } catch {
      const remote = await loadAdminGiftPreview(giftId);
      return mapRemoteGift(remote) ?? null;
    }
  }

  const catalog = await loadRemoteGiftCatalog();

  const remote = catalog.find(
    gift => gift.gift_id === giftId
  );

  if (!remote) return null;

  return mapRemoteGift(remote) ?? null;
}
