import {ownerAIConfig,ownerAIStatus} from './ai-owner.mjs';
import {mailScope} from './mail.mjs';
import {headerOK} from './av.mjs';
import {storeImage,validateImageBytes,toData} from './media.mjs';
const result=data=>({data}),error=(message,status=400)=>({message,status});
const providers=['tavily','pexels'],days=()=>new Date().toISOString().slice(0,10);
const key=v=>typeof v==='string'&&v.length>=12&&v.length<=512&&!/\s/.test(v);
const allowed=(env,p)=>env.STUDIO_PILOT!=='yes'&&(p==='tavily'?env.STUDIO_ENABLE_TAVILY==='yes'&&env.STUDIO_TAVILY_FREE_CONFIRMED==='yes'&&key(env.STUDIO_TAVILY_KEY):p==='pexels'&&env.STUDIO_ENABLE_PEXELS==='yes'&&env.STUDIO_PEXELS_FREE_CONFIRMED==='yes'&&key(env.STUDIO_PEXELS_KEY));
async function config(env,uid,p,decrypt=false){
 const personal=await ownerAIConfig(env,uid,p,{decrypt});if(personal)return personal;
 return {available:allowed(env,p),key:decrypt?env[p==='tavily'?'STUDIO_TAVILY_KEY':'STUDIO_PEXELS_KEY']:undefined,version:0,personal:false};
}
const limits={tavily:{daily:6,monthly:30,installationDaily:30,installationMonthly:200},pexels:{daily:10,monthly:50,installationDaily:40,installationMonthly:500}};
const prefs=(env,uid)=>env.DB.prepare('SELECT * FROM discovery_preferences WHERE user_id=?').bind(uid).first();
async function scopeFor(env,uid){const r=await env.DB.prepare('SELECT body,revision FROM workspaces WHERE user_id=?').bind(uid).first();if(!r)return null;const s=await mailScope(uid,JSON.parse(r.body));return s?{...s,revision:r.revision}:null;}
export async function discoveryStatus(env,uid,p){
 const row=await prefs(env,uid),day=days(),l=limits[p],available=(await config(env,uid,p)).available;
 const n=await env.DB.prepare("SELECT COUNT(*) total,COALESCE(SUM(user_id=?),0) own,COALESCE(SUM(day=?),0) today,COALESCE(SUM(day=? AND user_id=?),0) ownToday FROM discovery_attempts WHERE provider=? AND month=?").bind(uid,day,day,uid,p,day.slice(0,7)).first();
 const capped=n.own>=l.monthly||n.total>=l.installationMonthly||n.today>=l.installationDaily||n.ownToday>=l.daily;
 return {personal:await ownerAIStatus(env,uid,p),available,configured:available&&row?.[p]===1,ready:available&&row?.[p]===1&&!capped,used:n.own,limit:l.monthly,period:'month',reason:!available||row?.[p]!==1?'not_enabled':capped?'local_cap':''};
}
export async function discoveryPreference(env,uid,data){
 const p=data.get('provider'),enabled=data.get('enabled');
 if(!providers.includes(p)||!['yes','no'].includes(enabled))return error('Choose a discovery service.');
 if(enabled==='yes'&&(!(await config(env,uid,p)).available||data.get('confirm')!=='yes'))return error('The administrator must configure a verified free-plan key, and you must confirm use.',409);
 await env.DB.prepare('INSERT INTO discovery_preferences(user_id,'+p+') VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET '+p+'=excluded.'+p).bind(uid,enabled==='yes'?1:0).run();
 return result(await discoveryStatus(env,uid,p));
}
async function reserve(env,uid,p){
 if(!(await config(env,uid,p)).available)return false;
 const day=days(),month=day.slice(0,7),at=Date.now(),l=limits[p];
 const r=await env.DB.prepare('INSERT INTO discovery_attempts(user_id,provider,month,day,at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM discovery_preferences WHERE user_id=? AND '+p+'=1) AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND month=? AND user_id=?)<? AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND month=?)<? AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND day=? AND user_id=?)<? AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND day=?)<? AND NOT EXISTS(SELECT 1 FROM discovery_attempts WHERE provider=? AND user_id=? AND at>?)').bind(uid,p,month,day,at,uid,p,month,uid,l.monthly,p,month,l.installationMonthly,p,day,uid,l.daily,p,day,l.installationDaily,p,uid,at-5000).run();
 return r.meta.changes===1;
}
async function sameConnection(env,uid,p,prior){const next=await config(env,uid,p,true);return next.available&&next.key===prior.key&&next.version===prior.version&&next.personal===prior.personal&&(await prefs(env,uid))?.[p]===1;}
const sensitive=v=>/[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:sk-|gsk_|AIza|AQ\.|ck_|cs_|re_|tvly-)[A-Za-z0-9_.-]{10,}|(?:\+?\d[\d ().-]{8,}\d)/i.test(v);
const clean=(v,max)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/[\x00-\x1f\x7f]/g,' ').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email omitted]').replace(/(?:\+?\d[\d ().-]{8,}\d)/g,'[number omitted]').trim().slice(0,max):'';
function publicURL(v,hosts=null,prefix=''){
 try{const u=new URL(v);if(typeof v!=='string'||v.length>1800||!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||!u.hostname.includes('.')||/^(\d+\.|\[)|\.(?:local|localhost|internal|test)$/i.test(u.hostname)&&!hosts||hosts&&(u.protocol!=='https:'||!hosts.includes(u.hostname))||prefix&&!u.pathname.startsWith(prefix))return '';return u.href;}catch{return '';}
}
async function readBytes(r,limit){
 if(!r.ok||!r.body||Number(r.headers.get('content-length'))>limit)throw Error('unavailable');
 const reader=r.body.getReader(),chunks=[];let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>limit){await reader.cancel();throw Error('oversized');}chunks.push(value);}}finally{reader.releaseLock();}
 return new Uint8Array(await new Blob(chunks).arrayBuffer());
}
async function json(r){if(!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('invalid');return JSON.parse(new TextDecoder().decode(await readBytes(r,300000)));}
async function pexels(key,path,fetcher){return fetcher('https://api.pexels.com/v1/'+path,{method:'GET',redirect:'error',credentials:'omit',headers:{Authorization:key,Accept:'application/json'},signal:AbortSignal.timeout(10000)});}
function photo(row){
 if(!Number.isSafeInteger(row?.id)||row.id<=0)return null;
 const page=publicURL(row.url,['www.pexels.com','pexels.com'],'/photo/'),thumb=publicURL(row.src?.medium,['images.pexels.com'],'/photos/'+row.id+'/'),image=publicURL(row.src?.large,['images.pexels.com'],'/photos/'+row.id+'/');
 if(!page||!thumb||!image||!new URL(page).pathname.replace(/\/$/,'').endsWith('-'+row.id))return null;
 return {id:row.id,page,creator:clean(row.photographer,100)||'Pexels contributor',title:clean(row.alt,120)||'Stock photo',image:thumb,download:image};
}
function stockVideo(row){
 const id=row?.id;if(!Number.isSafeInteger(id)||id<1||!Number.isFinite(row.duration)||row.duration<1||row.duration>60)return null;
 const page=publicURL(row.url,['www.pexels.com','pexels.com'],'/video/'),image=publicURL(row.image,['images.pexels.com','static-videos.pexels.com'],'/videos/'+id+'/');
 if(!page||!new URL(page).pathname.replace(/\/$/,'').endsWith('-'+id))return null;
 // Only known Pexels-hosted direct MP4 files. Never fetch Vimeo/HLS, external
 // arbitrary URLs, redirects, or large HD/4K variants on the user's behalf.
 const files=(Array.isArray(row.video_files)?row.video_files:[]).slice(0,40).map(f=>{
  const url=publicURL(f.link,['videos.pexels.com','video.pexels.com'],'/video-files/'+id+'/');
  const width=Number(f.width),height=Number(f.height);
  if(!url||!new URL(url).pathname.toLowerCase().endsWith('.mp4')||f.file_type!=='video/mp4'||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<160||height<160||width>1080||height>1920||width*height>1200000)return null;
  return {url,width,height};
 }).filter(Boolean).sort((a,b)=>Number(b.height>b.width)-Number(a.height>a.width)||a.width*a.height-b.width*b.height);
 if(!files.length)return null;
 const {url,width,height}=files[0];
 return {id,page,creator:clean(row.user?.name,100)||'Pexels contributor',duration:row.duration,image,width,height,download:url};
}
export async function discoveryAction(env,uid,data,fetcher=fetch){
 const action=data.get('action'),p=action==='dtrms_research'?'tavily':'pexels',scope=await scopeFor(env,uid);
 if(!scope)return error('Complete your current business setup first.',409);
 const connection=await config(env,uid,p,true);
 if(!connection.available||!connection.key||(await prefs(env,uid))?.[p]!==1)return error('This optional service is off. Free browser search remains available.',409);
 if(action==='dtrms_research'){
  const query=typeof data.get('query')==='string'?data.get('query').trim():'',domains={all:[],tiktok:['tiktok.com'],instagram:['instagram.com'],youtube:['youtube.com']},filter=data.get('scope')||'all';
  if(query.length<3||query.length>300||sensitive(query)||!Object.hasOwn(domains,filter))return error('Enter a public marketing search phrase without private contact details or credentials.');
  if(!await reserve(env,uid,p)||!await sameConnection(env,uid,p,connection))return error('Studio search allowance reached or search is busy. Use the free browser links.',429);
  try{
   const r=await fetcher('https://api.tavily.com/search',{method:'POST',redirect:'error',credentials:'omit',headers:{Authorization:'Bearer '+connection.key,'Content-Type':'application/json'},body:JSON.stringify({query,search_depth:'basic',max_results:8,include_answer:false,include_raw_content:false,include_images:false,auto_parameters:false,safe_search:true,...(domains[filter].length?{include_domains:domains[filter]}:{})}),signal:AbortSignal.timeout(12000)});
   const body=await json(r);if(!Array.isArray(body.results))throw Error('invalid');
   const seen=new Set(),results=[];
   for(const x of body.results.slice(0,8)){const url=publicURL(x?.url),title=clean(x?.title,300);if(!url||!title||seen.has(url)||domains[filter].length&&!domains[filter].some(d=>new URL(url).hostname===d||new URL(url).hostname.endsWith('.'+d)))continue;seen.add(url);results.push({url,title,snippet:clean(x.content,1000),date:days()});}
   if((await scopeFor(env,uid))?.key!==scope.key||!await sameConnection(env,uid,p,connection))return error('Business changed. Reopen the search.',409);
   return result({results});
  }catch{return error('Public search is unavailable. No retry was made; use the free browser links.',502);}
 }
 if(action==='dtrms_stock_search'){
  const query=typeof data.get('query')==='string'?data.get('query').trim():'';
  if(!query||query.length>100||!/^[\p{L}\p{N} ,&-]+$/u.test(query)||sensitive(query))return error('Enter a short public footage theme.');
  if(!await reserve(env,uid,p)||!await sameConnection(env,uid,p,connection))return error('Studio stock search allowance reached or search is busy.',429);
  try{
   const body=await json(await pexels(connection.key,'videos/search?'+new URLSearchParams({query,orientation:'portrait',size:'small',per_page:'8'}),fetcher));
   const videos=(Array.isArray(body.videos)?body.videos:[]).slice(0,8).map(stockVideo).filter(Boolean);
   if((await scopeFor(env,uid))?.key!==scope.key||!await sameConnection(env,uid,p,connection))return error('Business or Pexels setting changed. Reopen the footage picker.',409);
   await env.DB.prepare('DELETE FROM stock_video_choices WHERE user_id=? AND expires_at<?').bind(uid,Date.now()).run();
   for(const v of videos)await env.DB.prepare('INSERT OR REPLACE INTO stock_video_choices(user_id,scope,video_id,page,creator,expires_at) VALUES(?,?,?,?,?,?)').bind(uid,scope.key,v.id,v.page,v.creator,Date.now()+30*60000).run();
   return result({results:videos.map(({download,...v})=>({...v,importable:true}))});
  }catch{return error('Stock footage search unavailable. Browse Pexels directly instead.',502);}
 }
 if(action==='dtrms_stock_video_import'){
  const id=Number(data.get('id')),max=Number(data.get('maxBytes'));
  if(!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(max)||max<12||max>16000000||data.get('confirm')!=='yes')return error('Choose a recent clip and confirm usage rights.',409);
  const choice=await env.DB.prepare('SELECT * FROM stock_video_choices WHERE user_id=? AND scope=? AND video_id=? AND expires_at>?').bind(uid,scope.key,id,Date.now()).first();
  if(!choice)return error('Find this footage again in the current business.',409);
  if(!await reserve(env,uid,p)||!await sameConnection(env,uid,p,connection))return error('Studio stock allowance reached or import is busy. Wait a few seconds and retry.',429);
  try{
   const meta=stockVideo(await json(await pexels(connection.key,'videos/videos/'+id,fetcher)));
   if(!meta||meta.id!==id||meta.page!==choice.page||meta.creator!==choice.creator)throw Error('Source changed');
   const response=await fetcher(meta.download,{method:'GET',redirect:'error',credentials:'omit',headers:{Accept:'video/mp4'},signal:AbortSignal.timeout(18000)});
   if((response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='video/mp4')throw Error('Invalid file');
   const bytes=await readBytes(response,max);if(!headerOK('video/mp4',bytes))throw Error('Invalid MP4');
   if((await scopeFor(env,uid))?.key!==scope.key||!await sameConnection(env,uid,p,connection))return error('Business or Pexels setting changed. Reopen the footage picker.',409);
   // Transfer only to the signed-in requester. Existing in-browser clip
   // validation and save-to-private-library workflow handles the actual file.
   return result({clip:bytes});
  }catch{return error('The stock clip could not be imported within the file limit. Open the original and upload a smaller permitted MP4 instead.',502);}
 }
 if(action==='dtrms_stock_photo_search'){
  const query=typeof data.get('query')==='string'?data.get('query').trim():'';
  if(!query||query.length>100||!/^[\p{L}\p{N} ,&-]+$/u.test(query)||sensitive(query))return error('Enter a short public image theme.');
  if(!await reserve(env,uid,p)||!await sameConnection(env,uid,p,connection))return error('Studio stock search allowance reached or search is busy.',429);
  try{const rows=await json(await pexels(connection.key,'search?'+new URLSearchParams({query,per_page:'8'}),fetcher)),photos=(rows.photos||[]).slice(0,8).map(photo).filter(Boolean);
   if((await scopeFor(env,uid))?.key!==scope.key||!await sameConnection(env,uid,p,connection))return error('Business changed. Reopen the artwork picker.',409);
   await env.DB.prepare('DELETE FROM stock_photo_choices WHERE user_id=? AND expires_at<?').bind(uid,Date.now()).run();
   for(const x of photos)await env.DB.prepare('INSERT OR REPLACE INTO stock_photo_choices(user_id,scope,photo_id,expires_at) VALUES(?,?,?,?)').bind(uid,scope.key,x.id,Date.now()+30*60000).run();
   return result({results:photos.map(({download,...x})=>x)});
  }catch{return error('Stock search unavailable. Browse Pexels directly instead.',502);}
 }
 if(action==='dtrms_stock_photo_import'){
  const id=Number(data.get('id'));if(!Number.isSafeInteger(id)||id<=0||data.get('confirm')!=='yes'||!await env.DB.prepare('SELECT photo_id FROM stock_photo_choices WHERE user_id=? AND scope=? AND photo_id=? AND expires_at>?').bind(uid,scope.key,id,Date.now()).first())return error('Choose a recent photo from this business and confirm usage rights.',409);
  if(!await reserve(env,uid,p)||!await sameConnection(env,uid,p,connection))return error('Studio stock allowance reached or import is busy. Wait a few seconds and retry.',429);
  try{
   const meta=photo(await json(await pexels(connection.key,'photos/'+id,fetcher)));if(!meta||meta.id!==id)throw Error('invalid');
   const r=await fetcher(meta.download,{method:'GET',redirect:'error',credentials:'omit',headers:{Accept:'image/jpeg,image/png,image/webp'},signal:AbortSignal.timeout(12000)});
   const mime=(r.headers.get('content-type')||'').split(';')[0],bytes=await readBytes(r,5500000),image=await validateImageBytes(bytes,mime);if(!image)throw Error('invalid');
   if((await scopeFor(env,uid))?.key!==scope.key||!await sameConnection(env,uid,p,connection))return error('Business or stock setting changed. Reopen the picker.',409);
   const encoded=toData(bytes,mime),saved=await storeImage(env,uid,encoded);if(saved.status)return saved;
   await env.DB.prepare('INSERT OR IGNORE INTO stock_photo_sources(user_id,scope,image_id,photo_id,creator,page) VALUES(?,?,?,?,?,?)').bind(uid,scope.key,saved.data.id,id,meta.creator,meta.page).run();
   return result({id:saved.data.id,data:encoded,source:{creator:meta.creator,page:meta.page,provider:'Pexels'}});
  }catch{return error('Photo import unavailable. Open the original and upload a permitted image instead.',502);}
 }
 return error('Unsupported discovery operation.',501);
}
