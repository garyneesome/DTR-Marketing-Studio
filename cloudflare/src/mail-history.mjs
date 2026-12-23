import {digest} from './auth.mjs';
import {mailScope} from './mail.mjs';
const enc=new TextEncoder(),result=data=>({data}),error=(message,status=400)=>({message,status}),norm=v=>typeof v==='string'?v.trim().toLowerCase():'';
const fields=['total','accepted','failed','skipped','uncertain'];
function parse(raw,scope){
 if(typeof raw!=='string'||enc.encode(raw).length>64000)return null;
 let a;try{a=JSON.parse(raw);}catch{return null;}
 if(!a||a.format!=='dtr-wordpress-newsletter-history-v1'||norm(a.brand)!==norm(scope.brand)||a.profile!==scope.profile.id||!Array.isArray(a.campaigns)||a.campaigns.length<1||a.campaigns.length>30)return null;
 const rows=[],seen=new Set();
 for(const r of a.campaigns){
  if(!r||typeof r.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(r.id)||seen.has(r.id.toLowerCase())||!['complete','cancelled'].includes(r.state)||!Number.isSafeInteger(r.start)||r.start<1||r.start*1000>Date.now()||typeof r.subject!=='string'||r.subject.length>180||fields.some(k=>!Number.isInteger(r[k])||r[k]<0||r[k]>500)||r.accepted+r.failed+r.skipped+r.uncertain>r.total) return null;
  seen.add(r.id.toLowerCase());
  rows.push({id:r.id.toLowerCase(),start:r.start,state:r.state,subject:r.subject.trim(),...Object.fromEntries(fields.map(k=>[k,r[k]]))});
 }
 return rows.sort((a,b)=>b.start-a.start||a.id.localeCompare(b.id));
}
export async function mailHistory(env,uid,scope,data){
 const old=await env.DB.prepare('SELECT digest,body,imported_at FROM mail_legacy_history WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 const action=data.get('action');
 if(action==='mail_history_list')return result({campaigns:old?JSON.parse(old.body):[],importedAt:old?.imported_at||null});
 const rows=parse(data.get('archive'),scope);
 if(!rows)return error('Choose a valid completed WordPress campaign history file for this business.');
 const ws=await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
 if(!ws||(await mailScope(uid,JSON.parse(ws.body)))?.key!==scope.key)return error('The business changed. Reopen Email marketing.',409);
 const body=JSON.stringify(rows),hash=await digest(enc.encode(body)),review=await digest(enc.encode(JSON.stringify([uid,scope.key,ws.revision,old?.digest||'',hash])));
 // Prevent a newer archive from silently dropping campaigns or changing recorded history.
 const existing=old?JSON.parse(old.body):[],merged=new Map(existing.map(r=>[r.id,r]));
 for(const r of rows){
  if(merged.has(r.id)&&JSON.stringify(merged.get(r.id))!==JSON.stringify(r))return error('A previously imported campaign has different figures. Keep the original report and review the source manually.',409);
  merged.set(r.id,r);
 }
 const combined=[...merged.values()].sort((a,b)=>b.start-a.start||a.id.localeCompare(b.id));
 if(combined.length>300)return error('This business has reached its 300 historical campaign limit.');
 const added=combined.length-existing.length;
 if(action==='mail_history_preview')return result({review,added,campaigns:rows});
 if(action!=='mail_history_apply'||data.get('confirm')!=='yes'||data.get('review')!==review||!added)return error('Review the history again. Previously imported campaigns are not duplicated.',409);
 const combinedBody=JSON.stringify(combined),combinedDigest=await digest(enc.encode(combinedBody));
 // Single atomic statement guards both the current workspace and previous snapshot.
 const r=await env.DB.prepare(`INSERT INTO mail_legacy_history(user_id,scope,digest,body,imported_at)
 SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)
 AND COALESCE((SELECT digest FROM mail_legacy_history WHERE user_id=? AND scope=?),'')=?
 ON CONFLICT(user_id,scope) DO UPDATE SET digest=excluded.digest,body=excluded.body,imported_at=excluded.imported_at`).bind(uid,scope.key,combinedDigest,combinedBody,new Date().toISOString(),uid,ws.revision,uid,scope.key,old?.digest||'').run();
 if(!r.meta.changes)return error('The workspace or history changed. Review the file again.',409);
 return result({added});
}
