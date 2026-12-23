import React, { useEffect, useState } from 'react';
import { AppState, FlatList, Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { supabase } from '../supabaseClient';
import LiveProfileBottomSheet from './LiveProfileBottomSheet';

type Row = {id:string; displayName:string|null; username:string|null; avatarUrl:string|null; coins:string; connected:boolean};
type Snapshot={roomId:string; roomName:string; count:number; contributorCount:number; rows:Row[]};
type Props={origin?:string|null; stream?:string|null};
const colors=['#D9B65D','#BCC7D0','#BE8962'];
const amount=(s:string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function compact(s:string) {
  for(const [digits,suffix] of [[9,'B'],[6,'M'],[3,'K']] as const){
    if(s.length>digits){
      const head=s.slice(0,-digits), fraction=s[s.length-digits];
      return head+(fraction==='0'?'':'.'+fraction)+suffix;
    }
  }
  return s;
}
function Avatar({row,size,ring}:{row:Row;size:number;ring:string}){
  return <View style={[styles.avatar,{width:size,height:size,borderRadius:size/2,borderColor:ring}]}>
    {row.avatarUrl ? <Image source={{uri:row.avatarUrl}} style={styles.avatarImage}/> : <Ionicons name="person" size={size*0.48} color="#9AAC9F"/>}
  </View>;
}
function Audience({origin,stream}:Props){
  const [snap,setSnap]=useState<Snapshot|null>(null);
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<'top'|'all'>('top');
  const [profile,setProfile]=useState<string|null>(null);
  const [returnToList,setReturnToList]=useState(false);
  const {width}=useWindowDimensions();
  const avatarSize=width<360?25:29;
  useEffect(()=>{
    let disposed=false, busy=false, failures=0;
    const refresh=async()=>{
      if(disposed||busy||AppState.currentState!=='active')return;
      if(!origin||!stream){setSnap(null);return;}
      busy=true;
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),8000);
      try{
        const base=process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL?.replace(/\/+$/,'');
        const {data,error}=await supabase.auth.getSession();
        if(error||!data.session?.access_token||!base)throw new Error('Audience unavailable');
        const response=await fetch(base+'/api/live/audience?origin='+encodeURIComponent(origin)+'&stream='+encodeURIComponent(stream),{
          headers:{Authorization:'Bearer '+data.session.access_token},signal:controller.signal
        });
        if(!response.ok)throw new Error('Audience unavailable');
        const value=await response.json();
        if(!Array.isArray(value.rows)||!Number.isSafeInteger(value.count)||value.count<0||
          (value.roomId!==origin&&value.roomName!==origin)||!Number.isSafeInteger(value.contributorCount)||
          value.rows.some((r:Row)=>typeof r.id!=='string'||typeof r.coins!=='string'||!/^\d+$/.test(r.coins)||typeof r.connected!=='boolean'))throw new Error('Invalid audience');
        failures=0;
        if(!disposed)setSnap(value);
      }catch{
        failures++;
        if(!disposed&&failures>=1)setSnap(null);
      }finally{clearTimeout(timeout);busy=false;}
    };
    void refresh();
    const interval=setInterval(()=>{void refresh();},5000);
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void refresh(); else setSnap(null);});
    return ()=>{disposed=true;clearInterval(interval);sub.remove();};
  },[origin,stream]);
  const contributors=snap?.rows.filter(r=>r.coins!=='0')??[];
  const visible=tab==='top'?contributors:(snap?.rows.filter(r=>r.connected)??[]);
  const showProfile=(id:string)=>{
    setReturnToList(open);
    setOpen(false);
    setProfile(id);
  };

  const closeProfile=()=>{
    setProfile(null);
    if(returnToList)setOpen(true);
    setReturnToList(false);
  };
  return <>
    <View style={styles.group}>
      {contributors.slice(0,3).map((r,i)=><Pressable key={r.id} onPress={()=>showProfile(r.id)} accessibilityRole="button" accessibilityLabel={`${r.displayName||r.username||'Contributor'}, ${amount(r.coins)} coins`} style={styles.topAvatar}>
        <Avatar row={r} size={avatarSize} ring={colors[i]}/>
        <Text numberOfLines={1} style={styles.topCoins}>{compact(r.coins)}</Text>
      </Pressable>)}
      <Pressable onPress={()=>{setTab('top');setOpen(true);}} accessibilityRole="button" accessibilityLabel={snap?`${snap.count} LIVE viewers`:'LIVE viewers unavailable'} style={styles.count}>
        <Ionicons name="eye-outline" size={13} color="#E4EEE8"/>
        <Text style={styles.countText}>{snap?compact(String(snap.count)):'-'}</Text>
      </Pressable>
    </View>
    <Modal visible={open} transparent animationType="slide" onRequestClose={()=>setOpen(false)}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="Close viewer list" style={StyleSheet.absoluteFill} onPress={()=>setOpen(false)}/>
        <View style={styles.sheet}>
          <View style={styles.handle}/>
          <View style={styles.head}>
            <Text style={styles.title}>LIVE viewers</Text>
            <Text style={styles.sub}>{snap?amount(String(snap.count)):'-'}</Text>
            <Pressable onPress={()=>setOpen(false)} accessibilityLabel="Close viewer list" style={styles.close}><Ionicons name="close" size={22} color="#A5B3AB"/></Pressable>
          </View>
          <View style={styles.tabs}>
            {(['top','all'] as const).map(t=><Pressable key={t} accessibilityRole="tab" accessibilityState={{selected:tab===t}} onPress={()=>setTab(t)} style={[styles.tab,tab===t&&styles.activeTab]}>
              <Text style={[styles.sub,tab===t&&styles.activeTabText]}>{t==='top'?'Top viewers':'All viewers'}</Text>
            </Pressable>)}
          </View>
          <View style={styles.line}><Text style={styles.sub}>{tab==='top'?'Current LIVE contribution':'Currently watching'}</Text><Text style={styles.sub}>Coins</Text></View>
          <FlatList data={visible} keyExtractor={r=>r.id} style={styles.list}
            ListEmptyComponent={<Text style={styles.empty}>{!snap?'Audience unavailable. Retrying...':tab==='top'?'No contributors yet':'No connected viewers'}</Text>}
            renderItem={({item,index})=><Pressable onPress={()=>showProfile(item.id)} accessibilityRole="button" style={styles.row}>
              <Avatar row={item} size={38} ring={item.coins!=='0'&&tab==='top'&&index<3?colors[index]:'#35463D'}/>
              <View style={styles.nameBox}><Text numberOfLines={1} style={styles.name}>{item.displayName||item.username||'Viewer'}</Text>
              {item.username?<Text numberOfLines={1} style={styles.sub}>@{item.username}</Text>:null}</View>
              <Ionicons name="diamond-outline" size={14} color="#D5B66D"/>
              <Text style={styles.exact}>{amount(item.coins)}</Text>
            </Pressable>}/>
        </View>
      </View>
    </Modal>
    {profile!==null&&<LiveProfileBottomSheet visible userId={profile} onClose={closeProfile}/>}
  </>;
}
export default function LiveAudienceControls(props:Props){
  // Remount on creator or transport change, clearing prior room snapshot.
  return <Audience key={(props.origin??'')+'|'+(props.stream??'')} {...props}/>;
}
const styles=StyleSheet.create({
  group:{flexDirection:'row',alignItems:'center',gap:3},
  topAvatar:{alignItems:'center',width:32,minHeight:44,justifyContent:'center'},
  avatar:{borderWidth:1.5,overflow:'hidden',backgroundColor:'#24332D',alignItems:'center',justifyContent:'center'},
  avatarImage:{width:'100%',height:'100%'},
  topCoins:{fontSize:9,fontWeight:'700',color:'#F0DEB1',marginTop:1,maxWidth:32,textAlign:'center'},
  count:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,paddingHorizontal:5,borderRadius:16,backgroundColor:'rgba(5,10,13,0.70)'},
  countText:{fontSize:11,fontWeight:'700',color:'#fff'},
  overlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,0.42)'},
  sheet:{height:'65%',maxHeight:'80%',backgroundColor:'#101513',borderTopLeftRadius:24,borderTopRightRadius:24,borderTopWidth:1,borderColor:'#38554A',padding:16,paddingBottom:24},
  handle:{width:30,height:3,borderRadius:2,backgroundColor:'#47534C',alignSelf:'center',marginBottom:10},
  head:{flexDirection:'row',alignItems:'center',gap:10},
  title:{flex:1,fontSize:19,fontWeight:'700',color:'#E4F4EB'},
  close:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  tabs:{flexDirection:'row',gap:24,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#29342E'},
  tab:{paddingVertical:12,borderBottomWidth:2,borderBottomColor:'transparent'},
  activeTab:{borderBottomColor:'#29D887'}, activeTabText:{color:'#E4F4EB',fontWeight:'700'},
  line:{flexDirection:'row',justifyContent:'space-between',paddingVertical:12},
  sub:{color:'#9AA9A0',fontSize:12},list:{flex:1},
  row:{minHeight:56,flexDirection:'row',alignItems:'center',gap:9,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#29342E'},
  nameBox:{flex:1,minWidth:0},name:{color:'#E4F4EB',fontSize:14,fontWeight:'600'},exact:{color:'#E7CC8D',fontWeight:'700',fontSize:13,fontVariant:['tabular-nums']},
  empty:{textAlign:'center',color:'#9AA9A0',padding:20},
});
