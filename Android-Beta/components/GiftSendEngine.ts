export type GiftSendRecipient = 'host' | 'guest';

export type GiftSendPayload<TGift> = {
  eventId: string;
  gift: TGift;
  quantity: number;
  recipient: GiftSendRecipient;
  createdAt: number;
};

export type GiftSendEngineOptions<TGift> = {
  onGiftSend: (payload: GiftSendPayload<TGift>) => void;
  maxQuantity?: number;
};

export class GiftSendEngine<TGift extends { id: string; assetReady?: boolean }> {
  private sequence = 0;
  private readonly maxQuantity: number;
  private readonly onGiftSend: GiftSendEngineOptions<TGift>['onGiftSend'];

  constructor(options: GiftSendEngineOptions<TGift>) {
    this.onGiftSend = options.onGiftSend;
    this.maxQuantity = options.maxQuantity ?? 100;
  }

  send(
    gift: TGift,
    quantity: number = 1,
    recipient: GiftSendRecipient = 'host',
  ): boolean {
    if (!gift || gift.assetReady === false) return false;

    const safeQuantity = Math.max(
      1,
      Math.min(Math.floor(quantity), this.maxQuantity),
    );

    const now = Date.now();

    this.onGiftSend({
      eventId: `gift-${gift.id}-${now}-${++this.sequence}`,
      gift,
      quantity: safeQuantity,
      recipient,
      createdAt: now,
    });

    return true;
  }
}

export default GiftSendEngine;
