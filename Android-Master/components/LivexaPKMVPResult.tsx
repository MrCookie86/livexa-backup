import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { supabase } from '../supabaseClient';

type Contributor = { sender_id: string; points: number | string; gifts: number | string };
type Profile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null };
type Props = {
  left?: Contributor[]; right?: Contributor[];
  leftScore: number; rightScore: number;
  onProfile: (id: string) => void;
};
const isId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const best = (rows?: Contributor[]) => rows?.find(r =>
  isId(r.sender_id) && Number.isFinite(Number(r.points)) && Number(r.points) > 0 && Number(r.gifts) > 0);

export default function LivexaPKMVPResult({ left, right, leftScore, rightScore, onProfile }: Props) {
  const a = best(left), b = best(right);
  const ids = Array.from(new Set([a?.sender_id, b?.sender_id].filter((id): id is string => !!id))).sort().join('|');
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [visible, setVisible] = useState(true);
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true });
    anim.start();
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => { clearTimeout(timer); anim.stop(); };
  }, [opacity]);
  useEffect(() => {
    let alive = true;
    setProfiles({});
    if (ids) void (async () => {
      try {
        const { data, error } = await supabase.from('profiles')
          .select('id, username, display_name, avatar_url').in('id', ids.split('|'));
        if (alive && !error) {
          const next: Record<string, Profile> = {};
          for (const p of data ?? []) next[p.id] = p;
          setProfiles(next);
        }
      } catch { /* Profile fields unavailable; never invent names or photos. */ }
    })();
    return () => { alive = false; };
  }, [ids]);
  if (!visible) return null;
  const side = (mvp: Contributor | undefined, score: number, other: number, label: string) => {
    const p = mvp ? profiles[mvp.sender_id] : undefined;
    const won = score > other, draw = score === other;
    const name = p?.username ? '@' + p.username.replace(/^@/, '') : p?.display_name || 'Contributor';
    return (
      <View style={[s.side, { borderColor: won ? '#369B70' : '#504450', backgroundColor: won ? '#102D24' : '#201B25' }]}>
        <Text style={s.team}>{label}</Text>
        <Text style={[s.outcome, { color: draw ? '#F2D594' : won ? '#66E8A4' : '#F5A6B2' }]}>{draw ? 'DRAW' : won ? 'WIN' : 'LOSE'}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={s.score}>{score.toLocaleString()}</Text>
        {mvp ? <Pressable accessibilityRole="button" accessibilityLabel={'Open MVP profile ' + name}
          onPress={() => { setVisible(false); onProfile(mvp.sender_id); }} style={s.supporter}>
          <Ionicons name="trophy" size={17} color="#F5D484" />
          <View style={s.avatar}>
            {p?.avatar_url ? <Image source={{uri:p.avatar_url}} style={s.image}/> : <Ionicons name="person" size={25} color="#D5BC83"/>}
          </View>
          <Text style={s.mvp}>MVP</Text>
          <Text numberOfLines={1} style={s.name}>{name}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={s.coins}>{Number(mvp.points).toLocaleString()} coins</Text>
        </Pressable> : <Text style={s.empty}>No contributor</Text>}
      </View>
    );
  };
  return <View pointerEvents="box-none" style={s.overlay}>
    <Animated.View style={[s.card, {opacity}]}>
      <Text style={s.heading}>BATTLE RESULT</Text>
      <View style={s.row}>{side(a,leftScore,rightScore,'LEFT SIDE')}{side(b,rightScore,leftScore,'RIGHT SIDE')}</View>
    </Animated.View>
  </View>;
}
const s = StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',zIndex:110},
  card:{width:'86%',maxWidth:390,padding:12,borderRadius:22,borderWidth:1,borderColor:'#B89955',backgroundColor:'#101715',elevation:20},
  heading:{color:'#F5D484',fontSize:13,fontWeight:'800',textAlign:'center',letterSpacing:1,marginBottom:10},
  row:{flexDirection:'row',gap:8},side:{flex:1,minWidth:0,borderRadius:14,borderWidth:1,padding:9,alignItems:'center'},
  team:{fontSize:10,fontWeight:'600',color:'#B9C6BC'},outcome:{fontSize:17,fontWeight:'900',marginTop:2},
  score:{fontSize:21,fontWeight:'900',color:'#FFF',maxWidth:'100%',marginBottom:7},
  supporter:{alignItems:'center',alignSelf:'stretch',gap:3},avatar:{width:48,height:48,borderRadius:24,overflow:'hidden',borderWidth:2,borderColor:'#F5D484',backgroundColor:'#333225',justifyContent:'center',alignItems:'center'},
  image:{width:'100%',height:'100%'},mvp:{fontSize:13,color:'#F5D484',fontWeight:'900'},
  name:{color:'#FFF',fontSize:12,fontWeight:'600',maxWidth:'100%'},coins:{fontSize:12,fontWeight:'700',color:'#F5D484',maxWidth:'100%'},
  empty:{color:'#B4BFB8',fontSize:11,marginVertical:18,textAlign:'center'}
});
