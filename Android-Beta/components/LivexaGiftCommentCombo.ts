// UI-only aggregation of already verified paid gift notifications.
export type GiftCommentComboEvent = {
  transactionId: string;
  roomName?: string;
  commentMode?: 'solo' | 'multiGuest' | 'pk';
  senderId?: string;
  recipientId?: string;
  recipientType?: string;
  recipientName?: string;
  giftId: string;
  giftName: string;
  quantity: number;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  gifterLevel: number;
};

export type LivexaLiveComment = {
  userId?: string;
  id: string;
  text: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  gifterLevel?: number;
  giftId?: string;
  giftName?: string;
  giftQuantity?: number;
  giftComboKey?: string;
  giftLastReceivedAt?: number;
  giftTransactionIds?: string[];
};

const COMBO_MS = 3000;
const MAX_ROWS = 50;
const MAX_SEEN = 8192;
const nonempty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

export function createGiftCommentSession() {
  const seen = new Set<string>();
  return {
    admit(event: GiftCommentComboEvent) {
      if (!nonempty(event.transactionId) || !nonempty(event.giftId) ||
          !Number.isSafeInteger(event.quantity) || event.quantity <= 0 ||
          seen.has(event.transactionId)) return false;
      seen.add(event.transactionId);
      if (seen.size > MAX_SEEN) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      return true;
    },
  };
}

export function appendGiftComment(
  previous: LivexaLiveComment[],
  gift: GiftCommentComboEvent,
  receivedAt: number,
): LivexaLiveComment[] {
  if (!nonempty(gift.transactionId) || !nonempty(gift.giftId) ||
      !Number.isSafeInteger(gift.quantity) || gift.quantity <= 0) return previous;
  const id = 'gift:' + gift.transactionId;
  if (previous.some(row => row.id === id ||
      row.giftTransactionIds?.includes(gift.transactionId))) return previous;

  // In Solo the verified origin room uniquely identifies the host recipient.
  // Multi-Guest and PK must have a real verified recipient to merge.
  const recipientKey = gift.commentMode === 'solo' ?
    'solo-host' : nonempty(gift.recipientId) ? gift.recipientId : null;
  const comboKey = nonempty(gift.roomName) && nonempty(gift.senderId) &&
    gift.commentMode && recipientKey ?
    JSON.stringify([gift.roomName, gift.commentMode, gift.senderId, gift.giftId, recipientKey]) : undefined;
  const format = (quantity: number) => 'sent ' + quantity + '× ' +
    (gift.giftName || gift.giftId) + (gift.recipientName ? ' to ' + gift.recipientName : '');

  const index = comboKey ? previous.reduce((found, row, i) =>
    row.giftComboKey === comboKey &&
    typeof row.giftLastReceivedAt === 'number' &&
    receivedAt >= row.giftLastReceivedAt &&
    receivedAt - row.giftLastReceivedAt <= COMBO_MS &&
    Number.isSafeInteger((row.giftQuantity ?? 0) + gift.quantity) ? i : found, -1
  ) : -1;

  if (index >= 0) {
    const old = previous[index];
    const quantity = (old.giftQuantity ?? 0) + gift.quantity;
    const updated: LivexaLiveComment = {
      ...old,
      text: format(quantity),
      userId: gift.senderId,
      username: gift.username,
      displayName: gift.displayName,
      avatarUrl: gift.avatarUrl,
      gifterLevel: gift.gifterLevel,
      giftName: gift.giftName,
      giftQuantity: quantity,
      giftLastReceivedAt: receivedAt,
      giftTransactionIds: [...(old.giftTransactionIds ?? []), gift.transactionId].slice(-MAX_SEEN),
    };
    // Keep exactly one row, and bring it to the newest visible position.
    return [...previous.slice(0, index), ...previous.slice(index + 1), updated];
  }
  return [...previous.slice(-(MAX_ROWS - 1)), {
    id,
    text: format(gift.quantity),
    userId: gift.senderId,
      username: gift.username,
    displayName: gift.displayName,
    avatarUrl: gift.avatarUrl,
    gifterLevel: gift.gifterLevel,
    giftId: gift.giftId,
    giftName: gift.giftName,
    giftQuantity: gift.quantity,
    giftComboKey: comboKey,
    giftLastReceivedAt: receivedAt,
    giftTransactionIds: [gift.transactionId],
  }];
}
