import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import LivexaPasswordChangeScreen from './LivexaPasswordChangeScreen';
import LivexaManageDevicesScreen from './LivexaManageDevicesScreen';
import { LIVEXA_PASSWORD_CHANGE_ENABLED } from './LivexaPasswordChangeEngine';

type Props = {
  securityOnly?: boolean;
  visible: boolean;
  onClose: () => void;
};

type AccountInformation = {
  id: string;
  username: string | null;
  displayName: string | null;
  email: string | null;
  phone: string | null;
};

type InformationRow = {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
};

export default function LivexaAccountSettingsScreen({
  visible,
  onClose,
  securityOnly = false,
}: Props) {
  const [account, setAccount] =
    useState<AccountInformation | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showDevices, setShowDevices] = useState(false);

  useEffect(() => {
    if (!visible) {
      setShowPassword(false);
      setShowDevices(false);
      setAccount(null);
      setError('');
      setLoading(true);
      return;
    }

    let cancelled = false;
    let expectedUserId: string | null = null;
    let invalidated = false;

    setAccount(null);
    setError('');
    setLoading(true);

    const { data: listener } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (
          event === 'SIGNED_OUT' ||
          (
            expectedUserId !== null &&
            session?.user.id !== expectedUserId
          )
        ) {
          invalidated = true;

          if (!cancelled) {
            setAccount(null);
            setLoading(false);
            setError('Your account session has changed.');
          }
        }
      });

    const loadAccount = async () => {
      try {
        const { data: initialSession, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError || !initialSession.session) {
          throw new Error('Authentication required');
        }

        expectedUserId = initialSession.session.user.id;

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        const user = authData.user;

        if (
          authError ||
          !user ||
          user.id !== expectedUserId ||
          invalidated
        ) {
          throw new Error('Account verification failed');
        }

        const { data: profile, error: profileError } =
          await supabase
            .from('profiles')
            .select('id, username, display_name')
            .eq('id', user.id)
            .maybeSingle();

        if (profileError) {
          throw new Error('Profile loading failed');
        }

        const { data: currentSession, error: currentError } =
          await supabase.auth.getSession();

        if (
          cancelled ||
          invalidated
        ) {
          return;
        }

        if (
          currentError ||
          currentSession.session?.user.id !== user.id
        ) {
          throw new Error('Account session changed');
        }

        setAccount({
          id: user.id,
          username: profile?.username ?? null,
          displayName: profile?.display_name ?? null,
          email: user.email ?? null,
          phone: user.phone ?? null,
        });
      } catch {
        if (!cancelled && !invalidated) {
          setAccount(null);
          setError(
            'Unable to load your account information. Please try again.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAccount();

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [visible, reloadKey]);

  const rows: InformationRow[] = account ? [
    {
      label: 'Username',
      value: account.username
        ? `@${account.username}`
        : 'Not set',
      icon: 'at-outline',
    },
    {
      label: 'Display name',
      value: account.displayName || 'Not set',
      icon: 'person-outline',
    },
    {
      label: 'Email address',
      value: account.email || 'Not linked',
      icon: 'mail-outline',
    },
    {
      label: 'Phone number',
      value: account.phone || 'Not linked',
      icon: 'call-outline',
    },
  ] : [];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onClose}
            style={s.headerButton}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#F5F7FA"
            />
          </Pressable>

          <Text style={s.headerTitle}>{securityOnly ? "Security & Permissions" : "Account"}</Text>

          <View style={s.headerButton}>
            <Ionicons
              name={securityOnly ? "shield-checkmark-outline" : "person-circle-outline"}
              size={25}
              color="#19F45B"
            />
          </View>
        </View>

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator
              size="large"
              color="#19F45B"
            />
            <Text style={s.muted}>
              Loading account information...
            </Text>
          </View>
        ) : error ? (
          <View style={s.center}>
            <Ionicons
              name="alert-circle-outline"
              size={36}
              color="#FF536D"
            />

            <Text style={s.errorText}>{error}</Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setLoading(true);
                setError('');
                setReloadKey(value => value + 1);
              }}
              style={s.retryButton}
            >
              <Text style={s.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : account ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.content}
          >
            {!securityOnly && (
              <>
            <Text style={s.sectionTitle}>
              ACCOUNT INFORMATION
            </Text>

            <View style={s.card}>
              {rows.map((row, index) => (
                <View
                  key={row.label}
                  style={[
                    s.item,
                    index < rows.length - 1
                      && s.itemDivider,
                  ]}
                >
                  <View style={s.iconContainer}>
                    <Ionicons
                      name={row.icon}
                      size={22}
                      color="#19F45B"
                    />
                  </View>

                  <View style={s.itemContent}>
                    <Text style={s.itemLabel}>
                      {row.label}
                    </Text>

                    <Text
                      style={s.itemValue}
                      selectable
                    >
                      {row.value}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

              </>
            )}

            {LIVEXA_PASSWORD_CHANGE_ENABLED && (
              <View style={{ marginTop: 24 }}>
                <Text style={s.sectionTitle}>
                  ACCOUNT SECURITY
                </Text>

                <View style={s.card}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Change password"
                    onPress={() => setShowPassword(true)}
                    style={s.item}
                  >
                    <View style={s.iconContainer}>
                      <Ionicons
                        name="key-outline"
                        size={22}
                        color="#19F45B"
                      />
                    </View>

                    <View style={s.itemContent}>
                      <Text style={s.itemLabel}>
                        {securityOnly ? "Change Password" : "Password"}
                      </Text>
                      <Text style={s.itemValue}>
                        Change your account password
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#929BA9"
                    />
                  </Pressable>
                </View>
              </View>
            )}

            {/* LIVEXA_MANAGE_DEVICES_NAVIGATION_V1 */}
            <View style={{ marginTop: 24 }}>
              <Text style={s.sectionTitle}>
                DEVICE SECURITY
              </Text>

              <View style={s.card}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Manage devices"
                  onPress={() => setShowDevices(true)}
                  style={s.item}
                >
                  <View style={s.iconContainer}>
                    <Ionicons
                      name="phone-portrait-outline"
                      size={22}
                      color="#19F45B"
                    />
                  </View>

                  <View style={s.itemContent}>
                    <Text style={s.itemLabel}>
                      Manage Devices
                    </Text>
                    <Text style={s.itemValue}>
                      Review and remove signed-in devices
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#929BA9"
                  />
                </Pressable>
              </View>
            </View>

            {!securityOnly && (
            <View style={s.privacyNote}>
              <Ionicons
                name="lock-closed-outline"
                size={17}
                color="#19F45B"
              />

              <Text style={s.privacyText}>
                Your registered contact information is
                displayed here for your own account.
              </Text>
            </View>
            )}
          </ScrollView>
        ) : null}

        {visible && showDevices && account && !loading && !error && (
          <LivexaManageDevicesScreen
            key={'devices:' + account.id}
            expectedUserId={account.id}
            onClose={() => setShowDevices(false)}
          />
        )}

        {LIVEXA_PASSWORD_CHANGE_ENABLED &&
          visible &&
          showPassword &&
          account && (
            <LivexaPasswordChangeScreen
              key={account.id}
              expectedUserId={account.id}
              onClose={() => setShowPassword(false)}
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
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  headerButton: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 40,
  },
  sectionTitle: {
    color: '#929BA9',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginLeft: 4,
    marginBottom: 11,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    overflow: 'hidden',
  },
  item: {
    minHeight: 76,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  iconContainer: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: 'rgba(25,244,91,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    flex: 1,
    marginLeft: 13,
  },
  itemLabel: {
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
  },
  itemValue: {
    color: '#A0A8B5',
    fontSize: 13,
    marginTop: 5,
    lineHeight: 19,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 20,
    paddingHorizontal: 5,
  },
  privacyText: {
    flex: 1,
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 19,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    gap: 16,
  },
  muted: {
    color: '#929BA9',
    fontSize: 13,
    textAlign: 'center',
  },
  errorText: {
    color: '#F5F7FA',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#19F45B',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 13,
  },
  retryText: {
    color: '#031008',
    fontWeight: '800',
    fontSize: 14,
  },
});