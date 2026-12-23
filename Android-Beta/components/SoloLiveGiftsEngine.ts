import { supabase } from '../supabaseClient';
import { waitForLiveRealtimeAccess } from './LivexaLiveRealtimeAccess';

// SOLO_LIVE_VERIFIED_GIFTS_V1

export type SoloVerifiedGift = {
  transactionId: string;
  giftId: string;
  quantity: number;
  roomName: string;
  recipientId?: string;
  recipientType?: 'host' | 'guest';
};

// The DEV sender reuses the already-subscribed receiver's room channel.
// No extra subscribe/remove cycle on every button press.
const devPreviewSenders = new Map<string, Set<(giftId: string) => Promise<void>>>();

export async function sendLiveGiftDevPreview(roomName: string, giftId: string): Promise<void> {
  if (!__DEV__) throw new Error('DEV preview disabled');
  const senders = devPreviewSenders.get(roomName);
  const send = senders?.values().next().value;
  if (!send) throw new Error('Gift receiver not connected to this LIVE room');
  await send(giftId);
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// LIVEKIT_VERIFIED_GIFT_SIGNAL_V1
const liveKitGiftListeners = new Map<string, Set<(id: string) => void>>();

export function notifyLiveKitVerifiedGift(roomName: string, transactionId: string) {
  if (!UUID_PATTERN.test(transactionId)) return;
  liveKitGiftListeners.get(roomName)?.forEach(listener => listener(transactionId));
}

function subscribeLiveKitGift(roomName: string, listener: (id: string) => void) {
  const listeners = liveKitGiftListeners.get(roomName) ?? new Set();
  listeners.add(listener);
  liveKitGiftListeners.set(roomName, listeners);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) liveKitGiftListeners.delete(roomName);
  };
}
export function createSoloLiveGiftsChannel(
  roomName: string,
  onVerifiedGift: (gift: SoloVerifiedGift) => void,
  roomMode: 'solo' | 'multiGuest' = 'solo',
  onDevPreview?: (eventId: string, giftId: string) => void,
  canAcceptPaidGift: () => boolean = () => true
) {
  if (!/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName)) {
    throw new Error('Invalid LIVE room name');
  }

  console.log('[GiftChannelCreated]', {
    roomName,
    roomMode,
  });

  let connected = false;
  let closed = false;
  let accessRetry: ReturnType<typeof setTimeout> | null = null;


  const verifiedPaid = new Set<string>();
  const seenDev = new Set<string>();
  // DEV-only delivery reliability: receivers acknowledge one immutable event ID.
  // Re-broadcasts are deduplicated before the renderer queue.
  const devClientId = `client-${Math.random().toString(36).slice(2, 12)}`;
  const pendingPreviewAcks = new Map<string, Set<string>>();
  // Paid delivery acknowledgements, keyed by existing transaction ID.
  const pendingPaidAcks = new Map<string, Set<string>>();

  const channel = supabase.channel(
    `solo-live-gifts:${roomName}`,
    { config: { private: true, broadcast: { self: true }, presence: { key: devClientId } } }
  );

  // LIVEXA_GSYNC09_ORDERED_DELIVERY_V1

  let sequenceCursor: number | null = null;

  // LIVEXA_GSYNC09_CONNECTION_GENERATION_V1
  let connectionGeneration = 0;
  let recoveryActive = false;
  let recoveryRequested = false;

  let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
  let recoveryPoll: ReturnType<typeof setInterval> | null = null;

  const acknowledgePaidGift = (transactionId: string) => {
    if (closed || !connected) return;

    void channel.send({
      type: 'broadcast',
      event: 'paid-gift-ack',
      payload: {
        transactionId,
        clientId: devClientId,
      },
    }).catch(error =>
      console.warn('[GiftPaidSync] ACK failed:', error)
    );
  };

  const readSequence = (value: unknown): number => {
    const n = typeof value === 'string' &&
      /^[0-9]+$/.test(value)
        ? Number(value)
        : value;

    if (
      typeof n !== 'number' ||
      !Number.isSafeInteger(n) ||
      n < 0
    ) {
      throw new Error('Invalid server gift sequence');
    }

    return n;
  };

  const requestSequencePage = async (
    after: number | null
  ) => {
    const { data, error } = await supabase.rpc(
      'livexa_get_gift_sequence_page',
      {
        p_room_name: roomName,
        p_mode: roomMode,
        p_after_sequence: after,
        p_limit: 20,
      }
    );

    if (error) throw error;

    if (
      !data ||
      !Array.isArray(data.events) ||
      typeof data.has_more !== 'boolean'
    ) {
      throw new Error('Invalid gift recovery response');
    }

    return data;
  };

  const recoverOrderedGifts = async () => {
    if (closed || !connected) return;

    if (recoveryActive) {
      recoveryRequested = true;
      return;
    }

    recoveryActive = true;
    recoveryRequested = false;

    const recoveryGeneration = connectionGeneration;

    const isCurrentRecovery = () =>
      !closed &&
      connected &&
      recoveryGeneration === connectionGeneration;

    try {
      if (sequenceCursor === null) {
        const initial = await requestSequencePage(null);

        if (!isCurrentRecovery()) return;

        sequenceCursor = readSequence(
          initial.next_sequence
        );

        console.log('[GiftOrder] Cursor initialized:', {
          roomName,
          sequenceCursor,
        });
      }

      // Bound each recovery cycle to five pages.
      // Further pages continue in another cycle.
      for (let page = 0; page < 5; page++) {
        if (!isCurrentRecovery()) return;
        if (!canAcceptPaidGift()) return;

        const response = await requestSequencePage(
          sequenceCursor
        );

        if (!isCurrentRecovery()) return;

        for (const event of response.events) {
          if (!isCurrentRecovery()) return;

          const sequence = readSequence(
            event.sequence_no
          );

          if (sequence <= sequenceCursor) continue;

          if (sequence !== sequenceCursor + 1) {
            throw new Error(
              'Gift sequence gap; recovery required'
            );
          }

          if (event.state === 'skip') {
            sequenceCursor = sequence;
            continue;
          }

          const transactionId = event.transaction_id;

          if (
            event.state !== 'verified' ||
            typeof transactionId !== 'string' ||
            !UUID_PATTERN.test(transactionId) ||
            event.room_name !== roomName ||
            typeof event.gift_id !== 'string' ||
            !Number.isInteger(event.quantity) ||
            event.quantity < 1 ||
            event.quantity > 100
          ) {
            throw new Error(
              'Invalid ordered gift event'
            );
          }

          if (!verifiedPaid.has(transactionId)) {
            if (!canAcceptPaidGift()) {
              console.log('[GiftBackpressure] Queue full', {
                roomName,
                sequenceCursor,
              });
              return;
            }

            onVerifiedGift({
              transactionId,
              giftId: event.gift_id,
              quantity: event.quantity,
              roomName,
              ...(roomMode === 'multiGuest' ? {
                recipientId: event.recipient_id,
                recipientType: event.recipient_type,
              } : {}),
            });

            verifiedPaid.add(transactionId);

            console.log('[GiftOrder] Delivered:', {
              transactionId,
              sequence,
              roomName,
            });
          }

          sequenceCursor = sequence;
          acknowledgePaidGift(transactionId);
        }

        const next = readSequence(
          response.next_sequence
        );

        if (next !== sequenceCursor) {
          throw new Error(
            'Gift recovery cursor mismatch'
          );
        }

        if (!response.has_more) break;

        if (!response.events.length) {
          throw new Error(
            'Gift recovery page made no progress'
          );
        }

        if (page === 4) {
          recoveryRequested = true;
        }
      }
    } catch (error) {
      if (!closed) {
        console.warn('[GiftOrder] Recovery failed:', error);
      }
    } finally {
      recoveryActive = false;

      if (
        !closed &&
        connected &&
        recoveryRequested
      ) {
        scheduleRecovery();
      }
    }
  };

  const scheduleRecovery = () => {
    if (closed || !connected) return;
    if (!canAcceptPaidGift()) return;

    if (recoveryActive) {
      recoveryRequested = true;
      return;
    }

    if (recoveryTimer !== null) return;

    recoveryTimer = setTimeout(() => {
      recoveryTimer = null;
      void recoverOrderedGifts();
    }, 50);
  };

  const handleGiftTransaction = (id: unknown) => {
    if (
      closed ||
      typeof id !== 'string' ||
      !UUID_PATTERN.test(id)
    ) return;

    if (verifiedPaid.has(id)) {
      acknowledgePaidGift(id);
      return;
    }

    scheduleRecovery();
  };

  channel.on(
    'broadcast',
    { event: 'paid-gift' },
    ({ payload }) => {
      void handleGiftTransaction(payload?.transactionId);
    }
  );

  // DEV messages are transport-only. Payment verification remains exclusively
  // in handleGiftTransaction and this channel cannot affect coins or PK.
  if (__DEV__ && onDevPreview) {
    channel.on('broadcast', { event: 'dev-gift-preview' }, ({ payload }) => {
      const id = payload?.eventId;
      const giftId = payload?.giftId;
      if (closed || typeof id !== 'string' ||
          !/^dev-[a-zA-Z0-9-]{8,85}$/.test(id) ||
          typeof giftId !== 'string') return;
      // Always ACK duplicates: an ACK may have been lost, but never queue twice.
      void channel.send({ type: 'broadcast', event: 'dev-gift-ack',
        payload: { eventId: id, clientId: devClientId }
      }).catch(error => console.warn('[GiftDevSync] ACK error:', error));
      if (seenDev.has(id)) return;
      seenDev.add(id);
      if (seenDev.size > 200) seenDev.clear();
      console.log('[GiftDevReceiver] Queued:', { roomName, giftId, eventId: id });
      onDevPreview(id, giftId);
    });
    channel.on('broadcast', { event: 'dev-gift-ack' }, ({ payload }) => {
      const waiters = pendingPreviewAcks.get(payload?.eventId);
      if (waiters && typeof payload?.clientId === 'string') {
        waiters.add(payload.clientId);
      }
    });
  }

  const sendDevPreview = async (giftId: string) => {
    if (!__DEV__ || closed || !connected) {
      throw new Error('Gift receiver is not subscribed to this LIVE room');
    }
    const eventId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    // Presence is advisory; consumers in a brief reconnect might not appear yet.
    // Only take the currently known audience snapshot. Never stall or predecode GIFs.
    const state = channel.presenceState();
    const expected = new Set(Object.keys(state));
    expected.add(devClientId);
    const acked = new Set<string>();
    pendingPreviewAcks.set(eventId, acked);
    const publish = () => channel.send({
      type: 'broadcast', event: 'dev-gift-preview', payload: { eventId, giftId },
    });
    try {
      // A bounded resend window repairs lost DEV broadcasts without introducing
      // duplicate animation or allocating another GIF on the Host.
      for (let attempt = 0; attempt < 6 && !closed; attempt++) {
        const result = await publish();
        if (result !== 'ok') console.warn('[GiftDevSync] Send result:', result);
        if (result === 'ok') console.log('[GiftDevPreview] Broadcast sent:', { roomName, giftId, eventId, attempt });
        await new Promise(resolve => setTimeout(resolve, 350));
        if ([...expected].every(id => acked.has(id))) break;
      }
      if (!acked.has(devClientId)) throw new Error('Local gift receiver did not acknowledge');
      const missing = [...expected].filter(id => !acked.has(id));
      if (missing.length) console.warn('[GiftDevSync] Missing receiver ACKs:', missing.length);
    } finally {
      pendingPreviewAcks.delete(eventId);
    }
  };
  if (__DEV__) {
    const entries = devPreviewSenders.get(roomName) ?? new Set();
    entries.add(sendDevPreview);
    devPreviewSenders.set(roomName, entries);
  }

  // PAID_GIFT_ACK_LISTENER_V1
  channel.on('broadcast', { event: 'paid-gift-ack' }, ({ payload }) => {
    const transactionId = payload?.transactionId;
    const clientId = payload?.clientId;
    if (closed || typeof transactionId !== 'string' ||
        !UUID_PATTERN.test(transactionId) ||
        typeof clientId !== 'string') return;

    pendingPaidAcks.get(transactionId)?.add(clientId);
  });


  const unsubscribeLiveKit = subscribeLiveKitGift(roomName, id => {
    void handleGiftTransaction(id);
  });

  // LIVEXA_GSYNC09_INITIAL_CURSOR_V1
  // CLIVE04: permission may arrive after a verified side switch or JWT refresh.
  // Never subscribe twice, and never retry into a different account.
  let accessOwner: string | null = null;
  let subscriptionStarted = false;
  const retryAccess = () => {
    if (closed || subscriptionStarted || accessRetry !== null) return;
    accessRetry = setTimeout(() => {
      accessRetry = null;
      void authorizeAndSubscribe();
    }, 5000);
  };
  async function authorizeAndSubscribe() {
    if (closed || subscriptionStarted) return;
    try {
      const { data: initial, error: initialError } = await supabase.auth.getSession();
      if (closed) return;
      if (initialError) throw initialError;
      const session = initial.session;
      if (!session) return;
      if (accessOwner !== null && session.user.id !== accessOwner) return;
      accessOwner = session.user.id;
      const token = session.access_token;
      const allowed = await waitForLiveRealtimeAccess(roomName, () => closed);
      if (closed) return;
      if (!allowed) {
        console.warn('[GiftChannelAccess] Authorization pending; retrying:', roomName);
        retryAccess();
        return;
      }
      const { data: authorized, error: authorizedError } = await supabase.auth.getSession();
      if (closed) return;
      if (authorizedError) throw authorizedError;
      if (!authorized.session || authorized.session.user.id !== accessOwner) return;
      if (authorized.session.access_token !== token) { retryAccess(); return; }

      // Capture the authorized server baseline before
      // opening the realtime subscription.
      for (let attempt = 0; attempt < 3; attempt++) {
        if (closed) return;

        try {
          const initial = await requestSequencePage(null);

          if (closed) return;

          sequenceCursor = readSequence(
            initial.next_sequence
          );

          console.log('[GiftOrder] Pre-subscription cursor:', {
            roomName,
            sequenceCursor,
          });

          break;
        } catch (error) {
          if (closed) return;

          console.warn('[GiftOrder] Initial cursor failed:', {
            roomName,
            attempt: attempt + 1,
            error,
          });

          if (attempt < 2) {
            await new Promise<void>(resolve =>
              setTimeout(resolve, 300 * (attempt + 1))
            );
          }
        }
      }

      if (closed) return;

      const { data: latest, error: latestError } = await supabase.auth.getSession();
      if (closed) return;
      if (latestError) throw latestError;
      if (!latest.session || latest.session.user.id !== accessOwner) { sequenceCursor = null; return; }
      if (latest.session.access_token !== token || sequenceCursor === null) {
        sequenceCursor = null;
        retryAccess();
        return;
      }
      subscriptionStarted = true;
      channel.subscribe(status => {
        if (status === 'SUBSCRIBED' && !closed) {
          void channel.track({ online: true }).catch(error =>
            console.warn('[GiftDevSync] Presence track failed:', error)
          );
        }

        const wasConnected = connected;

        connected = !closed && status === 'SUBSCRIBED';

        if (wasConnected !== connected) {
          connectionGeneration += 1;

          console.log('[GiftReconnect]', {
            roomName,
            connected,
            connectionGeneration,
            sequenceCursor,
          });
        }

        if (connected) {
          scheduleRecovery();

          if (recoveryPoll === null) {
            recoveryPoll = setInterval(() => {
              if (!closed && connected) {
                scheduleRecovery();
              }
            }, 5000);
          }
        } else {
          if (recoveryPoll !== null) {
            clearInterval(recoveryPoll);
            recoveryPoll = null;
          }

          if (recoveryTimer !== null) {
            clearTimeout(recoveryTimer);
            recoveryTimer = null;
          }
        }

        console.log('[GiftChannelStatus]', {
          roomName,
          roomMode,
          status,
          connected,
        });
      });
    } catch (error) {
      if (!closed) {
        console.warn('[LiveGiftAccess]', error);
        if (!subscriptionStarted) { sequenceCursor = null; retryAccess(); }
      }
    }
  }
  void authorizeAndSubscribe();

  return {
    // CLIVE02: paid sending is permitted only after the real subscription
    // and an authorized ordered-delivery baseline exist.
    isReadyFor(expectedRoom: string, expectedMode: 'solo' | 'multiGuest') {
      return !closed && connected && sequenceCursor !== null &&
        roomName === expectedRoom && roomMode === expectedMode;
    },
    requestPaidRecovery() {
      scheduleRecovery();
    },

    async sendPaidGift(transactionId: string) {
      if (closed || !connected) {
        throw new Error('LIVE gift channel is not connected');
      }
      if (!UUID_PATTERN.test(transactionId)) {
        throw new Error('Invalid gift transaction ID');
      }

      // PAID_GIFT_NONBLOCKING_ACK_REPAIR_V2
      // The payment has ALREADY completed. This transports its verified ID only.
      // The DEV protocol, payment RPC, PK scoring and receiver verification stay
      // untouched. Do not block the sender animation on a 5+ second ACK loop.
      if (pendingPaidAcks.has(transactionId)) return;

      const expected = new Set(Object.keys(channel.presenceState()));
      expected.add(devClientId);
      const acked = new Set<string>();
      pendingPaidAcks.set(transactionId, acked);

      const packet = {
        type: 'broadcast' as const,
        event: 'paid-gift',
        payload: { transactionId },
      };

      try {
        const result = await channel.send(packet);
        if (result !== 'ok') {
          throw new Error('Paid gift broadcast failed');
        }
      } catch (error) {
        pendingPaidAcks.delete(transactionId);
        throw error;
      }

      // Sender playback still passes through the SAME server-verification
      // handler as all other devices; this never sends an unverified gift.
      notifyLiveKitVerifiedGift(roomName, transactionId);

      // Repair missing delivery in the background. Keep the transaction ID
      // immutable: retries must NEVER call the payment/PK-scoring functions.
      void (async () => {
        try {
          for (let attempt = 2; attempt <= 24 && !closed; attempt++) {
            await new Promise<void>(resolve => setTimeout(resolve, 350));
            if (closed) break;

            // Presence may become available after the first packet. The
            // receiver callback verifies the paid transaction before ACK.
            for (const id of Object.keys(channel.presenceState())) {
              expected.add(id);
            }
            if (attempt >= 4 && expected.size > 0 &&
                [...expected].every(id => acked.has(id))) {
              break;
            }

            if (!connected) continue;
            try {
              const status = await channel.send(packet);
              if (status !== 'ok') {
                console.warn('[GiftPaidSync] Background retry result:', status);
              }
            } catch (error) {
              console.warn('[GiftPaidSync] Background retry failed:', error);
            }
          }

          if (!closed) {
            const missing = [...expected].filter(id => !acked.has(id));
            if (missing.length) {
              console.warn('[GiftPaidSync] Verified ACK missing:', {
                transactionId,
                receivers: missing.length,
              });
            }
          }
        } finally {
          // Never let an older task erase the ACKs for a newer send.
          if (pendingPaidAcks.get(transactionId) === acked) {
            pendingPaidAcks.delete(transactionId);
          }
        }
      })();
    },

    close() {
      closed = true;
      if (accessRetry !== null) { clearTimeout(accessRetry); accessRetry = null; }
      connected = false;
      unsubscribeLiveKit();
      if (recoveryTimer !== null) {
        clearTimeout(recoveryTimer);
        recoveryTimer = null;
      }

      if (recoveryPoll !== null) {
        clearInterval(recoveryPoll);
        recoveryPoll = null;
      }

      recoveryRequested = false;
      sequenceCursor = null;
      verifiedPaid.clear();
      seenDev.clear();
      pendingPreviewAcks.clear();
      pendingPaidAcks.clear();
      const entries = devPreviewSenders.get(roomName);
      entries?.delete(sendDevPreview);
      if (entries?.size === 0) devPreviewSenders.delete(roomName);
      return supabase.removeChannel(channel);
    },
  };
}

