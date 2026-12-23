import React, { useEffect, useState } from 'react';
import {
  View, Text, Pressable, Modal, SafeAreaView, TextInput,
  ScrollView, StyleSheet, StatusBar, Image,
  ActivityIndicator, Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

export type LivexaTaggedPerson = {
  target_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

type Kind = 'video' | 'photo';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function LivexaTagPicker({
  selected,
  onChange,
  enabled = true,
}: {
  selected: LivexaTaggedPerson[];
  onChange: (people: LivexaTaggedPerson[]) => void;
  enabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<LivexaTaggedPerson[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setRows([]);
    setError(false);

    if (!open || !enabled) return;

    let cancelled = false;
    setLoading(true);

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { data: auth } = await supabase.auth.getSession();
          const uid = auth.session?.user.id;

          if (!uid) throw new Error('Sign in required');

          const { data, error: searchError } = await supabase.rpc(
            'livexa_search_tag_targets',
            {
              p_expected_user_id: uid,
              p_query: query.trim(),
            }
          );

          const { data: current } = await supabase.auth.getSession();

          if (cancelled || current.session?.user.id !== uid) return;
          if (searchError) throw searchError;

          setRows((data ?? []) as LivexaTaggedPerson[]);
        } catch {
          if (!cancelled) setError(true);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, enabled, query]);

  const toggle = (person: LivexaTaggedPerson) => {
    if (!enabled) return;

    if (selected.some(row => row.target_id === person.target_id)) {
      onChange(selected.filter(row => row.target_id !== person.target_id));
    } else if (selected.length < 10) {
      onChange([...selected, person]);
    }
  };

  const close = () => {
    Keyboard.dismiss();
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable
        disabled={!enabled}
        onPress={() => setOpen(true)}
        style={[s.pickerButton, !enabled && { opacity: 0.5 }]}
      >
        <Ionicons name="people-outline" size={22} color="#19F45B" />

        <View style={{ flex: 1 }}>
          <Text style={s.name}>Tag people</Text>
          {!!selected.length && (
            <Text style={s.muted} numberOfLines={1}>
              {selected.map(person => `@${person.username}`).join(', ')}
            </Text>
          )}
        </View>

        <Text style={s.muted}>{selected.length}/10</Text>
        <Ionicons name="chevron-forward" size={18} color="#929BA9" />
      </Pressable>

      <Modal
        visible={open && enabled}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={close}
      >
        <SafeAreaView style={s.root}>
          <StatusBar barStyle="light-content" />

          <View style={s.header}>
            <Pressable onPress={close} style={s.iconButton}>
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </Pressable>

            <Text style={s.title}>Tag people</Text>

            <Pressable onPress={close} style={s.done}>
              <Text style={s.doneText}>Done</Text>
            </Pressable>
          </View>

          <View style={s.search}>
            <Ionicons name="search-outline" size={21} color="#929BA9" />

            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search username or name"
              placeholderTextColor="#929BA9"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={80}
              style={s.input}
            />
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16 }}
          >
            {!!selected.length && (
              <View style={s.selected}>
                {selected.map(person => (
                  <Pressable
                    key={person.target_id}
                    style={s.chip}
                    onPress={() => toggle(person)}
                  >
                    <Text style={s.chipText}>@{person.username}</Text>
                    <Ionicons name="close" size={16} color="#19F45B" />
                  </Pressable>
                ))}
              </View>
            )}

            <Text style={s.muted}>{selected.length} of 10 selected</Text>

            {loading && (
              <ActivityIndicator color="#19F45B" style={{ margin: 20 }} />
            )}

            {error && (
              <Text style={s.empty}>Unable to load accounts. Try another search.</Text>
            )}

            {!loading && !error && !rows.length && (
              <Text style={s.empty}>No eligible accounts found.</Text>
            )}

            {rows.map(person => {
              const checked = selected.some(row => row.target_id === person.target_id);

              return (
                <Pressable
                  key={person.target_id}
                  disabled={!checked && selected.length >= 10}
                  style={s.row}
                  onPress={() => toggle(person)}
                >
                  <View style={s.avatar}>
                    {person.avatar_url && /^https?:\/\//i.test(person.avatar_url) ? (
                      <Image source={{ uri: person.avatar_url }} style={s.image} />
                    ) : (
                      <Ionicons name="person-outline" size={22} color="#19F45B" />
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>
                      {person.display_name || person.username}
                    </Text>
                    <Text style={s.muted}>@{person.username}</Text>
                  </View>

                  <Ionicons
                    name={checked ? 'checkmark-circle' : 'ellipse-outline'}
                    size={25}
                    color={checked ? '#19F45B' : '#798492'}
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

export function LivexaTaggedPeople({
  kind,
  sourceId,
  onOpenProfile,
}: {
  kind: Kind;
  sourceId: string;
  onOpenProfile?: (id: string) => void;
}) {
  const key = `${kind}:${sourceId}`;

  const [result, setResult] = useState<{
    key: string;
    rows: LivexaTaggedPerson[];
  } | null>(null);

  useEffect(() => {
    setResult(null);

    if (!UUID.test(sourceId)) return;

    let cancelled = false;

    void (async () => {
      try {
        const { data: auth } = await supabase.auth.getSession();
        const uid = auth.session?.user.id;
        if (!uid) return;

        const { data, error } = await supabase.rpc(
          'livexa_get_post_tags',
          { p_kind: kind, p_source_id: sourceId }
        );

        const { data: current } = await supabase.auth.getSession();

        if (!cancelled && !error && current.session?.user.id === uid) {
          setResult({ key, rows: (data ?? []) as LivexaTaggedPerson[] });
        }
      } catch {
        // Tag loading must never interrupt post playback.
      }
    })();

    return () => { cancelled = true; };
  }, [key]);

  const rows = result?.key === key ? result.rows : [];

  if (!rows.length) return null;

  const openVerified = async (id: string) => {
    try {
      const { data, error } = await supabase.rpc(
        'livexa_get_post_tags',
        { p_kind: kind, p_source_id: sourceId }
      );

      if (
        !error &&
        ((data ?? []) as LivexaTaggedPerson[]).some(row => row.target_id === id)
      ) {
        onOpenProfile?.(id);
      }
    } catch {}
  };

  return (
    <View style={s.feedTags}>
      <Ionicons name="people-outline" size={16} color="#19F45B" />

      <Text style={s.tagLabel}>With </Text>

      {rows.map((person, index) => (
        <Text
          key={person.target_id}
          style={s.profileLink}
          onPress={() => void openVerified(person.target_id)}
        >
          @{person.username}{index < rows.length - 1 ? ', ' : ''}
        </Text>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B12',
    paddingTop: StatusBar.currentHeight ?? 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    minHeight: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#252C38',
  },
  iconButton: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
  },
  done: {
    backgroundColor: '#19F45B',
    paddingVertical: 10,
    paddingHorizontal: 17,
    borderRadius: 12,
  },
  doneText: { color: '#080B12', fontWeight: '800' },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    marginVertical: 6,
    borderRadius: 12,
    backgroundColor: '#141923',
    borderWidth: 1,
    borderColor: '#252C38',
  },
  search: {
    margin: 16,
    paddingHorizontal: 12,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#141923',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#252C38',
  },
  input: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#252C38',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#12241C',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  name: { color: '#F5F7FA', fontSize: 14, fontWeight: '700' },
  muted: { color: '#929BA9', fontSize: 12, marginTop: 3 },
  empty: { color: '#929BA9', textAlign: 'center', marginTop: 35 },
  selected: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#12241C',
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  chipText: { color: '#19F45B', fontSize: 12, fontWeight: '700' },
  feedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 3,
    marginTop: 6,
  },
  tagLabel: { color: '#FFFFFF', fontSize: 12 },
  profileLink: { color: '#19F45B', fontSize: 12, fontWeight: '700' },
});