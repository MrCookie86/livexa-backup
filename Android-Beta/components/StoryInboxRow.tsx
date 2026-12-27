import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,Modal,Platform,Pressable,ScrollView,StatusBar,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {VideoView,useVideoPlayer} from 'expo-video';
import {supabase} from '../supabaseClient';
import { LivexaMentionText } from './LivexaMentions';
import {randomUUID} from 'expo-crypto';
import {AppState as LivePresenceAppState} from 'react-native';
import {
  getIntegratedLiveHosts,
  type ActiveLiveHost,
} from './LiveDiscoveryEngine';
import type {LivexaSearchLiveTarget} from './LivexaGlobalSearchEngine';
import {TextInput,KeyboardAvoidingView,Keyboard} from 'react-native';
type Story={id:string;user_id:string;media_type:'photo'|'video';object_path:string;caption:string;created_at:string;expires_at:string};
type Profile={id:string;avatar_url:string|null;display_name:string|null;username:string|null};
type Group={profile:Profile;stories:Story[]};
const green='#20E070';
const storyFields='id,user_id,media_type,object_path,caption,created_at,expires_at';
const profileFields='id,avatar_url,display_name,username';
function displayName(p:Profile){return p.display_name||p.username||'User';}
function Avatar({profile,small=false}:{profile:Profile|null;small?:boolean}){return profile?.avatar_url?<Image source={{uri:profile.avatar_url}} style={small?s.small:s.avatar}/>:<Ionicons name="person-circle-outline" size={small?34:52} color="#888"/>;}
function Video({url,onEnd,onReady,onError,paused}:{url:string;onEnd:()=>void;onReady:()=>void;onError:()=>void;paused:boolean}){const player=useVideoPlayer(url,p=>{
  p.loop=false;
  if(Platform.OS==='android'){
    p.bufferOptions={
      preferredForwardBufferDuration:8,
      minBufferForPlayback:2,
      maxBufferBytes:8*1024*1024,
      prioritizeTimeOverSizeThreshold:false
    };
  }
  p.pause();
});useEffect(()=>{const end=player.addListener('playToEnd',onEnd);const err=player.addListener('statusChange',e=>{if(e.status==='error')onError();});return()=>{end.remove();err.remove();};},[player,onEnd,onError]);useEffect(()=>{if(paused)player.pause();else player.play();},[player,paused]);return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} onFirstFrameRender={onReady}/>;}
// Paginate relations and stories to avoid the default PostgREST row limit.
async function pages<T>(fetchPage:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:any}>):Promise<T[]>{const out:T[]=[];for(let from=0;;from+=200){const r=await fetchPage(from,from+199);if(r.error)throw r.error;const rows=r.data??[];out.push(...rows);if(rows.length<200)return out;}}
export default function StoryInboxRow({
  onCreate,
  refreshKey,
  onOpenProfile,
  onOpenIntegratedLive,
}: {
  onCreate:()=>void;
  refreshKey:number;
  onOpenProfile?:(id:string)=>void;
  onOpenIntegratedLive?:(target:LivexaSearchLiveTarget)=>void;
}){
 const [profile,setProfile]=useState<Profile|null>(null),[groups,setGroups]=useState<Group[]>([]),[seen,setSeen]=useState<Set<string>>(new Set()),[selected,setSelected]=useState<string|null>(null),[playlist,setPlaylist]=useState<Story[]>([]),[viewerProfile,setViewerProfile]=useState<Profile|null>(null),[media,setMedia]=useState<{id:string;url:string}|null>(null),[error,setError]=useState(''),[mediaError,setMediaError]=useState(''),[loaded,setLoaded]=useState(false),[count,setCount]=useState<number|null>(null),[deleting,setDeleting]=useState(false),[history,setHistory]=useState<Profile[]|null>(null),[historyBusy,setHistoryBusy]=useState(false),[attempt,setAttempt]=useState(0);
 const [reaction,setReaction]=useState<string|null>(null),[reactionReady,setReactionReady]=useState(false),[reactionBusy,setReactionBusy]=useState(false),[reactionAttempt,setReactionAttempt]=useState(0);
 const reactionLock=useRef(false);

 // LIVEXA_STORY_REPLY_V1
 const [replyText,setReplyText]=useState('');
 const [replyFocused,setReplyFocused]=useState(false);
 const [replyBusy,setReplyBusy]=useState(false);

 const replyLock=useRef(false);
 const replyRequest=useRef<{
   storyId:string;
   userId:string;
   body:string;
   messageId:string;
 }|null>(null);

 const replyPaused=replyFocused||replyBusy||replyText.trim().length>0;
  const [storyForeground,setStoryForeground]=useState(LivePresenceAppState.currentState==='active');

  useEffect(()=>{
    const subscription=LivePresenceAppState.addEventListener('change',state=>{
      setStoryForeground(state==='active');
    });
    return()=>subscription.remove();
  },[]);
 const seq=useRef(0),alive=useRef(true),selectedRef=useRef<string|null>(null),recorded=useRef(new Set<string>()),inflight=useRef(new Set<string>());
 const load=useCallback(async()=>{const n=++seq.current;let uid:string|undefined;try{const a=await supabase.auth.getUser();if(a.error)throw a.error;uid=a.data.user?.id;if(!uid)throw Error('Sign in to view stories');
 const [p,own]=await Promise.all([supabase.from('profiles').select(profileFields).eq('id',uid).single(),pages<Story>((f,t)=>supabase.from('livexa_stories').select(storyFields).eq('user_id',uid).gt('expires_at',new Date().toISOString()).order('created_at').order('id').range(f,t))]);if(p.error)throw p.error;
 if(!alive.current||n!==seq.current)return;setProfile(p.data);const sameUser=profileRef.current===uid;if(!sameUser){recorded.current.clear();setSeen(new Set());}profileRef.current=uid;setGroups(previous=>[{profile:p.data,stories:own},...(sameUser?previous.filter(g=>g.profile.id!==uid):[])]);
 const follows=await pages<{follower_id:string;following_id:string}>((f,t)=>supabase.from('profile_follows').select('follower_id,following_id').or(`follower_id.eq.${uid},following_id.eq.${uid}`).order('follower_id').order('following_id').range(f,t));
 const ids=Array.from(new Set(follows.map(f=>f.follower_id===uid?f.following_id:f.follower_id))).filter(id=>id!==uid);const other:Story[]=[];const profiles:Profile[]=[];
 for(let i=0;i<ids.length;i+=100){const batch=ids.slice(i,i+100);const rows=await pages<Story>((f,t)=>supabase.from('livexa_stories').select(storyFields).in('user_id',batch).gt('expires_at',new Date().toISOString()).order('created_at').order('id').range(f,t));other.push(...rows);const owners=Array.from(new Set(rows.map(x=>x.user_id)));if(owners.length){const pr=await supabase.from('profiles').select(profileFields).in('id',owners);if(pr.error)throw pr.error;profiles.push(...(pr.data??[]));}}
 const viewed=new Set<string>();for(let i=0;i<other.length;i+=100){const batch=other.slice(i,i+100).map(x=>x.id);const r=await supabase.from('livexa_story_views').select('story_id').eq('viewer_id',uid).in('story_id',batch);if(r.error)throw r.error;for(const v of r.data??[])viewed.add(v.story_id);}
 if(!alive.current||n!==seq.current)return;const nextGroups=profiles.map(p=>({profile:p,stories:other.filter(x=>x.user_id===p.id)})).filter(g=>g.stories.length>0);setSeen(viewed);setGroups([{profile:p.data,stories:own},...nextGroups]);setError('');
 }catch(e:any){if(alive.current&&n===seq.current){if(!uid||uid!==profileRef.current){setProfile(null);setGroups([]);setSeen(new Set());profileRef.current=null;}else setGroups(prev=>prev.filter(g=>g.profile.id===uid));setError(e?.message||'Unable to load stories');}}},[]);
 const profileRef=useRef<string|null>(null);useEffect(()=>{profileRef.current=profile?.id??null;},[profile?.id]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;seq.current++;};},[]);
 useEffect(()=>{void load();const timer=setInterval(()=>{if(!selectedRef.current&&LivePresenceAppState.currentState==='active')void load();},30000);return()=>clearInterval(timer);},[load,refreshKey]);
 const [livePresence,setLivePresence] = useState<{
   ownerId:string;
   hosts:ActiveLiveHost[];
 } | null>(null);

 const liveOwnerId = profile?.id;
 const liveEnabled = !!onOpenIntegratedLive;

 useEffect(()=>{
   let active=true;
   let busy=false;

   setLivePresence(null);

   if(!liveOwnerId || !liveEnabled) return;

   const refreshLive = async()=>{
     if(
       busy ||
       !active ||
       LivePresenceAppState.currentState !== 'active'
     ) return;

     busy=true;

     try{
       const result=await getIntegratedLiveHosts('inbox');

       if(
         active &&
         LivePresenceAppState.currentState === 'active' &&
         result.ownerId === liveOwnerId
       ){
         setLivePresence(result);
       }
     }catch{
       if(active) setLivePresence(null);
     }finally{
       busy=false;
     }
   };

   void refreshLive();

   const timer=setInterval(
     ()=>void refreshLive(),
     15000
   );

   const subscription=LivePresenceAppState.addEventListener(
     'change',
     state=>{
       if(state==='active'){
         void refreshLive();
       }else{
         setLivePresence(null);
       }
     }
   );

   return ()=>{
     active=false;
     clearInterval(timer);
     subscription.remove();
   };
 },[liveOwnerId,liveEnabled,refreshKey]);

 const liveHosts =
   livePresence?.ownerId === liveOwnerId
     ? livePresence?.hosts ?? []
     : [];

 const own=groups.find(g=>g.profile.id===profile?.id)?.stories??[];
 const otherGroups=groups.filter(g=>g.profile.id!==profile?.id).sort((a,b)=>Number(a.stories.every(x=>seen.has(x.id)))-Number(b.stories.every(x=>seen.has(x.id)))||Date.parse(b.stories[b.stories.length-1].created_at)-Date.parse(a.stories[a.stories.length-1].created_at));
 const current=playlist.find(x=>x.id===selected),index=playlist.findIndex(x=>x.id===selected),isOwn=!!current&&current.user_id===profile?.id;
 const select=useCallback((id:string|null)=>{
   if(replyLock.current)return;
   Keyboard.dismiss();
   setReplyText('');
   setReplyFocused(false);
   selectedRef.current=id;setSelected(id);setMedia(null);setMediaError('');setLoaded(false);setCount(null);setHistory(null);setHistoryBusy(false);setReaction(null);setReactionReady(false);},[]);
 const preparedStory=useRef<{
    id:string;
    owner:string;
    url:string;
    validUntil:number;
  }|null>(null);

  const close=useCallback(()=>{
    preparedStory.current=null;
    select(null);
    void load();
  },[select,load]);
 const open=(g:Group)=>{const active=g.stories.filter(x=>Date.parse(x.expires_at)>Date.now());if(!active.length){if(g.profile.id===profile?.id)onCreate();else void load();return;}setPlaylist(active);setViewerProfile(g.profile);const start=g.profile.id===profile?.id?active[0]:active.find(x=>!seen.has(x.id))??active[0];select(start.id);};
 const next=useCallback(()=>{const following=playlist.slice(index+1).find(x=>Date.parse(x.expires_at)>Date.now());if(following)select(following.id);else close();},[index,playlist,select,close]);
 useEffect(()=>{
    if(!storyForeground||!current||!profile?.id){
      preparedStory.current=null;
      return;
    }

    if(!loaded)return;

    const upcoming=playlist.slice(index+1).find(
      x=>Date.parse(x.expires_at)>Date.now()
    );

    if(!upcoming)return;

    let active=true;
    const owner=profile.id;

    const timer=setTimeout(async()=>{
      try{
        const auth=await supabase.auth.getUser();
        if(!active||auth.error||auth.data.user?.id!==owner)return;

        const ttl=Math.min(60,Math.floor(
          (Date.parse(upcoming.expires_at)-Date.now())/1000
        ));

        if(ttl<10)return;

        const started=Date.now();
        const result=await supabase.storage
          .from('livexa-stories')
          .createSignedUrl(upcoming.object_path,ttl);

        if(active&&!result.error&&
          LivePresenceAppState.currentState==='active'){
          preparedStory.current={
            id:upcoming.id,
            owner,
            url:result.data.signedUrl,
            validUntil:started+ttl*1000-5000
          };
        }
      }catch{}
    },1200);

    return()=>{
      active=false;
      clearTimeout(timer);
    };
  },[storyForeground,current?.id,loaded,index,playlist,profile?.id]);

  useEffect(()=>{if(!storyForeground){preparedStory.current=null;setMedia(null);setLoaded(false);return;}if(!current)return;let active=true;const id=current.id;const ttl=Math.min(60,Math.floor((Date.parse(current.expires_at)-Date.now())/1000));if(ttl<1){next();return;}const expiry=setTimeout(next,Math.max(0,Date.parse(current.expires_at)-Date.now()));void(async()=>{try{const cached=preparedStory.current;
const auth=await supabase.auth.getUser();
if(!active||selectedRef.current!==id)return;
if(auth.error||!auth.data.user?.id||auth.data.user.id!==profile?.id)throw Error('Account changed');
const reusable=!!cached&&cached.id===id&&cached.owner===auth.data.user.id&&cached.validUntil>Date.now();
preparedStory.current=null;
const r=reusable&&cached
  ? {data:{signedUrl:cached.url},error:null}
  : await supabase.storage.from('livexa-stories').createSignedUrl(current.object_path,ttl);if(r.error)throw r.error;if(active&&selectedRef.current===id)setMedia({id,url:r.data.signedUrl});if(isOwn){const v=await supabase.from('livexa_story_views').select('story_id',{count:'exact',head:true}).eq('story_id',id);if(active&&!v.error)setCount(v.count);}}catch(e:any){if(active)setMediaError(e?.message||'Unable to load story');}})();return()=>{active=false;clearTimeout(expiry);};},[current?.id,isOwn,next,attempt,storyForeground,profile?.id]);
 const ready=useCallback(()=>{if(!current||selectedRef.current!==current.id)return;setLoaded(true);if(isOwn||recorded.current.has(current.id)||inflight.current.has(current.id))return;const id=current.id;inflight.current.add(id);void(async()=>{try{const r=await supabase.rpc('livexa_mark_story_viewed',{p_story_id:id});if(r.error)throw r.error;recorded.current.add(id);if(alive.current)setSeen(prev=>new Set([...prev,id]));}catch(e:any){if(alive.current&&selectedRef.current===id)Alert.alert('Story view not recorded',e?.message||'Please reopen this story to retry.');}finally{inflight.current.delete(id);}})();},[current?.id,isOwn]);
 useEffect(()=>{if(!current||isOwn)return;let active=true;const id=current.id;void(async()=>{try{const r=await supabase.rpc('livexa_get_my_story_reaction',{p_story_id:id});if(r.error)throw r.error;if(active&&selectedRef.current===id){setReaction(r.data??null);setReactionReady(true);}}catch(e:any){if(active&&selectedRef.current===id){setReactionReady(false);}}})();return()=>{active=false;};},[current?.id,isOwn,reactionAttempt]);
 const react=async(value:string)=>{if(!current||isOwn||!loaded||!reactionReady||reactionLock.current||Date.parse(current.expires_at)<=Date.now())return;const id=current.id;reactionLock.current=true;setReactionBusy(true);try{const r=await supabase.rpc('livexa_set_my_story_reaction',{p_story_id:id,p_reaction:reaction===value?null:value});if(r.error)throw r.error;if(alive.current&&selectedRef.current===id)setReaction(r.data??null);}catch(e:any){if(alive.current&&selectedRef.current===id)Alert.alert('Story reaction',e?.message||'Unable to save reaction');}finally{reactionLock.current=false;if(alive.current)setReactionBusy(false);}};
 const sendStoryReply=async()=>{
   const body=replyText.trim();

   if(!current||isOwn||!loaded||!body||
      replyLock.current||
      Date.parse(current.expires_at)<=Date.now())return;

   const storyId=current.id;
   const expectedUser=profile?.id;

   if(!expectedUser)return;

   replyLock.current=true;
   setReplyBusy(true);

   try{
     const auth=await supabase.auth.getUser();

     if(auth.error||auth.data.user?.id!==expectedUser||
        selectedRef.current!==storyId){
       throw Error('Story or account changed.');
     }

     let request=replyRequest.current;

     if(!request||
        request.storyId!==storyId||
        request.userId!==expectedUser||
        request.body!==body){
       request={
         storyId,
         userId:expectedUser,
         body,
         messageId:randomUUID()
       };
       replyRequest.current=request;
     }

     const result=await supabase.rpc(
       'livexa_send_story_reply',
       {
         p_story_id:storyId,
         p_body:body,
         p_message_id:request.messageId
       }
     );

     if(result.error)throw result.error;

     if(result.data!==request.messageId){
       throw Error('Reply confirmation missing. Retry.');
     }

     replyRequest.current=null;

     const latest=await supabase.auth.getUser();

     if(alive.current&&
        selectedRef.current===storyId&&
        latest.data.user?.id===expectedUser){
       setReplyText('');
       setReplyFocused(false);
       Keyboard.dismiss();
       Alert.alert('Reply sent','Your reply was sent to private chat.');
     }
   }catch(e:any){
     if(alive.current&&selectedRef.current===storyId){
       Alert.alert(
         'Reply not confirmed',
         e?.message||'Please retry sending your reply.'
       );
     }
   }finally{
     replyLock.current=false;
     if(alive.current)setReplyBusy(false);
   }
 };

 const failed=useCallback(()=>{setMediaError('Unable to display media');setLoaded(false);},[]);
 const retry=()=>{setMedia(null);setMediaError('');setLoaded(false);setAttempt(a=>a+1);};
 useEffect(()=>{if(!storyForeground||current?.media_type!=='photo'||!loaded||media?.id!==current.id||history!==null||historyBusy||mediaError||reactionBusy||replyPaused)return;const t=setTimeout(next,5000);return()=>clearTimeout(t);},[current?.id,loaded,media,next,history,historyBusy,mediaError,reactionBusy,replyPaused,storyForeground]);
 const remove=()=>{if(!current||!isOwn||deleting)return;const id=current.id;Alert.alert('Delete Story?','This removes the story from viewing.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{setDeleting(true);try{const r=await supabase.from('livexa_stories').delete().eq('id',id).eq('user_id',current.user_id).select('id');if(r.error)throw r.error;if(!r.data?.length)throw Error('Deletion not confirmed');close();}catch(e:any){Alert.alert('Story',e?.message||'Delete failed');}finally{setDeleting(false);}}}]);};
 const showHistory=async()=>{if(!current||!isOwn||historyBusy)return;const id=current.id;setHistoryBusy(true);try{const views=await pages<{viewer_id:string;viewed_at:string}>((f,t)=>supabase.from('livexa_story_views').select('viewer_id,viewed_at').eq('story_id',id).order('viewed_at',{ascending:false}).order('viewer_id').range(f,t));const ids=views.map(v=>v.viewer_id);const result:Profile[]=[];for(let i=0;i<ids.length;i+=100){const p=await supabase.from('profiles').select(profileFields).in('id',ids.slice(i,i+100));if(p.error)throw p.error;result.push(...(p.data??[]));}if(selectedRef.current===id){setCount(views.length);setHistory(ids.map(uid=>result.find(p=>p.id===uid)??{id:uid,avatar_url:null,display_name:'Unavailable profile',username:null}));}}catch(e:any){if(selectedRef.current===id)Alert.alert('Views',e?.message||'Unable to load viewers');}finally{if(selectedRef.current===id)setHistoryBusy(false);}};
 return <><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}><View style={s.tile}><Pressable accessibilityLabel={own.length?'View your story':'Create your story'} onPress={()=>profile&&own.length?open({profile,stories:own}):onCreate()} style={[s.ring,{borderColor:own.length?green:'#34363b'}]}><Avatar profile={profile}/></Pressable><Pressable accessibilityLabel="Add story" onPress={onCreate} style={s.plus}><Ionicons name="add" size={17} color="#000"/></Pressable><Text style={s.label}>Your Story</Text></View>{liveHosts.map(host=>(
  <View key={'live:'+host.roomId} style={s.tile}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Watch '+host.displayName+' LIVE'}
      style={[s.ring,{borderColor:'#19F45B'}]}
      onPress={()=>{
        if(!liveOwnerId) return;

        onOpenIntegratedLive?.({
          userId:liveOwnerId,
          roomId:host.roomId,
          roomName:host.roomName,
          hostId:host.hostId,
        });
      }}
    >
      <Avatar profile={{
        id:host.hostId,
        avatar_url:host.avatarUrl,
        display_name:host.displayName,
        username:host.username,
      }}/>
      <View style={{
        position:'absolute',
        bottom:-2,
        alignSelf:'center',
        backgroundColor:'#19F45B',
        borderRadius:5,
        paddingHorizontal:6,
        paddingVertical:2,
        borderWidth:1.5,
        borderColor:'#030508',
      }}>
        <Text style={{
          color:'#031008',
          fontSize:9,
          fontWeight:'900',
        }}>LIVE</Text>
      </View>
    </Pressable>

    <Text numberOfLines={1} style={s.label}>
      {host.displayName}
    </Text>
  </View>
))}{otherGroups.map(g=><View key={g.profile.id} style={s.tile}><Pressable accessibilityLabel={`View ${displayName(g.profile)} story`} onPress={()=>open(g)} style={[s.ring,{borderColor:g.stories.some(x=>!seen.has(x.id))?green:'#555'}]}><Avatar profile={g.profile}/></Pressable><Text numberOfLines={1} style={s.label}>{displayName(g.profile)}</Text></View>)}{!!error&&<Pressable onPress={()=>void load()} style={s.retry}><Text style={s.label}>Stories unavailable · Retry</Text></Pressable>}</ScrollView>
 {current&&<Modal visible animationType="fade" statusBarTranslucent={false} navigationBarTranslucent={false} onRequestClose={history!==null?()=>setHistory(null):close}><KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":"height"} style={s.root}><StatusBar barStyle="light-content" backgroundColor="#000"/><View style={s.progress}>{playlist.map((x,i)=><View key={x.id} style={[s.segment,{backgroundColor:i<=index?'#fff':'#555'}]}/>)}</View><View style={s.header}><Avatar profile={viewerProfile} small/><View style={{flex:1}}><Text style={s.name}>{isOwn?'Your Story':viewerProfile?displayName(viewerProfile):'Story'}</Text><Text style={s.muted}>{Math.max(0,Math.floor((Date.now()-Date.parse(current.created_at))/60000))}m ago</Text></View><Pressable onPress={close} hitSlop={12}><Ionicons name="close" size={28} color="#fff"/></Pressable></View><View style={s.stage}>{storyForeground&&media?.id===current.id&&!mediaError?(current.media_type==='video'?<Video key={current.id+':'+attempt} url={media.url} onEnd={next} onReady={ready} onError={failed} paused={!storyForeground||historyBusy||history!==null||reactionBusy||replyPaused}/>:<Image key={current.id+':'+attempt} source={{uri:media.url}} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={ready} onError={failed}/>):!mediaError?<ActivityIndicator color={green}/>:null}<View style={s.taps}><Pressable accessibilityLabel="Previous story" style={{flex:1}} disabled={replyPaused} onPress={()=>index>0&&select(playlist[index-1].id)}/><Pressable accessibilityLabel="Next story" style={{flex:1}} disabled={replyPaused} onPress={next}/></View>{!!current.caption&&<LivexaMentionText kind="story" sourceId={current.id} text={current.caption} style={s.caption} onOpenProfile={id=>{close();onOpenProfile?.(id);}}/>}{!!mediaError&&<View style={{padding:16,backgroundColor:'#222',borderRadius:10}}><Text style={s.name}>{mediaError}</Text><Pressable onPress={retry} style={{padding:12}}><Text style={{color:green}}>Retry</Text></Pressable></View>}</View>{isOwn&&<View style={s.footer}><Pressable onPress={()=>void showHistory()} disabled={historyBusy} style={s.viewCount}><Ionicons name="eye-outline" size={22} color="#fff"/><Text style={s.name}>{count===null?'Views':`${count} views`}</Text></Pressable><Pressable disabled={deleting} onPress={remove} style={s.viewCount}><Ionicons name="trash-outline" size={22} color="#fff"/><Text style={s.name}>Delete</Text></Pressable></View>}{!isOwn&&<View style={s.replyBar}>
   <View style={s.replyInputWrap}>
     <TextInput
       value={replyText}
       onChangeText={setReplyText}
       onFocus={()=>setReplyFocused(true)}
       onBlur={()=>setReplyFocused(false)}
       editable={!replyBusy&&loaded}
       maxLength={1000}
       multiline
       placeholder="Send a reply..."
       placeholderTextColor="#9298A3"
       accessibilityLabel="Reply to story"
       style={s.replyInput}
     />
     <Pressable
       accessibilityRole="button"
       accessibilityLabel="Send story reply"
       disabled={!replyText.trim()||replyBusy||!loaded}
       onPress={()=>void sendStoryReply()}
       style={[
         s.replySend,
         (!replyText.trim()||replyBusy||!loaded)&&{opacity:.35}
       ]}
     >
       {replyBusy
         ?<ActivityIndicator size="small" color="#000"/>
         :<Ionicons name="send" size={19} color="#07140D"/>}
     </Pressable>
   </View>
 </View>}
 {!isOwn&&<View style={s.reactionFooter}><Pressable accessibilityRole="button" accessibilityLabel={reaction==='like'?'Unlike story':'Like story'} accessibilityState={{selected:reaction==='like',disabled:!reactionReady||!loaded||reactionBusy}} disabled={!reactionReady||!loaded||reactionBusy} onPress={()=>void react('like')} style={s.heart}><Ionicons name={reaction==='like'?'heart':'heart-outline'} size={30} color={reaction==='like'?'#ff4267':'#fff'}/></Pressable>{[{emoji:'😂',value:'laugh'},{emoji:'😍',value:'love'},{emoji:'😮',value:'wow'},{emoji:'😢',value:'sad'},{emoji:'🔥',value:'fire'}].map(({emoji,value})=><Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`React ${emoji}`} accessibilityState={{selected:reaction===value}} disabled={!reactionReady||!loaded||reactionBusy} onPress={()=>void react(value)} style={[s.emojiButton,reaction===value&&s.emojiSelected]}><Text style={s.emoji}>{emoji}</Text></Pressable>)}{!reactionReady&&loaded&&<Pressable accessibilityLabel="Retry reactions" onPress={()=>setReactionAttempt(v=>v+1)}><Ionicons name="refresh" size={20} color="#aaa"/></Pressable>}</View>}{history!==null&&<View style={{position:'absolute',left:0,right:0,bottom:0,maxHeight:'70%',backgroundColor:'#1a1a1a',borderTopLeftRadius:18,borderTopRightRadius:18,padding:16,paddingBottom:40}}><View style={s.header}><Text style={[s.name,{flex:1}]}>Viewers · {count??history.length}</Text><Pressable onPress={()=>setHistory(null)}><Ionicons name="close" size={26} color="#fff"/></Pressable></View><ScrollView>{history.length===0?<Text style={s.muted}>No views yet</Text>:history.map(p=><View key={p.id} style={s.header}><Avatar profile={p} small/><Text style={s.name}>{displayName(p)}</Text></View>)}</ScrollView></View>}</KeyboardAvoidingView></Modal>}</>;
}
const s=StyleSheet.create({
 replyBar:{
   paddingHorizontal:14,
   paddingTop:8,
   paddingBottom:4
 },
 replyInputWrap:{
   flexDirection:'row',
   alignItems:'center',
   backgroundColor:'rgba(255,255,255,0.09)',
   borderWidth:1,
   borderColor:'rgba(255,255,255,0.18)',
   borderRadius:26,
   paddingLeft:16,
   paddingRight:5,
   minHeight:50,
   gap:8
 },
 replyInput:{
   flex:1,
   color:'#FFFFFF',
   fontSize:15,
   paddingVertical:12,
   maxHeight:100
 },
 replySend:{
   width:39,
   height:39,
   borderRadius:20,
   backgroundColor:'#20E070',
   alignItems:'center',
   justifyContent:'center'
 },
 row:{paddingHorizontal:14,paddingVertical:12,gap:12},tile:{width:78,alignItems:'center',gap:6},ring:{width:68,height:68,borderRadius:34,borderWidth:2.5,alignItems:'center',justifyContent:'center'},avatar:{width:58,height:58,borderRadius:29},plus:{position:'absolute',top:46,right:3,width:23,height:23,borderRadius:12,backgroundColor:green,borderWidth:2,borderColor:'#030508',alignItems:'center',justifyContent:'center'},label:{maxWidth:78,color:'#fff',fontSize:12},retry:{justifyContent:'center'},root:{flex:1,backgroundColor:'#000',paddingTop:Platform.OS==='android'?(StatusBar.currentHeight??24):32,paddingBottom:Platform.OS==='android'?28:20},progress:{flexDirection:'row',gap:4,paddingHorizontal:10},segment:{flex:1,height:3,borderRadius:2},header:{flexDirection:'row',alignItems:'center',gap:10,padding:12},small:{width:36,height:36,borderRadius:18},name:{color:'#fff',fontSize:14,fontWeight:'600'},muted:{color:'#aaa',fontSize:12},stage:{flex:1,alignItems:'center',justifyContent:'center'},taps:{...StyleSheet.absoluteFill,flexDirection:'row'},caption:{position:'absolute',bottom:20,left:16,right:16,color:'#fff',textAlign:'center',backgroundColor:'#0008',padding:8},footer:{flexDirection:'row',justifyContent:'space-between',padding:16},viewCount:{flexDirection:'row',alignItems:'center',gap:8},reactionFooter:{flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',paddingHorizontal:8,paddingVertical:9,gap:3},heart:{width:42,height:44,alignItems:'center',justifyContent:'center'},emojiButton:{width:40,height:44,borderRadius:20,alignItems:'center',justifyContent:'center'},emojiSelected:{backgroundColor:'#333',borderWidth:1,borderColor:green},emoji:{fontSize:25}});
