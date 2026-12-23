'use strict';
// ULR01: a match belongs to an exact pair of LIVE session rows, not a user ID.
function isTimedPKMatch(match, now) {
  const start = Date.parse(match.started_at);
  return Number.isFinite(start) && now >= start && now < start + 240000;
}
function isBoundPKMatch(match, byId, now) {
  if (!isTimedPKMatch(match, now)) return false;
  const primary = byId.get(match.room_id);
  const opponent = byId.get(match.opponent_live_room_id);
  return !!primary && !!opponent && primary.id !== opponent.id &&
    primary.host_id === match.host_id && opponent.host_id === match.opponent_id &&
    primary.status === 'active' && opponent.status === 'active' &&
    primary.ended_at == null && opponent.ended_at == null;
}

async function resolvePKViewerRoute(admin, originRoomName) {
  const {data: origin, error: originError} = await admin.from('live_rooms')
    .select('id,room_name,host_id,status,ended_at').eq('room_name',originRoomName)
    .eq('status','active').is('ended_at',null).maybeSingle();
  if (originError) throw originError;
  if (!origin) throw new Error('Original LIVE room is not active');
  const {data: matches,error} = await admin.from('pk_matches')
    .select('id,room_id,opponent_live_room_id,host_id,opponent_id,started_at')
    .eq('status','active')
    .or('room_id.eq.'+origin.id+',opponent_live_room_id.eq.'+origin.id)
    .limit(21);
  if (error) throw error;
  if ((matches??[]).length >= 21) throw new Error('PK origin capacity exceeded');
  const now=Date.now();
  const current=(matches??[]).filter(m=>isTimedPKMatch(m,now));
  const ids=[...new Set(current.flatMap(m=>[m.room_id,m.opponent_live_room_id]).filter(Boolean))];
  const byId=new Map();
  if(ids.length) {
    const {data:rows,error:roomError}=await admin.from('live_rooms')
      .select('id,room_name,host_id,status,ended_at').in('id',ids)
      .eq('status','active').is('ended_at',null);
    if(roomError) throw roomError;
    for(const row of rows??[]) byId.set(row.id,row);
  }
  if (current.some(m=>m.room_id===origin.id && !m.opponent_live_room_id))
    throw new Error('PK origin room not bound to match');
  const valid=current.filter(m=>isBoundPKMatch(m,byId,now) &&
    ((m.room_id===origin.id && m.host_id===origin.host_id) ||
     (m.opponent_live_room_id===origin.id && m.opponent_id===origin.host_id)));
  if(valid.length>1) throw new Error('Ambiguous exact PK origin');
  const match=valid[0];
  // Never substitute a previous room for the selected origin.
  return {originRoomName:origin.room_name,originHostId:origin.host_id,
    streamRoomName:match?byId.get(match.room_id).room_name:origin.room_name,
    matchId:match?.id??null};
}
module.exports={resolvePKViewerRoute,isTimedPKMatch,isBoundPKMatch};
