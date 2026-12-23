import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Asset } from 'expo-asset';
import {
  Canvas,
  Fill,
  ImageShader,
  Shader,
  Skia,
  useVideo,
} from '@shopify/react-native-skia';

type Props = {
  sourceModule: number;
  style: any;
  paused?: boolean;
};

const CHROMA_EFFECT = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float threshold;
uniform float softness;

half4 main(float2 p) {
  half4 color = image.eval(p);

  float greenDominance = color.g - max(color.r, color.b);
  float saturation = color.g - min(color.r, color.b);
  float keySignal = max(greenDominance, saturation * 0.72);

  float edge = max(softness, 0.001);
  float keyed = smoothstep(threshold, threshold + edge, keySignal);

  color.rgb *= (1.0 - keyed);
  color.a *= (1.0 - keyed);
  return color;
}
`);

export default function GreenScreenGiftRenderer({
  sourceModule,
  style,
  paused = false,
}: Props) {
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    let active = true;
    setVideoUri(null);

    Asset.loadAsync(sourceModule)
      .then(([asset]) => {
        const uri = asset.localUri || asset.uri;
        if (active && uri) {
          setVideoUri(uri);
        }
      })
      .catch((error) => {
        console.warn('[GreenScreenGiftRenderer] Asset load failed', error);
      });

    return () => {
      active = false;
    };
  }, [sourceModule]);

  const video = useVideo(videoUri, {
    looping: false,
    paused,
    volume: 0,
  });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setCanvasSize((previous) =>
      previous.width === width && previous.height === height
        ? previous
        : { width, height }
    );
  };

  if (!CHROMA_EFFECT) {
    console.warn('[GreenScreenGiftRenderer] Chroma shader failed to compile');
    return <View pointerEvents="none" style={[styles.container, style]} />;
  }

  return (
    <View
      pointerEvents="none"
      onLayout={onLayout}
      style={[styles.container, style]}
    >
      {canvasSize.width > 0 && canvasSize.height > 0 && (
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill>
            <Shader
              source={CHROMA_EFFECT}
              uniforms={{ threshold: 0.16, softness: 0.22 }}
            >
              <ImageShader
                image={video.currentFrame}
                x={0}
                y={0}
                width={canvasSize.width}
                height={canvasSize.height}
                fit="contain"
                tx="clamp"
                ty="clamp"
              />
            </Shader>
          </Fill>
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
});

