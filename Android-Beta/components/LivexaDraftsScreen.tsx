import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Platform, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listDrafts, openDraft, deleteDraft, draftFile, type DraftRecord } from './LivexaDraftEngine';

const GREEN='#19F45B';
export default function LivexaDraftsScreen({owner,onClose,onOpen}:{owner:string;onClose:()=>void;onOpen:(draft:DraftRecord)=>void}){
  const [records,setRecords]=useState<DraftRecord[]>([]);
  const [busy,setBusy]=useState(true);
  const [problem,setProblem]=useState('');
  const locked=useRef(false);
  const alive=useRef(true);
  const reload=async()=>{
    if(locked.current)return;
    locked.current=true;setBusy(true);setProblem('');
    try{const result=await listDrafts(owner);if(alive.current)setRecords(result);}
    catch(e:any){if(alive.current){setRecords([]);setProblem(String(e?.message??'Drafts unavailable.'));}}
    finally{locked.current=false;if(alive.current)setBusy(false);}
  };
  useEffect(()=>{alive.current=true;void reload();return()=>{alive.current=false;};},[owner]);
  const open=async(id:string)=>{
    if(locked.current)return;
    locked.current=true;setBusy(true);
    try{const draft=await openDraft(owner,id);if(alive.current)onOpen(draft);}
    catch(e:any){if(alive.current)Alert.alert('Cannot open draft',String(e?.message??'Please try again.'));}
    finally{locked.current=false;if(alive.current)setBusy(false);}
  };
  const remove=(draft:DraftRecord)=>Alert.alert('Delete draft?','This removes the saved draft and its local media copies. Your original gallery files are not deleted.',[
    {text:'Cancel',style:'cancel'},
    {text:'Delete',style:'destructive',onPress:()=>{
      if(locked.current||!alive.current)return;
      locked.current=true;setBusy(true);
      void deleteDraft(owner,draft.id).then(()=>{if(alive.current)setRecords(prev=>prev.filter(x=>x.id!==draft.id));})
        .catch(e=>{if(alive.current)Alert.alert('Could not delete draft',String(e?.message??'Please try again.'));})
        .finally(()=>{locked.current=false;if(alive.current)setBusy(false);});
    }}
  ]);
  return <View style={[s.screen,{paddingTop:Math.max(12,StatusBar.currentHeight??0),paddingBottom:Platform.OS==='android'?52:12}]}>
    <View style={s.header}>
      <Pressable accessibilityLabel="Back to camera" disabled={busy} onPress={onClose} style={s.headerButton}><Ionicons name="chevron-back" size={26} color="#fff"/></Pressable>
      <Text style={s.title}>Drafts</Text>
      <Pressable accessibilityLabel="Refresh drafts" disabled={busy} onPress={()=>void reload()} style={s.headerButton}><Ionicons name="refresh-outline" size={23} color="#fff"/></Pressable>
    </View>
    <Text style={s.note}>Only you can see drafts on this device.</Text>
    {busy&&!records.length?<View style={s.empty}><ActivityIndicator color={GREEN}/></View>:problem?<View style={s.empty}><Text style={s.note}>{problem}</Text><Pressable style={s.retry} onPress={()=>void reload()}><Text style={{color:GREEN,fontWeight:'700'}}>Retry</Text></Pressable></View>:!records.length?<View style={s.empty}><Ionicons name="document-text-outline" size={49} color="#657478"/><Text style={s.emptyTitle}>No drafts yet</Text><Text style={s.note}>Save a photo or video draft while editing.</Text></View>:
      <FlatList data={records} keyExtractor={item=>item.id} numColumns={2} contentContainerStyle={{padding:12,gap:12}} columnWrapperStyle={{gap:12}} renderItem={({item})=>{
        const d=item.data;
        const thumb=d.kind==='photo'?d.photos[0]?.edit?.final??d.photos[0]?.source:d.thumbnail;
        const caption=d.kind==='photo'?d.caption:d.post.caption;
        return <View style={s.card}>
          <Pressable disabled={busy} onPress={()=>void open(item.id)} accessibilityLabel={'Open '+d.kind+' draft'}>
            <View style={s.media}>
              {thumb?<Image source={{uri:draftFile(item,thumb)}} style={StyleSheet.absoluteFill} resizeMode="cover"/>:<Ionicons name="videocam-outline" size={38} color="#8a9c9e"/>}
              <View style={s.type}><Ionicons name={d.kind==='photo'?'images-outline':'play-outline'} size={14} color="#fff"/><Text style={s.typeText}>{d.kind==='photo'?d.photos.length+' photo'+(d.photos.length===1?'':'s'):'Video'}</Text></View>
            </View>
            <View style={s.details}><Text numberOfLines={1} style={s.caption}>{caption|| (d.kind==='photo'?'Photo draft':'Video draft')}</Text><Text style={s.date}>{new Date(item.updatedAt).toLocaleDateString()}</Text></View>
          </Pressable>
          <Pressable disabled={busy} accessibilityLabel="Delete draft" onPress={()=>remove(item)} style={s.delete}><Ionicons name="trash-outline" size={18} color="#ced8da"/></Pressable>
        </View>;
      }}/>}
    {busy&&records.length>0&&<View style={s.working}><ActivityIndicator color={GREEN}/><Text style={{color:'#fff'}}>Working...</Text></View>}
  </View>;
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:'#080c10'},header:{height:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12},headerButton:{width:40,height:40,alignItems:'center',justifyContent:'center'},title:{fontSize:19,fontWeight:'800',color:'#fff'},note:{color:'#a5b3b9',fontSize:13,textAlign:'center',paddingHorizontal:14,paddingVertical:5},empty:{flex:1,justifyContent:'center',alignItems:'center',gap:12},emptyTitle:{color:'#fff',fontSize:18,fontWeight:'700'},retry:{padding:12},card:{flex:1,maxWidth:'49%',backgroundColor:'#121a1e',borderColor:'#26353a',borderWidth:1,borderRadius:13,overflow:'hidden'},media:{aspectRatio:4/5,backgroundColor:'#263238',alignItems:'center',justifyContent:'center'},type:{position:'absolute',left:8,bottom:8,flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:7,paddingVertical:5,borderRadius:7,backgroundColor:'#000a'},typeText:{color:'#fff',fontSize:11,fontWeight:'600'},details:{padding:9,paddingRight:34,gap:3},caption:{fontSize:13,fontWeight:'700',color:'#fff'},date:{fontSize:11,color:'#91a2aa'},delete:{position:'absolute',bottom:4,right:2,width:35,height:40,justifyContent:'center',alignItems:'center'},working:{position:'absolute',left:16,right:16,bottom:60,flexDirection:'row',justifyContent:'center',gap:8,backgroundColor:'#172328',padding:12,borderRadius:12}
});
