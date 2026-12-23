import React from 'react';
import { View, StyleSheet } from 'react-native';
type GiftLayoutKind = 'small' | 'cinematic';

export type GiftCanvasBounds = {
  top?: number;
  height?: number;
  bottom: number;
};

type Props = {
  kind: GiftLayoutKind;
  bounds: GiftCanvasBounds;
  children: React.ReactNode;
};

export default function UniversalGiftCanvas({
  kind,
  bounds,
  children,
}: Props) {
  return (
    <View
      onLayout={e => console.log("[GiftCanvasLayout]", e.nativeEvent.layout)}
      pointerEvents="none"
      style={[
        styles.canvas,
        {
          top: bounds.top,
          height: bounds.height,
          bottom: bounds.bottom,
        },
      ]}
    >
      <View
        onLayout={e => console.log("[GiftCanvasLayout]", e.nativeEvent.layout)}
      pointerEvents="none"
        style={
          kind === 'small'
            ? styles.small
            : styles.cinematic
        }
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 48,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  cinematic: {
    flex: 1,
    alignSelf: 'stretch',
    position: 'relative',
    backgroundColor: 'transparent',
  },
  small: {
    width: '36%',
    aspectRatio: 1,
    maxHeight: '100%',
    backgroundColor: 'transparent',
  },
});





