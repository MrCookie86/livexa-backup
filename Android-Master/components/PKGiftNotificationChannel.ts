import { supabase } from '../supabaseClient';

export function createPKGiftNotificationChannel(
  roomName: string,
  onTransaction: (transactionId: string) => void
) {
  if (!/^live-social-[a-zA-Z0-9-]{3,110}$/.test(roomName)) {
    throw new Error('Invalid PK room name');
  }

  let connected = false;

  const channel = supabase.channel(
    `pk-gift-notifications:${roomName}`,
    { config: { private: true, broadcast: { self: true } } }
  );

  channel.on(
    'broadcast',
    { event: 'verified-pk-gift' },
    ({ payload }) => {
      const id = payload?.transactionId;

      if (
        typeof id !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(id)
      ) return;

      onTransaction(id);
    }
  );

  channel.subscribe(status => {
    connected = status === 'SUBSCRIBED';
  });

  return {
    async send(transactionId: string) {
      // Allow the private channel a short time to subscribe.
      for (let attempt = 0; attempt < 20 && !connected; attempt++) {
        await new Promise<void>(resolve => setTimeout(resolve, 250));
      }

      if (!connected) {
        throw new Error('PK notification channel unavailable');
      }

      const result = await channel.send({
        type: 'broadcast',
        event: 'verified-pk-gift',
        payload: { transactionId },
      });

      if (result !== 'ok') {
        throw new Error('PK gift notification failed');
      }
    },

    async close() {
      await supabase.removeChannel(channel);
    },
  };
}
