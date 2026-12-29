'use strict';
// CLIVE01: viewer origin is the selected creator, never inferred from transport.
const ROOM = /^live-social-[a-zA-Z0-9-]{3,110}$/;
const {TemporaryLiveRouteError}=require('./livexa-live-recovery-policy.cjs');
function requireFact(value, message) { if (!value) throw new Error(message); }
async function one(query) {
  const {data,error}=await query.maybeSingle();
  if(error) throw error;
  return data;
}
async function resolveStrictViewerRoute({admin,userClient,roomService,resolveRoute,resolveBinding,isPreview,actorId,origin,streamHint}) {
  requireFact(origin && origin.host_id !== actorId && ROOM.test(origin.room_name), 'Invalid viewer origin');
  requireFact(streamHint === undefined || ROOM.test(streamHint), 'Invalid stream hint');
  const active = async (name) => one(admin.from('live_rooms')
    .select('id,room_name,host_id,status,ended_at').eq('room_name',name).eq('status','active').is('ended_at',null));
  const original=await active(origin.room_name);
  requireFact(original && original.id===origin.id && original.host_id===origin.host_id, 'Origin unavailable');
  const route=await resolveRoute(admin,original.room_name);
  requireFact(route.originRoomName===original.room_name && route.originHostId===original.host_id,'Origin mismatch');
  let stream=await active(route.streamRoomName);
  requireFact(stream,'Stream unavailable');
  if(route.matchId) {
    // An old active room belonging to the same creator is not a valid PK origin.
    const match=await one(admin.from('pk_matches')
      .select('id,room_id,opponent_live_room_id,host_id,opponent_id,started_at,status')
      .eq('id',route.matchId).eq('status','active'));
    const started=Date.parse(match?.started_at);
    const now=Date.now();
    requireFact(match && Number.isFinite(started) && now>=started && now<started+240000 &&
      match.room_id===stream.id && match.host_id===stream.host_id &&
      ((original.host_id===match.host_id && original.id===match.room_id) ||
        (original.host_id===match.opponent_id && original.id===match.opponent_live_room_id)),
      'PK origin room not bound to match');
  } else {
    // Resolve co-host origin on the server before the client has polled state.
    // Exact newest active origin must predate the accepted invite.
    const {data:origins,error:originError}=await admin.from('live_rooms')
      .select('id,room_name,host_id,created_at').eq('host_id',original.host_id)
      .eq('status','active').is('ended_at',null).order('created_at',{ascending:false}).limit(2);
    if(originError) throw originError;
    if(origins?.[0]?.id===original.id && origins?.[1]?.created_at!==origins[0].created_at) {
      const {data:invites,error}=await admin.from('live_invites')
        .select('id,room_name,inviter_id,responded_at')
        .eq('invitee_id',original.host_id).eq('invite_type','cohost')
        .eq('status','accepted').is('cohost_ended_at',null).limit(20);
      if(error) throw error;
      const candidates=[];
      for(const inv of invites??[]) {
        const created=Date.parse(origins[0].created_at), accepted=Date.parse(inv.responded_at);
        if(!Number.isFinite(created)||!Number.isFinite(accepted)||created>accepted) continue;
        const shared=await active(inv.room_name);
        if(!shared || shared.host_id!==inv.inviter_id || shared.host_id===original.host_id) continue;
        // Only use a transport where BOTH participants have active publishing permission.
        let ps;
        try { ps=await roomService.listParticipants(shared.room_name); }
        catch(e) {
          if(/not found|does not exist/i.test(String(e?.message??''))) continue;
          throw e;
        }
        const ids=new Set();
        for(const p of ps) {
          if(p.permission?.canPublish!==true || p.permission?.hidden===true || isPreview(p.identity) ||
            (p.state!==2 && p.state!=='ACTIVE')) continue;
          const binding=resolveBinding(shared.room_name,p);
          if(binding) ids.add(binding.userId);
        }
        if(ids.has(original.host_id)&&ids.has(shared.host_id)) candidates.push(shared);
      }
      requireFact(candidates.length<=1,'Ambiguous Co-host transport');
      if(candidates.length===1) stream=candidates[0];
    }
    // Caller hints are advisory only. The final publisher and privacy checks below
    // remain mandatory even on the independently selected transport.
  }
  requireFact(stream.host_id!==actorId,'Own LIVE viewer join prohibited');
  const creatorIds=[...new Set([original.host_id,stream.host_id])];
  // Check every creator's privacy before reporting transient media absence.
  for(const creator of creatorIds) {
    const {data:allowed,error}=await userClient.rpc('livexa_can_view_account_content',{p_owner_id:creator});
    requireFact(!error && allowed===true,'LIVE privacy denied');
  }
  let participants;
  try{participants=await roomService.listParticipants(stream.room_name);}
  catch{throw new TemporaryLiveRouteError();}
  if(!Array.isArray(participants))throw new TemporaryLiveRouteError();
  let missing=false;
  for(const creator of creatorIds) {
    let verified=false, denied=false;
    for(const p of participants) {
      if(p.permission?.canPublish!==true || p.permission?.hidden===true || isPreview(p.identity) || (p.state!==2 && p.state!=='ACTIVE')) continue;
      const binding=resolveBinding(stream.room_name,p);
      if(binding?.userId!==creator) continue;
      const {data:valid,error:sessionError}=await admin.rpc('livexa_live_session_policy_allowed',{
        p_user_id:creator,p_session_id:binding.sessionId
      });
      if(sessionError||typeof valid!=='boolean')throw new TemporaryLiveRouteError();
      if(valid===true) { verified=true; break; }
      denied=true;
    }
    if(!verified&&denied)throw new Error('LIVE creator session denied');
    if(!verified)missing=true;
  }
  // No token is issued until every creator has verified ACTIVE publishing presence.
  if(missing)throw new TemporaryLiveRouteError();
  return {originRoomName:original.room_name,originHostId:original.host_id,streamRoomName:stream.room_name,matchId:route.matchId??null};
}
module.exports={resolveStrictViewerRoute};
