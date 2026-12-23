import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabaseClient';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useLivexaWatchHistory(postId: string) {
  const frameSeen = useRef(false);
  const attempt = useRef<() => void>(() => {});

  useEffect(() => {
    if (!UUID.test(postId)) return;

    let mounted = true;
    let sent = false;
    let accountId: string | null = null;

    const record = () => {
      if (
        !mounted || sent || !frameSeen.current ||
        !accountId || AppState.currentState !== 'active'
      ) return;

      sent = true;

      void (async () => {
        try {
          const { error } = await supabase.rpc(
            'livexa_record_watch_history',
            {
              p_expected_user_id: accountId,
              p_post_id: postId,
            }
          );

          if (error) {
            console.warn('LIVEXA_WATCH_HISTORY:', error.message);
          }
        } catch {
          // History must never interrupt video playback.
        }
      })();
    };

    attempt.current = record;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted || error) return;

      accountId = data.session?.user.id ?? null;
      record();
    }).catch(() => {});

    return () => {
      mounted = false;
      frameSeen.current = false;
      attempt.current = () => {};
    };
  }, [postId]);

  return () => {
    frameSeen.current = true;
    attempt.current();
  };
}

export async function clearWatchHistory(userId: string) {
  const { error } = await supabase.rpc(
    'livexa_clear_watch_history',
    { p_expected_user_id: userId }
  );

  if (error) throw error;
}