import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import RewardedAdPlayer from "./RewardedAdPlayer";

export default function RewardedAdButton() {
  const [visible, setVisible] = useState(false);

  if (!__DEV__) return null;

  return (
    <>
      <Pressable
        onPress={() => setVisible(true)}
        accessibilityRole="button"
        accessibilityLabel="Watch and Earn Demo Ad"
        hitSlop={6}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: "#17140D",
          borderColor: "#D9B354",
          borderWidth: 1.3,
          borderRadius: 25,
          paddingHorizontal: 6,
          paddingVertical: 4,
          gap: 5,
        }}
      >
        <View style={{
          width: 21,
          height: 21,
          borderRadius: 11,
          backgroundColor: "#F2CD70",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <Text style={{
            color: "#211808",
            fontSize: 11,
            fontWeight: "900",
          }}>
            {"\u25B6"}
          </Text>
        </View>

        <View>
          <Text style={{
            color: "#FFE3A0",
            fontSize: 10,
            fontWeight: "900",
          }}>
            Watch & Earn
          </Text>

          <Text style={{
            color: "#BBA477",
            fontSize: 7,
            fontWeight: "700",
            marginTop: 1,
          }}>
            DEMO AD
          </Text>
        </View>
      </Pressable>

      {visible && (
        <RewardedAdPlayer
          visible={visible}
          onClose={() => setVisible(false)}
        />
      )}
    </>
  );
}
