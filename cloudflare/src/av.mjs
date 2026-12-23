import { digest } from './auth.mjs';
export const CHUNK=2097152;
const limit=m=>['audio/mpeg','audio/wav'].includes(m)?40000000:['video/mp4','video/webm'].includes(m)?16000000:0;
const validId=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=(uid,id)=>'studio-av/'+uid+'/'+id;
const partKey=(uid,id,part,hash)=>key(uid,id)+'/part-'+part+'-'+hash;
const result=data=>({data}),error=(message,status=400)=>({message,status});
const ascii=(a,o,n)=>String.fromCharCode(...a.subarray(o,o+n));
export function headerOK(mime,a){
 if(a.length<12)return false;
 if(mime==='audio/wav')return ascii(a,0,4)==='RIFF'&&ascii(a,8,4)==='WAVE';
 if(mime==='audio/mpeg')return ascii(a,0,3)==='ID3'||a[0]===255&&(a[1]&224)===224;
 if(mime==='video/mp4')return ascii(a,4,4)==='ftyp';
 if(mime==='video/webm')return a[0]===26&&a[1]===69&&a[2]===223&&a[3]===163&&ascii(a,0,Math.min(4096,a.length)).includes('webm');
 return false;
}
const manifest=(e,u,i)=>e.DB.prepare('SELECT * FROM av_media WHERE user_id=? AND id=?').bind(u,i).first();
const parts=(e,u,i)=>e.DB.prepare('SELECT part,digest FROM av_parts WHERE user_id=? AND id=? ORDER BY part').bind(u,i).all();
const touch=(e,u,i)=>e.DB.prepare("UPDATE av_media SET touched=CURRENT_TIMESTAMP WHERE user_id=? AND id=? AND state<>'deleting'").bind(u,i).run();
function decode(s){if(typeof s!=='string'||s.length>2800000||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return null;try{return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}catch{return null;}}
function encode(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);}
export async function readyVideo(env,uid,id){
 if(!validId(id))return null;
 const row=await manifest(env,uid,id);if(!row||row.state!=='ready'||!['video/mp4','video/webm'].includes(row.mime)||row.bytes>16000000)return null;
 const file=await env.MEDIA.get(key(uid,id));if(!file||file.size!==row.bytes)return null;
 const bytes=new Uint8Array(await file.arrayBuffer());
 return bytes.length===row.bytes&&headerOK(row.mime,bytes)&&await digest(bytes)===id?{mime:row.mime,bytes}:null;
}
export async function avAction(env,uid,action,data){
 try{
  if(action==='dtrms_av_cleanup'){
   // Process at most five orphaned files per explicit cleanup; mark first so a
   // concurrent workspace save cannot add a reference to a deleting asset.
   const {results:rows}=await env.DB.prepare("SELECT id FROM av_media WHERE user_id=? AND (state='deleting' OR touched<datetime('now','-1 day')) AND NOT EXISTS(SELECT 1 FROM workspace_av_refs r WHERE r.user_id=av_media.user_id AND r.id=av_media.id) LIMIT 5").bind(uid).all();
   let removed=0;
   for(const {id} of rows){
    const locked=await env.DB.prepare("UPDATE av_media SET state='deleting' WHERE user_id=? AND id=? AND (state='deleting' OR touched<datetime('now','-1 day')) AND NOT EXISTS(SELECT 1 FROM workspace_av_refs r WHERE r.user_id=av_media.user_id AND r.id=av_media.id)").bind(uid,id).run();
    if(locked.meta.changes!==1)continue;
    const {results:list}=await parts(env,uid,id);
    await env.MEDIA.delete([key(uid,id),...list.map(r=>partKey(uid,id,r.part,r.digest))]);
    await env.DB.prepare('DELETE FROM av_parts WHERE user_id=? AND id=?').bind(uid,id).run();
    await env.DB.prepare("DELETE FROM av_media WHERE user_id=? AND id=? AND state='deleting'").bind(uid,id).run();removed++;
   }
   return result({removed});
  }
  const id=data.get('id');if(!validId(id))return error('Invalid media reference.');
  if(action==='dtrms_av_begin'){
   const mime=data.get('mime'),raw=data.get('bytes'),bytes=Number(raw);
   if(!/^\d+$/.test(String(raw))||!Number.isSafeInteger(bytes)||bytes<12||bytes>limit(mime))return error('Audio/video exceeds the private library file limit.');
   await env.DB.prepare("INSERT OR IGNORE INTO av_media(user_id,id,mime,bytes,state) SELECT ?,?,?,?,'uploading' WHERE (SELECT COUNT(*) FROM av_media WHERE user_id=?)<30 AND (SELECT COALESCE(SUM(bytes),0) FROM av_media WHERE user_id=?)+?<=160000000").bind(uid,id,mime,bytes,uid,uid,bytes).run();
   const row=await manifest(env,uid,id);if(!row)return error('Private audio/video library is full. Remove unused files.',413);
   if(row.mime!==mime||row.bytes!==bytes||row.state==='deleting')return error('Media reference conflict or cleanup in progress.',409);
   await touch(env,uid,id);return result({ready:row.state==='ready',chunk:CHUNK});
  }
  const row=await manifest(env,uid,id);if(!row||row.state==='deleting')return error('Saved media is unavailable in this workspace.',404);
  if(action==='dtrms_av_info')return row.state==='ready'?result({mime:row.mime,bytes:row.bytes,chunk:CHUNK}):error('Media upload is incomplete.',409);
  const count=Math.ceil(row.bytes/CHUNK);
  if(action==='dtrms_av_put'||action==='dtrms_av_read'){
   const raw=data.get('part'),p=Number(raw);if(!/^\d{1,3}$/.test(String(raw))||p>=count)return error('Invalid media chunk.');
   const expected=Math.min(CHUNK,row.bytes-p*CHUNK);
   if(action==='dtrms_av_read'){
    if(row.state!=='ready')return error('Media upload is incomplete.',409);
    const file=await env.MEDIA.get(key(uid,id),{range:{offset:p*CHUNK,length:expected}});if(!file)return error('Saved media is unavailable.',404);
    const b=new Uint8Array(await file.arrayBuffer());if(b.length!==expected)return error('Saved media is incomplete.',503);
    return result({payload:encode(b)});
   }
   if(row.state==='ready')return result({part:p});
   const b=decode(data.get('payload'));if(!b||b.length!==expected||p===0&&!headerOK(row.mime,b))return error('Invalid or unsupported audio/video data.');
   const partDigest=await digest(b);
   // Immutable part reference; retries repair the same part without overwriting
   // different bytes. Reserving it before R2 write makes retries deterministic.
   await touch(env,uid,id);
   await env.DB.prepare("INSERT OR IGNORE INTO av_parts(user_id,id,part,digest) SELECT ?,?,?,? FROM av_media WHERE user_id=? AND id=? AND state='uploading'").bind(uid,id,p,partDigest,uid,id).run();
   const saved=await env.DB.prepare('SELECT digest FROM av_parts WHERE user_id=? AND id=? AND part=?').bind(uid,id,p).first();
   if(saved?.digest!==partDigest){if((await manifest(env,uid,id))?.state==='ready')return result({part:p});return error('Media chunk conflicts with the saved upload.',409);}
   await env.MEDIA.put(partKey(uid,id,p,partDigest),b);if((await manifest(env,uid,id))?.state==='ready')await env.MEDIA.delete(partKey(uid,id,p,partDigest));return result({part:p});
  }
  if(action==='dtrms_av_finish'){
   if(row.state==='ready')return result({id});
   await touch(env,uid,id);const {results:list}=await parts(env,uid,id);
   if(list.length!==count)return error('Incomplete media upload. Retry saving.',409);
   const bytes=new Uint8Array(row.bytes);let offset=0;
   for(let p=0;p<count;p++){
    const r=list[p];if(r.part!==p)return error('Incomplete media upload.',409);
    const file=await env.MEDIA.get(partKey(uid,id,p,r.digest));
    if(!file){if((await manifest(env,uid,id))?.state==='ready')return result({id});return error('Incomplete media upload. Retry saving.',409);}
    const b=new Uint8Array(await file.arrayBuffer());if(b.length!==Math.min(CHUNK,row.bytes-offset)||await digest(b)!==r.digest)return error('Media chunk verification failed.',409);
    bytes.set(b,offset);offset+=b.length;
   }
   if(offset!==row.bytes||!headerOK(row.mime,bytes)||await digest(bytes)!==id)return error('Media verification failed. Retry saving.',409);
   await env.MEDIA.put(key(uid,id),bytes,{httpMetadata:{contentType:row.mime}});
   const done=await env.DB.prepare("UPDATE av_media SET state='ready',touched=CURRENT_TIMESTAMP WHERE user_id=? AND id=? AND state='uploading'").bind(uid,id).run();
   if(done.meta.changes!==1&&(await manifest(env,uid,id))?.state!=='ready')return error('Media storage changed. Retry saving.',409);
   // Keep the part index for cleanup. The data no longer needs separate storage.
   await env.MEDIA.delete(list.map(r=>partKey(uid,id,r.part,r.digest)));
   return result({id});
  }
  return error('Unsupported media operation.',501);
 }catch{return error('Private media storage is unavailable. Retry without discarding the saved draft.',503);}
}
