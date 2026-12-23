#!/usr/bin/env node
/*
 * Read-only GIF validator for Live Social. Uses only Node built-ins.
 * Checks actual encoded GIF frames, transparency flags and duration; it does
 * not decode pixel LZW or guarantee device-specific Android playback.
 * Run: node tools/check-gift-gifs.cjs
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const project = process.cwd();
const registry = path.join(project, 'components', 'CinematicGiftAssetRegistry-V7R3.ts');
if (!fs.existsSync(registry)) {
  console.error('Run this from the LiveSocial-New project root.');
  process.exit(2);
}
const source = fs.readFileSync(registry, 'utf8');
const assetNames = new Set();
const regex = /(?:from\s+|require\s*\(\s*)['"]\.\.\/assets\/([^'"\n]+\.gif)['"]/gi;
for (const match of source.matchAll(regex)) assetNames.add(match[1]);
if (!assetNames.size) { console.error('No GIF references found in registry.'); process.exit(2); }

function scanGif(buffer) {
  let offset = 0;
  function bytes(n) { if (offset + n > buffer.length) throw Error(`Truncated at byte ${offset}`); const prev = offset; offset += n; return prev; }
  function u8() { return buffer[bytes(1)]; }
  function u16() { const p=bytes(2); return buffer.readUInt16LE(p); }
  function skipSubBlocks() { for (;;) { const size=u8(); if (!size) break; bytes(size); } }
  const magic = buffer.toString('ascii', bytes(6), offset);
  if (magic !== 'GIF89a' && magic !== 'GIF87a') throw Error('Not a GIF87a/GIF89a file');
  const width=u16(), height=u16(), packed=u8();
  u8(); u8();
  if (packed & 0x80) bytes(3 * (1 << ((packed & 7) + 1)));
  let frameCount=0, transparentFrames=0, totalCentiseconds=0, zeroDelayFrames=0, loops=null;
  let gceTransparency=false, gceDelay=0;
  let sawTrailer=false;
  while (offset < buffer.length) {
    const marker=u8();
    if (marker===0x3B) { sawTrailer=true; break; }
    if (marker===0x21) {
      const extension=u8();
      if (extension===0xF9) {
        const length=u8();
        if (length!==4) throw Error('Invalid Graphic Control Extension');
        const flags=u8();
        gceDelay=u16();
        u8();
        if (u8()!==0) throw Error('Bad Graphic Control terminator');
        gceTransparency=!!(flags & 1);
      } else if (extension===0xFF) {
        const length=u8();
        const id=buffer.toString('ascii', bytes(length),offset);
        if (id.startsWith('NETSCAPE') && offset+5<=buffer.length && buffer[offset]===3 && buffer[offset+1]===1)
          loops=buffer.readUInt16LE(offset+2);
        skipSubBlocks();
      } else { skipSubBlocks(); }
    } else if (marker===0x2C) {
      bytes(8);
      const flags=u8();
      if (flags & 0x80) bytes(3*(1<<((flags & 7)+1)));
      u8();
      skipSubBlocks();
      frameCount++;
      if (gceTransparency) transparentFrames++;
      totalCentiseconds+=gceDelay;
      if (gceDelay===0) zeroDelayFrames++;
      gceTransparency=false; gceDelay=0;
    } else throw Error('Invalid GIF block marker 0x'+marker.toString(16)+' at '+(offset-1));
  }
  if (!sawTrailer) throw Error('No GIF trailer found');
  return {width,height,frameCount,transparentFrames,ms:totalCentiseconds*10,zeroDelayFrames,loops};
}
let critical=0, warnings=0;
console.log('Live Social transparent GIF validation (read-only)');
for (const name of [...assetNames].sort()) {
  const file = path.join(project, 'assets', name);
  if (!fs.existsSync(file)) { console.log(`ERROR  ${name}: asset missing`); critical++; continue; }
  try {
    const data=fs.readFileSync(file);
    const v=scanGif(data);
    const status=[];
    if (v.frameCount<2) { status.push('NOT ANIMATED'); critical++; }
    if (v.transparentFrames===0) { status.push('NO TRANSPARENT FRAMES FLAG'); warnings++; }
    if (v.ms<=0) { status.push('NO GIF FRAME TIMING'); critical++; }
    if (v.zeroDelayFrames>0) { status.push(`${v.zeroDelayFrames} zero-delay frames`); warnings++; }
    const frameBytes=v.width*v.height*4*v.frameCount;
    if (frameBytes>128*1024*1024) { status.push('ANDROID MEMORY RISK'); warnings++; }
    if (data.length>20*1024*1024) { status.push('LARGE GIF'); warnings++; }
    console.log(`${status.some(x => x==='NOT ANIMATED'||x==='NO GIF FRAME TIMING')?'ERROR':status.length?'WARN ':'OK   '} ${name} | ${v.width}x${v.height} | ${v.frameCount} frames | ${(v.ms/1000).toFixed(2)}s | ${v.transparentFrames} transparency-flag frames | ${(data.length/1048576).toFixed(2)}MiB | ${status.join('; ')}`);
  } catch(e) { console.log(`ERROR ${name}: ${e.message}`); critical++; }
}
console.log(`Done. Critical errors: ${critical}; Warnings: ${warnings}.`);
console.log('Passing this check does NOT prove Android GIF decoding/playback.');
process.exit(critical?1:0);
