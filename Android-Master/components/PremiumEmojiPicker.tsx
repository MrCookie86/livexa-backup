import React from 'react';
import { Modal, View, Text, Pressable } from 'react-native';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
};

const EMOJIS = [
  String.fromCodePoint(0x2764, 0xFE0F),
  String.fromCodePoint(0x1F602),
  String.fromCodePoint(0x1F60D),
  String.fromCodePoint(0x1F525),
  String.fromCodePoint(0x1F44F),
  String.fromCodePoint(0x1F970),
  String.fromCodePoint(0x1F618),
  String.fromCodePoint(0x1F60E),
  String.fromCodePoint(0x1F389),
  String.fromCodePoint(0x1F49A),
  String.fromCodePoint(0x1F4AF),
  String.fromCodePoint(0x2728),
];

export default function PremiumEmojiPicker({
  visible,
  onClose,
  onSelect,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: 'rgba(0,0,0,0.28)',
        }}
      >
        <Pressable
          onPress={(event) => event.stopPropagation()}
          style={{
            marginHorizontal: 12,
            marginBottom: 58,
            padding: 14,
            borderRadius: 24,
            backgroundColor: 'rgba(12,16,24,0.97)',
            borderWidth: 1,
            borderColor: 'rgba(32,224,112,0.30)',
            shadowColor: '#000',
            shadowOpacity: 0.40,
            shadowRadius: 22,
            elevation: 18,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                flex: 1,
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: '800',
              }}
            >
              Emojis
            </Text>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255,255,255,0.07)',
              }}
            >
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 18 }}>
                ×
              </Text>
            </Pressable>
          </View>

          <View
            style={{
              height: 1,
              backgroundColor: 'rgba(255,255,255,0.08)',
              marginBottom: 12,
            }}
          />

          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 9,
            }}
          >
            {EMOJIS.map((emoji) => (
              <Pressable
                key={emoji}
                onPress={() => onSelect(emoji)}
                style={{
                  width: 48,
                  height: 44,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255,255,255,0.055)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.06)',
                }}
              >
                <Text style={{ fontSize: 25 }}>{emoji}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

