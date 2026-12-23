import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { supabase } from '../supabaseClient';

// LIVEXA_PU04: presentation of committed reward rows only.
type Reward = {
  reward_id: string; match_id: string; creator_id: string; gifter_id: string;
  username: string | null; display_name: string | null; avatar_url: string | null;
  powerup_type: 'boosting-glove' | 'magic-mist' | 'time-maker' | 'stun-hammer';
  earned_at: string; expires_at: string; is_my_reward: boolean;
};
type Props = {
  matchId: string; status: 'active' | 'ended'; sideId: string | null;
  hostId: string; opponentId: string; hostScore: number; opponentScore: number;
  resultReady: boolean; isHost: boolean;
};
type IconName = React.ComponentProps<typeof Ionicons>['name'];
const visuals: Record<Reward['powerup_type'], { label: string; icon: IconName; color: string }> = {
  'boosting-glove': {label:'Boosting Glove',icon:'hand-left-outline',color:'#F6CC76'},
  'magic-mist': {label:'Magic Mist',icon:'cloud-outline',color:'#B8DDFF'},
  'time-maker': {label:'Time Maker',icon:'time-outline',color:'#8EEAC6'},
  'stun-hammer': {label:'Stun Hammer',icon:'hammer-outline',color:'#D8BCFF'},
};
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function winner(p: Pick<Props,'hostId'|'opponentId'|'hostScore'|'opponentScore'>): string | null {
  if (!uuid(p.hostId) || !uuid(p.opponentId) || p.hostId === p.opponentId ||
      !Number.isFinite(p.hostScore) || !Number.isFinite(p.opponentScore) ||
      p.hostScore < 0 || p.opponentScore < 0) return null;
  return p.hostScore > p.opponentScore ? p.hostId : p.opponentScore > p.hostScore ? p.opponentId : null;
}
function checked(data: unknown, match: string, creator: string, uid: string, host: string, opponent: string): Reward[] {
  if (!Array.isArray(data) || data.length > 3) throw new Error('Invalid rewards');
  const rewards = new Set<string>(), owners = new Set<string>();
  return data.map(r => {
    if (!r || !uuid(r.reward_id) || rewards.has(r.reward_id) || r.match_id !== match ||
        r.creator_id !== creator || !uuid(r.gifter_id) || owners.has(r.gifter_id) ||
        r.gifter_id === host || r.gifter_id === opponent ||
        !Object.prototype.hasOwnProperty.call(visuals,r.powerup_type) ||
        typeof r.is_my_reward !== 'boolean' || r.is_my_reward !== (r.gifter_id === uid) ||
        typeof r.earned_at !== 'string' || !Number.isFinite(Date.parse(r.earned_at)) ||
        typeof r.expires_at !== 'string' || !Number.isFinite(Date.parse(r.expires_at)) ||
        Date.parse(r.expires_at) <= Date.now() ||
        ![r.username,r.display_name,r.avatar_url].every(v=>v===null || typeof v==='string')) throw new Error('Invalid reward row');
    rewards.add(r.reward_id); owners.add(r.gifter_id);
    return r as Reward;
  });
}
const seen = new Map<string, number>();
function alreadyShown(key: string) {
  const now = Date.now();
  for (const [k,t] of seen) if (now-t > 120000) seen.delete(k);
  return seen.has(key);
}
function nameOf(r: Reward) {
  return r.username?.trim() ? '@'+r.username.trim().replace(/^@/,'') : r.display_name?.trim() || 'Contributor';
}

