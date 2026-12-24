// Only short-lived lookup choices, expired request receipts and historical
// usage counters. Never delete consent, opt-outs, unsubscribe tokens,
// publishing/delivery receipts, saved work, media or deletion tombstones.
export const RETENTION_CRON='10 3 * * *';
const DAY=86400000,BATCH=250;
const policies=[
 ['stock_photo_choices','expires_at',1,'number'],
 ['stock_video_choices','expires_at',1,'number'],
 ['mail_pending','expires_at',90,'iso'],
 ['mail_preference_requests','expires_at',30,'iso'],
 ['discovery_attempts','day',90,'day'],
 ['provider_daily_usage','day',90,'day'],
 ['mail_send_usage','day',90,'day'],
 ['ai_attempts','day',90,'day']
];
const enabled=env=>env.STUDIO_PILOT!=='yes'&&env.STUDIO_ENABLE_TEMP_RETENTION==='yes';
export async function retentionStatus(env){
 if(!enabled(env))return {enabled:false,checkedAt:'',state:'off'};
 const row=await env.DB.prepare('SELECT checked_at,state FROM studio_retention_state WHERE id=1').bind().first();
 return {enabled:true,checkedAt:row?.checked_at||'',state:row?.state||'waiting'};
}
export async function runRetention(env,at=new Date()){
 if(!enabled(env))return;
 const checked=at.toISOString(),day=checked.slice(0,10);
 // One bounded pass per UTC date; retries cannot double the daily budget.
 const lease=await env.DB.prepare("INSERT INTO studio_retention_state(id,last_day,checked_at,state) VALUES(1,?,?,'running') ON CONFLICT(id) DO UPDATE SET last_day=excluded.last_day,checked_at=excluded.checked_at,state='running',counts='{}' WHERE studio_retention_state.last_day<excluded.last_day").bind(day,checked).run();
 if(lease.meta.changes!==1)return;
 const counts={};let partial=false;
 for(const [table,col,age,kind] of policies){
  const time=at.getTime()-age*DAY,cutoff=kind==='number'?time:kind==='day'?new Date(time).toISOString().slice(0,10):new Date(time).toISOString();
  // Identifiers are fixed source constants, not user input. Strict cutoff
  // preserves recent and unexpired records; malformed times fail closed.
  const valid=kind==='number'?'typeof('+col+")='integer' AND "+col+'>0':kind==='day'?"length("+col+")=10 AND date("+col+")="+col:"length("+col+")=24 AND strftime('%Y-%m-%dT%H:%M:%fZ',"+col+")="+col;
  try{
   const r=await env.DB.prepare('DELETE FROM '+table+' WHERE rowid IN (SELECT rowid FROM '+table+' WHERE '+col+'<? AND '+valid+' ORDER BY '+col+',rowid LIMIT '+BATCH+')').bind(cutoff).run();
   counts[table]=r.meta.changes;
  }catch{partial=true;counts[table]=null;}
 }
 await env.DB.prepare('UPDATE studio_retention_state SET state=?,counts=? WHERE id=1 AND last_day=?').bind(partial?'partial':'complete',JSON.stringify(counts),day).run();
}
