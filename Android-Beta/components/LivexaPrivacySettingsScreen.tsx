import {
  LivexaActivityStatusSheet,
  type ActivityVisibility,
  activityVisibilityLabel,
} from './LivexaActivityStatus';
import LivexaFollowRequestsScreen from './LivexaFollowRequestsScreen';
import React, { useEffect, useRef, useState } from 'react';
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
  Alert,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import LivexaBlockedAccountsScreen from './LivexaBlockedAccountsScreen';

type Props = {
  visible: boolean;
  onClose: () => void;
};

type Privacy = {
  private_account: boolean;
  activity_status: boolean;
  activity_visibility: ActivityVisibility;
  direct_messages: string;
  comments: string;
  mentions: string;
  tags: string;
  following_list: string;
  liked_videos: string;
  story_visibility: string;
};

type Item = {
  key: keyof Privacy;
  label: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
};

const groups: { title: string; items: Item[] }[] = [
  {
    title: 'DISCOVERABILITY',
    items: [
      {
        key: 'private_account',
        label: 'Private account',
        description: 'Control who can follow you and view your content.',
        icon: 'lock-closed-outline',
      },
      {
        key: 'activity_status',
        label: 'Activity status',
        description: 'Control whether others can see when you are active.',
        icon: 'ellipse-outline',
      },
    ],
  },
  {
    title: 'INTERACTIONS',
    items: [
      {
        key: 'direct_messages',
        label: 'Direct messages',
        description: 'Choose who can message you.',
        icon: 'chatbubble-outline',
      },
      {
        key: 'comments',
        label: 'Comments',
        description: 'Manage who can comment on your posts.',
        icon: 'chatbubbles-outline',
      },
      {
        key: 'mentions',
        label: 'Mentions',
        description: 'Choose who can mention your account.',
        icon: 'at-outline',
      },
      {
        key: 'tags',
        label: 'Tags',
        description: 'Choose who can tag you.',
        icon: 'pricetag-outline',
      },
    ],
  },
  {
    title: 'CONTENT VISIBILITY',
    items: [
      {
        key: 'following_list',
        label: 'Following list',
        description: 'Manage who can see accounts you follow.',
        icon: 'people-outline',
      },
      {
        key: 'liked_videos',
        label: 'Liked videos',
        description: 'Manage visibility of videos you like.',
        icon: 'heart-outline',
      },
      {
        key: 'story_visibility',
        label: 'Story privacy',
        description: 'Choose who can view your stories.',
        icon: 'eye-outline',
      },
    ],
  },
];

function formatValue(value: string | boolean) {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';

  const labels: Record<string, string> = {
    everyone: 'Everyone',
    friends: 'Friends',
    people_you_follow: 'People you follow',
    no_one: 'No one',
    only_me: 'Only me',
  };

  return labels[value] ?? 'Unavailable';
}

