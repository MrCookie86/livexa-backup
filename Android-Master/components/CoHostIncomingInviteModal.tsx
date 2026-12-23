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
  CoHostInvite,
  getCoHostInvites,
  respondToCoHostInvite,
} from './CoHostInviteService';

type Props = {
  pendingInvite: CoHostInvite | null;
  visible: boolean;
  onClose: () => void;
  onAccepted: (invite: CoHostInvite) => void;
};

export default function CoHostIncomingInviteModal({
  pendingInvite,
  visible,
  onClose,
  onAccepted,
}: Props) {
  const [invites, setInvites] = useState<CoHostInvite[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setInvites(visible && pendingInvite ? [pendingInvite] : []);
  }, [visible, pendingInvite]);

  const respond = async (invite: CoHostInvite, accept: boolean) => {
    if (busy) return;

    setBusy(true);
    try {
      const updated = await respondToCoHostInvite(invite.id, accept);

      setInvites(current =>
        current.filter(item => item.id !== invite.id)
      );

      if (accept) {
        onAccepted(updated);
      }

      onClose();
    } catch (error: any) {
      Alert.alert('Co-host', error?.message ?? 'Unable to respond');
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
        backgroundColor: 'rgba(0,0,0,0.7)',
      }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />

        <View style={{
          backgroundColor: '#171222',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: 20,
          minHeight: 280,
        }}>
          <Text style={{
            color: '#FFFFFF',
            fontSize: 20,
            fontWeight: '800',
            marginBottom: 18,
          }}>
            Co-host Invitations
          </Text>

          {busy && <ActivityIndicator color="#D18AFF" />}

          {!busy && invites.length === 0 && (
            <Text style={{ color: '#BBA9C9' }}>
              No pending invitations
            </Text>
          )}

          {invites.map(invite => (
            <View
              key={invite.id}
              style={{
                padding: 14,
                borderRadius: 14,
                backgroundColor: '#2B2139',
                marginBottom: 10,
              }}
            >
              <Text style={{
                color: '#FFFFFF',
                fontWeight: '700',
                marginBottom: 12,
              }}>
                Creator invited you to Co-host LIVE
              </Text>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  disabled={busy}
                  onPress={() => respond(invite, false)}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: '#4B3B55',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#FFFFFF' }}>Decline</Text>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={() => respond(invite, true)}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: '#AD41FF',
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

          <Pressable
            onPress={onClose}
            style={{ alignItems: 'center', padding: 12 }}
          >
            <Text style={{ color: '#CDB6DA' }}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
