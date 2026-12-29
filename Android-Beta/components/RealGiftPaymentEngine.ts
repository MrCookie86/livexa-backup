import { supabase } from '../supabaseClient';
import { giftRealtimeEnabled, payGiftRealtime } from './LivexaGiftRealtime';

export type RealGiftPaymentRequest = {
  recipientId: string;
  giftId: string;
  quantity: number;
  idempotencyKey: string;
  roomId?: string | null;
};

export type RealGiftPaymentResult = {
  transactionId: string;
  chargedTotalCoins: number;
  remainingCoinBalance: number;
  lifetimeSpentGiftCoins: number;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendRealGift(
  request: RealGiftPaymentRequest,
  beforeDebit?: (authenticatedUserId: string) => void,
  realtime?: { owner: string; mode: 'solo' | 'multiGuest' }
): Promise<RealGiftPaymentResult> {
  if (giftRealtimeEnabled && realtime) {
    if (!UUID_PATTERN.test(request.recipientId) || !UUID_PATTERN.test(request.idempotencyKey) ||
        request.recipientId === realtime.owner || !request.giftId.trim() ||
        !Number.isInteger(request.quantity) || request.quantity < 1 || request.quantity > 100)
      throw new Error('Invalid gift request');
    const result = await payGiftRealtime(request, realtime.owner, realtime.mode, beforeDebit);
    return { transactionId: result.transaction_id, chargedTotalCoins: Number(result.charged_total_coins),
      remainingCoinBalance: Number(result.remaining_coin_balance), lifetimeSpentGiftCoins: Number(result.lifetime_spent_gift_coins) };
  }
  const authStartedAt = Date.now();
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Authentication required');
  }

  if (!UUID_PATTERN.test(request.recipientId)) {
    throw new Error('Valid recipient ID required');
  }

  if (authData.user.id === request.recipientId) {
    throw new Error('Self gifting is not allowed');
  }

  if (!UUID_PATTERN.test(request.idempotencyKey)) {
    throw new Error('Valid idempotency key required');
  }

  if (!request.giftId.trim()) {
    throw new Error('Gift ID required');
  }

  if (
    !Number.isInteger(request.quantity) ||
    request.quantity < 1 ||
    request.quantity > 100
  ) {
    throw new Error('Invalid gift quantity');
  }

  // RTG01: caller can recheck immutable LIVE scope at the last synchronous point.
  beforeDebit?.(authData.user.id);
  const debitStartedAt = Date.now();
  if (__DEV__) console.log('[RTG06] AUTH_PREFLIGHT_MS', debitStartedAt - authStartedAt);
  const { data, error } = await supabase.rpc('send_gift', {
    p_recipient_id: request.recipientId,
    p_gift_id: request.giftId,
    p_quantity: request.quantity,
    p_idempotency_key: request.idempotencyKey,
    p_room_id: request.roomId ?? null,
  });

  if (error) {
    throw new Error(error.message);
  }

  const result = Array.isArray(data) ? data[0] : data;

  if (!result?.transaction_id) {
    throw new Error('Gift transaction not confirmed');
  }
  if (__DEV__) console.log('[RTG06] DEBIT_CONFIRMED_MS', Date.now() - debitStartedAt);

  return {
    transactionId: result.transaction_id,
    chargedTotalCoins: Number(result.charged_total_coins),
    remainingCoinBalance: Number(result.remaining_coin_balance),
    lifetimeSpentGiftCoins: Number(result.lifetime_spent_gift_coins),
  };
}
export async function sendLiveGalleryTakeoverGift(
  request: RealGiftPaymentRequest
): Promise<RealGiftPaymentResult> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Authentication required');
  }

  if (
    !UUID_PATTERN.test(request.recipientId) ||
    authData.user.id === request.recipientId ||
    !UUID_PATTERN.test(request.idempotencyKey) ||
    !request.giftId.trim() ||
    !Number.isInteger(request.quantity) ||
    request.quantity < 1 ||
    request.quantity > 100 ||
    !request.roomId
  ) {
    throw new Error('Invalid Gallery gift request');
  }

  const { data, error } = await supabase.rpc(
    'send_live_gallery_takeover_gift',
    {
      p_recipient_id: request.recipientId,
      p_gift_id: request.giftId,
      p_quantity: request.quantity,
      p_idempotency_key: request.idempotencyKey,
      p_room_id: request.roomId,
    }
  );

  if (error) throw new Error(error.message);

  const result = Array.isArray(data) ? data[0] : data;

  if (!result?.transaction_id) {
    throw new Error('Gallery gift transaction not confirmed');
  }

  return {
    transactionId: result.transaction_id,
    chargedTotalCoins: Number(result.charged_total_coins),
    remainingCoinBalance: Number(result.remaining_coin_balance),
    lifetimeSpentGiftCoins: Number(result.lifetime_spent_gift_coins),
  };
}