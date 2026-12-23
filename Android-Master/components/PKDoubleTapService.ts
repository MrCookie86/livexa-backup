import { supabase } from '../supabaseClient';

const TOKEN_API_URL = process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL?.replace(/\/+$/, '');

export async function sendVerifiedPKDoubleTap(
  roomName: string,
  requestId: string
): Promise<boolean> {
  if (!TOKEN_API_URL) throw new Error('LIVE token API URL is not configured.');
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error('Please sign in again.');
  }

  const response = await fetch(`${TOKEN_API_URL}/api/pk/double-tap`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session.access_token}`,
    },
    body: JSON.stringify({ roomName, requestId }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result?.error || 'Double Tap scoring failed');
  }

  return result?.points_awarded === 3;
}
