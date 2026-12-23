import {parseImage} from './media.mjs';
export const ART_MODEL='@cf/black-forest-labs/flux-1-schnell';
const USER_LIMIT=2,INSTALL_LIMIT=4;
const day=()=>new Date().toISOString().slice(0,10);
const available=env=>env.STUDIO_ENABLE_WORKERS_AI_ARTWORK==='yes'&&typeof env.AI?.run==='function';
const clean=v=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/https?:\/\/\S+/gi,'[link omitted]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email omitted]').replace(/(?:\+?\d[\d ().-]{7,}\d)/g,'[number omitted]').trim():'';
const formats={square:'square composition',portrait:'portrait-friendly central composition',vertical:'vertical-friendly central composition',landscape:'wide landscape-friendly composition'};
export async function artworkStatus(env,uid){
 const info={available:available(env),configured:false,ready:false,used:0,limit:USER_LIMIT,period:'day',model:'FLUX.1 Schnell',reason:'not_enabled'};
 if(!info.available)return info;
 const row=await env.DB.prepare('SELECT enabled FROM ai_artwork_preferences WHERE user_id=?').bind(uid).first();
 const counts=await env.DB.prepare('SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN user_id=? THEN 1 ELSE 0 END),0) own FROM ai_artwork_attempts WHERE day=?').bind(uid,day()).first();
 info.configured=row?.enabled===1;info.used=counts.own;
 info.ready=info.configured&&counts.own<USER_LIMIT&&counts.total<INSTALL_LIMIT;
 info.reason=!info.configured?'not_enabled':info.ready?'':'local_cap';
 return info;
}
export async function artworkPreference(env,uid,data){
 const mode=data.get('enabled');
 if(!['yes','no'].includes(mode))return {status:400,message:'Choose whether to enable AI artwork.'};
 if(mode==='yes'&&!available(env))return {status:503,message:'AI artwork has not been enabled by the installation administrator.'};
 await env.DB.prepare('INSERT INTO ai_artwork_preferences(user_id,enabled) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled').bind(uid,mode==='yes'?1:0).run();
 return {data:await artworkStatus(env,uid)};
}
export async function artworkGenerate(env,uid,data){
 if(!available(env))return {status:501,message:'AI artwork is not enabled. Use your free local design or upload a photo.'};
 const raw=data.get('brief'),job=data.get('job'),format=data.get('format');
 if(typeof raw!=='string'||raw.length>1200||clean(raw).length<5||typeof job!=='string'||!/^[a-f0-9]{32}$/.test(job)||!Object.hasOwn(formats,format))return {status:400,message:'Add a short visual description and choose an artwork format.'};
 const now=Date.now(),today=day();
 const claim=await env.DB.prepare('INSERT OR IGNORE INTO ai_artwork_attempts(user_id,job,day,at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM ai_artwork_preferences WHERE user_id=? AND enabled=1) AND (SELECT COUNT(*) FROM ai_artwork_attempts WHERE day=? AND user_id=?)<? AND (SELECT COUNT(*) FROM ai_artwork_attempts WHERE day=?)<? AND NOT EXISTS(SELECT 1 FROM ai_artwork_attempts WHERE day=? AND user_id=? AND at>?)').bind(uid,job,today,now,uid,today,uid,USER_LIMIT,today,INSTALL_LIMIT,today,uid,now-30000).run();
 if(claim.meta.changes!==1)return {status:429,message:'AI artwork is off, already requested, busy or at the daily Studio limit. Your local design is still available.'};
 const prompt='Create an illustrative promotional background: '+clean(raw)+'; '+formats[format]+', keep key subjects away from edges for cropping, leave room for editable marketing text, no embedded text, logos or watermarks. Use the visual description only.';
 let output;
 try{output=await env.AI.run(ART_MODEL,{prompt,steps:4});}
 catch{return {status:503,message:'Cloudflare could not create the artwork. No automatic retry was made. Use your local design or try later.'};}
 const image=output?.image;
 if(typeof image!=='string'||image.length>7400000)return {status:502,message:'AI returned an unusable image. Your existing artwork is unchanged.'};
 // Validate actual image headers and bounds rather than trusting a declared MIME type.
 const mime=image.startsWith('/9j/')?'image/jpeg':image.startsWith('iVBORw0KGgo')?'image/png':image.startsWith('UklGR')?'image/webp':'';
 const parsed=mime&&await parseImage('data:'+mime+';base64,'+image);
 if(!parsed)return {status:502,message:'AI returned an invalid image. Your existing artwork is unchanged.'};
 return {data:{provider:'Cloudflare',model:'FLUX.1 Schnell',mime,image,attempts:1}};
}
