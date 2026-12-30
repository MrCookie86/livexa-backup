'use strict';
// One coordinator per beta project. No live fetch promises cross object boundaries.
// Only durable facts are saved; locks, media cache and missing evidence are refreshed.
const KEY='livexa-presence-v1';
function validCheckpoint(s) {
  const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
  return s&&s.version===1&&Number.isFinite(s.createdAt)&&s.createdAt>0&&
    Array.isArray(s.observed)&&s.observed.every(uuid)&&
    Array.isArray(s.recentToken)&&s.recentToken.every(x=>Array.isArray(x)&&x.length===2&&uuid(x[0])&&Number.isFinite(x[1])&&x[1]>0)&&
    Array.isArray(s.missing);
}
function createCoordinator({storage,makeEngine,clock=Date.now}){
  let engine=null,lastSaved=null,tail=Promise.resolve();
  async function load(){
    if(engine)return;
    let state=await storage.get(KEY);
    if(state===undefined){
      state={version:1,createdAt:clock(),observed:[],missing:[],recentToken:[]};
      await storage.put(KEY,state);
    }
    if(!validCheckpoint(state))throw Error('Invalid durable presence checkpoint');
    lastSaved=JSON.stringify(state);
    engine=makeEngine(state);
  }
  async function save(){
    const state=engine.exportCheckpoint();
    if(!validCheckpoint(state))throw Error('Invalid presence export');
    const next=JSON.stringify(state);
    if(next!==lastSaved){await storage.put(KEY,state);lastSaved=next;}
  }
  function run(fn){
    const task=tail.then(async()=>{
      await load();
      let value;
      try{value=await fn(engine);}
      catch(error){
        // Existing scan failures clear missing samples. Save that fact, too.
        try{await save();}catch{engine=null;lastSaved=null;}
        throw error;
      }
      try{await save();}catch(error){engine=null;lastSaved=null;throw error;}
      return value;
    });
    tail=task.then(()=>{},()=>{});
    return task;
  }
  return {
    discovery:()=>run(e=>e.discovery()),
    resolveGiftTransport:(room,host)=>run(e=>e.resolveGiftTransport(room,host)),
    reconcile:(observation=null)=>run(async e=>{return (await e.reconcile(observation))??{idle:false};}),
    reservePublisher:actor=>run(e=>{
      if(typeof actor!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actor)))throw Error('Invalid publisher');
      if(e.isClosing(actor))return false;
      e.notePublisherToken(actor);
      return true;
    })
  };
}
module.exports={createCoordinator};
