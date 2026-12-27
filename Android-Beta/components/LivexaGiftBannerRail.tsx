import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import { loadRemoteGiftCatalog, type RemoteGift } from './RemoteGiftCatalogEngine';
import { createGiftBannerPool, type BannerSlot } from './LivexaGiftBannerPool';
import { createGiftGeometry, GiftGeometryContext, LivexaGiftBoundaryView, useGiftGeometry } from './LivexaGiftBannerGeometry';
import { calculateGiftLane, GIFT_ROW_HEIGHT, GIFT_ROW_GAP, type GiftMode } from './LivexaGiftBannerLayout';
import { LivexaGiftBannerAnimation } from './LivexaGiftBannerAnimation';

type Pool = ReturnType<typeof createGiftBannerPool>;
const Context = createContext<Pool | null>(null);
const EMPTY: BannerSlot[] = [];
const emptySubscribe = () => () => {};
const emptySnapshot = () => EMPTY;

export function LivexaGiftBannerProvider({ scope, children }: {
  scope: string; children: React.ReactNode;
}) {
  const pool = useMemo(() => createGiftBannerPool(), [scope]);
  const geometry = useMemo(() => createGiftGeometry(), [scope]);
  useEffect(() => {
    pool.resume();
    return () => pool.stop();
  }, [pool]);
  return <Context.Provider value={pool}>
    <GiftGeometryContext.Provider value={geometry}>{children}</GiftGeometryContext.Provider>
  </Context.Provider>;
}
export function useLivexaGiftBannerPool() { return useContext(Context); }

function GiftBannerRow({ slot, remote, width }: { slot: BannerSlot; remote?: RemoteGift; width: number }) {
  const item = GIFT_PRESENTATION_CATALOG.find(gift => gift.id === slot.giftId);
  const name = slot.displayName?.trim() || slot.username?.trim() || 'Live User';
  const giftName = item?.name || remote?.display_name || slot.giftName;
  const source = item?.assetImageSource ? getGiftThumbnailSource(item.assetImageSource) :
    remote?.thumbnailUri ? { uri: remote.thumbnailUri } : null;
  const [imageStatus, setImageStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const [animatedReady, setAnimatedReady] = useState(false);
  const showImage = Boolean(source) && imageStatus !== 'failed';
  const acknowledged = useRef(new Set<() => void>());
  // Keep existing paid Rose visual-ready acknowledgement: only after a real,
  // visible thumbnail, icon fallback or animation has loaded.
  useEffect(() => {
    if (slot.giftId !== 'rose' || (!animatedReady && showImage && imageStatus !== 'loaded') ||
        !slot.visualReadyCallbacks?.length) return;
    const frame = requestAnimationFrame(() => {
      slot.visualReadyCallbacks?.forEach(callback => {
        if (!acknowledged.current.has(callback)) {
          acknowledged.current.add(callback);
          callback();
        }
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [slot.giftId, animatedReady, showImage, imageStatus, slot.visualReadyCallbacks]);
  const description = slot.recipientName ? giftName + ' → ' + slot.recipientName : giftName;
  const quantity = '×' + slot.quantity;
  return (
    <View style={[styles.row, { width }]} accessible
      accessibilityLabel={name + ' sent ' + giftName + ' ×' + slot.quantity +
        (slot.recipientName ? ' to ' + slot.recipientName : '')}>
      {slot.avatarUrl ? <Image source={{ uri: slot.avatarUrl }} style={styles.avatar} /> :
        <View style={[styles.avatar, styles.initialWrap]}>
          <Text style={styles.initial}>{name.charAt(0).toUpperCase()}</Text>
        </View>}
      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.name}>{name}</Text>
        <Text numberOfLines={1} style={styles.description}>{description}</Text>
      </View>
      <LivexaGiftBannerAnimation giftId={slot.giftId}
        remoteThumbnailUri={!item && imageStatus === 'loaded' ? remote?.thumbnailUri : undefined} onVisible={() => setAnimatedReady(true)}
        fallback={showImage ? <ExpoImage source={source} style={styles.thumbnail}
          contentFit="contain" autoplay={false} cachePolicy="memory-disk"
          onLoad={() => setImageStatus('loaded')} onError={() => setImageStatus('failed')} /> :
          <Text style={styles.fallback}>{item?.icon || (slot.giftId === 'rose' ? '🌹' : '🎁')}</Text>} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.count}>{quantity}</Text>
    </View>
  );
}

export function LivexaGiftBannerHost({ mode, layer = 56, pkRecipientId }: {
  mode: GiftMode; layer?: number; pkRecipientId?: string | null;
}) {
  const pool = useLivexaGiftBannerPool();
  const allSlots = useSyncExternalStore(pool?.subscribe ?? emptySubscribe,
    pool?.getSnapshot ?? emptySnapshot, pool?.getSnapshot ?? emptySnapshot);
  const geometry = useGiftGeometry();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);
  const lane = calculateGiftLane({ ...geometry, mode, requireRank: pkRecipientId !== undefined });
  const capacity = foreground ? lane?.capacity ?? 0 : 0;
  useLayoutEffect(() => { pool?.configurePresentation(capacity, pkRecipientId); }, [pool, capacity, pkRecipientId]);
  const slots = allSlots.filter(slot => pkRecipientId === undefined ||
    (!!pkRecipientId && slot.recipientId === pkRecipientId)).slice(0, capacity);
  const [remote, setRemote] = useState<RemoteGift[]>([]);
  const fetchedAt = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const needsRemote = slots.some(slot => !GIFT_PRESENTATION_CATALOG.some(gift => gift.id === slot.giftId));
  useEffect(() => {
    if (!needsRemote || busy.current || Date.now() - fetchedAt.current < 60000) return;
    fetchedAt.current = Date.now(); busy.current = true;
    void loadRemoteGiftCatalog().then(items => {
      if (mounted.current) setRemote(items);
    }).catch(() => {}).finally(() => { busy.current = false; });
  }, [needsRemote, slots]);
  return <LivexaGiftBoundaryView boundary="root" pointerEvents="none"
    style={[StyleSheet.absoluteFill, { zIndex: layer }]}>
    {lane && slots.length > 0 ? (
      <View pointerEvents="none" style={[styles.rail, { left: lane.left, bottom: lane.bottom }]}>
        {[...slots].reverse().map(slot => <GiftBannerRow key={slot.key} slot={slot} width={lane.width}
          remote={remote.find(gift => gift.gift_id === slot.giftId)} />)}
      </View>
    ) : null}
  </LivexaGiftBoundaryView>;
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', gap: GIFT_ROW_GAP },
  row: { height: GIFT_ROW_HEIGHT, borderRadius: 18, paddingHorizontal: 4,
    backgroundColor: 'rgba(9,29,19,0.82)', borderWidth: 1, borderColor: 'rgba(106,232,151,0.32)',
    flexDirection: 'row', alignItems: 'center', gap: 3, overflow: 'hidden' },
  avatar: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#29353B' },
  initialWrap: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#F3F8F6', fontWeight: '700', fontSize: 10 },
  details: { flex: 1, minWidth: 0, justifyContent: 'center' },
  name: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', lineHeight: 13 },
  description: { color: '#E0F2E7', fontSize: 9, lineHeight: 11 },
  thumbnail: { width: 28, height: 28 },
  fallback: { width: 28, fontSize: 19, textAlign: 'center' },
  count: { color: '#7BFF9F', fontSize: 13, fontWeight: '900', minWidth: 19, maxWidth: 41 },
});
