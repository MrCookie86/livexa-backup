import { prepareRemoteGiftAsset } from './RemoteVapCacheEngine';

export async function prepareRemoteGiftAudio(
  giftId: string,
  version: number,
  audioUri: string
): Promise<string> {
  return prepareRemoteGiftAsset(
    giftId, version, audioUri, 'm4a'
  );
}

export function invalidateRemoteGiftAudio(
  giftId: string,
  version: number
): void {
  // Immutable versioned assets remain protected during playback.
}