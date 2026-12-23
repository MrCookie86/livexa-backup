import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  Switch,
  Modal,
  Pressable,
  ScrollView,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

import {
  getHostCommentDefault,
  saveHostCommentDefault,
} from './LivexaLiveSettingsEngine';

import LivexaNotificationSettingsScreen
  from './LivexaNotificationSettingsScreen';

import LivexaBlockedAccountsScreen
  from './LivexaBlockedAccountsScreen';

import { useLivexaLanguage } from './LivexaLanguageEngine';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function LivexaLiveSettingsScreen({
  visible,
  onClose,
}: Props) {
  const { t } = useLivexaLanguage();

  const [comments, setComments] =
    useState<boolean | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const [child, setChild] =
    useState<'notifications' | 'blocked' | null>(null);

  const owner = useRef<string | null>(null);
  const generation = useRef(0);
  const saving = useRef(false);

  useEffect(() => {
    if (!visible) {
      setChild(null);
      return;
    }

    const current = ++generation.current;

    owner.current = null;
    setComments(null);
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
          setComments(null);
          setChild(null);
          setLoading(false);
          setError('Your account session has changed.');
        }
      });

    const load = async () => {
      try {
        const { data, error: authError } =
          await supabase.auth.getUser();

        if (
          authError ||
          !data.user ||
          data.user.is_anonymous
        ) {
          throw new Error('Authentication required');
        }

        if (generation.current !== current) return;

        const userId = data.user.id;
        owner.current = userId;

        const result = await getHostCommentDefault(userId);

        const { data: session } =
          await supabase.auth.getSession();

        if (
          generation.current !== current ||
          session.session?.user.id !== userId
        ) {
          return;
        }

        setComments(result);
      } catch {
        if (generation.current === current) {
          owner.current = null;
          setError('Unable to load LIVE settings.');
        }
      } finally {
        if (generation.current === current) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      generation.current += 1;
      owner.current = null;
      listener.subscription.unsubscribe();
    };
  }, [visible, reload]);

  const save = async (value: boolean) => {
    const userId = owner.current;

    if (
      !visible ||
      !userId ||
      comments === null ||
      saving.current
    ) return;

    saving.current = true;
    setBusy(true);

    const current = generation.current;

    try {
      const { data, error: authError } =
        await supabase.auth.getUser();

      if (
        authError ||
        data.user?.id !== userId ||
        generation.current !== current
      ) {
        throw new Error('Account session changed');
      }

      await saveHostCommentDefault(userId, value);

      if (generation.current === current) {
        setComments(value);
      }
    } catch {
      if (generation.current === current) {
        setComments(null);
        setError('Unable to confirm saved LIVE settings.');
      }
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const close = () => {
    if (saving.current) return;

    if (child) {
      setChild(null);
      return;
    }

    onClose();
  };

  const renderLink = (
    label: string,
    description: string,
    icon: React.ComponentProps<typeof Ionicons>['name'],
    action: () => void
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={action}
      style={s.row}
    >
      <View style={s.icon}>
        <Ionicons name={icon} size={23} color="#19F45B" />
      </View>
      <View style={s.rowText}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.description}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#929BA9" />
    </Pressable>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable onPress={close} disabled={busy}>
            <Ionicons name="arrow-back" size={24} color="#F5F7FA" />
          </Pressable>

          <Text style={s.title}>{t('LIVE Settings')}</Text>

          <Ionicons name="radio-outline" size={24} color="#19F45B" />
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
              onPress={() => setReload(value => value + 1)}
              style={s.retry}
            >
              <Text style={s.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : comments !== null ? (
          <ScrollView contentContainerStyle={s.content}>
            <Text style={s.section}>HOST PREFERENCES</Text>

            <View style={s.card}>
              <View style={s.row}>
                <View style={s.icon}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={23}
                    color="#19F45B"
                  />
                </View>

                <View style={s.rowText}>
                  <Text style={s.label}>
                    Show LIVE comments by default
                  </Text>
                  <Text style={s.description}>
                    Display comments on your own host screen
                    when opening Solo, Multi-Guest or PK LIVE.
                  </Text>
                </View>

                <Switch
                  accessibilityLabel="Show LIVE comments by default"
                  value={comments}
                  disabled={busy}
                  onValueChange={value => void save(value)}
                  trackColor={{
                    false: '#384150',
                    true: '#168E42',
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            <Text style={s.note}>
              This preference is saved on this device for
              your account. It does not prevent viewers
              from sending comments.
            </Text>

            <Text style={s.section}>LIVE NOTIFICATIONS</Text>

            <View style={s.card}>
              {renderLink(
                'LIVE notifications',
                'Manage alerts when accounts you follow go LIVE',
                'notifications-outline',
                () => setChild('notifications')
              )}
            </View>

            <Text style={s.section}>SAFETY</Text>

            <View style={s.card}>
              {renderLink(
                'Blocked accounts',
                'Manage your account-wide blocked users',
                'shield-outline',
                () => setChild('blocked')
              )}
            </View>
          </ScrollView>
        ) : null}

        {visible && child === 'notifications' && (
          <LivexaNotificationSettingsScreen
            visible={true}
            onClose={() => setChild(null)}
          />
        )}

        {visible && child === 'blocked' && (
          <LivexaBlockedAccountsScreen
            visible={true}
            onClose={() => setChild(null)}
          />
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
    fontSize: 18,
    fontWeight: '800',
    color: '#F5F7FA',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    color: '#929BA9',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 24,
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderColor: '#252C38',
    borderWidth: StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: 78,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(25,244,91,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  label: {
    color: '#F5F7FA',
    fontWeight: '700',
    fontSize: 14,
  },
  description: {
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
  note: {
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 19,
    marginHorizontal: 4,
    marginTop: 10,
  },
  center: {
    padding: 28,
    alignItems: 'center',
  },
  retry: {
    marginTop: 16,
    padding: 12,
  },
  retryText: {
    color: '#19F45B',
    fontWeight: '700',
  },
});