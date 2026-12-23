// Cloudflare Access is the identity provider. Never trust an email header or a
// decoded token without validating its issuer, audience, expiry and signature.
const decoder=new TextDecoder();
const b64=v=>Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
export const digest=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes));
const enc=new TextEncoder();
const keyCache=new Map();
async function keys(issuer,fetcher,refresh=false){
 const saved=keyCache.get(issuer);
 if(!refresh&&saved&&saved.expires>Date.now())return saved.keys;
 const r=await fetcher(issuer+'/cdn-cgi/access/certs',{redirect:'error'});
 if(!r.ok)throw Error('Access signing keys unavailable');
 const data=await r.json();
 if(!Array.isArray(data.keys)||data.keys.length>20)throw Error('Invalid Access signing keys');
 keyCache.set(issuer,{keys:data.keys,expires:Date.now()+300000});
 return data.keys;
}
export async function authenticate(request,env,fetcher=fetch){
 const issuer=String(env.ACCESS_TEAM_DOMAIN||'').replace(/\/$/,'');
 const audience=String(env.ACCESS_AUD||'');
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!audience)return null;
 const token=request.headers.get('cf-access-jwt-assertion')||'';
 if(token.length>16000)return null;
 try{
  const parts=token.split('.');if(parts.length!==3||parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p)))return null;
  const header=JSON.parse(decoder.decode(b64(parts[0]))),claims=JSON.parse(decoder.decode(b64(parts[1]))),now=Math.floor(Date.now()/1000);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||claims.iss!==issuer||!Array.isArray(claims.aud)||!claims.aud.includes(audience)||!Number.isFinite(claims.exp)||claims.exp<=now||
   (claims.nbf!==undefined&&(!Number.isFinite(claims.nbf)||claims.nbf>now))||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>200||typeof claims.email!=='string'||!claims.email.includes('@'))return null;
  const match=rows=>rows.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  const jwk=match(await keys(issuer,fetcher))||match(await keys(issuer,fetcher,true));if(!jwk)return null;
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(parts[2]),enc.encode(parts[0]+'.'+parts[1])))return null;
  return {subject:await digest(enc.encode(issuer+'\n'+claims.sub)),name:claims.email.split('@')[0].slice(0,80),email:claims.email,nonce:await digest(enc.encode('studio-csrf-v1\n'+token))};
 }catch{return null;}
}
