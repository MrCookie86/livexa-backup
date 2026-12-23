import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, Image, Pressable, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

export type LivexaRepostResult = {postId:string; uid:string; reposted:boolean; avatar:string|null};

export function LivexaOwnRepostLabel({avatar}: {avatar:string|null}) {
  return <View accessibilityLabel="You reposted" style={{flexDirection:'row',alignItems:'center',gap:6,marginBottom:6,alignSelf:'flex-start'}}>
    <View style={{width:28,height:28}}>
      {avatar ? <Image source={{uri:avatar}} style={{width:24,height:24,borderRadius:12}}/> : <View style={{width:24,height:24,borderRadius:12,backgroundColor:'#444',alignItems:'center',justifyContent:'center'}}><Ionicons name="person" size={14} color="#fff"/></View>}
      <View style={{position:'absolute',right:0,bottom:0,width:14,height:14,borderRadius:7,backgroundColor:'#F5D33D',alignItems:'center',justifyContent:'center'}}><Ionicons name="repeat" size={10} color="#151515"/></View>
    </View>
    <Text style={{color:'#fff',fontSize:12,fontWeight:'600'}}>You reposted</Text>
  </View>;
}

export default function LivexaRepostSheet({postId, ownerId, onClose, onShare, onRepostChanged}: {postId:string; ownerId?:string; onClose:()=>void; onShare?:()=>void; onRepostChanged?:(result:LivexaRepostResult)=>void}) {
  const [state,setState]=useState<{uid:string;reposted:boolean;avatar:string|null}|null>(null);
  const [failed,setFailed]=useState(false);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const active=useRef(false);
  useEffect(()=>{
    active.current=true;
    void (async()=>{
      try {
        const a=await supabase.auth.getUser();
        if(a.error || !a.data.user) throw new Error('Sign in required');
        const uid=a.data.user.id;
        const [r,profile]=await Promise.all([
          supabase.rpc('livexa_get_video_repost_state',{p_expected_user_id:uid,p_post_id:postId}),
          supabase.from('profiles').select('avatar_url').eq('id',uid).maybeSingle(),
        ]);
        if(r.error || typeof r.data?.reposted !== 'boolean') throw new Error('Repost unavailable');
        if(active.current)setState({uid,reposted:r.data.reposted,avatar:profile.data?.avatar_url ?? null});
      } catch {if(active.current)setFailed(true);}
    })();
    return ()=>{active.current=false;};
  },[postId]);
  const toggle=async()=>{
    if(!state || lock.current || !ownerId || ownerId===state.uid)return;
    lock.current=true;setBusy(true);
    try {
      const r=await supabase.rpc('livexa_set_video_repost',{p_expected_user_id:state.uid,p_post_id:postId,p_enabled:!state.reposted});

      if(r.error || typeof r.data?.reposted !== 'boolean')throw new Error(r.error?.message || 'Invalid response');
      if(active.current){
        setState({...state,reposted:r.data.reposted});
        onRepostChanged?.({postId,uid:state.uid,reposted:r.data.reposted,avatar:state.avatar});
        onClose();
      }
    } catch(e:any){if(active.current)Alert.alert('Repost',e?.message || 'Unable to update repost');}
    finally{lock.current=false;if(active.current)setBusy(false);}
  };
  return <Modal transparent animationType="slide" visible onRequestClose={()=>{if(!lock.current)onClose();}} statusBarTranslucent={false} navigationBarTranslucent={false}>
    <View style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={()=>{if(!lock.current)onClose();}} />
      <View style={s.panel}>
        <Text style={s.title}>Share to</Text>
        <View style={s.row}>
          {!state && !failed ? <ActivityIndicator color="#19D768"/> : failed ? <Text style={s.label}>Repost unavailable</Text> : state && ownerId && ownerId!==state.uid ? <Pressable disabled={busy} onPress={()=>void toggle()} style={s.action} accessibilityRole="button">
            <View style={[s.circle,{backgroundColor:'#F5D33D'}]}><Ionicons name="repeat" size={27} color="#151515"/></View>
            <Text style={s.label}>{busy?'Please waitâ€¦':state.reposted?'Remove repost':'Repost'}</Text>
          </Pressable> : null}
          {onShare && <Pressable disabled={busy} onPress={onShare} style={s.action} accessibilityRole="button"><View style={s.circle}><Ionicons name="share-social-outline" size={25} color="#fff"/></View><Text style={s.label}>Share</Text></Pressable>}
        </View>
        <Pressable disabled={busy} onPress={onClose} style={s.cancel}><Text style={s.title}>Cancel</Text></Pressable>
      </View>
    </View>
  </Modal>;
}
const s=StyleSheet.create({overlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,0.45)'},panel:{backgroundColor:'#171B20',borderTopLeftRadius:24,borderTopRightRadius:24,padding:20,paddingBottom:32},title:{color:'#fff',fontSize:16,fontWeight:'600',textAlign:'center'},row:{flexDirection:'row',justifyContent:'center',gap:24,paddingVertical:22},action:{width:100,alignItems:'center',gap:8},circle:{width:52,height:52,borderRadius:26,backgroundColor:'#353B42',alignItems:'center',justifyContent:'center'},label:{color:'#fff',fontSize:12,textAlign:'center'},cancel:{padding:12,borderTopWidth:1,borderColor:'#353B42'}});

