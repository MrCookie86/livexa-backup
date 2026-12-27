import { Image as ExpoImage } from 'expo-image';
import { File, Paths } from 'expo-file-system';

const LIMIT = 256 * 1024;
export function readGiftImageHeader(bytes: Uint8Array): { width: number; height: number; mime: string } | null {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0, height = 0, mime = '';
  const at = (i: number, s: string) => i + s.length <= bytes.length && [...s].every((c, n) => bytes[i+n] === c.charCodeAt(0));
  if (bytes.length >= 24 && bytes[0] === 137 && at(1,'PNG\r\n\x1a\n') && at(12,'IHDR')) {
    width = d.getUint32(16); height = d.getUint32(20); mime = 'image/png';
  } else if (bytes.length >= 30 && at(0,'RIFF') && at(8,'WEBP')) {
    mime = 'image/webp';
    if (at(12,'VP8X')) {
      width = 1 + bytes[24] + (bytes[25]<<8) + (bytes[26]<<16);
      height = 1 + bytes[27] + (bytes[28]<<8) + (bytes[29]<<16);
      if (bytes[20] & 2) return null; // no animated WebP inside a banner player
    } else if (at(12,'VP8L') && bytes[20] === 0x2f) {
      const bits = d.getUint32(21,true); width = (bits & 0x3fff)+1; height = ((bits>>>14)&0x3fff)+1;
    } else if (at(12,'VP8 ') && bytes[23]===0x9d && bytes[24]===1 && bytes[25]===0x2a) {
      width=d.getUint16(26,true)&0x3fff; height=d.getUint16(28,true)&0x3fff;
    }
  }
  return width > 0 && height > 0 && width <= 1024 && height <= 1024 ? {width,height,mime} : null;
}
function encodeBase64(bytes: Uint8Array) {
  const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let result='';
  for(let i=0;i<bytes.length;i+=3){
    const a=bytes[i],b=bytes[i+1]??0,c=bytes[i+2]??0;
    result+=abc[a>>>2]+abc[((a&3)<<4)|(b>>>4)]+(i+1<bytes.length?abc[((b&15)<<2)|(c>>>6)]:'=')+(i+2<bytes.length?abc[c&63]:'=');
  }
  return result;
}
// Never fetch a second copy, never accept arbitrary filesystem paths.
// The URI comes exclusively from the authenticated gift catalog, and must
// already have been loaded into Expo Image's app-private thumbnail cache.
export async function loadCachedRemoteGiftLottie(uri: string) {
  if (!uri.startsWith('https://')) return null;
  const cached = await ExpoImage.getCachePathAsync(uri);
  if (!cached) return null;
  const fileUri = cached.startsWith('file://') ? cached : 'file://' + cached;
  const base = Paths.cache.uri.replace(/\/+$/,'') + '/';
  if (!fileUri.startsWith(base) || fileUri.includes('..')) return null;
  const file = new File(fileUri);
  if (!file.exists || file.size <= 0 || file.size > LIMIT) return null;
  const bytes = await file.bytes();
  if (bytes.length > LIMIT) return null;
  const info = readGiftImageHeader(bytes);
  if (!info) return null;
  const { width:w,height:h,mime } = info;
  const scale = 112 / Math.max(w,h) * 100;
  const prop = (k: unknown) => ({ a:0,k });
  const s=(v:number)=>[scale*v,scale*v,100];
  return {v:'5.9.0',fr:30,ip:0,op:42,w:144,h:144,nm:'LIVEXA cached gift icon',ddd:0,
    assets:[{id:'gift_image',w,h,e:1,u:'',p:'data:'+mime+';base64,'+encodeBase64(bytes)}],
    layers:[{ddd:0,ind:1,ty:2,nm:'gift',refId:'gift_image',sr:1,ks:{
      o:prop(100),r:prop(0),p:prop([72,72,0]),a:prop([w/2,h/2,0]),
      s:{a:1,k:[{t:0,s:s(.7),e:s(1.08),i:{x:.65,y:1},o:{x:.35,y:0}},{t:12,s:s(1.08),e:s(1),i:{x:.65,y:1},o:{x:.35,y:0}},{t:30,s:s(1)},{t:42,s:s(1)}]}},
      ao:0,ip:0,op:42,st:0,bm:0}]};
}
