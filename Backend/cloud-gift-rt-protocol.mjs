const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseGiftFrame(raw,uid){
 if(typeof raw!=='string'||raw.length>8192)throw Error('Invalid frame');
 const frame=JSON.parse(raw);
 if(frame?.type!=='batch'||!Array.isArray(frame.items)||frame.items.length<1||frame.items.length>8)throw Error('Invalid batch');
 const seen=new Set();
 return frame.items.map(p=>{
  if(!p||typeof p.id!=='string'||!uuid.test(p.id)||seen.has(p.id.toLowerCase())||typeof p.recipientId!=='string'||!uuid.test(p.recipientId)||p.recipientId.toLowerCase()===uid.toLowerCase()||typeof p.giftId!=='string'||!p.giftId.trim()||p.giftId.length>200||!Number.isInteger(p.quantity)||p.quantity<1||p.quantity>100)throw Error('Invalid item');
  seen.add(p.id.toLowerCase());return {id:p.id.toLowerCase(),recipientId:p.recipientId,giftId:p.giftId,quantity:p.quantity};
 });
}
