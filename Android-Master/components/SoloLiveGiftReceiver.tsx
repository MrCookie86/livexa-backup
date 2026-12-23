import { prepareLocalVap, prepareRemoteVap } from './RemoteVapCacheEngine';
import { loadRemoteGiftCatalog } from './RemoteGiftCatalogEngine';
import { mapRemoteGift } from './RemoteGiftPresentationMapper';
import { resolveRemoteGift } from './RemoteGiftReceiverResolver';

import { getVapGiftAsset, VAP_GIFT_ASSETS } from './VapGiftAssetRegistry';
import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { View, StyleSheet, type ImageSourcePropType } from 'react-native';
import GifterLevelUpCelebration, {
  type GifterLevelUpEvent,
} from './GifterLevelUpCelebration';

import CinematicGiftEventRenderer, {
  type CinematicGiftPresentation,
} from './CinematicGiftEventRenderer-V7R3';

import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';
import { useLivexaGiftBannerPool } from './LivexaGiftBannerRail';
import { createSoloLiveGiftsChannel } from './SoloLiveGiftsEngine';

type GiftChannel = ReturnType<typeof createSoloLiveGiftsChannel>;

export type VerifiedGifterLevelUp = {
  transactionId: string;
  senderId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  previousLevel: number;
  newLevel: number;
};

export type VerifiedGiftComment = {
  transactionId: string;
  roomName?: string;
  commentMode?: 'solo' | 'multiGuest' | 'pk';
  giftId: string;
  giftName: string;
  quantity: number;
  senderId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  gifterLevel: number;
  recipientId?: string;
  recipientName?: string;
  recipientType?: string;
};

type Props = {
  onGiftComment?: (event: VerifiedGiftComment) => void;
  roomName: string;
  roomMode?: 'solo' | 'multiGuest';
  onChannel?: (channel: GiftChannel | null) => void;
  onLevelUp?: (event: VerifiedGifterLevelUp) => void;
  badgeImages?: readonly ImageSourcePropType[];
  bannerOnly?: boolean;
};

type QueuedGift = {
  transactionId: string;
  presentation: CinematicGiftPresentation;
  quantity: number;
  isDevPreview?: boolean;
  smallLane?: boolean;

  // LIVEXA_GSYNC09_PLAYBACK_RETRY_V1
  playbackAttempt?: number;
  comboKey?: string;
  comboReceivedAt?: number;
  comboTransactionIds?: string[];
};

