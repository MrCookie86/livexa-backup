export type LiveMode = 'solo' | 'multiGuest' | 'pk';

export type GiftRecipient = {
  id: string;
  type: 'host' | 'guest';
};

export type LiveGift = {
  id: string;
  name: string;
  icon: string;
  value: number;
  animation?: string;
};

export type LiveGiftEvent = {
  eventId: string;
  mode: LiveMode;
  senderId: string;
  recipient: GiftRecipient;
  gift: LiveGift;
  quantity: number;
  createdAt: number;
};

export function createLiveGiftEvent({
  eventId,
  mode,
  senderId,
  recipient,
  gift,
  quantity,
}: Omit<LiveGiftEvent, 'createdAt'>): LiveGiftEvent {
  return {
    eventId,
    mode,
    senderId,
    recipient,
    gift,
    quantity: Math.max(1, Math.min(quantity, 100)),
    createdAt: Date.now(),
  };
}

export function getPkPointsForGift(event: LiveGiftEvent): number {
  if (event.mode !== 'pk') {
    return 0;
  }

  const value = event.gift.value;
  const quantity = event.quantity;

  if (
    !Number.isSafeInteger(value) ||
    !Number.isSafeInteger(quantity) ||
    value <= 0 ||
    quantity <= 0 ||
    quantity > 100
  ) {
    return 0;
  }

  const points = value * quantity;

  return Number.isSafeInteger(points) ? points : 0;
}
