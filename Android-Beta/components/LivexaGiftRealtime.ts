import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../supabaseClient';
import type { RealGiftPaymentRequest } from './RealGiftPaymentEngine';

export const giftRealtimeEnabled = process.env.EXPO_PUBLIC_LIVEXA_GIFT_WS === 'true';
const base = (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '');
const PREFIX = 'livexa:gift-rt:v1:';
type Mode = 'solo' | 'multiGuest';
type Journal = { owner: string; mode: Mode; request: RealGiftPaymentRequest };
type Receipt = { transaction_id: string; charged_total_coins: number; remaining_coin_balance: number; lifetime_spent_gift_coins: number };
type Reply = { id: string; status: string; result?: Receipt; published?: boolean };
type Pending = { record: Journal; resolve: (r: Reply) => void; timer: ReturnType<typeof setTimeout> };
const active = new Set<string>();
const pending = new Map<string, Pending>();
let socket: WebSocket | null = null;
let socketScope = '';
let opening: Promise<WebSocket> | null = null;
let queued: Journal[] = [];
let flushTimer: ReturnType<typeof setTimeout> | undefined;
const recoveryTasks = new Map<string, Promise<void>>();
const checkedOwners = new Set<string>();
const blockedOwners = new Set<string>();
const recoveryCounts = new Map<string, number>();
const keyOf = (r: Journal) => PREFIX + r.owner + ':' + r.request.idempotencyKey;
const unknown = (id: string): Reply => ({id,status:'unknown'});
function settle(id: string, reply: Reply) {
  const p = pending.get(id); if (!p) return;
  pending.delete(id); clearTimeout(p.timer); p.resolve(reply);
}
export function closeGiftRealtime() {
  const old = socket; socket = null; opening = null; socketScope = '';
  if (flushTimer) clearTimeout(flushTimer); flushTimer = undefined; queued = [];
  for (const id of pending.keys()) settle(id, unknown(id));
  try { old?.close(); } catch {}
}

