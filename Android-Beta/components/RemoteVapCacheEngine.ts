import { Asset } from 'expo-asset';
import { File, Directory, Paths } from 'expo-file-system';

const readyAssets = new Map<string, string>();
const pendingAssets = new Map<string, Promise<string>>();

const CACHE_LIMIT = 256 * 1024 * 1024;
const MAX_ASSET_SIZE = 50 * 1024 * 1024;

const playbackRefs = new Map<string, number>();
const recentFiles = new Map<string, number>();
const RELEASE_GRACE_MS = 30000;

export function retainRemoteGiftAsset(
  giftId: string,
  version: number,
  kind: 'mp4' | 'm4a' | 'gif'
): () => void {
  const name = `${giftId}-v${version}.${kind}`;
  playbackRefs.set(name, (playbackRefs.get(name) ?? 0) + 1);

  let released = false;

  return () => {
    if (released) return;
    released = true;

    const count = (playbackRefs.get(name) ?? 1) - 1;

    if (count > 0) {
      playbackRefs.set(name, count);
    } else {
      playbackRefs.delete(name);
      recentFiles.set(name, Date.now());
    }
  };
}

function isProtected(name: string): boolean {
  if ((playbackRefs.get(name) ?? 0) > 0) return true;

  const last = recentFiles.get(name);
  if (last === undefined) return false;
  if (Date.now() - last < RELEASE_GRACE_MS) return true;

  recentFiles.delete(name);
  return false;
}
let remoteQueue: Promise<unknown> = Promise.resolve();

function cacheDirectory(): Directory {
  const dir = new Directory(Paths.cache, 'livexa-gift-vap-v2');
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

function removeFile(file: File): void {
  if (file.exists) file.delete();
}

function reserveSpace(dir: Directory, required: number, activePartial: string): void {
  const files = dir.list().filter(
    (entry): entry is File => entry instanceof File
  );

  for (const file of files) {
    if (file.name.endsWith('.part') && file.name !== activePartial) removeFile(file);
  }

  const assets = files.filter(
    file => file.exists && /\.(mp4|m4a|gif)$/.test(file.name)
  );

  let used = assets.reduce((sum, file) => sum + file.size, 0);

  const removable = assets
    .filter(file => !isProtected(file.name))
    .sort((a, b) =>
      (a.lastModified ?? 0) - (b.lastModified ?? 0)
    );

  for (const file of removable) {
    if (used + required <= CACHE_LIMIT) break;
    const size = file.size;
    removeFile(file);
    used -= size;
  }

  if (used + required > CACHE_LIMIT) {
    throw new Error('Remote VAP cache capacity reached');
  }
}

export async function prepareRemoteGiftAsset(
  giftId: string,
  version: number,
  animationUri: string, kind: 'mp4' | 'm4a' | 'gif'
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(giftId) ||
      !Number.isSafeInteger(version) || version < 0) {
    throw new Error('Invalid remote gift identity');
  }

  const key = `${giftId}:v${version}:${kind}`;
  const pending = pendingAssets.get(key);
  if (pending) return pending;

  const task = remoteQueue.then(async () => {
    const dir = cacheDirectory();
    const finalFile = new File(dir, `${giftId}-v${version}.${kind}`);
    const tempFile = new File(dir, `${giftId}-v${version}.${kind}.part`);

    if (finalFile.exists &&
        finalFile.size > 0 &&
        finalFile.size <= MAX_ASSET_SIZE) {
      recentFiles.set(finalFile.name, Date.now());
      console.log('[RemoteGiftCache] DISK_HIT:', key);
      return finalFile.uri;
    }

    if ((playbackRefs.get(finalFile.name) ?? 0) > 1) {
      throw new Error('Protected VAP file unavailable');
    }

    if (!/^https:\/\//i.test(animationUri)) {
      throw new Error('Invalid remote animation URL');
    }

    removeFile(finalFile);
    // Reserve only the validated actual size before committing the temporary file.

    try {
      console.log('[RemoteGiftCache] DOWNLOAD:', key);

      const downloaded = await File.downloadFileAsync(
        animationUri,
        tempFile
      );

      if (!downloaded.exists ||
          downloaded.size <= 0 ||
          downloaded.size > MAX_ASSET_SIZE) {
        throw new Error('Invalid downloaded VAP size');
      }

      reserveSpace(dir, downloaded.size, tempFile.name);
      downloaded.moveSync(finalFile);

      if (!finalFile.exists || finalFile.size <= 0) {
        throw new Error('Remote VAP final file unavailable');
      }

      recentFiles.set(finalFile.name, Date.now());

      console.log('[RemoteGiftCache] READY:', key);
      return finalFile.uri;
    } finally {
      removeFile(tempFile);
    }
  });

  pendingAssets.set(key, task);
  remoteQueue = task.catch(() => undefined);

  try {
    return await task;
  } finally {
    pendingAssets.delete(key);
  }
}

export async function prepareRemoteVap(
  giftId: string,
  version: number,
  animationUri: string
): Promise<string> {
  return prepareRemoteGiftAsset(
    giftId, version, animationUri, 'mp4'
  );
}

export function invalidateRemoteVap(
  giftId: string,
  version: number
): void {
  // Never remove a file potentially used by the native player.
  // Version changes use a separate immutable cache filename.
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
