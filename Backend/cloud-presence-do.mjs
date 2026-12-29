import {DurableObject} from 'cloudflare:workers';
import {createClient} from '@supabase/supabase-js';
import {RoomServiceClient} from 'livekit-server-sdk';
import presence from './livexa-live-presence.cjs';
import coordinator from './cloud-presence-coordinator.cjs';
import binding from './cloud-presence-binding.cjs';
export class LivexaPresence extends DurableObject {
  #coordinator;
  constructor(ctx,env){
    super(ctx,env);
    const url=new URL(env.SUPABASE_URL);
    const lk=new URL(env.LIVEKIT_WS_URL);
    if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co')||
       lk.protocol!=='wss:'||!lk.hostname.endsWith('.livekit.cloud')||
       !env.SUPABASE_SERVICE_ROLE_KEY||!env.LIVEKIT_API_KEY||!env.LIVEKIT_API_SECRET)
      throw Error('Hosted beta configuration unavailable');
    const admin=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
    });
    const roomService=new RoomServiceClient(env.LIVEKIT_WS_URL.replace(/^wss:/,'https:'),env.LIVEKIT_API_KEY,env.LIVEKIT_API_SECRET);
    const signed=binding.createSessionBinding(env.LIVEKIT_API_SECRET);
    this.#coordinator=coordinator.createCoordinator({storage:ctx.storage,makeEngine:checkpoint=>presence.createLivePresence({
      admin,roomService,resolveBinding:signed.livexaResolveParticipantSession,isPreview:binding.livexaIsPreviewIdentity,checkpoint
    })});
  }
  discovery(){return this.#coordinator.discovery();}
  resolveGiftTransport(room,host){return this.#coordinator.resolveGiftTransport(room,host);}
  reservePublisher(actor){return this.#coordinator.reservePublisher(actor);}
  reconcile(observation=null){return this.#coordinator.reconcile(observation);}
}
