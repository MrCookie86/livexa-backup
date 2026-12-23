import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type Props = {
  visible: boolean;
  onClose: () => void;
};

type BlockedAccount = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

export default function LivexaBlockedAccountsScreen({
  visible,
  onClose,
}: Props) {
  const [accounts, setAccounts] = useState<BlockedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [username, setUsername] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<BlockedAccount | null>(null);
  const [searchError, setSearchError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const ownerRef = useRef<string | null>(null);
  const lock = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    if (!visible) return;

    const version = ++generation.current;

    ownerRef.current = null;
    setAccounts([]);
    setUsername('');
    setResult(null);
    setSearchError('');
    setLoading(true);
    setError('');

    const load = async () => {
      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (authError || !auth.user) {
          throw new Error('Session unavailable');
        }

        const owner = auth.user.id;

        const { data: blocks, error: blockError } =
          await supabase
            .from('livexa_blocked_accounts')
            .select('blocked_id')
            .eq('blocker_id', owner)
            .order('created_at', { ascending: false });

        if (blockError) throw blockError;

        const ids = (blocks ?? []).map(row => row.blocked_id);

        let profiles: BlockedAccount[] = [];

        if (ids.length > 0) {
          const { data, error: profileError } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .in('id', ids);

          if (profileError) throw profileError;

          profiles = (data ?? []) as BlockedAccount[];
        }

        const { data: current } =
          await supabase.auth.getSession();

        if (
          generation.current !== version ||
          current.session?.user.id !== owner
        ) return;

        ownerRef.current = owner;

        setAccounts(ids.map(id =>
          profiles.find(profile => profile.id === id) ?? {
            id,
            username: null,
            display_name: null,
            avatar_url: null,
          }
        ));
      } catch {
        if (generation.current === version) {
          setError('Unable to load blocked accounts.');
        }
      } finally {
        if (generation.current === version) {
          setLoading(false);
        }
      }
    };

    void load();

    const { data: subscription } =
      supabase.auth.onAuthStateChange((_event, session) => {
        if (
          ownerRef.current &&
          session?.user.id !== ownerRef.current
        ) {
          generation.current++;
          ownerRef.current = null;
          setAccounts([]);
          setError('Account session changed.');
          setLoading(false);
        }
      });

    return () => {
      generation.current++;
      ownerRef.current = null;
      subscription.subscription.unsubscribe();
    };
  }, [visible, reload]);

  const unblock = async (
    account: BlockedAccount,
    expectedOwner: string,
    version: number
  ) => {
    if (
      lock.current ||
      ownerRef.current !== expectedOwner ||
      generation.current !== version
    ) return;

    lock.current = true;
    setBusy(account.id);

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (
        authError ||
        auth.user?.id !== expectedOwner ||
        ownerRef.current !== expectedOwner ||
        generation.current !== version
      ) {
        throw new Error('Session changed');
      }

      const { data, error: rpcError } = await supabase.rpc(
        'livexa_set_account_block',
        {
          p_target_id: account.id,
          p_blocked: false,
        }
      );

      if (rpcError || data !== true) {
        throw new Error('Unblock failed');
      }

      if (generation.current === version) {
        setReload(value => value + 1);
      }
    } catch {
      if (generation.current === version) {
        Alert.alert('Unable to unblock', 'Please try again.');
      }
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const confirmUnblock = (account: BlockedAccount) => {
    const owner = ownerRef.current;
    const version = generation.current;

    if (!owner || lock.current) return;

    Alert.alert(
      'Unblock account?',
      'This account may interact with you again, subject to your privacy settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unblock',
          onPress: () => void unblock(account, owner, version),
        },
      ]
    );
  };

  const searchAccount = async () => {
    const owner = ownerRef.current;
    const version = generation.current;
    const query = username.trim().replace(/^@/, '');

    if (!owner || lock.current || searching) return;

    setResult(null);
    setSearchError('');

    if (!query || query.length > 64) {
      setSearchError('Enter a valid username.');
      return;
    }

    lock.current = true;
    setSearching(true);

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (
        authError ||
        auth.user?.id !== owner ||
        generation.current !== version
      ) {
        throw new Error('Session changed');
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('username', query)
        .neq('id', owner)
        .limit(2);

      if (error) throw error;

      const { data: current } =
        await supabase.auth.getSession();

      if (
        generation.current !== version ||
        current.session?.user.id !== owner
      ) return;

      if (!data || data.length !== 1) {
        setSearchError('Account not found. Check the exact username.');
        return;
      }

      if (accounts.some(account => account.id === data[0].id)) {
        setSearchError('This account is already blocked.');
        return;
      }

      setResult(data[0] as BlockedAccount);
    } catch {
      if (generation.current === version) {
        setSearchError('Unable to search. Please try again.');
      }
    } finally {
      lock.current = false;
      setSearching(false);
    }
  };

  const blockAccount = async (
    account: BlockedAccount,
    owner: string,
    version: number
  ) => {
    if (
      lock.current ||
      generation.current !== version ||
      ownerRef.current !== owner ||
      account.id === owner
    ) return;

    lock.current = true;
    setBusy(account.id);

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (
        authError ||
        auth.user?.id !== owner ||
        generation.current !== version ||
        ownerRef.current !== owner
      ) {
        throw new Error('Session changed');
      }

      const { data, error } = await supabase.rpc(
        'livexa_set_account_block',
        {
          p_target_id: account.id,
          p_blocked: true,
        }
      );

      if (error || data !== true) {
        throw new Error('Block failed');
      }

      const { data: current } =
        await supabase.auth.getSession();

      if (
        generation.current === version &&
        current.session?.user.id === owner
      ) {
        setResult(null);
        setUsername('');
        setReload(value => value + 1);
      }
    } catch {
      if (generation.current === version) {
        Alert.alert('Unable to block', 'Please try again.');
      }
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const confirmBlock = (account: BlockedAccount) => {
    const owner = ownerRef.current;
    const version = generation.current;

    if (!owner || lock.current) return;

    Alert.alert(
      'Block account?',
      'New direct messages and story access will be restricted between both accounts.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => void blockAccount(account, owner, version),
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable
            disabled={busy !== null}
            onPress={onClose}
            style={s.back}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color="#F5F7FA" />
          </Pressable>

          <Text style={s.title}>Blocked accounts</Text>

          <Pressable
            disabled={loading || busy !== null}
            onPress={() => setReload(value => value + 1)}
            accessibilityLabel="Refresh blocked accounts"
          >
            <Ionicons name="refresh-outline" size={22} color="#19F45B" />
          </Pressable>
        </View>

        {!loading && !error && (
          <View style={s.searchPanel}>
            <Text style={s.name}>Add blocked account</Text>

            <View style={s.searchRow}>
              <TextInput
                value={username}
                onChangeText={value => {
                  setUsername(value);
                  setResult(null);
                  setSearchError('');
                }}
                placeholder="Enter exact username"
                placeholderTextColor="#798492"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!searching && busy === null}
                maxLength={65}
                returnKeyType="search"
                onSubmitEditing={() => void searchAccount()}
                style={s.searchInput}
              />

              <Pressable
                style={s.searchButton}
                disabled={searching || busy !== null}
                onPress={() => void searchAccount()}
                accessibilityLabel="Search account"
              >
                {searching ? (
                  <ActivityIndicator color="#080B12" />
                ) : (
                  <Ionicons
                    name="search-outline"
                    size={22}
                    color="#080B12"
                  />
                )}
              </Pressable>
            </View>

            {!!searchError && (
              <Text style={s.description}>{searchError}</Text>
            )}

            {result && (
              <View style={s.row}>
                {result.avatar_url ? (
                  <Image
                    source={{ uri: result.avatar_url }}
                    style={s.avatar}
                  />
                ) : (
                  <View style={s.avatarFallback}>
                    <Ionicons
                      name="person-outline"
                      size={23}
                      color="#929BA9"
                    />
                  </View>
                )}

                <View style={s.details}>
                  <Text style={s.name} numberOfLines={1}>
                    {result.display_name || result.username}
                  </Text>

                  <Text style={s.description}>
                    @{result.username}
                  </Text>
                </View>

                <Pressable
                  disabled={busy !== null || searching}
                  onPress={() => confirmBlock(result)}
                  style={s.blockButton}
                >
                  {busy === result.id ? (
                    <ActivityIndicator color="#FF536D" />
                  ) : (
                    <Text style={s.blockText}>Block</Text>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        )}

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator color="#19F45B" />
          </View>
        ) : error ? (
          <View style={s.center}>
            <Text style={s.description}>{error}</Text>
            <Pressable onPress={() => setReload(value => value + 1)}>
              <Text style={s.retry}>Try again</Text>
            </Pressable>
          </View>
        ) : accounts.length === 0 ? (
          <View style={s.center}>
            <Ionicons name="ban-outline" size={52} color="#798492" />
            <Text style={s.emptyTitle}>No blocked accounts</Text>
            <Text style={s.description}>
              Accounts you block will appear here.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.content}>
            <Text style={s.description}>
              Manage the accounts you have blocked.
            </Text>

            <View style={s.card}>
              {accounts.map((account, index) => (
                <View
                  key={account.id}
                  style={[s.row, index > 0 && s.divider]}
                >
                  {account.avatar_url ? (
                    <Image
                      source={{ uri: account.avatar_url }}
                      style={s.avatar}
                    />
                  ) : (
                    <View style={s.avatarFallback}>
                      <Ionicons
                        name="person-outline"
                        size={23}
                        color="#929BA9"
                      />
                    </View>
                  )}

                  <View style={s.details}>
                    <Text style={s.name} numberOfLines={1}>
                      {account.display_name ||
                        account.username ||
                        'Unavailable account'}
                    </Text>

                    {!!account.username && (
                      <Text style={s.description} numberOfLines={1}>
                        @{account.username}
                      </Text>
                    )}
                  </View>

                  <Pressable
                    disabled={busy !== null}
                    onPress={() => confirmUnblock(account)}
                    style={s.unblock}
                  >
                    {busy === account.id ? (
                      <ActivityIndicator color="#19F45B" />
                    ) : (
                      <Text style={s.unblockText}>Unblock</Text>
                    )}
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  searchPanel: {
    margin: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#141923',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    gap: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 12,
    backgroundColor: '#080B12',
    borderRadius: 10,
    color: '#F5F7FA',
    fontSize: 14,
  },
  searchButton: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#19F45B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockButton: {
    minWidth: 76,
    minHeight: 36,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#FF536D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockText: {
    color: '#FF536D',
    fontSize: 13,
    fontWeight: '700',
  },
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
  back: {
    width: 42,
    height: 44,
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginRight: 20,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    marginTop: 18,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
  },
  row: {
    minHeight: 78,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#252C38',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#252C38',
  },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#252C38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  details: {
    flex: 1,
  },
  name: {
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  description: {
    color: '#929BA9',
    fontSize: 13,
    lineHeight: 20,
  },
  unblock: {
    minWidth: 82,
    minHeight: 36,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#19F45B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unblockText: {
    color: '#19F45B',
    fontSize: 13,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  retry: {
    color: '#19F45B',
    marginTop: 16,
    fontWeight: '700',
  },
});