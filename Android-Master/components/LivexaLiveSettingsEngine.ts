import { useCallback, useEffect, useState } from 'react';
import type { SetStateAction } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'livexa.live.host.comments.v1:';

export async function getHostCommentDefault(
  userId: string
): Promise<boolean> {
  const saved = await AsyncStorage.getItem(PREFIX + userId);
  return saved !== '0';
}

export async function saveHostCommentDefault(
  userId: string,
  value: boolean
): Promise<void> {
  await AsyncStorage.setItem(
    PREFIX + userId,
    value ? '1' : '0'
  );
}

type DisplayState = {
  owner: string | null;
  value: boolean;
  overridden: boolean;
};

export function useHostLiveCommentDisplay(
  userId?: string | null
) {
  const owner = userId ?? null;

  const [state, setState] = useState<DisplayState>({
    owner,
    value: true,
    overridden: false,
  });

  useEffect(() => {
    let cancelled = false;

    setState(current =>
      current.owner === owner
        ? current
        : {
            owner,
            value: true,
            overridden: false,
          }
    );

    if (owner) {
      void getHostCommentDefault(owner)
        .then(value => {
          if (!cancelled) {
            setState(current =>
              current.owner === owner && current.overridden
                ? current
                : {
                    owner,
                    value,
                    overridden: false,
                  }
            );
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [owner]);

  const setShow = useCallback(
    (action: SetStateAction<boolean>) => {
      setState(current => {
        const previous =
          current.owner === owner ? current.value : true;

        return {
          owner,
          value:
            typeof action === 'function'
              ? action(previous)
              : action,
          overridden: true,
        };
      });
    },
    [owner]
  );

  return [
    state.owner === owner ? state.value : true,
    setShow,
  ] as const;
}