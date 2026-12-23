import {accountActivity} from './account-activity.mjs';
import M from '../../assets/model.js';
import {mailScope} from './mail.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col=(v,f)=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v)?v:f;
const enc=new TextEncoder(),error=(message,status=400)=>({message,status});
const size=n=>n?(Number(n)/1000000).toFixed(1)+' MB':'0 MB';
export async function accountSummary(env,uid,state){
 const scope=await mailScope(uid,state),key=scope?.key||'';
 const counts=await env.DB.prepare(`SELECT
   (SELECT COUNT(*) FROM private_media WHERE user_id=?1) AS images,
   (SELECT COALESCE(SUM(bytes),0) FROM private_media WHERE user_id=?1) AS imageBytes,
   (SELECT COUNT(*) FROM av_media WHERE user_id=?1 AND state='ready') AS clips,
   (SELECT COALESCE(SUM(bytes),0) FROM av_media WHERE user_id=?1) AS avBytes,
   (SELECT COUNT(*) FROM mail_drafts WHERE user_id=?1) AS allDrafts,
   (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=?1) AS allSubscribers,
   (SELECT COUNT(*) FROM mail_drafts WHERE user_id=?1 AND scope=?2) AS drafts,
   (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=?1 AND scope=?2 AND status='active' AND NOT EXISTS(SELECT 1 FROM mail_suppressions s WHERE s.user_id=?1 AND s.scope=?2 AND s.email=mail_subscribers.email)) AS active,
   (SELECT COUNT(*) FROM mail_suppressions WHERE user_id=?1 AND scope=?2) AS suppressed,
   (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=?1 AND scope=?2 AND status='unsubscribed'
      AND NOT EXISTS(SELECT 1 FROM mail_suppressions s WHERE s.user_id=?1 AND s.scope=?2 AND s.email=mail_subscribers.email)) AS withdrawn,
   (SELECT COUNT(*) FROM mail_pending WHERE user_id=?1 AND scope=?2 AND consumed=0 AND expires_at>?3) AS pending,
   (SELECT COUNT(*) FROM mail_campaigns WHERE user_id=?1 AND scope=?2 AND state IN ('queued','paused')) AS queue,
   (SELECT COUNT(*) FROM buffer_receipts WHERE user_id=?1) AS receipts,
   (SELECT COUNT(*) FROM provider_credentials WHERE user_id=?1 AND provider='buffer') AS buffer,
   (SELECT COUNT(*) FROM mail_connections WHERE user_id=?1 AND scope=?2) AS mail,
   (SELECT COUNT(*) FROM woo_connections WHERE user_id=?1 AND scope=?2) AS shop
 `).bind(uid,key,new Date().toISOString()).first();
 const labels=new Map(M.savedBusinessSetups(state).map(r=>[r.key,r.brand]));
 if(scope)labels.set(M.bufferBusinessKey(state),scope.brand);
 return {activity:await accountActivity(env,uid),counts,scope,brands:[...labels.values()],campaigns:(state.campaigns||[]).length,revision:state.revision||0};
}
export function accountPage(state,identity,summary){
 const {activity,counts:c,scope,brands,campaigns,revision}=summary,preset=M.businessPreset(scope?.profile||{id:'custom'}),accent=col(state.studioTheme?.accent,preset.accent||'#137855'),background=col(state.studioTheme?.background,preset.background||'#f1f5f9'),ink=col(state.studioTheme?.text,preset.ink||'#162333');
 const tile=(number,label,detail='')=>'<div class="tile row"><strong>'+esc(number)+'</strong><small>'+esc(label)+'</small>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>';
 const input=(name,value)=>'<input type="hidden" name="'+esc(name)+'" value="'+esc(value)+'">';
 const pausePanel='<section class="panel"><h2>Marketing activity</h2><p class="notice"><strong>'+(activity.paused?'Account paused':'Account unlocked')+'</strong></p><p>'+(activity.paused?'New outside-service requests are blocked. Public signup, Dex preparation, automatic reporting and unsent Studio newsletters remain off. You can still review saved data and make backups. Unlocking does not restart anything; enable each service and review queues individually.':'Pause all your businesses in one step. This stops new external requests, disables automatic reporting and Dex preparation, pauses queued newsletters and switches off public signup. Unsubscribe links and delivery updates still work.')+'</p><p>Already running requests may finish. Posts already scheduled at Buffer will not be cancelled; manage them in Buffer itself. No saved campaigns, contacts or media are deleted.</p><form method="post" action="/api/studio">'+input('action','cloud_account_activity')+input('nonce',identity.nonce)+input('accountVersion',activity.version)+input('mode',activity.paused?'unlock':'pause')+'<label class="tick"><input name="confirm" type="checkbox" value="yes" required> '+(activity.paused?'I understand that I must review and restart services individually.':'I understand this pauses new activity for every business in this account.')+'</label><button type="submit" class="primary">'+(activity.paused?'Unlock account activity':'Pause account activity')+'</button></form></section>';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Private account · Marketing Studio</title><link rel="stylesheet" href="/assets/cloud-mail.css"></head><body style="--accent:'+accent+';--body:'+background+';--ink:'+ink+'"><main id="mail-app"><header class="head"><div><small>YOUR PRIVATE STUDIO</small><h1>Account &amp; data</h1></div><a href="/">Back to Studio</a></header><section class="panel hero"><p class="eyebrow">SIGNED IN THROUGH CLOUDFLARE ACCESS</p><h2>Your account</h2><p style="overflow-wrap:anywhere">'+esc(identity.email)+'</p><p>Only this signed-in account can see its own saved data. An installation administrator manages access and billing outside Studio.</p></section>'+pausePanel+'<section class="panel"><h2>Everything in your Studio</h2><div class="grid">'+tile(campaigns,'Saved social campaigns')+tile(c.images,'Private images',size(c.imageBytes)+' stored')+tile(c.clips,'Ready audio and video',size(c.avBytes)+' reserved or stored')+tile(c.allDrafts,'Saved email drafts')+tile(c.allSubscribers,'Subscriber records','All your business lists')+tile(c.receipts,'Social publishing records')+'</div><details><summary>Saved businesses ('+brands.length+')</summary><ul>'+brands.map(b=>'<li>'+esc(b)+'</li>').join('')+'</ul><p>Switch business in Studio to manage another mailing list. Media storage is shared within this account.</p></details></section><section class="panel"><h2>'+esc(scope?.brand||'Choose a business')+'</h2>'+(scope?'<p class="muted">Only the currently selected business is shown below.</p><div class="grid">'+tile(c.active,'Active subscribers')+tile(c.withdrawn+c.suppressed,'Withdrawn or blocked addresses')+tile(c.pending,'Awaiting confirmation')+tile(c.drafts,'Saved email drafts')+tile(c.queue,'Queued or paused newsletters')+'</div><details><summary>Connected services</summary><ul><li>Buffer at account level: '+(c.buffer?'saved connection':'not connected')+'</li><li>Email sender: '+(c.mail?'saved connection':'not connected')+'</li><li>WooCommerce reporting: '+(c.shop?'saved connection':'not connected')+'</li></ul><p>These are saved-connection indicators, not live provider checks.</p></details><p><a href="/mail" class="btn">Manage email and consent</a></p><hr><h3>Download this business’s consent register</h3><p>Save a private JSON record of current subscribers, recorded consent, pending signups and opt-outs. It does not include provider credentials, verification links or sending permissions. It is for review and recordkeeping, not a restore file.</p><form method="post" action="/api/studio">'+input('action','cloud_account_consent_export')+input('nonce',identity.nonce)+input('scope',scope.key)+input('revision',revision)+'<label class="tick"><input type="checkbox" name="confirm" value="yes" required> I will keep this file private and use it only for '+esc(scope.brand)+'.</label><button type="submit" class="primary">Download consent register</button></form>':'<p>Set up your business in Studio before managing its records.</p>')+'</section><section class="panel"><h2>Keep your work safe</h2><p>For a restorable copy of your campaigns and original media, use More → Help &amp; settings → Backup &amp; support → Portable backup with media. Newsletter drafts have their own backup in Email marketing.</p><p class="notice">Deleting an Access login does not delete Studio data, and deleting Studio data would not revoke an Access login. Account deletion is not available from this screen.</p><a href="/" class="btn">Return to Studio</a></section></main></body></html>';
}
export async function consentExport(env,uid,state,data){
 const scope=await mailScope(uid,state);
 if(!scope||data.get('scope')!==scope.key||data.get('revision')!==String(state.revision)||data.get('confirm')!=='yes')return error('Reopen Account & data for the current business and confirm the private export.',409);
 // Read the three record types in one statement; never select private tokens,
 // provider secrets, IDs or queued delivery addresses. Reject oversized exports.
 const {results:rows}=await env.DB.prepare(`SELECT kind,record FROM (
 SELECT 'subscriber' kind,json_object('email',email,'name',name,'status',status,'interest',interest,'topics',json(topics_json),'consentSource',consent_source,'consentAt',consent_at,'withdrawnAt',withdrawn_at) record FROM mail_subscribers WHERE user_id=?1 AND scope=?2
 UNION ALL SELECT 'suppression',json_object('email',email,'reason',reason,'recordedAt',created_at) FROM mail_suppressions WHERE user_id=?1 AND scope=?2
 UNION ALL SELECT 'pending',json_object('email',email,'requestedAt',created_at,'expiresAt',expires_at,'topics',json(topics_json)) FROM mail_pending WHERE user_id=?1 AND scope=?2 AND consumed=0
 ) LIMIT 15001`).bind(uid,scope.key).all();
 const latest=await env.DB.prepare('SELECT revision FROM workspaces WHERE user_id=?').bind(uid).first();
 if(latest?.revision!==state.revision)return error('Your workspace changed. Reopen Account & data before exporting.',409);
 if(rows.length>15000)return error('This register is too large for a single download. Contact the installation administrator for a complete export.',413);
 const archive={format:'dtr-cloud-consent-register-v1',brand:scope.brand,profile:scope.profile.id,exportedAt:new Date().toISOString(),purpose:'Private recordkeeping only; not a consent import or restore file.',subscribers:[],suppressions:[],pending:[]};
 const kinds={subscriber:'subscribers',suppression:'suppressions',pending:'pending'};
 for(const row of rows)archive[kinds[row.kind]].push(JSON.parse(row.record));
 const body=JSON.stringify(archive,null,2);
 if(enc.encode(body).length>4000000)return error('This register is too large for a single download. Contact the installation administrator for a complete export.',413);
 return {body};
}
