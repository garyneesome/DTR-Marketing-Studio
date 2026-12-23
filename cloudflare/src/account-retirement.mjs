import {accountActivity} from './account-activity.mjs';
const error=(message,status=400)=>({message,status});
export const retirementFor=(env,uid)=>env.DB.prepare('SELECT reference,state,requested_at FROM studio_retirement_requests WHERE user_id=?').bind(uid).first();
export const retirementBlockedIdentity=async(env,subject)=>!!await env.DB.prepare("SELECT 1 FROM studio_retirement_requests WHERE subject=? AND state IN ('sealed','retired')").bind(subject).first();
// A requested account remains readable for private backup, but cannot mutate
// saved content or restart sending. Nothing is deleted by this endpoint.
const allowed=new Set(['cloud_account_retirement','cloud_account_consent_export','cloud_backup_prepare','dtrms_media_read','dtrms_av_info','dtrms_av_read','dtrms_provider_status','dtrms_diagnostics','mail_home','mail_queue_list','mail_queue_details','mail_history_list','mail_transfer_export','mail_migration_suppressions','mail_migration_status']);
export const retirementAllows=(action)=>allowed.has(action)||action==='dtrms_session';
export async function retirementAction(env,uid,identity,data){
 const old=await retirementFor(env,uid),activity=await accountActivity(env,uid),mode=data.get('mode');
 if(data.get('confirm')!=='yes'||data.get('email')!==identity.email||data.get('accountVersion')!==String(activity.version)||activity.paused!==1)return error('Pause the account, type your exact signed-in email and confirm the requested step.',409);
 if(mode==='request'&&!old){
  const reference=crypto.randomUUID(),at=new Date().toISOString();
  const r=await env.DB.prepare("INSERT OR IGNORE INTO studio_retirement_requests(user_id,subject,reference,state,requested_at) SELECT ?,?,?,'requested',? WHERE EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=? AND paused=1 AND version=?)").bind(uid,identity.subject,reference,at,uid,activity.version).run();
  return r.meta.changes===1?{saved:true}:error('Account state changed. Reopen Account & data.',409);
 }
 if(mode==='cancel'&&old?.state==='requested'&&data.get('reference')===old.reference){
  const r=await env.DB.prepare("DELETE FROM studio_retirement_requests WHERE user_id=? AND reference=? AND state='requested'").bind(uid,old.reference).run();
  return r.meta.changes===1?{saved:true}:error('The request changed. Contact your administrator.',409);
 }
 return error('The current retirement request cannot be changed here.',409);
}
