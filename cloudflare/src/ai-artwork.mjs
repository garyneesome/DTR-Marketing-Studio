import {ownerAIConfig,ownerAIStatus} from './ai-owner.mjs';
import {parseImage,toData,validateImageBytes} from './media.mjs';
export const ART_MODEL='@cf/black-forest-labs/flux-1-schnell';
export const KLEIN_MODEL='@cf/black-forest-labs/flux-2-klein-4b';
const POLL_MODEL='black-forest-labs/flux.1-schnell';
const options={schnell:'FLUX.1 Schnell',klein:'FLUX.2 Klein 4B',pollinations:'FLUX.1 Schnell'};
const pollAvailable=env=>env.STUDIO_PILOT!=='yes'&&env.STUDIO_ENABLE_POLLINATIONS_IMAGE==='yes'&&env.STUDIO_POLLINATIONS_QUEST_CONFIRMED==='yes'&&/^sk_[A-Za-z0-9_-]{12,500}$/.test(env.STUDIO_POLLINATIONS_KEY||'');
async function pollConfig(env,uid,decrypt=false){const personal=await ownerAIConfig(env,uid,'pollinations_image',{decrypt});return personal||{available:pollAvailable(env),personal:false,version:0,key:decrypt?env.STUDIO_POLLINATIONS_KEY:undefined};}
const kleinAvailable=env=>env.STUDIO_ENABLE_FLUX2_ARTWORK==='yes'&&available(env);
const USER_LIMIT=2,INSTALL_LIMIT=4;
const day=()=>new Date().toISOString().slice(0,10);
const available=env=>env.STUDIO_ENABLE_WORKERS_AI_ARTWORK==='yes'&&typeof env.AI?.run==='function';
const clean=v=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\b(?:sk_|pk_|sk-|gsk_|AIza|ck_|cs_|re_|tvly-)[A-Za-z0-9_.-]{10,}/gi,'[credential omitted]').replace(/https?:\/\/\S+/gi,'[link omitted]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email omitted]').replace(/(?:\+?\d[\d ().-]{7,}\d)/g,'[number omitted]').trim():'';
const formats={square:'square composition',portrait:'portrait-friendly central composition',vertical:'vertical-friendly central composition',landscape:'wide landscape-friendly composition'};
export async function artworkStatus(env,uid,p='cloudflare'){
 const external=p==='pollinations',info={available:external?(await pollConfig(env,uid)).available:available(env),configured:false,ready:false,used:0,limit:USER_LIMIT,period:'day',model:'FLUX.1 Schnell',models:external?['pollinations']:kleinAvailable(env)?['schnell','klein']:['schnell'],reason:'not_enabled'};
 if(external)info.personal=await ownerAIStatus(env,uid,'pollinations_image');
 if(!info.available)return info;
 const row=await env.DB.prepare('SELECT enabled,pollinations_enabled FROM ai_artwork_preferences WHERE user_id=?').bind(uid).first();
 const counts=await env.DB.prepare('SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN user_id=? THEN 1 ELSE 0 END),0) own FROM ai_artwork_attempts WHERE day=?').bind(uid,day()).first();
 info.configured=row?.[external?'pollinations_enabled':'enabled']===1;info.used=counts.own;
 info.ready=info.configured&&counts.own<USER_LIMIT&&counts.total<INSTALL_LIMIT;
 info.reason=!info.configured?'not_enabled':info.ready?'':'local_cap';
 return info;
}
export async function artworkPreference(env,uid,data){
 const mode=data.get('enabled'),provider=data.get('provider')||'cloudflare',external=provider==='pollinations',field=external?'pollinations_enabled':'enabled';
 if(!['cloudflare','pollinations'].includes(provider))return {status:400,message:'Choose a supported artwork provider.'};
 if(!['yes','no'].includes(mode))return {status:400,message:'Choose whether to enable AI artwork.'};
 if(mode==='yes'&&!(external?(await pollConfig(env,uid)).available&&data.get('confirm')==='yes':available(env)))return {status:503,message:'AI artwork has not been enabled by the installation administrator.'};
 await env.DB.prepare('INSERT INTO ai_artwork_preferences(user_id,'+field+') VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET '+field+'=excluded.'+field).bind(uid,mode==='yes'?1:0).run();
 return {data:await artworkStatus(env,uid,provider)};
}
async function bounded(r,max){
 if(!r.ok||!r.body||Number(r.headers.get('content-length'))>max)throw Error('unavailable');
 const reader=r.body.getReader(),chunks=[];let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('too large');}chunks.push(value);}}finally{reader.releaseLock();}
 return new Uint8Array(await new Blob(chunks).arrayBuffer());
}
async function pollArtwork(key,prompt,width,height,fetcher,current){
 // Only an exact official zero-price model returned by the current catalog.
 // A separately confirmed Quest-only, no-paid-balance key is required.
 const headers={Authorization:'Bearer '+key,Accept:'application/json'};
 const catalog=await fetcher('https://gen.pollinations.ai/image/models?source=official&free=true&query=flux.1-schnell',{method:'GET',redirect:'error',credentials:'omit',headers,signal:AbortSignal.timeout(10000)});
 if(!/^application\/json(?:;|$)/i.test(catalog.headers.get('content-type')||''))throw Error('Catalog unavailable');
 const list=JSON.parse(new TextDecoder().decode(await bounded(catalog,300000)));
 if(!Array.isArray(list)||!list.some(m=>(m.name===POLL_MODEL||m.id===POLL_MODEL)&&(!Array.isArray(m.required_safety)||m.required_safety.length===0)))return {status:409,message:'Pollinations does not currently list the selected model as free without surcharges. No image generation was requested.'};
 if(!await current())return {status:409,message:'Artwork connection changed. No image generation was requested.'};
 const u=new URL('https://gen.pollinations.ai/image/'+encodeURIComponent(prompt));u.searchParams.set('model',POLL_MODEL);u.searchParams.set('width',String(width));u.searchParams.set('height',String(height));u.searchParams.set('seed',String(crypto.getRandomValues(new Uint32Array(1))[0]%2147483647));
 const r=await fetcher(u.href,{method:'GET',redirect:'error',credentials:'omit',headers:{Authorization:headers.Authorization,Accept:'image/png,image/jpeg,image/webp'},signal:AbortSignal.timeout(45000)});
 const mime=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 const parsed=await validateImageBytes(await bounded(r,5500000),mime);
 if(!parsed)throw Error('Invalid image');return {image:toData(parsed.bytes,mime).split(',')[1]};
}
export async function artworkGenerate(env,uid,data,fetcher=fetch){
 const engine=data.get('engine')||'schnell',external=engine==='pollinations',field=external?'pollinations_enabled':'enabled';
 const connection=external?await pollConfig(env,uid,true):null;
 if(!Object.hasOwn(options,engine)||!(external?connection.available&&connection.key:engine==='klein'?kleinAvailable(env):available(env)))return {status:501,message:'AI artwork is not enabled. Use your free local design or upload a photo.'};
 const raw=data.get('brief'),job=data.get('job'),format=data.get('format');
 if(typeof raw!=='string'||raw.length>1200||clean(raw).length<5||typeof job!=='string'||!/^[a-f0-9]{32}$/.test(job)||!Object.hasOwn(formats,format))return {status:400,message:'Add a short visual description and choose an artwork format.'};
 const now=Date.now(),today=day();
 const claim=await env.DB.prepare('INSERT OR IGNORE INTO ai_artwork_attempts(user_id,job,day,at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM ai_artwork_preferences WHERE user_id=? AND '+field+'=1) AND (SELECT COUNT(*) FROM ai_artwork_attempts WHERE day=? AND user_id=?)<? AND (SELECT COUNT(*) FROM ai_artwork_attempts WHERE day=?)<? AND NOT EXISTS(SELECT 1 FROM ai_artwork_attempts WHERE day=? AND user_id=? AND at>?)').bind(uid,job,today,now,uid,today,uid,USER_LIMIT,today,INSTALL_LIMIT,today,uid,now-30000).run();
 if(claim.meta.changes!==1)return {status:429,message:'AI artwork is off, already requested, busy or at the daily Studio limit. Your local design is still available.'};
 const prompt='Create an illustrative promotional background: '+clean(raw)+'; '+formats[format]+', keep key subjects away from edges for cropping, leave room for editable marketing text, no embedded text, logos or watermarks. Use the visual description only.';
 let output;
 try{
  const [width,height]=({square:[768,768],portrait:[768,1024],vertical:[576,1024],landscape:[1024,576]})[format];
  if(external){const current=async()=>{const next=await pollConfig(env,uid,true),pref=await env.DB.prepare('SELECT pollinations_enabled FROM ai_artwork_preferences WHERE user_id=?').bind(uid).first();return next.available&&next.key===connection.key&&next.version===connection.version&&next.personal===connection.personal&&pref?.pollinations_enabled===1;};if(!await current())return {status:409,message:'Artwork connection changed. Reopen settings.'};output=await pollArtwork(connection.key,prompt,width,height,fetcher,current);if(output.status)return output;}
  else if(engine==='klein'){const form=new FormData();form.append('prompt',prompt);form.append('width',String(width));form.append('height',String(height));const r=new Response(form);output=await env.AI.run(KLEIN_MODEL,{multipart:{body:r.body,contentType:r.headers.get('content-type')}});}
  else output=await env.AI.run(ART_MODEL,{prompt,steps:4});
 }
 catch{return {status:503,message:'The selected provider could not create the artwork. No automatic retry was made. Use your local design or try later.'};}
 const image=output?.image;
 if(typeof image!=='string'||image.length>7400000)return {status:502,message:'AI returned an unusable image. Your existing artwork is unchanged.'};
 // Validate actual image headers and bounds rather than trusting a declared MIME type.
 const mime=image.startsWith('/9j/')?'image/jpeg':image.startsWith('iVBORw0KGgo')?'image/png':image.startsWith('UklGR')?'image/webp':'';
 const parsed=mime&&await parseImage('data:'+mime+';base64,'+image);
 if(!parsed)return {status:502,message:'AI returned an invalid image. Your existing artwork is unchanged.'};
 return {data:{provider:external?'Pollinations':'Cloudflare',model:options[engine],mime,image,attempts:1}};
}