export default function LivexaPKPowerupCelebration(p: Props) {
  const [rows, setRows] = useState<Reward[]>([]);
  const seenActive = useRef(false);
  const playedHere = useRef(false);
  const motion = useRef(new Animated.Value(0)).current;
  const winningId = winner(p);
  const { matchId, status, sideId, resultReady, isHost, hostId, opponentId } = p;
  useEffect(() => {
    if (status === 'active') { seenActive.current = true; setRows([]); return; }
    if (!seenActive.current || playedHere.current || status !== 'ended' || !resultReady ||
        !uuid(matchId) || !winningId || sideId !== winningId || AppState.currentState !== 'active') {
      setRows([]);
      return;
    }
    let live = true;
    let dismissed = false;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let animation: Animated.CompositeAnimation | undefined;
    const stop = () => {
      dismissed = true;
      if (revealTimer) clearTimeout(revealTimer);
      if (hideTimer) clearTimeout(hideTimer);
      if (timeout) clearTimeout(timeout);
      animation?.stop();
      if (live) setRows([]);
    };
    // Hide immediately on account changes or leaving the foreground.
    const authSub = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || event === 'USER_UPDATED') stop();
    });
    const appSub = AppState.addEventListener('change', s => { if (s !== 'active') stop(); });
    const run = async () => {
      try {
        const fetchRows = async () => {
          const auth = await supabase.auth.getUser();
          const uid = auth.data.user?.id;
          if (!live || dismissed || auth.error || !uid || auth.data.user?.is_anonymous) return null;
          // Host must be the winner; a viewing account may not be the losing host.
          if ((isHost && uid !== winningId) ||
              (!isHost && (uid === hostId || uid === opponentId) && uid !== winningId)) return null;
          const key = uid + ':' + matchId;
          if (alreadyShown(key)) return null;
          const result = await supabase.rpc('livexa_get_pk_powerup_rewards', {p_match_id:matchId});
          if (!live || dismissed || result.error) return null;
          const valid = checked(result.data, matchId, winningId, uid, hostId, opponentId);
          const again = await supabase.auth.getUser();
          if (!live || dismissed || again.error || again.data.user?.id !== uid) return null;
          return {key, valid};
        };
        const result = await Promise.race([fetchRows(), new Promise<null>(resolve => {
          timeout = setTimeout(()=>resolve(null), 6000);
        })]);
        if (!live || dismissed || !result?.valid.length || alreadyShown(result.key)) return;
        playedHere.current = true;
        seen.set(result.key, Date.now());
        motion.setValue(0);
        setRows(result.valid);
        animation = Animated.spring(motion,{toValue:1,damping:13,stiffness:115,mass:0.7,useNativeDriver:true});
        animation.start();
        hideTimer = setTimeout(stop, 5300);
      } catch { /* Fail closed: no simulated reward or stale data. */ }
      finally { if (timeout) clearTimeout(timeout); }
    };
    // MVP's existing five-second result must finish first.
    revealTimer = setTimeout(()=>{void run();}, 5600);
    return () => { live=false; stop(); authSub.data.subscription.unsubscribe(); appSub.remove(); };
  }, [matchId,status,sideId,resultReady,isHost,hostId,opponentId,winningId,motion]);

  if (!rows.length || status !== 'ended' || winningId !== sideId) return null;
  return (
    <View pointerEvents="none" style={s.overlay}>
      <Animated.View style={[s.panel,{opacity:motion.interpolate({inputRange:[0,1],outputRange:[0,1],extrapolate:'clamp'}),transform:[{scale:motion.interpolate({inputRange:[0,1],outputRange:[0.85,1]})}]}]}>
        <View style={s.headingRow}><Ionicons name="sparkles" size={20} color="#F4D58A"/><Text style={s.heading}>Power-Up earned!</Text><Ionicons name="sparkles" size={20} color="#F4D58A"/></View>
        {rows.map(r=>{
          const art=visuals[r.powerup_type];
          return <View key={r.reward_id} style={[s.row,r.is_my_reward&&s.mine]}>
            <View style={s.avatar}>{r.avatar_url ? <Image source={{uri:r.avatar_url}} style={s.avatarImage}/> : <Ionicons name="person-outline" color="#DCCBA0" size={22}/>}</View>
            <View style={s.info}><Text numberOfLines={1} style={s.name}>{nameOf(r)}</Text><Text numberOfLines={1} style={[s.reward,{color:art.color}]}>{art.label}</Text>{r.is_my_reward?<Text style={s.saved}>Saved to your Backpack</Text>:null}</View>
            <View style={[s.emblem,{borderColor:art.color}]}><Ionicons name={art.icon} size={27} color={art.color}/></View>
          </View>;
        })}
      </Animated.View>
    </View>
  );
}
const s=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,justifyContent:'center',alignItems:'center',zIndex:111},
  panel:{width:'84%',maxWidth:350,padding:13,borderRadius:20,borderWidth:1.5,borderColor:'#C7A45C',backgroundColor:'#101E19',elevation:18},
  headingRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,marginBottom:9},
  heading:{fontSize:17,fontWeight:'900',color:'#F7DEA4'},
  row:{minHeight:62,flexDirection:'row',alignItems:'center',gap:9,padding:7,marginTop:5,borderRadius:13,backgroundColor:'#1C3027',borderWidth:1,borderColor:'#3C5946'},
  mine:{borderColor:'#D6B26C'}, avatar:{width:43,height:43,borderRadius:22,borderWidth:1.5,borderColor:'#E2C477',overflow:'hidden',backgroundColor:'#29382D',alignItems:'center',justifyContent:'center'},
  avatarImage:{width:'100%',height:'100%'},info:{flex:1,minWidth:0},name:{fontSize:13,color:'#F6FFF8',fontWeight:'800'},reward:{fontSize:12,fontWeight:'800',marginTop:3},saved:{fontSize:9,color:'#9EE9B5',marginTop:2},
  emblem:{height:44,width:44,borderRadius:14,borderWidth:1,alignItems:'center',justifyContent:'center',backgroundColor:'#223C30'}
});
