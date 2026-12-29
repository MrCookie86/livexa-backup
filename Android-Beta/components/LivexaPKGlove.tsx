import React, {useEffect, useRef, useState} from 'react';
import {Alert, Animated, AppState, Image, Pressable, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {supabase} from '../supabaseClient';
import {postPU06Glove} from './LiveKitTokenClient';
import LiveSocialVapPlayer from './LiveSocialVapPlayer';
import type {RealGiftPaymentResult} from './RealGiftPaymentEngine';

export const GLOVE_ICON = require('../assets/powerups/pu06-glove.png');
const VAP = require('../assets/powerups/pu06-glove.mp4');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type GloveScope = {matchId:string;originRoomName:string;streamRoomName:string;creatorId:string};
export type GloveSelection = GloveScope & {activationId:string;uid:string;deadline:number};
type Pending = GloveSelection & {requestId:string;giftId:string;quantity:number};
const scopeKey = (s:GloveScope|null) => s ? [s.matchId,s.originRoomName,s.streamRoomName,s.creatorId].join('|') : '';
const storageKey = (uid:string) => 'livexa:pu06:pending:'+uid;
type GloveEffectValue={id:string;kind:'activate'|'hit';points?:number};
// POWER03: only a committed server deadline; no opponent activation ID or payment data.
function readOpponentDeadline(data:any,started:number):number {
  const duration=Date.parse(data?.opponentExpiresAt)-Date.parse(data?.serverNow);
  if(!Number.isFinite(duration)||duration<=0)return 0;
  const remaining=Math.max(0,Math.min(30000,duration)-Math.max(0,Date.now()-started));
  return remaining>0?Date.now()+remaining:0;
}
const gloveHeaderStyle={position:'absolute' as const,top:100,left:10,right:10,height:22,zIndex:65,flexDirection:'row' as const,justifyContent:'space-between' as const,alignItems:'center' as const};
const powerSide={flex:1,minWidth:0,flexDirection:'row' as const,alignItems:'center' as const,gap:4};
function VerifiedMultiplierBadge({multiplier}:{multiplier?:number}){
  return multiplier===2||multiplier===3?<View pointerEvents="none" style={{height:22,paddingHorizontal:5,borderRadius:10,backgroundColor:'#26243B',borderWidth:1,borderColor:'#D9B75D',justifyContent:'center'}}><Text style={{color:'#FFD76A',fontSize:10,fontWeight:'900'}}>{multiplier}×</Text></View>:null;
}
function OpponentGloveBadge({seconds}:{seconds:number}){
  return seconds>0?<View pointerEvents="none" accessibilityLabel={'Opponent Boosting Glove '+seconds+' seconds'} style={{flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:6,height:22,borderRadius:11,borderWidth:1,borderColor:'#7199E1',backgroundColor:'#14283E'}}>
    <Image source={GLOVE_ICON} style={{width:18,height:18}}/><Text style={{color:'#D5E5FF',fontSize:10,fontWeight:'800'}}>{seconds}s</Text>
  </View>:null;
}

// The API only returns recent confirmed, non-voided hits. Never infer from scores.
function admitHits(value:unknown,seen:Set<string>,animate:boolean):GloveEffectValue|null{
  if(!Array.isArray(value))return null;
  let latest:GloveEffectValue|null=null;
  for(const v of value.slice(0,8)){
    if(!v||!UUID.test(v.id||'')||!Number.isSafeInteger(Number(v.points))||Number(v.points)<=0||seen.has(v.id))continue;
    seen.add(v.id);
    if(animate)latest={id:v.id,kind:'hit',points:Number(v.points)};
  }
  // Keep history for the whole match: capped only as a defensive bound.
  while(seen.size>512){const old=seen.values().next().value;if(old===undefined)break;seen.delete(old);}
  return latest;
}
let paymentBusy = false;
let activationBusy = false;
async function load(uid:string):Promise<Pending|null>{
  const raw=await AsyncStorage.getItem(storageKey(uid));
  if(!raw)return null;
  const p=JSON.parse(raw);
  if(p.uid!==uid||![p.requestId,p.activationId,p.matchId,p.creatorId].every(v=>typeof v==='string'&&UUID.test(v))||
    typeof p.originRoomName!=='string'||typeof p.streamRoomName!=='string'||typeof p.giftId!=='string'||
    !Number.isInteger(p.quantity)||p.quantity<1||p.quantity>100)throw Error('Stored boost payment requires support. No new charge.');
  return p;
}
function parsePayment(v:any, p:Pending):RealGiftPaymentResult & {hit:boolean;points:number}{
  const nums=[v?.charged_total_coins,v?.remaining_coin_balance,v?.lifetime_spent_gift_coins,v?.awarded_points];
  if(!UUID.test(v?.transaction_id||'')||v.activation_id!==p.activationId||typeof v.glove_hit!=='boolean'||
    nums.some(x=>(typeof x!=='number'&&!(typeof x==='string'&&/^\d+$/.test(x)))||!Number.isSafeInteger(Number(x))||Number(x)<0)||Number(nums[0])<=0)
    throw Error('Invalid boost receipt. Recover before another payment.');
  return {transactionId:v.transaction_id,chargedTotalCoins:Number(nums[0]),remainingCoinBalance:Number(nums[1]),lifetimeSpentGiftCoins:Number(nums[2]),points:Number(nums[3]),hit:v.glove_hit};
}
async function receipt(p:Pending){
  const r=await postPU06Glove('receipt',{requestId:p.requestId},p.uid);
  if(r.data?.found===false)return null;
  if(r.data?.found!==true)throw Error('Receipt unavailable.');
  if(r.data.status==='refunded'||r.data.status==='reversed'){
    await AsyncStorage.removeItem(storageKey(p.uid));
    throw Error('Previous boost payment was reversed.');
  }
  if(r.data.status!=='completed')throw Error('Previous boost payment unresolved.');
  return parsePayment(r.data.receipt,p);
}
export function usePU06Glove(scope:GloveScope|null){
  const key=scopeKey(scope);
  const current=useRef(key); current.current=key;
  const [active,setActive]=useState<GloveSelection|null>(null);
  const [opponent,setOpponent]=useState<{key:string;deadline:number}|null>(null);
  const ref=useRef<GloveSelection|null>(null);
  const [busy,setBusy]=useState(false);
  const [now,setNow]=useState(Date.now);
  const [effect,setEffect]=useState<{id:string;kind:'activate'|'hit';points?:number}|null>(null);
  const seen=useRef<string|null>(null);
  const seenHits=useRef(new Set<string>());
  const epoch=useRef(0);
  const install=(data:any,uid:string,s:GloveScope,started:number,animate:boolean)=>{
    if(current.current!==scopeKey(s)||AppState.currentState!=='active')return;
    if(Object.prototype.hasOwnProperty.call(data??{},'opponentExpiresAt'))setOpponent({key:scopeKey(s),deadline:readOpponentDeadline(data,started)});
    const hit=admitHits(data?.hits,seenHits.current,animate);
    if(hit)setEffect(hit);
    if(data?.activationId===null&&data?.expiresAt===null){ref.current=null;setActive(null);return;}
    const duration=Date.parse(data?.expiresAt)-Date.parse(data?.serverNow);
    if(!UUID.test(data?.activationId||'')||!Number.isFinite(duration))throw Error('Invalid glove state');
    const deadline=Date.now()+Math.max(0,Math.min(30000,duration)-(Date.now()-started));
    if(deadline<=Date.now()){ref.current=null;setActive(null);return;}
    const next={...s,activationId:data.activationId,uid,deadline};
    if(!hit&&animate&&seen.current!==next.activationId)setEffect({id:next.activationId,kind:'activate'});
    seen.current=next.activationId;
    ref.current=next;setActive(next);
  };
  useEffect(()=>{
    let stopped=false,polling=false;
    let first=true;
    const clear=()=>{epoch.current++;ref.current=null;setActive(null);setEffect(null);setOpponent(null);};
    clear();seen.current=null;seenHits.current.clear();
    if(!scope)return;
    const refresh=async()=>{
      if(stopped||polling||activationBusy||AppState.currentState!=='active')return;
      polling=true;const e=epoch.current;const started=Date.now();
      try{
        const r=await postPU06Glove('state',scope);
        if(!stopped&&epoch.current===e){install(r.data,r.uid,scope,started,!first);first=false;}
      }catch{if(!stopped&&epoch.current===e){ref.current=null;setActive(null);setOpponent(null);setEffect(null);}}
      finally{polling=false;}
    };
    const auth=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'||event==='SIGNED_IN'){clear();first=true;}});
    const app=AppState.addEventListener('change',s=>{if(s!=='active')clear();else void refresh();});
    void refresh();
    const poll=setInterval(()=>void refresh(),2000);
    const clock=setInterval(()=>setNow(Date.now()),250);
    return()=>{stopped=true;epoch.current++;ref.current=null;clearInterval(poll);clearInterval(clock);auth.data.subscription.unsubscribe();app.remove();};
  },[key]);
  const activate=async(inventoryId:string,uid:string)=>{
    if(!scope||current.current!==key||!UUID.test(inventoryId)||activationBusy||ref.current&&ref.current.deadline>Date.now())throw Error('Glove unavailable.');
    activationBusy=true;setBusy(true);const e=++epoch.current;
    try{
      const started=Date.now();const r=await postPU06Glove('activate',{...scope,inventoryId},uid);
      if(epoch.current!==e||current.current!==key)throw Error('LIVE changed. Check Backpack before retry.');
      install(r.data,r.uid,scope,started,true);
      if(!ref.current)throw Error('Glove expired.');
    }finally{activationBusy=false;setBusy(false);}
  };
  const send=async(selected:GloveSelection,giftId:string,quantity:number,recipientId:string)=>{
    if(paymentBusy)throw Error('Another boost payment is processing.');
    if(current.current!==scopeKey(selected)||recipientId!==selected.creatorId||!Number.isInteger(quantity)||quantity<1||quantity>100)throw Error('Boost target changed.');
    paymentBusy=true;
    try{
      const auth=await supabase.auth.getUser();
      if(auth.error||auth.data.user?.id!==selected.uid)throw Error('Account changed.');
      let p=await load(selected.uid);
      if(p&&(scopeKey(p)!==scopeKey(selected)||p.activationId!==selected.activationId||p.giftId!==giftId||p.quantity!==quantity))throw Error('Recover previous boost in Backpack before another boost.');
      let result=p?await receipt(p):null;
      if(!result){
        if(current.current!==scopeKey(selected)||ref.current?.activationId!==selected.activationId||ref.current.uid!==selected.uid||ref.current.deadline<=Date.now()||AppState.currentState!=='active')throw Error('Boost expired. No new payment started.');
        if(!p){p={...selected,requestId:randomUUID(),giftId,quantity};await AsyncStorage.setItem(storageKey(p.uid),JSON.stringify(p));}
        try{const r=await postPU06Glove('send',p,p.uid);result=parsePayment(r.data,p);}
        catch{result=await receipt(p);if(!result)throw Error('Boost payment not confirmed. Retry the same gift or check Backpack. Do not resend normally.');}
      }
      const check=await supabase.auth.getUser();
      if(check.error||check.data.user?.id!==selected.uid||current.current!==scopeKey(selected))throw Error('Payment saved. Recover receipt in Backpack.');
      await AsyncStorage.removeItem(storageKey(selected.uid));
      if(result.hit&&!seenHits.current.has(result.transactionId)){
        seenHits.current.add(result.transactionId);
        setEffect({id:result.transactionId,kind:'hit',points:result.points});
      }
      return result;
    }finally{paymentBusy=false;}
  };
  const recover=async(uid:string)=>{
    if(paymentBusy)throw Error('Boost payment processing.');
    paymentBusy=true;
    try{
      const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==uid)throw Error('Account changed.');
      const p=await load(uid);
      if(!p)return 'No pending boost payment.';
      const r=await receipt(p);
      if(!r)return 'Not confirmed. Retry the same gift during the same activation. If expired, contact support; no new boost charge started.';
      await AsyncStorage.removeItem(storageKey(uid));
      return 'Confirmed: '+r.chargedTotalCoins+' coins, '+r.points+' PK points. Transaction '+r.transactionId+'. No additional charge.';
    }finally{paymentBusy=false;}
  };
  const visible=active&&scopeKey(active)===key&&active.deadline>now?active:null;
  const opponentSeconds=opponent?.key===key?Math.max(0,Math.ceil((opponent.deadline-now)/1000)):0;
  return {active:visible,opponentSeconds,busy,activate,send,recover,effect,clearEffect:(id:string)=>setEffect(v=>v?.id===id?null:v),seconds:visible?Math.ceil((visible.deadline-now)/1000):0};
}
export function PU06GloveHeader({glove,onOpen,studioOpen}:{glove:ReturnType<typeof usePU06Glove>;onOpen:(selection:GloveSelection)=>void;studioOpen:boolean}){
  const e=glove.effect;
  useEffect(()=>{if(!e||studioOpen)return;const t=setTimeout(()=>glove.clearEffect(e.id),e.kind==='activate'?5000:2200);return()=>clearTimeout(t);},[e?.id,studioOpen]);
  if(!glove.active&&!glove.opponentSeconds&&(!e||studioOpen))return null;
  return <View pointerEvents="box-none" style={gloveHeaderStyle}>
    <View pointerEvents="box-none" style={powerSide}>
    {glove.active&&<Pressable accessibilityRole="button" accessibilityLabel={'Boosting Glove '+glove.seconds+' seconds. Open boost gifts'} onPress={()=>glove.active&&onOpen(glove.active)} style={{flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:6,height:22,borderRadius:11,borderWidth:1,borderColor:'#D9B75D',backgroundColor:'#142D24'}}>
      <Image source={GLOVE_ICON} style={{width:18,height:18}}/><Text style={{color:'#F8DB91',fontSize:10,fontWeight:'900'}}>{glove.seconds}s</Text>
    </Pressable>}
    </View>
    <View pointerEvents="none" style={{width:60}}/>
    <View pointerEvents="none" style={[powerSide,{justifyContent:'flex-end'}]}><OpponentGloveBadge seconds={glove.opponentSeconds}/></View>
    {e&&!studioOpen&&<View pointerEvents="none" style={{position:'absolute',top:24,left:0,width:118,height:70,alignItems:'center',justifyContent:'center'}}>
      {e.kind==='activate'?<LiveSocialVapPlayer key={e.id} source={VAP} onStarted={()=>{}} onCompleted={()=>glove.clearEffect(e.id)} onError={()=>glove.clearEffect(e.id)}/>:<PU07Hit key={e.id} points={e.points}/>}
    </View>}
  </View>;
}

