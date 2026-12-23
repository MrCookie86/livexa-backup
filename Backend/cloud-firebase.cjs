'use strict';
// Cloud only: FCM HTTP v1 using service-account OAuth and Web Crypto.
// No ADC, filesystem credentials, public auth endpoint or database side effects.
const PROJECT='livexa';
const TOKEN_URL='https://oauth2.googleapis.com/token';
const SCOPE='https://www.googleapis.com/auth/firebase.messaging';
const SEND_URL='https://fcm.googleapis.com/v1/projects/'+PROJECT+'/messages:send';
const err=code=>Object.assign(new Error(code),{code});
const b64=value=>Buffer.from(value).toString('base64url');
const encodeJson=value=>b64(JSON.stringify(value));
const authError=()=>err('messaging/server-unavailable');
function parseCredential(raw){
  let c;
  try{c=JSON.parse(raw);}catch{throw authError();}
  if(!c||c.type!=='service_account'||c.project_id!==PROJECT||
     typeof c.client_email!=='string'||! /^[A-Za-z0-9_.-]+@livexa\.iam\.gserviceaccount\.com$/.test(c.client_email)||
     typeof c.private_key!=='string'||c.private_key.length>10000||
     !/^-----BEGIN PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END PRIVATE KEY-----\s*$/.test(c.private_key)||
     (c.token_uri!==undefined&&c.token_uri!==TOKEN_URL)||
     (c.private_key_id!==undefined&&!/^[A-Za-z0-9_-]{1,128}$/.test(c.private_key_id)))throw authError();
  return c;
}
async function assertion(c,now,cryptoImpl){
  const iat=Math.floor(now/1000);
  const header={alg:'RS256',typ:'JWT'};
  if(c.private_key_id)header.kid=c.private_key_id;
  const input=encodeJson(header)+'.'+encodeJson({iss:c.client_email,scope:SCOPE,aud:TOKEN_URL,iat,exp:iat+3600});
  const pem=c.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
  const key=await cryptoImpl.subtle.importKey('pkcs8',Buffer.from(pem,'base64'),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const sig=await cryptoImpl.subtle.sign('RSASSA-PKCS1-v1_5',key,Buffer.from(input));
  return input+'.'+b64(sig);
}
// Only resolved access tokens are cached. No request-owned promise crosses invocations.
function createTokenCache(){return {raw:null,token:null,expires:0};}
const sharedCache=createTokenCache();
let configured=null;
function configureCloudFirebase(env){
  configured=env.LIVEXA_FIREBASE_READY==='true'&&env.LIVEXA_PUSH_VERIFICATION_ENABLED==='true'?env.LIVEXA_FIREBASE_SERVICE_ACCOUNT:null;
}
function classify(status,body){
  const details=Array.isArray(body?.error?.details)?body.error.details:[];
  const code=details.find(d=>d?.['@type']==='type.googleapis.com/google.firebase.fcm.v1.FcmError')?.errorCode;
  if(status===404&&code==='UNREGISTERED')return err('messaging/registration-token-not-registered');
  if(status===403&&code==='SENDER_ID_MISMATCH')return err('messaging/mismatched-credential');
  // A generic INVALID_ARGUMENT must never invalidate the device token.
  if(status===400)return err('messaging/invalid-argument');
  if(status===429)return err('messaging/message-rate-exceeded');
  // OAuth/transport failures remain retryable in the existing delivery engine.
  return authError();
}
const invalid=()=>err('messaging/invalid-argument');
function wireMessage(input){
  if(!input||typeof input.token!=='string'||input.token.length<20||input.token.length>4096||/\s/.test(input.token))throw invalid();
  const result={token:input.token};
  if(input.data!==undefined){
    if(!input.data||typeof input.data!=='object'||Array.isArray(input.data)||Object.values(input.data).some(v=>typeof v!=='string'))throw invalid();
    result.data=input.data;
  }
  if(input.notification){
    const {title,body}=input.notification;
    if(typeof title!=='string'||typeof body!=='string')throw invalid();
    result.notification={title,body};
  }
  if(input.android){
    const {priority,ttl,notification}=input.android;
    if(!['normal','high'].includes(priority)||!Number.isSafeInteger(ttl)||ttl<0||ttl>2419200000)throw invalid();
    result.android={priority,ttl:(ttl/1000).toFixed(3)+'s'};
    if(notification){
      const {channelId,sound,tag,visibility,imageUrl}=notification;
      if(typeof channelId!=='string'||typeof sound!=='string'||typeof tag!=='string'||visibility!=='private')throw invalid();
      result.android.notification={channel_id:channelId,sound,tag,visibility:'PRIVATE'};
      if(imageUrl!==undefined){
        if(typeof imageUrl!=='string'||!imageUrl.startsWith('https://'))throw invalid();
        result.android.notification.image=imageUrl;
      }
    }
  }
  return result;
}
function createCloudMessaging(raw,{fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto,clock=Date.now,cache=sharedCache}={}){
  const c=parseCredential(raw);
  async function request(url,options){
    try{
      const response=await fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});
      let data=null;try{data=await response.json();}catch{}
      return {ok:response.ok,status:response.status,data};
    }catch{throw authError();}
  }
  async function getAccessToken(){
    const now=clock();
    if(cache.raw===raw&&cache.token&&cache.expires>now+60000)return cache.token;
    let jwt;
    try{jwt=await assertion(c,now,cryptoImpl);}catch{throw authError();}
    const {ok,data}=await request(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt})});
    if(!ok||typeof data?.access_token!=='string'||!/^[A-Za-z0-9._~+\/-]+=*$/.test(data.access_token)||
       data.access_token.length>8192||String(data.token_type).toLowerCase()!=='bearer'||
       !Number.isFinite(data.expires_in)||data.expires_in<=0)throw authError();
    cache.raw=raw;cache.token=data.access_token;cache.expires=now+Math.min(data.expires_in,3600)*1000;
    return data.access_token;
  }
  async function send(input){
    const message=wireMessage(input);
    const token=await getAccessToken();
    const {ok,status,data}=await request(SEND_URL,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({message})});
    if(!ok){
      if(status===401&&cache.raw===raw&&cache.token===token){cache.token=null;cache.expires=0;}
      throw classify(status,data);
    }
    if(typeof data?.name!=='string'||!data.name.startsWith('projects/'+PROJECT+'/messages/'))throw authError();
    return data.name;
  }
  return {getAccessToken,send};
}
function createConfiguredMessaging(){return createCloudMessaging(configured);}
module.exports={createCloudMessaging,createConfiguredMessaging,configureCloudFirebase,createTokenCache};
