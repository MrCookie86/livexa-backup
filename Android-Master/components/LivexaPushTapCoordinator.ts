import {
  authorizeLivexaPushTap,
  isLivexaPushTapSessionCurrent,
  type LivexaAuthorizedPushTap,
} from './LivexaPushTapSecurity';

import {
  resolveLivexaPushNavigation,
  type LivexaPushNavigationTarget,
} from './LivexaPushNavigationResolver';

type NavigationHandler = (
  target: LivexaPushNavigationTarget,
  event: LivexaAuthorizedPushTap
) => boolean;

export function createLivexaPushTapCoordinator(
  canNavigate: () => boolean,
  navigate: NavigationHandler
) {

  let disposed = false;
  let generation = 0;
  let busy = false;

  const completed = new Set<string>();

  let deferred: {
    payload: unknown;
    expiresAt: number;
  } | null = null;

  async function handleTap(
    payload: unknown
  ): Promise<boolean> {

    if (disposed || busy) return false;

    if (!canNavigate()) {
      deferred = {
        payload,
        expiresAt: Date.now() + 120000,
      };
      return false;
    }

    busy = true;

    const epoch = generation;

    const current = () =>
      !disposed && epoch === generation;

    try {

      const event = await authorizeLivexaPushTap(payload);

      if (!current() || !event) return false;

      const key =
        event.sessionId + ':' + event.eventId;

      if (completed.has(key)) return false;

      const target =
        await resolveLivexaPushNavigation(event);

      if (!current() || !target) return false;

      if (!(await isLivexaPushTapSessionCurrent(event))) {
        return false;
      }

      if (!current()) return false;

      if (!canNavigate()) {

        deferred = {
          payload,
          expiresAt: Date.now() + 120000,
        };

        return false;
      }

      const opened = navigate(target, event);

      if (!opened) return false;

      completed.add(key);

      if (completed.size > 256) {

        const oldest = completed.values().next().value;

        if (oldest !== undefined) {
          completed.delete(oldest);
        }
      }

      return true;

    } catch {

      return false;

    } finally {

      busy = false;

      // LIVEXA_DEFERRED_PUSH_RESUME_V1
      // Resume a pending notification when the previous
      // operation finishes and navigation is safe.
      if (
        !disposed &&
        deferred &&
        canNavigate()
      ) {
        void resumeDeferred().catch(() => {});
      }

    }
  }

  async function resumeDeferred(): Promise<boolean> {

    if (
      disposed ||
      busy ||
      !deferred ||
      !canNavigate()
    ) return false;

    const pending = deferred;

    deferred = null;

    if (Date.now() > pending.expiresAt) {
      return false;
    }

    return handleTap(pending.payload);
  }

  function reset() {

    generation++;
    deferred = null;
    completed.clear();

  }

  function dispose() {

    disposed = true;
    reset();

  }

  return {
    handleTap,
    resumeDeferred,
    reset,
    dispose,
  };
}