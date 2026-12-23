import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import { loadRemoteGiftCatalog, type RemoteGift } from './RemoteGiftCatalogEngine';
import { createGiftBannerPool, type BannerSlot } from './LivexaGiftBannerPool';

type Pool = ReturnType<typeof createGiftBannerPool>;
const Context = createContext<Pool | null>(null);
const EMPTY: BannerSlot[] = [];
const emptySubscribe = () => () => {};
const emptySnapshot = () => EMPTY;

export function LivexaGiftBannerProvider({ scope, children }: {
  scope: string; children: React.ReactNode;
}) {
  const pool = useMemo(() => createGiftBannerPool(), [scope]);
  useEffect(() => {
    pool.resume();
    return () => pool.stop();
  }, [pool]);
  return <Context.Provider value={pool}>{children}</Context.Provider>;
}
export function useLivexaGiftBannerPool() { return useContext(Context); }

function GiftBannerRow({ slot, remote }: { slot: BannerSlot; remote?: RemoteGift }) {
  const item = GIFT_PRESENTATION_CATALOG.find(gift => gift.id === slot.giftId);
  const name = slot.displayName?.trim() || slot.username?.trim() || 'Live User';
  const giftName = item?.name || remote?.display_name || slot.giftName;
  const rarity = item?.rarity || remote?.rarity;
  const rose = slot.giftId === 'rose';
  const premium = rarity === 'Epic' || rarity === 'Legendary';
  const source = item?.assetImageSource ? getGiftThumbnailSource(item.assetImageSource) :
    remote?.thumbnailUri ? { uri: remote.thumbnailUri } : null;
  // For Rose, readiness follows the actual visible thumbnail (or its fallback).
  // Other gifts retain their original renderer readiness path.
  const [imageStatus, setImageStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const showImage = Boolean(source) && imageStatus !== 'failed';
  useEffect(() => {
    if (!rose || (showImage && imageStatus !== 'loaded') ||
        !slot.visualReadyCallbacks?.length) return;
    const frame = requestAnimationFrame(() => {
      slot.visualReadyCallbacks?.forEach(callback => callback());
    });
    return () => cancelAnimationFrame(frame);
  }, [rose, showImage, imageStatus, slot.visualReadyCallbacks]);
  return (
    <View style={styles.row}
      accessible accessibilityLabel={name + ' sent ' + giftName + ' ×' + slot.quantity +
        (slot.recipientName ? ' to ' + slot.recipientName : '')}>
      {slot.avatarUrl ? <Image source={{ uri: slot.avatarUrl }} style={styles.avatar} /> :
        <View style={[styles.avatar, styles.initialWrap]}>
          <Text style={styles.initial}>{name.charAt(0).toUpperCase()}</Text>
        </View>}
      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.name}>{name}</Text>
        {slot.recipientName ? <Text numberOfLines={1} style={styles.description}>
          {'→ ' + slot.recipientName}
        </Text> : null}
      </View>
      {showImage ? <ExpoImage source={source} style={[styles.thumbnail, rose && styles.roseThumbnail]}
        contentFit="contain" autoplay={false} cachePolicy="memory-disk"
        onLoad={() => setImageStatus('loaded')} onError={() => setImageStatus('failed')} /> :
        <Text style={[styles.fallback, rose && styles.roseFallback]}>{item?.icon || (rose ? '🌹' : '🎁')}</Text>}
      <Text numberOfLines={1} style={[styles.count, premium && styles.premiumCount]}>×{slot.quantity}</Text>
    </View>
  );
}

export function LivexaGiftBannerHost({ mode, layer = 56, pkRecipientId }: {
  mode: 'soloHost' | 'soloViewer' | 'multiGuest' | 'paired';
  layer?: number;
  pkRecipientId?: string | null;
}) {
  const pool = useLivexaGiftBannerPool();
  const allSlots = useSyncExternalStore(pool?.subscribe ?? emptySubscribe,
    pool?.getSnapshot ?? emptySnapshot, pool?.getSnapshot ?? emptySnapshot);
  // CLIVE05: PK banners belong only to the current LIVE recipient.
  // Undefined preserves existing non-PK behaviour; null fails closed.
  const slots = useMemo(() => {
    if (pkRecipientId === undefined) return allSlots;
    if (!pkRecipientId) return EMPTY;
    return allSlots.filter(slot => slot.recipientId === pkRecipientId);
  }, [allSlots, pkRecipientId]);
  const { width, height } = useWindowDimensions();
  const [remote, setRemote] = useState<RemoteGift[]>([]);
  const fetchedAt = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const needsRemote = slots.some(slot =>
    !GIFT_PRESENTATION_CATALOG.some(gift => gift.id === slot.giftId));
  // One bounded catalog lookup for remote thumbnails, never one RPC per gift.
  useEffect(() => {
    if (!needsRemote || busy.current || Date.now() - fetchedAt.current < 60000) return;
    busy.current = true;
    fetchedAt.current = Date.now();
    void loadRemoteGiftCatalog().then(items => {
      if (mounted.current) setRemote(items);
    }).catch(() => {}).finally(() => { busy.current = false; });
  }, [needsRemote, slots]);

  if (!slots.length) return null;
  const railHeight = slots.length * 41 - 3;
  const maxTop = Math.max(120, height - 120 - railHeight);
  const top = mode === 'multiGuest' ? Math.min(width * 1.40 - 42, maxTop) :
    mode === 'paired' ? Math.min(146 + (width - 18) * 0.94 + 40, maxTop) : undefined;
  const bottom = mode === 'soloHost' ? 350 : 275;
  return (
    <View pointerEvents="none" style={[styles.rail, { zIndex: layer }, top === undefined ?
      { bottom: Math.min(bottom, Math.max(120, height - 185 - railHeight)) } : { top }]}>
      {slots.map(slot => <GiftBannerRow key={slot.key} slot={slot}
        remote={remote.find(gift => gift.gift_id === slot.giftId)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', left: 8, zIndex: 56, gap: 3 },
  row: {
    alignSelf: 'flex-start', maxWidth: 218, minHeight: 38,
    backgroundColor: 'transparent',
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2,
  },
  avatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#29353B' },
  initialWrap: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#F3F8F6', fontWeight: '700', fontSize: 11 },
  details: { flexShrink: 1, minWidth: 0, maxWidth: 112, marginLeft: 6 },
  name: { color: '#FFFFFF', fontSize: 14, fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  description: { color: '#FFFFFF', fontSize: 10,
    textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  thumbnail: { width: 29, height: 29, marginLeft: 4 },
  roseThumbnail: { width: 36, height: 36 },
  fallback: { width: 29, fontSize: 21, textAlign: 'center', marginLeft: 4 },
  roseFallback: { width: 36, fontSize: 28 },
  count: { color: '#EAC46D', fontSize: 15, fontWeight: '800', marginLeft: 3, maxWidth: 53,
    textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  premiumCount: { color: '#FFE09B' },
});
