import { AppState } from 'react-native';
import { supabase } from '../supabaseClient';

type RestrictionStatus = 'banned' | 'restricted';

// LIVEXA_SESSION_SPECIFIC_RESTRICTION_V1
export function startAccountRestriction(
  userId: string,
  sessionId: string,
  onRestricted: (
    status: RestrictionStatus,
    isCurrentSession: () => Promise<boolean>
  ) => Promise<void>
) {
  let stopped = false;
  let checking = false;
  // Cache only a successfully verified, exact access token for this session.
  let verifiedToken: string | null = null;

  const isCurrentSession = async (): Promise<boolean> => {
    if (stopped) return false;

    const { data, error } = await supabase.auth.getSession();
    const session = data.session;

    if (
      stopped ||
      error ||
      !session ||
      session.user.id !== userId
    ) {
      return false;
    }

    if (verifiedToken !== session.access_token) {
      verifiedToken = null;
      const claimsResult = await supabase.auth.getClaims(session.access_token);

    if (
      stopped ||
      claimsResult.error ||
      claimsResult.data?.claims?.sub !== userId ||
      claimsResult.data?.claims?.session_id !== sessionId
    ) {
      return false;
    }

      verifiedToken = session.access_token;
    }

    const latest = await supabase.auth.getSession();

    return !stopped &&
      !latest.error &&
      latest.data.session?.access_token === session.access_token;
  };

  const check = async () => {
    if (stopped || checking) return;

    checking = true;

    try {
      if (!(await isCurrentSession())) return;

      const { data, error } = await supabase.rpc(
        'get_my_account_status'
      );

      if (stopped || error) return;

      const status = data?.status;

      if (
        status !== 'banned' &&
        status !== 'restricted'
      ) {
        return;
      }

      if (!(await isCurrentSession())) return;

      await onRestricted(status, isCurrentSession);
    } catch {
      console.warn('[AccountRestriction] Status check failed');
    } finally {
      checking = false;
    }
  };

  const timer = setInterval(() => {
    if (AppState.currentState === 'active') {
      void check();
    }
  }, 5000);

  const subscription = AppState.addEventListener(
    'change',
    state => {
      if (state === 'active') {
        void check();
      }
    }
  );

  void check();

  return () => {
    stopped = true;
    verifiedToken = null;
    clearInterval(timer);
    subscription.remove();
  };
}