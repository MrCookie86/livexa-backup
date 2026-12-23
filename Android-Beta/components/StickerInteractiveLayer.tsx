import React,{useEffect,useRef} from 'react';
import {View,Image,Pressable,type GestureResponderEvent} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle} from 'react-native-reanimated';
import {Ionicons} from '@expo/vector-icons';
import {stickerUri} from './StickerCatalog';

type Pose={x:number;y:number;size:number;rotation:number};
type Props={id:string;pose:Pose;frameW:number;frameH:number;selected:boolean;disabled?:boolean;onSelect:()=>void;onCommit:(pose:Pose)=>void;onDelete:()=>void};
type Point={x:number;y:number;count:number;distance:number;angle:number};
type Mode='body'|'rotate'|'resize';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const angleDelta=(a:number,b:number)=>((a-b+540)%360)-180;
function geometry(e:GestureResponderEvent):Point|null{const a=e.nativeEvent.touches[0]??e.nativeEvent,b=e.nativeEvent.touches[1];if(!a)return null;return {x:b?(a.pageX+b.pageX)/2:a.pageX,y:b?(a.pageY+b.pageY)/2:a.pageY,count:b?2:1,distance:b?Math.max(1,Math.hypot(b.pageX-a.pageX,b.pageY-a.pageY)):1,angle:b?Math.atan2(b.pageY-a.pageY,b.pageX-a.pageX)*180/Math.PI:0};}
const sources=new Map<string,{uri:string}>();
function imageSource(id:string){let source=sources.get(id);if(!source){const uri=stickerUri(id);if(uri){source={uri};sources.set(id,source);}}return source;}
export default function StickerInteractiveLayer({id,pose,frameW,frameH,selected,disabled=false,onSelect,onCommit,onDelete}:Props){
 const transform=useSharedValue<Pose>({...pose});
 const pendingFrame=useRef<number|null>(null);
 const latest=useRef<Pose>(pose),gesture=useRef<{mode:Mode;base:Pose;start:Point;latest:Pose;moved:boolean;cx:number;cy:number;distance:number;angle:number}|null>(null);
 const side=Math.min(frameW,frameH)*pose.size/100;
 const currentCallbacks=useRef({onSelect,onCommit,onDelete});currentCallbacks.current={onSelect,onCommit,onDelete};
 function flush(){if(pendingFrame.current!==null){cancelAnimationFrame(pendingFrame.current);pendingFrame.current=null;}const p=latest.current;transform.value={x:p.x,y:p.y,size:p.size,rotation:p.rotation};}
 function show(p:Pose,immediate=false){latest.current=p;if(immediate){flush();return;}if(pendingFrame.current===null)pendingFrame.current=requestAnimationFrame(()=>{pendingFrame.current=null;flush();});}
 useEffect(()=>()=>{if(pendingFrame.current!==null)cancelAnimationFrame(pendingFrame.current);},[]);
 useEffect(()=>{if(!gesture.current)show(pose,true);},[pose.x,pose.y,pose.size,pose.rotation]);
 const baseSize=pose.size;
 const style=useAnimatedStyle(()=>{const p=transform.value;return {transform:[{translateX:(p.x-.5)*frameW},{translateY:(p.y-.5)*frameH},{rotate:`${p.rotation}deg`},{scale:p.size/Math.max(1,baseSize)}]};},[frameW,frameH,baseSize]);
 const start=(mode:Mode,e:GestureResponderEvent)=>{if(disabled)return;const p=geometry(e);if(!p)return;const base={...latest.current};const s=Math.min(frameW,frameH)*base.size/100;const r=base.rotation*Math.PI/180;const lx=s/2,ly=mode==='rotate'?-s/2:s/2;const dx=lx*Math.cos(r)-ly*Math.sin(r),dy=lx*Math.sin(r)+ly*Math.cos(r);gesture.current={mode,base,start:p,latest:base,moved:false,cx:p.x-dx,cy:p.y-dy,distance:Math.max(1,Math.hypot(dx,dy)),angle:Math.atan2(dy,dx)*180/Math.PI};if(!selected)currentCallbacks.current.onSelect();};
 const move=(e:GestureResponderEvent)=>{const g=gesture.current,p=geometry(e);if(!g||!p)return;let next:Pose;
  if(g.mode==='body'){if(p.count!==g.start.count){g.base=g.latest;g.start=p;return;}const dx=p.x-g.start.x,dy=p.y-g.start.y;const scale=p.count===2?p.distance/g.start.distance:1;const turn=p.count===2?angleDelta(p.angle,g.start.angle):0;if(!g.moved&&Math.hypot(dx,dy)<2&&Math.abs(scale-1)<.015&&Math.abs(turn)<1)return;next={x:clamp(g.base.x+dx/frameW,.03,.97),y:clamp(g.base.y+dy/frameH,.03,.97),size:clamp(g.base.size*scale,6,65),rotation:g.base.rotation+turn};}
  else {const dx=p.x-g.cx,dy=p.y-g.cy;next={...g.base,size:g.mode==='resize'?clamp(g.base.size*Math.hypot(dx,dy)/g.distance,6,65):g.base.size,rotation:g.mode==='rotate'?g.base.rotation+angleDelta(Math.atan2(dy,dx)*180/Math.PI,g.angle):g.base.rotation};}
  g.moved=true;g.latest=next;show(next);
 };
 const finish=(cancel=false)=>{const g=gesture.current;gesture.current=null;if(!g)return;if(cancel){show(pose,true);return;}flush();if(g.moved)currentCallbacks.current.onCommit({...g.latest,rotation:((g.latest.rotation+540)%360+360)%360-180});};
 const handlers=(mode:Mode)=>({onStartShouldSetResponder:()=>!disabled,onMoveShouldSetResponder:()=>!disabled,onResponderGrant:(e:GestureResponderEvent)=>start(mode,e),onResponderMove:move,onResponderRelease:()=>finish(),onResponderTerminate:()=>finish(true),onResponderTerminationRequest:()=>false});
 const source=imageSource(id);if(!source||side<=0)return null;
 const handle={position:'absolute' as const,width:30,height:30,borderRadius:15,backgroundColor:'white',alignItems:'center' as const,justifyContent:'center' as const};
 return <Animated.View pointerEvents={disabled?'none':'box-none'} style={[{position:'absolute',left:frameW/2-side/2,top:frameH/2-side/2,width:side,height:side},style]}>
  <View {...handlers('body')} style={{width:'100%',height:'100%'}}><View pointerEvents="none" style={{width:"100%",height:"100%"}}><Image source={source} resizeMode="contain" fadeDuration={0} style={{width:'100%',height:'100%'}}/></View>{selected&&<View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,bottom:0,borderWidth:1,borderStyle:'dashed',borderColor:'white'}}/>}</View>
  {selected&&<><Pressable disabled={disabled} accessibilityLabel="Delete sticker" hitSlop={4} onPress={()=>currentCallbacks.current.onDelete()} style={[handle,{top:0,left:0}]}><Ionicons name="close" size={19} color="#111"/></Pressable><View accessibilityLabel="Rotate sticker" {...handlers('rotate')} style={[handle,{top:0,right:0}]}><Ionicons name="refresh-outline" size={17} color="#111"/></View><View accessibilityLabel="Resize sticker" {...handlers('resize')} style={[handle,{bottom:0,right:0}]}><Ionicons name="resize-outline" size={17} color="#111"/></View></>}
 </Animated.View>;
}
