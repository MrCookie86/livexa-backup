'use strict';
// Exact D3 enforcement functions, bound to alarm-local clients. Node server unchanged.
const {resolveLiveAccountId,matchesLiveAccount:matchAccount}=require('./livexa-live-identity.cjs');
const {createSessionBinding,livexaIsPreviewIdentity}=require('./cloud-presence-binding.cjs');
function createLiveJob({admin:supabaseAdmin,roomService:livekitRoomService,secret,presence}){
const {livexaResolveParticipantSession}=createSessionBinding(secret);
const matchesLiveAccount=(identity,id)=>!livexaIsPreviewIdentity(identity)&&matchAccount(identity,id);
const livexaLiveSessionStopped=false;
async function livexaEnforceJoinedSession(roomName, participant) {
  if (
    !roomName?.startsWith('live-social-') ||
    !participant?.identity ||
    !participant?.sid
  ) {
    return;
  }

  const identity = participant.identity;

  const binding = livexaResolveParticipantSession(
    roomName,
    participant
  );

  if (binding) {
    const { data: active, error } =
      await supabaseAdmin.rpc(
        'livexa_live_session_policy_allowed',
        {
          p_user_id: binding.userId,
          p_session_id: binding.sessionId
        }
      );

    if (error || typeof active !== 'boolean') {
      throw new Error('LIVE session verification unavailable');
    }

    if (active === true) return;
  }

  // LIVEXA_STRICT_MEDIA_IDENTITY_ACTIVATION_V1
  // Legacy and unsigned identities are no longer authorized.

  let current;

  try {
    current = await livekitRoomService.getParticipant(
      roomName,
      identity
    );
  } catch (error) {
    if (/not found|does not exist|not connected/i.test(
      String(error?.message || '')
    )) {
      return;
    }

    throw error;
  }

  if (!current || current.sid !== participant.sid) {
    return;
  }

  const currentBinding = livexaResolveParticipantSession(
    roomName,
    current
  );

  if (currentBinding) {
    const { data: active, error } =
      await supabaseAdmin.rpc(
        'livexa_live_session_policy_allowed',
        {
          p_user_id: currentBinding.userId,
          p_session_id: currentBinding.sessionId
        }
      );

    if (error || typeof active !== 'boolean') {
      throw new Error('LIVE session revalidation unavailable');
    }

    if (active === true) return;
  }

  await livekitRoomService.removeParticipant(
    roomName,
    identity
  );

  console.log('[LiveSessionGuard] Unauthorized media session removed');
}

async function livexaVerifyRoomSessions(roomName, participants) {
    const candidates = [];

    for (const participant of participants) {
        const userId = resolveLiveAccountId(
            participant?.identity
        );

        if (!participant?.identity || !participant?.sid) continue;

        if (!userId) {
            try {
                await livexaEnforceJoinedSession(
                    roomName,
                    participant
                );
            } catch {
                console.warn(
                    '[LiveSessionMonitor] Invalid identity removal failed'
                );
            }

            continue;
        }

        const sessionId = livexaResolveParticipantSession(
            roomName,
            participant
        )?.sessionId;

        if (!sessionId) {
            try {
                await livexaEnforceJoinedSession(
                    roomName,
                    participant
                );
            } catch {
                console.warn(
                    '[LiveSessionMonitor] Invalid binding enforcement failed'
                );
            }

            continue;
        }

        candidates.push({
            participant,
            user_id: userId,
            session_id: sessionId
        });
    }

    for (let offset = 0; offset < candidates.length; offset += 500) {
        if (livexaLiveSessionStopped) return;

        const batch = candidates.slice(offset, offset + 500);

        const { data, error } = await supabaseAdmin.rpc(
            'livexa_verify_live_sessions',
            {
                p_sessions: batch.map(item => ({
                    user_id: item.user_id,
                    session_id: item.session_id
                }))
            }
        );

        if (error || !Array.isArray(data)) {
            throw new Error('Batch LIVE verification unavailable');
        }

        const results = new Map(
            data.map(item => [
                `${item.user_id}:${item.session_id}`,
                item.is_active
            ])
        );

        for (const item of batch) {
            if (livexaLiveSessionStopped) return;

            const key = `${item.user_id}:${item.session_id}`;

            // LIVEXA_MONITOR_EXPLICIT_ALLOW_V1
            if (results.get(key) === true) continue;

            try {
                await livexaEnforceJoinedSession(
                    roomName,
                    item.participant
                );
            } catch {
                console.warn(
                    '[LiveSessionMonitor] Revocation enforcement failed'
                );
            }
        }
    }
}

async function livexaEnforceSinglePublisher(roomName, joined) {
  if (
    !roomName?.startsWith('live-social-') ||
    !joined?.identity
  ) {
    return;
  }

  const accountId = resolveLiveAccountId(joined.identity);

  if (!accountId) return;

  const participants =
    await livekitRoomService.listParticipants(roomName);

  const publishers = [];

  for (const participant of participants) {
    if (
      participant.permission?.canPublish !== true ||
      !matchesLiveAccount(participant.identity, accountId)
    ) {
      continue;
    }

    const binding = livexaResolveParticipantSession(
      roomName,
      participant
    );

    if (!binding) continue;

    const { data: active, error } =
      await supabaseAdmin.rpc(
        'livexa_push_session_is_active',
        {
          p_user_id: binding.userId,
          p_session_id: binding.sessionId
        }
      );

    if (error) {
      throw new Error('Publisher session verification unavailable');
    }

    if (active === true) {
      publishers.push(participant);
    }
  }

  if (publishers.length < 2) return;

  // Deterministic winner for simultaneous join events.
  publishers.sort((a, b) => {
    const first = Number(a.joinedAt || 0);
    const second = Number(b.joinedAt || 0);

    if (first !== second) return first - second;

    return a.identity < b.identity
      ? -1
      : a.identity > b.identity ? 1 : 0;
  });

  const winner = publishers[0];

  for (const participant of publishers.slice(1)) {
    let current;
    let retained;

    try {
      current = await livekitRoomService.getParticipant(
        roomName,
        participant.identity
      );

      retained = await livekitRoomService.getParticipant(
        roomName,
        winner.identity
      );
    } catch (error) {
      if (/not found|does not exist|not connected/i.test(
        String(error?.message || '')
      )) {
        continue;
      }

      throw error;
    }

    if (
      !current ||
      current.sid !== participant.sid ||
      current.permission?.canPublish !== true ||
      !retained ||
      retained.sid !== winner.sid ||
      retained.permission?.canPublish !== true
    ) {
      continue;
    }

    try {
      await livekitRoomService.removeParticipant(
        roomName,
        current.identity
      );

      console.log('[LivePublisherGuard] Duplicate publisher removed');
    } catch (error) {
      if (!/not found|does not exist|not connected/i.test(
        String(error?.message || '')
      )) {
        throw error;
      }
    }
  }
}

async function livexaReconcileRoomPublishers(roomName, snapshot) {
  if (livexaLiveSessionStopped) return;

  const participants =
    snapshot ?? await livekitRoomService.listParticipants(roomName);

  const groups = new Map();

  for (const participant of participants) {
    if (participant.permission?.canPublish !== true) {
      continue;
    }

    const binding = livexaResolveParticipantSession(
      roomName,
      participant
    );

    if (!binding) continue;

    const group = groups.get(binding.userId) || [];

    group.push(participant);
    groups.set(binding.userId, group);
  }

  for (const group of groups.values()) {
    if (livexaLiveSessionStopped) return;

    if (group.length < 2) continue;

    await livexaEnforceSinglePublisher(
      roomName,
      group[0]
    );
  }
}
// Same full-room verification and publisher reconciliation as D3 Node monitor.
// Reconcile even when no rooms exist (required for ghost cleanup).
return async function runLive(){
  const observedAt=Date.now();
  let rooms;
  try{
    rooms=await livekitRoomService.listRooms();
    if(!Array.isArray(rooms))throw Error('Invalid LiveKit room list');
  }catch(error){
    await presence.reconcile({invalid:true});
    throw error;
  }
  const active=rooms.filter(room=>room.name?.startsWith('live-social-'));
  let failed=false;
  for(const room of active){
    try{
      const snapshot = await livekitRoomService.listParticipants(room.name);
      await livexaVerifyRoomSessions(room.name,snapshot);
      await livexaReconcileRoomPublishers(room.name,snapshot);
    }catch{failed=true;console.warn('[CW04-D4] LIVE room verification failed');}
  }
  if(failed){
    await presence.reconcile({invalid:true});
    throw Error('LIVE verification incomplete');
  }
  const result=await presence.reconcile(rooms.length===0 ? {empty:true,observedAt} : null);
  return {busy:active.length>0,idle:rooms.length===0&&result?.idle===true};
};
}
function createRewardJob(admin){
 return async function runReward(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const {data,error}=await admin.rpc('livexa_process_reward_jobs_v2',{p_limit:10}).abortSignal(controller.signal);
   if(error)throw error;
   const row=Array.isArray(data)?data[0]:data;
   if(!row||typeof row!=='object')throw Error('Invalid reward result');
   const busy=['settled_jobs','failed_jobs','delivered_notifications','failed_notifications'].some(k=>Number(row[k])>0);
   const idle=['settled_jobs','failed_jobs','delivered_notifications','failed_notifications'].every(k=>row[k]===0||row[k]==='0');
   return {busy,idle};
  }finally{clearTimeout(timer);}
 };
}
module.exports={createLiveJob,createRewardJob};
