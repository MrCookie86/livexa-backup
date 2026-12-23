import React, { useState } from 'react';
import { View, Text, Pressable, Modal, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  onGuests?: () => void;
  onMore?: () => void;
  onSendComment?: (text: string) => void;
  onRose?: (count: number) => void;
};

export default function LiveBottomControls({ onGuests, onMore, onSendComment, onRose }: Props) {
  const [commentOpen, setCommentOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [roseCombo, setRoseCombo] = useState(0);
  const [lastRoseTap, setLastRoseTap] = useState(0);

  return (
    <View
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        zIndex: 50,
      }}
    >
      {/* COMMENT BOX */}
      <Pressable
  onPress={() => setCommentOpen(true)}
        style={{
          flex: 1,
          height: 52,
          borderRadius: 27,
          backgroundColor: 'rgba(10,10,14,0.78)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.16)',
          paddingLeft: 18,
          paddingRight: 12,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <Text
          style={{
            flex: 1,
            color: 'rgba(255,255,255,0.78)',
            fontSize: 15,
            fontWeight: '500',
          }}
        >
          Add a comment...
        </Text>

        <Ionicons
          name="happy-outline"
          size={25}
          color="rgba(255,255,255,0.82)"
        />
      </Pressable>

      {/* ROSE */}
      <Pressable
        onPress={() => {
          const now = Date.now();
          const withinComboWindow = now - lastRoseTap <= 1200;
          const nextCombo = withinComboWindow
            ? Math.min(roseCombo + 1, 100)
            : 1;

          setRoseCombo(nextCombo);
          setLastRoseTap(now);
          onRose?.(nextCombo);
        }}
        style={{
          width: 48,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 22, lineHeight: 26 }}>🌹</Text>
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '600',
            marginTop: 2,
          }}
        >
          Rose
        </Text>
      </Pressable>

      {/* GIFT */}
      <Pressable
        style={{
          width: 48,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 27, lineHeight: 31 }}>🎁</Text>
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '600',
            marginTop: 2,
          }}
        >
          Gift
        </Text>
      </Pressable>

      {/* MULTI-GUEST */}
      <Pressable
        onPress={onGuests}
        style={{
          width: 52,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name="people-outline"
          size={29}
          color="#D85CFF"
        />
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '600',
            marginTop: 2,
          }}
        >
          Multi-g...
        </Text>
      </Pressable>

      {/* MORE */}
      <Pressable
        onPress={onMore}
        style={{
          width: 46,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name="ellipsis-horizontal"
          size={30}
          color="#FFFFFF"
        />
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '600',
            marginTop: 2,
          }}
        >
          More
        </Text>
      </Pressable>
            <Modal
        visible={commentOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCommentOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: 'rgba(0,0,0,0.35)',
          }}
        >
          <View
            style={{
              backgroundColor: '#15151C',
              padding: 16,
              paddingBottom: 28,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
            }}
          >
            <TextInput
              autoFocus
              placeholder="Add a comment..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              value={comment}
              onChangeText={setComment}
             onSubmitEditing={() => {
            const text = comment.trim();

             if (text) {
            onSendComment?.(text);
             }

            setComment('');
            setCommentOpen(false);
            }}
              returnKeyType="send"
              style={{
                height: 50,
                borderRadius: 25,
                backgroundColor: '#24242D',
                color: '#FFFFFF',
                paddingHorizontal: 18,
                fontSize: 16,
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
