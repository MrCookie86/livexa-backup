import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  Modal,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import {
  getLivexaNotificationPreferences,
  setLivexaNotificationPreference,
  setLivexaNotificationMute,
  type LivexaNotificationPreferences,
  type LivexaNotificationSetting,
  type LivexaMuteMinutes,
} from './LivexaNotificationPreferences';

type Props = {
  visible: boolean;
  onClose: () => void;
};

type SettingRow = {
  key: LivexaNotificationSetting;
  title: string;
  description: string;
};

const interactions: SettingRow[] = [
  {
    key: 'post_likes',
    title: 'Likes',
    description: 'When someone likes your video',
  },
  {
    key: 'post_comments',
    title: 'Comments',
    description: 'When someone comments on your video',
  },
  {
    key: 'new_followers',
    title: 'New followers',
    description: 'When someone follows your account',
  },
  {
    key: 'direct_messages',
    title: 'Direct messages',
    description: 'When you receive a new message',
  },
  {
    key: 'story_reactions',
    title: 'Story reactions',
    description: 'When someone reacts to your story',
  },
];

const following: SettingRow[] = [
  {
    key: 'following_live',
    title: 'LIVE notifications',
    description: 'When accounts you follow go LIVE',
  },
  {
    key: 'following_posts',
    title: 'New video posts',
    description: 'When accounts you follow post a video',
  },
];

const muteOptions: {
  title: string;
  minutes: LivexaMuteMinutes;
}[] = [
  { title: 'Off', minutes: 0 },
  { title: '15 minutes', minutes: 15 },
  { title: '1 hour', minutes: 60 },
  { title: '8 hours', minutes: 480 },
  { title: '24 hours', minutes: 1440 },
  { title: '7 days', minutes: 10080 },
];

