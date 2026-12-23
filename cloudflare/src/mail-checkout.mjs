import {mailScope} from './mail.mjs';
import {websiteHome} from './website.mjs';
import {accountPaused} from './account-activity.mjs';
import {migrationOpen} from './mail-migration.mjs';
import {connection,campaignProviderReady,forwardWebhookReady,origin,publicReady,requestSignup} from './mail-delivery.mjs';
const enc=new TextEncoder(),dec=new TextDecoder(),hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const error=(message,status=409)=>({message,status}),result=data=>({data});
const settings=(env,uid,scope)=>env.DB.prepare('SELECT * FROM mail_checkout_settings WHERE user_id=? AND scope=?').bind(uid,scope).first();
const shop=(env,uid,scope)=>env.DB.prepare('SELECT * FROM woo_connections WHERE user_id=? AND scope=?').bind(uid,scope).first();
async function liveContext(env,uid){
 const saved=await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first(),state=saved?JSON.parse(saved.body):null,scope=await mailScope(uid,state);
 return {saved,scope,home:state?websiteHome(env,state):''};
}
async function eligible(env,uid,scope,c,w){
 return !!(env.STUDIO_ENABLE_CHECKOUT_SIGNUP==='yes'&&env.STUDIO_ENABLE_PRIVATE_WOO==='yes'&&publicReady(env)&&c?.verified===1&&c.signup_enabled===1&&campaignProviderReady(env,c)&&await forwardWebhookReady(env,c)&&w?.encrypted&&w.verified_at&&!await accountPaused(env,uid)&&await migrationOpen(env,uid,scope));
}
async function secret(env,p){
 const key=await crypto.subtle.importKey('raw',enc.encode(env.STUDIO_CREDENTIAL_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify(['checkout-v1',p.user_id,p.scope,p.generation,p.home,p.brand,p.config_version,p.woo_version]))));
}
export async function checkoutAction(env,uid,data){
 try{
  const ctx=await liveContext(env,uid),scope=ctx.scope?.key;
  if(!scope||data.get('scope')!==scope)return error('The business changed. Reopen Email marketing.');
  const c=await connection(env,uid,scope),w=await shop(env,uid,scope),p=await settings(env,uid,scope),available=!!(ctx.home&&w?.home===ctx.home&&await eligible(env,uid,scope,c,w));
  if(data.get('action')==='mail_checkout_status')return result({available,enabled:!!p?.enabled&&available&&p.home===ctx.home&&p.config_version===c.version&&p.woo_version===w.version,home:ctx.home,generation:p?.generation||''});
  if(data.get('confirm')!=='yes'||data.get('generation')!==(p?.generation||''))return error('Review the current checkout connection first.');
  if(data.get('mode')==='off'){
   if(p)await env.DB.prepare('UPDATE mail_checkout_settings SET enabled=0 WHERE user_id=? AND scope=? AND generation=?').bind(uid,scope,p.generation).run();return result({saved:true});
  }
  if(data.get('mode')!=='pair'||!available)return error('Enable verified public signup and connect the exact WooCommerce website first.');
  const pair={user_id:uid,scope,generation:crypto.randomUUID(),home:ctx.home,brand:c.brand,config_version:c.version,woo_version:w.version};
  const r=await env.DB.prepare("INSERT INTO mail_checkout_settings(user_id,scope,generation,home,brand,config_version,woo_version,enabled) SELECT ?,?,?,?,?,?,?,1 WHERE EXISTS(SELECT 1 FROM workspaces WHERE user_id=? AND revision=?) AND EXISTS(SELECT 1 FROM mail_connections WHERE user_id=? AND scope=? AND version=? AND signup_enabled=1 AND verified=1) AND EXISTS(SELECT 1 FROM woo_connections WHERE user_id=? AND scope=? AND home=? AND version=? AND encrypted<>'') ON CONFLICT(user_id,scope) DO UPDATE SET generation=excluded.generation,home=excluded.home,brand=excluded.brand,config_version=excluded.config_version,woo_version=excluded.woo_version,enabled=1 WHERE mail_checkout_settings.generation=?").bind(uid,scope,pair.generation,pair.home,pair.brand,pair.config_version,pair.woo_version,uid,ctx.saved.revision,uid,scope,c.version,uid,scope,w.home,w.version,p?.generation||'').run();
  if(r.meta.changes!==1)return error('The sender or shop changed. Reopen the settings.');
  return result({code:JSON.stringify({format:'dtr-checkout-v1',site:pair.home,brand:pair.brand,signup:origin(env)+'/subscribe/'+c.slug,key:await secret(env,pair)})});
 }catch{return error('Checkout pairing unavailable.',503);}
}
const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
export async function receiveCheckout(req,env,fetcher){
 const url=new URL(req.url),slug=url.pathname.split('/')[2];
 if(env.STUDIO_ENABLE_CHECKOUT_SIGNUP!=='yes'||!publicReady(env)||url.origin!==origin(env)||req.method!=='POST'||!/^\/checkout-signup\/[a-f0-9]{64}$/.test(url.pathname))return reply(404);
 try{
  const stamp=req.headers.get('x-studio-timestamp')||'',sig=req.headers.get('x-studio-signature')||'';
  if(!/^\d{10}$/.test(stamp)||Math.abs(Date.now()/1000-Number(stamp))>300||!/^\w{64}$/.test(sig)||!/^[a-f0-9]{64}$/.test(sig))return reply(400);
  const c=await env.DB.prepare('SELECT * FROM mail_connections WHERE slug=?').bind(slug).first();if(!c)return reply(404);
  const p=await settings(env,c.user_id,c.scope),w=await shop(env,c.user_id,c.scope),ctx=await liveContext(env,c.user_id);
  // Active business and exact site, verified sender, current signing generation.
  if(!p?.enabled||p.config_version!==c.version||p.woo_version!==w?.version||p.home!==w.home||ctx.scope?.key===c.scope&&ctx.home!==p.home||p.brand!==c.brand||!await eligible(env,c.user_id,c.scope,c,w))return reply(404);
  if(!req.body||Number(req.headers.get('content-length')||0)>2048)return reply(400);
  const reader=req.body.getReader(),chunks=[];let size=0;try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return reply(400);}chunks.push(value);}}finally{reader.releaseLock();}
  const raw=dec.decode(await new Blob(chunks).arrayBuffer()),key=await crypto.subtle.importKey('raw',enc.encode(await secret(env,p)),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),enc.encode(stamp+'.'+raw)))return reply(403);
  const j=JSON.parse(raw);
  if(!j||Object.keys(j).sort().join(',')!=='consent,email,site'||j.consent!=='yes'||j.site!==p.home||typeof j.email!=='string'||j.email.length>254||!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(j.email))return reply(400);
  const fresh=await settings(env,c.user_id,c.scope);if(!fresh?.enabled||fresh.generation!==p.generation)return reply(409);
  // Same 24-hour address dedupe, consent confirmation and provider quota as
  // public signup; no active subscriber created until the recipient confirms.
  await requestSignup(env,c,j.email.trim().toLowerCase(),[],fetcher,true);
  return reply(202);
 }catch{return reply(503);}
}