async function connect(room: string, owner: string, token: string): Promise<WebSocket> {
  if (!/^https:\/\//.test(base) || !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(room)) throw Error('Gift connection unavailable. No payment started.');
  const scope = room + '|' + owner + '|' + token;
  if (socketScope === scope && socket?.readyState === 1) return socket;
  if (socketScope === scope && opening) return opening;
  closeGiftRealtime(); socketScope = scope;
  const NativeSocket = WebSocket as unknown as new(url: string, protocols: string[], options: {headers: Record<string,string>}) => WebSocket;
  const ws = new NativeSocket(base.replace(/^https:/,'wss:') + '/api/gifts/socket?room=' + encodeURIComponent(room), [], {headers:{Authorization:'Bearer '+token}});
  socket = ws;
  opening = new Promise<WebSocket>((resolve,reject) => {
    const timer = setTimeout(() => {if(socket===ws)closeGiftRealtime();reject(Error('Gift connection timed out. No payment started.'));}, 5000);
    ws.addEventListener('open', () => {clearTimeout(timer); if(socket===ws){opening=null;resolve(ws);}else reject(Error('LIVE changed.'));});
    const lost = () => {clearTimeout(timer); if(socket===ws)closeGiftRealtime(); reject(Error('Gift connection unavailable.'));};
    ws.addEventListener('close',lost); ws.addEventListener('error',lost);
    ws.addEventListener('message',event => {
      if(socket!==ws)return;
      try { const reply = JSON.parse(String(event.data)) as Reply; if(typeof reply.id==='string')settle(reply.id,reply); } catch {}
    });
  });
  return opening;
}
async function readReceipt(r: Journal): Promise<Reply> {
  const {data:auth,error:authError}=await supabase.auth.getSession();
  if(authError||auth.session?.user.id!==r.owner) return unknown(r.request.idempotencyKey);
  const p=r.request;
  const {data,error}=await supabase.rpc('livexa_gift_rt_recover_v1',{
    p_room:p.roomId,p_id:p.idempotencyKey,p_recipient:p.recipientId,p_gift:p.giftId,p_quantity:p.quantity
  });
  if(error||data?.id!==p.idempotencyKey)return unknown(p.idempotencyKey);
  return data as Reply;
}
function validReceipt(r: Reply): r is Reply & {result: Receipt} {
  return r.status==='confirmed' && typeof r.result?.transaction_id==='string'
   && Number.isSafeInteger(Number(r.result.charged_total_coins)) && Number(r.result.charged_total_coins)>0
   && Number.isSafeInteger(Number(r.result.remaining_coin_balance)) && Number(r.result.remaining_coin_balance)>=0
   && Number.isSafeInteger(Number(r.result.lifetime_spent_gift_coins)) && Number(r.result.lifetime_spent_gift_coins)>=0;
}
async function finishJournal(r: Journal, receipt: Reply) {
  if(['cancelled','rejected','reversed'].includes(receipt.status)){await AsyncStorage.removeItem(keyOf(r));return;}
  if(!validReceipt(receipt))return;
  if(receipt.published){await AsyncStorage.removeItem(keyOf(r));return;}
  const {data}=await supabase.auth.getSession();
  if(data.session?.user.id!==r.owner)return;
  // Existing server verifies the original transaction and claims publication exactly once.
  const abort=new AbortController();const deadline=setTimeout(()=>abort.abort(),5000);
  try {
  const response=await fetch(base+'/api/gifts/publish-verified',{
    signal:abort.signal, method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},
    body:JSON.stringify({transactionId:receipt.result.transaction_id,roomName:r.request.roomId,roomMode:r.mode})
  });
  if(response.ok){const body=await response.json();if(body?.published===true&&body.transactionId===receipt.result.transaction_id)await AsyncStorage.removeItem(keyOf(r));}
  // 409 may mean in-flight (not published); retain until verified by receipt RPC.
  } finally {clearTimeout(deadline);}
}
function recoverStored(owner: string): Promise<void> {
  const existing=recoveryTasks.get(owner);if(existing)return existing;
  const task=(async()=>{
    let unresolved=false;
    try{
      const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(PREFIX+owner+':'));
      recoveryCounts.set(owner,keys.length);
      for(const k of keys.slice(0,64)){
        if(active.has(k))continue;
        active.add(k);
        try {
          const raw=await AsyncStorage.getItem(k);if(!raw)continue;
          const r=JSON.parse(raw) as Journal;if(r.owner!==owner||keyOf(r)!==k){unresolved=true;continue;}
          const result=await readReceipt(r);
          if(!validReceipt(result)&&!['cancelled','rejected','reversed'].includes(result.status))unresolved=true;
          else await finishJournal(r,result).catch(()=>{});
        }catch{unresolved=true;}finally{active.delete(k);}
      }
      recoveryCounts.set(owner,(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(PREFIX+owner+':')).length);
      if(unresolved)blockedOwners.add(owner);else blockedOwners.delete(owner);
      checkedOwners.add(owner);
    }catch{blockedOwners.add(owner);}
  })().finally(()=>{recoveryTasks.delete(owner);});
  recoveryTasks.set(owner,task);return task;
}

const journalTimers = new Map<string, ReturnType<typeof setTimeout>>();
const journalAttempts = new Map<string, number>();
const journalLastCheck = new Map<string, number>();

function scheduleJournalRecovery(owner: string) {
  if(journalTimers.has(owner))return;
  const attempt=journalAttempts.get(owner)??0;
  if(attempt>=4)return;
  const timer=setTimeout(async()=>{
    journalTimers.delete(owner);
    journalAttempts.set(owner,attempt+1);
    try{
      const {data,error}=await supabase.auth.getSession();
      if(error||data.session?.user.id!==owner)return;
      journalLastCheck.set(owner,Date.now());
      await recoverStored(owner);
      if((recoveryCounts.get(owner)??0)>0)
        scheduleJournalRecovery(owner);
      else journalAttempts.delete(owner);
    }catch{
      scheduleJournalRecovery(owner);
    }
  },20000*Math.pow(2,attempt));
  journalTimers.set(owner,timer);
}
export async function warmGiftRealtime(room: string, owner: string) {
  if(!giftRealtimeEnabled)return;
  const {data}=await supabase.auth.getSession();
  if(data.session?.user.id!==owner)return;
  if(!journalTimers.has(owner) &&
     Date.now()-(journalLastCheck.get(owner)??0)>=300000){
    journalLastCheck.set(owner,Date.now());
    journalAttempts.delete(owner);
    void recoverStored(owner).then(()=>{
      if((recoveryCounts.get(owner)??0)>0)
        scheduleJournalRecovery(owner);
    }).catch(()=>scheduleJournalRecovery(owner));
  }
  await connect(room,owner,data.session.access_token);
}

