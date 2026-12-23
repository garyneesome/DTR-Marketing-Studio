import {digest} from './auth.mjs';
import {mediaKey,validMediaId} from './media.mjs';
const result=data=>({data}),error=(message,status=400)=>({message,status});
async function snapshot(env,uid,at=Date.now()){
 const {results}=await env.DB.prepare("SELECT m.id,m.mime,m.bytes,m.last_touched_at,m.protected,c.state FROM media_usage m LEFT JOIN media_cleanup_claims c ON c.user_id=m.user_id AND c.image_id=m.id WHERE m.user_id=? ORDER BY m.id").bind(uid).all();
 const {results:pending}=await env.DB.prepare("SELECT image_id id,claim FROM media_cleanup_claims WHERE user_id=? AND state='deleting' ORDER BY image_id").bind(uid).all();
 const candidates=results.filter(r=>r.protected===0&&!r.state&&r.last_touched_at<=at-86400000);
 const review=await digest(new TextEncoder().encode(JSON.stringify([uid,candidates.map(r=>[r.id,r.last_touched_at,r.bytes]),pending.map(r=>[r.id,r.claim])])));
 return {count:results.length,bytes:results.reduce((n,r)=>n+r.bytes,0),protectedCount:results.filter(r=>r.protected===1).length,recentCount:results.filter(r=>!r.protected&&!r.state&&r.last_touched_at>at-86400000).length,candidates:candidates.map(r=>({id:r.id,mime:r.mime,bytes:r.bytes})),pending:pending.map(r=>({id:r.id,bytes:results.find(x=>x.id===r.id)?.bytes||0})),review};
}
export async function cleanupPreview(env,uid){return result(await snapshot(env,uid));}
export async function cleanupArtwork(env,uid,data){
 if(data.get('confirm')!=='yes')return error('Review and confirm the exact unused artwork before removing it.');
 let ids;try{ids=JSON.parse(data.get('ids')||'[]');}catch{return error('Choose the reviewed files.');}
 if(!Array.isArray(ids)||!ids.length||ids.length>10||ids.some(x=>!validMediaId(x))||new Set(ids).size!==ids.length)return error('Select up to ten reviewed images.');
 const review=await snapshot(env,uid),eligible=new Set(review.candidates.map(r=>r.id));
 if(review.review!==data.get('review')||ids.some(x=>!eligible.has(x)))return error('Artwork usage changed. Review storage again before removing files.',409);
 let removed=0,bytes=0;const skipped=[],pending=[];
 for(const id of ids){
  // Atomic claim: protection checked again at the precise point a permanent
  // tombstone begins blocking all stale reference saves and reuploads.
  const claimId=crypto.randomUUID(),stamp=Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO media_cleanup_claims(user_id,image_id,claim,state,claimed_at) SELECT user_id,id,?,'deleting',? FROM media_usage WHERE user_id=? AND id=? AND protected=0 AND last_touched_at<=?").bind(claimId,stamp,uid,id,stamp-86400000).run();
  const claim=await env.DB.prepare("SELECT claim FROM media_cleanup_claims WHERE user_id=? AND image_id=? AND state='deleting'").bind(uid,id).first();
  if(!claim){skipped.push(id);continue;}
  // Do not take over an interrupted cross-storage delete: a late R2
  // request could otherwise remove a freshly re-uploaded copy. The claim
  // remains quarantined until an administrator resolves the uncertainty.
  if(claim.claim!==claimId){skipped.push(id);continue;}
  try{
   const old=await env.DB.prepare('SELECT bytes FROM private_media WHERE user_id=? AND id=?').bind(uid,id).first();
   await env.MEDIA.delete(mediaKey(uid,id));
   if(await env.MEDIA.get(mediaKey(uid,id)))throw Error('object still present');
   // Delete metadata first while the claim still blocks uploads. A deliberate
   // reupload becomes possible only after switching to the deleted state.
   await env.DB.prepare("DELETE FROM private_media WHERE user_id=? AND id=? AND EXISTS(SELECT 1 FROM media_cleanup_claims WHERE user_id=? AND image_id=? AND claim=? AND state='deleting')").bind(uid,id,uid,id,claimId).run();
   const finished=await env.DB.prepare("UPDATE media_cleanup_claims SET state='deleted' WHERE user_id=? AND image_id=? AND claim=? AND state='deleting'").bind(uid,id,claimId).run();
   if(finished.meta.changes!==1)throw Error('claim changed');
   removed++;bytes+=old?.bytes||0;
  }catch{pending.push(id);} // Quarantine remains; never guess a deletion succeeded.
 }
 return result({removed,bytes,skipped,pending});
}
