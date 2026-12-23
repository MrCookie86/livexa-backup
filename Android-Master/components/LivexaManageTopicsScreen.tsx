import React, { useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';

import Slider from '@react-native-community/slider';

import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type Topic = {
  topic_id: string;
  display_name: string;
  preference: number;
};

type Props = {
  onClose: () => void;
  backRef: React.RefObject<(() => void) | null>;
};

const LABELS = [
  'Much less',
  'Less',
  'Default',
  'More',
  'Much more',
];

function signature(rows: Topic[]) {
  return JSON.stringify(
    rows.map(row => [
      row.topic_id,
      row.preference,
    ])
  );
}

function parseTopics(value: unknown): Topic[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > 100
  ) {
    throw new Error('Invalid topic list');
  }

  const seen = new Set<string>();

  return value.map(entry => {
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof entry.topic_id !== 'string' ||
      !/^[a-z0-9-]{1,60}$/.test(entry.topic_id) ||
      typeof entry.display_name !== 'string' ||
      !entry.display_name.trim() ||
      !Number.isInteger(entry.preference) ||
      entry.preference < -2 ||
      entry.preference > 2 ||
      seen.has(entry.topic_id)
    ) {
      throw new Error('Invalid topic preference');
    }

    seen.add(entry.topic_id);

    return {
      topic_id: entry.topic_id,
      display_name: entry.display_name,
      preference: entry.preference,
    };
  });
}

