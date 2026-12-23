const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>new Date().toISOString();
export const ownerModels={gemini:['gemini-3.5-flash-lite'],groq:['openai/gpt-oss-20b','openai/gpt-oss-120b'],tavily:['basic-search'],pexels:['stock-library'],pollinations_image:['black-forest-labs/flux.1-schnell']};
const error=(message,status=400)=>({message,status}),result=data=>({data});
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),bytes=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
const ownerAllowed=(env,p)=>env.STUDIO_PILOT!=='yes'&&env.STUDIO_ALLOW_OWNER_AI_KEYS==='yes'&&/^[a-f0-9]{64}$/i.test(env.STUDIO_CREDENTIAL_KEY||'')&&Object.hasOwn(ownerModels,p)&&env['STUDIO_ENABLE_'+p.toUpperCase()]==='yes';
const read=(env,uid,p)=>env.DB.prepare('SELECT * FROM ai_owner_connections WHERE user_id=? AND provider=?').bind(uid,p).first();
const aad=(uid,p,model,version)=>enc.encode(JSON.stringify(['studio-ai-owner-v1',uid,p,model,version]));
async function cryptoKey(env){return crypto.subtle.importKey('raw',Uint8Array.from(env.STUDIO_CREDENTIAL_KEY.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt']);}
async function seal(env,uid,p,model,version,key){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid,p,model,version)},await cryptoKey(env),enc.encode(key));return 'v1.'+b64(iv)+'.'+b64(ct);}
async function unseal(env,row){const [v,iv,ct]=row.encrypted_key.split('.');if(v!=='v1'||!iv||!ct)throw Error('bad key');return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:aad(row.user_id,row.provider,row.model,row.version)},await cryptoKey(env),bytes(ct)));}
export async function ownerAIStatus(env,uid,p){
 if(!Object.hasOwn(ownerModels,p))return null;
 const row=await read(env,uid,p);
 return {allowed:ownerAllowed(env,p),saved:!!row,verified:!!row?.verified_at,model:row?.model||ownerModels[p][0],models:ownerModels[p],version:row?.version||0};
}
// If a personal connection exists, never substitute the shared key when it
// is disabled, unverified, revoked, or cannot be decrypted.
export async function ownerAIConfig(env,uid,p,{decrypt=false}={}){
 if(!Object.hasOwn(ownerModels,p))return null;
 const row=await read(env,uid,p);if(!row)return null;
 const ready=ownerAllowed(env,p)&&!!row.verified_at&&ownerModels[p].includes(row.model);
 if(!ready||!decrypt)return {personal:true,available:ready,model:row.model,version:row.version};
 try{return {personal:true,available:true,model:row.model,version:row.version,key:await unseal(env,row)};}catch{return {personal:true,available:false,model:row.model,version:row.version};}
}
const discoveryLimits={tavily:[6,30,30,200],pexels:[10,50,40,500]};
async function checkQuota(env,uid,p){
 const day=now().slice(0,10),month=day.slice(0,7),l=discoveryLimits[p],at=Date.now();
 const r=await env.DB.prepare('INSERT INTO discovery_attempts(user_id,provider,month,day,at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND month=? AND user_id=?)<? AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND month=?)<? AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND day=? AND user_id=?)<? AND (SELECT COUNT(*) FROM discovery_attempts WHERE provider=? AND day=?)<? AND NOT EXISTS(SELECT 1 FROM discovery_attempts WHERE provider=? AND user_id=? AND at>?)').bind(uid,p,month,day,at,p,month,uid,l[1],p,month,l[3],p,day,uid,l[0],p,day,l[2],p,uid,at-5000).run();
 return r.meta.changes===1;
}
async function verifyModel(env,row,fetcher){
 const key=await unseal(env,row),gemini=row.provider==='gemini',p=row.provider;
 if(['tavily','pexels','pollinations_image'].includes(p)){
  const url=p==='tavily'?'https://api.tavily.com/search':p==='pexels'?'https://api.pexels.com/v1/curated?per_page=1':'https://gen.pollinations.ai/image/models?source=official&free=true&query=flux.1-schnell';
  const r=await fetcher(url,{method:p==='tavily'?'POST':'GET',redirect:'error',credentials:'omit',headers:{Authorization:p==='pexels'?key:'Bearer '+key,Accept:'application/json',...(p==='tavily'?{'Content-Type':'application/json'}:{})},...(p==='tavily'?{body:JSON.stringify({query:'public weather forecast',search_depth:'basic',max_results:1,include_answer:false,include_raw_content:false,include_images:false,auto_parameters:false,safe_search:true})}:{}),signal:AbortSignal.timeout(10000)});
  const j=await readJSON(r,300000);
  return p==='tavily'?Array.isArray(j?.results):p==='pexels'?Array.isArray(j?.photos):Array.isArray(j)&&j.some(m=>(m.name===row.model||m.id===row.model)&&(!Array.isArray(m.required_safety)||m.required_safety.length===0));
 }

 const url=gemini?'https://generativelanguage.googleapis.com/v1beta/models/'+row.model:'https://api.groq.com/openai/v1/models/'+encodeURIComponent(row.model);
 const r=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',headers:gemini?{'x-goog-api-key':key,Accept:'application/json'}:{Authorization:'Bearer '+key,Accept:'application/json'},signal:AbortSignal.timeout(10000)});
 const j=await readJSON(r,65536);if(!j)return false;
 return gemini?j.name==='models/'+row.model&&Array.isArray(j.supportedGenerationMethods)&&j.supportedGenerationMethods.includes('generateContent'):j.id===row.model&&j.object==='model';
}
async function readJSON(r,limit){
 if(!r.ok||!r.body||!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>limit)return null;
 const reader=r.body.getReader(),chunks=[];let n=0;try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>limit){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
 return JSON.parse(await new Blob(chunks).text());
}
async function disable(env,uid,p){const sql=p==='pollinations_image'?'UPDATE ai_artwork_preferences SET pollinations_enabled=0 WHERE user_id=?':Object.hasOwn(discoveryLimits,p)?'UPDATE discovery_preferences SET '+p+'=0 WHERE user_id=?':'UPDATE ai_preferences SET '+p+'=0,fallback_enabled=0 WHERE user_id=?';await env.DB.prepare(sql).bind(uid).run();}
export async function ownerAIAction(env,uid,data,fetcher){
 const p=data.get('provider'),mode=data.get('mode');if(!Object.hasOwn(ownerModels,p))return error('Choose a supported optional provider.');
 try{
  const row=await read(env,uid,p);
  if(data.get('confirm')!=='yes'||String(row?.version||0)!==data.get('version'))return error('Confirm the current connection settings.',409);
  if(mode==='remove'){if(row){await disable(env,uid,p);await env.DB.prepare('DELETE FROM ai_owner_connections WHERE user_id=? AND provider=? AND version=?').bind(uid,p,row.version).run();}return result({removed:true});}
  if(!ownerAllowed(env,p))return error('Personal provider keys have not been enabled by the administrator.',409);
  if(mode==='save'){
   const key=data.get('key'),model=data.get('model');
   if(typeof key!=='string'||!/^[-A-Za-z0-9_.]{12,512}$/.test(key)||p==='pollinations_image'&&!/^sk_[A-Za-z0-9_-]{12,500}$/.test(key)||!ownerModels[p].includes(model)||data.get('free')!=='yes')return error('Enter a valid dedicated key, choose an approved model and confirm the free plan.');
   const version=(row?.version||0)+1,encrypted=await seal(env,uid,p,model,version,key);
   const saved=await env.DB.prepare("INSERT INTO ai_owner_connections(user_id,provider,encrypted_key,model,version) VALUES(?,?,?,?,?) ON CONFLICT(user_id,provider) DO UPDATE SET encrypted_key=excluded.encrypted_key,model=excluded.model,version=excluded.version,verified_at='',last_check=0 WHERE ai_owner_connections.version=?").bind(uid,p,encrypted,model,version,row?.version||0).run();
   if(saved.meta.changes!==1)return error('The connection changed. Reopen settings.',409);
   await disable(env,uid,p);return result({saved:true});
  }
  if(mode==='check'&&row){
   const t=Date.now(),claim=await env.DB.prepare("UPDATE ai_owner_connections SET last_check=?,verified_at='' WHERE user_id=? AND provider=? AND version=? AND last_check<?").bind(t,uid,p,row.version,t-30000).run();
   if(claim.meta.changes!==1)return error('Connection check already running or recently attempted.',429);
   await disable(env,uid,p);
   if(Object.hasOwn(discoveryLimits,p)&&!await checkQuota(env,uid,p))return error('Studio discovery allowance reached. Try later.',429);
   let valid=false;try{valid=await verifyModel(env,row,fetcher);}catch{}
   if(!valid)return error('The provider did not confirm this connection. Check your key, free-plan eligibility and permissions. No generation was requested.',502);
   const saved=await env.DB.prepare('UPDATE ai_owner_connections SET verified_at=? WHERE user_id=? AND provider=? AND version=? AND last_check=?').bind(now(),uid,p,row.version,t).run();
   return saved.meta.changes===1?result({verified:true}):error('Connection changed while checking.',409);
  }
  return error('Choose a saved connection to check.');
 }catch{return error('Personal connection setup is unavailable.',503);}
}
