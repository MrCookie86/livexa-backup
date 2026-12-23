import { Asset } from 'expo-asset';

const readyAudio = new Map<string, string>();
const pendingAudio = new Map<string, Promise<string>>();

export async function prepareRemoteGiftAudio(
  giftId: string,
  version: number,
  audioUri: string
): Promise<string> {
  const key = `${giftId}:v${version}:audio`;

  const cached = readyAudio.get(key);
  if (cached) return cached;

  const pending = pendingAudio.get(key);
  if (pending) return pending;

  const task = (async () => {
    const asset = Asset.fromURI(audioUri);

    await asset.downloadAsync();

    if (!asset.localUri) {
      throw new Error('Remote gift audio unavailable');
    }

    readyAudio.set(key, asset.localUri);

    console.log('[RemoteGiftAudioCache] Ready:', key);

    return asset.localUri;
  })();

  pendingAudio.set(key, task);

  try {
    return await task;
  } finally {
    pendingAudio.delete(key);
  }
}

export function invalidateRemoteGiftAudio(
  giftId: string,
  version: number
): void {
  readyAudio.delete(`${giftId}:v${version}:audio`);
}
