import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import {GLOVE_ICON} from './LivexaPKGlove';

// LIVEXA_PU03_BACKPACK_V1 - inventory only; no mutation or gift payment.
type Item = { id: string; creator_id: string; powerup_type: string; expiresAt: number };
type Snapshot = { uid: string; creatorId: string; originRoomName: string; items: Item[]; names: Record<string, string> };
type Group = { key: string; creator: string; type: string; count: number; nextExpiry: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
type Icon = React.ComponentProps<typeof Ionicons>['name'];
function presentation(type: string): { label: string; icon: Icon } {
  switch (type.toLowerCase().replace(/[- ]/g, '_')) {
    case 'glove': case 'boost_glove': case 'boosting_glove': return { label: 'Boosting Glove', icon: 'hand-left-outline' };
    case 'mist': case 'magic_mist': return { label: 'Magic Mist', icon: 'cloud-outline' };
    case 'timer': case 'time': case 'time_maker': case 'timemaker': return { label: 'Time Maker', icon: 'time-outline' };
    case 'hammer': case 'magic_hammer': case 'stun_hammer': return { label: 'Hammer', icon: 'hammer-outline' };
    default: return { label: type.replace(/[_-]/g, ' '), icon: 'gift-outline' };
  }
}
function parseItems(data: unknown): Item[] {
  if (!Array.isArray(data)) throw new Error('Invalid inventory response');
  const seen = new Set<string>();
  return data.map(row => {
    if (!row || !isId(row.id) || !isId(row.creator_id) || seen.has(row.id) ||
        typeof row.powerup_type !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(row.powerup_type) ||
        typeof row.expires_at !== 'string' || !Number.isFinite(Date.parse(row.expires_at))) {
      throw new Error('Invalid inventory item');
    }
    seen.add(row.id);
    return { id: row.id, creator_id: row.creator_id, powerup_type: row.powerup_type, expiresAt: Date.parse(row.expires_at) };
  });
}
function groups(items: Item[], now: number, creatorId: string | null): Group[] {
  const result = new Map<string, Group>();
  for (const item of items) {
    if (item.powerup_type === "stun-hammer" || !creatorId || item.creator_id !== creatorId || item.expiresAt <= now) continue;
    const key = item.creator_id + ':' + item.powerup_type;
    const old = result.get(key);
    if (old) {
      old.count++;
      old.nextExpiry = Math.min(old.nextExpiry, item.expiresAt);
    } else {
      result.set(key, { key, creator: item.creator_id, type: item.powerup_type, count: 1, nextExpiry: item.expiresAt });
    }
  }
  return [...result.values()].sort((a,b) =>
    a.nextExpiry - b.nextExpiry || a.key.localeCompare(b.key));
}
function remaining(expiry: number, now: number) {
  const seconds = Math.max(0, Math.ceil((expiry - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? days + 'd ' + hours + 'h' : hours ? hours + 'h ' + minutes + 'm' :
    minutes ? minutes + 'm ' + (seconds % 60) + 's' : seconds + 's';
}

export type BackpackPKContext = { creatorId: string; endsAt: number; hostId: string; opponentId: string };
export default function LivexaPKBackpack({creatorId,originRoomName,pk,onActivate,onRecover,onMistActivate,onTimeActivate,timeBusy=false,mistBusy=false,gloveBusy=false,gloveActive=false}:{
  creatorId: string; originRoomName: string; pk?:BackpackPKContext|null;onActivate?:(id:string,uid:string)=>Promise<void>;
  onTimeActivate?:(id:string,uid:string)=>Promise<void>;timeBusy?:boolean;
  onMistActivate?:(id:string,uid:string)=>Promise<void>;mistBusy?:boolean;
  onRecover?:(uid:string)=>Promise<string>;gloveBusy?:boolean;gloveActive?:boolean;
}) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let disposed = false;
    let generation = 0;
    let busy: number | null = null;
    let needsRefresh = true;
    let foreground = AppState.currentState === 'active';
    const invalidate = () => {
      generation++;
      busy = null;
      needsRefresh = true;
      if (!disposed) { setSnap(null); setFailed(false); }
    };
    const refresh = async () => {
      if (disposed || !foreground || busy !== null || !isId(creatorId) || !originRoomName) return;
      const stamp = generation;
      const current = () => !disposed && foreground && stamp === generation;
      busy = stamp;
      needsRefresh = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const load = async (): Promise<Snapshot> => {
          const auth = await supabase.auth.getUser();
          if (!current() || auth.error || !auth.data.user || auth.data.user.is_anonymous) throw new Error('Sign in required');
          const uid = auth.data.user.id;
          const response = await supabase.rpc('livexa_power03_backpack', {p_creator:creatorId,p_origin:originRoomName});
          if (!current() || response.error) throw new Error('Backpack unavailable');
          const items = parseItems(response.data).filter(item => item.creator_id === creatorId);
          const names: Record<string, string> = {};
          const ids = [...new Set(items.map(item => item.creator_id))];
          // Normal profile RLS only; inaccessible profiles stay unidentified.
          for (let i = 0; i < ids.length; i += 100) {
            if (!current()) throw new Error('Backpack closed');
            const p = await supabase.from('profiles').select('id, username, display_name').in('id', ids.slice(i, i + 100));
            if (!p.error) for (const row of p.data ?? []) {
              if (isId(row.id) && ids.includes(row.id)) {
                const label = row.username?.trim() ? '@' + row.username.trim() : row.display_name?.trim();
                if (label) names[row.id] = label;
              }
            }
          }
          if (!current()) throw new Error('Backpack closed');
          const check = await supabase.auth.getUser();
          if (check.error || check.data.user?.id !== uid) throw new Error('Account changed');
          return { uid, creatorId, originRoomName, items, names };
        };
        const value = await Promise.race([load(), new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Backpack timeout')), 12000);
        })]);
        if (current()) { setNow(Date.now()); setSnap(value); setFailed(false); }
      } catch {
        if (current()) { generation++; busy = null; setSnap(null); setFailed(true); }
      } finally {
        if (timer) clearTimeout(timer);
        if (busy === stamp) busy = null;
      }
    };
    invalidate();
    // Do not await Supabase calls inside auth callbacks.
    const authSub = supabase.auth.onAuthStateChange(() => { invalidate(); });
    const appSub = AppState.addEventListener('change', state => {
      foreground = state === 'active';
      invalidate();
      if (foreground) { setNow(Date.now()); void refresh(); }
    });
    void refresh();
    const poll = setInterval(() => { void refresh(); }, 10000);
    const tick = setInterval(() => { if (foreground) setNow(Date.now()); if (foreground && busy === null && !disposed && needsRefresh) { needsRefresh = false; void refresh(); } }, 1000);
    return () => { disposed = true; generation++; clearInterval(poll); clearInterval(tick); appSub.remove(); authSub.data.subscription.unsubscribe(); };
  }, [retry, creatorId, originRoomName]);

  const scoped = snap?.creatorId === creatorId && snap?.originRoomName === originRoomName ? snap : null;
  const matchingCreator = scoped && pk && pk.creatorId === creatorId && scoped.uid !== pk.hostId && scoped.uid !== pk.opponentId &&
    Number.isFinite(pk.endsAt) && now < pk.endsAt ? pk.creatorId : null;
  const cards = groups(scoped?.items ?? [], now, creatorId);
  const count = cards.reduce((sum, g) => sum + g.count, 0);
  return (
    <View style={s.container}>
      <View style={s.header}>
        <View style={s.headText}>
          <Text style={s.title}>Power Pack{scoped ? '  (' + count + ')' : ''}</Text>
          <Text style={s.caption}>Rewards for this LIVE creator.</Text>
        </View>
        <Pressable style={s.refresh} onPress={() => { setSnap(null); setFailed(false); setRetry(n => n + 1); }} accessibilityRole="button" accessibilityLabel="Refresh Backpack">
          <Ionicons name="refresh" size={18} color="#83E9AD" />
        </Pressable>
      </View>
      {!scoped ? (
        <View style={s.empty}>
          {failed ? <Text style={s.emptyTitle}>Backpack unavailable. Tap refresh.</Text> : <ActivityIndicator color="#70E49F" />}
        </View>
      ) : (
        <FlatList data={cards} keyExtractor={item => item.key} numColumns={4}
          style={s.list} columnWrapperStyle={s.row} contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<View style={s.empty}><Ionicons name="briefcase-outline" size={32} color="#71847A" /><Text style={s.emptyTitle}>No power-ups for this creator</Text><Text style={s.caption}>Earned rewards for this creator appear here.</Text></View>}
          renderItem={({item}) => {
            const visual = presentation(item.type);
            const match = item.creator === matchingCreator;
            const glove = item.type==='boosting-glove';
            const mist = item.type==='magic-mist';
            const time = item.type==='time-maker';
            const eligible=scoped.items.filter(v=>v.creator_id===item.creator&&v.powerup_type===item.type&&v.expiresAt>now).sort((a,b)=>a.expiresAt-b.expiresAt)[0];
            const knownCreator = scoped.names[item.creator] ?? 'This creator';
            return (
              <View style={[s.card, !match && s.locked]} accessibilityLabel={visual.label + ', ' + knownCreator + ', quantity ' + item.count + ', next expiry ' + remaining(item.nextExpiry, now) + ', ' + (match ? 'Available in this PK' : 'Available for this creator in PK')}>
                <View style={[s.symbol, !match && s.symbolLocked]}>{glove?<Image source={GLOVE_ICON} style={{width:38,height:38,opacity:match?1:0.55}}/>:<Ionicons name={visual.icon} size={26} color={match ? '#F5D58A' : '#829087'} />}</View>
                <View style={s.quantity}><Text style={s.qtyText}>x{item.count}</Text></View>
                <Text style={s.name} numberOfLines={2}>{visual.label}</Text>
                <Text style={s.creator} numberOfLines={1}>{knownCreator}</Text>
                <Text style={s.expiry} numberOfLines={1}>{remaining(item.nextExpiry, now)} left</Text>
                <Text style={[s.status, match && s.matched]} numberOfLines={2}>{match ? (glove || mist&&onMistActivate || time&&onTimeActivate ? 'Ready' : 'Not enabled') : 'Use in PK'}</Text>
                {time&&match&&eligible&&onTimeActivate&&<Pressable accessibilityRole="button" disabled={timeBusy} style={{padding:5,borderRadius:7,backgroundColor:'#276A46',marginTop:4}} onPress={()=>{void onTimeActivate(eligible.id,scoped.uid).catch(e=>Alert.alert('Time-Maker',e?.message||'Activation unavailable')).finally(()=>setRetry(n=>n+1));}}><Text style={{color:'#F5D58A',fontSize:9,fontWeight:'800'}}>{timeBusy?'Wait':'Activate +10s'}</Text></Pressable>}
                {mist&&match&&eligible&&onMistActivate&&<Pressable accessibilityRole="button" disabled={mistBusy} style={{padding:5,borderRadius:7,backgroundColor:'#276A46',marginTop:4}} onPress={()=>{void onMistActivate(eligible.id,scoped.uid).catch(e=>Alert.alert('Magic Mist',e?.message||'Activation unavailable')).finally(()=>setRetry(n=>n+1));}}><Text style={{color:'#F5D58A',fontSize:9,fontWeight:'800'}}>{mistBusy?'Wait':'Activate'}</Text></Pressable>}
                {glove&&match&&eligible&&onActivate&&<Pressable accessibilityRole="button" disabled={gloveBusy||gloveActive} style={{padding:5,borderRadius:7,backgroundColor:gloveBusy||gloveActive?'#303A32':'#276A46',marginTop:4}} onPress={()=>{void onActivate(eligible.id,scoped.uid).catch(e=>Alert.alert('Boosting Glove',e?.message||'Activation unavailable')).finally(()=>setRetry(n=>n+1));}}><Text style={{color:'#F5D58A',fontSize:9,fontWeight:'800'}}>{gloveBusy?'Wait':gloveActive?'Active':'Activate'}</Text></Pressable>}
              </View>
            );
          }}
        />
      )}
      {scoped&&onRecover&&<Pressable accessibilityRole="button" onPress={()=>{void onRecover(scoped.uid).then(v=>Alert.alert('Boost receipt',v)).catch(e=>Alert.alert('Boost receipt',e?.message||'Unavailable'));}}><Text style={{color:'#83E9AD',fontSize:10,padding:5}}>Check pending boost receipt</Text></Pressable>}
      <Text style={s.note}>Expiry shows the next item to expire. Boosting Glove, Magic Mist and Time-Maker.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container:{flex:1,minHeight:0}, header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},
  headText:{flex:1},title:{fontSize:13,fontWeight:'800',color:'#E9F7EF'},caption:{color:'#9AAFA3',fontSize:10,marginTop:3},
  refresh:{width:34,height:34,borderRadius:17,backgroundColor:'#192A22',justifyContent:'center',alignItems:'center'},
  list:{flex:1},row:{gap:5},content:{paddingBottom:8},card:{width:'23.5%',minHeight:108,borderRadius:10,padding:4,marginBottom:5,alignItems:'center',backgroundColor:'#15271D',borderWidth:1,borderColor:'#8E7846'},
  locked:{backgroundColor:'#171C1A',borderColor:'#303B35'},symbol:{height:40,width:40,borderRadius:12,backgroundColor:'#254A33',alignItems:'center',justifyContent:'center',marginTop:4},
  symbolLocked:{backgroundColor:'#232C27'},quantity:{position:'absolute',right:3,top:3,backgroundColor:'#263A2D',paddingHorizontal:4,borderRadius:6},qtyText:{color:'#F5D58A',fontSize:9,fontWeight:'800'},
  name:{color:'#F0F5F1',fontSize:10,fontWeight:'800',textAlign:'center',marginTop:3},creator:{color:'#B1BEB5',fontSize:9,maxWidth:'100%',marginTop:3},expiry:{color:'#DBBF7C',fontSize:9,fontWeight:'700',marginTop:3},
  status:{color:'#9AA49E',fontSize:8,textAlign:'center',marginTop:3},matched:{color:'#83E9AD'},empty:{alignItems:'center',justifyContent:'center',padding:14,minHeight:76},emptyTitle:{color:'#DDE9E1',fontSize:12,fontWeight:'700',marginTop:5},note:{color:'#9AAFA3',fontSize:9,paddingVertical:5}
});
