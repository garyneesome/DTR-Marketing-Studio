import M from '../../assets/model.js';
import { digest } from './auth.mjs';
import { parseImage } from './media.mjs';
import { credentialReady,readKey,reserve,readJSON,graph,channels,BufferError } from './buffer.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString();
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const caption=v=>typeof v==='string'?v.replace(/\r\n?/g,'\n').trim():'';
const hash=v=>digest(enc.encode(v));
const statuses=['draft','error','needs_approval','scheduled','sending','sent'];
const allowed=['Facebook post','Instagram post'];
export const publishingReady=env=>credentialReady(env)&&env.STUDIO_ENABLE_BUFFER_PUBLISHING==='yes';
const result=data=>({data});
const error=(message,status=400,retrySafe=false)=>({message,status,retrySafe});
const rec=row=>row?{key:row.receipt_key,campaign:row.campaign,draft:row.draft,channelId:row.channel_id,kind:row.kind,channel:row.channel_name,receipt:JSON.parse(row.receipt)}:null;
const wrap=row=>({receipt:row?.receipt||null,record:row});
const load=async(env,uid,c,d)=>rec(await env.DB.prepare('SELECT * FROM buffer_receipts WHERE user_id=? AND campaign=? AND draft=?').bind(uid,c,d).first());
const keyRow=async(env,uid,key)=>await env.DB.prepare('SELECT * FROM buffer_receipts WHERE user_id=? AND receipt_key=?').bind(uid,key).first();
const stateRow=async(env,uid)=>await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
async function remove(env,uid,key,body){
 return (await env.DB.prepare('DELETE FROM buffer_receipts WHERE user_id=? AND receipt_key=? AND receipt=?').bind(uid,key,JSON.stringify(body)).run()).meta.changes===1;
}
async function writeReceipt(env,uid,key,before,after){
 return (await env.DB.prepare('UPDATE buffer_receipts SET receipt=? WHERE user_id=? AND receipt_key=? AND receipt=?').bind(JSON.stringify(after),uid,key,JSON.stringify(before)).run()).meta.changes===1;
}
async function upload(key,org,image,fetcher){
 const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[image.mime];
 const res=await fetcher('https://uploads.buffer.com/uploads',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Tus-Resumable':'1.0.0','Content-Type':'application/offset+octet-stream','Upload-Length':String(image.bytes.length),'Upload-Metadata':'filename '+btoa('promotion.'+ext)+',organizationId '+btoa(org)},body:image.bytes,signal:AbortSignal.timeout(25000)});
 if(res.status!==201)throw Error('media rejected');
 const asset=await readJSON(res);if(asset?.status!=='ready'||asset.type!=='image'||!id(asset.id))throw Error('media not ready');return asset.id;
}
const matches=(kind,ch)=>kind==='Facebook post'&&ch.service==='facebook'&&ch.type==='page'||kind==='Instagram post'&&ch.service==='instagram'&&ch.type==='business'&&!ch.metadata?.defaultToReminders;
const CREATE='mutation CreatePost($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id channelId text dueAt status assets { id } } } ... on MutationError { message } } }';
async function send(env,uid,key,input,fetcher){
 // Caller has already reserved quota and durably recorded an attempt. Never retry this mutation.
 const res=await fetcher('https://api.buffer.com',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({query:CREATE,variables:{input}}),signal:AbortSignal.timeout(20000)});
 const data=await readJSON(res);
 if(!res.ok||data.errors?.length)return {unknown:true};
 const action=data?.data?.createPost;
 if(action&&typeof action.message==='string'&&!action.post)return {rejected:true};
 return id(action?.post?.id)?{post:action.post}:{unknown:true};
}
async function schedule(env,uid,data,fetcher){
 if(!publishingReady(env))return error('Enable Buffer publishing on your Cloudflare installation after testing.',501,true);
 const c=data.get('campaign'),d=data.get('draft'),org=data.get('org'),channel=data.get('channel'),rev=data.get('revision');
 if(!id(c)||!id(d)||!id(org)||!id(channel)||!/^\d+$/.test(String(rev))||data.get('approved')!=='yes')return error('Review the saved draft, destination and timing before sending.',400,true);
 const already=await load(env,uid,c,d);if(already)return result(wrap(already));
 const stored=await stateRow(env,uid);
 if(!stored||stored.revision!==Number(rev))return error('Your workspace changed. Reload and review the saved draft.',409,true);
 const state=JSON.parse(stored.body),campaign=state.campaigns.find(x=>x.id===c),draft=campaign?.drafts.find(x=>x.id===d);
 if(!draft||!allowed.includes(draft.kind)||draft.approved!==true||draft.manualHandoffAt||draft.manualPublishedOn||draft.manualReminderAt||M.draftCaptionIssue(draft))return error('Approve a saved Facebook or Instagram image post with no manual publication or reminder.',409,true);
 const text=caption(draft.text);
 if(!text||enc.encode(text).length>8800||caption(data.get('text'))!==text)return error('The reviewed wording differs from the saved caption. Reopen the draft.',409,true);
 const saved=M.savedBufferBusiness(state,campaign),service=draft.kind==='Facebook post'?'facebook':'instagram';
 if(!saved||saved.org!==org||!saved.channels.some(ch=>ch.id===channel&&ch.service===service))return error('Choose and save the correct Buffer account for this campaign’s business in Guided setup.',409,true);
 const due=data.get('due')||'',sendNow=data.get('sendNow')==='yes';
 if(!['','automatic'].includes(data.get('delivery')||'')||data.get('delivery')!=='automatic'||sendNow&&due||due&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(due)||!Number.isFinite(Date.parse(due))||Date.parse(due)<Date.now()+60000))return error('Choose automatic delivery and a valid future time, or the next available slot.',400,true);
 const image=await parseImage(data.get('image'));if(!image)return error('The reviewed artwork is invalid or exceeds the image limit.',400,true);
 let token,target;
 try{token=await readKey(env,uid);const rows=await channels(env,uid,token,org,fetcher);target=rows.find(ch=>ch.id===channel&&matches(draft.kind,ch));if(!target)return error('The saved destination is no longer a usable Facebook Page or Instagram business account.',409,true);}
 catch(ex){return error(ex instanceof BufferError?ex.message:'Could not check the connection.',ex.status||502,true);}
 const key='dtrms_pub_'+await hash(JSON.stringify([uid,c,d])),at=now(),pending={state:'pending',at,channel:target.name,captionHash:await hash(text),delivery:'automatic'};
 const previewRaw=data.get('preview');let preview=null;
 if(typeof previewRaw==='string'&&previewRaw.length<=140000&&await parseImage(previewRaw)){preview=JSON.stringify({image:previewRaw,text,video:false});pending.hasPreview=true;}
 // Unique primary key and revision condition prevent different tabs/channels claiming the same draft.
 const claim=await env.DB.prepare('INSERT OR IGNORE INTO buffer_receipts(user_id,campaign,draft,receipt_key,channel_id,kind,channel_name,receipt,preview,created_at) SELECT ?,?,?,?,?,?,?,?,?,? FROM workspaces WHERE user_id=? AND revision=?').bind(uid,c,d,key,channel,draft.kind,target.name,JSON.stringify(pending),preview,at,uid,stored.revision).run();
 if(claim.meta.changes!==1){const r=await load(env,uid,c,d);return r?result(wrap(r)):error('Workspace changed before publishing. Review the latest saved draft.',409,true);}
 let assetId;
 try{
  assetId=await upload(token,org,image,fetcher);
  // A newer save means the reviewed state may have changed; never submit it silently.
  const latest=await stateRow(env,uid);
  if(latest?.revision!==stored.revision||await readKey(env,uid)!==token||due&&Date.parse(due)<Date.now()+60000)throw Error('changed');
  await reserve(env,uid); // reserve quota before recording the mutation-ready receipt
 }catch{
  if(await remove(env,uid,key,pending))return error('No post creation was attempted. Check artwork, credentials, workspace or request limits and retry.',409,true);
  return error('The existing attempt could not be cleared. Check the calendar before taking further action.',409);
 }
 const armed={...pending,assetId};if(!await writeReceipt(env,uid,key,pending,armed))return error('Could not record the submission. Check your calendar.',409);
 const input={text,channelId:channel,schedulingType:'automatic',mode:sendNow?'shareNow':due?'customScheduled':'addToQueue',assets:[{image:{id:assetId}}],metadata:service==='facebook'?{facebook:{type:'post'}}:{instagram:{type:'post',shouldShareToFeed:true}},...(due?{dueAt:due}:{})};
 let response;
 try{response=await send(env,uid,token,input,fetcher);}catch{return error('Buffer did not confirm the post. The saved attempt prevents duplicates; check Buffer first.',502);}
 if(response.rejected){
  if(await remove(env,uid,key,armed))return error('Buffer rejected this post. Check the destination, permissions and plan limits.',400,true);
  return error('The saved attempt could not be cleared. Check Buffer before retrying.',409);
 }
 if(!response.post)return error('Buffer did not return a confirmed post reference. Check Buffer before trying again.',502);
 const p=response.post,receipt={...armed,state:'queued',id:p.id,dueAt:typeof p.dueAt==='string'?p.dueAt:'',status:statuses.includes(p.status)?p.status:'',checkedAt:now(),contentVerified:p.channelId===channel&&caption(p.text)===text&&Array.isArray(p.assets)&&p.assets.some(a=>a.id===assetId)};
 if(!await writeReceipt(env,uid,key,armed,receipt))return error('Buffer returned a reference but Studio could not save it. Check Buffer before trying again.',502);
 return result(wrap(await load(env,uid,c,d)));
}
async function findPost(env,uid,postId,fetcher){
 if(!id(postId))throw new BufferError('Choose a valid Buffer post reference.');
 const token=await readKey(env,uid);
 return (await graph(env,uid,token,'query { post(input: { id: '+JSON.stringify(postId)+' }) { id channelId text assets { id } status dueAt sentAt schedulingType notificationStatus } }',fetcher)).post;
}
export async function publishingAction(env,uid,action,data,fetcher){
 try{
  if(action==='dtrms_pub_calendar'){
   const row=await stateRow(env,uid),revision=data.get('revision');
   if(revision!==null&&(!/^\d+$/.test(revision)||Number(revision)!==(row?.revision||0)))return error('Workspace changed. Reload before publishing.',409);
   const {results}=await env.DB.prepare('SELECT * FROM buffer_receipts WHERE user_id=? ORDER BY created_at DESC LIMIT 251').bind(uid).all();
   let connected=false;try{connected=publishingReady(env)&&!!await readKey(env,uid);}catch{}
   return result({items:results.slice(0,250).map(rec),limited:results.length>250,bufferConfigured:connected});
  }
  if(action==='dtrms_pub_receipt')return result(wrap(await load(env,uid,data.get('campaign'),data.get('draft'))));
  if(action==='dtrms_pub_schedule')return await schedule(env,uid,data,fetcher);
  const row=await keyRow(env,uid,data.get('key'));if(!row)return error('Publishing record unavailable.',404);
  const r=JSON.parse(row.receipt);
  if(action==='dtrms_pub_preview')return row.preview?result(JSON.parse(row.preview)):error('No saved submission preview.',404);
  if(action==='dtrms_pub_refresh'||action==='dtrms_pub_resolve'&&data.get('postId')){
   const recovering=action==='dtrms_pub_resolve';
   if(recovering&&(r.state!=='pending'||r.id||data.get('at')!==r.at||data.get('checked')!=='yes'||Date.now()-Date.parse(r.at)<180000))return error('Check the previous attempt again after three minutes.',409);
   const postId=recovering?data.get('postId'):r.id;
   const p=await findPost(env,uid,postId,fetcher);
   if(!p||p.id!==postId||p.channelId!==row.channel_id||!statuses.includes(p.status))return error('Buffer did not return this saved post. Previous record retained.',409);
   if(recovering&&(!r.assetId||await hash(caption(p.text))!==r.captionHash||!p.assets?.some(a=>a.id===r.assetId)))return error('That post does not match the original account, caption and artwork.',409);
   const next={...r,state:'queued',id:postId,status:p.status,dueAt:p.dueAt||'',sentAt:p.sentAt||'',delivery:p.schedulingType==='automatic'?'automatic':'unknown',notificationStatus:p.notificationStatus||'',checkedAt:now(),...(recovering?{reconciled:true,contentVerified:true}:{})};
   if(!await writeReceipt(env,uid,row.receipt_key,r,next))return error('Record changed. Reload the calendar.',409);
   return result({receipt:next});
  }
  if(action==='dtrms_pub_resolve'){
   if(r.state!=='pending'||r.id||r.at!==data.get('at')||data.get('checked')!=='yes'||data.get('absent')!=='yes'||Date.now()-Date.parse(r.at)<180000)return error('Confirm the post is absent after checking Buffer and the social account. Wait at least three minutes.',409);
   await env.DB.prepare('INSERT OR IGNORE INTO buffer_recovery_audit(user_id,receipt_key,attempt_at,resolved_at) VALUES(?,?,?,?)').bind(uid,row.receipt_key,r.at,now()).run();
   return await remove(env,uid,row.receipt_key,r)?result({released:true}):error('Record changed. Reload the calendar.',409);
  }
  return error('This publishing function is not available yet.',501);
 }catch(ex){return error(ex instanceof BufferError?ex.message:'Publishing storage or connection unavailable. Check the calendar before trying again.',ex.status||503);}
}
