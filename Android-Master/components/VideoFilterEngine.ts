export const filterNames = ['Original','Natural','Portrait','Warm','Cool','Cinematic','Vintage','B&W'] as const;
export type FilterName = typeof filterNames[number];
export type FilterState = { name: FilterName; intensity: number };
export type ColorMatrix = number[];
export const filterDefaults: FilterState = {name:'Original',intensity:100};
const presets: Record<FilterName, readonly [number,number,number,number,number]> = {Original:[1,1,1,1,0],Natural:[1.04,1.02,1,1.08,.015],Portrait:[1.04,1.01,.98,.93,.025],Warm:[1.12,1.02,.86,1.05,0],Cool:[.9,1.01,1.12,1.03,0],Cinematic:[1.04,1.01,.92,.75,-.025],Vintage:[1.08,.99,.83,.65,.04],'B&W':[1,1,1,0,0]};
export const clamp = (n:number,min:number,max:number) => Number.isFinite(n)?Math.max(min,Math.min(max,n)):0;
export const identityMatrix = ():ColorMatrix => [1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0];
export function filterParameters(f:FilterState) {
 const [r,g,b,s,o]=presets[f.name] || presets.Original; const k=clamp(f.intensity,0,100)/100;
 return {gains:[r,g,b].map(x=>1+(x-1)*k), saturation:1+(s-1)*k, offset:o*k};
}
export function filterEdited(f:FilterState){return f.name!=='Original'&&clamp(f.intensity,0,100)!==0;}
export function filterMatrix(f:FilterState):ColorMatrix {
 const {gains,saturation:s,offset}=filterParameters(f); const l=[.2126,.7152,.0722]; const m:number[]=[];
 gains.forEach((gain,i)=>{for(let j=0;j<3;j++)m.push(((i===j?s:0)+(1-s)*l[j])*gain);m.push(0,offset);});
 return [...m,0,0,0,1,0].map(v=>v===0?0:v);
}
