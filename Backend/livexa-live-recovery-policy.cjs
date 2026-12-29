'use strict';
// NET06: Longer cleanup grace than NET05's 120s client retry budget.
// This affects absence cleanup only; no entitlement, discovery, PK or gift grant.
const HOST_ABSENCE_GRACE_MS=180000;
const GUEST_ABSENCE_GRACE_MS=180000;
const MAX_OBSERVATION_GAP_MS=75000;
const MIN_SAMPLE_SPACING_MS=5000;
const TOKEN_RESERVATION_GRACE_MS=60000;
function observeAbsence(map,key,now,graceMs){
 if(!Number.isFinite(now)){map.delete(key);return false;}
 const previous=map.get(key);
 if(!previous || !Number.isFinite(previous.last) || now<previous.last ||
    now-previous.last>MAX_OBSERVATION_GAP_MS){
  map.set(key,{since:now,last:now,count:1});return false;
 }
 // Concurrent reads/poll bursts cannot manufacture independent observations.
 if(now-previous.last<MIN_SAMPLE_SPACING_MS)return false;
 const next={since:previous.since,last:now,count:previous.count+1};
 map.set(key,next);
 return next.count>=3 && now-next.since>=graceMs;
}
function absenceDue(map,key,now,graceMs){
 const value=map.get(key);
 return !!value && Number.isFinite(now) && now>=value.last &&
  now-value.last<=MAX_OBSERVATION_GAP_MS && value.count>=3 && now-value.since>=graceMs;
}
function pruneAbsence(map,now){
 for(const [k,value] of map)if(!Number.isFinite(value?.last)||now<value.last||now-value.last>MAX_OBSERVATION_GAP_MS)map.delete(k);
}
function clearRoomAbsence(map,roomId){
 for(const key of map.keys())if(key.startsWith(roomId+':'))map.delete(key);
}
class TemporaryLiveRouteError extends Error {
 constructor(){super('LIVE creator temporarily unavailable');this.name='TemporaryLiveRouteError';}
}
module.exports={HOST_ABSENCE_GRACE_MS,GUEST_ABSENCE_GRACE_MS,MAX_OBSERVATION_GAP_MS,MIN_SAMPLE_SPACING_MS,
 TOKEN_RESERVATION_GRACE_MS,observeAbsence,absenceDue,pruneAbsence,clearRoomAbsence,TemporaryLiveRouteError};
