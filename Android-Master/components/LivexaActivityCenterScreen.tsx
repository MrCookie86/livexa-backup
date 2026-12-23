import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, Modal, SafeAreaView,
  StatusBar, StyleSheet, FlatList, ScrollView, ActivityIndicator,
  Alert, AppState,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase } from '../supabaseClient';
import { resolveVideoPosts } from './LivexaVideoPrivacyEngine';
import { LivexaSearchHistoryPanel } from './LivexaGlobalSearchScreen';
import {
  clearWatchHistory,
  useLivexaWatchHistory,
} from './LivexaActivityEngine';

type Tab = 'watch' | 'comments';

type Entry = {
  id: string;
  postId: string;
  date: string;
  comment?: string;
  caption?: string;
  available: boolean;
};

type HistoryResult = {
  key: string;
  rows: Entry[];
  more: boolean;
};

type Playback = {
  id: string;
  uri: string;
};

const PAGE = 30;

function HistoryPlayer({ video }: { video: Playback }) {
  const recordFrame = useLivexaWatchHistory(video.id);

  const player = useVideoPlayer(video.uri, p => {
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

export default function LivexaActivityCenterScreen({
  onClose,
}: {
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>('watch');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<HistoryResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [video, setVideo] = useState<Playback | null>(null);

  const owner = useRef<string | null>(null);
  const openToken = useRef(0);

  const resultKey = `${userId}:${tab}:${page}:${revision}`;

  const rows = result?.key === resultKey ? result.rows : [];
  const loading = !!userId && !error && result?.key !== resultKey;

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const next = session?.user.id ?? null;

        if (owner.current !== next) {
          owner.current = next;
          setHistoryOpen(false);
          openToken.current++;
          setVideo(null);
          setOpening(false);
          setResult(null);
          setError('');
          setPage(0);
          setBusy(false);
          setUserId(next);
        }

        setAuthReady(true);
      }
    );

    const app = AppState.addEventListener('change', state => {
      openToken.current++;
      setVideo(null);
      setOpening(false);

      if (state === 'active') {
        setRevision(value => value + 1);
      }
    });

    return () => {
      owner.current = null;
      openToken.current++;
      data.subscription.unsubscribe();
      app.remove();
    };
  }, []);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    setError('');
    setResult(null);

    const load = async () => {
      try {
        const start = page * PAGE;
        let entries: Entry[];

        if (tab === 'watch') {
          const { data, error: queryError } = await supabase
            .from('livexa_watch_history')
            .select('post_id,last_watched_at')
            .eq('user_id', userId)
            .order('last_watched_at', { ascending: false })
            .order('post_id')
            .range(start, start + PAGE);

          if (queryError) throw queryError;

          entries = (data ?? []).map(row => ({
            id: row.post_id,
            postId: row.post_id,
            date: row.last_watched_at,
            available: false,
          }));
        } else {
          const { data, error: queryError } = await supabase
            .from('post_comments')
            .select('id,post_id,comment_text,created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .order('id')
            .range(start, start + PAGE);

          if (queryError) throw queryError;

          entries = (data ?? []).map(row => ({
            id: row.id,
            postId: row.post_id,
            date: row.created_at,
            comment: row.comment_text,
            available: false,
          }));
        }

        const more = entries.length > PAGE;
        entries = entries.slice(0, PAGE);

        const ids = [...new Set(entries.map(row => row.postId))];

        if (ids.length) {
          const { data: posts, error: postError } = await supabase
            .from('posts')
            .select('id,caption')
            .in('id', ids);

          if (postError) throw postError;

          const captions = new Map<string, string>(
            (posts ?? []).map(post => [
              post.id,
              post.caption ?? '',
            ])
          );

          entries = entries.map(row => ({
            ...row,
            available: captions.has(row.postId),
            caption: captions.get(row.postId),
          }));
        }

        if (cancelled || owner.current !== userId) return;

        setResult({ key: resultKey, rows: entries, more });
      } catch {
        if (!cancelled && owner.current === userId) {
          setError('Unable to load history. Please try again.');
        }
      }
    };

    void load();

    return () => { cancelled = true; };
  }, [userId, tab, page, revision]);

  const openVideo = async (entry: Entry) => {
    if (!entry.available || !userId || opening) return;

    const token = ++openToken.current;
    const expectedUser = userId;

    setOpening(true);

    try {
      const { data, error: postError } = await supabase
        .from('posts')
        .select('id,video_url,thumbnail_url,video_object_path,thumbnail_object_path')
        .eq('id', entry.postId)
        .maybeSingle();

      if (postError || !data) throw new Error('Video unavailable');

      const [resolved] = await resolveVideoPosts([data]);

      if (
        token !== openToken.current ||
        owner.current !== expectedUser ||
        AppState.currentState !== 'active'
      ) return;

      if (!resolved?.video_url) {
        throw new Error('Video unavailable');
      }

      setVideo({ id: entry.postId, uri: resolved.video_url });
    } catch {
      if (token === openToken.current && owner.current === expectedUser) {
        Alert.alert('Video unavailable', 'This video may no longer be accessible.');
      }
    } finally {
      if (token === openToken.current) {
        setOpening(false);
      }
    }
  };

  const goBack = () => {
    openToken.current++;
    setOpening(false);

    if (video) {
      setVideo(null);
      setRevision(value => value + 1);
    } else if (historyOpen) {
      setHistoryOpen(false);
    } else {
      onClose();
    }
  };

  const confirmClear = () => {
    if (!userId || busy) return;

    const expectedUser = userId;

    Alert.alert(
      'Clear watch history?',
      'This removes your watch records only. Videos and comments are not deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear history',
          style: 'destructive',
          onPress: async () => {
            if (owner.current !== expectedUser) return;

            setBusy(true);

            try {
              await clearWatchHistory(expectedUser);

              if (owner.current === expectedUser) {
                setPage(0);
                setResult(null);
                setRevision(value => value + 1);
              }
            } catch {
              if (owner.current === expectedUser) {
                Alert.alert('Unable to clear history', 'Please try again.');
              }
            } finally {
              if (owner.current === expectedUser) setBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={goBack}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable onPress={goBack} style={s.iconButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </Pressable>

          <Text style={s.title}>
            {video ? 'Video' : historyOpen ? 'Search History' : 'Activity Center'}
          </Text>

          <Pressable
            disabled={!!video}
            style={s.iconButton}
            onPress={() => setRevision(value => value + 1)}
          >
            {!video && (
              <Ionicons name="refresh-outline" size={23} color="#19F45B" />
            )}
          </Pressable>
        </View>

        {video ? (
          <HistoryPlayer key={video.id} video={video} />
        ) : historyOpen && userId ? (
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <LivexaSearchHistoryPanel
              userId={userId}
              refreshKey={revision}
            />
          </ScrollView>
        ) : (
          <>
            <View style={s.tabs}>
              {(['watch', 'comments'] as Tab[]).map(value => (
                <Pressable
                  key={value}
                  onPress={() => {
                    setTab(value);
                    setPage(0);
                    setError('');
                  }}
                  style={[s.tab, tab === value && s.activeTab]}
                >
                  <Ionicons
                    name={value === 'watch' ? 'time-outline' : 'chatbubble-outline'}
                    size={20}
                    color={tab === value ? '#19F45B' : '#929BA9'}
                  />
                  <Text style={[
                    s.tabLabel,
                    tab === value && { color: '#19F45B' },
                  ]}>
                    {value === 'watch' ? 'Watch history' : 'Comment history'}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setHistoryOpen(true)}
                style={s.tab}
              >
                <Ionicons name="search-outline" size={20} color="#929BA9" />
                <Text style={s.tabLabel}>Search history</Text>
              </Pressable>
            </View>

            <View style={s.infoRow}>
              <Text style={s.muted}>Most recent first</Text>

              {tab === 'watch' && (
                <Pressable disabled={busy || !userId} onPress={confirmClear}>
                  <Text style={s.clear}>
                    {busy ? 'Clearing...' : 'Clear history'}
                  </Text>
                </Pressable>
              )}
            </View>

            {(!authReady || loading || opening) && (
              <ActivityIndicator color="#19F45B" style={{ margin: 18 }} />
            )}

            {!!error && <Text style={s.empty}>{error}</Text>}

            {authReady && !userId && (
              <Text style={s.empty}>Sign in to view your activity.</Text>
            )}

            {!!userId && !loading && !error && (
              <FlatList
                data={rows}
                keyExtractor={item => item.id}
                contentContainerStyle={{ padding: 16, flexGrow: 1 }}
                ListEmptyComponent={
                  <Text style={s.empty}>
                    {tab === 'watch'
                      ? 'No watched videos yet.'
                      : 'No accessible comments yet.'}
                  </Text>
                }
                renderItem={({ item }) => (
                  <Pressable
                    disabled={!item.available || opening}
                    onPress={() => void openVideo(item)}
                    style={s.card}
                  >
                    <View style={s.cardIcon}>
                      <Ionicons
                        name={tab === 'watch' ? 'play-circle-outline' : 'chatbubble-outline'}
                        color="#19F45B"
                        size={25}
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      {tab === 'comments' && (
                        <Text style={s.itemText}>{item.comment}</Text>
                      )}

                      <Text style={s.itemText} numberOfLines={2}>
                        {item.available
                          ? item.caption || 'Video'
                          : 'Video unavailable'}
                      </Text>

                      <Text style={s.date}>
                        {new Date(item.date).toLocaleString()}
                      </Text>
                    </View>

                    {item.available && (
                      <Ionicons name="chevron-forward" size={18} color="#798492" />
                    )}
                  </Pressable>
                )}
              />
            )}

            {!!userId && (page > 0 || result?.more) && (
              <View style={s.pagination}>
                <Pressable
                  disabled={page === 0 || loading}
                  onPress={() => setPage(p => Math.max(0, p - 1))}
                >
                  <Text style={s.pageButton}>Previous</Text>
                </Pressable>

                <Text style={s.muted}>Page {page + 1}</Text>

                <Pressable
                  disabled={!result?.more || loading}
                  onPress={() => setPage(p => p + 1)}
                >
                  <Text style={s.pageButton}>Next</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B12',
    paddingTop: StatusBar.currentHeight ?? 0,
  },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#252C38',
  },
  iconButton: {
    width: 44, height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    margin: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
    gap: 7,
    borderRadius: 14,
    backgroundColor: '#141923',
    borderWidth: 1,
    borderColor: '#252C38',
  },
  activeTab: {
    borderColor: '#19F45B',
    backgroundColor: '#12241C',
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#929BA9',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  muted: { color: '#929BA9', fontSize: 12 },
  clear: { color: '#FF6179', fontWeight: '700', fontSize: 13 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#141923',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#252C38',
  },
  cardIcon: {
    width: 42, height: 42,
    borderRadius: 12,
    backgroundColor: '#12241C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemText: {
    color: '#F5F7FA',
    fontSize: 14,
    fontWeight: '600',
  },
  date: {
    color: '#929BA9',
    fontSize: 11,
    marginTop: 7,
  },
  empty: {
    color: '#929BA9',
    textAlign: 'center',
    marginTop: 40,
    paddingHorizontal: 20,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
  },
  pageButton: {
    color: '#19F45B',
    fontWeight: '700',
  },
});