// CLIVE02: client-side safety gate. No payment, database write or role grant.
export type ViewerGiftScope = {
  epoch: number;
  accountId: string;
  hostId: string;
  recipientId: string;
  roomName: string;
  mode: 'solo' | 'multiGuest';
  routeKey: string;
};
export type ViewerGiftChannel = {
  isReadyFor(room: string, mode: 'solo' | 'multiGuest'): boolean;
  sendPaidGift(transactionId: string): Promise<void>;
};
export type ViewerGiftChannelRecord = {
  routeKey: string;
  channel: ViewerGiftChannel;
};
export function requireViewerGiftChannel(
  expected: ViewerGiftScope | null,
  current: ViewerGiftScope | null,
  connectedRoute: string | null,
  record: ViewerGiftChannelRecord | null
): ViewerGiftChannel {
  if (!expected || !current ||
      !expected.accountId || !expected.roomName || !expected.hostId ||
      !expected.recipientId || expected.accountId === expected.hostId ||
      expected.accountId === expected.recipientId ||
      expected.epoch !== current.epoch ||
      expected.accountId !== current.accountId ||
      expected.hostId !== current.hostId ||
      expected.recipientId !== current.recipientId ||
      expected.roomName !== current.roomName ||
      expected.mode !== current.mode ||
      expected.routeKey !== current.routeKey) {
    throw new Error('LIVE room or recipient changed. No new payment started.');
  }
  if (connectedRoute !== current.routeKey ||
      !record || record.routeKey !== current.routeKey ||
      !record.channel.isReadyFor(current.roomName, current.mode)) {
    throw new Error('LIVE gifts are reconnecting. Please wait and try again.');
  }
  return record.channel;
}
