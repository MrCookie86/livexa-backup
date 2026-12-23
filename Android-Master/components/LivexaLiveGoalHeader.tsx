import LivexaLiveGoalCelebration from './LivexaLiveGoalCelebration';
import LivexaLiveGoalEditor, {
  type LiveGoalDraft,
} from './LivexaLiveGoalEditor';
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Image, Pressable,
  Modal, ScrollView, StyleSheet, Alert,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { supabase } from '../supabaseClient';
import {
  useLivexaLiveGoal,
  type LiveGoalItem,
} from './LivexaLiveGoalEngine';
import { GIFT_STUDIO_CATALOG } from './GiftStudioCatalog';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import { loadRemoteGiftCatalog } from './RemoteGiftCatalogEngine';

type Props = {
  roomId?: string | null;
  roomName?: string | null;
  isHost?: boolean;
};

export default function LivexaLiveGoalHeader({
  roomId,
  roomName,
  isHost = false,
}: Props) {
  const [resolved, setResolved] = useState<{
    name: string;
    id: string;
  } | null>(null);

  const [detailsOpen, setDetailsOpen] = useState(false);

  // LIVEXA_LIVE_GOAL_MANAGEMENT_V1
  const [editDraft, setEditDraft] =
    useState<LiveGoalDraft | null>(null);

  const [managementBusy, setManagementBusy] = useState(false);
  const managementBusyRef = useRef(false);
  const [remoteImages, setRemoteImages] =
    useState<Record<string, string>>({});

  useEffect(() => {
    setResolved(null);

    if (roomId || !roomName) return;

    let active = true;

    const resolveRoom = async () => {
      try {
        const { data, error } = await supabase
          .from('live_rooms')
          .select('id')
          .eq('room_name', roomName)
          .eq('status', 'active')
          .maybeSingle();

        if (error) throw error;

        if (active && data?.id) {
          setResolved({
            name: roomName,
            id: data.id,
          });
        }
      } catch (error) {
        console.warn('[LiveGoalHeader] Room unavailable:', error);
      }
    };

    void resolveRoom();

    return () => { active = false; };
  }, [roomId, roomName]);

  const effectiveRoomId = roomId ??
    (resolved?.name === roomName ? resolved?.id : null);

  const { goal, refresh } = useLivexaLiveGoal(effectiveRoomId);

  useEffect(() => {
    setDetailsOpen(false);
    setEditDraft(null);
  }, [effectiveRoomId]);

  const remoteGiftKey = (goal?.items ?? [])
    .filter(item =>
      !GIFT_STUDIO_CATALOG.some(gift =>
        gift.id === item.gift_id
      )
    )
    .map(item => item.gift_id)
    .sort()
    .join(',');

  useEffect(() => {
    setRemoteImages({});

    if (!remoteGiftKey) return;

    let active = true;

    void loadRemoteGiftCatalog()
      .then(gifts => {
        if (!active) return;

        const ids = new Set(remoteGiftKey.split(','));
        const images: Record<string, string> = {};

        for (const gift of gifts) {
          if (ids.has(gift.gift_id)) {
            images[gift.gift_id] = gift.thumbnailUri;
          }
        }

        setRemoteImages(images);
      })
      .catch(error => {
        console.warn('[LiveGoalHeader] Thumbnails unavailable:', error);
      });

    return () => { active = false; };
  }, [remoteGiftKey]);

  const renderGift = (item: LiveGoalItem, size: number) => {
    const local = GIFT_STUDIO_CATALOG.find(
      gift => gift.id === item.gift_id
    );

    const source = remoteImages[item.gift_id]
      ? { uri: remoteImages[item.gift_id] }
      : local
        ? getGiftThumbnailSource(local.assetImageSource)
        : null;

    return source ? (
      <Image
        source={source}
        resizeMode="contain"
        style={{ width: size, height: size }}
      />
    ) : (
      <Ionicons
        name="gift-outline"
        size={size}
        color="#19F45B"
      />
    );
  };

  if (
    !goal ||
    goal.status !== 'active' ||
    (!goal.show_on_live && !isHost) ||
    !goal.items.length
  ) {
    return null;
  }

  const openGoalEditor = () => {
    if (!isHost || managementBusyRef.current) return;

    setDetailsOpen(false);

    setEditDraft({
      description: goal.description,
      showOnLive: goal.show_on_live,
      items: goal.items.map(item => ({
        gift_id: item.gift_id,
        target_quantity: item.target_quantity,
      })),
    });
  };

  const controlGoal = async (
    action: 'show' | 'hide' | 'end'
  ) => {
    if (
      !isHost ||
      !effectiveRoomId ||
      managementBusyRef.current
    ) return;

    managementBusyRef.current = true;
    setManagementBusy(true);

    try {
      const { data, error } = await supabase.rpc(
        'livexa_control_live_goal',
        {
          p_live_room_id: effectiveRoomId,
          p_action: action,
        }
      );

      if (error) throw error;

      if (data !== true) {
        throw new Error('Goal update not confirmed');
      }

      if (action === 'end') {
        setDetailsOpen(false);
        setEditDraft(null);
      }

      refresh();
    } catch (error: any) {
      Alert.alert(
        'LIVE Goal',
        error?.message ?? 'Unable to update goal.'
      );
    } finally {
      managementBusyRef.current = false;
      setManagementBusy(false);
    }
  };

  const confirmEndGoal = () => {
    Alert.alert(
      'End LIVE Goal?',
      'Gift counting will stop. Your LIVE will continue. This goal cannot be restarted in the current LIVE.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End goal',
          style: 'destructive',
          onPress: () => { void controlGoal('end'); },
        },
      ]
    );
  };

  const saveLiveGoal = async (
    draft: LiveGoalDraft | null
  ) => {
    if (!isHost || managementBusyRef.current) return;

    if (!draft) {
      confirmEndGoal();
      return;
    }

    if (!effectiveRoomId) return;

    managementBusyRef.current = true;
    setManagementBusy(true);

    try {
      const { data, error } = await supabase.rpc(
        'livexa_edit_live_goal',
        {
          p_live_room_id: effectiveRoomId,
          p_description: draft.description,
          p_items: draft.items,
        }
      );

      if (error) throw error;

      if (data !== true) {
        throw new Error('Goal editing not confirmed');
      }

      setEditDraft(null);
      refresh();
    } catch (error: any) {
      Alert.alert(
        'LIVE Goal',
        error?.message ?? 'Unable to save goal.'
      );
    } finally {
      managementBusyRef.current = false;
      setManagementBusy(false);
    }
  };

  const firstGift = goal.items[0];

  const complete = goal.items.every(item =>
    item.received_quantity >= item.target_quantity
  );

  return (
    <>
      <LivexaLiveGoalCelebration
        key={goal.goal_id}
        goal={goal}
      />

      <Pressable
        style={s.badge}
        onPress={() => setDetailsOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="View LIVE Goal progress"
      >
        <Text style={{ fontSize: 19, lineHeight: 23 }}>🎯</Text>

        <Text
          style={s.badgeCount}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
        >
          {firstGift.received_quantity}/{firstGift.target_quantity}
        </Text>

        <Ionicons
          name={complete ? 'checkmark-circle' : 'chevron-forward'}
          size={12}
          color="#19F45B"
        />
      </Pressable>

      <Modal
        visible={detailsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailsOpen(false)}
      >
        <View style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.headingRow}>
              <Text style={s.heading}>LIVE Goal</Text>

              <Pressable
                onPress={() => setDetailsOpen(false)}
                hitSlop={12}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color="#FFFFFF"
                />
              </Pressable>
            </View>

            {!!goal.description && (
              <Text style={s.description}>
                {goal.description}
              </Text>
            )}

            {isHost && !goal.show_on_live && (
              <Text style={s.description}>
                Hidden from viewers
              </Text>
            )}

            <ScrollView
              showsVerticalScrollIndicator={false}
            >
              {goal.items.map(item => {
                const progress = Math.min(
                  100,
                  Math.max(
                    0,
                    item.received_quantity /
                      item.target_quantity * 100
                  )
                );

                const done = item.received_quantity >=
                  item.target_quantity;

                return (
                  <View
                    key={item.gift_id}
                    style={s.item}
                  >
                    {renderGift(item, 56)}

                    <View style={{ flex: 1 }}>
                      <View style={s.itemHeading}>
                        <Text
                          style={[s.giftName, { flex: 1 }]}
                          numberOfLines={1}
                        >
                          {item.display_name}
                        </Text>

                        <Text style={[
                          s.count,
                          done && { color: '#19F45B' },
                        ]}>
                          {item.received_quantity}/
                          {item.target_quantity}
                        </Text>
                      </View>

                      <View style={s.progressTrack}>
                        <View style={{
                          height: 6,
                          width: `${progress}%`,
                          backgroundColor: '#19F45B',
                          borderRadius: 3,
                        }} />
                      </View>
                    </View>

                    {done && (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color="#19F45B"
                      />
                    )}
                  </View>
                );
              })}
            </ScrollView>

            {isHost && (
              <View style={s.managementPanel}>
                <Pressable
                  disabled={managementBusy}
                  onPress={openGoalEditor}
                  style={s.managementButton}
                >
                  <Ionicons
                    name="create-outline"
                    size={21}
                    color="#19F45B"
                  />
                  <Text style={s.managementText}>Edit goal</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color="#AAAAAA"
                  />
                </Pressable>

                <Pressable
                  disabled={managementBusy}
                  onPress={() => {
                    void controlGoal(
                      goal.show_on_live ? 'hide' : 'show'
                    );
                  }}
                  style={s.managementButton}
                >
                  <Ionicons
                    name={goal.show_on_live
                      ? 'eye-off-outline'
                      : 'eye-outline'}
                    size={21}
                    color="#FFFFFF"
                  />

                  <Text style={s.managementText}>
                    {goal.show_on_live ? 'Hide goal' : 'Show goal'}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={managementBusy}
                  onPress={confirmEndGoal}
                  style={s.managementButton}
                >
                  <Ionicons
                    name="flag-outline"
                    size={21}
                    color="#FF6666"
                  />

                  <Text style={[
                    s.managementText,
                    { color: '#FF6666' },
                  ]}>
                    End goal
                  </Text>
                </Pressable>

                {managementBusy && (
                  <Text style={s.description}>
                    Updating goal...
                  </Text>
                )}
              </View>
            )}

            {complete && (
              <Text style={s.completed}>
                Goal completed!
              </Text>
            )}
          </View>
        </View>
      </Modal>

      {isHost && editDraft && (
        <LivexaLiveGoalEditor
          visible={true}
          value={editDraft}
          visibilityEditable={false}
          onClose={() => {
            if (!managementBusyRef.current) {
              setEditDraft(null);
            }
          }}
          onSave={draft => {
            void saveLiveGoal(draft);
          }}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 88,
    left: '50%',
    transform: [{ translateX: -43 }],
    width: 86,
    height: 30,
    borderRadius: 15,
    zIndex: 42,
    elevation: 4,
    backgroundColor: 'rgba(8,18,12,0.88)',
    borderColor: 'rgba(25,244,91,0.45)',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    gap: 3,
  },
  badgeCount: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.60)',
  },
  sheet: {
    maxHeight: '65%',
    backgroundColor: '#101619',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
  },
  description: {
    color: '#AAB5BC',
    fontSize: 14,
    marginBottom: 12,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C2428',
    borderRadius: 14,
    padding: 10,
    gap: 12,
    marginBottom: 10,
  },
  itemHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  giftName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  count: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#394348',
    borderRadius: 3,
    overflow: 'hidden',
  },
  managementPanel: {
    borderTopWidth: 1,
    borderTopColor: '#303B40',
    marginTop: 12,
    paddingTop: 6,
  },
  managementButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 6,
  },
  managementText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  completed: {
    color: '#19F45B',
    fontWeight: '800',
    textAlign: 'center',
    paddingTop: 10,
  },
});