import { prepareLocalVap } from './RemoteVapCacheEngine';
import { loadAdminGiftPreview } from './RemoteGiftAdminPreviewEngine';
import { prepareRemoteGiftAudio } from './RemoteGiftAudioCacheEngine';
import { prepareRemoteVap } from './RemoteVapCacheEngine';
import { mapRemoteGift } from './RemoteGiftPresentationMapper';
import { loadRemoteGiftCatalog, type RemoteGift } from './RemoteGiftCatalogEngine';
import { getVapGiftAsset } from './VapGiftAssetRegistry';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, FlatList, StyleSheet, Text, View, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { Asset } from 'expo-asset';
import { getGifterLevelProgress } from '../LiveSocial-GifterRankingEngine';
import CinematicGiftEventRenderer, { type CinematicGiftPresentation } from './CinematicGiftEventRenderer-V7R3';
import { isUniversalCinematicGift } from './UniversalGiftFrame';
import GiftSendEngine, { type GiftSendPayload } from './GiftSendEngine';
import { GIFT_PRESENTATION_CATALOG, GIFT_STUDIO_CATALOG } from './GiftStudioCatalog';
import { sendLiveGiftDevPreview } from './SoloLiveGiftsEngine';
import { supabase } from '../supabaseClient';
import LivexaPKBackpack, { type BackpackPKContext } from './LivexaPKBackpack';

type Props = {
  visible: boolean;
  paidComboScope?: string | null;
  realtimeGiftSend?: boolean;
  backpackPK?: BackpackPKContext | null;
  backpackCreatorId?: string | null;
  backpackOriginRoomName?: string | null;
  boostMode?: boolean;
  boostAvailable?: boolean;
  mistBusy?: boolean;
  timeBusy?: boolean;
  onTimeActivate?: (id:string,uid:string)=>Promise<void>;
  onMistActivate?: (id:string,uid:string)=>Promise<void>;
  gloveBusy?: boolean;
  gloveActive?: boolean;
  onGloveActivate?: (id:string,uid:string)=>Promise<void>;
  onGloveRecover?: (uid:string)=>Promise<string>;
  devPreviewRoomName?: string | null;
  onClose: () => void;
  onRechargePress?: () => void;
  onSendComment?: (text: string) => void;
  gifterLifetimeCoins?: number;
  onGiftSent?: (gift: CinematicGiftPresentation, quantity: number, recipient: 'host' | 'guest') => boolean | void;
  // Optional paid-send gate: animation happens ONLY after payment confirms.
  onAuthorizeGift?: (gift: CinematicGiftPresentation, quantity: number, recipient: 'host' | 'guest') => Promise<void>;
  // MULTIGUEST_LOCKED_GIFT_RECIPIENT_V1
  lockedGuestRecipient?: { userId: string; name: string } | null;
  hostOnlyRecipient?: boolean; // MULTIGUEST_HOST_ONLY_RECIPIENT_V1
  initialGiftId?: string;
  initialQuantity?: number;
  onGalleryTakeoverConfirm?: (
    giftId: string,
    quantity: number
  ) => Promise<boolean>;
  onRendererVisibilityChange?: (visible: boolean, cinematic?: boolean) => void;
};

const { height } = Dimensions.get('window');
const categories = ['Popular', 'Exclusive'] as const;
type VisibleGiftCategory = (typeof categories)[number];

// Display-only mapping. Preserve original gift categories and payment data.
function getGiftStudioDisplayCategory(value: unknown): VisibleGiftCategory {
  const category = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return category === 'popular' || category === 'standard' ? 'Popular' : 'Exclusive';
}

// RTG05: do not resolve/remount thumbnail content on wallet or score updates.
const StudioGiftThumbnail = React.memo(function StudioGiftThumbnail({ gift }: {
  gift: (typeof GIFT_STUDIO_CATALOG)[number];
}) {
  return (
    <View style={styles.giftGlow}>{gift.assetImageSource ? <Image source={gift.remoteAsset ? { uri: gift.remoteAsset.thumbnailUri } : getGiftThumbnailSource(gift.assetImageSource)} style={styles.giftImage} resizeMode="contain" /> : <Text style={styles.giftIcon}>{gift.icon}</Text>}</View>
  );
});

// RTG06: unaffected cards keep stable props; only the selected card has a live send callback.
const StudioGiftCard = React.memo(function StudioGiftCard({
  gift, selected, price, onSelect, onSend, pending, disabled, sendLabel, boostMode, boostAvailable,
}: {
  gift: (typeof GIFT_STUDIO_CATALOG)[number];
  selected: boolean; price: number; onSelect: (id: string) => void;
  onSend?: () => void; pending: boolean; disabled: boolean; sendLabel: string;
  boostMode: boolean; boostAvailable: boolean;
}) {
  return (
                <Pressable onPress={() => onSelect(gift.id)} style={[styles.giftCard, selected && styles.giftCardSelected]}>
                <StudioGiftThumbnail gift={gift} />
                <Text style={styles.giftName} numberOfLines={2}>{gift.id === 'universe-transparent-test-v1' ? 'Universe' : gift.name}</Text>
                {price > 0 && (
  <View style={styles.giftGoldPriceRow}>
    <View style={styles.giftGoldCoinOuter}>
      <View style={styles.giftGoldCoinInner}>
        <Ionicons name="star" size={11} color="#FFFFFF" />
      </View>
    </View>
    <Text style={styles.giftGoldPriceText} numberOfLines={1}>
      {price.toLocaleString('en-US')}
    </Text>
  </View>
)}
                {selected && (
                  <Pressable
                    onPress={(event) => {
                      event.stopPropagation();
                      onSend?.();
                    }}
                    disabled={disabled || pending} style={[styles.selectedGiftSendButton,boostMode&&{backgroundColor:boostAvailable?'#A78139':'#4A4A4A'}]}
                  >
                    <Text style={styles.selectedGiftSendText}>
  {pending ? 'Sending...' : sendLabel}
</Text>
                  </Pressable>
                )}
              </Pressable>
  );
});

