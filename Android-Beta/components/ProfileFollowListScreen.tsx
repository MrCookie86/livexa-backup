import { performFollowAction, getFollowStatus } from './LivexaFollowRequestEngine';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, Modal,
  Platform, Pressable, StatusBar, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type Tab = 'Followers' | 'Following';

type Props = {
  visible: boolean;
  userId: string;
  initialTab: Tab;
  onClose: () => void;
  onOpenProfile: (userId: string) => void;
};

type Person = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  isFollowing: boolean;
  isRequested?: boolean;
};

const GREEN = '#19F45B';

export default function ProfileFollowListScreen({
  visible, userId, initialTab, onClose, onOpenProfile,
}: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [people, setPeople] = useState<Person[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const followLock = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) setTab(initialTab);
  }, [visible, initialTab]);

  const loadPeople = useCallback(async () => {
    if (!visible || !userId) return;

    setLoading(true);
    setError('');
    setPeople([]);

    try {
      const { data: auth } = await supabase.auth.getUser();
      const currentUserId = auth.user?.id ?? null;
      setViewerId(currentUserId);

      const column =
        tab === 'Followers' ? 'following_id' : 'follower_id';

      const targetColumn =
        tab === 'Followers' ? 'follower_id' : 'following_id';

      const { data: relations, error: relationError } =
        await supabase
          .from('profile_follows')
          .select('follower_id, following_id')
          .eq(column, userId)
          .limit(200);

      if (relationError) throw relationError;

      const ids = Array.from(
        new Set(
          (relations ?? [])
            .map((item: any) => item[targetColumn])
            .filter(Boolean)
        )
      ) as string[];

      if (ids.length === 0) {
        setPeople([]);
        return;
      }

      const { data: profiles, error: profilesError } =
        await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', ids);

      if (profilesError) throw profilesError;

      let followedIds = new Set<string>();
      let requestedIds = new Set<string>();

      if (currentUserId) {
        const [followingResult, requestResult] = await Promise.all([
          supabase.from('profile_follows').select('following_id')
            .eq('follower_id', currentUserId).in('following_id', ids),
          supabase.from('livexa_follow_requests').select('target_id')
            .eq('requester_id', currentUserId).in('target_id', ids),
        ]);
        if (followingResult.error) throw followingResult.error;
        if (requestResult.error) throw requestResult.error;
        const following = followingResult.data;
        const requests = requestResult.data;

        requestedIds = new Set(
          (requests ?? []).map(row => row.target_id)
        );

        followedIds = new Set(
          (following ?? []).map((item: any) => item.following_id)
        );
      }

      setPeople(
        (profiles ?? []).map((person: any) => ({
          id: person.id,
          username: person.username,
          display_name: person.display_name,
          avatar_url: person.avatar_url,
          isFollowing: followedIds.has(person.id),
          isRequested: !followedIds.has(person.id) &&
            requestedIds.has(person.id),
        }))
      );
    } catch (err: any) {
      setError(err?.message ?? 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [visible, userId, tab]);

  useEffect(() => {
    void loadPeople();
  }, [loadPeople]);

  const toggleFollow = async (person: Person) => {
    if (!viewerId || followLock.current) return;
    if (person.id === viewerId) return;

    followLock.current = true;
    setBusyId(person.id);

    try {
      const currentStatus = await getFollowStatus(
        viewerId,
        person.id
      );

      const status = await performFollowAction(
        viewerId,
        person.id,
        currentStatus === 'following'
          ? 'unfollow'
          : currentStatus === 'requested'
            ? 'cancel'
            : 'follow'
      );

      setPeople(previous =>
        previous.map(item =>
          item.id === person.id
            ? {
                ...item,
                isFollowing: status === 'following',
                isRequested: status === 'requested',
              }
            : item
        )
      );
    } catch (err: any) {
      Alert.alert(
        'Follow error',
        err?.message ?? 'Please try again.'
      );
    } finally {
      followLock.current = false;
      setBusyId(null);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        backgroundColor: '#080B12',
        paddingTop:
          Platform.OS === 'android'
            ? StatusBar.currentHeight ?? 24
            : 52,
      }}>
        <StatusBar
          barStyle="light-content"
          backgroundColor="#080B12"
        />

        <View style={{
          height: 60,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 18,
          borderBottomWidth: 1,
          borderBottomColor: '#252C38',
        }}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons
              name="arrow-back"
              size={26}
              color={GREEN}
            />
          </Pressable>

          <Text style={{
            color: '#FFFFFF',
            fontSize: 19,
            fontWeight: '800',
            marginLeft: 20,
          }}>
            Followers & Following
          </Text>
        </View>

        <View style={{
          flexDirection: 'row',
          backgroundColor: '#111722',
        }}>
          {(['Following', 'Followers'] as Tab[]).map(item => (
            <Pressable
              key={item}
              onPress={() => setTab(item)}
              style={{
                flex: 1,
                paddingVertical: 17,
                alignItems: 'center',
                borderBottomWidth: 3,
                borderBottomColor:
                  tab === item ? GREEN : 'transparent',
              }}
            >
              <Text style={{
                color: tab === item ? '#FFFFFF' : '#929CAB',
                fontWeight: '800',
                fontSize: 15,
              }}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator
            color={GREEN}
            size="large"
            style={{ marginTop: 35 }}
          />
        ) : error ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <Text style={{ color: '#FF7777' }}>
              {error}
            </Text>
            <Pressable
              onPress={() => void loadPeople()}
              style={{ marginTop: 18 }}
            >
              <Text style={{ color: GREEN }}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={people}
            keyExtractor={item => item.id}
            contentContainerStyle={{
              paddingHorizontal: 17,
              paddingTop: 12,
              paddingBottom: 40,
              flexGrow: 1,
            }}
            ListEmptyComponent={
              <View style={{
                alignItems: 'center',
                marginTop: 85,
              }}>
                <Ionicons
                  name="people-outline"
                  size={55}
                  color="#556273"
                />
                <Text style={{
                  color: '#FFFFFF',
                  fontWeight: '800',
                  fontSize: 18,
                  marginTop: 17,
                }}>
                  No {tab.toLowerCase()} yet
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 12,
                gap: 12,
              }}>
                <Pressable
                  onPress={() => onOpenProfile(item.id)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  {item.avatar_url ? (
                    <Image
                      source={{ uri: item.avatar_url }}
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 26,
                      }}
                    />
                  ) : (
                    <View style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      backgroundColor: '#273341',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <Ionicons
                        name="person"
                        size={28}
                        color="#B4BEC9"
                      />
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: '#FFFFFF',
                        fontWeight: '800',
                        fontSize: 14,
                      }}
                    >
                      {item.display_name ||
                        item.username ||
                        'LIVEXA User'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: '#A0A9B6',
                        fontSize: 12,
                        marginTop: 4,
                      }}
                    >
                      {item.username &&
                       !item.username.startsWith('anon_')
                        ? `@${item.username}`
                        : 'View profile'}
                    </Text>
                  </View>
                </Pressable>

                {viewerId && viewerId !== item.id && (
                  <Pressable
                    disabled={busyId !== null}
                    onPress={() => void toggleFollow(item)}
                    style={{
                      minWidth: 96,
                      height: 36,
                      paddingHorizontal: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 9,
                      backgroundColor:
                        item.isFollowing ? '#202934' : GREEN,
                    }}
                  >
                    <Text style={{
                      color:
                        item.isFollowing ? '#FFFFFF' : '#041006',
                      fontWeight: '800',
                      fontSize: 12,
                    }}>
                      {busyId === item.id
                        ? '...'
                        : item.isFollowing ? 'Following' : item.isRequested ? 'Requested' : 'Follow'}
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          />
        )}
      </View>
    </Modal>
  );
}
