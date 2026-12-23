import { useCallback, useLayoutEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import {
  appendGiftComment, createGiftCommentSession,
  type GiftCommentComboEvent, type LivexaLiveComment,
} from './LivexaGiftCommentCombo';

export function useLivexaGiftComments(
  scope: string | null | undefined,
  setComments: Dispatch<SetStateAction<LivexaLiveComment[]>>,
) {
  const session = useMemo(() => createGiftCommentSession(), [scope]);
  const active = useRef<ReturnType<typeof createGiftCommentSession> | null>(null);
  useLayoutEffect(() => {
    active.current = session;
    return () => {
      if (active.current === session) active.current = null;
    };
  }, [session]);
  return useCallback((event: GiftCommentComboEvent) => {
    // A late sender RPC from a closed or switched LIVE cannot add a comment.
    if (!scope || active.current !== session || !session.admit(event)) return;
    const receivedAt = Date.now();
    setComments(previous => appendGiftComment(previous, event, receivedAt));
  }, [scope, session, setComments]);
}
