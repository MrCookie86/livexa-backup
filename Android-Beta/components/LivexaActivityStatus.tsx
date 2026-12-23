import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

export type ActivityVisibility =
  'public' | 'friends' | 'no_one';

type Presence = {
  user_id: string;
  online: boolean;
  last_active_minutes: number | null;
};

type PresenceMap = Record<string, Presence>;

const GREEN = '#19F45B';

function validMode(value: unknown): value is ActivityVisibility {
  return value === 'public' ||
    value === 'friends' ||
    value === 'no_one';
}

export function activityVisibilityLabel(
  value?: ActivityVisibility | null
) {
  return value === 'public' ? 'Public'
    : value === 'friends' ? 'Friends'
    : value === 'no_one' ? 'No one'
    : 'Unavailable';
}

export function activityStatusLabel(status?: Presence) {
  if (!status) return '';
  if (status.online) return 'Active now';

  const minutes = status.last_active_minutes;

  if (minutes === null || minutes >= 2880) return '';
  if (minutes < 1) return 'Active recently';
  if (minutes < 60) return `Active ${minutes}m ago`;
  if (minutes < 1440) {
    return `Active ${Math.floor(minutes / 60)}h ago`;
  }
  return 'Active yesterday';
}

export function useLivexaInboxPresence(
  items: Array<{ userId?: string }>
) {
  const [mode, setMode] =
    useState<ActivityVisibility | null>(null);

  const [statuses, setStatuses] =
    useState<PresenceMap>({});

  const [revision, setRevision] = useState(0);

  const idsKey = Array.from(new Set(
    items
      .map(item => item.userId)
      .filter((id): id is string => !!id)
  )).sort().join(',');

  useEffect(() => {
    let alive = true;
    let request = 0;
    let activeUid: string | null = null;

    const ids = idsKey ? idsKey.split(',') : [];

    const clear = () => {
      if (!alive) return;
      setStatuses({});
      setMode(null);
    };

    const load = async () => {
      const serial = ++request;

      try {
        const { data: auth } = await supabase.auth.getSession();
        const uid = auth.session?.user.id;

        if (!alive || serial !== request) return;

        if (!uid) {
          clear();
          return;
        }

        activeUid = uid;

        const batches: string[][] = [];

        for (let i = 0; i < ids.length; i += 100) {
          batches.push(ids.slice(i, i + 100));
        }

        if (!batches.length) batches.push([]);

        const next: PresenceMap = {};
        let nextMode: ActivityVisibility | null = null;

        for (const batch of batches) {
          const result = await supabase.rpc(
            'livexa_get_inbox_activity',
            {
              p_expected_user_id: uid,
              p_target_ids: batch,
            }
          );

          if (!alive || serial !== request) return;
          if (result.error) throw result.error;

          if (validMode(result.data?.visibility)) {
            nextMode = result.data.visibility;
          }

          const rows: Presence[] =
            Array.isArray(result.data?.statuses)
              ? result.data.statuses
              : [];

          for (const status of rows) {
            if (batch.includes(status.user_id)) {
              next[status.user_id] = status;
            }
          }
        }

        const { data: current } =
          await supabase.auth.getSession();

        if (
          !alive ||
          serial !== request ||
          current.session?.user.id !== uid
        ) return;

        setMode(nextMode);
        setStatuses(next);
      } catch {
        if (alive && serial === request) clear();
      }
    };

    clear();

    const authListener = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (activeUid && session?.user.id !== activeUid) {
          request++;
          activeUid = null;
          clear();
          setRevision(value => value + 1);
        }
      }
    );

    const appListener = AppState.addEventListener(
      'change',
      state => {
        if (state === 'active') {
          void load();
        } else {
          request++;
          clear();
        }
      }
    );

    if (AppState.currentState === 'active') {
      void load();
    }

    const timer = setInterval(() => {
      if (AppState.currentState === 'active') {
        void load();
      }
    }, 20000);

    return () => {
      alive = false;
      request++;
      clearInterval(timer);
      appListener.remove();
      authListener.data.subscription.unsubscribe();
    };
  }, [idsKey, revision]);

  return {
    mode,
    statuses,
    refresh: () => setRevision(value => value + 1),
  };
}

const OPTIONS: {
  value: ActivityVisibility;
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  {
    value: 'public',
    title: 'Public',
    description:
      'Eligible signed-in LIVEXA users can see when you are active.',
    icon: 'globe-outline',
  },
  {
    value: 'friends',
    title: 'Friends',
    description:
      'Mutual followers can see your status when both accounts share their activity.',
    icon: 'people-outline',
  },
  {
    value: 'no_one',
    title: 'No one',
    description:
      'Hide your activity status. You can still see public activity status.',
    icon: 'lock-closed-outline',
  },
];

