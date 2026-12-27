// MGB02: screen-local visual receipts only. Never charges or acknowledges gifts.
export type BannerGift = {
  transactionId: string;
  roomName: string;
  senderId: string;
  giftId: string;
  giftName: string;
  quantity: number;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  recipientId?: string;
  recipientName?: string;
  recipientType?: string;
  onVisualReady?: () => void;
};

export type BannerSlot = BannerGift & {
  key: string;
  comboKey: string;
  lastAt: number;
  startedAt: number;
  expiresAt: number;
  visualReadyCallbacks?: Array<() => void>;
};

const MAX_VISIBLE = 3;
const MAX_PENDING = 120;
const DISPLAY_MS = 3000;
const MAX_VISIBLE_MS = 8000;
const MAX_SEEN = 8192;

export function createGiftBannerPool(now = Date.now) {
  let active: BannerSlot[] = [];
  let pending: BannerSlot[] = [];
  const seen = new Set<string>();
  const listeners = new Set<() => void>();
  const rooms = new Map<string, number>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let capacity = 0;
  let recipient: string | null | undefined;
  const matches = (slot: BannerGift) => recipient === undefined ||
    (!!recipient && slot.recipientId === recipient);

  const publish = () => listeners.forEach(listener => listener());
  const advance = (time: number) => {
    active = active.filter(slot => slot.expiresAt > time);
    while (active.length < capacity && pending.length) {
      const slot = pending.shift()!;
      active = [...active, {
        ...slot, startedAt: time, expiresAt: time + DISPLAY_MS,
      }];
    }
  };
  const schedule = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (stopped || !active.length) return;
    timer = setTimeout(() => {
      timer = null;
      advance(now());
      publish();
      schedule();
    }, Math.max(1, Math.min(...active.map(slot => slot.expiresAt)) - now()));
  };

  return {
    configurePresentation(nextCapacity: number, nextRecipient?: string | null) {
      const limit = Math.max(0, Math.min(MAX_VISIBLE, Math.floor(nextCapacity) || 0));
      if (limit === capacity && recipient === nextRecipient) return;
      const time = now();
      recipient = nextRecipient;
      active = active.filter(slot => matches(slot) && slot.expiresAt > time);
      pending = pending.filter(matches);
      capacity = limit;
      if (active.length > capacity) {
        // Requeue rather than silently losing a verified visual receipt on resize.
        pending = [...active.slice(capacity), ...pending].slice(0, MAX_PENDING);
        active = active.slice(0, capacity);
      }
      advance(time);
      publish();
      schedule();
    },
    attachRoom(roomName: string) {
      rooms.set(roomName, (rooms.get(roomName) ?? 0) + 1);
      return () => {
        const remaining = (rooms.get(roomName) ?? 1) - 1;
        if (remaining > 0) {
          rooms.set(roomName, remaining);
          return;
        }
        rooms.delete(roomName);
        active = active.filter(slot => slot.roomName !== roomName);
        pending = pending.filter(slot => slot.roomName !== roomName);
        advance(now());
        publish();
        schedule();
      };
    },
    offer(gift: BannerGift) {
      if (stopped || !matches(gift) || !rooms.has(gift.roomName) ||
          !gift.transactionId || !gift.senderId || !gift.giftId ||
          !Number.isSafeInteger(gift.quantity) || gift.quantity <= 0 ||
          seen.has(gift.transactionId)) return;
      seen.add(gift.transactionId);
      if (seen.size > MAX_SEEN) {
        const oldest = seen.values().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      const time = now();
      advance(time);
      const comboKey = JSON.stringify([
        gift.roomName, gift.senderId, gift.giftId,
        gift.recipientId ?? '', gift.recipientType ?? '',
      ]);
      const activeIndex = active.findIndex(slot =>
        slot.comboKey === comboKey && time - slot.lastAt <= DISPLAY_MS &&
        time < slot.startedAt + MAX_VISIBLE_MS);
      if (activeIndex >= 0) {
        active = active.map((slot, index) => index === activeIndex ? {
          ...slot, quantity: slot.quantity + gift.quantity, lastAt: time,
          visualReadyCallbacks: gift.onVisualReady
            ? [...(slot.visualReadyCallbacks ?? []), gift.onVisualReady]
            : slot.visualReadyCallbacks,
          expiresAt: Math.min(time + DISPLAY_MS, slot.startedAt + MAX_VISIBLE_MS),
        } : slot);
      } else {
        const pendingIndex = pending.findIndex(slot =>
          slot.comboKey === comboKey && time - slot.lastAt <= DISPLAY_MS);
        if (pendingIndex >= 0) {
          pending = pending.map((slot, index) => index === pendingIndex ? {
            ...slot, quantity: slot.quantity + gift.quantity, lastAt: time,
            visualReadyCallbacks: gift.onVisualReady
              ? [...(slot.visualReadyCallbacks ?? []), gift.onVisualReady]
              : slot.visualReadyCallbacks,
          } : slot);
        } else if (pending.length < MAX_PENDING) {
          pending.push({
            ...gift, key: gift.transactionId, comboKey, lastAt: time,
            startedAt: 0, expiresAt: 0,
            visualReadyCallbacks: gift.onVisualReady ? [gift.onVisualReady] : undefined,
          });
        } else {
          // Presentation-only overflow: existing ledger, chat and payment are untouched.
          console.warn('[GiftBannerPool] Visual queue full');
        }
      }
      advance(time);
      publish();
      schedule();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => active,
    resume() { stopped = false; advance(now()); publish(); schedule(); },
    stop() {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}
