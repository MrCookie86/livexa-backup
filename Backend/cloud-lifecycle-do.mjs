import {DurableObject} from 'cloudflare:workers';
import {createClient} from '@supabase/supabase-js';
import {RoomServiceClient} from 'livekit-server-sdk';
import scheduler from './cloud-lifecycle-scheduler.cjs';
import jobs from './cloud-lifecycle-jobs.cjs';
import firebase from './cloud-firebase.cjs';

export class LivexaLifecycle extends DurableObject {
  #scheduler;
  constructor(ctx,env){
    super(ctx,env);
    this.#scheduler=scheduler.createScheduler({storage:ctx.storage,env,run:kind=>runJob(env,kind)});
  }
  ensure(kind){return this.#scheduler.ensure(kind);}
  alarm(){
    const allowed = scheduler.KINDS.some(kind =>
      this.env.LIVE_LIFECYCLE.idFromName(
        'livexa-beta-'+kind+'-v1'
      ).toString() === this.ctx.id.toString()
    );
    if(!allowed)return;
    return this.#scheduler.alarm();
  }
}
// Construct clients per invocation, never hold request-owned fetch state across alarms.
async function runJob(env,kind){
  if(!scheduler.enabled(env,kind))throw Error('Lifecycle job not enabled');
  const url=new URL(env.SUPABASE_URL);
  const lk=new URL(env.LIVEKIT_WS_URL);
  const valid=(u,protocol,suffix)=>u.protocol===protocol&&u.hostname.endsWith(suffix)&&!u.username&&!u.password&&!u.port&&u.pathname==='/'&&!u.search&&!u.hash;
  if(!valid(url,'https:','.supabase.co')||!valid(lk,'wss:','.livekit.cloud')||
     !env.SUPABASE_SERVICE_ROLE_KEY||!env.SUPABASE_PUBLISHABLE_KEY||
     env.SUPABASE_SERVICE_ROLE_KEY===env.SUPABASE_PUBLISHABLE_KEY||!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET)
    throw Error('Hosted beta configuration unavailable');
  const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  if(kind==='reward')return jobs.createRewardJob(admin)();
  const roomService=new RoomServiceClient(env.LIVEKIT_WS_URL.replace(/^wss:/,'https:'),env.LIVEKIT_API_KEY,env.LIVEKIT_API_SECRET);
  if(kind==='live'){
    const presence=env.LIVE_PRESENCE.get(env.LIVE_PRESENCE.idFromName('livexa-beta-presence-v1'));
    return jobs.createLiveJob({admin,roomService,secret:env.LIVEKIT_API_SECRET,presence})();
  }
  // A valid OAuth token is required before claiming any notification jobs.
  const messaging=firebase.createCloudMessaging(env.LIVEXA_FIREBASE_SERVICE_ACCOUNT);
  await messaging.getAccessToken();
  const {createPushEngine}=(await import('./push-notification-engine.cjs')).default;
  return createPushEngine(admin,roomService,{messaging}).runOnce();
}

