import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  Modal,
  Pressable,
  Switch,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import {
  getLivexaHostNotificationPreferences,
  setLivexaHostNotificationPreference,
  type LivexaHostNotificationPreferences,
  type LivexaHostNotificationSetting,
} from './LivexaHostNotificationPreferences';

type Props = {
  visible: boolean;
  hostId: string | null;
  onClose: () => void;
};

export default function LivexaHostNotificationSheet({
  visible,
  hostId,
  onClose,
}: Props) {

  const [preferences, setPreferences] =
    useState<LivexaHostNotificationPreferences | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generation = useRef(0);
  const operationBusy = useRef(false);

  const loadedHost = useRef<string | null>(null);

  const load = async () => {

    if (!visible || !hostId || operationBusy.current) return;

    const current = ++generation.current;

    loadedHost.current = null;

    setLoading(true);
    setError('');
    setPreferences(null);

    try {

      const result =
        await getLivexaHostNotificationPreferences(hostId);

      if (generation.current === current) {

        loadedHost.current = hostId;
        setPreferences(result);

      }

    } catch {

      if (generation.current === current) {
        setError('Unable to load account notifications.');
      }

    } finally {

      if (generation.current === current) {
        setLoading(false);
      }

    }
  };

  useEffect(() => {

    if (visible && hostId) {
      void load();
    }

    return () => {
      generation.current += 1;
      loadedHost.current = null;
    };

  }, [visible, hostId]);

  const save = async (
    setting: LivexaHostNotificationSetting,
    enabled: boolean
  ) => {

    if (
      !visible ||
      !hostId ||
      loadedHost.current !== hostId ||
      !preferences ||
      operationBusy.current
    ) return;

    operationBusy.current = true;

    setBusy(true);
    setError('');

    const current = generation.current;

    try {

      const result =
        await setLivexaHostNotificationPreference(
          hostId,
          setting,
          enabled
        );

      if (generation.current === current) {
        setPreferences(result);
      }

    } catch {

      if (generation.current === current) {

        loadedHost.current = null;
        setPreferences(null);

        setError(
          'Unable to confirm saved preferences. Please try again.'
        );

      }

    } finally {

      operationBusy.current = false;
      setBusy(false);

    }
  };

  const close = () => {

    if (operationBusy.current) return;

    onClose();

  };

  const renderRow = (
    setting: LivexaHostNotificationSetting,
    title: string,
    description: string,
    icon: 'radio-outline' | 'videocam-outline'
  ) => {

    if (!preferences) return null;

    return (
      <View style={styles.row}>

        <View style={styles.rowIcon}>
          <Ionicons
            name={icon}
            size={24}
            color="#12B981"
          />
        </View>

        <View style={styles.rowText}>

          <Text style={styles.rowTitle}>
            {title}
          </Text>

          <Text style={styles.description}>
            {description}
          </Text>

        </View>

        <Switch
          accessibilityLabel={title}
          disabled={busy}
          value={preferences[setting]}
          onValueChange={value => {
            void save(setting, value);
          }}
          trackColor={{
            false: '#343C49',
            true: '#12B981',
          }}
          thumbColor="#FFFFFF"
        />

      </View>
    );
  };

  return (
    <Modal
      visible={visible && !!hostId}
      transparent
      animationType="slide"
      onRequestClose={close}
    >

      <View style={styles.overlay}>

        <Pressable
          style={StyleSheet.absoluteFill}
          disabled={busy}
          onPress={close}
          accessibilityLabel="Close notifications"
        />

        <View style={styles.sheet}>

          <View style={styles.handle} />

          <View style={styles.header}>

            <View style={styles.headerIcon}>

              <Ionicons
                name="notifications-outline"
                size={27}
                color="#12B981"
              />

            </View>

            <View style={styles.headerText}>

              <Text style={styles.title}>
                Notifications
              </Text>

              <Text style={styles.description}>
                Manage notifications from this account
              </Text>

            </View>

            <Pressable
              disabled={busy}
              onPress={close}
              style={styles.closeButton}
              accessibilityLabel="Close"
            >

              <Ionicons
                name="close"
                size={25}
                color="#A0A8B5"
              />

            </Pressable>

          </View>

          {loading ? (

            <View style={styles.center}>

              <ActivityIndicator
                size="large"
                color="#12B981"
              />

              <Text style={styles.description}>
                Loading preferences...
              </Text>

            </View>

          ) : error ||
              !preferences ||
              loadedHost.current !== hostId ? (

            <View style={styles.center}>

              <Text style={styles.errorText}>
                {error || 'Preferences unavailable.'}
              </Text>

              <Pressable
                disabled={busy}
                style={styles.retryButton}
                onPress={() => void load()}
              >

                <Text style={styles.retryText}>
                  Try again
                </Text>

              </Pressable>

            </View>

          ) : (

            <View style={styles.card}>

              {renderRow(
                'live_enabled',
                'LIVE notifications',
                'When this account goes LIVE',
                'radio-outline'
              )}

              {renderRow(
                'posts_enabled',
                'New video posts',
                'When this account posts a video',
                'videocam-outline'
              )}

            </View>

          )}

          {busy && (
            <ActivityIndicator
              style={{ marginTop: 14 }}
              color="#12B981"
            />
          )}

          <Text style={styles.footer}>
            Your global notification settings also apply.
          </Text>

        </View>

      </View>

    </Modal>
  );
}

const styles = StyleSheet.create({

  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.68)',
  },

  sheet: {
    backgroundColor: '#141923',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingBottom: 34,
    borderWidth: 1,
    borderColor: '#252C38',
  },

  handle: {
    width: 38,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#505966',
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 22,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },

  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#102D26',
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerText: {
    flex: 1,
    marginLeft: 13,
  },

  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },

  closeButton: {
    width: 38,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },

  card: {
    borderRadius: 16,
    backgroundColor: '#080B12',
    borderWidth: 1,
    borderColor: '#252C38',
    overflow: 'hidden',
  },

  row: {
    minHeight: 86,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },

  rowIcon: {
    width: 34,
    alignItems: 'center',
    marginRight: 10,
  },

  rowText: {
    flex: 1,
    paddingRight: 8,
  },

  rowTitle: {
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '700',
  },

  description: {
    color: '#929CAB',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  footer: {
    color: '#929CAB',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 20,
  },

  center: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },

  errorText: {
    color: '#F5F7FA',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },

  retryButton: {
    backgroundColor: '#12B981',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },

  retryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

});