export default function SharedLiveGiftStudio({ visible, paidComboScope, realtimeGiftSend=false, onClose, onRechargePress, onSendComment, gifterLifetimeCoins = 0, onGiftSent, onAuthorizeGift, onRendererVisibilityChange, lockedGuestRecipient, hostOnlyRecipient = false, initialGiftId, initialQuantity, onGalleryTakeoverConfirm, devPreviewRoomName, backpackPK, backpackCreatorId, backpackOriginRoomName, boostMode=false, boostAvailable=false, gloveBusy=false, gloveActive=false, onGloveActivate, onGloveRecover, mistBusy, onMistActivate, timeBusy, onTimeActivate }: Props) {
  const [selectedGiftId, setSelectedGiftId] = useState('rose');
  const selectionTimingRef = useRef<{ id: string; at: number } | null>(null);
  const selectGift = React.useCallback((id: string) => {
    if (__DEV__) selectionTimingRef.current = { id, at: Date.now() };
    setSelectedGiftId(id);
  }, []);
  useEffect(() => {
    const timing = selectionTimingRef.current;
    if (__DEV__ && timing?.id === selectedGiftId) {
      console.log('[RTG06] SELECTION_COMMIT_MS', Date.now() - timing.at);
      selectionTimingRef.current = null;
    }
  }, [selectedGiftId]);

  // RTG01: catalog/price display cache only, never wallet or payment authority.
  const [catalogAccount, setCatalogAccount] = useState<string | null>(null);
  const catalogAccountRef = useRef<string | null>(null);
  const [remoteGifts, setRemoteGifts] = useState<RemoteGift[]>([]);
  const [giftCoinPrices, setGiftCoinPrices] = useState<Record<string, number>>({});
  const catalogCache = useRef<{
    account: string; at: number; gifts: RemoteGift[]; prices: Record<string, number>;
  } | null>(null);
  const catalogPending = useRef<{
    account: string; promise: Promise<{ gifts: RemoteGift[]; prices: Record<string, number>; complete: boolean }>;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    let authEvent = false;
    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      authEvent = true;
      if (!alive) return;
      const next = session?.user.id ?? null;
      if (next !== catalogAccountRef.current || !next || event === 'SIGNED_OUT') {
        catalogAccountRef.current = next;
        catalogCache.current = null;
        catalogPending.current = null;
        setRemoteGifts([]);
        setGiftCoinPrices({});
      }
      setCatalogAccount(next);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (alive && !authEvent && !error) {
        catalogAccountRef.current = data.session?.user.id ?? null;
        setCatalogAccount(catalogAccountRef.current);
      }
    }).catch(() => undefined);
    return () => { alive = false; subscription.subscription.unsubscribe(); };
  }, []);

  // The Studio is mounted during LIVE, so warm once before first opening.
  // Reopening within 10s uses the same verified display snapshot.
  useEffect(() => {
    let alive = true;
    const account = catalogAccount;
    if (!account) {
      setRemoteGifts([]);
      setGiftCoinPrices({});
      return;
    }
    const cached = catalogCache.current;
    if (cached?.account === account && Date.now() - cached.at < 10000) {
      setRemoteGifts(cached.gifts);
      setGiftCoinPrices(cached.prices);
      return;
    }
    setRemoteGifts([]);
    setGiftCoinPrices({});
    let pending = catalogPending.current;
    if (pending?.account !== account) {
      const promise = Promise.all([
        loadRemoteGiftCatalog().catch(error => {
          console.warn('[RTG01] Remote catalog unavailable:', String(error));
          return null;
        }),
        supabase.from('gift_catalog').select('gift_id, coin_price')
          .in('gift_id', GIFT_STUDIO_CATALOG.map(gift => gift.id)),
      ]).then(([gifts, result]) => {
        if (result.error) console.warn('[RTG01] Price lookup failed:', result.error.message);
        const prices: Record<string, number> = {};
        for (const item of result.data ?? []) {
          const price = Number(item.coin_price);
          if (Number.isFinite(price) && price > 0) prices[item.gift_id] = price;
        }
        return { gifts: gifts ?? [], prices, complete: gifts !== null && !result.error };
      });
      pending = { account, promise };
      catalogPending.current = pending;
    }
    const task = pending;
    void task.promise.then(({ gifts, prices, complete }) => {
      if (!alive || catalogPending.current !== task) return;
      catalogCache.current = complete ? { account, at: Date.now(), gifts, prices } : null;
      setRemoteGifts(gifts);
      setGiftCoinPrices(prices);
      // Only a bounded number of thumbnails; never bulk-download animated assets.
      for (const gift of gifts.slice(0, 6)) {
        const uri = mapRemoteGift(gift)?.remoteAsset?.thumbnailUri;
        if (uri) void Image.prefetch(uri).catch(() => undefined);
      }
    }).catch(error => {
      if (alive) console.warn('[RTG01] Catalog refresh failed:', String(error));
    }).finally(() => {
      if (alive && catalogPending.current === task) catalogPending.current = null;
    });
    return () => { alive = false; };
  }, [catalogAccount, visible]);

  const remoteGiftPrices = useMemo(() => {
    const prices: Record<string, number> = {};
    for (const gift of remoteGifts) prices[gift.gift_id] = gift.coin_price;
    return prices;
  }, [remoteGifts]);
  const mergedGiftCatalog = useMemo(() => {
    const merged = [...GIFT_STUDIO_CATALOG];
    const known = new Set(merged.map(gift => gift.id));
    for (const remoteGift of remoteGifts) {
      if (known.has(remoteGift.gift_id)) continue;
      const gift = mapRemoteGift(remoteGift);
      if (gift) { merged.push(gift); known.add(gift.id); }
    }
    return merged;
  }, [remoteGifts]);

  // Real wallet balance; never show an invented zero during loading/errors.
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletRefreshKey, setWalletRefreshKey] = useState(0);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setWalletBalance(null);
    const loadWalletBalance = async () => {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user?.id) return;
        const { data, error } = await supabase
          .from('gift_wallets')
          .select('coin_balance')
          .eq('user_id', auth.user.id)
          .maybeSingle();
        if (error) throw error;
        const value = data?.coin_balance;
        const parsed = value == null ? NaN : Number(value);
        if (active && Number.isFinite(parsed) && parsed >= 0) {
          setWalletBalance(parsed);
        }
      } catch (error) {
        console.warn('[GiftStudio] Balance unavailable:', error);
      }
    };
    void loadWalletBalance();
    return () => { active = false; };
  }, [visible, walletRefreshKey, catalogAccount]);


  useEffect(() => {
    if (!visible || !selectedGiftId) return;

    const gift = mergedGiftCatalog.find(
      item => item.id === selectedGiftId
    );

    // REMOTE_THUMBNAIL_PRELOAD_V1
    const assetImageSource = gift?.assetImageSource;
    if (!gift || !assetImageSource) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;

    if (gift.remoteAsset) {
      // REMOTE_AUDIO_PRELOAD_V1
      if (gift.remoteAsset.audioUri) {
        void prepareRemoteGiftAudio(
          gift.id,
          gift.remoteAsset.version,
          gift.remoteAsset.audioUri
        ).catch(error => {
          console.warn('[RemoteAudioPreload] Failed:', error);
        });
      }

      // REMOTE_VAP_PRELOAD_V1
      void prepareRemoteVap(
        gift.id,
        gift.remoteAsset.version,
        gift.remoteAsset.animationUri
      ).catch(error => {
        console.warn('[RemoteVAPPreload] Failed:', error);
      });

      void ExpoImage.prefetch(
        gift.remoteAsset.thumbnailUri,
        'memory-disk'
      ).catch(error => {
        console.warn('[RemoteThumbnailPreload] Failed:', error);
      });

      return;
    }

    (async () => {
      try {
        const vapAsset = getVapGiftAsset(selectedGiftId);

        if (vapAsset) {
          void prepareLocalVap(vapAsset)
            .then(() => {
              console.log('[VAPPreload] Ready:', selectedGiftId);
            })
            .catch(error => {
              console.warn('[VAPPreload] Failed:', selectedGiftId, error);
            });
        }

        const asset = Asset.fromModule(assetImageSource);
        await asset.downloadAsync();

        if (!cancelled && asset.localUri) {
          await ExpoImage.prefetch(asset.localUri, 'memory-disk');
          console.log('[GiftPreload] Ready:', selectedGiftId);
        }
      } catch (error) {
        console.warn('[GiftPreload] Failed:', selectedGiftId, error);
      }
    })();

    }, 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [visible, selectedGiftId, mergedGiftCatalog]);

  const [comboDemoCount, setComboDemoCount] = useState(0);
  const comboCountRef = useRef(0);
  const comboTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (comboTimerRef.current) {
      clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    comboCountRef.current = 0;
    setComboDemoCount(0);
  }, [selectedGiftId, boostMode]);
  const paidSendBusyRef = useRef(false);
  const [paidSending, setPaidSending] = useState(false);
  const paidComboChainRef = useRef<Promise<void>>(Promise.resolve());
  const [quantity, setQuantity] = useState(1);
  const [recipient, setRecipient] = useState<'host' | 'guest'>('host');
  // COMBO02A: only the currently visible, account-bound studio may enqueue.
  const rapidEnabled = Boolean(onAuthorizeGift && paidComboScope && !initialGiftId && !boostMode);
  const rapidEpoch = useRef(0);
  const rapidPending = useRef(0);
  const [rapidCount, setRapidCount] = useState(0);
  React.useLayoutEffect(() => {
    rapidEpoch.current++;
    comboCountRef.current = 0;
    setComboDemoCount(0);
    return () => { rapidEpoch.current++; };
  }, [paidComboScope, catalogAccount, selectedGiftId, recipient, lockedGuestRecipient?.userId, rapidEnabled]);
  const [category, setCategory] = useState<VisibleGiftCategory>('Popular');
  // Stable list data: parent LIVE updates should not allocate another filtered array.
  const visibleGifts = useMemo(() => mergedGiftCatalog.filter(
    gift => getGiftStudioDisplayCategory(gift.category) === category && gift.assetReady
  ), [mergedGiftCatalog, category]);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const hasBackpackScope = !!backpackCreatorId && !!backpackOriginRoomName;
  const showBackpack = visible && backpackOpen && hasBackpackScope && !initialGiftId && !boostMode;
  useEffect(() => { setBackpackOpen(false); }, [visible, initialGiftId, lockedGuestRecipient?.userId, boostMode, backpackCreatorId, backpackOriginRoomName]);
  const [activeGift, setActiveGift] = useState<CinematicGiftPresentation | null>(null);
  const [activeQuantity, setActiveQuantity] = useState(1);
  const [rendererVisible, setRendererVisible] = useState(false);
  const [giftQueue, setGiftQueue] = useState<Array<{ gift: CinematicGiftPresentation; quantity: number }>>([]);
  const rendererVisibleRef = useRef(false);
  const commentRef = useRef(onSendComment);
  commentRef.current = onSendComment;
  const onGiftSentRef = useRef(onGiftSent);
  onGiftSentRef.current = onGiftSent;
  const gifterProgress = getGifterLevelProgress(Math.max(0, Number(gifterLifetimeCoins) || 0));

  const showNextGift = (gift: CinematicGiftPresentation, giftQuantity: number) => {
    rendererVisibleRef.current = true;
    setActiveGift(gift);
    setActiveQuantity(giftQuantity);
    setRendererVisible(true);
    onRendererVisibilityChange?.(true, isUniversalCinematicGift(gift));
  };

  const engineRef = useRef<GiftSendEngine<CinematicGiftPresentation> | null>(null);
  if (!engineRef.current) {
    engineRef.current = new GiftSendEngine<CinematicGiftPresentation>({
      onGiftSend: (payload: GiftSendPayload<CinematicGiftPresentation>) => {
        commentRef.current?.(`sent a ${payload.gift.name} x${payload.quantity}`);
        if (onGiftSentRef.current?.(payload.gift, payload.quantity, payload.recipient) === true) return;
        if (rendererVisibleRef.current) {
          setGiftQueue((current) => [...current, { gift: payload.gift, quantity: payload.quantity }]);
        } else {
          showNextGift(payload.gift, payload.quantity);
        }
      },
    });
  }

  const dismissRenderer = () => {
    rendererVisibleRef.current = false;
    setRendererVisible(false);
    setActiveGift(null);
    if (giftQueue.length === 0) onRendererVisibilityChange?.(false);
    setGiftQueue((queue) => {
      if (!queue.length) return queue;
      const [next, ...remaining] = queue;
      requestAnimationFrame(() => showNextGift(next.gift, next.quantity));
      return remaining;
    });
  };

  useEffect(() => {
    if (!visible) return;
    rapidEpoch.current++;
    if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    comboTimerRef.current = null;
    comboCountRef.current = 0;
    setComboDemoCount(0);
    const galleryGift = initialGiftId
      ? GIFT_STUDIO_CATALOG.find(gift =>
          gift.id === initialGiftId &&
          gift.assetReady &&
          gift.sendable
        )
      : undefined;

    setSelectedGiftId(galleryGift?.id ?? '');
    setQuantity(
      galleryGift &&
      Number.isSafeInteger(initialQuantity) &&
      initialQuantity! > 0
        ? initialQuantity!
        : 1
    );
    setRecipient(lockedGuestRecipient ? 'guest' : 'host');
    setCategory(galleryGift ? getGiftStudioDisplayCategory(galleryGift.category) : 'Popular');
  }, [visible, lockedGuestRecipient?.userId, initialGiftId, initialQuantity]);

  const sendGift = (giftId = selectedGiftId, keepOpen = false) => {
    if(boostMode && (!boostAvailable || keepOpen || !onAuthorizeGift)){
      Alert.alert('Boosting Glove','Boost no longer available. Close this studio to send normal gifts.');
      return false;
    }
    // REMOTE_PAID_SEND_V1
    const gift = mergedGiftCatalog.find(item => item.id === giftId)
      ?? GIFT_PRESENTATION_CATALOG.find(item => item.id === giftId);
    // REMOTE_SEND_DIAGNOSTIC_V1
    console.log("[RemoteSend] Validation", giftId, {
      found: !!gift,
      ready: gift?.assetReady,
      sendable: gift?.sendable,
      authorized: !!onAuthorizeGift,
      busy: paidSendBusyRef.current,
    });
    if (!gift || !gift.assetReady || !gift.sendable) return;
    const presentation: CinematicGiftPresentation = {
      id: gift.id, name: gift.name, icon: gift.icon, rarity: gift.rarity,
      animation: gift.animation, sound: gift.sound, durationMs: gift.durationMs,
      assetVideoSource: gift.assetVideoSource, assetSoundSource: gift.assetSoundSource,
      assetImageSource: gift.assetImageSource, environment: gift.environment,
      entryDirection: gift.entryDirection, assetReady: gift.assetReady, renderMode: gift.renderMode,
      remoteAsset: gift.remoteAsset,
    };
    // Server-authorized mode: block duplicate taps and never animate/score unpaid gifts.
    if (onAuthorizeGift) {
      const rapid = rapidEnabled && ((!keepOpen && visible) || (keepOpen && !visible && comboCountRef.current > 0 && giftId === selectedGiftId));
      if (rapid && (!catalogAccountRef.current || paidSendBusyRef.current || rapidPending.current >= (realtimeGiftSend ? 8 : 10))) return false;
      if (!rapid && (rapidPending.current > 0 || (!keepOpen && paidSendBusyRef.current))) return false;
      // Never accept a hidden paid combo for a cleared guest or changed room.
      if (keepOpen && !rapid) return false;
      const epoch = rapidEpoch.current;
      const account = catalogAccountRef.current;
      const requestedAt = Date.now();
      if (!keepOpen && !rapid) {
        paidSendBusyRef.current = true;
        setPaidSending(true);
      }
      if (__DEV__) console.log('[RTG06] SEND_REQUEST', requestedAt);

      const safeQuantity = keepOpen ? 1 : quantity;
      const paidRecipient = recipient;

      const submitPaidGift = async () => {
        if (rapid && (epoch !== rapidEpoch.current || account !== catalogAccountRef.current)) return;
        if (initialGiftId) {
          if (giftId !== initialGiftId) {
            throw new Error(
              'Gallery gift changed. Reopen Gallery to select another gift.'
            );
          }

          if (keepOpen) {
            throw new Error('Gallery combo requires confirmation.');
          }

          if (!onGalleryTakeoverConfirm) {
            throw new Error('Gallery payment confirmation is not ready.');
          }

          const approved = await onGalleryTakeoverConfirm(
            giftId,
            safeQuantity
          );

          if (!approved) return;
        }

        console.log("[RemoteSend] Starting payment", giftId, safeQuantity);
        const authStartedAt = Date.now();
        if (__DEV__) console.log('[RTG06] QUEUE_PREFLIGHT_MS', authStartedAt - requestedAt);
        await onAuthorizeGift(presentation, safeQuantity, paidRecipient);
        if (__DEV__) console.log('[RTG06] AUTHORIZED_HANDLER_MS', Date.now() - authStartedAt);
        console.log("[RemoteSend] Payment handler completed", giftId);
        if (!rapid) setWalletRefreshKey(key => key + 1);
        if (rapid && (epoch !== rapidEpoch.current || account !== catalogAccountRef.current)) return;

        if(boostMode){
          if(comboTimerRef.current)clearTimeout(comboTimerRef.current);
          comboTimerRef.current=null;comboCountRef.current=0;setComboDemoCount(0);
          onClose();return;
        }
        // Count only successfully authorized paid gifts.
        if (comboTimerRef.current) clearTimeout(comboTimerRef.current);

        const nextCount = rapid || keepOpen ? comboCountRef.current + safeQuantity : safeQuantity;
        comboCountRef.current = nextCount;
        setComboDemoCount(nextCount);

        comboTimerRef.current = setTimeout(() => {
          comboCountRef.current = 0;
          setComboDemoCount(0);
          comboTimerRef.current = null;
        }, 2500);

        if (!keepOpen && !(rapid && realtimeGiftSend)) onClose();
      };

      const showPaymentError = (error: any) => {
        if (__DEV__) console.warn('[RemoteSend] Gift rejected:',
          typeof error?.code === 'string' ? error.code.slice(0, 40) : '',
          typeof error?.message === 'string' ? error.message.slice(0, 180) : 'Payment unavailable');
        Alert.alert(
          'Gift not sent',
          error?.message ?? 'Payment could not be confirmed.'
        );
      };

      if (rapid) {
        rapidPending.current++;
        setRapidCount(rapidPending.current);
        const work = realtimeGiftSend ? submitPaidGift() : paidComboChainRef.current.then(submitPaidGift);
        const completion = work.catch(error => {
          if (epoch === rapidEpoch.current) {
            rapidEpoch.current++;
            if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
            comboTimerRef.current = null;
            comboCountRef.current = 0;
            setComboDemoCount(0);
            showPaymentError(error);
          }
        }).finally(() => {
          rapidPending.current--;
          setRapidCount(rapidPending.current);
          if (rapidPending.current === 0) setWalletRefreshKey(key => key + 1);
        });
        if (!realtimeGiftSend) paidComboChainRef.current = completion;
      } else if (keepOpen) {
        // Process rapid combo taps in order, not simultaneously.
        paidComboChainRef.current = paidComboChainRef.current
          .catch(() => undefined)
          .then(submitPaidGift)
          .catch(showPaymentError);
      } else {
        void submitPaidGift()
          .catch(showPaymentError)
          .finally(() => {
            paidSendBusyRef.current = false;
            setPaidSending(false);
          });
      }

      return true;
    }

    const sent = engineRef.current?.send(
      presentation, keepOpen ? 1 : quantity, recipient
    ) ?? false;

    if (sent && !keepOpen) {
      if (comboTimerRef.current) clearTimeout(comboTimerRef.current);

      comboCountRef.current = 1;
      setComboDemoCount(1);

      comboTimerRef.current = setTimeout(() => {
        comboCountRef.current = 0;
        setComboDemoCount(0);
        comboTimerRef.current = null;
      }, 1000);
      onClose();
    }

    return sent;
  };

  // Universe is a local no-coins preview until a price/scoring rule is approved.
  // Do not use GiftSendEngine or onGiftSent for this tile.

  // Supercar preview does NOT call GiftSendEngine or PK scoring.
  const sendComboGift = (giftId: string): boolean => {
    /* REMOTE_PAID_COMBO_V1 */
    const gift = mergedGiftCatalog.find(item => item.id === giftId)
      ?? GIFT_PRESENTATION_CATALOG.find(item => item.id === giftId);

    if (!gift || !gift.assetReady) return false;

    if (gift.sendable) {
      return sendGift(giftId, true) === true;
    }

    // Preview-only gifts: no real send, coins or PK points.
    // Play once; rapid combo taps must not overload the GIF queue.
    if (gift.assetImageSource || gift.assetVideoSource) {
      const presentation: CinematicGiftPresentation = {
        id: gift.id,
        name: gift.name,
        icon: gift.icon,
        rarity: gift.rarity,
        animation: gift.animation,
        sound: gift.sound,
        durationMs: gift.durationMs,
        assetVideoSource: gift.assetVideoSource,
        assetSoundSource: gift.assetSoundSource,
        assetImageSource: gift.assetImageSource,
        environment: gift.environment,
        entryDirection: gift.entryDirection,
        assetReady: gift.assetReady,
        renderMode: gift.renderMode,
      };

      if (rendererVisibleRef.current) {
        setGiftQueue(current => [
          ...current,
          { gift: presentation, quantity: 1 }
        ]);
      } else {
        showNextGift(presentation, 1);
      }
    }

    return true;
  };
  const previewSupercarGift = () => {
    const gift = GIFT_STUDIO_CATALOG.find((item) => item.id === 'supercar-transparent-test-v1');
    if (!gift || !gift.assetReady || (!gift.assetImageSource && !gift.assetVideoSource) || rendererVisibleRef.current) return;
    const presentation: CinematicGiftPresentation = {
      id: gift.id, name: gift.name, icon: gift.icon, rarity: gift.rarity,
      animation: gift.animation, sound: gift.sound, durationMs: gift.durationMs,
      assetVideoSource: gift.assetVideoSource, assetSoundSource: gift.assetSoundSource,
      assetImageSource: gift.assetImageSource, environment: gift.environment,
      entryDirection: gift.entryDirection, assetReady: gift.assetReady, renderMode: gift.renderMode,
    };
    onClose();
    showNextGift(presentation, 1);
  };
  const previewBasicPopularGift = (giftId: string) => {
    const gift = GIFT_STUDIO_CATALOG.find((item) => item.id === giftId);
    if (!gift || !gift.assetReady || (!gift.assetImageSource && !gift.assetVideoSource)) return;
    const presentation: CinematicGiftPresentation = {
      id: gift.id, name: gift.name, icon: gift.icon, rarity: gift.rarity,
      animation: gift.animation, sound: gift.sound, durationMs: gift.durationMs,
      assetVideoSource: gift.assetVideoSource, assetSoundSource: gift.assetSoundSource,
      assetImageSource: gift.assetImageSource, environment: gift.environment,
      entryDirection: gift.entryDirection, assetReady: gift.assetReady, renderMode: gift.renderMode,
    };
    commentRef.current?.('sent a ' + presentation.name + ' x1');
    if (rendererVisibleRef.current) {
      setGiftQueue(current => [
        ...current,
        { gift: presentation, quantity: 1 }
      ]);
    } else {
      showNextGift(presentation, 1);
    }
    onClose();

    if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    comboCountRef.current = 1;
    setComboDemoCount(1);

    comboTimerRef.current = setTimeout(() => {
      comboCountRef.current = 0;
      setComboDemoCount(0);
      comboTimerRef.current = null;
    }, 1000);
  };
  const previewLuxuryVillaGift = () => {
    const gift = GIFT_STUDIO_CATALOG.find((item) => item.id === 'luxury-villa');
    if (!gift || !gift.assetReady || (!gift.assetImageSource && !gift.assetVideoSource) || rendererVisibleRef.current) return;
    const presentation: CinematicGiftPresentation = {
      id: gift.id, name: gift.name, icon: gift.icon, rarity: gift.rarity,
      animation: gift.animation, sound: gift.sound, durationMs: gift.durationMs,
      assetVideoSource: gift.assetVideoSource, assetSoundSource: gift.assetSoundSource,
      assetImageSource: gift.assetImageSource, environment: gift.environment,
      entryDirection: gift.entryDirection, assetReady: gift.assetReady, renderMode: gift.renderMode,
    };
    onClose();
    commentRef.current?.('sent a ' + presentation.name + ' x1');
    showNextGift(presentation, 1);
  };
  const previewUniverseGift = () => {
    const gift = GIFT_STUDIO_CATALOG.find((item) => item.id === 'universe-transparent-test-v1');
    if (!gift || !gift.assetReady || (!gift.assetImageSource && !gift.assetVideoSource) || rendererVisibleRef.current) return;
    const presentation: CinematicGiftPresentation = {
      id: gift.id, name: 'Universe', icon: gift.icon, rarity: gift.rarity,
      animation: gift.animation, sound: gift.sound, durationMs: gift.durationMs,
      assetVideoSource: gift.assetVideoSource, assetSoundSource: gift.assetSoundSource,
      assetImageSource: gift.assetImageSource, environment: gift.environment,
      entryDirection: gift.entryDirection, assetReady: gift.assetReady, renderMode: gift.renderMode,
    };
    onClose();
    showNextGift(presentation, 1);
  };


  // REMOTE_ADMIN_LOCAL_PREVIEW_V1
  const previewRemoteAdminGift = async () => {
    // REMOTE_ADMIN_BROADCAST_V1
    if (!__DEV__ || rendererVisibleRef.current) return;

    try {
      if (!devPreviewRoomName) {
        throw new Error('LIVE room not connected');
      }

      const remote = await loadAdminGiftPreview('admin-vap-test-v2');
      const presentation = mapRemoteGift(remote);

      if (!presentation) {
        throw new Error('Invalid remote gift presentation');
      }

      const delivery = sendLiveGiftDevPreview(
        devPreviewRoomName,
        remote.gift_id
      );

      onClose();
      await delivery;
    } catch (error) {
      console.warn('[AdminRemoteBroadcast] Failed:', error);
      Alert.alert('Remote Preview', 'Remote broadcast failed');
    }
  };



  const handleDevPreview = () => {
    if (!__DEV__ || rendererVisibleRef.current) return;
    const gift = GIFT_STUDIO_CATALOG.find(item => item.id === selectedGiftId);
    if (!gift?.assetReady || (!gift.assetImageSource && !gift.assetVideoSource)) {
      Alert.alert('DEV Preview', 'Select an available animated gift first.');
      return;
    }
    if (!devPreviewRoomName) {
      Alert.alert('DEV Preview', 'Join a LIVE room first.');
      return;
    }
    void sendLiveGiftDevPreview(devPreviewRoomName, gift.id)
      .catch(error => {
        console.warn('[GiftDevPreview] Error:', error);
        Alert.alert('DEV Preview', String(error?.message ?? error));
      });

    onClose();
  };

  useEffect(() => {
    if (__DEV__ && visible) console.log('[RTG05] VISIBLE_COMMIT', Date.now());
  }, [visible]);

  return (
    <>
      <Modal transparent visible={visible} animationType="none" statusBarTranslucent onRequestClose={onClose}
        onShow={() => { if (__DEV__) console.log('[RTG05] MODAL_SHOW', Date.now()); }}>
        <View style={styles.layer}>
          <Pressable style={styles.backdrop} onPress={onClose} />
          <View style={styles.panel}>
            <View style={styles.handle} />
            <View style={styles.levelStrip}>
              <View style={styles.diamond}><Ionicons name="diamond" size={18} color="#55E889" /></View>
              <View style={{ flex: 1 }}>
                <View style={styles.levelLine}>
                  <Text style={styles.levelText}>Lv. {gifterProgress.current.level} | {gifterProgress.current.badgeName}</Text>
                  <Text style={styles.levelRemaining}>{gifterProgress.isMaxLevel ? 'MAX' : `${gifterProgress.coinsNeededForNextLevel.toLocaleString()} to go`}</Text>
                </View>
                <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${gifterProgress.progressPercent}%` }]} /></View>
              </View>
            </View>
            <View style={styles.header}>
              <View><Text style={styles.title}>{boostMode?'Glove Gift Studio':'Premium Gift Studio'}</Text><Text style={[styles.subtitle,boostMode&&{color:'#F4D68B'}]}>{boostMode?(boostAvailable?'30% chance of 5× PK points':'Boost expired — close to send normally'):'Choose a gift, quantity and recipient'}</Text></View>
              {/* REMOTE_PREVIEW_BUTTON_V1 */}
{__DEV__ && !boostMode && (
  <Pressable
    onPress={previewRemoteAdminGift}
    style={{
      backgroundColor: '#374C80',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      marginRight: 8,
    }}
  >
    <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
      Remote Test
    </Text>
  </Pressable>
)}
{__DEV__ && !boostMode && (
  <Pressable
    onPress={handleDevPreview}
    style={{
      backgroundColor: '#245D42',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      marginRight: 8,
    }}
  >
    <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
      DEV Preview
    </Text>
  </Pressable>
)}
<Pressable style={styles.close} onPress={onClose}><Ionicons name="close" size={20} color="#FFF" /></Pressable>
            </View>
            <View style={styles.recipientRow}>
              <Text style={styles.sectionLabel}>SEND TO</Text>
              <View style={styles.recipientSwitch}>
                {lockedGuestRecipient ? (
                  <Text style={styles.recipientText} numberOfLines={1}>Guest: {lockedGuestRecipient.name}</Text>
                ) : hostOnlyRecipient ? (
                  <Text style={styles.recipientText}>Host</Text>
                ) : (['host', 'guest'] as const).map((item) => <Pressable key={item} onPress={() => setRecipient(item)} style={[styles.recipientChip, recipient === item && styles.recipientActive]}><Text style={styles.recipientText}>{item === 'host' ? 'Host' : 'Guest'}</Text></Pressable>)}
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryRow}>
              {categories.map((item) => <Pressable key={item} onPress={() => { setBackpackOpen(false); setCategory(item); setSelectedGiftId(''); }} style={[styles.category, !showBackpack && category === item && styles.categoryActive]}><Text style={[styles.categoryText, !showBackpack && category === item && styles.categoryTextActive]}>{item}</Text></Pressable>)}
              {hasBackpackScope && !initialGiftId && !boostMode && <Pressable onPress={() => setBackpackOpen(true)}
                accessibilityRole="tab" accessibilityState={{ selected: showBackpack }}
                accessibilityLabel="Power Pack" style={[styles.category, { flexDirection: 'row', gap: 5 }, showBackpack && styles.categoryActive]}>
                <Ionicons name="briefcase-outline" size={14} color={showBackpack ? '#8DFFB7' : '#B9C6BD'} />
                <Text style={[styles.categoryText, showBackpack && styles.categoryTextActive]}>Power Pack</Text>
              </Pressable>}
            </ScrollView>
            {showBackpack && backpackCreatorId && backpackOriginRoomName ? <LivexaPKBackpack key={backpackOriginRoomName+'|'+backpackCreatorId} creatorId={backpackCreatorId} originRoomName={backpackOriginRoomName} pk={backpackPK} onActivate={onGloveActivate} onMistActivate={onMistActivate} mistBusy={mistBusy} onTimeActivate={onTimeActivate} timeBusy={timeBusy} onRecover={onGloveRecover} gloveBusy={gloveBusy} gloveActive={gloveActive}/> : (
            <FlatList
              key={category}
              style={styles.gridScroll}
              data={visibleGifts}
              keyExtractor={(gift) => gift.id}
              numColumns={4}
              initialNumToRender={2}
              maxToRenderPerBatch={2}
              updateCellsBatchingPeriod={32}
              windowSize={3}
              onLayout={() => { if (__DEV__ && visible) console.log('[RTG05] GRID_LAYOUT', Date.now()); }}
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={{ gap: 8 }}
              contentContainerStyle={{ paddingBottom: 8 }}
              renderItem={({ item: gift }) => (
                <StudioGiftCard
                  gift={gift}
                  selected={selectedGiftId === gift.id}
                  price={gift.remoteAsset ? remoteGiftPrices[gift.id] : giftCoinPrices[gift.id]}
                  onSelect={selectGift}
                  onSend={selectedGiftId === gift.id ? () => {
                    if (!gift.sendable || paidSendBusyRef.current) return;
                    if (initialGiftId === gift.id && quantity !== initialQuantity) {
                      Alert.alert('Gallery Quantity', 'Gift quantity is not synchronized. Please reopen Gallery.');
                      return;
                    }
                    sendGift(gift.id);
                  } : undefined}
                  pending={selectedGiftId === gift.id && paidSending}
                  disabled={selectedGiftId === gift.id && (paidSending || rapidCount >= (realtimeGiftSend ? 8 : 10) || (boostMode && !boostAvailable))}
                  sendLabel={realtimeGiftSend && rapidCount > 0 ? `Sending ${rapidCount}` : rapidEnabled && comboDemoCount > 0 ? `Combo x${comboDemoCount}` : initialGiftId === gift.id && Number.isSafeInteger(initialQuantity) && initialQuantity! > 0
                    ? `Send x${initialQuantity}` : boostMode ? 'Boost Send' : 'Send'}
                  boostMode={boostMode}
                  boostAvailable={boostAvailable}
                />
              )}
            />
            )}
            <View style={styles.footer}>
              <Pressable
                style={styles.walletBalanceGroup}
                onPress={onRechargePress}
                disabled={!onRechargePress}
                accessibilityRole={onRechargePress ? 'button' : 'text'}
                accessibilityLabel="Available coins and recharge"
              >
                <View style={styles.walletBalanceCoin}>
                  <Ionicons name="logo-bitcoin" size={16} color="#422C00" />
                </View>
                <View>
                  <Text style={styles.walletBalanceCaption}>Coins</Text>
                  <Text style={styles.walletBalanceAmount}>
                    {walletBalance === null ? '--' : walletBalance.toLocaleString('en-US')}
                  </Text>
                </View>
                {onRechargePress ? <Text style={styles.walletRechargeLabel}>Recharge</Text> : null}
              </Pressable>


  
              <View style={styles.tiktokRechargeGroup}>
  <Pressable
    onPress={onRechargePress}
    style={styles.tiktokRechargeButton}
>
    <View style={styles.tiktokCoinCircle}>
      <Ionicons name="logo-bitcoin" size={17} color="#F4C542" />
    </View>
    <Text style={styles.tiktokRechargeText}>Recharge</Text>
    <Ionicons name="chevron-forward" size={16} color="#AAAAAA" />
  </Pressable>
</View>
              
            </View>
          </View>
        </View>
      </Modal>
      <CinematicGiftEventRenderer visible={rendererVisible} gift={activeGift} quantity={activeQuantity} onDismiss={dismissRenderer} />
      {!visible && !boostMode && (
        <View pointerEvents="box-none" style={styles.floatingComboLayer}>
          {selectedGiftId !== '' && comboDemoCount > 0 && (
    <Pressable
      style={styles.comboRoundButton}
      disabled={rapidCount >= (realtimeGiftSend ? 8 : 10) || paidSending || (Boolean(onAuthorizeGift) && !rapidEnabled)}
      onPress={() => {
  if (!selectedGiftId) return;

  const paidComboGift = mergedGiftCatalog.find(item => item.id === selectedGiftId)
    ?? GIFT_PRESENTATION_CATALOG.find(item => item.id === selectedGiftId);

  if (paidComboGift?.sendable && onAuthorizeGift) {
    // Paid combo count updates only after each payment succeeds.
    sendComboGift(selectedGiftId);
    return;
  }

  if (!sendComboGift(selectedGiftId)) return;
  const nextComboCount = comboCountRef.current + 1;
  comboCountRef.current = nextComboCount;
  setComboDemoCount(nextComboCount);

  const comboGift = GIFT_PRESENTATION_CATALOG.find(
    item => item.id === selectedGiftId
  );

  if (comboGift && !comboGift.sendable) {
    commentRef.current?.(`sent a ${comboGift.name} x${nextComboCount}`);
  }
  if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
  comboTimerRef.current = setTimeout(() => {
    comboCountRef.current = 0;
    setComboDemoCount(0);
    comboTimerRef.current = null;
  }, 1000);
}}
    >
      <Ionicons name="diamond" size={16} color="#FFFFFF" />
      <Text style={styles.comboRoundText}>COMBO</Text>
      <Text style={styles.comboRoundText}>
        {`x${comboDemoCount}`}
      </Text>
    </Pressable>
  )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  layer: { flex: 1, justifyContent: 'flex-end', paddingBottom: 28 }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.62)' },
  panel: { height: Math.min(height * 0.62, 560), maxHeight: height * 0.78, width: '100%', marginHorizontal: 0, marginBottom: 0, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 14, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, backgroundColor: 'rgba(9,12,16,0.99)', borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(141,255,183,0.20)' },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: 9 },
  levelStrip: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 8, marginBottom: 8, borderRadius: 10, backgroundColor: '#111A14', borderWidth: 1, borderColor: '#285B3B' }, diamond: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#173B25', borderWidth: 1, borderColor: '#38C96B' }, levelLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, levelText: { color: '#FFF', fontSize: 11, fontWeight: '800', flexShrink: 1 }, levelRemaining: { color: '#65E98F', fontSize: 9, fontWeight: '800', marginLeft: 5 }, progressTrack: { height: 4, borderRadius: 5, backgroundColor: '#29362D', overflow: 'hidden', marginTop: 5 }, progressFill: { height: '100%', backgroundColor: '#39D875' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { color: '#FFF', fontSize: 18, fontWeight: '900' }, subtitle: { color: '#8791A0', fontSize: 10, marginTop: 3 }, close: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.09)', alignItems: 'center', justifyContent: 'center' },
  recipientRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 7 }, sectionLabel: { color: '#DDE3EA', fontSize: 10, fontWeight: '800' }, recipientSwitch: { flexDirection: 'row', gap: 6 }, recipientChip: { paddingHorizontal: 13, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.07)' }, recipientActive: { backgroundColor: 'rgba(17,157,255,0.2)', borderWidth: 1, borderColor: 'rgba(17,157,255,0.5)' }, recipientText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  categoryScroll: { flexGrow: 0, marginBottom: 9 }, categoryRow: { flexDirection: 'row', gap: 8 }, category: { height: 29, paddingHorizontal: 12, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' }, categoryActive: { backgroundColor: 'rgba(32,224,112,0.22)', borderWidth: 1, borderColor: 'rgba(141,255,183,0.62)' }, categoryText: { color: '#8C95A3', fontSize: 10, fontWeight: '800' }, categoryTextActive: { color: '#8DFFB7' },
  gridScroll: { flex: 1, minHeight: 0 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 }, giftCard: { width: '23%', minHeight: 92, borderRadius: 12, padding: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent' }, giftCardSelected: { borderColor: 'rgba(32,224,112,0.75)', backgroundColor: 'rgba(32,224,112,0.08)' }, giftGlow: { width: 62, height: 62, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 0, borderColor: 'transparent' }, giftImage: { width: 60, height: 60, borderRadius: 0 }, giftIcon: { fontSize: 29 }, giftName: { color: '#FFF', fontSize: 9, fontWeight: '900', marginTop: 6, textAlign: 'center' }, giftGoldPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 4,
  },
  giftGoldCoinOuter: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: '#B77A16',
    borderWidth: 1.5,
    borderColor: '#FFE49A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
    elevation: 3,
  },
  giftGoldCoinInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFD65A',
    borderWidth: 1,
    borderColor: '#FFF0B4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftGoldCoinStar: {
    color: '#895008',
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 14,
    textAlign: 'center',
    includeFontPadding: false,
  },
  giftGoldCoin: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#F7C84B',
    borderWidth: 1,
    borderColor: '#FFE69A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftGoldPriceText: {
    color: '#FFD76A',
    fontSize: 11,
    fontWeight: '900',
  },
  giftRarity: { color: 'rgba(141,255,183,0.72)', fontSize: 7, fontWeight: '700', marginTop: 3 },
  selectedGiftSendButton: {
    width: '94%',
    height: 24,
    marginTop: 4,
    backgroundColor: '#FE2C55',
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    elevation: 5,
  },
  selectedGiftSendText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  floatingComboLayer: {
    position: 'absolute',
    right: 16,
    bottom: 100,
    zIndex: 9999,
    elevation: 20,
  },
  comboRoundButton: {
    position: 'absolute',
    right: 0,
    bottom: 47,
    zIndex: 30,
    elevation: 14,
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#F92D8B',
    borderWidth: 3,
    borderColor: '#FFBFE7',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF1493',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 16,
  },
  comboRoundText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  walletBalanceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 90,
    flexShrink: 1,
  },
  walletBalanceCoin: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F4C542',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletBalanceCaption: { color: '#A6A6AC', fontSize: 10 },
  walletBalanceAmount: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  walletRechargeLabel: { color: '#F4C542', fontSize: 10, fontWeight: '700' },
  tiktokRechargeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginLeft: 'auto',
  },
  tiktokCrownBox: {
    width: 40,
    height: 39,
    borderRadius: 8,
    backgroundColor: '#191919',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiktokRechargeButton: {
    height: 39,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#191919',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tiktokCoinCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F4C542',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiktokCoinSymbol: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  tiktokRechargeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.09)' }, rechargeOption: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 4, height: 39 }, rechargeText: { color: '#FE2C55', fontSize: 13, fontWeight: '700' }, sendButton: { height: 39, paddingHorizontal: 20, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#55E889' }, sendButtonDisabled: { opacity: 0.45 }, sendText: { color: '#06120A', fontSize: 12, fontWeight: '900' },
});




















