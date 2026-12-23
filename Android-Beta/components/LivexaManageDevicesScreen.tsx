import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, Modal,
  SafeAreaView, StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type DeviceSession = {
  session_id: string;
  created_at: string | null;
  last_activity_at: string | null;
  user_agent: string | null;
  platform: string | null;
  is_current: boolean;
};

type Props = {
  expectedUserId: string;
  onClose: () => void;
};

function formatDate(value: string | null) {
  if (!value) return 'Unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unavailable'
    : date.toLocaleString();
}

export default function LivexaManageDevicesScreen({
  expectedUserId,
  onClose,
}: Props) {
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const mounted = useRef(false);
  const locked = useRef(false);
  const sessionId = useRef<string | null>(null);

  const verifySession = async () => {
    const { data, error } = await supabase.auth.getSession();

    if (error || data.session?.user.id !== expectedUserId) {
      throw new Error('Your session has changed');
    }

    const token = data.session.access_token;
    const claims = await supabase.auth.getClaims(token);
    const id = claims.data?.claims?.session_id;

    if (
      claims.error ||
      claims.data?.claims?.sub !== expectedUserId ||
      typeof id !== 'string'
    ) {
      throw new Error('Unable to verify your session');
    }

    if (sessionId.current && sessionId.current !== id) {
      throw new Error('Your session has changed');
    }

    sessionId.current = id;
    return id;
  };

  const load = async () => {
    if (!mounted.current) return;

    setLoading(true);
    setError('');

    try {
      const current = await verifySession();

      const { data, error } = await supabase.rpc(
        'livexa_get_my_sessions'
      );

      if (error) throw error;

      await verifySession();

      if (!Array.isArray(data)) {
        throw new Error('Invalid device session response');
      }

      const rows = data as DeviceSession[];

      if (!rows.some(
        item => item.is_current && item.session_id === current
      )) {
        throw new Error('Current session could not be verified');
      }

      if (mounted.current) setDevices(rows);
    } catch {
      if (mounted.current) {
        setDevices([]);
        setError('Unable to load devices. Please try again.');
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    mounted.current = true;
    void load();

    return () => {
      mounted.current = false;
    };
  }, [expectedUserId]);

  const revoke = async (target: string | null) => {
    if (!mounted.current || locked.current) return;

    locked.current = true;
    setBusy(true);

    try {
      const current = await verifySession();

      if (target === current) {
        throw new Error('Current device cannot be removed here');
      }

      const { data, error } = await supabase.rpc(
        'livexa_revoke_my_sessions',
        {
          p_session_id: target,
          p_all_other_sessions: target === null,
        }
      );

      if (error) throw error;

      await verifySession();

      if (mounted.current) {
        Alert.alert(
          'Manage Devices',
          Number(data) > 0
            ? 'Selected sessions have been revoked.'
            : 'No matching active sessions remain.'
        );

        await load();
      }
    } catch {
      if (mounted.current) {
        Alert.alert(
          'Manage Devices',
          'Unable to complete the request. Refresh your devices and try again.'
        );
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const confirm = (target: string | null) => {
    Alert.alert(
      target ? 'Remove device?' : 'Log out other devices?',
      target
        ? 'This session will be revoked.'
        : 'All other sessions will be revoked. This device will remain signed in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => { void revoke(target); },
        },
      ]
    );
  };

  const others = devices.filter(item => !item.is_current);

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => { if (!busy) onClose(); }}
    >
      <SafeAreaView style={s.root}>
        <View style={s.header}>
          <Pressable disabled={busy} onPress={onClose}>
            <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
          </Pressable>
          <Text style={s.title}>Manage Devices</Text>
          <Pressable
            disabled={busy || loading}
            onPress={() => { void load(); }}
          >
            <Ionicons name="refresh-outline" size={23} color="#19F45B" />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.description}>
            Review your signed-in sessions and remove devices you no longer use.
          </Text>

          {loading ? (
            <ActivityIndicator color="#19F45B" style={{ margin: 30 }} />
          ) : error ? (
            <View style={s.card}>
              <Text style={s.detail}>{error}</Text>
              <Pressable onPress={() => { void load(); }}>
                <Text style={s.green}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {devices.map(device => (
                <View key={device.session_id} style={s.card}>
                  <View style={s.row}>
                    <Ionicons
                      name="phone-portrait-outline"
                      size={26}
                      color={device.is_current ? '#19F45B' : '#A4ADBA'}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={s.device}>
                        {device.platform || 'Unknown platform'}
                      </Text>
                      {device.is_current && (
                        <Text style={s.green}>Current device</Text>
                      )}
                    </View>
                    {!device.is_current && (
                      <Pressable
                        disabled={busy}
                        onPress={() => confirm(device.session_id)}
                      >
                        <Ionicons
                          name="log-out-outline"
                          size={24}
                          color="#FF626B"
                        />
                      </Pressable>
                    )}
                  </View>

                  <Text style={s.detail}>
                    Signed in: {formatDate(device.created_at)}
                  </Text>
                  <Text style={s.detail}>
                    Last activity: {formatDate(device.last_activity_at)}
                  </Text>
                </View>
              ))}

              {others.length > 0 && (
                <Pressable
                  disabled={busy}
                  style={s.logout}
                  onPress={() => confirm(null)}
                >
                  {busy ? (
                    <ActivityIndicator color="#FF626B" />
                  ) : (
                    <Text style={s.red}>Log out all other devices</Text>
                  )}
                </Pressable>
              )}

              {others.length === 0 && (
                <Text style={s.description}>
                  No other active sessions.
                </Text>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#080B12' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  title: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  content: { padding: 18, paddingBottom: 50 },
  description: {
    color: '#929BAA',
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 18,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    padding: 17,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#232B37',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginBottom: 12,
  },
  device: { color: '#F5F7FA', fontSize: 16, fontWeight: '700' },
  green: { color: '#19F45B', fontSize: 13, marginTop: 5 },
  detail: { color: '#A4ADBA', fontSize: 12, marginTop: 6 },
  logout: {
    borderWidth: 1,
    borderColor: '#66333C',
    backgroundColor: '#24151D',
    borderRadius: 15,
    padding: 17,
    alignItems: 'center',
    marginTop: 14,
  },
  red: { color: '#FF626B', fontSize: 14, fontWeight: '700' },
});