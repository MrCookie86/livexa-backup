import {clamp, filterParameters, filterEdited, filterDefaults, type FilterState, type ColorMatrix} from './VideoFilterEngine';
export type AdjustmentState = {brightness:number; contrast:number; saturation:number; exposure:number; temperature:number; tint:number; highlights:number; shadows:number; sharpness:number; fade:number; vignette:number};
export const adjustmentDefaults:AdjustmentState={brightness:0,contrast:0,saturation:0,exposure:0,temperature:0,tint:0,highlights:0,shadows:0,sharpness:0,fade:0,vignette:0};
export type VideoColorState = FilterState & AdjustmentState;
export const videoColorDefaults:VideoColorState={...filterDefaults,...adjustmentDefaults};
export function adjustmentEdited(a:AdjustmentState){return !!(a.brightness||a.contrast||a.saturation||a.exposure||a.temperature||a.tint||a.highlights||a.shadows||a.sharpness||a.fade||a.vignette);}
export function videoColorEdited(f:VideoColorState){return filterEdited(f)||adjustmentEdited(f);}
// Preserve the existing preview/native bridge's 4x5 row-major normalized RGB matrix contract.
export function videoColorMatrix(f:VideoColorState):ColorMatrix {
 const p=filterParameters(f); const sat=p.saturation*(1+clamp(f.saturation,-100,100)/100);
 const c=1+clamp(f.contrast,-100,100)/150, exp=Math.pow(2,clamp(f.exposure,-100,100)/100);
 const offset=p.offset+clamp(f.brightness,-100,100)/200+(1-c)*.5;
 const m:number[]=[]; const l=[.2126,.7152,.0722];
 p.gains.forEach((gain,i)=>{for(let j=0;j<3;j++)m.push(((i===j?sat:0)+(1-sat)*l[j])*c*exp*gain);m.push(0,offset);});
 return [...m,0,0,0,1,0].map(v=>v===0?0:v);
}
export function adjustmentMatrix(a:AdjustmentState):ColorMatrix {return videoColorMatrix({...filterDefaults,...a});}

export function videoColorPipeline(f:VideoColorState):number[] {
 return [...videoColorMatrix(f), ...[f.temperature,f.tint,f.highlights,f.shadows].map(v=>clamp(v,-100,100)/100), ...[f.sharpness,f.fade,f.vignette].map(v=>clamp(v,0,100)/100)];
}

// PHOTO_COLOR_MATRIX_V1: preview and baked JPEG use this exact matrix.
// Only matrix-compatible adjustments are exposed in the photo editor.
export function photoColorMatrix(f:VideoColorState):ColorMatrix {
 const m=videoColorMatrix(f);
 const t=clamp(f.temperature,-100,100)/100;
 const tint=clamp(f.tint,-100,100)/100;
 const gains=[1+t*.15+tint*.06,1-tint*.12,1-t*.15+tint*.06];
 for(let i=0;i<3;i++)for(let j=0;j<5;j++)m[i*5+j]*=gains[i];
 return m;
}
