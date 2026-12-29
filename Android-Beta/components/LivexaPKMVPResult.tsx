import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { cinematicCameraEnd } from './UniversalGiftFrame';

type Contributor = { sender_id: string; points: number | string; gifts: number | string };
type Props = {
  left?: Contributor[]; right?: Contributor[];
  leftScore: number; rightScore: number;
  onProfile: (id: string) => void;
};
type Outcome = 'win' | 'lose' | 'draw';
export default function LivexaPKMVPResult({leftScore, rightScore}: Props) {
  const {width} = useWindowDimensions();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const shine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.parallel([
      Animated.sequence([
        Animated.timing(opacity,{toValue:1,duration:220,useNativeDriver:true}),
        Animated.delay(2480),
        Animated.timing(opacity,{toValue:0,duration:300,useNativeDriver:true}),
      ]),
      Animated.timing(scale,{toValue:1,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      Animated.sequence([Animated.delay(300),Animated.timing(shine,{toValue:1,duration:1000,useNativeDriver:true})]),
    ]);
    anim.start();
    return () => anim.stop();
  },[opacity,scale,shine]);
  if (![leftScore,rightScore].every(v => Number.isFinite(v) && v >= 0)) return null;
  const draw = leftScore === rightScore;
  const ribbon = (label: string, kind: Outcome, score: string) => (
    <View style={[s.ribbon, kind==='win'?s.gold:kind==='lose'?s.blue:s.silver]}>
      <View style={[s.accent, kind==='win'?s.goldAccent:kind==='lose'?s.blueAccent:s.silverAccent]}/>
      {kind !== 'lose' && <Animated.View style={[s.shine,{transform:[{translateX:shine.interpolate({inputRange:[0,1],outputRange:[-80,width]})},{skewX:'-20deg'}]}]}/>}
      <Text numberOfLines={1} style={[s.text,kind==='win'?s.goldText:kind==='lose'?s.blueText:s.silverText]}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={s.score}>{score}</Text>
    </View>
  );
  return <Animated.View pointerEvents="none" style={[s.row,{top:cinematicCameraEnd(width)-54,opacity,transform:[{scale}]}]}>
    {draw ? ribbon('DRAW','draw',`${leftScore.toLocaleString()}  :  ${rightScore.toLocaleString()}`) : <>
      {ribbon(leftScore>rightScore?'WIN':'LOSE',leftScore>rightScore?'win':'lose',leftScore.toLocaleString())}
      {ribbon(rightScore>leftScore?'WIN':'LOSE',rightScore>leftScore?'win':'lose',rightScore.toLocaleString())}
    </>}
  </Animated.View>;
}
const s=StyleSheet.create({
  row:{position:'absolute',left:8,right:8,height:36,flexDirection:'row',gap:6,zIndex:110},
  ribbon:{flex:1,minWidth:0,height:36,overflow:'hidden',borderWidth:1,borderRadius:9,flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:10,gap:8},
  gold:{backgroundColor:'rgba(42,30,12,0.94)',borderColor:'#F6D58A'},
  blue:{backgroundColor:'rgba(12,30,53,0.94)',borderColor:'#4DA9F5'},
  silver:{backgroundColor:'rgba(26,38,48,0.94)',borderColor:'#AFC5D1'},
  accent:{position:'absolute',left:12,right:12,top:0,height:2,borderRadius:1},
  goldAccent:{backgroundColor:'#FFE5A3'},blueAccent:{backgroundColor:'#63C2FF'},silverAccent:{backgroundColor:'#D6E5EC'},
  text:{fontSize:16,fontWeight:'900',fontStyle:'italic',letterSpacing:1.4},
  goldText:{color:'#FFE5A3'},blueText:{color:'#8BD2FF'},silverText:{color:'#E3EDF2'},
  score:{color:'#FFFFFF',fontSize:13,fontWeight:'800',flexShrink:1,fontVariant:['tabular-nums']},
  shine:{position:'absolute',top:0,bottom:0,left:0,width:48,backgroundColor:'rgba(255,255,255,0.17)'},
});