export function LivexaActivityStatusSheet({
  visible,
  expectedUserId,
  onClose,
  onSaved,
}: {
  visible: boolean;
  expectedUserId?: string | null;
  onClose: () => void;
  onSaved: (mode: ActivityVisibility) => void;
}) {
  const [uid, setUid] = useState<string | null>(null);
  const [mode, setMode] =
    useState<ActivityVisibility | null>(null);

  const [avatar, setAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const lock = useRef(false);
  const generation = useRef(0);
  const owner = useRef<string | null>(null);
  const closeRef = useRef(onClose);

  closeRef.current = onClose;

  useEffect(() => {
    if (!visible) return;

    let alive = true;
    const token = ++generation.current;

    owner.current = null;
    setUid(null);
    setMode(null);
    setAvatar(null);
    setError('');
    setLoading(true);

    const load = async () => {
      try {
        const auth = await supabase.auth.getUser();
        const user = auth.data.user?.id;

        if (!user || auth.error ||
            (expectedUserId && user !== expectedUserId)) {
          throw new Error('Please sign in again.');
        }

        const [status, profile] = await Promise.all([
          supabase.rpc('livexa_get_inbox_activity', {
            p_expected_user_id: user,
            p_target_ids: [],
          }),

          supabase.from('profiles')
            .select('avatar_url')
            .eq('id', user)
            .maybeSingle(),
        ]);

        const current = await supabase.auth.getSession();

        if (!alive || token !== generation.current ||
            current.data.session?.user.id !== user) {
          return;
        }

        if (status.error ||
            !validMode(status.data?.visibility)) {
          throw new Error('Unable to load Activity Status.');
        }

        owner.current = user;
        setUid(user);
        setMode(status.data.visibility);
        setAvatar(profile.data?.avatar_url ?? null);
      } catch {
        if (alive) setError('Unable to load Activity Status.');
      } finally {
        if (alive) setLoading(false);
      }
    };

    const listener = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (owner.current &&
            session?.user.id !== owner.current) {
          generation.current++;
          closeRef.current();
        }
      }
    );

    void load();

    return () => {
      alive = false;
      generation.current++;
      owner.current = null;
      listener.data.subscription.unsubscribe();
    };
  }, [visible, expectedUserId, reload]);

  const save = async (value: ActivityVisibility) => {
    if (!uid || lock.current) return;

    const token = generation.current;

    lock.current = true;
    setSaving(true);
    setError('');

    try {
      const auth = await supabase.auth.getUser();

      if (auth.error || auth.data.user?.id !== uid ||
          owner.current !== uid) {
        throw new Error('Account changed.');
      }

      const result = await supabase.rpc(
        'livexa_set_activity_visibility',
        {
          p_expected_user_id: uid,
          p_visibility: value,
        }
      );

      if (result.error || result.data !== value) {
        throw new Error('Unable to save.');
      }

      const current = await supabase.auth.getSession();

      if (
        token === generation.current &&
        current.data.session?.user.id === uid &&
        owner.current === uid
      ) {
        setMode(value);
        onSaved(value);
        onClose();
      }
    } catch {
      if (token === generation.current) {
        setError('Unable to save. Please try again.');
      }
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <View style={s.overlay}>
        <Pressable
          style={{ flex: 1 }}
          disabled={saving}
          onPress={onClose}
        />

        <View style={s.sheet}>
          <View style={s.handle} />

          <Pressable
            accessibilityLabel="Close Activity Status"
            disabled={saving}
            onPress={onClose}
            style={s.close}
          >
            <Ionicons name="close" size={24} color="#FFFFFF"/>
          </Pressable>

          <View style={s.avatar}>
            {avatar ? (
              <Image
                source={{ uri: avatar }}
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <Ionicons name="person-outline" size={30} color={GREEN}/>
            )}
          </View>

          <Text style={s.title}>Activity status</Text>

          <Text style={s.subtitle}>
            Choose who can see when you are active.
          </Text>

          {loading ? (
            <ActivityIndicator color={GREEN} style={{ padding: 24 }}/>
          ) : (
            <View style={s.options}>
              {OPTIONS.map(option => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: mode === option.value,
                    disabled: saving || !uid,
                  }}
                  disabled={saving || !uid}
                  onPress={() => void save(option.value)}
                  style={[
                    s.option,
                    mode === option.value && s.selected,
                  ]}
                >
                  <View style={s.optionIcon}>
                    <Ionicons name={option.icon} size={22} color={GREEN}/>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={s.optionTitle}>{option.title}</Text>
                    <Text style={s.description}>{option.description}</Text>
                  </View>

                  <Ionicons
                    name={
                      mode === option.value
                        ? 'radio-button-on'
                        : 'radio-button-off'
                    }
                    size={23}
                    color={
                      mode === option.value
                        ? GREEN
                        : '#64717C'
                    }
                  />
                </Pressable>
              ))}
            </View>
          )}

          {saving && <ActivityIndicator color={GREEN}/>}

          {!!error && (
            <Pressable
              onPress={() => {
                if (!saving) setReload(value => value + 1);
              }}
            >
              <Text style={s.error}>{error} Tap to retry.</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#10161E',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'android' ? 40 : 25,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    backgroundColor: '#4F5B66',
  },
  close: {
    alignSelf: 'flex-end',
    padding: 8,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: GREEN,
    backgroundColor: '#202C31',
    overflow: 'hidden',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 15,
  },
  subtitle: {
    color: '#A1ADB9',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  options: {
    gap: 9,
    marginBottom: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27343C',
    backgroundColor: '#182129',
  },
  selected: {
    borderColor: GREEN,
    backgroundColor: '#142B21',
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(25,244,91,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  description: {
    color: '#A8B5BF',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  error: {
    color: '#FF8190',
    textAlign: 'center',
    fontSize: 13,
    padding: 8,
  },
});