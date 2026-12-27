import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

const TARGET_BITRATE = 2200000;
const MAX_DIMENSION = 1280;

export type LivexaCompressionResult = {
  uri: string;
  compressed: boolean;
  originalBytes: number;
  outputBytes: number;
};

function safeTemporaryFile(
  candidate: string,
  original: string
): File | null {
  try {
    const file = new File(candidate);
    const source = new File(original);

    if (file.uri === source.uri) return null;

    const cacheRoot = Paths.cache.uri.replace(/\/+$/, '') + '/';

    if (!file.uri.startsWith(cacheRoot)) return null;

    const relative = decodeURIComponent(
      file.uri.slice(cacheRoot.length)
    );

    if (
      !relative ||
      relative.includes('\\') ||
      relative.split('/').some(
        part => part === '..' || part === '.'
      )
    ) return null;

    return file;
  } catch {
    return null;
  }
}

export async function prepareLivexaVideo(
  uri: string,
  onProgress?: (progress: number) => void
): Promise<LivexaCompressionResult> {
  let originalBytes = 0;
  let temporary: File | null = null;

  const unchanged = (): LivexaCompressionResult => ({
    uri,
    compressed: false,
    originalBytes,
    outputBytes: originalBytes,
  });

  try {
    const original = new File(uri);
    originalBytes = original.size ?? 0;

    if (
      Platform.OS !== 'android' ||
      originalBytes <= 0
    ) return unchanged();

    const { Video, getVideoMetaData } =
      await import('react-native-compressor');

    const metadata = await getVideoMetaData(uri);
    const duration = Number(metadata.duration);
    const width = Number(metadata.width);
    const height = Number(metadata.height);

    if (
      !Number.isFinite(duration) || duration <= 0 ||
      !Number.isFinite(width) || width <= 0 ||
      !Number.isFinite(height) || height <= 0
    ) return unchanged();

    const estimatedBitrate = originalBytes * 8 / duration;

    if (
      Math.max(width, height) <= MAX_DIMENSION &&
      estimatedBitrate <= TARGET_BITRATE * 1.15
    ) return unchanged();

    const outputUri = await Video.compress(
      uri,
      {
        compressionMethod: 'manual',
        bitrate: TARGET_BITRATE,
        maxSize: MAX_DIMENSION,
        minimumFileSizeForCompress: 0,
        preserveMetadata: false,
        stripAudio: false,
      },
      onProgress
    );

    if (!outputUri) return unchanged();

    temporary = safeTemporaryFile(outputUri, uri);

    if (!temporary) return unchanged();

    const outputBytes = temporary.size ?? 0;

    if (
      outputBytes <= 0 ||
      outputBytes >= originalBytes * 0.95 ||
      !temporary.uri.toLowerCase().endsWith('.mp4')
    ) return unchanged();

    const verified = await getVideoMetaData(temporary.uri);
    const outputDuration = Number(verified.duration);
    const outputWidth = Number(verified.width);
    const outputHeight = Number(verified.height);

    const durationTolerance = Math.min(
      0.5,
      Math.max(0.1, duration * 0.01)
    );

    if (
      !Number.isFinite(outputDuration) ||
      outputDuration <= 0 ||
      Math.abs(outputDuration - duration) > durationTolerance ||
      !Number.isFinite(outputWidth) || outputWidth <= 0 ||
      !Number.isFinite(outputHeight) || outputHeight <= 0 ||
      Math.max(outputWidth, outputHeight) > MAX_DIMENSION ||
      String(verified.extension).toLowerCase() !== 'mp4'
    ) return unchanged();

    const result: LivexaCompressionResult = {
      uri: temporary.uri,
      compressed: true,
      originalBytes,
      outputBytes,
    };

    temporary = null;
    return result;
  } catch (error) {
    console.warn('[VIDEO_COMPRESSION] Original retained', error);
    return unchanged();
  } finally {
    if (temporary) {
      try {
        if (temporary.exists) temporary.delete();
      } catch {}
    }
  }
}

export function cleanupLivexaCompressedVideo(
  result: LivexaCompressionResult
): void {
  if (!result.compressed) return;

  try {
    const temporary = new File(result.uri);
    const cacheRoot = Paths.cache.uri.replace(/\/+$/, '') + '/';

    if (
      temporary.uri.startsWith(cacheRoot) &&
      temporary.uri.toLowerCase().endsWith('.mp4') &&
      temporary.exists
    ) temporary.delete();
  } catch (error) {
    console.warn('[VIDEO_COMPRESSION] Cleanup failed', error);
  }
}