function flush(ws: WebSocket){
  flushTimer=undefined;const items=queued;queued=[];
  if(!items.length)return;
  if(socket!==ws||ws.readyState!==1){for(const r of items)settle(r.request.idempotencyKey,unknown(r.request.idempotencyKey));return;}
  try{ws.send(JSON.stringify({type:'batch',items:items.map(({request:p})=>({id:p.idempotencyKey,recipientId:p.recipientId,giftId:p.giftId,quantity:p.quantity}))}));}
  catch{for(const r of items)settle(r.request.idempotencyKey,unknown(r.request.idempotencyKey));}
}

export async function payGiftRealtime(request: RealGiftPaymentRequest, owner: string, mode: Mode, beforeDebit?: (id:string)=>void): Promise<Receipt> {
  if(!request.roomId)throw Error('Gift room required.');
  const {data,error}=await supabase.auth.getSession();
  if(error||data.session?.user.id!==owner)throw Error('Gift account changed. No payment started.');
  if(!checkedOwners.has(owner)||blockedOwners.has(owner))await recoverStored(owner);
  const storedKeys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(PREFIX+owner+':'));
  recoveryCounts.set(owner,storedKeys.length);
  const storedSet=new Set(storedKeys);
  const reserved=Array.from(active).filter(k=>k.startsWith(PREFIX+owner+':')&&!storedSet.has(k)).length;
  if(blockedOwners.has(owner)||storedKeys.length+reserved>=64||active.size>=8)throw Error('Gift recovery queue busy. Please wait.');
  const r:Journal={owner,mode,request:{...request}},key=keyOf(r);
  if(active.has(key))throw Error('Gift request already pending.');
  active.add(key);
  let admitted=false;
  let publishing=false;
  let terminalResolved=false;
  try {
    const ws=await connect(request.roomId,owner,data.session.access_token);
    // Durable local journal BEFORE admitting any send.
    await AsyncStorage.setItem(key,JSON.stringify(r));
    const auth=await supabase.auth.getSession();
    if(auth.data.session?.user.id!==owner||auth.data.session.access_token!==data.session.access_token||socket!==ws||ws.readyState!==1)throw Error('Gift connection changed. No payment started.');
    beforeDebit?.(owner); // final immutable LIVE route guard
    admitted=true;
    let reply=await new Promise<Reply>(resolve=>{
      const id=request.idempotencyKey;
      const timer=setTimeout(()=>settle(id,unknown(id)),8000);
      pending.set(id,{record:r,resolve,timer});queued.push(r);
      if(queued.length>=8){if(flushTimer)clearTimeout(flushTimer);flush(ws);}
      else if(!flushTimer)flushTimer=setTimeout(()=>flush(ws),70);
    });
    if(!validReceipt(reply)&&!['rejected','cancelled','reversed'].includes(reply.status)){
      // No debit retry. Server resolves/cancels under the same advisory lock as payment.
      reply=await readReceipt(r);
    }
    if(validReceipt(reply)){
      // Preserve journal until publication is confirmed; no animation before ACK.
      publishing=true;
      void finishJournal(r,reply).catch(()=>{}).finally(async()=>{
        active.delete(key);
        try{
          if(await AsyncStorage.getItem(key))scheduleJournalRecovery(owner);
        }catch{scheduleJournalRecovery(owner);}
      });
      return reply.result;
    }
    if(['rejected','cancelled','reversed'].includes(reply.status)){
      await finishJournal(r,reply);
      terminalResolved=true;
      throw Error(reply.status==='reversed'?'Gift was reversed.':'Gift not charged or payment rejected.');
    }
    blockedOwners.add(owner);
    scheduleJournalRecovery(owner);
    throw Error('Gift payment status pending. Do not resend to retry. Recovery will check the original request.');
  }catch(e){
    if(!admitted)await AsyncStorage.removeItem(key).catch(()=>{});
    else if(!terminalResolved) {
      // A known confirmed receipt can retain a publication journal; errors must not
      // admit a fresh request until the previous debit has been resolved.
      blockedOwners.add(owner);
      scheduleJournalRecovery(owner);
    }
    throw e;
  }finally{if(!publishing)active.delete(key);}
}