// PU07: one small native-driver pulse, no new video decoder or asset for each hit.
function PU07Hit({points}:{points?:number}){
  const scale=useRef(new Animated.Value(0.75)).current;
  const opacity=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const animation=Animated.sequence([
      Animated.parallel([Animated.spring(scale,{toValue:1,friction:6,useNativeDriver:true}),Animated.timing(opacity,{toValue:1,duration:180,useNativeDriver:true})]),
      Animated.delay(1150),
      Animated.timing(opacity,{toValue:0,duration:280,useNativeDriver:true})
    ]);
    animation.start();return()=>animation.stop();
  },[scale,opacity]);
  return <Animated.View pointerEvents="none" style={{opacity,transform:[{scale}],backgroundColor:'#142D24',borderColor:'#D9B75D',borderWidth:1,borderRadius:14,paddingHorizontal:13,paddingVertical:7}}>
    <Text style={{fontSize:22,color:'#FFE29A',fontWeight:'900',textShadowColor:'#2FB97A',textShadowRadius:7}}>5× +{points}</Text>
  </Animated.View>;
}

// Host only: no activation, gift selection, payment, or direct database RPC.
export function PU07HostGlove({matchId,streamRoomName,uid,studioOpen,leftMultiplier,rightMultiplier}:{matchId:string;streamRoomName:string;uid:string;studioOpen:boolean;leftMultiplier?:number;rightMultiplier?:number}){
  const [deadline,setDeadline]=useState(0);
  const [opponentDeadline,setOpponentDeadline]=useState(0);
  const [now,setNow]=useState(Date.now);
  const [effect,setEffect]=useState<GloveEffectValue|null>(null);
  useEffect(()=>{
    let disposed=false,busy=false,generation=0,first=true;
    let lastActivation:string|null=null;
    const hits=new Set<string>();
    const clear=()=>{generation++;setDeadline(0);setOpponentDeadline(0);setEffect(null);first=true;};
    const refresh=async()=>{
      if(disposed||busy||AppState.currentState!=='active')return;
      busy=true;const g=generation;const started=Date.now();
      try{
        const r=await postPU06Glove('host-display',{matchId,streamRoomName},uid);
        if(disposed||generation!==g||AppState.currentState!=='active')return;
        const v=r.data;
        const duration=Date.parse(v?.expiresAt)-Date.parse(v?.serverNow);
        const active=UUID.test(v?.activationId||'')&&Number.isFinite(duration)&&duration>0;
        const remaining=active?Math.max(0,Math.min(30000,duration)-(Date.now()-started)):0;
        setNow(Date.now());setDeadline(remaining>0?Date.now()+remaining:0);
        setOpponentDeadline(readOpponentDeadline(v,started));
        const hit=admitHits(v?.hits,hits,!first);
        if(hit)setEffect(hit);
        else if(remaining>0&&v.activationId!==lastActivation&&!first)setEffect({id:v.activationId,kind:'activate'});
        if(remaining>0)lastActivation=v.activationId;
        first=false;
      }catch{if(!disposed&&generation===g){setDeadline(0);setOpponentDeadline(0);setEffect(null);}}
      finally{busy=false;}
    };
    const auth=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'||event==='SIGNED_IN')clear();});
    const app=AppState.addEventListener('change',s=>{if(s!=='active')clear();else void refresh();});
    void refresh();
    const poll=setInterval(()=>void refresh(),2000);
    const clock=setInterval(()=>setNow(Date.now()),250);
    return()=>{disposed=true;generation++;clearInterval(poll);clearInterval(clock);auth.data.subscription.unsubscribe();app.remove();};
  },[matchId,streamRoomName,uid]);
  const clearEffect=(id:string)=>setEffect(v=>v?.id===id?null:v);
  useEffect(()=>{
    if(!effect||studioOpen)return;
    const timer=setTimeout(()=>clearEffect(effect.id),effect.kind==='activate'?5000:2200);
    return()=>clearTimeout(timer);
  },[effect?.id,studioOpen]);
  const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
  const opponentSeconds=Math.max(0,Math.ceil((opponentDeadline-now)/1000));
  if(!seconds&&!opponentSeconds&&(!effect||studioOpen)&&!(leftMultiplier===2||leftMultiplier===3||rightMultiplier===2||rightMultiplier===3))return null;
  return <View pointerEvents="none" style={gloveHeaderStyle}>
    <View style={powerSide}>
    {seconds>0&&<View accessibilityLabel={'Boosting Glove '+seconds+' seconds'} style={{flexDirection:'row',alignItems:'center',gap:3,paddingHorizontal:6,height:22,borderRadius:11,borderWidth:1,borderColor:'#D9B75D',backgroundColor:'#142D24'}}>
      <Image source={GLOVE_ICON} style={{width:18,height:18}}/><Text style={{color:'#F8DB91',fontSize:10,fontWeight:'900'}}>{seconds}s</Text>
    </View>}
    <VerifiedMultiplierBadge multiplier={leftMultiplier}/>
    </View>
    <View style={{width:60}}/>
    <View style={[powerSide,{justifyContent:'flex-end'}]}><OpponentGloveBadge seconds={opponentSeconds}/><VerifiedMultiplierBadge multiplier={rightMultiplier}/></View>
    {effect&&!studioOpen&&<View pointerEvents="none" style={{position:'absolute',top:24,left:0,width:118,height:70,alignItems:'center',justifyContent:'center'}}>
      {effect.kind==='activate'?<LiveSocialVapPlayer key={effect.id} source={VAP} onStarted={()=>{}} onCompleted={()=>clearEffect(effect.id)} onError={()=>clearEffect(effect.id)}/>:<PU07Hit key={effect.id} points={effect.points}/>}
    </View>}
  </View>;
}
