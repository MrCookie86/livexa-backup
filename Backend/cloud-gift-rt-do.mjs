import {DurableObject} from 'cloudflare:workers';
import {createClient} from '@supabase/supabase-js';
import {parseGiftFrame} from './cloud-gift-rt-protocol.mjs';
const roomRE=/^live-social-[a-zA-Z0-9-]{3,110}$/;
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
export class LivexaGiftRealtime extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.ctx=ctx;this.env=env;this.sockets=new Set();}
 async fetch(req){
  const room=new URL(req.url).searchParams.get('room');
  const token=/^Bearer (\S+)$/i.exec(req.headers.get('Authorization')||'')?.[1];
  if(this.env.LIVEXA_GIFT_WS_READY!=='true'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||!roomRE.test(room||'')||!token||token.length>8192)return new Response('Denied',{status:403});
  if(this.sockets.size>=256)return new Response('Busy',{status:503});
  const db=createClient(this.env.SUPABASE_URL,this.env.SUPABASE_PUBLISHABLE_KEY,{...options,global:{headers:{Authorization:'Bearer '+token}}});
  const {data,error}=await db.auth.getUser(token);
  if(error||!data?.user||data.user.is_anonymous)return new Response('Denied',{status:401});
  const uid=data.user.id;
  let exp;try{exp=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).exp*1000;}catch{return new Response('Denied',{status:401});}
  if(!Number.isFinite(exp)||exp<=Date.now())return new Response('Denied',{status:401});
  if(this.sockets.size>=256)return new Response('Busy',{status:503});
  const [client,ws]=Object.values(new WebSocketPair());ws.accept();this.sockets.add(ws);
  let outstanding=0,chain=Promise.resolve(), closed=false;
  const expiry=setTimeout(()=>ws.close(1000,'Renew session'),Math.min(exp-Date.now(),300000));
  const cleanup=()=>{closed=true;clearTimeout(expiry);this.sockets.delete(ws);};
  ws.addEventListener('close',cleanup);ws.addEventListener('error',cleanup);
  const reply=(msg)=>{if(!closed)try{ws.send(JSON.stringify(msg));}catch{}};
  ws.addEventListener('message',event=>{
   let items;try{items=parseGiftFrame(event.data,uid);}catch{ws.close(1008,'Invalid batch');return;}
   if(outstanding+items.length>8){for(const x of items)reply({id:x.id,status:'unknown'});return;}
   outstanding+=items.length;
   const work=chain.then(async()=>{
    if(closed||Date.now()>=exp){for(const x of items)reply({id:x.id,status:'unknown'});return;}
    const {data,error}=await db.rpc('livexa_gift_rt_batch_v1',{p_room:room,p_items:items});
    if(error||!Array.isArray(data))throw Error('Gift commit unavailable');
    for(const item of items){const r=data.find(x=>x.id===item.id);reply(r||{id:item.id,status:'unknown'});}
   }).catch(()=>{for(const x of items)reply({id:x.id,status:'unknown'});}).finally(()=>{outstanding-=items.length;});
   chain=work;this.ctx.waitUntil(work);
  });
  return new Response(null,{status:101,webSocket:client});
 }
}
