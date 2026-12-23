import M from '../../assets/model.js';
import {digest} from './auth.mjs';
const enc=new TextEncoder(),obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const txt=(v,n=120)=>typeof v==='string'?v.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,' ').trim().slice(0,n):'';
const colour=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v:'';
const link=v=>{try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=1000?u.href:'';}catch{return '';}};
const date=v=>typeof v==='string'?M.offsetDate(v,0):'';
const socialKinds=new Set(['Instagram post','Facebook post','TikTok video','Instagram / Facebook Story','Short video idea','General promotion']);
const theme=v=>({accent:colour(v?.accent)||'#137855',background:colour(v?.background)||'#f1f5f9',text:colour(v?.text)||'#162333',sections:v?.sections==='brand'?'brand':'sections'});
const error=(message,status=400)=>({status,message});
function getProfile(input,brand){
 const id=M.businessPresets.some(p=>p.id===input?.id)?input.id:brand.toLowerCase()==='dark trooper recordings'?'dtr':'custom';
 return M.businessProfile({id,label:txt(input?.label,100)||'Custom business',customSettings:input?.customSettings});
}
function draftText(d){
 // Only copy public draft text. Do not move recipient links or outreach.
 if(!obj(d)||!socialKinds.has(d.kind)||d.contactId)return null;
 const text=txt(d.text,8000),caption=txt(d.videoCaption,8000);
 if(!text&&!caption&&!M.validLogoId(d.imageId)&&!M.validLogoId(d.videoId)&&!M.validLogoId(d.audioId))return null;
 return {text,caption};
}
export async function prepareMigration(env,uid,raw,imageFor,{includeAV=false}={}){
 if(typeof raw!=='string'||enc.encode(raw).length>1500000)return error('Choose a Studio JSON workspace backup under 1.5 MB.');
 let input;try{input=JSON.parse(raw);}catch{return error('This is not a readable Studio JSON backup.');}
 if(!obj(input)||!Array.isArray(input.campaigns)||input.campaigns.length>100||!txt(input.brand,120)||input.campaigns.some(c=>!obj(c)||!txt(c.name)||!Array.isArray(c.drafts)||c.drafts.length>100))return error('This file is not a supported Studio workspace or exceeds its campaign limits.');
 if(input.campaigns.reduce((n,c)=>n+c.drafts.length,0)>500)return error('This backup has more than 500 drafts. Contact your administrator to split it safely.');
 const refs=new Map(),avRefs=new Map(),missingAV=new Set(),available=new Set(),avAvailable=new Set(),files=[];
 const ref=(id,label)=>{id=M.validLogoId(id);if(id&&!refs.has(id))refs.set(id,txt(label,120));return id;};
 const avRef=(id,label,kind)=>{id=M.validLogoId(id);if(id){missingAV.add(id);if(!avRefs.has(id))avRefs.set(id,{label:txt(label,120),kind});}return id;};
 const brand=txt(input.brand),profile=getProfile(input.businessProfile,brand);
 const result={revision:0,brand,businessProfile:profile,welcome:true,launchSetup:{step:'channels',social:true,email:false,done:false,paused:false,socialMode:''},studioTheme:theme(input.studioTheme),splashBackground:colour(input.splashBackground),defaultPromotionUrl:link(input.defaultPromotionUrl),sourceWebsite:link(input.sourceWebsite),creationDefaults:M.creationDefaults(input.creationDefaults),defaultLogoId:ref(input.defaultLogoId,'Business logo'),splashArtworkId:ref(input.splashArtworkId,'Opening artwork'),businessSetups:[],campaigns:[]};
 for(const row of M.savedBusinessSetups(input)){
  result.businessSetups.push({...row,defaultLogoId:ref(row.defaultLogoId,row.brand+' logo'),splashArtworkId:ref(row.splashArtworkId,row.brand+' splash'),social:false,email:false});
 }
 let skipped=0,prior=0,drafts=0;
 for(const c of input.campaigns){
  const cp=c.businessType?M.campaignBusinessProfile(c):profile,identity=M.campaignIdentity(c.identity,brand);
  const campaign={id:crypto.randomUUID(),name:txt(c.name),type:txt(c.type,150)||'Other',date:date(c.date),created:date(c.created)||M.today(),genre:txt(c.genre,500),audience:txt(c.audience,500),goal:txt(c.goal,200),budget:Math.max(0,Math.min(1000000,Number(c.budget)||0)),link:link(c.link),notes:txt(c.notes,3000),businessType:cp.label,businessBrand:txt(c.businessBrand)||(c.businessType&&cp.id!=='dtr'?identity.name:brand),identity:{...identity,logoId:ref(identity.logoId,c.name+' identity logo')},...(cp.id==='custom'?{customBusiness:cp}:{}),done:{plan:true},checked:{},contacts:[],drafts:[],results:{},advice:[],opportunities:[],measurements:[],migrationImported:true};
  for(const d of c.drafts){
   const content=draftText(d);if(!content){skipped++;continue;}
   const previouslyActive=!!(d.migrationReview?.startsWith?.('Check the original')||d.approved||d.manualPublishedOn||d.manualHandoffAt||d.packageDate||d.bufferPostId||d.videoApproved);
   if(previouslyActive)prior++;
   const post=M.promotionOptions(campaign,d,d.kind);post.postLink=link(post.postLink);
   const draft={id:crypto.randomUUID(),kind:d.kind,text:content.text||content.caption,post,approved:false,videoApproved:false,imageId:ref(d.imageId,c.name+' artwork'),sceneId:ref(d.sceneId,c.name+' scene'),migrationImported:true,migrationReview:previouslyActive?'Check the original publishing history before reusing this imported wording.':'Review this imported wording before publishing.'};
   if(content.caption)draft.videoCaption=content.caption;
   const audioId=avRef(d.audioId,c.name+' audio','audio'),videoId=avRef(d.videoId,c.name+' finished video','video');
   const clips=(Array.isArray(d.footageClips)?d.footageClips.slice(0,3):[]).filter(f=>M.validLogoId(f?.id)).map(f=>({id:avRef(f.id,c.name+' footage','video'),name:txt(f.name)||'Saved footage'}));
   if(includeAV&&['TikTok video','Short video idea'].includes(d.kind)){
    Object.assign(draft,{audioId,audioName:txt(d.audioName),videoId,footageClips:clips,sceneBrief:txt(d.sceneBrief,500),musicSettings:{silent:d.musicSettings?.silent===true&&!audioId,start:Math.max(0,Math.min(3600,Number(d.musicSettings?.start)||0)),length:d.musicSettings?.length===30?30:15,style:txt(d.musicSettings?.style,80),intensity:txt(d.musicSettings?.intensity,20),performance:txt(d.musicSettings?.performance,20),footageDirty:!!d.musicSettings?.footageDirty}});
   }
   campaign.drafts.push(draft);drafts++;
  }
  // Editable graphics retain their copy and layout; original layers must match.
  campaign.artworks=(Array.isArray(c.artworks)?c.artworks.slice(0,30):[]).filter(x=>obj(x?.design)).map(a=>{const d=a.design;return {id:crypto.randomUUID(),design:{format:txt(d.format,40),layout:txt(d.layout,80),theme:txt(d.theme,80),brand:txt(d.brand,100),headline:txt(d.headline,120),subhead:txt(d.subhead,120),date:txt(d.date,30),cta:txt(d.cta,100),accent:colour(d.accent),shade:Math.max(0,Math.min(90,Number(d.shade)||0)),align:d.align==='Centre'?'Centre':'Left',brief:txt(d.brief,1000)},backgroundId:ref(a.backgroundId,c.name+' graphic background'),logoId:ref(a.logoId,c.name+' graphic logo')};});
  result.campaigns.push(campaign);
 }
 // Retain separately saved media and the per-business home-screen branding in portable transfers.
 if(includeAV){
  result.mediaFavourites=(Array.isArray(input.mediaFavourites)?input.mediaFavourites.slice(0,100):[]).filter(v=>obj(v)&&M.validLogoId(v.id)&&['Artwork','Logo','Scene image','Music track','Footage','Finished video'].includes(v.kind)).map(v=>({id:['Music track','Footage','Finished video'].includes(v.kind)?avRef(v.id,v.name,v.kind==='Music track'?'audio':'video'):ref(v.id,v.name),kind:v.kind,name:txt(v.name)||v.kind}));
  const keys=new Set([M.bufferBusinessKey(result),...result.businessSetups.map(x=>x.key)]);
  result.cloudInstallBranding=(Array.isArray(input.cloudInstallBranding)?input.cloudInstallBranding.slice(0,24):[]).filter(x=>obj(x)&&keys.has(x.key)&&['built-in','logo','upload'].includes(x.mode)).map(x=>({key:x.key,mode:x.mode,colour:colour(x.colour),small:ref(x.small,'Home-screen icon'),large:ref(x.large,'Home-screen icon')}));
 }
 if(refs.size>100||avRefs.size>30)return error('This backup exceeds the private library limits (100 images or 30 audio/video files).');
 for(const id of refs.keys()){const found=await imageFor(env,uid,id);if(found){available.add(id);files.push({id,mime:found.mime,bytes:found.media.size,kind:'image'});}}
 if(includeAV)for(const [id,ref] of avRefs){
  const row=await env.DB.prepare("SELECT mime,bytes,state FROM av_media WHERE user_id=? AND id=?").bind(uid,id).first();
  const limit=ref.kind==='audio'?40000000:16000000,allowed=ref.kind==='audio'?['audio/mpeg','audio/wav']:['video/mp4','video/webm'];
  if(!row||row.state!=='ready'||!allowed.includes(row.mime)||row.bytes>limit)continue;
  const media=await env.MEDIA.get('studio-av/'+uid+'/'+id);if(!media||media.size!==row.bytes)continue;
  avAvailable.add(id);files.push({id,mime:row.mime,bytes:row.bytes,kind:ref.kind});
 }
 const strip=(v)=>{if(!obj(v)&&!Array.isArray(v))return;for(const [k,val] of Object.entries(v)){if(['defaultLogoId','splashArtworkId','logoId','imageId','sceneId','backgroundId','small','large'].includes(k)&&typeof val==='string'&&val&&!available.has(val))v[k]='';else if(obj(val)||Array.isArray(val))strip(val);}};
 strip(result);
 for(const c of result.campaigns)for(const d of c.drafts){if(d.audioId&&!avAvailable.has(d.audioId))delete d.audioId;if(d.videoId&&!avAvailable.has(d.videoId))delete d.videoId;if(Array.isArray(d.footageClips))d.footageClips=d.footageClips.filter(f=>avAvailable.has(f.id));}
 if(result.mediaFavourites)result.mediaFavourites=result.mediaFavourites.filter(x=>available.has(x.id)||avAvailable.has(x.id));
 if(result.cloudInstallBranding)result.cloudInstallBranding=result.cloudInstallBranding.filter(x=>x.mode==='built-in'||x.small&&x.large);
 const summary={brand,sector:profile.label,campaigns:result.campaigns.length,drafts,previouslyActive:prior,skipped,media:refs.size,matched:available.size,missing:[...refs].filter(([id])=>!available.has(id)).map(([id,label])=>({id,label})),audioVideo:missingAV.size,avMatched:avAvailable.size,missingAV:[...avRefs].filter(([id])=>!avAvailable.has(id)).map(([id,value])=>({id,...value}))};
 result.migrationSummary={...summary,missing:summary.missing.length,missingAV:summary.missingAV.length,importedAt:new Date().toISOString()};
 return {state:result,summary,files,review:await digest(enc.encode(raw+(includeAV?'\nportable':'\njson')))};
}
