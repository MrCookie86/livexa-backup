import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  SafeAreaView,
  Modal,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import { respondFollowRequest } from './LivexaFollowRequestEngine';

type Request = {
  id: string;
  requester_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function LivexaFollowRequestsScreen({
  visible,
  onClose,
}: Props) {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const owner = useRef<string | null>(null);
  const generation = useRef(0);
  const lock = useRef(false);

  const load = async () => {
    const version = ++generation.current;

    setLoading(true);
    setError('');
    setRequests([]);

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || !auth.user) {
        throw new Error('Please sign in again.');
      }

      const uid = auth.user.id;

      if (version !== generation.current) return;

      owner.current = uid;

      const { data, error: requestError } = await supabase
        .from('livexa_follow_requests')
        .select('id, requester_id')
        .eq('target_id', uid)
        .order('created_at', { ascending: false })
        .limit(100);

      if (requestError) throw requestError;

      const rows = data ?? [];
      const ids = rows.map(row => row.requester_id);

      let profiles: any[] = [];

      if (ids.length) {
        const result = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', ids);

        if (result.error) throw result.error;

        profiles = result.data ?? [];
      }

      const { data: session } = await supabase.auth.getSession();

      if (
        version !== generation.current ||
        session.session?.user.id !== uid
      ) return;

      const map = new Map(
        profiles.map(profile => [profile.id, profile])
      );

      setRequests(rows.map(row => {
        const profile = map.get(row.requester_id);

        return {
          ...row,
          username: profile?.username ?? '',
          display_name:
            profile?.display_name ||
            profile?.username ||
            'Unavailable account',
          avatar_url: profile?.avatar_url ?? null,
        };
      }));
    } catch (err: any) {
      if (version === generation.current) {
        setError(err?.message ?? 'Unable to load requests.');
      }
    } finally {
      if (version === generation.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!visible) return;

    void load();

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, session) => {
        if (
          owner.current &&
          session?.user.id !== owner.current
        ) {
          generation.current++;
          owner.current = null;
          setRequests([]);
          setLoading(false);
          setError('Account changed. Reopen this screen.');
        }
      });

    return () => {
      generation.current++;
      owner.current = null;
      listener.subscription.unsubscribe();
    };
  }, [visible]);

  const respond = async (
    request: Request,
    accept: boolean
  ) => {
    const uid = owner.current;

    if (!uid || lock.current) return;

    lock.current = true;
    setBusy(request.id);

    try {
      await respondFollowRequest(
        uid,
        request.requester_id,
        accept
      );

      if (owner.current === uid) {
        await load();
      }
    } catch (err: any) {
      if (owner.current === uid) {
        Alert.alert(
          'Follow request',
          err?.message ?? 'Please try again.'
        );
      }
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <Pressable disabled={!!busy} onPress={onClose}>
            <Ionicons name="chevron-back" size={27} color="#FFFFFF" />
          </Pressable>

          <Text style={styles.title}>Follow requests</Text>

          <Pressable
            disabled={!!busy || loading}
            onPress={() => void load()}
          >
            <Ionicons name="refresh" size={23} color="#19F45B" />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator
            color="#19F45B"
            style={{ marginTop: 40 }}
          />
        ) : error ? (
          <View style={styles.empty}>
            <Text style={styles.subtitle}>{error}</Text>
            <Pressable onPress={() => void load()}>
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </View>
        ) : requests.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="people-outline"
              size={48}
              color="#697384"
            />
            <Text style={styles.emptyTitle}>
              No follow requests
            </Text>
            <Text style={styles.subtitle}>
              New follow requests will appear here.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            {requests.map(request => (
              <View key={request.id} style={styles.card}>
                <View style={styles.person}>
                  {request.avatar_url ? (
                    <Image
                      source={{ uri: request.avatar_url }}
                      style={styles.avatar}
                    />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <Ionicons
                        name="person"
                        size={25}
                        color="#8B95A5"
                      />
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text style={styles.name} numberOfLines={1}>
                      {request.display_name}
                    </Text>

                    {!!request.username && (
                      <Text style={styles.subtitle}>
                        @{request.username}
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    disabled={!!busy}
                    style={styles.accept}
                    onPress={() => void respond(request, true)}
                  >
                    <Text style={styles.acceptText}>
                      Accept
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!!busy}
                    style={styles.delete}
                    onPress={() => void respond(request, false)}
                  >
                    <Text style={styles.deleteText}>
                      Delete
                    </Text>
                  </Pressable>
                </View>

                {busy === request.id && (
                  <ActivityIndicator color="#19F45B" />
                )}
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#080B12',
  },
  header: {
    height: 62,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: '#F5F7FA',
    fontSize: 19,
    fontWeight: '800',
  },
  list: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    padding: 15,
    gap: 15,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#252D39',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    color: '#8B95A5',
    fontSize: 13,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  accept: {
    flex: 1,
    backgroundColor: '#19F45B',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  acceptText: {
    color: '#031006',
    fontWeight: '800',
  },
  delete: {
    flex: 1,
    backgroundColor: '#252D39',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  empty: {
    alignItems: 'center',
    padding: 35,
    marginTop: 45,
    gap: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  retry: {
    color: '#19F45B',
    fontWeight: '700',
    padding: 12,
  },
});