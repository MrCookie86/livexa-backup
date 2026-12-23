import { supabase } from '../supabaseClient';

export type LiveMetadataDraft = {
  title: string;
  topic: string | null;
  coverUri: string | null;
};

const BUCKET = 'livexa-live-covers';
const MAX_COVER_BYTES = 5242880;

function detectImageType(bytes: Uint8Array): {
  extension: 'jpg' | 'png' | 'webp';
  contentType: string;
} {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xFF &&
    bytes[1] === 0xD8 &&
    bytes[2] === 0xFF
  ) {
    return {
      extension: 'jpg',
      contentType: 'image/jpeg',
    };
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4E &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0D &&
    bytes[5] === 0x0A &&
    bytes[6] === 0x1A &&
    bytes[7] === 0x0A
  ) {
    return {
      extension: 'png',
      contentType: 'image/png',
    };
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return {
      extension: 'webp',
      contentType: 'image/webp',
    };
  }

  throw new Error('Unsupported LIVE cover image format');
}

export async function activateLivexaLiveMetadata(
  roomId: string,
  hostId: string,
  draft: LiveMetadataDraft
): Promise<{ coverWarning: string | null }> {
  let coverPath: string | null = null;
  let coverWarning: string | null = null;

  if (draft.coverUri) {
    try {
      const response = await fetch(draft.coverUri);
      const buffer = await response.arrayBuffer();

      if (
        !buffer.byteLength ||
        buffer.byteLength > MAX_COVER_BYTES
      ) {
        throw new Error('Cover must be smaller than 5 MB');
      }

      const { extension, contentType } =
        detectImageType(new Uint8Array(buffer));

      const path =
        `${hostId}/${roomId}/cover.${extension}`;

      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, buffer, {
          contentType,
          upsert: false,
        });

      if (error) throw error;

      coverPath = path;
    } catch (error: any) {
      coverWarning =
        error?.message ?? 'LIVE cover upload failed';

      console.warn(
        '[LiveMetadata] Cover upload unavailable:',
        coverWarning
      );
    }
  }

  const { data, error } = await supabase.rpc(
    'livexa_save_live_metadata',
    {
      p_live_room_id: roomId,
      p_title: draft.title,
      p_topic: draft.topic,
      p_cover_path: coverPath,
    }
  );

  if (error) throw error;

  if (data !== true) {
    throw new Error('LIVE metadata save not confirmed');
  }

  return { coverWarning };
}

// LIVEXA_ENDED_COVER_CLEANUP_V1

let coverCleanupBusy = false;
let coverCleanupPending = false;

export async function cleanupOwnEndedLivexaLiveCovers(): Promise<void> {
  if (coverCleanupBusy) {
    coverCleanupPending = true;
    return;
  }

  coverCleanupBusy = true;

  try {
    const { data, error } = await supabase.rpc(
      'livexa_list_own_ended_live_covers'
    );

    if (error) throw error;

    const paths: string[] = [];

    for (const row of data ?? []) {
      const path = row.object_path;

      if (
        typeof path === 'string' &&
        /^[a-f0-9-]{36}\/[a-f0-9-]{36}\/cover\.(jpg|png|webp)$/i.test(path)
      ) {
        paths.push(path);
      }
    }

    if (!paths.length) return;

    const { data: removed, error: removeError } =
      await supabase.storage
        .from(BUCKET)
        .remove(paths);

    if (removeError) throw removeError;

    console.log('[LiveCoverCleanup] Removed:', removed?.length ?? 0);
  } catch (error: any) {
    console.warn(
      '[LiveCoverCleanup] Deferred:',
      error?.message ?? 'Cleanup unavailable'
    );
  } finally {
    coverCleanupBusy = false;

    if (coverCleanupPending) {
      coverCleanupPending = false;
      void cleanupOwnEndedLivexaLiveCovers();
    }
  }
}