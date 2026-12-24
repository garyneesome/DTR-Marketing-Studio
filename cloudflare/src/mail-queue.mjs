import {matchingTopics,selectedSections,topicList} from './mail-topics.mjs';
import {newsletterTracking} from './woo.mjs';
import {siteNewsletterTracking} from './site-reports.mjs';
const newsletterPlan=async(env,uid,scope,body,campaign='')=>await newsletterTracking(env,uid,scope,body,campaign)||await siteNewsletterTracking(env,uid,scope,body,campaign);
import {migrationOpen,migrationChecking} from './mail-migration.mjs';
import { mailScope } from './mail.mjs';
import { connection,draftFor,renderMail,resend,unsubscribeLink,origin,publicReady,campaignProviderReady,forwardWebhookReady } from './mail-delivery.mjs';
import { webhookReady } from './mail-webhook.mjs';
import { digest } from './auth.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString(),hash=x=>digest(enc.encode(x));
const result=data=>({data}),error=(message,status=400)=>({message,status});
const uuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
export const queueEnabled=env=>env.STUDIO_ENABLE_NEWSLETTERS==='yes'&&publicReady(env);
const activeScope=async(env,uid)=>{const row=await env.DB.prepare('SELECT body FROM workspaces WHERE user_id=?').bind(uid).first();return mailScope(uid,row?JSON.parse(row.body):null);};
const contactAddress=v=>typeof v==='string'?v.trim().slice(0,500):'';
async function review(env,uid,scope,id){
 const draft=await draftFor(env,uid,scope.key,id),conn=await connection(env,uid,scope.key);
 if(!draft)return null;
 const body=JSON.parse(draft.body),interest=body.interest||'';
 const audience=await env.DB.prepare("SELECT COUNT(*) count FROM mail_subscriber_topic_list s WHERE user_id=? AND scope=? AND status='active' AND (CASE WHEN COALESCE(json_array_length(json_extract(?,'$.sections')),0)>0 THEN EXISTS(SELECT 1 FROM json_each(?,'$.sections') x JOIN json_each(s.effective_topics) t ON t.value=json_extract(x.value,'$.interest')) ELSE (?='' AND s.consent_source<>'Public signup confirmed by email (selected interests)') OR EXISTS(SELECT 1 FROM json_each(s.effective_topics) t WHERE t.value=?) END) AND NOT EXISTS(SELECT 1 FROM mail_suppressions m WHERE m.user_id=s.user_id AND m.scope=s.scope AND m.email=s.email)").bind(uid,scope.key,draft.body,draft.body,interest,interest).first();
 const version=await env.DB.prepare('SELECT revision FROM mail_audience_revision WHERE user_id=? AND scope=?').bind(uid,scope.key).first();
 const test=conn?await env.DB.prepare('SELECT state FROM mail_tests WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=?').bind(uid,scope.key,id,draft.revision,conn.version).first():null;
 const existing=conn?await env.DB.prepare('SELECT id,state FROM mail_campaigns WHERE user_id=? AND scope=? AND draft_id=? AND draft_revision=? AND config_version=?').bind(uid,scope.key,id,draft.revision,conn.version).first():null;
 const hookReady=await forwardWebhookReady(env,conn)&&(conn?.provider==='forwardemail'||env.STUDIO_REQUIRE_EMAIL_WEBHOOK!=='yes'||await webhookReady(env,uid,scope.key));
 const migrationBlocked=!await migrationOpen(env,uid,scope.key);
 return {migrationBlocked,hookReady,draft,conn,body,interest,count:audience.count,audienceRevision:version?.revision||0,testReceived:test?.state==='received',existing,ready:!migrationBlocked&&hookReady&&queueEnabled(env)&&campaignProviderReady(env,conn)&&conn?.verified===1&&conn?.signup_enabled===1&&test?.state==='received'&&!existing&&audience.count>0&&audience.count<=100};
}
export async function queueSummary(env,uid,scope,from='',until=''){
 const {results}=await env.DB.prepare("SELECT c.id,c.state,c.due_at,c.created_at,c.expected_count,c.interest,json_extract(c.body,'$.subject') subject, CASE WHEN json_extract(c.body,'$.emailAttribution.tag') IS NOT NULL THEN 1 ELSE 0 END tracked, COALESCE(json_extract(c.body,'$.emailAttribution.kind'),'woo') trackingKind, COALESCE(SUM(CASE WHEN r.status='accepted' THEN 1 ELSE 0 END),0) accepted,COALESCE(SUM(CASE WHEN r.status='rejected' THEN 1 ELSE 0 END),0) failed,COALESCE(SUM(CASE WHEN r.status='uncertain' THEN 1 ELSE 0 END),0) uncertain,COALESCE(SUM(CASE WHEN r.status='skipped' THEN 1 ELSE 0 END),0) skipped,COALESCE(SUM(CASE WHEN r.status IN ('pending','sending') THEN 1 ELSE 0 END),0) pending,COUNT(CASE WHEN r.delivered_at<>'' THEN 1 END) delivered,COUNT(CASE WHEN r.opened_at<>'' THEN 1 END) opened,COUNT(CASE WHEN r.clicked_at<>'' THEN 1 END) clicked,COUNT(CASE WHEN r.bounced_at<>'' THEN 1 END) bounced,COUNT(CASE WHEN r.complained_at<>'' THEN 1 END) complained,COUNT(CASE WHEN r.suppressed_at<>'' THEN 1 END) suppressed FROM mail_campaigns c LEFT JOIN mail_recipients r ON r.campaign_id=c.id WHERE c.user_id=? AND c.scope=? AND (?='' OR substr(c.created_at,1,10)>=?) AND (?='' OR substr(c.created_at,1,10)<?) GROUP BY c.id ORDER BY c.created_at DESC LIMIT 50").bind(uid,scope,from,from,until,until).all();
 return results.map(r=>({...r,total:r.expected_count,start:r.created_at.slice(0,10),visits:null}));
}
export async function queueAction(env,uid,data){
 try{
  const scope=await activeScope(env,uid);if(!scope||data.get('scope')!==scope.key)return error('The business changed. Reopen Email marketing.',409);
  const action=data.get('action'),id=data.get('id');
  if(action==='mail_queue_list')return result({campaigns:await queueSummary(env,uid,scope.key),available:queueEnabled(env)});
  if(action==='mail_queue_review'||action==='mail_queue_approve'){
   if(!uuid(id))return error('Select a saved newsletter.');
   const p=await review(env,uid,scope,id);if(!p)return error('Saved newsletter not found.',404);if(p.body.importedReview)return error('Review the imported draft, select current subscriber interests and save before scheduling.',409);
   if(action==='mail_queue_review')return result({tracking:await newsletterPlan(env,uid,scope.key,p.body),available:queueEnabled(env)&&campaignProviderReady(env,p.conn),ready:p.ready,migrationBlocked:p.migrationBlocked,hookReady:p.hookReady,subject:p.body.subject,interest:p.interest,personalised:!!p.body.sections?.length,count:p.count,audienceRevision:p.audienceRevision,draftRevision:p.draft.revision,configVersion:p.conn?.version||0,testReceived:p.testReceived,senderVerified:p.conn?.verified===1,signupEnabled:p.conn?.signup_enabled===1,existing:p.existing||null});
   if(p.count>100)return error('Select an interest with 100 or fewer active subscribers for this preview.',409);
   if(p.migrationBlocked)return error('Subscriber migration is paused. Reconcile the old list before enabling newsletters.',409);
   if(!p.ready||data.get('confirm')!=='yes')return error('Complete the exact draft inbox test, enable verified signup, and confirm your audience.',409);
   if(Number(data.get('count'))!==p.count||Number(data.get('audienceRevision'))!==p.audienceRevision||Number(data.get('draftRevision'))!==p.draft.revision||Number(data.get('configVersion'))!==p.conn.version)return error('The audience, sender or draft changed. Review the latest version.',409);
   const address=contactAddress(data.get('contactAddress')),rawDue=data.get('due')||'',due=rawDue||now();
   if(address.length<5||rawDue&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(rawDue)||!Number.isFinite(Date.parse(rawDue))||Date.parse(rawDue)<Date.now()+60000))return error('Enter your business contact address and a valid future time, or choose next available run.');
   const campaign=crypto.randomUUID(),track=data.get('trackShop')==='yes',plan=track?await newsletterPlan(env,uid,scope.key,p.body,campaign):null;
   if(track&&(!plan||String(plan.version)!==data.get('shopVersion')||String(plan.workspaceRevision)!==data.get('shopRevision')||(plan.kind||'woo')!==(data.get('reportKind')||'woo')))return error('Shop or newsletter links changed. Review tracking again.',409);
   const frozen=plan?JSON.stringify(plan.body):p.draft.body;
   const trackingTable=plan?.kind==='site'?'site_report_connections':'woo_connections';
   const claim=await env.DB.prepare("INSERT OR IGNORE INTO mail_campaigns(id,user_id,scope,draft_id,draft_revision,config_version,audience_revision,expected_count,interest,body,contact_address,due_at,created_at,state) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,'queued' WHERE COALESCE((SELECT revision FROM mail_audience_revision WHERE user_id=? AND scope=?),0)=? AND EXISTS(SELECT 1 FROM mail_drafts WHERE user_id=? AND scope=? AND id=? AND revision=?) AND EXISTS(SELECT 1 FROM mail_connections WHERE user_id=? AND scope=? AND version=? AND verified=1 AND signup_enabled=1) AND NOT EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=? AND scope=? AND (hold=1 OR reviewed_until<=?)) AND (?=0 OR (EXISTS(SELECT 1 FROM "+trackingTable+" WHERE user_id=? AND scope=? AND version=? AND home=? AND encrypted<>'' AND verified_at<>'' ) AND EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?)))").bind(campaign,uid,scope.key,id,p.draft.revision,p.conn.version,p.audienceRevision,p.count,p.interest,frozen,address,due,now(),uid,scope.key,p.audienceRevision,uid,scope.key,id,p.draft.revision,uid,scope.key,p.conn.version,uid,scope.key,now(),track?1:0,uid,scope.key,plan?.version||0,plan?.home||'',uid,plan?.workspaceRevision||0).run();
   return claim.meta.changes===1?result({queued:true,id:campaign,count:p.count}):error('This exact draft is already queued, or its audience or sender changed.',409);
  }
  if(!uuid(id))return error('Choose a scheduled newsletter.');
  const campaign=await env.DB.prepare('SELECT * FROM mail_campaigns WHERE id=? AND user_id=? AND scope=?').bind(id,uid,scope.key).first();
  if(!campaign)return error('Choose a newsletter from this business.',404);
  if(action==='mail_queue_details'){const {results}=await env.DB.prepare('SELECT email,status,attempt_at,not_before,provider_id,delivered_at,opened_at,clicked_at,bounced_at,complained_at,suppressed_at,failed_at FROM mail_recipients WHERE campaign_id=? ORDER BY email LIMIT 100').bind(id).all();return result({subject:JSON.parse(campaign.body).subject,recipients:results});}
  if(data.get('confirm')!=='yes')return error('Confirm a newsletter from this business.',409);
  if(action==='mail_queue_pause'){
   await env.DB.prepare("UPDATE mail_campaigns SET state='paused' WHERE id=? AND state='queued'").bind(id).run();return result({saved:true});
  }
  if(action==='mail_queue_cancel'){
   await env.DB.prepare("UPDATE mail_campaigns SET state='cancelled' WHERE id=? AND state IN ('queued','paused')").bind(id).run();
   await env.DB.prepare("UPDATE mail_recipients SET status='skipped' WHERE campaign_id=? AND status='pending' AND EXISTS(SELECT 1 FROM mail_campaigns WHERE id=? AND state='cancelled')").bind(id,id).run();return result({saved:true});
  }
  if(action==='mail_queue_resume'){
   if(!await migrationOpen(env,uid,scope.key))return error('Subscriber migration is paused. Reconcile the old list first.',409);
   const conn=await connection(env,uid,scope.key);if(Date.parse(campaign.due_at)<Date.now()-7*86400000)return error('This campaign is over seven days old. Cancel and review a fresh draft.',409);
   if(!queueEnabled(env)||!campaignProviderReady(env,conn)||!await forwardWebhookReady(env,conn)||conn?.version!==campaign.config_version||conn?.verified!==1||conn?.signup_enabled!==1)return error('The original verified sender is no longer configured. Cancel and create a new reviewed campaign.',409);
   const outstanding=await env.DB.prepare("SELECT COUNT(*) count FROM mail_recipients WHERE campaign_id=? AND status='pending'").bind(id).first();if(!outstanding.count)return error('No unsent recipients remain. Review the recorded outcomes or cancel this campaign.',409);
   await env.DB.prepare("UPDATE mail_campaigns SET state='queued' WHERE id=? AND state='paused'").bind(id).run();return result({saved:true});
  }
  return error('Unknown newsletter action.',501);
 }catch(ex){return error(String(ex?.message).includes('STUDIO_AUDIENCE_CHANGED')?'The audience changed. Review the current recipients.':'The queue is unavailable; no new campaign was confirmed.',409);}
}
const pause=(env,id)=>env.DB.prepare("UPDATE mail_campaigns SET state='paused' WHERE id=? AND state='queued'").bind(id).run();
const setRecipient=(env,id,sub,status,providerId='',notBefore='')=>env.DB.prepare("UPDATE mail_recipients SET status=?,provider_id=?,not_before=? WHERE campaign_id=? AND subscriber_id=? AND status='sending'").bind(status,providerId,notBefore,id,sub).run();
const finish=(env,id)=>env.DB.prepare("UPDATE mail_campaigns SET state='complete' WHERE id=? AND state='queued' AND NOT EXISTS(SELECT 1 FROM mail_recipients WHERE campaign_id=? AND status IN ('pending','sending'))").bind(id,id).run();
async function liveConsent(env,c,r){
 const s=await env.DB.prepare("SELECT email,status,consent_at,effective_topics,consent_source FROM mail_subscriber_topic_list WHERE user_id=? AND scope=? AND id=?").bind(c.user_id,c.scope,r.subscriber_id).first();
 if(s?.status!=='active'||s.email!==r.email||s.consent_at!==r.consent_at||await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=? AND email=?').bind(c.user_id,c.scope,r.email).first())return null;
 const body=JSON.parse(c.body),topics=matchingTopics(r.topics_json,s.effective_topics);
 if(body.sections?.length)return selectedSections(body,topics).length?topics:null;
 return (!c.interest&&s.consent_source!=='Public signup confirmed by email (selected interests)')||topics.includes(c.interest)?[]:null;
}
export async function runMailQueue(env,fetcher){
 if(!queueEnabled(env))return;
 // A crashed invocation can leave a claim after the provider accepted its
 // email. Never retry automatically; pause the campaign and retain uncertainty.
 const cutoff=new Date(Date.now()-180000).toISOString();
 await env.DB.prepare("UPDATE mail_campaigns SET state='paused' WHERE state='queued' AND due_at<?").bind(new Date(Date.now()-7*86400000).toISOString()).run();
 await env.DB.prepare("UPDATE mail_campaigns SET state='paused' WHERE state='queued' AND EXISTS(SELECT 1 FROM mail_recipients WHERE campaign_id=mail_campaigns.id AND status='sending' AND attempt_at<?)").bind(cutoff).run();
 await env.DB.prepare("UPDATE mail_recipients SET status='uncertain' WHERE status='sending' AND attempt_at<?").bind(cutoff).run();
 const {results:jobs}=await env.DB.prepare("SELECT c.*,r.subscriber_id,r.email,r.consent_at,r.topics_json FROM mail_campaigns c JOIN mail_recipients r ON r.campaign_id=c.id WHERE c.state='queued' AND c.due_at<=? AND r.status='pending' AND (r.not_before='' OR r.not_before<=?) ORDER BY c.due_at,c.created_at,r.subscriber_id LIMIT 3").bind(now(),now()).all();
 for(const c of jobs){
  if(await migrationChecking(env,c.user_id,c.scope))continue;
  const conn=await connection(env,c.user_id,c.scope);
  if(!await migrationOpen(env,c.user_id,c.scope)||!conn||!campaignProviderReady(env,conn)||!await forwardWebhookReady(env,conn)||conn.version!==c.config_version||conn.verified!==1||conn.signup_enabled!==1||conn.provider!=='forwardemail'&&env.STUDIO_REQUIRE_EMAIL_WEBHOOK==='yes'&&!await webhookReady(env,c.user_id,c.scope)){await pause(env,c.id);continue;}
  // State/consent rechecked immediately before dispatch too. No network send
  // can be undone once started, so an unsubscribe during in-flight delivery
  // is honoured for every subsequent recipient/campaign.
  const sendRef=await hash(JSON.stringify([c.id,c.subscriber_id]));
  const claim=await env.DB.prepare("UPDATE mail_recipients SET status='sending',attempt_at=?,send_ref=? WHERE campaign_id=? AND subscriber_id=? AND status='pending' AND (not_before='' OR not_before<=?) AND EXISTS(SELECT 1 FROM mail_campaigns WHERE id=? AND state='queued')").bind(now(),sendRef,c.id,c.subscriber_id,now(),c.id).run();
  if(claim.meta.changes!==1)continue;
  try{
   const topics=await liveConsent(env,c,c);if(!topics){await setRecipient(env,c.id,c.subscriber_id,'skipped');await finish(env,c.id);continue;}
   const unsubscribe=await unsubscribeLink(env,c.user_id,c.scope,c.subscriber_id),subscribe=origin(env)+'/subscribe/'+conn.slug;
   if(!unsubscribe)throw Error('Missing unsubscribe');
   const payload={...await renderMail(env,c.user_id,{body:c.body},conn,{unsubscribe,subscribe,contactAddress:c.contact_address,topics}),to:[c.email],tags:[{name:'studio_scope',value:c.scope},{name:'studio_ref',value:sendRef}]};
   const latest=await connection(env,c.user_id,c.scope),state=await env.DB.prepare('SELECT state FROM mail_campaigns WHERE id=?').bind(c.id).first();
   const latestTopics=await liveConsent(env,c,c);if(!latestTopics||state?.state==='cancelled'||JSON.stringify(latestTopics)!==JSON.stringify(topics)){await setRecipient(env,c.id,c.subscriber_id,'skipped');await finish(env,c.id);continue;}
   if(!await migrationOpen(env,c.user_id,c.scope)||state?.state!=='queued'||latest?.version!==c.config_version||latest?.verified!==1||latest?.signup_enabled!==1){await setRecipient(env,c.id,c.subscriber_id,'pending');if(!await migrationChecking(env,c.user_id,c.scope))await pause(env,c.id);continue;}
   const sent=await resend(env,latest,payload,'studio-campaign-'+sendRef,fetcher);
   if(sent.state==='deferred'){
    const next=new Date();next.setUTCDate(next.getUTCDate()+1);next.setUTCHours(0,0,0,0);
    await setRecipient(env,c.id,c.subscriber_id,'pending','',sent.retryAt||next.toISOString());continue;
   }
   await setRecipient(env,c.id,c.subscriber_id,sent.state,sent.id||'');
   if(sent.state!=='accepted'){const after=await env.DB.prepare('SELECT status FROM mail_recipients WHERE campaign_id=? AND subscriber_id=?').bind(c.id,c.subscriber_id).first();if(after?.status!=='accepted'){await pause(env,c.id);continue;}}
   await finish(env,c.id);
  }catch{await setRecipient(env,c.id,c.subscriber_id,'uncertain');await pause(env,c.id);}
 }
}
