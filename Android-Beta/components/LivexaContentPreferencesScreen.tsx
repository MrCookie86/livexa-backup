import React, { useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Modal,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import LivexaManageTopicsScreen from './LivexaManageTopicsScreen';

import { refreshForYouRecommendations } from './LivexaRecommendationRefreshEngine';
import { useLivexaLanguage } from './LivexaLanguageEngine';

import {
  getLivexaFeedKeywords,
  saveLivexaFeedKeywords,
  normalizeFeedKeyword,
  MAX_FEED_KEYWORDS,
  MAX_KEYWORD_LENGTH,
} from './LivexaContentPreferencesEngine';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function LivexaContentPreferencesScreen({
  visible,
  onClose,
}: Props) {
  const { t } = useLivexaLanguage();

  const [manageTopics, setManageTopics] = useState(false);
  const topicBackRef = useRef<(() => void) | null>(null);

  const [keywords, setKeywords] = useState<string[] | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const owner = useRef<string | null>(null);
  const generation = useRef(0);
  const lock = useRef(false);

  useEffect(() => {
    if (!visible) {
      setManageTopics(false);
      return;
    }

    const current = ++generation.current;

    owner.current = null;
    setKeywords(null);
    setInput('');
    setError('');
    setLoading(true);

    const { data: listener } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (
          event === 'SIGNED_OUT' ||
          (
            owner.current &&
            session?.user.id !== owner.current
          )
        ) {
          generation.current += 1;
          owner.current = null;
          setKeywords(null);
          setLoading(false);
          setError('Your account session has changed.');
        }
      });

    void getLivexaFeedKeywords()
      .then(result => {
        if (generation.current === current) {
          owner.current = result.ownerId;
          setKeywords(result.keywords);
        }
      })
      .catch(() => {
        if (generation.current === current) {
          setError('Unable to load content preferences.');
        }
      })
      .finally(() => {
        if (generation.current === current) {
          setLoading(false);
        }
      });

    return () => {
      generation.current += 1;
      owner.current = null;
      listener.subscription.unsubscribe();
    };
  }, [visible, reload]);

  const save = async (next: string[]) => {
    const ownerId = owner.current;

    if (
      !visible ||
      !ownerId ||
      keywords === null ||
      lock.current
    ) return;

    lock.current = true;
    setBusy(true);

    const current = generation.current;

    try {
      const result = await saveLivexaFeedKeywords(ownerId, next);

      if (generation.current === current) {
        setKeywords(result);
        setInput('');
      }
    } catch {
      if (generation.current === current) {
        setKeywords(null);
        setError('Unable to confirm saved preferences.');
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const addKeyword = () => {
    if (!keywords || lock.current) return;

    const value = normalizeFeedKeyword(input);

    if (!value) return;

    if (value.length > MAX_KEYWORD_LENGTH) {
      Alert.alert('Keyword too long', 'Maximum 60 characters.');
      return;
    }

    if (keywords.includes(value)) {
      Alert.alert('Already added', 'This keyword is already filtered.');
      return;
    }

    if (keywords.length >= MAX_FEED_KEYWORDS) {
      Alert.alert('Keyword limit', 'You can save up to 30 keywords.');
      return;
    }

    void save([...keywords, value]);
  };

  const clearKeywords = () => {
    if (!keywords?.length || lock.current) return;

    Alert.alert(
      'Clear keyword filters?',
      'Videos matching these keywords may appear in your For You feed again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear filters',
          style: 'destructive',
          onPress: () => void save([]),
        },
      ]
    );
  };

  const confirmFeedRefresh = () => {
    const ownerId = owner.current;

    if (!ownerId || lock.current) return;

    const current = generation.current;

    Alert.alert(
      'Refresh your For You feed?',
      'Your learned recommendations will start fresh. Your likes, comments, following list, watch history, keyword filters and saved topic preferences will remain unchanged. This refresh cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Refresh',
          onPress: () => {
            if (
              lock.current ||
              generation.current !== current ||
              owner.current !== ownerId
            ) {
              return;
            }

            lock.current = true;
            setBusy(true);

            void (async () => {
              try {
                await refreshForYouRecommendations(
                  ownerId
                );

                if (generation.current === current) {
                  Alert.alert(
                    'For You refreshed',
                    'Your new recommendations will adapt as you watch and interact with videos.'
                  );
                }

              } catch {
                if (generation.current === current) {
                  Alert.alert(
                    'Unable to confirm refresh',
                    'Please try again.'
                  );
                }

              } finally {
                lock.current = false;

                if (generation.current === current) {
                  setBusy(false);
                }
              }
            })();
          },
        },
      ]
    );
  };

  const close = () => {
    if (manageTopics) {
      topicBackRef.current?.();
      return;
    }
    if (!lock.current) onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        {manageTopics ? (
          <LivexaManageTopicsScreen
            backRef={topicBackRef}
            onClose={() => setManageTopics(false)}
          />
        ) : (
          <>
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            disabled={busy}
            onPress={close}
          >
            <Ionicons
              name="arrow-back"
              size={25}
              color="#F5F7FA"
            />
          </Pressable>

          <Text style={s.title}>
            {t('Content Preferences')}
          </Text>

          <Ionicons
            name="options-outline"
            size={23}
            color="#19F45B"
          />
        </View>

        {loading ? (
          <ActivityIndicator
            color="#19F45B"
            style={{ marginTop: 40 }}
          />
        ) : error ? (
          <View style={s.center}>
            <Text style={s.description}>{error}</Text>

            <Pressable
              style={s.retry}
              onPress={() => setReload(value => value + 1)}
            >
              <Text style={s.green}>Try again</Text>
            </Pressable>
          </View>
        ) : keywords !== null ? (
          <ScrollView
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setManageTopics(true)}
              style={[
                s.card,
                s.row,
                {
                  marginBottom: 24,
                  minHeight: 76,
                  gap: 12,
                },
              ]}
            >
              <Ionicons
                name="options-outline"
                size={24}
                color="#19F45B"
              />

              <View style={{ flex: 1 }}>
                <Text style={s.keyword}>
                  Manage Topics
                </Text>

                <Text style={s.description}>
                  Customize topics in your For You feed.
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={20}
                color="#929BA9"
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={confirmFeedRefresh}
              style={[
                s.card,
                s.row,
                {
                  marginBottom: 24,
                  minHeight: 76,
                  gap: 12,
                },
              ]}
            >
              <Ionicons
                name="refresh-outline"
                size={24}
                color="#19F45B"
              />

              <View style={{ flex: 1 }}>
                <Text style={s.keyword}>
                  Refresh Your For You Feed
                </Text>

                <Text style={s.description}>
                  Start fresh with your recommendations.
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={20}
                color="#929BA9"
              />
            </Pressable>

            <Text style={s.heading}>
              Filter video keywords
            </Text>

            <Text style={s.description}>
              Hide videos whose captions contain any of
              your saved keywords in your For You feed.
            </Text>

            <View style={s.inputRow}>
              <TextInput
                value={input}
                onChangeText={setInput}
                editable={!busy}
                placeholder="Add a keyword or phrase"
                placeholderTextColor="#929BA9"
                maxLength={60}
                returnKeyType="done"
                onSubmitEditing={addKeyword}
                style={s.input}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add keyword"
                disabled={busy || !input.trim()}
                onPress={addKeyword}
                style={[
                  s.addButton,
                  (busy || !input.trim()) && { opacity: 0.45 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color="#031008" />
                ) : (
                  <Ionicons
                    name="add"
                    size={25}
                    color="#031008"
                  />
                )}
              </Pressable>
            </View>

            <Text style={s.section}>
              SAVED KEYWORDS ({keywords.length}/30)
            </Text>

            <View style={s.card}>
              {keywords.length === 0 ? (
                <Text style={s.empty}>
                  No keyword filters added.
                </Text>
              ) : keywords.map((keyword, index) => (
                <View
                  key={keyword}
                  style={[
                    s.row,
                    index < keywords.length - 1 && s.divider,
                  ]}
                >
                  <Text style={s.keyword}>
                    {keyword}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Remove ' + keyword}
                    disabled={busy}
                    onPress={() => {
                      void save(
                        keywords.filter(value => value !== keyword)
                      );
                    }}
                    style={s.remove}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={24}
                      color="#FF536D"
                    />
                  </Pressable>
                </View>
              ))}
            </View>

            {keywords.length > 0 && (
              <Pressable
                disabled={busy}
                style={s.clear}
                onPress={clearKeywords}
              >
                <Text style={s.clearText}>
                  Clear all keyword filters
                </Text>
              </Pressable>
            )}

            <Text style={s.note}>
              Filters are saved to your account and apply
              when the For You feed loads again. Videos
              opened directly from notifications are not
              blocked by these preferences.
            </Text>
          </ScrollView>
        ) : null}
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
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  heading: {
    color: '#F5F7FA',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 8,
  },
  description: {
    color: '#929BA9',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: '#141923',
    color: '#F5F7FA',
    borderWidth: 1,
    borderColor: '#252C38',
  },
  addButton: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#19F45B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    color: '#929BA9',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 27,
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#252C38',
  },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  keyword: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
  },
  remove: {
    padding: 8,
  },
  empty: {
    color: '#929BA9',
    padding: 18,
    textAlign: 'center',
  },
  clear: {
    marginTop: 18,
    padding: 14,
    alignItems: 'center',
  },
  clearText: {
    color: '#FF536D',
    fontWeight: '700',
  },
  note: {
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 18,
  },
  center: {
    padding: 28,
    alignItems: 'center',
  },
  retry: {
    marginTop: 15,
    padding: 12,
  },
  green: {
    color: '#19F45B',
    fontWeight: '700',
  },
});