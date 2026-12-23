import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, FlatList, Image, Pressable, StatusBar, ScrollView, Text, TextInput, View, useWindowDimensions, Platform, Keyboard } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { randomUUID } from 'expo-crypto';
import { Ionicons } from '@expo/vector-icons';
import { Skia, ImageFormat, matchFont, Canvas, Image as SkiaImage, ColorMatrix, useImage } from '@shopify/react-native-skia';
import LivexaColorPanel from './LivexaColorPanel';
import { videoColorDefaults, photoColorMatrix, videoColorEdited, type VideoColorState } from './VideoAdjustmentEngine';
import { supabase } from '../supabaseClient';
import { LivexaMentionSuggestions } from './LivexaMentions';
import { LivexaTagPicker, type LivexaTaggedPerson } from './LivexaTags';
import {draftFile, savePhotoDraft, deleteDraft, type DraftRecord} from './LivexaDraftEngine';
import StickerDrawer from './StickerDrawer';
import {stickerAsset} from './StickerCatalog';
import StickerInteractiveLayer from './StickerInteractiveLayer';

const fonts = { Classic:{fontFamily:"sans-serif",fontWeight:"normal",fontStyle:"normal"}, Strong:{fontFamily:"sans-serif",fontWeight:"bold",fontStyle:"normal"}, Elegance:{fontFamily:"serif",fontWeight:"normal",fontStyle:"italic"}, Retro:{fontFamily:"monospace",fontWeight:"normal",fontStyle:"normal"}, Vintage:{fontFamily:"serif",fontWeight:"bold",fontStyle:"normal"} } as const;
type Overlay = {stickerId?:string;id:string; rotation:number; text:string; color:string; size:number; x:number; y:number; font?:keyof typeof fonts};
const emptyOverlay: Overlay = {id:'',rotation:0,text:'',color:'#ffffff',size:6,x:.5,y:.5};
const neutral: VideoColorState = videoColorDefaults;
const GREEN = '#19F45B';
const BUCKET = 'livexa-photo-posts';
const MAX_BYTES = 10 * 1024 * 1024;
const supported: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
function detectImage(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP') return 'image/webp';
  return null;
}
type PhotoEdit={uri:string;baseUri:string;bytes?:Uint8Array;byteSize:number;layers:Overlay[];adjust:VideoColorState};
export default function PhotoCreateScreen({ onClose, onBackToCamera, initialUri, openGallery, owner, initialDraft, onDraftSaved }: { onClose: () => void; onBackToCamera: () => void; initialUri?: string | null; openGallery?: boolean; owner?: string; initialDraft?: DraftRecord | null; onDraftSaved?:()=>void }) {
  const restored=initialDraft&&initialDraft.owner===owner&&initialDraft.data.kind==='photo'?initialDraft:null;
  const restoredPhoto=restored?.data.kind==='photo'?restored.data:null;
  const { width } = useWindowDimensions();
  const [assets, setAssets] = useState<ImagePicker.ImagePickerAsset[]>(() => restored&&restoredPhoto?restoredPhoto.photos.map(p=>({uri:draftFile(restored,p.source),width:p.width,height:p.height,type:'image' as const})):initialUri?[{uri:initialUri,width:0,height:0,type:'image'}]:[]);
  const [edits,setEdits]=useState<Record<string,PhotoEdit>>(()=>{
    const result:Record<string,PhotoEdit>={};
    if(restored&&restoredPhoto)for(const p of restoredPhoto.photos){
      if(p.edit)result[draftFile(restored,p.source)]={uri:draftFile(restored,p.edit.final),baseUri:draftFile(restored,p.edit.base),byteSize:p.edit.byteSize,layers:p.edit.layers,adjust:p.edit.adjust};
    }
    return result;
  });
  const [adjust, setAdjust] = useState<VideoColorState>(neutral);
  const [overlay,setOverlay]=useState<Overlay>(emptyOverlay);
  const [stage,setStage]=useState({width:0,height:0});
  const [ratio,setRatio]=useState(1);
  const [layers,setLayers]=useState<Overlay[]>([]);
  const [selectedSticker,setSelectedSticker]=useState<string|null>(null);
  const liveLayers=useRef(layers); liveLayers.current=layers;
  const drag=useRef<{id:string; original:Overlay[]; base:Overlay; latest:Overlay; px:number;py:number;distance:number;angle:number;count:number;moved:boolean}|null>(null);
  const [bounds,setBounds]=useState<Record<string,{width:number;height:number}>>({});
  const [dragging,setDragging]=useState(false);
  const deleteTarget=useRef<View>(null); const deleteRect=useRef({x:0,y:0,w:0,h:0});
  const [overDelete,setOverDelete]=useState(false);
  const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
  const touchGeometry=(e:any)=>{const t=e.nativeEvent.touches;const a=t[0]??e.nativeEvent,b=t[1];return {count:b?2:1,x:b?(a.pageX+b.pageX)/2:a.pageX,y:b?(a.pageY+b.pageY)/2:a.pageY,distance:b?Math.max(1,Math.hypot(b.pageX-a.pageX,b.pageY-a.pageY)):1,angle:b?Math.atan2(b.pageY-a.pageY,b.pageX-a.pageX)*180/Math.PI:0};};
  const withLayer=(list:Overlay[],v:Overlay)=>v.text.trim()?list.some(x=>x.id===v.id)?list.map(x=>x.id===v.id?v:x):[...list,v]:list.filter(x=>x.id!==v.id);
  const frameW=Math.min(stage.width,stage.height*ratio);
  const frameH=frameW/ratio;
  const beginText=async(existing?:Overlay)=>{if(lock.current||!await flushStickerDraft())return;if(!existing&&layers.filter(v=>!v.stickerId).length>=8){Alert.alert('Text limit','Up to 8 text layers per photo.');return;}setOverlay(existing??{...emptyOverlay,id:randomUUID()});setPlaying(false);setPanel('text');};
  const [caption, setCaption] = useState(restoredPhoto?.caption??'');
  const [taggedPeople, setTaggedPeople] = useState<LivexaTaggedPerson[]>(restoredPhoto?.tags??[]);
  const [index, setIndex] = useState(restoredPhoto?.index??0);
  const activeUri=assets[index]?.uri;
  React.useEffect(()=>{setSelectedSticker(null);},[activeUri]);
  React.useEffect(()=>{setOverlay(emptyOverlay);setLayers(edits[activeUri]?.layers??[]);setAdjust(edits[activeUri]?.adjust??neutral);},[activeUri,edits]);
  React.useEffect(()=>{let alive=true; const uri=edits[activeUri]?.baseUri??activeUri; if(uri) Image.getSize(uri,(w,h)=>{if(alive&&w>0&&h>0)setRatio(w/h);},()=>{}); return ()=>{alive=false;};},[activeUri,edits]);
  const previewRef = useRef<FlatList<ImagePicker.ImagePickerAsset>>(null);
  const [step, setStep] = useState<'preview'|'editor'|'post'>(restoredPhoto?.stage??'preview');
  const [playing, setPlaying] = useState(false);
  const [panel,setPanel]=useState<'text'|'filters'|'adjust'|'order'|'stickers'|null>(null);
  const colorPanelOpen = panel==='filters'||panel==='adjust';
  const colorPreview = useImage(colorPanelOpen ? activeUri ?? null : null);
  const [busy, setBusy] = useState(false);
  const [savingDraft,setSavingDraft]=useState(false);
  const [status, setStatus] = useState('');
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const lock = useRef(false);
  const pending = useRef<{ userId: string; paths: string[]; caption: string; tagIds: string[] } | null>(null);
  const [retryOnly, setRetryOnly] = useState(false);
  const back = async () => {
    if (lock.current) return;
    if (pending.current) { Alert.alert('Publication pending', 'Retry to verify publication before leaving.'); return; }
    setPlaying(false);
    if (panel && step==='editor') {Keyboard.dismiss();setOverlay(emptyOverlay);setLayers(edits[activeUri]?.layers??[]);setAdjust(edits[activeUri]?.adjust??neutral);setPanel(null);return;}
    if(step==='editor'&&!await flushStickerDraft())return;
    if (step === 'post' && !publishedId) setStep('editor'); else if (step === 'editor') setStep('preview'); else if(publishedId) onClose(); else onBackToCamera();
  };
  React.useEffect(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; }); return () => sub.remove(); }, [step, publishedId, onClose, panel, activeUri, edits]);
  React.useEffect(() => {
    if (!playing || step !== 'editor' || assets.length < 2) return;
    const timer = setInterval(() => {
      const next = (index + 1) % assets.length;
      previewRef.current?.scrollToIndex({index: next, animated: true});
      setIndex(next);
    }, 3000);
    return () => clearInterval(timer);
  }, [playing, step, index, assets.length]);
  const pick = async (camera: boolean) => {
    if (lock.current || pending.current || assets.length >= 35) return;
    lock.current = true; setBusy(true);
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permission required', 'Allow access to select photos.'); return; }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: 1 };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true, selectionLimit: 35-assets.length, orderedSelection: true });
      if (!result.canceled) {
        const added = result.assets.filter(a => a.uri && (!a.fileSize || a.fileSize <= MAX_BYTES));
        if (added.length !== result.assets.length) Alert.alert('Photo size', 'Photos exceeding 10 MB were skipped.');
        setAssets(prev => [...prev, ...added.filter(a => !prev.some(p => p.uri === a.uri))].slice(0,35));
      }
    } catch(e) { Alert.alert('Photo selection failed', e instanceof Error ? e.message : 'Please try again.'); }
    finally { lock.current=false; setBusy(false); }
  };
  const didOpenGallery = useRef(false);
  React.useEffect(() => {
    if (openGallery && !restored && !didOpenGallery.current) { didOpenGallery.current=true; const timer=setTimeout(()=>void pick(false),250); return ()=>clearTimeout(timer); }
  }, [openGallery]);
  const applyEdit = async (nextAdjust=adjust,nextLayers=layers) => {
    const asset=assets[index]; if (!asset || lock.current) return false;
    lock.current=true; setBusy(true); setPlaying(false);
    try {
      // A reset with no overlays restores the original file, without another JPEG encode.
      if(!videoColorEdited(nextAdjust)&&!nextLayers.length){
        setEdits(prev=>{if(!prev[asset.uri])return prev;const next={...prev};delete next[asset.uri];return next;});
        return true;
      }
      const image=colorPanelOpen&&colorPreview?colorPreview:Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(asset.uri));
      if (!image) throw new Error('Cannot decode this photo.');
      const scale=Math.min(1,2048/Math.max(image.width(),image.height()));
      const w=Math.max(1,Math.round(image.width()*scale)), h=Math.max(1,Math.round(image.height()*scale));
      const surface=Skia.Surface.MakeOffscreen(w,h);
      if (!surface) throw new Error('Image rendering unavailable.');
      const paint=Skia.Paint();
      paint.setColorFilter(Skia.ColorFilter.MakeMatrix(photoColorMatrix(nextAdjust)));
      const canvas=surface.getCanvas(); canvas.clear(Skia.Color('white'));
      canvas.drawImageRect(image,Skia.XYWHRect(0,0,image.width(),image.height()),Skia.XYWHRect(0,0,w,h),paint);
      surface.flush();
      const baseUri='data:image/jpeg;base64,'+surface.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG,90);
      for (const nextOverlay of nextLayers) {
        if(nextOverlay.stickerId){
          const asset=stickerAsset(nextOverlay.stickerId); if(!asset)throw new Error('Sticker asset unavailable.');
          const data=Skia.Data.fromBase64(asset.png); const sticker=Skia.Image.MakeImageFromEncoded(data);
          if(!sticker)throw new Error('Sticker decode failed.');
          const side=Math.min(w,h)*nextOverlay.size/100;
          canvas.save();canvas.translate(w*nextOverlay.x,h*nextOverlay.y);canvas.rotate(nextOverlay.rotation,0,0);
          canvas.drawImageRect(sticker,Skia.XYWHRect(0,0,sticker.width(),sticker.height()),Skia.XYWHRect(-side/2,-side/2,side,side),Skia.Paint());canvas.restore();continue;
        }
        if (!nextOverlay.text.trim()) continue;
        const font=matchFont({...fonts[nextOverlay.font??"Classic"],fontSize:Math.min(w,h)*nextOverlay.size/100});
        const textPaint=Skia.Paint(); textPaint.setAntiAlias(true); textPaint.setColor(Skia.Color(nextOverlay.color));
        const shadow=Skia.Paint(); shadow.setAntiAlias(true); shadow.setColor(Skia.Color('rgba(0,0,0,0.65)'));
        const lines=nextOverlay.text.trim().split(/\n/).slice(0,4);
        const lineHeight=font.getSize()*1.25;
        canvas.save(); canvas.translate(w*nextOverlay.x,h*nextOverlay.y); canvas.rotate(nextOverlay.rotation,0,0);
        lines.forEach((line,i)=>{
          const tw=font.measureText(line).width;
          if(tw>w-8) throw new Error('Text too wide. Reduce size or split into lines.');
          const x=-tw/2;
          const y=-(lines.length-1)*lineHeight/2+font.getSize()*.32+i*lineHeight;
          canvas.drawText(line,x+2,y+2,shadow,font);canvas.drawText(line,x,y,textPaint,font);
        });
        canvas.restore();
      }
      surface.flush(); const snapshot=surface.makeImageSnapshot();
      const bytes=snapshot.encodeToBytes(ImageFormat.JPEG,90);
      if (!bytes.length || bytes.length>MAX_BYTES) throw new Error('Edited photo exceeds size limit.');
      // Bound retained encoded data to avoid unbounded memory on low-end phones.
      const total=Object.entries(edits).reduce((sum,[key,value])=>sum+(key===asset.uri?0:value.byteSize),bytes.length);
      if(total>24*1024*1024) throw new Error('Edited photo memory limit reached. Restore an edit or use fewer photos.');
      const uri='data:image/jpeg;base64,'+snapshot.encodeToBase64(ImageFormat.JPEG,90);
      setEdits(prev=>({...prev,[asset.uri]:{uri,baseUri,bytes,byteSize:bytes.length,layers:nextLayers.map(v=>({...v})),adjust:{...nextAdjust}}}));
      return true;
    } catch(e:any) { Alert.alert('Photo editing',String(e?.message??e).slice(0,250)); return false; }
    finally {lock.current=false;setBusy(false);}
  };
  // During the sticker drawer session, edit overlays only; compose once on Done.
  const saveStickerLayers=async(next:Overlay[])=>{if(lock.current)return false;liveLayers.current=next;setLayers(next);return true;};
  const flushStickerDraft=async()=>{if(lock.current)return false;const next=liveLayers.current;const before=edits[activeUri]?.layers??[];return JSON.stringify(next)===JSON.stringify(before)||await applyEdit(adjust,next);};
  const addSticker=(id:string)=>{if(lock.current)return;if(liveLayers.current.filter(v=>v.stickerId).length>=12){Alert.alert('Sticker limit','Up to 12 stickers per photo.');return;}const v:Overlay={...emptyOverlay,id:randomUUID(),stickerId:id,text:id,size:22};void saveStickerLayers([...liveLayers.current,v]);setSelectedSticker(v.id);};
  const removeSticker=async(id:string)=>{if(lock.current)return;if(await saveStickerLayers(liveLayers.current.filter(v=>v.id!==id)))setSelectedSticker(null);};
  const finishStickerDrawer=async()=>{if(lock.current)return;const next=liveLayers.current;const before=edits[activeUri]?.layers??[];if(JSON.stringify(next)!==JSON.stringify(before)&&!await applyEdit(adjust,next))return;setSelectedSticker(null);setPanel(null);};
  const saveDraft=async()=>{
    if(!owner||!onDraftSaved||lock.current||pending.current||publishedId||!assets.length||panel||dragging)return;
    if(JSON.stringify(liveLayers.current)!==JSON.stringify(edits[activeUri]?.layers??[])){
      Alert.alert('Finish editing','Apply the current photo edits before saving a draft.');return;
    }
    lock.current=true;setBusy(true);setSavingDraft(true);setPlaying(false);setStatus('Saving draft...');
    try{
      await savePhotoDraft(owner,{stage:step,photos:assets.map(asset=>{
        const edit=edits[asset.uri];
        return {sourceUri:asset.uri,width:asset.width,height:asset.height,edit:edit?{uri:edit.uri,baseUri:edit.baseUri,byteSize:edit.byteSize,layers:edit.layers,adjust:edit.adjust}:undefined};
      }),index,caption,tags:taggedPeople},restored?.id);
      onDraftSaved();
    }catch(e:any){Alert.alert('Draft not saved',String(e?.message??'Please retry.'));}
    finally{lock.current=false;setBusy(false);setSavingDraft(false);setStatus('');}
  };
  const publish = async () => {
    if (lock.current || publishedId || !assets.length) return;
    lock.current=true; setBusy(true);
    try {
      const {data: auth,error: authError} = await supabase.auth.getUser();
      if (authError || !auth.user || auth.user.is_anonymous) throw new Error('Sign in to publish photos.');
      const uid = auth.user.id;
      if (pending.current && pending.current.userId !== uid) throw new Error('Return to the account that started this post.');
      const {data: profile,error: profileError} = await supabase.from('profiles').select('id').eq('id',uid).maybeSingle();
      if (profileError || !profile) throw new Error('Your profile must be available before publishing.');
      if (!pending.current) {
        const batch = randomUUID(); const paths: string[] = [];
        for (let i=0;i<assets.length;i++) {
          setStatus(`Uploading photo ${i+1} of ${assets.length}`);
          const edited=edits[assets[i].uri];
          let buffer: ArrayBuffer;
          if (edited?.bytes) { const copy=new Uint8Array(edited.bytes.length); copy.set(edited.bytes); buffer=copy.buffer; }
          else { const response=await fetch(edited?.uri??assets[i].uri); if(!response.ok) throw new Error('Unable to read selected photo.'); buffer=await response.arrayBuffer(); }
          if (!buffer.byteLength || buffer.byteLength > MAX_BYTES) throw new Error(`Photo ${i+1} exceeds the 10 MB limit or is empty.`);
          const mime = detectImage(new Uint8Array(buffer));
          if (!mime) throw new Error(`Photo ${i+1}: select JPEG, PNG or WebP.`);
          const path = `${uid}/${batch}/${i}.${supported[mime]}`;
          const {error} = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType: mime, upsert: false });
          if (error) throw error;
          paths.push(path);
        }
        pending.current = {userId: uid, paths, caption: caption.trim(), tagIds: taggedPeople.map(person => person.target_id)}; setRetryOnly(true);
      }
      const request = pending.current;
      setStatus('Publishing photos...');
      // A lost RPC response must not cause a second post. Paths have unique DB constraints.
      const existing = await supabase.from('livexa_photo_post_items').select('post_id').eq('object_path',request.paths[0]).maybeSingle();
      if (existing.error) throw existing.error;
      let id = existing.data?.post_id;
      if (!id) {
        if (request.tagIds.length) {
          const {data,error} = await supabase.rpc('livexa_publish_tagged_photo', {
            p_expected_user_id: request.userId,
            p_paths: request.paths,
            p_caption: request.caption,
            p_target_ids: request.tagIds,
          });

          if (error) throw error;

          if (!data || typeof data.post_id !== 'string') {
            throw new Error('Publication confirmation unavailable. Retry to verify.');
          }

          id = data.post_id;

          if (Number(data.tagged_count ?? 0) < request.tagIds.length) {
            Alert.alert('Photos published', 'Some tags were unavailable or not permitted.');
          }
        } else {
          const {data,error} = await supabase.rpc('livexa_publish_photo_post',{p_paths:request.paths,p_caption:request.caption});
          if (error) throw error;
          if (typeof data !== 'string' || !data) throw new Error('Publication confirmation unavailable. Retry to verify.');
          id=data;
        }
      }
      pending.current=null; setRetryOnly(false); setPublishedId(id); setStatus('');
      if(restored&&owner){try{await deleteDraft(owner,restored.id);}catch{console.warn('[Drafts] Published photo draft cleanup failed');}}
    } catch(e:any) { setStatus(''); Alert.alert('Photo post', String(e?.message ?? 'Publishing failed. Please retry.').slice(0,300)); }
    finally { lock.current=false; setBusy(false); }
  };
  const btn = (label: string, action:()=>void, primary=false, disabled=false) => <Pressable disabled={busy||disabled} onPress={action} style={{padding:14,borderRadius:10,backgroundColor:primary?GREEN:'#252525',opacity:busy||disabled?0.5:1,alignItems:'center',flex:1}}><Text style={{color:primary?'#071008':'#fff',fontWeight:'700'}}>{label}</Text></Pressable>;
  return <View style={{flex:1,backgroundColor:'#101010',paddingTop:Math.max(12,StatusBar.currentHeight??0),paddingBottom:Platform.OS==='android'?52:12}}>
    <View style={{flexDirection:'row',alignItems:'center',padding:12,justifyContent:'space-between'}}>
      <Pressable disabled={busy} onPress={back} hitSlop={12}><Ionicons name="chevron-back" size={28} color="#fff"/></Pressable>
      <Text style={{color:'#fff',fontSize:18,fontWeight:'800'}}>{publishedId?'Published':step==='post'?'Photo Post':step==='editor'?'Photo mode':'Photo'}</Text>{panel==='text'?<Pressable disabled={busy} onPress={async()=>{Keyboard.dismiss();if(await applyEdit(adjust,withLayer(layers,overlay)))setPanel(null);}}><Text style={{color:'#fff',fontWeight:'800'}}>Done</Text></Pressable>:!panel&&!publishedId&&step!=='post'&&assets.length>0&&owner&&onDraftSaved?<Pressable accessibilityLabel="Save photo draft" disabled={busy||dragging} onPress={()=>void saveDraft()} hitSlop={7}><Text style={{color:GREEN,fontWeight:'800',fontSize:13}}>{savingDraft?'Saving...':'Draft'}</Text></Pressable>:<View style={{width:28}}/>}
    </View>
    {publishedId ? <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24,gap:12}}><Ionicons name="checkmark-circle" color={GREEN} size={70}/><Text style={{color:'#fff',fontSize:20,fontWeight:'700'}}>Photos published</Text><Text style={{color:'#bbb',textAlign:'center'}}>Saved securely. Feed and profile display will be enabled in the next integration phase.</Text><Pressable onPress={onClose} style={{backgroundColor:GREEN,padding:16,borderRadius:10}}><Text style={{fontWeight:'800',color:'#071008'}}>Done</Text></Pressable></View> : <>
      {assets.length ? <View onLayout={e=>setStage(e.nativeEvent.layout)} style={{flex:1,minHeight:100}}>{step==='editor'&&!playing?<View pointerEvents="none" style={{width:"100%",height:"100%"}}>{colorPanelOpen&&colorPreview&&stage.width>0&&stage.height>0?<Canvas style={{width:stage.width,height:stage.height}}><SkiaImage image={colorPreview} x={0} y={0} width={stage.width} height={stage.height} fit="contain"><ColorMatrix matrix={photoColorMatrix(adjust)}/></SkiaImage></Canvas>:<Image source={{uri:colorPanelOpen||panel==='text'||panel==='stickers'||dragging||!panel?(edits[activeUri]?.baseUri??activeUri):(edits[activeUri]?.uri??activeUri)}} resizeMode="contain" style={{width:'100%',height:'100%'}}/>}</View>:<FlatList ref={previewRef} key={step} data={assets} extraData={edits} initialScrollIndex={Math.min(index,assets.length-1)} onScrollBeginDrag={()=>setPlaying(false)} getItemLayout={(_,i)=>({length:width,offset:width*i,index:i})} horizontal scrollEnabled={!busy&&!panel&&!dragging} pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(a,i)=>`${a.uri}-${i}`} initialNumToRender={1} windowSize={3} maxToRenderPerBatch={2} onMomentumScrollEnd={e=>setIndex(Math.max(0,Math.min(assets.length-1,Math.round(e.nativeEvent.contentOffset.x/width))))} renderItem={({item})=><Image source={{uri:step==='editor'&&item.uri===activeUri&&(panel==='text'||dragging||(!panel&&!playing))?(edits[item.uri]?.baseUri??item.uri):(edits[item.uri]?.uri??item.uri)}} resizeMode="contain" style={{width,height:'100%'}}/>}/>}<Text style={{position:'absolute',right:step==='editor'?64:12,top:10,color:'#fff',backgroundColor:'#0009',padding:6,borderRadius:6}}>{Math.min(index+1,assets.length)} / {assets.length}</Text>{step==='editor'&&!playing&&frameW>0&&frameH>0&&(colorPanelOpen||panel==='text'||panel==='stickers'||!panel)&&<View pointerEvents={colorPanelOpen?'none':'box-none'} style={{position:'absolute',left:(stage.width-frameW)/2,top:(stage.height-frameH)/2,width:frameW,height:frameH}}>
      {(panel==='text'?layers.filter(v=>v.id!==overlay.id):layers).map(v=>v.stickerId?<StickerInteractiveLayer key={v.id} id={v.stickerId} pose={v} frameW={frameW} frameH={frameH} selected={selectedSticker===v.id&&panel!=='text'&&!colorPanelOpen} disabled={busy||panel==='text'||colorPanelOpen} onSelect={()=>setSelectedSticker(v.id)} onDelete={()=>void removeSticker(v.id)} onCommit={pose=>void saveStickerLayers(withLayer(liveLayers.current,{...v,...pose}))}/>:<View key={v.id} pointerEvents={colorPanelOpen||panel==='text'||panel==='stickers'?'none':'auto'}
        onStartShouldSetResponder={()=>!busy&&(!panel||(panel==='stickers'&&!!v.stickerId))} onMoveShouldSetResponder={()=>!busy&&(!panel||(panel==='stickers'&&!!v.stickerId))} onResponderTerminationRequest={()=>false}
        onResponderGrant={e=>{setSelectedSticker(v.stickerId?v.id:null);const g=touchGeometry(e);drag.current={id:v.id,original:liveLayers.current,base:v,latest:v,px:g.x,py:g.y,distance:g.distance,angle:g.angle,count:g.count,moved:false};setDragging(true);deleteTarget.current?.measureInWindow((x,y,w,h)=>{deleteRect.current={x,y,w,h};});}}
        onResponderMove={e=>{const d=drag.current;if(!d)return;const g=touchGeometry(e);if(g.count!==d.count){d.base=d.latest;d.px=g.x;d.py=g.y;d.distance=g.distance;d.angle=g.angle;d.count=g.count;d.moved=true;return;}const dx=g.x-d.px,dy=g.y-d.py;const factor=g.count===2?g.distance/d.distance:1;const turn=g.count===2?((g.angle-d.angle+540)%360)-180:0;if(!d.moved&&Math.hypot(dx,dy)<3&&Math.abs(factor-1)<.03&&Math.abs(turn)<3)return;d.moved=true;const next={...d.base,x:clamp(d.base.x+dx/frameW,.03,.97),y:clamp(d.base.y+dy/frameH,.03,.97),size:clamp(d.base.size*factor,d.base.stickerId?6:3,d.base.stickerId?65:15),rotation:((d.base.rotation+turn+540)%360)-180};d.latest=next;setLayers(withLayer(d.original,next));const r=deleteRect.current;setOverDelete(g.count===1&&g.x>=r.x&&g.x<=r.x+r.w&&g.y>=r.y&&g.y<=r.y+r.h);}}
        onResponderRelease={async e=>{const d=drag.current;drag.current=null;setOverDelete(false);if(!d){setDragging(false);return;}if(!d.moved){setDragging(false);if(!d.latest.stickerId)beginText(d.latest);return;}const r=deleteRect.current;const {pageX:x,pageY:y}=e.nativeEvent;const remove=d.count===1&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;const next=withLayer(d.original,remove?{...d.latest,text:''}:d.latest);setLayers(next);if(!await applyEdit(adjust,next))setLayers(d.original);setDragging(false);}}
        onResponderTerminate={()=>{const d=drag.current;drag.current=null;if(d)setLayers(d.original);setDragging(false);setOverDelete(false);}}
        style={{position:'absolute',left:v.x*frameW-(bounds[v.id]?.width??44)/2,top:v.y*frameH-(bounds[v.id]?.height??44)/2,maxWidth:frameW,minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',transform:[{rotate:`${v.rotation}deg`}]}} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setBounds(old=>old[v.id]?.width===width&&old[v.id]?.height===height?old:{...old,[v.id]:{width,height}});}}>
        <View pointerEvents="none" style={{alignItems:'center',justifyContent:'center'}}><Text style={{color:v.color,...fonts[v.font??'Classic'],fontSize:Math.min(frameW,frameH)*v.size/100,lineHeight:Math.min(frameW,frameH)*v.size/100*1.25,textAlign:'center',textShadowColor:'#000',textShadowRadius:2,includeFontPadding:false}}>{v.text.trim()}</Text></View></View>)}
      {panel==='text'&&<TextInput autoFocus multiline maxLength={100} editable={!busy} value={overlay.text} onChangeText={text=>setOverlay(v=>({...v,text:text.split('\n').slice(0,4).join('\n')}))} placeholder="Type text" placeholderTextColor="#ddd" style={{position:'absolute',left:0,width:frameW,top:Math.max(0,Math.min(frameH-64,overlay.y*frameH-32)),color:overlay.color,...fonts[overlay.font??'Classic'],fontSize:Math.max(8,Math.min(frameW,frameH)*overlay.size/100),textAlign:'center',textShadowColor:'#000',textShadowRadius:3,padding:0}}/>}
      </View>}{step==='editor'&&!panel&&!dragging&&<View style={{position:'absolute',right:8,top:18,gap:18,alignItems:'center'}}>{([{key:'text',icon:'text-outline',label:'Text'},{key:'filters',icon:'color-filter-outline',label:'Filters'},{key:'adjust',icon:'options-outline',label:'Adjust'},{key:'stickers',icon:'happy-outline',label:'Stickers'},{key:'order',icon:'albums-outline',label:'Order'}] as const).map(tool=><Pressable key={tool.key} disabled={busy} accessibilityLabel={tool.label} onPress={async()=>{if(tool.key==='text')void beginText();else if(await flushStickerDraft()){setPlaying(false);setSelectedSticker(null);setPanel(tool.key);}}} style={{alignItems:'center',width:48}}><View style={{backgroundColor:'#0009',borderRadius:22,padding:8}}><Ionicons name={tool.icon} size={24} color="white"/></View><Text style={{color:'white',fontSize:11,fontWeight:'600',textShadowColor:'#000',textShadowRadius:4}}>{tool.label}</Text></Pressable>)}</View>}{step==='editor'&&<View ref={deleteTarget} collapsable={false} pointerEvents="none" style={{position:'absolute',top:8,alignSelf:'center',width:100,height:48,alignItems:'center',justifyContent:'center',opacity:dragging?1:0,backgroundColor:overDelete?'#d32f2f':'#0009',borderRadius:12}}><Ionicons name="trash-outline" size={20} color="white"/><Text style={{color:'white',fontSize:11}}>Delete</Text></View>}</View> : <View style={{flex:1,justifyContent:'center',alignItems:'center',gap:12}}><Ionicons name="images-outline" size={64} color="#aaa"/><Text style={{color:'#fff'}}>Select up to 35 photos</Text><Text style={{color:'#aaa'}}>JPEG, PNG, WebP · 10 MB each</Text></View>}
      {step==='preview' ? <View style={{padding:12,gap:10}}>{assets.length>0&&<FlatList horizontal data={assets} keyExtractor={(a,i)=>`${a.uri}-${i}`} showsHorizontalScrollIndicator={false} style={{flexGrow:0}} renderItem={({item,index:i})=><Pressable disabled={busy} onPress={()=>{setIndex(i);previewRef.current?.scrollToIndex({index:i,animated:false});}} style={{marginRight:8,borderWidth:2,borderColor:index===i?GREEN:'transparent',borderRadius:8,overflow:'hidden'}}><Image source={{uri:edits[item.uri]?.uri??item.uri}} style={{width:56,height:70}}/><Text style={{position:'absolute',right:3,bottom:3,color:'#fff',backgroundColor:'#000a',padding:2}}>{i+1}</Text></Pressable>}/> }<View style={{flexDirection:'row',gap:10}}>{btn('Camera',()=>void pick(true),false,assets.length>=35)}{btn('Gallery',()=>void pick(false),false,assets.length>=35)}</View><View style={{flexDirection:'row',gap:10}}>{btn('Remove photo',()=>{const uri=assets[index]?.uri;setEdits(prev=>{const next={...prev};delete next[uri];return next;});setAssets(a=>a.filter((_,i)=>i!==index));setIndex(0);previewRef.current?.scrollToOffset({offset:0,animated:false});},false,!assets.length)}{btn('Next',()=>{setIndex(0);setStep('editor');},true,!assets.length)}</View></View> : step==='editor' ? <View style={{padding:10,gap:10}}>
      {colorPanelOpen?<LivexaColorPanel mode="photo" tab={panel==='adjust'?'Adjust':'Filters'} value={adjust} source={colorPreview}
        busy={busy} canApply={!!colorPreview} error={!colorPreview?'Photo preview loading or unavailable.':undefined}
        onTab={tab=>setPanel(tab==='Adjust'?'adjust':'filters')} onChange={setAdjust}
        onCancel={()=>{setAdjust(edits[activeUri]?.adjust??neutral);setPanel(null);}}
        onApply={()=>{void (async()=>{if(await applyEdit(adjust,liveLayers.current))setPanel(null);})()}}
      />:panel==='stickers'?<StickerDrawer disabled={busy} onPick={id=>void addSticker(id)} onClose={()=>void finishStickerDrawer()} onDelete={selectedSticker?()=>void removeSticker(selectedSticker):undefined}/>:panel ? <ScrollView style={{maxHeight:250,flexGrow:0}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10,padding:6}}>
        {panel!=='text'&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:'#fff',fontSize:16,fontWeight:'700',textTransform:'capitalize'}}>{panel}</Text><Pressable disabled={busy} onPress={()=>{setOverlay(emptyOverlay);setLayers(edits[activeUri]?.layers??[]);setAdjust(edits[activeUri]?.adjust??neutral);setPanel(null);}}><Ionicons name="close" size={25} color="white"/></Pressable></View>}
        {panel==='text'&&<><ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>{(Object.keys(fonts) as (keyof typeof fonts)[]).map(font=><Pressable key={font} onPress={()=>setOverlay(v=>({...v,font}))} style={{paddingHorizontal:12,paddingVertical:8,borderRadius:8,borderWidth:1,borderColor:(overlay.font??'Classic')===font?'white':'#555'}}><Text style={{color:'white',...fonts[font]}}>{font}</Text></Pressable>)}</ScrollView><ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9}}>{['#ffffff','#000000','#ff4545','#ff9e37','#ffdb45','#19F45B','#36c4e7','#5579ff','#ad68ff','#ff5c75'].map(color=><Pressable key={color} onPress={()=>setOverlay(v=>({...v,color}))} style={{width:28,height:28,borderRadius:14,backgroundColor:color,borderWidth:2,borderColor:overlay.color===color?GREEN:'#777'}}/>)}</ScrollView><View style={{flexDirection:'row',gap:8}}>{btn('A −',()=>setOverlay(v=>({...v,size:Math.max(3,v.size-1)})))}{btn('A +',()=>setOverlay(v=>({...v,size:Math.min(15,v.size+1)})))}</View></>}
        {panel==='order'&&<View style={{flexDirection:'row',gap:8}}>{[-1,1].map(delta=><React.Fragment key={delta}>{btn(delta<0?'Move left':'Move right',()=>{const n=index+delta;setAssets(a=>{const b=[...a];[b[n],b[index]]=[b[index],b[n]];return b;});setIndex(n);previewRef.current?.scrollToIndex({index:n,animated:false});},false,index+delta<0||index+delta>=assets.length)}</React.Fragment>)}</View>}
        {busy&&<ActivityIndicator color={GREEN}/>}
      </ScrollView>:<><FlatList horizontal data={assets} extraData={edits} keyExtractor={(a,i)=>`${a.uri}-${i}`} showsHorizontalScrollIndicator={false} style={{flexGrow:0}} renderItem={({item,index:i})=><Pressable disabled={busy} onPress={async()=>{if(!await flushStickerDraft())return;setPlaying(false);setIndex(i);previewRef.current?.scrollToIndex({index:i,animated:false});}} style={{marginRight:7,borderWidth:2,borderColor:index===i?GREEN:'transparent',borderRadius:6,overflow:'hidden'}}><Image source={{uri:edits[item.uri]?.uri??item.uri}} style={{width:44,height:58}}/><Text style={{position:'absolute',bottom:2,right:3,color:'#fff',backgroundColor:'#0009'}}>{i+1}</Text></Pressable>}/><View style={{flexDirection:'row',gap:10}}>{btn(playing?'Pause':'Preview',async()=>{if(playing){setPlaying(false);return;}if(await flushStickerDraft())setPlaying(true);},false,assets.length<2)}{btn('Next',async()=>{if(await flushStickerDraft()){setPlaying(false);setStep('post');}},true)}</View></>}
      </View> : <View style={{padding:16,gap:12}}><LivexaTagPicker selected={taggedPeople} onChange={setTaggedPeople} enabled={!busy&&!retryOnly}/><LivexaMentionSuggestions value={caption} onChangeText={setCaption} enabled={!busy&&!retryOnly} maxLength={220}/><TextInput editable={!busy&&!retryOnly} multiline maxLength={220} value={caption} onChangeText={setCaption} placeholder="Add caption, #hashtags or @mentions" placeholderTextColor="#888" style={{color:'#fff',backgroundColor:'#222',borderRadius:10,padding:12,minHeight:84,textAlignVertical:'top'}}/><Text style={{color:'#aaa',textAlign:'right'}}>{caption.length}/220</Text><Text style={{color:'#ddd'}}>Audience: Everyone signed in</Text>{busy&&<View style={{flexDirection:'row',gap:8,alignItems:'center'}}><ActivityIndicator color={GREEN}/><Text style={{color:'#fff'}}>{status||'Preparing...'}</Text></View>}<View style={{flexDirection:'row',gap:10}}>{!retryOnly&&owner&&onDraftSaved&&btn('Draft',()=>void saveDraft())}{btn(retryOnly?'Retry publication':'Post',()=>void publish(),true)}</View></View>}
    </>}
  </View>;
}
