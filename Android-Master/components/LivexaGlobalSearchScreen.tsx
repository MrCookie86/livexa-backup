import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, Image,
  SafeAreaView, StatusBar, StyleSheet, ActivityIndicator,
  Alert, AppState, Keyboard, BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase } from '../supabaseClient';
import { resolveVideoPosts } from './LivexaVideoPrivacyEngine';
import { useLivexaWatchHistory } from './LivexaActivityEngine';

import {
  searchLivexa,
  getLivexaSearchHistory,
  recordLivexaSearch,
  clearLivexaSearchHistory,
  type SearchKind,
  type SearchRow,
  type LivexaSearchLiveTarget,
} from './LivexaGlobalSearchEngine';

type HistoryRow = Awaited<ReturnType<typeof getLivexaSearchHistory>>[number];

export function LivexaSearchHistoryPanel({
  userId, onSelect, filter = '', refreshKey = 0,
}: {
  userId: string;
  onSelect?: (query: string) => void;
  filter?: string;
  refreshKey?: number;
}) {
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const alive = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRows([]);
    setError(false);

    void getLivexaSearchHistory(userId)
      .then(data => {
        if (!cancelled) setRows(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [userId, refreshKey, revision]);

  const remove = async (query?: string) => {
    if (busy) return;
    setBusy(true);

    try {
      await clearLivexaSearchHistory(userId, query);

      if (alive.current) {
        setRevision(value => value + 1);
      }
    } catch {
      if (alive.current) {
        Alert.alert('Unable to update history', 'Please try again.');
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const visibleRows = rows.filter(row =>
    row.query.toLowerCase().includes(filter.trim().toLowerCase())
  );

  return (
    <View>
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>Recent searches</Text>

        {!!rows.length && (
          <Pressable
            disabled={busy}
            onPress={() => Alert.alert(
              'Clear search history?',
              'Your previous searches will be removed.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Clear',
                  style: 'destructive',
                  onPress: () => void remove(),
                },
              ]
            )}
          >
            <Text style={s.danger}>Clear all</Text>
          </Pressable>
        )}
      </View>

      {loading && <ActivityIndicator color="#19F45B" />}

      {error && (
        <Pressable onPress={() => setRevision(value => value + 1)}>
          <Text style={s.empty}>Unable to load history. Tap to retry.</Text>
        </Pressable>
      )}

      {!loading && !error && !visibleRows.length && (
        <Text style={s.empty}>
          {filter ? 'No matching recent searches.' : 'No recent searches.'}
        </Text>
      )}

      {visibleRows.map(row => (
        <View key={row.normalized_query} style={s.historyRow}>
          <Ionicons name="time-outline" size={21} color="#929BA9" />

          <Pressable
            style={{ flex: 1 }}
            disabled={!onSelect}
            onPress={() => onSelect?.(row.query)}
          >
            <Text style={s.resultTitle} numberOfLines={2}>{row.query}</Text>
            {!onSelect && (
              <Text style={s.muted}>
                {new Date(row.last_searched_at).toLocaleString()}
              </Text>
            )}
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={() => void remove(row.query)}
            style={s.iconButton}
            accessibilityLabel="Remove search"
          >
            <Ionicons name="close" size={19} color="#929BA9" />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const FILTERS: { key: SearchKind; label: string }[] = [
  { key: 'users', label: 'Users' },
  { key: 'videos', label: 'Videos' },
  { key: 'live', label: 'LIVE' },
  { key: 'hashtags', label: 'Hashtags' },
];

function SearchVideoPlayer({ id, uri }: { id: string; uri: string }) {
  const recordFrame = useLivexaWatchHistory(id);

  const player = useVideoPlayer(uri, p => {
    p.loop = false;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={{ flex: 1 }}
      contentFit="contain"
      nativeControls
      onFirstFrameRender={recordFrame}
    />
  );
}

function ResultRow({
  row, kind, onPress,
}: {
  row: SearchRow;
  kind: SearchKind;
  onPress: () => void;
}) {
  const video = kind === 'videos' || kind === 'hashtags';
  const source = video ? row.thumbnail : row.avatar_url;
  const image = source && /^https?:\/\//i.test(source) ? source : null;

  return (
    <Pressable style={s.result} onPress={onPress}>
      <View style={[s.picture, video && s.videoPicture]}>
        {image ? (
          <Image source={{ uri: image }} style={{ width: '100%', height: '100%' }} />
        ) : (
          <Ionicons
            name={video ? 'videocam-outline' : 'person-outline'}
            size={25}
            color="#19F45B"
          />
        )}
      </View>

      <View style={{ flex: 1 }}>
        <Text style={s.resultTitle} numberOfLines={2}>
          {video ? row.caption || 'Video' : row.display_name || row.username}
        </Text>

        {!!row.username && (
          <Text style={s.muted}>@{row.username}</Text>
        )}

        {kind === 'live' && <Text style={s.live}>LIVE NOW</Text>}
      </View>

      <Ionicons name="chevron-forward" size={18} color="#798492" />
    </Pressable>
  );
}

export default function LivexaGlobalSearchScreen({
  userId, onClose, onOpenProfile, onOpenLive,
}: {
  userId: string;
  onClose: () => void;
  onOpenProfile: (id: string) => void;
  onOpenLive: (target: LivexaSearchLiveTarget) => void;
}) {
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const [kind, setKind] = useState<SearchKind>('users');
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [historyRefresh, setHistoryRefresh] = useState(0);

  const [result, setResult] = useState<{
    key: string;
    rows: SearchRow[];
    more: boolean;
  } | null>(null);

  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<SearchRow[]>([]);
  const [opening, setOpening] = useState(false);
  const [video, setVideo] = useState<{ id: string; uri: string } | null>(null);

  const pendingHistory = useRef<string | null>(null);
  const openToken = useRef(0);
  const alive = useRef(true);

  const editing = input.trim() !== term;
  const key = `${term}:${kind}:${page}:${revision}`;
  const loading = !!term && !error && result?.key !== key;
  const rows = result?.key === key ? result.rows : [];

  useEffect(() => {
    alive.current = true;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id !== userId) {
        openToken.current++;
        setVideo(null);
        setResult(null);
        setSuggestions([]);
        onClose();
      }
    });

    const listener = AppState.addEventListener('change', state => {
      openToken.current++;
      setOpening(false);
      setVideo(null);

      if (state === 'active') {
        setRevision(value => value + 1);
      }
    });

    return () => {
      alive.current = false;
      openToken.current++;
      data.subscription.unsubscribe();
      listener.remove();
    };
  }, [userId]);

  const goBack = () => {
    openToken.current++;
    setOpening(false);

    if (video) {
      setVideo(null);
    } else {
      Keyboard.dismiss();
      onClose();
    }
  };

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });

    return () => listener.remove();
  }, [video, onClose]);

  const submit = (query = input) => {
    const cleaned = query.trim().slice(0, 80);
    if (!cleaned || cleaned === '@' || cleaned === '#') return;

    Keyboard.dismiss();
    setSuggestions([]);
    setInput(cleaned);
    setTerm(cleaned);
    setPage(0);
    setResult(null);
    setError('');

    if (cleaned.startsWith('#')) setKind('hashtags');

    pendingHistory.current = cleaned;
    setRevision(value => value + 1);
  };

  useEffect(() => {
    if (!term) return;

    let cancelled = false;

    setError('');
    setResult(null);

    void (async () => {
      try {
        const found = await searchLivexa(userId, term, kind, page);

        if (cancelled) return;

        setResult({
          key,
          rows: found.slice(0, 25),
          more: found.length > 25,
        });

        if (pendingHistory.current === term) {
          pendingHistory.current = null;

          try {
            await recordLivexaSearch(userId, term);
            if (!cancelled) setHistoryRefresh(value => value + 1);
          } catch {
            if (!cancelled) {
              Alert.alert('Search history', 'Results loaded, but history could not be saved.');
            }
          }
        }
      } catch {
        if (!cancelled) {
          setError('Search could not be completed. Please try again.');
        }
      }
    })();

    return () => { cancelled = true; };
  }, [term, kind, page, revision, userId]);

  useEffect(() => {
    const query = input.trim();
    setSuggestions([]);

    if (
      !editing || query.length < 2 ||
      query.startsWith('#')
    ) return;

    let cancelled = false;

    const timer = setTimeout(() => {
      void searchLivexa(userId, query, 'users', 0, 5)
        .then(data => {
          if (!cancelled) setSuggestions(data);
        })
        .catch(() => {});
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [input, term, userId]);

  const openResult = async (row: SearchRow) => {
    if (opening) return;

    if (kind === 'users') {
      onOpenProfile(row.owner_id);
      return;
    }

    if (kind === 'live') {
      if (row.room_name) {
        onOpenLive({
          userId,
          roomId: row.result_id,
          hostId: row.owner_id,
          roomName: row.room_name,
        });
      }
      return;
    }

    const token = ++openToken.current;
    setOpening(true);

    try {
      const { data, error: postError } = await supabase
        .from('posts')
        .select('id,video_url,thumbnail_url,video_object_path,thumbnail_object_path')
        .eq('id', row.result_id)
        .maybeSingle();

      if (postError || !data) throw new Error('Video unavailable');

      const [resolved] = await resolveVideoPosts([data]);
      const { data: auth } = await supabase.auth.getSession();

      if (
        !alive.current ||
        token !== openToken.current ||
        auth.session?.user.id !== userId ||
        AppState.currentState !== 'active'
      ) return;

      if (!resolved?.video_url) throw new Error('Video unavailable');

      setVideo({ id: row.result_id, uri: resolved.video_url });
    } catch {
      if (alive.current && token === openToken.current) {
        Alert.alert('Video unavailable', 'This video is no longer accessible.');
      }
    } finally {
      if (alive.current && token === openToken.current) {
        setOpening(false);
      }
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" />

      <View style={s.header}>
        <Pressable onPress={goBack} style={s.iconButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </Pressable>

        {video ? (
          <Text style={s.title}>Video</Text>
        ) : (
          <>
            <View style={s.searchBox}>
              <Ionicons name="search-outline" color="#929BA9" size={20} />

              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="Search LIVEXA"
                placeholderTextColor="#798492"
                returnKeyType="search"
                onSubmitEditing={() => submit()}
                autoCorrect={false}
                autoCapitalize="none"
                maxLength={80}
                style={s.input}
              />

              {!!input && (
                <Pressable onPress={() => {
                  setInput('');
                  setTerm('');
                  setError('');
                  setSuggestions([]);
                  setResult(null);
                  pendingHistory.current = null;
                }}>
                  <Ionicons name="close-circle" color="#929BA9" size={19} />
                </Pressable>
              )}
            </View>

            <Pressable onPress={() => submit()} style={s.searchButton}>
              <Text style={s.searchButtonText}>Search</Text>
            </Pressable>
          </>
        )}
      </View>

      {video ? (
        <SearchVideoPlayer key={video.id} id={video.id} uri={video.uri} />
      ) : (
        <>
          {!!term && !editing && (
            <View style={s.filters}>
              {FILTERS.map(filter => (
                <Pressable
                  key={filter.key}
                  style={[s.filter, kind === filter.key && s.activeFilter]}
                  onPress={() => {
                    setKind(filter.key);
                    setPage(0);
                    setError('');
                  }}
                >
                  <Text style={[
                    s.filterText,
                    kind === filter.key && { color: '#19F45B' },
                  ]}>{filter.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16 }}
          >
            {!term || editing ? (
              <>
                {!!suggestions.length && (
                  <View style={{ marginBottom: 18 }}>
                    <Text style={s.sectionTitle}>Matching users</Text>

                    {suggestions.map(row => (
                      <ResultRow
                        key={row.result_id}
                        row={row}
                        kind="users"
                        onPress={() => {
                          setKind('users');
                          submit(row.username ? `@${row.username}` : row.display_name || input);
                        }}
                      />
                    ))}
                  </View>
                )}

                <LivexaSearchHistoryPanel
                  userId={userId}
                  filter={input}
                  refreshKey={historyRefresh}
                  onSelect={submit}
                />
              </>
            ) : (
              <>
                {(loading || opening) && (
                  <ActivityIndicator color="#19F45B" style={{ margin: 20 }} />
                )}

                {!!error && (
                  <Pressable onPress={() => setRevision(value => value + 1)}>
                    <Text style={s.empty}>{error} Tap to retry.</Text>
                  </Pressable>
                )}

                {!loading && !error && !rows.length && (
                  <Text style={s.empty}>No matching results.</Text>
                )}

                {rows.map(row => (
                  <ResultRow
                    key={row.result_id}
                    row={row}
                    kind={kind}
                    onPress={() => void openResult(row)}
                  />
                ))}

                {!loading && !error && (page > 0 || result?.more) && (
                  <View style={s.pagination}>
                    <Pressable
                      disabled={page === 0}
                      onPress={() => setPage(value => Math.max(0, value - 1))}
                    >
                      <Text style={s.link}>Previous</Text>
                    </Pressable>

                    <Text style={s.muted}>Page {page + 1}</Text>

                    <Pressable
                      disabled={!result?.more || page >= 40}
                      onPress={() => setPage(value => value + 1)}
                    >
                      <Text style={s.link}>Next</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1, backgroundColor: '#080B12',
    paddingTop: StatusBar.currentHeight ?? 0,
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    minHeight: 66, paddingHorizontal: 10, gap: 8,
    borderBottomWidth: 1, borderBottomColor: '#252C38',
  },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  iconButton: {
    width: 34, height: 42,
    alignItems: 'center', justifyContent: 'center',
  },
  searchBox: {
    flex: 1, height: 45, borderRadius: 14,
    backgroundColor: '#141923',
    borderWidth: 1, borderColor: '#252C38',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, gap: 7,
  },
  input: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  searchButton: {
    backgroundColor: '#19F45B',
    borderRadius: 12, padding: 11,
  },
  searchButtonText: { color: '#080B12', fontWeight: '800', fontSize: 13 },
  filters: {
    flexDirection: 'row', gap: 6,
    paddingHorizontal: 12, paddingTop: 14,
  },
  filter: {
    flex: 1, paddingVertical: 12, alignItems: 'center',
    backgroundColor: '#141923', borderRadius: 12,
    borderWidth: 1, borderColor: '#252C38',
  },
  activeFilter: { backgroundColor: '#12241C', borderColor: '#19F45B' },
  filterText: { fontSize: 13, color: '#929BA9', fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 15,
  },
  sectionTitle: { color: '#F5F7FA', fontSize: 16, fontWeight: '800' },
  muted: { color: '#929BA9', fontSize: 12, marginTop: 4 },
  danger: { color: '#FF6179', fontWeight: '700', fontSize: 13 },
  link: { color: '#19F45B', fontWeight: '700' },
  empty: { color: '#929BA9', textAlign: 'center', paddingVertical: 28 },
  historyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#252C38',
    minHeight: 56,
  },
  result: {
    flexDirection: 'row', alignItems: 'center',
    gap: 12, padding: 12, marginBottom: 9,
    borderRadius: 15, backgroundColor: '#141923',
    borderWidth: 1, borderColor: '#252C38',
  },
  picture: {
    width: 55, height: 55, borderRadius: 28,
    backgroundColor: '#12241C', overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  videoPicture: { width: 61, height: 78, borderRadius: 10 },
  resultTitle: { color: '#F5F7FA', fontSize: 14, fontWeight: '600' },
  live: { color: '#FF536D', fontWeight: '800', marginTop: 7, fontSize: 11 },
  pagination: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 20,
  },
});