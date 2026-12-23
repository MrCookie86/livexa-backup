import React, { useEffect, useState } from 'react';
import {
  View, Text, Pressable, Modal, ScrollView,
  Image, TextInput, Switch, ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { supabase } from '../supabaseClient';
import {
  GIFT_STUDIO_CATALOG,
  type GiftPresentation,
} from './GiftStudioCatalog';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import { loadRemoteGiftCatalog } from './RemoteGiftCatalogEngine';
import { mapRemoteGift } from './RemoteGiftPresentationMapper';

export type LiveGoalDraft = {
  description: string;
  showOnLive: boolean;
  items: {
    gift_id: string;
    target_quantity: number;
  }[];
};

type GoalGift = {
  gift: GiftPresentation;
  price: number;
};

type Props = {
  visible: boolean;
  value: LiveGoalDraft | null;
  onClose: () => void;
  onSave: (draft: LiveGoalDraft | null) => void;
  visibilityEditable?: boolean;
};

export default function LivexaLiveGoalEditor({
  visible, value, onClose, onSave,
  visibilityEditable = true,
}: Props) {
  const [gifts, setGifts] = useState<GoalGift[]>([]);
  const [selected, setSelected] =
    useState<Record<string, string>>({});
  const [description, setDescription] = useState('');
  const [showOnLive, setShowOnLive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [category, setCategory] = useState('Popular');

  useEffect(() => {
    if (!visible) return;
    setSelected(Object.fromEntries(
      (value?.items ?? []).map(item => [
        item.gift_id, String(item.target_quantity),
      ])
    ));
    setDescription(value?.description ?? '');
    setShowOnLive(value?.showOnLive ?? true);
    setSearch('');
    setPickerOpen(false);
    setCategory('Popular');
  }, [visible, value]);

  useEffect(() => {
    if (!visible) return;
    let active = true;

    setLoading(true);
    setError('');
    setGifts([]);

    const load = async () => {
      try {
        const remote = await loadRemoteGiftCatalog();
        const catalog = new Map<string, GiftPresentation>();

        for (const gift of GIFT_STUDIO_CATALOG) {
          if (gift.sendable && gift.assetReady) {
            catalog.set(gift.id, gift);
          }
        }

        for (const record of remote) {
          const gift = mapRemoteGift(record);
          if (gift) catalog.set(gift.id, gift);
        }

        const ids = Array.from(catalog.keys());

        if (!ids.length) {
          throw new Error('No eligible gifts available.');
        }

        const { data, error: dbError } = await supabase
          .from('gift_catalog')
          .select('gift_id, coin_price')
          .in('gift_id', ids)
          .eq('enabled', true)
          .eq('sendable', true)
          .eq('asset_ready', true)
          .order('coin_price', { ascending: true });

        if (dbError) throw dbError;

        const result: GoalGift[] = [];

        for (const row of data ?? []) {
          const gift = catalog.get(row.gift_id);
          const price = Number(row.coin_price);

          if (gift && Number.isSafeInteger(price) && price > 0) {
            result.push({ gift, price });
          }
        }

        if (active) setGifts(result);
      } catch {
        if (active) setError('Unable to load gifts. Please retry.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => { active = false; };
  }, [visible, reload]);

  const selectedIds = Object.keys(selected);

  const categoryOrder = [
    'Popular', 'Standard', 'Luxury', 'Love',
    'Special', 'Exclusive', 'Legend',
  ];

  const availableCategories = Array.from(
    new Set(gifts.map(item => item.gift.category))
  );

  const categories = [
    ...categoryOrder.filter(c =>
      availableCategories.some(v => v === c)
    ),
    ...availableCategories.filter(c =>
      !categoryOrder.includes(c)
    ),
  ];

  const activeCategory = categories.includes(category)
    ? category
    : categories[0];

  const closeEditor = () => {
    if (pickerOpen) {
      setPickerOpen(false);
      setSearch('');
    } else {
      onClose();
    }
  };

  const valid = !loading && !error &&
    selectedIds.length > 0 &&
    selectedIds.length <= 3 &&
    selectedIds.every(id =>
      gifts.some(item => item.gift.id === id) &&
      /^\d{1,5}$/.test(selected[id]) &&
      Number(selected[id]) >= 1 &&
      Number(selected[id]) <= 99999
    );

  const toggleGift = (id: string) => {
    setSelected(previous => {
      const next = { ...previous };

      if (id in next) {
        delete next[id];
      } else if (Object.keys(next).length < 3) {
        next[id] = '10';
      }

      return next;
    });
  };

  const save = () => {
    if (!valid) return;

    onSave({
      description: description.trim(),
      showOnLive,
      items: selectedIds.map(id => ({
        gift_id: id,
        target_quantity: Number(selected[id]),
      })),
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={closeEditor}
    >
      <View style={s.overlay}>
        <View style={[
          s.sheet,
          { height: pickerOpen ? '88%' : '68%' },
        ]}>
          <View style={s.header}>
            <Text style={s.heading}>
              {pickerOpen ? 'Select gift' : 'LIVE goal'}
            </Text>
            <Pressable onPress={closeEditor} hitSlop={12}>
              <Text style={s.close}>
                {pickerOpen ? '‹' : '×'}
              </Text>
            </Pressable>
          </View>

          <Text style={s.muted}>
            Select up to 3 gifts ({selectedIds.length}/3)
          </Text>

          {pickerOpen && (
            <>
              <TextInput
                style={s.input}
                value={search}
                onChangeText={setSearch}
                placeholder="Search gifts"
                placeholderTextColor="#777777"
              />

              <View style={{ minHeight: 42, marginBottom: 8 }}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {categories.map(item => (
                    <Pressable
                      key={item}
                      onPress={() => {
                        setCategory(item);
                        setSearch('');
                      }}
                      style={{
                        paddingHorizontal: 13,
                        paddingVertical: 11,
                        borderBottomWidth: 2,
                        borderBottomColor:
                          activeCategory === item
                            ? '#19F45B'
                            : 'transparent',
                      }}
                    >
                      <Text style={{
                        color: activeCategory === item
                          ? '#19F45B' : '#AAAAAA',
                        fontSize: 14,
                        fontWeight: '700',
                      }}>
                        {item}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </>
          )}

          {loading && (
            <ActivityIndicator color="#19F45B" />
          )}

          {!!error && (
            <Pressable onPress={() => setReload(n => n + 1)}>
              <Text style={s.error}>{error} Tap to retry.</Text>
            </Pressable>
          )}

          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {pickerOpen && (
            <View style={s.grid}>
              {gifts.filter(({ gift }) =>
                gift.category === activeCategory &&
                gift.name.toLowerCase().includes(
                  search.trim().toLowerCase()
                )
              ).map(({ gift, price }) => {
                const checked = gift.id in selected;
                const source = gift.remoteAsset
                  ? { uri: gift.remoteAsset.thumbnailUri }
                  : getGiftThumbnailSource(gift.assetImageSource);

                return (
                  <Pressable
                    key={gift.id}
                    onPress={() => {
                      toggleGift(gift.id);
                      setPickerOpen(false);
                      setSearch('');
                    }}
                    disabled={checked || selectedIds.length >= 3}
                    style={[
                      s.tile,
                      checked && s.selectedTile,
                      !checked && selectedIds.length >= 3 &&
                        { opacity: 0.45 },
                    ]}
                  >
                    {source ? (
                      <Image
                        source={source}
                        style={s.thumbnail}
                        resizeMode="contain"
                      />
                    ) : (
                      <Text style={s.icon}>{gift.icon}</Text>
                    )}

                    <Text style={s.giftName} numberOfLines={1}>
                      {gift.name}
                    </Text>

                    <Text style={s.price}>{price} coins</Text>

                    {checked && (
                      <Text style={s.check}>✓</Text>
                    )}
                  </Pressable>
                );
              })}
            </View>

            )}

            {!pickerOpen && (
            <>
            {selectedIds.map(id => (
              <View key={id} style={s.quantityRow}>
                {(() => {
                  const gift = gifts.find(
                    x => x.gift.id === id
                  )?.gift;

                  if (!gift) return null;

                  const source = gift.remoteAsset
                    ? { uri: gift.remoteAsset.thumbnailUri }
                    : getGiftThumbnailSource(gift.assetImageSource);

                  return source ? (
                    <Image
                      source={source}
                      resizeMode="contain"
                      style={{ width: 42, height: 42 }}
                    />
                  ) : (
                    <Text style={{ fontSize: 28 }}>
                      {gift.icon}
                    </Text>
                  );
                })()}

                <Text style={s.quantityName} numberOfLines={1}>
                  {gifts.find(x => x.gift.id === id)?.gift.name ?? id}
                </Text>

                <Pressable
                  style={s.stepper}
                  onPress={() => setSelected(p => ({
                    ...p,
                    [id]: String(Math.max(1, (Number(p[id]) || 1) - 1)),
                  }))}
                >
                  <Text style={s.stepperText}>−</Text>
                </Pressable>

                <TextInput
                  style={s.quantityInput}
                  value={selected[id]}
                  keyboardType="number-pad"
                  maxLength={5}
                  onChangeText={text => setSelected(p => ({
                    ...p, [id]: text.replace(/\D/g, ''),
                  }))}
                />

                <Pressable
                  style={s.stepper}
                  onPress={() => setSelected(p => ({
                    ...p,
                    [id]: String(Math.min(99999, (Number(p[id]) || 0) + 1)),
                  }))}
                >
                  <Text style={s.stepperText}>+</Text>
                </Pressable>

                <Pressable
                  onPress={() => toggleGift(id)}
                  hitSlop={5}
                  style={{ padding: 5 }}
                >
                  <Text style={{
                    color: '#FF7777', fontSize: 23,
                  }}>×</Text>
                </Pressable>
              </View>
            ))}

            {selectedIds.length < 3 && (
              <Pressable
                disabled={loading || !!error}
                onPress={() => setPickerOpen(true)}
                style={{
                  borderWidth: 1,
                  borderColor: '#35463A',
                  borderRadius: 12,
                  padding: 15,
                  marginVertical: 12,
                  alignItems: 'center',
                  backgroundColor: '#18231B',
                }}
              >
                <Text style={{
                  color: '#19F45B',
                  fontWeight: '700',
                  fontSize: 15,
                }}>
                  + Add gift
                </Text>
              </Pressable>
            )}

            <TextInput
              style={[s.input, { minHeight: 65 }]}
              value={description}
              onChangeText={setDescription}
              maxLength={120}
              multiline
              placeholder="Add goal description (optional)"
              placeholderTextColor="#777777"
            />

            <Text style={s.counter}>{description.length}/120</Text>

            {visibilityEditable && (
              <View style={s.toggleRow}>
                <Text style={s.white}>Show on LIVE</Text>
                <Switch
                  value={showOnLive}
                  onValueChange={setShowOnLive}
                  trackColor={{ false: '#444444', true: '#19F45B' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            )}
            </>
            )}
          </ScrollView>

          {!pickerOpen && (
          <Pressable
            disabled={!valid}
            onPress={save}
            style={[s.save, !valid && { opacity: 0.4 }]}
          >
            <Text style={s.saveText}>Save goal</Text>
          </Pressable>
          )}

          {!pickerOpen && value && (
            <Pressable
              style={{ padding: 12, alignItems: 'center' }}
              onPress={() => onSave(null)}
            >
              <Text style={s.error}>Remove goal</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1, justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    height: '88%', backgroundColor: '#101113',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 16, paddingBottom: 24,
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 10,
  },
  heading: { color: '#FFFFFF', fontSize: 21, fontWeight: '700' },
  close: { color: '#BBBBBB', fontSize: 30 },
  muted: { color: '#AAAAAA', fontSize: 13, marginBottom: 10 },
  input: {
    backgroundColor: '#202124', color: '#FFFFFF',
    borderRadius: 10, padding: 12, marginVertical: 8,
  },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tile: {
    width: '32%', backgroundColor: '#202124',
    borderRadius: 12, borderWidth: 1, borderColor: '#303136',
    alignItems: 'center', padding: 8, marginBottom: 8,
  },
  selectedTile: {
    borderColor: '#19F45B', backgroundColor: '#15271B',
  },
  thumbnail: { width: 65, height: 65 },
  icon: { fontSize: 42, height: 65 },
  giftName: { color: '#FFFFFF', fontSize: 11, marginTop: 4 },
  price: { color: '#FFD455', fontSize: 11, marginTop: 3 },
  check: {
    position: 'absolute', top: 5, right: 7,
    color: '#19F45B', fontWeight: '700',
  },
  quantityRow: {
    flexDirection: 'row', alignItems: 'center',
    marginVertical: 6, gap: 6,
  },
  quantityName: { flex: 1, color: '#FFFFFF', fontWeight: '600' },
  stepper: { backgroundColor: '#252629', borderRadius: 8, padding: 10 },
  stepperText: { color: '#FFFFFF', fontSize: 18 },
  quantityInput: {
    width: 65, color: '#FFFFFF', textAlign: 'center',
    backgroundColor: '#202124', borderRadius: 8,
  },
  counter: { color: '#888888', fontSize: 11, textAlign: 'right' },
  toggleRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginVertical: 10,
  },
  white: { color: '#FFFFFF', fontWeight: '600' },
  save: {
    backgroundColor: '#19F45B', borderRadius: 12,
    alignItems: 'center', padding: 15, marginTop: 8,
  },
  saveText: { color: '#031008', fontSize: 16, fontWeight: '700' },
  error: { color: '#FF7777', fontSize: 13, textAlign: 'center' },
});