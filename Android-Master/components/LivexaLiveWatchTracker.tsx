import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { useRoomContext } from '@livekit/react-native';
import { ConnectionState, RoomEvent } from 'livekit-client';

import { supabase } from '../supabaseClient';

import {
  matchesLiveAccount,
  resolveLiveAccountId,
} from './LivexaLiveIdentity';

type Props = {
  roomName: string;
  hostId: string;
};

type WatchSegment = {
  ownerId: string;
  watchId: string;
  elapsed: number;
  lastAt: number;
  lastSent: number;
  reportPending: boolean;
};

const REPORT_INTERVAL = 10000;
const MAX_TICK_GAP = 4000;

export default function LivexaLiveWatchTracker({
  roomName,
  hostId,
}: Props) {
  const room = useRoomContext();

  useEffect(() => {
    let disposed = false;
    let appActive = AppState.currentState === 'active';
    let segment: WatchSegment | null = null;
    let pendingStart = false;
    let generation = 0;
    let retryAfter = 0;

    let queue: Promise<void> = Promise.resolve();

    const enqueue = (task: () => Promise<void>) => {
      queue = queue.then(task).catch(error => {
        console.warn('[LiveWatchTracker]', error);
      });
    };

    const eligible = () => {
      if (
        disposed ||
        !appActive ||
        room.state !== ConnectionState.Connected
      ) {
        return false;
      }

      const localId = resolveLiveAccountId(
        room.localParticipant.identity
      );

      if (!localId || localId === hostId) {
        return false;
      }

      return Array.from(
        room.remoteParticipants.values()
      ).some(participant =>
        matchesLiveAccount(
          participant.identity,
          hostId
        )
      );
    };

    const collect = (current: WatchSegment) => {
      const now = Date.now();
      const delta = now - current.lastAt;

      current.lastAt = now;

      if (delta > 0 && delta <= MAX_TICK_GAP) {
        current.elapsed += delta;
      }
    };

    const report = async (
      current: WatchSegment,
      elapsed: number,
      finished: boolean
    ) => {
      const { data, error } = await supabase.rpc(
        'livexa_report_live_watch',
        {
          p_expected_user_id: current.ownerId,
          p_watch_id: current.watchId,
          p_watched_ms: Math.floor(elapsed),
          p_finished: finished,
        }
      );

      if (error) {
        throw new Error(error.message);
      }

      return data === true;
    };

    const stop = () => {
      generation += 1;

      const current = segment;

      segment = null;

      if (!current) return;

      collect(current);

      const elapsed = current.elapsed;

      enqueue(async () => {
        await report(current, elapsed, true);
      });
    };

    const start = () => {
      if (
        pendingStart ||
        segment ||
        Date.now() < retryAfter ||
        !eligible()
      ) {
        return;
      }

      pendingStart = true;

      const expectedGeneration = generation;

      enqueue(async () => {
        try {
          if (
            !eligible() ||
            generation !== expectedGeneration
          ) {
            return;
          }

          const { data: auth, error: authError } =
            await supabase.auth.getSession();

          const ownerId = auth.session?.user.id;

          if (
            authError ||
            !ownerId ||
            ownerId === hostId ||
            ownerId !== resolveLiveAccountId(
              room.localParticipant.identity
            ) ||
            !eligible() ||
            generation !== expectedGeneration
          ) {
            return;
          }

          const { data, error } = await supabase.rpc(
            'livexa_begin_live_watch',
            {
              p_expected_user_id: ownerId,
              p_room_name: roomName,
            }
          );

          if (error) {
            throw new Error(error.message);
          }

          if (typeof data !== 'string') {
            throw new Error('Watch registration failed');
          }

          const current: WatchSegment = {
            ownerId,
            watchId: data,
            elapsed: 0,
            lastAt: Date.now(),
            lastSent: 0,
            reportPending: false,
          };

          if (
            !eligible() ||
            generation !== expectedGeneration
          ) {
            await report(current, 0, true);
            return;
          }

          segment = current;

          console.log('[LiveWatchTracker] Started', roomName);

        } catch (error) {
          retryAfter = Date.now() + 5000;

          console.warn(
            '[LiveWatchTracker] Start delayed:',
            error
          );

        } finally {
          pendingStart = false;
        }
      });
    };

    const sync = () => {
      if (!eligible()) {
        stop();
        return;
      }

      if (!segment) {
        start();
        return;
      }

      const current = segment;

      collect(current);

      if (
        current.elapsed - current.lastSent <
          REPORT_INTERVAL ||
        current.reportPending
      ) {
        return;
      }

      current.reportPending = true;

      const elapsed = current.elapsed;

      enqueue(async () => {
        try {
          if (segment !== current) return;

          const accepted = await report(
            current,
            elapsed,
            false
          );

          if (accepted) {
            current.lastSent = elapsed;
          } else if (segment === current) {
            segment = null;
          }

        } finally {
          current.reportPending = false;
        }
      });
    };

    const appSubscription = AppState.addEventListener(
      'change',
      state => {
        appActive = state === 'active';
        sync();
      }
    );

    const events = [
      RoomEvent.Connected,
      RoomEvent.Disconnected,
      RoomEvent.Reconnecting,
      RoomEvent.Reconnected,
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
    ] as const;

    for (const event of events) {
      room.on(event, sync);
    }

    const timer = setInterval(sync, 1000);

    sync();

    return () => {
      disposed = true;

      clearInterval(timer);

      appSubscription.remove();

      for (const event of events) {
        room.off(event, sync);
      }

      stop();
    };

  }, [room, roomName, hostId]);

  return null;
}