export default function LivexaPrivacySettingsScreen({
  visible,
  onClose,
}: Props) {
  const [settings, setSettings] = useState<Privacy | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [showBlocked, setShowBlocked] = useState(false);
  const [showFollowRequests, setShowFollowRequests] = useState(false);

  useEffect(() => {
    if (!visible) setShowFollowRequests(false);
  }, [visible]);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const ownerRef = useRef<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setShowBlocked(false);
      return;
    }

    let cancelled = false;

    ownerRef.current = null;
    setSettings(null);
    setError('');
    setLoading(true);

    const load = async () => {
      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (authError || !auth.user) {
          throw new Error('Please sign in again.');
        }

        if (cancelled) return;

        const userId = auth.user.id;

        const { error: createError } = await supabase
          .from('livexa_privacy_settings')
          .upsert(
            { user_id: userId },
            { onConflict: 'user_id', ignoreDuplicates: true }
          );

        if (createError) throw createError;
        if (cancelled) return;

        const { data, error: readError } = await supabase
          .from('livexa_privacy_settings')
          .select('*')
          .eq('user_id', userId)
          .single();

        if (readError) throw readError;

        const { data: current } = await supabase.auth.getSession();

        if (current.session?.user.id !== userId) {
          throw new Error('Account session changed.');
        }

        if (!cancelled) {
          ownerRef.current = userId;
          setSettings(data as Privacy);
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load privacy preferences.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [visible, reload]);

  const savePrivacy = async (
    key: 'story_visibility' | 'direct_messages' | 'comments' | 'following_list' | 'liked_videos' | 'activity_status' | 'mentions' | 'tags',
    value: 'everyone' | 'friends' | 'only_me' | 'no_one' | 'people_you_follow' | boolean,
    expectedUserId: string
  ) => {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (
        authError ||
        auth.user?.id !== expectedUserId ||
        ownerRef.current !== expectedUserId
      ) {
        throw new Error('Account session changed.');
      }

      const { data, error } = await supabase
        .from('livexa_privacy_settings')
        .update({
          [key]: value,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', expectedUserId)
        .select('*')
        .single();

      if (error || data?.[key] !== value) {
        throw new Error('Unable to save privacy.');
      }

      const { data: current } = await supabase.auth.getSession();

      if (
        current.session?.user.id === expectedUserId &&
        ownerRef.current === expectedUserId
      ) {
        setSettings(previous =>
          previous ? { ...previous, [key]: value } : null
        );
      }
    } catch {
      Alert.alert('Unable to save', 'Please try again.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  // LIVEXA_PS05I_PRIVATE_ACCOUNT_V1
  const savePrivateAccount = async (enabled: boolean, expectedUserId: string) => {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || auth.user?.id !== expectedUserId || ownerRef.current !== expectedUserId) {
        throw new Error('Account session changed.');
      }
      const { data, error } = await supabase.rpc('livexa_set_private_account', { p_enabled: enabled });
      if (error || data !== enabled) throw new Error('Unable to save private account.');
      const { data: current } = await supabase.auth.getSession();
      if (current.session?.user.id === expectedUserId && ownerRef.current === expectedUserId) {
        setSettings(previous => previous ? { ...previous, private_account: enabled } : null);
      }
    } catch {
      Alert.alert('Unable to save', 'Please try again.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const choosePrivateAccount = (enabled: boolean) => {
    const owner = ownerRef.current;
    if (!owner || !settings || saveLock.current || enabled === settings.private_account) return;
    Alert.alert(
      enabled ? 'Switch to private account?' : 'Switch to public account?',
      enabled
        ? 'Existing followers keep access. New followers need your approval. Previously issued video links may remain valid for up to five minutes.'
        : 'Your account content becomes public, subject to existing content privacy settings. Eligible pending follow requests will become followers.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: enabled ? 'Make private' : 'Make public', onPress: () => void savePrivateAccount(enabled, owner) },
      ],
      { cancelable: true }
    );
  };

  const chooseStoryPrivacy = () => {
    const owner = ownerRef.current;
    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can view your stories?',
      'Existing story audience restrictions also apply.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy('story_visibility', 'everyone', owner),
        },
        {
          text: 'Friends',
          onPress: () => void savePrivacy('story_visibility', 'friends', owner),
        },
        {
          text: 'Only me',
          onPress: () => void savePrivacy('story_visibility', 'only_me', owner),
        },
      ],
      { cancelable: true }
    );
  };

  const chooseDirectMessagePrivacy = () => {
    const owner = ownerRef.current;

    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can send you direct messages?',
      'Friends are accounts you follow that also follow you.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy(
            'direct_messages', 'everyone', owner
          ),
        },
        {
          text: 'Friends',
          onPress: () => void savePrivacy(
            'direct_messages', 'friends', owner
          ),
        },
        {
          text: 'No one',
          onPress: () => void savePrivacy(
            'direct_messages', 'no_one', owner
          ),
        },
      ],
      { cancelable: true }
    );
  };

  const chooseCommentsPrivacy = () => {
    const owner = ownerRef.current;

    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can comment on your videos?',
      'Friends are accounts you follow that also follow you. This setting applies to new video comments.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy(
            'comments', 'everyone', owner
          ),
        },
        {
          text: 'Friends',
          onPress: () => void savePrivacy(
            'comments', 'friends', owner
          ),
        },
        {
          text: 'No one',
          onPress: () => void savePrivacy(
            'comments', 'no_one', owner
          ),
        },
      ],
      { cancelable: true }
    );
  };

  const chooseFollowingListPrivacy = () => {
    const owner = ownerRef.current;

    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can see your following list?',
      'Only me hides your full following list. Individual follow relationships remain visible to the accounts involved.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy(
            'following_list', 'everyone', owner
          ),
        },
        {
          text: 'Only me',
          onPress: () => void savePrivacy(
            'following_list', 'only_me', owner
          ),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ],
      { cancelable: true }
    );
  };

  const chooseLikedVideosPrivacy = () => {
    const owner = ownerRef.current;

    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can see your liked videos?',
      'Choose who can access your liked videos list.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy(
            'liked_videos', 'everyone', owner
          ),
        },
        {
          text: 'Only me',
          onPress: () => void savePrivacy(
            'liked_videos', 'only_me', owner
          ),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ],
      { cancelable: true }
    );
  };

  const [activityStatusOpen, setActivityStatusOpen] = useState(false);

  useEffect(() => {
    if (!visible) setActivityStatusOpen(false);
  }, [visible]);

  const chooseActivityStatus = () => {
    if (!ownerRef.current || saveLock.current || !settings) return;
    setActivityStatusOpen(true);
  };

  const chooseMentionsPrivacy = () => {
    const owner = ownerRef.current;

    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can mention you?',
      'Choose who can mention your account.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy('mentions', 'everyone', owner),
        },
        {
          text: 'People you follow',
          onPress: () => void savePrivacy('mentions', 'people_you_follow', owner),
        },
        {
          text: 'More options',
          onPress: () => Alert.alert(
            'Mentions privacy',
            'Friends or no one',
            [
              {
                text: 'Friends',
                onPress: () => void savePrivacy('mentions', 'friends', owner),
              },
              {
                text: 'No one',
                onPress: () => void savePrivacy('mentions', 'no_one', owner),
              },
              { text: 'Cancel', style: 'cancel' },
            ],
            { cancelable: true }
          ),
        },
      ],
      { cancelable: true }
    );
  };

  const chooseTagsPrivacy = () => {
    const owner = ownerRef.current;

    if (!owner || saveLock.current || !settings) return;

    Alert.alert(
      'Who can tag you?',
      'Choose who can tag your account in posts.',
      [
        {
          text: 'Everyone',
          onPress: () => void savePrivacy('tags', 'everyone', owner),
        },
        {
          text: 'People you follow',
          onPress: () => void savePrivacy('tags', 'people_you_follow', owner),
        },
        {
          text: 'More options',
          onPress: () => Alert.alert(
            'Tags privacy',
            'Friends or no one',
            [
              {
                text: 'Friends',
                onPress: () => void savePrivacy('tags', 'friends', owner),
              },
              {
                text: 'No one',
                onPress: () => void savePrivacy('tags', 'no_one', owner),
              },
              { text: 'Cancel', style: 'cancel' },
            ],
            { cancelable: true }
          ),
        },
      ],
      { cancelable: true }
    );
  };

  const isEnabled = (key: keyof Privacy) =>
    key === 'tags' ||
    key === 'mentions' ||
    key === 'private_account' ||
    key === 'story_visibility' ||
    key === 'direct_messages' ||
    key === 'comments' ||
    key === 'following_list' ||
    key === 'liked_videos' ||
    key === 'activity_status';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <LivexaActivityStatusSheet
          visible={visible && activityStatusOpen}
          expectedUserId={ownerRef.current}
          onClose={() => setActivityStatusOpen(false)}
          onSaved={mode => {
            setSettings(previous => previous ? {
              ...previous,
              activity_visibility: mode,
              activity_status: mode !== 'no_one',
            } : null);
          }}
        />

        <View style={s.header}>
          <Pressable
            style={s.back}
            onPress={onClose}
            accessibilityLabel="Go back"
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={24} color="#F5F7FA" />
          </Pressable>

          <Text style={s.title}>Privacy</Text>

          <Ionicons name="shield-outline" size={23} color="#19F45B" />
        </View>

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator color="#19F45B" />
          </View>
        ) : error ? (
          <View style={s.center}>
            <Text style={s.description}>{error}</Text>
            <Pressable onPress={() => setReload(v => v + 1)}>
              <Text style={s.retry}>Try again</Text>
            </Pressable>
          </View>
        ) : settings ? (
          <ScrollView contentContainerStyle={s.content}>
            <View style={s.notice}>
              <Ionicons
                name="information-circle-outline"
                size={22}
                color="#929BA9"
              />
              <Text style={s.noticeText}>
                Private Account, Activity Status, Story, Direct Message, video Comments, Following List and Liked Videos privacy are available.
                Mentions and Tags privacy are available.
              </Text>
            </View>

            {groups.map(group => (
              <View key={group.title} style={s.section}>
                <Text style={s.sectionTitle}>{group.title}</Text>

                <View style={s.card}>
                  {group.items.map((item, index) => (
                    <Pressable
                      key={item.key}
                      disabled={!isEnabled(item.key) || saving}
                      onPress={item.key === 'private_account' ? undefined : item.key === 'activity_status' ? chooseActivityStatus : item.key === 'liked_videos' ? chooseLikedVideosPrivacy : item.key === 'following_list' ? chooseFollowingListPrivacy : item.key === 'comments' ? chooseCommentsPrivacy : item.key === 'direct_messages' ? chooseDirectMessagePrivacy : item.key === 'mentions' ? chooseMentionsPrivacy : item.key === 'tags' ? chooseTagsPrivacy : chooseStoryPrivacy}
                      style={[
                        s.row,
                        index > 0 && s.divider,
                      ]}
                    >
                      <View style={s.icon}>
                        <Ionicons
                          name={item.icon}
                          size={21}
                          color="#19F45B"
                        />
                      </View>

                      <View style={s.details}>
                        <Text style={s.label}>{item.label}</Text>
                        <Text style={s.description}>
                          {item.description}
                        </Text>
                      </View>

                      {item.key === 'private_account' ? (
                        <Switch
                          value={settings.private_account}
                          onValueChange={choosePrivateAccount}
                          disabled={saving}
                          accessibilityLabel="Private account"
                          trackColor={{ false: '#384150', true: '#168E42' }}
                          thumbColor={settings.private_account ? '#19F45B' : '#D4D8DF'}
                        />
                      ) : (
                        <>
                      <Text style={[
                        s.value,
                        isEnabled(item.key) && {
                          color: '#19F45B',
                        },
                      ]}>
                        {saving && isEnabled(item.key)
                          ? 'Saving...'
                          : (item.key === 'activity_status'
                              ? activityVisibilityLabel(settings.activity_visibility)
                              : formatValue(settings[item.key]))}
                      </Text>

                      {isEnabled(item.key) && (
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color="#19F45B"
                        />
                      )}
                        </>
                      )}
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
            <View style={s.section}>
              <Text style={s.sectionTitle}>SAFETY</Text>

              <View style={s.card}>
                <Pressable
                  style={s.row}
                  disabled={saving}
                  onPress={() => setShowBlocked(true)}
                >
                  <View style={s.icon}>
                    <Ionicons
                      name="ban-outline"
                      size={21}
                      color="#19F45B"
                    />
                  </View>

                  <View style={s.details}>
                    <Text style={s.label}>Blocked accounts</Text>
                    <Text style={s.description}>
                      View and manage blocked accounts.
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#798492"
                  />
                </Pressable>
<Pressable
              onPress={() => setShowFollowRequests(true)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingVertical: 17,
                gap: 12,
                backgroundColor: '#141923',
              }}
            >
              <Ionicons
                name="person-add-outline"
                size={22}
                color="#19F45B"
              />
              <Text style={{
                flex: 1,
                color: '#F5F7FA',
                fontSize: 15,
                fontWeight: '600',
              }}>
                Follow requests
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color="#19F45B"
              />
            </Pressable>
              </View>
            </View>
          </ScrollView>
        ) : null}
        {showFollowRequests && visible && (
          <LivexaFollowRequestsScreen
            visible={true}
            onClose={() => setShowFollowRequests(false)}
          />
        )}
        {visible && showBlocked && (
          <LivexaBlockedAccountsScreen
            visible={true}
            onClose={() => setShowBlocked(false)}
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
  back: {
    width: 42,
    height: 44,
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
    marginRight: 19,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#141923',
    padding: 14,
    borderRadius: 14,
    marginBottom: 24,
  },
  noticeText: {
    flex: 1,
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 18,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#929BA9',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 11,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    overflow: 'hidden',
  },
  row: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    gap: 12,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#252C38',
  },
  icon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: 'rgba(25,244,91,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  details: {
    flex: 1,
  },
  label: {
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 5,
  },
  description: {
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 18,
  },
  value: {
    color: '#929BA9',
    fontSize: 12,
    fontWeight: '600',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  retry: {
    color: '#19F45B',
    marginTop: 16,
    fontWeight: '700',
  },
});