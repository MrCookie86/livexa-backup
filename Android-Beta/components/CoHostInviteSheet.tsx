import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SectionList,
  Modal,
  Pressable,
  Text,
  Image,
  TextInput,
  View,
} from 'react-native';
import { type PKOpponentProfile } from './PKMatchService';
import { sendCoHostInvite } from './CoHostInviteService';
import { getCoHostLiveCandidates } from './LiveDiscoveryEngine';

type Props = {
  visible: boolean;
  roomName: string | null;
  onClose: () => void;
};

export default function CoHostInviteSheet({
  visible,
  roomName,
  onClose,
}: Props) {
  // COHOST_AUTO_LIVE_LIST_V1
  const [query, setQuery] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [friends, setFriends] = useState<PKOpponentProfile[]>([]);
  const [suggested, setSuggested] = useState<PKOpponentProfile[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (!visible) return;

    let active = true;

    const load = async () => {
      try {
        const result = await getCoHostLiveCandidates();
        if (!active) return;

        const convert = (host: (typeof result.friends)[number]): PKOpponentProfile => ({
          id: host.hostId,
          username: host.username,
          display_name: host.displayName,
          avatar_url: host.avatarUrl,
        });

        setFriends(result.friends.map(convert));
        setSuggested(result.suggested.map(convert));
      } catch (error: any) {
        if (active) {
          console.warn('COHOST_LIVE_LIST:', error?.message);
          setFriends([]);
          setSuggested([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    setLoading(true);
    void load();

    const refresh = setInterval(() => {
      void load();
    }, 15000);

    return () => {
      active = false;
      clearInterval(refresh);
    };
  }, [visible]);

  const search = () => {
    setSearchTerm(query.trim().replace(/^@/, '').toLowerCase());
  };

  const matches = (user: PKOpponentProfile) => {
    if (!searchTerm) return true;
    return (
      (user.username ?? '').toLowerCase().includes(searchTerm) ||
      (user.display_name ?? '').toLowerCase().includes(searchTerm)
    );
  };

  const sections = [
    { title: 'LIVE Friends', data: friends.filter(matches) },
    { title: 'Suggested LIVE Hosts', data: suggested.filter(matches) },
  ].filter(section => section.data.length > 0);
  const invite = async (user: PKOpponentProfile) => {
    if (busy) return;

    if (!roomName) {
      Alert.alert('Co-host', 'Start LIVE before inviting a creator.');
      return;
    }

    setBusy(true);
    try {
      await sendCoHostInvite(roomName, user.id);

      Alert.alert(
        'Invitation Sent',
        `Co-host invitation sent to @${user.username ?? 'creator'}.`
      );

      onClose();
    } catch (error: any) {
      Alert.alert('Invitation Failed', error?.message ?? 'Unable to invite');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.65)',
      }}>
        <Pressable
          onPress={onClose}
          style={{ flex: 1 }}
        />

        <View style={{
          backgroundColor: '#171222',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: 18,
          paddingBottom: 48,
          minHeight: 360,
          maxHeight: '75%',
        }}>
          <Text style={{
            color: '#FFFFFF',
            fontSize: 19,
            fontWeight: '800',
            marginBottom: 15,
          }}>
            Invite Co-host
          </Text>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search creator username"
              placeholderTextColor="#999"
              autoCapitalize="none"
              style={{
                flex: 1,
                color: '#FFFFFF',
                backgroundColor: '#292036',
                borderRadius: 12,
                paddingHorizontal: 14,
              }}
            />

            <Pressable
              onPress={search}
              disabled={busy}
              style={{
                backgroundColor: '#AD41FF',
                padding: 13,
                borderRadius: 12,
                justifyContent: 'center',
              }}
            >
              <Text style={{
                color: '#FFFFFF',
                fontWeight: '800',
              }}>
                Search
              </Text>
            </Pressable>
          </View>

          {busy && (
            <ActivityIndicator
              color="#D18AFF"
              style={{ marginTop: 15 }}
            />
          )}

          <SectionList
            sections={sections}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            renderSectionHeader={({ section }) => (
              <Text style={{
                color: '#8CFFB7',
                fontSize: 13,
                fontWeight: '800',
                marginTop: 17,
                marginBottom: 7,
              }}>
                {section.title}
              </Text>
            )}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => invite(item)}
                disabled={busy}
                style={{
                  paddingVertical: 15,
                  borderBottomWidth: 1,
                  borderBottomColor: 'rgba(110,255,190,0.12)',
                }}
              >
                {/* COHOST_AVATAR_ROW_V1 */}
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                }}>
                  {item.avatar_url && /^https:\/\//i.test(item.avatar_url) ? (
                    <Image
                      source={{ uri: item.avatar_url }}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 23,
                        backgroundColor: '#10251A',
                      }}
                    />
                  ) : (
                    <View style={{
                      width: 46,
                      height: 46,
                      borderRadius: 23,
                      backgroundColor: '#173824',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <Text style={{
                        color: '#B7E8C5',
                        fontSize: 19,
                        fontWeight: '800',
                      }}>
                        {(item.username ?? 'C').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: '800',
                    }}>
                      @{item.username ?? 'creator'}
                    </Text>
                    <Text style={{
                      color: '#A9C5B8',
                      fontSize: 12,
                      marginTop: 4,
                    }}>
                      {item.display_name ?? 'LIVE Creator'}
                    </Text>
                  </View>

                  <View style={{
                    paddingHorizontal: 13,
                    paddingVertical: 9,
                    borderRadius: 12,
                    backgroundColor: 'rgba(25,244,91,0.18)',
                    borderWidth: 1,
                    borderColor: 'rgba(25,244,91,0.45)',
                  }}>
                    <Text style={{
                      color: '#B7FFCC',
                      fontSize: 12,
                      fontWeight: '800',
                    }}>
                      Invite
                    </Text>
                  </View>
                </View>
              </Pressable>
            )}
            ListEmptyComponent={
              !loading ? (
                <Text style={{
                  color: '#A9C5B8',
                  textAlign: 'center',
                  marginTop: 25,
                }}>
                  No LIVE hosts available
                </Text>
              ) : null
            }
          />

          <Pressable
            onPress={onClose}
            style={{
              padding: 14,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#CDB6DA' }}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
