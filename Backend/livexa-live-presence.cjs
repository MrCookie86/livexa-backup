'use strict';
const {isTimedPKMatch,isBoundPKMatch}=require('./pk-viewer-routing.cjs');
// CLIVE03: verified exact-room presence, conservative normal LIVE closure.
const ROOM=/^live-social-[a-zA-Z0-9-]{3,110}$/;
const {HOST_ABSENCE_GRACE_MS,TOKEN_RESERVATION_GRACE_MS,observeAbsence,absenceDue}=require('./livexa-live-recovery-policy.cjs');
const START_GRACE=90000, CACHE=5000, MAX_ROWS=5000;
const goodTime=v=>Number.isFinite(Date.parse(v));
async function pages(make) {
 const all=[];
 for(let offset=0;offset<MAX_ROWS;offset+=250){
  const {data,error}=await make().order('id',{ascending:true}).range(offset,offset+249);
  if(error)throw error;
  if(!Array.isArray(data))throw Error('Invalid presence database result');
  all.push(...data);
  if(data.length<250)return all;
 }
 throw Error('Presence scan capacity exceeded; no cleanup');
}
function buildPresence(rows,invites,matches,verified,now){
 const direct=new Map(), latestByHost=new Map(), byName=new Map(rows.map(r=>[r.room_name,r])), byId=new Map(rows.map(r=>[r.id,r]));
 const onlineActors=new Set();
 for(const ids of verified.values()) for(const id of ids) onlineActors.add(id);
 for(const r of rows){
  const prior=latestByHost.get(r.host_id);
  if(!prior || Date.parse(r.created_at)>Date.parse(prior.created_at))latestByHost.set(r.host_id,r);
  if(verified.get(r.room_name)?.has(r.host_id))direct.set(r.id,r);
 }
 const transports=new Map([...direct.values()].map(r=>[r.id,new Set([r.room_name])]));
 const visible=new Map(direct), protectedOrigins=new Set(), sharedRooms=new Set(), activePKRooms=new Set();
 for(const m of matches){
  if(!isBoundPKMatch(m,byId,now))continue;
  activePKRooms.add(m.room_id);
  if(m.opponent_live_room_id)activePKRooms.add(m.opponent_live_room_id);
 }
 for(const inv of invites){
  const shared=byName.get(inv.room_name);
  if(!shared || shared.host_id!==inv.inviter_id)continue;
  const publishers=verified.get(shared.room_name);
  if(!publishers?.has(inv.invitee_id))continue;
  // Keep shared primary room safe while an accepted cohost is still publishing.
  sharedRooms.add(shared.id);
  const activeMatches=matches.filter(m=>m.room_id===shared.id && m.host_id===inv.inviter_id &&
    m.opponent_id===inv.invitee_id && isTimedPKMatch(m,now));
  let origin;
  if(activeMatches.length===1){
   const candidate=byId.get(activeMatches[0].opponent_live_room_id);
   if(isBoundPKMatch(activeMatches[0],byId,now) && candidate?.host_id===inv.invitee_id)origin=candidate;
  }else if(activeMatches.length===0){
   // Pre/post-PK cohost: use only the newest origin that existed when the
   // invite was accepted, never an older ghost for the same host.
   const candidate=latestByHost.get(inv.invitee_id);
   if(candidate && goodTime(inv.responded_at) && goodTime(candidate.created_at) &&
       Date.parse(candidate.created_at)<=Date.parse(inv.responded_at))origin=candidate;
  }
  if(!origin || origin.id===shared.id)continue;
  protectedOrigins.add(origin.id);
  if(publishers.has(inv.inviter_id)){
   visible.set(origin.id,origin);
   // Keep all verified candidates. Conflicting transports fail closed for publication.
   const candidates=transports.get(origin.id)??new Set();
   candidates.add(shared.room_name);
   transports.set(origin.id,candidates);
  }
 }
 return {visible,onlineActors,protectedOrigins,sharedRooms,activePKRooms,transports};
}
function createLivePresence({admin,roomService,resolveBinding,isPreview,clock=Date.now,log=console,checkpoint=null}){
 // CW04-D3: persisted evidence survives eviction. Missing samples must be
 // recollected after a restart; never treat an unobserved gap as continuous absence.
 const createdAt=checkpoint?.createdAt??clock(),observed=new Set(checkpoint?.observed??[]),
  missing=new Map(),recentToken=new Map(checkpoint?.recentToken??[]),closingActors=new Set();
 function exportCheckpoint(){
  return {version:1,createdAt,observed:[...observed],missing:[...missing],recentToken:[...recentToken]};
 }
 let snapshot=null,inflight=null;
 function notePublisherToken(actorId){
  recentToken.set(actorId,clock());
  // A verified publisher reservation invalidates that actor's outstanding absence evidence.
  for(const [id,sample] of missing)if(sample.hostId===actorId)missing.delete(id);
 }
 function isClosing(actorId){return closingActors.has(actorId);}
 async function scan(observation=null){
  const [rows,invites,matches,rooms]=await Promise.all([
   pages(()=>admin.from('live_rooms').select('id,room_name,host_id,status,created_at,ended_at').eq('status','active').is('ended_at',null)),
   pages(()=>admin.from('live_invites').select('id,room_name,inviter_id,invitee_id,responded_at').eq('invite_type','cohost').eq('status','accepted').is('cohost_ended_at',null)),
   pages(()=>admin.from('pk_matches').select('id,room_id,opponent_live_room_id,host_id,opponent_id,started_at').eq('status','active')),
   (observation?.empty===true && Number.isFinite(observation.observedAt) && clock()-observation.observedAt>=0 && clock()-observation.observedAt<=1000 ? Promise.resolve([]) : roomService.listRooms())
  ]);
  if(!Array.isArray(rooms))throw Error('Invalid LiveKit room list');
  const verified=new Map(),sessionChecks=new Map();
  // A failed media/session read invalidates the entire snapshot for cleanup.
  for(const room of rooms){
   if(!ROOM.test(room.name))continue;
   const participants=await roomService.listParticipants(room.name);
   if(!Array.isArray(participants))throw Error('Invalid LiveKit participant list');
   const publishers=new Set();
   for(const p of participants){
    if(p.permission?.canPublish!==true || p.permission?.hidden===true || isPreview(p.identity) ||
      (p.state!==2 && p.state!=='ACTIVE'))continue;
    const binding=resolveBinding(room.name,p);
    if(!binding)continue;
    const key=binding.userId+':'+binding.sessionId;
    if(!sessionChecks.has(key)){
     const {data,error}=await admin.rpc('livexa_live_session_policy_allowed',{p_user_id:binding.userId,p_session_id:binding.sessionId});
     if(error||typeof data!=='boolean')throw error||Error('Session verification unavailable');
     sessionChecks.set(key,data===true);
    }
    if(sessionChecks.get(key))publishers.add(binding.userId);
   }
   verified.set(room.name,publishers);
  }
  const now=clock();
  return {rows,at:now,...buildPresence(rows,invites,matches,verified,now)};
 }
 async function refresh(force=false,observation=null){
  if(!force && snapshot && clock()-snapshot.at<=CACHE)return snapshot;
  if(inflight)return inflight;
  inflight=scan(observation).then(value=>{
   snapshot=value;
   // A successful discovery/gift scan can observe recovery between lifecycle cycles.
   for(const row of value.rows)if(!safeToClose(row,value,value.at))missing.delete(row.id);
   return value;
  }).catch(e=>{snapshot=null;missing.clear();throw e}).finally(()=>{inflight=null});
  return inflight;
 }
 function safeToClose(row,s,now){
  if(s.visible.has(row.id)||s.onlineActors.has(row.host_id)||s.protectedOrigins.has(row.id)||
     s.sharedRooms.has(row.id)||s.activePKRooms.has(row.id))return false;
  if(!goodTime(row.created_at)||now-Date.parse(row.created_at)<START_GRACE)return false;
  // Do not mass-settle historical orphan rooms after deploying a new worker.
  if(!observed.has(row.id)&&Date.parse(row.created_at)<createdAt)return false;
  if(recentToken.has(row.host_id)&&now-recentToken.get(row.host_id)<TOKEN_RESERVATION_GRACE_MS)return false;
  return true;
 }
 async function reconcile(observation=null){
  // Private lifecycle failure signal. No uncertain sample may carry absence forward.
  if(observation?.invalid===true){missing.clear();snapshot=null;return;}
  const state=await refresh(true,observation),now=clock(); if(observation?.empty===true){snapshot=null;}
  const existing=new Set(state.rows.map(r=>r.id));
  for(const id of observed)if(!existing.has(id))observed.delete(id);
  for(const id of missing.keys())if(!existing.has(id))missing.delete(id);
  for(const [actor,at] of recentToken)if(now-at>START_GRACE*2)recentToken.delete(actor);
  for(const id of state.visible.keys())observed.add(id);
  const due=[];
  for(const row of state.rows){
   if(!safeToClose(row,state,now)){missing.delete(row.id);continue;}
   const eligible=observeAbsence(missing,row.id,now,HOST_ABSENCE_GRACE_MS);
   const sample=missing.get(row.id);
   if(sample)sample.hostId=row.host_id;
   if(eligible)due.push(row);
  }
  if(!due.length)return;
  // Recheck complete media + DB state under a local publisher-token guard
  // immediately before normal closure. No changes on uncertain snapshots.
  // One room at a time, limited per cycle; no direct financial writes.
  for(const candidate of due.slice(0,5)){
   closingActors.add(candidate.host_id);
   try{
    const fresh=await refresh(true);
    const row=fresh.rows.find(r=>r.id===candidate.id && r.room_name===candidate.room_name && r.host_id===candidate.host_id);
    if(!row||!absenceDue(missing,candidate.id,clock(),HOST_ABSENCE_GRACE_MS)||!safeToClose(row,fresh,clock())){missing.delete(candidate.id);continue;}
    const {data,error}=await admin.from('live_rooms')
      .update({status:'ended',ended_at:new Date(clock()).toISOString()})
      .eq('id',row.id).eq('room_name',row.room_name).eq('host_id',row.host_id)
      .eq('status','active').is('ended_at',null).eq('created_at',row.created_at).select('id');
    if(error)throw error;
    if(data?.length===1){log.log('[LivePresence] Closed disconnected LIVE:',row.room_name);observed.delete(row.id);}
    missing.delete(row.id);snapshot=null;
   }finally{closingActors.delete(candidate.host_id);}
  }
 }
 async function discovery(){
  const state=await refresh();
  return [...state.visible.values()].map(r=>({roomId:r.id,roomName:r.room_name,hostId:r.host_id}));
 }
 // CLIVE04: origin and transport are distinct. This does not mutate presence.
 async function resolveGiftTransport(originRoomName,hostId){
  function lookup(state){
   const origins=[...state.visible.values()].filter(r=>r.room_name===originRoomName&&r.host_id===hostId);
   if(origins.length!==1)return null;
   const candidates=state.transports.get(origins[0].id);
   if(candidates?.size!==1)return null;
   const name=[...candidates][0];
   return ROOM.test(name)?name:null;
  }
  const cached=lookup(await refresh());
  return cached??lookup(await refresh(true));
 }
 return {discovery,reconcile,notePublisherToken,isClosing,resolveGiftTransport,exportCheckpoint};
}
module.exports={createLivePresence,buildPresence};
