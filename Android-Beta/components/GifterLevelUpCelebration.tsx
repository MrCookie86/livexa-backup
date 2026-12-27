import React, { useEffect, useRef } from 'react';
import { Animated, Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { getGifterCelebrationTheme } from './GifterLevelUpCelebrationConfig';

export type GifterLevelUpEvent = {
  id: string;
  username: string;
  previousLevel: number;
  newLevel: number;
  badgeSource: ImageSourcePropType;
  avatarUrl?: string | null;
};

type Props = { event: GifterLevelUpEvent | null; onComplete: (eventId: string) => void };
export default function GifterLevelUpCelebration({event, onComplete}: Props) {
  const opacity = useRef(new Animated.Value(0)).current;
  const callback = useRef(onComplete);
  useEffect(() => { callback.current = onComplete; }, [onComplete]);
  const id = event?.id;
  const theme = event ? getGifterCelebrationTheme(event.newLevel) : null;
  const duration = theme?.durationMs;
  useEffect(() => {
    if (!id || !duration) return;
    opacity.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(opacity, {toValue: 1, duration: 220, useNativeDriver: true}),
      Animated.delay(Math.max(0, duration - 440)),
      Animated.timing(opacity, {toValue: 0, duration: 220, useNativeDriver: true}),
    ]);
    animation.start(({finished}) => { if (finished) callback.current(id); });
    return () => animation.stop();
  }, [id, duration, opacity]);
  if (!event || !theme) return null;
  return <View pointerEvents="none" style={styles.overlay}>
    <Animated.View style={[styles.banner, {opacity, transform: [{translateY: opacity.interpolate({inputRange:[0,1],outputRange:[-8,0]})}]}]}>
      <Image source={event.badgeSource} resizeMode="contain" style={styles.badge}/>
      <View style={styles.copy}>
        <Text style={styles.heading}>GIFTER LEVEL UP</Text>
        <Text numberOfLines={1} style={styles.name}>{event.username} · Lv. {event.previousLevel} → {event.newLevel}</Text>
      </View>
    </Animated.View>
  </View>;
}
const styles = StyleSheet.create({
  overlay: {...StyleSheet.absoluteFill, alignItems:'center', justifyContent:'center', zIndex:120, elevation:120},
  banner: {width:'75%', maxWidth:300, height:56, flexDirection:'row', alignItems:'center', paddingHorizontal:8, borderRadius:15, borderWidth:1, borderColor:'#C8A65C', backgroundColor:'rgba(5,38,31,0.96)'},
  badge:{width:44,height:44,marginRight:8},
  copy:{flex:1,minWidth:0},
  heading:{color:'#F5D38A',fontSize:11,fontWeight:'800',letterSpacing:0.7},
  name:{color:'#FFFFFF',fontSize:12,fontWeight:'600',marginTop:3},
});
