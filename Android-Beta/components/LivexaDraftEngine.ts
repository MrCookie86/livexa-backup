import { randomUUID } from 'expo-crypto';
import { supabase } from '../supabaseClient';
import { filterNames } from './VideoFilterEngine';
import { videoColorDefaults, type VideoColorState } from './VideoAdjustmentEngine';
import type { LivexaTaggedPerson } from './LivexaTags';
import { getDraftFileSystem, type DraftFileSystem } from './LivexaDraftFiles';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILE=/^[a-z0-9-]{1,75}\.(jpg|png|webp|mp4|mov|m4v)$/;
const DIR=/^([0-9a-f-]{36})_([0-9a-f-]{36})$/i;
const MAX_DRAFT_BYTES=512*1024*1024;
const MAX_DRAFTS=30;
const FONT_NAMES=['Classic','Strong','Elegance','Retro','Vintage'] as const;
type LayerFields={stickerId?:string;rotation:number;text:string;color:string;size:number;x:number;y:number};
export type DraftPhotoLayer=LayerFields & {id:string;font?:typeof FONT_NAMES[number]};
export type DraftVideoLayer=LayerFields & {id:number;font:typeof FONT_NAMES[number]};
export type DraftPostFields={caption:string;tags:LivexaTaggedPerson[];coverTime:number|null};
export type PhotoDraftEdit={final:string;base:string;byteSize:number;layers:DraftPhotoLayer[];adjust:VideoColorState};
export type DraftPhoto={source:string;width:number;height:number;edit?:PhotoDraftEdit};
export type DraftPhotoData={kind:'photo';stage:'preview'|'editor'|'post';photos:DraftPhoto[];index:number;caption:string;tags:LivexaTaggedPerson[]};
export type DraftVideoData={kind:'video';stage:'editor'|'post';source:string;output?:string;thumbnail?:string;color:VideoColorState;layers:DraftVideoLayer[];post:DraftPostFields};
type DraftData=DraftPhotoData|DraftVideoData;
type Manifest={version:1;id:string;revision:string;owner:string;updatedAt:number;bytes:number;data:DraftData};
export type DraftRecord=Manifest&{directory:string};
export type VideoDraftInput={stage:'editor'|'post';sourceUri:string;outputUri?:string;thumbnailUri?:string;color:VideoColorState;layers:DraftVideoLayer[];post?:DraftPostFields};
export type PhotoDraftInput={stage:'preview'|'editor'|'post';photos:Array<{sourceUri:string;width:number;height:number;edit?:{uri:string;baseUri:string;byteSize:number;layers:DraftPhotoLayer[];adjust:VideoColorState}}>;index:number;caption:string;tags:LivexaTaggedPerson[]};
type Attachment={name:string;uri:string};
const writes=new Set<string>();
const defaultPost:DraftPostFields={caption:'',tags:[],coverTime:null};

