import { Platform } from 'react-native';
import { File } from 'expo-file-system';

const TARGET_BITRATE = 2200000;
const MAX_DIMENSION = 1280;

export type LivexaCompressionResult = {
  uri: string;
  compressed: boolean;
  originalBytes: number;
  outputBytes: number;
};

export async function prepareLivexaVideo(
  uri: string,
  onProgress?: (progress: number) => void
): Promise<LivexaCompressionResult> {
  const original = new File(uri);
  const originalBytes = original.size ?? 0;

  const unchanged = {
    uri,
    compressed: false,
    originalBytes,
    outputBytes: originalBytes,
  };

  if (Platform.OS !== 'android' || originalBytes <= 0) {
    return unchanged;
  }

  let outputUri: string | null = null;

  try {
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
    ) {
      return unchanged;
    }

    const estimatedBitrate = originalBytes * 8 / duration;

    if (
      Math.max(width, height) <= MAX_DIMENSION &&
      estimatedBitrate <= TARGET_BITRATE * 1.15
    ) {
      return unchanged;
    }

    outputUri = await Video.compress(
      uri,
      {
        compressionMethod: 'manual',
        bitrate: TARGET_BITRATE,
        maxSize: MAX_DIMENSION,
        minimumFileSizeForCompress: 0,
        preserveMetadata: false,
      },
      onProgress
    );

    if (!outputUri || outputUri === uri) {
      return unchanged;
    }

    const output = new File(outputUri);
    const outputBytes = output.size ?? 0;

    if (outputBytes <= 0 || outputBytes >= originalBytes * 0.95) {
      if (output.exists) output.delete();
      return unchanged;
    }

    return {
      uri: outputUri,
      compressed: true,
      originalBytes,
      outputBytes,
    };
  } catch (error) {
    if (outputUri && outputUri !== uri) {
      try {
        const temporary = new File(outputUri);
        if (temporary.exists) temporary.delete();
      } catch {}
    }

    console.warn('[VIDEO_COMPRESSION] Original retained', error);
    return unchanged;
  }
}

export function cleanupLivexaCompressedVideo(
  result: LivexaCompressionResult
): void {
  if (!result.compressed) return;

  try {
    const temporary = new File(result.uri);
    if (temporary.exists) temporary.delete();
  } catch (error) {
    console.warn('[VIDEO_COMPRESSION] Cleanup failed', error);
  }
}