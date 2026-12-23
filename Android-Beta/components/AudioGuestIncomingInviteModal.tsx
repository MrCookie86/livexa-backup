import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { supabase } from '../supabaseClient';
import type { AudioGuestInvite } from './useAudioGuestInvitations';

type Props = {
  pendingInvite: AudioGuestInvite | null;
  visible: boolean;
  onClose: () => void;
  onAccepted: (invite: AudioGuestInvite) => void;
};

export default function AudioGuestIncomingInviteModal({
  pendingInvite,
  visible,
  onClose,
  onAccepted,
}: Props) {
  const [busy, setBusy] = useState(false);

  const respond = async (accept: boolean) => {
    if (!pendingInvite || busy) return;

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) {
        throw new Error('Please sign in again.');
      }

      const response = await fetch(
        (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '') + '/api/audio-guests/respond',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            inviteId: pendingInvite.id,
            accept,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result?.error || 'Could not respond to invitation.');
      }

      if (accept) onAccepted(pendingInvite);
      else onClose();
    } catch (error: any) {
      Alert.alert(
        'Audio Guest Invitation',
        error?.message || 'Something went wrong.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade"
      onRequestClose={onClose}>
      <View style={{
        flex: 1,
        justifyContent: 'center',
        padding: 24,
        backgroundColor: 'rgba(0,0,0,0.75)',
      }}>
        <View style={{
          backgroundColor: '#111C20',
          borderRadius: 22,
          padding: 24,
          borderWidth: 1,
          borderColor: '#19F45B',
        }}>
          <Text style={{
            color: '#FFFFFF',
            fontSize: 20,
            fontWeight: '800',
            marginBottom: 12,
          }}>
            Audio Guest Invitation
          </Text>

          <Text style={{
            color: '#C5D2D0',
            fontSize: 14,
            marginBottom: 22,
          }}>
            You are invited to join seat {pendingInvite?.seat_number}
            {'\n'}Microphone only. Your camera will stay off.
          </Text>

          {busy ? (
            <ActivityIndicator color="#19F45B" />
          ) : (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable onPress={() => void respond(false)}
                style={{
                  flex: 1,
                  backgroundColor: '#354247',
                  padding: 13,
                  borderRadius: 14,
                  alignItems: 'center',
                }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  Reject
                </Text>
              </Pressable>

              <Pressable onPress={() => void respond(true)}
                style={{
                  flex: 1,
                  backgroundColor: '#19F45B',
                  padding: 13,
                  borderRadius: 14,
                  alignItems: 'center',
                }}>
                <Text style={{ color: '#071109', fontWeight: '800' }}>
                  Accept
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

