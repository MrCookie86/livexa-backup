import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { supabase } from '../supabaseClient';
import {
  getPendingPKInvitations,
  acceptPKInvitation,
  rejectPKInvitation,
  getPKLiveRoomName,
  type PKMatch,
} from './PKMatchService';

type Props = {
  visible: boolean;
  onClose: () => void;
  onAccepted?: (match: PKMatch) => void;
  hostId?: string | null;
  roomName?: string | null;
  coHostOpponentId?: string | null;
};

export default function PKIncomingInviteModal({
  visible,
  onClose,
  onAccepted,
  hostId,
  roomName,
  coHostOpponentId,
}: Props) {
  const [invitations, setInvitations] = useState<PKMatch[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error('Login required');
      const pending = await getPendingPKInvitations(data.user.id);
      // PK_BIDIRECTIONAL_RECEIVER_V1
      const forHost = hostId && coHostOpponentId
        ? pending.filter(match =>
            (match.host_id === hostId && match.opponent_id === coHostOpponentId) ||
            (match.host_id === coHostOpponentId && match.opponent_id === hostId)
          )
        : hostId
          ? pending.filter(match => match.host_id === hostId)
          : pending;
      if (!roomName) {
        setInvitations(forHost);
      } else {
        // Only show invitations for this specific co-host session.
        const roomMatches = await Promise.all(forHost.map(async (match) => {
          try {
            const actualRoomName = await getPKLiveRoomName(match.room_id);
            if (match.host_id === hostId) {
              return actualRoomName === roomName ? match : null;
            }
            if (!coHostOpponentId || match.host_id !== coHostOpponentId) return null;

            const { data: pkRoom, error: roomError } = await supabase
              .from('live_rooms')
              .select('host_id, status')
              .eq('id', match.room_id)
              .maybeSingle();

            return !roomError && pkRoom?.host_id === match.host_id &&
              pkRoom?.status === 'active' ? match : null;
          } catch {
            return null;
          }
        }));
        setInvitations(roomMatches.filter((match): match is PKMatch => match !== null));
      }
    } catch (error: any) {
      Alert.alert('PK Invitations', error?.message ?? 'Unable to load invitations');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (visible) void load();
  }, [visible, hostId, roomName, coHostOpponentId]);

  const respond = async (match: PKMatch, accept: boolean) => {
    if (busy) return;
    setBusy(true);

    try {
      const success = accept
        ? await acceptPKInvitation(match.id)
        : await rejectPKInvitation(match.id);

      if (!success) {
        throw new Error('Invitation expired or already handled');
      }

      setInvitations(current =>
        current.filter(item => item.id !== match.id)
      );

      if (accept) {
        onAccepted?.({ ...match, status: 'active' });
        Alert.alert('PK Battle', 'Invitation accepted successfully.');
      }

      onClose();
    } catch (error: any) {
      Alert.alert('PK Invitation', error?.message ?? 'Action failed');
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
        backgroundColor: 'rgba(0,0,0,0.78)',
        justifyContent: 'flex-end',
      }}>
        <View style={{
          backgroundColor: '#1C1429',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: 20,
          minHeight: 280,
        }}>
          <Pressable onPress={onClose}>
            <Text style={{ color: '#E5B4FF', textAlign: 'right' }}>
              Close ✕
            </Text>
          </Pressable>

          <Text style={{
            color: '#FFFFFF',
            fontSize: 20,
            fontWeight: '800',
            marginBottom: 18,
          }}>
            PK Battle Invitations
          </Text>

          {busy && <ActivityIndicator color="#D18AFF" />}

          {!busy && invitations.length === 0 && (
            <Text style={{ color: '#B9A9C9' }}>
              No pending PK invitations
            </Text>
          )}

          {invitations.map(match => (
            <View key={match.id} style={{
              backgroundColor: '#30233F',
              padding: 15,
              borderRadius: 15,
              marginBottom: 12,
            }}>
              <Text style={{ color: '#FFFFFF', marginBottom: 12 }}>
                New PK Battle invitation
              </Text>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Pressable
                  disabled={busy}
                  onPress={() => respond(match, false)}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: '#53465F',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#FFFFFF' }}>Reject</Text>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => respond(match, true)}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: '#B13FFF',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{
                    color: '#FFFFFF',
                    fontWeight: '800',
                  }}>
                    Accept
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Modal>
  );
}
