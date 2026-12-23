const enc=new TextEncoder(),dec=new TextDecoder(),now=()=>new Date().toISOString();
export const ownerModels={gemini:['gemini-3.5-flash-lite'],groq:['openai/gpt-oss-20b','openai/gpt-oss-120b']};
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
async function verifyModel(env,row,fetcher){
 const key=await unseal(env,row),gemini=row.provider==='gemini';
 const url=gemini?'https://generativelanguage.googleapis.com/v1beta/models/'+row.model:'https://api.groq.com/openai/v1/models/'+encodeURIComponent(row.model);
 const r=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',headers:gemini?{'x-goog-api-key':key,Accept:'application/json'}:{Authorization:'Bearer '+key,Accept:'application/json'},signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.body||!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>65536)return false;
 const reader=r.body.getReader(),chunks=[];let n=0;try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>65536){await reader.cancel();return false;}chunks.push(value);}}finally{reader.releaseLock();}
 const j=JSON.parse(await new Blob(chunks).text());
 return gemini?j.name==='models/'+row.model&&Array.isArray(j.supportedGenerationMethods)&&j.supportedGenerationMethods.includes('generateContent'):j.id===row.model&&j.object==='model';
}
async function disable(env,uid,p){await env.DB.prepare('UPDATE ai_preferences SET '+p+'=0,fallback_enabled=0 WHERE user_id=?').bind(uid).run();}
export async function ownerAIAction(env,uid,data,fetcher){
 const p=data.get('provider'),mode=data.get('mode');if(!Object.hasOwn(ownerModels,p))return error('Choose Gemini or Groq.');
 try{
  const row=await read(env,uid,p);
  if(data.get('confirm')!=='yes'||String(row?.version||0)!==data.get('version'))return error('Confirm the current connection settings.',409);
  if(mode==='remove'){if(row){await disable(env,uid,p);await env.DB.prepare('DELETE FROM ai_owner_connections WHERE user_id=? AND provider=? AND version=?').bind(uid,p,row.version).run();}return result({removed:true});}
  if(!ownerAllowed(env,p))return error('Personal provider keys have not been enabled by the administrator.',409);
  if(mode==='save'){
   const key=data.get('key'),model=data.get('model');
   if(typeof key!=='string'||!/^[-A-Za-z0-9_.]{12,512}$/.test(key)||!ownerModels[p].includes(model)||data.get('free')!=='yes')return error('Enter a valid dedicated key, choose an approved model and confirm the free plan.');
   const version=(row?.version||0)+1,encrypted=await seal(env,uid,p,model,version,key);
   const saved=await env.DB.prepare("INSERT INTO ai_owner_connections(user_id,provider,encrypted_key,model,version) VALUES(?,?,?,?,?) ON CONFLICT(user_id,provider) DO UPDATE SET encrypted_key=excluded.encrypted_key,model=excluded.model,version=excluded.version,verified_at='',last_check=0 WHERE ai_owner_connections.version=?").bind(uid,p,encrypted,model,version,row?.version||0).run();
   if(saved.meta.changes!==1)return error('The connection changed. Reopen settings.',409);
   await disable(env,uid,p);return result({saved:true});
  }
  if(mode==='check'&&row){
   const t=Date.now(),claim=await env.DB.prepare("UPDATE ai_owner_connections SET last_check=?,verified_at='' WHERE user_id=? AND provider=? AND version=? AND last_check<?").bind(t,uid,p,row.version,t-30000).run();
   if(claim.meta.changes!==1)return error('Connection check already running or recently attempted.',429);
   await disable(env,uid,p);
   let valid=false;try{valid=await verifyModel(env,row,fetcher);}catch{}
   if(!valid)return error('The provider did not confirm this key and model. Check your account, free-plan eligibility, permissions and model. No generation was requested.',502);
   const saved=await env.DB.prepare('UPDATE ai_owner_connections SET verified_at=? WHERE user_id=? AND provider=? AND version=? AND last_check=?').bind(now(),uid,p,row.version,t).run();
   return saved.meta.changes===1?result({verified:true}):error('Connection changed while checking.',409);
  }
  return error('Choose a saved connection to check.');
 }catch{return error('Personal connection setup is unavailable.',503);}
}