function checkOwner(owner:string){if(!UUID.test(owner))throw new Error('Sign in to use drafts.');}
async function requireOwner(owner:string){
  checkOwner(owner);
  const {data,error}=await supabase.auth.getSession();
  if(error||!data.session||data.session.user.id!==owner||data.session.user.is_anonymous)throw new Error('Return to the account that owns this draft.');
}
function fsAndRoot(owner:string){
  checkOwner(owner);
  const fs=getDraftFileSystem();
  return {fs,root:fs.documentDirectory+'livexa-drafts-v1/'+owner+'/'};
}
function colorSafe(v:any):VideoColorState{
  const next={...videoColorDefaults};
  if(!v||typeof v!=='object')return next;
  if(filterNames.includes(v.name))next.name=v.name;
  for(const key of Object.keys(videoColorDefaults) as (keyof VideoColorState)[]){
    if(key==='name')continue;
    const min=['intensity','sharpness','fade','vignette'].includes(key)?0:-100;
    if(typeof v[key]==='number'&&Number.isFinite(v[key]))next[key]=Math.max(min,Math.min(100,v[key]));
  }
  return next;
}
function localName(name:unknown):string{
  if(typeof name!=='string'||!FILE.test(name))throw new Error('Draft media name is invalid.');
  return name;
}
function tagSafe(v:any):LivexaTaggedPerson[]{
  return Array.isArray(v)?v.filter(item=>item&&typeof item==='object'&&UUID.test(String(item.target_id??''))).slice(0,20):[];
}
function captionSafe(v:any){return typeof v==='string'?v.slice(0,220):'';}
function layersSafe<T extends DraftPhotoLayer|DraftVideoLayer>(v:any,video:boolean):T[]{
  if(!Array.isArray(v))return [];
  const ids=new Set<any>();
  return v.filter(x=>{
    if(!x||typeof x!=='object'||(video?!(Number.isInteger(x.id)&&x.id>0):typeof x.id!=='string')||ids.has(x.id))return false;
    if(typeof x.text!=='string'||x.text.length>500||typeof x.color!=='string'||!/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(x.color))return false;
    if(![x.rotation,x.size,x.x,x.y].every(Number.isFinite)||x.size<0||x.size>100||x.x<0||x.x>1||x.y<0||x.y>1)return false;
    if(x.font!=null&&!FONT_NAMES.includes(x.font))return false;
    if(video&&!x.font)return false;
    if(x.stickerId!=null&&(typeof x.stickerId!=='string'||x.stickerId.length>160))return false;
    ids.add(x.id);return true;
  }).slice(0,100) as T[];
}
function postSafe(v:any):DraftPostFields{
  return {caption:captionSafe(v?.caption),tags:tagSafe(v?.tags),coverTime:typeof v?.coverTime==='number'&&Number.isFinite(v.coverTime)&&v.coverTime>=0?v.coverTime:null};
}
function parseManifest(raw:string,owner:string,folder:string):Manifest{
  if(raw.length>300000)throw new Error('Draft metadata is too large.');
  const m=JSON.parse(raw);
  if(m?.version!==1||m.owner!==owner||!UUID.test(m.id)||!UUID.test(m.revision)||folder!==m.id+'_'+m.revision||
    !Number.isFinite(m.updatedAt)||!Number.isFinite(m.bytes)||m.bytes<=0||m.bytes>MAX_DRAFT_BYTES)throw new Error('Draft metadata is invalid.');
  const d=m.data;
  if(d?.kind==='photo'&&['preview','editor','post'].includes(d.stage)&&Array.isArray(d.photos)&&d.photos.length>0&&d.photos.length<=35){
    const photos:DraftPhoto[]=d.photos.map((p:any)=>{
      const result:DraftPhoto={source:localName(p.source),width:Math.max(0,Number(p.width)||0),height:Math.max(0,Number(p.height)||0)};
      if(p.edit){
        if(!Number.isFinite(p.edit.byteSize)||p.edit.byteSize<=0||p.edit.byteSize>10*1024*1024)throw new Error('Draft photo size is invalid.');
        result.edit={final:localName(p.edit.final),base:localName(p.edit.base),byteSize:p.edit.byteSize,layers:layersSafe<DraftPhotoLayer>(p.edit.layers,false),adjust:colorSafe(p.edit.adjust)};
      }
      return result;
    });
    return {...m,data:{kind:'photo',stage:d.stage,photos,index:Math.max(0,Math.min(photos.length-1,Math.trunc(Number(d.index)||0))),caption:captionSafe(d.caption),tags:tagSafe(d.tags)}};
  }
  if(d?.kind==='video'&&['editor','post'].includes(d.stage)){
    const output=d.output?localName(d.output):undefined;
    if(d.stage==='post'&&!output)throw new Error('Draft output video is missing.');
    return {...m,data:{kind:'video',stage:d.stage,source:localName(d.source),output,thumbnail:d.thumbnail?localName(d.thumbnail):undefined,color:colorSafe(d.color),layers:layersSafe<DraftVideoLayer>(d.layers,true),post:postSafe(d.post)}};
  }
  throw new Error('Unknown draft format.');
}
export function draftFile(record:DraftRecord,name:string):string{return record.directory+localName(name);}
function attachmentNames(d:DraftData):string[]{
  if(d.kind==='video')return Array.from(new Set([d.source,d.output,d.thumbnail].filter((n):n is string=>!!n)));
  return Array.from(new Set(d.photos.flatMap(p=>p.edit?[p.source,p.edit.base,p.edit.final]:[p.source])));
}
async function readRecords(fs:DraftFileSystem,root:string,owner:string):Promise<{records:DraftRecord[];folders:string[]}>{
  const info=await fs.getInfoAsync(root);
  if(!info.exists)return {records:[],folders:[]};
  const folders=(await fs.readDirectoryAsync(root)).filter(n=>DIR.test(n));
  const records:DraftRecord[]=[];
  for(const name of folders){
    try{
      const directory=root+name+'/';
      const m=parseManifest(await fs.readAsStringAsync(directory+'manifest.json'),owner,name);
      records.push({...m,directory});
    }catch{console.warn('[Drafts] Unreadable draft skipped');}
  }
  records.sort((a,b)=>b.updatedAt-a.updatedAt||b.revision.localeCompare(a.revision));
  return {records,folders};
}
function latest(records:DraftRecord[]):DraftRecord[]{
  const seen=new Set<string>();
  return records.filter(r=>{if(seen.has(r.id))return false;seen.add(r.id);return true;});
}
export async function listDrafts(owner:string):Promise<DraftRecord[]>{
  await requireOwner(owner);
  const {fs,root}=fsAndRoot(owner);
  const records=latest((await readRecords(fs,root,owner)).records);
  await requireOwner(owner);
  return records;
}
export async function openDraft(owner:string,id:string):Promise<DraftRecord>{
  const records=await listDrafts(owner);
  const record=records.find(d=>d.id===id);
  if(!record)throw new Error('This draft is no longer available.');
  const {fs}=fsAndRoot(owner);
  for(const name of attachmentNames(record.data)){
    const info=await fs.getInfoAsync(draftFile(record,name));
    if(!info.exists||info.isDirectory||!(Number(info.size)>0))throw new Error('A saved media file is missing. This draft cannot be opened.');
  }
  await requireOwner(owner);
  return record;
}
async function storeFile(fs:DraftFileSystem,a:Attachment,dir:string,remaining:number):Promise<number>{
  const to=dir+localName(a.name);
  const dataPrefix='data:image/jpeg;base64,';
  if(a.uri.startsWith(dataPrefix)){
    const content=a.uri.slice(dataPrefix.length);
    if(content.length*0.75>remaining+3)throw new Error('Draft exceeds the 512 MB storage limit.');
    await fs.writeAsStringAsync(to,content,{encoding:fs.EncodingType.Base64});
  }else{
    if(!/^(file|content):\/\//i.test(a.uri))throw new Error('Only local media can be saved as a draft.');
    const source=await fs.getInfoAsync(a.uri);
    if(!source.exists||source.isDirectory)throw new Error('Original media is no longer available.');
    if(Number(source.size)>remaining)throw new Error('Draft exceeds the 512 MB storage limit.');
    await fs.copyAsync({from:a.uri,to});
  }
  const info=await fs.getInfoAsync(to);
  const size=Number(info.size);
  if(!info.exists||info.isDirectory||!Number.isFinite(size)||size<=0||size>remaining)throw new Error('Could not store the draft media.');
  return size;
}
async function save(owner:string,data:DraftData,attachments:Attachment[],priorId?:string):Promise<DraftRecord>{
  await requireOwner(owner);
  if(writes.has(owner))throw new Error('Please wait for the current draft operation.');
  writes.add(owner);
  try{
    const {fs,root}=fsAndRoot(owner);
    if(!(await fs.getInfoAsync(root)).exists)await fs.makeDirectoryAsync(root,{intermediates:true});
    const existing=await readRecords(fs,root,owner);
    const id=priorId&&UUID.test(priorId)?priorId:randomUUID();
    if(priorId&&!existing.records.some(d=>d.id===priorId))throw new Error('The original draft is no longer available.');
    if(!priorId&&latest(existing.records).length>=MAX_DRAFTS)throw new Error('Delete an old draft before saving more than 30 drafts.');
    // Recover only abandoned staging folders, never a committed draft.
    for(const name of await fs.readDirectoryAsync(root)){
      if(!/^\.pending-[0-9a-f-]{36}$/i.test(name))continue;
      try{const info=await fs.getInfoAsync(root+name);if(Number(info.modificationTime)>0&&Date.now()/1000-Number(info.modificationTime)>86400)await fs.deleteAsync(root+name,{idempotent:true});}catch{}
    }
    const revision=randomUUID(),folder=id+'_'+revision,staging=root+'.pending-'+revision+'/',directory=root+folder+'/';
    await fs.makeDirectoryAsync(staging,{intermediates:false});
    let committed=false;
    try{
      let bytes=0;
      for(const a of attachments){
        const free=await fs.getFreeDiskStorageAsync();
        if(!Number.isFinite(free)||free<32*1024*1024)throw new Error('Not enough storage space to save a draft.');
        try{bytes+=await storeFile(fs,a,staging,Math.min(MAX_DRAFT_BYTES-bytes,free-32*1024*1024));}
        catch(error){
          if(data.kind==='video'&&a.name===data.thumbnail){
            data.thumbnail=undefined;
            try{await fs.deleteAsync(staging+a.name,{idempotent:true});}catch{}
          }else throw error;
        }
      }
      const manifest:Manifest={version:1,id,revision,owner,updatedAt:Date.now(),bytes,data};
      const normalized=parseManifest(JSON.stringify(manifest),owner,folder);
      await fs.writeAsStringAsync(staging+'manifest.json',JSON.stringify(normalized));
      await requireOwner(owner);
      await fs.moveAsync({from:staging,to:directory});
      committed=true;
      // Never delete the previous revision until the replacement has committed.
      for(const old of existing.records.filter(r=>r.id===id)){
        try{await fs.deleteAsync(old.directory,{idempotent:true});}catch{console.warn('[Drafts] Old revision cleanup deferred');}
      }
      return {...normalized,directory};
    }finally{if(!committed)try{await fs.deleteAsync(staging,{idempotent:true});}catch{}}
  }finally{writes.delete(owner);}
}
function videoExt(uri:string){return uri.split('?')[0].match(/\.(mp4|mov|m4v)$/i)?.[1].toLowerCase()??'mp4';}
function photoExt(uri:string){const ext=uri.split('?')[0].match(/\.(jpg|jpeg|png|webp)$/i)?.[1].toLowerCase();return ext==='jpeg'?'jpg':ext??'jpg';}
export async function saveVideoDraft(owner:string,input:VideoDraftInput,priorId?:string){
  const source='source.'+videoExt(input.sourceUri);
  const files:Attachment[]=[{name:source,uri:input.sourceUri}];
  let output:string|undefined;
  if(input.stage==='post'){
    if(!input.outputUri)throw new Error('Prepared video is missing.');
    output=input.outputUri===input.sourceUri?source:'output.'+videoExt(input.outputUri);
    if(output!==source)files.push({name:output,uri:input.outputUri});
  }
  let thumbnail:string|undefined;
  if(input.thumbnailUri){thumbnail='thumb.jpg';files.push({name:thumbnail,uri:input.thumbnailUri});}
  return save(owner,{kind:'video',stage:input.stage,source,output,thumbnail,color:colorSafe(input.color),layers:input.layers,post:input.post??defaultPost},files,priorId);
}
export async function savePhotoDraft(owner:string,input:PhotoDraftInput,priorId?:string){
  if(!input.photos.length||input.photos.length>35)throw new Error('Select photos to save.');
  const files:Attachment[]=[];
  const photos:DraftPhoto[]=input.photos.map((p,i)=>{
    const source='photo-'+i+'.'+photoExt(p.sourceUri);
    files.push({name:source,uri:p.sourceUri});
    const result:DraftPhoto={source,width:p.width,height:p.height};
    if(p.edit){
      const final='edit-'+i+'.jpg',base='base-'+i+'.jpg';
      files.push({name:final,uri:p.edit.uri},{name:base,uri:p.edit.baseUri});
      result.edit={final,base,byteSize:p.edit.byteSize,layers:p.edit.layers,adjust:p.edit.adjust};
    }
    return result;
  });
  return save(owner,{kind:'photo',stage:input.stage,photos,index:input.index,caption:input.caption,tags:input.tags},files,priorId);
}
export async function deleteDraft(owner:string,id:string):Promise<void>{
  await requireOwner(owner);
  if(!UUID.test(id))throw new Error('Invalid draft ID.');
  if(writes.has(owner))throw new Error('Please wait for the current draft operation.');
  writes.add(owner);
  try{
    const {fs,root}=fsAndRoot(owner);
    const info=await fs.getInfoAsync(root);
    if(!info.exists)return;
    for(const name of await fs.readDirectoryAsync(root)){
      if(DIR.test(name)&&name.startsWith(id+'_'))await fs.deleteAsync(root+name+'/',{idempotent:true});
    }
  }finally{writes.delete(owner);}
}
