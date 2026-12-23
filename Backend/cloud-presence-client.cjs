'use strict';
let namespace;
function configurePresenceBinding(binding){
 if(!binding||typeof binding.idFromName!=='function')throw Error('LIVE presence binding unavailable');
 namespace=binding;
}
function createPresenceClient(){
 function stub(){
   if(!namespace)throw Error('LIVE presence binding unavailable');
   return namespace.get(namespace.idFromName('livexa-beta-presence-v1'));
 }
 return {
   discovery:()=>stub().discovery(),
   resolveGiftTransport:(room,host)=>stub().resolveGiftTransport(room,host),
   reconcile:()=>stub().reconcile(),
   reservePublisher:actor=>stub().reservePublisher(actor)
 };
}
module.exports={configurePresenceBinding,createPresenceClient};
