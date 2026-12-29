import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoomContext } from '@livekit/react-native';
import { ParticipantEvent } from 'livekit-client';

// MULTIGUEST_HOST_MIC_BUTTON_V1
function MultiGuestHostMicButton() {
  const room = useRoomContext();
  const participant = room.localParticipant;
  const [enabled, setEnabled] = useState(participant.isMicrophoneEnabled);
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    const sync = () => setEnabled(participant.isMicrophoneEnabled);
    participant.on(ParticipantEvent.TrackMuted, sync);
    participant.on(ParticipantEvent.TrackUnmuted, sync);
    sync();
    return () => {
      participant.off(ParticipantEvent.TrackMuted, sync);
      participant.off(ParticipantEvent.TrackUnmuted, sync);
    };
  }, [participant]);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await participant.setMicrophoneEnabled(!participant.isMicrophoneEnabled);
      setEnabled(participant.isMicrophoneEnabled);
    } catch (error: any) {
      Alert.alert('Host Microphone', error?.message || 'Mic control failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      disabled={busy}
      onPress={() => void toggle()}
      style={{ width: 42, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons
        name={enabled ? 'mic' : 'mic-off'}
        size={23}
        color={enabled ? '#19F45B' : '#FFFFFF'}
      />
      <Text style={{ color: '#D5D5DC', fontSize: 10, marginTop: 2 }}>
        {enabled ? 'Mic On' : 'Mic Off'}
      </Text>
    </Pressable>
  );
}
type Props = {
  onGuests?: () => void;
  onMore?: () => void;
  hostMicControl?: boolean;
  bottomOffset?: number;
  onSendComment?: (text: string) => void;
  onRose?: (count: number) => void;
  onGift?: () => void;
  hideGifts?: boolean;
  hideRoseGift?: boolean;
  hideCommentInput?: boolean;
  viewerKeyboardMode?: boolean;
};

export default function LiveBottomControls({
  onGuests,
  onMore,
  hostMicControl = false,
  bottomOffset = 57,
  onSendComment,
  onRose,
  onGift,
  hideGifts = false,
  hideRoseGift = false,
  hideCommentInput = false,
  viewerKeyboardMode = false,
}: Props) {
  const [commentOpen, setCommentOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [roseCombo, setRoseCombo] = useState(0);
  const [lastRoseTap, setLastRoseTap] = useState(0);

  const closeComment = () => {
    Keyboard.dismiss();
    setCommentOpen(false);
  };

  const sendComment = () => {
    const text = comment.trim();
    if (!text) return;
    onSendComment?.(text);
    setComment('');
    closeComment();
  };

  return (
    <View
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: bottomOffset,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5, padding: 5, borderRadius: 20,
        backgroundColor: 'rgba(8,26,34,0.94)', borderWidth: 1, borderColor: 'rgba(111,220,201,0.30)',
        zIndex: 50,
      }}
    >
      {!hideGifts && !hideCommentInput && (
      <Pressable
        onPress={() => setCommentOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Add a comment"
        style={{
          flex: 1,
          height: 44,
          borderRadius: 22,
          backgroundColor: 'rgba(5,29,28,0.86)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          paddingLeft: 14,
          paddingRight: 14,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <Text
          style={{
            flex: 1,
            color: 'rgba(255,255,255,0.82)',
            fontSize: 13,
            fontWeight: '500',
          }}
        >
          Comment
        </Text>
        <Ionicons name="happy-outline" size={22} color="#D9DCE7" />
      </Pressable>

      )}
      <Pressable
        onPress={() => {
          const now = Date.now();
          const withinComboWindow = now - lastRoseTap <= 1200;
          const nextCombo = withinComboWindow ? Math.min(roseCombo + 1, 100) : 1;
          setRoseCombo(nextCombo);
          setLastRoseTap(now);
          onRose?.(nextCombo);
        }}
        style={{ display: (hideGifts || hideRoseGift || !onRose) ? 'none' : 'flex', width: 42, height: 44, borderRadius: 13, backgroundColor: 'rgba(153,225,199,0.08)', alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ fontSize: 21, lineHeight: 25 }}>
          {String.fromCodePoint(0x1F339)}
        </Text>
        <Text style={{ color: '#D5D5DC', fontSize: 10, fontWeight: '500', marginTop: 2 }}>
          Rose
        </Text>
      </Pressable>

      <Pressable
        onPress={onGift}
        style={{ display: (hideGifts || hideRoseGift || !onGift) ? 'none' : 'flex', width: 42, height: 44, borderRadius: 14, backgroundColor: '#087D59', borderWidth: 1, borderColor: '#48D6A0', alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ fontSize: 23, lineHeight: 27 }}>
          {String.fromCodePoint(0x1F381)}
        </Text>
        <Text style={{ color: '#D5D5DC', fontSize: 10, fontWeight: '500', marginTop: 2 }}>
          Gift
        </Text>
      </Pressable>

      <Pressable
        onPress={onGuests}
        style={{ display: onGuests ? 'flex' : 'none', width: 45, height: 44, borderRadius: 13, backgroundColor: 'rgba(153,225,199,0.08)', alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="people-outline" size={23} color="#E8E8ED" />
        <Text style={{ color: '#D5D5DC', fontSize: 10, fontWeight: '500', marginTop: 2 }}>
          Multi-g...
        </Text>
      </Pressable>

      {hostMicControl ? <MultiGuestHostMicButton /> : null}
      <Pressable
        onPress={onMore}
        style={{ display: (hideGifts || viewerKeyboardMode || !onMore) ? 'none' : 'flex', width: 42, height: 44, borderRadius: 13, backgroundColor: 'rgba(153,225,199,0.08)', alignItems: 'center', justifyContent: 'center', marginLeft: hostMicControl ? 'auto' : 0 }}
      >
        <Ionicons name="ellipsis-horizontal" size={23} color="#FFFFFF" />
        <Text style={{ color: '#D5D5DC', fontSize: 10, fontWeight: '500', marginTop: 2 }}>
          More
        </Text>
      </Pressable>

      <Modal
        visible={commentOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeComment}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: viewerKeyboardMode && Platform.OS === 'android' ? 12 : 0 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          <Pressable
            onPress={closeComment}
            style={{
              ...({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const),
              backgroundColor: 'rgba(0,0,0,0.42)',
            }}
            accessibilityRole="button"
            accessibilityLabel="Close comment composer"
          />

          <View
            style={{
              backgroundColor: 'rgba(7,29,31,0.98)',
              paddingHorizontal: 16,
              paddingTop: viewerKeyboardMode ? 8 : 14,
              paddingBottom: viewerKeyboardMode ? (Platform.OS === 'android' ? 36 : 12) : (Platform.OS === 'android' ? 36 : 24),
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.12)',
            }}
          >
            {!viewerKeyboardMode && (
<View
              style={{
                alignSelf: 'center',
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: 'rgba(255,255,255,0.30)',
                marginBottom: 14,
              }}
            />
)}
            {!viewerKeyboardMode && (
             <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 10 }}>
              Add a comment
            </Text>
             )}

            <View
              style={{
                minHeight: 54,
                borderRadius: 18,
                backgroundColor: '#123436',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.14)',
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 15,
                paddingRight: 7,
              }}
            >
              <TextInput
                autoFocus
                placeholder="Write something..."
                placeholderTextColor="rgba(230,233,242,0.52)"
                value={comment}
                onChangeText={setComment}
                onSubmitEditing={sendComment}
                returnKeyType="send"
                blurOnSubmit={false}
                multiline={false}
                maxLength={500}
                selectionColor="#A8FF3E"
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: 50,
                  color: '#FFFFFF',
                  paddingVertical: 0,
                  fontSize: 16,
                }}
              />
              <Pressable
                onPress={sendComment}
                disabled={!comment.trim()}
                accessibilityRole="button"
                accessibilityLabel="Send comment"
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  marginLeft: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: comment.trim() ? '#A8FF3E' : 'rgba(255,255,255,0.10)',
                }}
              >
                <Ionicons
                  name="send"
                  size={19}
                  color={comment.trim() ? '#10150A' : 'rgba(255,255,255,0.38)'}
                />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}




