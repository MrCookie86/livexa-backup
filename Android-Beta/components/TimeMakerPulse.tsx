import React,{useEffect,useRef,useState} from 'react';
import {Animated,Text} from 'react-native';
export default function TimeMakerPulse({matchId,extra,active}:{matchId?:string;extra:number;active:boolean}){
 const prev=useRef<{id?:string;extra:number}>({extra:0});
 const [delta,setDelta]=useState(0);const opacity=useRef(new Animated.Value(0)).current;
 useEffect(()=>{const old=prev.current;prev.current={id:matchId,extra};
 if(!active||!matchId||old.id!==matchId){opacity.setValue(0);setDelta(0);return;}
 if(extra<=old.extra)return;
 setDelta(extra-old.extra);opacity.setValue(1);
 const anim=Animated.sequence([Animated.delay(1200),Animated.timing(opacity,{toValue:0,duration:350,useNativeDriver:true})]);anim.start();return()=>anim.stop();
 },[matchId,extra,active,opacity]);
 if(!active||!delta)return null;
 return <Animated.View pointerEvents="none" style={{position:'absolute',top:-24,left:'50%',marginLeft:30,opacity,backgroundColor:'#075C38',borderRadius:10,paddingHorizontal:6,height:22,justifyContent:'center'}}><Text style={{color:'#69FFAC',fontSize:10,fontWeight:'900'}}>+{delta}s</Text></Animated.View>;
}
