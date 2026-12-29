import { PK_SCORE_HEIGHT } from './LivexaPKLayout';
import React, {useEffect,useRef} from 'react';
import {Animated,StyleSheet,Text,View} from 'react-native';
export default function LivexaPKSlimScoreBar({left,right,mistSeconds=0}:{left:number;right:number;mistSeconds?:number}) {
  const hidden=mistSeconds>0;
  const drift=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(!hidden)return;const loop=Animated.loop(Animated.sequence([Animated.timing(drift,{toValue:1,duration:900,useNativeDriver:true}),Animated.timing(drift,{toValue:0,duration:900,useNativeDriver:true})]));loop.start();return()=>loop.stop();},[hidden,drift]);
  const total=left+right;
  const ratio=total>0?Math.max(0.08,Math.min(0.92,left/total)):0.5;
  const progress=useRef(new Animated.Value(ratio)).current;
  useEffect(()=>{
    const anim=Animated.timing(progress,{toValue:ratio,duration:220,useNativeDriver:false});
    anim.start(); return ()=>anim.stop();
  },[progress,ratio]);
  const fill=progress.interpolate({inputRange:[0,1],outputRange:['0%','100%']});
  return <View pointerEvents="none" style={s.track}>
    <Animated.View style={[s.fill,{width:hidden?'50%':fill}]}>
      <View style={s.divider}/>
    </Animated.View>
    <View style={s.labels}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={s.label}>{left.toLocaleString()}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[s.label,{textAlign:'right'}]}>{hidden?'':right.toLocaleString()}</Text>
    </View>
    {hidden&&<View accessibilityLabel={'Magic Mist '+mistSeconds+' seconds'} style={{position:'absolute',right:0,top:0,bottom:0,width:'50%',overflow:'hidden',backgroundColor:'#AAB9C9',alignItems:'center',justifyContent:'center'}}>
      <Animated.View style={{...StyleSheet.absoluteFill,flexDirection:'row',opacity:0.9,transform:[{translateX:drift.interpolate({inputRange:[0,1],outputRange:[-8,8]})}]}}>{Array.from({length:12},(_,i)=><View key={i} style={{width:28,height:20,borderRadius:15,marginLeft:-7,marginTop:i%2?-5:0,backgroundColor:i%2?'#E5EDF4':'#C8D5E2'}}/>)}</Animated.View>
      <Text style={{fontSize:9,fontWeight:'900',color:'#24354A'}}>MIST {mistSeconds}s</Text>
    </View>}
  </View>;
}
const s=StyleSheet.create({
  track:{height:PK_SCORE_HEIGHT,width:'100%',borderRadius:3,overflow:'hidden',backgroundColor:'#1769D5'},
  fill:{height:PK_SCORE_HEIGHT,backgroundColor:'#079B68'},
  divider:{position:'absolute',right:0,top:-2,bottom:-2,width:2,backgroundColor:'#E1FFF7',transform:[{skewX:'-18deg'}]},
  labels:{...StyleSheet.absoluteFill,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:8},
  label:{color:'#FFF',fontSize:9,fontWeight:'900',maxWidth:'48%',includeFontPadding:false},
});