export default function SoloLiveGiftReceiver({
  roomName,
  roomMode = 'solo', // MULTIGUEST_GIFT_RECEIVER_MODE_V1
  onChannel,
  onLevelUp,
  badgeImages,
  onGiftComment,
  bannerOnly = false,
}: Props) {
  const bannerPool = useLivexaGiftBannerPool();
  const onGiftCommentRef = useRef(onGiftComment);
  onGiftCommentRef.current = onGiftComment;
  const onLevelUpRef = useRef(onLevelUp);
  const [levelUpQueue, setLevelUpQueue] = useState<GifterLevelUpEvent[]>([]);
  const [activeLevelUp, setActiveLevelUp] =
    useState<GifterLevelUpEvent | null>(null);

  const seenLevelUpsRef = useRef(new Set<string>());

  onLevelUpRef.current = verified => {
    if (seenLevelUpsRef.current.has(verified.transactionId)) return;

    const username =
      verified.displayName?.trim() ||
      verified.username?.trim();

    const badgeSource = badgeImages?.[verified.newLevel - 1];

    if (!username || !badgeSource) return;

    seenLevelUpsRef.current.add(verified.transactionId);

    setLevelUpQueue(previous => [
      ...previous,
      {
        id: verified.transactionId,
        username,
        previousLevel: verified.previousLevel,
        newLevel: verified.newLevel,
        badgeSource,
        avatarUrl: verified.avatarUrl ?? null,
      },
    ]);

    onLevelUp?.(verified);
  };

  useEffect(() => {
    if (activeLevelUp || levelUpQueue.length === 0) return;

    setActiveLevelUp(levelUpQueue[0]);
    setLevelUpQueue(previous => previous.slice(1));
  }, [activeLevelUp, levelUpQueue]);
  const onChannelRef = useRef(onChannel);
  onChannelRef.current = onChannel;

  // MGB02: visual receipts share a screen-local pool, not playback slots.
  const galleryVisualAckPendingRef = useRef(new Set<string>());
  const galleryVisualAckDoneRef = useRef(new Set<string>());
  // LIVEXA_DIRECT_GIFT_PLAYBACK_V1
  const [queue, setQueue] = useState<QueuedGift[]>([]);

  // LIVEXA_GSYNC09_BACKPRESSURE_V1
  const paidPresentationSlotsRef = useRef(new Set<string>());

  // LIVEXA_GSYNC09_STALE_CALLBACK_GUARD_V1
  const terminalPlaybackRef =
    useRef(new WeakSet<QueuedGift>());

  const playbackRoomSlots =
    paidPresentationSlotsRef.current;

  // LIVEXA_GSYNC09_IMMEDIATE_RECOVERY_V1
  const requestPaidRecoveryRef =
    useRef<(() => void) | null>(null);
  const maxPaidPresentationSlots = 40;
  // LIVEXA_GSYNC09_INDEPENDENT_LANES_V1
  const activeGift = queue[0] ?? null;

  const activeCinematicGift =
    queue.find(item => !item.smallLane) ?? null;

  const activeSmallGift =
    queue.find(item => item.smallLane) ?? null;

  // LIVEXA_BACKGROUND_VAP_PRELOAD_V1
  const activeGiftRef = useRef(activeGift);
  activeGiftRef.current = activeGift;

  useEffect(() => {
    if (!roomName || bannerOnly) return;

    let cancelled = false;

    const priorityIds = [
      'legend-lion',
      'white-snow-lion',
      'bullet-train',
      'burj-khalifa-water-fireworks',
      'burj-khalifa',
      'astronaut',
      'universe-transparent-test-v1',
      'supercar-transparent-test-v1',
    ];

    const giftIds = Array.from(new Set([
      ...priorityIds,
      ...Object.keys(VAP_GIFT_ASSETS),
    ]));

    const wait = (ms: number) =>
      new Promise<void>(resolve => setTimeout(resolve, ms));

    const warmCache = async () => {
      console.log('[VAPWarmup] Started:', giftIds.length);

      let ready = 0;
      let failed = 0;

      for (const giftId of giftIds) {
        if (cancelled) return;

        while (activeGiftRef.current && !cancelled) {
          await wait(500);
        }

        if (cancelled) return;

        const asset = getVapGiftAsset(giftId);
        if (!asset) continue;

        try {
          await prepareLocalVap(asset);

          if (cancelled) return;

          ready++;
          console.log('[VAPWarmup] Ready:', giftId);
        } catch (error) {
          if (cancelled) return;

          failed++;
          console.warn('[VAPWarmup] Failed:', giftId, error);
        }

        await wait(250);
      }

      if (!cancelled) {
        console.log('[VAPWarmup] Completed:', {
          ready,
          failed,
        });
      }
    };

    const timer = setTimeout(() => {
      void warmCache();
    }, 2000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [roomName, bannerOnly]);


  const vapPreloadingRef = React.useRef(new Set<string>());

  useEffect(() => {
    // The active renderer loads its own asset.
    // Prepare the next two without delaying playback.
    const pending = queue.slice(1, 3);

    for (const item of pending) {
      if (item.presentation.assetVideoSource) continue;

      const source = getVapGiftAsset(item.presentation.id);
      const remote = item.presentation.remoteAsset;

      if (!source && !remote) continue;

      const key = source
        ? `local:${source}`
        : `${item.presentation.id}:v${remote!.version}`;

      if (vapPreloadingRef.current.has(key)) continue;

      vapPreloadingRef.current.add(key);

      const preparation = source
        ? prepareLocalVap(source)
        : prepareRemoteVap(
            item.presentation.id,
            remote!.version,
            remote!.animationUri
          );

      void preparation
        .then(() => {
          console.log('[VAPReceiverCache] Ready:', item.presentation.id);
        })
        .catch(error => {
          console.warn('[VAPReceiverCache] Failed:', item.presentation.id, error);
        })
        .finally(() => {
          vapPreloadingRef.current.delete(key);
        });
    }
  }, [queue]);

  useEffect(() => {
    const detachBannerRoom = bannerPool?.attachRoom(roomName);
    galleryVisualAckPendingRef.current.clear();
    galleryVisualAckDoneRef.current.clear();
    setQueue([]);
    setLevelUpQueue([]);
    setActiveLevelUp(null);
    seenLevelUpsRef.current.clear();

    let remotePreviewCancelled = false;

    // LIVEXA_GSYNC09_ORDERED_PRESENTATION_V1
    let presentationTail: Promise<void> = Promise.resolve();

    const paidSlots = new Set<string>();
    paidPresentationSlotsRef.current = paidSlots;

    const canAcceptPaidGift = () =>
      !remotePreviewCancelled &&
      paidSlots.size < maxPaidPresentationSlots;

    const enqueuePaidPresentation = (
      resolveGift: () => QueuedGift | null | Promise<QueuedGift | null>,
      transactionId: string
    ) => {
      paidSlots.add(transactionId);

      presentationTail = presentationTail
        .then(async () => {
          if (remotePreviewCancelled) return;

          // LIVEXA_GSYNC09_PREPARATION_RETRY_V1
          // Retry presentation only, never payment or scoring.
          let item: QueuedGift | null = null;

          // LIVEXA_GSYNC09_FAILURE_BUDGET_V1
          const maxPreparationAttempts = 2;

          for (
            let attempt = 0;
            attempt < maxPreparationAttempts;
            attempt++
          ) {
            if (
              remotePreviewCancelled ||
              paidPresentationSlotsRef.current !== paidSlots
            ) return;

            try {
              item = await resolveGift();

              if (remotePreviewCancelled) return;

              if (item) {
                if (attempt > 0) {
                  console.log('[GiftPreparationRetry] Recovered:', {
                    transactionId,
                    attempt: attempt + 1,
                  });
                }

                break;
              }
            } catch (error) {
              if (remotePreviewCancelled) return;

              console.warn('[GiftPreparationRetry] Failed:', {
                transactionId,
                attempt: attempt + 1,
                error,
              });
            }

            if (attempt + 1 < maxPreparationAttempts) {
              console.log('[GiftPreparationRetry] Retrying:', {
                transactionId,
                nextAttempt: attempt + 2,
              });

              await new Promise<void>(resolve =>
                setTimeout(resolve, 300 * (attempt + 1))
              );
            }
          }

          if (!item && !remotePreviewCancelled) {
            console.warn('[GiftPreparationRetry] Exhausted:', {
              transactionId,
              attempts: maxPreparationAttempts,
            });
          }

          if (remotePreviewCancelled || !item) {
            const released = paidSlots.delete(transactionId);

            if (
              released &&
              !remotePreviewCancelled &&
              paidPresentationSlotsRef.current === paidSlots
            ) {
              requestPaidRecoveryRef.current?.();
            }

            return;
          }

          // LIVEXA_GSYNC09_SMALL_COMBO_V1
          setQueue(previous => {
            const last = previous[previous.length - 1];

            // Never mutate an already playing gift.
            if (
              previous.length > 1 &&
              last !== previous.find(entry => entry.smallLane) &&
              item.comboKey &&
              last?.comboKey === item.comboKey &&
              !last.isDevPreview &&
              typeof item.comboReceivedAt === 'number' &&
              typeof last.comboReceivedAt === 'number' &&
              item.comboReceivedAt >= last.comboReceivedAt &&
              item.comboReceivedAt - last.comboReceivedAt <= 300 &&
              (last.comboTransactionIds?.length ?? 1) < 20
            ) {
              return [
                ...previous.slice(0, -1),
                {
                  ...last,
                  quantity: last.quantity + item.quantity,
                  comboTransactionIds: [
                    ...(last.comboTransactionIds ?? [
                      last.transactionId,
                    ]),
                    item.transactionId,
                  ],
                },
              ];
            }

            return [...previous, item];
          });
        })
        .catch(error => {
          const released = paidSlots.delete(transactionId);

          if (
            released &&
            !remotePreviewCancelled &&
            paidPresentationSlotsRef.current === paidSlots
          ) {
            requestPaidRecoveryRef.current?.();
          }

          if (!remotePreviewCancelled) {
            console.warn('[GiftPresentationOrder] Failed:', error);
          }
        });
    };

    // LIVEXA_GSYNC09_METADATA_BATCH_V1
    type MetadataResult = {
      gift_comment: any;
      level_up: any;
    };

    type MetadataJob = {
      id: string;
      resolve: (value: MetadataResult | null) => void;
    };

    const metadataQueue: MetadataJob[] = [];
    let metadataTimer: ReturnType<typeof setTimeout> | null = null;
    let metadataActive = 0;

    const drainMetadata = () => {
      if (remotePreviewCancelled) {
        metadataQueue.splice(0).forEach(job => job.resolve(null));
        return;
      }

      while (metadataActive < 4 && metadataQueue.length) {
        const jobs = metadataQueue.splice(0, 20);
        metadataActive++;

        void (async () => {
          try {
            let rows: any[] = [];

            for (let attempt = 0; attempt < 3; attempt++) {
              if (remotePreviewCancelled) break;

              const { data, error } = await supabase.rpc(
                'livexa_verify_gift_metadata_batch',
                {
                  p_transaction_ids: jobs.map(job => job.id),
                  p_room_name: roomName,
                  p_mode: roomMode,
                }
              );

              if (!error && Array.isArray(data)) {
                rows = data;
                break;
              }

              if (attempt < 2 && !remotePreviewCancelled) {
                await new Promise(resolve =>
                  setTimeout(resolve, 300 * (attempt + 1))
                );
              }
            }

            const byId = new Map(
              rows.map(row => [row.transaction_id, row])
            );

            jobs.forEach(job => {
              job.resolve(
                remotePreviewCancelled
                  ? null
                  : byId.get(job.id) ?? null
              );
            });

            console.log('[GiftMetadataBatch]', {
              requested: jobs.length,
              verified: rows.length,
            });
          } catch (error) {
            jobs.forEach(job => job.resolve(null));
            console.warn('[GiftMetadataBatch] Failed:', error);
          } finally {
            metadataActive--;
            drainMetadata();
          }
        })();
      }
    };

    const requestMetadata = (
      id: string
    ): Promise<MetadataResult | null> => {
      if (remotePreviewCancelled) return Promise.resolve(null);

      return new Promise(resolve => {
        metadataQueue.push({ id, resolve });

        if (metadataTimer === null) {
          metadataTimer = setTimeout(() => {
            metadataTimer = null;
            drainMetadata();
          }, 50);
        }
      });
    };
    const channel = createSoloLiveGiftsChannel(
      roomName,
      verified => {
        const original = GIFT_PRESENTATION_CATALOG.find(
          gift => gift.id === verified.giftId
        );


        const comboReceivedAt = Date.now();

        const smallComboEligible = Boolean(
          original &&
          typeof original.durationMs === 'number' &&
          original.durationMs > 0 &&
          original.durationMs <= 3000 &&
          !original.assetVideoSource &&
          !getVapGiftAsset(original.id)
        );

        const metadata = (
          smallComboEligible ||
          (roomMode === 'solo' && onLevelUpRef.current) ||
          onGiftCommentRef.current || bannerPool
        )
          ? requestMetadata(verified.transactionId)
          : Promise.resolve(null);

        // Verify level-up separately using the same paid transaction.
        // Never trust a client-supplied level number.
        if (!bannerOnly && roomMode === 'solo' && onLevelUpRef.current) {
          void metadata.then(row => {
            if (remotePreviewCancelled) return;
            const result = row?.level_up;

            if (
              !result ||
              result.transaction_id !== verified.transactionId ||
              !Number.isInteger(result.previous_level) ||
              !Number.isInteger(result.new_level) ||
              result.new_level <= result.previous_level ||
              result.new_level > 50
            ) return;

            onLevelUpRef.current?.({
              transactionId: result.transaction_id,
              senderId: result.sender_id,
              username: result.username,
              displayName: result.display_name,
              avatarUrl: result.avatar_url,
              previousLevel: result.previous_level,
              newLevel: result.new_level,
            });
          }).catch(error => {
            console.warn('[GifterLevel] Verification error:', error);
          });
        }

        // MULTIGUEST_VERIFIED_GIFT_COMMENTS_V1
        // Only server-confirmed paid transactions generate comments.
        if (onGiftCommentRef.current || bannerPool) {
          void metadata.then(row => {
            if (remotePreviewCancelled) return;
            const result = row?.gift_comment;

            if (
              !result ||
              result.transaction_id !== verified.transactionId ||
              result.gift_id !== verified.giftId ||
              Number(result.quantity) !== verified.quantity ||
              typeof result.sender_id !== 'string' ||
              !Number.isInteger(Number(result.gifter_level)) ||
              Number(result.gifter_level) < 1 ||
              Number(result.gifter_level) > 50
            ) return;

            let roseVisualAcknowledged = false;
            const notification: VerifiedGiftComment = {
              transactionId: result.transaction_id,
              roomName,
              commentMode: roomMode,
              giftId: result.gift_id,
              giftName: original?.name ?? verified.giftId,
              quantity: Number(result.quantity),
              senderId: result.sender_id,
              username: result.username,
              displayName: result.display_name,
              avatarUrl: result.avatar_url,
              gifterLevel: Number(result.gifter_level),
              ...(roomMode === 'multiGuest' ? {
                recipientId: result.recipient_id,
                recipientName: result.recipient_name,
                recipientType: result.recipient_type,
              } : {}),
            };

            onGiftCommentRef.current?.(notification);

            // Keep recipient identity in the visual key; never merge gifts to
            // different guests or to different origin rooms.
            if (
              roomMode !== 'multiGuest' ||
              (result.recipient_id === verified.recipientId &&
               result.recipient_type === verified.recipientType)
            ) {
              bannerPool?.offer({
                ...notification,
                roomName,
                recipientId: result.recipient_id ?? verified.recipientId,
                recipientType: result.recipient_type ?? verified.recipientType,
                recipientName: roomMode === 'multiGuest' || bannerOnly ? result.recipient_name : undefined,
                // A paid Rose visual now completes when its banner is displayed.
                // Do not acknowledge from a badge-only opponent receiver.
                onVisualReady: verified.giftId === 'rose' && !bannerOnly && roomMode === 'solo'
                  ? (() => {
                      const transactionId = verified.transactionId;
                      if (roseVisualAcknowledged || remotePreviewCancelled ||
                          galleryVisualAckPendingRef.current.has(transactionId) ||
                          galleryVisualAckDoneRef.current.has(transactionId)) return;
                      roseVisualAcknowledged = true;
                      galleryVisualAckPendingRef.current.add(transactionId);
                      void Promise.resolve(supabase.rpc('ack_live_gallery_visual_ready', {
                        p_transaction_id: transactionId,
                      })).then(({ data, error }) => {
                        if (remotePreviewCancelled) return;
                        if (error) console.warn('[GalleryVisualReady] Rose banner ACK failed:', error.message);
                        else if (data === true) galleryVisualAckDoneRef.current.add(transactionId);
                      }).catch(error => {
                        console.warn('[GalleryVisualReady] Rose banner ACK error:', error);
                      }).finally(() => {
                        if (!remotePreviewCancelled) galleryVisualAckPendingRef.current.delete(transactionId);
                      });
                    })
                  : undefined,
              });
            }
          }).catch(error => {
            console.warn('[GiftComment] Verification error:', error);
          });
        }
        // Opponent badge path has no cinematic/audio playback or gallery ACK.
        if (bannerOnly) return;
        // MGB04: one paid Rose visual per screen: the verified sender rail.
        // Keep old fallback when a receiver has no rail; free DEV previews unchanged.
        if (verified.giftId === 'rose' && (bannerPool || roomMode === 'multiGuest')) return;

        // REMOTE_PAID_RECEIVER_V1
        if (!original) {
          enqueuePaidPresentation(async () => {
            let timer: ReturnType<typeof setTimeout> | null = null;

            try {
              const catalog = await Promise.race([
                loadRemoteGiftCatalog(),
                new Promise<never>((_, reject) => {
                  timer = setTimeout(() => {
                    reject(new Error('Remote gift catalog timeout'));
                  }, 5000);
                }),
              ]);

              if (remotePreviewCancelled) return null;

              const remote = catalog.find(
                gift => gift.gift_id === verified.giftId
              );

              if (!remote) {
                console.warn('[GiftPresentationOrder] Missing remote gift:', verified.giftId);
                return null;
              }

              const presentation = mapRemoteGift(remote);

              if (!presentation?.assetReady) {
                console.warn('[GiftPresentationOrder] Asset not ready:', verified.giftId);
                return null;
              }

              return {
                transactionId: verified.transactionId,
                presentation,
                quantity: verified.quantity,
              };
            } finally {
              if (timer !== null) clearTimeout(timer);
            }
          }, verified.transactionId);

          return;
        }

        if (!original || !original.assetReady || !original.sendable) {
          return;
        }

        const presentation: CinematicGiftPresentation = {
          id: original.id,
          name: original.name,
          icon: original.icon,
          rarity: original.rarity,
          animation: original.animation,
          sound: original.sound,
          durationMs: original.durationMs,
          assetVideoSource: original.assetVideoSource,
          assetSoundSource: original.assetSoundSource,
          assetImageSource: original.assetImageSource,
          environment: original.environment,
          entryDirection: original.entryDirection,
          assetReady: original.assetReady,
          renderMode: original.renderMode,
        };

        console.log('[GiftReceiverQueue]', {
          roomName,
          roomMode,
          transactionId: verified.transactionId,
          giftId: verified.giftId,
          quantity: verified.quantity,
        });

        enqueuePaidPresentation(async () => {
          const item: QueuedGift = {
            transactionId: verified.transactionId,
            presentation,
            quantity: verified.quantity,
          };

          if (!smallComboEligible) return item;

          item.smallLane = true;

          let timer: ReturnType<typeof setTimeout> | null = null;

          try {
            const row = await Promise.race([
              metadata,
              new Promise<null>(resolve => {
                timer = setTimeout(() => resolve(null), 1500);
              }),
            ]);

            const result = row?.gift_comment;

            if (
              !result ||
              result.transaction_id !== verified.transactionId ||
              result.gift_id !== verified.giftId ||
              Number(result.quantity) !== verified.quantity ||
              typeof result.sender_id !== 'string' ||
              !result.sender_id
            ) return item;

            if (
              roomMode === 'multiGuest' &&
              (
                !verified.recipientId ||
                result.recipient_id !== verified.recipientId ||
                result.recipient_type !== verified.recipientType
              )
            ) return item;

            return {
              ...item,
              comboKey: JSON.stringify([
                roomName,
                roomMode,
                result.sender_id,
                verified.giftId,
                verified.recipientId ?? 'room-host',
                verified.recipientType ?? 'host',
              ]),
              comboReceivedAt,
              comboTransactionIds: [
                verified.transactionId,
              ],
            };
          } finally {
            if (timer !== null) clearTimeout(timer);
          }
        }, verified.transactionId);
      },
      roomMode,
      __DEV__ && !bannerOnly ? (eventId, giftId) => {
        const gift = GIFT_PRESENTATION_CATALOG.find(item => item.id === giftId);

        // REMOTE_DEV_RECEIVER_V1
        if (!gift) {
          void resolveRemoteGift(giftId)
            .then(presentation => {
              if (remotePreviewCancelled || !presentation?.assetReady) return;

              setQueue(previous => [...previous, {
                transactionId: `dev:${eventId}`,
                presentation,
                quantity: 1,
                isDevPreview: true,
              }]);
            })
            .catch(error => {
              console.warn('[RemoteDevReceiver] Failed:', error);
            });

          return;
        }
        if (!gift?.assetReady || (!gift.assetImageSource && !gift.assetVideoSource)) return;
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

        setQueue(previous => [...previous, {
          transactionId: `dev:${eventId}`,
          presentation,
          quantity: 1,
          isDevPreview: true,
        }]);
      } : undefined,
      canAcceptPaidGift
    );

    requestPaidRecoveryRef.current =
      channel.requestPaidRecovery;

    onChannelRef.current?.(channel);

    return () => {
      remotePreviewCancelled = true;
      detachBannerRoom?.();

      if (
        requestPaidRecoveryRef.current ===
        channel.requestPaidRecovery
      ) {
        requestPaidRecoveryRef.current = null;
      }

      paidSlots.clear();

      if (paidPresentationSlotsRef.current === paidSlots) {
        paidPresentationSlotsRef.current = new Set<string>();
      }

      if (metadataTimer !== null) {
        clearTimeout(metadataTimer);
        metadataTimer = null;
      }

      metadataQueue.splice(0).forEach(job => job.resolve(null));
      onChannelRef.current?.(null);
      void channel.close();
    };
  }, [roomName, roomMode, bannerPool, bannerOnly]);

  useEffect(() => {
    if (!activeGift) return;

    console.log('[GiftSyncTiming] Playback activated:', {
      transactionId: activeGift.transactionId,
      giftId: activeGift.presentation.id,
      localTime: Date.now(),
    });
  }, [activeGift]);

  if (bannerOnly) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]}>
      {[activeCinematicGift, activeSmallGift]
        .filter((item): item is QueuedGift => item !== null)
        .map(activeGift => (
      <CinematicGiftEventRenderer
        key={`${activeGift.transactionId}:${activeGift.playbackAttempt ?? 0}`}
        visible={activeGift !== null}
        gift={activeGift?.presentation ?? null}
        quantity={activeGift?.quantity ?? 1}
        onVisualReady={() => {
          if (
            !activeGift ||
            paidPresentationSlotsRef.current !== playbackRoomSlots ||
            terminalPlaybackRef.current.has(activeGift)
          ) return;

          console.log('[GiftSyncTiming] Visual ready:', {
            transactionId: activeGift.transactionId,
            giftId: activeGift.presentation.id,
            roomMode,
            localTime: Date.now(),
          });

          if (activeGift.isDevPreview) return;

          const transactionIds =
            activeGift.comboTransactionIds ??
            [activeGift.transactionId];

          for (const transactionId of transactionIds) {

          console.log('[GalleryVisualReady]', {
            transactionId,
            giftId: activeGift.presentation.id,
          });

          // Record visual readiness for verified Gallery gifts.
          // Does not affect Gallery counts, coins or PK scores.
          if (
            galleryVisualAckPendingRef.current.has(transactionId) ||
            galleryVisualAckDoneRef.current.has(transactionId)
          ) continue;

          galleryVisualAckPendingRef.current.add(transactionId);

          void Promise.resolve(supabase.rpc(
            'ack_live_gallery_visual_ready',
            { p_transaction_id: transactionId }
          )).then(({ data, error }) => {
            if (error) {
              console.warn('[GalleryVisualReady] Ack failed:', error.message);
            } else if (data === true) {
              galleryVisualAckDoneRef.current.add(transactionId);
            } else {
              console.log('[GalleryVisualReady] Ack not authorized/applicable');
            }
          }).catch(error => {
            console.warn('[GalleryVisualReady] Ack error:', error);
          }).finally(() => {
            galleryVisualAckPendingRef.current.delete(transactionId);
          });
          }
        }}
        onDismiss={reason => {
          if (
            paidPresentationSlotsRef.current !== playbackRoomSlots ||
            terminalPlaybackRef.current.has(activeGift)
          ) {
            console.log('[GiftPlaybackGuard] Stale callback ignored:', {
              transactionId: activeGift.transactionId,
              attempt: activeGift.playbackAttempt ?? 0,
            });
            return;
          }

          terminalPlaybackRef.current.add(activeGift);

          console.warn('[GiftLifecycle] Renderer dismissed:', {
            transactionId: activeGift?.transactionId,
            giftId: activeGift?.presentation.id,
            time: Date.now(),
          });
          const completedId = activeGift?.transactionId;
          if (!completedId) return;

          const playbackAttempt = activeGift.playbackAttempt ?? 0;

          if (
            reason === 'gif-load-timeout' &&
            !activeGift.isDevPreview &&
            playbackAttempt < 1
          ) {
            console.warn('[GiftPlaybackRetry] Retrying:', {
              transactionId: completedId,
              giftId: activeGift.presentation.id,
              nextAttempt: playbackAttempt + 1,
            });

            setQueue(previous =>
              previous.map(item =>
                item.transactionId === completedId &&
                (item.playbackAttempt ?? 0) === playbackAttempt
                  ? {
                      ...item,
                      playbackAttempt: playbackAttempt + 1,
                    }
                  : item
              )
            );

            return;
          }

          if (
            reason === 'gif-load-timeout' &&
            !activeGift.isDevPreview
          ) {
            console.warn('[GiftPlaybackRetry] Exhausted:', {
              transactionId: completedId,
              giftId: activeGift.presentation.id,
              attempts: playbackAttempt + 1,
            });
          }

          if (!activeGift.isDevPreview) {
            const completedTransactions =
              activeGift.comboTransactionIds ??
              [completedId];

            let releasedCapacity = false;

            for (const id of completedTransactions) {
              if (paidPresentationSlotsRef.current.delete(id)) {
                releasedCapacity = true;
              }
            }

            if (releasedCapacity) {
              requestPaidRecoveryRef.current?.();
            }
          }

          setQueue(previous =>
            previous.filter(
              item =>
                item.transactionId !== completedId ||
                (item.playbackAttempt ?? 0) !== playbackAttempt
            )
          );
        }}
      />
        ))}


      <GifterLevelUpCelebration
        event={activeLevelUp}
        onComplete={eventId => {
          setActiveLevelUp(current =>
            current?.id === eventId ? null : current
          );
        }}
      />
    </View>
  );
}



