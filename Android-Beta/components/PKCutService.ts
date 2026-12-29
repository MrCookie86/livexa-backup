import { supabase } from '../supabaseClient';

export async function cancelActivePKMatch(
  matchId: string
): Promise<void> {
  const { data, error } = await supabase.rpc(
    'pk_cancel_active_match',
    { p_match_id: matchId }
  );

  if (error) {
    throw new Error(error.message);
  }

  if (data?.status !== 'cancelled') {
    throw new Error('PK cancellation was not confirmed');
  }
}
