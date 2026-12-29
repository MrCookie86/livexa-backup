import React, { useState } from 'react';
import {
  Alert, FlatList, Modal, Pressable,
  Text, TextInput, View, ActivityIndicator,
} from 'react-native';
import {
  searchPKOpponents,
  createPKInvitation,
  type PKOpponentProfile,
} from './PKMatchService';

type Props = {
  visible: boolean;
  roomId: string | null;
  onClose: () => void;
};

export default function PKOpponentInviteModal({
  visible, roomId, onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<PKOpponentProfile[]>([]);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (busy) return;
    setBusy(true);
    try {
      setUsers(await searchPKOpponents(query));
    } catch (e: any) {
      Alert.alert('Search Error', e?.message ?? 'Search failed');
    } finally {
      setBusy(false);
    }
  };

  const invite = async (user: PKOpponentProfile) => {
    if (busy) return;
    if (!roomId) {
      Alert.alert('PK Invite', 'Start a LIVE room first.');
      return;
    }
    setBusy(true);
    try {
      await createPKInvitation(roomId, user.id);
      Alert.alert(
        'PK Invitation Sent',
        `Invitation created for @${user.username ?? 'user'}.`
      );
      onClose();
    } catch (e: any) {
      Alert.alert('Invite Failed', e?.message ?? 'Unable to invite');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide"
      onRequestClose={onClose}>
      <View style={{
        flex: 1, backgroundColor: 'rgba(0,0,0,0.75)',
        justifyContent: 'flex-end',
      }}>
        <View style={{
          backgroundColor: '#171222', borderTopLeftRadius: 24,
          borderTopRightRadius: 24, padding: 18, height: '65%',
        }}>
          <Pressable onPress={onClose}>
            <Text style={{ color: '#E9B8FF', textAlign: 'right' }}>
              Close ✕
            </Text>
          </Pressable>

          <Text style={{
            color: '#FFFFFF', fontSize: 19,
            fontWeight: '800', marginBottom: 15,
          }}>
            Invite PK Opponent
          </Text>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search username"
              placeholderTextColor="#999"
              autoCapitalize="none"
              style={{
                flex: 1, backgroundColor: '#292036',
                color: '#FFFFFF', borderRadius: 12,
                paddingHorizontal: 14,
              }}
            />
            <Pressable onPress={search} disabled={busy}
              style={{
                backgroundColor: '#AD41FF', padding: 13,
                borderRadius: 12, justifyContent: 'center',
              }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
                Search
              </Text>
            </Pressable>
          </View>

          {busy && <ActivityIndicator color="#D18AFF"
            style={{ marginTop: 15 }} />}

          <FlatList
            data={users}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable onPress={() => invite(item)}
                disabled={busy}
                style={{
                  flexDirection: 'row', alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 15,
                  borderBottomWidth: 1, borderBottomColor: '#352B42',
                }}>
                <View style={{ flex: 1 }}>
                  <Text style={{
                    color: '#FFFFFF', fontWeight: '700',
                  }}>
                    {item.display_name || item.username || 'User'}
                  </Text>
                  <Text style={{ color: '#B9A9C9' }}>
                    @{item.username ?? 'unknown'}
                  </Text>
                </View>
                <Text style={{
                  color: '#F0BCFF', fontWeight: '800',
                }}>
                  Invite
                </Text>
              </Pressable>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}
