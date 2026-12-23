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
 if(!text&&!caption&&!M.validLogoId(d.imageId))return null;
 return {text,caption};
}
export async function prepareMigration(env,uid,raw,imageFor){
 if(typeof raw!=='string'||enc.encode(raw).length>1500000)return error('Choose a Studio JSON workspace backup under 1.5 MB.');
 let input;try{input=JSON.parse(raw);}catch{return error('This is not a readable Studio JSON backup.');}
 if(!obj(input)||!Array.isArray(input.campaigns)||input.campaigns.length>100||!txt(input.brand,120)||input.campaigns.some(c=>!obj(c)||!txt(c.name)||!Array.isArray(c.drafts)||c.drafts.length>100))return error('This file is not a supported Studio workspace or exceeds its campaign limits.');
 if(input.campaigns.reduce((n,c)=>n+c.drafts.length,0)>500)return error('This backup has more than 500 drafts. Contact your administrator to split it safely.');
 const refs=new Map(),missingAV=new Set(),available=new Set();
 const ref=(id,label)=>{id=M.validLogoId(id);if(id&&!refs.has(id))refs.set(id,txt(label,120));return id;};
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
   const previouslyActive=!!(d.approved||d.manualPublishedOn||d.manualHandoffAt||d.packageDate||d.bufferPostId||d.videoApproved);
   if(previouslyActive)prior++;
   const post=M.promotionOptions(campaign,d,d.kind);post.postLink=link(post.postLink);
   const draft={id:crypto.randomUUID(),kind:d.kind,text:content.text||content.caption,post,approved:false,videoApproved:false,imageId:ref(d.imageId,c.name+' artwork'),sceneId:ref(d.sceneId,c.name+' scene'),migrationImported:true,migrationReview:previouslyActive?'Check the original publishing history before reusing this imported wording.':'Review this imported wording before publishing.'};
   if(content.caption)draft.videoCaption=content.caption;
   for(const id of [d.audioId,d.videoId,...(Array.isArray(d.footageClips)?d.footageClips.map(f=>f?.id):[])])if(M.validLogoId(id))missingAV.add(id);
   campaign.drafts.push(draft);drafts++;
  }
  // Editable graphics retain their copy and layout; original layers must match.
  campaign.artworks=(Array.isArray(c.artworks)?c.artworks.slice(0,30):[]).filter(x=>obj(x?.design)).map(a=>{const d=a.design;return {id:crypto.randomUUID(),design:{format:txt(d.format,40),layout:txt(d.layout,80),theme:txt(d.theme,80),brand:txt(d.brand,100),headline:txt(d.headline,120),subhead:txt(d.subhead,120),date:txt(d.date,30),cta:txt(d.cta,100),accent:colour(d.accent),shade:Math.max(0,Math.min(90,Number(d.shade)||0)),align:d.align==='Centre'?'Centre':'Left',brief:txt(d.brief,1000)},backgroundId:ref(a.backgroundId,c.name+' graphic background'),logoId:ref(a.logoId,c.name+' graphic logo')};});
  result.campaigns.push(campaign);
 }
 if(refs.size>100)return error('This backup references more than 100 images. Split it into a smaller workspace before importing.');
 for(const id of refs.keys())if(await imageFor(env,uid,id))available.add(id);
 const strip=(v)=>{if(!obj(v)&&!Array.isArray(v))return;for(const [k,val] of Object.entries(v)){if(['defaultLogoId','splashArtworkId','logoId','imageId','sceneId','backgroundId'].includes(k)&&typeof val==='string'&&val&&!available.has(val))v[k]='';else if(obj(val)||Array.isArray(val))strip(val);}};
 strip(result);
 const summary={brand,sector:profile.label,campaigns:result.campaigns.length,drafts,previouslyActive:prior,skipped,media:refs.size,matched:available.size,missing:[...refs].filter(([id])=>!available.has(id)).map(([id,label])=>({id,label})),audioVideo:missingAV.size};
 result.migrationSummary={...summary,missing:summary.missing.length,importedAt:new Date().toISOString()};
 return {state:result,summary,review:await digest(enc.encode(raw))};
}