export default function LivexaNotificationSettingsScreen({
  visible,
  onClose,
}: Props) {

  const [preferences, setPreferences] =
    useState<LivexaNotificationPreferences | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [muteOpen, setMuteOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  const generation = useRef(0);
  const operationBusy = useRef(false);

  const loadPreferences = async () => {

    const current = ++generation.current;

    setLoading(true);
    setError('');
    setPreferences(null);

    try {

      const result =
        await getLivexaNotificationPreferences();

      if (generation.current === current) {
        setPreferences(result);
      }

    } catch {

      if (generation.current === current) {
        setError('Unable to load notification settings.');
      }

    } finally {

      if (generation.current === current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {

    if (!visible) return;

    setNow(Date.now());
    setMuteOpen(false);

    void loadPreferences();

    const timer = setInterval(
      () => setNow(Date.now()),
      30000
    );

    return () => {
      generation.current += 1;
      clearInterval(timer);
    };

  }, [visible]);

  const save = async (
    action: () => Promise<LivexaNotificationPreferences>
  ) => {

    if (operationBusy.current || !preferences) return;

    operationBusy.current = true;
    setBusy(true);

    const current = generation.current;

    try {

      const result = await action();

      if (generation.current === current) {
        setPreferences(result);
        setNow(Date.now());
      }

    } catch {

      if (generation.current === current) {

        setPreferences(null);
        setError(
          'Unable to confirm saved settings. Reload to continue.'
        );

        Alert.alert(
          'Notifications',
          'Your settings could not be confirmed.'
        );
      }

    } finally {

      operationBusy.current = false;
      setBusy(false);
    }
  };

  const close = () => {
    if (operationBusy.current) return;
    setMuteOpen(false);
    onClose();
  };

  const muteUntil = preferences?.muted_until
    ? Date.parse(preferences.muted_until)
    : 0;

  const muted = muteUntil > now;

  const renderSetting = (
    item: SettingRow,
    master = false
  ) => {

    if (!preferences) return null;

    const disabled =
      busy || (!master && !preferences.push_enabled);

    return (
      <View
        key={item.key}
        style={[
          styles.settingRow,
          disabled && { opacity: 0.5 },
        ]}
      >
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>
            {item.title}
          </Text>
          <Text style={styles.description}>
            {item.description}
          </Text>
        </View>

        <Switch
          accessibilityLabel={item.title}
          disabled={disabled}
          value={preferences[item.key]}
          onValueChange={value => {
            void save(() =>
              setLivexaNotificationPreference(
                item.key,
                value
              )
            );
          }}
          trackColor={{
            false: '#343C49',
            true: '#12B981',
          }}
          thumbColor="#FFFFFF"
          ios_backgroundColor="#343C49"
        />
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView style={styles.root}>

        <StatusBar barStyle="light-content" />

        <View style={styles.header}>

          <Pressable
            onPress={close}
            disabled={busy}
            style={styles.backButton}
            accessibilityLabel="Back"
          >
            <Ionicons
              name="arrow-back"
              size={25}
              color="#FFFFFF"
            />
          </Pressable>

          <Text style={styles.headerTitle}>
            Push notifications
          </Text>

          <View style={styles.headerIcon}>
            <Ionicons
              name="notifications-outline"
              size={23}
              color="#A0A8B5"
            />
          </View>

        </View>

        {loading ? (

          <View style={styles.center}>
            <ActivityIndicator
              size="large"
              color="#12B981"
            />
            <Text style={styles.description}>
              Loading your preferences...
            </Text>
          </View>

        ) : error || !preferences ? (

          <View style={styles.center}>

            <Ionicons
              name="cloud-offline-outline"
              size={42}
              color="#A0A8B5"
            />

            <Text style={styles.errorText}>
              {error || 'Settings unavailable.'}
            </Text>

            <Pressable
              style={styles.retryButton}
              disabled={busy}
              onPress={() => void loadPreferences()}
            >
              <Text style={styles.retryText}>
                Try again
              </Text>
            </Pressable>

          </View>

        ) : (

          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >

            <Text style={styles.sectionTitle}>
              GENERAL
            </Text>

            <View style={styles.card}>

              {renderSetting({
                key: 'push_enabled',
                title: 'Allow push notifications',
                description: 'Manage all LIVEXA push notifications',
              }, true)}

              <Pressable
                disabled={busy}
                onPress={() => setMuteOpen(true)}
                style={styles.settingRow}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    Mute notifications
                  </Text>
                  <Text style={styles.description}>
                    Temporarily pause push notifications
                  </Text>
                </View>

                <Text style={styles.value}>
                  {muted ? 'On' : 'Off'}
                </Text>

                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color="#A0A8B5"
                />
              </Pressable>

              {muted && (
                <Text style={styles.muteNotice}>
                  Muted until {
                    new Date(muteUntil).toLocaleString()
                  }
                </Text>
              )}

            </View>

            <Text style={styles.sectionTitle}>
              INTERACTIONS
            </Text>

            <View style={styles.card}>
              {interactions.map(
                item => renderSetting(item)
              )}
            </View>

            <Text style={styles.sectionTitle}>
              FOLLOWING
            </Text>

            <View style={styles.card}>
              {following.map(
                item => renderSetting(item)
              )}
            </View>

            <Text style={styles.sectionTitle}>
              DEVICE PERMISSIONS
            </Text>

            <View style={styles.card}>
              <Pressable
                disabled={busy}
                style={styles.settingRow}
                onPress={() => {
                  Linking.openSettings().catch(() => {
                    Alert.alert(
                      'Notifications',
                      'Open your device settings manually.'
                    );
                  });
                }}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    Device notification settings
                  </Text>
                  <Text style={styles.description}>
                    Manage Android notification permissions
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color="#A0A8B5"
                />
              </Pressable>
            </View>

            <Text style={styles.footer}>
              Push notification preferences do not affect
              your account login or in-app activity.
            </Text>

          </ScrollView>
        )}

        <Modal
          visible={visible && muteOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setMuteOpen(false)}
        >
          <View style={styles.overlay}>

            <View style={styles.sheet}>

              <View style={styles.handle} />

              <Text style={styles.sheetTitle}>
                Mute notifications
              </Text>

              {muteOptions.map(option => (

                <Pressable
                  key={option.minutes}
                  disabled={busy}
                  style={styles.muteOption}
                  onPress={() => {

                    setMuteOpen(false);

                    void save(() =>
                      setLivexaNotificationMute(
                        option.minutes
                      )
                    );
                  }}
                >
                  <Text style={styles.rowTitle}>
                    {option.title}
                  </Text>

                  {option.minutes === 0 && !muted && (
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color="#12B981"
                    />
                  )}
                </Pressable>

              ))}

              <Pressable
                style={styles.cancelButton}
                onPress={() => setMuteOpen(false)}
              >
                <Text style={styles.cancelText}>
                  Cancel
                </Text>
              </Pressable>

            </View>

          </View>
        </Modal>

      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({

  root: {
    flex: 1,
    backgroundColor: '#080B12',
  },

  header: {
    height: 64,
    backgroundColor: '#141923',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#252C38',
    paddingHorizontal: 12,
  },

  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },

  headerIcon: {
    width: 44,
    alignItems: 'center',
  },

  content: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },

  sectionTitle: {
    color: '#A0A8B5',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 4,
  },

  card: {
    backgroundColor: '#141923',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#252C38',
    overflow: 'hidden',
  },

  settingRow: {
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },

  rowText: {
    flex: 1,
    paddingRight: 12,
  },

  rowTitle: {
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
  },

  description: {
    color: '#929CAB',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  value: {
    color: '#12B981',
    fontSize: 13,
    fontWeight: '700',
    marginRight: 8,
  },

  muteNotice: {
    color: '#12B981',
    fontSize: 12,
    padding: 14,
  },

  footer: {
    color: '#929CAB',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 15,
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  errorText: {
    color: '#F5F7FA',
    fontSize: 15,
    textAlign: 'center',
    marginVertical: 16,
  },

  retryButton: {
    backgroundColor: '#12B981',
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },

  retryText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },

  sheet: {
    backgroundColor: '#141923',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 28,
  },

  handle: {
    width: 36,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#505966',
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 20,
  },

  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 15,
    textAlign: 'center',
  },

  muteOption: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },

  cancelButton: {
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#252C38',
    alignItems: 'center',
  },

  cancelText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

});