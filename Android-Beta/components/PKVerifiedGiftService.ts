import { supabase } from '../supabaseClient';
import { sendRealGift } from './RealGiftPaymentEngine';

export type PKGiftSupporter = { sender_id: string; points: number; gifts: number };
export type PKVerifiedBoost = { multiplier: 1 | 2 | 3; remaining_ms: number; charge_points: number };
export type PKVerifiedState = {
  match_id: string;
  time_maker_seconds?: number;
  status: 'pending' | 'active' | 'ended' | 'cancelled';
  host_id: string;
  opponent_id: string;
  started_at: string | null;
  ended_at: string | null;
  host_score: number;
  opponent_score: number;
  host_top3: PKGiftSupporter[];
  opponent_top3: PKGiftSupporter[];
  host_boost?: PKVerifiedBoost;
  opponent_boost?: PKVerifiedBoost;
};

export async function loadPKVerifiedState(roomName: string): Promise<PKVerifiedState> {
  const { data, error } = await supabase.rpc('get_pk_gift_state_by_room', {
    p_room_name: roomName,
  });
  if (error) throw new Error(error.message);
  if (!data || !data.match_id || !['active', 'ended'].includes(data.status)) {
    throw new Error('No verified PK match');
  }
  return {
    ...data,
    host_score: Number(data.host_score) || 0,
    opponent_score: Number(data.opponent_score) || 0,
    host_top3: Array.isArray(data.host_top3) ? data.host_top3 : [],
    opponent_top3: Array.isArray(data.opponent_top3) ? data.opponent_top3 : [],
  } as PKVerifiedState;
}

// Idempotency UUID stays stable if a send is retried. This identifier is not an auth token.
export function createPKGiftRequestId(): string {
  const hex = '0123456789abcdef';
  const arr = Array.from({ length: 32 }, () => hex[Math.floor(Math.random() * 16)]);
  arr[12] = '4';
  arr[16] = hex[(parseInt(arr[16], 16) & 3) | 8];
  const str = arr.join('');
  return `${str.slice(0, 8)}-${str.slice(8, 12)}-${str.slice(12, 16)}-${str.slice(16, 20)}-${str.slice(20)}`;
}

export async function sendVerifiedPKGift(
  roomName: string,
  giftId: string,
  quantity: number,
  recipientSide: 'host' | 'guest',
  requestId: string,
): Promise<string> {
  // Never trust recipient selection based on client-provided user IDs.
  const state = await loadPKVerifiedState(roomName);
  const recipientId = recipientSide === 'host' ? state.host_id : state.opponent_id;
  const payment = await sendRealGift({
    recipientId, giftId, quantity,
    idempotencyKey: requestId,
    // gift_transactions.room_id is TEXT, containing the live_rooms.room_name.
    roomId: roomName,
  });
  return payment.transactionId;
}

// Participant-only, server-time-enforced, idempotent match settlement.
export async function finishVerifiedPKMatchIfDue(matchId: string): Promise<PKVerifiedState> {
  const { data, error } = await supabase.rpc('pk_finish_match_if_due', {
    p_match_id: matchId,
  });
  if (error) throw new Error(error.message);
  if (!data?.match_id) throw new Error('PK finish was not confirmed');
  return {
    ...data,
    host_score: Number(data.host_score) || 0,
    opponent_score: Number(data.opponent_score) || 0,
    host_top3: Array.isArray(data.host_top3) ? data.host_top3 : [],
    opponent_top3: Array.isArray(data.opponent_top3) ? data.opponent_top3 : [],
  } as PKVerifiedState;
}

export async function loadPKWinStreaks(matchId: string): Promise<{
  host_win_streak: number;
  opponent_win_streak: number;
}> {
  const { data, error } = await supabase.rpc('get_pk_win_streaks', {
    p_match_id: matchId,
  });

  if (error) throw new Error(error.message);

  return {
    host_win_streak: Number(data?.host_win_streak) || 0,
    opponent_win_streak: Number(data?.opponent_win_streak) || 0,
  };
}