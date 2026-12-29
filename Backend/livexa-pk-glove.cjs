'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROOM=/^live-social-[a-zA-Z0-9-]{3,110}$/;
const GIFT=/^[a-zA-Z0-9_-]{1,128}$/;
const paths=new Set(['/api/pk/glove/activate','/api/pk/glove/state','/api/pk/glove/send','/api/pk/glove/receipt','/api/pk/glove/host-display','/api/pk/mist/activate','/api/pk/mist/state','/api/pk/mist/host-display','/api/pk/time/activate']);
const active=p=>p && (p.state===2 || p.state==='ACTIVE');
function fault(status,message){return Object.assign(new Error(message),{status});}
async function body(req){
  let n=0;const chunks=[];
  for await(const chunk of req){
    const b=Buffer.from(chunk);n+=b.length;
    if(n>2048)throw fault(413,'Request too large');
    chunks.push(b);
  }
  let v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fault(400,'Invalid JSON');}
  if(!v||typeof v!=='object'||Array.isArray(v))throw fault(400,'Invalid request');
  return v;
}
function createGloveHandler(deps){
  const {admin,roomService,verifyUser,resolveBinding,isPreview,resolveRoute,userClient}=deps;
  for(const fn of [verifyUser,resolveBinding,isPreview,resolveRoute,userClient])if(typeof fn!=='function')throw Error('PU05 dependencies missing');
  async function rpc(client,name,args){
    const r=await client.rpc(name,args);
    if(r.error)throw fault(409,'Glove request rejected');
    return r.data;
  }
  async function viewer(actor,session,input){
    if(!UUID.test(input.matchId||'')||!ROOM.test(input.originRoomName||'')||!ROOM.test(input.streamRoomName||''))throw fault(400,'Invalid PK scope');
    const route=await resolveRoute(admin,input.originRoomName);
    if(!route||route.originRoomName!==input.originRoomName||route.streamRoomName!==input.streamRoomName||
      route.matchId!==input.matchId||!UUID.test(route.originHostId||''))throw fault(403,'PK route mismatch');
    const m=await admin.from('pk_matches').select('id,host_id,opponent_id,status,started_at,time_maker_seconds').eq('id',route.matchId).maybeSingle();
    if(m.error)throw fault(503,'PK verification unavailable');
    const match=m.data;const now=Date.now(),start=Date.parse(match?.started_at||'');
    if(!match||match.status!=='active'||!Number.isFinite(start)||!Number.isSafeInteger(match.time_maker_seconds)||match.time_maker_seconds<0||now<start||now>=start+240000+1000*match.time_maker_seconds||
      ![match.host_id,match.opponent_id].includes(route.originHostId)||[match.host_id,match.opponent_id].includes(actor))throw fault(403,'Active viewer required');
    const ps=await roomService.listParticipants(route.streamRoomName);
    const binding=p=>{try{return !isPreview(p.identity)&&active(p)?resolveBinding(route.streamRoomName,p):null;}catch{return null;}};
    const bound=ps.map(p=>({p,b:binding(p)}));
    for(const id of [match.host_id,match.opponent_id]){
      if(!bound.some(({p,b})=>b?.userId===id&&p.permission?.canPublish===true&&p.permission?.hidden!==true))throw fault(403,'PK publishers not connected');
    }
    const mine=bound.filter(({p,b})=>b?.userId===actor&&b.sessionId===session&&p.permission?.canPublish===false&&p.permission?.hidden===false&&(p.permission?.canUpdateMetadata===false||p.permission?.canUpdateOwnMetadata===false)&&p.permission?.canUpdateMetadata!==true&&p.permission?.canUpdateOwnMetadata!==true);
    if(mine.length!==1)throw fault(403,'Connected non-publishing viewer required');
    let meta;try{meta=JSON.parse(mine[0].p.metadata||'{}');}catch{throw fault(403,'Invalid viewer metadata');}
    if(meta.lsOriginRoomName!==route.originRoomName||meta.lsOriginHostId!==route.originHostId||meta.lsMatchId!==route.matchId)throw fault(403,'Viewer origin mismatch; rejoin LIVE');
    return {p_actor:actor,p_session:session,p_match:route.matchId,p_creator:route.originHostId,p_origin:route.originRoomName,p_stream:route.streamRoomName};
  }
  // PU07: connected publisher may read only its own side.
  async function hostDisplay(actor,session,input){
    if(!UUID.test(input.matchId||'')||!ROOM.test(input.streamRoomName||''))throw fault(400,'Invalid PK scope');
    const m=await admin.from('pk_matches').select('id,host_id,opponent_id,status,started_at,time_maker_seconds').eq('id',input.matchId).maybeSingle();
    if(m.error)throw fault(503,'PK verification unavailable');
    const match=m.data;const now=Date.now(),start=Date.parse(match?.started_at||'');
    if(!match||match.id!==input.matchId||match.status!=='active'||!Number.isFinite(start)||!Number.isSafeInteger(match.time_maker_seconds)||match.time_maker_seconds<0||now<start||now>=start+240000+1000*match.time_maker_seconds||
      ![match.host_id,match.opponent_id].includes(actor))throw fault(403,'Active PK host required');
    const ps=await roomService.listParticipants(input.streamRoomName);
    const bound=ps.map(p=>{try{return {p,b:!isPreview(p.identity)&&active(p)?resolveBinding(input.streamRoomName,p):null};}catch{return {p,b:null};}});
    const publisher=({p,b},id)=>b?.userId===id&&p.permission?.canPublish===true&&p.permission?.hidden!==true;
    for(const id of [match.host_id,match.opponent_id])if(!bound.some(v=>publisher(v,id)))throw fault(403,'PK publishers not connected');
    if(bound.filter(v=>publisher(v,actor)&&v.b.sessionId===session).length!==1)throw fault(403,'Connected host session required');
    if(input.mistStatus===true)return rpc(admin,'livexa_mist_status',{p_match:match.id,p_creator:actor});
    return rpc(admin,'livexa_pu07_display',{p_actor:actor,p_session:session,p_match:match.id,
      p_creator:actor,p_origin:null,p_stream:input.streamRoomName,p_host:true});
  }
  return async function handle(req,res,sendJSON){
    try{
      if(!paths.has(req.url)||req.method!=='POST')return sendJSON(res,405,{error:'Method not allowed'});
      const bearer=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||'');
      if(!bearer)throw fault(401,'Authentication required');
      const verified=await verifyUser(bearer[1]);
      const actor=verified.data?.user?.id;
      if(verified.error||!UUID.test(actor||'')||verified.data.user.is_anonymous)throw fault(401,'Invalid user session');
      const claims=JSON.parse(Buffer.from(bearer[1].split('.')[1],'base64url').toString('utf8'));
      const session=claims.session_id;
      if(claims.sub!==actor||!UUID.test(session||''))throw fault(401,'Invalid session');
      const x=await body(req);
      // Read-only recovery of an already committed receipt; no activation or payment.
      if(req.url.endsWith('/receipt')){
        if(!UUID.test(x.requestId||''))throw fault(400,'Invalid request ID');
        return sendJSON(res,200,await rpc(userClient(bearer[1]),'livexa_pu05_receipt',{p_request:x.requestId}));
      }
      if(req.url.endsWith('/host-display'))return sendJSON(res,200,await hostDisplay(actor,session,{...x,mistStatus:req.url==='/api/pk/mist/host-display'}));
      const args=await viewer(actor,session,x);
      if(await rpc(userClient(bearer[1]),'livexa_can_view_account_content',{p_owner_id:args.p_creator})!==true)throw fault(403,'Creator access denied');
      if(req.url==='/api/pk/mist/state')return sendJSON(res,200,await rpc(admin,'livexa_mist_status',{p_match:args.p_match,p_creator:args.p_creator}));
      if(req.url==='/api/pk/time/activate'){
        if(!UUID.test(x.inventoryId||''))throw fault(400,'Invalid Time-Maker ID');
        return sendJSON(res,200,await rpc(admin,'livexa_time03_activate',{...args,p_inventory:x.inventoryId}));
      }
      if(req.url==='/api/pk/mist/activate'){
        if(!UUID.test(x.inventoryId||''))throw fault(400,'Invalid Mist ID');
        return sendJSON(res,200,await rpc(admin,'livexa_mist_activate',{...args,p_inventory:x.inventoryId}));
      }
      if(req.url.endsWith('/state'))return sendJSON(res,200,await rpc(admin,'livexa_pu07_display',{...args,p_host:false}));
      if(req.url.endsWith('/activate')){
        if(!UUID.test(x.inventoryId||''))throw fault(400,'Invalid Glove ID');
        return sendJSON(res,200,await rpc(admin,'livexa_pu05_activate',{...args,p_inventory:x.inventoryId}));
      }
      if(!UUID.test(x.activationId||'')||!UUID.test(x.requestId||'')||typeof x.giftId!=='string'||!GIFT.test(x.giftId)||
        !Number.isInteger(x.quantity)||x.quantity<1||x.quantity>100)throw fault(400,'Invalid gift request');
      const ticket=await rpc(admin,'livexa_pu05_authorize',{...args,p_activation:x.activationId,p_request:x.requestId,p_gift:x.giftId,p_quantity:x.quantity});
      if(!UUID.test(ticket||''))throw fault(503,'Invalid authorization');
      const result=await rpc(userClient(bearer[1]),'livexa_pu05_send',{p_ticket:ticket});
      if(!result||!UUID.test(result.transaction_id||'')||typeof result.glove_hit!=='boolean')throw fault(503,'Gift confirmation unavailable; recover receipt');
      return sendJSON(res,200,result);
    }catch(e){
      const status=[400,401,403,409,413,503].includes(e.status)?e.status:503;
      return sendJSON(res,status,{error:e.status===status?e.message:'Glove verification unavailable'});
    }
  };
}
module.exports={createGloveHandler,paths};
