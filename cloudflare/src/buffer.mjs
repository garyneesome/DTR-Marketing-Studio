// Secure Buffer connection and bounded read operations.
const PROVIDER='buffer',ENDPOINT='https://api.buffer.com',DAILY_LIMIT=30;
const ORGANIZATIONS='query { account { organizations { id name } } }';
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes));
const unb64=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0));
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
export const credentialReady=env=>typeof env.STUDIO_CREDENTIAL_KEY==='string'&&/^[0-9a-f]{64}$/i.test(env.STUDIO_CREDENTIAL_KEY);
export class BufferError extends Error{constructor(message,status=400){super(message);this.status=status;}}
async function cipher(env){
 if(!credentialReady(env))throw new BufferError('Secure connection storage is not configured on this Cloudflare installation.',503);
 const bytes=Uint8Array.from(env.STUDIO_CREDENTIAL_KEY.match(/../g),v=>parseInt(v,16));
 return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
}
const aad=uid=>enc.encode('studio-credential-v1:'+PROVIDER+':'+uid);
async function seal(env,uid,key){
 const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid)},await cipher(env),enc.encode(key));
 return 'v1.'+b64(iv)+'.'+b64(new Uint8Array(ct));
}
export async function readKey(env,uid){
 const row=await env.DB.prepare('SELECT encrypted FROM provider_credentials WHERE user_id=? AND provider=?').bind(uid,PROVIDER).first();
 if(!row)return '';
 try{
  const parts=row.encrypted.split('.');
  if(parts.length!==3||parts[0]!=='v1')throw Error();
  return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(parts[1]),additionalData:aad(uid)},await cipher(env),unb64(parts[2])));
 }catch{throw new BufferError('The saved Buffer connection cannot be opened. Ask your Studio administrator to check the credential secret or reconnect.',503);}
}
export async function reserve(env,uid){
 const day=new Date().toISOString().slice(0,10);
 const result=await env.DB.prepare('INSERT INTO provider_daily_usage(user_id,provider,day,attempts) VALUES(?,?,?,1) ON CONFLICT(user_id,provider,day) DO UPDATE SET attempts=attempts+1 WHERE attempts<?').bind(uid,PROVIDER,day,DAILY_LIMIT).run();
 if(result.meta.changes!==1)throw new BufferError('Studio’s daily Buffer check limit has been reached. Try tomorrow or use your phone.',429);
}
export async function readJSON(response){
 if(!response.body)throw new BufferError('Buffer returned an empty response.',502);
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>524288){await reader.cancel();throw new BufferError('Buffer returned too much account information.',502);}chunks.push(value);}}finally{reader.releaseLock();}
 try{return JSON.parse(await new Blob(chunks).text());}catch{throw new BufferError('Buffer did not return valid account information.',502);}
}
export async function graph(env,uid,key,query,fetcher){
 if(!key)throw new BufferError('Connect your Buffer account first.',400);
 await reserve(env,uid);
 let res;
 try{res=await fetcher(ENDPOINT,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{}}),signal:AbortSignal.timeout(15000)});}catch{throw new BufferError('Buffer could not be reached. Existing records have not changed.',502);}
 if(!res.ok)throw new BufferError(res.status===429?'Buffer rate limit reached; try later.':res.status===401||res.status===403?'Buffer did not accept the key or its account-read permissions.':'Buffer account information is temporarily unavailable.',res.status===429?429:res.status===401||res.status===403?400:502);
 const data=await readJSON(res);
 if(!data?.data||data.errors?.length){
  const ex=new BufferError('Buffer could not confirm account information. Check account-read permissions and try again.',502);
  ex.metricsUnavailable=Array.isArray(data?.errors)&&data.errors.length>0&&data.errors.every(e=>['metrics','metricsUpdatedAt'].includes(e?.path?.[1])||e?.extensions?.code==='GRAPHQL_VALIDATION_FAILED');
  throw ex;
 }
 return data.data;
}
async function organizations(env,uid,key,fetcher){
 const result=await graph(env,uid,key,ORGANIZATIONS,fetcher),rows=result?.account?.organizations;
 if(!Array.isArray(rows)||rows.length>200||rows.some(r=>!validId(r?.id)||typeof r.name!=='string'))throw new BufferError('Buffer workspace response was incomplete.',502);
 return rows.map(r=>({id:r.id,name:r.name.slice(0,150)}));
}
export async function channels(env,uid,key,org,fetcher){
 if(!validId(org))throw new BufferError('Choose a valid Buffer workspace.');
 const orgs=await organizations(env,uid,key,fetcher);
 if(!orgs.some(r=>r.id===org))throw new BufferError('This workspace is not accessible with the saved Buffer account.',403);
 const result=await graph(env,uid,key,'query { channels(input: { organizationId: '+JSON.stringify(org)+' }) { id name service type hasActiveMemberDevice metadata { ... on InstagramMetadata { defaultToReminders } ... on TiktokMetadata { defaultToReminders } } } }',fetcher);
 if(!Array.isArray(result.channels)||result.channels.length>200)throw new BufferError('Buffer channel information was incomplete.',502);
 const rows=result.channels.filter(r=>['facebook','instagram','tiktok'].includes(r?.service));
 if(rows.some(r=>!validId(r.id)||typeof r.name!=='string'||typeof r.type!=='string'||typeof r.hasActiveMemberDevice!=='boolean'))throw new BufferError('Buffer channel information was incomplete.',502);
 return rows.map(r=>({id:r.id,name:r.name.slice(0,150),service:r.service,type:r.type.slice(0,60),hasActiveMemberDevice:r.hasActiveMemberDevice,metadata:{defaultToReminders:r.metadata?.defaultToReminders===true}}));
}
// Only authenticated Worker callers can enter here. All responses are redacted.
export async function bufferAction(env,uid,action,data,fetcher=fetch){
 try{
  if(action==='dtrms_pub_settings'){
   const raw=data.get('key'),disconnect=data.get('disconnect')==='yes';
   if(disconnect){
    await env.DB.prepare('UPDATE buffer_metrics_settings SET enabled=0 WHERE user_id=?').bind(uid).run();
    await env.DB.prepare('DELETE FROM provider_credentials WHERE user_id=? AND provider=?').bind(uid,PROVIDER).run();
    return {data:{connected:false,discoveryReady:credentialReady(env)}};
   }
   if(raw!==null&&raw!==''){
    if(typeof raw!=='string'||raw.length>512||!raw.length||/[\s\x00-\x1f\x7f]/.test(raw)||data.get('free')!=='yes')throw new BufferError('Enter a Buffer API key and confirm you have checked its plan and limits.');
    // Encrypt first and verify before replacing any existing credential.
    const encrypted=await seal(env,uid,raw);
    const orgs=await organizations(env,uid,raw,fetcher);
    await env.DB.prepare('UPDATE buffer_metrics_settings SET enabled=0 WHERE user_id=?').bind(uid).run();
    await env.DB.prepare('INSERT INTO provider_credentials(user_id,provider,encrypted) VALUES(?,?,?) ON CONFLICT(user_id,provider) DO UPDATE SET encrypted=excluded.encrypted').bind(uid,PROVIDER,encrypted).run();
    return {data:{connected:true,discoveryReady:true,organizations:orgs}};
   }
   return {data:{connected:!!await readKey(env,uid),discoveryReady:credentialReady(env)}};
  }
  const key=await readKey(env,uid);
  if(action==='dtrms_pub_orgs')return {data:{organizations:await organizations(env,uid,key,fetcher)}};
  if(action==='dtrms_pub_channels')return {data:{channels:await channels(env,uid,key,data.get('org'),fetcher)}};
  throw new BufferError('Automatic publishing has not been enabled in this preview.',501);
 }catch(ex){return {status:ex instanceof BufferError?ex.status:503,message:ex instanceof BufferError?ex.message:'The secure Buffer connection is unavailable. No post has been sent.'};}
}
