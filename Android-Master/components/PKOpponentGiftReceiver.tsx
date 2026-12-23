import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { supabase } from '../supabaseClient';
import SoloLiveGiftReceiver from './SoloLiveGiftReceiver';
import { useLivexaGiftBannerPool } from './LivexaGiftBannerRail';
import { createSoloLiveGiftsChannel } from './SoloLiveGiftsEngine';
import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';

type CompactGift = {
  transactionId: string;
  giftId: string;
  quantity: number;
};

// The same server-verified paid-gift transport as the full receiver, without
// mounting a cinematic renderer or playing sound on the opposing side.
function VerifiedCompactGiftBadge({
  roomName,
  align,
}: {
  roomName: string;
  align: 'left' | 'right';
}) {
  const [gift, setGift] = useState<CompactGift | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setGift(null);
    const channel = createSoloLiveGiftsChannel(roomName, verified => {
      // This callback runs only after verify_solo_live_gift succeeds.
      const catalogGift = GIFT_PRESENTATION_CATALOG.find(item => item.id === verified.giftId);
      if (!catalogGift) return;
      setGift({
        transactionId: verified.transactionId,
        giftId: verified.giftId,
        quantity: verified.quantity,
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setGift(null), 3800);
    });

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      void channel.close();
    };
  }, [roomName]);

  const item = gift && GIFT_PRESENTATION_CATALOG.find(candidate => candidate.id === gift.giftId);
  if (!gift || !item) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.compactBadge, align === 'left' ? styles.left : styles.right]}
      accessibilityLabel={`${item.name} gift x${gift.quantity}`}
    >
      {item.assetImageSource ? (
        <ExpoImage
          source={item.assetImageSource}
          style={styles.giftImage}
          contentFit="contain"
          autoplay
          cachePolicy="memory-disk"
        />
      ) : (
        <Text style={styles.giftFallback}>{item.icon}</Text>
      )}
      <View style={styles.badgeTextArea}>
        <Text style={styles.giftTitle} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.giftCount}>x{gift.quantity}</Text>
      </View>
    </View>
  );
}

/**
 * During a PK, hosts and viewers are watching two LIVE creators in one video
 * stage. Each creator's paid gifts still belong to their own verified LIVE
 * room. Subscribe to the opponent's *real active* room as well, without
 * cloning a payment, modifying scores, or accepting unverified gift payloads.
 */
export default function PKOpponentGiftReceiver({
  opponentId,
  excludeRoomName,
  display = 'full',
  align = 'right',
}: {
  opponentId: string | null | undefined;
  excludeRoomName: string | null | undefined;
  display?: 'full' | 'badge';
  align?: 'left' | 'right';
}) {
  const bannerPool = useLivexaGiftBannerPool();
  const [opponentRoomName, setOpponentRoomName] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    setOpponentRoomName(null);

    if (!opponentId) return;

    void (async () => {
      const { data, error } = await supabase
        .from('live_rooms')
        .select('room_name, mode')
        .eq('host_id', opponentId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(10);

      if (disposed) return;
      if (error) {
        console.warn('[PKGiftReceiver] Opponent LIVE lookup failed:', error.message);
        return;
      }

      const room = (data ?? []).find(item =>
        item.mode !== 'multiGuest' &&
        item.room_name !== excludeRoomName &&
        typeof item.room_name === 'string' &&
        /^live-social-[a-zA-Z0-9-]{3,110}$/.test(item.room_name)
      );

      setOpponentRoomName(room?.room_name ?? null);
    })().catch(error => {
      if (!disposed) console.warn('[PKGiftReceiver] Opponent LIVE unavailable:', error);
    });

    return () => { disposed = true; };
  }, [opponentId, excludeRoomName]);

  // This is the same verified receiver used in Solo and Multi-Guest.
  // It never makes a payment; its own transaction-ID dedupe stays intact.
  if (!opponentRoomName) return null;
  return display === 'badge'
    ? (bannerPool
      ? <SoloLiveGiftReceiver roomName={opponentRoomName} roomMode="solo" bannerOnly />
      : <VerifiedCompactGiftBadge roomName={opponentRoomName} align={align} />)
    : <SoloLiveGiftReceiver roomName={opponentRoomName} roomMode="solo" />;
}

const styles = StyleSheet.create({
  compactBadge: {
    position: 'absolute',
    bottom: 35,
    width: 145,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(8,8,20,0.84)',
    borderColor: 'rgba(255,214,89,0.65)',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    zIndex: 25,
    elevation: 25,
  },
  left: { left: 7 },
  right: { right: 7 },
  giftImage: { width: 35, height: 35 },
  giftFallback: { color: '#FFD76A', fontSize: 22, width: 35, textAlign: 'center' },
  badgeTextArea: { flex: 1, marginLeft: 5 },
  giftTitle: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  giftCount: { color: '#FFD76A', fontSize: 12, fontWeight: '900' },
});
