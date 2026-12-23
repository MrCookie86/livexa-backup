// LIVEXA_LIVE_AUDIENCE_V1 -- read-only, session-bound viewer ranking.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROOM = /^live-social-[a-zA-Z0-9-]{3,110}$/;
const throttle = new Map();
const mediaCache = new Map();
async function participantSnapshot(service,room) {
  const now=Date.now(), cached=mediaCache.get(room);
  if(cached && now-cached.at<1500)return cached.promise;
  if(mediaCache.size>=512)mediaCache.delete(mediaCache.keys().next().value);
  const promise=Promise.resolve().then(()=>service.listParticipants(room));
  mediaCache.set(room,{at:now,promise});
  try{return await promise;}catch(e){if(mediaCache.get(room)?.promise===promise)mediaCache.delete(room);throw e;}
}
function createLiveAudienceHandler({supabaseAdmin, livekitRoomService, verifyUser, verifyBinding, resolveAccount, isPreview}) {
  const fail = (res, send, status, error) => send(res, status, {error});
  return async (req,res,send) => {
    try {
      const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
      if (!bearer) return fail(res,send,401,'Authentication required');
      const {data:auth,error:authError} = await verifyUser(bearer[1]);
      const actor = auth?.user?.id;
      if (authError || !UUID.test(actor || '') || auth.user.is_anonymous) return fail(res,send,401,'Invalid session');
      const sessionId = JSON.parse(Buffer.from(bearer[1].split('.')[1],'base64url').toString('utf8')).session_id;
      if (!UUID.test(sessionId || '')) return fail(res,send,401,'Invalid session binding');
      const now = Date.now();
      if(now-(throttle.get(actor)||0)<1000)return fail(res,send,429,'Please retry shortly');
      if(throttle.size>=10000) {
        for(const [key,at] of throttle)if(now-at>60000)throttle.delete(key);
        if(throttle.size>=10000)throttle.delete(throttle.keys().next().value);
      }
      throttle.set(actor,now);
      const url = new URL(req.url,'http://localhost');
      const stream = url.searchParams.get('stream');
      const origin = url.searchParams.get('origin');
      if (!ROOM.test(stream || '') || !(ROOM.test(origin || '') || UUID.test(origin || ''))) return fail(res,send,400,'Invalid LIVE room');
      const roomQuery = supabaseAdmin.from('live_rooms').select('id,room_name,host_id,mode,status').eq('status','active');
      const {data:target,error:targetError} = await roomQuery.eq(UUID.test(origin)?'id':'room_name',origin).maybeSingle();
      if (targetError) throw targetError;
      if (!target) return fail(res,send,404,'Active LIVE unavailable');
      const {data:physical,error:physicalError} = await supabaseAdmin.from('live_rooms').select('id,room_name,host_id,status').eq('room_name',stream).eq('status','active').maybeSingle();
      if (physicalError) throw physicalError;
      if (!physical) return fail(res,send,404,'Streaming room unavailable');
      const participants = await participantSnapshot(livekitRoomService,stream);
      const verified = [];
      for (const p of participants) {
        if (isPreview(p.identity)) continue;
        const id = resolveAccount(p.identity);
        if (!UUID.test(id || '')) continue;
        let binding, meta;
        try { binding = verifyBinding(id,stream,p.metadata); meta = JSON.parse(p.metadata || '{}'); } catch { continue; }
        if (!UUID.test(binding || '') || typeof p.permission?.canPublish !== 'boolean') continue;
        verified.push({id,binding,meta,publishing:p.permission.canPublish,canPublishData:p.permission.canPublishData===true});
      }
      const self = verified.find(p=>p.id===actor && p.binding===sessionId);
      if (!self) return fail(res,send,403,'Connected LIVE session required');
      const originMatches = p => p.meta.lsOriginRoomName === target.room_name && p.meta.lsOriginHostId === target.host_id;
      const unscoped = p => !p.meta.lsOriginRoomName && !p.meta.lsOriginHostId;
      const targetHostConnected = verified.some(p=>p.id===target.host_id && p.publishing);
      if (!targetHostConnected) return fail(res,send,409,'Creator not connected');
      // A viewer may read only their verified origin; broadcaster may read own active LIVE.
      const own = actor===target.host_id && self.publishing;
      if (!own && !originMatches(self) && !(stream===target.room_name && unscoped(self))) return fail(res,send,403,'LIVE origin mismatch');
      // AUDIO_GUEST_AUDIENCE_V2
      const approvedGuestIds = new Set();

      if (target.mode === 'multiGuest' && stream === target.room_name) {

        const {data:seats,error:seatError} =
          await supabaseAdmin.from('live_audio_guest_seats')
            .select('guest_user_id')
            .eq('room_id',target.id);

        if (seatError) throw seatError;

        const {data:invites,error:inviteError} =
          await supabaseAdmin.from('live_invites')
            .select('invitee_id')
            .eq('room_name',target.room_name)
            .eq('inviter_id',target.host_id)
            .eq('invite_type','multi_guest')
            .eq('status','accepted');

        if (inviteError) throw inviteError;

        const invited = new Set(
          (invites||[]).map(i=>i.invitee_id)
        );

        for (const seat of seats||[]) {
          if (invited.has(seat.guest_user_id)) {
            approvedGuestIds.add(seat.guest_user_id);
          }
        }
      }

      const isAudioGuest = p =>
        p.publishing &&
        !p.canPublishData &&
        approvedGuestIds.has(p.id) &&
        p.id!==target.host_id;

      const publishers = [
        ...new Set(
          verified.filter(
            p=>p.publishing && !isAudioGuest(p)
          ).map(p=>p.id)
        )
      ];
      const {data:hostRooms,error:hostError} = await supabaseAdmin.from('live_rooms').select('host_id').eq('status','active').in('host_id',publishers.length?publishers:[target.host_id]);
      if (hostError) throw hostError;
      const excluded = [...new Set([target.host_id,physical.host_id,...(hostRooms||[]).map(r=>r.host_id)])];
      const paired = excluded.some(id=>id!==target.host_id);
      if(paired && !own && !originMatches(self))return fail(res,send,403,'Paired LIVE origin required');
      if(paired && verified.some(p=>!p.publishing && !excluded.includes(p.id) && unscoped(p)))return fail(res,send,409,'Paired audience attribution pending');
      // Ambiguous legacy participants in a paired room are not assigned to either audience.
      const viewerIds = [...new Set(verified.filter(p=>(!p.publishing || isAudioGuest(p)) && !excluded.includes(p.id) &&
        (originMatches(p) || (!paired && stream===target.room_name && unscoped(p)))).map(p=>p.id))];
      const {data,error} = await supabaseAdmin.rpc('livexa_live_audience_snapshot_v1',{
        p_room_id:target.id,p_viewer_ids:viewerIds,p_excluded_ids:excluded
      });
      if (error) throw error;
      return send(res,200,data);
    } catch (error) {
      console.error('[LIVEXA Audience]',error?.message);
      return fail(res,send,503,'LIVE audience unavailable');
    }
  };
}
module.exports={createLiveAudienceHandler};
