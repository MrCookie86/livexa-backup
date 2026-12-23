import React,{useState,useRef,useMemo} from 'react';
import {View,Text,Image,Pressable,ScrollView} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {stickerCatalog,stickerUri} from './StickerCatalog';
const GREEN='#19F45B';
const drawerSources=new Map<string,{uri:string}>();
function drawerSource(id:string){let value=drawerSources.get(id);if(!value){const uri=stickerUri(id);if(uri){value={uri};drawerSources.set(id,value);}}return value;}
const categories=['Trending','Emoji','Love','Hearts','Decorative'] as const;
type TransformPhase='move'|'end'|'cancel';
type TransformCallback=(scale:number,turn:number,phase:TransformPhase)=>void;
function TransformHandle({kind,size,rotation,disabled,onTransform}:{kind:'rotate'|'resize';size:number;rotation:number;disabled?:boolean;onTransform:TransformCallback}){
 const gesture=useRef<{x:number;y:number;distance:number;angle:number;scale:number;turn:number;callback:TransformCallback}|null>(null);
 return <View accessibilityLabel={kind==='rotate'?'Drag to rotate sticker':'Drag to resize sticker'} onStartShouldSetResponder={()=>!disabled} onResponderTerminationRequest={()=>false} onResponderGrant={e=>{
  const r=rotation*Math.PI/180,localX=size/2,localY=kind==='rotate'?-size/2:size/2;
  const dx=localX*Math.cos(r)-localY*Math.sin(r),dy=localX*Math.sin(r)+localY*Math.cos(r);
  gesture.current={x:e.nativeEvent.pageX-dx,y:e.nativeEvent.pageY-dy,distance:Math.max(1,Math.hypot(dx,dy)),angle:Math.atan2(dy,dx),scale:1,turn:0,callback:onTransform};
 }} onResponderMove={e=>{const g=gesture.current;if(!g)return;const dx=e.nativeEvent.pageX-g.x,dy=e.nativeEvent.pageY-g.y;g.scale=kind==='resize'?Math.hypot(dx,dy)/g.distance:1;g.turn=kind==='rotate'?(Math.atan2(dy,dx)-g.angle)*180/Math.PI:0;g.callback(g.scale,g.turn,'move');}} onResponderRelease={()=>{const g=gesture.current;gesture.current=null;if(g)g.callback(g.scale,g.turn,'end');}} onResponderTerminate={()=>{const g=gesture.current;gesture.current=null;if(g)g.callback(1,0,'cancel');}} style={{position:'absolute',right:-9,...(kind==='rotate'?{top:-9}:{bottom:-9}),width:23,height:23,borderRadius:12,backgroundColor:'white',alignItems:'center',justifyContent:'center'}}><Ionicons name={kind==='rotate'?'refresh-outline':'resize-outline'} size={15} color="#111"/></View>;
}
export function StickerGraphic({id,size,selected,onDelete,rotation=0,onTransform,disabled=false}:{id:string;size:number;selected:boolean;onDelete?:()=>void;rotation?:number;onTransform?:TransformCallback;disabled?:boolean}){
 const uri=stickerUri(id);if(!uri)return null;
 return <View style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}><View pointerEvents="none" style={{width:size,height:size}}><Image source={{uri}} resizeMode="contain" style={{width:size,height:size}}/></View>{selected&&<View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,bottom:0,borderWidth:1,borderStyle:'dashed',borderColor:'#fff'}}/>}{selected&&onDelete&&<Pressable disabled={disabled} accessibilityLabel="Delete sticker" onPress={onDelete} hitSlop={8} style={{position:'absolute',top:-9,left:-9,width:23,height:23,borderRadius:12,backgroundColor:'white',alignItems:'center',justifyContent:'center'}}><Ionicons name="close" color="#111" size={17}/></Pressable>}{selected&&onTransform&&<><TransformHandle kind="rotate" size={size} rotation={rotation} onTransform={onTransform} disabled={disabled}/><TransformHandle kind="resize" size={size} rotation={rotation} onTransform={onTransform} disabled={disabled}/></>}</View>;
}
export default function StickerDrawer({onPick,onClose,onDelete,disabled=false}:{onPick:(id:string)=>void;onClose:()=>void;onDelete?:()=>void;disabled?:boolean}){
 const [category,setCategory]=useState<typeof categories[number]>('Trending');
 const list=useMemo(()=>category==='Trending'?stickerCatalog.slice(0,12):stickerCatalog.filter(a=>a.category===category),[category]);
 return <View style={{backgroundColor:'#1c1d1c',borderTopLeftRadius:22,borderTopRightRadius:22,paddingTop:8,paddingBottom:10,gap:10}}>
  <View style={{alignSelf:'center',width:32,height:4,borderRadius:2,backgroundColor:'#777'}}/>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14}}><Pressable disabled={disabled||!onDelete} accessibilityLabel="Delete selected sticker" onPress={onDelete} hitSlop={10}><Ionicons name="trash-outline" size={23} color={onDelete?'white':'#666'}/></Pressable><Text style={{color:'white',fontSize:17,fontWeight:'700'}}>Stickers</Text><Pressable disabled={disabled} accessibilityLabel="Done with stickers" onPress={onClose} hitSlop={10}><Ionicons name="checkmark" size={28} color={GREEN}/></Pressable></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:10,gap:7}}>{categories.map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={{paddingHorizontal:13,paddingVertical:8,borderRadius:20,backgroundColor:c===category?GREEN:'#292a29'}}><Text style={{color:c===category?'#071008':'white',fontSize:12,fontWeight:'700'}}>{c}</Text></Pressable>)}</ScrollView>
  <ScrollView style={{maxHeight:205}} showsVerticalScrollIndicator={false} contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:8}}>{list.map(a=><Pressable key={a.id} disabled={disabled} accessibilityLabel={a.label} onPress={()=>onPick(a.id)} style={{width:'25%',padding:4}}><View style={{height:60,borderRadius:12,backgroundColor:'#292a29',alignItems:'center',justifyContent:'center'}}><Image source={drawerSource(a.id)} fadeDuration={0} resizeMode="contain" style={{width:52,height:52}}/></View></Pressable>)}</ScrollView>
 </View>;
}
