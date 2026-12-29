export {LivexaGiftRealtime} from './cloud-gift-rt-do.mjs';
import {httpServerHandler} from 'cloudflare:node';
import presenceClient from './cloud-presence-client.cjs';
export {LivexaPresence} from './cloud-presence-do.mjs';
export {LivexaLifecycle} from './cloud-lifecycle-do.mjs';
import scheduler from './cloud-lifecycle-scheduler.cjs';
import firebase from './cloud-firebase.cjs';

let started;
export default {
  async fetch(request,env,ctx){
    // Deliberate fail-closed gate for this incomplete integration checkpoint.
    // Beta DB, runtime security tests and Firebase auth still pending.
    if(env.LIVEXA_CLOUD_READY!=='true'||env.LIVEXA_LIFECYCLE_READY!=='true')
      return Response.json({status:'not-ready',checkpoint:'CW04-D5'}, {status:503,headers:{'Cache-Control':'no-store'}});
    if(new URL(request.url).pathname==='/api/gifts/socket'){
      const room=new URL(request.url).searchParams.get('room')||'';
      if(env.LIVEXA_GIFT_WS_READY!=='true'||!env.GIFT_REALTIME) return new Response('Not ready',{status:503});
      if(!/^live-social-[a-zA-Z0-9-]{3,110}$/.test(room)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Denied',{status:400});
      return env.GIFT_REALTIME.get(env.GIFT_REALTIME.idFromName(room)).fetch(request);
    }
    return startHttp(request,env,ctx);
  },
  async scheduled(event,env,ctx){
    // A minute-level watchdog starts/restarts missing private alarms only.
    // No public bootstrap endpoint; no work while readiness gates are unset.
    const results=await Promise.allSettled(scheduler.KINDS.filter(kind=>scheduler.enabled(env,kind)).map(kind=>
      env.LIVE_LIFECYCLE.get(env.LIVE_LIFECYCLE.idFromName('livexa-beta-'+kind+'-v1')).ensure(kind)));
    if(results.some(r=>r.status==='rejected'))throw Error('Lifecycle alarm bootstrap incomplete');
  }
};
// Both readiness flags remain unset through this integration checkpoint.
async function startHttp(request,env,ctx){
  presenceClient.configurePresenceBinding(env.LIVE_PRESENCE);
  firebase.configureCloudFirebase(env);
  process.env.LIVEXA_CLOUDFLARE_RUNTIME='true';
  process.env.PORT='8788';
  started??=import('./server.cjs').then(()=>httpServerHandler({port:8788}));
  const handler=await started;
  return handler.fetch(request,env,ctx);
}
