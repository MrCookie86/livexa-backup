import {useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {supabase} from '../supabaseClient';
import {postPKMist} from './LiveKitTokenClient';
import type {GloveScope} from './LivexaPKGlove';
type Scope = GloveScope | {matchId:string;streamRoomName:string;uid:string};
export function usePKMist(scope:Scope|null, host=false){
 const key=scope?JSON.stringify(scope):'';
 const current=useRef(key);current.current=key;
 const [effect,setEffect]=useState<{key:string;deadline:number}|null>(null);
 const [now,setNow]=useState(Date.now);
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  let stopped=false,pending=false,epoch=0;
  setEffect(null);
  if(!scope)return;
  const refresh=async()=>{
   if(stopped||pending||AppState.currentState!=='active')return;
   pending=true;const e=epoch;const started=Date.now();
   try{
    const r=await postPKMist(host?'host-display':'state',scope,'uid' in scope?scope.uid:undefined);
    if(stopped||e!==epoch||current.current!==key)return;
    const effects=Array.isArray(r.data?.effects)?r.data.effects:[];
    const server=Date.parse(r.data?.serverNow);
    const remaining=Math.max(0,...effects.map((v:any)=>Math.min(30000,Date.parse(v?.expiresAt)-server)).filter(Number.isFinite));
    setEffect(remaining>0?{key,deadline:started+remaining}:null);
   }catch{/* retain last confirmed deadline during transient failure */}
   finally{pending=false;}
  };
  const clear=()=>{epoch++;setEffect(null);};
  const auth=supabase.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'||e==='SIGNED_IN')clear();});
  const app=AppState.addEventListener('change',s=>{if(s!=='active')clear();else void refresh();});
  void refresh();const poll=setInterval(()=>void refresh(),1500);const clock=setInterval(()=>setNow(Date.now()),200);
  return()=>{stopped=true;clearInterval(poll);clearInterval(clock);auth.data.subscription.unsubscribe();app.remove();};
 },[key,host]);
 const activate=async(id:string,uid:string)=>{
  if(!scope||host||lock.current||current.current!==key)throw Error('Magic Mist unavailable');
  lock.current=true;setBusy(true);
  try{await postPKMist('activate',{...scope,inventoryId:id},uid);if(current.current!==key)throw Error('LIVE changed. Check Power Pack.');}
  finally{lock.current=false;setBusy(false);}
 };
 return {seconds:scope&&effect?.key===key?Math.max(0,Math.ceil((effect.deadline-now)/1000)):0,busy,activate};
}
