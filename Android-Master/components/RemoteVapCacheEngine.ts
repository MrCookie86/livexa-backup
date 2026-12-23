import { Asset } from 'expo-asset';

const readyAssets = new Map<string, string>();
const pendingAssets = new Map<string, Promise<string>>();

export async function prepareRemoteVap(
  giftId: string,
  version: number,
  animationUri: string
): Promise<string> {
  const key = `${giftId}:v${version}`;

  const cached = readyAssets.get(key);
  if (cached) return cached;

  const pending = pendingAssets.get(key);
  if (pending) return pending;

  const task = (async () => {
    const asset = Asset.fromURI(animationUri);

    await asset.downloadAsync();

    if (!asset.localUri) {
      throw new Error('Remote VAP local file unavailable');
    }

    readyAssets.set(key, asset.localUri);

    console.log('[RemoteVAPCache] Ready:', key);

    return asset.localUri;
  })();

  pendingAssets.set(key, task);

  try {
    return await task;
  } finally {
    pendingAssets.delete(key);
  }
}

export function invalidateRemoteVap(
  giftId: string,
  version: number
): void {
  readyAssets.delete(`${giftId}:v${version}`);
}

export async function prepareLocalVap(
  source: number
): Promise<string> {
  const key = `local:${source}`;

  const cached = readyAssets.get(key);
  if (cached) return cached;

  const pending = pendingAssets.get(key);
  if (pending) return pending;

  const task = (async () => {
    const asset = Asset.fromModule(source);

    await asset.downloadAsync();

    if (!asset.localUri) {
      throw new Error('Local VAP file unavailable');
    }

    readyAssets.set(key, asset.localUri);

    console.log('[LocalVAPCache] Ready:', source);

    return asset.localUri;
  })();

  pendingAssets.set(key, task);

  try {
    return await task;
  } finally {
    pendingAssets.delete(key);
  }
}