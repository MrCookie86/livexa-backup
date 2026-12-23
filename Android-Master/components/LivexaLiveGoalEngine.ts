import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabaseClient';

export type LiveGoalItem = {
  gift_id: string;
  display_name: string;
  thumbnail_url: string | null;
  target_quantity: number;
  received_quantity: number;
  display_order: number;
};

export type LiveGoal = {
  goal_id: string;
  live_room_id: string;
  host_id: string;
  description: string;
  status: 'active' | 'ended';
  show_on_live: boolean;
  items: LiveGoalItem[];
};

type GoalState = {
  roomId: string | null;
  goal: LiveGoal | null;
  loading: boolean;
  error: string | null;
};

let channelSequence = 0;

export async function getLivexaLiveGoal(
  roomId: string
): Promise<LiveGoal | null> {
  const { data, error } = await supabase.rpc(
    'livexa_get_live_goal',
    { p_live_room_id: roomId }
  );

  if (error) throw new Error(error.message);
  if (!data) return null;

  const goal = data as LiveGoal;

  if (
    goal.live_room_id !== roomId ||
    !Array.isArray(goal.items)
  ) {
    throw new Error('Invalid LIVE Goal response');
  }

  return goal;
}

export function useLivexaLiveGoal(
  roomId: string | null | undefined
) {
  const currentRoom = roomId ?? null;

  const [state, setState] = useState<GoalState>({
    roomId: null,
    goal: null,
    loading: false,
    error: null,
  });

  const refreshRef = useRef<() => void>(() => {});

  const refresh = useCallback(() => {
    refreshRef.current();
  }, []);

  useEffect(() => {
    setState({
      roomId: currentRoom,
      goal: null,
      loading: !!currentRoom,
      error: null,
    });

    if (!currentRoom) {
      refreshRef.current = () => {};
      return;
    }

    let active = true;
    let busy = false;
    let pending = false;

    const load = async () => {
      if (!active) return;

      if (
        AppState.currentState === 'background' ||
        AppState.currentState === 'inactive'
      ) {
        return;
      }

      if (busy) {
        pending = true;
        return;
      }

      busy = true;

      try {
        const goal = await getLivexaLiveGoal(currentRoom);

        if (active) {
          setState({
            roomId: currentRoom,
            goal,
            loading: false,
            error: null,
          });
        }
      } catch (error: any) {
        if (active) {
          setState({
            roomId: currentRoom,
            goal: null,
            loading: false,
            error: error?.message ?? 'Goal unavailable',
          });
        }
      } finally {
        busy = false;

        if (active && pending) {
          pending = false;
          void load();
        }
      }
    };

    refreshRef.current = () => {
      void load();
    };

    const channel = supabase
      .channel(
        `livexa-goal-${currentRoom}-${++channelSequence}`
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'livexa_live_goal_signal',
          filter: `live_room_id=eq.${currentRoom}`,
        },
        () => {
          void load();
        }
      )
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          void load();
        }
      });

    const timer = setInterval(() => {
      void load();
    }, 20000);

    const appStateSubscription = AppState.addEventListener(
      'change',
      nextState => {
        if (nextState === 'active') {
          void load();
        }
      }
    );

    void load();

    return () => {
      active = false;
      pending = false;

      clearInterval(timer);
      appStateSubscription.remove();

      refreshRef.current = () => {};

      void supabase.removeChannel(channel);
    };
  }, [currentRoom]);

  const matchesRoom = state.roomId === currentRoom;

  return {
    goal: matchesRoom ? state.goal : null,
    loading: matchesRoom ? state.loading : !!currentRoom,
    error: matchesRoom ? state.error : null,
    refresh,
  };
}