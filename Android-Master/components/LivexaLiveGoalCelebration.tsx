import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, StyleSheet, Text, View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { LiveGoal } from './LivexaLiveGoalEngine';

type Props = {
  goal: LiveGoal;
};

type Celebration = {
  title: string;
  subtitle: string;
  full: boolean;
};

const celebratedGoals = new Map<string, Set<string>>();

function getCompletionHistory(goalId: string): Set<string> {
  let history = celebratedGoals.get(goalId);

  if (!history) {
    history = new Set<string>();
    celebratedGoals.set(goalId, history);
  }

  if (celebratedGoals.size > 100) {
    const oldest = celebratedGoals.keys().next().value;

    if (oldest && oldest !== goalId) {
      celebratedGoals.delete(oldest);
    }
  }

  return history;
}

function goalSignature(goal: LiveGoal): string {
  return goal.items
    .map(item => `${item.gift_id}:${item.target_quantity}`)
    .sort()
    .join('|');
}

function allCompleted(goal: LiveGoal): boolean {
  return goal.items.length > 0 &&
    goal.items.every(item =>
      item.received_quantity >= item.target_quantity
    );
}

const COLORS = [
  '#19F45B',
  '#FFD447',
  '#FFFFFF',
  '#75FF99',
];

export default function LivexaLiveGoalCelebration({
  goal,
}: Props) {
  const previousRef = useRef<LiveGoal | null>(null);
  const progress = useRef(new Animated.Value(0)).current;

  const animationRef =
    useRef<Animated.CompositeAnimation | null>(null);

  const [event, setEvent] =
    useState<Celebration | null>(null);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = goal;

    const history = getCompletionHistory(goal.goal_id);
    const fullKey = `full:${goalSignature(goal)}`;

    const crossed: string[] = [];

    for (const item of goal.items) {
      if (item.received_quantity < item.target_quantity) {
        continue;
      }

      const key =
        `gift:${item.gift_id}:${item.target_quantity}`;

      const old = previous?.goal_id === goal.goal_id
        ? previous.items.find(
            value => value.gift_id === item.gift_id
          )
        : undefined;

      const genuineCrossing =
        !!old &&
        old.target_quantity === item.target_quantity &&
        old.received_quantity < item.target_quantity &&
        item.received_quantity >= item.target_quantity &&
        item.received_quantity > old.received_quantity;

      if (genuineCrossing && !history.has(key)) {
        crossed.push(item.display_name);
      }

      // Baseline and edited targets never replay celebrations.
      history.add(key);
    }

    const fullComplete = allCompleted(goal);

    const genuineFullCompletion =
      fullComplete &&
      !!previous &&
      previous.goal_id === goal.goal_id &&
      goalSignature(previous) === goalSignature(goal) &&
      !allCompleted(previous) &&
      crossed.length > 0 &&
      !history.has(fullKey);

    if (fullComplete) {
      history.add(fullKey);
    }

    if (!crossed.length && !genuineFullCompletion) {
      return;
    }

    const full = genuineFullCompletion;

    const message: Celebration = {
      title: full
        ? 'GOAL COMPLETED!'
        : 'GIFT TARGET COMPLETE!',
      subtitle: full
        ? 'Congratulations!'
        : crossed.length === 1
          ? `${crossed[0]} goal achieved`
          : `${crossed.length} gift targets achieved`,
      full,
    };

    animationRef.current?.stop();

    progress.setValue(0);
    setEvent(message);

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: full ? 3000 : 2000,
      easing: Easing.linear,
      useNativeDriver: true,
    });

    animationRef.current = animation;

    animation.start(({ finished }) => {
      if (finished) setEvent(null);
    });
  }, [goal, progress]);

  useEffect(() => {
    return () => {
      animationRef.current?.stop();
      animationRef.current = null;
    };
  }, []);

  if (!event) return null;

  const opacity = progress.interpolate({
    inputRange: [0, 0.12, 0.76, 1],
    outputRange: [0, 1, 1, 0],
  });

  const scale = progress.interpolate({
    inputRange: [0, 0.10, 0.22, 0.82, 1],
    outputRange: [0.55, 1.12, 1, 1, 0.96],
  });

  const pieces = event.full ? 30 : 18;

  return (
    <View
      pointerEvents="none"
      style={s.layer}
    >
      {Array.from({ length: pieces }).map((_, index) => {
        const direction = index % 2 === 0 ? -1 : 1;
        const distance = 45 + (index * 17) % 100;

        return (
          <Animated.View
            key={index}
            style={[
              s.confetti,
              {
                width: index % 3 === 0 ? 5 : 8,
                height: index % 3 === 0 ? 12 : 5,
                backgroundColor:
                  COLORS[index % COLORS.length],
                opacity: progress.interpolate({
                  inputRange: [0, 0.08, 0.72, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [
                        0,
                        direction * distance,
                      ],
                    }),
                  },
                  {
                    translateY: progress.interpolate({
                      inputRange: [0, 0.35, 1],
                      outputRange: [
                        0,
                        -30 - (index * 9) % 40,
                        70 + (index * 11) % 65,
                      ],
                    }),
                  },
                  {
                    rotate: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [
                        '0deg',
                        `${direction * (180 + index * 27)}deg`,
                      ],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}

      <Animated.View
        style={[
          s.banner,
          event.full && s.fullBanner,
          {
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <View style={s.medal}>
          <Ionicons
            name={event.full
              ? 'trophy'
              : 'checkmark-circle'}
            size={event.full ? 31 : 26}
            color={event.full ? '#FFD447' : '#19F45B'}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={s.title}>
            {event.title}
          </Text>

          <Text style={s.subtitle}>
            {event.subtitle}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 152,
    left: 14,
    right: 14,
    zIndex: 43,
    alignItems: 'center',
  },
  banner: {
    width: '88%',
    maxWidth: 330,
    minHeight: 66,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(9,28,17,0.96)',
    borderColor: '#19F45B',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 5,
  },
  fullBanner: {
    borderColor: '#FFD447',
    backgroundColor: 'rgba(24,39,18,0.97)',
  },
  medal: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#173C24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#19F45B',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  subtitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  confetti: {
    position: 'absolute',
    left: '50%',
    top: 32,
    borderRadius: 1,
  },
});