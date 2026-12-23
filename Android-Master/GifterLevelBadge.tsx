import React from 'react';
import { View, Text } from 'react-native';
import {
  Canvas,
  Path,
  LinearGradient,
  vec,
  Group,
  Circle,
} from '@shopify/react-native-skia';

type Props = {
  level: number;
  size?: number;
};

const COLORS = [
  ['#116B45', '#48E89A', '#D6FFE8'],
  ['#125C77', '#65DBFF', '#E0FAFF'],
  ['#51328E', '#B48BFF', '#F1E5FF'],
  ['#8C2942', '#FF6884', '#FFE1E7'],
  ['#87601B', '#FFD26A', '#FFF5C9'],
] as const;

export default function GifterLevelBadge({
  level,
  size = 34,
}: Props) {
  const safeLevel = Math.max(
    1,
    Math.min(50, Math.floor(Number(level) || 1)),
  );

  const tier = Math.min(4, Math.floor((safeLevel - 1) / 10));
  const [dark, bright, light] = COLORS[tier];

  const stage = (safeLevel - 1) % 10;
  const complexity = 3 + stage;
  const center = size / 2;

  const diamond = [
    `M ${center} ${size * 0.03}`,
    `L ${size * 0.87} ${size * 0.27}`,
    `L ${size * 0.96} ${size * 0.56}`,
    `L ${center} ${size * 0.97}`,
    `L ${size * 0.04} ${size * 0.56}`,
    `L ${size * 0.13} ${size * 0.27}`,
    'Z',
  ].join(' ');

  const inner = [
    `M ${center} ${size * 0.15}`,
    `L ${size * 0.77} ${size * 0.34}`,
    `L ${size * 0.81} ${size * 0.54}`,
    `L ${center} ${size * 0.82}`,
    `L ${size * 0.19} ${size * 0.54}`,
    `L ${size * 0.23} ${size * 0.34}`,
    'Z',
  ].join(' ');

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Canvas style={{ width: size, height: size }}>
        <Path
          path={diamond}
          style="fill"
        >
          <LinearGradient
            start={vec(0, 0)}
            end={vec(size, size)}
            colors={[light, bright, dark]}
          />
        </Path>

        <Path
          path={inner}
          color={dark}
          style="fill"
        />

        <Path
          path={inner}
          color={light}
          style="stroke"
          strokeWidth={0.7 + stage * 0.09}
        />

        <Group>
          {Array.from({ length: complexity }, (_, i) => {
            const angle = (i * Math.PI * 2) / complexity;
            const radius = size * 0.32;
            const x = center + Math.cos(angle) * radius;
            const y = center + Math.sin(angle) * radius;

            return (
              <Circle
                key={i}
                cx={x}
                cy={y}
                r={size * (0.012 + stage * 0.001)}
                color={light}
              />
            );
          })}
        </Group>

        {safeLevel >= 21 && (
          <Path
            path={[
              `M ${size * 0.2} ${size * 0.21}`,
              `L ${size * 0.3} ${size * 0.08}`,
              `L ${center} ${size * 0.19}`,
              `L ${size * 0.7} ${size * 0.08}`,
              `L ${size * 0.8} ${size * 0.21}`,
            ].join(' ')}
            color={light}
            style="stroke"
            strokeWidth={1.2}
          />
        )}

        {safeLevel >= 41 && (
          <Circle
            cx={center}
            cy={size * 0.09}
            r={size * 0.045}
            color={light}
          />
        )}
      </Canvas>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            color: '#FFFFFF',
            fontSize: size * (safeLevel >= 10 ? 0.30 : 0.35),
            fontWeight: '900',
            textShadowColor: '#07130F',
            textShadowRadius: 3,
            textShadowOffset: { width: 0, height: 1 },
          }}
        >
          {safeLevel}
        </Text>
      </View>
    </View>
  );
}