export default function LivexaManageTopicsScreen({
  onClose,
  backRef,
}: Props) {
  const [rows, setRows] = useState<Topic[]>([]);
  const [baseline, setBaseline] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const owner = useRef<string | null>(null);
  const generation = useRef(0);
  const lock = useRef(false);

  const dirty =
    rows.length > 0 &&
    signature(rows) !== baseline;

  useEffect(() => {
    const current = ++generation.current;

    owner.current = null;

    setLoading(true);
    setError('');
    setRows([]);

    const { data: listener } =
      supabase.auth.onAuthStateChange(
        (event, session) => {
          if (
            event === 'SIGNED_OUT' ||
            (
              owner.current &&
              owner.current !== session?.user.id
            )
          ) {
            generation.current++;
            owner.current = null;
            lock.current = false;

            setRows([]);
            setError('Your account session has changed.');
            setLoading(false);
            setBusy(false);
          }
        }
      );

    void (async () => {
      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (
          authError ||
          !auth.user ||
          auth.user.is_anonymous
        ) {
          throw new Error('Authentication required');
        }

        const uid = auth.user.id;

        if (generation.current !== current) return;

        owner.current = uid;

        const { data, error: rpcError } =
          await supabase.rpc(
            'livexa_get_topic_preferences',
            {
              p_expected_user_id: uid,
            }
          );

        if (rpcError) throw rpcError;

        const preferences = parseTopics(data);

        const latest =
          await supabase.auth.getSession();

        if (
          generation.current !== current ||
          latest.data.session?.user.id !== uid
        ) {
          return;
        }

        setRows(preferences);
        setBaseline(signature(preferences));

      } catch {
        if (generation.current === current) {
          setError('Unable to load topics.');
        }
      } finally {
        if (generation.current === current) {
          setLoading(false);
        }
      }
    })();

    return () => {
      generation.current++;
      owner.current = null;
      listener.subscription.unsubscribe();
    };
  }, [reload]);


  const requestClose = () => {
    if (lock.current) return;

    if (!dirty) {
      onClose();
      return;
    }

    Alert.alert(
      'Discard changes?',
      'Your unsaved topic preferences will be lost.',
      [
        {
          text: 'Keep editing',
          style: 'cancel',
        },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: onClose,
        },
      ]
    );
  };

  useEffect(() => {
    backRef.current = requestClose;

    return () => {
      backRef.current = null;
    };
  });


  const save = async () => {
    const uid = owner.current;

    if (
      !uid ||
      !rows.length ||
      !dirty ||
      lock.current
    ) {
      return;
    }

    lock.current = true;
    setBusy(true);

    const current = generation.current;

    try {
      const preferences = Object.fromEntries(
        rows.map(row => [
          row.topic_id,
          row.preference,
        ])
      );

      const { error: saveError } =
        await supabase.rpc(
          'livexa_save_topic_preferences',
          {
            p_expected_user_id: uid,
            p_preferences: preferences,
          }
        );

      if (saveError) throw saveError;

      const latest =
        await supabase.auth.getSession();

      if (
        generation.current !== current ||
        latest.data.session?.user.id !== uid
      ) {
        return;
      }

      setBaseline(signature(rows));

      onClose();

    } catch {
      if (generation.current === current) {
        Alert.alert(
          'Unable to save',
          'Please try again.'
        );
      }

    } finally {
      if (generation.current === current) {
        lock.current = false;
        setBusy(false);
      }
    }
  };

  return (
    <View style={s.root}>

      <View style={s.header}>
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          disabled={busy}
          onPress={requestClose}
          style={s.back}
        >
          <Ionicons
            name="arrow-back"
            color="#F5F7FA"
            size={24}
          />
        </Pressable>

        <Text style={s.title}>
          Manage Topics
        </Text>

        <Pressable
          accessibilityRole="button"
          disabled={!dirty || busy || loading}
          onPress={() => void save()}
          style={[
            s.save,
            (!dirty || busy || loading) && s.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator color="#031008" />
          ) : (
            <Text style={s.saveText}>Save</Text>
          )}
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator
          color="#19F45B"
          style={{ marginTop: 50 }}
        />
      ) : error ? (
        <View style={s.center}>
          <Text style={s.description}>{error}</Text>

          <Pressable
            style={s.reset}
            onPress={() => setReload(value => value + 1)}
          >
            <Text style={s.green}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={s.description}>
            Choose how much content you want to see
            from each topic in your For You feed.
          </Text>

          {rows.map(topic => (
            <View
              key={topic.topic_id}
              style={s.card}
            >
              <View style={s.topicHeader}>

                <Text style={s.topicName}>
                  {topic.display_name}
                </Text>

                <Text
                  style={[
                    s.preference,
                    topic.preference !== 0 && s.green,
                  ]}
                >
                  {LABELS[topic.preference + 2]}
                </Text>

              </View>

              <Slider
                style={s.slider}
                minimumValue={-2}
                maximumValue={2}
                step={1}
                value={topic.preference}
                disabled={busy}
                minimumTrackTintColor="#19F45B"
                maximumTrackTintColor="#343B47"
                thumbTintColor="#19F45B"
                accessibilityLabel={
                  topic.display_name + ' preference'
                }
                onValueChange={value => {
                  const next = Math.max(
                    -2,
                    Math.min(2, Math.round(value))
                  );

                  setRows(previous =>
                    previous.map(row =>
                      row.topic_id === topic.topic_id
                        ? { ...row, preference: next }
                        : row
                    )
                  );
                }}
              />

              <View style={s.labels}>
                <Text style={s.small}>Less</Text>
                <Text style={s.small}>Default</Text>
                <Text style={s.small}>More</Text>
              </View>

            </View>
          ))}

          <Pressable
            disabled={busy}
            onPress={() => {
              setRows(previous =>
                previous.map(row => ({
                  ...row,
                  preference: 0,
                }))
              );
            }}
            style={s.reset}
          >
            <Text style={s.green}>
              Reset topics to default
            </Text>
          </Pressable>

          <Text style={s.note}>
            Saved preferences apply when new For You
            recommendations are loaded.
          </Text>

        </ScrollView>
      )}

    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B12',
  },
  header: {
    flexDirection: 'row',
    height: 64,
    alignItems: 'center',
    paddingHorizontal: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  back: {
    padding: 8,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: '#F5F7FA',
    textAlign: 'center',
  },
  save: {
    minWidth: 66,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#19F45B',
  },
  disabled: {
    opacity: 0.35,
  },
  saveText: {
    color: '#031008',
    fontWeight: '800',
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  description: {
    color: '#929BA9',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#141923',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#252C38',
  },
  topicHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topicName: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 16,
    fontWeight: '700',
  },
  preference: {
    color: '#929BA9',
    fontSize: 12,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 44,
    marginTop: 5,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  small: {
    color: '#929BA9',
    fontSize: 11,
  },
  green: {
    color: '#19F45B',
    fontWeight: '700',
  },
  center: {
    padding: 24,
    alignItems: 'center',
  },
  reset: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#252C38',
    marginTop: 8,
  },
  note: {
    color: '#929BA9',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 18,
  },
});