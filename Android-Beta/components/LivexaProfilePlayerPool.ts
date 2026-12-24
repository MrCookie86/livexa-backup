import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useVideoPlayer } from 'expo-video';

export type ProfileVideoPlayer =
  ReturnType<typeof useVideoPlayer>;

type VideoPost = {
  id: string;
  video_url?: string | null;
};

// Expiration check only. Authorization remains server-side.
export function isFreshProfileVideoUrl(
  uri?: string | null
): uri is string {
  if (!uri) return false;

  try {
    const match = uri.match(/[?&]token=([^&]+)/);

    if (!match) return false;

    const token = decodeURIComponent(match[1]);
    const payload = token.split('.')[1];

    if (!payload) return false;

    const alphabet =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

    const normalized =
      payload.replace(/-/g, '+').replace(/_/g, '/');

    let bits = 0;
    let buffer = 0;
    let json = '';

    for (const character of normalized) {
      const value = alphabet.indexOf(character);

      if (value < 0) continue;

      buffer = (buffer << 6) | value;
      bits += 6;

      if (bits >= 8) {
        bits -= 8;
        json += String.fromCharCode(
          (buffer >> bits) & 255
        );
      }
    }

    const claims = JSON.parse(json);

    return typeof claims.exp === 'number' &&
      claims.exp * 1000 > Date.now() + 15000;

  } catch {
    return false;
  }
}

function applyBufferPolicy(
  player: ProfileVideoPlayer,
  active: boolean
) {
  if (Platform.OS !== 'android') return;

  player.bufferOptions = {
    preferredForwardBufferDuration: active ? 12 : 3,
    minBufferForPlayback: 2,
    maxBufferBytes: active
      ? 16 * 1024 * 1024
      : 4 * 1024 * 1024,
    prioritizeTimeOverSizeThreshold: false,
  };
}

function useProfileSlot(
  player: ProfileVideoPlayer,
  uri: string | null,
  active: boolean
) {
  const [loaded, setLoaded] = useState<string | null>(null);

  const actual = useRef<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);

  useEffect(() => {
    const token = ++generation.current;

    try {
      if (!active || actual.current !== uri) {
        player.pause();
      }
    } catch {}

    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        if (generation.current !== token) return;

        try {
          if (uri) applyBufferPolicy(player, active);

          if (actual.current !== uri) {
            setLoaded(null);
            player.pause();
            actual.current = null;

            await player.replaceAsync(
              uri
                ? {
                    uri,
                    useCaching: false,
                  }
                : null
            );

            actual.current = uri;
          }

          if (generation.current !== token) return;

          setLoaded(uri);

          // Active viewer owns play/pause state.
          if (!active) player.pause();

        } catch {
          actual.current = null;

          if (generation.current === token) {
            setLoaded(null);
          }
        }
      });

    return () => {
      generation.current++;
    };
  }, [player, uri, active]);

  return loaded === uri && uri !== null
    ? player
    : null;
}

export function useSmartProfilePlayers(
  posts: VideoPost[],
  index: number,
  selectedUri: string,
  activeVisible: boolean
) {
  const playerA = useVideoPlayer(null, p => {
    p.loop = true;
    p.muted = false;
    p.pause();
  });

  const playerB = useVideoPlayer(null, p => {
    p.loop = true;
    p.muted = false;
    p.pause();
  });

  const current = activeVisible ? (selectedUri || null) : null;

  const nextUri = posts[index + 1]?.video_url;

  const next = isFreshProfileVideoUrl(nextUri)
    ? nextUri
    : null;

  const [preloadKey, setPreloadKey] = useState('');

  const key = current && next
    ? JSON.stringify([index, current, next])
    : '';

  useEffect(() => {
    if (!key) return;

    const timer = setTimeout(() => {
      setPreloadKey(key);
    }, 450);

    return () => clearTimeout(timer);
  }, [key]);

  const standby = key && preloadKey === key
    ? next
    : null;

  const even = index % 2 === 0;

  const slotA = useProfileSlot(
    playerA,
    even ? current : standby,
    even && !!current && activeVisible
  );

  const slotB = useProfileSlot(
    playerB,
    even ? standby : current,
    !even && !!current && activeVisible
  );

  return even ? slotA : slotB;
}