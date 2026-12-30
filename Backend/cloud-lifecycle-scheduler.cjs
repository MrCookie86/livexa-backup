'use strict';
const KINDS=Object.freeze(['live','reward','push']);
const KEY='livexa-lifecycle-kind-v1';
const IDLE_KEY='livexa-lifecycle-idle-v1';
const enabled=(env,kind)=>KINDS.includes(kind)&&env.LIVEXA_CLOUD_READY==='true'&&env.LIVEXA_LIFECYCLE_READY==='true'&&
  (kind!=='push'||(env.LIVEXA_PUSH_WORKER_ENABLED==='true'&&env.LIVEXA_FIREBASE_READY==='true'));
const delay=(kind,busy)=>busy?10000:kind==='live'?30000:kind==='reward'?60000:20000;
function createScheduler({storage,env,run,clock=Date.now,log=console}){
  let tail=Promise.resolve();
  const serialize=fn=>{const p=tail.then(fn);tail=p.then(()=>{},()=>{});return p;};
  return {
    ensure(kind){return serialize(async()=>{
      if(!KINDS.includes(kind))throw Error('Invalid lifecycle job');
      if(!enabled(env,kind))return false;
      const saved=await storage.get(KEY);
      if(saved!==undefined&&saved!==kind)throw Error('Lifecycle object kind mismatch');
      if(saved===undefined)await storage.put(KEY,kind);
      if(await storage.getAlarm()===null)await storage.setAlarm(clock()+1000);
      return true;
    });},
    alarm(){return serialize(async()=>{
      const kind=await storage.get(KEY);
      if(!enabled(env,kind))return;
      const saved=await storage.get(IDLE_KEY);
      const previous=saved?.kind===kind&&Number.isInteger(saved.count)&&saved.count>=0&&saved.count<=3?saved.count:0;
      let next,count=0;
      try{
        const result=await run(kind);
        next=delay(kind,result?.busy===true);
        const idle=result?.busy===false&&result?.idle===true;
        count=idle?Math.min(3,previous+1):0;
        if(count>=3)next=kind==='live'?45000:kind==='reward'?75000:30000;
        log.log('[BW07-P7] Lifecycle cadence',kind,JSON.stringify({busy:result?.busy===true,idle,count,next}));
      }catch{
        log.warn('[CW04-D4] Lifecycle job failed:',kind);
        next=60000;
      }
      if(count!==previous||saved?.kind!==kind)await storage.put(IDLE_KEY,{kind,count});
      // Storage failures throw for native retry;
      // cron repairs missing alarms after retry exhaustion. DB jobs retain leases.
      if(enabled(env,kind))await storage.setAlarm(clock()+next);
    });}
  };
}
module.exports={KINDS,enabled,delay,createScheduler};
