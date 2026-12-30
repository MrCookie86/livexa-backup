import React, {useEffect,useRef,useState} from 'react';
import {Alert,Image,Pressable,Text,View,StyleSheet} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {supabase} from '../supabaseClient';

export type SeatRequest = {
  id:string; seatNumber:number; userId:string;
  state:'pending'|'approved'|'joined'; expiresAt:string;
  username:string|null; displayName:string|null; avatarUrl:string|null;
};
export type SeatAction = 'request'|'accept'|'decline'|'cancel'|'join';
type Snapshot={scope:string; enabled:boolean; rows:SeatRequest[]};
export function useGuestSeatRequests(room:string|null|undefined,account:string|null|undefined,onJoined?:(room:string)=>void){
  const scope=JSON.stringify([room,account]);
  const live=useRef({scope,room,account,onJoined});
  live.current={scope,room,account,onJoined};
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [updated,setUpdated]=useState(0);
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{if(!room||!account||!snapshot?.enabled)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[room,account,snapshot?.enabled]);
  const receive=(result:any)=>{
    if(!alive.current||live.current.scope!==scope)return;
    const enabled=result?.requestEnabled===true&&Array.isArray(result.requests);
    const rows:SeatRequest[]=enabled?result.requests.filter((q:any)=>q&&typeof q.id==='string'&&typeof q.userId==='string'&&Number.isInteger(q.seatNumber)&&q.seatNumber>=1&&q.seatNumber<=6&&['pending','approved','joined'].includes(q.state)&&Number.isFinite(Date.parse(q.expiresAt))):[];
    setSnapshot({scope,enabled,rows});
    setUpdated(Date.now());
    setNow(Date.now());
  };
  const current=snapshot?.scope===scope?snapshot:null;
  const action=async(kind:SeatAction,seat:number,q?:SeatRequest)=>{
    if(lock.current||!room||!account||!current?.enabled)return;
    if(kind!=='request'&&!q)return;
    lock.current=true;setBusy(true);
    try {
      const {data,error}=await supabase.auth.getSession();
      if(error||data.session?.user.id!==account||!data.session.access_token||live.current.scope!==scope||!alive.current)throw Error('Session changed');
      const base=(process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL||'').replace(/\/+$/,'');
      if(!base)throw Error('Guest request service unavailable');
      const response=await fetch(base+'/api/audio-guests/request-action',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},
        body:JSON.stringify({roomName:room,action:kind,seatNumber:seat,requestId:q?.id})
      });
      const result=await response.json().catch(()=>null);
      if(!response.ok||result?.success!==true)throw Error(result?.error||'Guest request unavailable');
      if(!alive.current||live.current.scope!==scope)return;
      if(kind==='join'&&result.request?.state==='joined')live.current.onJoined?.(room);
      // Don't fabricate an optimistic profile or seat; the next verified seat poll updates it.
    }catch(e){
      if(alive.current&&live.current.scope===scope)Alert.alert('Guest seat',e instanceof Error?e.message:'Please try again.');
    }finally{lock.current=false;if(alive.current)setBusy(false);}
  };
  // Expiry is server-enforced; mask stale snapshots if connection stops.
  const enabled=!!current?.enabled && now-updated<10000;
  return {enabled,rows:enabled?(current?.rows??[]).filter(q=>Date.parse(q.expiresAt)>now):[],busy,receive,action};
}

export function GuestRequestTile({request,host,own,busy,onAction}:{request:SeatRequest;host:boolean;own:boolean;busy:boolean;onAction:(action:SeatAction)=>void}){
  const approved=request.state==='approved'||request.state==='joined';
  const label=request.displayName?.trim()||request.username?.trim()||'Guest';
  const control=(action:SeatAction,icon:React.ComponentProps<typeof Ionicons>['name'],description:string,green=false)=>(
    <Pressable key={action} accessibilityRole="button" accessibilityLabel={description} disabled={busy}
      onPress={()=>onAction(action)} style={[s.control,{backgroundColor:green?'#19F45B':'#30383D',opacity:busy ? 0.5 : 1}]}>
      <Ionicons name={icon} size={16} color={green?'#092213':'#fff'}/>
    </Pressable>
  );
  return <View style={s.tile}>
    {request.avatarUrl?<Image source={{uri:request.avatarUrl}} style={s.avatar}/>:<View style={[s.avatar,s.fallback]}><Ionicons name="person-outline" size={17} color="#BCC7CC"/></View>}
    <Text style={s.name} numberOfLines={1}>{label}</Text>
    <Text style={s.status} numberOfLines={1}>{approved?(host?'Approved':own?'Join seat':'Approved'):'Requesting…'}</Text>
    {host?<View style={s.buttons}>{!approved&&control('accept','checkmark','Accept guest',true)}{control('decline','close','Decline guest')}</View>:
      own?<View style={s.buttons}>{approved&&control('join','checkmark','Confirm audio guest seat; microphone starts muted',true)}{request.state!=='joined'&&control('cancel','close','Cancel seat request')}</View>:null}
  </View>;
}
const s=StyleSheet.create({
 tile:{position:'absolute',top:0,right:0,bottom:0,left:0,alignItems:'center',justifyContent:'center',paddingHorizontal:2,paddingVertical:2,backgroundColor:'#10191B',borderWidth:1,borderColor:'#19F45B',borderRadius:12,zIndex:20},
 avatar:{width:30,height:30,borderRadius:15,borderWidth:1,borderColor:'#19F45B'},
 fallback:{alignItems:'center',justifyContent:'center',backgroundColor:'#252E30'},
 name:{color:'#fff',fontSize:10,fontWeight:'800',maxWidth:'100%'},
 status:{color:'#B8C5C9',fontSize:9,maxWidth:'100%'},
 buttons:{flexDirection:'row',gap:7,marginTop:2},
 control:{width:27,height:25,borderRadius:13,alignItems:'center',justifyContent:'center'}
});
