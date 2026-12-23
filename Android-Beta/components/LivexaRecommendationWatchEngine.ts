import { useLayoutEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { useVideoPlayer } from 'expo-video';
import { supabase } from '../supabaseClient';

type Player = ReturnType<typeof useVideoPlayer>;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SAMPLE_INTERVAL = 250;
const REPORT_INTERVAL = 15000;
const MAX_WATCH_MS = 7200000;

type Sample = {
  time: number;
  position: number;
  completions: number;
};

export function useLivexaRecommendationWatch(
  postId: string,
  ownerId: string | undefined,
  player: Player
) {
  const onFrameRef = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    if (!ownerId || !UUID.test(ownerId) || !UUID.test(postId)) {
      return;
    }

    let started = false;
    let closed = false;

    let sessionId: string | null = null;
    let watchMs = 0;
    let durationMs = 0;
    let completions = 0;

    let previous: Sample | null = null;

    let inFlight = false;
    let finalSent = false;
    let lastSignature = '';

    const sample = () => {
      if (
        closed ||
        !started ||
        AppState.currentState !== 'active'
      ) {
        previous = null;
        return;
      }

      try {
        const duration = player.duration;

        if (
          Number.isFinite(duration) &&
          duration > 0 &&
          duration * 1000 <= MAX_WATCH_MS
        ) {
          durationMs = Math.round(duration * 1000);
        }

        if (
          !player.playing ||
          player.status !== 'readyToPlay'
        ) {
          previous = null;
          return;
        }

        const position = player.currentTime;
        const now = Date.now();

        if (!Number.isFinite(position) || position < 0) {
          previous = null;
          return;
        }

        if (previous) {
          const elapsed = now - previous.time;

          const loops =
            completions - previous.completions;

          const progress =
            position - previous.position +
            loops * (durationMs / 1000);

          // Ignore suspended timers, invalid progress
          // and unexpected playback jumps.
          if (
            elapsed > 0 &&
            elapsed <= 1000 &&
            progress > 0 &&
            progress * 1000 <= elapsed * 1.5 + 100
          ) {
            watchMs = Math.min(
              MAX_WATCH_MS,
              watchMs + Math.min(
                progress * 1000,
                elapsed
              )
            );
          }
        }

        previous = {
          time: now,
          position,
          completions,
        };
      } catch {
        previous = null;
      }
    };

    const report = async () => {
      if (!sessionId || inFlight || finalSent) return;

      const finished = closed;

      const signature =
        `${Math.round(watchMs)}:${durationMs}:${completions}`;

      if (!finished && signature === lastSignature) {
        return;
      }

      inFlight = true;

      if (finished) {
        finalSent = true;
      }

      try {
        const { error } = await supabase.rpc(
          'livexa_report_recommendation_watch',
          {
            p_expected_user_id: ownerId,
            p_watch_session_id: sessionId,
            p_watch_ms: Math.round(watchMs),
            p_video_duration_ms: durationMs,
            p_completion_count: completions,
            p_finished: finished,
          }
        );

        if (error) throw error;

        lastSignature = signature;

      } catch (error) {
        if (__DEV__) {
          console.warn(
            '[RecommendationWatch] Report failed',
            error
          );
        }
      } finally {
        inFlight = false;

        if (closed && !finalSent) {
          void report();
        }
      }
    };

    const begin = async () => {
      try {
        const { data, error } = await supabase.rpc(
          'livexa_begin_recommendation_watch',
          {
            p_expected_user_id: ownerId,
            p_post_id: postId,
          }
        );

        if (error) throw error;

        if (
          typeof data === 'string' &&
          UUID.test(data)
        ) {
          sessionId = data;

          if (closed) {
            void report();
          }
        }
      } catch (error) {
        if (__DEV__) {
          console.warn(
            '[RecommendationWatch] Start failed',
            error
          );
        }
      }
    };

    onFrameRef.current = () => {
      if (
        started ||
        closed ||
        AppState.currentState !== 'active'
      ) {
        return;
      }

      started = true;

      sample();
      void begin();
    };

    const completionSubscription = player.addListener(
      'playToEnd',
      () => {
        if (
          !closed &&
          started &&
          previous !== null &&
          AppState.currentState === 'active'
        ) {
          completions = Math.min(
            1000,
            completions + 1
          );
        }
      }
    );

    const appSubscription = AppState.addEventListener(
      'change',
      nextState => {
        previous = null;

        if (nextState !== 'active') {
          void report();
        }
      }
    );

    const sampleTimer =
      setInterval(sample, SAMPLE_INTERVAL);

    const reportTimer = setInterval(() => {
      if (AppState.currentState === 'active') {
        void report();
      }
    }, REPORT_INTERVAL);

    return () => {
      // Final sample before the active player is reused.
      sample();

      closed = true;
      previous = null;

      onFrameRef.current = () => {};

      clearInterval(sampleTimer);
      clearInterval(reportTimer);

      completionSubscription.remove();
      appSubscription.remove();

      void report();
    };
  }, [postId, ownerId, player]);

  return () => {
    onFrameRef.current();
  };
}