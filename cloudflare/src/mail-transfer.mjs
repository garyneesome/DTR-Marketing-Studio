import {mailScope} from './mail.mjs';
import {digest} from './auth.mjs';
import {parseImage,storeImage,mediaKey,toData} from './media.mjs';
const result=data=>({data}),error=(message,status=400)=>({message,status});
const enc=new TextEncoder(),norm=v=>typeof v==='string'?v.trim().toLowerCase():'';
const text=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
const publicLink=v=>{if(v===''||v==null)return '';try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=500?u.href:null;}catch{return null;}};
async function parse(raw,scope){
 if(typeof raw!=='string'||enc.encode(raw).length>7600000)return null;
 let a;try{a=JSON.parse(raw);}catch{return null;}
 if(!a||!['dtr-wordpress-newsletter-v1','dtr-cloud-email-draft-v1'].includes(a.format)||norm(a.brand)!==norm(scope.brand)||a.profile!==scope.profile.id)return null;
 const subject=text(a.subject,180),body=text(a.body,16000),link=publicLink(a.link),topic=text(a.topic??'',120),sections=[];
 if(!subject||!body||link===null||topic===null||!Array.isArray(a.sections)||a.sections.length>8||typeof a.personalised!=='boolean')return null;
 for(const x of a.sections){
  if(!x||!text(x.title,180)||!text(x.text,3000)||publicLink(x.link)===null||text(x.topic??'',120)===null)return null;
  const content=[text(x.text,3000),publicLink(x.link)].filter(Boolean).join('\n\n');
  if(content.length>3000)return null;
  sections.push({title:text(x.title,180),text:content,interest:'',originalTopic:text(x.topic??'',120)});
 }
 if(a.personalised&&sections.length<2)return null;
 const plain=a.personalised?body:[body,...sections.map(s=>s.title+'\n\n'+s.text)].join('\n\n');
 if(plain.length>16000||a.personalised&&body.length+sections.reduce((sum,s)=>sum+s.title.length+s.text.length,0)>16000)return null;
 let image=null,alt='',position='above';
 if(a.image){image=await parseImage(a.image.data);alt=text(a.image.alt??'',200);position=a.image.position;if(!image||alt===null||!['above','below'].includes(position)||a.personalised)return null;alt=alt.slice(0,140);}
 return {subject,body:plain,link:a.personalised?'':link,cta:'Find out more',topic:'',interest:'',imageAlt:alt,imagePosition:position,image,imageId:image?.id||'',sections:a.personalised?sections:[],originalTopic:topic,importedReview:true};
}
export async function mailTransfer(env,uid,scope,data){
 const action=data.get('action');
 if(action==='mail_transfer_export'){
  const row=await env.DB.prepare('SELECT body FROM mail_drafts WHERE user_id=? AND scope=? AND id=?').bind(uid,scope.key,data.get('id')).first();
  if(!row)return error('Choose a saved email from this business.',404);
  const d=JSON.parse(row.body);let image=null;
  if(d.imageId){
   const m=await env.DB.prepare('SELECT bytes,mime FROM private_media WHERE user_id=? AND id=?').bind(uid,d.imageId).first(),r=m&&await env.MEDIA.get(mediaKey(uid,d.imageId));
   if(!r||r.size!==m.bytes)return error('The saved image is missing. Edit the draft before exporting.',409);
   image={data:toData(await r.arrayBuffer(),m.mime),alt:d.imageAlt||'',position:d.imagePosition||'above'};
  }
  const sections=(d.sections||[]).map(x=>({title:x.title,text:x.text,link:'',topic:x.interest||x.originalTopic||''}));
  // Product URLs survive as reviewable plain copy; no old stock/price proof.
  const body=[d.body,...(d.products||[]).map(p=>p.title+'\n'+p.link)].join('\n\n');
  if(body.length>16000)return error('Shorten this draft before exporting.');
  return result({archive:{format:'dtr-cloud-email-draft-v1',brand:scope.brand,profile:scope.profile.id,subject:d.subject,body,link:d.link||'',topic:d.interest||d.originalTopic||d.topic||'',sections,personalised:sections.length>0,image}});
 }
 const raw=data.get('archive'),parsed=await parse(raw,scope);
 if(!parsed)return error('Choose a valid newsletter draft export from this exact business. Oversized messages or unsupported personalised artwork must be edited at source.');
 const ws=await env.DB.prepare('SELECT revision,body FROM workspaces WHERE user_id=?').bind(uid).first();
 if(!ws||(await mailScope(uid,JSON.parse(ws.body)))?.key!==scope.key)return error('The business changed. Reopen Email marketing.',409);
 const contentHash=await digest(enc.encode(raw)),review=await digest(enc.encode(JSON.stringify([uid,scope.key,ws.revision,contentHash])));
 const old=await env.DB.prepare('SELECT draft_id FROM mail_imported_drafts WHERE user_id=? AND scope=? AND digest=?').bind(uid,scope.key,contentHash).first();
 if(action==='mail_transfer_preview')return result({review,already:!!old,subject:parsed.subject,originalTopic:parsed.originalTopic,sections:parsed.sections.map(x=>({title:x.title,topic:x.originalTopic})),hasImage:!!parsed.image});
 if(action!=='mail_transfer_apply'||data.get('confirm')!=='yes'||data.get('review')!==review||old)return error('Review the exact draft again. Already imported files are not duplicated.',409);
 if(parsed.image){const stored=await storeImage(env,uid,toData(parsed.image.bytes,parsed.image.mime));if(stored.status)return stored;}
 const id=crypto.randomUUID(),{image,...body}=parsed;
 try{await env.DB.prepare('INSERT INTO mail_imported_drafts(user_id,scope,digest,draft_id,body,source_revision) VALUES(?,?,?,?,?,?)').bind(uid,scope.key,contentHash,id,JSON.stringify(body),ws.revision).run();}
 catch{return error('The workspace changed, this file was already imported or the draft limit was reached. No extra draft was created.',409);}
 return result({id});
}
