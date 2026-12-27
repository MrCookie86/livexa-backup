'use strict';
// Cloud-only startup checks. Never print credential values.
const names=['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SERVICE_ROLE_KEY','LIVEKIT_WS_URL','LIVEKIT_API_KEY','LIVEKIT_API_SECRET'];
for(const name of names){
 if(!process.env[name]?.trim())throw new Error('Missing cloud setting: '+name);
}
function endpoint(name,protocol,suffix){
 let url;
 try{url=new URL(process.env[name]);}catch{throw new Error('Invalid cloud endpoint: '+name);}
 if(url.protocol!==protocol||!url.hostname.endsWith(suffix)||url.hostname===suffix.slice(1)||url.username||url.password||url.search||url.hash||url.port||url.pathname!=='/')throw new Error('Use the hosted beta project endpoint for '+name);
}
endpoint('SUPABASE_URL','https:','.supabase.co');
endpoint('LIVEKIT_WS_URL','wss:','.livekit.cloud');
if(process.env.SUPABASE_SERVICE_ROLE_KEY===process.env.SUPABASE_PUBLISHABLE_KEY)throw new Error('Supabase server key must differ from public key');
const port=Number(process.env.PORT||8788);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
require('../server.cjs');
