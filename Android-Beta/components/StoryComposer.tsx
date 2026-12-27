import React, {useEffect,useRef,useState} from 'react';
import {Modal,View,Text,Pressable,Image,TextInput,StyleSheet,ActivityIndicator,Alert,SafeAreaView,KeyboardAvoidingView,Platform,StatusBar} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {CameraView,useCameraPermissions,useMicrophonePermissions} from 'expo-camera';
import {randomUUID} from 'expo-crypto';
import {VideoView,useVideoPlayer} from 'expo-video';
import {supabase} from '../supabaseClient';
import { LivexaMentionSuggestions } from './LivexaMentions';

type Audience='public'|'followers'|'only_me';
const LIMIT=50*1024*1024;
const green='#20E070';
const audiences=[{id:'public',label:'Everyone',detail:'Anyone who is allowed to view your story'},{id:'followers',label:'Followers',detail:'People who follow you'},{id:'only_me',label:'Only me',detail:'Only you can view this story'}] as const;
type IconName=React.ComponentProps<typeof Ionicons>['name'];
function Tool({name,label,onPress,disabled=false}:{name:IconName;label:string;onPress:()=>void;disabled?:boolean}){return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={8} style={[s.tool,disabled&&{opacity:.4}]}><Ionicons name={name} size={28} color="#fff"/></Pressable>}
function PreviewVideo({uri}:{uri:string}){const player=useVideoPlayer(uri,p=>{p.loop=true;p.play();});return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false}/>;}
function StoryCamera({onAsset,onClose,onUpload,onPostMode,onLive,busy,cameraBusy}:{onAsset:(asset:ImagePicker.ImagePickerAsset)=>void;onClose:()=>void;onUpload:()=>void;onPostMode?:()=>void;onLive?:()=>void;busy:boolean;cameraBusy:React.MutableRefObject<boolean>}){
 const camera=useRef<CameraView|null>(null);const [permission,requestPermission]=useCameraPermissions();const [mic,requestMic]=useMicrophonePermissions();
 const [facing,setFacing]=useState<'front'|'back'>('front');const [mode,setMode]=useState<'picture'|'video'>('picture');const [flash,setFlash]=useState(false);
 const [ready,setReady]=useState(false);const [mounted,setMounted]=useState(true);const [generation,setGeneration]=useState(0);const [error,setError]=useState(false);const [recording,setRecording]=useState(false);const [capturing,setCapturing]=useState(false);
 const gen=useRef(0);const active=useRef(true);const readyRef=useRef(false);const running=useRef(false);const rec=useRef(false);const switching=useRef(false);const asked=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;readyRef.current=false;};},[]);
 useEffect(()=>{if(permission&&!permission.granted&&permission.canAskAgain&&!asked.current){asked.current=true;void requestPermission().catch(()=>{});}},[permission,requestPermission]);
 const change=(nextMode:typeof mode,nextFacing:typeof facing)=>{if(running.current||rec.current||switching.current)return;switching.current=true;readyRef.current=false;gen.current++;setReady(false);setError(false);setMounted(false);setMode(nextMode);setFacing(nextFacing);setFlash(false);setGeneration(gen.current);};
 useEffect(()=>{if(mounted||!permission?.granted)return;const id=generation;const t=setTimeout(()=>{if(active.current&&gen.current===id)setMounted(true);},650);return()=>clearTimeout(t);},[mounted,generation,permission?.granted]);
 useEffect(()=>{if(!mounted||!permission?.granted||ready||error)return;const id=generation;const t=setTimeout(()=>{if(active.current&&gen.current===id&&!readyRef.current){switching.current=false;setError(true);}},10000);return()=>clearTimeout(t);},[mounted,generation,permission?.granted,ready,error]);
 const capture=async()=>{if(rec.current){camera.current?.stopRecording();return;}if(!camera.current||!readyRef.current||running.current||switching.current||busy)return;const c=camera.current;const id=gen.current;const valid=()=>active.current&&gen.current===id&&camera.current===c;running.current=true;cameraBusy.current=true;setCapturing(true);try{
  if(mode==='picture'){const result=await c.takePictureAsync({quality:1});if(valid()&&result?.uri)onAsset({uri:result.uri,width:result.width,height:result.height,type:'image'});}
  else{const p=mic?.granted?mic:await requestMic();if(!valid())return;if(!p.granted){Alert.alert('Microphone','Allow microphone access to record a video story.');return;}rec.current=true;setRecording(true);setCapturing(false);const result=await c.recordAsync({maxDuration:60,maxFileSize:LIMIT});if(valid()&&result?.uri)onAsset({uri:result.uri,width:0,height:0,type:'video'});}
 }catch(e:any){if(valid())Alert.alert('Camera',e?.message||'Capture failed.');}finally{running.current=false;rec.current=false;cameraBusy.current=false;if(active.current){setCapturing(false);setRecording(false);}}};
 const disabled=busy||recording||capturing;
 return <><View style={s.stage}>
  {permission?.granted?(mounted?<CameraView key={generation} ref={camera} style={StyleSheet.absoluteFill} mode={mode} facing={facing} flash={mode==='picture'&&flash?'on':'off'} enableTorch={mode==='video'&&flash} videoQuality="720p" videoStabilizationMode="off" onCameraReady={()=>{if(!active.current||gen.current!==generation)return;readyRef.current=true;switching.current=false;setReady(true);setError(false);}} onMountError={()=>{if(!active.current||gen.current!==generation)return;readyRef.current=false;switching.current=false;setReady(false);setError(true);}}/>:null):<View style={s.center}><Ionicons name="camera-outline" color="#fff" size={42}/><Pressable disabled={busy} onPress={()=>void requestPermission()} style={s.permission}><Text style={s.white}>Allow camera access</Text></Pressable><Text style={s.subtle}>You can also upload from your gallery.</Text></View>}
  {permission?.granted&&!ready&&<View pointerEvents="box-none" style={s.center}><Text style={s.white}>{error?'Camera unavailable':'Starting camera…'}</Text>{error&&<Pressable onPress={()=>change(mode,facing)} style={s.permission}><Text style={s.white}>Retry camera</Text></Pressable>}</View>}
  <View style={s.close}><Tool name="close" label="Close story" onPress={onClose} disabled={disabled}/></View>
  <View style={s.rail}><Tool name="sync-outline" label="Flip camera" onPress={()=>change(mode,facing==='front'?'back':'front')} disabled={disabled||(!ready&&!error)||!permission?.granted}/>{facing==='back'&&<Tool name={flash?'flash':'flash-off'} label={flash?'Turn flash off':'Turn flash on'} onPress={()=>setFlash(v=>!v)} disabled={disabled||!ready}/>}</View>
  <View style={s.captureRow}><Pressable accessibilityLabel={mode==='picture'?'Switch to video':'Switch to photo'} disabled={disabled||(!ready&&!error&&!!permission?.granted)} onPress={()=>permission?.granted?change(mode==='picture'?'video':'picture',facing):setMode(mode==='picture'?'video':'picture')} style={s.side}><Ionicons name={mode==='picture'?'videocam-outline':'camera-outline'} size={27} color="#fff"/><Text style={s.white}>{mode==='picture'?'Video':'Photo'}</Text></Pressable><Pressable accessibilityLabel={recording?'Stop recording':mode==='picture'?'Take story photo':'Record story video'} disabled={busy||capturing||(!ready&&!recording)} onPress={()=>void capture()} style={[s.shutter,(!ready&&!recording||busy||capturing)&&{opacity:.45}]}><View style={[s.shutterInner,recording&&{width:30,height:30,borderRadius:7,backgroundColor:'#ff4164'}]}/></Pressable><Pressable accessibilityLabel="Upload story media" disabled={disabled} onPress={onUpload} style={s.side}><Ionicons name="images-outline" size={27} color="#fff"/><Text style={s.white}>Upload</Text></Pressable></View>
  {recording&&<View style={s.record}><View style={s.redDot}/><Text style={s.white}>Recording</Text></View>}
 </View><View style={s.modes}>{onPostMode&&<Pressable disabled={disabled} onPress={onPostMode} style={s.mode}><Text style={s.modeText}>Post</Text></Pressable>}<View style={s.mode}><Text style={s.selectedMode}>Story</Text><View style={s.dot}/></View>{onLive&&<Pressable disabled={disabled} onPress={onLive} style={s.mode}><Text style={s.modeText}>LIVE</Text></Pressable>}</View></>;
}
export default function StoryComposer({onClose,onPublished,onPostMode,onLive,avatarUrl}:{onClose:()=>void;onPublished:()=>void;onPostMode?:()=>void;onLive?:()=>void;avatarUrl?:string|null}){
 const [asset,setAsset]=useState<ImagePicker.ImagePickerAsset|null>(null);
 const [caption,setCaption]=useState(''); const [audience,setAudience]=useState<Audience>('followers');
 const [busy,setBusy]=useState(false);const lock=useRef(false);
 const pending=useRef<{path:string;user:string;uploaded:boolean}|null>(null);
 const [sheet,setSheet]=useState<'privacy'|'caption'|null>(null);
 const [cameraSession,setCameraSession]=useState(0);
 const [cameraActive,setCameraActive]=useState(true);const cameraBusy=useRef(false);
 const pick=async()=>{if(lock.current||pending.current)return;lock.current=true;setBusy(true);setCameraActive(false);try{const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],allowsEditing:false,quality:1});if(!r.canceled&&r.assets[0])setAsset(r.assets[0]);}catch(e){Alert.alert('Story',e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);setCameraActive(true);}};
 const publish=async()=>{if(lock.current||!asset)return;lock.current=true;setBusy(true);try{
 const video=asset.type==='video';const kind=video?'video':'photo';const ext=(asset.fileName||asset.uri.split('?')[0]).split('.').pop()?.toLowerCase()||'';const types:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4'};
 if(!types[ext]||(video?ext!=='mp4':ext==='mp4'))throw Error('Select JPEG, PNG, WebP or MP4 media.');if(asset.fileSize&&asset.fileSize>LIMIT)throw Error('Story media exceeds 50 MiB.');
 const {data,error}=await supabase.auth.getUser();if(error)throw error;const uid=data.user?.id;if(!uid)throw Error('Please sign in again.');
 if(pending.current&&pending.current.user!==uid)throw Error('Account changed. Close this composer.');
 if(!pending.current){
 let prepared: import('./LivexaVideoCompressionEngine').LivexaCompressionResult|null=null;
 let cleanup: typeof import('./LivexaVideoCompressionEngine').cleanupLivexaCompressedVideo|null=null;
 try{
 let uploadUri=asset.uri;
 if(video){
   const engine=await import('./LivexaVideoCompressionEngine');
   cleanup=engine.cleanupLivexaCompressedVideo;
   prepared=await engine.prepareLivexaVideo(asset.uri);
   uploadUri=prepared.uri;

   if(prepared.compressed&&!/\.mp4$/i.test(uploadUri.split('?')[0])){
     throw Error('Unexpected compressed story format.');
   }

   const verified=await supabase.auth.getUser();
   if(verified.error||verified.data.user?.id!==uid){
     throw Error('Account changed. Please retry.');
   }

   console.log('[STORY_COMPRESSION]',{
     compressed:prepared.compressed,
     originalBytes:prepared.originalBytes,
     outputBytes:prepared.outputBytes
   });
 }
 const response=await fetch(uploadUri);if(!response.ok)throw Error('Cannot read media.');const bytes=await response.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>LIMIT)throw Error('Invalid media size. Maximum 50 MiB.');const path=`${uid}/${randomUUID()}/story.${ext}`;pending.current={path,user:uid,uploaded:false};try{if(video){const {uploadLivexaVideo}=await import('./LivexaResumableVideoUpload');await uploadLivexaVideo('livexa-stories',path,bytes,types[ext],uid);}else{const result=await supabase.storage.from('livexa-stories').upload(path,bytes,{contentType:types[ext],upsert:false});if(result.error)throw result.error;}}catch(e){pending.current=null;throw e;}pending.current.uploaded=true;
 }finally{
   if(prepared&&cleanup)cleanup(prepared);
 }
 }
 const path=pending.current.path;const existing=await supabase.from('livexa_stories').select('id').eq('user_id',uid).eq('object_path',path).maybeSingle();if(existing.error)throw existing.error;
 if(!existing.data){const r=await supabase.rpc('livexa_publish_story',{p_path:path,p_media_type:kind,p_caption:caption.trim(),p_audience:audience});if(r.error)throw r.error;if(!r.data)throw Error('Publishing confirmation missing. Retry.');}
 pending.current=null;onPublished();onClose();
 }catch(e:any){Alert.alert('Story not confirmed',e?.message||String(e));}finally{lock.current=false;setBusy(false);}};
 const close=()=>{if(lock.current)return;if(pending.current){Alert.alert('Leave story?','An uploaded draft may remain in storage if publication was not confirmed.',[{text:'Cancel',style:'cancel'},{text:'Leave',style:'destructive',onPress:onClose}]);}else onClose();};
 const back=()=>{if(lock.current||cameraBusy.current)return;if(sheet){setSheet(null);return;}if(asset&&!pending.current){setAsset(null);setCaption('');setCameraSession(v=>v+1);return;}close();};
 return <Modal visible animationType="slide" statusBarTranslucent={false} navigationBarTranslucent={false} onRequestClose={back}><SafeAreaView style={s.root}><StatusBar barStyle="light-content" backgroundColor="#000"/>
 {!asset?(cameraActive?<StoryCamera key={cameraSession} onAsset={setAsset} onClose={close} onUpload={()=>void pick()} onPostMode={onPostMode} onLive={onLive} busy={busy} cameraBusy={cameraBusy}/>:<View style={s.center}><ActivityIndicator color="#fff"/></View>):<>
  <View style={s.stage}>{asset.type==='video'?<PreviewVideo key={asset.uri} uri={asset.uri}/>:<Image source={{uri:asset.uri}} style={StyleSheet.absoluteFill} resizeMode="contain"/>}
   <View style={s.close}><Tool name="chevron-back" label="Back to camera" onPress={back} disabled={busy}/></View>
   <View style={s.rail}><Pressable accessibilityLabel="Edit caption" disabled={busy} onPress={()=>setSheet('caption')} style={s.tool}><Text style={s.aa}>Aa</Text></Pressable><Tool name="settings-outline" label="Story privacy" disabled={busy} onPress={()=>setSheet('privacy')}/></View>
   {!!caption&&<View pointerEvents="none" style={s.captionOverlay}><Text style={s.captionText}>{caption}</Text></View>}
  </View>
  <View style={s.footer}><Pressable accessibilityRole="button" accessibilityLabel="Publish your story" disabled={busy} onPress={()=>void publish()} style={[s.publish,busy&&{opacity:.6}]}>{busy?<ActivityIndicator color="#111"/>:<>{avatarUrl?<Image source={{uri:avatarUrl}} style={s.avatar}/>:<Ionicons name="person-circle-outline" size={25} color="#111"/>}<Text style={s.publishText}>Your Story</Text></>}</Pressable></View>
 </>}
 {!!sheet&&<KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.sheetOverlay}><Pressable accessibilityLabel="Close settings" onPress={()=>setSheet(null)} style={s.scrim}/><View style={s.sheet}><View style={s.handle}/><View style={s.sheetHeader}><Text style={s.sheetTitle}>{sheet==='privacy'?'Who can view your story':'Add a caption'}</Text><Tool name="close" label="Close" onPress={()=>setSheet(null)}/></View>{sheet==='privacy'?<><Text style={s.subtle}>Your story is visible for 24 hours.</Text>{audiences.map(a=><Pressable key={a.id} accessibilityRole="radio" accessibilityState={{checked:audience===a.id}} onPress={()=>{setAudience(a.id);setSheet(null);}} style={s.audienceRow}><View style={{flex:1}}><Text style={s.audienceTitle}>{a.label}</Text><Text style={s.subtle}>{a.detail}</Text></View><Ionicons name={audience===a.id?'radio-button-on':'radio-button-off'} color={audience===a.id?green:'#aaa'} size={23}/></Pressable>)}</>:<><LivexaMentionSuggestions value={caption} onChangeText={setCaption} enabled={!busy} maxLength={220}/><TextInput autoFocus multiline maxLength={220} value={caption} onChangeText={setCaption} placeholder="Add a caption…" placeholderTextColor="#888" style={s.captionInput}/><Pressable onPress={()=>setSheet(null)} style={s.done}><Text style={s.publishText}>Done</Text></Pressable></>}</View></KeyboardAvoidingView>}
 </SafeAreaView></Modal>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#000',paddingTop:Platform.OS==="android"?(StatusBar.currentHeight??24):0,paddingBottom:Platform.OS==="android"?28:0},stage:{flex:1,backgroundColor:'#111',borderRadius:13,overflow:'hidden',marginTop:6},center:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center',gap:12,paddingHorizontal:24},permission:{padding:12,borderRadius:10,backgroundColor:'#333'},close:{position:'absolute',top:12,left:12},rail:{position:'absolute',top:12,right:10,gap:15},tool:{width:43,height:43,alignItems:'center',justifyContent:'center',borderRadius:22,backgroundColor:'#0004'},captureRow:{position:'absolute',bottom:24,left:12,right:12,flexDirection:'row',alignItems:'center',justifyContent:'space-around'},side:{width:72,alignItems:'center',gap:6,paddingVertical:8},white:{color:'#fff',fontSize:13,fontWeight:'600'},shutter:{width:78,height:78,borderRadius:39,borderWidth:4,borderColor:'#fff',alignItems:'center',justifyContent:'center'},shutterInner:{width:61,height:61,borderRadius:31,backgroundColor:green},modes:{height:56,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:27},mode:{height:46,justifyContent:'center',alignItems:'center'},modeText:{fontSize:16,fontWeight:'600',color:'#999'},selectedMode:{fontSize:16,fontWeight:'700',color:'#fff'},dot:{width:5,height:5,borderRadius:3,backgroundColor:'#fff',marginTop:6},record:{position:'absolute',top:18,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#0008',padding:8,borderRadius:10},redDot:{width:8,height:8,borderRadius:4,backgroundColor:'#ff4164'},aa:{fontSize:26,fontWeight:'800',color:'#fff'},footer:{paddingHorizontal:14,paddingVertical:10},publish:{width:170,height:44,alignSelf:'center',borderRadius:22,backgroundColor:'#20E070',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},publishText:{color:'#111',fontWeight:'700',fontSize:15},avatar:{width:26,height:26,borderRadius:13},captionOverlay:{position:'absolute',bottom:16,left:14,right:14,alignItems:'center'},captionText:{color:'#fff',backgroundColor:'#0008',paddingHorizontal:10,paddingVertical:6,borderRadius:6,fontSize:16,textAlign:'center'},sheetOverlay:{...StyleSheet.absoluteFill,justifyContent:'flex-end'},scrim:{...StyleSheet.absoluteFill,backgroundColor:'#0008'},sheet:{backgroundColor:'#1b1b1b',borderTopLeftRadius:20,borderTopRightRadius:20,padding:18,gap:8},handle:{height:4,width:36,borderRadius:2,backgroundColor:'#666',alignSelf:'center'},sheetHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},sheetTitle:{color:'#fff',fontSize:17,fontWeight:'700',flex:1},subtle:{color:'#aaa',fontSize:12},audienceRow:{flexDirection:'row',alignItems:'center',paddingVertical:13,gap:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#444'},audienceTitle:{color:'#fff',fontSize:16,fontWeight:'600',marginBottom:4},captionInput:{color:'#fff',fontSize:17,minHeight:90,backgroundColor:'#292929',borderRadius:10,padding:12,textAlignVertical:'top'},done:{height:42,backgroundColor:'#fff',borderRadius:8,alignItems:'center',justifyContent:'center'}
});
