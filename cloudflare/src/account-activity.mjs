export async function accountActivity(env,uid){
 const row=await env.DB.prepare('SELECT paused,version,changed_at FROM studio_account_activity WHERE user_id=?').bind(uid).first();
 return row||{paused:0,version:0,changed_at:''};
}
export async function accountPaused(env,uid){return (await accountActivity(env,uid)).paused===1;}
export async function changeAccountActivity(env,uid,data){
 const old=await accountActivity(env,uid),mode=data.get('mode');
 if(data.get('confirm')!=='yes'||data.get('accountVersion')!==String(old.version)||!['pause','unlock'].includes(mode)||old.paused===(mode==='pause'?1:0))return {status:409,message:'Review the current account status and confirm again.'};
 const paused=mode==='pause'?1:0;
 const saved=old.version===0
  ?await env.DB.prepare('INSERT OR IGNORE INTO studio_account_activity(user_id,paused,version,changed_at) VALUES(?,?,1,?)').bind(uid,paused,new Date().toISOString()).run()
  :await env.DB.prepare('UPDATE studio_account_activity SET paused=?,version=version+1,changed_at=? WHERE user_id=? AND version=?').bind(paused,new Date().toISOString(),uid,old.version).run();
 return saved.meta.changes===1?{saved:true}:{status:409,message:'The account status changed. Reopen Account & data.'};
}
// Unknown actions default to blocked while paused. Allow only known local data
// work, history, exports, diagnostics and unsubscribe/queue cancellation.
const local=new Set(['cloud_account_activity','cloud_account_consent_export','cloud_backup_prepare','dtrms_save','dtrms_media_store','dtrms_media_read','dtrms_media_cleanup_preview','dtrms_media_cleanup','dtrms_av_begin','dtrms_av_put','dtrms_av_finish','dtrms_av_info','dtrms_av_read','dtrms_av_cleanup','dtrms_provider_status','dtrms_diagnostics','dtrms_launch_status','dtrms_dex_weekly_status','dtrms_dex_monthly_status','dtrms_mail_weekly_report','mail_home','mail_dex_sources','mail_artwork_upload','mail_unsubscribe','mail_unsubscribe_link','mail_queue_list','mail_queue_details','mail_queue_cancel','mail_queue_pause','mail_queue_review','mail_checkout_status','mail_welcome_status','mail_delivery_status','mail_delivery_disconnect','mail_webhook_status']);
export function allowedWhilePaused(action,data){
 if(local.has(action))return true;
 if(action==='cloud_owner_ai_connection'&&data.get('mode')==='remove')return true;
 if(typeof action!=='string')return false;
 if(action.startsWith('mail_history_')||action.startsWith('mail_transfer_')||action.startsWith('mail_migration_'))return true;
 // Product newsletter saves require live shop verification; ordinary text
 // drafts can still be edited without contacting a provider.
 if(action==='mail_save_draft'){try{const items=JSON.parse(data.get('products')||'[]');return Array.isArray(items)&&items.length===0;}catch{return false;}}
 return false;
}
