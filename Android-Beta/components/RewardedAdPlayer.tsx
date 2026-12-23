import React from "react";
import { Modal, View, Text, Pressable } from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function RewardedAdPlayer({
  visible,
  onClose,
}: Props) {
  if (!__DEV__ || !visible) return null;

  return (
    <Modal visible={visible} onRequestClose={onClose}>
      <View style={{
        flex: 1,
        backgroundColor: "#000",
        alignItems: "center",
        justifyContent: "center",
      }}>
        <Text style={{ color: "#FFF", fontSize: 16 }}>
          Demo Player Diagnostic
        </Text>

        <Pressable onPress={onClose} style={{ padding: 20 }}>
          <Text style={{ color: "#F2CD70" }}>Close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
