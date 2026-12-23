import { digest } from './auth.mjs';
const MAX=5500000;
const ascii=(a,i,n)=>String.fromCharCode(...a.subarray(i,i+n));
function sizeOf(a,mime){
 const v=new DataView(a.buffer,a.byteOffset,a.byteLength);
 if(mime==='image/png'&&a.length>=33&&a.slice(0,8).join(',')==='137,80,78,71,13,10,26,10'&&ascii(a,12,4)==='IHDR')return [v.getUint32(16),v.getUint32(20)];
 if(mime==='image/jpeg'&&a.length>4&&a[0]===255&&a[1]===216){
  for(let i=2;i+4<a.length;){
   if(a[i++]!==255)return null;while(a[i]===255)i++;
   const marker=a[i++];if(marker===0xda||marker===0xd9)return null;
   if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
   if(i+2>a.length)return null;const n=v.getUint16(i);if(n<2||i+n>a.length)return null;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&n>=8)return [v.getUint16(i+5),v.getUint16(i+3)];
   i+=n;
  }
 }
 if(mime==='image/webp'&&a.length>=30&&ascii(a,0,4)==='RIFF'&&ascii(a,8,4)==='WEBP'){
  const kind=ascii(a,12,4);
  if(kind==='VP8X')return [1+a[24]+(a[25]<<8)+(a[26]<<16),1+a[27]+(a[28]<<8)+(a[29]<<16)];
  if(kind==='VP8 '&&a[23]===157&&a[24]===1&&a[25]===42)return [v.getUint16(26,true)&16383,v.getUint16(28,true)&16383];
  if(kind==='VP8L'&&a[20]===47){const b=v.getUint32(21,true);return [1+(b&16383),1+((b>>>14)&16383)];}
 }
 return null;
}
export async function validateImageBytes(bytes,mime){
 if(!(bytes instanceof Uint8Array)||!['image/png','image/jpeg','image/webp'].includes(mime)||!bytes.length||bytes.length>MAX)return null;
 const size=sizeOf(bytes,mime);if(!size||!size[0]||!size[1]||size[0]*size[1]>16000000)return null;
 return {bytes,mime,id:await digest(bytes)};
}
export async function parseImage(data){
 if(typeof data!=='string'||data.length>7400000)return null;
 const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
 if(!match)return null;
 try{
  const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
  return await validateImageBytes(bytes,match[1]);
 }catch{return null;}
}
export const mediaKey=(uid,id)=>'studio/'+uid+'/'+id;
export const validMediaId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
export function toData(bytes,mime){
 const a=new Uint8Array(bytes);let s='';
 for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));
 return 'data:'+mime+';base64,'+btoa(s);
}

// Shared private media reservation, used by Studio and explicit mail uploads.
export async function storeImage(env,uid,data){
 const image=await parseImage(data);if(!image)return {status:400,message:'Choose a PNG, JPEG or WebP up to 5.5 MB and 16 million pixels.'};
 const {id,mime,bytes}=image,stamp=Date.now();
 // Claim-aware reservation. Recent touches protect in-flight R2 writes.
 await env.DB.prepare('INSERT OR IGNORE INTO private_media(user_id,id,mime,bytes,last_touched_at) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM media_cleanup_claims WHERE user_id=? AND image_id=? AND state=\'deleting\') AND (SELECT COUNT(*) FROM private_media WHERE user_id=?)<100 AND (SELECT COALESCE(SUM(bytes),0) FROM private_media WHERE user_id=?)+?<=30000000').bind(uid,id,mime,bytes.length,stamp,uid,id,uid,uid,bytes.length).run();
 const touched=await env.DB.prepare("UPDATE private_media SET last_touched_at=? WHERE user_id=? AND id=? AND NOT EXISTS(SELECT 1 FROM media_cleanup_claims WHERE user_id=? AND image_id=? AND state='deleting')").bind(stamp,uid,id,uid,id).run();
 if(touched.meta.changes!==1&&await env.DB.prepare("SELECT image_id FROM media_cleanup_claims WHERE user_id=? AND image_id=? AND state='deleting'").bind(uid,id).first())return {status:409,message:'This image is being removed. Wait for cleanup to finish, then upload it again.'};
 const row=await env.DB.prepare('SELECT mime,bytes FROM private_media WHERE user_id=? AND id=?').bind(uid,id).first();
 if(!row)return {status:413,message:'Your private artwork library is full. Export older artwork before adding more.'};
 if(row.mime!==mime||row.bytes!==bytes.length)return {status:409,message:'Saved artwork conflicts with this file.'};
 await env.MEDIA.put(mediaKey(uid,id),bytes,{httpMetadata:{contentType:mime}});
 await env.DB.prepare("DELETE FROM media_cleanup_claims WHERE user_id=? AND image_id=? AND state='deleted'").bind(uid,id).run();
 return {data:{id}};
}
