(function(){
'use strict';
const M=window.DTRMSModel,cfg=window.DTRMS,root=document.getElementById('dtrms-app');if(!root||!M||!cfg)return;
const front=cfg.front===true,canConfigure=cfg.canConfigure!==false;
const e=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const state=cfg.state&&Array.isArray(cfg.state.campaigns)?cfg.state:{revision:0,campaigns:[],brand:'Dark Trooper Recordings',welcome:false};
state.campaigns=state.campaigns.map(M.normalize);M.applyContactRestrictions(state.campaigns);
let current=null,view='home',busy=false,dirty=false,err='',modal=null,returnFocus=null,aiBusy=false;
// Store only opaque navigation identifiers, scoped to this WordPress account and site path.
const resumeKey=Number(cfg.sessionUser)>0?'dtrms-navigation-v1:'+location.pathname+':'+String(cfg.sessionUser):'';
function readResume(){try{return M.resumeWorkspace(state.campaigns,resumeKey?JSON.parse(localStorage.getItem(resumeKey)||'null'):null);}catch{return {campaignId:'',batchId:''};}}
let resumePointer=readResume();current=resumePointer.campaignId||null;
function rememberWorkspace(){if(!current||view==='training')return;const previous=resumePointer.campaignId===current?resumePointer.batchId:'',next=M.resumeWorkspace(state.campaigns,{campaignId:current,batchId:view==='batch'?activeBatch:previous});if(!next.campaignId)return;resumePointer=next;try{if(resumeKey)localStorage.setItem(resumeKey,JSON.stringify(next));}catch{}}
function resumeGroup(){const pointer=M.resumeWorkspace(state.campaigns,resumePointer),x=state.campaigns.find(c=>c.id===pointer.campaignId),g=x&&M.batchGroups(x).find(g=>g.id===pointer.batchId);if(!g)return null;const journey=M.batchJourney(x,g,calendarRecords,calendarLoaded,calendarLimited);return journey.action==='done'?null:{x,g,journey};}
const pausedPostKey=front&&resumeKey?resumeKey+':paused-post':'';
// Keep a short history on this device. Existing single-draft shortcuts still work.
const MAX_PAUSED_POSTS=5;
let pausedPosts=[];
try{
 const saved=pausedPostKey?JSON.parse(localStorage.getItem(pausedPostKey)||'null'):null;
 pausedPosts=(Array.isArray(saved)?saved.slice(0,MAX_PAUSED_POSTS):saved?[saved]:[]).filter(row=>typeof row?.campaignId==='string'&&typeof row?.draftId==='string');
}catch{}
function rememberPausedPost(campaignId,draftId){
 pausedPosts=[{campaignId,draftId},...pausedPosts.filter(row=>row.campaignId!==campaignId||row.draftId!==draftId)].slice(0,MAX_PAUSED_POSTS);
 try{if(pausedPostKey)localStorage.setItem(pausedPostKey,JSON.stringify(pausedPosts));}catch{}
}
function pausedPhoneDrafts(){
 if(!pausedPosts.length||!calendarLoaded||calendarLimited||calendarBusy||busy||dirty||err||sessionMismatch)return [];
 const seen=new Set();
 return pausedPosts.flatMap(row=>{
  const campaign=state.campaigns.find(x=>x.id===row.campaignId),d=campaign?.drafts.find(d=>d.id===row.draftId),step=M.savedDraftStep(d);
  if(!step||!phoneStatus(campaign,d).review)return [];
  const key=JSON.stringify([campaign.id,d.id]);if(seen.has(key))return [];seen.add(key);
  return [{campaignId:campaign.id,draftId:d.id,campaignName:campaign.name,kind:d.kind,step}];
 });
}
let sessionIssue='',sessionChecking=false,connectionNote='',sessionMismatch=false;
const providerLabels={gemini:'Gemini AI',groq:'Groq AI',cloudflare:'Cloudflare AI',tavily:'Tavily web search',cloudflare_image:'Cloudflare artwork',pollinations_image:'Pollinations artwork'};
const configuredWriting=()=>['gemini','groq','cloudflare'].filter(p=>cfg.providers?!!(cfg.providers[p]?.configured||cfg.providers[p]?.ready):cfg.aiReady&&p==='gemini');
const writing=()=>configuredWriting().filter(p=>cfg.providers?cfg.providers[p]?.ready:cfg.aiReady);
const prefs=()=>state.aiPrefs&&typeof state.aiPrefs==='object'?state.aiPrefs:{primary:'',fallback:''};
function updateProviders(data){if(data?.providers){cfg.providers=data.providers;cfg.aiReady=writing().length>0;for(const node of root.querySelectorAll('[data-image-availability]')){node.textContent=imageAvailability();node.hidden=!!(cfg.providers?.cloudflare_image?.ready||cfg.providers?.pollinations_image?.ready);}}}
function imageAvailability(){
 const providers=cfg.providers;if(!providers?.cloudflare_image&&!providers?.pollinations_image)return 'Image availability has not been checked.';
 const cf=providers.cloudflare_image,polli=providers.pollinations_image;
 if(cf?.ready)return 'Cloudflare artwork is ready.'+(polli?.ready?' Pollinations is available as a fallback; eligible credits are checked on use.':'');
 if(polli?.ready)return 'Pollinations is available as a fallback. Eligible free credits are checked before generation.';
 const explain=(name,v)=>{
  if(!v)return name+' not enabled.';
  if(v.reason==='local_cap')return name+': Studio limit reached'+(v.limit>0?' ('+v.used+' / '+v.limit+' attempts today)':'')+'. This is not your provider credit balance.';
  if(v.cooldown||v.reason==='provider_rate_limit')return name+': provider rate or quota limit; check again shortly.';
  if(v.reason==='credentials')return name+': connection details incomplete.';
  return name+(v.configured?': not currently ready.':': not enabled.');
 };
 return explain('Cloudflare',cf)+' '+explain('Pollinations',polli)+' '+(canConfigure?'Review artwork limits and fallback in AI configuration.':'Ask your administrator to check artwork settings.');
}
const creativeStyles=['Automatic','Psychedelic','Dark underground','Futuristic','Photorealistic','Abstract'];
function imageAIControls(label,action){return '<div class="ms-image-ai-choice">'+btn(label,action,'primary')+'<p data-image-availability role="status" '+(cfg.providers?.cloudflare_image?.ready||cfg.providers?.pollinations_image?.ready?'hidden':'')+'>'+e(imageAvailability())+'</p><details><summary>Creative style (optional)</summary><label class="ms-field"><span>Visual style</span><select data-creative-style>'+creativeStyles.map(s=>'<option>'+e(s)+'</option>').join('')+'</select></label>'+btn('Check image availability','image-status','text-link')+'</details><p data-image-model role="status"></p><small class="ms-muted">AI uses your visual description.</small></div>';}
function creativeRequest(brief,button,format,variant=false){
 const style=button?.closest('.ms-image-ai-choice')?.querySelector('[data-creative-style]')?.value||'Automatic';
 const treatments={'Psychedelic':'Vivid psychedelic fractals, electric neon colour, flowing rave textures','Dark underground':'Atmospheric underground club lighting, gritty depth and strong contrast','Futuristic':'Futuristic electronic light trails and immersive cinematic forms','Photorealistic':'Realistic cinematic photography and considered lighting','Abstract':'Bold abstract shapes, layered texture and striking colour contrast'};
 const shape=format==='Story / short video cover'?'vertical':format==='Portrait feed'?'portrait':format==='Landscape promotion'?'landscape':'square';
 return {brief:(String(brief||'')+(treatments[style]?'\nCreative treatment: '+treatments[style]:'')).slice(0,1200),style,format:shape,variant:variant?'yes':'no'};
}
function generatedLabel(r){return ['Cloudflare','Pollinations'].includes(r?.provider)&&['FLUX.1 Schnell','FLUX.2 Klein 4B'].includes(r?.model)?r.provider+' · '+r.model:'';}
function showImageModel(button,label){const node=button?.closest('.ms-image-ai-choice')?.querySelector('[data-image-model]');if(node)node.textContent=label?'Generated with '+label:'';}
// A labelled Generate button is the explicit image request. No separate routine confirmation.
async function generateCreativeImage(payload,progress){
 const job=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 let active=true,timer=null,lastAttempt=0;
 const poll=async()=>{if(!active)return;try{const data=await request('dtrms_provider_status',{job}),v=data?.imageProgress,label=generatedLabel(v);if(active&&label&&Number(v.attempt)>=lastAttempt){lastAttempt=Number(v.attempt);progress.status.textContent=(lastAttempt>1?'Switching to ':'')+label;}}catch{}if(active)timer=setTimeout(poll,1100);};
 timer=setTimeout(poll,500);
 try{return await request('dtrms_artwork',{...payload,job});}finally{active=false;clearTimeout(timer);}
}
function imageResultText(r){return Number(r?.attempts)>1?'Switched to an available image model.':'Artwork ready.';}
async function checkImageAvailability(showResult=false){
 try{const data=await request('dtrms_provider_status',{});if(!data?.providers?.cloudflare_image)throw Error('No image status returned. Check the installed Studio version.');const ready=!!(cfg.providers.cloudflare_image.ready||cfg.providers.pollinations_image?.ready);if(showResult||!ready)await studioQuestion(imageAvailability()+' No AI generation request was made.',true);return ready;}
 catch(ex){await studioQuestion('Could not refresh the image status. '+ex.message+' No image generation request was made.',true);return false;}
}
function providerChoice(label,name,value,none){return select(label,name,[none,...configuredWriting().map(p=>providerLabels[p])],providerLabels[value]||none);}
function providerId(label){return configuredWriting().find(p=>providerLabels[p]===label)||'';}
let searchBusy=false;
const c=()=>state.campaigns.find(x=>x.id===current),defaultBrand=()=>state.brand||'Dark Trooper Recordings',brand=(x=c())=>x?.identity?.name?M.campaignIdentity(x.identity,defaultBrand()).name:defaultBrand();
const studioDefault='#137855';
const defaultStudioBackground='#f1f5f9',defaultStudioText='#162333';
const studioPalettes={
 'dtr':['DTR Green',studioDefault,defaultStudioBackground,defaultStudioText,'sections'],
 'ocean':['Ocean Blue','#175dc3','#dbeafe','#122744','brand'],
 'plum':['Plum','#753aa0','#f3e8ff','#2e1646','brand'],
 'sunset':['Sunset','#a04429','#ffeadb','#38211a','brand'],
 'slate':['Slate','#3e526d','#e2e8f0','#172536','brand']
};
for(const p of M.businessPresets.filter(p=>p.id!=='music'))studioPalettes['business-'+p.id]=[p.title,p.accent,p.background,p.ink,p.id==='dtr'?'sections':'brand'];
function studioThemeValues(prefs){return [studioColour(prefs?.accent),studioColour(prefs?.background,defaultStudioBackground),studioColour(prefs?.text,defaultStudioText),prefs?.sections==='brand'?'brand':'sections'];}
function studioPaletteId(values){return Object.keys(studioPalettes).find(id=>studioPalettes[id].slice(1).every((value,i)=>value===values[i]))||'custom';}
function studioThemeSettings(){
 const id=studioPaletteId(studioThemeValues(state.studioTheme));
 return '<label class="ms-field"><span>Colour scheme</span><select name="palette" aria-label="Colour scheme">'+Object.entries(studioPalettes).map(([key,p])=>'<option value="'+key+'"'+(id===key?' selected':'')+'>'+p[0]+'</option>').join('')+'<option value="custom"'+(id==='custom'?' selected':'')+'>Custom colours</option></select></label><details class="ms-theme-custom" data-tool-group="settings-custom-colours"'+(id==='custom'?' open':'')+'><summary>Fine-tune colours</summary>';
}
function previewStudioSettings(form,field){
 const f=form.elements,palette=studioPalettes[f.palette.value];
 if(field==='palette'&&palette){[f.accent.value,f.background.value,f.textColour.value,f.sections.value]=palette.slice(1);}
 if(field==='palette'&&!palette)form.querySelector('.ms-theme-custom').open=true;
 const values=[f.accent.value,f.background.value,f.textColour.value,f.sections.value];
 if(field!=='palette')f.palette.value=studioPaletteId(values);
 studioTheme({accent:values[0],background:values[1],text:values[2],sections:values[3]});
}
function showLogoIn(el,id,onError){
 if(!el)return;
 const image=el.querySelector('img'),fallback=el.querySelector('[data-logo-fallback]');
 el.dataset.logoRef=id;
 image.hidden=true;image.removeAttribute('src');if(fallback)fallback.hidden=false;
 if(!id)return;
 const apply=data=>{
  if(!el.isConnected||el.dataset.logoRef!==id||sessionMismatch)return;
  image.onload=()=>{if(el.dataset.logoRef===id){image.hidden=false;if(fallback)fallback.hidden=true;}};
  image.onerror=()=>{if(el.dataset.logoRef===id)onError?.();};
  image.src=data;
 };
 const first=cfg.workspaceLogo;if(first?.id===id&&first.data&&!sessionIssue)apply(first.data);
 else loadPreviewImage(id).then(r=>apply(r.data)).catch(()=>{if(el.isConnected&&el.dataset.logoRef===id)onError?.();});
}
function brandSettingsLogo(){
 const form=root.querySelector('#ms-settings-form');if(!form)return;
 const el=form.querySelector('[data-brand-logo-preview]'),id=M.validLogoId(form.elements.defaultLogoId.value),label=el.querySelector('[data-logo-fallback]');
 label.textContent=id?'Opening logo…':'No brand logo selected';
 showLogoIn(el,id,()=>{label.textContent='Logo unavailable. Choose another image or upload it again.';});
}
function studioColour(value,fallback=studioDefault){return /^#[0-9a-f]{6}$/i.test(value||'')?value.toLowerCase():fallback;}
function themeRGB(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
function themeHex(rgb){return '#'+rgb.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');}
function themeLuminance(rgb){return rgb.map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);}
function readableRGB(rgb,background=[255,255,255]){
 const lum=themeLuminance(background);
 // Studio surfaces are light; darken the foreground until it passes against
 // the actual surface, not just pure white. Keep the saved colour preference.
 while((lum+.05)/(themeLuminance(rgb)+.05)<4.5&&rgb.some(v=>v>0))rgb=rgb.map(v=>Math.floor(v*.94));
 return rgb;
}
function studioTheme(prefs=state.studioTheme||{}){
 root.dataset.studioPalette=prefs.sections==='brand'?'brand':'sections';
 const chosen=studioColour(prefs.accent),bg=studioColour(prefs.background,'#f1f5f9'),ink=studioColour(prefs.text,'#162333');
 const rgb=readableRGB(themeRGB(chosen)),mix=(a,b,f)=>themeHex(a.map((v,i)=>v*(1-f)+b[i]*f)),white=[255,255,255];
 const accent=themeHex(rgb),deep=themeHex(rgb.map(v=>v*.57)),surface=mix(white,themeRGB(bg),.34);
 const panel=mix(white,themeRGB(bg),.08),textBackground=[surface,panel,mix(white,rgb,.15)].map(themeRGB).sort((a,b)=>themeLuminance(a)-themeLuminance(b))[0],textRGB=readableRGB(themeRGB(ink),textBackground);const values={'--studio-panel':panel,'--studio-accent':accent,'--studio-tint':mix(white,rgb,.085),'--studio-tint-strong':mix(white,rgb,.15),'--studio-line':mix(white,rgb,.23),'--studio-surface':surface,'--studio-deep':deep,'--studio-ink':themeHex(textRGB),'--studio-muted':themeHex(readableRGB(textRGB.map(v=>v*.75+255*.25),textBackground)),'--studio-highlight':mix(white,rgb,.36)};
 for(const [key,value] of Object.entries(values))if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);
 if(front){const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=deep;document.body.style.backgroundColor=surface;}
}
function updateInstallAppearance(){
 if(!front)return;const colour=studioColour(state.studioTheme?.accent).slice(1);
 for(const el of document.querySelectorAll('link[rel="manifest"],link[rel="apple-touch-icon"]')){const url=new URL(el.href);url.searchParams.set('dtrms_colour',colour);if(el.href!==url.href)el.href=url.href;}
}

const btn=(label,action,cls='quiet',extra='')=>`<button type="button" class="ms-btn ${cls}" data-action="${e(action)}" ${extra}>${e(label)}</button>`;
const field=(label,name,value='',type='text',opts='')=>`<label class="ms-field"><span>${e(label)}</span><input name="${e(name)}" type="${e(type)}" value="${e(value)}" ${opts}></label>`;
const area=(label,name,value='',opts='')=>`<label class="ms-field"><span>${e(label)}</span><textarea name="${e(name)}" ${opts}>${e(value)}</textarea></label>`;
const select=(label,name,values,value)=>`<label class="ms-field"><span>${e(label)}</span><select name="${e(name)}">${values.map(x=>`<option ${x===value?'selected':''}>${e(x)}</option>`).join('')}</select></label>`;
const tile=(label,desc,icon,action,colour='blue')=>`<button type="button" class="ms-tile ${colour}" data-action="${e(action)}"><span class="ms-icon" aria-hidden="true">${icon}</span><strong>${e(label)}</strong><span>${e(desc)}</span></button>`;
const panel=(title,body,cls='')=>`<section class="ms-panel ${cls}"><h3>${e(title)}</h3>${body}</section>`;
const date=d=>d?String(d).split('-').reverse().join('/'):'No date';
const safeUrl=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}};
const submit=label=>`<button class="ms-btn primary" type="submit">${e(label)}</button>`;
// Installed Studio follows the version already installed on this WordPress site.
 // Never install a remote ZIP from a user's browser or cache private workspace data.
let appUpdateVersion='',appUpdateChecked=0,appUpdateBusy=false,appUpdateMessage='',appUpdateReloading=false,appUpdateDetected=0,appUpdateActivity=Date.now();
let releaseOffer=null,releaseBusy=false,releaseChecked=0,releaseMessage='',releaseDismissed='';
const appVersionValid=v=>typeof v==='string'&&/^\d+\.\d+\.\d+(?:[-.][a-zA-Z0-9.-]+)?$/.test(v)&&v.length<=64;
function appUpdateSafe(){
 return !modal&&!busy&&!dirty&&!err&&!saveConflict&&!saveFlight&&!pendingSave&&!aiBusy&&!artBusy&&!mediaSaving&&!publishingBusy&&!publishingSession&&!calendarBusy&&!searchBusy&&!setupBusy&&!diagnosticBusy&&!sessionChecking&&!sessionMismatch&&!sessionIssue&&navigator.onLine!==false&&document.visibilityState==='visible'&&!root.querySelector('form[data-edited],form[data-update-edited],dialog[open]')&&!adviceEdited();
}
function appUpdateGuardKey(){return 'dtrms-update-v1:'+location.pathname+':'+String(cfg.sessionUser)+':'+String(cfg.version)+'>'+appUpdateVersion;}
function appUpdateAlreadyTried(){try{return sessionStorage.getItem(appUpdateGuardKey())==='1';}catch{return true;}}
function appUpdateMarkup(){
 if(!front||!appVersionValid(cfg.version))return '';
 return '<div class="ms-app-update" data-app-update hidden><p role="status" data-app-update-text></p>'+btn('Update now','app-update-apply','primary')+'</div>';
}
function appUpdateStatus(){
 const ready=!!appUpdateVersion&&!appUpdateReloading,safe=ready&&appUpdateSafe();
 for(const el of root.querySelectorAll('[data-app-update]')){el.hidden=!ready;const msg=el.querySelector('[data-app-update-text]');const message='Studio '+appUpdateVersion+' is available. '+(safe?'Update when ready.':'Your current work comes first. Finish and save before updating.');if(msg.textContent!==message)msg.textContent=message;el.querySelector('button').disabled=!safe;}
 const status=root.querySelector('#ms-app-update-status');if(status){const message=appUpdateBusy?'Checking for updates…':appUpdateVersion?'Update available: '+appUpdateVersion:appUpdateMessage||'Studio '+cfg.version+' · Automatically checks while open.';if(status.textContent!==message)status.textContent=message;}
 const releaseStatus=root.querySelector('#ms-release-status');if(releaseStatus)releaseStatus.textContent=releaseMessage||'Automatically checks published releases on opening.';
 const check=root.querySelector('[data-action="app-update-check"]');if(check)check.disabled=appUpdateBusy||releaseBusy;
}
async function checkAppUpdate(manual=false){
 if(!front||!appVersionValid(cfg.version)||!cfg.sessionUser||appUpdateBusy||navigator.onLine===false||sessionMismatch||document.visibilityState!=='visible')return;
 if(!manual&&Date.now()-appUpdateChecked<60000)return;
 appUpdateChecked=Date.now();appUpdateBusy=true;appUpdateStatus();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch(cfg.ajax,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'dtrms_session'}),signal:controller.signal});
  const result=await response.json(),data=result.data;
  if(!response.ok||!result.success||Number(data?.user)!==Number(cfg.sessionUser)||!appVersionValid(data?.version))throw Error('Could not verify the installed Studio version.');
  const version=data.version===cfg.version?'':data.version;
  if(version!==appUpdateVersion){appUpdateVersion=version;appUpdateDetected=Date.now();}
  appUpdateMessage='Studio is up to date (v'+cfg.version+').';
 }catch(ex){if(manual)appUpdateMessage='Could not check for updates. Try again when connected.';}
 finally{clearTimeout(timer);appUpdateBusy=false;appUpdateStatus();}
}
function applyAppUpdate(automatic=false){
 if(!appUpdateVersion||appUpdateReloading||!appUpdateSafe())return;
 if(automatic&&(view!=='home'||Date.now()-Math.max(appUpdateActivity,appUpdateDetected)<8000||appUpdateAlreadyTried()))return;
 // A stale proxy or unsuccessful deployment must never create an automatic reload loop.
 try{sessionStorage.setItem(appUpdateGuardKey(),'1');}catch{if(automatic)return;}
 appUpdateReloading=true;rememberWorkspace();location.reload();
}
function releaseDismissKey(version){return 'dtrms-release-dismiss:'+location.pathname+':'+String(cfg.sessionUser)+':'+version;}
function releaseWasDismissed(version){if(releaseDismissed===version)return true;try{return sessionStorage.getItem(releaseDismissKey(version))==='1';}catch{return false;}}
function dismissRelease(version){releaseDismissed=version;try{sessionStorage.setItem(releaseDismissKey(version),'1');}catch{}}
async function checkRelease(manual=false){
 if(cfg.releaseCheck!==true||!appVersionValid(cfg.version)||!cfg.sessionUser||releaseBusy||sessionMismatch||navigator.onLine===false||document.visibilityState!=='visible')return;
 if(!manual&&Date.now()-releaseChecked<900000)return;
 releaseBusy=true;releaseChecked=Date.now();releaseMessage='Checking published releases…';appUpdateStatus();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
 const response=await fetch(cfg.ajax,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'dtrms_release_status',nonce:cfg.nonce}),signal:controller.signal});
 const result=await response.json(),data=result.data;
 if(!response.ok||!result.success||!data||data.status!=='ok')throw Error('Release service unavailable');
 if(appVersionValid(data.version)){
 let installUrl='';if(data.canInstall===true&&typeof data.installUrl==='string'){const u=new URL(data.installUrl,location.href);if(u.origin===location.origin&&u.searchParams.get('action')==='dtrms_install_release')installUrl=u.href;}
 releaseOffer={version:data.version,installUrl};releaseMessage='New release available: '+data.version;
 if(manual){releaseDismissed='';try{sessionStorage.removeItem(releaseDismissKey(data.version));}catch{}}
 }else{releaseOffer=null;releaseMessage='Latest published release is installed.';}
 }catch{releaseOffer=null;releaseMessage='Could not check published releases. Try again later.';}
 finally{clearTimeout(timer);releaseBusy=false;appUpdateStatus();maybeReleasePrompt();}
}
function maybeReleasePrompt(){
 if(releaseBusy||!releaseOffer||appUpdateVersion||!appUpdateSafe()||releaseWasDismissed(releaseOffer.version))return;
 const offer=releaseOffer;dismissRelease(offer.version);
 show('Studio update available','<div class="ms-context-guide"><strong>Version '+e(offer.version)+'</strong><p>Installed: '+e(cfg.version)+'</p><p>'+(offer.installUrl?'A new automated-build release is ready. Back up your website and finish any work on other devices before installing. WordPress will handle the update.':'A newer release is available. Ask your website administrator to install it. You can keep working in this version.')+'</p></div>',(offer.installUrl?btn('Install latest version','release-install','primary'):'')+btn('Later','close',offer.installUrl?'quiet':'primary'),{lesson:false,simpleGuide:true,releasePrompt:true});
}
async function installRelease(){
 const offer=releaseOffer;if(!offer?.installUrl||!modal?.releasePrompt)return;
 await close(true);if(!appUpdateSafe()){studioAlert('Finish and save your work before installing the update.');return;}
 rememberWorkspace();location.assign(offer.installUrl);
}
function startAppUpdates(){
 if((!front&&cfg.releaseCheck!==true)||!appVersionValid(cfg.version)||!cfg.sessionUser)return;
 for(const name of ['pointerdown','keydown','input','touchstart','change'])root.addEventListener(name,ev=>{appUpdateActivity=Date.now();if(name==='input'||name==='change'){const f=ev.target.closest('form');if(f)f.dataset.updateEdited='1';appUpdateStatus();}},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){appUpdateActivity=Date.now();checkAppUpdate();checkRelease();}});
 window.addEventListener('pageshow',()=>{checkAppUpdate();checkRelease();});
 window.addEventListener('online',()=>{checkAppUpdate(true);checkRelease();});
 setTimeout(()=>{checkAppUpdate();checkRelease();},1500);
 setInterval(()=>{if(document.visibilityState==='visible'){checkAppUpdate();checkRelease();appUpdateStatus();applyAppUpdate(true);maybeReleasePrompt();}},2000);
}
function connectionMarkup(){return front?'<div class="ms-connection" data-connection hidden><p role="status" data-connection-message></p><div data-session-actions hidden>'+(cfg.loginUrl?'<a class="ms-btn quiet" href="'+e(cfg.loginUrl)+'" target="_blank" rel="noopener noreferrer">Sign in again ↗</a>':'')+btn('Check my session','session-check','quiet')+btn('Export backup','export','quiet')+'</div></div>':'';}
function connectionStatus(){if(!front)return;const offline=navigator.onLine===false,message=sessionIssue||(offline?'You are offline. Keep this app open; your work has not been sent.':connectionNote);for(const el of root.querySelectorAll('[data-connection]')){el.hidden=!message;const target=el.querySelector('[data-connection-message]');if(target.textContent!==message)target.textContent=message;el.querySelector('[data-session-actions]').hidden=!sessionIssue;const b=el.querySelector('[data-action="session-check"]');if(b)b.disabled=sessionChecking;}}
function recoveryAdvice(operation,extra={}){return M.operationRecovery(operation,{offline:navigator.onLine===false,session:!!sessionIssue,...extra});}
function recoveryMarkup(operation,extra={}){const a=recoveryAdvice(operation,extra);return '<div class="ms-recovery-guide" role="status" data-recovery-action="'+e(a.action)+'"><strong>'+e(a.title)+'</strong><p>'+e(a.retained)+'</p><p><strong>Next:</strong> '+e(a.next)+'</p></div>';}
function recoveryInline(host,operation,detail,extra={}){if(!host?.isConnected)return;let box=host.parentElement.querySelector('[data-inline-recovery="'+operation+'"]');if(!box){box=document.createElement('div');box.dataset.inlineRecovery=operation;host.after(box);}box.innerHTML=recoveryMarkup(operation,extra)+(detail?'<details><summary>Technical details</summary><p>'+e(detail)+'</p></details>':'');}
function clearRecovery(host,operation){host?.parentElement.querySelector('[data-inline-recovery="'+operation+'"]')?.remove();}
function saveRetryBlocked(){return busy||saveConflict||sessionMismatch||!!sessionIssue||navigator.onLine===false;}
function updateRecoveryControls(){const blocked=saveRetryBlocked();for(const b of root.querySelectorAll('[data-action="retry"],[data-action="save-continue"]'))b.disabled=blocked;const guide=root.querySelector('#ms-modal .ms-recovery-guide[data-recovery-action]');if(modal?.saveRecovery&&guide){const markup=recoveryMarkup('save',{code:saveErrorCode,conflict:saveConflict});if(guide.outerHTML!==markup){const advice=recoveryAdvice('save',{code:saveErrorCode,conflict:saveConflict});guide.dataset.recoveryAction=advice.action;const parts=guide.querySelectorAll('p');if(guide.firstElementChild.textContent!==advice.title)guide.firstElementChild.textContent=advice.title;if(parts[0].textContent!==advice.retained)parts[0].textContent=advice.retained;if(parts[1].textContent!=='Next: '+advice.next){parts[1].innerHTML='<strong>Next:</strong> '+e(advice.next);}}}}
function status(){connectionStatus();appUpdateStatus();updateRecoveryControls();const el=root.querySelector('#ms-status'),message=err?'Save failed — '+err:busy?'Saving your work…':dirty?'Unsaved changes':'All changes saved';if(el){if(el.textContent!==message)el.textContent=message;el.className=err?'ms-status error':'ms-status';el.dataset.saveState=err?'error':busy?'saving':dirty?'pending':'saved';}const retry=root.querySelector('#ms-retry');if(retry)retry.hidden=!err||saveConflict;const recovery=root.querySelector('#ms-recovery');if(recovery)recovery.hidden=!err;const notice=root.querySelector('#ms-dialog-save'),statusText=notice?.querySelector('[data-save-message]');if(notice){notice.hidden=!(busy||dirty||err)||!!modal?.saveProgress&&!err;notice.classList.toggle('error',!!err);notice.dataset.saveState=err?'error':busy?'saving':dirty?'pending':'saved';if(statusText&&statusText.textContent!==message)statusText.textContent=message;for(const b of notice.querySelectorAll('button'))b.hidden=!err||(b.dataset.action==='retry'&&saveConflict);}}

function mediaFormData(action,data){const f=new FormData();for(const [k,v] of Object.entries({action,nonce:cfg.nonce,...data}))f.append(k,v);return f;}
async function storeMedia(data){if(!data)return '';const r=await request('dtrms_media_store',{image:data});if(!/^[a-f0-9]{64}$/.test(r.id||''))throw Error('The server did not return a valid artwork reference.');return r.id;}
async function readMedia(id,options){if(!id)return {data:'',image:null};const r=await request('dtrms_media_read',{id,...options});const image=await window.DTRMSArt.imageFromData(r.data);return {data:r.data,image};}
function loadMedia(id){return readMedia(id);}
// Editing, full-size viewing, downloads and publishing still request the original.
const privatePreviewImages=M.previewImageCache({limit:8,ttl:90000});
function loadPreviewImage(id){
 if(!front||!id||sessionMismatch||sessionIssue||document.hidden||navigator.onLine===false||view==='training')return loadMedia(id);
 return privatePreviewImages.get(id,()=>readMedia(id,{variant:'card'}),r=>r.data.length*2+r.image.naturalWidth*r.image.naturalHeight*4);
}

function lockMediaForm(f,locked){for(const el of f.querySelectorAll('button,input,select,textarea')){if(locked){if(!('mediaDisabled' in el.dataset))el.dataset.mediaDisabled=el.disabled?'1':'0';el.disabled=true;}else if('mediaDisabled' in el.dataset){el.disabled=el.dataset.mediaDisabled==='1';delete el.dataset.mediaDisabled;}}if(f.isConnected&&f.id==='ms-draft-form'){if(!locked)updateVideoReview();else updateWizardGuide();}}
let mediaSaving=false;
async function savePostImage(ref,f){if(ref.identityLogoError&&f.elements.postImageMode.value!=='Image only')throw Error('Campaign logo unavailable. Reopen the draft to retry, or use your own complete image without overlay.');if(ref.igLoading||ref.igLoadError)throw Error('Restore the saved image or choose Switch to free design before saving.');if(!ref.igData)return '';if(ref.igStoredData===ref.igData&&ref.igStoredId)return ref.igStoredId;const data=ref.igData,id=await storeMedia(data);ref.igStoredData=data;ref.igStoredId=id;return id;}
async function restorePostImage(ref,id){if(!id)return;const f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-instagram-image-status');ref.igLoading=true;clearRecovery(s,'media-read');lockMediaForm(f,true);s.textContent='Opening your saved private artwork…';try{const r=await loadMedia(id);if(modal!==ref)return;ref.igData=r.data;ref.igImage=r.image;ref.igStoredData=r.data;ref.igStoredId=id;ref.igProjectSaved=true;instagramDraw();s.textContent='Saved artwork restored.';}catch(ex){if(modal===ref){ref.igLoadError=true;artworkChoice(ref);s.textContent='Saved artwork could not be opened.';recoveryInline(s,'media-read',ex.message);}}finally{ref.igLoading=false;if(f.isConnected)lockMediaForm(f,false);}}
async function restoreArtImages(session,record){const f=root.querySelector('#ms-art-form');if(!record?.backgroundId&&!record?.logoId)return;session.loading=true;lockMediaForm(f,true);artStatus('Opening saved artwork layers…');try{for(const key of ['background','logo']){if(!record[key+'Id'])continue;const r=await loadMedia(record[key+'Id']);if(artSession!==session)return;session[key]=r.image;session[key+'Data']=r.data;session[key+'StoredData']=r.data;session[key+'StoredId']=record[key+'Id'];}session.projectSaved=true;artDraw();artStatus('Saved artwork layers restored.');}catch(ex){if(artSession===session){session.loadError=true;artStatus(ex.message+' Close and reopen, or replace the missing layers before saving.');}}finally{session.loading=false;if(f.isConnected)lockMediaForm(f,false);}}
async function persistArtLayer(session,key){const data=session[key+'Data'];if(!data)return '';if(data===session[key+'StoredData']&&session[key+'StoredId'])return session[key+'StoredId'];const id=await storeMedia(data);session[key+'StoredData']=data;session[key+'StoredId']=id;return id;}
async function cleanupArtwork(){if(busy||dirty||mediaSaving){studioAlert('Finish saving your workspace before clearing unused images.');return;}if(!await studioConfirm('Remove unused private images older than one day? Images referenced by saved campaigns or favourites are kept. Download any image projects you want to preserve before continuing.'))return;try{const r=await request('dtrms_media_cleanup',{});clearPrivatePreviewImages();studioAlert(r.removed+' unused image(s) removed. Saved draft artwork was kept.');}catch(ex){studioAlert(ex.message);}}


let publishingSession=null,publishingBusy=false;
async function publishingSetup(){
 show('Connect your free publishing account',`<p class="ms-eyebrow">PUBLISHING · ONE-TIME SETUP</p><p>Buffer schedules approved posts so you don't need to be online at release time. Choose its free plan, connect your social accounts, then copy an API key here. No subscription upgrade is required by this Studio.</p><ol><li><a href="https://buffer.com/pricing" target="_blank" rel="noopener noreferrer">Create or check your free Buffer account ↗</a></li><li><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Connect your Facebook and Instagram accounts in Buffer ↗</a></li><li>Open <a href="https://publish.buffer.com/settings/api" target="_blank" rel="noopener noreferrer">Buffer API settings ↗</a>. Select Personal Access → New Key. Name it DTR Marketing Studio, enable account/channel read, post creation and asset upload permissions, select an expiry period, then copy the generated key.</li></ol><form id="ms-publishing-key">${field('Buffer API key (leave blank if already saved)','key','','password','autocomplete="new-password" maxlength="512"')}<label class="ms-task"><input type="checkbox" name="free" value="yes" required> I have checked my free plan and its limits</label><p>Your key is encrypted in WordPress and is never included in a campaign export.</p><p id="ms-pub-status" role="status"></p>${submit('Save & connect')}</form>` ,btn('Disconnect saved key','pub-disconnect')+btn('Cancel','close'),{lesson:false,publishing:true});
}
async function publishingConnect(f,d){
 if(publishingBusy)return;const ref=modal,s=root.querySelector('#ms-pub-status');publishingBusy=true;
 try{s.textContent='Checking your Buffer connection…';const r=await request('dtrms_pub_settings',{key:d.key,free:d.free});if(modal!==ref)return;f.elements.key.value='';if(!r.connected)throw Error('Enter your Buffer API key first.');const org=await request('dtrms_pub_orgs',{});if(modal!==ref)return;publishingOrganizations(org.organizations||[]);}catch(ex){if(modal===ref)s.textContent=ex.message;}finally{publishingBusy=false;}
}
function publishingOrganizations(rows){
 const campaign=state.campaigns.find(x=>x.id===publishingSession?.campaign),preferred=campaign?M.savedBufferBusiness(state,campaign):null;
 if(!rows.length){show('No Buffer workspace found','<p>Open Buffer and connect a social account before continuing. Nothing has been scheduled.</p>',btn('Open setup','pub-setup','primary'),{lesson:false,publishing:true});return;}
 show('Choose your Buffer workspace',`<p>Choose the workspace that contains the social accounts for this campaign.</p><form id="ms-publishing-org"><label class="ms-field"><span>Buffer workspace</span><select name="org">${rows.map(r=>'<option value="'+e(r.id)+'" '+(preferred?.org===r.id?'selected':'')+'>'+e(r.name)+'</option>').join('')}</select></label><p id="ms-pub-status" role="status"></p>${submit('Find my social accounts')}</form>`,btn('Back to setup','pub-setup'),{lesson:false,publishing:true});
}
async function publishingLoadOrg(f,d){
 if(publishingBusy)return;const ref=modal,s=root.querySelector('#ms-pub-status');publishingBusy=true;
 try{s.textContent='Finding connected social accounts…';const r=await request('dtrms_pub_channels',{org:d.org});if(modal!==ref)return;publishingChannels(d.org,r.channels||[]);}catch(ex){if(modal===ref)s.textContent=ex.message;}finally{publishingBusy=false;}
}
function pubDelivery(ch){return (['instagram','tiktok'].includes(ch.service)&&ch.metadata?.defaultToReminders)||ch.service==='instagram'&&ch.type==='profile'||ch.service==='facebook'&&ch.type==='group'?'notification':'automatic';}
function scheduleChoice(value,label,detail,selected,icon){
 return '<label class="ms-task ms-schedule-choice"><input type="radio" name="timing" value="'+e(value)+'" aria-label="'+e(label)+'" '+(selected?'checked':'')+'><span class="ms-schedule-icon" aria-hidden="true">'+e(icon)+'</span><span class="ms-schedule-copy"><strong>'+e(label)+'</strong><small>'+e(detail)+'</small></span></label>';
}
function updateScheduleTiming(f){
 if(!f)return;
 const account=publishingSession?.channels.find(ch=>ch.id===f.elements.channel.value),manual=account&&pubDelivery(account)==='notification',now=f.querySelector('[name="timing"][value="now"]'),queue=f.querySelector('[name="timing"][value="queue"]');
 if(now){now.disabled=!!manual;if(manual&&now.checked&&queue)queue.checked=true;}
 const holder=f.querySelector('[data-schedule-date]'),specific=f.querySelector('[name="timing"]:checked')?.value==='specific';
 if(holder&&front)holder.hidden=!specific;
 const guidance=f.querySelector('[data-schedule-guidance]');
 if(guidance)guidance.textContent=!account?'Select the intended social account for this campaign.':(manual?(account.hasActiveMemberDevice?'Buffer will send a mobile reminder. Complete the post in your social app.':'This account needs the Buffer mobile app set up to receive reminders. Use another account or publishing method until then.'):'Buffer can publish automatically to '+account.name+'. Check the account and timing before sending.');
}
function publishingChannels(org,rows){
 if(!publishingSession){show('Social accounts connected',`<p>These accounts are available in your Buffer workspace. Open a saved, approved image or video draft to schedule it.</p>${rows.map(r=>'<p><strong>'+e(r.name)+'</strong> · '+e(r.service)+'</p>').join('')||'<p>No accounts connected yet.</p>'}`,btn('Done','close','primary'),{lesson:false,publishing:true});return;}
 const session=publishingSession,story=session.kind==='Instagram / Facebook Story',services=story?['facebook','instagram']:session.kind==='Instagram post'?['instagram']:session.kind==='Facebook post'?['facebook']:session.kind==='TikTok video'?['tiktok']:['instagram','tiktok'],service=services.join(' or '),matches=rows.filter(ch=>services.includes(ch.service)&&(!story||pubDelivery(ch)==='automatic'&&(ch.service==='facebook'&&ch.type==='page'||ch.service==='instagram'&&ch.type==='business')));
 if(!matches.length){show('Connect the right social account','<p>No matching '+e(service)+' account was found. '+(story?'Connect a Facebook Page or Instagram business account with automatic publishing enabled.':'Connect one in Buffer and return to setup.')+'</p>',btn('Back to setup','pub-setup','primary')+(session.quick?btn('Other publishing method','pub-other-method','quiet'):''),{lesson:false,publishing:true});return;}
 session.org=org;session.channels=matches;const campaign=state.campaigns.find(x=>x.id===session.campaign),preferred=campaign?M.savedBufferBusiness(state,campaign):null,configured=!!state.businessProfile,selected=configured?(story?'':M.matchingBusinessChannel(state,campaign,org,services[0],matches)):matches[0].id,initial=matches.find(ch=>ch.id===selected),future=!!(session.suggested&&session.suggested>M.today()),defaultTiming=future?'specific':session.quick&&initial&&pubDelivery(initial)==='automatic'?'now':'queue';
 const mediaPreview=(session.videoId?'<video class="ms-pub-preview" src="'+e(session.videoUrl)+'" controls playsinline></video>':'<img class="ms-pub-preview" src="'+e(session.image)+'" alt="Final artwork to publish">')+(story?'<p class="ms-note">Only this artwork is published in the Story. Separate caption, link stickers and music are not sent.</p>':'<div class="ms-pub-caption">'+e(session.text)+'</div>');
 show('Review and schedule your post',`<p class="ms-muted">${e(session.kind)} · Choose the account and time.</p>${configured&&campaign?'<p class="ms-note">Campaign business: <strong>'+e(campaign.businessBrand||campaign.identity?.name||M.campaignBusinessProfile(campaign).label)+'</strong>. '+(selected?'The saved business account is suggested. Check it before sending.':'Choose the intended destination. A saved account was not verified for this campaign and platform.')+'</p>':''}${session.suggested?'<p class="ms-note">Suggested campaign day: '+e(session.suggested)+'. Choose a future time on that day if still appropriate.</p>':''}<form id="ms-publishing-post"><label class="ms-field"><span>Social account</span><select name="channel" required>${configured?'<option value="">Choose the intended account</option>':''}${matches.map(ch=>'<option value="'+e(ch.id)+'" '+(selected===ch.id?'selected':'')+'>'+e(ch.name)+' — '+(pubDelivery(ch)==='notification'?'mobile reminder':'automatic publishing')+'</option>').join('')}</select></label><p class="ms-note" data-schedule-guidance role="status"></p><fieldset class="ms-schedule-when"><legend>When should this post go live?</legend>${front?scheduleChoice('now','Publish now','Send without a scheduled time',defaultTiming==='now','↗')+scheduleChoice('specific','Choose a date and time','Pick your own publishing time',defaultTiming==='specific','▦')+scheduleChoice('queue','Use next available Buffer slot','Let Buffer use your queue',defaultTiming==='queue','◷'):'<label class="ms-task"><input type="radio" name="timing" value="now" '+(defaultTiming==='now'?'checked':'')+'>Publish now</label><label class="ms-task"><input type="radio" name="timing" value="specific" '+(defaultTiming==='specific'?'checked':'')+'>Choose a date and time</label><label class="ms-task"><input type="radio" name="timing" value="queue" '+(defaultTiming==='queue'?'checked':'')+'>Use next available Buffer slot</label>'}<div data-schedule-date ${front&&defaultTiming!=='specific'?'hidden':''}>${field('Local date and time','due',future?session.suggested+'T12:00':'','datetime-local')}</div></fieldset>${session.quick?'<details><summary>Preview approved post</summary>'+mediaPreview+'</details>':mediaPreview}${session.videoId?`<details><summary>Video disclosure settings</summary><p>Choose the labels required for this video. Promotional content means your own business; paid partnership means another brand has paid or rewarded you. AI-generated content may require a label.</p><label class="ms-task"><input type="checkbox" name="brandOrganic" value="yes" checked> Promotes my own business</label><label class="ms-task"><input type="checkbox" name="brandedContent" value="yes"> Paid partnership</label><label class="ms-task"><input type="checkbox" name="aiGenerated" value="yes"> AI-generated content disclosure required</label></details>`:''}${story?'<label class="ms-task"><input type="checkbox" name="storyArtworkOnly" value="yes" required> I approve publishing this artwork as the complete Story, without separate caption or stickers.</label>':''}<input type="hidden" name="approved" value="yes"><p id="ms-pub-status" role="status"></p>${submit('Send to Buffer')}</form>`,(session.quick?btn('Other publishing method','pub-other-method','quiet'):'')+btn('Cancel','close'),{lesson:false,publishing:true,simpleGuide:true});
 updateScheduleTiming(root.querySelector('#ms-publishing-post'));
}
async function phoneStartScheduling(arg,quick=false,prepared=null){
 if(!calendarLoaded||calendarBusy||calendarLimited||busy||dirty||err||publishingBusy){studioAlert('Check saved publishing records and save your changes first.');return;}
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);
 if(!d||!M.postReady(d)||!M.publishingRows(state.campaigns,calendarRecords).some(r=>r.campaign===cid&&r.draft===did&&r.status==='ready'&&!r.receipt)){studioAlert('This post is not ready to schedule, or has an existing publishing record. Check the calendar.');return;}
 current=cid;const video=isMusicKind(d.kind);
 if(!video&&!['Instagram post','Facebook post','Instagram / Facebook Story'].includes(d.kind))return;
 show('Preparing your approved post','<p role="status">Opening saved artwork for final review…</p>',btn('Cancel','close'),{lesson:false,simpleGuide:true});const ref=modal;
 try{const canvas=prepared?.preview?null:await savedPostCanvas(x,d),clip=video?(prepared?.clip||await window.DTRMSAV.load(request,d.videoId)):null;if(modal!==ref)return;publishingSession={campaign:cid,draft:did,kind:d.kind,suggested:d.packageDate||'',quick,text:video?d.videoCaption:d.text,image:video?'':prepared?.image||canvas.toDataURL('image/png'),videoId:video?d.videoId:'',videoUrl:clip?URL.createObjectURL(clip):'',preview:prepared?.preview||previewThumbnail(canvas)};if(canvas){canvas.width=canvas.height=1;}await openPublishingConnection();}
 catch(ex){if(modal===ref)show('Could not open saved artwork','<p>'+e(ex.message)+'</p>',btn('Open saved draft','phone-cal-draft:'+arg,'primary')+btn('Cancel','close'),{lesson:false,simpleGuide:true});}
}
async function startPublishing(){
 const ref=modal,x=c(),f=root.querySelector('#ms-draft-form'),canvas=root.querySelector('#ms-instagram-canvas'),draft=x?.drafts.find(d=>d.id===ref?.draftId);
 if(!draft||M.draftCaptionIssue(draft)||draft.manualPublishedOn||draft.manualHandoffAt||M.manualReminder(draft)||!draft.approved||!f||ref.musicRestoring||ref.musicRestoreError||ref.music?.controller||f.dataset.edited||!f.elements.approved.checked||f.elements.text.value!==draft.text||busy||dirty||err||ref.igLoading||ref.igLoadError){studioAlert('Save the reviewed and approved draft first, then reopen it from Saved drafts to schedule.');return;}
 const video=isMusicKind(draft.kind);if(!video&&!['Instagram post','Facebook post','Instagram / Facebook Story'].includes(draft.kind))return;if(video&&(!M.postReady(draft)||ref.music?.footageDirty||!draft.videoApproved||!draft.videoId||!ref.music?.blob||ref.music.videoId!==draft.videoId||!f.elements.videoApproved.checked||f.elements.videoCaption.value.trim()!==draft.videoCaption)){studioAlert('Save and approve the finished video and public caption first.');return;}
 publishingSession={campaign:x.id,draft:draft.id,kind:draft.kind,suggested:draft.packageDate||'',text:video?draft.videoCaption:draft.text,image:video?'':canvas.toDataURL('image/png'),videoId:video?draft.videoId:'',videoUrl:video?URL.createObjectURL(ref.music.blob):'',preview:previewThumbnail(canvas)};musicDispose(ref);await openPublishingConnection();
}
async function openPublishingConnection(){
 show('Opening your publishing account','<p id="ms-pub-status" role="status">Checking your saved connection…</p>',btn('Cancel','close'),{lesson:false,publishing:true});
 const waiting=modal;try{const r=await request('dtrms_pub_settings',{});if(modal!==waiting)return;if(!r.connected){if(publishingSession?.quick){const arg=publishingSession.campaign+'|'+publishingSession.draft;await close(true);await publishingChoice(arg);}else publishingSetup();return;}const org=await request('dtrms_pub_orgs',{});if(modal===waiting){const rows=org.organizations||[];if(publishingSession&&rows.length===1){const result=await request('dtrms_pub_channels',{org:rows[0].id});if(modal===waiting)publishingChannels(rows[0].id,result.channels||[]);}else publishingOrganizations(rows);}}catch(ex){if(modal===waiting){show('Publishing connection needs attention','<p>'+e(ex.message)+'</p>',btn('Review connection','pub-setup','primary')+(publishingSession?.quick?btn('Other publishing method','pub-other-method','quiet'):''),{lesson:false,publishing:true});}}
}
async function submitPublishing(f,d){
 const ref=modal,session=publishingSession,ch=session?.channels.find(z=>z.id===d.channel);if(!session||publishingBusy)return;if(!ch){root.querySelector('#ms-pub-status').textContent='Choose the intended social account first.';return;}if(session.uncertainChannel){await checkPublishingAttempt(session);return;}if(busy||dirty||err){studioAlert('Your workspace save is not confirmed. Return to your draft and retry saving before scheduling.');return;}
 const delivery=pubDelivery(ch),s=root.querySelector('#ms-pub-status');let due='';const timing=d.timing||'',now=timing==='now';
 if(timing==='specific'&&!d.due){s.textContent='Choose a date and time or select the next Buffer slot.';return;}
 if(d.due&&!['queue','now'].includes(timing)){const date=new Date(d.due);if(!Number.isFinite(+date)||+date<Date.now()+60000){s.textContent='Choose a future date and time.';return;}due=date.toISOString();}
 if(now&&delivery!=='automatic'){s.textContent='This account needs manual completion. Choose a reminder or use phone publishing.';return;}
 if(delivery==='notification'&&!ch.hasActiveMemberDevice){s.textContent='Set up the Buffer mobile app to receive reminders for this account.';return;}
 if(session.kind==='Instagram / Facebook Story'&&d.storyArtworkOnly!=='yes'){s.textContent='Confirm that only the finished artwork will be published.';return;}
 if(d.approved!=='yes'){s.textContent='Confirm the final media, caption and destination account first.';return;}
 if(modal!==ref||publishingSession!==session||publishingBusy||busy||dirty||err||session.uncertainChannel)return;publishingBusy=true;lockMediaForm(f,true);
 let attempted=false;try{s.textContent='Checking for an existing publishing attempt…';const r=await request('dtrms_pub_receipt',{campaign:session.campaign,draft:session.draft,channel:ch.id});if(r.receipt){rememberBufferReceipt(r.record,session,ch.id);if(modal===ref)publishingReceipt(r.receipt);return;}s.textContent='Uploading your approved artwork and scheduling with Buffer…';attempted=true;const result=await request('dtrms_pub_schedule',{campaign:session.campaign,draft:session.draft,org:session.org,channel:ch.id,delivery,due,...(now?{sendNow:'yes'}:{}),revision:String(state.revision||0),approved:'yes',storyArtworkOnly:d.storyArtworkOnly||'',text:session.text,image:session.image,preview:session.preview||'',videoId:session.videoId||'',brandOrganic:d.brandOrganic||'',brandedContent:d.brandedContent||'',aiGenerated:d.aiGenerated||''});rememberBufferReceipt(result.record,session,ch.id);if(modal===ref)publishingReceipt(result.receipt);}
 catch(ex){if(attempted&&!ex.retrySafe){session.uncertainChannel=ch.id;calendarLoaded=false;}if(modal===ref){s.textContent=attempted?(ex.retrySafe?'Not published. '+ex.message:'Publishing outcome not confirmed.'):'Publishing records could not be checked.';if(attempted&&ex.retrySafe){clearRecovery(s,'publish-uncertain');}else{recoveryInline(s,attempted?'publish-uncertain':'publishing-read',ex.message);if(attempted){s.insertAdjacentHTML('beforeend',' '+btn('Check attempt','pub-check-attempt','primary'));}}}}finally{publishingBusy=false;if(f.isConnected)lockMediaForm(f,false);}
}
async function checkPublishingAttempt(session){
 if(publishingBusy||!session)return;publishingBusy=true;
 const ref=modal;try{const result=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;applyCalendarSnapshot(result);
 const item=calendarRecords.find(r=>r.campaign===session.campaign&&r.draft===session.draft);
 if(item){if(item.receipt?.state==='pending'&&!item.receipt.id){showBufferRecovery(item);return;}publishingReceipt(item.receipt);return;}
 if(calendarLimited){show('Publishing history is incomplete','<p>Studio cannot confirm that this post has no earlier attempt. Check the correct Buffer account before taking any further action.</p><p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer</a></p>',btn('Check later','close','primary'),{lesson:false,publishing:true,simpleGuide:true});return;}
 show('Check previous attempt','<p>No saved receipt was found. Check the correct Buffer account and social account before trying again. Studio will still check the server lock before any new submission.</p><p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer</a></p>',btn('I checked — return to post','pub-return','primary')+btn('Check later','close','quiet'),{lesson:false,publishing:true,simpleGuide:true});
 }catch(ex){if(modal===ref)studioAlert(ex.message);}finally{publishingBusy=false;}
}
function showBufferRecovery(item){
 const r=item.receipt;show('Resolve previous Buffer attempt','<p>Check the selected account in Buffer (queue, drafts, failed and sent posts) and the actual social account. If the post is already there, do not send it again.</p><p><strong>'+e(item.channel||r.channel||'Selected account')+'</strong> · '+e(calendarDate(r.at))+'</p><p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer to check</a></p><p id="ms-buffer-recovery-status" role="status"></p><details><summary>Already in Buffer?</summary><label class="ms-field"><span>Existing Buffer post ID</span><input id="ms-buffer-existing-id" autocomplete="off"></label>'+btn('Verify and link existing post','pub-resolve-link:'+item.key,'quiet')+'</details>',btn('I checked — post is not there','pub-resolve-absent:'+item.key,'primary')+btn('Check later','close','quiet'),{lesson:false,publishing:!!publishingSession,simpleGuide:true});
}
async function resolveBufferAttempt(key,absent){
 if(publishingBusy||calendarBusy)return;const item=calendarRecords.find(z=>z.key===key);if(!item?.receipt||item.receipt.id)return;
 const id=absent?'':root.querySelector('#ms-buffer-existing-id')?.value.trim()||'',s=root.querySelector('#ms-buffer-recovery-status');if(!absent&&!id){s.textContent='Enter the existing Buffer post ID.';return;}
 if(!await studioConfirm(absent?'I checked the correct Buffer queue, drafts, failed and sent posts and the social account. The post is not there. Release the previous attempt without publishing anything?':'Verify and link the existing Buffer post without sending anything?'))return;
 publishingBusy=true;try{const result=await request('dtrms_pub_resolve',{key,at:item.receipt.at,checked:'yes',absent:absent?'yes':'no',postId:id});
 if(result.released){calendarRecords=calendarRecords.filter(z=>z.key!==key);if(publishingSession){publishingSession.uncertainChannel=null;publishingChannels(publishingSession.org,publishingSession.channels);}else{await close(true);go('publishing');await calendarLoad();}}
 else if(result.receipt){item.receipt=result.receipt;publishingReceipt(result.receipt);}
 }catch(ex){if(s?.isConnected)s.textContent=ex.message;}finally{publishingBusy=false;}
}
function publishingReceipt(r){
 const session=publishingSession,sourceCampaign=state.campaigns.find(x=>x.id===session?.campaign),source=sourceCampaign?.drafts.find(d=>d.id===session?.draft);
 const accepted=r.state==='queued'&&!!r.id&&r.contentVerified!==false;
 const weekly=!!(source?.batchId&&isWeeklyDexGroup(source.batchLabel)&&Object.hasOwn(cfg,'dexWeekly'));
 const check=accepted&&!!source&&!source.contactId;
 const body='<p>'+(r.state==='queued'?'Buffer has accepted the post. This is a scheduling receipt, not confirmation that it is live.':'An earlier attempt has not been confirmed. Do not create another post until you check Buffer.')+'</p>'+
  (r.contentVerified===false?'<p><strong>Check the post in Buffer:</strong> the returned caption or artwork did not match the submitted content. Do not send it again.</p>':'')+
  (r.id?'<p>Reference: '+e(r.id)+'</p>':'')+(r.dueAt?'<p>Scheduled time: '+e(new Date(r.dueAt).toLocaleString())+'</p>':'')+
  (r.delivery==='notification'?'<p>You will need to finish publishing through your Buffer mobile reminder.</p>':'')+
  '<p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer to check, reschedule or cancel ↗</a></p>';
 const display=(next,checking=false,following=null,historyIssue=false,blocked=null)=>{
  const nextAction=blocked?completionCheckButton(blocked):next?btn((next.action==='review'?'Review ':'Continue to ')+next.kind,'phone-next-platform:'+sourceCampaign.id+'|'+source.id+'|'+next.draftId,'primary'):dexFollowingButton(following);
  const back=historyIssue&&source?.batchId?btn('Open saved promotion','flow-open:'+sourceCampaign.id+'|'+source.batchId,'primary'):'';
  const footer=r.state==='pending'&&session?btn('Resolve previous attempt','pub-check-attempt','primary'):nextAction+back+btn('Finish','close',next||following||back||blocked?'quiet':'primary');
  show(r.state==='queued'?'Sent to Buffer':'Check your Buffer queue',body+
   (next?'<p class="ms-context-guide"><strong>Next up: '+e(next.kind)+'</strong><br>Continue with the saved post. You will review it before sending.</p>':checking?'<p role="status">Checking your saved promotions…</p>':historyIssue?'<p class="ms-context-guide">Studio could not check all saved publishing records. Your Buffer receipt is still saved. Open the promotion or calendar to check before continuing.</p>':blocked?completionCheckSummary(blocked):dexFollowingSummary(following)),footer+
   (accepted&&!source?.batchId&&!next&&!checking&&!historyIssue?crossPlatformButton(sourceCampaign,source):'')+btn('Open publishing calendar','nav:publishing','quiet'),{lesson:false,publishing:true,simpleGuide:true});
 };
 calendarLoaded=false;
 display(null,check);
 if(check){
  const ref=modal;
  request('dtrms_pub_calendar',{revision:String(state.revision||0)}).then(data=>{
   if(modal!==ref||sessionMismatch)return;
   applyCalendarSnapshot(data);
   if(!calendarLoaded||calendarLimited){display(null,false,null,true);return;}
   const next=M.nextPlatformDraft(sourceCampaign,source,calendarRecords,true,false);
   const blocked=next?null:completionCheck(sourceCampaign,source);
   display(next,false,weekly&&!next&&!blocked?dexFollowing(sourceCampaign,source):null,false,blocked);
  }).catch(()=>{if(modal===ref)display(null,false,null,true);});
 }

}
async function publishingDisconnect(){if(publishingBusy||!await studioConfirm('Remove the saved Buffer key? Scheduled posts remain in Buffer.'))return;try{await request('dtrms_pub_settings',{disconnect:'yes'});publishingSetup();}catch(ex){studioAlert(ex.message);}}

async function renewStudioSession(){if(!front||!cfg.sessionUser||sessionChecking)return;sessionChecking=true;connectionStatus();try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let response,result;try{response=await fetch(cfg.ajax,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'dtrms_session'}),signal:controller.signal});result=await response.json();}finally{clearTimeout(timer);}if(!response.ok||!result.success)throw Error('Sign in with your original WordPress account, then check the session again.');if(Number(result.data?.user)!==Number(cfg.sessionUser)){sessionMismatch=true;recentBufferReceipts.clear();calendarRecords=[];calendarLoaded=false;clearPrivatePreviewImages();throw Error('A different WordPress account is signed in. Sign in with the original account before saving.');}if(typeof result.data?.nonce!=='string'||!result.data.nonce)throw Error('The session could not be renewed.');cfg.nonce=result.data.nonce;sessionMismatch=false;sessionIssue='';connectionNote='Session restored. Retry your save or the interrupted action. No publishing request has been repeated.';}catch(ex){sessionIssue=ex.message||'Session check failed. Keep your work open.';}finally{sessionChecking=false;status();}}
function sessionError(message){clearPrivatePreviewImages();sessionIssue=message;status();return Error(message);}
async function request(action,data){if(front&&sessionMismatch)throw sessionError('A different WordPress account is signed in. Sign in with the original account and check your session.');if(front&&navigator.onLine===false)throw Error('You are offline. Reconnect, then retry.');if(view==='training'&&action!=='dtrms_save')throw Error('External services are disabled in practice mode.');const geminiLong=(action==='dtrms_ai'&&JSON.parse(data.context||'{}').provider==='gemini')||(action==='dtrms_config_test'&&data.provider==='gemini'&&data.generation==='yes');const safeRead=['dtrms_launch_status','dtrms_pub_settings','dtrms_dex_weekly_status','dtrms_shop_products','dtrms_shop_product_review','dtrms_shop_performance_report','dtrms_shop_campaign_tracking','dtrms_shop_weekly_campaign_tracking','dtrms_mail_weekly_report','dtrms_public_shop_products','dtrms_provider_status','dtrms_stock_search','dtrms_diagnostics','dtrms_config_read','dtrms_pub_calendar','dtrms_pub_refresh','dtrms_pub_preview','dtrms_pub_receipt','dtrms_pub_orgs','dtrms_pub_channels','dtrms_pub_slots','dtrms_media_read','dtrms_av_info','dtrms_av_read'].includes(action),privateTransfer=['dtrms_media_store','dtrms_av_begin','dtrms_av_put','dtrms_av_finish'].includes(action);const deadline=action==='dtrms_artwork'?100000:geminiLong?35000:privateTransfer?45000:action==='dtrms_public_shop_products'?12000:safeRead?30000:18000;const controller=(safeRead||privateTransfer||['dtrms_artwork','dtrms_ai','dtrms_config_test','dtrms_save','dtrms_install_icon_save'].includes(action))?new AbortController():null;const timer=controller?setTimeout(()=>controller.abort(),deadline):null;let res,raw;try{res=await fetch(cfg.ajax,{method:'POST',credentials:'same-origin',...(['dtrms_media_store','dtrms_pub_schedule','dtrms_install_icon_save'].includes(action)?{body:mediaFormData(action,data)}:{headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action,nonce:cfg.nonce,...data})}),...(controller?{signal:controller.signal}:{})});raw=await res.text();}catch(error){if(controller?.signal.aborted){const ex=Error('The WordPress request exceeded the '+deadline/1000+'-second browser limit. It may still be processed by the server.');ex.tryNext=action==='dtrms_ai';ex.retryTransfer=privateTransfer||safeRead;throw ex;}if((privateTransfer||safeRead)&&error instanceof TypeError){const ex=Error('The connection was interrupted. Retry this private transfer or read.');ex.retryTransfer=true;throw ex;}if(action==='dtrms_ai'&&error instanceof TypeError){const ex=Error('The connection ended before a response arrived. The provider may have processed the request.');ex.tryNext=true;throw ex;}throw error;}finally{if(timer!==null)clearTimeout(timer);}let r;try{r=JSON.parse(raw);}catch{}if(raw.trim()==='-1'){if(front&&cfg.sessionUser)throw sessionError('Your WordPress session or security token has expired. Sign in again in a separate tab, then check your session here. Keep this editor open.');throw Error('WordPress rejected the security token (HTTP '+res.status+'). Reload the page and try once more.');}if(raw.trim()==='0'){if(front&&cfg.sessionUser)throw sessionError('WordPress did not recognise the request. Check your login session before retrying.');throw Error('WordPress AJAX action is unavailable (HTTP '+res.status+'). Check the installed plugin version.');}if(!r||typeof r!=='object'||typeof r.success!=='boolean'){const hint=res.status===403||res.status===406?' A firewall or security plugin may have blocked the request.':res.status>=500?' Check the hosting PHP error log or gateway timeout.':res.status===200?' PHP warnings, login HTML or a security challenge may have interrupted the response.':'';const ex=Error('WordPress returned a non-JSON response (HTTP '+res.status+').'+hint+' No response body or credentials are displayed.');ex.tryNext=action==='dtrms_ai'&&[500,502,503,504].includes(res.status);ex.retryTransfer=(privateTransfer||safeRead)&&[502,503,504].includes(res.status);throw ex;}updateProviders(r.data);if(!res.ok||!r.success){if(front&&cfg.sessionUser&&res.status===401)throw sessionError('Sign in again in a separate tab, then check your session.');const ex=Error(r.data?.message||'Request failed (HTTP '+res.status+').');ex.httpStatus=res.status;ex.retrySafe=r.data?.retrySafe===true;ex.tryNext=r.data?.tryNext===true;ex.retryTransfer=(privateTransfer||safeRead)&&[502,503,504].includes(res.status);throw ex;}return r.data;}
let saveFlight=null,pendingSave=null,saveErrorCode=0,saveConflict=false;
function save(){M.applyContactRestrictions(state.campaigns);dirty=true;clearReceiptPreviews();if(saveConflict){status();return Promise.resolve(false);}if(saveFlight){status();return saveFlight;}busy=true;err='';saveErrorCode=0;status();saveFlight=(async()=>{try{while(dirty||pendingSave){dirty=false;const latest=JSON.stringify(state);if(!pendingSave)pendingSave={raw:latest,revision:Number(state.revision||0)+1};const attempt=pendingSave;const changed=latest!==attempt.raw;const r=await request('dtrms_save',{state:attempt.raw});if(r.revision!==attempt.revision){const ex=Error('The server did not confirm the expected workspace revision. Export your work before reloading.');ex.revisionConflict=true;throw ex;}state.revision=r.revision;pendingSave=null;if(changed)dirty=true;}return true;}catch(ex){saveErrorCode=ex.httpStatus||0;saveConflict=saveErrorCode===409||ex.revisionConflict===true;if([400,413].includes(ex.httpStatus))pendingSave=null;dirty=true;err=ex.message||'The connection failed. Your work is still in this tab.';return false;}finally{busy=false;saveFlight=null;status();}})();return saveFlight;}
function change(){const pending=save();render();return pending;}
let saveContinuation=null;
async function confirmedChange(next){
 const pending=change();show('Saving your work',front?'<div class="ms-save-operation"><div class="ms-save-spinner" aria-hidden="true"></div><p role="status">Saving securely to WordPress…</p><small>Keep Studio open. Your next step appears once saving is confirmed.</small></div>':'<p>Please keep this window open while WordPress confirms your changes. I will show the next action after the save succeeds.</p>','',{lesson:false,saveProgress:true,simpleGuide:front,mobileSheet:front});const ref=modal;saveContinuation={ref,next};
 const ok=await pending;if(modal!==ref)return;if(ok){saveContinuation=null;close(true);next();}else showSaveRecovery(ref,next);
}
function showSaveRecovery(ref,next){if(modal!==ref)return;show('Your changes are not confirmed',recoveryMarkup('save',{code:saveErrorCode,conflict:saveConflict})+'<details><summary>Technical details</summary><p>'+e(err)+'</p></details><p class="ms-muted">The JSON backup contains workspace data and references, not original media files. Keep it private.</p>',(saveConflict?'':btn('Retry & continue','save-continue','primary'))+btn('Export workspace backup','export',saveConflict?'primary':'quiet')+btn('Return to workspace','save-return'),{lesson:false,saveRecovery:true});saveContinuation={ref:modal,next};}
async function retryContinuation(){const continuation=saveContinuation;if(!continuation||continuation.ref!==modal||saveRetryBlocked())return;const ok=await save();if(modal!==continuation.ref)return;if(ok){saveContinuation=null;close(true);continuation.next();}else if(saveConflict)showSaveRecovery(continuation.ref,continuation.next);else{const host=root.querySelector('.ms-dialog-body .ms-recovery-guide');if(host)host.outerHTML=recoveryMarkup('save',{code:saveErrorCode,conflict:saveConflict});status();}}
// Explicit parent destinations, not browser history: navigation never replays a form or submission.
function workspaceBack(){
 if(front&&['plan','research','content','outreach','review','artwork','opportunities'].includes(view)&&c())return ['Campaign overview','overview'];
 if(['overview','plan','research','content','outreach','review','artwork','opportunities'].includes(view))return ['Campaigns','campaigns'];
 if(view==='batch'||view==='library')return ['Content Studio','studio'];
 if(view==='setup')return ['Help & settings','settings'];
 if(front&&view==='daily')return ['Today','home'];
 if(['weekly','performance','settings','training','help','daily'].includes(view))return [front?'More':'Home',front?'more':'home'];
 return null;
}
let calendarFromDex=null;
function workspaceBackMarkup(){if(view==='publishing'&&calendarFromDex)return '<div class="ms-workspace-back">'+btn('← Back to weekly review','dex-calendar-back','quiet')+'</div>';const back=workspaceBack();if(!back||view==='help'&&helpReturn)return '';return '<div class="ms-workspace-back">'+btn(back[1]==='campaigns'?'← Campaign list':back[1]==='overview'?'← Campaign overview':'← Back to '+back[0],back[1]==='overview'?'step:overview':'nav:'+back[1],'quiet')+'</div>';}
const phoneScrollPositions=new Map();
function phoneScrollKey(v,id){return ['studio','batch','overview','content','plan','research','artwork','outreach','review','opportunities'].includes(v)?v+'|'+(id||''):v;}
function go(v){
 const leavingDexCalendar=renderedView==='publishing'&&calendarFromDex&&v!=='publishing';
 if(front&&renderedView&&!leavingDexCalendar){
  phoneScrollPositions.set(phoneScrollKey(renderedView,renderedCampaign),window.scrollY);
  if(phoneScrollPositions.size>80)phoneScrollPositions.delete(phoneScrollPositions.keys().next().value);
 }
 if(leavingDexCalendar){
  ({calendarCampaignFilter,calendarFilter,phoneCalendarFilter,phoneCalendarRange,calendarWeek}=calendarFromDex);
  calendarFromDex=null;
 }
 view=v;render();
 if(front&&renderedView===v)root.querySelector('.ms-shell')?.classList.add('ms-page-enter');
 root.querySelector('#ms-main-title')?.focus({preventScroll:front});
 if(front)window.scrollTo(0,view==='publishing'&&calendarFromDex?0:phoneScrollPositions.get(phoneScrollKey(view,renderedCampaign))||0);
}
function show(title,body,footer='',extra={}){stopMarketingVoice();disposePhonePreview(modal);modal?.websiteController?.abort();if(!modal)returnFocus=document.activeElement;modal={title,body,footer,...extra};drawModal();if(front)root.querySelector('#ms-modal .ms-dialog')?.classList.add('ms-dialog-enter');}
function lessonMarkup(kind,compact=false){
 const l=M.marketingLesson(kind,view==='training'?null:c()||{businessType:workspaceBusiness().label});if(!l)return '';
 return `<section class="ms-teaching" aria-label="Why and how this works"><h3>Why are we doing this?</h3><p>${e(l.purpose)} ${e(l.why)}</p>${compact?`<details><summary>How I will help and what happens next</summary>`:''}<div class="ms-teaching-roles"><div><strong>What I'll do for you</strong><p>${e(l.assistant)}</p></div><div><strong>What you need to do</strong><p>${e(l.you)}</p></div></div><h4>How we get there</h4><ol>${l.steps.map(s=>'<li>'+e(s)+'</li>').join('')}</ol><p><strong>When this is finished:</strong> ${e(l.done)}</p><details><summary>Show me a simple example</summary><p>${e(l.example)}</p></details>${compact?'</details>':''}</section>`;
}
function modalLesson(m){
 if(m.lesson===false)return '';
 if(m.lesson)return m.lesson;
 const t=m.title||'';
 if(m.researchPicker||m.research)return 'discovery';
 if(m.leadQueue)return t==='Research review summary'?'research-summary':'shortlist';
 if(m.campaignId||t==='What are we promoting?'||t==='Edit campaign')return 'plan';
 if(m.action)return ({plan:'plan',research:'discovery',content:'create',outreach:'outreach',review:'results'})[m.action]||'';
 if(m.art||m.kind)return m.kind==='Creator brief'?'brief':m.kind==='Creator outreach'?'outreach':'create';
 if(t==='Review creator suitability'||t==='Add a creator or contact')return 'shortlist';
 if(t==='Prepare a personalised message')return 'outreach';
 if(t==='Record a collaboration'||t.endsWith(' — relationship'))return 'followup';
 if(t==='Create your promotional graphic')return 'create';
 if(t==='Investigating this lead'||t==='Finding better contacts for you')return 'shortlist';
 if(t==='Find real creators using free search'||t==='Find real opportunities')return 'discovery';
 return '';
}
function stagePosition(x,stage){const i=M.steps.findIndex(s=>s.id===stage);if(i<0)return '';const total=M.steps.length,finished=M.steps.filter(s=>x.done[s.id]).length;return `<div class="ms-journey"><p class="ms-eyebrow">STAGE ${i+1} OF ${total} · ${finished} STAGES COMPLETE</p><div class="ms-journey-track" role="progressbar" aria-label="Campaign stages complete" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${finished}">${M.steps.map((s,k)=>'<span class="'+(x.done[s.id]?'done ': '')+(k===i?'current':'')+'"></span>').join('')}</div><p>Next stage: ${e(M.steps[i+1]?.title||'Campaign complete')}</p></div>`;}


function studioQuestion(message,inform=false,offerBackup=false){
 if(root.querySelector('.ms-confirm-dialog'))return Promise.resolve(false);
 return new Promise(resolve=>{
  const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='ms-dialog ms-confirm-dialog';dialog.setAttribute('aria-labelledby','ms-confirm-title');dialog.setAttribute('aria-describedby','ms-confirm-message');
  const text=String(message),danger=/^(Remove|Discard|Restart|Leave|Delete)/i.test(text),external=/provider|Tavily|Cloudflare|AI services|sample prompt|model catalogue/i.test(text);
  dialog.innerHTML='<div class="ms-dialog-head"><span class="ms-eyebrow">YOUR MARKETING GUIDE</span></div><h2 id="ms-confirm-title">'+(inform?'Let’s check this':danger?'Confirm your decision':external?'Before I continue':'Ready to continue?')+'</h2><p id="ms-confirm-message">'+e(text)+'</p>'+(external&&!inform?'<p class="ms-muted">You stay in control of external requests. Cancel to return without starting this action.</p>':'')+(offerBackup?'<p class="ms-muted">Private backup includes text and settings, not original media.</p>':'')+'<div class="ms-dialog-foot">'+(offerBackup?'<button type="button" class="ms-btn quiet" data-confirm-backup>Download private backup</button>':'')+(inform?'':'<button type="button" class="ms-btn quiet" data-confirm-no>Cancel</button>')+'<button type="button" class="ms-btn '+(danger&&!inform?'danger':'primary')+'" data-confirm-yes>'+(inform?'Understood':/^Discard/i.test(text)?'Discard changes':danger?'Confirm':'Continue')+'</button></div>';
  let answer=false;dialog.addEventListener('click',ev=>{if(ev.target.closest('[data-confirm-yes]')){answer=true;dialog.close();}else if(ev.target.closest('[data-confirm-no]'))dialog.close();else if(ev.target.closest('[data-confirm-backup]'))exportData();});
  dialog.addEventListener('cancel',ev=>{ev.preventDefault();dialog.close();});
  dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus();resolve(answer);},{once:true});
  root.append(dialog);dialog.showModal();(dialog.querySelector('[data-confirm-no]')||dialog.querySelector('[data-confirm-yes]')).focus();
 });
}
function aiProgressPopup(title,message,onCancel=null,compact=false){
 const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='ms-confirm-dialog ms-ai-operation'+(compact?' ms-ai-compact':'');dialog.setAttribute('aria-labelledby','ms-ai-operation-title');dialog.setAttribute('aria-describedby','ms-ai-operation-status');
 dialog.innerHTML=(compact?'':'<div class="ms-dialog-head"><span class="ms-eyebrow">YOUR MARKETING GUIDE</span></div>')+'<div class="ms-ai-operation-spinner" aria-hidden="true"></div><h2 id="ms-ai-operation-title">'+e(title)+'</h2><p id="ms-ai-operation-status" role="status" aria-live="polite">'+e(message)+'</p><p data-ai-result hidden></p><div class="ms-dialog-foot"><button type="button" class="ms-btn primary" data-ai-done hidden>Review my changes</button></div>';
 const status=dialog.querySelector('#ms-ai-operation-status'),done=dialog.querySelector('[data-ai-done]');let finished=false,focusTarget=null,decision=false,resolveDecision=null;let cancel=null,meter=null;if(onCancel){meter=document.createElement('progress');meter.max=1;meter.value=0;meter.setAttribute('aria-label','Video rendering progress');dialog.insertBefore(meter,dialog.querySelector('[data-ai-result]'));cancel=document.createElement('button');cancel.type='button';cancel.className='ms-btn quiet';cancel.textContent='Cancel creation';dialog.querySelector('.ms-dialog-foot').append(cancel);cancel.addEventListener('click',()=>{cancel.disabled=true;status.textContent='Cancelling…';onCancel();});}
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();if(finished)dialog.close();});
 done.addEventListener('click',()=>{decision=true;dialog.close();});
 dialog.addEventListener('close',()=>{dialog.remove();resolveDecision?.(decision);updateWizardGuide();if(focusTarget?.isConnected&&!focusTarget.closest('[hidden]')){focusTarget.focus();focusTarget.scrollIntoView({block:'nearest'});}else if(previous?.isConnected)previous.focus();},{once:true});
 root.append(dialog);dialog.showModal();
 return {status,update(v){if(meter)meter.value=v;},choose(heading,message,preview){return new Promise(resolve=>{if(!dialog.isConnected){resolve(false);return;}resolveDecision=resolve;finished=true;dialog.querySelector('.ms-ai-operation-spinner').hidden=true;dialog.classList.add('ms-ai-success');dialog.querySelector('h2').textContent=heading;status.textContent=message;const result=dialog.querySelector('[data-ai-result]');result.textContent=preview;result.hidden=false;done.textContent='Use suggestion';done.hidden=false;const keep=document.createElement('button');keep.type='button';keep.className='ms-btn quiet';keep.textContent='Keep my wording';keep.addEventListener('click',()=>dialog.close());done.before(keep);keep.focus();});},finish(ok,heading,message,preview='',target=null){if(!dialog.isConnected)return;finished=true;focusTarget=target;if(cancel)cancel.hidden=true;if(meter)meter.hidden=true;dialog.querySelector('.ms-ai-operation-spinner').hidden=true;dialog.classList.add(ok?'ms-ai-success':'ms-ai-failure');dialog.querySelector('h2').textContent=heading;status.textContent=message;const result=dialog.querySelector('[data-ai-result]');result.textContent=preview;result.hidden=!preview;done.textContent=ok?'Review my changes':'Return to editor';done.hidden=false;done.focus();},dispose(){if(dialog.open)dialog.close();else dialog.remove();}};
}
const studioConfirm=message=>studioQuestion(message);
const studioAlert=message=>{void studioQuestion(message,true);};

function drawModal(){const el=root.querySelector('#ms-modal');if(!el)return;closeWebsiteQuickLook();disposePhonePreview(modal);el.classList.toggle('ms-mobile-sheet-overlay',!!(front&&modal?.mobileSheet));if(!modal){el.innerHTML='';el.hidden=true;root.querySelector('.ms-shell')?.removeAttribute('inert');return;}el.hidden=false;root.querySelector('.ms-shell')?.setAttribute('inert','');el.innerHTML=`<div class="ms-dialog ${modal.simpleGuide?'ms-dialog-simple':''}${modal.phonePreview||modal.previewGallery?' ms-mobile-preview-dialog':''}${front&&modal.mobileSheet?' ms-mobile-sheet':''}${modal.saveProgress?' ms-saving-dialog':''}${modal.simpleVideo?' ms-simple-video-dialog':''}${modal.launchStep?' ms-launch-dialog':''}" role="dialog" aria-modal="true" aria-labelledby="ms-dialog-title">${front&&modal.mobileSheet?'<div class="ms-sheet-handle" aria-hidden="true"></div>':''}<div class="ms-dialog-head">${modal.simpleGuide?'<h2 id="ms-dialog-title" tabindex="-1">'+e(modal.title)+'</h2>':'<span class="ms-eyebrow">YOUR MARKETING GUIDE</span>'}<div class="ms-dialog-head-actions">${!modal.saveProgress&&!modal.saveRecovery&&!modal.dexDock&&!modal.launchStep&&!modal.noStepHelp?btn('Step help','screen-help','quiet','aria-label="Step help"'):''}${btn('✕','close','quiet','aria-label="Close guide"'+(modal.saveProgress&&busy?' disabled':''))}</div></div>${modal.simpleGuide?'':'<h2 id="ms-dialog-title" tabindex="-1">'+e(modal.title)+'</h2>'}${connectionMarkup()}<div class="ms-dialog-body">${modalLesson(modal)?front?'<details class="ms-phone-lesson"><summary>Help with this step</summary>'+lessonMarkup(modalLesson(modal),true)+'</details>':lessonMarkup(modalLesson(modal),true):''}${modal.body}</div><div id="ms-dialog-save" class="ms-dialog-save" hidden><p data-save-message role="status" aria-live="polite"></p><p class="ms-save-help">Keep this tab open until your changes are confirmed.</p>${btn('Retry save','retry','quiet')}${btn('Export backup','export','quiet')}</div><div class="ms-dialog-foot">${modal.footer}</div></div>`;status();if(modal.shareReserved)phoneShareControls(modal);el.querySelector('h2').focus({preventScroll:front});}
async function close(force=false){stopMarketingVoice();if((modal?.crossBusy||modal?.quickBusy)&&!force){studioAlert('Finish saving your selected posts first.');return false;}if(modal?.nativeShareAttempt&&!force)recoverNativeShare(modal);if(modal?.shareBusy&&!force){studioAlert('Finish or cancel the phone share sheet first.');return false;}if(modal?.saveProgress&&!force&&busy)return false;if(modal?.saveRecovery&&!force){saveContinuation=null;}if(modal?.music?.controller&&!force){studioAlert('Cancel video creation or finish the render before leaving.');return false;}if(publishingBusy&&!force){studioAlert('Publishing is being checked. Keep this window open until the result is known.');return false;}if((modal?.footagePreparing||modal?.videoImporting||modal?.igLoading||modal?.musicRestoring)&&!force){studioAlert('Finish opening your media before closing this window.');return false;}if(mediaSaving&&!force){studioAlert('Artwork is being saved. Finish saving before closing this window.');return false;}if(!force&&(root.querySelector('.ms-dialog form[data-edited]')||adviceEdited())&&!await studioQuestion('Discard unsaved changes in this window?',false,!!unsavedRecovery()))return false;const wasArt=modal?.art;modal?.websiteController?.abort();if(modal?.publishing){if(publishingSession?.videoUrl)URL.revokeObjectURL(publishingSession.videoUrl);publishingSession=null;}reusePreviewDispose(modal);disposePhonePreview(modal);musicDispose(modal);modal=null;if(wasArt){artSession=null;render();}else drawModal();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:front});else root.querySelector(returnFocus?.matches('.ms-dex-tab')?'.ms-dex-tab':'#ms-main-title')?.focus({preventScroll:front});returnFocus=null;queueDeferredCalendar();return true;}
let guidedCampaign=null;
function guidedHere(stage){return !!guidedCampaign&&guidedCampaign.campaignId===c()?.id&&guidedCampaign.stage===stage;}
function guide(s){const x=c();if(!s||!x)return;const a=M.guidedNext(x,s.id),action=M.guideAction(x,a),list=M.taskList(x,s.id),done=list.filter(t=>t.done).length,canConfirm=a.taskId&&!(s.id==='research'&&x.contacts.length),lesson=lessonMarkup(a.kind),ownChannels=M.isBusinessCampaign(x)&&s.id==='research'&&a.kind!=='finish',preferOwn=ownChannels&&!x.contacts.length;show(s.title,`<div class="ms-guide-simple">${stagePosition(x,s.id)}<div class="ms-guide-focus"><span class="ms-eyebrow">YOUR NEXT ACTION · ${done} OF ${list.length} COMPLETE</span><h3>${e(a.title)}</h3><p>${e(action.detail)}</p>${a.date?'<small>Suggested date: '+e(date(a.date))+'</small>':''}</div><div class="ms-guide-primary">${preferOwn?btn('Use my own website and social channels','recovery-content','primary')+btn(action.label,'guided-do:'+s.id,'quiet'):btn(action.label,'guided-do:'+s.id,'primary')+(ownChannels?btn('Use my own website and social channels','recovery-content','quiet'):'')}</div>${canConfirm?'<div class="ms-guide-secondary">'+btn('I’ve already done this','guided-confirm:'+s.id,'text-link')+'</div>':''}<details class="ms-guide-details"><summary>Need help with this step?</summary>${lesson||'<p>'+e(a.detail)+'</p>'}<p>Only mark an action complete after actually doing or reviewing it.</p>${btn('Open the full workspace','step:'+s.id,'text-link')}${btn('Ask the assistant for more help','assist:'+s.id,'text-link')}</details></div>`,'',{lesson:false,simpleGuide:true});}

function focusGuided(selector){const el=root.querySelector(selector);if(el){for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;el.scrollIntoView({block:'center'});el.focus();el.closest('.ms-panel,.ms-task')?.classList.add('ms-daily-highlight');}}
async function guidedDo(stage){const x=c();if(!x||!M.steps.some(s=>s.id===stage))return;const a=M.guidedNext(x,stage);if(!await close())return;guidedCampaign={campaignId:x.id,stage};go(stage);
 switch(a.kind){
 case 'plan':formCampaign(x);break;
 case 'discovery':researchForm();break;
 case 'shortlist':case 'research-summary':if(x.contacts.length)startLeadReview();else show('Review the people you found','<p>Add a reviewed contact or confirm that no suitable leads were found.</p>',btn('Add a reviewed contact','contact:new','primary')+btn('Return to next action','guide:research'));break;
 case 'create':{const pending=M.pendingPackage(x),rows=M.promotionalPackage(x),manual=x.drafts.find(d=>M.promotionProfile(d.kind)&&!d.packageDate&&!d.approved);if(pending.length)packageNext();else if(manual)instagramForm(manual,manual.kind,true);else if(M.promotionReviewReady(x))guidedConfirm('content');else if(rows.some(r=>!r.existingId))packageReview(true);else if(rows.length){const incomplete=rows.map(r=>x.drafts.find(d=>d.id===r.existingId)).find(d=>d&&(!d.approved||(['TikTok video','Short video idea'].includes(d.kind)&&!(d.videoId&&d.videoApproved&&String(d.videoCaption||'').trim()))));if(incomplete)instagramForm(incomplete,incomplete.kind,true);else packageReview(true);}else packageReview(true);break;}
 case 'brief':{const existing=M.stageDraft(x,'Creator brief');draftForm('Creator brief',existing||undefined);break;}
 case 'outreach':case 'followup':{const p=x.contacts.find(p=>p.id===a.taskId?.slice(7)&&a.taskId?.startsWith('follow-'))||M.shortlist(x.contacts)[0];if(p)relationship(p);else{const lead=x.contacts.find(p=>p.reviewDecision==='potential');if(lead)show('Verify a potential contact before outreach','<p>The assistant identified '+e(lead.name)+' as a possible contact. Confirm the actual source and permission before preparing any message.</p>',btn('Verify this contact','lead-verify-potential:'+lead.id,'primary')+btn('No creator outreach required','guided-skip-outreach:'+a.taskId));else show('Promote without creator outreach','<p>You have no verified contact ready to approach. You can still promote on your own channels. You do not need to send a message just to complete a campaign.</p><p>Return to research to find suitable people, or confirm that no creator outreach is required for this action.</p>',btn('Review research','guide:research','primary')+btn('No creator outreach required','guided-skip-outreach:'+a.taskId)+btn('Return to guide','guide:outreach'),{lesson:false});}break;}
 case 'launch':case 'engagement':go('publishing');calendarLoad();break;
 case 'results':focusGuided('#ms-results-form input');break;
 case 'opportunity':go('opportunities');break;
 case 'finish':finishStage(stage);break;
 }}
async function guidedConfirm(stage){const x=c(),a=x&&M.guidedNext(x,stage);if(!a?.taskId)return;if(!await studioConfirm('Confirm that you have actually completed or reviewed this action: '+a.title+'?'))return;if(!await close(true))return;guidedCampaign={campaignId:x.id,stage};x.checked[a.taskId]=true;change();go(stage);guide(M.steps.find(s=>s.id===stage));}
function finishStage(stage){const x=c();if(!x||!M.steps.some(s=>s.id===stage)||!M.taskList(x,stage).every(t=>t.done))return;close(true);x.done[stage]=true;guidedCampaign=null;change();const n=M.next(x);if(n){go(n.id);guide(n);}else show('Campaign complete','<p>All five steps are complete. Your results and campaign history remain available.</p>',btn('Back to campaign','step:overview','primary'));}
function guidedFreeSearch(){show('Find real creators using free search','<p>Open a relevant search in a new tab. Review original sources and then return here to add suitable contacts. No AI credits are used.</p><div class="ms-links">'+M.searches(c()).map(s=>'<a target="_blank" rel="noopener noreferrer" href="'+e(s.url)+'">'+e(s.name)+' ↗</a>').join('')+'</div>',btn('Add a reviewed contact','contact:new','primary')+btn('Return to next action','guide:research'));}
const choicePresets={
 type:M.types,
 genre:['DJ mixing','Music education','DJ production','Music business','Record label promotion','Radio and broadcasting','Drum & bass / jungle','Drum & bass','Jungle','Liquid drum & bass','Neurofunk','Jump-up','Breakbeat','UK garage','Dubstep','House','Techno','Hardcore','Bass music','DJ skills','Music production','Artist development','Music merchandise'],
 audience:['Beginner DJs','Students learning music production','People interested in mentoring','Music course learners','UK underground drum & bass and jungle fans','UK underground DnB fans','International drum & bass listeners','Jungle and breakbeat fans','DJs and selectors','Electronic music producers','Radio and mix show listeners','Independent record collectors','Festival and club audiences','Beginner music producers','Experienced producers','Aspiring DJs','Existing label followers','Merchandise customers'],
 goal:['Awareness','Increase course enrolments','Increase music streams','Sell merchandise','Generate mentoring enquiries','Increase ticket sales','Grow the mailing list','Increase website visits','100 release link clicks','250 release link clicks','1,000 impressions','5,000 impressions','50 new followers','20 pre-saves','10 sales','10 merchandise orders','5 course enquiries','5 mentoring enquiries','Increase radio show listeners','Build a shortlist of 10 relevant creators'],
 budget:['0','25','50','75','100','150','250','500'],
 platform:['TikTok','Instagram','YouTube','Radio','Playlist','Press','Facebook','SoundCloud','Mixcloud','Bandcamp','Spotify','Discord','Other'],
 deliverables:['One short promotional video','One 20-second short video featuring a cleared music clip','One Instagram Reel','One TikTok video','One Instagram feed post','One Instagram Story','One YouTube Short','One radio show feature','One DJ mix feature','One written review','A creator-approved package of multiple posts'],
 action:['Prepare a short release teaser','Create promotional artwork','Prepare a creator shortlist','Review relevant radio shows','Draft personalised outreach','Prepare a creator brief','Check music and image permissions','Schedule approved launch content manually','Review campaign results'],
 cta:['Listen now','Pre-save now','Out now','Listen to the show','Shop now','Find out more','Book a session','Explore the course','Follow for updates'],
 brief:['Psychedelic neon fluid motion, no lettering','Flowing water with luminous reflections, no lettering','Liquid chrome and iridescent colours, no lettering','Bold colourful abstract shapes, no lettering','Abstract underground drum & bass atmosphere, no lettering','Dark industrial textures with red lighting, no lettering','Futuristic neon soundwaves, no lettering','Minimal geometric shapes, no lettering','Atmospheric jungle foliage and mist, no lettering'],
 learning:['Try two different teasers and compare measured link clicks before investing more.','Test a clearer call to action and compare outbound link clicks.','Compare posting times using the same format and reporting period.','Test one new creator partnership with a fixed budget.','Improve tracking links and use consistent reporting periods.'],
 source:['Instagram Insights','TikTok Analytics','YouTube Studio','Facebook Insights','Website analytics','WooCommerce reports','Mixcloud statistics','Spotify for Artists','Bandcamp statistics','Creator-provided report','Manual campaign records'],
 label:['Instagram','TikTok','YouTube','Facebook','Mixcloud','SoundCloud','Spotify','Bandcamp','Website','Radio promotion','Short video','Feed post','Story','Email newsletter'],
 promotionLabel:['Course launch','Release day','Pre-release teaser','Weekly promotion','New merchandise','Radio show promotion','Mentoring promotion','Follow-up promotion','Event announcement'],
 sceneBrief:['Flowing neon water and reflections, no lettering','Psychedelic liquid chrome, no lettering','Cinematic dark industrial space, no lettering','Colourful abstract particles and light trails, no lettering','Atmospheric jungle and moving mist, no lettering'],
 format:['Square post','Portrait feed','Story / short video cover','Landscape promotion','Release cover'],
 fee:['0','25','50','75','100','150','250'],
 target:['10','25','50','100','250','500','1000','5000']
};
const reusableChoices=['type','genre','audience','goal','platform','deliverables','action','cta','brief','learning','source','label','promotionLabel','sceneBrief'];
let choiceProfileOverride=null,choiceCampaignOverride=undefined;
function withChoiceProfile(profile,operation,campaign=null){
 const prev=choiceProfileOverride,old=choiceCampaignOverride;choiceProfileOverride=profile;choiceCampaignOverride=campaign;
 try{return operation();}finally{choiceProfileOverride=prev;choiceCampaignOverride=old;}
}
function currentChoiceProfile(){
 if(choiceProfileOverride)return choiceProfileOverride;
 if(modal?.campaignId){const x=state.campaigns.find(x=>x.id===modal.campaignId);if(x)return M.campaignBusinessProfile(x);}
 if(modal?.choiceProfile)return modal.choiceProfile;
 if(c()&&['overview','plan','research','content','outreach','review','artwork','opportunities','batch'].includes(view))return M.campaignBusinessProfile(c());
 return workspaceBusiness();
}
function currentChoiceScope(){
 if(choiceCampaignOverride!==undefined)return M.businessChoiceScope(state,choiceCampaignOverride);
 if(modal?.campaignId)return M.businessChoiceScope(state,state.campaigns.find(x=>x.id===modal.campaignId)||null);
 if(modal?.choiceProfile)return M.businessChoiceScope(state,null);
 return M.businessChoiceScope(state,c()&&['overview','plan','research','content','outreach','review','artwork','opportunities','batch'].includes(view)?c():null);
}
function choiceValues(key,practice=false,extra=[],scope=currentChoiceScope()){
 const saved=practice?[]:M.savedChoiceLibrary(state,scope)[key]||[];
 const profile=practice?T.practiceProfile(trainingState()):currentChoiceProfile();
 // Existing pre-wizard music campaigns and the original music training use the
 // historical DTR choices. A selected independent studio has its own vocabulary.
 const legacyMusic=profile.id==='music'&&(practice||!state.businessProfile&&!c()?.businessType);
 const tailored=legacyMusic?null:M.businessChoiceValues(profile,key);
 return [...new Set([...(tailored||choicePresets[key]||[]),...extra,...saved])];
}
function storeBusinessChoice(scope,key,value){
 const next=M.withBusinessChoice(state,scope,key,value);
 if(!next.added)return false;
 if(scope){const rows=M.saveBusinessChoiceLibrary(state,scope,next.library);if(!rows.some(row=>row.key===scope)){studioAlert('Saved business choice storage is full. You can still use this answer in this campaign.');return false;}state.businessChoiceLibraries=rows;}
 else state.choiceLibrary=next.library;
 return true;
}
function multiValues(value){return [...new Set(String(value??'').split('; ').map(v=>v.trim()).filter(Boolean))];}
function multiField(label,key,value='',practice=false){
 const selected=multiValues(value),values=[...new Set([...choiceValues(key,practice),...selected])];
 return `<fieldset class="ms-multi" data-multi-key="${e(key)}" data-choice-scope="${e(currentChoiceScope())}" data-practice="${practice?'yes':'no'}"><legend>${e(label)}</legend><p class="ms-muted">Choose all that apply. Select up to eight focused options, or add your own.</p><input type="hidden" name="${e(key)}" value="${e(value??'')}"><p data-multi-summary role="status">${selected.length?e(selected.length+' selected: '+selected.join(' · ')):'No answers selected yet.'}</p><details class="ms-multi-options"><summary>Choose or change answers</summary><div data-multi-list class="ms-multi-list">${values.map(v=>`<label class="ms-multi-option"><input type="checkbox" data-multi-value value="${e(v)}" ${selected.includes(v)?'checked':''}><span>${e(v)}</span></label>`).join('')}</div></details><div class="ms-multi-add"><label class="ms-field"><span>Add your own answer</span><input type="text" data-multi-custom maxlength="150" placeholder="Enter another ${key==='genre'?(M.isMusicBusiness(currentChoiceProfile())?'genre':'business topic'):'audience'}"></label>${practice?'':'<label class="ms-task"><input type="checkbox" data-multi-remember> Remember for future campaigns</label>'}${btn('Add answer','multi-add:'+key)}<p data-multi-error role="alert"></p></div></fieldset>`;
}
function multiBoxes(box){return [...box.querySelectorAll('[data-multi-value]')];}
function multiSummary(box){const el=box.querySelector('input[type=hidden]'),values=multiValues(el.value);box.querySelector('[data-multi-summary]').textContent=values.length?values.length+' selected: '+values.join(' · '):'No answers selected yet.';}
function multiEnsureOption(box,value){let el=multiBoxes(box).find(n=>n.value===value);if(el)return el;const label=document.createElement('label');label.className='ms-multi-option';el=document.createElement('input');el.type='checkbox';el.dataset.multiValue='';el.value=value;const span=document.createElement('span');span.textContent=value;label.append(el,span);box.querySelector('[data-multi-list]').append(label);return el;}
function multiSync(el){const box=el?.closest('.ms-multi');if(!box)return;const values=multiValues(el.value);for(const v of values)multiEnsureOption(box,v);for(const n of multiBoxes(box))n.checked=values.includes(n.value);multiSummary(box);}
function multiCommit(box){const values=multiBoxes(box).filter(n=>n.checked).map(n=>n.value),joined=values.join('; '),limit=box.dataset.multiKey==='genre'?400:600,err=box.querySelector('[data-multi-error]'),el=box.querySelector('input[type=hidden]');if(values.length>8||joined.length>limit){err.textContent='Choose up to eight answers and keep the combined description within '+limit+' characters.';multiSync(el);return false;}err.textContent='';el.value=joined;multiSummary(box);box.closest('form').dataset.edited='1';el.dispatchEvent(new Event('input',{bubbles:true}));return true;}
async function multiAdd(key,b){const box=b.closest('.ms-multi');if(!box||box.dataset.multiKey!==key)return;const input=box.querySelector('[data-multi-custom]'),err=box.querySelector('[data-multi-error]'),value=input.value.trim();if(!value||value.length>150||value.includes(';')){err.textContent='Enter one answer of up to 150 characters, without semicolons.';input.focus();return;}const existing=multiBoxes(box).find(n=>n.value.toLowerCase()===value.toLowerCase()),option=existing||multiEnsureOption(box,value);option.checked=true;if(!multiCommit(box))return;if(box.dataset.practice!=='yes'&&box.querySelector('[data-multi-remember]')?.checked){const scope=box.dataset.choiceScope||'',saved=M.savedChoiceLibrary(state,scope)[key]||[];if(!choiceValues(key,false,[],scope).some(v=>v.toLowerCase()===value.toLowerCase())){if(saved.length>=20){err.textContent='Added to this campaign; the reusable choice limit has been reached.';}else if(await studioConfirm('Remember this non-sensitive answer for future campaigns in this business?')&&box.isConnected){if(storeBusinessChoice(scope,key,value))save();}}}input.value='';box.querySelector('details').open=true;}

function choiceField(label,key,value='',opts='',type='text',practice=false,extra=[],libraryKey=key,compact=false){
 const val=String(value??''),values=choiceValues(libraryKey,practice,extra),selected=values.includes(val)?val:val?'__custom__':'';
 const control=type==='textarea'?area('Your answer',key,val,opts):field('Your answer',key,val,type,opts);
 return `<div class="ms-choice" data-choice-key="${e(key)}" data-choice-scope="${e(currentChoiceScope())}" data-choice-library="${e(libraryKey)}" data-choice-compact="${compact?'yes':'no'}" data-practice="${practice?'yes':'no'}"><label class="ms-field"><span>${e(label)}</span><select data-choice-picker aria-label="${e(label)}"><option value="" ${!selected?'selected':''}>Choose a suggested answer…</option>${values.map(v=>`<option value="${e(v)}" ${selected===v?'selected':''}>${e(key==='budget'||key==='fee'?'£'+v:v)}</option>`).join('')}<option value="__custom__" ${selected==='__custom__'?'selected':''}>Add your own / other answer</option></select></label><div data-choice-custom ${(selected&&selected!=='__custom__'||compact&&!selected)?'hidden':''}>${control}${!practice&&reusableChoices.includes(libraryKey)?btn('Remember this answer for next time','choice-remember:'+key,'quiet'):''}<small class="ms-muted">Enter your own answer if none of the suggestions fit.</small></div></div>`;
}
function syncChoice(el){if(el?.closest('.ms-multi')){multiSync(el);return;}const box=el?.closest('.ms-choice');if(!box)return;const picker=box.querySelector('[data-choice-picker]'),custom=box.querySelector('[data-choice-custom]'),val=String(el.value??'');const standard=[...picker.options].some(o=>o.value===val&&val!==''&&val!=='__custom__');picker.value=standard?val:val?'__custom__':'';custom.hidden=standard||(!val&&box.dataset.choiceCompact==='yes');}
function assignAnswer(el,value){if(!el)return;if(el.type==='checkbox')el.checked=value==='yes';else el.value=value;syncChoice(el);}
function choiceChanged(picker){const box=picker.closest('.ms-choice'),f=picker.closest('form'),el=f?.elements[box.dataset.choiceKey];if(!el)return;const custom=box.querySelector('[data-choice-custom]');if(picker.value==='__custom__'||picker.value===''){custom.hidden=picker.value===''&&box.dataset.choiceCompact==='yes';if(picker.value==='__custom__'){if([...picker.options].some(o=>o.value===el.value&&o.value!=='__custom__'))el.value='';el.focus();}else el.value='';}else{el.value=picker.value;custom.hidden=true;}f.dataset.edited='1';el.dispatchEvent(new Event('input',{bubbles:true}));}
async function rememberChoice(key,b){
 const box=b.closest('.ms-choice'),f=box?.closest('form'),el=f?.elements[key],val=String(el?.value||'').trim(),libraryKey=box?.dataset.choiceLibrary||key,scope=box?.dataset.choiceScope||'';
 if(!box||box.dataset.practice==='yes'||!reusableChoices.includes(libraryKey)||!val||val.length>200||val==='__custom__'){studioAlert('Enter a reusable answer of up to 200 characters.');return;}
 const picker=box.querySelector('[data-choice-picker]'),existing=choiceValues(libraryKey,false,[],scope).find(v=>v.toLowerCase()===val.toLowerCase());
 const selectValue=value=>{let opt=[...picker.options].find(o=>o.value===value);if(!opt){opt=document.createElement('option');opt.value=value;opt.textContent=value;picker.insertBefore(opt,picker.lastElementChild);}el.value=value;picker.value=value;box.querySelector('[data-choice-custom]').hidden=true;el.dispatchEvent(new Event('input',{bubbles:true}));};
 if(existing){selectValue(existing);return;}
 if(!await studioConfirm('Remember this answer in the dropdown choices for this business? Do not save private contact details, passwords or other sensitive information.')||!box.isConnected)return;
 const saved=M.savedChoiceLibrary(state,scope)[libraryKey]||[];
 if(saved.length>=20){studioAlert('Custom choice limit reached for this question. You can still use this answer in the current form.');return;}
 if(storeBusinessChoice(scope,libraryKey,val)){selectValue(val);await save();}
}

const campaignHints={name:['Enter the actual release, radio show, product or service title.','Underground Frequencies EP'],type:['Choose the type that best describes what you are promoting.','Music release'],date:['Choose the date your release, show or promotion begins. Use a future date if you are planning ahead.',''],budget:['Set the total amount you are comfortable spending, including artwork, creator fees and promotional tests. Zero is fine.','100'],genre:['Choose the musical genres or topics that fit your promotion. You can select more than one.','Drum & bass / jungle'],audience:['Choose one or more specific listener or customer groups. Focus on the audiences most relevant to your promotion.','UK underground drum & bass and jungle fans'],goal:['Choose one measurable goal so you can review success later.','100 release link clicks'],link:['Paste the real release, shop or landing page URL if you have one. Leave blank until it is available.',''],notes:['Add any constraints, rights, release details or special instructions. Leave blank if none.','Avoid unlicensed clips; use the official release link.']};
function guidanceField(markup,key,help,example,scope){return `<div class="ms-guided-field" data-guided-key="${e(key)}">${markup}<div class="ms-field-guide"><p>${e(help)}</p>${example!==undefined&&example!==''?`<p class="ms-field-example"><strong>Example:</strong> ${e(example)}</p>${btn('Use this example',scope+'-field:'+key,'quiet','aria-label="Use example for '+e(key)+'"')}`:''}</div></div>`;}
function campaignHintData(key){
 const profile=currentChoiceProfile(),p=M.businessPreset(profile.id),specific=M.isMusicBusiness(profile)?null:({name:['Enter the actual service, product or promotion name.',p.types[0]],type:['Choose the promotion type.',p.types[0]],date:['Choose the date your promotion begins.',''],genre:['Choose a relevant business topic.',businessValueFor(profile,'genre')],audience:['Choose the customers you want to reach.',p.audiences[0]],goal:['Choose one measurable business goal.',p.goals[0]],link:['Paste a real public booking, product or website URL.',''],notes:['Add verified details and restrictions.','Check price, availability and artwork permissions.']})[key];return specific||campaignHints[key];
}
function campaignField(markup,key){const data=campaignHintData(key);return guidanceField(markup,key,data[0],data[1],'campaign');}
async function fillGuidedField(scope,key){const form=root.querySelector(scope==='training'?'#ms-training-form':'#ms-campaign-form');if(!form)return;const el=form.elements[key];const value=scope==='training'?T.example(trainingState())[key]:campaignHintData(key)?.[1];if(!el||value===undefined||value==='')return;if(el.type!=='checkbox'&&el.value&&el.value!==String(value)&&!await studioConfirm('Replace the current answer in this field with the example?'))return;assignAnswer(el,value);form.dataset.edited='1';const multi=el.closest('.ms-multi');const box=el.closest('.ms-choice');if(multi)multi.querySelector('summary').focus();else if(box?.querySelector('[data-choice-custom]').hidden)box.querySelector('[data-choice-picker]').focus();else el.focus();if(scope==='training')trainingPreview();}
function formCampaign(old){const profile=old?M.campaignBusinessProfile(old):workspaceBusiness();return withChoiceProfile(profile,()=>formCampaignInner(old,profile),old||null);}
function formCampaignInner(old,profile){const music=M.isMusicBusiness(profile);show(old?'Edit campaign':'What are we promoting?',`<p>Choose a suggested answer wherever possible. Select Add your own if none fits. You can remember useful custom choices for future campaigns. Replace fictional details before creating a real campaign.</p><form id="ms-campaign-form">${campaignField(field('Campaign name','name',old?.name,'text','required maxlength="120" placeholder="'+(music?'e.g. Underground Frequencies EP':'Enter the real promotion name')+'"'),'name')}${campaignField(choiceField('What are you promoting?','type',old?.type||(!state.businessProfile?'':activeBusiness().types[0]),'required maxlength="150"'),'type')}<div class="ms-fields">${campaignField(field(music?'Launch or release date':'Promotion date','date',old?.date||M.today(),'date','required'),'date')}${campaignField(choiceField('Total budget (£)','budget',old?.budget??(music?'':'0'),'required min="0" max="1000000" step="0.01"','number'),'budget')}</div>${campaignField(multiField(music?'Genre or topic':'Business topic','genre',old?old.genre:businessValueFor(profile,'genre')),'genre')}${campaignField(multiField('Who is it for?','audience',old?old.audience:businessValueFor(profile,'audience')),'audience')}${campaignField(choiceField('Main goal','goal',old?old.goal:businessValueFor(profile,'goal'),'required maxlength="200"'),'goal')}<p class="ms-muted">Choose one goal: awareness (views), interest (link clicks), or action (sales/enquiries).</p>${campaignField(field(music?'Release or website link (optional)':'Website or booking link (optional)','link',(old?old.link:state.defaultPromotionUrl||''),'url','maxlength="1000"'),'link')}${campaignField(area('Anything else? (optional)','notes',old?.notes,'maxlength="3000"'),'notes')}${old?'':identityFields()}<div class="ms-form-actions">${btn('Fill example','example')}${submit(old?'Save changes':'Create my campaign')}</div></form>`,'',{campaignId:old?.id,choiceProfile:profile});}
function tasks(x,step){return panel(step?'Your checklist':'Campaign calendar',`<p class="ms-muted">Dates follow your launch date.</p>${M.taskList(x,step).map(t=>`<label class="ms-task ${t.done?'done':''}"><input type="checkbox" data-task="${e(t.id)}" ${t.done?'checked':''}><span>${e(t.text)}${t.done&&x.skippedActions?.[t.id]?'<small>Not required — '+e(x.skippedActions[t.id])+'</small>':''}</span><small>${e(date(t.date))}</small></label>`).join('')}`);}
function stepEnd(x,s){const ready=M.taskList(x,s).every(t=>t.done);return `<div class="ms-nextbar"><div><strong>${x.done[s]?'Step completed':ready?'Ready for the next step?':'Finish the checklist first'}</strong><small>Mark completed tasks only.</small></div>${x.done[s]?btn('Reopen step','reopen:'+s):btn('Finish & continue','finish:'+s,'primary',ready?'':'disabled')}</div>`;}
let campaignQuery='',campaignFilter='all',campaignPicker='';
function campaignPromotion(x){
 const choices=M.batchGroups(x).slice().reverse().map(g=>({g,journey:M.batchJourney(x,g,calendarRecords,calendarLoaded,calendarLimited)}));
 const selected=choices.find(v=>v.journey.action==='check-post')||choices.find(v=>v.journey.action!=='done');
 if(!selected)return null;
 const {g,journey}=selected;
 const label=journey.action==='check-records'?'Check publishing status':journey.action==='check-post'?'Check previous publishing attempt':journey.action==='review'?'Review '+journey.next.d.kind:journey.action==='publish'?'Prepare to publish '+journey.ready[0].d.kind:'Resume promotion';
 return {g,journey,label,known:journey.known};
}
function campaignNextAction(x){
 const posts=M.studioPosts(x),known=calendarLoaded&&!calendarLimited,rows=M.publishingRows([x],calendarRecords.filter(r=>r.campaign===x.id));
 if(!known&&(posts.length||rows.length))return {title:'Check publishing records',detail:'Check saved publishing records before continuing.',label:'Check publishing records',action:'calendar-load',disabled:calendarBusy};
 const priority=M.phoneStudioPriority(x,calendarRecords,calendarLoaded,calendarLimited);
 if(priority&&(M.publishingReceiptNeedsCheck(priority)||['manualCheck','manualPlanned'].includes(priority.status)))return {title:priority.status==='manualCheck'?'Check your earlier phone post':priority.status==='manualPlanned'?'Manual publishing reminder due':'Check publishing status',detail:priority.kind+' · Check the existing record before publishing again.',label:'Open campaign calendar',action:'campaign-calendar:'+x.id};
 const p=campaignPromotion(x);
 if(p)return {title:p.label,detail:p.g.label,summary:p.known?p.journey.pending.length+' to review · '+p.journey.ready.length+' ready · '+p.journey.planned+' planned':'Check saved publishing records before continuing.',label:'Resume this promotion',action:'flow-open:'+x.id+'|'+p.g.id};
 if(known){
  const statuses=M.phonePostStatuses(x,calendarRecords,calendarLoaded,calendarLimited),entries=posts.filter(d=>!d.batchId).map(d=>({d,...statuses.get(d.id)})),ready=entries.find(v=>v.ready),review=entries.find(v=>v.review);
  if(ready)return {title:'Your '+ready.d.kind.toLowerCase()+' is ready',detail:'Preview your approved content before publishing.',label:'Preview & publish',action:'phone-preview:'+ready.d.id};
  if(review)return {title:'Review your '+review.d.kind.toLowerCase(),detail:M.savedDraftStep(review.d)?'Continue at '+M.savedDraftStep(review.d).toLowerCase()+'.':'Finish reviewing your saved draft.',label:'Resume my draft',action:'resume-saved-draft:'+x.id+'|'+review.d.id};
 }
 const n=M.next(x);
 return {title:n?n.title:'Campaign complete',detail:n?n.desc:'Review results or create another promotion.',label:n?'Take me through it':'View results',action:n?'guide:'+n.id:'step:review'};
}
function campaignTone(type){return type==='Music release'?'release':type==='Education course'?'course':/event|live|show/i.test(type)?'event':'general';}
function businessCampaignGroups(){return M.businessCampaignGroups(state,state.campaigns.slice().reverse());}
function campaignBusinessLabel(x){return (x.identity?.name||(!x.businessType?'Earlier saved campaign':M.campaignBusinessProfile(x).label))+' · '+M.campaignBusinessProfile(x).label;}
function campaignBusinessBadge(x){if(!state.businessProfile)return '';const older=!M.currentBusinessCampaign(state,x);return '<span class="ms-campaign-business-badge" data-other="'+older+'">'+e(older?'Other business · '+campaignBusinessLabel(x):campaignBusinessLabel(x))+'</span>';}
function olderCampaignNotice(x){return state.businessProfile&&!M.currentBusinessCampaign(state,x)?'<p class="ms-note ms-other-business">Earlier business: <strong>'+e(campaignBusinessLabel(x))+'</strong>. '+(x.identity?.name?'Its saved branding and drafts are unchanged.':'No saved brand was recorded for this campaign. Check its branding before creating new posts.')+' Check the intended account before publishing.</p>':'';}
function businessCampaignOptions(selected,prefix=''){
 const {active,older}=businessCampaignGroups(),option=x=>'<option value="'+e(prefix+x.id)+'" '+(selected===prefix+x.id?'selected':'')+'>'+e(x.name)+(state.businessProfile?' · '+e(x.identity?.name||M.campaignBusinessProfile(x).label):'')+'</option>';
 return state.businessProfile&&older.length?(active.length?'<optgroup label="Current business">'+active.map(option).join('')+'</optgroup>':'')+'<optgroup label="Other saved businesses">'+older.map(option).join('')+'</optgroup>':active.concat(older).map(option).join('');
}
function campaignCards(){
 const q=campaignPicker==='custom'?campaignQuery.trim().toLowerCase():'',groups=businessCampaignGroups(),base=state.businessProfile&&campaignPicker===''?groups.active:groups.active.concat(groups.older),items=base.filter(x=>(campaignPicker.startsWith('id:')?campaignPicker==='id:'+x.id:(!q||[x.name,x.type,x.genre,x.identity?.name,x.businessType].some(v=>String(v||'').toLowerCase().includes(q))))&&(campaignFilter==='all'||(campaignFilter==='complete'?!M.next(x):!!M.next(x))));
 return {count:items.length,html:items.map(x=>{const next=campaignNextAction(x),progress=M.progress(x);return '<article class="ms-campaign-mobile-card" data-campaign-tone="'+campaignTone(x.type)+'"><div class="ms-campaign-card-heading"><span class="ms-campaign-card-icon" aria-hidden="true">'+campaignGlyph(x.type)+'</span><div><small>'+e(x.type)+' · '+e(date(x.date))+'</small><h3>'+e(x.name)+'</h3></div></div>'+campaignBusinessBadge(x)+campaignCover(x,'ms-campaign-card-cover')+'<div class="ms-campaign-card-progress"><span>Campaign stages</span><strong>'+progress+'%</strong></div><div class="ms-progress" role="progressbar" aria-label="Campaign stage progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+progress+'"><i style="width:'+progress+'%"></i></div><p class="ms-campaign-card-next">'+e(next.title)+'</p><div class="ms-campaign-card-actions">'+btn('Open','open:'+x.id,'primary')+'</div></article>';}).join('')||'<p class="ms-muted">No matching campaigns. Try another search or filter.</p>'};
}
function mobileCampaigns(){
 if(campaignPicker.startsWith('id:')&&!state.campaigns.some(x=>'id:'+x.id===campaignPicker))campaignPicker='';
 const cards=campaignCards(),custom=campaignPicker==='custom';
 const groups=businessCampaignGroups(),options=state.businessProfile?businessCampaignOptions(campaignPicker,'id:'):state.campaigns.slice().reverse().map(x=>'<option value="id:'+e(x.id)+'" '+(campaignPicker==='id:'+x.id?'selected':'')+'>'+e(x.name)+' · '+e(date(x.date))+'</option>').join('');
 const picker='<label class="ms-field"><span>Search campaigns</span><select id="ms-campaign-picker" aria-describedby="ms-campaign-picker-hint"><option value="">'+(state.businessProfile?'This business':'All campaigns')+'</option>'+(state.businessProfile&&groups.older.length?'<option value="all-businesses" '+(campaignPicker==='all-businesses'?'selected':'')+'>All businesses · '+state.campaigns.length+'</option>':'')+(options?(state.businessProfile?options:'<optgroup label="Saved campaigns">'+options+'</optgroup>'):'')+'<option value="custom" '+(custom?'selected':'')+'>Enter my own search…</option></select></label><small class="ms-muted" id="ms-campaign-picker-hint">Choose a campaign or enter your own search. '+(state.businessProfile&&groups.older.length?e(groups.older.length+' older campaign'+(groups.older.length===1?'':'s')+' remain available under Other saved businesses.'):'')+'</small><label class="ms-field ms-campaign-custom" id="ms-campaign-custom" '+(custom?'':'hidden')+'><span>Search by name, type or genre</span><input type="search" id="ms-campaign-search" maxlength="120" placeholder="'+e(M.isMusicBusiness(workspaceBusiness())?'e.g. Drum & bass':'Name, brand or topic')+'" value="'+e(campaignQuery)+'"></label>';
 return '<section class="ms-campaign-launch">'+btn('＋ New campaign','new','primary')+'</section><section class="ms-campaign-browser" aria-label="Find campaigns">'+picker+'<div class="ms-campaign-filters" aria-label="Filter campaign stages">'+[['all','All'],['active','In progress'],['complete','Stages complete']].map(([value,label])=>btn(label,'campaign-filter:'+value,'quiet','aria-pressed="'+(campaignFilter===value)+'"')).join('')+'</div><p id="ms-campaign-count" role="status">'+cards.count+' campaign'+(cards.count===1?'':'s')+'</p><div id="ms-campaign-cards">'+cards.html+'</div></section>';
}
function updateCampaignCards(){
 const host=root.querySelector('#ms-campaign-cards'),count=root.querySelector('#ms-campaign-count');if(!host||!count)return;const cards=campaignCards();if(replaceResults(host,cards.html))hydrateAgendaThumbs();const label=cards.count+' campaign'+(cards.count===1?'':'s');if(count.textContent!==label)count.textContent=label;for(const b of root.querySelectorAll('[data-action^="campaign-filter:"]'))b.setAttribute('aria-pressed',String(b.dataset.action==='campaign-filter:'+campaignFilter));
}
function phoneCampaignOverview(x){
 const action=campaignNextAction(x);
 const next='<section class="ms-hero ms-campaign-next"><div><span class="ms-eyebrow">YOUR NEXT ACTION</span><h2>'+e(action.title)+'</h2><p>'+e(action.detail)+'</p>'+(action.summary?'<p>'+e(action.summary)+'</p>':'')+btn(action.label,action.action,'white',action.disabled?'disabled':'')+'</div></section>';
 return olderCampaignNotice(x)+next+'<section class="ms-mobile-launcher" aria-label="Campaign actions"><h2>Campaign tools</h2><div class="ms-mobile-tile-grid">'+phoneTile('Create posts','Choose platforms','quick-create:'+x.id,'create','accent')+phoneTile('Saved content','Review your posts','campaign-studio:'+x.id,'content')+phoneTile('Publishing calendar','Check this campaign’s posts','campaign-calendar:'+x.id,'calendar')+phoneTile('Campaign results','Review performance','step:review','review')+(shopTrackingAvailable(x)?phoneTile('Track shop orders','Copy tracked promotion links','shop-campaign-tracking:'+x.id,'review'):'')+(M.businessMarketingFocus(x)?phoneTile('Marketing plan & budget','Start free, plan optional spend','assist:plan','campaign'):'')+(cfg.nativeShop&&M.nativeProductId(x.nativeProductId)?phoneTile('Shop product','Check stock & link','shop-review:'+x.id,'library'):'')+(M.shopDraftLinkIssues(x).length?phoneTile('Review outdated links',M.shopDraftLinkIssues(x).length+' saved posts','shop-link-issues:'+x.id,'tasks'):'')+'</div></section>'+campaignTools('Planning, research and outreach','<div class="ms-mobile-tile-grid">'+M.steps.slice(1).filter(s=>s.id!=='review').map(s=>phoneTile(s.title,x.done[s.id]?'Completed':s.desc,'step:'+s.id,s.id==='research'?'help':'content')).join('')+phoneTile('Discover opportunities','Research new ideas','step:opportunities','help')+phoneTile('Promotional artwork','Design branded graphics','step:artwork','library')+'</div>'+(M.businessMarketingFocus(x)?'':btn('Create my marketing plan','assist:plan','quiet')))+campaignTools('Campaign plan, advice & checklist',experimentPanel(x)+adviceList(x)+tasks(x));
}
function campaignList(items){return items.length?items.map(x=>`<div class="ms-campaign-row"><div><strong>${e(x.name)}</strong><small>${e(x.type)} · ${e(date(x.date))} · ${e(M.next(x)?.title||'Completed')}</small><div class="ms-progress" role="progressbar" aria-label="Campaign progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${M.progress(x)}"><i style="width:${M.progress(x)}%"></i></div></div>${btn('Open','open:'+x.id,'primary')}</div>`).join(''):'<p class="ms-muted">No campaigns yet. Start one to see your next actions here.</p>';}
const T=window.DTRMSTraining;
function trainingState(){return T.normalize(state.training,workspaceBusiness());}
function trainingField(item,v){const key=item[0];return guidanceField(trainingControl(item,v),key,T.fieldHint(key,trainingState()),T.example(trainingState())[key],'training');}
function trainingControl(item,v){const [key,title,type]=item,val=v[key]??'';if(key==='audience')return multiField(title,key,val,true);if(['goal','budget','deliverables','fee','learning'].includes(key))return choiceField(title,key,val,type==='number'?'required min="0" max="1000000000" step="0.01"':'required maxlength="2000"',type,true);if(type==='creator')return `<label class="ms-field"><span>${e(title)}</span><select name="${e(key)}" required><option value="">Choose a practice profile</option>${T.creatorsFor(trainingState()).map(p=>`<option value="${e(p.id)}" ${val===p.id?'selected':''}>${e(p.name)}</option>`).join('')}</select></label>`;if(type==='check')return select(title,key,['Not checked','Yes','No'],val||'Not checked');if(type==='theme')return select(title,key,Object.keys(window.DTRMSArt.themes),val||'Midnight blue');if(type==='format')return select(title,key,Object.keys(window.DTRMSArt.formats),val||'Square post');if(type==='toggle')return `<label class="ms-task"><input type="checkbox" name="${e(key)}" value="yes" ${val==='yes'?'checked':''}> ${e(title)}</label>`;if(type==='textarea')return area(title,key,val,'required maxlength="2000" rows="4"');return field(title,key,val,type,type==='number'?'required min="0" max="1000000000" step="0.01"':'required maxlength="2000"');}
function trainingPage(){const t=trainingState(),s=T.stepsFor(t)[t.index],v=t.answers[s.id]||{};const progress=T.progress(t);
const nav=`<div class="ms-training-progress"><div class="ms-progress" aria-label="${progress}% training complete"><i style="width:${progress}%"></i></div><strong>${progress}% complete</strong></div><details class="ms-training-outline"><summary>All exercises</summary><div class="ms-training-steps">${T.stepsFor(t).map((z,i)=>`<span class="${t.completed.includes(z.id)?'done':''} ${i===t.index&&!t.finished?'active':''}">${t.completed.includes(z.id)?'✓':i+1} · ${e(z.title)}</span>`).join('')}</div></details>`;
const header=panel(T.scenario(t)?T.practiceProfile(t).label+' — Marketing Academy':'Underground Frequencies — Marketing Academy',`<div class="ms-practice-banner"><strong>PRACTICE MODE · FICTIONAL DATA</strong><p>Practice only. No live requests, messages or payments.</p></div>${T.practiceProfile(t).id!==T.practiceProfile(T.fresh(workspaceBusiness())).id?'<p class="ms-note">This practice course keeps its original business. Restart training to practise the current business instead.</p>':''}${nav}`,'ms-guide');
if(t.finished)return header+panel('Training complete',`<p>You've completed all eight exercises. You can now start a real campaign and use the same planning principles. Your practice answers are not transferred into real campaign records.</p>${btn('Start a real campaign','training-real','primary')}${btn('Repeat training','training-reset')}${btn('Return home','nav:home')}`);
return header+panel('Step '+(t.index+1)+' of '+T.stepsFor(t).length+' — '+s.title,`<p>${e(s.desc)}</p><div class="ms-training-help"><details><summary>Exercise guidance</summary><p>${e(s.help)}</p></details>${btn('Show me what to do','training-help','quiet')}</div>${s.id==='research'?'<div class="ms-training-fixtures">'+T.creatorsFor(trainingState()).map(p=>`<div class="ms-panel"><strong>${e(p.name)}</strong><p>${e(p.detail)}</p></div>`).join('')+'</div>':''}<form id="ms-training-form"><div class="ms-training-fields">${s.fields.map(item=>trainingField(item,v)).join('')}</div>${s.id==='shortlist'?'<p class="ms-note" id="ms-training-feedback" role="status">Choose all five answers to see the practice score.</p>':''}${s.id==='artwork'?'<canvas id="ms-training-art" aria-label="Fictional practice artwork preview"></canvas>':''}${s.id==='results'?'<p id="ms-training-feedback" class="ms-note" role="status">Enter spend and clicks to see cost per click.</p>':''}<p id="ms-training-error" role="alert"></p><div class="ms-form-actions">${btn('Use example answers','training-example','quiet')}${submit(t.index===T.stepsFor(t).length-1?'Finish training':'Check & continue')}</div></form><div class="ms-links">${t.index?btn('Previous exercise','training-back','quiet'):''}${btn('Save and leave training','training-leave','quiet')}<details><summary>Training options</summary>${btn('Restart training','training-reset','danger')}</details></div>`);}
function trainingPreview(){const t=trainingState(),s=T.stepsFor(t)[t.index],f=root.querySelector('#ms-training-form');if(!f)return;const v=Object.fromEntries(new FormData(f));const target=root.querySelector('#ms-training-feedback');if(s.id==='shortlist'&&target){const r=T.score(v,M);target.textContent=r.checked+'/5 checks completed · '+(r.reviewed?r.points+'/100 · '+r.label:'Complete the assessment first.');}if(s.id==='results'&&target){target.textContent=v.spend!==''&&Number(v.clicks)>0?'Simulated cost per click: £'+(Number(v.spend)/Number(v.clicks)).toFixed(2):'Enter spend and positive clicks to calculate cost per click.';}if(s.id==='artwork'){const A=window.DTRMSArt,canvas=root.querySelector('#ms-training-art');if(canvas)A.draw(canvas,{...A.defaults({name:'PRACTICE',genre:T.scenario(t)?'Fictional promotion':'Fictional release'},'PRACTICE ONLY'),headline:v.headline||'PRACTICE EXAMPLE',subhead:v.subhead||'Fictional artwork',brand:'TRAINING · NOT FOR PUBLICATION',format:v.format,theme:v.theme,cta:'SIMULATED CAMPAIGN'});}}
function trainingHelp(){const t=trainingState(),s=T.stepsFor(t)[t.index];show('Your practice tutor — '+s.title,`<p>${e(s.help)}</p><ol class="ms-tutor-outline">${s.fields.map(([key,label])=>'<li><strong>'+e(label)+'</strong><p>'+e(T.fieldHint(key,t))+'</p></li>').join('')}</ol><p>Each field has an example you can insert. Follow the highlighted field, then select Check & continue.</p>`,btn('Show me','training-highlight','primary')+btn('Close','close'));}
function trainingHighlight(){close(true);const f=root.querySelector('#ms-training-form');if(f){f.classList.add('ms-training-highlight');f.scrollIntoView({block:'start',behavior:'auto'});f.querySelector('input,select,textarea')?.focus();}}
async function trainingFill(){const f=root.querySelector('#ms-training-form');if(!f)return;if(f.dataset.edited&&!await studioConfirm('Replace your current practice answers with the example?'))return;const t=trainingState(),v=T.example(t);for(const [key,value] of Object.entries(v)){const el=f.elements[key];if(el)assignAnswer(el,value);}f.dataset.edited='1';trainingPreview();}
function trainingLeave(){const t=trainingState(),f=root.querySelector('#ms-training-form');if(f){const s=T.stepsFor(t)[t.index],v=Object.fromEntries(new FormData(f));state.training={...t,answers:{...t.answers,[s.id]:Object.fromEntries(s.fields.map(([k])=>[k,String(v[k]??'').slice(0,2000)]))}};}else state.training=t;save();go('home');}
let dailyFilter='priority';
function dailyItems(){return M.dailyQueue(state.campaigns,M.today(),calendarLoaded?M.publishingRows(state.campaigns,calendarRecords):[]);}
function dailyRow(t){const savedCampaign=state.campaigns.find(x=>x.id===t.campaignId),kind={task:'Campaign task',followup:'Follow-up review',opportunity:'Opportunity',collaboration:'Agreed deliverable',step:'Finish stage',promotion:'Social promotion'}[t.kind]||'Task';return `<div class="ms-campaign-row ms-daily-row"><div><strong>${e(t.text)}</strong><small>${e(t.campaign)} · ${e(kind)} · ${e(date(t.date))}</small></div><div class="ms-contact-actions">${btn('Take me there','daily-open:'+t.id,'primary')}${t.taskId?btn('Mark done','daily-done:'+t.id):''}</div></div>`;}
function dailyDashboard(){const q=dailyItems(),p=q.recommended,all=[...q.overdue,...q.due,...q.upcoming,...q.later];const chosen=dailyFilter==='all'?all:dailyFilter==='upcoming'?q.upcoming:dailyFilter==='overdue'?q.overdue:dailyFilter==='today'?q.due:[...q.overdue,...q.due];const tiles=[['Overdue',q.overdue.length,'overdue','orange'],['Due today',q.due.length,'today','blue'],['Next 7 days',q.upcoming.length,'upcoming','teal'],['All outstanding',q.total,'all','purple']];return panel('Your next recommended action',p?`<span class="ms-eyebrow">ONE THING AT A TIME</span><h3>${e(p.text)}</h3><p>${e(p.campaign)} · ${e(date(p.date))}. ${p.date<M.today()?'This is overdue. Review whether the task is still relevant before completing it.':p.date===M.today()?'This is due today.':'Nothing is due today. You can prepare for this upcoming activity.'}</p>${btn('Guide me to this task','daily-open:'+p.id,'primary')}`:`<p>You're up to date. There are no recorded outstanding actions.</p>${btn('View campaigns','nav:campaigns')}`,'ms-guide')+`<div class="ms-grid">${tiles.map(([label,count,filter,colour])=>tile(label,String(count)+' outstanding','▦','daily-filter:'+filter,colour)).join('')}</div>`+panel({priority:'Overdue and due today',all:'All outstanding actions',upcoming:'Next 7 days',overdue:'Overdue actions',today:'Due today'}[dailyFilter]||'Actions',`${!calendarLoaded?'<p>Load publishing records to see posting tasks.</p>':''}<details><summary>About task dates</summary><p>Dates use your device calendar. Follow-ups are reviews, not instructions to send. Completing a task does not record publication. Saved publishing records may not reflect live status.</p></details>${!calendarLoaded?btn('Load publishing actions','calendar-load','quiet',calendarBusy?'disabled':''):btn('Reload publishing records','calendar-load','quiet',calendarBusy?'disabled':'')}${calendarError?'<p role="status">'+e(calendarError)+'</p>':''}${btn('Show priorities','daily-filter:priority')}${chosen.length?chosen.slice(0,100).map(dailyRow).join(''):'<p class="ms-muted">No actions in this view.</p>'}${chosen.length>100?'<p>Showing the first 100 actions by date. Open individual campaigns for the full checklist.</p>':''}`)+panel('Launches in the next 7 days',q.launches.length?q.launches.map(l=>`<div class="ms-campaign-row"><div><strong>${e(l.name)}</strong><small>${e(date(l.date))}</small></div>${btn('Open campaign','open:'+l.id)}</div>`).join(''):'<p>No active launches in the next seven days.</p>');}
function dailyFind(id){const q=dailyItems();return [...q.overdue,...q.due,...q.upcoming,...q.later].find(t=>t.id===id);}
function dailyOpen(id){const t=dailyFind(id);if(!t)return;current=t.campaignId;if(t.kind==='promotion'){if(t.receiptKey){go('publishing');if(calendarRecords.some(r=>r.key===t.receiptKey&&r.receipt?.id))calendarRefresh(t.receiptKey);return;}const row=M.publishingRows(state.campaigns,calendarRecords).find(r=>r.campaign===t.campaignId&&r.draft===t.draftId);if(row&&['ready','manual','manualPlanned','manualCheck'].includes(row.status)){go('publishing');publishingChoice(t.campaignId+'|'+t.draftId);return;}calendarOpenDraft(t.campaignId+'|'+t.draftId);return;}go(t.step);if(t.kind==='collaboration'){const p=contactById(t.contactId),r=p?.collaborations?.find(z=>z.id===t.dealId);if(p&&r)dealForm(p,r);return;}if(t.kind==='followup'){const p=contactById(t.taskId.slice(7));if(p){relationship(p);return;}}if(t.taskId){const el=[...root.querySelectorAll('[data-task]')].find(el=>el.dataset.task===t.taskId);if(el){for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;el.closest('.ms-task').classList.add('ms-daily-highlight');el.scrollIntoView({block:'center'});el.focus();}}else guide(M.steps.find(s=>s.id===t.step));}
async function dailyDone(id){const t=dailyFind(id);if(!t?.taskId||!await studioConfirm('Mark this task complete only if you have actually done it or reviewed the action. Continue?'))return;const x=state.campaigns.find(z=>z.id===t.campaignId);if(!x)return;x.checked[t.taskId]=true;change();}
let diagnosticBusy=false;
let helpQuery='',helpGroup='',helpReturn=null;
function visibleHelp(query='',area='',group=''){return M.helpSearch(query,area,canConfigure,group);}
function downloadHelp(){const blob=new Blob(['DTR Marketing Studio '+(cfg.version||'')+'\n\n'+M.helpText(canConfigure)],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dtr-studio-'+(canConfigure?'admin-and-user':'user')+'-guide.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function helpArticle(a){return `<details class="ms-help-article" data-help-id="${e(a.id)}"><summary><strong>${e(a.title)}</strong><small>${e(a.group)}</small></summary><div><p>${e(a.intro)}</p><ol>${a.steps.map(s=>'<li>'+e(s)+'</li>').join('')}</ol><p><strong>Example:</strong> ${e(a.example)}</p><p class="ms-note">${e(a.note)}</p></div></details>`;}
function helpResults(){const rows=visibleHelp(helpQuery,'',helpGroup);return rows.length?rows.map(helpArticle).join(''):'<p>No matching guides. Try fewer words or choose All topics to search the whole guide.</p>';}
function updateHelpSearch(){const box=root.querySelector('#ms-help-results'),count=root.querySelector('#ms-help-count');if(!box||!count)return;replaceResults(box,helpResults());const n=visibleHelp(helpQuery,'',helpGroup).length,label=n+' guide'+(n===1?'':'s')+' found';if(count.textContent!==label)count.textContent=label;}
function openHelpAnswer(id=''){
 const box=root.querySelector('#ms-help-results');if(!box)return;
 const answer=id?[...box.querySelectorAll('[data-help-id]')].find(el=>el.dataset.helpId===id):box.querySelector('[data-help-id]');
 if(!answer)return;answer.open=true;answer.querySelector('summary')?.focus();
}
function quickHelp(id){const topic=M.helpQuickTopics().find(t=>t.id===id);if(!topic)return;helpQuery=topic.query;helpGroup='';const group=root.querySelector('#ms-help-group'),field=root.querySelector('#ms-help-search');if(group)group.value='';if(field)field.value=helpQuery;updateHelpSearch();openHelpAnswer(topic.id);}
function helpCentre(){return panel('How can I help?',`<p>Ask a question in your own words or choose a topic. The most relevant guides appear first, without using AI.</p><div class="ms-home-groups"><div><strong>Quick help</strong>${M.helpQuickTopics().map(t=>btn(t.label,'help-quick:'+t.id)).join('')}</div></div><label class="ms-field"><span>Guide topic</span><select id="ms-help-group"><option value="">All topics</option>${[...new Set(visibleHelp().map(a=>a.group))].map(g=>'<option value="'+e(g)+'" '+(g===helpGroup?'selected':'')+'>'+e(g)+'</option>').join('')}</select></label><label class="ms-field"><span>Search the user guide</span><input type="search" id="ms-help-search" value="${e(helpQuery)}" placeholder="e.g. Why is my Facebook post missing text?"></label>${btn('Open best answer','help-best','primary')}${btn('Clear search','help-clear')}${btn('Download complete guide','help-download','quiet')}${helpReturn?btn('Return to my work','help-return','primary'):''}<p id="ms-help-count" role="status">${visibleHelp(helpQuery,'',helpGroup).length} guide${visibleHelp(helpQuery,'',helpGroup).length===1?'':'s'} found</p><div id="ms-help-results" class="ms-help-list">${helpResults()}</div>`,'ms-guide')+panel('Useful tools',`<div class="ms-home-groups"><div>${btn('Learn with a practice campaign','training-start')}${btn('Daily marketing tasks','nav:daily')}</div><div>${btn('AI and publishing settings','nav:settings')}${canConfigure?btn('Run system check','diagnostics'):''}</div><div>${btn('Export workspace backup','export')}</div></div><p class="ms-muted">You can use the free local guide, templates and practice campaign without an API key. External services have their own limits and terms.</p>`);}
// Independent native help overlay: never replaces the underlying form or replays an action.
function screenHelp(){
 if(root.querySelector('.ms-confirm-dialog'))return;
 const previous=document.activeElement,area=modal?.publishing?'publishing':modal?.kind||modal?.art?'content':view;
 const rows=visibleHelp('',area),lesson=modal?modalLesson(modal):'';
 const dialog=document.createElement('dialog');dialog.className='ms-dialog ms-confirm-dialog ms-screen-help';dialog.setAttribute('aria-labelledby','ms-screen-help-title');
 const step=modal?.wizard?.parts[modal.wizard.index],all=visibleHelp(),priority=step?M.editorHelp(step):[];const selected=priority.map(id=>all.find(a=>a.id===id)).filter(Boolean);const guides=[...selected,...(rows.length?rows:all).filter(a=>!selected.some(b=>b.id===a.id))].slice(0,6);
 dialog.innerHTML='<header class="ms-help-sheet-head"><h2 id="ms-screen-help-title">Help with this step</h2><p>Your work stays open.</p></header><div class="ms-help-sheet-body">'+(lesson?lessonMarkup(lesson,true):'')+'<div class="ms-help-list">'+guides.map(helpArticle).join('')+'</div></div><div class="ms-dialog-foot"><button type="button" class="ms-btn primary" data-screen-help-close>Return to my work</button></div>';
 dialog.querySelector('[data-screen-help-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus();},{once:true});
 root.append(dialog);dialog.showModal();
}
function contextualHelp(){const area=view,rows=visibleHelp('',area);if(!rows.length){helpReturn={view,current};helpQuery='';helpGroup='';go('help');return;}show('Help with this screen',`<p>Choose the topic you need. Your campaign is unchanged.</p><div class="ms-help-list">${rows.map(helpArticle).join('')}</div>`,btn('Open full user guide','help-full')+btn('Back to my work','close','primary'),{lesson:false});}

async function diagnostics(){if(!canConfigure||diagnosticBusy)return;show('System health','<p id="ms-diagnostic-status" role="status">Checking your WordPress connection and configuration… No AI requests are being made.</p>',btn('Close','close'));const ref=modal;diagnosticBusy=true;try{const r=await request('dtrms_diagnostics',{});if(modal!==ref)return;const rows=[['WordPress connection','Connected'],['Plugin version',r.version||'Unknown'],['WordPress',r.wordpress||'Unknown'],['PHP',r.php||'Unknown'],['HTTPS',r.https?'Enabled':'Not detected — check hosting'],['Image validation',r.imageValidation?'Available':'Unavailable'],['Saved server revision',String(r.revision)],['Local revision',String(state.revision)],['Workspace save status',err?'Save failed':busy||dirty?'Pending':'No pending changes']];show('System health',`<p>Configuration check only. No external API request or billing check was made.</p><dl class="ms-health">${rows.map(([a,b])=>'<dt>'+e(a)+'</dt><dd>'+e(b)+'</dd>').join('')}</dl><h3>Optional services</h3><dl class="ms-health">${Object.entries(r.providers||{}).map(([k,v])=>'<dt>'+e(providerLabels[k]||k)+'</dt><dd>'+e(v.configured?(v.ready?'Configured · ':'Local cap reached · ')+v.used+(v.limit===0?' (provider-managed limit)':'/'+v.limit)+' attempts this '+v.period:'Not configured')+'</dd>').join('')}</dl><p>Configured does not mean credentials or free-plan allowance have been verified. No keys, contact details or campaign text are displayed.</p>`,btn('Check again','diagnostics')+btn('Close','close','primary'));}catch(ex){if(modal===ref)show('System health',`<p role="alert">${e(ex.message)}</p><p>Keep your workspace open if you have unsaved changes. Export a backup before reloading.</p>`,btn('Check again','diagnostics','primary')+btn('Export workspace','export')+btn('Close','close'));}finally{diagnosticBusy=false;}}
function stageSummary(x){const stage=M.steps.find(s=>s.id===view)||M.next(x),a=stage?M.guidedNext(x,stage.id):null,ts=stage?M.taskList(x,stage.id):[],done=ts.filter(t=>t.done).length;return `<section class="ms-stage-summary ms-guided-next"><div><span class="ms-eyebrow">NEXT ACTION</span><strong>${e(stage&&x.done[stage.id]?'Stage completed':a?.title||'All campaign stages completed')}</strong><small>${e(stage&&x.done[stage.id]?'Continue when ready.':a?.detail||'Review results or start another campaign')}</small>${stage?stagePosition(x,stage.id):''}<small>${stage?e(done+' of '+ts.length+' tasks complete') : ''}</small></div><div class="ms-stage-actions">${stage&&x.done[stage.id]?btn('Continue campaign','resume-campaign','primary'):stage?btn(M.guideAction(x,a).label,'guided-do:'+stage.id,'primary'):btn('Review results','step:review','primary')}${stage?btn('Guide me through this stage','guide:'+stage.id,'quiet'):''}<details><summary>Other options</summary>${stage&&a.taskId&&!(stage.id==='research'&&x.contacts.length)?btn('I have completed this action','guided-confirm:'+stage.id):''}${btn('Campaign overview','step:overview')}${btn('Help with this screen','help')}</details></div></section>`;}

const recentBufferReceipts=new Map();
let calendarRecords=[],calendarLoaded=false,calendarLimited=false,bufferConfigured=null,calendarBusy=false,calendarError='',calendarFilter='priority',calendarWeek=0,phoneCalendarFilter='all',phoneCalendarRange='agenda';
const pubLabels={draft:'Needs your review',ready:'Ready to schedule',scheduled:'Scheduled',sending:'Buffer is sending',published:'Published by Buffer',marked:'Marked published in Buffer',reminder:'Mobile reminder — action needed',approval:'Awaiting approval in Buffer',error:'Publishing problem',uncertain:'Check publishing status',manual:'Ready for manual publication',manualPlanned:'Manual reminder planned',manualCheck:'Phone handover — check publication',manualDone:'Manually recorded as published'};
const pubAdvice={draft:'Open the draft, review the caption and media, and approve it.',ready:'Your content is approved. Choose an account and publishing time.',scheduled:'Buffer has scheduled this post. Check its status after the due time.',sending:'Buffer is processing this post. Check again before taking further action.',published:'Buffer reports successful automatic publication. Next, review actual performance.',marked:'Someone marked this reminder as published in Buffer. Check the live post if unsure.',reminder:'Open the Buffer mobile notification and finish publishing on your phone.',approval:'Open Buffer and approve the draft if appropriate.',error:'Open Buffer to investigate the error. Do not create a duplicate post.',uncertain:'Check Buffer before attempting publication again. The previous outcome is not confirmed.',manual:'Download the approved Story artwork, add the link sticker and publish in the social app. Record completion only after checking the live Story.',manualCheck:'Check whether the earlier phone post is live before publishing again.',manualPlanned:'Publish using your phone at the planned time. Add a calendar alert if needed; Studio does not send a notification itself.',manualDone:'You recorded manual publication. This is not a platform verification.'};
function calendarDate(v){const d=new Date(v);return v&&Number.isFinite(+d)?d.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'No confirmed date';}
function calendarPreview(r){return (r.exists||r.receipt?.hasPreview)?`<div class="ms-cal-preview" data-campaign="${e(r.campaign)}" data-draft="${e(r.draft)}" data-receipt="${e(r.receipt?r.key:'')}" data-snapshot="${r.receipt?.hasPreview?'yes':'no'}"><button type="button" class="ms-cal-thumb" aria-label="Enlarge post preview" aria-expanded="false"><span>▧</span><img alt="Post thumbnail" hidden></button><div class="ms-cal-pop" hidden><img alt="Enlarged post artwork" hidden><p class="ms-cal-caption"></p><small class="ms-cal-status" role="status"></small></div></div>`:'';}
function calendarRow(r){return `<article class="ms-publish-row"><div><span class="ms-publish-state ms-publish-${r.status}">${e(pubLabels[r.status])}</span><h3>${e(r.kind)}</h3>${calendarPreview(r)}<p>${e(r.campaignName)}${r.channel?' · '+e(r.channel):''}</p><p>${e(pubAdvice[r.status])}</p>${r.suggested?'<small>Suggested day: '+e(r.suggested)+' (plan only)</small>':''}${r.manualPublishedOn?'<small>Recorded on '+e(r.manualPublishedOn)+'</small>':''}${r.status==='manualPlanned'?'<small>Manual reminder: '+e(calendarDate(r.due))+'</small>':''}${r.status==='manualCheck'?'<small>Phone handover: '+e(calendarDate(r.due))+'</small>':''}${r.receipt?`<small>${r.due?'Scheduled: '+e(calendarDate(r.due)):'No confirmed publishing time'}${r.receipt.sentAt?' · Sent: '+e(calendarDate(r.receipt.sentAt)):''} · Last checked: ${e(calendarDate(r.receipt.checkedAt||r.receipt.at))}</small>${bufferFigures(r.receipt)}`:''}</div><div class="ms-publish-actions">${r.exists?btn(['ready','manual','manualPlanned','manualCheck'].includes(r.status)?'Choose how to publish':r.status==='draft'?'Review draft':'Open saved draft',(['ready','manual','manualPlanned','manualCheck'].includes(r.status)?'publish-choice:':'calendar-draft:')+r.campaign+'|'+r.draft,r.status==='ready'||r.status==='manual'||r.status==='draft'?'primary':'quiet'):''}${r.status==='manual'?btn('Record manual publication','calendar-manual:'+r.campaign+'|'+r.draft,'quiet'):''}${r.receipt?.id?btn('Check live status','calendar-refresh:'+r.key,'quiet',calendarBusy?'disabled':''):''}${r.receipt&&!r.receipt.id?btn('Resolve previous attempt','pub-recover:'+r.key,'primary'):''}${r.receipt?'<a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Manage in Buffer ↗</a>':''}${r.exists?crossPlatformButton(state.campaigns.find(x=>x.id===r.campaign),state.campaigns.find(x=>x.id===r.campaign)?.drafts.find(d=>d.id===r.draft)):''}${['published','marked'].includes(r.status)&&r.exists?btn('Review campaign results','calendar-results:'+r.campaign):''}</div></article>`;}
function smartScheduleMarkup(){
 const p=M.schedulingInsights(state.campaigns,calendarRecords,M.today(),calendarLoaded&&!calendarLimited&&!calendarBusy);
 if(!p.known)return '<p class="ms-muted">Load complete saved publishing records to see scheduling recommendations.</p>';
 const titles={overdue:'Review an overdue suggested day',crowded:'Several posts for the same platform',undated:'Choose a suggested day',launch:'Check launch-day coverage'};
 return '<p class="ms-muted">Next 7 days · saved Studio records only. A gap is not a requirement to post. Suggested days and manual reminders are not confirmed platform bookings.</p><div class="ms-schedule-strip">'+p.days.map(d=>'<div class="'+(d.booked||d.reminders||d.planned?'has-plans':'empty-day')+'"><strong>'+e(date(d.date))+'</strong>'+(d.booked||d.reminders||d.planned?'<small>'+[d.booked?d.booked+' queued':'',d.reminders?d.reminders+' reminders':'',d.planned?d.planned+' drafts':''].filter(Boolean).map(e).join(' · ')+'</small>':'<small>No plans</small>')+'</div>').join('')+'</div><p><strong>'+p.planned+' of 7 days</strong> have a draft plan, reminder or saved booking.</p>'+p.issues.map(r=>'<article class="ms-home-recommendation"><div><strong>'+e(titles[r.kind])+'</strong><p>'+e(r.campaignName)+(r.platform?' · '+e(r.platform):'')+(r.date?' · '+e(date(r.date)):'')+'</p>'+(r.alternative?'<p>Consider '+e(date(r.alternative))+' instead. Review the release timing first.</p>':r.kind==='launch'?'<p>No saved launch-day plan or booking found. Review existing content before adding more.</p>':'<p>Review the post timing and wording; no automatic date change suggested.</p>')+'</div><div class="ms-links">'+(r.alternative?btn('Review suggested day','schedule-suggest:'+r.campaignId+'|'+r.draftId,'primary'):'')+btn(r.kind==='launch'?'Review campaign':'Review post',r.kind==='launch'?'open:'+r.campaignId:'calendar-draft:'+r.campaignId+'|'+r.draftId,'quiet')+'</div></article>').join('')+(p.issues.length?'':'<p>No obvious planning conflicts found in the saved records.</p>');
}
function reviewSuggestedDay(arg){
 if(busy||dirty||err||calendarBusy||publishingBusy||mediaSaving)return studioAlert('Finish saving or checking your workspace first.');
 const [cid,did,bid]=arg.split('|'),day=M.today(),known=calendarLoaded&&!calendarLimited,x=state.campaigns.find(c=>c.id===cid),d=x?.drafts.find(z=>z.id===did);
 const missed=bid&&x?M.dexMissedDay(state.campaigns,calendarRecords,x,M.batchGroups(x).find(g=>g.id===bid),day,known):null;
 const r=bid?(missed?.draft.id===did&&missed.alternative?{date:d.packageDate,alternative:missed.alternative}:null):M.schedulingInsights(state.campaigns,calendarRecords,day,known,{campaignId:cid,draftId:did}).issues.find(z=>z.alternative);
 if(!r||!M.canChangeSuggestedDay(x,d,calendarRecords,known))return studioAlert('This suggestion is no longer available. Reload the publishing calendar.');
 show('Change suggested publishing day','<div class="ms-context-guide"><strong>'+e(x.name)+' · '+e(d.kind)+'</strong><p>Current plan: '+e(r.date?date(r.date):'No date chosen')+'</p><p>Suggested day: <strong>'+e(date(r.alternative))+'</strong></p></div><p>This changes one draft’s suggested day only. It does not schedule a post, move any other draft, change approval or edit its caption. Check time-sensitive wording before publishing.</p><p data-suggestion-status role="status"></p>',btn('Save suggested day','schedule-accept','primary')+btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,scheduleSuggestion:{cid,did,bid,expected:String(d.packageDate||''),proposed:r.alternative}});
}
async function acceptSuggestedDay(){
 const ref=modal,v=ref?.scheduleSuggestion;if(!v||ref.scheduleChecking||busy||dirty||err||calendarBusy||publishingBusy||mediaSaving)return;
 const st=root.querySelector('[data-suggestion-status]'),button=root.querySelector('[data-action="schedule-accept"]');if(!st||!button)return;
 ref.scheduleChecking=true;button.disabled=true;st.textContent='Checking saved publishing records…';
 try{
  const r=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(r);
  const day=M.today(),known=calendarLoaded&&!calendarLimited,x=state.campaigns.find(c=>c.id===v.cid),d=x?.drafts.find(z=>z.id===v.did);
  const missed=v.bid&&x?M.dexMissedDay(state.campaigns,calendarRecords,x,M.batchGroups(x).find(g=>g.id===v.bid),day,known):null;
  const valid=v.bid?missed?.draft.id===v.did&&missed.alternative===v.proposed&&d?.packageDate===v.expected:M.suggestedDayChange(state.campaigns,calendarRecords,v.cid,v.did,v.expected,v.proposed,day,known);
  if(busy||dirty||err||publishingBusy||mediaSaving||!valid){st.textContent='The suggestion has changed or the post has a publishing record or reminder. Nothing was changed. Close and review the promotion or calendar again.';return;}
  d.packageDate=v.proposed;
  close(true);await confirmedChange(()=>show('Suggested day saved','<p>'+e(d.kind)+' · '+e(date(v.proposed))+'</p><p>Your draft plan has been updated. No post was published or scheduled.</p>',btn('Done','close','primary'),{lesson:false,simpleGuide:true}));
 }catch(ex){if(modal===ref){calendarLoaded=false;st.textContent='Could not verify publishing records. No date was changed. '+ex.message;}}
 finally{ref.scheduleChecking=false;if(button.isConnected)button.disabled=false;}
}
function smartSchedulePanel(){return '<details class="ms-panel ms-smart-schedule" data-tool-group="smart-schedule"'+(front?'':' open')+'><summary>Smart scheduling — next 7 days</summary>'+smartScheduleMarkup()+'</details>';}
function calendarCampaignPicker(){return `<label class="ms-field"><span>Campaign</span><select id="ms-calendar-campaign"><option value="">All campaigns</option>${state.campaigns.map(z=>'<option value="'+e(z.id)+'" '+(z.id===calendarCampaignFilter?'selected':'')+'>'+e(z.name)+'</option>').join('')}</select></label>`;}
function calendarNextAction(r){
 if(r.receipt)return r.receipt.id?btn('Check live status','calendar-refresh:'+r.key,'primary',calendarBusy?'disabled':''):btn('Resolve previous attempt','pub-recover:'+r.key,'primary');
 const arg=r.campaign+'|'+r.draft;
 if(r.status==='manualCheck')return btn('Check phone publication','publish-choice:'+arg,'primary');
 if(r.status==='manualPlanned')return btn('Manage reminder','manual-plan:'+arg,'primary');
 if(['ready','manual'].includes(r.status))return btn('Choose how to publish','publish-choice:'+arg,'primary');
 return btn('Review draft','calendar-draft:'+arg,'primary');
}
function calendarPage(){
 if(front)return phoneCalendarPage();
 const rows=M.publishingRows(state.campaigns,calendarRecords).filter(r=>!calendarCampaignFilter||r.campaign===calendarCampaignFilter),known=calendarLoaded&&!calendarLimited&&!calendarBusy;
 const attention=M.publishingWorkRows(rows,'check'),ready=M.publishingWorkRows(rows,'ready'),drafts=M.publishingWorkRows(rows,'review'),scheduled=M.publishingWorkRows(rows,'scheduled'),sent=M.publishingWorkRows(rows,'published'),next=M.nextPublishingAction(rows),visible=M.publishingWorkRows(rows,calendarFilter);
 const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-((start.getDay()+6)%7)+calendarWeek*7);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});
 return panel('Your next publishing action',`${calendarCampaignPicker()}${!known?'<p>Load complete publishing records before scheduling another post. This checks saved receipts without sending content.</p>'+btn('Load publishing records','calendar-load','primary',calendarBusy?'disabled':''):next?`<h3>${e(M.publishingReceiptNeedsCheck(next)&&['scheduled','sending'].includes(next.status)?'Check scheduled post status':pubLabels[next.status])}: ${e(next.kind)}</h3><p>${e(next.campaignName)} · ${e(pubAdvice[next.status])}</p>${calendarNextAction(next)}`:'<p>No outstanding publishing decisions in the loaded records. Review scheduled dates or campaign results.</p>'}<p role="status">${e(calendarError||(calendarBusy?'Checking your publishing records…':calendarLoaded?'Saved records loaded. Live status is checked only when you request it.':''))}</p>${calendarBulkButton()}${calendarLoaded?btn('Reload saved records','calendar-load','quiet',calendarBusy?'disabled':''):''}${calendarLimited?'<p>Showing the latest 250 recorded attempts. Older posts can still be checked in Buffer.</p>':''}`,'ms-guide')+smartSchedulePanel()+`<div class="ms-grid">${[['Check publication',attention.length,'check','orange'],['Ready to publish',ready.length,'ready','green'],['Review drafts',drafts.length,'review','teal'],['Scheduled / sending',scheduled.length,'scheduled','blue'],['Published / marked',sent.length,'published','teal']].map(([name,n,k,color])=>tile(name,known?String(n):'—','▦','calendar-filter:'+k,color)).join('')}</div>`+panel('Publishing calendar',`<details><summary>About publishing dates</summary><p>Dates use your device time zone. Suggested days are plans, not scheduled posts. Confirmed Buffer times and manual publication records are labelled separately. Items without a date are listed below.</p></details><div class="ms-links">${btn('Previous week','calendar-week:-1')}${btn('This week','calendar-week:0')}${btn('Next week','calendar-week:1')}</div><div class="ms-calendar-days">${days.map(d=>{const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const entries=rows.filter(r=>(M.localDay(r.due)||r.manualPublishedOn||r.suggested)===day);return '<section><h3>'+e(d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}))+'</h3>'+(entries.length?entries.map(r=>'<div class="ms-cal-entry">'+calendarPreview(r)+'<p><strong>'+e(r.kind)+'</strong><br>'+e(r.due?new Date(r.due).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):r.manualPublishedOn?'Recorded manually':'Suggested day — not scheduled')+' · '+e(pubLabels[r.status])+'</p></div>').join(''):'<small>No planned or confirmed posts</small>')+'</section>';}).join('')}</div>`)+panel('Publishing work list',`<div class="ms-links">${btn('Needs action','calendar-filter:priority',calendarFilter==='priority'?'primary':'quiet')}${btn('Check publication','calendar-filter:check',calendarFilter==='check'?'primary':'quiet')}${btn('Ready','calendar-filter:ready',calendarFilter==='ready'?'primary':'quiet')}${btn('Review drafts','calendar-filter:review',calendarFilter==='review'?'primary':'quiet')}${btn('All posts','calendar-filter:all',calendarFilter==='all'?'primary':'quiet')}${btn('Scheduled','calendar-filter:scheduled',calendarFilter==='scheduled'?'primary':'quiet')}${btn('Reminders','calendar-filter:manual',calendarFilter==='manual'?'primary':'quiet')}${btn('Published','calendar-filter:published',calendarFilter==='published'?'primary':'quiet')}</div><p role="status">${known?visible.length+' post'+(visible.length===1?'':'s')+' in this view':'Publishing records not fully checked'}</p>${visible.length?visible.map(calendarRow).join(''):'<p>No posts in this view.</p>'}<p class="ms-muted">Older publishing attempts created before the calendar are added when you reopen their scheduling receipt for the same account. Never reschedule to check whether a post was published.</p><p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer to view all posts, change dates or cancel ↗</a></p>`)+`<details class="ms-panel ms-support-tools" data-tool-group="calendar-tools"><summary>Publishing tools & results</summary><p>Connect Buffer if you want server-side scheduling. No post is sent during setup.</p>${btn('Connect or check Buffer','pub-setup','quiet')}<p>Use actual platform reports to measure results.</p>${btn('Open campaign performance','nav:performance','quiet')}</details>`;
}
function preferredPublishRoute(d,x){
 const preference=M.publishingPreference(d?.kind,M.businessPublishingMethods(state,x));
 if(preference==='Remind me later')return 'choose';
 if(preference==='Use my phone')return 'phone';
 if(preference==='Schedule through Buffer')return 'server';
 return 'choose';
}
function preferredPublishButton(x,d,label='Publish this post'){
 const arg=x.id+'|'+d.id,route=preferredPublishRoute(d,x);
 if(route==='phone')return btn('Share on my phone','preferred-publish:'+arg,'primary')+btn('Other publishing methods','publish-choice:'+arg,'quiet');
 if(route==='server')return btn('Publish with Buffer','preferred-publish:'+arg,'primary')+btn('Other publishing methods','publish-choice:'+arg,'quiet');
 return btn(label,'publish-choice:'+arg,'primary');
}
async function openPreferredPublishing(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);if(!d||!await close())return;
 const route=preferredPublishRoute(d,x);
 if(route==='phone'){await phonePrepareShare(did,cid);return;}
 if(route==='server'&&!M.manualReminder(d)){current=cid;show('Checking your post','<p role="status">Checking existing publishing records…</p>',btn('Cancel','close'),{lesson:false,simpleGuide:true});if(await freshPublishingChoice(cid,did,'server'))await phoneStartScheduling(arg,true);return;}
 await publishingChoice(arg);
}
function phoneCalendarAction(r,one=false){
 if((!calendarLoaded||calendarLimited)&&!r.receipt)return btn('Check publishing records','phone-preview-check','primary',calendarBusy?'disabled':'');
 if(r.receipt)return r.receipt.id?btn('Check live status','phone-cal-refresh:'+r.key,['published','marked'].includes(r.status)?'quiet':'primary',calendarBusy?'disabled':''):btn('Resolve previous attempt','pub-recover:'+r.key,'primary');
 const id=r.campaign+'|'+r.draft;
 if(r.status==='manualCheck')return btn('Check phone publication','publish-choice:'+id,'primary');
 if(r.status==='manualPlanned'&&one)return btn('Open phone reminder','phone-cal-preview:d|'+id,'primary');
 if(r.status==='manualPlanned')return btn('Publish using my phone','phone-share-direct:'+id,'primary')+btn('Manage reminder','manual-plan:'+id,'quiet');
 if((r.status==='ready'||r.status==='manual')&&one)return btn('Choose how to publish','publish-choice:'+id,'primary');
 if(r.status==='ready'||r.status==='manual'){const x=state.campaigns.find(z=>z.id===r.campaign),d=x?.drafts.find(z=>z.id===r.draft);return x&&d&&!calendarBusy?preferredPublishButton(x,d,'Choose how to publish'):btn('Choose how to publish','publish-choice:'+id,'primary',calendarBusy?'disabled':'');}
 if(r.status==='draft')return btn('Review draft','phone-cal-draft:'+id,'primary');

 if(r.status==='manualDone')return btn('Review saved post','phone-cal-draft:'+id,'quiet');
 return '';
}
function platformMark(kind){
 const name=String(kind).toLowerCase();
 const icon=name.includes('instagram')?'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".65"/>':
 name.includes('facebook')?'<path fill="currentColor" stroke="none" d="M10 22v-9H7V9h3V7c0-4 2-5 5-5h3v4h-2c-2 0-2 1-2 2v1h4l-1 4h-3v9z"/>':
 name.includes('tiktok')?'<path stroke-width="3.5" d="M13 3v12a4.5 4.5 0 1 1-4-4.5M13 3q1 6 7 6"/>':'';
 if(!icon)return '';
 const colour=name.includes('instagram')?'#ae2365':name.includes('facebook')?'#1759bc':'#192335';
 return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:5px;color:'+colour+'">'+icon+'</svg>';
}
function campaignGlyph(type){const shapes={release:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M6 12a6 6 0 0 1 6-6m0 12a6 6 0 0 0 6-6"/>',course:'<path d="m3 8 9-5 9 5-9 5-9-5zm4 3v6c3 3 7 3 10 0v-6m4-3v8"/>',event:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',general:'<path d="m3 10 18-7-7 18-3-8-8-3zm8 3L21 3"/>'};return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shapes[campaignTone(type)]+'</svg>';}
function nextCampaignCard(){
 const today=M.today(),until=M.offsetDate(today,30);
 const next=state.campaigns.filter(x=>x.date>=today&&x.date<=until&&M.next(x)).sort((a,b)=>a.date.localeCompare(b.date))[0];
 if(!next)return '';
 const days=Math.round((Date.parse(next.date)-Date.parse(today))/86400000);
 const when=days===0?'Today':days===1?'Tomorrow':'In '+days+' days';
 return `<button type="button" class="ms-upcoming" data-campaign-tone="${campaignTone(next.type)}" data-action="open:${e(next.id)}">${front?'<span class="ms-upcoming-icon">'+campaignGlyph(next.type)+'</span>':''}<span class="ms-upcoming-copy"><small>${e(next.type)} · ${when}</small><strong>${e(next.name)}</strong><small>${e(date(next.date))} · ${e(M.next(next).title)}</small></span><span aria-hidden="true">›</span></button>`;
}
const phoneCalendarViews=[
 ['priority','Needs action','Review or check a post','attention'],
 ['planned','Scheduled','Buffer and phone reminders','planned'],
 ['all','All posts','Drafts and publishing history','all']
];
const phoneCalendarExtra=[['check','Check status'],['review','Review drafts'],['ready','Ready to publish'],['scheduled','Buffer queue'],['manual','Phone reminders'],['published','Published']];
function phoneCalendarFilters(count,campaign,start,end){
 const tiles=phoneCalendarViews.map(([k,label,help,tone])=>`<button type="button" class="ms-agenda-tile" data-agenda-tone="${tone}" data-action="phone-cal-filter:${k}" aria-pressed="${phoneCalendarFilter===k}"><strong>${label}</strong><span class="ms-agenda-total">${count(k)}</span><small>${help}</small></button>`).join('');
 const narrowed=!!campaign||phoneCalendarRange==='week'||phoneCalendarExtra.some(([k])=>k===phoneCalendarFilter);
 const week=phoneCalendarRange==='week'?'<div class="ms-week-swipe" data-week-swipe><div class="ms-links">'+btn('Previous','calendar-week:-1')+btn('This week','calendar-week:0')+btn('Next','calendar-week:1')+'</div><p>'+e(date(start))+' – '+e(date(end))+'</p><small>Swipe left or right to change week</small></div>':'';
 return '<div class="ms-agenda-tiles" role="group" aria-label="Quick views">'+tiles+'</div><details class="ms-agenda-options" data-tool-group="calendar-filters"'+(narrowed?' open':'')+'><summary>More filters'+(narrowed?' <small>Filters on</small>':'')+'</summary>'+calendarCampaignPicker()+
 '<div class="ms-phone-filters" role="group" aria-label="Date range">'+btn('All dates','phone-cal-range:agenda',phoneCalendarRange==='agenda'?'primary':'quiet','aria-pressed="'+String(phoneCalendarRange==='agenda')+'"')+btn('Week view','phone-cal-range:week',phoneCalendarRange==='week'?'primary':'quiet','aria-pressed="'+String(phoneCalendarRange==='week')+'"')+'</div>'+week+
 '<div class="ms-phone-filters ms-agenda-statuses" role="group" aria-label="Filter by exact status">'+phoneCalendarExtra.map(([k,label])=>btn(label+' ('+count(k)+')','phone-cal-filter:'+k,phoneCalendarFilter===k?'primary':'quiet','aria-pressed="'+String(phoneCalendarFilter===k)+'"')).join('')+'</div>'+(narrowed?btn('Reset calendar filters','phone-cal-reset','quiet'):'')+'</details>';
}
function phoneCalendarEmpty(rows,known){
 if(!known)return '<p>Check saved records above to see which posts need attention.</p>';
 if(!rows.length&&!calendarCampaignFilter)return '<p>No social posts yet. Create a draft first; it will appear here when saved.</p>'+btn('Create a post',state.campaigns.length?'flow-start':'flow-new','primary');
 if(phoneCalendarRange==='week'||calendarCampaignFilter||phoneCalendarExtra.some(([k])=>k===phoneCalendarFilter))return '<p>No posts match these filters.</p>'+btn('Reset calendar filters','phone-cal-reset','quiet');
 if(phoneCalendarFilter==='priority')return '<p>Nothing needs attention here. See what’s scheduled or browse all posts.</p>'+btn('View all posts','phone-cal-filter:all','quiet');
 if(phoneCalendarFilter==='planned')return '<p>Nothing scheduled yet. Suggested dates are plans, not bookings.</p>'+btn('View all posts','phone-cal-filter:all','quiet');
 return '<p>No posts in this view.</p>';
}
function phoneCalendarPage(){
 const campaign=state.campaigns.find(z=>z.id===calendarCampaignFilter),rows=M.publishingRows(state.campaigns,calendarRecords).filter(r=>!campaign||r.campaign===campaign.id),known=calendarLoaded&&!calendarLimited&&!calendarBusy,priority=known?M.nextPublishingAction(rows):null;
 const start=M.offsetDate(M.today(),-((new Date().getDay()+6)%7)+calendarWeek*7),end=M.offsetDate(start,6);
 const day=M.today(),now=Date.now(),cached=new Map(),showRows=k=>{
  if(!cached.has(k))cached.set(k,M.publishingAgenda(rows,k,day,now).filter(g=>phoneCalendarRange!=='week'||g.day&&g.day>=start&&g.day<=end));
  return cached.get(k);
 };
 const visible=showRows(phoneCalendarFilter),count=k=>known?showRows(k).reduce((n,g)=>n+g.items.length,0):'—';
 const viewLabel=[...phoneCalendarViews,...phoneCalendarExtra].find(([k])=>k===phoneCalendarFilter)?.[1]||'All posts';
 const next=calendarBusy?'<p>Checking your saved posts. Nothing is sent.</p>':!known?'<p>Check for earlier posts before publishing again. This won’t send anything.</p>'+btn('Load publishing records','calendar-load','primary'):priority?`<h3>${e(M.publishingReceiptNeedsCheck(priority)&&['scheduled','sending'].includes(priority.status)?'Check scheduled post status':pubLabels[priority.status])}</h3><p><strong>${e(priority.kind)}</strong> · ${e(priority.campaignName)}</p><p>${e(pubAdvice[priority.status])}</p>${phoneCalendarAction(priority,true)}`:'<p>No outstanding publishing decisions.</p>';
 const guide=panel('Your next publishing action',`<div class="ms-agenda-next" data-agenda-lead="${priority&&M.publishingWorkRows([priority],'check').length?'check':'next'}">${next}</div><small role="status" id="ms-phone-calendar-status">${e(calendarError||(calendarBusy?'Loading saved records…':calendarLoaded?'Saved records loaded.':'Publishing records not loaded.'))}</small>${calendarLimited?'<p>Older records are not loaded. Check Buffer before scheduling.</p>':''}`,'ms-guide ms-phone-calendar-guide');
 const connection=`<details class="ms-panel ms-agenda-connection" data-tool-group="calendar-connection"><summary>Connection and calendar settings</summary>${btn('Reload saved records','calendar-load','quiet',calendarBusy?'disabled':'')}${calendarBulkButton()}${btn('Connect or check Buffer','pub-setup','quiet')}<p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Manage actual schedules in Buffer ↗</a></p></details>`;
 const resultCount=count(phoneCalendarFilter);
 const result=known?resultCount+' '+(resultCount===1?'post':'posts')+' · '+viewLabel+(campaign?' · '+campaign.name:'')+(phoneCalendarRange==='week'?' · '+date(start)+' to '+date(end):''):'Counts available after records are checked.';
 return campaignWorkspaceLinks(campaign,'calendar')+guide+panel('Your publishing agenda',`${phoneCalendarFilters(count,campaign,start,end)}<p class="ms-agenda-result" role="status">${e(result)}</p><p class="ms-muted">Suggested dates are not bookings. Times are shown in your local time.</p><div class="ms-calendar-days ms-phone-agenda">${visible.map(g=>`<section><h3>${g.day?e(date(g.day))+(g.day===M.today()?' · Today':''):'No date yet'}</h3>${g.items.map(r=>`<button type="button" class="ms-phone-agenda-post" data-stage="${e(r.status)}" data-action="phone-cal-preview:${e(r.receipt?'r|'+r.key:'d|'+r.campaign+'|'+r.draft)}"><span class="ms-phone-thumb" data-agenda-thumb data-campaign="${e(r.campaign)}" data-draft="${e(r.draft)}" data-receipt="${e(r.receipt?r.key:'')}" data-snapshot="${r.receipt?.hasPreview?'yes':'no'}"><span aria-hidden="true">${isMusicKind(r.kind)?'▶':'▧'}</span><img alt="" hidden></span><span class="ms-phone-post-copy"><strong>${platformMark(r.kind)}${e(r.kind)}</strong><small>${e(r.campaignName)}${r.channel?' · '+e(r.channel):''}</small><small>${r.due?e(calendarDate(r.due))+(r.status==='manualPlanned'?' · manual reminder':''):r.manualPublishedOn?'Recorded manually':r.suggested?'Suggested — not scheduled':'No time chosen'}</small><span class="ms-publish-state ms-publish-${e(r.status)}">${e(pubLabels[r.status])}</span></span><span aria-hidden="true">›</span></button>`).join('')}</section>`).join('')||'<div class="ms-agenda-empty">'+phoneCalendarEmpty(rows,known)+'</div>'}</div>`,'ms-agenda-panel')+connection+smartSchedulePanel();
}
// Native swipe is deliberately scoped to the week label, never an editor or publish control.
let weekSwipe=null;
root.addEventListener('touchstart',ev=>{const area=ev.target.closest('[data-week-swipe]');if(!area||ev.target.closest('button,input,select,a')||ev.touches.length!==1||modal){weekSwipe=null;return;}const t=ev.touches[0];weekSwipe={area,x:t.clientX,y:t.clientY};},{passive:true});
root.addEventListener('touchcancel',()=>{weekSwipe=null;},{passive:true});
root.addEventListener('touchend',ev=>{const start=weekSwipe;weekSwipe=null;if(!start||!start.area.isConnected||view!=='publishing'||phoneCalendarRange!=='week'||modal||!ev.changedTouches.length)return;const t=ev.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)<65||Math.abs(dx)<Math.abs(dy)*1.6)return;calendarWeek=Math.max(-52,Math.min(52,calendarWeek+(dx<0?1:-1)));render();},{passive:true});
function agendaRow(id){const [type,a,b]=id.split('|');return M.publishingRows(state.campaigns,calendarRecords).find(r=>type==='r'?r.receipt&&r.key===a:!r.receipt&&r.campaign===a&&r.draft===b);}
async function phoneCalendarPreview(id,gallery=null){
 const r=agendaRow(id);if(!r)return;const d=state.campaigns.find(x=>x.id===r.campaign)?.drafts.find(z=>z.id===r.draft),link=!r.receipt&&d?M.promotionOptions(state.campaigns.find(x=>x.id===r.campaign),d,d.kind).postLink:'';
 show(r.kind,`${galleryMarkup(gallery)}<div class="ms-phone-full-preview"><p class="ms-eyebrow">${e(r.campaignName)} · ${e(pubLabels[r.status])}</p><p>${r.channel?e(r.channel)+' · ':''}${r.due?e(calendarDate(r.due))+(r.status==='manualPlanned'?' · manual reminder':''):r.manualPublishedOn?'Recorded on '+e(date(r.manualPublishedOn)):r.suggested?'Suggested '+e(date(r.suggested))+' — not scheduled':'No publishing time selected'}</p><div class="ms-phone-preview-image" data-post-swipe><img id="ms-agenda-image" alt="Post artwork" hidden><p id="ms-agenda-status" role="status">Opening preview…</p></div>${!r.receipt&&isMusicKind(d?.kind)?savedVideoMarkup(d):''}<p class="ms-phone-caption" data-post-swipe id="ms-agenda-caption"></p>${link?'<p>Destination: <a href="'+e(link)+'" target="_blank" rel="noopener noreferrer">'+e(link)+'</a></p>':''}<p>${e(pubAdvice[r.status])}</p></div><div class="ms-phone-preview-actions">${front?'':phoneCalendarAction(r)}${crossPlatformButton(state.campaigns.find(x=>x.id===r.campaign),d)}<details><summary>Other options</summary>${r.receipt?'<a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer to change date or cancel ↗</a>':''}${r.exists&&!['manualDone','published','marked'].includes(r.status)?btn('Open saved draft','phone-cal-draft:'+r.campaign+'|'+r.draft):''}${r.status==='manual'?btn('Record manual publication','phone-cal-manual:'+r.campaign+'|'+r.draft):''}</details></div>`,front?phoneCalendarAction(r):'',{lesson:false,simpleGuide:true,phonePreview:true,previewGallery:gallery,previewMedia:!r.receipt&&isMusicKind(d?.kind)&&d.videoId?{id:d.videoId,kind:'Finished video',name:d.kind}:null});
 const ref=modal;try{const v=await calendarPreviewData({dataset:{campaign:r.campaign,draft:r.draft,receipt:r.receipt?r.key:'',snapshot:r.receipt?.hasPreview?'yes':'no'}});if(modal!==ref)return;const img=root.querySelector('#ms-agenda-image');if(v.image){img.src=v.image;img.hidden=false;}root.querySelector('#ms-agenda-caption').textContent=v.text;root.querySelector('#ms-agenda-status').textContent=v.label;}catch(ex){if(modal===ref)root.querySelector('#ms-agenda-status').textContent='Preview unavailable. Reopen to retry or check Buffer.';}
}
// A card may leave the screen while waiting behind two slow artwork reads.
// Keep observing until its job really begins, so scrolling back can queue it again.
function observeCardArtwork(nodes,load,phoneLead=0){
 if(typeof IntersectionObserver==='undefined'){nodes.slice(0,12).forEach(el=>backgroundPreview(el,()=>load(el)));return null;}
 const narrow=front&&window.matchMedia('(max-width: 740px)').matches;
 const targets=new Map(nodes.map(el=>[narrow?el.closest('.ms-mobile-campaign-tile,.ms-campaign-mobile-card')||el:el,{el,visible:false,pending:false}]));
 let connected=true;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const target=entry.target,card=targets.get(target);
   if(!connected||!card)continue;
   card.visible=entry.isIntersecting&&entry.intersectionRatio>0;
   if(!card.visible||card.pending||!target.isConnected)continue;
   card.pending=true;
   let started=false;
   const valid=()=>{
    if(!connected||!card.el.isConnected||sessionMismatch)return false;
    if(!narrow)return true;
    if(!card.visible)return false;
    // The scroll position can change before IntersectionObserver delivers the exit event.
    const rect=target.getBoundingClientRect();
    return rect.bottom>0&&rect.top<window.innerHeight+phoneLead&&rect.right>0&&rect.left<window.innerWidth;
   };
   const finish=()=>{
    card.pending=false;
    if(!started&&connected&&card.visible&&target.isConnected&&!sessionMismatch){
     // Refresh a previously intersecting target when layout beat the observer callback.
     card.visible=false;observer.unobserve(target);observer.observe(target);
    }
   };
   queuePreview(()=>{
    started=true;observer.unobserve(target);targets.delete(target);return load(card.el);
   },valid).then(finish,finish);
  }
 },{rootMargin:narrow?'0px 0px '+phoneLead+'px 0px':'100px',threshold:0.001});
 targets.forEach((card,target)=>observer.observe(target));
 return {disconnect(){connected=false;observer.disconnect();targets.clear();}};
}
let agendaObserver=null,desktopCalendarObserver=null;
function hydrateAgendaThumbs(){agendaObserver?.disconnect();agendaObserver=null;const nodes=[...root.querySelectorAll('[data-agenda-thumb]')];const load=async el=>{try{const v=await calendarPreviewData(el);if(!el.isConnected||sessionMismatch||!v?.image)return;const img=el.querySelector('img');img.decoding='async';img.src=v.image;img.hidden=false;el.querySelector('span').hidden=true;el.title=v.label||'Saved artwork';}catch(ex){thumbnailUnavailable(el,'Open the post to retry the preview.');}};agendaObserver=observeCardArtwork(nodes,load,view==='home'?160:0);}
// One byte budget for rendered cards and saved submission previews. Source images
// still have their own short-lived cache; neither cache writes to the device.
const renderedPreviewCache=M.previewImageCache({limit:24,maxBytes:1024*1024,ttl:90000});
function clearReceiptPreviews(){renderedPreviewCache.clear(key=>key.startsWith('receipt:'));}
function clearPrivatePreviewImages(){privatePreviewImages.clear();renderedPreviewCache.clear();}
window.addEventListener('pagehide',clearPrivatePreviewImages);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPrivatePreviewImages();});

const queuePreview=M.previewQueue(2);
function backgroundPreview(el,run){return queuePreview(run,()=>el.isConnected&&!sessionMismatch);}
function cachedRenderedPreview(key,create){
 if(document.hidden||sessionMismatch||sessionIssue)return create();
 return renderedPreviewCache.get(key,create,v=>v.image?2*(key.length+v.image.length+(v.text||'').length+(v.label||'').length):0);
}
function previewThumbnail(canvas,releaseSource=false){const out=document.createElement('canvas'),scale=Math.min(1,480/Math.max(canvas.width,canvas.height));try{out.width=Math.max(1,Math.round(canvas.width*scale));out.height=Math.max(1,Math.round(canvas.height*scale));out.getContext('2d').drawImage(canvas,0,0,out.width,out.height);return out.toDataURL('image/jpeg',0.72);}finally{out.width=out.height=1;if(releaseSource)canvas.width=canvas.height=1;}}
async function campaignLogo(x,readImage=loadMedia){const id=M.validLogoId(x?.identity?.logoId);return id?(await readImage(id)).image:null;}
async function savedPostCanvas(x,d,previewBrand=brand(x),maxEdge,readImage=loadMedia){
 const o=M.promotionOptions(x,d,d.kind),A=window.DTRMSArt,canvas=document.createElement('canvas'),useLogo=o.postImageMode!=='Image only'||!d.imageId,[image,logo]=await Promise.all([d.imageId?readImage(d.imageId).then(result=>result.image):null,useLogo?campaignLogo(x,readImage):null]),design={...A.defaults(x,previewBrand),format:o.postFormat,theme:o.postTheme,fit:o.postImageFit,cta:M.promotionArtworkCTA(x,o.postPhase)};
 if(image&&o.postImageMode==='Image only')A.drawImageOnly(canvas,o.postFormat,o.postTheme,image,o.postImageFit,maxEdge);else A.draw(canvas,design,image,logo,maxEdge);
 return canvas;
}
async function calendarPreviewData(el){
 if(sessionMismatch)throw Error('Sign in with the original account before opening previews.');
 const {campaign,draft,receipt,snapshot}=el.dataset,x=state.campaigns.find(z=>z.id===campaign),d=x?.drafts.find(z=>z.id===draft);
 if(receipt&&snapshot==='yes'){
  try{
   const receiptId=calendarRecords.find(row=>row.key===receipt)?.receipt?.id;
   const read=async()=>{
    const r=await request('dtrms_pub_preview',{key:receipt});
    return {image:r.image||'',text:r.text||'',label:r.video?'Submitted video cover (not a video frame); check Buffer for live content.':'Artwork and caption at submission; later Buffer edits are not reflected.'};
   };
   const saved=await (receiptId?cachedRenderedPreview('receipt:'+JSON.stringify([receipt,receiptId]),read):read());
   if(saved.image||!d)return saved;
  }catch(ex){if(sessionMismatch||!d||![404,400].includes(ex.httpStatus))throw ex;}
  // A missing submission snapshot is never replaced in the cache by today's draft.
 }
 if(!d||!M.promotionProfile(d.kind))return {image:'',text:'',label:'No saved preview. Open Buffer to see the queued post.'};
 if(sessionMismatch)throw Error('Sign in with the original account before opening previews.');
 const campaignCopy={id:x.id,name:x.name,type:x.type,genre:x.genre,date:x.date,identity:x.identity},draftCopy={...d,post:{...d.post}},previewBrand=brand(x),o=M.promotionOptions(x,d,d.kind),caption=M.publicCaption(d)||'';
 // Cache only the rendered image, not wording or post identity. Each preview
 // receives its own caption; identical artwork across reused drafts shares work.
 const key=JSON.stringify(['draft-art',campaignCopy,d.imageId||'',previewBrand,o.postFormat,o.postTheme,o.postPhase,o.postImageMode,o.postImageFit]);
 const v=await cachedRenderedPreview(key,async()=>{const canvas=await savedPostCanvas(campaignCopy,draftCopy,previewBrand,480,loadPreviewImage);try{return {image:canvas.toDataURL('image/jpeg',.72)};}finally{canvas.width=canvas.height=1;}});
 return {...v,text:caption,label:receipt?'Current draft only — not a verified copy of the queued post.':isMusicKind(d.kind)?'Planned video cover and wording.':'Current planned artwork and wording.'};
}
async function loadCalendarPreview(el){
 if(el.dataset.loaded)return;el.dataset.loaded='loading';const status=el.querySelector('.ms-cal-status');status.textContent='Loading preview…';
 try{const v=await backgroundPreview(el,()=>calendarPreviewData(el));if(!el.isConnected||sessionMismatch||!v){delete el.dataset.loaded;return;}for(const img of el.querySelectorAll('img')){if(v.image){img.decoding='async';img.src=v.image;img.hidden=false;}}if(v.image)el.querySelector('.ms-cal-thumb span').hidden=true;el.querySelector('.ms-cal-caption').textContent=v.text;status.textContent=v.label;el.dataset.loaded='yes';}catch(ex){if(el.isConnected){status.textContent='Preview unavailable. Close and reopen the preview to retry, or open the saved draft or Buffer.';delete el.dataset.loaded;}}}
function hydrateCalendarPreviews(){if(front){hydrateAgendaThumbs();return;}desktopCalendarObserver?.disconnect();const items=[...root.querySelectorAll('.ms-calendar-days .ms-cal-preview')];if(typeof IntersectionObserver!=='undefined'){desktopCalendarObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){desktopCalendarObserver?.unobserve(entry.target);loadCalendarPreview(entry.target);}}, {rootMargin:'100px'});items.forEach(el=>desktopCalendarObserver.observe(el));}else items.slice(0,12).forEach(loadCalendarPreview);}
function toggleCalPreview(el,open){el.querySelector('.ms-cal-pop').hidden=!open;el.querySelector('.ms-cal-thumb').setAttribute('aria-expanded',String(open));if(open)loadCalendarPreview(el);}
root.addEventListener('pointerover',ev=>{if(ev.pointerType!=='mouse')return;const el=ev.target.closest('.ms-cal-preview');if(el&&!el.contains(ev.relatedTarget))toggleCalPreview(el,true);});
root.addEventListener('pointerout',ev=>{const el=ev.target.closest('.ms-cal-preview');if(el&&!el.contains(ev.relatedTarget)&&el.dataset.pinned!=='yes')toggleCalPreview(el,false);});
root.addEventListener('click',ev=>{const b=ev.target.closest('.ms-cal-thumb');if(!b)return;const el=b.closest('.ms-cal-preview'),pin=el.dataset.pinned!=='yes';el.dataset.pinned=pin?'yes':'no';toggleCalPreview(el,pin);});
// Background reads must not reconstruct an active form or native help/confirmation dialog.
let calendarDeferred=false,calendarRefreshTimer=null;
function calendarCanRender(){return (['publishing','daily','weekly','home','studio','batch'].includes(view)||front&&['campaigns','overview'].includes(view))&&!modal&&!root.querySelector('form[data-edited],form[data-update-edited],dialog[open]')&&!adviceEdited()&&!(front&&root.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select,[contenteditable=true]'));}
function queueDeferredCalendar(){
 if(!calendarDeferred||calendarRefreshTimer!==null)return;
 calendarRefreshTimer=setTimeout(()=>{calendarRefreshTimer=null;if(!calendarDeferred||calendarBusy||!calendarCanRender())return;
 const focused=document.activeElement,action=root.contains(focused)?focused?.dataset?.action:'';
 render();
 if(action){const target=[...root.querySelectorAll('[data-action]')].find(b=>b.dataset.action===action&&!b.disabled&&!b.hidden);target?.focus({preventScroll:true});}
 },220);
}
root.addEventListener('focusout',queueDeferredCalendar);
root.addEventListener('close',queueDeferredCalendar,true);
// A later list response is not a cancellation. Keep the exact confirmed
// record if an overlapping history request omitted it or still shows it pending.
function rememberBufferReceipt(record,session,channelId){
 if(sessionMismatch||!record?.receipt?.id||record.receipt.state!=='queued'||record.campaign!==session.campaign||record.draft!==session.draft||record.channelId!==channelId||!M.calendarSnapshot({items:[record],limited:false}))return;
 recentBufferReceipts.set(record.key,record);
 const existing=calendarRecords.findIndex(r=>r.key===record.key);
 if(existing<0)calendarRecords.push(record);else calendarRecords[existing]=record;
}
function applyCalendarSnapshot(value){
 const snapshot=M.calendarSnapshot(value);
 if(!snapshot){calendarLoaded=false;calendarLimited=true;throw Error('Publishing history response was incomplete. Previous records retained; check again before publishing.');}
 const items=new Map(snapshot.items.map(row=>[row.key,row]));
 for(const [key,local] of recentBufferReceipts){
  const row=items.get(key);
  if(row?.receipt?.id===local.receipt.id&&(Date.parse(row.receipt.checkedAt)||0)>=(Date.parse(local.receipt.checkedAt)||0))recentBufferReceipts.set(key,row);
  else items.set(key,local);
 }
 calendarRecords=[...items.values()];calendarLoaded=true;calendarLimited=snapshot.limited;bufferConfigured=typeof value.bufferConfigured==='boolean'?value.bufferConfigured:null;
}
function bufferFigures(r){
 if(r?.status!=='sent'||!r.bufferCounts)return '';
 const labels={impressions:'Impressions',reach:'Reach',views:'Views',reactions:'Reactions',comments:'Comments',shares:'Shares',reposts:'Reposts',saves:'Saves',clicks:'Post clicks'};
 const parts=Object.entries(labels).filter(([k])=>Number.isSafeInteger(r.bufferCounts[k])&&r.bufferCounts[k]>0).map(([k,label])=>label+' '+r.bufferCounts[k].toLocaleString());
 if(!parts.length)return '';
 return '<p class="ms-muted"><strong>Buffer</strong> · '+parts.join(' · ')+'<br><small>'+e(r.metricsUpdatedAt?'Updated '+calendarDate(r.metricsUpdatedAt):'Collected '+calendarDate(r.countsAt))+'</small></p>';
}
let bufferStatsBusy=false;
const bufferStatsTried=new Set();
async function collectBufferFigures(){
 if(bufferStatsBusy||calendarLimited||!calendarLoaded||view!=='publishing')return;
 const now=Date.now(),day=86400000;
 const due=calendarRecords.filter(({key,receipt:r})=>{
  const age=now-Date.parse(r?.sentAt);
  return r?.id&&r.status==='sent'&&r.delivery==='automatic'&&age>=day&&age<=30*day&&!bufferStatsTried.has(key)&&!(Date.parse(r.checkedAt)>now-day);
 }).sort((a,b)=>(Date.parse(a.receipt.checkedAt)||0)-(Date.parse(b.receipt.checkedAt)||0)).slice(0,3);
 if(!due.length)return;
 bufferStatsBusy=true;
 try{
  for(const item of due){
   if(view!=='publishing'||modal||calendarBusy||publishingBusy||busy||dirty||err||sessionMismatch||document.hidden)break;
   bufferStatsTried.add(item.key);
   await refreshSavedReceipt(item);
  }
 }catch{/* Keep saved figures until a later check succeeds. */}
 finally{bufferStatsBusy=false;if(view==='publishing'&&calendarCanRender())render();}
}
async function calendarLoad(collectFigures=true){if(calendarBusy)return;calendarBusy=true;calendarError='';clearReceiptPreviews();if(calendarCanRender())render();try{const r=await request('dtrms_pub_calendar',{});applyCalendarSnapshot(r);}catch(ex){calendarLoaded=false;calendarError=recoveryAdvice('publishing-read').next+' Technical details: '+ex.message;}finally{calendarBusy=false;if(calendarCanRender())render();else{calendarDeferred=true;status();queueDeferredCalendar();}if(collectFigures)void collectBufferFigures();}}
function dueCalendarChecks(){
 if(!calendarLoaded||calendarLimited||calendarBusy)return [];
 const rows=M.publishingRows(state.campaigns,calendarRecords).filter(r=>!calendarCampaignFilter||r.campaign===calendarCampaignFilter);
 return M.dueBufferChecks(rows);
}
function calendarBulkButton(){const items=dueCalendarChecks();return items.length?btn('Check due Buffer posts ('+items.length+')','calendar-bulk-check','quiet'):'';}
async function refreshSavedReceipt(item){
 const id=item?.receipt?.id;if(!id)throw Error('No confirmed Buffer post reference is available.');
 const r=await request('dtrms_pub_refresh',{key:item.key});
 if(!r?.receipt||r.receipt.id!==id||typeof r.receipt.state!=='string'||!r.receipt.state)throw Error('Buffer did not confirm this post reference.');
 const latest=calendarRecords.find(z=>z.key===item.key);
 if(!latest||latest.receipt?.id!==id)throw Error('The saved publishing reference changed. Reload the calendar.');
 latest.receipt=r.receipt;item.receipt=r.receipt;if(recentBufferReceipts.has(item.key))recentBufferReceipts.set(item.key,latest);clearReceiptPreviews();return r.receipt;
}
async function calendarBulkCheck(){
 const items=dueCalendarChecks();if(!items.length||busy||dirty||err||publishingBusy||sessionMismatch)return;
 calendarBusy=true;calendarError='';
 show('Checking due Buffer posts','<p>Checking saved Buffer references only. Nothing will be sent or scheduled.</p><p data-bulk-status role="status">Starting…</p><progress data-bulk-progress value="0" max="'+items.length+'" aria-label="Publishing checks completed"></progress><div data-bulk-results></div>',btn('Stop after this check','calendar-bulk-stop','quiet'),{lesson:false,simpleGuide:true,statusCheck:true,bulkChecking:true});
 const ref=modal,results=[];let failure='',stopped=false;
 const resultMarkup=()=>results.map(r=>'<article class="ms-bulk-result"><strong>'+e(r.kind)+'</strong><small>'+e(r.campaignName)+(r.channel?' · '+e(r.channel):'')+'</small><span class="ms-publish-state ms-publish-'+e(r.status)+'">'+e(pubLabels[r.status]||'Status not confirmed')+'</span></article>').join('');
 try{
  for(const row of items){
   if(modal!==ref||ref.bulkStop||sessionMismatch){stopped=true;break;}
   const item=calendarRecords.find(z=>z.key===row.key&&z.receipt?.id===row.receipt?.id);
   if(!item){failure='The saved publishing reference changed. Reload the calendar.';break;}
   const status=root.querySelector('[data-bulk-status]');if(status)status.textContent='Checking '+(results.length+1)+' of '+items.length+' · '+row.kind;
   try{const receipt=await refreshSavedReceipt(item);results.push({...row,status:M.publicationStatus(receipt)});}catch(ex){failure=ex.message||'Could not contact Buffer.';break;}
   if(modal===ref){const bar=root.querySelector('[data-bulk-progress]'),list=root.querySelector('[data-bulk-results]');if(bar)bar.value=results.length;if(list)list.innerHTML=resultMarkup();}
  }
 }finally{
  calendarBusy=false;if(failure)calendarError=failure;
  if(modal===ref){render();const remaining=items.length-results.length;show(failure?'Buffer checks paused':stopped&&remaining?'Buffer checks stopped':'Buffer checks finished','<p><strong>'+results.length+' of '+items.length+' references checked.</strong> Nothing was sent or scheduled.</p>'+resultMarkup()+(remaining?'<p>'+remaining+' not checked. Their previous saved status was retained.</p>':'')+(failure?'<details><summary>What happened?</summary><p>'+e(failure)+'</p></details>':'')+'<p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer</a></p>',btn('Done','close','primary'),{lesson:false,simpleGuide:true,statusCheck:true});}
  else if(calendarCanRender())render();else{calendarDeferred=true;queueDeferredCalendar();}
 }
}
async function calendarRefresh(key,weeklyPost=''){
 if(calendarBusy)return;
 const item=calendarRecords.find(r=>r.key===key);if(!item?.receipt?.id){studioAlert('No confirmed Buffer post reference is available.');return;}
 const back=weeklyPost?btn('Back to weekly review','dex-week-queue','primary'):btn('Done','close','primary');
 calendarBusy=true;calendarError='';
 show('Checking Buffer status','<p role="status" aria-live="polite" aria-busy="true">Checking the latest status of this post…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,statusCheck:true});
 const ref=modal;let failure='';
 try{
  await refreshSavedReceipt(item);
 }catch(ex){failure=ex.message||'Could not contact Buffer.';calendarError=failure;}
 finally{
  calendarBusy=false;
  if(modal===ref){
   render();
   if(failure)show('Could not check Buffer','<p>Your previous saved status has been kept.</p><details><summary>What happened?</summary><p>'+e(failure)+'</p></details><p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer</a></p>',weeklyPost?back:btn('Try again','calendar-refresh:'+key,'primary')+btn('Done','close','quiet'),{lesson:false,simpleGuide:true,statusCheck:true});
   else{const r=item.receipt,status=M.publicationStatus(r);show('Buffer status updated','<p><strong>'+e(pubLabels[status]||'Status not confirmed')+'</strong></p><p>'+e(weeklyPost||item.channel||r.channel||item.kind||'Social post')+'</p>'+bufferFigures(r)+'<p>Checked '+e(calendarDate(r.checkedAt))+'</p>'+(r.sentAt?'<p>Sent: '+e(calendarDate(r.sentAt))+'</p>':r.dueAt?'<p>Scheduled: '+e(calendarDate(r.dueAt))+'</p>':'')+'<p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">View in Buffer</a></p>',back,{lesson:false,simpleGuide:true,statusCheck:true});}
  }else if(!modal)render();
 }
}
async function calendarManual(arg){await recordPhonePublication(arg);}
function calendarOpenDraft(arg){const [cid,did]=arg.split('|'),x=state.campaigns.find(c=>c.id===cid),d=x?.drafts.find(d=>d.id===did);if(!d)return;current=cid;if(M.promotionProfile(d.kind)){const status=phoneStatus(x,d);if(status.protected||!status.known){phonePostPreview(d.id,true);return;}}go('content');draftForm(d.kind,d);}

function weeklyData(){return M.weeklyReview(state.campaigns,calendarRecords,M.today(),calendarLoaded);}
function weeklyBufferData(w){
 return w.loaded&&!calendarLimited?M.weeklyBuffer(state.campaigns,calendarRecords,w.start):null;
}
function weeklyBufferRange(b){return date(b.from)+' – '+date(b.to);}
function weeklyBufferCoverage(b){
 return b.counted+' of '+b.sent+' automatic Buffer '+(b.sent===1?'post has':'posts have')+' saved figures.';
}
function weeklyNoLead(b){
 if(!b)return 'Check the publishing calendar before comparing results.';
 if(!b.sent)return 'No confirmed automatic Buffer posts last week. Manual posts aren’t included.';
 if(!b.counted)return 'No results saved yet. Refresh the figures rather than treating missing data as zero.';
 if(b.eligible<2)return 'Not enough posts with comparable clicks and impressions yet.';
 return 'No clear leader. Results may be tied or there may not be enough posts on the same account in the same format.';
}
function weeklyBufferLines(w){
 const b=weeklyBufferData(w);
 if(!b)return [weeklyNoLead(b)];
 return [weeklyBufferRange(b)+' · '+weeklyBufferCoverage(b),...b.leaders.slice(0,5),
  b.leaders.length?'Try a different opening on a similar new post and compare the results.':weeklyNoLead(b),
  'Totals are cumulative and come from saved Buffer figures. Post clicks aren’t necessarily website visits. Only compare the same account and format (at least 100 impressions and a reported click count; an unavailable figure is not a zero).'];
}
async function bufferMetricsSettings(mode=''){
 if(publishingBusy||modal?.working)return;
 const options={lesson:false,simpleGuide:true,mobileSheet:front};
 if(!mode&&modal&&!await close())return;
 show('Automatic Buffer figures','<p role="status">Checking collection settings…</p>',btn('Close','close','quiet'),options);
 const ref=modal;ref.working=true;
 try{
  const r=await request('dtrms_pub_metrics_settings',{mode});
  if(modal!==ref)return;
  if(typeof r.enabled!=='boolean'||typeof r.connected!=='boolean')throw Error('Collection settings are unavailable.');
  const intro='<p>Let WordPress check up to three recent Buffer posts a day, even when Studio is closed. This only reads figures. It never sends posts.</p>';
  const limit='<p>Buffer figures are experimental and vary by network. Post clicks are not necessarily visits to your website. Your saved campaign totals aren’t changed.</p>';
  const last=r.last?'<p><strong>Last check:</strong> '+e(calendarDate(r.last))+' · '+(r.outcome==='unavailable'?'Buffer couldn’t finish the check. Saved figures were kept.':(Number(r.checked)||0)+' checked.')+'</p>':'';
  show('Automatic Buffer figures','<p role="status"><strong>'+(!r.connected?'Buffer is not connected':r.enabled?'Collection is on':'Collection is off')+'</strong></p>'+intro+limit+last,
   (r.enabled?btn('Pause automatic collection','buffer-figures:off','primary'):r.connected?btn('Turn on automatic collection','buffer-figures:on','primary'):btn('Connect Buffer','pub-setup','primary'))+btn('Close','close','quiet'),options);
 }catch(ex){if(modal===ref)show('Automatic Buffer figures','<p role="status">'+e(ex.message)+'</p>',btn('Check settings again','buffer-figures','primary')+btn('Close','close','quiet'),options);}
 finally{ref.working=false;}
}
let weeklyFiguresNotice={week:'',text:''};
function weeklyFiguresControls(w){
 if(!w.loaded||calendarLimited)return '';
 const b=M.weeklyBuffer(state.campaigns,calendarRecords,w.start);
 const setting=bufferConfigured===true?btn('Automatic Buffer figures','buffer-figures','quiet'):'';
 const refresh=b.sent?btn('Refresh last week’s figures','dex-week-figures','quiet',calendarBusy||bufferStatsBusy?'disabled':''):'';
 if(!refresh&&!setting)return '';
 return '<details class="ms-dex-figure-tools" data-tool-group="dex-figures"><summary>Buffer figure tools</summary><div class="ms-dex-figure-actions">'+refresh+setting+'</div>'+
 (refresh?'<p id="ms-dex-figures-status" role="status">'+e(weeklyFiguresNotice.week===w.start?weeklyFiguresNotice.text:'')+'</p>':'')+'</details>';
}
async function dexRefreshWeeklyFigures(){
 if(view!=='weekly'||modal||calendarBusy||bufferStatsBusy||!calendarLoaded||calendarLimited||busy||dirty||err||publishingBusy||sessionMismatch)return;
 const week=weeklyData().start,ready=M.weeklyBufferRefreshRows(calendarRecords,week),items=ready.slice(0,5);
 const notice=text=>{
  weeklyFiguresNotice={week,text};
  const status=root.querySelector('#ms-dex-figures-status');
  if(view==='weekly'&&status)status.textContent=text;
 };
 if(!items.length){notice('No posts to refresh now. Recently checked posts can be refreshed after ten minutes.');return;}
 const button=root.querySelector('[data-action="dex-week-figures"]'),wasFocused=document.activeElement===button;
 if(button)button.disabled=true;
 calendarBusy=bufferStatsBusy=true;
 let checked=0,updated=0,failed=false;
 try{
  for(const item of items){
   if(view!=='weekly'||modal||weeklyData().start!==week||sessionMismatch||busy||dirty||err||publishingBusy||document.hidden)break;
   notice('Checking post '+(checked+1)+' of '+items.length+'…');
   const before=item.receipt.countsAt;
   try{
    const r=await refreshSavedReceipt(item);
    checked++;
    if(r.status==='sent'&&r.delivery==='automatic'&&r.countsAt&&r.countsAt!==before)updated++;
   }catch{failed=true;break;}
  }
  const remaining=ready.length-checked;
  notice('Checked '+checked+' '+(checked===1?'post':'posts')+'; '+updated+' '+(updated===1?'has':'have')+' newly saved figures.'+
   (failed?' A Buffer check didn’t complete. Existing figures were kept.':remaining?' '+remaining+' '+(remaining===1?'post is':'posts are')+' still to check.':''));
 }finally{
  calendarBusy=bufferStatsBusy=false;
  if(calendarCanRender()){
   const restore=wasFocused&&(document.activeElement===button||document.activeElement===document.body)&&view==='weekly';
   render();
   if(restore)root.querySelector('[data-action="dex-week-figures"]')?.focus({preventScroll:true});
  }else{calendarDeferred=true;queueDeferredCalendar();}
 }
}
let backgroundBusy=false,backgroundCopy=cfg.background||{},backgroundOpen=false,backgroundNotice='';
function dexCurrentBackgroundItems(){
 return (backgroundCopy.items||[]).filter(i=>i.date>=M.today()&&state.campaigns.some(c=>c.id===i.id&&c.name===i.name&&c.date===i.date&&(!i.type||c.type===i.type)&&!c.nativeProductId));
}
const dexCaptionKinds={Facebook:'Facebook post',Instagram:'Instagram post',Story:'Instagram / Facebook Story',TikTok:'TikTok video'};
function dexSavedCaption(x,kind){
 return x?.drafts.find(d=>d.kind===kind&&d.dexBackground===true);
}
function dexCaptionLocked(x,d){
 return !!(d.approved||d.manualPublishedOn||d.manualHandoffAt||M.manualReminder(d)||calendarRecords.some(r=>r.campaign===x.id&&r.draft===d.id));
}
function dexCaptionActions(item,platform,copy){
 if(!copy)return '';
 const key=item.id+'|'+platform,x=state.campaigns.find(c=>c.id===item.id),saved=dexSavedCaption(x,dexCaptionKinds[platform]);
 const locked=saved&&dexCaptionLocked(x,saved);
 const label=locked?'View saved '+platform+' post':saved?'Continue '+platform+' draft':'Use '+platform+' caption';
 const note=saved?'<small>'+(locked?'Saved post · view only here':'Draft saved · your edits are kept')+'</small>':'';
 return '<p>'+e(copy)+'</p>'+note+btn(label,'dex-draft:'+key,'primary')+btn('Copy '+platform+' caption','dex-copy:'+key,'quiet');
}
async function dexOpenCaption(arg){
 const [cid,platform]=arg.split('|');
 if(!Object.hasOwn(dexCaptionKinds,platform)||view!=='weekly'||modal)return;
 if(busy||dirty||err||sessionMismatch||publishingBusy||mediaSaving||backgroundBusy){studioAlert('Finish the current action before opening a draft.');return;}
 const x=state.campaigns.find(c=>c.id===cid),item=dexCurrentBackgroundItems().find(i=>i.id===cid);
 const copy=platform==='Facebook'?item?.copy:item?.social?.[platform];
 if(!x||typeof copy!=='string'||!copy.trim()){studioAlert('This caption is no longer available. Refresh the background captions and try again.');return;}
 const kind=dexCaptionKinds[platform],saved=dexSavedCaption(x,kind);
 backgroundOpen=true;
 if(saved){
  if(dexCaptionLocked(x,saved)){current=x.id;await phonePostPreview(saved.id,true);}
  else if(calendarBusy)studioAlert('Publishing records are still loading. Try opening the draft again in a moment.');
  else await resumeSavedDraft(x.id+'|'+saved.id);
  return;
 }
 if(x.drafts.length>=100){studioAlert('Draft limit reached. Remove an unused draft before preparing another.');return;}
 current=x.id;
 instagramForm(kind==='TikTok video'?{videoCaption:copy,dexCaption:true}:{text:copy,dexCaption:true},kind,true);
 modal.phoneIndividual=true;
 modal.dexNewDraft=true;
}
const dexBackgroundBatchLabel='Dex background captions';
function dexBatchChoices(x,item){
 const phase=x.date>M.today()?M.instagramPhases[0]:M.instagramPhases[1];
 return Object.entries(dexCaptionKinds).flatMap(([platform,kind])=>{
  const value=platform==='Facebook'?item.copy:item.social?.[platform];
  const text=typeof value==='string'?value.trim():'';
  if(!text||text.length>2200||M.captionIssue(text,phase)||x.drafts.some(d=>d.kind===kind&&!d.contactId))return [];
  return [{platform,kind,text,phase}];
 });
}
function dexBackgroundBatchAction(item){
 const x=state.campaigns.find(c=>c.id===item.id);
 if(!x)return '';
 const batch=M.batchGroups(x).find(g=>g.label===dexBackgroundBatchLabel&&g.items.every(d=>d.dexBackground===true));
 const available=dexBatchChoices(x,item).length>0;
 return (available?btn('Review captions together','dex-batch:'+item.id,'primary'):'')+(batch?btn('Open saved caption group','flow-open:'+x.id+'|'+batch.id,available?'quiet':'primary'):'');
}
function dexBatchCard({platform,text},link){
 const guide={Facebook:'Add the saved campaign link if you want it in the post.',Instagram:'For a clickable destination, check the linked profile.',Story:'Add the link sticker in the social app.',TikTok:'Check the profile or a supported link field.'};
 return '<article class="ms-dex-caption-card"><label class="ms-task"><input type="checkbox" name="platform" value="'+e(platform)+'" checked><strong>'+e(platform)+'</strong></label><p data-dex-caption-preview>'+e(text)+'</p><details><summary>Edit '+e(platform)+' caption</summary>'+area(platform+' public caption','caption_'+platform,text,'rows="4" maxlength="2200" data-dex-caption')+(link?'<p class="ms-muted">'+e(guide[platform])+'</p>':'')+(link&&platform==='Facebook'?btn('Add campaign link to Facebook','dex-batch-link','quiet'):'')+'</details></article>';
}
function dexBatchLink(){
 const ref=modal,f=root.querySelector('#ms-dex-caption-batch'),field=f?.elements.caption_Facebook;
 if(!ref?.dexBatchLink||!field||ref.dexBatchBusy)return;
 const status=f.querySelector('#ms-dex-caption-status'),text=field.value.trim();
 if(/https?:\/\//i.test(text)){status.textContent='Facebook already has a link. Check or replace it in the caption.';field.focus();return;}
 const withLink=[text,ref.dexBatchLink].filter(Boolean).join('\n\n');
 if(withLink.length>2200){status.textContent='Shorten the Facebook caption before adding the campaign link.';field.focus();return;}
 field.value=withLink;
 field.dispatchEvent(new Event('input',{bubbles:true}));
 status.textContent='Campaign link added to the Facebook caption.';
 field.focus();
}
function dexUpdateBatchCaption(field,form){
 const original=modal?.dexBatchChoices?.find(row=>'caption_'+row.platform===field.name);
 if(!original)return;
 const card=field.closest('.ms-dex-caption-card'),preview=card?.querySelector('[data-dex-caption-preview]');
 if(preview)preview.textContent=field.value;
 field.removeAttribute('aria-invalid');
 form.querySelector('#ms-dex-caption-status').textContent='';
 if(modal.dexBatchChoices.some(row=>form.elements['caption_'+row.platform]?.value!==row.text))form.dataset.edited='1';else delete form.dataset.edited;
}
function dexOpenBatch(id){
 if(view!=='weekly'||modal)return;
 if(busy||dirty||err||sessionMismatch||publishingBusy||mediaSaving||backgroundBusy){studioAlert('Finish the current action before preparing captions.');return;}
 const x=state.campaigns.find(c=>c.id===id),item=dexCurrentBackgroundItems().find(i=>i.id===id);
 const choices=x&&item?dexBatchChoices(x,item):[];
 if(!choices.length){studioAlert('No new captions are available. Saved posts are unchanged.');return;}
 backgroundOpen=true;
 const omitted=Object.values(dexCaptionKinds).filter(kind=>x.drafts.some(d=>d.kind===kind&&!d.contactId));
 const link=M.instagramLink(x.link),cards=choices.map(row=>dexBatchCard(row,link)).join('');
 show('Review Dex captions','<div class="ms-context-guide"><strong>'+e(x.name)+'</strong><p>Edit any caption, then save the selected platforms as one group of drafts. Nothing is approved or scheduled.</p>'+ (omitted.length?'<p>Already in this campaign and left unchanged: '+e(omitted.join(', '))+'.</p>':'')+'</div><form id="ms-dex-caption-batch"><div class="ms-autopilot-grid">'+cards+'</div><p class="ms-muted">Check each draft’s artwork. TikTok still needs a finished video.</p><p id="ms-dex-caption-status" role="status"></p>'+submit('Save selected drafts')+'</form>',btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,dexBatchId:id,dexBatchChoices:choices,dexBatchLink:link});
}
async function dexSaveBatch(f){
 const ref=modal,id=ref?.dexBatchId;
 if(!id||ref.dexBatchBusy||view!=='weekly'||busy||dirty||err||sessionMismatch||publishingBusy||mediaSaving||backgroundBusy)return;
 const data=new FormData(f),selected=new Set(data.getAll('platform')),expected=ref.dexBatchChoices.filter(row=>selected.has(row.platform));
 const status=f.querySelector('#ms-dex-caption-status');
 if(!expected.length){status.textContent='Choose at least one caption.';return;}
 const edits=new Map();
 for(const row of expected){
  const name='caption_'+row.platform,field=f.elements[name],text=String(data.get(name)||'').trim();
  const issue=!text?'Enter the public wording.':text.length>2200?'Use no more than 2,200 characters.':M.captionIssue(text,row.phase);
  if(issue){status.textContent=row.platform+': '+issue;field.closest('details').open=true;field.setAttribute('aria-invalid','true');field.focus();return;}
  edits.set(row.kind,text);
 }
 ref.dexBatchBusy=true;lockMediaForm(f,true);
 try{
  status.textContent='Checking saved publishing records…';
  const revision=state.revision||0;
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',{revision:String(revision)}));
  if(modal!==ref||!f.isConnected||view!=='weekly'||busy||dirty||err||sessionMismatch||publishingBusy||mediaSaving||backgroundBusy||revision!==(state.revision||0))return;
  if(!snapshot||snapshot.limited)throw Error('Publishing records are incomplete. No drafts were saved. Try again.');
  const x=state.campaigns.find(c=>c.id===id),item=dexCurrentBackgroundItems().find(i=>i.id===id);
  const choices=x&&item?dexBatchChoices(x,item):[];
  if(M.instagramLink(x?.link)!==ref.dexBatchLink||expected.some(row=>!choices.some(current=>JSON.stringify(current)===JSON.stringify(row))))throw Error('The campaign or saved posts changed. Close and review the current captions.');
  if(x.drafts.length+expected.length>100)throw Error('Draft limit reached. Select fewer captions.');
  const phase=expected[0].phase;
  const drafts=M.promotionBatch(x,brand(x),{kinds:expected.map(row=>row.kind),date:M.today(),phase,label:dexBackgroundBatchLabel,defaults:savedCreationDefaults(x)});
  if(drafts.length!==expected.length)throw Error('Could not prepare those captions. No drafts were saved.');
  for(const d of drafts){
   const text=edits.get(d.kind);
   if(d.kind==='TikTok video')d.videoCaption=text;else d.text=text;
   // Keep each verified caption; approving the first draft must not reseed it.
   d.batchMaster=false;d.batchWaiting=false;d.dexBackground=true;
  }
  current=id;
  x.drafts.push(...drafts);delete x.checked.c1;delete x.done.content;
  const batchId=drafts[0].batchId;
  await close(true);
  await confirmedChange(()=>openFlowBatch(id+'|'+batchId));
 }catch(ex){if(modal===ref)status.textContent=ex.message||'Could not save the selected captions.';}
 finally{ref.dexBatchBusy=false;if(f.isConnected)lockMediaForm(f,false);}
}
function dexBackgroundPanel(){
 const b=backgroundCopy,items=dexCurrentBackgroundItems();
 return '<details id="ms-dex-background" class="ms-panel"'+(backgroundOpen?' open':'')+'><summary>Dex · Background captions'+(b.mode?' · '+items.length+' ready':'')+'</summary><p>Dex prepares copy for up to three upcoming campaigns while Studio is closed. Review before use. Nothing is sent.</p><p id="ms-dex-background-status" role="status">'+e(backgroundNotice)+'</p>'+(b.mode?'<p>Next '+e(b.mode)+' check from '+e(date(b.next))+'</p>'+btn('Refresh captions now','dex-background:refresh')+(!items.length?'<p>No saved campaigns in this caption window.</p>':'')+items.map(i=>'<article class="ms-campaign-row"><div><strong>'+e(i.name)+'</strong><small>'+e(date(i.date))+'</small>'+dexBackgroundBatchAction(i)+dexCaptionActions(i,'Facebook',i.copy)+(i.social?'<details data-tool-group="dex-platforms-'+e(i.id)+'"><summary>Instagram, Story and TikTok</summary>'+['Instagram','Story','TikTok'].map(k=>dexCaptionActions(i,k,i.social[k])).join('')+'</details>':'')+btn('Check plan','dex-week-plan:'+i.id,'quiet')+'</div></article>').join('')+btn('Stop and clear captions','dex-background:off','quiet'):btn('Start weekly','dex-background:weekly')+btn('Start monthly','dex-background:monthly'))+'</details>';
}
async function dexBackgroundChange(mode){
 if(backgroundBusy)return;
 if(mode==='refresh'&&(busy||dirty||err)){studioAlert('Finish saving your campaign changes before refreshing captions.');return;}
 const button=root.querySelector('[data-action="dex-background:'+mode+'"]'),wasFocused=document.activeElement===button;
 const status=root.querySelector('#ms-dex-background-status');
 if(button)button.disabled=true;
 if(status)status.textContent=mode==='refresh'?'Refreshing captions…':'Updating background captions…';
 backgroundBusy=true;
 try{
  backgroundCopy=(await request('dtrms_background',{mode})).background||{};
  backgroundOpen=true;
  const count=dexCurrentBackgroundItems().length;
  backgroundNotice=mode==='refresh'?(count?'Captions refreshed from saved campaigns.':'No eligible saved campaigns in this caption window.'):mode==='off'?'Background captions stopped and cleared.':'Background captions started.';
  if(view==='weekly'&&!modal){
   render();
   if(wasFocused)(root.querySelector('[data-action="dex-background:'+mode+'"]')||root.querySelector('#ms-dex-background summary'))?.focus();
  }
 }catch(ex){if(status)status.textContent='';studioAlert(ex.message);}
 finally{backgroundBusy=false;if(button)button.disabled=false;}
}
function dexNext(w,records=calendarRecords,limited=calendarLimited,day=M.today()){
 if(!w.loaded||limited)return {calendar:'all',text:'Check the full publishing calendar first.'};
 if(w.issues.length)return {calendar:'check',text:'Check outstanding publishing issues before planning another post.'};
 const plans=M.autopilotPlan(state.campaigns,[],records,{start:day,days:7},savedCreationDefaults(null),day);
 const p=M.weeklyPick(plans,M.weeklyBuffer(state.campaigns,records,w.start).wins,day);
 if(!p)return {text:'Check your shop or add a campaign. No suitable gap found for a saved non-shop campaign.'};
 const kind=p.learned||p.platforms[0],timing=M.weeklyPromotionTiming(p);
 return {id:p.campaignId,day:p.date,kind,timing,token:[p.campaignId,p.date,kind,p.release].join('|'),
  text:timing.verb+' “'+p.title+'” on '+date(p.date)+' with a fresh '+kind+'.',
  why:p.evidence?'A post in this format led a comparable group for this campaign last week ('+p.evidence.clicks+' clicks from '+p.evidence.impressions+' impressions). Try a different opening.':p.release>=day?'This campaign is coming up and there’s room for another post in the saved plan.':'This campaign has an opening in the saved plan. The suggestion isn’t based on a proven winner for this campaign.' };
}
const dexWeekChanged='The weekly recommendation changed. Refresh Weekly review before preparing a draft.';
function verifyDexWeekPick(opts,records){
 if(!opts.weekPick)return;
 const day=M.today(),w=M.weeklyReview(state.campaigns,records,day,true);
 if(dexNext(w,records,false,day).token!==opts.weekPick)throw Error(dexWeekChanged);
 return w.start;
}
async function dexOpenWeekPick(token){
 if(view!=='weekly'||modal)return;
 const d=dexNext(weeklyData());
 if(!d.token||d.token!==token){studioAlert(dexWeekChanged);return;}
 await autopilotOpen({ids:[d.id],exactDay:d.day,platforms:[d.kind],weekPick:d.token});
}
function dexSavedWeekDraft(w){
 const saved=state.campaigns.flatMap(x=>x.drafts.filter(d=>d.dexReviewWeek===w.start&&M.promotionProfile(d.kind)).map(d=>({x,d,locked:dexCaptionLocked(x,d)})));
 return saved.find(r=>!r.locked)||saved.at(-1);
}
async function dexOpenSavedWeekDraft(arg){
 if(view!=='weekly')return;
 const [cid,did]=arg.split('|'),x=state.campaigns.find(c=>c.id===cid),d=x?.drafts.find(d=>d.id===did);
 if(!d||!M.promotionProfile(d.kind)||d.dexReviewWeek!==weeklyData().start){studioAlert('This draft is no longer in the current weekly review. Look in Content Studio.');return;}
 if(dexCaptionLocked(x,d)){if(await close()){current=x.id;await phonePostPreview(d.id,true);}return;}
 if(calendarBusy){studioAlert('Publishing records are still loading. Try opening the draft again in a moment.');return;}
 await resumeSavedDraft(x.id+'|'+d.id,true);
}
function dexWeekWinCard(b){
 const top=b?.wins[0];
 if(!top)return '<p>'+e(weeklyNoLead(b))+'</p>';
 const example=top.hasPreview&&top.key?btn('View submitted post','dex-week-example:'+top.key,'quiet'):'';
 const supporting=b.leaders.length>1?'<details><summary>Other leading posts</summary><ul>'+b.leaders.slice(1,5).map(line=>'<li>'+e(line)+'</li>').join('')+'</ul></details>':'';
 return '<div class="ms-dex-week-evidence"><strong>'+e(top.name)+'</strong><p>'+e(top.kind+(top.channel?' · '+top.channel:'')+' · '+date(top.day))+'</p><p class="ms-dex-week-count">'+e(top.clicks+' post clicks from '+top.impressions+' impressions')+'</p><small>'+e('Highest click rate among '+top.peers+' comparable posts on the same account in this format.')+'</small>'+example+supporting+'</div>';
}
async function dexWeekExample(key){
 if(view!=='weekly'||modal||calendarBusy||sessionMismatch)return;
 const b=weeklyBufferData(weeklyData()),win=b?.wins[0];
 if(!win||!win.hasPreview||win.key!==key)return;
 const footer=btn('Back to weekly review','close','quiet');
 show('What worked last week','<p role="status">Opening the saved submission…</p>',footer,{lesson:false,simpleGuide:true,mobileSheet:front});
 const ref=modal;
 try{
  const post=await request('dtrms_pub_preview',{key});
  if(modal!==ref||view!=='weekly')return;
  const image=typeof post?.image==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(post.image)?post.image:'';
  const text=typeof post?.text==='string'?post.text:'';
  if(!image&&!text)throw Error('No submission preview was saved.');
  show('What worked last week','<p><strong>'+e(win.name)+'</strong> · '+e(win.kind)+'</p><p class="ms-muted">'+(post.video?'Saved cover and caption, not playback or a live copy.':'Artwork and caption saved when Studio submitted the post. Later platform edits aren’t reflected.')+'</p>'+(image?'<img class="ms-dex-example-image" src="'+e(image)+'" alt="Saved submitted artwork">':'')+(text?'<p class="ms-phone-caption">'+e(text)+'</p>':''),footer,{lesson:false,simpleGuide:true,mobileSheet:front});
 }catch{if(modal===ref)show('What worked last week','<p>The saved submission is unavailable. The weekly figures are unchanged.</p>',footer,{lesson:false,simpleGuide:true,mobileSheet:front});}
}
function dexWeekCoverageDetails(b){
 if(!b)return '';
 const partial=b.counted-b.eligible,missing=b.sent-b.counted;
 const rows=b.sent?'<ul class="ms-dex-coverage" aria-label="Last week’s figure coverage">'+
  '<li><strong>'+b.eligible+'</strong> '+(b.eligible===1?'meets':'meet')+' the comparison requirements</li>'+
  '<li><strong>'+partial+'</strong> '+(partial===1?'has saved figures but doesn’t meet':'have saved figures but don’t meet')+' the requirements</li>'+
  '<li><strong>'+missing+'</strong> '+(missing===1?'has':'have')+' no saved figures</li></ul>':'';
 const reasons={'no-figures':'No figures saved yet.','content-mismatch':'The published post didn’t match the submitted version.','missing-context':'The campaign, account or post format isn’t available.','no-impressions':'Impressions weren’t reported.','no-clicks':'Clicks weren’t reported.','inconsistent':'The saved click count is higher than the impression count.','low-impressions':'Fewer than 100 impressions.','no-peer':'No other eligible post on the same account in this format.'};
 const omitted=b.excluded.length-8;
 const posts=b.excluded.length?'<details class="ms-dex-exclusions" data-tool-group="dex-week-exclusions"><summary>Which posts weren’t compared?</summary>'+
  '<ul aria-label="Posts not compared">'+b.excluded.slice(0,8).map(row=>'<li><strong>'+e(row.name)+'</strong><small>'+e([row.kind,row.channel,date(row.day)].filter(Boolean).join(' · '))+'</small><span>'+e(reasons[row.reason])+'</span></li>').join('')+'</ul>'+
  (omitted>0?'<p class="ms-muted">Showing the latest eight; '+omitted+' more '+(omitted===1?'post isn’t':'posts aren’t')+' listed.</p>':'')+'</details>':'';
 return '<details class="ms-dex-week-details" data-tool-group="dex-week-coverage"><summary>How Dex compares posts</summary>'+rows+posts+
  '<p>Dex compares posts on the same account in the same format. Each post needs at least 100 impressions and a reported click count. It excludes known mismatches with the submitted post.</p>'+
  '<p>A missing figure does not mean zero. Buffer sometimes returns zero for an unreported figure, so new checks leave those zeros out. For missing social figures, check the platform’s own report. For website visits, check your website analytics.</p></details>';
}
function dexWeekCard(w){
 const d=dexNext(w),b=weeklyBufferData(w),saved=w.loaded&&!calendarLimited?dexSavedWeekDraft(w):null;
 const resume=saved&&!saved.locked,dateLabel=saved?.d.packageDate?' · '+date(saved.d.packageDate):'';
 const different=d.id&&(!saved||d.id!==saved.x.id||d.kind!==saved.d.kind||d.day!==saved.d.packageDate);
 const recommendation='<p>'+e(d.text)+'</p>'+weeklyTimingMarkup(d.timing)+(d.why?'<p class="ms-muted">'+e(d.why)+'</p>':'');
 const plan=style=>different?btn('Plan this promotion','dex-week-pick:'+d.token,style):d.calendar?btn(d.calendar==='check'?'Review publishing issues':'Open publishing calendar','dex-week-calendar:'+d.calendar,style):'';
 const draftAction=resume?'<div class="ms-dex-week-resume" data-dex-week-draft><p><strong>'+e(saved.x.name)+'</strong><br>'+e(saved.d.kind+dateLabel)+'</p><p class="ms-muted">Pick up where you left off. Nothing is published from here.</p>'+
  btn('Continue weekly draft','dex-week-draft:'+saved.x.id+'|'+saved.d.id,'primary')+'</div>':'';
 const newsletter=saved?dexMailLink(saved.x,saved.d):'';
 const savedOptions=saved&&!resume?'<details class="ms-dex-week-options" data-tool-group="dex-week-saved"><summary>Saved weekly post</summary><div data-dex-week-draft><p>'+e(saved.x.name+' · '+saved.d.kind+dateLabel)+'</p>'+
  btn('View saved weekly post','dex-week-draft:'+saved.x.id+'|'+saved.d.id,'quiet')+newsletter+'</div></details>':'';
 const extras=resume&&(different||d.calendar||newsletter)?'<details class="ms-dex-week-options" data-tool-group="dex-week-alternatives"><summary>Other options</summary>'+
  (different||d.calendar?recommendation+plan('quiet'):'')+newsletter+'</details>':'';
 const next='<section class="ms-dex-week-next" aria-label="What to promote next" aria-busy="'+String(calendarBusy)+'"><h4 id="ms-dex-next-title" tabindex="-1">What to promote next</h4>'+
  (resume?draftAction+extras:recommendation+plan('primary')+savedOptions)+'</section>';
 const evidence='<section aria-label="What worked last week"><h4>What worked last week</h4>'+(b?'<p class="ms-muted">'+e(weeklyBufferRange(b)+' · '+weeklyBufferCoverage(b))+'</p>':'')+dexWeekWinCard(b)+weeklyFiguresControls(w)+dexWeekCoverageDetails(b)+'</section>';
 return '<section class="ms-context-guide ms-dex-week-brief" data-dex-week><h3>Dex · Your week in brief</h3>'+next+evidence+'</section>';
}
function dexMailLink(x,d,label='Prepare a newsletter'){
 if(!cfg.mailDesk||!x?.id||!d?.batchId||(x.nativeProductId&&!cfg.nativeShop))return '';
 const link=new URL(cfg.mailDesk,location.href);
 link.searchParams.set('promotion',x.id);
 link.searchParams.set('batch',d.batchId);
 return '<a class="ms-btn quiet" target="_blank" rel="noopener noreferrer" href="'+e(link.href)+'">'+e(label)+'</a>';
}
function dexWeekMailChoices(batches){
 const available=batches.flatMap(({x,drafts})=>{
  const feed=drafts.find(d=>['Facebook post','Instagram post'].includes(d.kind));
  return feed&&dexMailLink(x,feed)?[{x,drafts:[feed]}]:[];
 });
 if(!available.length)return '';
 const single=available.length===1;
 const combined=new URL(cfg.mailDesk,location.href);
 combined.searchParams.set('roundup',JSON.stringify(available.map(({x,drafts})=>[x.id,drafts[0].batchId])));
 return '<details class="ms-dex-mail"><summary>Prepare a newsletter</summary><p>Bring the selected promotion into Email marketing. Opening it won’t change a saved email or send anything.</p>'+
 (!single?'<a class="ms-btn quiet" target="_blank" rel="noopener noreferrer" href="'+e(combined.href)+'">Combine these promotions into one email</a>':'')+
 available.map(({x,drafts})=>dexMailLink(x,drafts[0],single?'Draft email for '+x.name:x.name)).join('')+'</details>';
}
function dexWeekMailBatches(week){
 const end=M.offsetDate(week,6);
 if(!end)return [];
 return state.campaigns.flatMap(x=>{
  const draft=[...x.drafts].reverse().find(d=>d.batchId&&['Dex weekly drafts','Dex shop suggestion'].includes(d.batchLabel)&&['Facebook post','Instagram post'].includes(d.kind)&&d.packageDate>=week&&d.packageDate<=end);
  return draft?[{x,drafts:[draft]}]:[];
 }).filter(({x,drafts})=>dexMailLink(x,drafts[0])).slice(0,4);
}
function dexWeekProgressCard(count,needsCalendar,due){
 if(!count)return '';
 const summary=[['published','confirmed published'],['recorded','recorded manually'],['booked','booked'],['remaining','to finish or check']]
  .filter(([key])=>count[key]).map(([key,label])=>'<li><strong>'+count[key]+'</strong> '+label+'</li>').join('');
 return '<section class="ms-dex-handoff-next ms-dex-resume ms-dex-week-progress" aria-labelledby="ms-dex-week-progress-title">'+
  '<h3 id="ms-dex-week-progress-title">This week’s saved posts</h3><ul>'+summary+'</ul>'+
  '<p>'+(!count.remaining?'No more steps for these saved posts. ':'')+'Based on suggested days and saved publishing records.</p>'+
  (count.booked?'<small>A booking is not a published post.</small>':'')+
  (due?'<p><strong>'+e(due.x.name+' · '+due.d.kind)+'</strong><br><small>Due '+e(calendarDate(new Date(due.when).toISOString()))+' · publication not confirmed</small></p>'+btn('Check overdue post','dex-week-booking','quiet'):
   needsCalendar&&count.remaining?btn('Check publishing calendar','nav:publishing','quiet'):'')+'</section>';
}
const dexFollowupLabels={
 manualCheck:{title:'Check your earlier phone post',button:'Check phone publication'},
 manualPlanned:{title:'Your phone reminder is due',button:'Review phone reminder'},
 reminder:{title:'Finish a Buffer mobile reminder',button:'Review Buffer reminder'},
 approval:{title:'A post is awaiting approval in Buffer',button:'Review Buffer approval'}
};
function dexFollowupContext(row){
 return '<p><strong>'+e(row.x.name+' · '+row.d.kind)+'</strong>'+
  (row.channel?'<br><small>'+e(row.channel)+'</small>':'')+
  (row.status==='manualPlanned'?'<br><small>Reminder: '+e(calendarDate(row.when))+'</small>':'')+'</p>';
}
function dexFollowupCard(row){
 if(!row)return '';
 const copy=row.status==='manualPlanned'?'This was a reminder to publish it yourself. Nothing was sent automatically.':pubAdvice[row.status];
 const name=dexFollowupLabels[row.status];
 return '<section class="ms-dex-handoff-next ms-dex-resume ms-dex-recovery" aria-labelledby="ms-dex-followup-title"><h3 id="ms-dex-followup-title">'+e(name.title)+'</h3>'+
  dexFollowupContext(row)+'<p>'+e(copy)+'</p>'+btn(name.button,'dex-week-followup','quiet')+'</section>';
}
async function dexWeekFollowup(refresh=false){
 const start=modal,revision=state.revision||0,week=start?.dexQueueWeek;
 if((refresh?start?.dexFollowupRevision:start?.dexQueueCalendar?.revision)!==revision||
   (refresh?!start?.dexFollowupStamp:!start?.dexQueue)||dexWeekBusy||calendarBusy||publishingBusy||mediaSaving||busy||dirty||err||sessionMismatch)return;
 const groups=()=>M.dexWeeklySavedGroups(state.campaigns,week);
 const stamp=refresh?start.dexFollowupStamp:M.dexWeeklyFollowups(groups(),start.dexQueueCalendar.calendar)[0]?.stamp;
 if(!stamp||!await close()||modal)return;
 const back=btn('Back to weekly review','dex-week-queue','quiet');
 const opts={lesson:false,simpleGuide:true,mobileSheet:front,statusCheck:true};
 show('Checking the saved post','<p role="status">Checking the exact saved post and publishing record…</p>',back,opts);
 const ref=modal;
 try{
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',{revision:String(revision)}));
  if(modal!==ref)return;
  if(!snapshot||snapshot.limited)throw Error('Publishing records are incomplete. Nothing was sent or changed.');
  const row=M.dexWeeklyFollowups(groups(),snapshot).find(r=>r.stamp===stamp);
  if(!row||(state.revision||0)!==revision||busy||dirty||err||sessionMismatch||publishingBusy||calendarBusy||mediaSaving)
   throw Error('The saved post or its publishing status changed. Go back for the current steps. Nothing was sent or changed.');
  applyCalendarSnapshot(snapshot);
  const arg=row.x.id+'|'+row.d.id;
  if(row.status==='manualCheck'){await publishingChoice(arg,row.when,'weekly');return;}
  if(row.status==='manualPlanned'){showDuePhoneReminder(row,back,opts);return;}
  if(refresh){await calendarRefresh(row.key,row.x.name+' · '+row.d.kind);return;}
  const copy=row.status==='reminder'?'Open the matching notification in Buffer on your phone. Check the account and finish the post there only if it is not already live.':'Open Buffer and review the matching draft on the account shown. Approve it there only if it is ready.';
  show(dexFollowupLabels[row.status].title,dexFollowupContext(row)+'<p>'+e(copy)+'</p><p>Nothing is posted or approved from this screen.</p><p><a href="https://publish.buffer.com/" target="_blank" rel="noopener noreferrer">Open Buffer ↗</a></p>',
   btn('Check Buffer status','dex-week-followup-refresh','primary')+back,{...opts,dexQueueWeek:week,dexFollowupStamp:stamp,dexFollowupRevision:revision});
 }catch(ex){if(modal===ref)show('Could not open the saved post', '<p>'+e(ex.message)+'</p>',back,opts);}
}
function showDuePhoneReminder(row,back,opts){
 show(dexFollowupLabels.manualPlanned.title,dexFollowupContext(row)+'<p>Studio did not post this for you. If it is already live, check the correct social account before recording it. Otherwise, review the post and prepare it on your phone.</p>',
  btn('Review how to publish','publish-choice:'+row.x.id+'|'+row.d.id,'primary')+back,opts);
}
async function openDuePromotionReminder(arg){
 if(busy||dirty||err||publishingBusy||mediaSaving||calendarBusy||sessionMismatch)return;
 const [cid,bid,did,when]=arg.split('|'),revision=state.revision||0;
 const x=state.campaigns.find(z=>z.id===cid),group=x&&M.batchGroups(x).find(g=>g.id===bid);
 if(!group||!isWeeklyDexGroup(group.label)||view!=='batch'||c()?.id!==cid||activeBatch!==bid||modal)return;
 const back=btn('Back to promotion','flow-open:'+cid+'|'+bid,'quiet'),opts={lesson:false,simpleGuide:true,mobileSheet:front};
 show('Checking your reminder','<p role="status">Checking the exact saved post and publishing record…</p>',back,opts);
 const ref=modal;
 try{
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',{revision:String(revision)}));
  if(modal!==ref)return;
  if(!snapshot||snapshot.limited)throw Error('Publishing records are incomplete. Nothing was sent or changed.');
  applyCalendarSnapshot(snapshot);
  const journey=M.batchJourney(x,group,calendarRecords,true,false),target=journey.phoneDue;
  if(!target||journey.check!==target||target.d.id!==did||target.r.due!==when||
   (state.revision||0)!==revision||busy||dirty||err||publishingBusy||mediaSaving||calendarBusy||sessionMismatch)
   throw Error('The reminder or publishing record changed. Go back to the promotion to see the current steps.');
  showDuePhoneReminder({x,d:target.d,when,status:'manualPlanned'},back,opts);
 }catch(ex){if(modal===ref)show('Could not open the reminder','<p>'+e(ex.message)+'</p>',back,opts);}
}
function dexWeekSavedPromotions(week,newDrafts,checked){
 const groups=M.dexWeeklySavedGroups(state.campaigns,week);
 if(!groups.length)return '';
 const known=checked?.revision===(state.revision||0)&&!dirty&&!busy&&!err;
 const picked=known?M.dexWeeklyNextAction(groups,week,checked.calendar):null;
 const recovery=known?M.dexWeeklyNextAction(groups,week,checked.calendar,{recovery:true}):null;
 const progress=known?M.dexWeeklyProgress(groups,week,checked.calendar):null;
 const followup=known?M.dexWeeklyFollowups(groups,checked.calendar)[0]:null;
 const sameCheck=followup&&recovery&&recovery.x.id===followup.x.id&&recovery.check.d.id===followup.d.id;
 const ready=picked?.action==='publish',count=picked?.drafts.length||0;
 const guide=ready?count+(count===1?' approved post':' approved posts')+' to publish. Opening this does not send anything.':picked?'Next to review: '+picked.review.kind+'.':'';
 const days=ready?[...new Set(picked.drafts.map(d=>d.packageDate))].filter(day=>M.offsetDate(day,0)).sort():[];
 const missed=days.some(day=>day<M.today());
 const timing=missed?'<small>A suggested day has passed. Check the timing and wording before publishing.</small>':days.length===1?'<small>Suggested day: '+e(date(days[0]))+' · not scheduled</small>':days.length>1?'<small>Check each post’s suggested day in the promotion.</small>':'';
 const next=picked?'<section class="ms-dex-handoff-next ms-dex-resume" aria-labelledby="ms-dex-resume-title"><span class="ms-eyebrow">'+(ready?'READY TO PUBLISH':'PICK UP WHERE YOU LEFT OFF')+'</span><h3 id="ms-dex-resume-title">'+e(picked.x.name)+'</h3><p>'+e(guide)+'</p>'+timing+btn(ready?'Open approved promotion':'Continue saved promotion','flow-open:'+picked.x.id+'|'+picked.g.id,'primary')+'</section>':'';
 const approval=known?M.dexWeekFeedRows(groups,week,checked.calendar):[];
 const bufferReady=known&&checked.bufferConfigured===true?M.dexWeekFeedRows(groups,week,checked.calendar,M.today(),true):[];
 const plan=bufferReady.length?'<p>'+btn('Plan approved posts in Buffer','dex-week-buffer','quiet')+'</p>':'';
 const batch=approval.length>1?'<p class="ms-dex-week-batch-entry">'+btn('Review this week’s feed posts','dex-week-approve','quiet')+'</p>':'';
 const unavailable=checked?.unavailable?'<p class="ms-muted" role="status">Publishing records are incomplete. Open a saved promotion to check its status.</p>':'';
 const checkpoint=recovery&&!sameCheck?'<section class="ms-dex-handoff-next ms-dex-resume ms-dex-recovery" aria-labelledby="ms-dex-recovery-title"><h3 id="ms-dex-recovery-title">Check a previous post</h3><small>'+e(recovery.x.name+' · '+recovery.check.d.kind)+'</small><p>'+e(pubAdvice[recovery.check.r.status])+'</p>'+btn('Open publishing check','flow-open:'+recovery.x.id+'|'+recovery.g.id,picked?'quiet':'primary')+'</section>':'';
 return dexFollowupCard(followup)+next+batch+plan+checkpoint+dexWeekProgressCard(progress,!picked&&!recovery&&!followup,known?M.dexWeeklyDueBooking(groups,week,checked.calendar):null)+unavailable+'<details class="ms-dex-saved"'+(newDrafts||picked||recovery||followup||progress?'':' open')+'><summary><strong>Saved promotions</strong> <span>('+groups.length+')</span></summary>'+
 '<p>Open a promotion with a suggested day last week, this week or next. Opening it does not approve or publish anything.</p>'+
 groups.map(({x,g,day})=>{
  const kinds=[...new Set(g.items.map(d=>d.kind))].join(' · ');
  return '<div class="ms-flow-group"><div><strong>'+e(x.name)+'</strong><small>'+e(kinds+' · Suggested '+date(day))+'</small><small>'+g.items.filter(M.postReady).length+' of '+g.items.length+' approved</small></div>'+
   btn('Review '+dexWeekGroupName(x,g.label),'flow-open:'+x.id+'|'+g.id,'quiet')+'</div>';
 }).join('')+'</details>';
}
function dexWeeklyDraftSaved(x,d){
 show('Dex · Weekly draft saved','<div class="ms-context-guide"><strong>'+e(x.name+' · '+d.kind)+'</strong><p>Suggested day: '+e(date(d.packageDate))+' · not scheduled.</p><p>Review the wording, link and artwork before approving. You can come back to this draft from Weekly review.</p></div>',btn('Review this draft','dex-week-draft:'+x.id+'|'+d.id,'primary')+dexMailLink(x,d)+btn('Back to weekly review','close','quiet'),{lesson:false,simpleGuide:true});
}
let dexWeekPack=cfg.dexWeekly||{},dexWeekBusy=false;
function dexWeekGroupName(x,label){return x.name+(label==='Dex weekly TikTok'?' · TikTok':'');}
function dexWeekHandoff(batches){
 const [next,...rest]=M.dexWeeklyHandoff(batches);
 if(!next)return '<p role="status">No new promotions were saved.</p>';
 const postCount=batches.reduce((total,row)=>total+row.drafts.length,0);
 const summary='<p class="ms-dex-handoff-count" role="status">'+postCount+(postCount===1?' draft saved':' drafts saved')+' · Nothing scheduled or sent.</p>';
 const kindLabel={'Facebook post':'Facebook','Instagram post':'Instagram','Instagram / Facebook Story':'Story','TikTok video':'TikTok'};
 const describe=({drafts})=>[...new Set(drafts.map(d=>kindLabel[d.kind]||d.kind))].join(' · ');
 const path=({x,drafts})=>'flow-open:'+x.id+'|'+drafts[0].batchId;
 const title=({x,drafts})=>dexWeekGroupName(x,drafts[0].batchLabel);
 const first=next.drafts[0];
 const guide=first.kind==='TikTok video'?'Check the caption and the finished clip before approving.':next.drafts.every(d=>d.kind==='Instagram / Facebook Story')?'Check the vertical artwork before approving.':'Check the wording and artwork before approving.';
 const lead='<section class="ms-dex-handoff-next" aria-labelledby="ms-dex-handoff-title"><span class="ms-eyebrow">NEXT STEP</span><h3 id="ms-dex-handoff-title">'+e(next.x.name)+'</h3><small>'+e(describe(next))+'</small><p>'+e(guide)+'</p>'+btn(rest.length?'Review first promotion':'Review this promotion',path(next),'primary')+'</section>';
 const following=rest.length?'<details class="ms-dex-handoff-others"><summary>Other saved promotions <span>('+rest.length+')</span></summary><ul>'+rest.map(row=>'<li><div><strong>'+e(row.x.name)+'</strong><small>'+e(describe(row))+'</small></div>'+btn('Open '+title(row),path(row),'quiet')+'</li>').join('')+'</ul></details>':'';
 return '<div class="ms-dex-handoff">'+summary+lead+following+dexWeekMailChoices(batches)+'</div>';
}
const dexWeekKinds={Facebook:'Facebook post',Instagram:'Instagram post',Story:'Instagram / Facebook Story',TikTok:'TikTok video'};
function dexWeekRows(pack=dexWeekPack){
 if(!pack.enabled||!pack.prepared||!Array.isArray(pack.items))return [];
 const items=[...pack.items,...(pack.shopEnabled&&pack.shop?[pack.shop]:[])];
 return items.flatMap(item=>{
  const productId=M.nativeProductId(item.productId),product=!!productId;
  if(product&&(!safeUrl(item.link)||typeof item.name!=='string'||!item.name.trim()||
   M.websiteCampaignMatches({nativeProductId:productId,link:item.link},state.campaigns).length))return [];
  const x=product?null:state.campaigns.find(c=>c.id===item.id&&c.date===item.date&&c.name===item.name&&c.type===item.type&&!c.nativeProductId);
  if(!product&&(!x||x.date<M.today()))return [];
  const group=product?'product:'+item.id:item.id;
  return (item.drafts||[]).flatMap(({platform,text})=>{
   if(!Object.hasOwn(dexWeekKinds,platform)||platform==='Story'&&(!pack.storyEnabled||product)||platform==='TikTok'&&(!pack.tiktokEnabled||product)||typeof text!=='string'||!text.trim()||text.length>2200)return [];
   const key=group+'|'+platform,kind=dexWeekKinds[platform];
   const saved=x?.drafts.some(d=>d.kind===kind&&!d.contactId),skipped=(pack.skipped||[]).includes(key);
   return [{key,group,productId,item,platform,text,kind,x,saved,skipped}];
  });
 });
}
function dexWeekQueueButton(){return btn('Review my week','dex-week-queue','primary');}
function dexWeekQueuePanel(){
 if(!Object.hasOwn(cfg,'dexWeekly'))return '';
 const count=dexWeekRows().filter(row=>!row.saved&&!row.skipped&&(row.x?.drafts.length||0)<100).length;
 const lead=count?count+(count===1?' draft to review':' drafts to review'):dexWeekPack.enabled?'Weekly preparation is on':'Let Dex prepare your week';
 return '<section class="ms-dex-queue-entry" aria-label="Dex weekly drafts"><div><span class="ms-eyebrow">DEX · WEEKLY DRAFTS</span><strong>'+e(lead)+'</strong><small>'+ (dexWeekPack.enabled&&(dexWeekPack.storyEnabled||dexWeekPack.tiktokEnabled)?'Feed posts and optional formats':'Facebook and Instagram')+' · nothing is sent</small></div>'+dexWeekQueueButton()+'</section>';
}
function dexWeekQueueRender(message='',checked=null){
 const p=dexWeekPack,rows=dexWeekRows(),groups=new Map();
 rows.forEach((row,i)=>{if(!groups.has(row.group))groups.set(row.group,{item:row.item,product:!!row.productId,rows:[]});groups.get(row.group).rows.push({...row,i});});
 const open=rows.some(r=>!r.saved&&!r.skipped&&(r.x?.drafts.length||0)<100);
 const shopWhy=item=>item.reason==='sale'&&item.saleEndsOn?'<strong>Sale ending soon</strong> · Listed sale ends '+e(date(item.saleEndsOn))+'.':'<strong>New in the shop</strong> · '+(item.hasOptions?'Added in the last 14 days, with at least one option in stock when checked.':'Added in the last 14 days and in stock when checked.');
 const cards=[...groups.values()].map(({item,product,rows})=>'<section class="ms-dex-queue-group"><h3>'+e(item.name)+'</h3>'+(product?'<p>'+shopWhy(item)+' Selecting a caption will create one draft campaign.</p><p><a href="'+e(safeUrl(item.link))+'" target="_blank" rel="noopener noreferrer">View product in the shop</a></p>':'<p>Picked because this '+e(item.type.toLowerCase())+' is coming up on '+e(date(item.date))+'.</p>')+'<div class="ms-autopilot-grid">'+rows.map(r=>{
  const story=r.platform==='Story',video=r.platform==='TikTok';
  const status=r.saved?'Already in your campaign':r.skipped?'Skipped this week':(r.x?.drafts.length||0)>=100?'Draft limit reached':story?'Wording ready · vertical artwork to check':video?'Caption ready · video to make or import':'Caption ready · artwork to check';
  const locked=r.saved||r.skipped||(r.x?.drafts.length||0)>=100;
  return '<article class="ms-dex-caption-card"><strong>'+e(r.platform)+'</strong><small>'+e(status)+'</small>'+(locked?'':'<label class="ms-task"><input type="checkbox" name="include" value="'+r.i+'"'+(product||story||video?'':' checked')+'> Save this draft</label><p data-dex-week-preview>'+e(r.text)+'</p><details><summary>Edit '+e(r.platform)+(story?' wording':' caption')+'</summary>'+area(r.platform+(story?' wording for ':' caption for ')+item.name,'caption_'+r.i,r.text,'rows="4" maxlength="2200" data-dex-week-edit')+(story?'<p class="ms-muted">This wording is a guide for the artwork. It won’t be printed on the graphic automatically or sent as a feed caption.</p>':video?'<p class="ms-muted">This is the caption viewers will see. Your video plan is separate. Make or import the clip before approving it.</p>':'')+'</details>'+btn('Skip '+r.platform+' this week','dex-week-queue-skip:'+r.i,'quiet'))+'</article>';
 }).join('')+'</div></section>').join('');
 const intro=p.enabled?'<p>Dex checks upcoming saved campaigns when you open this review and in the background. Check the captions here, then review artwork in the saved promotion.</p>':'<p>Let Dex prepare weekly Facebook and Instagram drafts from upcoming saved music releases, radio shows, events and podcasts. No paid AI, automatic scheduling or automatic publishing.</p>';
 const replaceShop=p.shopReplacementKey?'<p>The previous product no longer qualifies.</p>'+btn('Find another shop product','dex-week-queue-mode:shop-replace','primary'):'';
 const shop=p.enabled&&p.shopAvailable?'<section class="ms-dex-queue-group"><h3>Shop suggestions</h3><p>'+ (p.shopEnabled?'Dex looks for one in-stock product from this site: a sale ending soon, or a recent addition if no sale qualifies.':'Optional: let Dex look for a sale ending soon or a recent addition from this site’s WooCommerce shop.')+'</p>'+ (p.shopEnabled&&!rows.some(r=>r.productId)?(replaceShop||'<p>No new eligible shop suggestion for this review.</p>'):'')+btn(p.shopEnabled?'Turn off shop suggestions':'Suggest a shop product','dex-week-queue-mode:'+(p.shopEnabled?'shop-off':'shop-on'),'quiet')+'</section>':'';
 const storyOption=Object.hasOwn(p,'storyEnabled')?'<p>Add an optional vertical Story. Select each Story you want to save, then check the artwork.</p>'+btn(p.storyEnabled?'Turn off Story suggestions':'Suggest Story drafts','dex-week-queue-mode:'+(p.storyEnabled?'story-off':'story-on'),'quiet'):'';
 const tiktokOption=Object.hasOwn(p,'tiktokEnabled')?'<p>Add an optional TikTok caption and video plan. You make or import the clip separately, without holding up feed posts.</p>'+btn(p.tiktokEnabled?'Turn off TikTok suggestions':'Suggest TikTok drafts','dex-week-queue-mode:'+(p.tiktokEnabled?'tiktok-off':'tiktok-on'),'quiet'):'';
 const weeklyOptions=p.enabled&&(storyOption||tiktokOption)?'<details class="ms-dex-options"'+(/^(Story|TikTok) draft/.test(message)?' open':'')+'><summary>Weekly options'+(p.storyEnabled?' · Story drafts on':'')+(p.tiktokEnabled?' · TikTok drafts on':'')+'</summary>'+storyOption+tiktokOption+'</details>':'';
 const saved=dexWeekSavedPromotions(p.week,open,checked);
 const weeklyEmail=cfg.mailDesk&&state.campaigns.some(c=>c.drafts.some(d=>d.approved&&!d.contactId&&['Facebook post','Instagram post'].includes(d.kind)&&d.batchId&&d.packageDate>=M.today()&&d.packageDate<=M.offsetDate(M.today(),6)&&['Dex weekly promotion','Dex weekly drafts','Dex shop suggestion','Dex monthly promotion'].includes(d.batchLabel)))?
  '<p><a class="ms-btn quiet" target="_blank" rel="noopener noreferrer" href="'+e(new URL(cfg.mailDesk,location.href).href+'&weekly_digest=1&mail_step=compose')+'">Review weekly newsletter draft</a></p>':'';
 const empty=p.enabled&&!cards?'<p>'+(p.prepared?'No eligible new drafts from saved campaigns for this review.':'The next WordPress background check will prepare your drafts.')+'</p>':'';
 const form=p.enabled&&cards?'<form id="ms-dex-week-queue">'+cards+'<p class="ms-muted">Saving creates draft groups only. Suggested dates are not bookings.</p><p id="ms-dex-week-queue-status" role="status">'+e(message)+'</p>'+(open?submit('Save selected drafts'):'')+'</form>':'<p id="ms-dex-week-queue-status" role="status">'+e(message)+'</p>';
 const footer=(p.enabled?btn('Pause weekly preparation','dex-week-queue-mode:pause','quiet'):btn('Start weekly preparation','dex-week-queue-mode:start','primary'))+btn('Close','close','quiet');
 show('Review my week',saved+intro+weeklyOptions+empty+form+shop+weeklyEmail+dexWeekMailChoices(dexWeekMailBatches(p.week)),footer,{lesson:false,simpleGuide:true,mobileSheet:front,dexQueue:true,dexQueueRows:rows,dexQueueWeek:p.week,dexQueueCalendar:checked});
}
async function dexWeekQueueOpen(){
 if(dexWeekBusy||busy||dirty||err||publishingBusy||mediaSaving||sessionMismatch)return;
 dexWeekBusy=true;
 show('Review my week','<p role="status">Checking your weekly drafts…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,mobileSheet:front,dexQueue:true});
 const ref=modal;
 try{
  const data=await request('dtrms_dex_weekly_status',{refresh:'1'});
  if(modal!==ref)return;
  dexWeekPack=data.weekly||{};
  let checked=null;
  if(M.dexWeeklySavedGroups(state.campaigns,dexWeekPack.week).length){
   const revision=state.revision||0;
   const status=root.querySelector('#ms-modal .ms-dialog-body [role="status"]');
   if(status)status.textContent='Checking saved promotions…';
   try{
    const raw=await request('dtrms_pub_calendar',{revision:String(revision)}),snapshot=M.calendarSnapshot(raw);
    checked=snapshot&&!snapshot.limited?{revision,calendar:snapshot,bufferConfigured:raw.bufferConfigured===true}:{unavailable:true};
   }catch{checked={unavailable:true};}
  }
  if(modal===ref)dexWeekQueueRender('',checked);
 }catch(ex){if(modal===ref)show('Review my week','<p>'+e(ex.message)+'</p>',btn('Try again','dex-week-queue','primary')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,mobileSheet:front});}
 finally{dexWeekBusy=false;}
}
// Weekly review is approval-only. Going through this dialog never chooses
// accounts or sends/schedules posts; the existing publishing flow stays separate.
function dexWeekApprovalState(week,raw,approved=false){
 return M.dexWeekFeedRows(M.dexWeeklySavedGroups(state.campaigns,week),week,raw,M.today(),approved);
}
function dexWeekApprovalCurrent(revision){
 return (state.revision||0)===revision&&!busy&&!dirty&&!err&&!publishingBusy&&!mediaSaving&&!sessionMismatch;
}
async function dexWeekApproveOpen(){
 const source=modal,revision=state.revision||0,week=source?.dexQueueWeek;
 if(!source?.dexQueue||source.dexQueueCalendar?.revision!==revision||!dexWeekApprovalCurrent(revision)||dexWeekBusy||
  dexWeekApprovalState(week,source.dexQueueCalendar.calendar).length<2||!await close()||modal)return;
 const back=btn('Back to weekly review','dex-week-queue','quiet'),opts={lesson:false,simpleGuide:true,mobileSheet:front};
 show('Review this week’s feed posts','<p role="status">Checking saved posts and opening artwork…</p>',back,opts);
 const ref=modal,rows=[];
 try{
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',{revision:String(revision)}));
  if(modal!==ref)return;
  if(!snapshot||snapshot.limited||!dexWeekApprovalCurrent(revision))throw Error('Publishing records are incomplete or the workspace changed. Return to weekly review and try again.');
  const available=dexWeekApprovalState(week,snapshot);
  for(const {x,d} of available.slice(0,8)){
   if(modal!==ref)return;
   try{
    const preview=previewThumbnail(await savedPostCanvas(x,d,brand(x),480),true);
    rows.push({x,d,preview});
   }catch{/* A post with unavailable artwork stays in its individual review. */}
  }
  if(modal!==ref)return;
  if(!dexWeekApprovalCurrent(revision))throw Error('The workspace changed. Return to weekly review and try again.');
  if(!rows.length)throw Error('No feed posts are ready for this review. Open a saved promotion to check its caption and artwork.');
  const skipped=available.length-rows.length;
  const cards=rows.map(({x,d,preview},i)=>'<article class="ms-dex-approval-card"><h3>'+e(x.name)+'</h3><p class="ms-muted">'+e(d.kind+' · Suggested '+date(d.packageDate))+' · not scheduled</p><img class="ms-dex-approval-art" src="'+preview+'" alt="Saved artwork for '+e(x.name)+'" loading="lazy"><p class="ms-dex-approval-caption">'+e(M.publicCaption(d)||d.text)+'</p>'+
   (d.post?.postLink?'<p class="ms-muted">Saved link: '+e(d.post.postLink)+'</p>':'')+
   '<label class="ms-dex-approval-pick"><input type="checkbox" name="feed" value="'+i+'"> Approve '+e(d.kind)+' for '+e(x.name)+'</label></article>').join('');
  show('Review this week’s feed posts','<form id="ms-dex-week-approval"><p>Check the caption, link and artwork for each post. Tick only the posts you’re happy with. Nothing will be scheduled or sent.</p><div class="ms-dex-approval-cards">'+cards+'</div>'+
   (skipped?'<p>'+skipped+(skipped===1?' more post needs':' more posts need')+' a separate review. They will not be changed here.</p>':'')+
   '<p class="ms-muted">Shop posts, Stories, TikToks and earlier publishing attempts stay in their saved promotions.</p><p role="status">0 selected</p><button type="submit" class="ms-btn primary" disabled>Approve selected posts</button></form>',back,{...opts,dexWeekApproval:{week,revision,rows}});
  const f=root.querySelector('#ms-dex-week-approval');
  f.addEventListener('change',()=>{
   const count=f.querySelectorAll('[name=feed]:checked').length;
   f.querySelector('[role=status]').textContent=count+' selected';
   f.querySelector('[type=submit]').disabled=!count;
  });
 }catch(ex){if(modal===ref)show('Could not open feed review','<p>'+e(ex.message)+'</p>',back,opts);}
}
async function dexWeekApproveSave(f){
 const ref=modal,review=ref?.dexWeekApproval,s=f.querySelector('[role=status]');
 if(!review||ref.working)return;
 const keys=new Set(new FormData(f).getAll('feed')),rows=review.rows.filter((_,i)=>keys.has(String(i)));
 if(!rows.length)return;
 if(!dexWeekApprovalCurrent(review.revision)){s.textContent='The workspace changed. Return to weekly review before approving.';return;}
 ref.working=true;lockMediaForm(f,true);s.textContent='Checking that the selected posts are still available…';
 try{
  const raw=await request('dtrms_pub_calendar',{revision:String(review.revision)}),eligible=dexWeekApprovalState(review.week,raw);
  if(modal!==ref||!f.isConnected)return;
  if(!dexWeekApprovalCurrent(review.revision)||rows.some(({x,d})=>!eligible.some(a=>a.x===x&&a.d===d)))
   throw Error('A post or publishing record changed. Nothing was approved. Return to weekly review to see the current posts.');
  for(const {d} of rows){d.approved=true;d.batchWaiting=false;}
  await close(true);
  await confirmedChange(()=>show('Feed posts approved','<p role="status">'+rows.length+(rows.length===1?' post approved.':' posts approved.')+' Nothing scheduled or sent.</p><p>Go back to the weekly review when you’re ready to choose how to publish.</p>',(raw.bufferConfigured===true?btn('Plan approved posts in Buffer','dex-week-buffer','primary')+btn('Back to weekly review','dex-week-queue','quiet'):btn('Back to weekly review','dex-week-queue','primary')),{lesson:false,simpleGuide:true,mobileSheet:front,dexWeekBuffer:review.week}));
 }catch(ex){if(modal===ref)s.textContent=ex.message||'Could not check the selected posts. Nothing was approved.';}
 finally{ref.working=false;if(f.isConnected)lockMediaForm(f,false);}
}
async function dexWeekBufferOpen(){
 const source=modal,week=source?.dexWeekBuffer||source?.dexQueueWeek,revision=state.revision||0;
 if(!week||!dexWeekApprovalCurrent(revision)||dexWeekBusy||!await close()||modal)return;
 const back=btn('Back to weekly review','dex-week-queue','quiet'),opts={lesson:false,simpleGuide:true,mobileSheet:front};
 show('Plan approved posts in Buffer','<p role="status">Checking approved artwork and saved publishing records…</p>',back,opts);
 const ref=modal,rows=[];
 try{
  const raw=await request('dtrms_pub_calendar',{revision:String(revision)}),snapshot=M.calendarSnapshot(raw);
  if(modal!==ref)return;
  if(!snapshot||snapshot.limited||!dexWeekApprovalCurrent(revision))throw Error('Publishing records are incomplete. Nothing was scheduled.');
  if(raw.bufferConfigured!==true)throw Error('Connect Buffer or open the saved promotion to publish from your phone. Your approvals are unchanged.');
  const available=dexWeekApprovalState(week,snapshot,true);
  for(const {x,d} of available.slice(0,8)){
   if(modal!==ref)return;
   try{rows.push({x,d,preview:previewThumbnail(await savedPostCanvas(x,d),true)});}
   catch{/* Artwork that cannot be opened stays in its individual promotion. */}
  }
  if(modal!==ref)return;
  if(!dexWeekApprovalCurrent(revision))throw Error('The workspace changed. Return to weekly review before planning.');
  if(!rows.length)throw Error('No approved feed posts are ready to plan together. Open a saved promotion to check what it still needs.');
  await dexAccounts(rows,'',snapshot.items,{week,revision,omitted:available.length-rows.length});
 }catch(ex){if(modal===ref)show('No posts scheduled','<p>'+e(ex.message)+'</p>',back,opts);}
}
function dexWeekBufferStamp(f,batch){
 return JSON.stringify(batch.rows.map((_,i)=>[f.elements['account'+i].value,f.elements['due'+i].value]));
}
function dexWeekMobileStep(f,confirm,focus=false){
 if(!f.hasAttribute('data-week-mobile'))return;
 f.querySelector('[data-week-choices]').hidden=confirm;
 f.querySelector('[data-week-confirm]').hidden=!confirm;
 f.querySelector('[data-week-send]').hidden=!confirm;
 f.querySelector('[data-action="dex-check-times"]').hidden=confirm;
 if(focus){
  const step=f.querySelector(confirm?'[data-week-confirm]':'[data-week-choices] .ms-week-step');
  step.tabIndex=-1;
  step.focus({preventScroll:true});
  step.scrollIntoView({block:'start'});
 }
}
function dexWeekEditSchedule(){
 const f=root.querySelector('#ms-dex-schedule'),batch=modal?.dexSchedule;
 if(!f?.hasAttribute('data-week-mobile')||!batch||publishingBusy||modal.working)return;
 batch.checked='';
 f.querySelector('[type=submit]').disabled=true;
 f.querySelector('[role=status]').textContent='';
 dexWeekMobileStep(f,false,true);
}
function dexWeekBufferInvalidate(f,batch){
 if(!batch?.weekly||!batch.checked||batch.checked===dexWeekBufferStamp(f,batch))return;
 batch.checked='';
 f.querySelector('[type=submit]').disabled=true;
 dexWeekMobileStep(f,false);
 f.querySelector('[role=status]').textContent='Choices changed. Check accounts and times again.';
}
async function dexWeekCheckBooking(){
 const start=modal,week=start?.dexQueueWeek,revision=state.revision||0;
 if(!start?.dexQueue||start.dexQueueCalendar?.revision!==revision||dexWeekBusy||calendarBusy||publishingBusy||mediaSaving||busy||dirty||err||sessionMismatch)return;
 const expected=M.dexWeeklyDueBooking(M.dexWeeklySavedGroups(state.campaigns,week),week,start.dexQueueCalendar.calendar);
 if(!expected||!await close()||modal)return;
 const back=btn('Back to weekly review','dex-week-queue','primary');
 show('Checking the saved booking','<p role="status">Checking the saved post before asking Buffer for its latest status…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,statusCheck:true});
 const ref=modal;
 try{
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',{revision:String(revision)}));
  if(modal!==ref)return;
  if(!snapshot||snapshot.limited)throw Error('Publishing records are incomplete. No Buffer status was requested.');
  const latest=M.dexWeeklyDueBooking(M.dexWeeklySavedGroups(state.campaigns,week),week,snapshot);
  if((state.revision||0)!==revision||busy||dirty||err||calendarBusy||publishingBusy||mediaSaving||sessionMismatch||
   !latest||latest.key!==expected.key||latest.id!==expected.id||latest.x.id!==expected.x.id||latest.d.id!==expected.d.id||
   latest.d.kind!==expected.d.kind||latest.channel!==expected.channel||latest.when!==expected.when)
   throw Error('The saved booking changed. Go back to see the current status. No Buffer status was requested.');
  applyCalendarSnapshot(snapshot);
  await calendarRefresh(latest.key,latest.x.name+' · '+latest.d.kind);
 }catch(ex){if(modal===ref)show('Could not check the saved booking','<p>'+e(ex.message)+'</p>',back,{lesson:false,simpleGuide:true,statusCheck:true});}
}
async function dexWeekQueueUpdate(mode,key=''){
 const ref=modal,f=root.querySelector('#ms-dex-week-queue'),status=root.querySelector('#ms-dex-week-queue-status');
 if(dexWeekBusy||!ref?.dexQueue||busy||dirty||err||publishingBusy||mediaSaving||sessionMismatch)return;
 if(f?.dataset.edited){
  if(status)status.textContent='Save or close your caption edits before changing this weekly review.';
  return;
 }
 dexWeekBusy=true;if(status)status.textContent='Updating your weekly review…';
 try{
  const data=await request('dtrms_dex_weekly_update',{mode,key:mode==='shop-replace'?dexWeekPack.shopReplacementKey:key,week:ref.dexQueueWeek||''});
  dexWeekPack=data.weekly||{};
  if(modal===ref){render();dexWeekQueueRender(mode==='skip'?'Draft skipped for this week.':mode==='pause'?'Weekly preparation paused. Saved campaign drafts are unchanged.':mode==='shop-replace'?(dexWeekPack.shop?'Replacement product ready to review. Nothing was saved.':'No eligible replacement found. Nothing was saved.'):mode==='shop-on'?'Shop suggestions turned on.':mode==='shop-off'?'Shop suggestions turned off.':mode==='story-on'?'Story draft suggestions turned on.':mode==='story-off'?'Story draft suggestions turned off. Saved Stories are unchanged.':mode==='tiktok-on'?'TikTok draft suggestions turned on.':mode==='tiktok-off'?'TikTok draft suggestions turned off. Saved drafts are unchanged.':'Weekly preparation started.',ref.dexQueueCalendar);}
 }catch(ex){if(modal===ref&&status)status.textContent=ex.message;}
 finally{dexWeekBusy=false;}
}
async function dexWeekQueueSave(f){
 const ref=modal,status=f.querySelector('#ms-dex-week-queue-status');
 if(dexWeekBusy||!ref?.dexQueue||busy||dirty||err||publishingBusy||mediaSaving||sessionMismatch)return;
 const form=new FormData(f),picked=[...new Set(form.getAll('include').map(Number))],chosen=[];
 for(const i of picked){
  const row=ref.dexQueueRows[i];if(!row||row.saved||row.skipped)continue;
  const text=String(form.get('caption_'+i)||'').trim(),phase=row.item.date>M.today()?M.instagramPhases[0]:M.instagramPhases[1];
  const issue=!text?'Enter the caption.':text.length>2200?'Use no more than 2,200 characters.':M.captionIssue(text,phase);
  if(issue){status.textContent=row.platform+': '+issue;const field=f.elements['caption_'+i];if(field){field.closest('details').open=true;field.focus();}return;}
  chosen.push({row,text,phase});
 }
 if(!chosen.length){status.textContent='Select at least one draft to save.';return;}
 dexWeekBusy=true;lockMediaForm(f,true);
 try{
  status.textContent='Checking that these drafts are still available…';
  const revision=state.revision||0;
  const [data,rawCalendar]=await Promise.all([request('dtrms_dex_weekly_status',{}),request('dtrms_pub_calendar',{revision:String(revision)})]);
  if(modal!==ref||!f.isConnected||busy||dirty||err||sessionMismatch||publishingBusy||mediaSaving||revision!==(state.revision||0))return;
  const snapshot=M.calendarSnapshot(rawCalendar);if(!snapshot||snapshot.limited)throw Error('Publishing records are incomplete. No drafts were saved.');
  dexWeekPack=data.weekly||{};
  const available=new Map(dexWeekRows().filter(r=>!r.saved&&!r.skipped).map(r=>[r.key,r]));
  const perCampaign=new Map();
  for(const item of chosen){
   const live=available.get(item.row.key);
   if(dexWeekPack.week!==ref.dexQueueWeek||!live||live.text!==item.row.text||live.x!==item.row.x||live.item.link!==item.row.item.link||live.item.name!==item.row.item.name||live.item.reason!==item.row.item.reason||!!live.item.hasOptions!==!!item.row.item.hasOptions||live.item.saleEndsAt!==item.row.item.saleEndsAt||live.x&&snapshot.items.some(r=>r.campaign===live.x.id&&r.kind===live.kind))throw Error(item.row.productId?'The product changed or is no longer available. No drafts were saved. Reopen your weekly review.':'A draft, campaign or publishing record changed. Reopen your weekly review.');
   if(!perCampaign.has(live.group))perCampaign.set(live.group,[]);
   perCampaign.get(live.group).push(item);
  }
  const batches=[];
  const newCampaigns=[...perCampaign.values()].filter(items=>items[0].row.productId).length;
  if(state.campaigns.length+newCampaigns>100)throw Error('Campaign limit reached. Deselect the shop product or remove an unused campaign first.');
  for(const items of perCampaign.values()){
   const {item,productId}=items[0].row;
   const x=items[0].row.x||M.newCampaign(identityForNewCampaign({name:item.name,type:M.businessImportType(item.name,item.link,'Products',workspaceImportProfile())||M.shopCampaignType(item.name),date:M.today(),link:item.link,nativeProductId:productId,genre:businessValue('genre'),audience:businessValue('audience'),goal:businessValue('goal')||'Awareness',budget:'0'}));
   if(x.drafts.length+items.length>100)throw Error('Draft limit reached for '+x.name+'. No drafts were saved.');
   const video=items.filter(z=>z.row.kind==='TikTok video'),posts=items.filter(z=>z.row.kind!=='TikTok video');
   for(const [group,label] of [[posts,productId?'Dex shop suggestion':'Dex weekly drafts'],[video,'Dex weekly TikTok']]){
    if(!group.length)continue;
    const drafts=M.promotionBatch(x,brand(x),{kinds:group.map(z=>z.row.kind),date:M.today(),phase:group[0].phase,label,defaults:savedCreationDefaults(x)});
    if(drafts.length!==group.length)throw Error('Could not prepare these draft groups.');
    for(const d of drafts){
     const copy=group.find(z=>z.row.kind===d.kind).text;
     if(d.kind==='TikTok video'){
      d.videoCaption=copy;d.videoApproved=false;
      // Keep the private storyboard out of the caption and remove the template's duplicate caption.
      d.text=d.text.split('\n\nCaption:')[0];
     }else d.text=copy;
     d.batchMaster=false;d.batchWaiting=false;d.approved=false;
    }
    batches.push({x,drafts,productId});
   }
  }
  for(const {x,drafts,productId} of batches){if(productId)state.campaigns.push(x);x.drafts.push(...drafts);delete x.checked.c1;delete x.done.content;}
  await close(true);
  await confirmedChange(()=>show('Weekly drafts saved',dexWeekHandoff(batches),btn('Back to weekly review','dex-week-queue','quiet'),{lesson:false,simpleGuide:true,mobileSheet:front}));
 }catch(ex){if(modal===ref)status.textContent=ex.message||'Could not save the selected weekly drafts.';}
 finally{dexWeekBusy=false;if(f.isConnected)lockMediaForm(f,false);}
}

function weeklyPage(){
 const w=weeklyData(),p=w.priority,history=Array.isArray(state.weeklyReviews)?state.weeklyReviews:[],saved=history.find(r=>r.week===w.start);
 const action=['load','publishing'].includes(p.kind)?'':p.kind==='task'?btn('Take me to this action','daily-open:'+p.id,'primary'):p.kind==='results'?btn('Review this campaign','performance-open:'+p.id,'primary'):btn('Choose my weekly focus','weekly-note','primary');
 const summary=(title,description,items,renderItem,link)=>`<details class="ms-panel"><summary><strong>${e(title)}</strong></summary><p>${e(description)}</p>${items.slice(0,5).map(renderItem).join('')}${items.length>5?'<p>Showing the first five items. Open the full work list for the rest.</p>':''}${link}</details>`;
 const task=t=>`<div class="ms-campaign-row"><div><strong>${e(t.text)}</strong><small>${e(t.campaign)} · ${e(date(t.date))}</small></div>${btn('Open action','daily-open:'+t.id)}</div>`;
 const campaign=x=>`<div class="ms-campaign-row"><div><strong>${e(x.name)}</strong><small>Launch: ${e(date(x.date))}</small></div>${btn('Open campaign','open:'+x.id)}</div>`;
 const result=x=>`<div class="ms-campaign-row"><div><strong>${e(x.name)}</strong><small>${e(M.performanceAdvice(x)[0])}</small></div>${btn('Review results','performance-open:'+x.id)}</div>`;
 return panel('Your weekly marketing review',`${dexWeekQueuePanel()}${dexWeekCard(w)}${dexBackgroundPanel()}<p class="ms-eyebrow">${e(date(w.start))} – ${e(date(w.end))}</p><div class="ms-performance-stats">${[['Tasks due',w.overdue.length],['Upcoming launches',w.launches.length],['Results to review',w.results.length],['Publishing checks',w.loaded&&!calendarLimited?w.issues.length:'Check']].map(([label,n])=>'<div><strong>'+e(String(n))+'</strong><small>'+e(label)+'</small></div>').join('')}</div>${saved?'<p class="ms-note">Weekly focus recorded '+e(date(saved.date))+': '+e(saved.note)+'</p>':''}<h3>Your recommended next action</h3><p><strong>${e(p.text)}</strong>${p.campaign?' · '+e(p.campaign):''}</p>${action}${btn('Weekly report','weekly-report','quiet')}${calendarError?'<p role="status">'+e(calendarError)+'</p>':''}${!w.loaded?'<p>Publishing records not loaded. You can still review tasks.</p>':calendarLimited?'<p>Publishing history is limited to the latest saved records.</p>':'<p>Saved publishing status may be stale; check Buffer for live status when needed.</p>'}`,'ms-guide')+
 summary('1. Resolve outstanding work · '+w.overdue.length+(w.loaded?' tasks, '+w.issues.length+' publishing checks':' tasks; publishing not checked'),'Review urgent tasks or previous publishing attempts. No posts are resent automatically.',w.overdue,task,btn('Open daily tasks','nav:daily')+btn('Open publishing calendar','nav:publishing'))+
 summary('2. Prepare for the next seven days · '+w.launches.length+' launches, '+w.upcoming.length+' tasks','Prepare the next campaign and review planned content before publication.',w.launches,campaign,w.upcoming.slice(0,5).map(task).join('')+btn('View upcoming tasks','weekly-upcoming'))+
 summary('3. Learn from your results · '+w.results.length+' to review, '+w.learned.length+' recent reports','Check recent launches and reports. Missing figures do not mean zero; record a consistent reporting period.',[...w.results,...w.learned.filter(x=>!w.results.some(z=>z.id===x.id))],result,btn('Open campaign performance','nav:performance')+shopReportButton()+weeklyShopButton()+weeklyMailButton())+
 panel('4. Choose one focus for the week',`<p>Choose one improvement for this week.</p>${btn(saved?'Update weekly focus':'Record my weekly focus','weekly-note','primary')}${history.length?`<details><summary>Previous weekly notes</summary>${history.slice().sort((a,b)=>b.week.localeCompare(a.week)).slice(0,12).map(r=>'<p><strong>'+e(date(r.week))+'</strong> · '+e(r.note)+'</p>').join('')}</details>`:''}`);
}
function weeklyReport(){
 const w=weeklyData(),saved=(state.weeklyReviews||[]).find(r=>r.week===w.start),next=dexNext(w),lines=['DTR Marketing Studio — weekly review',date(w.start)+' – '+date(w.end),'','Recommended next action: '+w.priority.text+(w.priority.campaign?' — '+w.priority.campaign:''),'Weekly focus: '+(saved?.note||'Not recorded'),'','Tasks due: '+w.overdue.length,'Upcoming launches: '+w.launches.length,'Results to review: '+w.results.length,'Publishing checks: '+(w.loaded&&!calendarLimited?w.issues.length:'Not fully checked'),'','Upcoming launches:',...w.launches.map(x=>'- '+x.name+' — '+date(x.date)),'','Outstanding tasks:',...w.overdue.map(t=>'- '+t.campaign+' — '+t.text),'','Results to review:',...w.results.map(x=>'- '+x.name+' — '+M.performanceAdvice(x)[0]),'','Dex · What to promote next',next.text,...(next.why?[next.why]:[]),'','Last week on Buffer',...weeklyBufferLines(w),'','Based on saved Studio records, not live platform analytics. Review before sharing.'];
 const report=lines.join('\n');
 show('Weekly marketing report','<p>Review this report before sharing. It may contain private campaign details.</p>'+area('Weekly report','weekly-report',report,'readonly rows="14"'),btn('Copy report','weekly-copy','primary')+btn('Download report','weekly-download','quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,weeklyReport:report,weeklyWeek:w.start});
}
function weeklyReportDownload(){if(!modal?.weeklyReport)return;const blob=new Blob([modal.weeklyReport],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dtr-weekly-report-'+modal.weeklyWeek+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function weeklyNote(){const w=weeklyData(),history=Array.isArray(state.weeklyReviews)?state.weeklyReviews:[],saved=history.find(r=>r.week===w.start);show('Choose one focus for this week',`<p>Keep it practical: one thing you can do or improve. Outstanding tasks and publishing issues remain in their original work lists.</p><form id="ms-weekly-form">${choiceField('My focus for the week','note',saved?.note||(w.priority.kind==='load'?'':w.priority.text+(w.priority.campaign?' — '+w.priority.campaign:'')),'required maxlength="500" rows="4"','textarea',false,[],'action')}${submit('Save weekly focus')}</form>`,btn('Cancel','close'),{lesson:false,weeklyWeek:w.start});}
// Browser speech recognition is opt-in. It may use the browser vendor's service;
// Studio never stores microphone audio or automatically submits a transcript.
let marketingVoice=null;
function speechConstructor(){return window.SpeechRecognition||window.webkitSpeechRecognition;}
function marketingVoiceMarkup(){
 return window.isSecureContext&&typeof speechConstructor()==='function'?'<div class="ms-voice-row">'+btn('Speak instead','marketing-voice','quiet','aria-pressed="false"')+'<span data-voice-status role="status" aria-live="polite"></span></div><details class="ms-voice-privacy"><summary>About voice input</summary><p>Your browser may send audio to its speech recognition service. Studio receives text only. Review the words before continuing. You can always type instead.</p></details>':'<p class="ms-muted">You can type, or use your device keyboard’s dictation if available.</p>';
}
function finishMarketingVoice(session,message,abort=false){
 if(!session||marketingVoice!==session)return;
 marketingVoice=null;clearTimeout(session.timer);
 if(abort)try{session.rec.abort();}catch{}
 const {field,button,status}=session;
 if(button.isConnected){button.textContent='Speak instead';button.setAttribute('aria-pressed','false');}
 if(status.isConnected&&message)status.textContent=message;
 if(field.isConnected)field.readOnly=false;
}
function stopMarketingVoice(message='Voice input stopped.'){
 if(marketingVoice)finishMarketingVoice(marketingVoice,message,true);
}
function startMarketingVoice(button){
 if(marketingVoice){
  const session=marketingVoice;if(session.button!==button)return;
  button.disabled=true;session.status.textContent='Finishing transcription…';
  try{session.rec.stop();}catch{finishMarketingVoice(session,'Could not finish voice input. Type your request instead.',true);}
  finally{button.disabled=false;}
  return;
 }
 const f=button.closest('form'),field=f?.elements.query||f?.elements.reply,status=f?.querySelector('[data-voice-status]'),Recognition=speechConstructor();
 if(!field||!status||!modal||!window.isSecureContext||typeof Recognition!=='function')return;
 if(document.hidden)return;
 let rec;try{rec=new Recognition();}catch{status.textContent='Voice input unavailable. Type your request instead.';return;}
 const session={rec,field,button,status,ref:modal,base:field.value.trim(),text:'',timer:null};
 marketingVoice=session;rec.lang='en-GB';rec.continuous=false;rec.interimResults=false;rec.maxAlternatives=1;
 const active=()=>marketingVoice===session&&modal===session.ref&&field.isConnected&&!document.hidden;
 field.readOnly=true;button.textContent='Stop listening';button.setAttribute('aria-pressed','true');status.textContent='Allow microphone access if asked…';
 rec.onstart=()=>{if(active())status.textContent='Listening… speak your instruction.';};
 rec.onresult=ev=>{
  if(!active())return;
  const parts=[];for(let i=0;i<ev.results.length;i++){const row=ev.results[i];if(row.isFinal&&typeof row[0]?.transcript==='string')parts.push(row[0].transcript.trim());}
  if(!parts.length)return;
  session.text=parts.join(' ').trim();
  field.value=[session.base,session.text].filter(Boolean).join(' ').slice(0,500);
  f.dataset.edited='1';status.textContent='Review your words, then continue.';
 };
 rec.onerror=ev=>{if(marketingVoice!==session)return;const message=ev.error==='not-allowed'||ev.error==='service-not-allowed'?'Microphone permission denied. Type or enable dictation in your browser.':ev.error==='no-speech'?'No speech detected. Try again or type.':ev.error==='audio-capture'?'No microphone available. Type instead.':'Voice recognition unavailable. Type instead.';finishMarketingVoice(session,message,true);};
 rec.onend=()=>finishMarketingVoice(session,session.text?'Review your words, then continue.':'No words captured. Try again or type.');
 session.timer=setTimeout(()=>finishMarketingVoice(session,session.text?'Review your words, then continue.':'Listening ended. Try again or type.',true),25000);
 try{rec.start();}catch{finishMarketingVoice(session,'Voice input could not start. Type instead.',true);}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMarketingVoice();});
window.addEventListener('pagehide',()=>stopMarketingVoice());
const dexMark='<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><rect x="9" y="14" width="30" height="24" rx="10"/><path d="M24 14V7m-3 0h6M18 30q6 5 12 0M5 22v8m38-8v8"/><circle cx="18" cy="23" r="2" fill="currentColor"/><circle cx="30" cy="23" r="2" fill="currentColor"/></svg>';
function marketingAssistantEntry(){
 return '<section class="ms-ask-entry" aria-label="Dex, your marketing assistant"><div><span class="ms-dex-avatar" aria-hidden="true">'+dexMark+'</span><span class="ms-eyebrow">MEET DEX · YOUR MARKETING ASSISTANT</span><strong>What would you like to do?</strong><p>I can help you create posts, find saved content or plan your next promotion.</p></div>'+ '<div class="ms-home-actions">'+btn('Plan my marketing','dex-period','primary')+(cfg.mailDesk?'<a class="ms-btn quiet" href="'+e(cfg.mailDesk)+'">Email marketing</a>':'')+btn('Ask Studio','marketing-assistant','quiet')+btn('Import website content','website-import','quiet')+btn('Promote a shop product','website-import:products','quiet')+'</div></section>';
}
function businessWebsiteIdeaLocal(){
 return !!state.businessProfile&&M.businessNativeShop(state,cfg.siteHome||cfg.siteUrl||location.origin+'/',cfg.websiteBrand?.links||[]);
}
function weeklyWebsiteEligible(opts){
 return !!state.businessProfile&&!opts.weekPick&&!opts.shopQuery&&!opts.products&&!opts.type&&!opts.ids?.length&&!opts.repeatDue;
}
function websiteIdeaCards(rows){
 return '<div class="ms-flow-picker">'+rows.map((r,i)=>'<button type="button" class="ms-flow-campaign" data-action="dex-real-pick:'+i+'"><strong>'+e(r.title)+'</strong><small>'+e(r.reason)+'</small></button>').join('')+'</div>';
}
function weeklyWebsiteMarkup(opts,ideas,status,hasDrafts){
 if(!weeklyWebsiteEligible(opts))return '';
 return '<details class="ms-context-guide"'+(!hasDrafts?' open':'')+'><summary>Website opportunities'+(ideas.length?' ('+ideas.length+')':'')+'</summary><p>These are real public pages or products, not confirmed offers or appointments. Choose one to confirm details before creating drafts.</p>'+(businessWebsiteIdeaLocal()?btn(ideas.length?'Refresh website ideas':'Find real website promotions','dex-real-ideas','quiet')+'<p role="status" data-dex-real-status>'+e(status)+'</p><div data-dex-real-rows>'+websiteIdeaCards(ideas)+'</div>':btn('Import content from my website','website-import','quiet'))+'</details>';
}
function businessWebsiteIdeaMarkup(){
 return '<section class="ms-context-guide"><strong>Use real website content</strong><p>Choose a discovered page or currently sellable product. Dex will ask you to confirm real promotion details.</p>'+(businessWebsiteIdeaLocal()?btn('Find real website promotions','dex-real-ideas','primary')+'<p data-dex-real-status role="status"></p><div data-dex-real-rows></div>':btn('Import content from my website','website-import','primary'))+'</section>';
}
async function businessWebsiteIdeaCheck(pick=null){
 const ref=modal,host=root.querySelector('[data-dex-real-rows]'),status=root.querySelector('[data-dex-real-status]');
 if(!(ref?.businessStarter||ref?.weeklyWebsite)||!host||!status||ref.realBusy||!businessWebsiteIdeaLocal())return;
 const chosen=pick===null?null:ref.realIdeas?.[pick];
 if(pick!==null&&!chosen)return;
 ref.realBusy=true;status.textContent=chosen?'Checking this item is still available…':'Checking published pages and available shop products…';
 try{
  const data=await request('dtrms_business_website_ideas',{});
  if(modal!==ref||!host.isConnected)return;
  const rows=ref.weeklyWebsite?M.weeklyWebsiteIdeas(state,data?.site,data?.products,ref.autopilotRows):M.businessWebsiteIdeas(state,data?.site,data?.products);
  ref.realIdeas=rows;
  if(chosen){
   const current=rows.find(r=>r.websiteIdeaKind===chosen.websiteIdeaKind&&r.link===chosen.link&&(!chosen.nativeProductId||chosen.nativeProductId===r.nativeProductId));
   if(current){
    const opts=ref.weeklyWebsite?{...ref.autopilotOptions,repeatDue:null}:null;
    const platforms=opts?[...new Set([...(opts.platforms?.length?opts.platforms:M.marketingCampaignPlatforms(current.type,[],savedCreationDefaults(null))),...(opts.vertical?['Instagram / Facebook Story','TikTok video']:[])])]:[];
    marketingCampaignForm({name:current.title,type:current.type,link:current.link,source:current,platforms,weeklyWebsite:opts});return;
   }
   status.textContent='This item is no longer eligible or already has a campaign. Choose another idea.';
  }else status.textContent=rows.length?'Found '+rows.length+' relevant destinations. Choose one to plan a promotion.':'No eligible new promotion sources were found. Use the preset ideas or website importer.';
  host.innerHTML=websiteIdeaCards(rows);
 }catch(ex){if(modal===ref)status.textContent='Could not verify the current website. '+(ex.message||'Try the website importer or enter the real details yourself.');}
 finally{ref.realBusy=false;}
}
function businessStarterShow(){
 const profile=workspaceBusiness(),ideas=M.businessStarterPlan(profile,savedCreationDefaults(null));
 show(state.campaigns.length?'Dex · Your marketing ideas':'Dex · Your first marketing ideas','<div class="ms-context-guide"><span class="ms-eyebrow">'+e(profile.label.toUpperCase())+'</span><strong>Choose one thing to promote</strong><p>Dex has suggested three ideas for your business. Add real details and a date, then review the drafts. Nothing is created until you confirm.</p></div><div class="ms-starter-ideas">'+ideas.map((idea,i)=>'<button type="button" class="ms-starter-card" data-action="dex-starter-pick:'+i+'"><span class="ms-starter-number">'+(i+1)+'</span><span><strong>'+e(idea.title)+'</strong><small>'+e(idea.help)+'</small><span class="ms-starter-goal">'+e(idea.goal)+'</span></span><span aria-hidden="true">›</span></button>').join('')+'</div><p class="ms-muted">These ideas are local suggestions, not claims about your stock, services or events.</p>'+businessWebsiteIdeaMarkup(),btn('Choose my own promotion','new','quiet')+btn('Back to Dex','marketing-assistant','quiet'),{lesson:false,simpleGuide:true,businessStarter:true});
}
function marketingAssistant(query='',contextId=''){
 const context=state.campaigns.find(c=>c.id===contextId),dock=front&&!context,sector=context?M.campaignBusinessProfile(context):workspaceBusiness(),example=M.isMusicBusiness(sector)?'my release':'my '+M.businessPreset(sector.id).types[0].toLowerCase();
 const examples=context?['Continue this campaign','Create a Facebook and Instagram post','Reuse my approved post','Review campaign results']:['What should I promote?','Plan next week’s marketing','What should I do today?','Create a Facebook and Instagram post','Reuse my approved post','Import content from my website','Check my publishing calendar'];
 const samples='<div class="ms-assistant-examples">'+examples.map(q=>front&&!dock?phoneTile(q,'Open guided task','marketing-example:'+q,q.includes('post')?'content':q.includes('result')?'review':'help'):btn(q,'marketing-example:'+q,'quiet')).join('')+'</div>';
 const shortcut=(label,action,kind,href='')=>{
  const icon=({plan:'<path d="M4 19V5m0 14h16M8 15v-4m5 4V8m5 7V4"/>',website:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-12 5h6"/>',shop:'<path d="M5 8h14l1 13H4L5 8zm4 0V6a3 3 0 0 1 6 0v2"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'})[kind];
  const attrs=' class="ms-btn quiet ms-dex-shortcut" data-dex-kind="'+kind+'"';
  const content='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg><span>'+e(label)+'</span>';
  return href?'<a'+attrs+' href="'+e(href)+'">'+content+'</a>':'<button type="button"'+attrs+' data-action="'+e(action)+'">'+content+'</button>';
 };
 const shortcuts=dock?'<div class="ms-dex-shortcuts" aria-label="Dex shortcuts">'+shortcut('Plan my marketing','dex-period','plan')+shortcut('Import website content','website-import','website')+shortcut('Promote a shop product','website-import:products','shop')+(cfg.mailDesk?shortcut('Email marketing','','mail',cfg.mailDesk):'')+'</div>':'';
 const greeting=dock?'<div class="ms-dex-heading"><span class="ms-dex-avatar">'+dexMark+'</span><div><strong>What are we promoting?</strong><p>Pick a shortcut or tell Dex what you want to do.</p></div></div>':'<div class="ms-dex-greeting"><strong>Hi, I’m Dex.</strong><p>Your marketing assistant. Tell me what you want to achieve.</p></div>';
 show(dock?'Ask Dex':'Ask Studio','<div class="ms-assistant-intro'+(dock?' ms-dex-sheet':'')+'">'+greeting+shortcuts+(dock&&state.businessProfile?'<div class="ms-dex-ideas-link">'+btn('Get campaign ideas','dex-starter','text-link')+'</div>':'')+(context?'<div class="ms-context-guide"><strong>Working on '+e(context.name)+'</strong><p>You can name a different saved campaign or choose one before continuing.</p></div>':'')+'<form id="ms-marketing-assistant">'+area('What would you like to do?','query',query,'required maxlength="500" rows="'+(dock?2:3)+'" placeholder="Create a Facebook and Instagram post for '+e(example)+'"')+marketingVoiceMarkup()+submit('Guide me')+'</form>'+(dock?'<details class="ms-dex-examples"><summary>Ideas to ask Dex</summary>'+samples+'</details>':samples)+'<p class="ms-muted">Free local guidance. Nothing is published or sent automatically.</p></div>',dock?'':btn('Close','close','quiet'),{lesson:false,simpleGuide:true,mobileSheet:dock,dexDock:dock,marketingContext:context?.id||''});
}
function marketingAnswer(query,plan=null,source='',previousQuery=''){
 const contextId=modal?.marketingContext||'',p=plan||M.contextualMarketingIntent(query,state.campaigns,contextId),x=state.campaigns.find(c=>c.id===p.campaignId),need=['create','reuse','research','results'].includes(p.intent)||(p.intent==='resume'&&!!(x||M.marketingCampaignMatches(query,state.campaigns).length));
 if(p.intent==='autopilot'){autopilotOpen(p.autopilot);return;}
 if(p.intent==='ideas'){businessStarterShow();return;}
 const descriptions={create:'I can prepare your platform selection and open the guided content creator.',reuse:'I can help you adapt approved artwork and captions for another platform.',research:'I can open the campaign research tools to help find suitable contacts.',results:'I can open the campaign results to review its recorded performance.',new:'I can prepare a complete campaign with a suggested teaser, launch and follow-up plan. Review the details before saving.',daily:'I can show your recorded marketing priorities and due tasks.',publishing:'I can open the publishing calendar and check saved records before you send anything.',resume:'I can open your saved promotion or help you find it.',website:'I can open the website importer to prepare a promotion from public posts, pages or products.',library:'I can open your saved media and brand assets.',help:'I can open the built-in guide. Search for the issue there.',unknown:'I am not sure which workflow you mean. Try a more specific request or choose an example.'};
 const single=need&&!x&&state.campaigns.length===1?state.campaigns[0]:null;
 const choose=need?'<p>Which campaign is this for?</p><div class="ms-flow-picker">'+state.campaigns.slice().reverse().map(c=>'<button class="ms-flow-campaign" type="button" data-action="marketing-go:'+e(c.id)+'"><strong>'+e(c.name)+'</strong><small>'+e(c.type)+' · '+e(date(c.date))+'</small></button>').join('')+'</div>':'';
 const action=p.intent==='unknown'?(writing().length&&!M.marketingRestricted(query)?btn('Ask AI to understand this','marketing-ai','primary')+'<p class="ms-muted">Sends only your request to an enabled AI provider. Do not include private information.</p>':''):need?(x?btn('Continue with '+x.name,'marketing-go:'+x.id,'primary')+btn('Choose another campaign','marketing-choose','quiet'):single?'<p>Suggested campaign: <strong>'+e(single.name)+'</strong></p>'+btn('Continue with '+single.name,'marketing-go:'+single.id,'primary')+btn('Create a campaign','marketing-go:new','quiet'):state.campaigns.length?choose:btn('Create a campaign','marketing-go:new','primary')):btn('Continue','marketing-go','primary');
 show('Ask Studio', '<div class="ms-assistant-conversation"><p class="ms-assistant-user">'+(previousQuery?e(previousQuery)+'<br>':'')+e(query)+'</p><div class="ms-context-guide"><strong>Dex · Marketing assistant</strong><p>'+e(descriptions[p.intent])+'</p>'+(source?'<p class="ms-muted">'+e(source)+'</p>':'')+(p.platforms.length?'<p><strong>Platforms:</strong> '+e(p.platforms.join(', '))+'</p>':'')+'</div>'+action+(need?'<form id="ms-marketing-followup">'+field('Or reply in your own words','reply','','text','required maxlength="500" placeholder="'+e(M.isMusicBusiness(workspaceBusiness())?'e.g. Underground EP, or also TikTok':'e.g. My promotion, or also TikTok')+'"')+marketingVoiceMarkup()+submit('Continue conversation')+'</form>':'')+'</div>',btn('Ask something else','marketing-assistant','quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,marketingPlan:p,marketingQuery:query,marketingPrevious:previousQuery,marketingContext:contextId});
}
async function marketingAI(){
 const ref=modal,q=ref?.marketingQuery;if(!q||ref.marketingPlan?.intent!=='unknown'||M.marketingRestricted(q)||aiBusy||!writing().length)return;
 aiBusy=true;const popup=aiProgressPopup('Understanding your request','Checking available AI services…',null,true);
 try{const result=await guidedAI({action:'marketing_route',name:'Studio request',request:q},ref,t=>M.parseMarketingRoute(t,q,state.campaigns),popup.status,[]);if(modal!==ref)return;popup.dispose();marketingAnswer(q,result?.value||ref.marketingPlan,result?result.model:'AI unavailable. Try a more specific request.');}finally{aiBusy=false;popup.dispose();}
}
async function marketingGo(arg){
 const p=modal?.marketingPlan;if(!p||p.intent==='unknown')return;
 if(busy||dirty||err||mediaSaving||publishingBusy){studioAlert('Finish saving your work first.');return;}
 const x=state.campaigns.find(c=>c.id===(arg||p.campaignId));
 if(!await close())return;
 if(p.intent==='new'||arg==='new'){marketingCampaignForm(p);return;}
 if(p.intent==='create'&&x){flowPlatforms(x.id,true,p.platforms);return;}
 if(p.intent==='reuse'&&x){current=x.id;const posts=(x.drafts||[]).filter(d=>M.crossPlatformTargets(d).length);show('Choose a post to reuse',posts.length?'<p>Select an approved post. Studio keeps the original unchanged.</p><div class="ms-flow-picker">'+posts.map(d=>'<button class="ms-flow-campaign" type="button" data-action="cross-multiple:'+e(x.id+'|'+d.id)+'"><strong>'+e(d.kind)+'</strong><small>'+e(String(M.publicCaption(d)||'').slice(0,130))+'</small></button>').join('')+'</div>':'<p>No approved reusable image posts yet. Create and review a post first.</p>'+btn('Create a post','quick-create:'+x.id,'primary'),btn('Close','close','quiet'),{lesson:false,simpleGuide:true});return;}
 if(['research','results'].includes(p.intent)&&x){current=x.id;go(p.intent==='research'?'research':'review');return;}
 if(p.intent==='website'){websiteImportForm();return;}
 if(p.intent==='resume'){if(x){current=x.id;const groups=M.batchGroups(x),g=groups.find(g=>M.batchJourney(x,g,calendarRecords,calendarLoaded,calendarLimited).action!=='done');if(g)openFlowBatch(x.id+'|'+g.id);else{go('studio');calendarLoad();}return;}const r=resumeGroup();if(r)openFlowBatch(r.x.id+'|'+r.g.id);else go('studio');return;}
 const target={daily:'daily',publishing:'publishing',library:'library',help:'help'}[p.intent];if(target){go(target);if(['daily','publishing'].includes(target))calendarLoad();}
}
function dexRepeatKey(){return resumeKey?resumeKey+':dex-repeat':'';}
function dexRepeatRead(){
 try{
  const pref=JSON.parse(localStorage.getItem(dexRepeatKey())||'null');
  return resumeKey&&['week','month'].includes(pref?.mode)&&M.offsetDate(pref.next,0)?pref:null;
 }catch{return null;}
}
function dexRepeatSave(mode){
 const key=dexRepeatKey(),box=root.querySelector('#ms-dex-repeat');
 if(!key||!box||modal?.autopilotBusy||sessionMismatch)return;
 try{
  if(mode==='off')localStorage.removeItem(key);
  else{
   const day=M.today();
   const next=mode==='month'?M.autopilotRequest('Plan next month',[],day).start:M.offsetDate(day,7);
   const opts=modal.autopilotOptions;
   const autoDraft=(opts.repeatDue?.mode===mode&&opts.repeatDue?.autoDraft===true)||!!box.querySelector('[name=autoDraft]:checked');
   localStorage.setItem(key,JSON.stringify({mode,next,vertical:opts.vertical===true,autoDraft}));
  }
  box.innerHTML=dexRepeatControls(modal.autopilotOptions);
 }catch{box.textContent='Could not save this setting. You can still plan manually.';}
}
function dexRepeatControls(opts){
 const pref=dexRepeatRead(),mode=opts.monthly?'month':'week';
 return (pref?'<p>Next automatic plan from '+e(date(pref.next))+' · '+(pref.mode==='month'?'monthly':'weekly')+(pref.autoDraft?' · prepares drafts':' · suggestions only')+(pref.vertical?' · includes Stories and TikTok':'')+'</p>'+btn('Turn off automatic plans','dex-repeat:off'):'')+
 (pref?.mode===mode?'':'<p>Dex can open new ideas when you visit Today on this device. Nothing is published.</p><label class="ms-task"><input type="checkbox" name="autoDraft"> Prepare visible promotions as drafts automatically when due. No AI calls or shop image imports.</label>'+btn((pref?'Switch to ':'Start ')+(mode==='month'?'monthly':'weekly')+' planning','dex-repeat:'+mode));
}
let dexRepeatAttempted=false;
function dexRepeatDue(){
 if(dexRepeatAttempted||!resumeKey||document.hidden||view!=='home'||modal||busy||dirty||err||mediaSaving||publishingBusy||sessionMismatch||guidedSetupActive())return;
 const pref=dexRepeatRead(),day=M.today();
 if(!pref||pref.next>day)return;
 dexRepeatAttempted=true;
 const opts=pref.mode==='month'?M.autopilotRequest('Plan next month',[],day):{start:day,days:7};
 autopilotOpen({...opts,vertical:pref.vertical===true,repeatDue:pref});
}
async function autopilotOpen(options={}){
 if(busy||dirty||err||mediaSaving||publishingBusy){studioAlert('Finish saving your work first.');return;}
 const opts={start:M.today(),days:7,...options,...(state.businessProfile?{businessProfile:workspaceBusiness(),brandName:defaultBrand()}:{} )};
 const query=opts.weekPick?'':String(opts.shopQuery||'').trim().slice(0,100);
 show('Dex · Plan my marketing','<p role="status">Reading your saved publishing records and available products…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,autopilotBusy:true});const ref=modal;
 try{
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',opts.weekPick?{revision:String(state.revision||0)}:{}));
  if(!snapshot||snapshot.limited)throw Error('Complete publishing records are required to avoid duplicate promotions. Check the calendar and try again.');
  if(modal!==ref)return;
  verifyDexWeekPick(opts,snapshot.items);
  let products=[],shopNote=opts.weekPick?'Rechecked the recommended platform and day against saved publishing records.':'No local catalogue selected for this business. Only suitable saved campaigns were considered.';
  if(selectedNativeShop()&&!opts.weekPick){
   try{
    let more=false;
    for(let page=1;page<=2;page++){
     const data=await request('dtrms_shop_products',{page,query,visibility:'Published',category:''});
     if(modal!==ref)return;
     if(!Array.isArray(data?.products)||typeof data.more!=='boolean')throw Error('Incomplete product list');
     products.push(...data.products);more=data.more;if(!more)break;
    }
    shopNote=query?(more?'Checked the first 48 matches. Use a more specific name or exact SKU for older products.':'Checked published products matching your search. Hidden and limited-visibility products can be selected.'):more?'Checked the first 48 recent published shop products. Hidden or limited-visibility products require selection; protected and unavailable products are excluded.':'Checked published shop products. Hidden or limited-visibility products require selection; protected and unavailable products are excluded.';
   }catch(ex){if(modal!==ref)return;products=[];shopNote='Shop check unavailable. Product promotions were excluded; other saved campaigns can still be considered.';}
  }
  if(modal!==ref)return;
  const rows=M.autopilotPlan(state.campaigns,products,snapshot.items,opts,savedCreationDefaults(null));
  let realIdeas=[],realStatus='';
  // Manual, general planning is an explicit request to find opportunities.
  // Repeated background draft preparation and narrow searches remain unchanged.
  if(weeklyWebsiteEligible(opts)&&businessWebsiteIdeaLocal()&&workspaceBusiness().id!=='dtr'){
   try{
    const data=await request('dtrms_business_website_ideas',{});
    if(modal!==ref)return;
    realIdeas=M.weeklyWebsiteIdeas(state,data?.site,data?.products,rows);
    realStatus=realIdeas.length?'Choose an idea to confirm the promotion and date.':'No additional relevant public destinations found.';
   }catch{if(modal!==ref)return;realStatus='Website check unavailable. Try again or continue with saved promotions.';}
  }
  showAutopilotPlan(rows,products,opts,shopNote,realIdeas,realStatus);
  if(!query&&opts.repeatDue&&JSON.stringify(dexRepeatRead())===JSON.stringify(opts.repeatDue)){
   dexRepeatSave(opts.repeatDue.mode);
   if(modal?.autopilotOptions)modal.autopilotOptions={...opts,repeatDue:null};
   const form=root.querySelector('#ms-autopilot');
   if(opts.repeatDue.autoDraft===true&&dexRepeatRead()?.next>M.today()&&form&&form.querySelector('[name=opportunity]:checked')){
    for(const name of ['dexAI','reuseShopArtwork'])if(form.elements[name])form.elements[name].checked=false;
    await applyAutopilot(form);
   }
  }
 }catch(ex){if(modal===ref)show('Dex · Plan unavailable','<p>'+e(ex.message)+'</p>',(opts.weekPick?btn('Refresh weekly review','nav:weekly','primary'):btn('Try again','dex-plan-retry','primary'))+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,autopilotRetry:opts});}
}
function dexShopSearch(opts){
 if(!selectedNativeShop()||opts.weekPick||opts.ids?.length)return '';
 const query=opts.shopQuery||'';
 return '<details class="ms-dex-shop-search"'+(query?' open':'')+'><summary>Find a shop product</summary><p>Search published products by name or use <code>sku:ABC123</code> for an exact SKU. You can select hidden products if their direct link is meant to be public.</p><form id="ms-dex-shop-search">'+field('Product name or SKU','query',query,'search','required maxlength="100"')+submit('Search shop')+'</form>'+(query?btn('Back to all ideas','dex-plan-reset','quiet'):'')+'</details>';
}
function weeklyBusinessFocus(opts){
 if(!weeklyWebsiteEligible(opts)||!state.businessProfile||workspaceBusiness().id==='dtr')return '';
 const p=workspaceBusiness(),focus=M.businessMarketingFocus({businessType:p.label,type:M.businessPreset(p.id).types[0]});
 if(!focus)return '';
 return '<details class="ms-context-guide"><summary>How to promote this business for free</summary><ol class="ms-business-plan-steps">'+focus.steps.map(t=>'<li>'+e(t)+'</li>').join('')+'</ol><p><strong>Measure:</strong> '+e(focus.metric)+'</p><p class="ms-muted">Set an optional spending cap in the relevant campaign’s Marketing plan &amp; budget. Nothing is spent automatically.</p></details>';
}
function weeklyTimingMarkup(timing){
 return timing?'<span class="ms-dex-timing"><strong>'+e(timing.label)+'</strong><span>'+e(timing.tip)+'</span></span>':'';
}
function showAutopilotPlan(rows,products,opts,shopNote,realIdeas=[],realStatus=''){
 const end=M.offsetDate(opts.start,opts.days-1),total=rows.reduce((n,r)=>n+r.platforms.length,0);
 const list=rows.map((r,i)=>(opts.weekPick?'<div class="ms-autopilot-choice"><input type="hidden" name="opportunity" value="'+i+'">':'<label class="ms-autopilot-choice"><input type="checkbox" name="opportunity" value="'+i+'"'+(opts.shopQuery||r.visibility&&r.visibility!=='visible'?'':' checked')+'>')+'<span><strong>'+e(r.title)+'</strong>'+(r.visibility&&r.visibility!=='visible'?'<small><strong>'+ (r.visibility==='hidden'?'Hidden from shop':'Limited shop visibility')+' · select only if you intend to promote this direct link</strong></small>':'')+'<small>'+e(date(r.date))+' · '+e(r.platforms.join(', '))+'</small>'+(opts.weekPick?weeklyTimingMarkup(M.weeklyPromotionTiming(r)):'<small>'+e(r.reason)+'</small>')+'<small>'+ (r.campaignId?'Existing campaign':'New shop campaign')+'</small></span>'+(opts.weekPick?'</div>':'</label>')).join('');
 show(opts.weekPick?'Dex · Review the recommended post':'Dex · Your marketing plan','<div class="ms-context-guide"><strong>'+e(opts.weekPick?'From your weekly review':opts.shopQuery?'Shop results for “'+opts.shopQuery+'”':date(opts.start)+' – '+date(end))+'</strong><p>'+ (rows.length?(opts.weekPick?'One editable draft. Nothing is scheduled.':rows.length+' opportunities · '+total+' editable drafts'):realIdeas.length?'No saved promotions to prepare · '+realIdeas.length+' website ideas to confirm':'No suitable new opportunities in this period')+'</p>'+(resumeKey&&opts.days!==14&&!opts.type&&!opts.products&&!opts.ids?.length&&!opts.shopQuery?'<div id="ms-dex-repeat">'+dexRepeatControls(opts)+'</div>':'')+'<details><summary>What Dex checked</summary><p>'+e(shopNote)+'</p></details></div>'+dexShopSearch(opts)+(rows.length?'<form id="ms-autopilot">'+(opts.weekPick?'':'<p>Choose your promotions. Nothing will be scheduled.</p>')+'<div class="ms-autopilot-grid">'+list+'</div>'+(opts.weekPick?'':'<details><summary>Artwork and AI options</summary>'+(rows.some(r=>r.productId&&products.some(p=>p.id===r.productId&&p.image))?'<label class="ms-task"><input type="checkbox" name="reuseShopArtwork"> Use the selected products’ shop images (I have permission to use them in promotions)</label>':'')+(writing().length&&rows.some(r=>r.productId&&r.platforms.some(k=>['Facebook post','Instagram post'].includes(k)))?'<label class="ms-task"><input type="checkbox" name="dexAI"> Improve shop feed captions with AI. Send product titles, brand and campaign settings only if your writing providers have billing disabled.</label>':'')+'<p class="ms-muted">Dex prepares platform-specific wording and editable designs. If permitted, available shop images are reused; otherwise a free Studio design is ready to review. Videos still require rendering.</p></details>')+'<p id="ms-autopilot-status" role="status"></p>'+submit(opts.weekPick?'Prepare this draft':'Prepare selected promotions')+'</form>':(opts.shopQuery?'<p>No eligible matching products fit this plan. Try another search or check for an existing promotion in the calendar.</p>':'<p>Existing dated promotions, unavailable products and occupied platform dates are skipped. You can create a specific promotion manually.</p>')+(state.businessProfile&&!opts.shopQuery&&!opts.weekPick?btn('Ideas for my business','dex-starter','primary')+btn('Choose a shop product','website-import:products','quiet'):btn('Choose a shop product','website-import:products','primary')))+weeklyWebsiteMarkup(opts,realIdeas,realStatus,rows.length>0)+weeklyBusinessFocus(opts),btn('Ask Dex','marketing-assistant','quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,autopilotRows:rows,autopilotProducts:products,autopilotOptions:opts,weeklyWebsite:weeklyWebsiteEligible(opts),realIdeas});
}
async function dexCheck(rows){
 const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',{revision:String(state.revision||0)}));
 if(!snapshot||snapshot.limited||busy||dirty||err)throw Error('Save changes and refresh the calendar first.');
 for(const {x,d} of rows){
  if(!state.campaigns.includes(x)||!x.drafts.includes(d)||!M.canChangeSuggestedDay(x,d,snapshot.items,true)||!d.text?.trim()||M.draftCaptionIssue(d))throw Error('A post needs individual review. Check the calendar.');
 }
 return snapshot.items;
}
function dexMinute(id,time){
 return id+'|'+Math.floor(new Date(time).getTime()/60000);
}
async function dexReview(items){
 if(!items||publishingBusy)return;
 show('Review feed posts','<p role="status">Opening artwork…</p>',btn('Close','close'),{lesson:false});const ref=modal;
 try{
  const rows=[];
  for(const {x,drafts} of items)for(const d of drafts){
   if(!['Facebook post','Instagram post'].includes(d.kind)||d.approved||!d.text?.trim()||M.draftCaptionIssue(d))continue;
   if(modal!==ref)return;
   const preview=previewThumbnail(await savedPostCanvas(x,d),true);
   rows.push({x,d,preview});
  }
  await dexCheck(rows);if(modal!==ref)return;
  if(!rows.length)throw Error('Open each promotion to review its media.');
  const separate=items.reduce((n,item)=>n+item.drafts.length,0)-rows.length;
  show('Review feed posts','<form id="ms-dex-review"><p>Check the wording, links and artwork rights. Approving saves your choices without sending anything.</p>'+(separate?'<p>'+separate+' other posts outside this review. Check them individually in Content.</p>':'')+'<label class="ms-task"><input type="checkbox" name="allFeeds"> Select all feed posts</label>'+rows.map(({x,d,preview},i)=>'<label class="ms-autopilot-choice"><input type="checkbox" name="feed" value="'+i+'"><span><strong>'+e(x.name)+' · '+e(d.kind)+' · '+e(date(d.packageDate))+'</strong><img class="ms-pub-preview" src="'+preview+'" alt="Post artwork"><span style="white-space:pre-wrap">'+e(d.text)+'</span><small>'+e(d.post.postLink||'')+'</small></span></label>').join('')+'<p role="status">0 of '+rows.length+' selected</p><button type="submit" class="ms-btn primary" value="buffer" disabled>Approve and choose Buffer times</button><button type="submit" class="ms-btn quiet" value="save" disabled>Approve only</button></form>',btn('Close','close'),{lesson:false,dexRows:rows});
  const form=root.querySelector('#ms-dex-review'),all=form.elements.allFeeds,feeds=[...form.querySelectorAll('[name=feed]')];
  form.addEventListener('change',ev=>{
   if(ref.working)return;
   if(ev.target===all)for(const field of feeds)field.checked=all.checked;
   const count=feeds.filter(field=>field.checked).length;
   all.checked=count===feeds.length;
   all.indeterminate=count>0&&!all.checked;
   form.querySelector('[role=status]').textContent=count+' of '+feeds.length+' selected';
   for(const button of form.querySelectorAll('[type=submit]'))button.disabled=!count;
  });
 }catch(ex){if(modal===ref)show('Review unavailable','<p>'+e(ex.message)+'</p>',btn('Close','close'),{lesson:false});}
}
async function dexApprove(f,continueToBuffer){
 const ref=modal;if(!ref?.dexRows||ref.working||publishingBusy)return;
 const keys=new FormData(f).getAll('feed'),rows=ref.dexRows.filter((_,i)=>keys.includes(String(i))),s=f.querySelector('[role=status]');
 if(!rows.length){s.textContent='Select a post to approve.';return;}
 ref.working=true;lockMediaForm(f,true);
 try{
  const dexHistory=await dexCheck(rows);if(modal!==ref||!f.isConnected)return;
  for(const {d} of rows){d.approved=true;d.batchWaiting=false;}
  close(true);await confirmedChange(()=>continueToBuffer?dexAccounts(rows,'',dexHistory):show('Feed posts approved','<p>'+rows.length+' approved. Nothing scheduled yet.</p>',btn('Choose Buffer accounts','dex-accounts','primary')+btn('Finish','close'),{lesson:false,dexApproved:rows,dexHistory}));
 }catch(ex){s.textContent=ex.message;}finally{ref.working=false;if(f.isConnected)lockMediaForm(f,false);}
}
function dexPreferences(action){
 const f=root.querySelector('#ms-dex-schedule'),batch=modal?.dexSchedule;
 if(!f||!batch||!resumeKey||publishingBusy||sessionMismatch)return;
 const status=f.querySelector('[role=status]'),scopes=[...new Set(batch.rows.map(({x})=>M.bufferPreferenceScope(state,x)))];if(scopes.length>1){status.textContent='These posts belong to different businesses. Choose each account manually.';return;}const key='dtrms-feed-v1:'+JSON.stringify([location.pathname,String(cfg.sessionUser),String(batch.org),...(scopes[0]?[scopes[0]]:[])]);
 try{
  if(action==='forget'){localStorage.removeItem(key);status.textContent='Preferences removed. Current selections are unchanged.';return;}
  if(action==='save'){
   const prefs={};
   for(const [i,{d}] of batch.rows.entries()){
    const ch=batch.choices[i][f.elements['account'+i].value];if(!ch)continue;
    const time=f.elements['due'+i].value.slice(11,16);
    if(!time){status.textContent='Choose a time for each selected post.';return;}
    const prior=prefs[d.kind];
    if(prior&&(prior.id!==ch.id||prior.time!==time)){status.textContent='Choose one account and time per platform before saving preferences.';return;}
    prefs[d.kind]={id:ch.id,time};
   }
   if(!Object.keys(prefs).length){status.textContent='Select an account to remember.';return;}
   localStorage.setItem(key,JSON.stringify(prefs));status.textContent='Saved the selected platforms on this device. Nothing scheduled.';return;
  }
  if(action!=='apply')return;
  const prefs=JSON.parse(localStorage.getItem(key)||'{}');let count=0;
  batch.rows.forEach(({d},i)=>{
   const pref=prefs?.[d.kind],account=f.elements['account'+i],due=f.elements['due'+i];
   if(account.value!==''||!pref||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(pref.time))return;
   const idx=batch.choices[i].findIndex(ch=>ch.id===pref.id);
   if(idx<0)return;
   account.value=String(idx);due.value=(due.value.slice(0,10)||d.packageDate)+'T'+pref.time;count++;
  });
  dexWeekBufferInvalidate(f,batch);status.textContent=count?count+' posts filled. Review the times and clear any accounts to skip.':'No matching saved accounts for blank posts in this workspace.';
 }catch{status.textContent='Preferences unavailable. Select accounts manually.';}
}
function dexFill(i){
 const batch=modal?.dexSchedule,f=root.querySelector('#ms-dex-schedule');
 if(!batch||!f||publishingBusy||!batch.rows[i])return;
 const status=f.querySelector('[role=status]'),source=f.elements['account'+i].value,time=f.elements['due'+i].value.slice(11,16);
 if(!source||!time){status.textContent='Choose an account and time first.';return;}
 const channel=batch.choices[i][source];if(!channel)return;
 let count=0;
 batch.rows.forEach(({x,d},j)=>{
  if(M.bufferPreferenceScope(state,x)!==M.bufferPreferenceScope(state,batch.rows[i].x))return;
  const target=f.elements['account'+j],due=f.elements['due'+j],index=batch.choices[j].findIndex(ch=>ch.id===channel.id&&ch.service===channel.service);
  if(index<0||target.value!==''||j===i)return;
  target.value=String(index);due.value=(due.value.slice(0,10)||d.packageDate)+'T'+time;count++;
 });
 dexWeekBufferInvalidate(f,batch);status.textContent=count+' more posts filled. Check accounts and local times before scheduling.';
}
function dexTimeHint(i,apply=false){
 const batch=modal?.dexSchedule,f=root.querySelector('#ms-dex-schedule');
 if(!batch||!f||publishingBusy||!batch.rows[i])return;
 const channel=batch.choices[i][f.elements['account'+i].value],due=f.elements['due'+i],hint=f.querySelector('[data-dex-time="'+i+'"]');
 const suggestion=M.dexUsualTime(batch.dexHistory,channel?.id);
 hint.innerHTML='';
 if(!suggestion||!due.value)return;
 const value=due.value.slice(0,10)+'T'+suggestion.time;
 if(new Date(value).getTime()<Date.now()+60000||value===due.value)return;
 if(apply){due.value=value;dexWeekBufferInvalidate(f,batch);f.querySelector('[role=status]').textContent='Time updated. Nothing scheduled.';return;}
 hint.innerHTML=btn('Use '+suggestion.time+' · usual time on '+suggestion.days+' days','dex-time:'+i,'quiet');
}
async function dexAccounts(rows,selectedOrg='',dexHistory=modal?.dexHistory||[],weekly=modal?.dexWeeklyPlan||null){
 if(!rows||publishingBusy)return;
 const back=weekly?btn('Back to weekly review','dex-week-queue','quiet'):btn('Close','close'),opts={lesson:false,simpleGuide:!!weekly,mobileSheet:!!weekly&&front};
 show('Buffer scheduling','<p>Checking connected accounts…</p>',back,opts);const ref=modal;
 try{
  const orgs=(await request('dtrms_pub_orgs',{})).organizations;
  if(modal!==ref)return;
  if(!Array.isArray(orgs)||!orgs.length)throw Error('Connect a Buffer workspace first.');
  if(!selectedOrg&&orgs.length>1){
   show('Choose a Buffer workspace',orgs.map((o,i)=>btn(e(o.name||o.id),'dex-org:'+i,'quiet')).join(''),back,{...opts,dexOrgs:orgs,dexApproved:rows,dexHistory,dexWeeklyPlan:weekly});return;
  }
  const org=selectedOrg||orgs[0].id;
  if(!org||!orgs.some(o=>o.id===org))throw Error('Workspace unavailable. Check your Buffer connection.');
  const channels=(await request('dtrms_pub_channels',{org})).channels.filter(ch=>pubDelivery(ch)==='automatic');
  if(modal!==ref)return;
  const choices=rows.map(({d})=>channels.filter(ch=>ch.service===(d.kind==='Facebook post'?'facebook':'instagram')));
  if(weekly&&!choices.some(c=>c.length))throw Error('This workspace has no matching automatic Facebook or Instagram accounts. Your approved posts are unchanged.');
  if(weekly&&!dexWeekApprovalCurrent(weekly.revision))throw Error('The workspace changed. Return to weekly review before planning.');
  const mobile=!!weekly&&front&&window.matchMedia('(max-width: 740px)').matches;
  const preferenceButtons=btn('Remember selected accounts and times','dex-prefs:save','quiet')+btn('Forget saved preferences','dex-prefs:forget','quiet');
  const singleScope=new Set(rows.map(({x})=>M.bufferPreferenceScope(state,x))).size<=1;
  const preferences=resumeKey&&singleScope?(mobile?'<details class="ms-week-options"><summary>Saved choices on this phone</summary><p>Use or remember one account and time per platform.</p>'+btn('Use saved accounts and times','dex-prefs:apply','quiet')+preferenceButtons+'</details>':btn('Use saved accounts and times','dex-prefs:apply','quiet')+'<details><summary>Preferences on this device</summary><p>Save one account and local time per platform. This replaces saved choices for this workspace.</p>'+preferenceButtons+'</details>'):'';
  const cards=rows.map(({x,d,preview},i)=>{
   const unavailable=weekly&&!choices[i].length,facebook=d.kind==='Facebook post',service=facebook?'facebook':'instagram',savedId=M.matchingBusinessChannel(state,x,org,service,choices[i]);
   const artwork='<img class="ms-pub-preview" src="'+preview+'" alt="Approved artwork"><p class="ms-week-caption">'+e(d.text)+'</p>';
   const businessLabel=state.businessProfile?'<small>'+e(x.businessBrand||x.identity?.name||M.campaignBusinessProfile(x).label)+'</small>':'';
   const title=mobile?'<header class="ms-week-card-head"><span class="ms-week-platform" data-network="'+(facebook?'facebook':'instagram')+'">'+(facebook?'Facebook':'Instagram')+'</span><h3>'+e(x.name)+'</h3>'+businessLabel+'</header>':'<strong>'+e(x.name)+' · '+e(d.kind)+'</strong>'+businessLabel;
   const fill=rows.some((z,j)=>j!==i&&z.d.kind===d.kind&&M.bufferPreferenceScope(state,z.x)===M.bufferPreferenceScope(state,x))&&choices[i].length?btn('Fill blank '+(facebook?'Facebook':'Instagram')+' posts with this account and time','dex-fill:'+i,'quiet'):'';
   return '<section'+(weekly?' class="ms-dex-approval-card"':'')+'>'+title+(mobile?'':artwork)
    +'<label class="ms-field">Account<select name="account'+i+'"'+(unavailable?' disabled':'')+'><option value="">'+(unavailable?'No matching automatic account':'Skip this post')+'</option>'+choices[i].map((ch,j)=>'<option value="'+j+'" '+(ch.id===savedId?'selected':'')+'>'+e(ch.name)+' · '+e(ch.id)+'</option>').join('')+'</select></label>'
    +'<label class="ms-field ms-week-time">Publish at<input type="datetime-local" name="due'+i+'" value="'+e(d.packageDate)+'T18:00"'+(unavailable?' disabled':'')+'></label>'
    +(mobile?'<details class="ms-week-options"><summary>Preview post'+(fill?' &amp; more options':'')+'</summary>'+artwork+'<div data-dex-time="'+i+'"></div>'+fill+'</details>':'<div data-dex-time="'+i+'"></div>'+fill)+'</section>';
  }).join('');
  const check=btn(weekly?'Check accounts and times':'Check times without scheduling','dex-check-times',weekly?'primary':'');
  const schedule=weekly?'<button type="submit" class="ms-btn '+(mobile?'primary':'quiet')+'" disabled>Schedule checked posts</button>':submit('Schedule selected posts');
  const intro='<p>Choose an automatic account for each post to schedule. Times use this device’s local time. Leave an account blank to skip.</p>'+(weekly?'<p>Check accounts and times first. Nothing is scheduled until you choose Schedule checked posts.</p>':'');
  const omitted=weekly?.omitted?'<p>'+weekly.omitted+' other approved posts are not shown here. Open them from their saved promotions.</p>':'';
  const form=mobile?'<div data-week-choices><div class="ms-week-step"><span>Step 1 of 2</span><strong>Choose accounts and times</strong><p>Leave an account blank to skip that post. Times are local to this phone.</p></div>'+omitted+preferences+cards+'</div><div class="ms-week-step" data-week-confirm hidden><span>Step 2 of 2</span><strong>Review your schedule</strong><p>Confirm only when the accounts and times look right.</p></div><div class="ms-week-message" role="status"></div><div class="ms-week-actions">'+check+'<div data-week-send hidden>'+schedule+btn('Edit accounts and times','dex-week-edit-schedule','quiet')+'</div></div>':intro+omitted+preferences+cards+'<p role="status"></p>'+check+schedule;
  show(mobile?'Plan your posts':'Schedule feed posts','<form id="ms-dex-schedule"'+(mobile?' data-week-mobile':'')+'>'+form+'</form>',back,{...opts,noStepHelp:mobile,dexSchedule:{rows,choices,org,dexHistory,weekly,checked:''}});
 }catch(ex){if(modal===ref)show('Posts remain approved','<p>'+e(ex.message)+'</p>',back,opts);}
}
function dexSpace(){
 const f=root.querySelector('#ms-dex-schedule'),batch=modal?.dexSchedule;
 if(!f||!batch||publishingBusy||modal.working||sessionMismatch)return;
 const status=f.querySelector('[role=status]'),used=new Set(batch.reserved||[]),duplicates=[],changes=[];
 for(const [i,choices] of batch.choices.entries()){
  const ch=choices[f.elements['account'+i].value];if(!ch)continue;
  const input=f.elements['due'+i],key=dexMinute(ch.id,input.value);
  if(!input.value)continue;
  if(used.has(key))duplicates.push({input,id:ch.id});
  used.add(key);
 }
 for(const {input,id} of duplicates){
  const start=input.valueAsNumber,day=input.value.slice(0,10);
  for(let n=1;n<=48;n++){
   const value=new Date(start+n*1800000).toISOString().slice(0,16);
   if(!value.startsWith(day)){status.textContent='No later half-hour slot on that day. Choose another time manually. Nothing changed.';return;}
   const slot=dexMinute(id,value);
   if(used.has(slot))continue;
   used.add(slot);changes.push({input,value});break;
  }
 }
 for(const {input,value} of changes)input.value=value;
 dexWeekBufferInvalidate(f,batch);
 status.textContent=changes.length?'Moved '+changes.length+' to later times. Review before scheduling.':'No duplicate times in this selection.';
}
function dexWeekBufferOutcome(rows,jobs,count,stopped,attempt,reason){
 const card=(job,detail='')=>'<li class="ms-dex-approval-card"><strong>'+e(job.x.name+' · '+job.d.kind)+'</strong>'+(job.ch?'<p>'+e(job.ch.name)+' · '+e(new Date(job.due).toLocaleString())+'</p>':'')+(detail?'<p>'+e(detail)+'</p>':'')+'</li>';
 const group=(label,items,collapsed=false)=>!items.length?'':(collapsed?'<details><summary>'+label+' ('+items.length+')</summary>':'<section><h3>'+label+' ('+items.length+')</h3>')+'<ul class="ms-dex-approval-list">'+items.join('')+'</ul>'+(collapsed?'</details>':'</section>');
 const pending=attempt?jobs[count]:null;
 const skipped=rows.filter(row=>!jobs.some(job=>job.d===row.d&&job.x===row.x));
 const stoppedCard=stopped&&!pending?card(stopped,reason):'';
 const rest=jobs.slice(count+(pending?1:0)).filter(job=>!stoppedCard||job!==stopped);
 show(reason?'Scheduling stopped':'Buffer schedule confirmed',
  '<p role="status">'+(pending?'The last request may have succeeded. Check Buffer and the calendar before trying that post again.':reason?(stoppedCard?'Dex stopped before submitting the next post.':e(reason)):'Buffer confirmed '+count+(count===1?' booking.':' bookings.')+' These are scheduled, not published.')+'</p>'
  +group('Check in Buffer',pending?[card(pending,'Buffer didn’t confirm this booking.')]:[])
  +group('Booked in Buffer',jobs.slice(0,count).map(job=>card(job)))
  +group('Not sent to Buffer',[...(stoppedCard?[stoppedCard]:[]),...rest.map(job=>card(job))])
  +group('Not selected',skipped.map(job=>card(job)),true),
  btn('Open publishing calendar','nav:publishing','primary')+btn('Back to weekly review','dex-week-queue','quiet'),
  {lesson:false,simpleGuide:true,mobileSheet:front});
}
async function dexSend(f,checkOnly=false){
 const ref=modal;if(!f||!ref?.dexSchedule||publishingBusy||ref.working)return;
 const batch=ref.dexSchedule,{rows,choices,org,weekly}=batch,s=f.querySelector('[role=status]'),data=new FormData(f),jobs=[],slots=new Set();
 const stamp=weekly?dexWeekBufferStamp(f,batch):'';
 if(weekly){
  if(!dexWeekApprovalCurrent(weekly.revision)){batch.checked='';f.querySelector('[type=submit]').disabled=true;dexWeekMobileStep(f,false);s.textContent='The workspace changed. Return to weekly review before scheduling.';return;}
  if(!checkOnly&&batch.checked!==stamp){dexWeekBufferInvalidate(f,batch);s.textContent='Check accounts and times before scheduling.';return;}
  batch.checked='';f.querySelector('[type=submit]').disabled=true;
 }
 for(const [i,row] of rows.entries()){
  const ch=choices[i][data.get('account'+i)];if(!ch)continue;
  const when=new Date(data.get('due'+i)),key=ch.id+'|'+Number(when);
  if(!Number.isFinite(+when)||+when<Date.now()+60000){s.textContent='Choose a time at least one minute ahead for post '+(i+1)+'.';return;}
  if(slots.has(key)){s.innerHTML='Two posts share an account and time. Keep the first and move duplicates in 30-minute steps on the same day. '+btn('Move duplicate times','dex-space');return;}
  slots.add(key);jobs.push({...row,ch,due:when.toISOString()});
 }
 if(!jobs.length){s.textContent='Choose at least one account.';return;}
 publishingBusy=true;ref.working=true;lockMediaForm(f,true);let count=0,attempt=false,stopped=null;
 try{
  const shopChecks=new Map();
  for(const {x} of jobs){
   const id=M.nativeProductId(x.nativeProductId);
   if(!id)continue;
   s.textContent='Checking shop availability…';
   if(!shopChecks.has(id)){
    const result=await request('dtrms_shop_product_review',{id:String(id)});
    if(modal!==ref||!f.isConnected)return;
    shopChecks.set(id,result?.product);
   }
   const product=shopChecks.get(id);
   if(!M.autopilotProduct(product)||product.id!==id||product.link!==x.link){
    lockMediaForm(f,false);
    s.textContent='Check stock and the shop link for '+x.name+'. Nothing sent. Skip this product or review it in the shop.';
    return;
   }
  }
  const records=await dexCheck(jobs);
  if(modal!==ref||!f.isConnected)return;
  if(weekly){
   const eligible=dexWeekApprovalState(weekly.week,{items:records,limited:false},true);
   stopped=jobs.find(({x,d})=>!eligible.some(a=>a.x===x&&a.d===d))||null;
   if((state.revision||0)!==weekly.revision||stopped)throw Error('The approved posts changed. Go back to weekly review. Nothing was scheduled.');
  }
  const reserved=new Set();
  for(const {channelId,receipt} of records){
   if(channelId&&receipt.status==='scheduled'&&receipt.dueAt)
    reserved.add(dexMinute(channelId,receipt.dueAt));
  }
  s.textContent='Checking scheduled times in Buffer…';
  const accounts=[...new Set(jobs.map(job=>job.ch.id))];
  try{
   let cursor='';
   for(let page=0;page<5;page++){
    const result=await request('dtrms_pub_slots',{org,accounts:accounts.join(','),cursor});
    if(modal!==ref||!f.isConnected)return;
    if(!Array.isArray(result.slots)||typeof result.cursor!=='string')throw Error();
    for(const {channelId,dueAt} of result.slots){
     if(!accounts.includes(channelId)||!Number.isFinite(Date.parse(dueAt)))throw Error();
     reserved.add(dexMinute(channelId,dueAt));
    }
    cursor=result.cursor;
    if(!cursor)break;
   }
   if(cursor)throw Error();
  }catch{
   lockMediaForm(f,false);
   s.textContent='Could not check the full Buffer schedule. Nothing sent. Retry or select fewer accounts.';
   return;
  }
  ref.dexSchedule.reserved=reserved;
  const clashes=jobs.filter(job=>reserved.has(dexMinute(job.ch.id,job.due)));
  const clash=clashes[0];
  if(clash){
   lockMediaForm(f,false);
   s.innerHTML='Already scheduled in Buffer or Studio. Nothing sent.<ul>'+clashes.map(job=>'<li>'+e(job.ch.name)+' · '+e(new Date(job.due).toLocaleString())+'</li>').join('')+'</ul>'+btn('Move duplicate times','dex-space');
   return;
  }
  if(checkOnly){
   lockMediaForm(f,false);
   if(weekly){batch.checked=stamp;f.querySelector('[type=submit]').disabled=false;}
   s.innerHTML='No clashes found at '+e(new Date().toLocaleTimeString())+'. Nothing scheduled.<ul>'+jobs.map(job=>'<li>'+(weekly?e(job.x.name+' · '+job.d.kind)+'<br>':'')+e(job.ch.name)+' · '+e(new Date(job.due).toLocaleString())+'</li>').join('')+'</ul>Skipped '+(rows.length-jobs.length)+'. Times will be checked again before scheduling.';
   if(weekly)dexWeekMobileStep(f,true,true);
   return;
  }
  for(const job of jobs){
   const {x,d,preview,ch,due}=job;stopped=job;
   if(modal!==ref||!f.isConnected)return;
   s.textContent='Scheduling '+(count+1)+' of '+jobs.length+'…';
   const canvas=await savedPostCanvas(x,d);
   if(!M.postReady(d)||previewThumbnail(canvas)!==preview)throw Error('Review the artwork again.');
   const ids={campaign:x.id,draft:d.id,channel:ch.id};
   const check=await request('dtrms_pub_receipt',ids);
   if(modal!==ref||!f.isConnected)return;
   if(check.receipt||busy||dirty||err)throw Error('Check the calendar before continuing.');
   attempt=true;calendarLoaded=false;
   const result=await request('dtrms_pub_schedule',{...ids,org,delivery:'automatic',due,revision:String(state.revision||0),approved:'yes',text:d.text,image:canvas.toDataURL('image/png'),preview,videoId:'',storyArtworkOnly:'',brandOrganic:'',brandedContent:'',aiGenerated:''});
   if(!result.receipt?.id||result.receipt.status!=='scheduled')throw Error('Check Buffer.');
   count++;attempt=false;
  }
  if(modal===ref&&weekly)dexWeekBufferOutcome(rows,jobs,count,null,false,'');
  else if(modal===ref)show('Buffer schedule confirmed','<p>'+count+' posts scheduled.</p>',btn('Close','close'),{lesson:false});
 }catch(ex){if(modal===ref&&weekly)dexWeekBufferOutcome(rows,jobs,count,stopped,attempt,ex.message||'Check the publishing calendar before continuing.');
 else if(modal===ref)show('Scheduling stopped','<p>'+count+' confirmed. '+(attempt?'Check Buffer and the calendar before retrying. The last request may have succeeded.':e(ex.message))+'</p>',btn('Close','close'),{lesson:false});}
 finally{
  publishingBusy=false;ref.working=false;
  if(weekly&&!batch.checked&&modal===ref&&f.isConnected){
   dexWeekMobileStep(f,false);
   if(!checkOnly&&f.hasAttribute('data-week-mobile')){
    s.tabIndex=-1;s.focus({preventScroll:true});s.scrollIntoView({block:'nearest'});
   }
  }
 }
}
async function applyAutopilot(f){
 const ref=modal,rows=ref?.autopilotRows;
 if(!rows||ref.autopilotBusy||busy||dirty||err||mediaSaving||publishingBusy)return;
 const formData=new FormData(f),selected=new Set(formData.getAll('opportunity')),chosen=rows.filter((r,i)=>selected.has(String(i))),status=f.querySelector('#ms-autopilot-status'),reuseArtwork=formData.has('reuseShopArtwork');
 if(!chosen.length){status.textContent='Choose at least one opportunity.';return;}
 ref.autopilotBusy=true;lockMediaForm(f,true);status.textContent='Checking your selected promotions against current products and publishing records…';
 try{
  const snapshot=M.calendarSnapshot(await request('dtrms_pub_calendar',ref.autopilotOptions.weekPick?{revision:String(state.revision||0)}:{}));
  if(!snapshot||snapshot.limited)throw Error('Complete publishing records are needed. No drafts were created.');
  if(modal!==ref)return;
  const reviewWeek=verifyDexWeekPick(ref.autopilotOptions,snapshot.items);
  const products=ref.autopilotProducts.slice();
  for(const row of chosen.filter(r=>r.productId)){
   if(!selectedNativeShop())throw Error('The selected business no longer matches this local shop. Regenerate the plan.');
   const data=await request('dtrms_shop_product_review',{id:String(row.productId)});if(modal!==ref)return;
   const p=data?.product;
   if(!M.autopilotProduct(p)||p.id!==row.productId||p.link!==row.link||p.visibility!==row.visibility)throw Error('A selected shop product changed or is no longer eligible. Close and regenerate the plan. Nothing was created.');
   const i=products.findIndex(z=>z.id===p.id);if(i<0)throw Error('Product could not be verified. Regenerate the plan.');products[i]=p;
  }
  const fresh=M.autopilotPlan(state.campaigns,products,snapshot.items,ref.autopilotOptions,savedCreationDefaults(null));
  if(chosen.some(r=>!fresh.some(n=>JSON.stringify(n)===JSON.stringify(r))))throw Error('Your plan has changed. Close and regenerate it before preparing drafts.');
  if(modal!==ref||!f.isConnected||busy||dirty||err||mediaSaving||publishingBusy)return;
  const prepared=[];
  for(const r of chosen){
   const existing=state.campaigns.find(c=>c.id===r.campaignId);
   const x=existing||M.newCampaign(identityForNewCampaign({name:r.title,type:r.type,date:r.date,link:r.link,nativeProductId:r.productId,genre:businessValue('genre'),audience:businessValue('audience'),goal:businessValue('goal')||'Awareness',budget:'0'}));
   const product=products.find(p=>p.id===r.productId),prefs=M.campaignCreationDefaults(x,state.creationDefaults),drafts=M.autopilotDrafts(x,brand(x),{kinds:r.platforms,date:r.date,phase:r.phase,label:ref.autopilotOptions.monthly?'Dex monthly promotion':'Dex weekly promotion',defaults:prefs,weeklyRecommendation:!!reviewWeek},product);
   if(!drafts.length||x.drafts.length+drafts.length>100||drafts.some(d=>d.approved))throw Error('A promotion could not be prepared. No changes have been saved.');
   prepared.push({x,existing,drafts,product});
  }
  if(state.campaigns.length+prepared.filter(p=>!p.existing).length>100)throw Error('Campaign limit reached. Select fewer new products.');
  let imported=0,fallback=0,enhanced=0;
  const targets=prepared.filter(p=>p.product&&p.drafts.some(d=>['Facebook post','Instagram post'].includes(d.kind)));
  const useAI=formData.has('dexAI')&&targets.length>0&&writing().length>0;
  if(useAI){
   for(const p of targets){
    if(modal!==ref||!f.isConnected)return;
    const feeds=p.drafts.filter(d=>['Facebook post','Instagram post'].includes(d.kind)),o=feeds[0].post;
    const name=M.websiteText(p.product.title,120);
    const ctx={...M.context({name,type:p.x.type,date:p.x.date,businessType:p.x.businessType},brand(p.x),'instagram_post'),postTone:o.postTone,postPhase:o.postPhase,draftKind:'Instagram post',postDetail:'Write a short caption including the exact product name. No pricing, claims, offers, links or calls to action.'};
    const result=await guidedAI(ctx,ref,t=>M.dexCaption(t,name,o.postPhase),status);
    if(modal!==ref||!f.isConnected)return;
    if(!result)break;
    for(const d of feeds)d.text=result.value+'\n\n'+M.promotionCTA(d.kind,d.post,p.x);
    enhanced++;
   }
  }
  if(reuseArtwork){
   mediaSaving=true;
   try{
    for(const p of prepared.filter(z=>z.product)){
     if(modal!==ref||!f.isConnected)return;
     const url=M.instagramLink(p.product.image);
     if(!url||!url.startsWith('https://')){fallback++;continue;}
     status.textContent='Preparing permitted shop artwork ('+(imported+fallback+1)+')…';
     try{
      const A=window.DTRMSArt,data=await A.readFile(await websiteArtworkFile(url));
      await A.imageFromData(data);if(modal!==ref||!f.isConnected)return;
      const imageId=await storeMedia(data);if(modal!==ref||!f.isConnected)return;
      for(const d of p.drafts){d.imageId=imageId;d.post=M.promotionOptions(p.x,{post:{...d.post,postImageMode:'Add campaign text',postImageFit:'Preserve artwork'}},d.kind);}
      imported++;
     }catch(ex){if(modal!==ref||!f.isConnected)return;fallback++;}
    }
   }finally{mediaSaving=false;}
  }
  if(reuseArtwork||useAI){
   // Downloads and writing can take time. Do not use stale publishing history to save the plan.
   for(const p of prepared.filter(z=>z.product)){
    const checked=(await request('dtrms_shop_product_review',{id:String(p.product.id)}))?.product;
    if(modal!==ref||!f.isConnected)return;
    if(!M.autopilotProduct(checked)||['id','title','link','visibility','image','onSale','saleEndsOn'].some(k=>checked[k]!==p.product[k]))throw Error('A selected product changed while preparing artwork. Regenerate the plan before saving.');
   }
   const latest=M.calendarSnapshot(await request('dtrms_pub_calendar',{}));
   if(!latest||latest.limited||chosen.some(r=>!M.autopilotPlan(state.campaigns,products,latest.items,ref.autopilotOptions,savedCreationDefaults(null)).some(n=>JSON.stringify(n)===JSON.stringify(r))))throw Error('Your plan changed while preparing artwork. Regenerate the plan before saving.');
  }
  if(modal!==ref||!f.isConnected||busy||dirty||err||mediaSaving||publishingBusy)return;
  for(const p of prepared){
   if(reviewWeek)for(const d of p.drafts)d.dexReviewWeek=reviewWeek;
   p.x.drafts.push(...p.drafts);if(!p.existing)state.campaigns.push(p.x);
  }
  current=prepared[0].x.id;state.welcome=true;close(true);
  if(reviewWeek){const {x,drafts}=prepared[0];await confirmedChange(()=>dexWeeklyDraftSaved(x,drafts[0]));return;}
  await confirmedChange(()=>show('Dex · Promotions prepared','<div class="ms-context-guide"><strong>'+prepared.reduce((n,p)=>n+p.drafts.length,0)+' drafts ready for review</strong><p>Nothing has been approved, scheduled or published.</p>'+(useAI?'<p>'+enhanced+' of '+targets.length+' products used AI wording. Other captions keep their local wording.</p>':'')+(reuseArtwork?'<p>'+imported+' shop images reused'+(fallback?' · '+fallback+' using editable Studio designs instead':'')+'.</p>':'')+'</div><div class="ms-flow-picker">'+prepared.map(p=>'<button type="button" class="ms-flow-campaign" data-action="flow-open:'+e(p.x.id+'|'+p.drafts[0].batchId)+'"><strong>'+e(p.x.name)+'</strong><small>'+p.drafts.length+' drafts · '+e(date(p.drafts[0].packageDate))+'</small></button>').join('')+'</div>',btn('Review feed posts together','dex-review','primary')+(cfg.mailDesk?'<details><summary>Prepare a newsletter</summary>'+(prepared.length>1?'<a class="ms-btn primary" target="_blank" rel="noopener noreferrer" href="'+e(cfg.mailDesk+'&roundup='+encodeURIComponent(JSON.stringify(prepared.map(p=>[p.x.id,p.drafts[0].batchId]))))+'">Combine promotions into one newsletter</a>':'')+'<p>Or choose one promotion. Your saved email stays unchanged until you save.</p>'+prepared.map(({x,drafts})=>{
    const link=new URL(cfg.mailDesk,location.href);
    link.searchParams.set('promotion',x.id);
    link.searchParams.set('batch',drafts[0].batchId);
    return '<a class="ms-btn quiet" target="_blank" rel="noopener noreferrer" href="'+e(link.href)+'">'+e(x.name)+' · '+e(date(drafts[0].packageDate))+'</a>';
   }).join('')+'</details>':'')+btn('Review first promotion','flow-open:'+prepared[0].x.id+'|'+prepared[0].drafts[0].batchId,'quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,dexItems:prepared}));
 }catch(ex){if(modal===ref)status.textContent=ex.message;}
 finally{ref.autopilotBusy=false;if(f.isConnected)lockMediaForm(f,false);}
}
function selectedNativeShop(){
 return !!cfg.nativeShop&&M.businessNativeShop(state,cfg.siteHome||cfg.siteUrl||location.origin+'/',cfg.websiteBrand?.links||[]);
}
function workspaceImportProfile(){return state.businessProfile?workspaceBusiness():null;}
function websiteImportHint(profile){
 if(!profile||M.isMusicBusiness(profile))return {url:'https://darktrooperrecordings.co.uk/shop/',query:'e.g. hoodie',text:'Use the public link you would share with a customer. No API key needed.'};
 const hints={hair:['https://your-salon.co.uk/services/','e.g. hair colour','Studio looks for public service and booking pages first.'],coffee:['https://your-cafe.co.uk/menu/','e.g. coffee and cake','Studio looks for menu pages and public updates first.'],property:['https://your-estate-agency.co.uk/properties/','e.g. viewings','Studio looks for public property pages and listings.'],retail:['https://your-shop.co.uk/shop/','e.g. gifts','Studio looks for shop products and public pages.'],online:['https://your-shop.co.uk/shop/','e.g. new arrivals','Studio looks for shop products and public pages.'],restaurant:['https://your-restaurant.co.uk/menu/','e.g. menu','Studio looks for menu and booking pages first.'],pub:['https://your-pub.co.uk/whats-on/','e.g. quiz','Studio looks for event and menu pages first.'],services:['https://your-business.co.uk/services/','e.g. consultations','Studio looks for service pages and public updates first.']};
 const [url,query,text]=hints[profile.id]||['https://your-business.co.uk/','e.g. your service','Studio looks for public pages, posts and available shop products.'];
 return {url,query,text:text+' Use public customer-facing links; no API key needed.'};
}
async function nativeShop(page=1,query='',visibility='All products',category=''){
 if(!selectedNativeShop()){websiteImportForm('Products');return;}
 show('Promote a shop product','<p>Browsing this WordPress shop'+(cfg.websiteBrand?.name?' · '+e(cfg.websiteBrand.name):'')+'. Choose a product you can edit, including hidden and pre-launch products.</p><form id="ms-native-shop">'+field('Search products','query',query,'search','maxlength="100" placeholder="Product name or sku:ABC123" aria-describedby="ms-shop-search-tip"')+'<p id="ms-shop-search-tip" class="ms-muted">Search by name, or enter sku: followed by the exact SKU (including a variation SKU).</p>'+select('Show','visibility',['All products','Hidden','Published','Unpublished'],visibility)+'<label class="ms-field"><span>Category</span><select name="category"><option value="">All categories</option></select></label>'+ '<div class="ms-home-actions">'+submit('Find products')+(query||visibility!=='All products'||category?btn('Clear filters','native-shop-reset','quiet'):'')+'</div></form><p id="ms-shop-status" role="status">Loading products…</p><div id="ms-shop-results"></div>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,websiteImport:true,websiteRows:[],websiteBusy:true,shopQuery:query,shopVisibility:visibility,shopCategory:category});
 const ref=modal,host=root.querySelector('#ms-shop-results'),status=root.querySelector('#ms-shop-status'),form=root.querySelector('#ms-native-shop');
 if(form)lockMediaForm(form,true);
 try{
 const data=await request('dtrms_shop_products',{page,query,visibility,category});
 if(modal!==ref||!host?.isConnected)return;
 const categorySelect=root.querySelector('#ms-native-shop [name="category"]');if(categorySelect){for(const item of data.categories||[]){const option=document.createElement('option');option.value=String(item.id);option.textContent=item.name;categorySelect.append(option);}if(category&&!Array.from(categorySelect.options).some(o=>o.value===String(category))){const option=document.createElement('option');option.value=String(category);option.textContent='Previously selected category';categorySelect.append(option);}categorySelect.value=String(category);}
 const rows=(data.products||[]).map(p=>({...p,nativeProductId:M.nativeProductId(p.id),type:M.businessImportType(p.title,p.link,'Products',workspaceImportProfile())||M.shopCampaignType(p.title),shopContext:{shopPage:page,shopQuery:query,shopVisibility:visibility,shopCategory:category}}));
 ref.websiteRows=rows;
 const suggestions=rows.map((p,i)=>({p,i,existing:M.websiteCampaignMatches(p,state.campaigns).length>0})).filter(x=>x.p.visibility==='visible'&&M.autopilotProduct(x.p)&&!x.existing).sort((a,b)=>Number(b.p.onSale)-Number(a.p.onSale)).slice(0,3);
 const suggested=suggestions.length?'<section class="ms-context-guide"><strong>Dex recommends from these results</strong><p>Available products without an existing saved campaign.</p><div class="ms-flow-picker">'+suggestions.map(({p,i})=>'<button type="button" class="ms-flow-campaign" data-action="website-select:'+i+'"><strong>'+e(p.title)+'</strong><small>'+ (p.onSale?'Currently on sale — consider a special offer campaign.':'No saved campaign — consider a product spotlight.')+'</small></button>').join('')+'</div></section>':'';
 status.textContent=rows.length?rows.length+' product'+(rows.length===1?'':'s')+' shown · Page '+page+'. Choose one to prepare a promotion.':data.more?'No accessible products on this page. Try More products or change your filters.':'No accessible products match these filters. Try a different search or clear the filters.';
 host.innerHTML=suggested+'<div class="ms-flow-picker ms-shop-grid">'+rows.map((p,i)=>{const count=M.websiteCampaignMatches(p,state.campaigns).length;return '<div class="ms-native-shop-tile">'+websiteImportThumbnail(p,i)+'<button type="button" class="ms-flow-campaign" data-action="website-select:'+i+'"><strong>'+e(p.title)+'</strong><small class="ms-shop-state" data-stock="'+(p.inStock===false?'out':'available')+'">'+e([p.status!=='publish'?'Pre-launch':'Published',p.passwordProtected?'Password protected':'',p.visibility==='hidden'?'Hidden product':''].filter(Boolean).join(' · '))+(p.stockStatus==='onbackorder'?' · Backorder':p.inStock===false?' · Out of stock':p.promotionReady===false&&p.status==='publish'?' · Check availability':'')+'</small>'+(p.sku?'<small class="ms-shop-sku">SKU: '+e(p.sku)+'</small>':'')+(p.priceLabel?'<small class="ms-shop-price">'+e(p.priceLabel)+'</small>':'')+'<small>'+e(p.summary||'')+'</small>'+(count?'<small class="ms-shop-existing">'+count+' saved campaign'+(count===1?'':'s')+'</small>':'')+'</button></div>';}).join('')+'</div><div class="ms-home-actions">'+(page>1?btn('Previous products','native-shop:'+(page-1),'quiet'):'')+(data.more?btn('More products','native-shop:'+(page+1),'quiet'):'')+'</div>';
 wireWebsiteImages(host);wireWebsiteQuickLook(host);
 }catch(ex){if(modal===ref&&status?.isConnected)status.textContent=ex.message;}finally{ref.websiteBusy=false;if(form?.isConnected)lockMediaForm(form,false);}
}
async function reviewShopProduct(cid){
 const x=state.campaigns.find(z=>z.id===cid),id=M.nativeProductId(x?.nativeProductId);if(!id||!cfg.nativeShop)return;
 show('Review shop product','<p role="status">Checking the linked WooCommerce product…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true});const ref=modal;
 try{const data=await request('dtrms_shop_product_review',{id:String(id)});if(modal!==ref)return;showShopProductReview(x,data.product);}
 catch(ex){if(modal===ref)show('Product check unavailable','<p>'+e(ex.message)+'</p><p>The campaign and your existing drafts have not been changed.</p>',btn('Check again','shop-review:'+cid,'primary')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});}
}
function showShopProductReview(x,p){
 const review=M.shopLinkReview(x,p);if(!review){show('Product check unavailable','<p>The product details or public link could not be verified. No change was made.</p>',btn('Close','close','primary'),{lesson:false,simpleGuide:true});return;}
 const linkText=v=>v?e(v):'No public link';
 const availability=review.unavailable?(review.protected?'Password protected':'Not published'):review.hidden?'Hidden catalogue product':'Published';
 const detail='<div class="ms-shop-review-head">'+(p.image&&safeUrl(p.image)?'<img src="'+e(safeUrl(p.image))+'" alt="" width="84" height="84">':'')+'<div><strong>'+e(p.title)+'</strong><small>'+e(availability)+' · '+(p.inStock?'In stock':'Out of stock')+'</small>'+(p.priceLabel?'<small>'+e(p.priceLabel)+'</small>':'')+'</div></div>';
 const links='<dl class="ms-shop-review-links"><dt>Saved campaign link</dt><dd>'+linkText(review.saved)+'</dd><dt>Current product link</dt><dd>'+(review.link?'<a href="'+e(review.link)+'" target="_blank" rel="noopener noreferrer">'+e(review.link)+'</a>':'No public link')+'</dd></dl>';
 const notes=(review.hidden?'<p>Hidden products may be reachable by direct link. Verify customer access before promoting.</p>':'')+(p.inStock===false?'<p>Consider a restock or coming-soon promotion instead of an immediate purchase message.</p>':'')+(review.changed?'<p><strong>Review before changing:</strong> Updating the campaign link affects future content. Existing captions, artwork, approvals and publishing records will not be changed.</p>':'<p>The saved campaign link matches the current product.</p>')+(review.affected?'<p>'+review.affected+' saved social post'+(review.affected===1?' has':'s have')+' an older link in its wording or destination. Review existing content separately.</p>':'');
 show('Review shop product',detail+links+notes+'<p id="ms-shop-review-status" role="status"></p>',(review.changed?btn(review.link?'Use current product link':'Remove unavailable link','shop-review-apply','primary'):'')+btn('Review saved posts','campaign-studio:'+x.id,review.changed?'quiet':'primary')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,shopLinkReview:review,shopReviewCampaign:x.id});
}
async function applyShopProductLink(){
 const ref=modal,review=ref?.shopLinkReview,x=state.campaigns.find(z=>z.id===ref?.shopReviewCampaign),s=root.querySelector('#ms-shop-review-status');
 if(!review?.changed||!x||!s||ref.shopReviewBusy||busy||dirty||err||publishingBusy)return;
 if(x.link!==review.saved&&String(x.link||'')!==review.saved){s.textContent='Campaign link changed. Recheck the product.';return;}
 ref.shopReviewBusy=true;const b=root.querySelector('[data-action="shop-review-apply"]');if(b)b.disabled=true;
 try{
  s.textContent='Checking the current product again…';const data=await request('dtrms_shop_product_review',{id:String(review.id)});if(modal!==ref)return;
  const latest=M.shopLinkReview(x,data.product);
  if(!latest||latest.link!==review.link||latest.saved!==review.saved||latest.hidden!==review.hidden||latest.unavailable!==review.unavailable||latest.protected!==review.protected){s.textContent='Product details changed. Close and review again before applying.';return;}
  if(busy||dirty||err||publishingBusy)return;
  x.shopLinkHistory=M.shopLinkHistory(x,latest.link);x.link=latest.link;
  await confirmedChange(()=>show('Campaign link updated','<p>The campaign link has been updated. All existing posts and publishing records are unchanged.</p><p>Review any existing posts before using them.</p>',(M.shopDraftLinkIssues(x).length?btn('Review affected posts','shop-link-issues:'+x.id,'primary'):btn('Review saved posts','campaign-studio:'+x.id,'primary'))+btn('Done','close','quiet'),{lesson:false,simpleGuide:true}));
 }catch(ex){if(modal===ref)s.textContent=ex.message;}finally{ref.shopReviewBusy=false;if(b?.isConnected)b.disabled=false;}
}
function shopIssueButton(x){
 const n=M.shopDraftLinkIssues(x).length;
 return n?btn('Review outdated links ('+n+')','shop-link-issues:'+x.id,'quiet'):'';
}
async function readShopPublishingRecords(ref){
 try{const r=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return false;applyCalendarSnapshot(r);return true;}
 catch(ex){if(modal===ref){calendarLoaded=false;calendarError=ex.message;}return false;}
}
async function shopLinkIssues(cid){
 const x=state.campaigns.find(z=>z.id===cid);if(!x||!M.nativeProductId(x.nativeProductId))return;
 show('Review outdated links','<p role="status">Checking saved posts and publishing records…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true});const ref=modal;
 await readShopPublishingRecords(ref);if(modal!==ref)return;
 const issues=M.shopDraftLinkIssues(x),known=calendarLoaded&&!calendarLimited,states=M.phonePostStatuses(x,calendarRecords,calendarLoaded,calendarLimited);
 const summary=issues.length?'<p>'+issues.length+' saved post'+(issues.length===1?' refers':'s refer')+' to a previous campaign link. Review them before reusing or publishing. Nothing is changed automatically.</p>':'<p>No older campaign links were found in saved social captions or destinations.</p>';
 const list=issues.map(issue=>{const d=x.drafts.find(z=>z.id===issue.id),status=states.get(issue.id);return '<button type="button" class="ms-flow-campaign ms-shop-issue-card" data-action="shop-link-detail:'+e(x.id+'|'+issue.id)+'">'+platformMark(issue.kind)+'<span><strong>'+e(issue.kind)+'</strong><small>'+e(d?.packageDate?date(d.packageDate):'No suggested date')+' · '+e(status?phoneStatusLabel(status):'Check records')+'</small><small>'+e(issue.destination?'Saved destination needs review':'Caption link needs review')+'</small></span></button>';}).join('');
 show('Review outdated links',summary+(!known?'<p class="ms-context-guide">Publishing records are incomplete or unavailable. Review only; editing requires a complete check.</p>':'')+'<div class="ms-flow-picker">'+list+'</div>',btn('Back to campaign','marketing-open:'+x.id,'quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});
}
function shopLinkDetail(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),issue=x&&M.shopDraftLinkIssues(x).find(z=>z.id===did),d=x?.drafts.find(z=>z.id===did);if(!issue||!d)return;
 const status=phoneStatus(x,d),editable=status.known&&!status.protected;
 show('Review '+d.kind,'<p><strong>'+e(phoneStatusLabel(status))+'</strong></p><dl class="ms-shop-review-links"><dt>Previous link'+(issue.links.length>1?'s':'')+'</dt><dd>'+issue.links.map(e).join(' · ')+'</dd><dt>Current campaign link</dt><dd>'+e(x.link||'No public link')+'</dd></dl><p class="ms-phone-caption">'+e(M.publicCaption(d)||'No saved public caption.')+'</p><p class="ms-muted">'+(editable?'Edit the wording and destination, then review the artwork and approve again.':'This review does not change protected posts. Check scheduled or published content in the publishing calendar.')+'</p>',(editable?btn('Open full editor','shop-link-edit:'+arg,'primary'):btn('Open publishing calendar','campaign-calendar:'+cid,'primary'))+btn('Back to affected posts','shop-link-issues:'+cid,'quiet'),{lesson:false,simpleGuide:true});
}
async function editShopLinkDraft(arg){
 const [cid,did]=arg.split('|'),ref=modal;if(busy||dirty||err||publishingBusy||calendarBusy)return;
 const ok=await readShopPublishingRecords(ref);if(modal!==ref)return;
 const x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);
 if(!ok||!d||!M.shopDraftLinkIssues(x).some(z=>z.id===did)||!phoneStatus(x,d).known||phoneStatus(x,d).protected||busy||dirty||err||publishingBusy){studioAlert('This post cannot be edited safely now. Recheck publishing records and review it in the calendar.');return;}
 if(await close())calendarOpenDraft(arg);
}
function websiteImportForm(collection='Auto'){
 if(collection==='Products'&&selectedNativeShop()){nativeShop();return;}
 const profile=workspaceImportProfile(),initial=profile?(M.websiteTarget(state.sourceWebsite||state.defaultPromotionUrl)?.link||''):(M.websiteBase(state.sourceWebsite)||M.websiteBase(state.defaultPromotionUrl)||''),hint=websiteImportHint(profile);
 show(collection==='Products'?'Promote a shop product':'Import website content','<p>Paste a home page, shop or a link to the exact thing you want to promote. Studio looks for the right content for you.</p><form id="ms-website-import" class="ms-import-form">'+field('Website link','base',initial,'text','required inputmode="url" autocomplete="url" maxlength="300" placeholder="'+e(hint.url)+'" aria-describedby="ms-website-hint"')+'<p id="ms-website-hint" class="ms-muted">'+e(hint.text)+'</p>'+submit('Find website content')+'<details class="ms-import-filters"><summary>Narrow the search (optional)</summary>'+field('Search by name','query','','search','maxlength="100" placeholder="'+e(hint.query)+'"')+select('Look for','collection',['Auto','Products','Pages','Posts','Custom content'],collection)+'<div id="ms-website-custom" hidden>'+field('Collection name','custom','','text','maxlength="60" placeholder="'+e(profile&&!M.isMusicBusiness(profile)?'e.g. services':'e.g. releases')+'"')+'<p class="ms-muted">Only needed to search a specific public WordPress collection.</p></div></details><p id="ms-website-status" role="status" aria-live="polite"></p></form><div id="ms-website-results"></div>'+(selectedNativeShop()?'<p class="ms-muted">Promoting a product from this WordPress site?</p>'+btn('Browse this site’s shop','native-shop-reset','quiet'):''),btn('Close','close','quiet'),{lesson:false,simpleGuide:true,websiteImport:true,websiteRows:[]});
 const picker=root.querySelector('#ms-website-import [name="collection"]');
 const auto=picker&&Array.from(picker.options).find(o=>o.value==='Auto');if(auto){auto.value='Auto';auto.textContent='Let Studio decide';}
}
async function websitePublicJson(url,signal){
 const res=await fetch(url,{mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal,headers:{Accept:'application/json'}});
 if(!res.ok){const err=Error('Website request failed');err.http=res.status;throw err;}
 if(!res.headers.get('content-type')?.includes('json')){const err=Error('Expected JSON');err.http=404;throw err;}
 if(Number(res.headers.get('content-length'))>524288||!res.body?.getReader)throw Error('Response could not be read safely');
 const reader=res.body.getReader(),decoder=new TextDecoder();let raw='',total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>524288){await reader.cancel();throw Error('Response too large');}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{reader.releaseLock();}
 return {items:JSON.parse(raw),totalPages:M.websiteTotalPages(res.headers.get('x-wp-totalpages'))};
}
function websiteNextPage(value){
 const f=root.querySelector('#ms-website-import'),next=Number(value),current=modal?.websitePage;
 if(!f||modal.websiteBusy||!Number.isInteger(next)||next<1||next>100||!(next===current-1||next===current+1&&modal.websiteCanNext))return;
 return websiteSearch(f,Object.fromEntries(new FormData(f)),next);
}
function websiteImageSources(r,large=false){
 const local=(source,proof)=>{
  if(!source||!proof||!cfg.publicShopImage)return '';
  try{
   const u=new URL(cfg.publicShopImage,location.href);
   if(u.origin!==location.origin)return '';
   u.searchParams.set('source',source);u.searchParams.set('proof',proof);
   return u.href;
  }catch{return '';}
 };
 if(r.nativeProductId)return [...new Set((large?[r.imagePreview,r.image]:[r.image,r.imagePreview]).map(safeUrl).filter(Boolean))];
 const thumb=r.thumbnail||r.image||'',image=r.image||thumb;
 const small=local(thumb,r.thumbProof),full=local(image,r.imageProof);
 return [...new Set((large?[full,small,image,thumb]:[small,thumb]).filter(Boolean))];
}
function websiteImageMarkup(r,large=false){
 const sources=websiteImageSources(r,large);
 return sources.length?'<img alt="'+e(large?r.title:'')+'" '+(large?'':'width="64" height="64" loading="lazy" ')+'decoding="async" referrerpolicy="no-referrer" data-website-image="'+e(JSON.stringify(sources))+'">':'';
}
function wireWebsiteImages(scope){
 for(const img of scope?.querySelectorAll('img[data-website-image]')||[]){
  if(img.dataset.websiteImageWired)continue;
  const sources=JSON.parse(img.dataset.websiteImage);
  img.dataset.websiteImageWired='1';
  const next=()=>{
   if(sources.length){img.src=sources.shift();return;}
   img.parentElement?.querySelector('[data-website-image-unavailable]')?.removeAttribute('hidden');
   img.remove();
  };
  img.addEventListener('error',next);next();
 }
}
function websiteImportThumbnail(r,i){
 const placeholder='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.3"/><path d="m4 17 5-4 3 2 4-5 4 5"/></svg>';
 const thumb=websiteImageMarkup(r);
 if(!thumb)return '<span class="ms-import-thumb" aria-hidden="true">'+placeholder+'</span>';
 return '<button type="button" class="ms-import-thumb ms-import-zoom" aria-label="'+e('View larger image: '+r.title)+'" aria-haspopup="dialog" data-action="website-image:'+i+'">'+placeholder+thumb+'<span class="ms-import-zoom-mark" aria-hidden="true">+</span></button>';
}
let websiteQuickLook=null,websiteQuickWait=null,websiteQuickExit=null,websiteQuickQuietFocus=false;
function closeWebsiteQuickLook(){
 clearTimeout(websiteQuickWait);clearTimeout(websiteQuickExit);
 const panel=websiteQuickLook?.panel;
 websiteQuickLook=null;websiteQuickWait=null;websiteQuickExit=null;
 if(panel?.matches(':popover-open'))panel.hidePopover();
 panel?.remove();
}
function positionWebsiteQuickLook(){
 if(!websiteQuickLook)return;
 const {button,panel}=websiteQuickLook,anchor=button.getBoundingClientRect(),popup=panel.getBoundingClientRect(),viewW=document.documentElement.clientWidth,viewH=window.innerHeight;
 if(!button.isConnected||anchor.bottom<=0||anchor.top>=viewH){closeWebsiteQuickLook();return;}
 const right=anchor.right+4,left=anchor.left-popup.width-4;
 panel.style.left=Math.max(8,Math.min(viewW-popup.width-8,right+popup.width<=viewW-8?right:left))+'px';
 panel.style.top=Math.max(8,Math.min(viewH-popup.height-8,anchor.top))+'px';
}
function openWebsiteQuickLook(button,row){
 if(!button.isConnected||!modal?.websiteImport||!row||websiteQuickLook?.button===button)return;
 const img=websiteImageMarkup(row,true),dialog=button.closest('.ms-dialog');
 if(!img||!dialog)return;
 closeWebsiteQuickLook();
 const panel=document.createElement('div');
 panel.className='ms-import-quicklook';panel.setAttribute('popover','manual');panel.setAttribute('aria-hidden','true');
 panel.innerHTML=img+'<p data-website-image-unavailable hidden>Image unavailable</p><span>'+e(row.title)+'</span>';
 dialog.append(panel);
 panel.showPopover();websiteQuickLook={button,panel};
 panel.addEventListener('pointerenter',()=>clearTimeout(websiteQuickExit));
 panel.addEventListener('pointerleave',()=>hideWebsiteQuickLookLater(button));
 positionWebsiteQuickLook();wireWebsiteImages(panel);
}
function hideWebsiteQuickLookLater(button){
 clearTimeout(websiteQuickWait);clearTimeout(websiteQuickExit);
 websiteQuickExit=setTimeout(()=>{
  if(websiteQuickLook?.button===button&&!button.matches(':focus-visible')&&!websiteQuickLook.panel.matches(':hover'))closeWebsiteQuickLook();
 },140);
}
function wireWebsiteQuickLook(scope){
 if(!HTMLElement.prototype.showPopover)return;
 for(const button of scope.querySelectorAll('.ms-import-zoom')){
  if(button.dataset.websiteQuickWired)continue;
  button.dataset.websiteQuickWired='1';
  const row=modal?.websiteRows?.[Number(button.dataset.action.split(':')[1])];
  button.addEventListener('pointerenter',ev=>{
   if(ev.pointerType!=='mouse')return;
   clearTimeout(websiteQuickExit);clearTimeout(websiteQuickWait);
   websiteQuickWait=setTimeout(()=>openWebsiteQuickLook(button,row),160);
  });
  button.addEventListener('pointerleave',()=>hideWebsiteQuickLookLater(button));
  button.addEventListener('focus',()=>{if(!websiteQuickQuietFocus&&button.matches(':focus-visible'))openWebsiteQuickLook(button,row);});
  button.addEventListener('blur',()=>hideWebsiteQuickLookLater(button));
 }
}
root.addEventListener('scroll',positionWebsiteQuickLook,true);
window.addEventListener('resize',positionWebsiteQuickLook);
function websiteSearchSnapshot(action){
 closeWebsiteQuickLook();
 const dialog=root.querySelector('#ms-modal .ms-dialog'),body=dialog?.querySelector('.ms-dialog-body');
 if(!modal?.websiteImport||modal.websiteBusy||!body)return null;
 const {title,footer,body:unused,websiteController,...state}=modal;
 return {title,footer,state,bodyHtml:body.innerHTML,nodes:[...body.childNodes],scrollTop:dialog.scrollTop,bodyScrollTop:body.scrollTop,action};
}
function websiteRestoreSearch(s){
 show(s.title,s.bodyHtml,s.footer,s.state);
 const dialog=root.querySelector('#ms-modal .ms-dialog'),body=dialog?.querySelector('.ms-dialog-body');
 if(!body)return;
 body.replaceChildren(...s.nodes);
 const active=[...body.querySelectorAll('[data-action]')].find(el=>el.dataset.action===s.action);
 wireWebsiteImages(body);wireWebsiteQuickLook(body);websiteQuickQuietFocus=true;
 try{active?.focus({preventScroll:true});}finally{websiteQuickQuietFocus=false;}
 dialog.scrollTop=s.scrollTop;body.scrollTop=s.bodyScrollTop;
}
async function dismissStudioModal(){
 const s=modal?.websiteReturn;
 if(!s)return close();
 if(mediaSaving||publishingBusy||busy){studioAlert('Wait for the current save to finish.');return false;}
 if(root.querySelector('.ms-dialog form[data-edited]')&&!await studioQuestion('Discard changes and go back to the results?',false,!!unsavedRecovery()))return false;
 if(modal?.websiteReturn===s)websiteRestoreSearch(s);
 return false;
}
function websitePreview(arg){
 const r=modal?.websiteRows?.[Number(arg)];if(!r||modal.websiteBusy)return;
 const snapshot=websiteSearchSnapshot('website-image:'+arg),img=websiteImageMarkup(r,true);
 if(!snapshot||!img)return;
 show('Product image','<figure class="ms-import-large-preview">'+img+'<p data-website-image-unavailable hidden role="status">This image could not be loaded here.</p><figcaption>'+e(r.title)+'</figcaption></figure>',btn('Back to results','close','primary'),{lesson:false,simpleGuide:true,websiteReturn:snapshot});
 wireWebsiteImages(root.querySelector('#ms-modal'));
}
async function websiteSearch(f,d,requestedPage){
 const ref=modal,host=f.parentElement?.querySelector('#ms-website-results'),status=f.querySelector('#ms-website-status'),target=state.businessProfile?M.businessWebsiteTarget(d.base,state.sourceWebsite,cfg.siteHome||cfg.siteUrl):M.websiteTarget(d.base),query=String(d.query||'').trim();
 if(!ref?.websiteImport||ref.websiteBusy||!host)return;
 closeWebsiteQuickLook();
 if(!target){status.textContent='Paste the public website, shop or item link. Use HTTPS and leave out any login details.';return;}
 if(d.collection==='Custom content'&&!M.websiteCustomCollection(d.custom)){status.textContent='Enter the collection name, or choose Let Studio decide.';return;}
 const exact=target.slug&&!query;
 const selected=M.businessImportCollections(workspaceImportProfile(),target,d.collection);
 const paged=!exact&&selected.length===1&&selected[0]==='Products',page=paged?M.websitePage(requestedPage??target.page):1;
 if(selectedNativeShop()&&target.kind==='shop'&&['Auto','Products'].includes(d.collection)&&M.websiteSameScope(target.link,cfg.siteHome||cfg.siteUrl||location.origin+'/')&&(!state.businessProfile?/^\/(?:shop|store|products)(?:\/page\/\d+)?\/$/i.test(new URL(target.link).pathname):true)){
  await nativeShop(page,query);return;
 }
 ref.websiteBusy=true;ref.websiteRows=[];ref.websiteLink='';lockMediaForm(f,true);host.innerHTML='';status.textContent=paged?'Loading products on page '+page+'…':'Looking for public website content…';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);ref.websiteController=controller;
 const bases=workspaceImportProfile()&&target.preferredBase?[target.preferredBase]:[...new Set([target.preferredBase,target.base].filter(Boolean))];
 const get=async builder=>{
  let failure;
  for(const base of bases){
   try{return await websitePublicJson(builder(base,false),controller.signal);}
   catch(ex){failure=ex;if(controller.signal.aborted)throw ex;
    if(ex.http===404){try{return await websitePublicJson(builder(base,true),controller.signal);}catch(alt){failure=alt;}}
   }
  }throw failure;
 };
 const collection=async entry=>{
  const {collection,custom}=entry;
  const slug=exact?target.slug:'';
  // The DTR catalogue is public but does not allow cross-site browser reads.
  const data=collection==='Products'&&target.base===cfg.publicShopOrigin&&!target.preferredBase
    ?await request('dtrms_public_shop_products',{query,slug,page:String(page)})
    :await get((b,p)=>M.websiteEndpoint(b,collection,query,custom,slug,p,page));
  if(!Array.isArray(data.items))throw Error('Unexpected response');
  const rows=M.websiteItems(data.items,collection,target.base,workspaceImportProfile()).filter(r=>!workspaceImportProfile()||!target.preferredBase||M.websiteSameScope(r.link,target.preferredBase));
  return {...entry,count:data.items.length,totalPages:M.websiteTotalPages(data.totalPages),rows:exact?rows.filter(r=>r.link.replace(/\/$/,'')===target.link.replace(/\/$/,'')):rows};
 };
 try{
  const entries=selected.map(c=>({collection:c,custom:d.custom,label:c==='Custom content'?d.custom:c}));
  const customTypes=d.collection==='Auto'&&(target.kind==='page'||target.kind==='site')
    ?get((b,p)=>new URL(p?'?rest_route=%2Fwp%2Fv2%2Ftypes':'wp-json/wp/v2/types',b).href).then(data=>M.websiteTypes(data.items),()=>[])
    :Promise.resolve([]);
  const outcomes=await Promise.all([Promise.allSettled(entries.map(collection)),customTypes.then(types=>Promise.allSettled(types.map(collection)))]);
  if(modal!==ref||!host.isConnected)return;
  const attempted=outcomes.flat(),resolved=attempted.filter(a=>a.status==='fulfilled').map(a=>a.value);
  const seen=new Set(),rows=[];
  const sections=resolved.map(group=>{
   const buttons=group.rows.map(r=>{
    if(seen.has(r.link.replace(/\/$/,'')))return '';
    seen.add(r.link.replace(/\/$/,''));const i=rows.push(r)-1,existing=M.websiteCampaignMatches(r,state.campaigns);
    return '<div class="ms-import-item">'+websiteImportThumbnail(r,i)+'<button type="button" class="ms-flow-campaign ms-import-card" data-action="website-select:'+i+'"><strong>'+e(r.title)+'</strong><small>'+e(r.summary.slice(0,140)||group.label)+'</small>'+(existing.length?'<small>Already used in a campaign</small>':'')+'</button></div>';
   }).join('');
   return buttons?'<section class="ms-import-group"><h3>'+e(group.label)+'</h3><div class="ms-flow-picker">'+buttons+'</div></section>':'';
  }).join('');
  ref.websiteRows=rows;ref.websiteLink=target.link;ref.websiteLinkType=selected.length===1&&selected[0]==='Products'&&target.kind!=='shop'?(M.businessImportType('',target.link,'Products',workspaceImportProfile())||'Merchandise'):'Other';delete f.dataset.edited;
  const failed=!resolved.length,shop=target.kind==='shop'||selected.length===1&&selected[0]==='Products';
  status.textContent=rows.length?(exact?'Found a match for your link.':(paged?'Page '+page+': '+rows.length+' products.':rows.length+' items found.')+' Choose one to promote.'):failed?(shop?(exact?'This product’s details could not be read.':'This shop did not share its product list with Studio.'):'Studio couldn’t read the public details from this website.'):(exact?'No public item matched this exact link.':'No matching public items found. Try a different name or link.');
  const products=paged?resolved.find(g=>g.collection==='Products'):null,totalPages=products?.totalPages;
  const canNext=!!products&&page<100&&(totalPages==null?products.count>=12:page<totalPages);
  ref.websitePage=paged?page:0;ref.websiteCanNext=canNext;
  const pager=paged&&(page>1||canNext)?'<nav class="ms-import-pages" aria-label="Shop results pages">'+(page>1?btn('Previous products','website-page:'+(page-1),'quiet'):'')+'<span>Page '+page+(totalPages>=page?' of '+totalPages:'')+'</span>'+(canNext?btn('More products','website-page:'+(page+1),'primary'):'')+'</nav>':'';
  if(paged&&page>1&&!rows.length)status.textContent=failed?'Couldn’t load page '+page+'. Try the previous page.':'No products on page '+page+'. Try the previous page.';
  host.innerHTML=sections+pager+(!rows.length?'<div class="ms-context-guide ms-import-recovery"><p>'+e(shop&&!exact?'Try the link to an individual product, or keep this link and enter the details yourself.':'Check the link, or keep it and enter the details yourself.')+'</p>'+btn('Use the link without importing','website-use-link','quiet')+'</div>':'');
  wireWebsiteImages(host);wireWebsiteQuickLook(host);
  if(requestedPage!==undefined)host.querySelector('.ms-import-card, .ms-import-pages button')?.focus();
 }finally{clearTimeout(timer);ref.websiteBusy=false;ref.websiteController=null;if(f.isConnected)lockMediaForm(f,false);}
}
function websiteSelect(arg){
 const r=modal?.websiteRows?.[Number(arg)];if(!r||modal.websiteBusy)return;
 const websiteReturn=websiteSearchSnapshot('website-select:'+arg),existing=M.websiteCampaignMatches(r,state.campaigns);
 if(existing.length){show('Already promoted','<p>You have existing campaigns for this product or website link. Continue one or prepare a separate promotion.</p>'+(r.nativeProductId&&existing.some(x=>x.link!==r.link)?'<p class="ms-context-guide"><strong>Product link changed:</strong> Review the campaign link and saved captions before publishing. Studio does not silently change earlier drafts.</p>':'')+'<div class="ms-flow-picker">'+existing.map(x=>'<button type="button" class="ms-flow-campaign" data-action="marketing-open:'+e(x.id)+'"><strong>'+e(x.name)+'</strong><small>'+e(date(x.date))+'</small></button>').join('')+'</div>',btn('Create separate promotion','website-new','primary')+(websiteReturn?btn('Back to results','close','quiet'):''),{lesson:false,simpleGuide:true,websiteNew:r,websiteReturn,...(r.shopContext||{})});return;}
 marketingCampaignForm({name:r.title,type:r.type,link:r.status&&r.status!=='publish'?'':r.link,source:r,platforms:[],websiteReturn});
}
async function websiteArtworkFile(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000),max=5500000;
 try{
  const response=await fetch(url,{mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,headers:{Accept:'image/png,image/jpeg,image/webp'}});
  const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(!response.ok||!['image/png','image/jpeg','image/webp'].includes(mime)||Number(response.headers.get('content-length'))>max||!response.body?.getReader)throw Error('Source artwork is not an available supported image.');
  const reader=response.body.getReader(),parts=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();throw Error('Source artwork exceeds 5.5 MB.');}parts.push(value);}}finally{reader.releaseLock();}
  return new Blob(parts,{type:mime});
 }finally{clearTimeout(timer);}
}
async function prepareWebsiteArtwork(f){
 const ref=modal,st=f.querySelector('[data-website-art-status]'),rights=f.elements.sourceRights,mode=f.elements.sourceArtwork?.value,file=f.elements.sourceFile?.files[0];
 if(!ref?.websiteSource||!rights?.checked||!st||!mode||mode==='none')return '';
 if(mode==='website'&&!ref.websiteSource.image)throw Error('No source image is available.');
 if(mode==='upload'&&!file)throw Error('Choose a local image file first.');
 const A=window.DTRMSArt;st.textContent='Opening and checking your artwork…';
 const data=await A.readFile(mode==='website'?await websiteArtworkFile(ref.websiteSource.image):file);
 await A.imageFromData(data);if(modal!==ref)throw Error('Artwork selection changed.');
 st.textContent='Saving one private artwork file for your campaign…';return await storeMedia(data);
}
function marketingCampaignForm(p={}){return withChoiceProfile(workspaceBusiness(),()=>marketingCampaignFormInner(p));}
function marketingCampaignFormInner(p={}){
 const weekly=p.weeklyWebsite,weeklyEnd=weekly?M.offsetDate(weekly.start,weekly.days-1):'';
 const unpublished=p.source?.status&&p.source.status!=='publish',protectedProduct=p.source?.passwordProtected===true,hidden=p.source?.visibility==='hidden';if(unpublished||protectedProduct)p={...p,link:''};
 const music=M.isMusicBusiness(activeBusiness().id),type=p.type==='Product'?(music?'Merchandise':activeBusiness().types[0]):businessTypes().includes(p.type)?p.type:music?'Music release':activeBusiness().types[0],chosen=M.marketingCampaignPlatforms(type,p.platforms||[],savedCreationDefaults(null));
 show('Prepare my campaign','<form id="ms-marketing-campaign"><div class="ms-context-guide"><strong>Dex will prepare your promotion</strong><p>Tell me what you are promoting, confirm the date and choose your social platforms. I will prepare editable posts for you to review.</p></div>'+(weekly?'<div class="ms-context-guide"><strong>From your marketing plan</strong><p>Choose a real promotion date between '+e(date(weekly.start))+' and '+e(date(weeklyEnd))+'. Confirm the details and keep the verified website link. Review all suggested post dates, including previews and follow-ups outside this period.</p></div>':'')+(p.starter?'<div class="ms-context-guide"><strong>'+e(p.starter.title)+'</strong><p>'+e(p.starter.help)+'</p><small>Suggested audience: '+e(p.audience)+' · '+e(p.goal)+'</small></div>':'')+flowField(music?'Campaign or release name':'Promotion name','name',p.name||'','text','required maxlength="120"')+select('What are you promoting?','type',businessTypes([type]),type)+field(music?'Release or campaign date — confirm this date':'Promotion date — confirm this date','date',p.date||'','date','required'+(weekly?' min="'+e(weekly.start)+'" max="'+e(weeklyEnd)+'"':'')) +flowField(music?'Genre or topic':'Business topic','genre',p.genre||businessValue('genre'),'text','maxlength="150"')+flowField(music?'Release or website link (optional)':'Website, booking or product link (optional)','link',p.link||'','url','maxlength="1000"')+(p.source?'<div class="ms-context-guide"><strong>Imported website content</strong>'+(unpublished?'<p><strong>Pre-launch product:</strong> This product is not published. Its link has been left blank. Add a verified public link when it launches and review all drafts before publishing.</p>':protectedProduct?'<p><strong>Password protected:</strong> The product link is blank. Add a verified public landing page only when customers can access it.</p>':hidden?'<p><strong>Hidden product:</strong> This product is excluded from the shop catalogue and search. Confirm that its direct link is suitable for customers before promoting it.</p>':'')+'<p>'+e(p.source.summary||'No public excerpt was supplied.')+'</p><p>'+(p.source.link?'<a href="'+e(p.source.link)+'" target="_blank" rel="noopener noreferrer">Review original page ↗</a>':'')+(p.source.image?(p.source.link?' · ':'')+'<a href="'+e(p.source.image)+'" target="_blank" rel="noopener noreferrer">View source artwork ↗</a>':'')+'</p>'+(p.source.stockStatus==='onbackorder'?'<p><strong>Backorder:</strong> Confirm ordering terms before promoting. Do not say this item is currently in stock.</p>':p.source.inStock===false?'<p><strong>Out of stock:</strong> Review availability before publishing. Consider a coming-soon or restock campaign.</p>':p.source.promotionReady===false&&p.source.status==='publish'?'<p><strong>Check availability:</strong> The shop has not confirmed this item is immediately sellable. Review before promoting.</p>':'')+'<p class="ms-muted">Choose the actual promotion date and confirm the campaign type. Only use artwork you have permission to use.</p></div>'+select('Artwork for your drafts','sourceArtwork',p.source.image?['none','website','upload']:['none','upload'],'none')+'<div id="ms-source-art-options" hidden><label class="ms-task"><input type="checkbox" name="sourceRights"> I have permission to use this artwork in promotional content.</label><label class="ms-field" id="ms-source-art-file" hidden><span>Upload PNG, JPEG or WebP (up to 5.5 MB)</span><input type="file" name="sourceFile" accept="image/png,image/jpeg,image/webp"></label><p class="ms-muted">Website artwork requires browser access. If blocked, save the original image yourself and upload it here.</p><p data-website-art-status role="status"></p></div>'+area(weekly?'Confirmed promotion details':'Verified promotional detail (optional)','sourceDetail','',(weekly?'required ':'')+'rows="3" maxlength="300" placeholder="Use a short, accurate detail from the source"'):'')+(!p.source&&(p.starter||!music||activeBusiness().id==='music')?area('Real promotion details (optional)','sourceDetail','','rows="3" maxlength="300" placeholder="Add an accurate service, product or event detail"'):'')+'<p class="ms-muted" data-sector-campaign-guide hidden></p><p class="ms-muted">Choose the platforms you actually use. Studio suggests dates; it does not book or publish them.</p><div class="ms-flow-platforms ms-platform-grid">'+M.batchPlatforms.map(k=>platformSelection(k,k,chosen.includes(k))).join('')+'</div><p class="ms-muted">Brand: '+e(defaultBrand())+' · '+e(savedCreationDefaults(null).tone)+' · '+e(savedCreationDefaults(null).theme)+'. Change these below if needed.</p><details><summary>Audience and branding (optional)</summary>'+flowField('Audience','audience',p.audience||businessValue('audience'),'text','maxlength="500"')+flowField('Goal','goal',p.goal||businessValue('goal')||'Awareness','text','maxlength="200"')+identityFields()+'</details><section class="ms-context-guide" id="ms-marketing-campaign-preview" aria-live="polite"></section><p id="ms-marketing-campaign-status" role="status"></p>'+submit('Create campaign & draft posts')+'</form>',(weekly?btn('Back to marketing plan','dex-plan-return','quiet'):p.source?.shopContext?btn('Back to products',p.websiteReturn?'close':'native-shop:'+p.source.shopContext.shopPage,'quiet'):btn('Cancel','close','quiet')),{lesson:false,simpleGuide:true,marketingCampaign:true,choiceProfile:workspaceBusiness(),websiteReturn:p.websiteReturn,businessStarterForm:!!p.starter,websiteSource:p.source||null,weeklyWebsiteReturn:weekly||null,...(p.source?.shopContext||{})});if(p.source){const el=root.querySelector('[name="sourceArtwork"]');for(const o of el.options){const value=o.value;o.value=value;o.textContent=({none:'Use Studio design',website:'Import source artwork',upload:'Upload original artwork'})[value];}}marketingCampaignPreview();
}
function marketingCampaignValues(f){const {platform,...data}=Object.fromEntries(new FormData(f));return {...data,name:String(data.name||'').trim(),date:M.offsetDate(data.date||'',0),platforms:new FormData(f).getAll('platform')};}
function marketingCampaignPreview(){
 const f=root.querySelector('#ms-marketing-campaign'),host=f?.querySelector('#ms-marketing-campaign-preview');if(!host)return;
 const v=marketingCampaignValues(f),campaign={...v,businessType:state.businessProfile?workspaceBusiness().label:''},guidance=M.businessCampaignGuidance(campaign),rows=M.marketingCampaignPlan(campaign,v.platforms,savedCreationDefaults(null));
 const hint=f.querySelector('[data-sector-campaign-guide]');if(hint){hint.hidden=!guidance;hint.textContent=guidance?'Before promoting: '+guidance.check+' Suggested action: '+guidance.action:'';}
 if(guidance&&f.elements.sourceDetail)f.elements.sourceDetail.placeholder=guidance.check;
 host.innerHTML=rows.length?'<strong>Suggested content plan</strong><p><strong>'+rows.reduce((n,r)=>n+r.platforms.length,0)+' editable drafts</strong> across '+v.platforms.length+' selected platform'+(v.platforms.length===1?'':'s')+'.</p><div class="ms-assistant-plan">'+rows.map(r=>'<div><strong>'+e(r.label)+' · '+e(date(r.date))+'</strong><small>'+e(r.platforms.join(' · '))+'</small></div>').join('')+'</div><p>'+'Nothing will be published automatically. Review your drafts first. Videos need a finished, reviewed clip before approval.</p>':'<strong>Choose a promotion date and at least one platform to see your plan.</strong>';
 const submit=f.querySelector('button[type="submit"]');submit.disabled=!rows.length||!v.name||!!modal?.weeklyWebsiteReturn&&(!String(v.sourceDetail||'').trim()||v.date<modal.weeklyWebsiteReturn.start||v.date>M.offsetDate(modal.weeklyWebsiteReturn.start,modal.weeklyWebsiteReturn.days-1));
}
async function saveMarketingCampaign(f){
 if(!modal?.marketingCampaign||busy||dirty||err||mediaSaving||publishingBusy)return;
 const v=marketingCampaignValues(f),st=f.querySelector('#ms-marketing-campaign-status');
 if(!v.name||!v.date||!v.platforms.length||v.link&&!safeUrl(v.link)||state.campaigns.length>=100){st.textContent='Check the campaign name, date, link, platforms and campaign limit.';return;}
 const weekly=modal.weeklyWebsiteReturn;
 if(weekly){
  const ref=modal,source=ref.websiteSource;
  if(ref.realBusy)return;
  if(!String(v.sourceDetail||'').trim()||v.date<weekly.start||v.date>M.offsetDate(weekly.start,weekly.days-1)||v.link!==source?.link){st.textContent='Confirm the actual details, choose a date inside this plan and keep the verified website link.';return;}
  if(!businessWebsiteIdeaLocal()){st.textContent='The selected website has changed. Return to the plan.';return;}
  ref.realBusy=true;lockMediaForm(f,true);st.textContent='Rechecking the website source…';
  try{
   const fresh=await request('dtrms_business_website_ideas',{});
   if(modal!==ref||!f.isConnected)return;
   if(!M.businessWebsiteIdeas(state,fresh?.site,fresh?.products).some(r=>r.link===source.link&&r.websiteIdeaKind===source.websiteIdeaKind&&(!source.nativeProductId||r.nativeProductId===source.nativeProductId))){st.textContent='This source is no longer eligible, or already has a campaign. Return to the plan and select another.';return;}
  }catch{if(modal===ref)st.textContent='Could not recheck this website source. Try again. Nothing was created.';return;}
  finally{ref.realBusy=false;if(f.isConnected)lockMediaForm(f,false);}
  if(modal!==ref||!f.isConnected||busy||dirty||err||mediaSaving||publishingBusy)return;
 }
 const {platforms,sourceDetail,sourceArtwork,sourceRights,sourceFile,...data}=v;
 const x=M.newCampaign(identityForNewCampaign({...data,budget:'0',goal:data.goal||'Awareness',audience:data.audience||''})),prefs=M.campaignCreationDefaults(x,state.creationDefaults);
 const productId=M.nativeProductId(modal.websiteSource?.nativeProductId);if(productId)x.nativeProductId=productId;
 x.drafts=M.marketingCampaignDrafts(x,brand(x),platforms,prefs);
 if(sourceDetail){const detail=String(sourceDetail).trim().slice(0,300);for(const d of x.drafts){d.post=M.promotionOptions(x,{post:{...d.post,postDetail:detail}},d.kind);d.text=M.promotionText(x,brand(x),d.kind,d.post);if(isMusicKind(d.kind)){const caption=d.text.split(/\n\nCaption:\s*/).at(-1);d.videoCaption=String(caption||'').slice(0,2200);d.videoApproved=false;}}}
 if(!x.drafts.length){st.textContent='No drafts could be prepared. Check the dates and platforms.';return;}
 if(state.campaigns.some(z=>z.name.trim().toLowerCase()===x.name.toLowerCase()&&z.date===x.date)){if(!await studioConfirm('A campaign with this name and date already exists. Create a separate campaign anyway?'))return;if(!f.isConnected||busy||dirty||err)return;}
 if(modal?.websiteSource&&sourceArtwork&&sourceArtwork!=='none'){
  if(!sourceRights){st.textContent='Confirm permission to use the selected artwork, or choose Studio design.';return;}
  const ref=modal;mediaSaving=true;lockMediaForm(f,true);
  try{const imageId=await prepareWebsiteArtwork(f);if(modal!==ref||!imageId)return;for(const d of x.drafts){d.imageId=imageId;d.post=M.promotionOptions(x,{post:{...d.post,postImageMode:'Image only'}},d.kind);}}
  catch(ex){if(modal===ref)st.textContent=(ex.message||'Artwork could not be imported.')+' Try uploading the original image or use Studio design. No campaign was created.';return;}
  finally{mediaSaving=false;if(f.isConnected)lockMediaForm(f,false);}
 }
 if(!f.isConnected||busy||dirty||err)return;
 state.campaigns.push(x);current=x.id;state.welcome=true;const groups=M.batchGroups(x).slice().reverse();close(true);
 await confirmedChange(()=>show('Your campaign is ready','<div class="ms-context-guide"><strong>'+e(x.name)+'</strong><p>'+x.drafts.length+' drafts prepared across '+groups.length+' promotion groups. Nothing has been published or scheduled.</p></div><div class="ms-flow-picker">'+groups.map(g=>'<button type="button" class="ms-flow-campaign" data-action="flow-open:'+e(x.id+'|'+g.id)+'"><strong>'+e(g.label)+'</strong><small>'+e(date(g.items[0].packageDate))+' · '+g.items.length+' drafts</small></button>').join('')+'</div>',btn('Review first promotion','flow-open:'+x.id+'|'+groups[0].id,'primary')+btn('View campaign','marketing-open:'+x.id,'quiet')+(weekly?btn('Back to marketing plan','dex-plan-return','quiet'):''),{lesson:false,simpleGuide:true,weeklyWebsiteReturn:weekly}));
}
function homeWorkAction(r,style='quiet'){
 const op=r.kind==='new'?'new':r.kind==='load'?'calendar-load':r.kind==='publishing'?'nav:publishing':r.kind==='task'?'daily-open:'+r.id:r.kind==='results'?'performance-open:'+r.id:r.kind==='weekly'?'nav:weekly':'open:'+r.id;
 const label={new:'Plan a campaign',load:'Check publishing records',publishing:'Review publishing issues',task:'Open task',results:'Review results',weekly:'Start weekly review',campaign:'Continue campaign'}[r.kind]||'Open';
 return btn(label,op,style,r.kind==='load'&&calendarBusy?'disabled':'');
}
function focusPanel(queue,rows,exclude){
 const items=M.focusTasks(queue,rows,exclude);
 if(!items.length)return '';
 const buttons=items.map(t=>{
  const due=t.date<M.today()?'Overdue · '+date(t.date):'Due today';
  const op=front&&t.kind==='promotion'?'phone-home-preview:'+t.campaignId+'|'+t.draftId:'daily-open:'+t.id;
  return `<button type="button" data-action="${e(op)}"><span><small>${e(due)} · ${e(t.campaign)}</small><strong>${e(t.text)}</strong></span><span aria-hidden="true">›</span></button>`;
 }).join('');
 return `<details class="ms-focus" data-tool-group="focus"><summary>Other priorities (${items.length})</summary>${buttons}</details>`;
}
function homeSuggestions(r,known,skipPrimary=false){
 const actions=known?M.homeCreativeActions(state.campaigns,M.today(),calendarRecords,known,calendarLimited):[],urgent=r.kind==='publishing'||r.kind==='load';
 const primary=state.campaigns.length&&!skipPrimary?'<article class="ms-home-recommendation'+(urgent?' attention':'')+'"><div><span class="ms-eyebrow">'+(urgent?'CHECK FIRST':'RECOMMENDED WORK')+'</span><strong>'+e(r.title)+'</strong><p>'+e(r.detail)+'</p></div>'+homeWorkAction(r)+'</article>':'';
 const creative=urgent?'':actions.map(a=>'<article class="ms-home-recommendation"><div><span class="ms-eyebrow">'+e(a.campaignName)+'</span><strong>'+e(a.title)+'</strong><p>'+e(a.detail)+'</p></div>'+btn(a.kind==='reuse'?'Adapt for other platforms':'Prepare posts',a.kind==='reuse'?'cross-multiple:'+a.campaignId+'|'+a.draftId+'|recommended':'quick-create:'+a.campaignId,'quiet')+'</article>').join('');
 const schedule=known&&!urgent?M.schedulingInsights(state.campaigns,calendarRecords,M.today(),true).issues[0]:null;
 const scheduling=schedule?'<article class="ms-home-recommendation"><div><span class="ms-eyebrow">PUBLISHING PLAN</span><strong>Review your upcoming schedule</strong><p>'+e(schedule.campaignName)+' · '+(schedule.kind==='overdue'?'An unbooked suggested date has passed.':schedule.kind==='launch'?'Check launch-day coverage.':schedule.kind==='crowded'?'Check posts planned for the same platform.':'A draft needs a suggested date.')+'</p></div>'+btn('Review schedule','nav:publishing','quiet')+'</article>':'';
 const learned=known&&!urgent?M.proactiveLearning(state.campaigns):null;
 const learning=learned?'<article class="ms-home-recommendation"><div><span class="ms-eyebrow">LEARN FROM RESULTS</span><strong>Try one improvement on '+e(learned.campaignName)+'</strong><p>'+e(learned.action)+' · Baseline: '+e(learned.baseline)+'</p></div>'+btn('Review experiment','performance-open:'+learned.campaignId,'quiet')+'</article>':'';
 const extras=creative+scheduling+learning,count=(urgent?0:actions.length)+Number(!!schedule)+Number(!!learned);
 return primary||extras?'<section class="ms-dashboard-section ms-home-recommendations" aria-label="Recommended next actions"><h2>Recommended for you</h2><p class="ms-muted">Dex suggests these next steps based on your saved campaigns.</p>'+primary+(front&&extras?'<details class="ms-panel ms-home-more-recommendations" data-tool-group="home-recommendations"><summary>More suggestions <span class="ms-recommendation-count">'+count+'</span></summary><div>'+extras+'</div></details>':extras)+'</section>':'';
}
function home(){
 if(front)return phoneHome();
 const resume=resumeGroup(),active=state.campaigns.filter(x=>M.next(x)),latest=active.find(x=>x.id===current)||active.at(-1),q=dailyItems(),known=calendarLoaded&&!calendarLimited,notes=state.weeklyReviews||[],r=M.homeRecommendation(state.campaigns,calendarRecords,M.today(),known,notes);
 const icons={campaign:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4m8-4v4M7 14h5"/>',content:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m10 8 6 4-6 4z"/>',tasks:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8 10 2 2 4-4m-6 8h8"/>',publish:'<path d="m3 10 18-7-7 18-3-8-8-3zm8 3L21 3"/>',chart:'<path d="M4 19V5m0 14h16M8 15v-4m5 4V8m5 7V4"/>',library:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="m3 17 5-4 4 3 4-5 5 6"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',training:'<path d="m3 8 9-5 9 5-9 5-9-5zm4 3v6c3 3 7 3 10 0v-6m4-3v8"/>'};
 const tile=(name,desc,op,icon,tone)=>`<button class="ms-dashboard-tile ${tone}" type="button" data-action="${e(op)}"><span class="ms-dashboard-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[icon]}</svg></span><span class="ms-dashboard-label"><strong>${e(name)}</strong><small>${e(desc)}</small></span><span class="ms-dashboard-arrow" aria-hidden="true">›</span></button>`;
 const main=resume?btn('Resume promotion','flow-open:'+resume.x.id+'|'+resume.g.id,'white'):btn('Create & publish','flow-start','white');
 const secondary=resume?btn('Create & publish','flow-start','hero-alt'):latest?btn('Continue campaign','open:'+latest.id,'hero-alt'):btn('Plan a campaign','new','hero-alt');
 const due=q.overdue.length+q.due.length,rows=known?M.publishingRows(state.campaigns,calendarRecords):[],ready=rows.filter(z=>['ready','manual'].includes(z.status)).length,attention=known&&r.kind==='publishing';
 const publishingStatus=calendarBusy?'Checking saved publishing records…':calendarError?'Could not check saved publishing records.':calendarLimited?'Publishing history is incomplete.':!known?'Publishing records not checked yet.':attention?'A publishing attempt needs attention.':ready+(ready===1?' post ready to publish':' posts ready to publish');
 const check=calendarBusy?'':attention?btn('Review publishing','nav:publishing','quiet'):!known?btn('Check records','calendar-load','quiet'):btn('View calendar','nav:publishing','quiet');
 const recent=state.campaigns.slice().reverse().slice(0,3);
 return `<div class="ms-admin-dashboard"><section class="ms-hero ms-home-guide ms-dashboard-hero" aria-labelledby="ms-home-next"><div><span class="ms-eyebrow">YOUR NEXT ACTION</span><h2 id="ms-home-next">${resume?'Continue your promotion':'Create your next promotion'}</h2><p>${resume?e(resume.x.name)+' · '+e(resume.g.label):latest?'Continue your campaign or create content for your next promotion.':'Plan your first campaign and create posts for your chosen platforms.'}</p><div class="ms-home-actions">${main}${secondary}</div></div>${latest&&!resume?'<div class="ms-dashboard-current"><small>CURRENT CAMPAIGN</small><strong>'+e(latest.name)+'</strong><span>'+e(M.next(latest)?.title||'Completed')+'</span><div class="ms-progress" role="progressbar" aria-label="Current campaign progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+M.progress(latest)+'"><i style="width:'+M.progress(latest)+'%"></i></div></div>':''}</section>
 <div class="ms-dashboard-status${attention||calendarError||calendarLimited?' attention':''}"><span class="ms-dashboard-status-dot" aria-hidden="true"></span><span role="status">${e(publishingStatus)}</span>${check}${calendarError?'<details><summary>Details</summary><p>'+e(calendarError)+'</p></details>':''}</div>
 <section class="ms-dashboard-section" aria-labelledby="ms-work-heading"><h2 id="ms-work-heading">Your workspace</h2><div class="ms-dashboard-grid">
 ${tile('My campaigns',state.campaigns.length+' saved '+(state.campaigns.length===1?'campaign':'campaigns'),'nav:campaigns','campaign','blue')}
 ${tile('Content studio','Create and edit posts','nav:studio','content','purple')}
 ${tile('Daily marketing tasks',due+(due===1?' action due':' actions due'),'nav:daily','tasks','teal')}
 ${tile('Publishing calendar',known?'Plan and review posts':'Check and plan posts','nav:publishing','publish','green')}
 </div></section>
 ${known?homeSuggestions(r,known)+(attention||calendarBusy?'':focusPanel(q,rows,r)):''}
 ${recent.length?'<section class="ms-dashboard-section"><div class="ms-dashboard-heading"><h2>Recent campaigns</h2>'+btn('View all campaigns','nav:campaigns','quiet')+'</div><div class="ms-dashboard-recent">'+recent.map(x=>'<button type="button" class="ms-dashboard-campaign" data-action="open:'+e(x.id)+'"><strong>'+e(x.name)+'</strong><small>'+e(x.type)+' · '+e(date(x.date))+'</small><span>'+e(M.next(x)?.title||'Completed')+' <b>'+M.progress(x)+'%</b></span><div class="ms-progress" role="progressbar" aria-label="Campaign progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+M.progress(x)+'"><i style="width:'+M.progress(x)+'%"></i></div></button>').join('')+'</div></section>':''}
 ${dexWeekQueuePanel()}${marketingAssistantEntry()}
 <section class="ms-dashboard-section ms-dashboard-secondary" aria-labelledby="ms-tools-heading"><h2 id="ms-tools-heading">More tools</h2><div class="ms-dashboard-grid">
 ${tile('Weekly marketing review','Choose your next priority','nav:weekly','chart','slate')}
 ${tile('Campaign performance','Review results','nav:performance','chart','slate')}
 ${tile('Media library','Find artwork, music and video','nav:library','library','slate')}
 ${tile('Learn with a practice campaign','Guided training','training-start','training','slate')}
 ${tile('Help centre','Guides and examples','nav:help','help','slate')}
 ${tile('Help & settings','Preferences and support','nav:settings','settings','slate')}
 </div></section></div>`;
}
const phoneTileIcons={mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',create:'<path d="M12 4v16M4 12h16"/>',quick:'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',tasks:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8 10 2 2 4-4M8 17h8"/>',review:'<path d="M4 19V5m0 14h16M8 15v-4m5 4V8m5 7V4"/>',content:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 4-5 5 6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',campaign:'<path d="M4 5h16v14H4zM8 9h8m-8 4h5"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01"/>',library:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="m3 17 5-4 4 3 4-5 5 6"/>'};
function phoneTile(label,detail,action,icon,tone='soft',href=''){
 const open=href?'<a href="'+e(href)+'"':'<button type="button" data-action="'+e(action)+'"';
 return open+' class="ms-mobile-tile '+e(tone)+'" data-tile-kind="'+e(icon)+'" aria-label="'+e(label)+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(phoneTileIcons[icon]||phoneTileIcons.content)+'</svg><span><strong>'+e(label)+'</strong><small>'+e(detail)+'</small></span><span aria-hidden="true" class="ms-tile-chevron">›</span>'+(href?'</a>':'</button>');
}
function savedArtworkPlaceholder(glyph){
 return '<span class="ms-artwork-placeholder" aria-hidden="true"><span>'+glyph+'</span><small>Artwork preview</small></span>';
}
function thumbnailUnavailable(el,label){
 if(!el.isConnected)return;
 el.title=label;
 const note=el.querySelector('.ms-artwork-placeholder small');
 if(note)note.textContent='Preview unavailable';
}
function campaignCover(x,cssClass='ms-deck-cover'){
 const draft=x.drafts.slice().reverse().find(d=>d.imageId&&M.promotionProfile(d.kind));
 return draft?`<span class="${cssClass}" data-agenda-thumb data-campaign="${e(x.id)}" data-draft="${e(draft.id)}">${savedArtworkPlaceholder('♫')}<img alt="" hidden></span>`:'';
}
function phoneCampaignDeck(items){
 if(!items.length)return '';
 return '<section class="ms-mobile-deck" aria-label="Recent campaigns"><div class="ms-mobile-deck-head"><h2>Recent campaigns</h2>'+(items.length>1?'<div class="ms-deck-arrows">'+btn('‹','mobile-deck:-1','quiet','aria-label="Previous campaign"')+btn('›','mobile-deck:1','quiet','aria-label="Next campaign"')+'</div>':'')+'</div>'+'<div class="ms-mobile-deck-track" tabindex="0" aria-label="Campaign cards">'+items.map(x=>'<button class="ms-mobile-campaign-tile" data-campaign-tone="'+campaignTone(x.type)+'" type="button" data-action="open:'+e(x.id)+'"><span class="ms-eyebrow">'+e(x.type)+'</span><strong>'+e(x.name)+'</strong><small>'+e(date(x.date))+' · '+e(M.next(x)?.title||'Completed')+'</small>'+campaignCover(x)+'<span class="ms-progress" role="progressbar" aria-label="Campaign progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+M.progress(x)+'"><i style="width:'+M.progress(x)+'%"></i></span><span class="ms-campaign-tile-footer">Open campaign <span aria-hidden="true">›</span></span></button>').join('')+'</div></section>';
}
function todayPublishingOverview(rows,known){
 if(!state.campaigns.length)return '';
 const header='<section class="ms-today-counts" aria-labelledby="ms-today-counts-title"><h2 id="ms-today-counts-title" tabindex="-1">Publishing overview</h2>';
 if(known){
  const counts=[['review','Need review','phone-home-review'],['ready','Ready to publish','phone-home-ready'],['scheduled','Queued','phone-home-queued']];
  return header+'<div class="ms-phone-home-stats">'+counts.map(([filter,label,op])=>`<button type="button" data-action="${op}"><strong>${M.publishingWorkRows(rows,filter).length}</strong><span>${label}</span></button>`).join('')+'</div></section>';
 }
 const status=calendarBusy?'Checking publishing records…':calendarLimited?'Not all publishing records are available.':calendarError?'Couldn’t load publishing status.':'Check your saved posts to see their status.';
 const help=calendarLimited?'Open the calendar to check the available records.':calendarError?'Try again before relying on counts.':'';
 const action=calendarBusy?'':calendarLimited?btn('Open publishing calendar','nav:publishing','quiet'):btn(calendarError?'Refresh status':'Check publishing status','today-refresh-status','quiet');
 return header+'<div class="ms-today-count-note" data-state="'+(calendarBusy?'loading':calendarLimited||calendarError?'unavailable':'initial')+'"><p role="status">'+e(status)+'</p>'+(help?'<small>'+e(help)+'</small>':'')+action+'</div></section>';
}
async function todayRefreshStatus(){
 const focused=document.activeElement?.dataset.action==='today-refresh-status';
 await calendarLoad();
 if(focused&&view==='home'&&!modal&&document.activeElement===document.body){
  (root.querySelector('[data-action="today-refresh-status"]')||root.querySelector('#ms-today-counts-title'))?.focus({preventScroll:true});
 }
}
function phoneHome(){
 const groups=M.businessCampaignGroups(state),active=groups.active,activeIds=new Set(active.map(x=>x.id)),activeRecords=calendarRecords.filter(r=>activeIds.has(r.campaign)),[paused,...otherSaved]=pausedPhoneDrafts().filter(d=>activeIds.has(d.campaignId)),savedResume=resumeGroup(),remembered=savedResume&&activeIds.has(savedResume.x.id)?savedResume:null,resume=!paused&&(remembered||M.resumablePromotion(active,activeRecords,calendarLoaded,calendarLimited,current)),rows=M.publishingRows(state.campaigns,calendarRecords),known=calendarLoaded&&!calendarLimited,q=dailyItems(),allPriority=M.homeRecommendation(state.campaigns,calendarRecords,M.today(),known,state.weeklyReviews||[]),r=allPriority.kind==='publishing'?allPriority:M.homeRecommendation(active,activeRecords,M.today(),known,state.weeklyReviews||[]);
 const urgent=known&&r.kind==='publishing',due=known?q.overdue.length+q.due.length:'—',unfinished=paused||(!resume&&!urgent?M.resumableStandalone(active,activeRecords,calendarLoaded,calendarLimited,current):null);
 const reminder=known&&!urgent?rows.find(row=>row.status==='manualPlanned'&&Date.parse(row.due)<=Date.now()):null;
 // A suggested date is not a scheduled booking. Recommend approved content,
 // but leave any future-dated suggestions for the user to review in Calendar.
 const readyPost=known&&!urgent&&!reminder&&!resume&&!unfinished?rows.find(row=>activeIds.has(row.campaign)&&['ready','manual'].includes(row.status)&&(!row.suggested||row.suggested<=M.today())):null;
 const work=!urgent&&!reminder&&!resume&&!unfinished&&!readyPost&&active.length&&!['new','load'].includes(r.kind)?r:null;
 const checking=calendarBusy&&!known&&!resume;
 const exclude=resume?{campaignId:resume.x.id}:unfinished||(readyPost?{campaignId:readyPost.campaign,draftId:readyPost.draft}:work||{});
 const focus=known&&!calendarBusy&&!urgent&&!reminder?focusPanel(q,rows,exclude):'';
 const priority=urgent||reminder,otherAction=!checking&&(priority||resume||unfinished||readyPost||work);
 let heading='Make your first social post',detail='<p>Pick what to promote. Studio guides you through writing, artwork and review before anything is posted.</p>',action=btn('Create & publish',state.campaigns.length?'flow-start':'flow-new','white');
 if(urgent){heading=r.title;detail='<p>'+e(r.detail)+'</p>';action=btn(r.manual?'Check phone publication':'Review publishing issues',r.manual?'phone-home-handoff:'+r.campaignId+'|'+r.draftId+'|'+r.handoffAt:'phone-home-issues','white',r.manual&&calendarBusy?'disabled':'');}
 else if(reminder){heading='Manual publishing reminder due';detail='<p>'+e(reminder.campaignName+' · '+reminder.kind)+'</p>';action=btn('Review reminder','campaign-calendar:'+reminder.campaign,'white');}
 else if(resume){heading='Continue your promotion';detail='<p><strong>'+e(resume.x.name)+'</strong><br>'+e(resume.journey.known?resume.g.label+' · '+resume.journey.pending.length+' to review · '+resume.journey.ready.length+' ready · '+resume.journey.planned+' planned':(calendarBusy?'Checking publishing status…':'Check publishing status before continuing.'))+'</p>';action=btn('Resume my promotion','flow-open:'+resume.x.id+'|'+resume.g.id,'white');}
 else if(!checking&&unfinished){heading=paused?'Pick up where you left off':'Finish your saved draft';detail='<p><strong>'+e(unfinished.campaignName)+'</strong><br>'+e(unfinished.kind)+' · '+e(unfinished.step)+'</p>';action=btn('Resume my draft','resume-saved-draft:'+unfinished.campaignId+'|'+unfinished.draftId,'white');}
 else if(!checking&&readyPost){heading='Your approved post is ready';detail='<p><strong>'+e(readyPost.campaignName)+'</strong><br>'+e(readyPost.kind)+' · Review before publishing</p>';action=btn('Preview & publish','phone-home-preview:'+readyPost.campaign+'|'+readyPost.draft,'white');}
 else if(!checking&&work){heading=work.title;detail='<p>'+e(work.detail)+'</p>';action=homeWorkAction(work,'white');}
 if(active.length&&!otherAction){heading='Make a social post';detail='<p>Pick what to promote. Studio guides you from a first draft to review.</p>'; }
 const priorityCampaign=state.campaigns.find(x=>x.id===(urgent?r.campaignId:reminder?.campaign));if(priorityCampaign&&!M.currentBusinessCampaign(state,priorityCampaign))detail+='<p><small>Earlier business: '+e(campaignBusinessLabel(priorityCampaign))+'</small></p>';
 const ideaFirst=!!state.businessProfile&&!active.length&&!otherAction;
 if(ideaFirst){heading='What should we promote first?';detail='<p>Dex has three ideas for your '+e(workspaceBusiness().label.toLowerCase())+'. Choose one or start your own promotion below.</p>';action=btn('Get campaign ideas','dex-starter','white');}
 const hero=`<section class="ms-hero ms-home-guide ms-phone-home" aria-labelledby="ms-home-next" data-home-priority="${priority?'publishing':'creative'}"><div class="ms-today-record" aria-hidden="true"></div><div class="ms-today-hero-copy"><span class="ms-eyebrow">${priority?'CHECK FIRST':'YOUR NEXT ACTION'}</span><h2 id="ms-home-next">${e(heading)}</h2>${detail}${action}</div></section>`;
 const counts=todayPublishingOverview(rows,known);
 const mail=safeUrl(cfg.mailDesk);
 const create=(paused&&priority?phoneTile('Resume saved draft',paused.kind+' · '+paused.step,'resume-saved-draft:'+paused.campaignId+'|'+paused.draftId,'create','soft'):'')+((otherAction||ideaFirst)?phoneTile('Create & publish','Make a social post step by step','flow-start','create','accent'):'')+
  (mail?phoneTile('Email marketing','Set up or write a newsletter','','mail','soft',mail):'')+
  (state.campaigns.length?phoneTile('Quick Create','Use a saved campaign','quick-create','quick'):phoneTile('Try a practice campaign','Follow an example without posting','training-start','help'));
 const moreDrafts=otherSaved.length?`<details class="ms-today-saved-drafts" data-tool-group="today-saved-drafts"><summary><span><strong>Other saved drafts</strong><small>Pick up another post where you left off</small></span><span class="ms-today-more-mark" aria-hidden="true"></span></summary><div class="ms-mobile-tile-grid">${otherSaved.map(d=>phoneTile('Resume '+d.kind+' for '+d.campaignName,'Saved at '+d.step,'resume-saved-draft:'+d.campaignId+'|'+d.draftId,'create')).join('')}</div></details>`:'';
 const shortcuts=(state.businessProfile&&state.campaigns.length?phoneTile('Get campaign ideas','Three ideas for your business','dex-starter','help'):'')+phoneTile('My daily tasks'+(known&&due?' ('+due+')':''),'What needs doing','nav:daily','tasks')+phoneTile('Weekly review','What worked and what’s next','nav:weekly','review')+phoneTile('Media library','Your images & music','nav:library','library');
 return '<div class="ms-today-layout ms-guided-today"><div class="ms-today-main">'+hero+'</div><section class="ms-today-create" aria-labelledby="ms-today-create-title"><h2 id="ms-today-create-title">Create &amp; explore</h2><div class="ms-mobile-tile-grid">'+create+'</div>'+moreDrafts+'</section><details class="ms-today-tools ms-mobile-launcher" data-tool-group="today-tools"><summary><span><strong>Progress and tools</strong><small>Publishing status, tasks and saved media</small></span><span aria-hidden="true" class="ms-today-more-mark"></span></summary><div class="ms-today-tool-body">'+counts+dexWeekQueuePanel()+focus+homeSuggestions(r,known,true)+'<div class="ms-mobile-tile-grid">'+shortcuts+'</div></div></details><div class="ms-today-campaigns">'+phoneCampaignDeck(active.slice().reverse().slice(0,5))+(groups.older.length?'<p class="ms-muted ms-old-campaign-link">'+btn('View other saved campaigns ('+groups.older.length+')','campaigns-other','quiet')+'</p>':'')+'</div></div>';
}
function headerCampaign(x){return `<div class="ms-campaign-head"><div><span class="ms-eyebrow">${e(x.type)} · ${e(date(x.date))}</span><h2>${e(x.name)}</h2><p>${e(x.goal)} · £${e(x.budget)} budget${x.identity?' · '+e(brand(x)):''}</p></div><div class="ms-campaign-header-actions">${btn('Ask about this campaign','marketing-assistant:'+x.id,'quiet')} ${!front&&cfg.nativeShop&&M.nativeProductId(x.nativeProductId)?btn('Review shop product','shop-review:'+x.id,'quiet'):''}${!front?shopIssueButton(x):''}${btn('Edit details','edit')}</div></div>${front?'<details class="ms-phone-campaign-steps"><summary>Campaign stages · '+M.steps.filter(s=>x.done[s.id]).length+' of '+M.steps.length+' complete</summary>':''}<nav class="ms-steps" aria-label="Campaign steps">${M.steps.map((s,i)=>`<button type="button" data-action="step:${s.id}" class="${x.done[s.id]?'done':''} ${view===s.id?'active':''}" ${view===s.id?'aria-current="step"':''}><span>${x.done[s.id]?'✓':i+1}</span>${e(s.title)}</button>`).join('')}</nav>${front?'</details>':''}`;}
function assistantCard(action){return panel(M.titles[action]||'Ask the marketing guide',`<p>Get a tailored plan or free guidance.</p>${btn('Guide me','assist:'+action,'primary')}`,'ms-guide');}
function adviceList(x){return panel('Saved marketing advice',x.advice.length?x.advice.slice().reverse().map(d=>`<div class="ms-campaign-row"><div><strong>${e(d.title)}</strong><small>${e(d.source)} · ${e(date(d.date))}</small><p>${e(d.text.slice(0,100))}…</p></div>${btn('Open','advice:'+d.id)}</div>`).join(''):'<p>No saved advice yet.</p>');}
function overview(x){if(front&&view==='overview')return phoneCampaignOverview(x);const n=M.next(x);const extra=shopTrackingEntry(x)+experimentPanel(x)+adviceList(x)+tasks(x);return panel(n?.title||'Campaign complete',`<span class="ms-eyebrow">RECOMMENDED NEXT ACTION</span><p>${e(n?.desc||'Review your results or start another campaign.')}</p>${n?stagePosition(x,n.id)+'<details><summary>Why this step matters</summary>'+lessonMarkup(M.guidedNext(x,n.id).kind,true)+'</details>':''}${n?btn('Take me through it','guide:'+n.id,'primary'):btn('View results','step:review','primary')}${btn(M.businessMarketingFocus(x)?'Marketing plan & budget':'Create my marketing plan','assist:plan')}`,'ms-guide')+`<div class="ms-grid">${M.steps.slice(1).map((s,i)=>tile(s.title,x.done[s.id]?'✓ Completed':s.desc,['⌕','✎','↗','▥'][i],'step:'+s.id,x.done[s.id]?'green':['purple','blue','orange','teal'][i])).join('')}</div>`+`<div class="ms-grid">${tile('Discover opportunities','Explore trends and turn findings into marketing tasks','✦','step:opportunities','teal')}${tile('Promotional artwork','Create branded graphics with editable text','▧','step:artwork','blue')}</div>`+campaignTools('Campaign plan, advice & checklist',extra);}
function fitSummary(p){const r=M.assess(p);return `<div class="ms-fit"><strong class="ms-fit-label ${r.candidate?'positive':r.blocked?'blocked':''}">${e(r.label)}</strong>${r.reviewed?`<span>${r.points}/100 fit points</span>`:`<span>${r.checked}/5 checks completed</span>`}<small>${r.reviewed?'Based on your checks, not predicted results.':'Check the original source.'}</small></div>`;}
function contactRow(p,x){const r=M.assess(p);return `<div class="ms-campaign-row ms-contact-row"><div><strong>${e(p.name)} · ${e(p.platform)}</strong><small>${p.reviewDecision?e(({submission:'Submission page — check terms',potential:'Potential contact — verify first',deferred:'Deferred',background:'Background research',rejected:'Not suitable',reviewed:'Reviewed — not shortlisted'})[p.reviewDecision]||p.reviewDecision):p.sourceLead?'Unverified lead':e(p.stage)}</small>${p.evidence?'<details class="ms-contact-detail"><summary>Recorded evidence</summary><p>'+e(p.evidence)+'</p></details>':''}${safeUrl(p.url)?`<a href="${e(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">Open source ↗</a>`:''}${p.followup?`<small>Follow-up: ${e(date(p.followup))}</small>`:''}<details class="ms-contact-detail"><summary>${r.reviewed?e(r.label):'Checks · '+r.checked+'/5'}</summary>${fitSummary(p)}</details></div><div class="ms-contact-actions">${p.reviewDecision?btn('Reopen guided review','lead-reopen:'+p.id,'quiet'):btn('Review suitability','contact:'+p.id,'primary')}${!p.reviewDecision?btn('Relationship','relationship:'+p.id):''}${r.candidate?btn(p.shortlisted?'Remove from shortlist':'Add to shortlist','shortlist:'+p.id):''}</div></div>`;}
function contactDirectoryButton(x){
 const rows=M.contactDirectory(state.campaigns,x),n=rows.filter(r=>!r.existing&&!r.restricted).length;
 return rows.length?btn('Find existing contacts ('+n+')','contact-directory','quiet'):'';
}
function contactDirectoryScreen(){
 const x=c();if(!x)return;const rows=M.contactDirectory(state.campaigns,x),available=rows.filter(r=>!r.existing&&!r.restricted),recommended=available.filter(r=>r.matches.length).slice(0,3),rest=rows.filter(r=>!recommended.includes(r));
 const card=r=>{const p=r.source.p,i=rows.indexOf(r);return '<article class="ms-directory-card" data-directory-index="'+i+'"><strong>'+e(p.name)+'</strong><small>'+e(p.platform||'Public source')+' · '+r.campaignCount+' previous campaign(s)</small><p>'+e(r.restricted?'Do not contact — a restriction exists on this source.':r.existing?'Already saved in this campaign.':r.matches.length?'Shared campaign terms: '+r.matches.join(', '):'Check whether this contact fits your new campaign.')+'</p><small>Previous campaign: '+e(r.source.campaignName)+'</small>'+(r.previousSends?'<small>'+r.previousSends+' recorded message(s) sent in other campaigns — check the previous conversation before approaching.</small>':'')+(safeUrl(p.url)?'<a href="'+e(safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">Open public source ↗</a>':'')+(!r.restricted&&!r.existing?btn('Reuse for this campaign','contact-reuse:'+i,'quiet'):'')+'</article>';};
 show('Find existing contacts',`<div class="ms-flow-context"><strong>${e(x.name)}</strong><small>Reuse a public source, then verify its fit for this campaign.</small></div><p>Studio looks for previously saved contacts. Previous approvals, notes and conversation history are not copied.</p><label class="ms-field"><span>Find by name, campaign or genre</span><input type="search" data-directory-query placeholder="Search existing contacts"></label><p data-directory-count role="status">${available.length} available to review</p>${recommended.length?'<h3>Suggested for this campaign</h3><div class="ms-directory-grid">'+recommended.map(card).join('')+'</div>':''}${rest.length?'<details class="ms-directory-rest" '+(!recommended.length?'open':'')+'><summary>Other saved sources ('+rest.length+')</summary><div class="ms-directory-grid">'+rest.map(card).join('')+'</div></details>':''}${!rows.length?'<p>No contacts from other campaigns yet.</p>':''}`,btn('Find new contacts','live-search','primary')+btn('Close','close','quiet'),{directoryRows:rows,lesson:false,simpleGuide:true});
 const ref=modal,search=root.querySelector('[data-directory-query]');search?.addEventListener('input',()=>{if(modal!==ref)return;const q=search.value.toLowerCase().trim();let visible=0;for(const el of root.querySelectorAll('[data-directory-index]')){const r=rows[Number(el.dataset.directoryIndex)],p=r.source.p,match=[p.name,p.platform,r.source.campaignName,r.source.genre,r.source.audience].join(' ').toLowerCase().includes(q);el.hidden=!match;if(match)visible++;}if(q){const more=root.querySelector('.ms-directory-rest');if(more)more.open=true;}root.querySelector('[data-directory-count]').textContent=visible+' matching source(s)';});
}
async function reuseDirectoryContact(index){
 const x=c(),shown=modal?.directoryRows?.[index];if(!x||!shown)return;
 const row=M.contactDirectory(state.campaigns,x).find(r=>r.key===shown.key),p=M.reuseContact(row);if(!p){studioAlert('This source is already saved, restricted or unavailable.');return;}if(x.contacts.length>=200){studioAlert('Contact limit reached.');return;}
 x.contacts.push(p);x.checked.r1=true;delete x.checked.r2;delete x.done.research;close(true);await confirmedChange(()=>{go('research');contactForm(p,true);});
}
function contacts(x,compact=false){
 const recommendation=front?M.shortlistNextAction(x):null,g=M.contactGroups(x.contacts),next=[...g.potential,...g.submission,...g.review][0];
 const group=(key,label,description,expanded=false)=>g[key].length?`<details class="ms-contact-group" data-tool-group="contacts-${key}" ${expanded?'open':''}><summary><strong>${e(label)} (${g[key].length})</strong><small>${e(description)}</small></summary>${g[key].map(p=>contactRow(p,x)).join('')}</details>`:'';
 return panel('Your shortlist ('+g.shortlist.length+')',g.shortlist.length?(recommendation?'<div class="ms-context-guide ms-shortlist-next"><span class="ms-eyebrow">SUGGESTED NEXT ACTION</span><strong>'+e(recommendation.name)+'</strong><p>'+e(recommendation.detail)+'</p>'+btn(recommendation.kind==='introduction'?'Review before introducing yourself':recommendation.kind==='reply'?'Review reply':'Review follow-up','relationship:'+recommendation.id,'primary')+'</div>':'')+g.shortlist.map(p=>contactRow(p,x)).join(''):'<p>No verified contacts yet.</p>')+panel('Contacts and research',`<p>Review only the leads you want to pursue.</p>${compact?'':(next?btn('Review next promising lead',(next.reviewDecision?'lead-reopen:':'contact:')+next.id,'primary'):'')+btn('＋ Add a contact','contact:new',next?'quiet':'primary')+(!front?contactDirectoryButton(x):'')+btn('Create & publish without outreach','flow-campaign:'+x.id,'quiet')}${group('potential','Potential contacts','Verify identity and suitability',true)}${group('submission','Submission opportunities','Check the official submission terms',true)}${group('review','Unreviewed leads','Not verified as contacts',!g.potential.length&&!g.submission.length)}${group('background','Background research','Articles and reference material')}${group('deferred','Saved for later','Previously deferred or reviewed')}${group('closed','Not proceeding / do not contact','Keep decisions for reference')}${!x.contacts.length?'<p>No saved contacts.</p>':''}`,'ms-contacts-organised');
}
function liveResearch(x){return panel('Live creator and opportunity research',`<p>Search public sources and verify promising leads.</p>${btn('Find real opportunities','live-search','primary')+(!cfg.providers?.tavily?.ready?'<p class="ms-muted">Use guided free browser searches. No AI credits needed.</p>':'')}`);}
function researchForm(mode=0){
 const x=c();if(!x)return;const options=M.audienceResearchPlan(x),selected=mode?options.find(o=>o.id===({1:'playlists',2:'creators'}[mode]))||options[0]:options[0],profiles=M.audienceProfiles(x),query=mode?M.targetedSearch(x,mode):selected.query,live=!!cfg.providers?.tavily?.ready;
 show('Find real opportunities',`<div class="ms-flow-context"><strong>${e(x.name)}</strong><small>Audience: ${e(x.audience||'Not set — using your campaign topic')}</small><small>${e(x.genre||x.type)}</small></div><p class="ms-eyebrow">FIND YOUR AUDIENCE · STEP 1 OF 3</p>${contactDirectoryButton(x)}<details class="ms-audience-profiles"><summary>Who might be interested in this campaign?</summary><p>Suggested audience groups based on your campaign, not measured audience data. Your saved audience stays unchanged.</p><div class="ms-audience-profile-grid">${profiles.map(p=>'<article><strong>'+e(p.name)+'</strong><small>'+e(p.interest)+'</small><p>'+e(p.approach)+'</p>'+btn('Find this audience','audience-profile:'+p.route,'quiet')+'</article>').join('')}</div></details><h3>Who would you like to reach?</h3><p>Studio has selected a starting point for you. Choose another route only if you prefer.</p><form id="ms-search-form"><div class="ms-research-route" role="status" aria-live="polite"><span class="ms-eyebrow">YOUR SEARCH</span><strong data-audience-route>${e(selected.title)}</strong><p data-audience-purpose>${e(mode?M.searchPurpose(query,x):selected.detail)}</p></div><fieldset class="ms-audience-targets"><legend class="screen-reader-text">Choose who to find</legend>${options.map(o=>`<label class="ms-audience-tile"><input type="radio" name="researchTarget" value="${e(o.id)}" ${o.id===selected.id?'checked':''}><span><strong>${e(o.title)}</strong>${o.recommended?'<small class="ms-audience-recommended">Suggested for this campaign</small>':''}<small>${e(o.detail)}</small></span></label>`).join('')}</fieldset><details><summary>View or change the search phrase and scope</summary>${field('Search phrase','query',query,'text','required minlength="3" maxlength="300"')}${select('Where to search','scope',['All public web','TikTok','Instagram','YouTube'],'All public web')}</details><small class="ms-muted">${live?'Public web search · optional AI ranking.':'Free browser search · no AI credits.'} Results are leads to check, not verified contacts.</small><p id="ms-search-status" role="status"></p>${live?submit('Search the web'):'<a class="ms-btn primary" data-audience-free href="'+e(M.freeResearchUrl(query))+'" target="_blank" rel="noopener noreferrer">Open free search ↗</a>'+btn('Add a reviewed contact','contact:new','quiet')}</form>`,btn('Continue without creator contacts','recovery-content','quiet')+btn('Close','close','quiet'),{research:true,lesson:false,simpleGuide:true});
 const form=root.querySelector('#ms-search-form');if(!form)return;
 const syncLink=()=>{const link=form.querySelector('[data-audience-free]');if(link)link.href=M.freeResearchUrl(form.elements.query.value,form.elements.scope.value);};
 form.addEventListener('change',ev=>{if(ev.target.name==='scope'){syncLink();return;}if(ev.target.name!=='researchTarget')return;const o=options.find(v=>v.id===ev.target.value);if(!o)return;form.elements.query.value=o.query;form.elements.scope.value='All public web';form.querySelector('[data-audience-route]').textContent=o.title;form.querySelector('[data-audience-purpose]').textContent=o.detail;syncLink();});
 form.elements.query.addEventListener('input',syncLink);
 if(!live)form.addEventListener('submit',ev=>{ev.preventDefault();ev.stopPropagation();});
}

const attemptedSearches=new Map();
function searchHistory(x){if(!Array.isArray(x.researchHistory))x.researchHistory=[];return x.researchHistory;}
function rememberSearch(x,query){const list=searchHistory(x);if(!list.includes(query))list.push(query);if(list.length>20)list.shift();save();}
function recoveryScreen(query,originLead='',counts={}){
 const x=c();if(!x)return;if(!M.refinementAvailable(x)){show('Research round complete','<p>We have tried a follow-up search. More searching may not improve this round. Your saved opportunities and decisions are safe.</p><p>Review your existing findings or continue with promotion using your own channels.</p>',btn('Review saved opportunities','research-resume','primary')+btn('Continue without creator contacts','recovery-content')+btn('Pause','close'),{lesson:false});return;}const history=searchHistory(x),plan=M.recoveryPlan(x,query,history);
 const summary=counts.error?'The search service could not finish the request. This does not mean there are no suitable people.':counts.saved?'The search returned '+counts.saved+' already saved source(s) and no new promising contacts.':counts.total?'The search returned '+counts.total+' source(s), but none was a sufficiently promising new contact.':'The search did not return any usable sources. That does not mean there is nobody to promote your campaign.';
 show('Let’s try a different approach',`<p>${e(summary)}</p><div class="ms-teaching"><h3>Why change the search?</h3><p>Searching for one specific type of person at a time is usually more useful than combining lots of keywords. ${M.isBusinessCampaign(x)?'I can broaden the search and look for public local groups, organisations and relevant publications.':'I can broaden the search and look for official pages where music can be submitted.'}</p><h3>My suggested next step</h3><p>${e(plan.reason)}</p><p><strong>Search I suggest:</strong> ${e(plan.query)}</p><p>We will look at the returned sources, explain which are promising and keep any existing leads.</p></div>${counts.error?'<details><summary>Technical information</summary><p>'+e(counts.error)+'</p></details>':''}<p>No need to write your own search. If there are still no useful contacts, you can promote through your own social channels instead.</p>`,(writing().length?btn('Let AI plan a better search','recovery-ai','primary'):'')+(cfg.providers?.tavily?.ready?btn('Use suggested search','recovery-run',writing().length?'quiet':'primary'):'')+btn('Search for free in browser','recovery-free')+(originLead?btn('Return to original lead','lead-return:'+originLead):'')+btn('Continue without creator contacts','recovery-content')+btn('Pause','close'),{recovery:true,query,originLead,plan,counts,lesson:false});
}
async function recoveryAI(){
 const ref=modal,x=c();if(!ref?.recovery||!x||aiBusy)return;
 const queue=M.aiOrder(writing());if(!queue.length)return;
 if(!await studioConfirm('I will ask the enabled writing AI services to suggest a different search using your campaign details and the previous public search phrase. Up to '+queue.length+' attempts may use your provider allowance. No messages are sent.'))return;
 if(modal!==ref)return;
 show('Planning a better search','<p id="ms-recovery-status" class="ms-ai-progress" role="status">Finding a more focused way to reach your audience…</p><p>I am preparing a search, not claiming to have found any new contacts.</p>',btn('Cancel','recovery-back'),{...ref, title:'Planning a better search',body:'<p id="ms-recovery-status" class="ms-ai-progress" role="status">Finding a more focused way to reach your audience…</p><p>I am preparing a search, not claiming to have found any new contacts.</p>',footer:btn('Cancel','recovery-back')});
 const working=modal,status=root.querySelector('#ms-recovery-status');aiBusy=true;
 try{const ctx={...M.context(x,brand(),'recover_search'),previousQuery:ref.query,attempted:searchHistory(x).slice(-5)};const failures=[];const r=await guidedAI(ctx,working,t=>M.parseRecoveryPlan(t,[ref.query,...searchHistory(x)]),status,failures);if(modal!==working||c()?.id!==x.id)return;const plan=r?r.value:ref.plan;show('Your next search is ready',`<p>${r?'The writing assistant has suggested a different search.':'AI could not prepare a usable search. I have selected a built-in alternative instead.'}</p><div class="ms-teaching"><h3>Why this search?</h3><p>${e(plan.reason)}</p><p><strong>Search:</strong> ${e(plan.query)}</p><p>Next I will retrieve public sources and rank the results. A suggestion is not proof that a suitable contact exists.</p></div>${failures.length?'<details><summary>AI connection details</summary><p>'+e(failures.join(' | '))+'</p></details>':''}`,(cfg.providers?.tavily?.ready?btn('Find contacts using this search','recovery-run','primary'):'')+btn('Search for free in browser','recovery-free')+btn('Back','recovery-back'),{recovery:true,query:ref.query,originLead:ref.originLead,counts:ref.counts,plan,lesson:false});}finally{aiBusy=false;}
}
async function recoveryRun(){
 const ref=modal,x=c();if(!ref?.recovery||!x||searchBusy||aiBusy||!M.refinementAvailable(x))return;const queue=M.aiOrder(writing()),query=ref.plan.query;
 if(!await studioConfirm('Search for public promotional contacts using the suggested phrase? One web search and up to '+queue.length+' writing attempts may use your provider allowances. Existing leads stay saved. No messages are sent.'))return;
 if(modal!==ref)return;
 x.researchRefinements=(Number(x.researchRefinements)||0)+1;rememberSearch(x,query);show('Finding better contacts','<p id="ms-better-status" class="ms-ai-progress" role="status">Searching public sources with the new phrase…</p><p>We will compare the results with your campaign and remove sources you already saved.</p>',btn('Cancel','recovery-back'),{recovery:true,query,originLead:ref.originLead,plan:ref.plan,counts:{},lesson:false});const working=modal;searchBusy=true;
 try{const r=await request('dtrms_research',{query,scope:'all'});if(modal!==working||c()?.id!==x.id)return;const all=M.rankResearch(M.researchCards(r.results,x.contacts),x),cards=all.filter(z=>!z.alreadySaved);showResearchResults([],query,cards,null,'New search completed.',ref.originLead,{total:all.length,saved:all.length-cards.length});if(modal?.researchPicker&&cards.length&&queue.length)await rankResearchAI(true);}catch(ex){if(modal===working)recoveryScreen(query,ref.originLead,{error:ex.message});}finally{searchBusy=false;}
}
async function recoveryContent(){const x=c();if(!x)return;if(!await studioConfirm('Continue with promotion through your own channels? Existing research stays saved; any unresolved leads will be left for later. No creator contact is approved.'))return;close(true);for(const p of M.researchQueue(x))p.reviewDecision='deferred';x.checked.r1=true;x.checked.r2=true;x.skippedActions=x.skippedActions||{};x.skippedActions.r1='Research reviewed; content-only route selected';x.skippedActions.r2='No further creator research required';finishStage('research');}

function showResearchResults(results,query,ranked=null,selected=null,notice='',originLead='',counts={}){
 const x=c();if(!x)return;const directory=M.contactDirectory(state.campaigns,x),cards=(ranked||M.rankResearch(M.researchCards(results,x.contacts),x)).map(z=>{const known=directory.find(r=>r.key===M.profileKey(z.url)),restricted=M.restrictedContactSource(state.campaigns,z.url);return {...z,previousCampaign:known?.source.campaignName||'',restricted};});
 if(!cards.length){recoveryScreen(query,originLead,counts);return;}
 const recommended=M.suggestedResearch(cards),chosen=selected===null?recommended.map(z=>z.url):selected;
 const topUrls=new Set(recommended.map(z=>z.url));
 const card=(z,i)=>{const top=topUrls.has(z.url),guide=M.researchResultGuide(z,top);return `<article class="ms-panel ms-research-card${top?' ms-research-recommended':''}" data-recommended="${top?'yes':'no'}"><div class="ms-research-meta"><span>${e(guide.label)}</span><small>${e(M.submissionRoute(z)?'Possible submission page':z.kind)} · ${e(z.host)}</small></div><h3>${e(z.title)}</h3>${z.previousCampaign?'<small>Previously saved in '+e(z.previousCampaign)+'</small>':''}<p>${e(M.submissionRoute(z)?'A possible place to submit your music. Check the requirements and any costs.':z.profile?'A public profile worth checking before approaching.':'A source to investigate, not a verified contact.')}</p><div class="ms-research-guidance"><strong>Why this result?</strong><div>${e(guide.reason)}</div><strong>What to check next</strong><div>${e(guide.next)}</div></div><details class="ms-research-evidence"><summary>Source evidence & review details</summary><div class="ms-rank-reason"><strong>${e(z.reviewMode)} · ${z.score}/100 review priority</strong><p>${e(z.reason)}</p>${z.reviewEvidence?'<small>Excerpt: “'+e(z.reviewEvidence)+'”</small>':''}</div><p>${e(z.excerpt||'No usable description supplied.')}</p>${z.snippet?'<p>'+e(z.snippet)+'</p>':''}</details><div class="ms-research-actions"><a target="_blank" rel="noopener noreferrer" href="${e(safeUrl(z.url))}">Open source ↗</a>${z.restricted?'<strong>Do not contact — previously restricted</strong>':z.alreadySaved?'<strong>Already saved</strong>':`<label class="ms-research-check"><input type="checkbox" data-research-select="${i}" ${chosen.includes(z.url)?'checked':''} aria-label="Select ${e(z.title)}"> Keep for review</label>`}</div></article>`;};
 const first=[...recommended,...cards.filter(z=>!topUrls.has(z.url)&&!z.alreadySaved),...cards.filter(z=>z.alreadySaved)].slice(0,3),other=cards.filter(z=>!first.includes(z)),n=cards.filter(z=>!z.alreadySaved&&!z.restricted&&chosen.includes(z.url)).length;
 show('Choose leads to review',`<div class="ms-research-intro"><p class="ms-eyebrow">FIND YOUR AUDIENCE · ${originLead||!M.refinementAvailable(x)?'FOLLOW-UP / REVIEW':'DISCOVERY'} · STEP 2 OF 3</p><h3>${recommended.length?'My recommended opportunities':'No strong new recommendations yet'}</h3><p><strong>Current search:</strong> ${e(M.searchPurpose(query,x))}</p><p>${originLead?'This is a follow-up search. Your previous findings are saved; we will return to the review, not restart your campaign.':'Start with the suggested sources. Saving them moves you to review; it does not approve anyone for contact.'}</p><p class="ms-research-selection" data-research-selection role="status">${n} selected for review · ${recommended.length} recommended</p><p id="ms-rank-status" role="status">${e(notice||'Initial recommendations are based on search excerpts, not verified contacts.')}</p><details><summary>What did we search for?</summary><p>${e(query)}</p><p>${cards.length} distinct sources. The goal is to find a useful route to promote your release, not collect as many links as possible.</p></details>${!recommended.length&&M.refinementAvailable(x)?btn('Help me find better contacts','recovery-open','primary'):''}</div><div class="ms-research-list ms-compact-results">${first.map(z=>card(z,cards.indexOf(z))).join('')}</div>${other.length?`<details class="ms-research-more"><summary>Show ${other.length} additional results</summary><div class="ms-research-list ms-compact-results">${other.map(z=>card(z,cards.indexOf(z))).join('')}</div></details>`:''}<details class="ms-research-more"><summary>Advanced search and ranking options</summary>${writing().length?btn('Review and rank with AI','research-rank'):''}${recommended.length?btn('Select top 3 for review','research-top'):''}${btn('Search again','live-search')}</details>`,btn('Save selected leads ('+n+')','research-keep','primary',(n?'':'disabled ')+'id="ms-research-save"')+btn('Return to saved leads','research-resume')+btn('Pause','close'),{results:cards,researchPicker:true,researchQuery:query,originLead,lesson:false,simpleGuide:true});
 const update=()=>{if(!modal?.researchPicker)return;const count=root.querySelectorAll('[data-research-select]:checked').length,summary=root.querySelector('[data-research-selection]');if(summary)summary.textContent=count+' selected for review · '+recommended.length+' recommended';};
 for(const el of root.querySelectorAll('[data-research-select]'))el.addEventListener('change',update);
}
function selectTopResearch(){if(!modal?.researchPicker)return;const chosen=new Set(M.suggestedResearch(modal.results).map(z=>z.url));const choices=[...root.querySelectorAll('[data-research-select]')];for(const el of choices){el.checked=chosen.has(modal.results[Number(el.dataset.researchSelect)]?.url);el.dispatchEvent(new Event('change',{bubbles:true}));}}
async function rankResearchAI(approved=false){
 if(aiBusy||!modal?.researchPicker||!c())return;
 const ref=modal,x=c(),queue=M.aiOrder(writing()),cards=ref.results;if(!cards.length)return;if(!queue.length){const status=root.querySelector('#ms-rank-status');if(status)status.textContent='No enabled writing service currently has local allowance. Check AI settings.';return;}const failures=[];
 if(!approved&&!await studioConfirm('Rank these public sources using AI? Campaign details and public excerpts will be sent.'))return;
 if(modal!==ref||c()?.id!==x.id||aiBusy)return;aiBusy=true;const popup=aiProgressPopup('AI is reviewing your sources','Preparing source review…',null,true),s=root.querySelector('#ms-rank-status'),b=root.querySelector('[data-action="research-rank"]');const locked=[...root.querySelectorAll('#ms-modal [data-research-select],#ms-modal [data-action]')].filter(el=>!['close','research-resume'].includes(el.dataset.action));const wasDisabled=locked.map(el=>el.disabled);for(const el of locked)el.disabled=true;
 const active=()=>modal===ref&&c()?.id===x.id;
 try{
  for(const provider of queue){
   if(!active())return;popup.status.textContent=(failures.length?'Switching to ':'')+writingModelLabel(provider)+'…';if(s)s.textContent=popup.status.textContent;
   try{
    const ctx={...M.context(x,brand(),'rank_leads'),provider,leads:M.researchReviewInput(cards)};
    const r=await request('dtrms_ai',{context:JSON.stringify(ctx)});if(!active())return;
    const ranked=M.applyResearchReview(cards,r.text);if(!ranked){failures.push(providerLabels[provider]+': response missing required IDs or exact evidence, or invalid JSON.');if(s)s.textContent=failures.at(-1)+' Trying the next AI…';continue;}
    const selected=[...root.querySelectorAll('[data-research-select]:checked')].map(el=>cards[Number(el.dataset.researchSelect)]?.url).filter(Boolean);
    popup.dispose();showResearchResults([],ref.researchQuery,ranked,approved?null:selected,'Reviewed by '+providerLabels[provider]+'. Scores are suggestions based on excerpts, not proof of suitability.',ref.originLead);return;
   }catch(ex){if(!active())return;failures.push(providerLabels[provider]+': '+ex.message);if(s)s.textContent=failures.at(-1);if(ex.tryNext!==true)break;}
  }
  if(active()&&s){s.textContent='AI review unavailable. The initial recommendations are still available; you can continue without repeating the request.';const d=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');summary.textContent='Technical AI details';p.textContent=failures.join(' | ');d.append(summary,p);s.after(d);}
 }finally{popup.dispose();aiBusy=false;locked.forEach((el,i)=>{if(el.isConnected)el.disabled=wasDisabled[i];});}
}

async function startLeadReview(){const x=c();if(!x)return;if(!await close())return;const next=()=>{guidedCampaign={campaignId:x.id,stage:'research'};go('research');nextLeadReview();};if(x.contacts.length&&!x.checked.r1){x.checked.r1=true;await confirmedChange(next);}else next();}

function leadRecommendation(p,report){if(M.leadType(p)==='submission'){const decision=M.researchDecision(p,c());show('Your recommended lead decision','<p class="ms-eyebrow">FIND YOUR AUDIENCE · REVIEW</p><h3>'+e(p.name)+'</h3><p><strong>'+e(decision.label)+'</strong></p><p>'+e(decision.reason)+'</p><p>This is an alternative to contacting a creator directly. We will keep the page for the promotion stage, not begin another search.</p>'+(safeUrl(p.url)?'<p><a href="'+e(safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">Check submission page ↗</a></p>':''),btn('Save submission page & continue','lead-submission:'+p.id,'primary')+btn('Leave for later','lead-defer:'+p.id)+btn('Pause review','close'),{leadQueue:true,leadId:p.id,leadReport:report,lesson:false});return;}const sourceType=M.leadType(p),isResource=['directory','historical'].includes(sourceType),needsSearch=isResource||report.recommendation==='deferred'||report.recommendation==='background';if(isResource)report={...report,recommendation:'background',reason:M.localLeadReview(p,c()).reason};const labels={potential:'Keep as a potential contact',background:'Keep as background research',rejected:'Not suitable',deferred:'Review later'};const actions={potential:'lead-potential:',background:'lead-background:',rejected:'lead-reject:',deferred:'lead-defer:'};const x=c(),n=M.reviewCounts(x);show('Your recommended lead decision',`<p class="ms-eyebrow">${n.pending} LEADS REMAINING · ${e(report.mode)}</p><h3>${e(report.name)}</h3><p><strong>Suggested platform / source type:</strong> ${e(report.platform)}</p><div class="ms-rank-reason"><strong>${e(labels[report.recommendation])}</strong><p>${e(report.reason)}</p></div><p><strong>What this means:</strong> ${needsSearch?'This is not yet a person or organisation you can confidently approach. I can look for more useful public profiles for you.':'Keep this person or organisation in your campaign plan while we check whether approaching them is appropriate.'}</p>${needsSearch?'<p><strong>Next step:</strong> Search for named contacts or official music-submission pages. You do not need to write the search yourself.</p>':''}${report.mode?.startsWith('Local')?'<p class="ms-note">AI did not provide a usable assessment. This is a built-in suggestion, not an AI finding.</p>':''}${report.failures?.length?'<details><summary>Why the AI review was unavailable</summary><p>'+e(report.failures.join(' | '))+'</p></details>':''}<details><summary>See the five evidence checks and sources</summary>${report.findings.map(z=>`<div class="ms-ai-finding"><strong>${e(M.fitCriteria.find(k=>k.id===z.key)?.label)} — ${e(z.value)}</strong><p>${e(z.reason)}</p>${z.quote?'<small>Source '+z.source+': “'+e(z.quote)+'”</small>':''}</div>`).join('')}<h3>Public sources</h3>${report.sources.map(s=>safeUrl(s.url)?'<p><a target="_blank" rel="noopener noreferrer" href="'+e(safeUrl(s.url))+'">'+s.id+'. '+e(s.title)+' ↗</a></p>':'').join('')}</details><p class="ms-note">Potential contacts are not approved for outreach. Check the original profile and appropriate contact permission before any message.</p>`,(needsSearch&&cfg.providers?.tavily?.ready&&M.refinementAvailable(x)?btn('Find better contacts for me','lead-find:'+p.id,'primary'):'')+btn('Accept recommendation',actions[report.recommendation]+p.id,needsSearch&&cfg.providers?.tavily?.ready&&M.refinementAvailable(x)?'':'primary')+(!isResource?btn('Verify contact for shortlist','lead-manual:'+p.id):'')+(report.mode?.startsWith('Local')&&writing().length?btn('Try AI review again','lead-retry:'+p.id):'')+btn('Choose a different decision','lead-choices:'+p.id)+btn('Pause review','close'),{leadQueue:true,leadId:p.id,leadReport:report});}

async function findBetterLead(p){
 if(!p||searchBusy||aiBusy||!c()||!M.refinementAvailable(c()))return;
 const x=c(),query=M.recoveryPlan(x,M.leadNextSearch(p,x),searchHistory(x)).query,queue=M.aiOrder(writing());
 if(!await studioConfirm('Keep this source for later and try one different search? This is the final guided follow-up in this campaign. One web search and up to '+queue.length+' writing-provider attempts may use your provider allowances. No messages are sent.'))return;
 p.reviewDecision=M.researchDecision(p,x).decision==='background'?'background':'deferred';x.researchRefinements=(Number(x.researchRefinements)||0)+1;save();show('Finding better contacts for you','<p id="ms-better-status" class="ms-ai-progress" role="status">Searching for named creators and official submission pages…</p><p>I will rank the results and distinguish research resources from potential contacts.</p>',btn('Cancel','lead-return:'+p.id),{leadQueue:true,leadId:p.id});const ref=modal;searchBusy=true;
 try{
  rememberSearch(x,query);const r=await request('dtrms_research',{query,scope:'all'});if(modal!==ref||c()?.id!==x.id)return;
  const all=M.rankResearch(M.researchCards(r.results,x.contacts),x),cards=all.filter(z=>!z.alreadySaved);
  const useful=cards.filter(z=>M.leadRisk(z).cap>39&&z.score>=40);
  showResearchResults([],query,cards,null,useful.length?'New leads to investigate. Choose only the useful ones.':'No clear new contact found in this follow-up. Review the saved findings and move on rather than repeating the search.',p.id,{total:all.length,saved:all.length-cards.length});
  if(modal?.researchPicker&&cards.length&&queue.length)await rankResearchAI(true);
 }catch(ex){if(modal===ref)recoveryScreen(query,p.id,{error:ex.message});}
 finally{searchBusy=false;}
}

function leadChoices(p){if(!p)return;show('Choose how to use this lead',`<p>${e(p.name)}</p><p>Use potential for a promising unverified contact, background for useful research, or defer if unsure.</p>`,btn('Keep as potential contact','lead-potential:'+p.id,'primary')+btn('Keep as background research','lead-background:'+p.id)+btn('Not suitable','lead-reject:'+p.id)+btn('Review later','lead-defer:'+p.id)+btn('Verify contact for shortlist','lead-manual:'+p.id)+btn('Pause review','close'),{leadQueue:true,leadId:p.id,leadReport:p.leadAssessment});}
function writingModelLabel(provider,model=''){const value=String(model||cfg.providers?.[provider]?.model||'');return (providerLabels[provider]||'AI')+(/^[A-Za-z0-9@._/-]{1,120}$/.test(value)?' · '+value:'');}
async function guidedAI(ctx,ref,validate,status,failures=[],signal=null){const queue=M.aiOrder(writing());for(const provider of queue){if(modal!==ref||signal?.aborted)return null;if(status)status.textContent=(failures.length?'Switching to ':'')+writingModelLabel(provider)+'…';try{const r=await request('dtrms_ai',{context:JSON.stringify({...ctx,provider})});if(modal!==ref||signal?.aborted)return null;const val=validate(r.text);if(val)return {value:val,provider:providerLabels[provider],model:writingModelLabel(provider,r.model),switched:failures.length>0};failures.push(providerLabels[provider]+': response did not meet the requirements for this task');}catch(ex){failures.push(providerLabels[provider]+': '+ex.message);if(ex.tryNext!==true)break;}}return null;}
async function assessLeadAI(p,force=false){if(!p||aiBusy)return;const x=c();if(!x)return;if(!p.sourceLead&&!p.leadTitle){contactForm(p,true);return;}if(!force&&p.leadAssessment){leadRecommendation(p,p.leadAssessment);return;}const useSearch=!!cfg.providers?.tavily?.ready,queue=M.aiOrder(writing());if(!queue.length&&!useSearch){leadRecommendation(p,M.localLeadReview(p,x));return;}if(!await studioConfirm('Let the assistant investigate this public search lead? '+(useSearch?'One targeted web search may use your search allowance. ':'')+'Campaign details and public search titles/excerpts may be sent to up to '+queue.length+' enabled writing services. No private contact notes, credentials or correspondence are sent. Charges may apply.'))return;
 show('Investigating this lead','<p id="ms-lead-working" class="ms-ai-progress" role="status">Preparing evidence…</p><p>We will keep unknown information marked as unknown.</p>',btn('Pause review','close'),{leadQueue:true,leadId:p.id});const ref=modal,s=root.querySelector('#ms-lead-working');aiBusy=true;
 try{let rows=[];if(useSearch){try{let host='';try{host=new URL(p.url).hostname;}catch{}s.textContent='Step 1 of 2: Looking for public information about this lead, so you do not have to investigate from scratch…';const result=await request('dtrms_research',{query:(String(p.leadTitle||p.name).slice(0,150)+' '+host+' official profile recent activity').slice(0,300),scope:'all'});rows=result.results||[];}catch{if(s.isConnected)s.textContent='Additional research unavailable; using existing excerpt.';}}if(modal!==ref||c()?.id!==x.id)return;const sources=M.leadSources(p,rows),local=M.localLeadReview(p,x,sources);const ctx={...M.context(x,brand(),'assess_lead'),sources:sources.map(({id,title,excerpt})=>({id,title,excerpt}))};s.textContent='Step 2 of 2: Assessing the evidence and preparing a recommended action…';const failures=[];const r=await guidedAI(ctx,ref,text=>M.parseLeadReview(text,sources,p),s,failures);if(modal!==ref)return;const report=r?{...r.value,mode:r.provider+' · provisional assessment',sourceType:M.leadType(p),nextSearch:M.leadNextSearch(p,x)}:{...local,failures};if(['directory','historical'].includes(report.sourceType)){report.recommendation='background';report.reason=local.reason;}p.leadAssessment=report;save();leadRecommendation(p,report);}finally{aiBusy=false;}
}
function smartWriteButton(action,label='Improve this draft with AI'){return writing().length?btn(label,'smart-write:'+action,'quiet')+'<p class="ms-ai-progress" data-smart-status role="status"></p>':'';}
async function smartWrite(action){if(aiBusy)return;const x=c(),f=root.querySelector('#ms-draft-form,#ms-rel-draft-form,#ms-rel-deal-form,#ms-results-form');if(!x||!f)return;const ref=modal,originalView=view,target=f.elements[action==='results'?'improve':action==='proposal'?'terms':'text'];if(!target)return;const p=action==='message'?contactById(modal?.relationshipId):null;if(action==='message'&&!M.canOutreach(p))return;const publicLead=p?.leadTitle&&p?.sourceLead===false;const ctx=action==='results'?{...M.context(x,brand(),'analyse_results'),metrics:Object.fromEntries(['spend','views','clicks','conversions','conversionKind','target','viewKind','clickKind','targetMetric','from','to'].map(k=>[k,f.elements[k]?.value||'']))}:{...M.context(x,brand(),'write_draft'),draftKind:action==='proposal'?'Proposed collaboration terms (not agreed)':action==='message'?f.elements.kind.value:modal?.kind||'Promotional draft',...(publicLead?{publicName:p.leadTitle,publicExcerpt:p.leadExcerpt||''}:{})};if(!await studioConfirm('Prepare a suggestion using campaign details'+(action==='results'?' and the entered reporting figures':publicLead?' and the original public search excerpt':'')+'? Up to three enabled AI services may be tried. Existing wording will only be replaced if you accept the suggestion. Charges may apply.'))return;if(modal!==ref||view!==originalView||!target.isConnected||aiBusy)return;const s=f.querySelector('[data-smart-status]');aiBusy=true;const before=target.value,failures=[],popup=aiProgressPopup('AI is preparing your suggestion','Preparing wording…',null,true);let showFailure=false;const active=()=>modal===ref&&view===originalView&&target.isConnected&&target.value===before;try{const r=await guidedAI(ctx,ref,text=>M.usableAdvice(text)?text.trim().slice(0,action==='proposal'?2000:action==='results'?3000:action==='message'?6000:16000):null,popup.status,failures);if(!active())return;if(!r){if(s)showWritingFailure(s,failures);showFailure=true;popup.finish(false,'AI suggestion unavailable','Your existing wording is safe. You can continue manually.');return;}if(!await popup.choose('Your AI suggestion is ready',r.model,r.value)||!active())return;assignAnswer(target,r.value);if(f.elements.approved)f.elements.approved.checked=false;if(f.id==='ms-rel-draft-form')updateMessageGuide(f);f.dataset.edited='1';if(s){s.textContent='Draft prepared by '+r.provider+'. Check the wording and any placeholders before saving.';s.parentElement.querySelector('[data-writing-details]')?.remove();clearRecovery(s,'ai');}}finally{if(!showFailure)popup.dispose();aiBusy=false;}}


let individualResearch=false;
function batchReview(){
 const x=c();if(!x)return;const rows=M.researchSuggestions(x),n=M.reviewCounts(x);if(!rows.length){reviewSummary();return;}
 const labels={potential:'Possible contacts',submission:'Submission pages',background:'Reference only',deferred:'For later',rejected:'Not pursuing'};
 show('Review your saved opportunities',`<p class="ms-eyebrow">FIND YOUR AUDIENCE · STEP 3 OF 3 · ${n.total-n.pending} OF ${n.total} DECIDED</p><h3>My suggested decisions</h3><p>Keep the suggested decisions or change them here. A possible contact still needs verification before outreach.</p><div class="ms-audience-decisions" data-batch-counts role="status"></div><div class="ms-batch-results">${rows.map(r=>{const p=contactById(r.id);return '<section class="ms-batch-item"><span class="ms-batch-suggestion">Studio suggests: '+e(r.label)+'</span><h4>'+e(p.name)+'</h4><p>'+e(r.reason)+'</p><label class="ms-field"><span>Your decision</span><select data-batch-decision="'+e(r.id)+'" aria-label="Decision for '+e(p.name)+'">'+r.options.map(o=>'<option value="'+e(o.value)+'" '+(o.value===r.decision?'selected':'')+'>'+e(o.label)+'</option>').join('')+'</select></label>'+(safeUrl(p.url)?'<p><a href="'+e(safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">Open source ↗</a></p>':'')+'<details><summary>Evidence and previous assessment</summary><p>'+e(p.leadReviewMode||'Built-in evidence guide')+'</p><p>'+e(p.leadReason||p.leadExcerpt||'No further evidence available.')+'</p></details></section>';}).join('')}</div><p class="ms-muted">${n.pending>rows.length?(n.pending-rows.length)+' more leads remain after this group.':''} Nothing is sent or shortlisted automatically.</p><details><summary>More options</summary>${btn('Review individually','research-individual')}${btn('Finish with current findings','research-finish-current')}</details>`,btn('Save decisions & continue','research-batch-accept','primary')+btn('Pause review','close'),{leadQueue:true,batchRows:rows,lesson:false,simpleGuide:true});
 const ref=modal,update=()=>{if(modal!==ref)return;const counts={};let changed=false;for(const el of root.querySelectorAll('[data-batch-decision]')){counts[el.value]=(counts[el.value]||0)+1;const row=rows.find(r=>r.id===el.dataset.batchDecision);if(row&&row.decision!==el.value)changed=true;}const host=root.querySelector('[data-batch-counts]');if(host)host.innerHTML=Object.keys(labels).filter(k=>counts[k]).map(k=>'<span><strong>'+counts[k]+'</strong> '+e(labels[k])+'</span>').join('');const body=root.querySelector('.ms-dialog-body');if(body)body.dataset.batchChanged=changed?'yes':'no';};
 for(const el of root.querySelectorAll('[data-batch-decision]'))el.addEventListener('change',update);update();
}
async function acceptResearchBatch(){
 const x=c(),rows=modal?.batchRows;if(!x||!rows)return;
 const selected=new Map([...root.querySelectorAll('[data-batch-decision]')].map(el=>[el.dataset.batchDecision,el.value])),pending=new Set(M.researchQueue(x).map(p=>p.id)),changes=[];
 for(const r of rows){const p=contactById(r.id);if(!p||!pending.has(r.id))continue;const decision=selected.get(r.id)||r.decision;if(!M.researchDecisionOptions(p,x).some(o=>o.value===decision))return;changes.push({p,decision});}
 if(!changes.length)return;
 for(const {p,decision} of changes){p.reviewDecision=decision;p.shortlisted=false;for(const d of x.drafts)if(d.contactId===p.id)d.approved=false;}
 delete x.checked.r2;delete x.done.research;close(true);await confirmedChange(()=>batchReview());
}

async function finishCurrentResearch(){const x=c();if(!x||!await studioConfirm('Finish this research round with the findings you have? All remaining undecided leads will be saved for later, not approved for contact.'))return;for(const p of M.researchQueue(x))p.reviewDecision='deferred';close(true);change();reviewSummary();}
function submissionPanel(x){const rows=x.contacts.filter(p=>p.reviewDecision==='submission');return rows.length?panel('Music submission pages ('+rows.length+')','<p>Check eligibility, fees, rights and terms before submitting yourself. Placement is not guaranteed.</p>'+rows.map(p=>'<div class="ms-campaign-row"><div><strong>'+e(p.name)+'</strong><small>Submission not yet verified or made</small></div>'+(safeUrl(p.url)?'<a href="'+e(safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">Check submission page ↗</a>':'')+'</div>').join('')):'';}

function nextLeadReview(){const x=c();if(!x)return;const q=M.researchQueue(x),n=M.reviewCounts(x);if(!q.length){reviewSummary();return;}if(!individualResearch){batchReview();return;}const p=q[0];if(p.leadAssessment){leadRecommendation(p,p.leadAssessment);return;}show('Review your saved leads',`<p class="ms-eyebrow">${n.total-n.pending} OF ${n.total} LEADS WITH DECISIONS · ${n.pending} REMAINING</p><h3>${e(p.name)}</h3>${p.leadReason?'<div class="ms-rank-reason"><strong>'+e(p.leadReviewMode||'Search recommendation')+(Number.isFinite(p.leadPriority)?' · '+p.leadPriority+'/100':'')+'</strong><p>'+e(p.leadReason)+'</p></div>':''}<p>${e(p.leadExcerpt||'Open the original source to see what it contains.')}</p><p>Investigate with AI or review the source yourself.</p>${safeUrl(p.url)?'<p><a class="ms-lead-source" target="_blank" rel="noopener noreferrer" href="'+e(safeUrl(p.url))+'">Open original source ↗</a></p>':''}`,btn('Let AI investigate and recommend','lead-assess:'+p.id,'primary')+btn('Choose manually','lead-choices:'+p.id)+btn('Pause review','close'),{leadQueue:true,leadId:p.id});}
async function leadDecision(id,decision){const x=c(),p=x?.contacts.find(z=>z.id===id);if(!p||!['submission','potential','background','rejected','deferred','reviewed'].includes(decision))return;const report=modal?.leadReport;if(p.shortlisted&&!await studioConfirm('Remove this contact from your shortlist?'))return;if(!await close())return;if(report)p.leadAssessment=report;p.reviewDecision=decision;p.shortlisted=false;for(const draft of x.drafts)if(draft.contactId===p.id)draft.approved=false;delete x.checked['follow-'+p.id];delete x.checked.r2;delete x.done.research;change();nextLeadReview();}
function reviewSummary(){const x=c(),n=M.reviewCounts(x);if(n.pending){nextLeadReview();return;}const verify=front&&!n.shortlisted?M.nextPotentialContact(x.contacts):null,ready=n.shortlisted||n.potential||n.submission,more=!ready&&M.refinementAvailable(x)&&cfg.providers?.tavily?.ready;show('Research review summary',`<p class="ms-eyebrow">FIND YOUR AUDIENCE · REVIEW COMPLETE</p><h3>${ready?'We have useful opportunities to work with':'We have finished reviewing the available sources'}</h3><p>${n.shortlisted} verified contacts · ${n.potential} possible contacts · ${n.submission} possible submission pages.</p><p>${ready?'Next we can prepare the promotional material you will need. No message or submission has been made.':more?'I recommend one different search before we move on. You do not need to keep searching indefinitely.':'I recommend moving on to promotional content for your own channels. You can revisit research later.'}</p>${verify?'<div class="ms-context-guide"><strong>Recommended next contact</strong><p>'+e(verify.name)+' · Check the original source before shortlisting.</p>'+btn('Verify this contact','lead-verify-potential:'+verify.id,'primary')+'</div>':''}<details><summary>All research decisions</summary><p>${n.total} saved · ${n.background} background · ${n.deferred} deferred · ${n.rejected} not suitable.</p>${x.contacts.filter(p=>p.reviewDecision==='submission').map(p=>'<p>'+e(p.name)+'</p>').join('')}</details>`,(more?btn('Try a better targeted search','research-summary-refine','primary')+btn('Finish research & prepare promotion','lead-finish'):btn('Finish research & prepare promotion','lead-finish',verify?'quiet':'primary'))+btn('Pause review','close'),{leadQueue:true,lesson:false});}
async function finishLeadReview(){const x=c();if(!x||M.researchQueue(x).length)return;if(!await studioConfirm('Finish this research round? Deferred and background leads will remain saved but are not shortlisted.'))return;x.checked.r1=true;x.checked.r2=true;finishStage('research');}
function leadReviewSaved(p){if(!p)return;const a=M.assess(p);if(a.candidate&&!p.shortlisted){show('This looks like a strong match','<p>Your source checks suggest a strong potential fit. Shortlist this contact or keep them for later. Nothing is sent automatically.</p>',btn('Add to shortlist','shortlist:'+p.id,'primary')+btn('Review later','lead-defer:'+p.id),{leadQueue:true,leadId:p.id});return;}if(!a.reviewed&&!a.blocked){show('More checks needed','<p>Some checks or evidence are missing. Finish the assessment, or defer this lead until you have more information.</p>',btn('Continue assessment','lead-manual:'+p.id,'primary')+btn('Review later','lead-defer:'+p.id),{leadQueue:true,leadId:p.id});return;}p.reviewDecision=a.blocked?'rejected':'reviewed';change();nextLeadReview();}

async function keepResearchLeads(){
 const x=c();if(!x||!modal?.researchPicker)return;
 const checked=[...root.querySelectorAll('[data-research-select]:checked')].map(el=>modal.results[Number(el.dataset.researchSelect)]).filter(Boolean);
 const known=new Set(x.contacts.map(p=>M.profileKey(p.url)).filter(Boolean)),newLeads=[];
 for(const z of checked){const key=M.profileKey(z.url);if(!key||known.has(key)||M.restrictedContactSource(state.campaigns,z.url))continue;known.add(key);const prior=M.contactDirectory(state.campaigns,x).find(r=>r.key===key),reused=M.reuseContact(prior);newLeads.push(reused?{...M.researchLead(z),name:reused.name,notes:reused.notes}:M.researchLead(z));}
 if(!newLeads.length)return;
 if(x.contacts.length+newLeads.length>200){studioAlert('Contact limit reached. Select fewer leads.');return;}
 x.contacts.push(...newLeads);individualResearch=false;x.checked.r1=true;delete x.checked.r2;delete x.done.research;close(true);await confirmedChange(()=>{guidedCampaign={campaignId:x.id,stage:'research'};go('research');nextLeadReview();});
}
async function searchWeb(f,d){if(searchBusy)return;const ref=modal,x=c(),s=f.querySelector('#ms-search-status'),b=f.querySelector('button[type="submit"]');const scopes={'All public web':'all','TikTok':'tiktok','Instagram':'instagram','YouTube':'youtube'}; rememberSearch(x,d.query);searchBusy=true;b.disabled=true;s.textContent='Searching public sources · Tavily…';try{const r=await request('dtrms_research',{query:d.query,scope:scopes[d.scope]||'all'});if(modal!==ref||c()?.id!==x.id)return;s.textContent='Organising results…';showResearchResults(r.results,d.query);if(modal?.researchPicker&&writing().length)await rankResearchAI(true);}catch(ex){if(modal===ref)recoveryScreen(d.query,'',{error:ex.message});}finally{searchBusy=false;}}
function opportunityPage(x){return panel('Discover opportunities',`<p>Choose a topic. Check source dates, relevance and rights.</p><div class="ms-grid">${M.opportunityKindsFor(x).map((k,i)=>tile(k.title,k.description,['✎','◎','↗','✦'][i],'opp-search:'+k.id,['blue','purple','teal','orange'][i])).join('')}</div>`,'ms-guide')+panel('Your saved opportunities ('+x.opportunities.length+')',`<p>Turn useful findings into tasks.</p>${btn('Add an opportunity manually','opp-new','primary')}${x.opportunities.length?x.opportunities.map(o=>`<div class="ms-campaign-row ms-opportunity-row"><div><strong>${e(o.title)}</strong><small>${e(M.opportunityKindsFor(x).find(k=>k.id===o.kind)?.title||'Opportunity')} · Reviewed ${e(date(o.reviewedOn))} · ${o.sourceDate?'Source date '+e(date(o.sourceDate)):'Source date unknown'}</small><p>${e(o.evidence)}</p>${safeUrl(o.url)?`<a href="${e(safeUrl(o.url))}" target="_blank" rel="noopener noreferrer">Open original source ↗</a>`:''}${o.action?`<p><strong>${x.checked['opp-'+o.id]?'✓ Completed':'Planned action'}:</strong> ${e(o.action)} · ${e(date(o.due))}</p>`:''}</div><div class="ms-contact-actions">${btn(o.action?'Edit action':'Turn into a task','opp-task:'+o.id,'primary')}${btn('Edit finding','opp-edit:'+o.id)}${btn('Remove','opp-remove:'+o.id,'danger')}</div></div>`).join(''):'<p class="ms-muted">No findings saved yet. Choose a research tile to get started.</p>'}`)+tasks(x,'content');}
function opportunitySearch(kind){const x=c(),k=M.opportunityKindsFor(x).find(z=>z.id===kind);if(!x||!k)return;const q=M.opportunityQuery(x,kind);show(k.title,`<p>${e(k.description)} Check the publication date yourself: a search match does not establish that something is currently trending.</p><form id="ms-opp-search-form">${field('Search phrase','query',q,'text','required minlength="3" maxlength="300"')}${select('Where to search','scope',['All public web','TikTok','Instagram','YouTube'],'All public web')}<p>Use the free browser search or, if configured, retrieve public results directly using one basic Tavily request.</p><p><a href="https://www.google.com/search?q=${e(encodeURIComponent(q))}" target="_blank" rel="noopener noreferrer" id="ms-opp-link">Open free web search ↗</a></p><p id="ms-search-status" role="status"></p>${cfg.providers?.tavily?.ready?submit('Find opportunities'):'<p class="ms-muted">Live search unavailable. You can add your finding manually after reviewing a source.</p>'}</form>`,btn('Add a finding manually','opp-new:'+kind),{oppKind:kind});}
function opportunityForm(o,kind){const k=kind||o?.kind||'formats';show(o?.id?'Edit opportunity':'Save a useful opportunity',`<p>Open the original source and explain why it could help your campaign. Don't claim a trend without supporting evidence.</p><form id="ms-opp-form">${field('Short title','title',o?.title,'text','required maxlength="200"')}${field('Original source URL','url',o?.url,'url','required maxlength="1000"')}${safeUrl(o?.url)?`<p><a href="${e(safeUrl(o.url))}" target="_blank" rel="noopener noreferrer">Review source ↗</a></p>`:''}${select('Opportunity type','kindTitle',M.opportunityKindsFor(c()).map(z=>z.title),M.opportunityKindsFor(c()).find(z=>z.id===k)?.title)}${field('Source publication date (if known)','sourceDate',o?.sourceDate,'date','max="'+M.today()+'"')}${area('Why is this relevant? What did you check?','evidence',o?.evidence,'required maxlength="2000" placeholder="e.g. Recent posts show that this format fits our audience; checked music rights."')}${field('Date you reviewed it','reviewedOn',o?.reviewedOn||M.today(),'date','required max="'+M.today()+'"')}<label class="ms-task"><input type="checkbox" name="verified" required ${o?.id?'checked':''}> I have opened the original source and checked its relevance.</label>${submit('Save opportunity')}</form>`,'',{oppId:o?.id});}
function opportunityTask(o){if(!o)return;show('Turn this into a marketing task',`<p>Choose one practical action. It will appear in your promotion checklist and campaign calendar. Nothing will be published automatically.</p><form id="ms-opp-task-form">${choiceField('What will you do?','action',o.action||M.opportunityAction(o.kind,c()),'required maxlength="400"','textarea')}${field('When will you do it?','due',o.due||M.today(),'date','required')}${submit('Save task')}</form>`,o.action?btn('Remove task only','opp-task-remove:'+o.id,'danger'):'',{oppId:o.id});}
async function opportunityWeb(f,d){if(searchBusy)return;const ref=modal,x=c(),kind=ref.oppKind,s=f.querySelector('#ms-search-status'),b=f.querySelector('button[type="submit"]'),scopes={'All public web':'all','TikTok':'tiktok','Instagram':'instagram','YouTube':'youtube'};if(!await studioConfirm('Send this search phrase to Tavily?'))return;searchBusy=true;b.disabled=true;s.textContent='Looking for public sources…';try{const r=await request('dtrms_research',{query:d.query,scope:scopes[d.scope]||'all'});if(modal!==ref||c()?.id!==x.id)return;const results=Array.isArray(r.results)?r.results.filter(z=>safeUrl(z.url)):[];show('Review opportunity leads',`<p>These are public web matches, not verified trends or recommendations. Open the source and check the publication date and relevance.</p>${results.length?results.map((z,i)=>`<section class="ms-panel"><strong>${e(z.title)}</strong><p>${e(z.snippet)}</p><small>Retrieved ${e(date(z.date))} · Publication date not established</small><p><a href="${e(safeUrl(z.url))}" target="_blank" rel="noopener noreferrer">Open source ↗</a></p>${btn('Review and save opportunity','opp-result:'+i)}</section>`).join(''):'<p>No matches. Try changing your search or add a source manually.</p>'}`,btn('Search again','opp-search:'+kind,'primary')+btn('Close','close'),{oppKind:kind,results});}catch(ex){if(modal===ref){s.textContent=ex.message;b.disabled=false;}}finally{searchBusy=false;}}
function researchNextGuide(x){
 const n=M.reviewCounts(x),a=M.researchWorkspaceAction(x,state.campaigns),directory=M.contactDirectory(state.campaigns,x),available=directory.filter(r=>!r.existing&&!r.restricted).length;
 const actions={review:['Review saved leads','research-resume'],verify:['Verify this contact','lead-verify-potential:'+a.id],complete:['Create posts','flow-campaign:'+x.id],summary:['Continue with my research','research-resume'],reuse:['Find existing contacts','contact-directory'],search:['Find suitable contacts','live-search']},[label,action]=actions[a.kind];
 return panel('Find your audience',`<div class="ms-flow-context"><strong>${e(x.audience||'Audience not set')}</strong><small>${e(x.genre||x.type)} · ${e(x.goal||'Promote this campaign')}</small>${btn('Change audience','research-audience','text-link')}</div><div class="ms-audience-progress"><span><strong>${n.pending}</strong> to review</span><span><strong>${n.potential+n.submission}</strong> possible routes</span><span><strong>${n.shortlisted}</strong> shortlisted</span></div><div class="ms-research-next"><span class="ms-eyebrow">YOUR NEXT ACTION</span><h3>${e(a.title)}</h3><p>${e(a.detail)}</p>${btn(label,action,'primary')}</div><div class="ms-research-shortcuts">${a.kind!=='search'?btn('Find new contacts','live-search','quiet'):''}${directory.length&&a.kind!=='reuse'?btn('Existing contacts ('+available+')','contact-directory','quiet'):''}${a.kind==='verify'?btn('Review research summary','research-resume','quiet'):''}${btn('＋ Add a contact','contact:new','quiet')}</div><details><summary>Other ways to promote</summary>${btn('Continue without creator contacts','recovery-content','quiet')}</details>`,'ms-guide ms-audience-guide');
}
function research(x){
 const tools=liveResearch(x)+panel('Discover opportunities',`<p>Explore trends and collaborations.</p>${btn('Discover opportunities','step:opportunities','quiet')}`)+assistantCard('research')+panel('Find real creators and trends',`<p>Check original profiles.</p>${btn('Open guided free searches','guided-free-search')}<div class="ms-links">${M.searches(x).map(s=>`<a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.name)} ↗</a>`).join('')}</div>`);
 if(front)return researchNextGuide(x)+(x.contacts.length?contacts(x,true):'')+campaignTools('Additional research tools',panel('Discover opportunities',btn('Discover opportunities','step:opportunities','quiet'))+assistantCard('research')+panel('Free browser searches',btn('Open guided free searches','guided-free-search','quiet')))+campaignTools('Research checklist',btn('Guide me through this stage','guide:research','quiet')+tasks(x,'research')+stepEnd(x,'research'));
 return (x.contacts.length?contacts(x)+`<details class="ms-research-tools" data-tool-group="research-more"><summary>More research tools</summary>${tools}</details>`:tools+contacts(x))+tasks(x,'research')+stepEnd(x,'research');
}
function researchAudienceForm(){
 const x=c();if(!x)return;
 show('Change campaign audience',`<div class="ms-flow-context"><strong>${e(x.name)}</strong><small>${e(x.genre||x.type)}</small></div><p>Choose the people you want to reach. Your previous research stays saved; check that existing contacts still fit the new audience before using them.</p><form id="ms-research-audience"><div class="ms-research-route"><span class="ms-eyebrow">SUGGESTED AUDIENCES</span><p>Tap a suggestion to add it to your selection. Nothing changes until you save.</p><div class="ms-audience-suggestions">${M.audienceProfiles(x).map((p,i)=>btn(p.name,'audience-add-suggestion:'+i,'quiet')).join('')}</div></div>${multiField('Who is it for?','audience',x.audience)}${submit('Save audience')}</form>`,btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true});
}

async function fillLeadEvidence(){const f=root.querySelector('#ms-contact-form'),p=contactById(modal?.contactId),r=p?.leadAssessment;if(!f||!r)return;if(!await studioConfirm('Use the evidence suggestions only where you have personally checked the original sources? Uncertain checks stay Not checked. You must still confirm the identity, date and contact preference.'))return;for(const k of M.fitCriteria){const z=r.findings.find(z=>z.key===k.id);if(z&&z.value!=='Unknown'&&f.elements['fit_'+k.id].value==='Not checked')f.elements['fit_'+k.id].value=z.value;}const quotes=r.findings.filter(z=>z.quote).map(z=>z.key+': “'+z.quote+'” — '+(r.sources.find(s=>s.id===z.source)?.url||'source '+z.source));if(quotes.length&&!f.elements.evidence.value.trim())f.elements.evidence.value=quotes.join('\n').slice(0,3000);f.dataset.edited='1';previewFit(f);}
function contactForm(p,inQueue=false){const x=c(),r=M.assess(p||{});show(p?.id?'Review creator suitability':'Add a creator or contact',`${p?.sourceLead?'<p class="ms-note">Unverified lead. Check the source and confirm the creator’s name.</p>':''}<p>Check the source before shortlisting. Choose Not checked if unsure.</p><details><summary>Choosing the platform</summary><p>${M.isBusinessCampaign(x)?'Choose the real local listing, customer-facing website or social platform. A directory is not necessarily a contact.':'Use Radio for a station, Playlist for a curator, or the actual social platform. A directory is not necessarily a contact.'}</p></details>${p?.leadAssessment?'<details class="ms-rank-reason"><summary>Assistant recommendation</summary><p>'+e(p.leadAssessment.reason)+'</p></details>':''}<form id="ms-contact-form"><div class="ms-contact-verification ms-context-guide" aria-label="Contact verification guidance" role="status"><span class="ms-eyebrow">YOUR NEXT CHECK</span><strong data-contact-guide-title></strong><p data-contact-guide-detail></p><div class="ms-contact-check-progress" data-contact-progress aria-label="Suitability checks"></div>${btn('Show me the next check','contact-next-check','quiet')}</div>${field('Creator / organisation name','name',p?.name,'text','required maxlength="150"')}${choiceField('Platform','platform',p?.platform&&p.platform!=='Other'?p.platform:p?.url?M.leadPlatform(p):'','required maxlength="100"')}${field('Public profile or source URL','url',p?.url,'url','required maxlength="1000"')}${safeUrl(p?.url)?`<p><a href="${e(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">Open original source ↗</a></p>`:''}<section class="ms-fit-panel"><h3>Is this person a good match?</h3><p>Campaign: ${e(x.genre)} · Audience: ${e(x.audience)}</p>${p?.leadAssessment?btn('Use evidence suggestions after checking sources','lead-fill-evidence','primary'):''}${M.fitCriteria.map(k=>select(k.label,'fit_'+k.id,M.fitOptions,p?.fit?.[k.id]||'Not checked')).join('')}<p id="ms-fit-preview" role="status" class="ms-note">${e(r.label)} · ${r.checked}/5 checks completed</p></section>${area('Why are they a good fit? Record evidence and date checked','evidence',p?.evidence,'required maxlength="3000"')}${field('Date you reviewed the source (optional until assessed)','reviewedOn',p?.reviewedOn,'date','max="'+M.today()+'"')}${select('Contact preference','permission',['Not checked','Public business contact available','Invited contact','Do not contact'],p?.permission||'Not checked')}<details><summary>Additional relationship details (optional)</summary>${select('Relationship stage','stage',M.stages,p?.stage)}${field('Follow-up date (optional)','followup',p?.followup,'date')}${area('Notes (optional)','notes',p?.notes,'maxlength="3000"')}</details><div class="ms-form-actions">${p?.id?btn('Remove contact','remove-contact:'+p.id,'danger'):''}${submit('Save contact')}</div></form>`,inQueue?btn('Return to guided review','lead-resume'):'',{contactId:p?.id,leadQueue:inQueue});const form=root.querySelector('#ms-contact-form');if(form)previewFit(form);}
function contactData(f){const d=Object.fromEntries(new FormData(f)),fit={};for(const k of M.fitCriteria){fit[k.id]=M.fitOptions.includes(d['fit_'+k.id])?d['fit_'+k.id]:'Not checked';delete d['fit_'+k.id];}return {...d,fit};}
function focusContactCheck(){
 const f=root.querySelector('#ms-contact-form');if(!f)return;const guide=M.contactVerificationGuide(contactData(f));
 const target=guide.field==='save'?f.querySelector('button[type="submit"]'):f.elements[guide.field];
 if(!target)return;for(let p=target.parentElement;p&&p!==f;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 target.scrollIntoView({block:'center',behavior:'auto'});target.focus({preventScroll:true});
}
function previewFit(f){const target=f.querySelector('#ms-fit-preview');if(!target)return;const data=contactData(f),r=M.assess(data),g=M.contactVerificationGuide(data);target.textContent=r.label+' · '+(r.reviewed?r.points+'/100 fit points':r.checked+'/5 checks completed');const title=f.querySelector('[data-contact-guide-title]'),detail=f.querySelector('[data-contact-guide-detail]'),progress=f.querySelector('[data-contact-progress]');if(title)title.textContent=g.title;if(detail)detail.textContent=g.detail;if(progress){progress.innerHTML=M.fitCriteria.map(k=>'<span class="'+(['Yes','No'].includes(data.fit[k.id])?'checked':'')+'" aria-hidden="true"></span>').join('');progress.setAttribute('aria-label',r.checked+' of 5 suitability checks completed');}}
let artSession=null,artBusy=false;
function artworkPage(x){const designs=Array.isArray(x.artworks)?x.artworks:[];return panel('Promotional artwork studio',`<p>Choose a design, add artwork and edit your text.</p>${btn('Create a promotional graphic','art-new','primary')}`,'ms-guide')+panel('Saved design settings ('+designs.length+')',`${designs.map(d=>`<div class="ms-campaign-row"><div><strong>${e(d.design.headline||'Untitled design')}</strong><small>${e(d.design.format)} · ${e(d.design.layout)}</small></div>${btn('Open design','art-open:'+d.id)}${btn('Remove','art-remove:'+d.id,'danger')}</div>`).join('')||'<p>No designs yet.</p>'}`) +campaignTools('Restore editable project',`<p>Open a previously exported Studio design (.json).</p><label class="ms-field"><span>Choose project file</span><input type="file" id="ms-art-import" accept=".json,application/json"></label><p id="ms-art-import-status" role="status"></p>`);}
function artForm(d,id){const A=window.DTRMSArt;if(!A)return;artSession={id:id||'',background:null,logo:null,backgroundData:'',logoData:'',projectSaved:false};const raw=A.clean(d||{...A.defaults(c(),brand()),...(c()?.identity?{theme:savedCreationDefaults().theme}:{})});artDialog(raw);const record=(c()?.artworks||[]).find(z=>z.id===id);if(record)restoreArtImages(artSession,record);else if(!id&&M.validLogoId(c()?.identity?.logoId))restoreArtImages(artSession,{logoId:c().identity.logoId});}
function artDialog(d){const A=window.DTRMSArt;show('Create your promotional graphic',`<p>Choose a format, create artwork and review your design.</p>${M.isBusinessCampaign(c())?'<p class="ms-muted">Use actual photos for your real products, properties, dishes or customer results. Generated backgrounds are illustrative only.</p>':''}<div class="ms-art-grid"><div><form id="ms-art-form">${select('Graphic size','format',[...new Set([...Object.keys(A.formats).filter(v=>!M.isBusinessCampaign(c())||v!=='Release cover'),d.format])],d.format)}${select('Design layout','layout',[...new Set([...(c()?.businessType?M.businessArtworkLayouts(M.campaignBusinessProfile(c())):A.legacyLayouts),d.layout])],d.layout)}${select('Colour theme','theme',Object.keys(A.themes),d.theme)}${field('Brand','brand',d.brand,'text','maxlength="100"')}${field('Main headline','headline',d.headline,'text','required maxlength="120"')}${field('Subtitle','subhead',d.subhead,'text','maxlength="120"')}${field('Date or time','date',d.date,'text','maxlength="30"')}${choiceField('Call to action','cta',d.cta,'maxlength="100"')}<details class="ms-art-advanced"><summary>Text and colour settings</summary>${select('Text alignment','align',['Left','Centre'],d.align)}${field('Accent colour','accent',d.accent,'color')}${field('Dark overlay for readable text','shade',d.shade,'range','min="0" max="90"')}</details><section class="ms-art-create"><h3>Artwork</h3>${choiceField('AI background description (no text)','brief',d.brief,'maxlength="1000"','textarea')}${imageAIControls('Generate AI background','art-ai')}</section><details class="ms-art-uploads"><summary>Upload background or logo</summary><label class="ms-field"><span>Upload background (PNG, JPEG, WebP)</span><input type="file" id="ms-art-bg" accept="image/png,image/jpeg,image/webp"></label>${libraryPicker('background',['Artwork','Scene image'],'Choose a saved background')}${btn('Remove background','art-bg-clear')}<label class="ms-field"><span>Upload logo (transparent PNG recommended)</span><input type="file" id="ms-art-logo" accept="image/png,image/jpeg,image/webp"></label>${libraryPicker('logo',['Logo','Artwork'],'Choose a saved logo')}${btn('Remove logo','art-logo-clear')}</details><p id="ms-art-status" role="status"></p><div class="ms-form-actions">${submit('Save design settings')}</div></form></div><div class="ms-art-preview"><canvas id="ms-art-canvas" aria-label="Promotional artwork preview"></canvas><p id="ms-art-size" class="ms-muted"></p><p>Check text and artwork rights before use.</p>${btn('Download PNG','art-png','primary')}<details class="ms-art-exports"><summary>Export options</summary>${btn('Download editable project','art-project','quiet')}<p class="ms-muted">Studio design backup for editing later.</p></details></div></div>`,'',{art:true});artDraw();}
function artValues(){const f=root.querySelector('#ms-art-form');return f?window.DTRMSArt.clean(Object.fromEntries(new FormData(f))):null;}
function artDraw(){const d=artValues(),canvas=root.querySelector('#ms-art-canvas');if(!d||!canvas||!artSession)return;window.DTRMSArt.draw(canvas,d,artSession.background,artSession.logo);root.querySelector('#ms-art-size').textContent=canvas.width+' × '+canvas.height+' pixels';}
function artStatus(message){const el=root.querySelector('#ms-art-status')||root.querySelector('#ms-art-import-status');if(el)el.textContent=message;}
async function artUpload(input,key){const session=artSession;if(!session||!input.files[0])return;try{const A=window.DTRMSArt,data=await A.readFile(input.files[0]),img=await A.imageFromData(data);if(artSession!==session||!modal?.art)return;session[key]=img;session[key+'Data']=data;session.projectSaved=false;root.querySelector('#ms-art-form').dataset.edited='1';artDraw();artStatus('Image added to your draft.');}catch(ex){artStatus(ex.message);}finally{input.value='';}}
async function artAI(){if(artBusy||!artSession||!modal?.art)return;const session=artSession,d=artValues(),button=root.querySelector('[data-action="art-ai"]');if(session!==artSession||artBusy)return;if(!d.brief.trim()){artStatus('Describe the artwork first.');return;}artBusy=true;if(button)button.disabled=true;artStatus('Creating artwork…');const progress=aiProgressPopup('AI is creating your artwork','Creating artwork…',null,true);try{const r=await generateCreativeImage(creativeRequest(d.brief,button,d.format),progress);const data='data:'+r.mime+';base64,'+r.image,img=await window.DTRMSArt.imageFromData(data);if(session!==artSession||!modal?.art)return;session.background=img;session.backgroundData=data;showImageModel(button,generatedLabel(r));session.projectSaved=false;root.querySelector('#ms-art-form').dataset.edited='1';artDraw();artStatus('Background ready.');progress.finish(true,'Your AI artwork is ready',imageResultText(r),generatedLabel(r),button);}catch(ex){if(session===artSession&&modal?.art){artStatus(ex.message);progress.finish(false,'AI artwork unavailable',ex.message);}else progress.dispose();}finally{if(session!==artSession||!modal?.art)progress.dispose();artBusy=false;if(button?.isConnected)button.disabled=false;}}
async function artImport(input){const file=input.files[0],campaign=c()?.id;if(!file)return;try{if(file.size>17000000)throw Error('Project file is too large.');const v=JSON.parse(await file.text());if(v.schema!=='dtrms-artwork-1'||!v.design||typeof v.design!=='object')throw Error('Not a Studio artwork project.');const A=window.DTRMSArt,bg=v.background?await A.imageFromData(v.background):null,logo=v.logo?await A.imageFromData(v.logo):null;if(c()?.id!==campaign||view!=='artwork'||modal)return;artSession={id:'',background:bg,logo,backgroundData:bg?v.background:'',logoData:logo?v.logo:''};artDialog(A.clean(v.design));root.querySelector('#ms-art-form').dataset.edited='1';}catch(ex){artStatus(ex.message);}finally{input.value='';}}
function artExport(project){const d=artValues(),canvas=root.querySelector('#ms-art-canvas');if(!d||!canvas||!artSession)return;const A=window.DTRMSArt,name=(d.headline.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'promotion').slice(0,70);if(project){A.saveFile(name+'.dtrms.json',new Blob([JSON.stringify({schema:'dtrms-artwork-1',design:d,background:artSession.backgroundData,logo:artSession.logoData})],{type:'application/json'}));artSession.projectSaved=true;artStatus('Editable project downloaded. Keep it to reopen images and settings.');}else{artDraw();canvas.toBlob(blob=>{if(blob){A.saveFile(name+'.png',blob);artStatus('PNG exported. Review before publishing.');}else artStatus('Export failed. Try a smaller format.');},'image/png');}}
function packagePanel(x){const rows=M.promotionalPackage(x),missing=rows.filter(r=>!r.existingId),pending=M.pendingPackage(x);return panel('Your recommended promotional package',rows.length?`<p>I'll prepare coordinated content for your campaign date and goal. Review each draft in its own editor; AI writing and artwork remain optional.</p><p><strong>${pending.length?pending.length+' prepared draft(s) still need review':missing.length+' recommended draft(s) to prepare'}</strong> · ${rows.length-missing.length} already available</p>${pending.length?btn('Continue reviewing my posts','package-next','primary')+btn('Review my promotional package','package-review','quiet'):btn('Review my promotional package','package-review','primary')}`:'<p>Add a valid campaign date to see a suggested promotional package.</p>','ms-guide');}
function packageNext(skip=''){const x=c(),pending=M.pendingPackage(x),d=pending.find(z=>z.id!==skip);if(!d){show(pending.length?'One draft still needs review':'Your prepared posts have been reviewed',pending.length?'<p>The remaining draft is not ready yet. You can return to it when you have the artwork or video.</p>':'<p>Your prepared drafts are ready for the next step. Check the publishing calendar for dates and approval requirements. Nothing has been scheduled automatically.</p>',btn('Back to promotion','close','primary')+btn('Open publishing calendar','nav:publishing'),{lesson:false});return;}instagramForm(d,d.kind,true);modal.packageGuided=true;}
function styleReview(){const ref=modal,x=c(),form=root.querySelector('#ms-draft-form'),choices=M.reusableStyles(x,state.campaigns,ref?.kind);if(!ref?.instagram||!form||!choices.length||mediaSaving||artBusy||aiBusy||ref.music?.controller||ref.musicRestoring)return;const choice=choices[0];return applyStyleChoice(ref,form,choice);}
async function applyStyleChoice(ref,form,choice){if(!await studioConfirm('Reuse the style from '+choice.campaignName+' ('+choice.style.postTone+', '+choice.style.postTheme+', '+choice.style.postFormat+')? This replaces the current wording with fresh wording for this campaign. Your previous draft and existing uploaded media will not be changed.'))return;if(modal!==ref||!form.isConnected)return;const current=instagramValues(form),next=M.applyPromotionStyle(c(),brand(),ref.kind,current,choice.style);for(const key of ['postTone','postTheme','postFormat'])form.elements[key].value=next.post[key];form.elements.postDetail.value='';form.elements.text.value=next.text;form.elements.approved.checked=false;if(form.elements.videoApproved)form.elements.videoApproved.checked=false;ref.igProjectSaved=false;form.dataset.edited='1';instagramDraw();const status=form.querySelector('[data-smart-status]');if(status)status.textContent='Style reused. Review the new wording, current link and artwork before approving.';}
function packageReview(guided=false){const x=c(),rows=M.promotionalPackage(x),missing=rows.filter(r=>!r.existingId),pending=M.pendingPackage(x);if(!rows.length){show('Choose your campaign date','<p>Add a valid campaign date before preparing suggested posts.</p>',btn('Edit campaign','edit','primary'),{lesson:false,simpleGuide:true});return;}const first=missing[0];show('Prepare your promotional drafts',`<p>${missing.length?'I recommend preparing '+missing.length+' new draft'+(missing.length===1?'':'s')+' for your campaign.':'Your suggested drafts are already prepared.'} Nothing will be published.</p>${first?'<div class="ms-guide-focus"><span class="ms-eyebrow">FIRST SUGGESTED POST</span><h3>'+e(first.kind)+'</h3><p>'+e(first.phase)+' · '+e(date(first.date))+'</p></div>':''}<details class="ms-guide-details"><summary>See the full suggested package</summary>${rows.map(r=>`<div class="ms-campaign-row"><div><strong>${e(r.kind)} · ${e(r.phase)}</strong><small>${e(date(r.date))} · ${r.existingId?'Existing draft':'New draft'}</small><p>${e(r.why)}</p></div></div>`).join('')}</details><div class="ms-guide-primary">${missing.length?btn('Prepare my drafts — free','package-create','primary'):pending.length?btn('Review my next draft','package-next','primary'):btn('Review saved drafts','close','primary')}</div>`,'',{lesson:false,simpleGuide:true,packageCampaign:x.id,packageDirect:guided});}
async function packageCreate(){const x=c();if(!x||modal?.packageCampaign!==x.id)return;const direct=modal.packageDirect,missing=M.promotionalPackage(x).filter(r=>!r.existingId);if(!missing.length)return packageReview(direct);if(x.drafts.length+missing.length>100)return studioAlert('Not enough draft space. Remove an unused draft before creating the package.');x.drafts.push(...missing.map(r=>M.packageDraft(x,brand(),r)));close(true);await confirmedChange(()=>{if(direct)packageNext();else show('Your drafts are ready',`<p>${missing.length} unapproved drafts saved. I’ll guide you through each one.</p>`,btn('Review first draft','package-next','primary'),{lesson:false,simpleGuide:true});});}

function campaignTools(title,body){return `<details class="ms-panel ms-campaign-tools" data-tool-group="${e(title)}"><summary><strong>${e(title)}</strong></summary><div class="ms-campaign-tools-body">${body}</div></details>`;}
function reuseOptions(id){
 const x=c(),source=x?.drafts.find(d=>d.id===id),targets=M.reuseTargets(x,source,brand());if(!targets.length){studioAlert('No untouched drafts or additional matching platform versions are available.');return;}
 show('Adapt this post for other platforms',`<p>Keep your approved artwork, link and style. Each selected version needs its own review.</p><form id="ms-reuse-form"><div class="ms-reuse-options">${targets.map(z=>`<label class="ms-task"><input type="checkbox" name="target" value="${e(z.key)}" ${!z.optional?'checked':''}><span><strong>${e(z.kind)}</strong><small>${e(z.phase)}${z.date?' · '+e(date(z.date)):''} · ${z.existingId?'Adapt existing suggested draft':'Additional post'}</small><small>${z.same?'Same promotion timing':'Different timing: new wording, same design'}${['TikTok video','Instagram / Facebook Story'].includes(z.kind)?' · platform-specific content still required':''}</small></span></label>`).join('')}</div><p class="ms-note">Existing edited or approved drafts are excluded. Additional same-phase versions are optional.</p>${submit('Adapt selected drafts — free')}</form>`,btn('Continue without reusing','package-skip:'+id,'text-link'),{lesson:false,reuseSource:id,reuseCampaign:x.id,simpleGuide:true});
}
async function applyReuse(f){
 const x=c(),source=x?.drafts.find(d=>d.id===modal?.reuseSource);if(!source||modal.reuseCampaign!==x.id)return;
 const selected=new Set(new FormData(f).getAll('target')),targets=M.reuseTargets(x,source,brand()).filter(z=>selected.has(z.key));if(!targets.length){studioAlert('Choose a version or continue without reusing.');return;}
 if(x.drafts.length+targets.filter(z=>!z.existingId).length>100){studioAlert('Draft limit reached. Select fewer additional posts.');return;}
 for(const z of targets){const data=M.adaptedDraft(x,brand(),source,z),old=x.drafts.find(d=>d.id===z.existingId);if(old)Object.assign(old,data);else x.drafts.push({...data,id:M.id()});}delete x.checked.c1;delete x.done.content;close(true);await confirmedChange(()=>{const next=M.pendingPackage(x).find(d=>d.reusedFrom===source.id)||x.drafts.find(d=>d.reusedFrom===source.id&&!d.approved);show('Your platform versions are ready',`<p>${targets.length} adapted draft(s) saved. Review each version; nothing has been scheduled.</p>`,next?btn('Review my next draft','review-draft:'+next.id,'primary'):btn('Return to promotion','close','primary'),{lesson:false,simpleGuide:true});});
}
let postLayout='list';
let studioFilter='all',studioPlatform='all',studioQuery='',studioThumbObserver=null;
let activeBatch=resumePointer.batchId||'',calendarCampaignFilter='';
// Shared visual language for mobile selection, review and publishing.
function platformMark(kind){
 const shape=kind==='Facebook post'?'<path fill="currentColor" stroke="none" d="M14 21v-8h3l.5-3H14V8c0-1 .4-2 2-2h2V3h-3c-3 0-5 2-5 5v2H7v3h3v8z"/>':kind==='Instagram post'?'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>':kind==='TikTok video'?'<path d="M14 3v12a5 5 0 1 1-5-5m5-7c0 4 3 6 6 6"/>':kind.includes('Story')?'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M9 6h6M9 18h6"/><path d="m10 10 4 2-4 2z"/>':kind.includes('video')?'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>':'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 16 5-5 4 4 3-3 6 6"/>';
 const tone=kind==='Facebook post'?'facebook':kind==='Instagram post'?'instagram':kind==='TikTok video'?'tiktok':kind.includes('Story')?'story':'generic';
 return '<span class="ms-platform-mark '+tone+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg></span>';
}
function platformDescription(kind){return kind==='TikTok video'||kind==='Short video idea'?'Vertical video':kind.includes('Story')?'Vertical story · phone sharing':'Image and caption';}
function platformSelection(kind,value,checked,detail=''){
 return '<label class="ms-task ms-platform-tile"><input type="checkbox" name="platform" value="'+e(value)+'" aria-label="'+e(kind)+'" '+(checked?'checked':'')+'>'+platformMark(kind)+'<span class="ms-platform-copy"><strong>'+e(kind)+'</strong><small>'+e(detail||platformDescription(kind))+'</small></span></label>';
}
function guidedSteps(labels,index){
 return '<div class="ms-guided-steps" role="list" aria-label="Progress">'+labels.map((label,i)=>'<div role="listitem" class="'+(i<index?'done':i===index?'current':'upcoming')+'"'+(i===index?' aria-current="step"':'')+'><span class="ms-step-dot" aria-hidden="true">'+(i<index?'✓':i+1)+'</span><span class="ms-step-label">'+e(label)+'</span></div>').join('')+'</div>';
}
function promotionSteps(index){return guidedSteps(['Campaign','Platforms','Create','Publish'],index);}
function flowCampaignChoices(quick=false,query=''){
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean),items=state.campaigns.slice().reverse().filter(x=>terms.every(q=>[x.name,x.type,x.genre,x.identity?.name,x.businessType].join(' ').toLowerCase().includes(q))),{active,older}=M.businessCampaignGroups(state,items);
 const card=x=>`<button type="button" class="ms-flow-campaign" data-action="${quick?'quick-create':'flow-campaign'}:${e(x.id)}">${front?'<span class="ms-flow-campaign-icon" aria-hidden="true">'+campaignGlyph(x.type)+'</span>':''}<strong>${e(x.name)}</strong><small>${e(x.type)} · ${e(date(x.date))}</small>${campaignBusinessBadge(x)}<small>${M.studioPosts(x).length} saved social posts</small><span class="ms-flow-chevron" aria-hidden="true">›</span></button>`;
 const other=older.length?'<details class="ms-other-campaigns" '+(terms.length?'open':'')+'><summary>Other saved businesses ('+older.length+')</summary><p>Check the campaign brand before choosing.</p>'+older.map(card).join('')+'</details>':'';
 return {count:items.length,html:(active.map(card).join('')+(older.length&&!active.length?'<p>No campaigns for this business yet. Create a new campaign or open an older business below.</p>':'')+other)||(state.campaigns.length?'<p>No matching campaigns. Try another search.</p>':'<p>No campaigns yet.</p>')};
}

function updateFlowCampaignChoices(query){
 const host=root.querySelector('#ms-flow-campaign-list'),count=root.querySelector('#ms-flow-campaign-count');if(!modal?.flowPicker||!host||!count)return;
 const rows=flowCampaignChoices(modal.quickPicker,query);replaceResults(host,rows.html);const label=rows.count+' campaign'+(rows.count===1?'':'s');if(count.textContent!==label)count.textContent=label;
}
function flowStart(quick=false){
 const rows=flowCampaignChoices(quick),resume=resumeGroup(),music=M.isMusicBusiness(workspaceBusiness());
 show(quick?'Quick Create — choose a campaign':'1 of 4 — Choose a campaign',`${front?promotionSteps(0)+'<p class="ms-step-intro">'+(music?'Choose the release, artist or promotion you want to work on.':'Choose the product, service or promotion you want to work on.')+'</p>':''}${!quick&&resume?'<div class="ms-note"><strong>Existing promotion in progress</strong><p>'+e(resume.x.name)+' · '+e(resume.g.label)+'</p>'+olderCampaignNotice(resume.x)+btn('Resume existing promotion','flow-open:'+resume.x.id+'|'+resume.g.id,'quiet')+'</div>':''}${state.campaigns.length>1?'<label class="ms-field"><span>Find a campaign</span><input type="search" id="ms-flow-campaign-search" placeholder="'+(music?'Name, artist or genre':'Name, product or topic')+'"><small class="ms-muted">Optional — tap an existing campaign below, or type part of its name to find it.</small></label><p id="ms-flow-campaign-count" role="status">'+rows.count+' campaigns</p>':''}<div class="ms-flow-picker" id="ms-flow-campaign-list">${rows.html}</div>`,btn('Create a new campaign',quick?'flow-new:quick':'flow-new','primary')+btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,flowPicker:true,quickPicker:quick});
}
function logoSelect(name,selected='',inherit=false){
 const rows=M.mediaCatalogue(state).filter(r=>r.kind==='Logo'),currentIds=new Set(M.identityCampaignsForBusiness(state).map(c=>c.id)),related=rows.filter(r=>r.id===state.defaultLogoId||r.campaignId&&currentIds.has(r.campaignId)),other=rows.filter(r=>!related.includes(r)),opt=r=>'<option value="'+e(r.id)+'" '+(selected===r.id?'selected':'')+'>'+e(r.name)+'</option>',choices=state.businessProfile&&inherit&&other.length?(related.length?'<optgroup label="Current business logos">'+related.map(opt).join('')+'</optgroup>':'')+'<optgroup label="Other saved logos · check before using">'+other.map(opt).join('')+'</optgroup>':rows.map(opt).join('');
 return '<label class="ms-field"><span>Brand logo</span><select name="'+e(name)+'" aria-label="Brand logo">'+(inherit?'<option value="">Use identity logo (if available)</option>':'')+'<option value="'+(inherit?'none':'')+'" '+(!inherit&&!selected?'selected':'')+'>No logo</option>'+choices+'</select></label>';
}
function studioToneOptions(profile,selected=''){return M.businessToneOptions(!state.businessProfile&&profile.id==='music'?{id:'dtr'}:profile,selected);}
function identityFields(){
 const choices=M.identityChoices(M.identityCampaignsForBusiness(state)),defaults=savedCreationDefaults(null);
 const opt=(v)=>'<option>'+e(v)+'</option>';
 return '<details class="ms-flow-options"><summary>'+(M.isMusicBusiness(currentChoiceProfile())?'Artist or brand identity (optional)':'Business branding (optional)')+'</summary><p class="ms-muted">Use '+e(defaultBrand())+' by default, or reuse a saved identity. The selected name and styles are saved with this campaign.</p><label class="ms-field"><span>Reuse an identity</span><select name="identitySource"><option value="">Default brand</option>'+choices.map(p=>'<option value="'+e(p.id)+'">'+e(p.name+' · '+p.theme+' · '+p.tone)+'</option>').join('')+'</select></label>'+flowField('Artist or brand name (optional override)','identityName','','text','maxlength="120"')+'<label class="ms-field"><span>Writing style</span><select name="identityTone"><option value="">Use selected identity</option>'+studioToneOptions(currentChoiceProfile()).map(opt).join('')+'</select></label><label class="ms-field"><span>Artwork theme</span><select name="identityTheme"><option value="">Use selected identity</option>'+M.creativeThemes.map(opt).join('')+'</select></label>'+logoSelect('identityLogo','',true)+'<p class="ms-muted">Upload reusable logos in Help &amp; settings or Media library. A different identity name does not inherit the default brand logo automatically.</p><p class="ms-muted">Default style: '+e(defaults.theme)+' · '+e(defaults.tone)+'. Video style is inherited from the selected identity.</p></details>';
}
function identityForNewCampaign(data){
 const {identitySource,identityName,identityTone,identityTheme,identityLogo,...rest}=data;
 return {...rest,...(state.businessProfile?{businessType:workspaceBusiness().label,businessBrand:defaultBrand()}:{}),identity:M.campaignIdentityFromForm(M.identityCampaignsForBusiness(state),data,defaultBrand(),{...savedCreationDefaults(null),logoId:M.validLogoId(state.defaultLogoId)},M.mediaCatalogue(state).filter(r=>r.kind==='Logo').map(r=>r.id))};
}
const flowTextHints={
 name:'Use the real title, e.g. DJ production course or Underground Frequencies EP.',
 genre:'Describe the topic or genre, e.g. DJ mixing, drum & bass or music production.',
 link:'Paste the link customers should visit, e.g. the course or release page. Leave blank if you do not have one.',
 goal:'What should people do? E.g. visit the course page, stream the release or buy tickets.',
 audience:'Who should see this? E.g. beginner DJs in the UK or jungle and drum & bass fans.',
 label:'A short name to identify these posts, e.g. Course launch week.',
 identityName:'Only enter a different artist or brand name if this campaign should not use the default brand.'
};
function flowField(label,name,value='',type='text',opts=''){
 const hint=M.isMusicBusiness(currentChoiceProfile())?flowTextHints[name]:({name:'Use the real product, service, event or offer name.',genre:'Choose a topic describing your business or promotion.',link:'Paste the actual page customers should visit.',goal:'Choose a customer action or measurable goal.',audience:'Choose who should see this promotion.',label:'A short name for this group of posts.',identityName:'Only enter a different name if this campaign uses a different brand.'})[name],libraryKey=({genre:'genre',audience:'audience',goal:'goal',label:'promotionLabel'})[name];
 if(libraryKey){const extra=name==='label'&&value?[String(value)]:[];return choiceField(label,name,value,opts,type,false,extra,libraryKey,true)+(hint?'<p class="ms-muted">'+e(hint)+'</p>':'');}
 return hint?field(label,name,value,type,opts).replace('</label>','<small class="ms-muted">'+e(hint)+'</small></label>'):field(label,name,value,type,opts);
}
function flowNew(prefill={},quick=false){return withChoiceProfile(workspaceBusiness(),()=>flowNewInner(prefill,quick));}
function flowNewInner(prefill={},quick=false){
 const title=flowField(front?'What should we call it?':'Campaign name','name',prefill.name||'','text','required maxlength="120"');
 const chosenType=M.isMusicBusiness(activeBusiness().id)?prefill.type||'Music release':businessTypes().includes(prefill.type)?prefill.type:activeBusiness().types[0];const type=select('What are you promoting?','type',businessTypes([chosenType]),chosenType);
 const campaignDay=prefill.date||M.today(),day=field('Release or campaign date','date',campaignDay,'date','required');
 const link=flowField('Website or release link (optional)','link',prefill.link||state.defaultPromotionUrl||'','url','maxlength="1000"');
 const topic=flowField('Genre or topic (optional)','genre',prefill.genre||businessValue('genre'),'text','maxlength="150"');
 const details='<details class="ms-flow-options"><summary>Link, date and topic <small data-flow-basics>'+e(date(campaignDay))+' · '+(prefill.link||state.defaultPromotionUrl?'Link added':'No link added')+'</small></summary>'+link+day+topic+'</details>';
 const basics=front?title+type:type+title+day+link+topic;
 const next=submit('Save campaign & choose platforms');

 show(quick?'Quick Create — new campaign':'1 of 4 — Create a campaign',`${front?promotionSteps(0)+'<p class="ms-step-intro">A name and a type are enough to start.</p>':''}<form id="ms-flow-new">${basics}${front?next+'<p class="ms-muted ms-campaign-start-note">Next, pick where to post. Nothing is published.</p>'+details:''}${identityFields()}<details class="ms-flow-options"><summary>Additional campaign details</summary>${flowField('Main goal','goal',businessValue('goal')||'Awareness','text','maxlength="200"')}${flowField('Who is this promotion for?','audience',prefill.audience||businessValue('audience'),'text','maxlength="500"')}${field('Budget (£)','budget','0','number','min="0" max="1000000" step="0.01"')}</details>${front?'':next}</form>`,(front&&!quick&&!state.campaigns.length&&view==='home'?btn('Back to Today','close','quiet'):btn('Back',quick?'flow-start:quick':'flow-start','quiet')),{lesson:false,simpleGuide:true,assistantPlatforms:prefill.platforms||[],choiceProfile:workspaceBusiness(),quickNew:quick});
}
function savedCreationDefaults(x=c()){
 const p=M.campaignCreationDefaults(x,state.creationDefaults),music=window.DTRMSMusic;
 if(!music?.styles.includes(p.videoStyle))p.videoStyle='Liquid Chrome';
 return p;
}
function quickCreate(cid){
 if(busy||dirty||err||publishingBusy||mediaSaving){studioAlert('Finish saving your current work first.');return;}
 if(!cid&&state.businessProfile&&!businessCampaignGroups().active.length){flowStart(true);return;}
 if(front&&!cid&&state.campaigns.length>1){flowStart(true);return;}
 const x=cid?state.campaigns.find(z=>z.id===cid):c()||state.campaigns.at(-1);
 if(x)flowPlatforms(x.id,true);else flowStart(front);
}
function flowPlatforms(cid,quick=false,requested=[]){return withChoiceProfile(M.campaignBusinessProfile(state.campaigns.find(x=>x.id===cid)),()=>flowPlatformsInner(cid,quick,requested),state.campaigns.find(x=>x.id===cid)||null);}
function flowPlatformsInner(cid,quick=false,requested=[]){
 const x=state.campaigns.find(z=>z.id===cid);if(!x)return;current=cid;
 const prefs=M.quickCreationPlan(x,savedCreationDefaults()),chosen=requested.length?M.batchPlatforms.filter(k=>requested.includes(k)):prefs.platforms;
 const timing=field('Suggested publishing day','date',prefs.date,'date','required')+select('Promotion timing','phase',M.instagramPhases,prefs.phase);
 const grid=kinds=>'<div class="ms-flow-platforms ms-platform-grid">'+kinds.map(k=>platformSelection(k,k,chosen.includes(k))).join('')+'</div>';
 const usual=M.batchPlatforms.filter(k=>k==='Instagram post'||k==='Facebook post');
 const extra=M.batchPlatforms.filter(k=>!usual.includes(k));
 const tiles=front?grid(usual)+'<details class="ms-flow-options ms-flow-extra"'+(extra.some(k=>chosen.includes(k))?' open':'')+'><summary>More formats: Stories and TikTok</summary>'+grid(extra)+'</details>':grid(M.batchPlatforms);
 const timingFields=front||quick?'<details class="ms-flow-options ms-flow-timing"><summary>Suggested timing <small data-flow-timing>'+e(date(prefs.date))+' · Not scheduled</small></summary>'+timing+'</details>':timing;
 const options=`${timingFields}<details class="ms-flow-options"><summary>Group name & audience (optional)</summary>${flowField('Post group name','label','Promotion — '+date(M.today()),'text','maxlength="100"')}${flowField('Who is this promotion for?','audience',x.audience||'','text','maxlength="500"')}<p class="ms-muted">Audience guides wording, not paid advert targeting.</p></details>`;
 const prepare=`<p id="ms-flow-status" role="status"></p><button type="submit" class="ms-btn primary" id="ms-flow-prepare" aria-describedby="ms-prepare-note" ${chosen.length?'':'disabled'}>${quick?'Create my promotion':'Prepare my drafts'}</button><p class="ms-muted ms-platform-memory" id="ms-prepare-note">This makes drafts for you to review. Nothing is published.</p>`;

 show(quick?'Quick Create':'2 of 4 — Choose your platforms',`${front?promotionSteps(1):''}<div class="ms-flow-context"><strong>${e(x.name)}</strong><small>Campaign date: ${e(date(x.date))}${x.identity?' · '+e(brand(x)):''}</small></div><form id="ms-flow-platforms"><div id="ms-platform-guide" class="ms-context-guide" data-guide-state="${chosen.length?'ready':'attention'}" role="status"><strong>${chosen.length?chosen.length+' platform'+(chosen.length===1?'':'s')+' selected':'Select your platforms'}</strong><p>${chosen.length?'Tap a tile to change your selection.':'Tap one or more tiles to choose where to post.'}</p></div>${tiles}${front?prepare+options:options+prepare}</form>`,quick?btn('Change campaign','flow-start:quick','quiet')+btn('Cancel','close','quiet'):btn('Back — choose campaign','flow-start','quiet'),{lesson:false,simpleGuide:true,flowCampaign:cid,quickCreate:quick});
}
function batchCards(x){
 return M.batchGroups(x).map(g=>`<div class="ms-flow-group"><div><strong>${e(g.label)}</strong><small>${g.items.length} platform${g.items.length===1?'':'s'} · ${g.items.filter(M.postReady).length} approved</small><small>${e(g.items.map(d=>d.kind).join(' · '))}</small></div>${btn('Open group','flow-open:'+x.id+'|'+g.id,front?'quiet':'primary')}</div>`).join('');
}
function isWeeklyDexGroup(label){return ['Dex weekly drafts','Dex shop suggestion','Dex weekly TikTok'].includes(label);}
function dexPublishChoice(x,d){return btn('Choose how to publish '+d.kind,'publish-choice:'+x.id+'|'+d.id,'primary');}
function flowPublishAction(x,d,label){
 const arg=x.id+'|'+d.id;
 if(isWeeklyDexGroup(d.batchLabel))return dexPublishChoice(x,d);
 if(front&&preferredPublishRoute(d,x)!=='choose')return preferredPublishButton(x,d,label);
 if(d.crossBatch)return btn(label,'flow-quick-publish:'+arg,'primary')+(front?btn('Other publishing methods','publish-choice:'+arg,'quiet'):'');
 return btn(label,'publish-choice:'+arg,'primary');
}
function flowPage(){
 const x=c(),g=x&&M.batchGroups(x).find(b=>b.id===activeBatch);if(!g)return panel('Choose a campaign',btn('Create & publish','flow-start','primary'));
 const journey=M.batchJourney(x,g,calendarRecords,calendarLoaded&&!calendarBusy,calendarLimited),{items,pending,next,ready,check,known}=journey;
 const weeklyCheck=isWeeklyDexGroup(g.label)&&journey.action==='check-post',overdue=weeklyCheck&&journey.overdue===check,phoneDue=weeklyCheck&&journey.phoneDue===check;
 const missed=isWeeklyDexGroup(g.label)&&!busy&&!dirty&&!err?M.dexMissedDay(state.campaigns,calendarRecords,x,g,M.today(),known):null;
 const missedNote=missed?'<div class="ms-note" data-dex-missed><strong>Suggested day passed</strong><p>'+e(missed.draft.kind+' wasn’t scheduled. '+(missed.pastEvent?'The campaign date has passed. Check the wording before reusing this post.':'Check the wording if it mentions a date or says “today”.'))+'</p>'+(missed.alternative?btn('Review a new suggested day','schedule-suggest:'+x.id+'|'+missed.draft.id+'|'+g.id,'quiet'):'')+'</div>':'';

 const action=calendarBusy?'':journey.action==='check-records'?btn('Check publishing status','calendar-load','primary',calendarBusy?'disabled':''):journey.action==='check-post'?(phoneDue?btn('Review phone reminder','dex-group-reminder:'+x.id+'|'+g.id+'|'+check.d.id+'|'+check.r.due,'primary'):phoneCalendarAction(check.r)):journey.action==='review'?btn('Review '+next.d.kind,'flow-review:'+next.d.id,'primary'):journey.action==='publish'?flowPublishAction(x,ready[0].d,'Publish '+ready[0].d.kind) :'';
 const recommendedId=front&&known?(journey.action==='review'?next?.d.id:journey.action==='publish'?ready[0]?.d.id:journey.action==='check-post'?check?.d.id:''):'';
 const timing=(d,r)=>r?.receipt?.sentAt?'Sent '+calendarDate(r.receipt.sentAt):r?.receipt?.dueAt?'Scheduled '+calendarDate(r.receipt.dueAt):r?.status==='manualPlanned'&&r.due?'Manual reminder '+calendarDate(r.due):r?.status==='manualCheck'&&r.due?'Handover '+calendarDate(r.due):d.manualPublishedOn?'Recorded '+date(d.manualPublishedOn):d.packageDate?'Suggested '+date(d.packageDate)+' · not scheduled':'No suggested date';
 const heading=calendarBusy?'Checking publishing status…':journey.action==='check-records'?'Check saved publishing records':journey.action==='check-post'?(phoneDue?check.d.kind+' phone reminder is due':overdue?'Check '+check.d.kind+' in Buffer':'Resolve the previous publishing attempt'):journey.action==='review'?'Prepare and approve your content':journey.action==='publish'?'Your approved content is ready':'No further immediate action';
 const weekly=isWeeklyDexGroup(g.label)&&Object.hasOwn(cfg,'dexWeekly');
 const backOrHelp=weekly?btn('Back to weekly review','dex-week-queue','quiet'):btn('Ask about this campaign','marketing-assistant:'+x.id,'quiet');
 const step=next||journey.action==='review'?2:3;
 const progress=`<div class="ms-batch-summary" aria-label="Promotion progress"><span><strong>${journey.approved}/${g.items.length}</strong> approved</span><span><strong>${known?ready.length:'—'}</strong> ready</span><span><strong>${known?journey.planned:'—'}</strong> planned</span><span><strong>${known?journey.completed:'—'}</strong> published / recorded</span></div>`;
 const guidance=`<p${calendarBusy?' role="status"':''}>${calendarBusy?'Review and publishing actions will be available when the check finishes.':!known?(calendarLimited?'Records are incomplete. Check Buffer before continuing.':'Check records to avoid duplicate posts.'):check?(phoneDue?'This was a reminder to publish it yourself. Nothing was sent automatically.':overdue?'The scheduled time has passed, but Buffer hasn’t confirmed that this post went live. Check the existing post without sending it again.':weeklyCheck?pubAdvice[check.r.status]:'Resolve the earlier attempt first.'):journey.action==='publish'?(front&&!isWeeklyDexGroup(g.label)&&preferredPublishRoute(ready[0].d)!=='choose'?'Continue with your usual publishing method, or choose another.':'Choose how to publish.'):next?(next.d.batchMaster?'Review the first post. Studio will adapt its design for the others.':'Review this platform’s version.'):'Your saved publishing records are below.'}</p>`;
 const posts=items.map(({d,r})=>`<article class="ms-flow-post${recommendedId===d.id?' ms-flow-recommended':''}"><span class="ms-phone-thumb" data-phone-thumb="${e(d.id)}"><span aria-hidden="true">${isMusicKind(d.kind)?'▶':'▧'}</span><img alt="" hidden></span><div><strong>${e(d.kind)}</strong><small>${e(timing(d,r))}</small><small>${e(!known?'Check saved publishing status':pubLabels[r?.status]||'Needs review')}</small>${bufferFigures(r?.receipt)}${recommendedId===d.id?'<small class="ms-flow-next-label">Next action · use the guide above</small>':''}<div class="ms-flow-actions">${recommendedId===d.id?'':known&&pending.some(i=>i.d.id===d.id)?btn(d.batchWaiting&&next?.d.batchMaster?'Review separately':'Review','flow-review:'+d.id,'quiet'):known&&r&&!(weeklyCheck&&['ready','manual','manualPlanned'].includes(r.status))?(d.crossBatch&&['ready','manual'].includes(r.status)?flowPublishAction(x,d,'Publish this post'):phoneCalendarAction(r)):''}${btn('Preview','phone-preview:'+d.id,'text-link')}${crossPlatformButton(x,d,'text-link')}</div></div></article>`).join('');
 const tools='<div class="ms-campaign-secondary">'+btn('Back to Content Studio','nav:studio','quiet')+'<details data-tool-group="campaign-more"><summary>More campaign tools</summary>'+btn('Check before publishing','promotion-preflight:'+x.id+'|'+g.id,'quiet')+(isWeeklyDexGroup(g.label)&&Object.hasOwn(cfg,'dexWeekly')?btn('Ask about this campaign','marketing-assistant:'+x.id,'quiet'):'')+btn('Campaign research & contacts','step:research','quiet')+btn('View full calendar','nav:publishing','quiet')+'</details></div>';
 if(!front)return panel('Your selected campaign',`<div class="ms-flow-context"><strong>${e(x.name)}</strong><small>${e(g.label)} · ${g.items.length} platform(s)</small>${backOrHelp}</div><div class="ms-flow-progress"><span>✓ Campaign</span><span>✓ Platforms</span><span ${next?'aria-current="step"':''}>3. Create & review</span><span ${!next?'aria-current="step"':''}>4. Publish</span></div>${progress}<h3>${heading}</h3>${guidance}${action}${missedNote}`,'ms-guide ms-flow-guide')+panel('Your platform posts',posts)+tools;
 const review=known&&!calendarBusy&&journey.action==='review',publish=known&&!calendarBusy&&journey.action==='publish';
 const suggested=review?next.d:publish?ready[0].d:null;
 const title=review?'Review your '+next.d.kind:publish?'Publish your '+ready[0].d.kind:journey.action==='done'?'You’re all caught up':heading;
 const lead=review?`<p>Check the words and artwork. ${next.d.batchMaster?'Studio can reuse your design for the other posts.':'Nothing is posted when you approve this draft.'}</p>`:journey.action==='done'?'<p>See what’s scheduled or already posted below.</p>':guidance;
 return panel('Your selected campaign',`<div class="ms-flow-phone-context"><strong>${e(x.name)}</strong><small>${e(g.label)} · ${g.items.length} ${g.items.length===1?'post':'posts'}</small></div><div class="ms-flow-next-tile"><span class="ms-eyebrow">${journey.action==='done'?'PROMOTION STATUS':step===2?'STEP 3 OF 4 · REVIEW':'STEP 4 OF 4 · PUBLISH'}</span><div class="ms-flow-next-title">${suggested?platformMark(suggested.kind):''}<h3>${e(title)}</h3></div>${lead}${action}</div>${missedNote}<details class="ms-flow-phone-posts" data-tool-group="flow-posts:${e(x.id)}|${e(g.id)}" ${journey.action==='done'?'open':''}><summary><span><strong>Your posts and progress</strong><small>${journey.approved} of ${g.items.length} approved</small></span><span aria-hidden="true" class="ms-flow-disclosure-mark"></span></summary><div class="ms-flow-phone-post-content">${progress}${posts}</div></details><div class="ms-flow-back-help">${backOrHelp}</div>`,'ms-guide ms-flow-guide ms-flow-phone')+tools;
}
async function openPromotionPreflight(arg){
 if(busy||dirty||err||publishingBusy||mediaSaving||calendarBusy||sessionMismatch||modal)return;
 const [cid,bid]=arg.split('|'),x=c(),revision=state.revision||0;
 const group=x&&M.batchGroups(x).find(g=>g.id===bid);
 if(view!=='batch'||x?.id!==cid||activeBatch!==bid||!group)return;
 const opts={lesson:false,simpleGuide:true,mobileSheet:front,statusCheck:true};
 const back=btn('Back to promotion','close','primary');
 show('Checking before publishing','<p role="status">Reading the saved drafts and publishing records. Nothing will be sent.</p>',back,opts);
 const ref=modal;
 try{
  const result=await request('dtrms_pub_calendar',{revision:String(revision)});
  if(modal!==ref||sessionMismatch)return;
  const snapshot=M.calendarSnapshot(result);
  const rows=M.promotionPreflight(x,group,snapshot);
  if(!rows||(state.revision||0)!==revision||busy||dirty||err||publishingBusy||mediaSaving)throw Error('Studio couldn’t check the complete current records. Try again before publishing.');
  applyCalendarSnapshot(snapshot);render();
  const labels={ready:'Ready for final review',review:'Needs review',check:'Check previous attempt',planned:'Already planned',recorded:'Recorded or published'};
  const tone={ready:'ready',review:'draft',check:'uncertain',planned:'scheduled',recorded:'published'};
  show('Check before publishing','<p><strong>'+e(x.name)+'</strong> · '+e(group.label)+'</p><p>Nothing was sent, scheduled or changed.</p>'+
   '<ul class="ms-preflight-list" role="list" aria-label="Saved post checks">'+rows.map(row=>'<li class="ms-bulk-result"><strong>'+e(row.kind)+'</strong><span class="ms-publish-state ms-publish-'+tone[row.state]+'">'+e(labels[row.state])+'</span><small>'+e(row.detail)+'</small></li>').join('')+'</ul>'+
   '<p class="ms-muted">This checks saved Studio records. It doesn’t check the live account, test delivery, or play your media.</p>',back,opts);
 }catch(ex){
  if(modal===ref){calendarLoaded=false;render();show('Could not check the promotion','<p>'+e(ex.message)+'</p><p>Nothing was sent, scheduled or changed.</p>',back,opts);}
 }
}
async function dexReviewedPost(arg){
 const [cid,bid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),group=x&&M.batchGroups(x).find(g=>g.id===bid);
 const done=group?.items.find(d=>d.id===did);
 if(view!=='batch'||current!==cid||activeBatch!==bid||!group||!isWeeklyDexGroup(group.label)||!M.postReady(done||{}))return;
 const back=btn('Back to promotion','flow-open:'+cid+'|'+bid,'quiet'),heading='Approved and saved';
 const opts={lesson:false,simpleGuide:true,mobileSheet:front},summary='<p><strong>'+e(done.kind)+'</strong> is approved. Nothing was published.</p>';
 show(heading,summary+'<p role="status">Checking what’s left to review…</p>',back,opts);
 const ref=modal,wasBusy=calendarBusy;
 if(!wasBusy)await calendarLoad();
 if(modal!==ref)return;
 if(wasBusy||!calendarLoaded||calendarLimited){
  show(heading,summary+'<p>Check publishing records before opening the next draft.</p>',btn('Check again','dex-approval-check:'+arg,'primary')+back,opts);
  return;
 }
 const journey=M.batchJourney(x,group,calendarRecords,calendarLoaded,calendarLimited);
 const next=journey.action==='review'?journey.next?.d:null;
 const first=journey.action==='publish'&&journey.approved===group.items.length?journey.ready[0]?.d:null;
 const detail=next?'Next: check the wording and artwork for '+next.kind+'.':first?'All posts in this promotion are approved. Choose a method for '+first.kind+'. You’ll confirm each post separately.':'Open the promotion to see what’s already published or still needs attention.';
 show(heading,summary+'<p>'+e(detail)+'</p>',next?btn('Review '+next.kind+' next','flow-review:'+next.id,'primary')+back:first?dexPublishChoice(x,first)+back:btn('View promotion','flow-open:'+cid+'|'+bid,'primary'),opts);
}
function openFlowBatch(arg){const [cid,bid]=arg.split('|');const x=state.campaigns.find(z=>z.id===cid);if(!x||!M.batchGroups(x).some(g=>g.id===bid))return;current=cid;activeBatch=bid;go('batch');calendarLoad();}
function adminCampaigns(){
 const items=state.campaigns.slice().reverse(),active=items.filter(x=>M.next(x)),complete=items.length-active.length;
 return `<section class="ms-panel ms-workspace-intro"><div><h3>Your campaigns</h3><p>${items.length} saved · ${active.length} in progress · ${complete} complete</p></div>${btn('＋ New campaign','new','primary')}</section>`+(items.length?'<div class="ms-workspace-campaigns">'+items.map(x=>`<article class="ms-campaign-row ms-workspace-card"><div><span class="ms-workspace-state ${M.next(x)?'active':'complete'}">${M.next(x)?'In progress':'Complete'}</span><strong>${e(x.name)}</strong><small>${e(x.type)} · ${e(date(x.date))}</small><div class="ms-workspace-progress-label"><span>${e(M.next(x)?.title||'Completed')}</span><b>${M.progress(x)}%</b></div><div class="ms-progress" role="progressbar" aria-label="Campaign progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${M.progress(x)}"><i style="width:${M.progress(x)}%"></i></div></div>${btn('Open','open:'+x.id,'primary')}</article>`).join('')+'</div>':'<section class="ms-panel"><h3>Start your first campaign</h3><p>Plan your release or promotion, then create content for your chosen platforms.</p></section>');
}
function centralStudio(){
 const businessGroups=businessCampaignGroups(),x=c()||businessGroups.active[0];if(!x&&businessGroups.older.length)return panel('Start with your current business','<p>There are no campaigns for this business yet. Your older promotions are still saved.</p>'+btn('Create a campaign','new','primary')+btn('Browse saved campaigns','nav:campaigns','quiet'),'ms-guide');if(!x)return panel('Start with a campaign','<p>Create a campaign before preparing promotional content.</p>'+btn('Start a campaign','new','primary'),'ms-guide');
 if(current!==x.id)current=x.id;
 if(front)return phoneStudio(x);
 const drafts=x.drafts||[],filtered=drafts.filter(d=>studioFilter==='all'||(studioFilter==='ready'?M.postReady(d):!M.postReady(d))),groups=batchCards(x);
 return `<section class="ms-panel ms-workspace-intro ms-studio-intro"><div class="ms-workspace-main"><label class="ms-field"><span>Campaign</span><select id="ms-studio-campaign">${businessCampaignOptions(x.id)}</select></label><div class="ms-workspace-actions">${btn('Quick Create','quick-create:'+x.id,'primary')}${btn('Choose campaign and platforms','flow-start','quiet')}${btn(drafts.length?'Prepare or review promotional package':'Create promotional content','studio-create','quiet')}</div></div><div class="ms-workspace-tools">${btn('Open media library','nav:library','quiet')}${btn('Open publishing calendar','nav:publishing','quiet')}${shopIssueButton(x)}</div></section>`+(groups?panel('Promotion groups',groups,'ms-workspace-groups'):'')+panel('Your promotional content',`<div class="ms-links ms-workspace-filters">${[['all','All posts'],['review','Needs review'],['ready','Approved']].map(([key,label])=>btn(label,'studio-filter:'+key,studioFilter===key?'primary':'quiet','aria-pressed="'+(studioFilter===key)+'"')).join('')}</div>${draftLibrary({...x,drafts:filtered})}`,'ms-workspace-library');
}
function studioProtected(x,d){return !!(d.approved||d.manualPublishedOn||d.manualHandoffAt||M.manualReminder(d)||!calendarLoaded||calendarLimited||calendarRecords.some(r=>r.campaign===x.id&&r.draft===d.id));}
function phoneStatus(x,d){return M.phonePostStatus(x,d,calendarRecords,calendarLoaded,calendarLimited);}
async function resumeSavedDraft(arg,fromWeekly=false){
 const [cid,did]=arg.split('|'),initialView=view,weekly=fromWeekly&&view==='weekly';
 if(busy||dirty||err||calendarBusy||publishingBusy||!await close())return;
 await calendarLoad();if(view!==initialView||modal||busy||dirty||err||sessionMismatch)return;
 const campaign=state.campaigns.find(z=>z.id===cid),draft=campaign?.drafts.find(z=>z.id===did);
 if(!draft||!phoneStatus(campaign,draft).review){studioAlert('This draft is no longer available for editing. Check the saved publishing records in Calendar.');return;}
 if(weekly){
  if(draft.dexReviewWeek!==weeklyData().start){studioAlert('This draft is no longer in the current weekly review. Look in Content Studio.');return;}
  current=cid;
  const opener=[...root.querySelectorAll('[data-dex-week-draft] [data-action]')].find(node=>node.dataset.action==='dex-week-draft:'+arg);
  if(opener&&document.activeElement===document.body)opener.focus({preventScroll:true});
 }else if(current!==cid||view!=='studio'){current=cid;go('studio');}
 instagramForm(draft,draft.kind,true);modal.phoneIndividual=true;modal.weeklyResume=weekly;
}
function phoneStatusLabel(s){return s.status==='unchecked'?'Check publishing records':pubLabels[s.status]||'Needs your review';}
function campaignWorkspaceLinks(x,area){
 if(!x)return '';
 return '<nav class="ms-campaign-workspace-links" aria-label="Campaign workspace">'+(area==='studio'?'':'<span class="ms-eyebrow">'+e(x.name)+'</span>')+'<div>'+btn('Campaign overview','open:'+x.id,'quiet')+(area==='studio'?btn('Campaign calendar','campaign-calendar:'+x.id,'quiet'):btn('Campaign content','campaign-studio:'+x.id,'quiet'))+'</div></nav>';
}
function phoneStudio(x){
 const all=M.studioPosts(x),standalone=all.filter(d=>!d.batchId),statuses=M.phonePostStatuses(x,calendarRecords,calendarLoaded,calendarLimited),priority=M.phoneStudioPriority(x,calendarRecords,calendarLoaded,calendarLimited),entries=all.map(d=>({d,...statuses.get(d.id)})),pending=entries.filter(r=>r.review),ready=entries.filter(r=>r.ready),next=pending.find(r=>!r.d.batchId)?.d,nextReady=ready.find(r=>!r.d.batchId)?.d,groups=M.batchGroups(x),known=calendarLoaded&&!calendarLimited,choices=[...new Set(all.map(d=>d.kind))],resume=groups.find(g=>M.batchJourney(x,g,calendarRecords,calendarLoaded,calendarLimited).action!=='done');
 const action=!known&&all.length?btn('Check publishing records','calendar-load','primary',calendarBusy?'disabled':''):priority?btn('Check publishing status','campaign-calendar:'+x.id,'primary'):resume?btn('Continue promotion','flow-open:'+x.id+'|'+resume.id,'primary'):next?btn('Review next post','phone-review:'+next.id,'primary'):nextReady?btn('Preview & publish','phone-preview:'+nextReady.id,'primary'):btn('Quick Create','quick-create:'+x.id,'primary');
 const detail=!known&&all.length?'Check existing publishing records before continuing.':priority?priority.kind+' needs attention in your publishing calendar.':resume?'Continue '+resume.label+' without starting again.':next?'Review your '+next.kind.toLowerCase()+'.':nextReady?'Your '+nextReady.kind.toLowerCase()+' is ready.':all.length?'Choose a saved post or create a new one.':'Prepare your first promotional post.';
 const selector=state.campaigns.length>1?`<label class="ms-field"><span class="screen-reader-text">Choose campaign</span><select id="ms-studio-campaign">${businessCampaignOptions(x.id)}</select></label>`:'';
 const guided=panel(selector?'Campaign':x.name,`${selector}${olderCampaignNotice(x)}<small class="ms-mobile-campaign-date">${e(date(x.date))}</small><div class="ms-mobile-next" data-studio-priority="${priority?'check':'next'}"><span class="ms-eyebrow">${priority?'CHECK FIRST':'YOUR NEXT ACTION'}</span><p>${e(detail)}</p>${action}</div><div class="ms-mobile-secondary">${all.length?btn('View my posts ↓','jump-posts','quiet'):''}${btn('Create a post','studio-new-post','quiet')}</div><details data-tool-group="studio-tools"><summary>More content tools</summary>${campaignWorkspaceLinks(x,'studio')}${shopIssueButton(x)}${all.length?btn('Quick Create','quick-create:'+x.id,'quiet'):''}${btn('Open media library','nav:library','quiet')}${btn('Create & publish','flow-start','quiet')}${btn('Prepare or review package','studio-create','quiet')}</details>`,'ms-guide ms-mobile-content-guide');
 const library=panel('My posts',`<label class="ms-field ms-studio-search"><span>Search saved posts</span><input id="ms-studio-search" type="search" value="${e(studioQuery)}" placeholder="Platform, caption or date"></label><div class="ms-phone-filters ms-mobile-post-filters" role="group" aria-label="Post status">${[['all','Individual',standalone.length],['review','Needs review',known?pending.length:'—'],['ready','Ready',known?ready.length:'—']].map(([key,label,count])=>`<button type="button" class="ms-btn ${studioFilter===key?'primary':'quiet'}" data-action="studio-filter:${key}" aria-pressed="${studioFilter===key}"><span>${label}</span><small>${count}</small></button>`).join('')}</div><details id="ms-studio-filters" data-tool-group="studio-filters"${studioPlatform!=='all'?' open':''}><summary>Platform and layout</summary><label class="ms-field"><span>Platform</span><select id="ms-studio-platform"><option value="all">All platforms</option>${choices.map(k=>'<option '+(studioPlatform===k?'selected':'')+' value="'+e(k)+'">'+e(k)+'</option>').join('')}</select></label><div class="ms-layout-choice" role="group" aria-label="Post layout">${['list','grid'].map(k=>btn(k==='list'?'List':'Gallery','post-layout:'+k,'quiet','aria-pressed="'+(postLayout===k)+'"')).join('')}</div></details><p id="ms-phone-count" role="status"></p><div id="ms-phone-posts">${phoneStudioCards(x)}</div>`,'ms-phone-library ms-layout-'+postLayout);
 return guided+library+(groups.length?panel('Promotion groups',batchCards(x),'ms-mobile-groups'):'');
}
function phoneStudioCards(x){
 const filtered=M.phoneLibrary(x,calendarRecords,calendarLoaded,calendarLimited,studioFilter,studioPlatform,studioQuery),statuses=M.phonePostStatuses(x,calendarRecords,calendarLoaded,calendarLimited);
 return M.draftGroups({...x,drafts:filtered}).map(g=>`<section class="ms-draft-group ms-mobile-post-group"><h4>${e(g.label)} <small>${g.items.length}</small></h4><div class="ms-mobile-post-grid">${g.items.map(d=>{const step=statuses.get(d.id).review?M.savedDraftStep(d):'',resume=step&&!d.batchId?btn('Resume '+step.toLowerCase(),'resume-saved-draft:'+x.id+'|'+d.id,'quiet ms-resume-post','aria-label="Resume '+e(d.kind)+' at '+e(step.toLowerCase())+'"'):'';return `<article class="ms-phone-post${d.imageId?' ms-post-has-saved-art':''}"><button type="button" class="ms-phone-post-open" data-action="phone-preview:${e(d.id)}" aria-label="Preview ${e(d.kind)}"><span class="ms-phone-thumb" data-phone-thumb="${e(d.id)}">${d.imageId?savedArtworkPlaceholder(isMusicKind(d.kind)?'▶':'▧'):`<span aria-hidden="true">${isMusicKind(d.kind)?'▶':'▧'}</span>`}<img alt="" hidden></span><span class="ms-phone-post-copy"><strong>${platformMark(d.kind)}${e(d.kind)}</strong><small>${d.packageDate?e(date(d.packageDate)):'No suggested date'}</small><span class="ms-phone-post-excerpt">${e(String(M.publicCaption(d)||'').slice(0,100))}</span>${statuses.get(d.id).review&&M.savedDraftStep(d)?'<span class="ms-resume-step">Resume · '+e(M.savedDraftStep(d))+'</span>':''}<span class="ms-publish-state ms-publish-${e(statuses.get(d.id).status)}">${e(phoneStatusLabel(statuses.get(d.id)))}</span></span><span aria-hidden="true" class="ms-post-open-arrow">›</span></button>${resume}</article>`;}).join('')}</div></section>`).join('')||((studioFilter!=='all'||studioPlatform!=='all'||studioQuery.trim())?'<p>No posts match. Try a shorter search or reset the filters.</p>'+btn('Reset post filters','studio-reset-filters','quiet'):M.batchGroups(x).length?'<p>Your grouped posts are under Promotion groups. Search above to find a specific post.</p>'+btn('See promotion groups','studio-show-groups','quiet'):'<p>No saved posts in this campaign yet.</p>');
}
// Remember only generated markup, not the live DOM after lazy previews hydrate.
const resultMarkup=new WeakMap();
function replaceResults(host,html){if(resultMarkup.get(host)===html)return false;host.innerHTML=html;resultMarkup.set(host,html);return true;}
function updatePhoneStudio(){
 const x=c(),list=root.querySelector('#ms-phone-posts');if(!x||!list)return;
 for(const b of root.querySelectorAll('.ms-mobile-post-filters button')){const selected=b.dataset.action==='studio-filter:'+studioFilter;b.setAttribute('aria-pressed',String(selected));b.classList.toggle('primary',selected);b.classList.toggle('quiet',!selected);}
 if(replaceResults(list,phoneStudioCards(x)))hydratePhoneThumbs();
}
async function phoneThumb(el){
 if(el.dataset.loading)return;el.dataset.loading='yes';const x=c(),d=x?.drafts.find(z=>z.id===el.dataset.phoneThumb);if(!d)return;
 try{const v=await calendarPreviewData({dataset:{campaign:x.id,draft:d.id}});if(!el.isConnected||sessionMismatch||!v)return;const img=el.querySelector('img');if(v.image){img.decoding='async';img.src=v.image;img.hidden=false;el.querySelector('span').hidden=true;}}catch(ex){thumbnailUnavailable(el,'Preview unavailable. Open the post to check artwork.');}
}
function hydratePhoneThumbs(){
 studioThumbObserver?.disconnect();studioThumbObserver=null;const nodes=[...root.querySelectorAll('[data-phone-thumb]')],count=root.querySelector('#ms-phone-count');if(count)count.textContent=nodes.length+(nodes.length===1?' post shown':' posts shown');
 studioThumbObserver=observeCardArtwork(nodes,phoneThumb);
}
// Only browse posts in the visible list; never submit a publishing or editing action.
function previewGallery(kind,id,source){
 if(!front)return null;
 const selector=kind==='media'?'#ms-mobile-media-grid [data-action^="library-preview:"]':kind==='draft'?(view==='batch'?'.ms-flow-post [data-action^="phone-preview:"]':'#ms-phone-posts [data-action^="phone-preview:"]'):'.ms-phone-agenda [data-action^="phone-cal-preview:"]';
 if(!source?.matches(selector))return null;
 const prefix=kind==='media'?'library-preview:':kind==='draft'?'phone-preview:':'phone-cal-preview:',ids=[...root.querySelectorAll(selector)].map(el=>el.dataset.action.slice(prefix.length));
 const index=ids.indexOf(id);return index<0?null:{kind,ids,index,campaign:c()?.id||''};
}
function galleryMarkup(g){if(!g||g.ids.length<2)return '';const media=g.kind==='media';return '<nav class="ms-preview-gallery-nav" aria-label="Browse '+(media?'media':'posts')+'">'+btn('‹ Previous','preview-move:-1','quiet',g.index===0?'disabled':'')+'<span role="status">'+(media?'Asset ':'Post ')+(g.index+1)+' of '+g.ids.length+'</span>'+btn('Next ›','preview-move:1','quiet',g.index===g.ids.length-1?'disabled':'')+'</nav><p class="ms-preview-swipe-hint">Swipe '+(media?'the preview to browse media':'artwork or caption to browse posts')+'</p>';}
async function movePhonePreview(delta){
 const ref=modal,g=ref?.previewGallery;
 if(!g||root.querySelector('dialog[open]')||publishingBusy||busy||dirty||root.querySelector('.ms-dialog form[data-edited]'))return;
 const index=g.index+delta;if(index<0||index>=g.ids.length)return;
 const next={...g,index};if(g.kind==='draft'){if(c()?.id!==g.campaign)return;await phonePostPreview(g.ids[index],false,next);}else if(g.kind==='agenda')await phoneCalendarPreview(g.ids[index],next);else if(g.kind==='media')await libraryPreview(g.ids[index],next);
}
let postSwipe=null;
root.addEventListener('touchstart',ev=>{postSwipe=null;const surface=ev.target.closest('[data-post-swipe]');if(!surface||!modal?.previewGallery||ev.touches.length!==1||ev.target.closest('button,video,audio,a,input,textarea,select'))return;const t=ev.touches[0];postSwipe={surface,ref:modal,x:t.clientX,y:t.clientY};},{passive:true});
root.addEventListener('touchcancel',()=>{postSwipe=null;},{passive:true});
root.addEventListener('touchend',ev=>{const start=postSwipe;postSwipe=null;if(!start||modal!==start.ref||!start.surface.isConnected||!ev.changedTouches.length)return;const t=ev.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6)void movePhonePreview(dx<0?1:-1);},{passive:true});
function disposePhonePreview(ref){if(ref?.previewMediaUrl){URL.revokeObjectURL(ref.previewMediaUrl);ref.previewMediaUrl='';}}
function savedVideoMarkup(d){return d?.videoId?'<div class="ms-inline-media" data-preview-media>'+btn('Watch saved video','preview-video','quiet')+'<p role="status" data-preview-media-status></p><div data-preview-player></div></div>':'';}
async function loadPreviewMedia(ref=modal){
 const media=ref?.previewMedia,host=root.querySelector('[data-preview-media]'),button=host?.querySelector('button'),status=host?.querySelector('[data-preview-media-status]'),player=host?.querySelector('[data-preview-player]');
 if(!media||!host||!player||!status||ref.previewLoading||sessionMismatch)return;
 ref.previewLoading=true;if(button)button.disabled=true;status.textContent='Opening saved private media…';
 try{
  if(['Artwork','Logo','Scene image'].includes(media.kind)){
   const result=await loadMedia(media.id);if(modal!==ref||!host.isConnected||sessionMismatch)return;
   const img=document.createElement('img');img.alt=media.name||'Saved artwork';img.src=result.data;img.decoding='async';player.replaceChildren(img);
  }else{
   const blob=await window.DTRMSAV.load(request,media.id,v=>{if(modal===ref&&host.isConnected)status.textContent='Opening saved media… '+Math.round(v*100)+'%';});
   if(modal!==ref||!host.isConnected||sessionMismatch)return;
   const audio=media.kind==='Music track';if(!blob.type.startsWith(audio?'audio/':'video/'))throw Error('Saved file type is not supported for this preview.');
   disposePhonePreview(ref);ref.previewMediaUrl=URL.createObjectURL(blob);const el=document.createElement(audio?'audio':'video');el.controls=true;el.preload='metadata';el.playsInline=true;el.src=ref.previewMediaUrl;el.setAttribute('aria-label',media.name||'Saved media');el.addEventListener('error',()=>{if(modal===ref&&host.isConnected)status.textContent='This device cannot play this format. Download the original to use another player.';},{once:true});player.replaceChildren(el);
  }
  status.textContent=media.note||'Saved private media — not a live social post.';if(button)button.hidden=true;
 }catch(ex){if(modal===ref&&host.isConnected){status.textContent='Preview unavailable. '+ex.message;if(button)button.disabled=false;}}
 finally{ref.previewLoading=false;}
}
async function phonePostPreview(id,readOnly=false,gallery=null){
 const x=c(),d=x?.drafts.find(z=>z.id===id);if(!d||!M.promotionProfile(d.kind))return;
 const o=M.promotionOptions(x,d,d.kind),ready=M.postReady(d),s=phoneStatus(x,d),canQuick=s.review&&!studioProtected(x,d)&&!isMusicKind(d.kind),action=readOnly?'':s.protected&&s.row?phoneCalendarAction(s.row):!s.known?btn('Check publishing records','phone-preview-check','primary'):s.ready?preferredPublishButton(x,d):s.review?btn('Review this draft','phone-review:'+id,'primary'):'';
 show(d.kind,`${galleryMarkup(gallery)}<div class="ms-phone-full-preview"><p class="ms-eyebrow">${e(o.postPhase)} · ${d.packageDate?e(date(d.packageDate)):'No suggested date'} · ${e(phoneStatusLabel(s))}</p><div class="ms-phone-preview-image" data-post-swipe><img id="ms-phone-preview-img" alt="Promotional artwork" hidden><p id="ms-phone-preview-status" role="status">Opening artwork…</p></div>${isMusicKind(d.kind)?savedVideoMarkup(d):''}<p class="ms-phone-caption" data-post-swipe>${e(M.publicCaption(d)||'No public caption yet.')}</p>${o.postLink?'<p><strong>Destination</strong><br><a href="'+e(o.postLink)+'" target="_blank" rel="noopener noreferrer">'+e(o.postLink)+'</a></p>':''}<p class="ms-muted">${readOnly?'Review only. Reuse to create a new draft.':'Saved draft — not a live post.'}</p></div><div class="ms-phone-preview-actions">${front?'':action}${!d.contactId?btn('Reuse this post','quick-copy:'+id,action?'quiet':'primary'):''}${crossPlatformButton(x,d)}<details><summary>Other actions</summary>${canQuick?btn('Make quick changes','quick-edit:'+id):''}${!readOnly&&s.known&&!s.protected?btn('Open full editor','draft-edit:'+id):''}${ready&&M.reuseTargets(x,d,brand()).length?btn('Adapt for other platforms','reuse-post:'+id):''}${btn('Open publishing calendar','nav:publishing')}</details></div>`,front?action:'',{lesson:false,simpleGuide:true,phonePreview:true,previewGallery:gallery,previewMedia:isMusicKind(d.kind)&&d.videoId?{id:d.videoId,kind:'Finished video',name:d.kind,note:'Saved draft video — not a verified copy of a live post.'}:null});
 const ref=modal;try{const v=await calendarPreviewData({dataset:{campaign:x.id,draft:id}});if(modal!==ref)return;const img=root.querySelector('#ms-phone-preview-img'),status=root.querySelector('#ms-phone-preview-status');if(v.image){img.src=v.image;img.hidden=false;}status.textContent=isMusicKind(d.kind)?(d.videoId?'Saved video cover':'Planned video cover — no finished video yet.'):'Saved artwork preview';}catch(ex){if(modal===ref)root.querySelector('#ms-phone-preview-status').textContent='Artwork unavailable. Open full editor to check the saved image.';}
}
async function freshPublishingChoice(cid,did,method){
 if(busy||dirty||err||publishingBusy){studioAlert('Save your work before choosing how to publish.');return false;}
 const ref=modal;try{const result=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return false;applyCalendarSnapshot(result);const x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did),allowed=M.publishingMethods(d,calendarRecords,cid,true,calendarLimited);if(!allowed[method]){show('Check before publishing','<p>'+e(allowed.reason||'This publishing method is not available for this format.')+'</p>',btn('Open publishing calendar','nav:publishing','primary')+btn('Close','close'),{lesson:false,simpleGuide:true});return false;}return true;}catch(ex){calendarLoaded=false;const stale=ex.httpStatus===409;calendarError=recoveryAdvice('publishing-read',{conflict:stale}).next;if(modal===ref){show(stale?'Your workspace has changed':'Could not check publishing records',recoveryMarkup('publishing-read',{conflict:stale})+'<details><summary>Technical details</summary><p>'+e(ex.message)+'</p></details>',(stale?btn('Reload Studio','reload-studio','primary'):btn('Open publishing calendar','nav:publishing','primary'))+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});}return false;}
}
async function openTodayHandoff(arg){
 if(view!=='home'||modal||busy||dirty||err||calendarBusy||!calendarLoaded||calendarLimited||sessionMismatch)return;
 const r=M.homeRecommendation(state.campaigns,calendarRecords,M.today(),true,state.weeklyReviews||[]);
 if(!r.manual||arg!==[r.campaignId,r.draftId,r.handoffAt].join('|'))return;
 await publishingChoice(r.campaignId+'|'+r.draftId,r.handoffAt);
}
async function publishingChoice(arg,expectedHandoff='',source=''){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);if(!d||(!M.postReady(d)&&!d.manualHandoffAt)){studioAlert(M.draftCaptionIssue(d)||'Save and approve your post first.');return;}
 current=cid;show('Choose how to publish','<p role="status">Checking existing publishing records…</p>',btn('Cancel','close'),{lesson:false,simpleGuide:true});if(!await freshPublishingChoice(cid,did,expectedHandoff||d.manualHandoffAt?'record':'phone'))return;
 if(expectedHandoff&&(d.manualHandoffAt!==expectedHandoff||d.manualPublishedOn||busy||dirty||err||sessionMismatch)){
  show('The phone handover changed','<p>Go back and check the current publishing status. Nothing was sent or recorded.</p>',source==='weekly'?btn('Back to weekly review','dex-week-queue','primary'):btn('Back to Today','nav:home','primary'),{lesson:false,simpleGuide:true});return;
 }
 if(d.manualHandoffAt){
 show('Check your earlier phone post',`<div class="ms-publish-context"><strong>${e(d.kind)}</strong><small>${e(x.name)}</small><small>Handover saved ${e(calendarDate(d.manualHandoffAt))}</small></div><p>Check the correct social account for both the media and caption. Do not send the post again until you know the outcome.</p><details class="ms-handoff-reference"><summary>Compare with your saved post</summary><div class="ms-phone-preview-image"><img id="ms-handoff-image" alt="Saved post artwork" hidden><p id="ms-handoff-preview-status" role="status">Opening saved artwork…</p></div>${isMusicKind(d.kind)?savedVideoMarkup(d):''}<p class="ms-phone-caption">${e(M.publicCaption(d)||'No saved public caption.')}</p><p class="ms-muted">Saved content only — not a verified copy of the live post.</p></details>`,btn('Record manual publication','phone-published:'+arg,'primary')+btn('I checked — not published','phone-handoff-clear:'+arg,'quiet')+(source==='weekly'?btn('Back to weekly review','dex-week-queue','quiet'):btn('Check later','close','text-link')),{lesson:false,simpleGuide:true,previewMedia:isMusicKind(d.kind)&&d.videoId?{id:d.videoId,kind:'Finished video',name:d.kind}:null});
 const ref=modal,details=root.querySelector('.ms-handoff-reference');
 if(details)details.addEventListener('toggle',async()=>{if(!details.open||details.dataset.loading)return;details.dataset.loading='yes';try{const v=await calendarPreviewData({dataset:{campaign:cid,draft:did}});if(modal!==ref)return;const img=root.querySelector('#ms-handoff-image'),status=root.querySelector('#ms-handoff-preview-status');if(v.image){img.src=v.image;img.hidden=false;}status.textContent=v.image?'Saved artwork preview':'No saved artwork preview available.';}catch{if(modal===ref){root.querySelector('#ms-handoff-preview-status').textContent='Artwork unavailable. Close and reopen this section to retry.';delete details.dataset.loading;}}});
 return;
 }
 const methods=M.publishingMethods(d,calendarRecords,cid,true,calendarLimited),preference=M.publishingPreference(d.kind,M.businessPublishingMethods(state,x)),reminder=M.manualReminder(d);
 const bufferReady=methods.server&&(!front||bufferConfigured===true),bufferSetup=front&&bufferConfigured===false;
 const recommended=reminder||preference==='Remind me later'?'Remind me later':bufferReady&&preference!=='Use my phone'?'Schedule through Buffer':'Use my phone';
 const inDexGroup=view==='batch'&&activeBatch===d.batchId&&isWeeklyDexGroup(d.batchLabel);
 const options=[
  ...(methods.server?[{icon:'↗',title:'Publish with Buffer',detail:bufferSetup?'Connect Buffer before you can schedule through it.':d.kind==='Instagram / Facebook Story'?'Send artwork directly without your phone gallery.':'Pick a social account, then send now or schedule for later.',label:bufferSetup?'Connect Buffer':'Review & schedule',action:bufferSetup?'pub-setup':'hybrid-server:'+arg,method:'Schedule through Buffer'}]:[]),
  {icon:'▣',title:'Share on my phone',detail:d.kind==='Facebook post'?'Save the image and copy the caption, then open Facebook yourself.':'Get your caption and file ready to post yourself.',label:'Prepare for sharing',action:'phone-share:'+did,method:'Use my phone'},
  {icon:'◷',title:'Manual reminder',detail:reminder?'Planned for '+calendarDate(reminder):'Pick a time to remind yourself. Studio won’t post for you.',label:reminder?'Manage reminder':'Choose reminder time',action:'manual-plan:'+arg,method:'Remind me later'}
 ].sort((a,b)=>Number(b.method===recommended)-Number(a.method===recommended));
 const card=o=>`<section class="ms-publish-method"><div class="ms-publish-method-heading"><span aria-hidden="true" class="ms-method-icon">${o.icon}</span><div>${front&&o.method===recommended?'<small class="ms-method-recommended">'+(reminder?'Current plan':preference===o.method?'Your preferred method':'Recommended method')+'</small>':''}<strong>${e(o.title)}</strong><small>${e(o.detail)}</small></div></div>${btn(o.label,o.action,o.method===recommended?'primary':'quiet')}</section>`;
 const recorded=btn('Record manual publication','phone-published:'+arg,'quiet');
 const alternatives=front?`<div class="ms-publish-methods ms-publish-main">${card(options[0])}</div><details class="ms-publish-alternatives"><summary>Other ways to publish</summary><div class="ms-publish-methods">${options.slice(1).map(card).join('')}</div><div class="ms-publish-record"><p>Already posted it yourself?</p>${recorded}</div></details>`:`<div class="ms-publish-methods">${options.map(card).join('')}</div><details><summary>Already published?</summary>${recorded}</details>`;
 show('Choose how to publish',`<div class="ms-publish-context"><strong>${e(d.kind)}</strong><small>${e(x.name)}</small></div><p class="ms-muted">Choose a method to review the next step. Nothing is sent from this screen.</p>${alternatives}${reminder?'<p class="ms-muted">Cancel the reminder before switching to Buffer.</p>':''}`,inDexGroup?btn('Back to promotion','flow-open:'+cid+'|'+d.batchId,'quiet'):(front?btn('Back to post preview','publish-preview:'+arg,'quiet'):'')+btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,mobileSheet:true});

}
function localReminderInput(iso){if(!iso)return '';const d=new Date(iso),pad=n=>String(n).padStart(2,'0');return M.localDay(iso)+'T'+pad(d.getHours())+':'+pad(d.getMinutes());}
async function manualPlan(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);if(!d||!await freshPublishingChoice(cid,did,'phone'))return;current=cid;
 const due=M.manualReminder(d),suggested=d.packageDate&&d.packageDate>M.today()?d.packageDate+'T12:00':'';
 show('Plan manual publication',`<p>${e(d.kind)} · ${e(x.name)}</p><form id="ms-manual-plan">${field('Publish at (your local time)','due',localReminderInput(due)||suggested,'datetime-local','required')}<p>This is a reminder, not automatic publishing. Add it to your phone calendar for an alert.</p><p id="ms-manual-status" role="status"></p>${submit('Save manual reminder')}</form>${due?btn('Add to phone calendar','manual-ics:'+arg)+btn('Cancel manual reminder','manual-cancel:'+arg,'text-link'):''}`,btn('Back','publish-choice:'+arg,'quiet'),{lesson:false,simpleGuide:true,manualArg:arg});
}
async function saveManualPlan(f,d){
 const arg=modal?.manualArg;if(!arg)return;const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),post=x?.drafts.find(z=>z.id===did),due=M.reminderTime(d.due);if(!due){root.querySelector('#ms-manual-status').textContent='Choose a future date and time.';return;}if(!post||!await freshPublishingChoice(cid,did,'phone'))return;
 post.manualReminderAt=due;close(true);await confirmedChange(()=>show('Manual reminder saved','<p>Planned for '+e(calendarDate(due))+'. Add it to your phone calendar for a notification. Open Studio when ready to publish. No automatic submission.</p>',btn('Add to phone calendar','manual-ics:'+arg,'primary')+btn('Open publishing calendar','nav:publishing','quiet'),{lesson:false,simpleGuide:true}));
}
function exportManualICS(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did),due=M.manualReminder(d);if(!due||busy||dirty||err)return studioAlert('Save a manual reminder first.');
 const uid='dtr-'+String(cid+'-'+did).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,100)+'@'+location.hostname;
 const url=safeUrl(cfg.studioUrl)||location.origin+'/';
 const file=M.reminderICS(due,uid,url);window.DTRMSArt.saveFile('dtr-publishing-reminder.ics',new Blob([file],{type:'text/calendar;charset=utf-8'}));
 studioAlert('Open or import the downloaded calendar file, check the date and enable its alert. If you change or cancel a reminder, update or remove the previous calendar event yourself.');
}
async function cancelManualPlan(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);if(!d||!M.manualReminder(d)||busy||dirty||err)return;
 if(!await studioConfirm('Cancel this planned manual publication? Remove the matching event from your phone calendar if you imported it. This does not cancel anything in Buffer.'))return;
 delete d.manualReminderAt;close(true);await confirmedChange(()=>show('Manual reminder cancelled','<p>You can now choose how to publish again. Remove any imported calendar event separately.</p>',btn('Choose how to publish','publish-choice:'+arg,'primary')+btn('Close','close'),{lesson:false,simpleGuide:true}));
}
function publishingPreferencesForm(){
 const names=[['instagram','Instagram'],['facebook','Facebook'],['tiktok','TikTok / short video'],['story','Stories']];
 return `<form id="ms-publishing-preferences"><p>Choose the method to recommend for each platform for this business. You always confirm the actual publishing action.</p>${names.map(([key,label])=>select(label,key,M.publishingPreferenceOptions,M.publishingPreference(Object.keys(M.publishingPlatformKeys).find(k=>M.publishingPlatformKeys[k]===key),M.businessPublishingMethods(state)))).join('')}${submit('Save publishing preferences')}</form>`;
}
// A receipt can finish one post while another in the same group still needs attention.
function completionCheck(x,d){
 if(!x||!d?.batchId||!calendarLoaded||calendarLimited||sessionMismatch)return null;
 const group=M.batchGroups(x).find(g=>g.id===d.batchId);
 const item=group?M.batchJourney(x,{...group,items:group.items.filter(post=>post.id!==d.id)},calendarRecords,true,false).check:null;
 return item?{x,group,...item}:null;
}
function completionCheckSummary(check){
 const advice={manualCheck:'Check whether the earlier phone post is live before trying again.',manualPlanned:'The reminder you set is due. Studio did not publish it automatically.',uncertain:'The previous Buffer attempt isn’t confirmed. Check it before trying again.',error:'Buffer reported a problem. Check the existing attempt before trying again.',approval:'The saved draft needs approval in Buffer.',reminder:'Finish publishing from the Buffer mobile reminder.',scheduled:'The scheduled time has passed. Check whether Buffer published the existing post.',sending:'The scheduled time has passed. Check whether Buffer finished publishing the existing post.'};
 return '<p class="ms-context-guide"><strong>'+e(check.d.kind)+' still needs a check</strong><br>'+e(advice[check.r.status]||'Review the earlier publishing record before continuing.')+'</p>';
}
function completionCheckButton(check){
 return btn('Review '+check.d.kind+' status','flow-open:'+check.x.id+'|'+check.group.id,'primary');
}
function dexFollowing(x,d){
 if(!calendarLoaded||calendarLimited||calendarBusy||busy||dirty||err||sessionMismatch)return null;
 return M.dexWeeklyAfterGroup(state.campaigns,x.id,d.id,dexWeekPack.week,{items:calendarRecords,limited:false});
}
function dexFollowingSummary(next){
 return next?'<p class="ms-context-guide"><strong>Next saved promotion: '+e(next.x.name)+'</strong><br>'+(next.action==='review'?'Continue reviewing the saved drafts.':'See the publishing choices for approved posts.')+' Nothing is sent by opening it.</p>':'';
}
function dexFollowingButton(next){
 return next?btn('Open next saved promotion','flow-open:'+next.x.id+'|'+next.g.id,'primary'):'';
}
function manualCompletion(x,d){
 const next=M.nextPlatformDraft(x,d,calendarRecords,calendarLoaded,calendarLimited),label=next?(next.action==='publish'?'Preview & publish '+next.kind:'Review '+next.kind):'';
 const group=d.batchId?M.batchGroups(x).find(g=>g.id===d.batchId):null,journey=group?M.batchJourney(x,group,calendarRecords,calendarLoaded,calendarLimited):null;
 const reuse=!next&&!group&&M.crossPlatformTargets(d).length,continuation=group?btn('Continue promotion','flow-open:'+x.id+'|'+group.id,next?'quiet':'primary'):btn('Open publishing calendar','nav:publishing',reuse?'quiet':'primary');
 const context='<div class="ms-publication-complete"><span class="ms-publication-complete-icon" aria-hidden="true">✓</span><div><strong>'+e(d.kind)+'</strong><small>'+e(x.name)+'</small><small>Confirmation saved · '+e(date(d.manualPublishedOn))+'</small></div></div>';
 const progress=journey?.known?'<div class="ms-publication-progress"><p><strong>'+e(group.label)+'</strong></p><div class="ms-publication-counts"><div><strong>'+journey.completed+'</strong><small>Recorded or sent</small></div><div><strong>'+journey.planned+'</strong><small>Planned</small></div><div><strong>'+journey.ready.length+'</strong><small>Ready</small></div><div><strong>'+journey.pending.length+'</strong><small>To review</small></div></div>'+(journey.check?'<p class="ms-muted">A publishing record also needs checking. Open your promotion to review it.</p>':'')+'</div>':'';
 if(group&&isWeeklyDexGroup(group.label)){
  const display=(companion,following,checking=false,historyIssue=false,blocked=null)=>{
   const back=btn('Back to promotion','flow-open:'+x.id+'|'+group.id,companion||following||blocked?'quiet':'primary');
   const nextLabel=companion?.action==='publish'?'Choose how to publish '+companion.kind:companion?'Review '+companion.kind+' next':'';
   const nextAction=blocked?completionCheckButton(blocked):companion?btn(nextLabel,'phone-next-platform:'+x.id+'|'+d.id+'|'+companion.draftId,'primary'):dexFollowingButton(following);
   show('Manual publication recorded',context+'<p>Studio saved your confirmation. It did not verify the post with the social platform.</p>'+
    (companion?'<p>Continue with the saved '+e(companion.kind)+'. Nothing will be sent automatically.</p>':checking?'<p role="status">Checking your saved promotions…</p>':historyIssue?'<p class="ms-context-guide">Studio could not check all saved publishing records. Your confirmation is saved. Go back to the promotion to check what is still left to post.</p>':blocked?completionCheckSummary(blocked):dexFollowingSummary(following)),nextAction+(blocked?'':back)+btn('Close','close','text-link'),{lesson:false,simpleGuide:true,mobileSheet:front});
  };
  calendarLoaded=false;
  display(null,null,true);
  const ref=modal;
  request('dtrms_pub_calendar',{revision:String(state.revision||0)}).then(data=>{
   if(modal!==ref||sessionMismatch)return;
   applyCalendarSnapshot(data);
   if(!calendarLoaded||calendarLimited){display(null,null,false,true);return;}
   const companion=M.nextPlatformDraft(x,d,calendarRecords,true,false);
   const blocked=companion?null:completionCheck(x,d);
   display(companion,companion||blocked||!Object.hasOwn(cfg,'dexWeekly')?null:dexFollowing(x,d),false,false,blocked);
  }).catch(()=>{if(modal===ref)display(null,null,false,true);});

  return;
 }
 show('Manual publication recorded',context+'<p>Your confirmation is saved in the publishing calendar. This is your record, not verification by the social platform.</p>'+progress+(next?'<div class="ms-context-guide"><strong>Next platform</strong><p>'+e(next.kind)+' is already in this promotion. Continue with the saved draft without creating another version.</p>'+btn(label,'phone-next-platform:'+x.id+'|'+d.id+'|'+next.draftId,'primary')+'</div>':reuse?'<div class="ms-context-guide"><strong>Want to reach another platform?</strong><p>Reuse this post to prepare another version. You will review it before publishing.</p>'+crossPlatformButton(x,d,'primary')+'</div>':''),continuation+(group?btn('Open publishing calendar','nav:publishing','quiet'):'')+btn('Close','close','text-link'),{lesson:false,simpleGuide:true});
}
async function openNextPlatform(arg){
 if(busy||dirty||err||publishingBusy||mediaSaving||sessionMismatch)return;
 const [cid,sid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),source=x?.drafts.find(d=>d.id===sid);
 if(!source)return;
 const back=btn(source.batchId?'Open promotion':'Open campaign publishing',source.batchId?'flow-open:'+cid+'|'+source.batchId:'step:publishing','primary')+btn('Close','close','quiet');
 if(modal?.publishing){
  if(publishingSession?.videoUrl)URL.revokeObjectURL(publishingSession.videoUrl);
  publishingSession=null;
 }
 show('Checking your next post','<p role="status">Checking saved publishing records…</p>',btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true});const ref=modal;
 try{
  const r=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(r);
  const next=M.nextPlatformDraft(x,source,calendarRecords,calendarLoaded,calendarLimited);
  if(!next||next.draftId!==did||busy||dirty||err||publishingBusy||mediaSaving||sessionMismatch){show('Review your promotion','<p>The next available post has changed or publishing records are incomplete. Review your saved promotion before continuing.</p>',back,{lesson:false,simpleGuide:true});return;}
  current=cid;if(source.batchId)activeBatch=source.batchId;
  const d=x.drafts.find(z=>z.id===did);
  const dexManual=source.manualPublishedOn&&source.batchId&&isWeeklyDexGroup(source.batchLabel);
  if(dexManual&&view!=='batch')go('batch');
  if(next.action==='review'){instagramForm(d,d.kind,true);if(modal)modal.phoneIndividual=true;}
  else if(dexManual)await publishingChoice(cid+'|'+did);
  else await phonePostPreview(d.id);
 }catch(ex){if(modal===ref){calendarLoaded=false;show('Could not check the next post','<p>'+e(ex.message)+'</p>',back,{lesson:false,simpleGuide:true});}}
}
async function recordPhonePublication(arg){
 if(modal?.shareBusy)return;
 const ref=modal,[cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);
 const local=ref?.shareReserved&&ref.shareArg===arg;
 if(!d||local&&(!shareStillReserved(ref)||!M.phoneTransferActions(ref).record))return;
 if(local){ref.shareBusy=true;phoneShareControls(ref);}
 try{if(!await freshPublishingChoice(cid,did,'record')||modal!==ref)return;
 if(!local&&!await studioConfirm('Have you checked that the exact media AND caption are live in the intended social account? This records your confirmation only; it does not send anything.'))return;if(modal!==ref||local&&!shareStillReserved(ref))return;
 }finally{if(local){ref.shareBusy=false;phoneShareControls(ref);}}
 d.manualPublishedOn=M.today();delete d.manualReminderAt;delete d.manualHandoffAt;close(true);await confirmedChange(()=>manualCompletion(x,d));
}
async function keepPhoneHandoff(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);
 if(modal?.shareBusy)return;if(d?.manualHandoffAt&&modal?.shareReserved&&modal.shareArg===arg&&!busy&&!dirty&&!err){close(true);show('Phone handover saved','<p>Check the intended social app before trying again. Studio will show this post as awaiting your confirmation, not published.</p>',(front?btn('Check this post now','publish-choice:'+arg,'primary'):'')+btn('Open publishing calendar','nav:publishing',front?'quiet':'primary')+btn('Close','close','text-link'),{lesson:false,simpleGuide:true});return;}
 if(!d||!await freshPublishingChoice(cid,did,'phone'))return;
 d.manualHandoffAt=new Date().toISOString();close(true);await confirmedChange(()=>show('Phone handover saved','<p>Check the intended social app before trying again. Studio will show this post as awaiting your confirmation, not published. Buffer is unavailable for this draft until you resolve the handover.</p>',(front?btn('Check this post now','publish-choice:'+arg,'primary'):'')+btn('Open publishing calendar','nav:publishing',front?'quiet':'primary')+btn('Close','close','text-link'),{lesson:false,simpleGuide:true}));
}
async function clearPhoneHandoff(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);
 if(!d?.manualHandoffAt||!await freshPublishingChoice(cid,did,'clear'))return;
 const ref=modal;if(!await studioConfirm('Have you checked the correct social account and confirmed that this post was not published or scheduled there? Clearing this handover will allow another publishing attempt.'))return;if(modal!==ref)return;
 delete d.manualHandoffAt;close(true);await confirmedChange(()=>show('Phone handover cleared','<p>Your saved post is ready to try again. Any existing manual reminder remains unchanged.</p>',btn('Prepare post again','phone-share-direct:'+arg,'primary')+btn('Other publishing options','publish-choice:'+arg,'text-link'),{lesson:false,simpleGuide:true,mobileSheet:true}));
}
async function phonePrepareShare(id,cid=current){
 const x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===id);if(!d||!M.postReady(d)||busy||dirty||err){studioAlert('Save and approve the exact post before sharing.');return;}
 // Reserve only after media is ready; native share must be invoked by a new tap.
 current=x.id;
 show('Preparing your post','<p role="status" id="ms-share-status">Checking your post and preparing the media…</p>',btn('Cancel','close'),{lesson:false,simpleGuide:true});const ref=modal;
 if(!await freshPublishingChoice(x.id,id,'phone')||modal!==ref)return;
 try{
 const video=isMusicKind(d.kind),blob=video?await window.DTRMSAV.load(request,d.videoId):await new Promise(async(resolve,reject)=>{try{const cv=await savedPostCanvas(x,d);cv.toBlob(b=>{cv.width=cv.height=1;b?resolve(b):reject(Error('Artwork could not be exported.'));},'image/png');}catch(ex){reject(ex);}});
 if(modal!==ref)return;
 const name='dtr-promotion.'+(video?(blob.type==='video/mp4'?'mp4':'webm'):'png'),file=new File([blob],name,{type:blob.type}),caption=M.publicCaption(d)||'';
 const data={shareFile:file,shareCaption:caption,shareArg:x.id+'|'+id,shareVideo:video,shareKind:d.kind,shareCampaignName:x.name};
 d.manualHandoffAt=new Date().toISOString();data.shareReservedAt=d.manualHandoffAt;close(true);
 await confirmedChange(()=>showPhoneShare(data));
 }catch(ex){if(modal===ref)show('Media could not be prepared','<p>'+e(ex.message)+'</p>',btn('Back to post','phone-preview:'+id,'primary'),{lesson:false,simpleGuide:true});}
}
function sharePayload(file,caption){
 if(typeof navigator.share!=='function'||typeof navigator.canShare!=='function')return null;
 const combined={files:[file],text:caption};try{if(navigator.canShare(combined))return combined;if(navigator.canShare({files:[file]}))return {files:[file]};}catch{}return null;
}
function shareJourney(ref){
 if(!ref)return '';
 const handed=!!(ref.shareDelivered||ref.shareDownloaded);
 return guidedSteps(['Caption',ref.shareFacebook?'Download':'Share',ref.shareUncertain?'Check':'Confirm'],handed||ref.shareUncertain?2:M.phoneCaptionReady(ref)?1:0);
}
function updateShareJourney(ref){
 if(modal!==ref)return;const host=root.querySelector('[data-share-journey]'),hint=root.querySelector('[data-share-next]');
 const handed=!!(ref.shareDelivered||ref.shareDownloaded),state=ref.nativeShareAttempt?'waiting':ref.shareUncertain?'check':handed?'confirm':M.phoneCaptionReady(ref)?'share':'caption';
 if(host&&host.dataset.current!==state){host.dataset.current=state;host.innerHTML=shareJourney(ref);}
 const workflow=root.querySelector('.ms-mobile-share');if(workflow)workflow.dataset.shareStage=state;
 if(hint){
  const text=ref.nativeShareAttempt?'Return to Studio after sharing or close this guide.':ref.shareUncertain?'Check the social app before trying again. Studio will not resend anything.':handed?(ref.shareFacebook?'Open Facebook yourself, attach the downloaded image and paste the caption. Confirm here only after the post is live.':'Check that the artwork and caption are live in the intended account, then confirm here.'):M.phoneCaptionReady(ref)?(ref.shareFacebook?'Save the finished image. Studio won’t open Facebook or its photo picker.':ref.sharePreferredAction==='phone-share-download'?'Download the prepared file, then open your social app.':'Send the prepared file to your social app, or download it under More options.'):'Copy the caption so it’s ready to paste.';
  if(hint.textContent!==text)hint.textContent=text;
 }
}
function showPhoneShare(data){
 const {shareFile:file,shareCaption:caption,shareArg:arg,shareVideo:video,shareKind:kind}=data;
 const facebook=kind==='Facebook post',payload=facebook?null:sharePayload(file,caption),platform=facebook?'Facebook':kind==='Instagram post'?'Instagram':kind==='TikTok video'?'TikTok':kind==='Instagram / Facebook Story'?'your Story':'your social app';
 const preferred=payload?'phone-share-now':'phone-share-download';
 show('Publish to '+platform,`<div class="ms-share-workflow ms-mobile-share" data-share-stage="caption">${front?'<div data-share-journey></div>':''}<div class="ms-publish-context"><strong>${e(kind)}</strong>${data.shareCampaignName?'<small>'+e(data.shareCampaignName)+'</small>':''}</div><p class="ms-share-next" data-share-next></p><div class="ms-share-steps" data-share-primary></div><p id="ms-share-status" role="status"></p><details class="ms-share-file-preview"><summary>Preview finished ${video?'video':'image'}</summary><div data-share-file-player></div></details><details class="ms-share-options"><summary>More options</summary><div data-share-secondary></div>${caption.trim()?'<label class="ms-field ms-share-caption"><span>Caption to paste</span><textarea name="share-caption" readonly rows="3">'+e(caption)+'</textarea></label>'+btn('I copied the caption manually','phone-caption-manual','quiet'):''}${facebook?'<p class="ms-muted">For a Facebook Page, Buffer can send the image directly if connected. Facebook controls any permissions it requests when you add a photo yourself.</p>':''}</details><div data-share-controls hidden>${caption.trim()?btn('Copy caption','phone-share-caption','primary'):''}${payload?btn('Open phone share sheet','phone-share-now','primary'):''}${btn('Download finished '+(video?'video':'image'),'phone-share-download','primary')}${btn('I have published this post','phone-published:'+arg,'primary')}${btn('Review this handover','phone-share-check','primary')}${btn('Recover interrupted share','phone-share-recover','primary')}${btn('Not published — try again','phone-share-retry','quiet')}${btn('Check publication later','phone-handoff:'+arg,'quiet')}${btn('Cancel — nothing published','phone-share-release','quiet')}</div></div>`,'',{lesson:false,simpleGuide:true,mobileSheet:true,...data,shareReserved:true,shareFacebook:facebook,sharePreferredAction:preferred,captionReady:false,shareDelivered:false,shareDownloaded:false,shareAttempted:false,shareUncertain:false});
}
root.addEventListener('toggle',ev=>{
 const details=ev.target,ref=modal;
 if(!ref?.shareFile||!details.matches?.('.ms-share-file-preview')||!details.open||ref.previewMediaUrl||sessionMismatch)return;
 const player=details.querySelector('[data-share-file-player]'),video=ref.shareVideo,el=document.createElement(video?'video':'img');
 ref.previewMediaUrl=URL.createObjectURL(ref.shareFile);
 if(video){el.controls=true;el.playsInline=true;el.preload='metadata';el.setAttribute('aria-label','Prepared video');}else el.alt='Prepared promotional artwork';
 el.addEventListener('error',()=>{if(modal===ref)player.textContent='Preview unavailable on this device. The prepared file is retained.';},{once:true});
 el.src=ref.previewMediaUrl;player.replaceChildren(el);
},true);
function captionReady(ref,message,manual=false){
 if(modal!==ref)return;ref.captionReady=true;const status=root.querySelector('#ms-share-status'),copyState=root.querySelector('[data-caption-copy-state]');if(status)status.textContent=message;if(copyState)copyState.textContent=manual?'You confirmed the caption was copied manually. Paste it in the social app if needed.':'Caption copied — paste it into the intended social app if needed.';phoneShareControls(ref);
}
function manualShareCaption(){const ref=modal;if(!ref?.shareCaption||ref.shareBusy||!shareStillReserved(ref))return;captionReady(ref,'Manual caption copy confirmed. Check the caption before publishing.',true);}
async function copyShareCaption(){
 const ref=modal;if(!ref?.shareCaption||ref.shareBusy)return;
 try{await navigator.clipboard.writeText(ref.shareCaption);captionReady(ref,'Caption copied. Paste it if the social app leaves it blank.');}
 catch{if(modal!==ref)return;const field=root.querySelector('[name="share-caption"]');if(field){const details=field.closest('details');if(details)details.open=true;field.focus();field.select();}const status=root.querySelector('#ms-share-status');if(status)status.textContent='Select and copy the caption manually.';const copyState=root.querySelector('[data-caption-copy-state]');if(copyState)copyState.textContent='Clipboard access unavailable. Select and copy the caption manually.';}
}
function shareStillReserved(ref){
 const [cid,did]=String(ref?.shareArg||'').split('|'),d=state.campaigns.find(z=>z.id===cid)?.drafts.find(z=>z.id===did);
 return !!(ref?.shareReserved&&d?.manualHandoffAt&&d.manualHandoffAt===ref.shareReservedAt&&!d.manualPublishedOn&&!busy&&!dirty&&!err&&!sessionMismatch);
}
function phoneShareControls(ref){
 if(modal!==ref||!ref?.shareReserved)return;
 const workflow=root.querySelector('.ms-mobile-share');if(!workflow)return;
 const main=workflow.querySelector('[data-share-primary]'),more=workflow.querySelector('[data-share-secondary]'),stash=workflow.querySelector('[data-share-controls]'),options=workflow.querySelector('.ms-share-options');
 const invalid=!shareStillReserved(ref),disabled=ref.shareBusy||invalid,actions=M.phoneTransferActions(ref),captionOK=M.phoneCaptionReady(ref);
 const primary=ref.nativeShareAttempt?'phone-share-recover':ref.shareUncertain?'phone-share-check':actions.record?'phone-published:'+ref.shareArg:!captionOK?'phone-share-caption':ref.sharePreferredAction;
 updateShareJourney(ref);
 const movedFromFocus=workflow.contains(document.activeElement)&&document.activeElement?.dataset.action!==primary;
 const changed=main.firstElementChild?.dataset.action!==primary;
 if(changed)options.open=false;
 for(const b of workflow.querySelectorAll('[data-share-primary] > button,[data-share-secondary] > button,[data-share-controls] > button')){
  const action=b.dataset.action,isPrimary=action===primary;
  const optional=action==='phone-share-caption'||action==='phone-share-download'&&captionOK&&actions.transfer||
   action==='phone-share-release'&&!ref.shareUncertain||action==='phone-share-retry'&&actions.check||action.startsWith('phone-handoff:');
  const target=isPrimary?main:(!ref.nativeShareAttempt&&optional?more:stash);
  if(b.parentElement!==target)target.append(b);
  b.disabled=action==='phone-share-recover'?invalid:disabled;
  b.classList.toggle('primary',isPrimary);b.classList.toggle('quiet',!isPrimary);
  if(action==='phone-share-caption')b.textContent=ref.captionReady?'Copy caption again':'Copy caption';
 }
 const manual=workflow.querySelector('[data-action="phone-caption-manual"]');if(manual)manual.disabled=disabled;
 options.hidden=!!ref.nativeShareAttempt;
 if(changed&&movedFromFocus)main.firstElementChild?.focus({preventScroll:true});
}
async function reviewInterruptedShare(){
 const ref=modal;if(!ref?.shareUncertain||ref.shareBusy||!shareStillReserved(ref))return;
 const arg=ref.shareArg;if(await close())await publishingChoice(arg);
}
async function retryPhoneShare(){
 const ref=modal;if(!shareStillReserved(ref)||ref.shareBusy||!M.phoneTransferActions(ref).check)return;
 const [cid,did]=ref.shareArg.split('|');
 ref.shareBusy=true;phoneShareControls(ref);
 try{
  if(!await freshPublishingChoice(cid,did,'clear')||modal!==ref||!shareStillReserved(ref))return;
  if(!await studioConfirm('Check the intended social account first. Are you sure this post was not published or scheduled there?'))return;
  if(modal!==ref||!shareStillReserved(ref))return;
  // Keep the durable reservation and reset only the browser transfer state.
  ref.shareAttempted=false;ref.shareDelivered=false;ref.shareDownloaded=false;ref.shareUncertain=false;
  const status=root.querySelector('#ms-share-status');if(status)status.textContent='Ready to try again. Your artwork and caption are unchanged.';
 }finally{ref.shareBusy=false;phoneShareControls(ref);}
}
// The native share target may never settle its promise (for example after a permission
// prompt). Keep the saved handover and invalidate its transient promise without resending.
function recoverNativeShare(ref=modal){
 if(modal!==ref||!ref?.nativeShareAttempt)return;
 clearTimeout(ref.nativeShareAttempt.timer);ref.nativeShareAttempt=null;ref.shareBusy=false;ref.shareAttempted=true;ref.shareUncertain=true;
 const status=root.querySelector('#ms-share-status');if(status)status.textContent='Phone sharing was interrupted. Close the social app or photo picker, then check whether anything was published. Your saved artwork is safe.';
 phoneShareControls(ref);
}
document.addEventListener('visibilitychange',()=>{
 const ref=modal,attempt=ref?.nativeShareAttempt;if(!attempt)return;
 if(document.hidden)attempt.left=true;else if(attempt.left)recoverNativeShare(ref);
});
window.addEventListener('blur',()=>{if(modal?.nativeShareAttempt)modal.nativeShareAttempt.left=true;});
window.addEventListener('focus',()=>{if(modal?.nativeShareAttempt?.left)recoverNativeShare(modal);});
window.addEventListener('pageshow',ev=>{if(ev.persisted&&modal?.nativeShareAttempt)recoverNativeShare(modal);});
async function phoneShareNow(){
 const ref=modal,file=ref?.shareFile,status=root.querySelector('#ms-share-status');if(!file||!status||ref.shareFacebook||!shareStillReserved(ref)||ref.shareBusy||!M.phoneTransferActions(ref).transfer||!M.phoneCaptionReady(ref))return;
 const payload=sharePayload(file,ref.shareCaption);if(!payload){status.textContent='File sharing is unavailable. Download the media and paste the caption in your social app.';return;}
 const attempt={left:false,timer:setTimeout(()=>{if(ref.nativeShareAttempt===attempt)recoverNativeShare(ref);},12000)};ref.nativeShareAttempt=attempt;ref.shareBusy=true;phoneShareControls(ref);
 status.textContent='Waiting for your phone. If sharing is interrupted, close the social app or picker and choose Recover interrupted share.';
 // No await before navigator.share: the native API requires a direct user gesture.
 try{await navigator.share(payload);if(ref.nativeShareAttempt!==attempt||modal!==ref)return;ref.shareAttempted=true;ref.shareDelivered=true;status.textContent='Share sheet finished. Publish in the social app if needed, then confirm here. If you cancelled, choose Not published — try again.';}
 catch(ex){if(ref.nativeShareAttempt!==attempt||modal!==ref)return;if(ex.name!=='AbortError'){ref.shareAttempted=true;ref.shareUncertain=true;}status.textContent=ex.name==='AbortError'?'Sharing cancelled. Try again, or cancel if nothing was published.':'The share outcome could not be confirmed. Check your social account before trying again.';}
 finally{clearTimeout(attempt.timer);if(ref.nativeShareAttempt===attempt){ref.nativeShareAttempt=null;ref.shareBusy=false;phoneShareControls(ref);}}
}
function phoneShareDownload(){
 const ref=modal;if(!ref?.shareFile||!shareStillReserved(ref)||ref.shareBusy||!M.phoneTransferActions(ref).transfer||!M.phoneCaptionReady(ref))return;
 // This opens a download, not proof that a file was saved or a post published.
 try{window.DTRMSArt.saveFile(ref.shareFile.name,ref.shareFile);ref.shareDownloaded=true;phoneShareControls(ref);root.querySelector('#ms-share-status').textContent='Download requested. If the file did not save, use More options to try again after checking the social account.';}catch(ex){root.querySelector('#ms-share-status').textContent=ex.message||'Could not download the media.';}
}
async function releaseUnusedPhoneShare(){
 const ref=modal;if(!shareStillReserved(ref)||ref.shareBusy)return;
 const arg=ref.shareArg,[cid,did]=arg.split('|'),d=state.campaigns.find(x=>x.id===cid)?.drafts.find(z=>z.id===did);
 ref.shareBusy=true;phoneShareControls(ref);
 try{
  if(!await freshPublishingChoice(cid,did,'clear')||modal!==ref||!shareStillReserved(ref))return;
  // Once a file may have left Studio, require explicit verification of the destination.
  if(M.phoneTransferActions(ref).check&&!await studioConfirm('Have you checked the intended social account and confirmed this post is not published or scheduled there?'))return;
  if(modal!==ref||!shareStillReserved(ref))return;
  delete d.manualHandoffAt;await close(true);
  await confirmedChange(()=>{render();phonePostPreview(did);});
 }finally{ref.shareBusy=false;phoneShareControls(ref);}
}
function phoneNewPost(){show('What would you like to create?',`<p class="ms-step-intro">Choose a platform. Studio will guide you through the next steps.</p><div class="ms-cross-platform-grid ms-platform-choice-grid">${M.kinds.filter(k=>M.promotionProfile(k)).map(k=>`<button type="button" class="ms-cross-platform-card" data-action="phone-new:${e(k)}" aria-label="${e(k)}">${platformMark(k)}<strong>${e(k)}</strong><small>${e(platformDescription(k))}</small><span class="ms-choice-arrow" aria-hidden="true">›</span></button>`).join('')}</div>`,'',{lesson:false,simpleGuide:true,mobileSheet:true});}
function crossChecks(d,text=M.publicCaption(d)){const check=M.crossCompatibility(d.kind,d.post,text),size=window.DTRMSArt.formats[d.post.postFormat];return '<div class="ms-cross-checks"><strong>'+e(size?size.join(' × ')+' px · '+(isMusicKind(d.kind)?'Video cover':'Artwork'):'Check format')+'</strong><p>'+e(check.issue||check.notes.join(' '))+'</p>'+(d.shopTrackingReset?'<p class="ms-muted">The previous platform’s shop tracking tag has been removed. Use Track shop orders in the campaign to copy a verified link for this platform.</p>':'')+'</div>';}
function crossAIButton(i){return writing().length?btn('Improve caption with AI','cross-ai:'+i,'quiet')+'<small class="ms-muted">Optional: sends this caption and campaign details to configured AI.</small>':'';}
async function crossRewrite(index){
 const ref=modal,x=c(),multi=index!=='single',i=Number(index),candidate=multi?ref?.crossCandidates?.[i]:ref?.crossCandidate,form=root.querySelector(multi?'#ms-cross-multiple':'#ms-cross-platform'),target=form?.elements[multi?'caption'+i:'text'];
 if(!candidate||!target||!x||aiBusy||ref.crossBusy||!writing().length)return;
 const before=target.value,post=candidate.post,source=x.drafts.find(d=>d.id===ref.crossSource);if(!source)return;
 aiBusy=true;const popup=aiProgressPopup('Adapting your caption','Preparing platform-specific wording…',null,true);
 try{const ctx={...M.context(x,brand(),candidate.kind==='Instagram post'?'instagram_post':'platform_post'),draftKind:candidate.kind,postTone:post.postTone,postPhase:post.postPhase,postDetail:post.postDetail,link:post.postLink,sourceCaption:String(before===M.publicCaption(candidate)?M.publicCaption(source)||before:before).slice(0,2200)};
 const result=await guidedAI(ctx,ref,v=>M.cleanAICaption(v,candidate.kind,post.postPhase),popup.status,[]);
 if(modal!==ref||!target.isConnected){popup.dispose();return;}
 if(!result||target.value!==before){popup.finish(false,'Your wording is unchanged','The local adapted caption is still available.');return;}
 const next=M.crossCaption(x,source,candidate.kind,post,result.value);
 if(M.crossCompatibility(candidate.kind,post,next).issue){popup.finish(false,'Your wording is unchanged','The AI version did not pass compatibility checks.');return;}
 if(await popup.choose('Review the adapted wording',result.model,next)&&modal===ref&&target.value===before){target.value=next;target.dispatchEvent(new Event('input',{bubbles:true}));target.focus();}
 }catch(ex){if(modal===ref)popup.finish(false,'AI adaptation unavailable','Your existing local caption is unchanged. '+ex.message);else popup.dispose();}finally{aiBusy=false;}
}
function crossPlatformButton(x,d,style='quiet'){
 return x&&M.crossPlatformTargets(d).length?btn('Use on another platform','cross-platform:'+x.id+'|'+d.id,style):'';
}
async function crossPlatformOpen(arg){
 if(busy||dirty||err||publishingBusy||mediaSaving||modal?.reuseBusy||modal?.crossBusy){studioAlert('Finish saving or publishing first.');return;}
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),source=x?.drafts.find(z=>z.id===did),targets=M.crossPlatformTargets(source);
 if(!targets.length){studioAlert('Open an approved image post to reuse its design and wording.');return;}
 if(!await close(true))return;
 current=cid;
 const descriptions={'Instagram post':'Reuse your image and caption','Facebook post':'Reuse your image and caption','Instagram / Facebook Story':'Resize artwork for a vertical Story','TikTok video':'Create a vertical video using the same design and caption'};
 show('Use on another platform',`<div class="ms-publish-context"><strong>${e(source.kind)}</strong><small>${e(x.name)}</small></div><p>Choose where to use this saved post next.</p><div class="ms-cross-platform-grid ms-platform-choice-grid">${targets.map(kind=>`<button type="button" class="ms-cross-platform-card" data-action="cross-target:${e(kind)}">${platformMark(kind)}<strong>${e(kind)}</strong><small>${e(descriptions[kind])}</small><span class="ms-choice-arrow" aria-hidden="true">›</span></button>`).join('')}</div><p class="ms-muted">Your original and any previous posts stay unchanged.</p>`,btn('Choose multiple platforms','cross-multiple:'+cid+'|'+did,'primary')+btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,mobileSheet:true,crossSource:did,crossCampaign:cid});
}
async function crossMultipleOpen(arg){
 if(busy||dirty||err||publishingBusy||mediaSaving||modal?.crossBusy)return;
 const [cid,did,mode]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),source=x?.drafts.find(d=>d.id===did),targets=M.crossPlatformTargets(source);
 if(!targets.length||!await close())return;
 current=cid;
 const recommended=(mode==='recommended'||(front&&calendarLoaded&&!calendarLimited))?M.recommendedReuseTargets(x,source,calendarRecords,calendarLoaded,calendarLimited):[],candidates=targets.map(kind=>M.crossPlatformDraft(x,brand(x),source,kind));
 if(mode==='recommended'&&!recommended.length){studioAlert('This recommendation has changed. Check the saved campaign content before creating another copy.');return;}
 show('Create once, publish everywhere',`<div class="ms-publish-context"><strong>${e(x.name)}</strong><small>Using your saved ${e(source.kind.toLowerCase())}</small></div><form id="ms-cross-multiple"><p>${recommended.length?'Studio has selected the missing formats. You can change the selection before saving.':'Select the platforms you want. Check or edit each caption here, then save them together.'}</p><p class="ms-cross-selection" data-cross-selection role="status"></p><div class="ms-multi-platforms">${candidates.map((d,i)=>{const count=x.drafts.filter(z=>z.kind===d.kind).length;return `<section class="ms-multi-platform" data-cross-index="${i}">${platformSelection(d.kind,i,recommended.includes(d.kind),platformDescription(d.kind)+(count?' · '+count+' saved version(s)':'')+(recommended.includes(d.kind)?' · Recommended':''))}<div data-cross-detail hidden><div data-cross-image class="ms-reuse-preview"><p role="status">Preparing artwork…</p></div>${area('Caption','caption'+i,M.publicCaption(d),'maxlength="2200" rows="5"')}${crossChecks(d)}${crossAIButton(i)}${d.kind==='Instagram post'?'<small>Check your profile link if referring people to it.</small>':d.kind.includes('Story')?'<small>Add a link sticker when sharing if needed.</small>':isMusicKind(d.kind)?'<small>Reuse the artwork and wording, then add your music or finished video.</small>':''}</div></section>`;}).join('')}</div><p class="ms-muted">Check release dates. New copies are saved separately; nothing is published yet.</p><p id="ms-cross-multiple-status" role="status"></p><button type="submit" class="ms-btn primary" disabled>Save &amp; continue</button></form>`,btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,crossSource:did,crossCampaign:cid,crossCandidates:candidates,crossMedia:{}});
 crossMultipleUpdate(root.querySelector('#ms-cross-multiple'));
}
function crossMultipleUpdate(f){
 const ref=modal;if(!ref?.crossCandidates||!f)return;
 const selected=[...f.querySelectorAll('[name="platform"]:checked')].map(el=>Number(el.value));
 for(const section of f.querySelectorAll('[data-cross-index]')){
  const i=Number(section.dataset.crossIndex),detail=section.querySelector('[data-cross-detail]'),chosen=selected.includes(i);detail.hidden=!chosen;
  if(!chosen&&ref.crossMedia[i]==='error')delete ref.crossMedia[i];if(chosen&&!ref.crossMedia[i])crossMultiplePreview(ref,f,i,section);
 }
 const button=f.querySelector('button[type="submit"]'),selection=f.querySelector('[data-cross-selection]');button.disabled=!!ref.crossBusy||!selected.length||selected.some(i=>ref.crossMedia[i]!=='ready');
 if(selection){
 const pending=selected.filter(i=>ref.crossMedia[i]==='loading').length,failed=selected.some(i=>ref.crossMedia[i]==='error');
 selection.textContent=selected.length?selected.length+' platform'+(selected.length===1?'':'s')+' selected — '+(failed?'retry the unavailable artwork below.':pending?'preparing artwork ('+pending+' remaining)…':'review the artwork and wording below.'):'Choose at least one platform.';
 }
}
async function crossMultiplePreview(ref,f,i,section){
 ref.crossMedia[i]='loading';const host=section.querySelector('[data-cross-image]');
 try{
  const x=state.campaigns.find(z=>z.id===ref.crossCampaign),cv=await savedPostCanvas(x,ref.crossCandidates[i]);if(modal!==ref){cv.width=cv.height=1;return;}
  const image=previewThumbnail(cv,true);
  host.innerHTML='<img class="ms-pub-preview" alt="Adapted artwork preview" src="'+e(image)+'">';ref.crossMedia[i]='ready';
 }catch(ex){if(modal===ref){host.textContent='Artwork unavailable. Deselect and select again to retry. '+ex.message;ref.crossMedia[i]='error';}}
 finally{if(modal===ref&&f.isConnected)crossMultipleUpdate(f);}
}
async function saveCrossMultiple(f){
 const ref=modal,x=c(),source=x?.drafts.find(z=>z.id===ref?.crossSource),s=f.querySelector('#ms-cross-multiple-status');
 if(!ref?.crossCandidates||!source||x.id!==ref.crossCampaign||ref.crossBusy||busy||dirty||err||calendarBusy||publishingBusy)return;
 const selected=[...f.querySelectorAll('[name="platform"]:checked')].map(el=>Number(el.value));
 if(!selected.length||selected.some(i=>ref.crossMedia[i]!=='ready'))return;
 const choices=selected.map(i=>({kind:ref.crossCandidates[i].kind,text:f.elements['caption'+i].value}));
 const drafts=M.crossPlatformBatch(x,brand(),source,choices);
 if(!drafts){s.textContent='Check each selected caption, including release timing and length.';return;}
 if(x.drafts.length+drafts.length>100){s.textContent='Draft limit reached. Select fewer platforms.';return;}
 ref.crossBusy=true;const controls=[...f.querySelectorAll('input,textarea,button')];controls.forEach(el=>el.disabled=true);
 try{
  s.textContent='Checking publishing records…';const r=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(r);
  const block=M.reusePublishingBlock(x,source,drafts.map(d=>d.kind),calendarRecords,calendarLoaded,calendarLimited);
  if(block){s.textContent=block;return;}if(busy||dirty||err||publishingBusy){s.textContent='Finish saving or publishing before continuing.';return;}
  x.drafts.push(...drafts);delete x.checked.c1;delete x.done.content;delete f.dataset.edited;
  await close(true);await confirmedChange(()=>{current=x.id;activeBatch=drafts[0].batchId;go('batch');});
 }catch(ex){if(modal===ref)s.textContent=ex.message;}
 finally{ref.crossBusy=false;if(f.isConnected){controls.forEach(el=>el.disabled=false);crossMultipleUpdate(f);}}
}
// Reuse has already been approved and saved. Respect an explicit phone preference
// without another method picker; Buffer still requires an explicit final submit.
async function continueReusedPost(x,d,prepared=null){
 const arg=x.id+'|'+d.id,method=M.publishingPreference(d.kind,M.businessPublishingMethods(state,x));
 if(front&&preferredPublishRoute(d,x)==='phone'){await phonePrepareShare(d.id,x.id);return;}
 if(M.publishingMethods(d,calendarRecords,x.id,calendarLoaded,calendarLimited).server&&method!=='Use my phone'&&method!=='Remind me later'&&(!state.businessProfile||method==='Schedule through Buffer')){await phoneStartScheduling(arg,true,prepared);return;}
 await publishingChoice(arg);
}
async function flowQuickPublish(arg){
 const [cid,did]=arg.split('|'),x=state.campaigns.find(z=>z.id===cid),d=x?.drafts.find(z=>z.id===did);
 if(!d||!await close())return;
 const method=M.publishingPreference(d.kind,M.businessPublishingMethods(state,x));
 if(preferredPublishRoute(d,x)==='phone'){await phonePrepareShare(did,cid);return;}
 if(d.crossBatch&&M.publishingMethods(d,calendarRecords,cid,calendarLoaded,calendarLimited).server&&method!=='Use my phone'&&method!=='Remind me later'&&(!state.businessProfile||method==='Schedule through Buffer'))await phoneStartScheduling(arg,true);
 else await publishingChoice(arg);
}
async function crossPlatformTarget(kind){
 const x=c(),source=x?.drafts.find(d=>d.id===modal?.crossSource),candidate=M.crossPlatformDraft(x,brand(),source,kind);
 if(!candidate||modal?.crossCampaign!==x?.id)return;
 const video=isMusicKind(kind),story=kind==='Instagram / Facebook Story',caption=M.publicCaption(candidate),same=x.drafts.filter(d=>d.kind===kind).length;
 const tip=video?'Add your music or a finished video next.':story?'Add a link sticker in your social app if needed.':kind==='Instagram post'?'Check that your profile has the intended destination link.':'Your destination URL can be included in the caption.';
 show(kind,`<div class="ms-publish-context"><strong>${e(x.name)}</strong><small>Reused from ${e(source.kind)}</small></div>${same?'<p class="ms-muted">You have '+same+' saved '+e(kind.toLowerCase())+' version(s). This creates a separate copy.</p>':''}<form id="ms-cross-platform"><div id="ms-cross-preview" class="ms-reuse-preview"><p role="status">Preparing artwork…</p></div>${area('Caption','text',caption,'required maxlength="2200" rows="6"')}${crossChecks(candidate)}${crossAIButton('single')}<p class="ms-muted">${e(tip)} Check release dates before continuing.</p><p id="ms-cross-status" role="status"></p><button type="submit" class="ms-btn primary" disabled>${video?'Continue to video':story?'Continue to sharing':'Continue to publishing'}</button></form>`,btn('Choose another platform','cross-platform:'+x.id+'|'+source.id,'quiet')+btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,crossSource:source.id,crossCampaign:x.id,crossKind:kind,crossCandidate:candidate});
 const ref=modal;try{const cv=await savedPostCanvas(x,candidate);if(modal!==ref){cv.width=cv.height=1;return;}
 ref.crossPrepared={image:cv.toDataURL('image/png'),preview:previewThumbnail(cv)};cv.width=cv.height=1;
 root.querySelector('#ms-cross-preview').innerHTML='<img class="ms-pub-preview" alt="Adapted artwork" src="'+e(ref.crossPrepared.image)+'">';
 root.querySelector('#ms-cross-platform button[type=submit]').disabled=false;
 }catch(ex){if(modal===ref)root.querySelector('#ms-cross-status').textContent='Could not open saved artwork. '+ex.message;}
}
async function saveCrossPlatform(f,values){
 const ref=modal,x=c(),source=x?.drafts.find(d=>d.id===ref?.crossSource),kind=ref?.crossKind;
 if(!ref?.crossPrepared||ref.crossBusy||!source||x.id!==ref.crossCampaign||busy||dirty||err||calendarBusy||publishingBusy)return;
 const d=M.crossPlatformDraft(x,brand(),source,kind),s=f.querySelector('#ms-cross-status');
 if(!d)return;if(x.drafts.length>=100){s.textContent='Draft limit reached.';return;}
 const text=String(values.text||'').trim(),issue=M.crossCompatibility(kind,d.post,text).issue;
 if(!text||text.length>2200||issue){s.textContent=issue||'Enter a caption of up to 2,200 characters.';return;}
 const video=isMusicKind(kind);
 if(video)d.videoCaption=text;else d.text=text;
 ref.crossBusy=true;const send=f.querySelector('button[type=submit]');send.disabled=true;
 try{
  s.textContent='Checking publishing records…';const r=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(r);
  // Never create a second copy while an earlier attempt for the same target
  // from this source is unresolved. Known published copies remain separate.
  const block=M.reusePublishingBlock(x,source,[kind],calendarRecords,calendarLoaded,calendarLimited);
  if(block){s.textContent=block;return;}if(busy||dirty||err||publishingBusy){s.textContent='Finish saving or publishing before continuing.';return;}
  d.id=M.id();d.approved=!video;const prepared=ref.crossPrepared;x.drafts.push(d);delete x.checked.c1;delete x.done.content;
  delete f.dataset.edited;await close(true);
  await confirmedChange(()=>{if(video){instagramForm(d,kind,true);modal.phoneIndividual=true;return;}continueReusedPost(x,d,prepared);});
 }catch(ex){if(modal===ref)s.textContent=ex.message;}finally{ref.crossBusy=false;if(send.isConnected)send.disabled=false;}
}
function reusePreviewDispose(ref){if(ref?.reuseVideoUrl){URL.revokeObjectURL(ref.reuseVideoUrl);ref.reuseVideoUrl='';}}
async function reuseQuickChoice(id){
 const x=c(),d=x?.drafts.find(z=>z.id===id);if(!d||!M.promotionProfile(d.kind)||d.contactId)return;
 const video=isMusicKind(d.kind),ready=M.postReady(d),modify=btn('Modify','reuse-modify:'+id,'quiet');
 show('Reuse this post',`<div class="ms-publish-context"><strong>${e(d.kind)}</strong><small>${e(x.name)}</small></div><div class="ms-reuse-preview"><div id="ms-reuse-media"><p role="status">Opening saved media…</p></div><p class="ms-pub-caption">${e(M.publicCaption(d)||'No public caption yet.')}</p></div><p class="ms-muted">Send as is keeps the saved wording and artwork; Modify lets you edit first. A separate version is created, with no automatic publication. Check any dates in the content.</p><p id="ms-reuse-status" role="status"></p>`,(ready?btn('Send as is','reuse-as-is:'+id,'primary','disabled'):'') +modify+crossPlatformButton(x,d)+btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,reuseId:id,reuseCampaign:x.id});
 const ref=modal;try{
  const media=root.querySelector('#ms-reuse-media');
  if(video){if(!d.videoId)throw Error('No saved video. Choose Modify.');const blob=await window.DTRMSAV.load(request,d.videoId);if(modal!==ref)return;ref.reusePrepared={clip:blob};ref.reuseVideoUrl=URL.createObjectURL(blob);media.innerHTML='<video class="ms-pub-preview" controls playsinline src="'+e(ref.reuseVideoUrl)+'"></video>';}
  else{const cv=await savedPostCanvas(x,d);if(modal!==ref)return;ref.reusePrepared={image:cv.toDataURL('image/png'),preview:previewThumbnail(cv)};media.innerHTML='<img class="ms-pub-preview" alt="Post artwork" src="'+e(ref.reusePrepared.image)+'">';cv.width=cv.height=1;}
  ref.reuseReady=true;const b=root.querySelector('[data-action="reuse-as-is:'+id+'"]');if(b)b.disabled=false;
 }catch(ex){if(modal===ref)root.querySelector('#ms-reuse-status').textContent='Media could not be opened. Choose Modify to check it.';}
}
function copyReuseDraft(source,approved){
 const d=JSON.parse(JSON.stringify(source));d.id=M.id();d.reusedFrom=source.id;d.approved=approved;d.packageDate='';d.resumeStep='';
 for(const key of ['manualPublishedOn','manualHandoffAt','manualReminderAt','batchId','batchLabel','batchAudience','batchMaster','batchWaiting'])delete d[key];
 if(!approved&&isMusicKind(d.kind))d.videoApproved=false;
 return d;
}
async function reuseAsIs(id){
 const ref=modal,x=c(),source=x?.drafts.find(z=>z.id===id);
 if(!ref?.reuseReady||ref.reuseId!==id||ref.reuseCampaign!==x?.id||!source||!M.postReady(source)||busy||dirty||err||publishingBusy||calendarBusy||ref.reuseBusy)return;
 if(x.drafts.length>=100){studioAlert('Draft limit reached.');return;}
 const b=root.querySelector('[data-action="reuse-as-is:'+id+'"]'),s=root.querySelector('#ms-reuse-status');ref.reuseBusy=true;if(b)b.disabled=true;
 try{
  s.textContent='Checking saved publishing records…';const data=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(data);
  const block=M.reusePublishingBlock(x,source,[source.kind],calendarRecords,calendarLoaded,calendarLimited);
  if(block){s.textContent=block;return;}if(busy||dirty||err||publishingBusy){s.textContent='Finish saving or publishing before continuing.';return;}
  const prepared=ref.reusePrepared,d=copyReuseDraft(source,true);x.drafts.push(d);delete x.checked.c1;delete x.done.content;await close(true);
  await confirmedChange(()=>continueReusedPost(x,d,prepared));
 }catch(ex){if(modal===ref)s.textContent=ex.message;}finally{ref.reuseBusy=false;if(b?.isConnected)b.disabled=false;}
}
async function reuseModify(id){
 const ref=modal,x=c(),source=x?.drafts.find(z=>z.id===id);if(!ref||!source||busy||dirty||err||ref.reuseBusy||ref.quickBusy||publishingBusy||calendarBusy||sessionMismatch)return;
 reusePreviewDispose(ref);
 if(!isMusicKind(source.kind)){quickPostForm(id,true);return;}
 if(x.drafts.length>=100){studioAlert('Draft limit reached.');return;}
 const status=root.querySelector('#ms-reuse-status'),button=root.querySelector('[data-action="reuse-modify:'+id+'"]');if(!status)return;
 ref.quickBusy=true;if(button)button.disabled=true;
 try{
  status.textContent='Checking saved publishing records…';const data=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(data);const block=M.quickPostBlock(x,source,true,calendarRecords,calendarLoaded,calendarLimited);if(block){status.textContent=block;return;}
  if(busy||dirty||err||publishingBusy||sessionMismatch){status.textContent='Finish saving or publishing before continuing.';return;}
  const d=copyReuseDraft(source,false);x.drafts.push(d);delete x.checked.c1;delete x.done.content;await close(true);
  await confirmedChange(()=>{instagramForm(d,d.kind,true);modal.phoneIndividual=true;});
 }catch(ex){if(modal===ref)status.textContent=ex.message||'Publishing records could not be checked.';}
 finally{ref.quickBusy=false;if(button?.isConnected)button.disabled=false;}
}
function quickPostForm(id,copy){
 const x=c(),d=x?.drafts.find(z=>z.id===id);if(!d||!M.promotionProfile(d.kind)||isMusicKind(d.kind)||d.contactId)return;
 const hasReceipt=calendarRecords.some(r=>r.campaign===x.id&&r.draft===d.id);
 if(!copy&&(d.approved||hasReceipt||d.manualPublishedOn||d.manualHandoffAt||M.manualReminder(d)||!calendarLoaded||calendarLimited))copy=true;
 const o=M.promotionOptions(x,d,d.kind);
 show(copy?'Reuse this post':'Make quick changes',`<p>${copy?'Create a separate draft using the same artwork. Choose a new suggested day if needed. Your original stays unchanged.':'Change the saved draft without opening the artwork editor.'} Check any dates mentioned in the wording as well as the suggested publishing day.</p><form id="ms-quick-post">${area('Post wording','text',d.text,'required maxlength="2200" rows="7"')}${field('Destination URL','link',o.postLink,'url','maxlength="1000"')}${field('Suggested publishing day','date',copy?'':d.packageDate||'','date')}${select('Promotion timing','phase',M.instagramPhases,o.postPhase)}${front?'<details class="ms-quick-preview"><summary>Preview wording</summary><p id="ms-quick-caption">'+e(d.text)+'</p></details>':''}<p class="ms-muted">A changed URL replaces only the matching full link in the wording when saved. If removing a link, remove it from the wording too. Changing the date does not reschedule Buffer. Text inside an uploaded image must be checked separately. Use Save & publish to approve these changes and continue.</p><p id="ms-quick-status" role="status"></p>${submit(copy?'Save new version':'Save changes')}<button type="submit" class="ms-btn quiet" name="quickPublish" value="yes">Save &amp; publish</button></form>`,btn('Cancel','close','text-link'),{lesson:false,simpleGuide:true,quickCampaign:x.id,quickId:d.id,quickCopy:copy,quickLink:o.postLink});
}
async function saveQuickPost(f,d){
 const ref=modal,x=c(),source=x?.drafts.find(z=>z.id===ref?.quickId),copy=ref?.quickCopy,status=f.querySelector('#ms-quick-status');
 if(!ref||!source||ref.quickCampaign!==x.id||ref.quickBusy)return;
 if(busy||dirty||err||publishingBusy||calendarBusy||sessionMismatch){status.textContent='Finish saving or checking publishing records first.';return;}
 if(copy&&x.drafts.length>=100){status.textContent='Draft limit reached.';return;}
 const value=M.quickPost(x,source,d);if(!value){status.textContent='Check the date, public URL and wording.';return;}
 if(d.quickPublish==='yes'){const issue=M.draftCaptionIssue(value);if(issue){status.textContent=issue;return;}value.approved=true;}
 ref.quickBusy=true;const controls=[...f.querySelectorAll('button,input,textarea,select')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);
 try{
  status.textContent='Checking saved publishing records…';const data=await request('dtrms_pub_calendar',{revision:String(state.revision||0)});if(modal!==ref)return;
  applyCalendarSnapshot(data);
  const block=M.quickPostBlock(x,source,copy,calendarRecords,calendarLoaded,calendarLimited);if(block){status.textContent=block;return;}
  if(busy||dirty||err||publishingBusy||sessionMismatch){status.textContent='Finish saving or publishing before continuing.';return;}
  const savedId=copy?M.id():source.id;if(copy)x.drafts.push({...value,id:savedId,reusedFrom:source.id});else {Object.assign(source,value);if(source.batchId)source.batchWaiting=false;}
  delete x.checked.c1;delete x.done.content;await close(true);await confirmedChange(()=>d.quickPublish==='yes'?publishingChoice(x.id+'|'+savedId):show(copy?'New version saved':'Changes saved','<p>Your post is saved as an unapproved draft. Review the wording and artwork before publishing.</p>',front?btn('Review my saved post','phone-preview:'+savedId,'primary')+btn('Return to my posts','close','text-link'):btn('Return to my posts','close','primary'),{lesson:false,simpleGuide:true}));
 }catch(ex){if(modal===ref)status.textContent=ex.message||'Publishing records could not be checked.';}
 finally{ref.quickBusy=false;if(f.isConnected)controls.forEach(([el,disabled])=>el.disabled=disabled);}
}
function draftLibrary(x){
 const card=d=>{const social=!!M.promotionProfile(d.kind),video=isMusicKind(d.kind),protectedPost=d.approved||d.manualPublishedOn||!calendarLoaded||calendarRecords.some(r=>r.campaign===x.id&&r.draft===d.id),ready=social?M.postReady(d):d.approved,status=ready?'Approved':d.approved&&video?'Video review required':'Needs review';
 return `<article class="ms-draft-card"><div class="ms-draft-card-head"><strong>${e(d.kind)}</strong><span class="ms-draft-state ${ready?'ready':'pending'}">${e(status)}</span></div><small>${d.packageDate?'Suggested: '+e(date(d.packageDate)):'No suggested date'}${d.reusedFrom?' · Adapted from another post':''}</small><p>${e(String((social?M.publicCaption(d):d.text)||'').slice(0,130))}${String(d.text||'').length>130?'…':''}</p><div class="ms-draft-card-actions">${social?'<div class="ms-draft-preview" data-preview-id="'+e(d.id)+'"><button type="button" class="ms-btn quiet ms-preview-toggle" aria-expanded="false">Preview post</button><div class="ms-preview-pop" hidden><canvas aria-label="Saved artwork preview"></canvas><p class="ms-preview-status" role="status"></p><p class="ms-preview-caption">'+e(M.publicCaption(d)||'')+'</p></div></div>':''}${btn(ready||!d.packageDate?'Open':'Review draft',d.packageDate?'review-draft:'+d.id:'draft-edit:'+d.id,'primary')}${social&&!d.contactId?btn('Reuse post','quick-copy:'+d.id,'text-link')+crossPlatformButton(x,d,'text-link')+(!video&&!protectedPost?btn('Quick edit','quick-edit:'+d.id,'text-link'):''):''}${ready&&M.reuseTargets(x,d,brand()).length?btn('Adapt for other platforms','reuse-post:'+d.id,'text-link'):''}${social&&!ready?btn('Full editor','draft-edit:'+d.id,'text-link'):''}</div></article>`;};
 return M.draftGroups(x).map(g=>`<section class="ms-draft-group"><h4>${e(g.label)} <small>${g.items.length} post(s)</small></h4><div class="ms-draft-grid">${g.items.map(card).join('')}</div></section>`).join('')||'<p>No drafts yet.</p>';
}
async function showDraftPreview(el,open){
 const box=el.querySelector('.ms-preview-pop'),button=el.querySelector('.ms-preview-toggle');if(!box||!button)return;box.hidden=!open;button.setAttribute('aria-expanded',String(open));if(!open||el.dataset.previewLoaded)return;el.dataset.previewLoaded='loading';const x=c(),d=x?.drafts.find(p=>p.id===el.dataset.previewId),status=box.querySelector('.ms-preview-status'),canvas=box.querySelector('canvas');if(!d||!M.promotionProfile(d.kind))return;
 try{status.textContent='Opening saved artwork…';const o=M.promotionOptions(x,d,d.kind),A=window.DTRMSArt,image=d.imageId?(await loadMedia(d.imageId)).image:null;if(!el.isConnected)return;const design={...A.defaults(x,brand(x)),format:o.postFormat,theme:o.postTheme,fit:o.postImageFit,cta:M.promotionArtworkCTA(x,o.postPhase)};if(image&&o.postImageMode==='Image only')A.drawImageOnly(canvas,o.postFormat,o.postTheme,image,o.postImageFit);else A.draw(canvas,design,image,await campaignLogo(x));if(!el.isConnected)return;canvas.hidden=false;status.textContent=isMusicKind(d.kind)?'Cover preview — open draft to watch saved video.':'Artwork and wording preview';el.dataset.previewLoaded='yes';}catch(ex){if(el.isConnected){status.textContent='Saved artwork could not be opened. Open the draft to investigate.';canvas.hidden=true;delete el.dataset.previewLoaded;}}
}
root.addEventListener('pointerover',ev=>{if(ev.pointerType!=='mouse')return;const el=ev.target.closest('.ms-draft-preview');if(el&&!el.contains(ev.relatedTarget))showDraftPreview(el,true);});
root.addEventListener('pointerout',ev=>{const el=ev.target.closest('.ms-draft-preview');if(el&&!el.contains(ev.relatedTarget)&&el.dataset.pinned!=='yes')showDraftPreview(el,false);});
root.addEventListener('click',ev=>{const b=ev.target.closest('.ms-preview-toggle');if(!b)return;const el=b.closest('.ms-draft-preview'),pin=el.dataset.pinned!=='yes';el.dataset.pinned=pin?'yes':'no';showDraftPreview(el,pin);});
function content(x){
 const saved=panel(`Saved drafts (${x.drafts.length})`,`<p>Grouped by campaign timing. Hover over Preview post or tap to expand the artwork and wording.</p><div id="ms-saved-drafts" tabindex="-1">${draftLibrary(x)}</div>`);
 const individual=panel('Choose what to create',`<p>Choose a channel only if you want to create something outside your suggested package.</p><div class="ms-promotion-tiles">${M.kinds.filter(k=>M.promotionProfile(k)).map(k=>`<div class="ms-promotion-tile"><strong>${e(k)}</strong><p>${e(M.promotionProfileFor(x,k).tip)}</p>${btn(k,'draft:'+k,'primary')}</div>`).join('')}</div><div class="ms-links">${M.kinds.filter(k=>!M.promotionProfile(k)).map(k=>btn(k,'draft:'+k)).join('')}</div>`);
 return packagePanel(x)+saved+campaignTools('Create an individual post or use additional tools',individual+assistantCard('content')+panel('Promotional artwork studio','<p>Create branded graphics and export them for your social channels.</p>'+btn('Open artwork studio','step:artwork','primary'))+submissionPanel(x))+campaignTools('Publishing setup and calendar',panel('Social publishing','<p>Save and approve a supported post before scheduling it. You stay in control of publication.</p>'+btn('Set up free publishing','pub-setup')+btn('Open publishing calendar','nav:publishing','primary')))+tasks(x,'content')+stepEnd(x,'content');
}

function showWritingFailure(status,failures){
 if(!status)return;status.textContent='AI could not prepare a usable answer. Your existing wording is safe.';recoveryInline(status,'ai','');
 const old=status.parentElement.querySelector('[data-writing-details]');if(old)old.remove();
 const d=document.createElement('details');d.dataset.writingDetails='1';const sum=document.createElement('summary'),p=document.createElement('p');sum.textContent='See which AI services were tried';p.textContent=failures.length?failures.join(' | '):'No enabled writing provider has available allowance.';d.append(sum,p);status.after(d);
}

function videoDirection(ref=modal){return window.DTRMSMusic.validateDirection(ref?.music?.direction);}
function directionSummary(ref=modal){
 const host=root.querySelector('#ms-director-result');if(!host)return;const d=videoDirection(ref);host.hidden=!d;if(!d){host.replaceChildren();autoMusicSummary(ref);return;}
 const labels=M.isBusinessCampaign(c())?['Opening','Product / service scene','Artwork reveal','Ending']:['Opening','Music scene','Release reveal','Ending'];host.innerHTML='<strong>Creative direction applied</strong><small>'+e(ref.music.directionSource||'Saved direction')+' · '+e(d.intensity)+' intensity · '+e(d.pacing)+'</small><ol>'+d.styles.map((s,i)=>'<li>'+e(labels[i])+': <strong>'+e(s)+'</strong></li>').join('')+'</ol>'+btn('Use a single style instead','music-direction-clear','text-link');autoMusicSummary(ref);
}
function applyVideoDirection(ref,d,source){
 const f=root.querySelector('#ms-draft-form');if(modal!==ref||!f||!ref.music)return;
 resetVideoPreviews(ref);ref.music.direction=d;ref.music.directionSource=source;root.querySelector('#ms-music-style').value=d.styles[0];root.querySelector('#ms-music-intensity').value=d.intensity;videoStyleDescription();directionSummary(ref);f.dataset.edited='1';f.elements.approved.checked=false;f.elements.videoApproved.checked=false;
 invalidateRenderedVideo('Creative direction changed.',ref);
}
async function recommendVideoDirection(localOnly=false){
 const ref=modal,m=ref?.music,f=root.querySelector('#ms-draft-form'),x=c();if(!m?.audio||!f||!x||wizardBusy())return;
 const engine=window.DTRMSMusic;stopMotionPreview(ref);musicUpdateClip(ref,false);const clip=m.clip,analysis=engine.analyseClip(m.audio.getChannelData(0),m.audio.sampleRate,clip.start,clip.length),summary=engine.audioSummary(analysis,clip.length),local=M.businessVideoDirection(x)||engine.localDirection(x.genre||x.type,summary),queue=localOnly?[]:M.aiOrder(writing());
 if(!queue.length){applyVideoDirection(ref,local,'Local recommendation');studioAlert('Creative direction ready. Review the four scene styles and preview your video. No AI request was needed.');return;}
  if(modal!==ref||ref.music!==m)return;aiBusy=true;const popup=aiProgressPopup('Designing your music video','Choosing scene styles…',null,true),failures=[];
 try{const ctx={action:'video_direction',name:String(x.name||'').slice(0,120),genre:String(x.genre||x.type||'').slice(0,150),audience:String(x.drafts.find(d=>d.id===ref.draftId)?.batchAudience??x.audience??'').slice(0,500),audio:summary,businessType:x.businessType||'',silent:m.silent===true};const result=await guidedAI(ctx,ref,engine.parseDirection,popup.status,failures);
 if(modal!==ref||ref.music!==m||!f.isConnected){popup.dispose();return;}
 const d=result?.value||local,source=result?'AI recommendation · '+result.model:'Local recommendation · AI unavailable';applyVideoDirection(ref,d,source);popup.finish(true,'Your creative direction is ready',result?(result.switched?'Switched to an available AI.':'Preview your video style.'):'AI unavailable. Local direction applied.',result?.model||'Local recommendation',root.querySelector('[data-action="music-style-preview"]'));
 }catch(ex){if(modal===ref&&ref.music===m){applyVideoDirection(ref,local,'Local recommendation · AI unavailable');popup.finish(true,'Local creative direction ready','AI was unavailable. A free local recommendation has been applied instead.');}else popup.dispose();}finally{aiBusy=false;}
}
function clearVideoDirection(ref=modal){if(!ref?.music)return;resetVideoPreviews(ref);delete ref.music.direction;delete ref.music.directionSource;directionSummary(ref);videoStyleDescription();invalidateRenderedVideo('Creative direction changed.',ref);const f=root.querySelector('#ms-draft-form');if(f){f.dataset.edited='1';f.elements.approved.checked=false;f.elements.videoApproved.checked=false;}}
function videoStyleDescription(){const el=root.querySelector('#ms-style-description'),style=root.querySelector('#ms-music-style')?.value;if(!el)return;for(const tile of root.querySelectorAll('[data-action^="music-style-pick:"]'))tile.setAttribute('aria-pressed',String(tile.dataset.action==='music-style-pick:'+style));el.textContent=({'Underground cinematic':'Full-screen moving tunnel, a separate release reveal and clean end card.','High energy':'Full-screen neon ribbons and light trails, with a separate release reveal.','Release showcase':'A more restrained, artwork-focused promotional video.','Old-school jungle':'Retro geometric tunnel, scanline texture and jungle-inspired colours.','Liquid Chrome':'Full-screen flowing water and liquid-metal reflections in electric blue and turquoise.','Prism Tide':'Iridescent teal, lilac and magenta ripple through flowing water.','Prismatic Ink':'Saturated colour pigments fold and swirl like ink in liquid.','Cosmic Bloom':'Layered nebula clouds, luminous colour and drifting stars.','Aurora Flow':'Soft, flowing emerald and violet curtains of light.','Ocean Caustics':'Shimmering underwater light, refracted turquoise waves and moving pools of illumination.','Liquid Marble':'Bold swirling pigments and fine luminous veins, like flowing coloured marble.','Solar Nebula':'Golden plasma, rich magenta clouds and drifting stars in a glowing cosmic field.','Psychedelic Rave':'Prismatic liquid colour, bold pigment folds and a dramatic release reveal.','Acid Jungle':'Lime, electric purple and vivid acid pigments in continuous flowing folds.','Neon Dream':'Soft luminous aurora fields and fluid colour.','Fractal Energy':'Deep evolving cosmic cloud fields and star-like highlights.','Audio spectrum':'Classic artwork with an animated equaliser.','Artwork pulse':'Classic artwork with a subtle audio-reactive pulse.'})[style]||'';const plan=root.querySelector('.ms-video-plan');if(plan)plan.hidden=!window.DTRMSMusic.cinematicStyle(style);const footage=root.querySelector('.ms-footage-box');if(footage)footage.classList.toggle('ms-footage-inactive',!window.DTRMSMusic.cinematicStyle(style));const intensity=root.querySelector('#ms-intensity-control');if(intensity)intensity.hidden=!videoDirection()?.styles.some(s=>window.DTRMSMusic.richStyles.includes(s))&&!window.DTRMSMusic.richStyles.includes(style);stopMotionPreview(modal);const frames=root.querySelector('#ms-video-frames');if(frames){frames.hidden=true;frames.replaceChildren();}}
root.addEventListener('toggle',event=>{
 const options=event.target;if(!options.matches?.('#ms-video-advanced')||!options.closest('#ms-draft-form'))return;
 if(!options.open){resetVideoPreviews(modal);return;}
 const music=window.DTRMSMusic;if(!music?.paintStyleSample)return;
 for(const canvas of options.querySelectorAll('[data-style-sample][hidden]')){
  if(music.paintStyleSample(canvas,canvas.dataset.styleSample))canvas.hidden=false;
 }
},true);
function previewMusicStyle(){const ref=modal,f=root.querySelector('#ms-draft-form'),host=root.querySelector('#ms-video-frames'),cover=root.querySelector('#ms-instagram-canvas');if(!ref?.instagram||!f||!host||!cover||wizardBusy())return;if(!host.hidden){clearVideoStills();return;}stopMotionPreview(ref);const music=window.DTRMSMusic,style=root.querySelector('#ms-music-style').value,x=c(),o=instagramValues(f),duration=ref.music?.clip?.length||15,direction=videoDirection(ref),clip=ref.music?.clip,analysis=clip&&ref.music?.audio?music.analyseClip(ref.music.audio.getChannelData(0),ref.music.audio.sampleRate,clip.start,clip.length):null,plan=music.scenePlan(duration,analysis?.peaks||[],direction),clips=ref.music?.footage||[],footage=music.footagePlan(clips,plan,analysis?.peaks||[]).map(s=>({...s,frames:[clips[s.index].thumbnail]})),meta={title:x.name,brand:brand(),genre:x.genre||x.type||'',artworkMode:o.postImageMode==='Image only'?'cover':'background',date:date(x.date),cta:M.promotionArtworkCTA(x,o.postPhase)};host.replaceChildren();host.hidden=false;videoPreviewButton('music-style-preview','Hide scene previews',true);for(const [i,step] of plan.entries()){const fig=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');canvas.width=360;canvas.height=640;const time=step.start+((plan[i+1]?.start??duration)-step.start)*.65;music.frame(canvas.getContext('2d'),cover,new Uint8Array(512).fill(120),time,duration,style,ref.sceneImage||null,{plan,meta,direction,analysis,footage,artwork:ref.igImage||null,intensity:root.querySelector('#ms-music-intensity')?.value||'Balanced',seed:(ref.music?.renderSeed||0)+1});label.textContent=(M.isBusinessCampaign(x)?['Opening','Product / service scene','Artwork reveal','End card']:['Opening','Music scene','Release reveal','End card'])[i];fig.append(canvas,label);host.append(fig);}host.scrollIntoView({block:'nearest'});}
function videoPreviewButton(action,label,expanded){
 const button=root.querySelector('[data-action="'+action+'"]');
 if(button){button.textContent=label;button.setAttribute('aria-expanded',String(expanded));}
}
function clearVideoStills(){
 const host=root.querySelector('#ms-video-frames');if(host){host.hidden=true;host.replaceChildren();}
 videoPreviewButton('music-style-preview','Preview the four scenes',false);
}
function resetVideoPreviews(ref){stopMotionPreview(ref);clearVideoStills();}
function stopMotionPreview(ref){if(!ref)return;if(ref.motionPreviewFrame)cancelAnimationFrame(ref.motionPreviewFrame);ref.motionPreviewFrame=0;if(ref.previewFootage){window.DTRMSMusic.releaseFootage(ref.previewFootage);ref.previewFootage=null;}const host=root.querySelector('#ms-motion-preview');if(host)host.hidden=true;videoPreviewButton('music-motion-preview','Play animated preview',false);}
async function motionPreview(){
 const ref=modal,f=root.querySelector('#ms-draft-form'),host=root.querySelector('#ms-motion-preview'),cv=host?.querySelector('canvas'),cover=root.querySelector('#ms-instagram-canvas');if(!ref?.music?.audio||!f||!host||!cv||!cover||wizardBusy())return;
 if(ref.motionPreviewFrame){stopMotionPreview(ref);return;}
 clearVideoStills();musicUpdateClip(ref,false);const Mv=window.DTRMSMusic,m=ref.music,style=root.querySelector('#ms-music-style').value,intensity=root.querySelector('#ms-music-intensity').value,x=c(),o=instagramValues(f),clip=m.clip,analysis=Mv.analyseClip(m.audio.getChannelData(0),m.audio.sampleRate,clip.start,clip.length),direction=videoDirection(ref),plan=Mv.scenePlan(clip.length,analysis.peaks,direction),meta={title:x.name,brand:brand(),genre:x.genre||x.type||'',artworkMode:o.postImageMode==='Image only'?'cover':'background',date:date(x.date),cta:M.promotionArtworkCTA(x,o.postPhase)},settings={analysis,plan,meta,intensity,direction,artwork:ref.igImage||null,seed:(m.renderSeed||0)+1},freq=new Uint8Array(512),g=cv.getContext('2d');let last=-1;
 if(m.footage?.length){if(!Mv.cinematicStyle(style)&&!direction){studioAlert('Choose a cinematic style to include real footage.');return;}ref.footagePreparing=true;ref.footageController=new AbortController();const popup=aiProgressPopup('Preparing your preview','Extracting short excerpts from your footage on this device…',()=>ref.footageController?.abort());try{settings.footage=await Mv.prepareFootage(m.footage,plan,analysis.peaks,ref.footageController.signal,v=>popup.update(v),Mv.renderProfile('Lightweight').footage);if(!settings.footage.length)throw Error('The selected music excerpt is too short for footage.');if(modal!==ref||ref.music!==m){Mv.releaseFootage(settings.footage);popup.dispose();return;}ref.previewFootage=settings.footage;popup.dispose();}catch(ex){Mv.releaseFootage(settings.footage);if(modal===ref)popup.finish(false,'Preview could not be prepared',ex.message);else popup.dispose();return;}finally{ref.footagePreparing=false;ref.footageController=null;}}
 const started=performance.now();
 root.querySelector('#ms-music-audio')?.pause();host.hidden=false;videoPreviewButton('music-motion-preview','Stop animated preview',true);host.scrollIntoView({block:'nearest'});
 const draw=now=>{if(modal!==ref||!cv.isConnected||document.hidden||host.closest('[hidden],details:not([open])')||m.controller){if(modal===ref)stopMotionPreview(ref);return;}const t=(now-started)/1000;if(t>=clip.length){stopMotionPreview(ref);return;}if(t-last>=1/19){last=t;const energy=analysis.energy[Math.min(analysis.energy.length-1,Math.floor(t/.04))]||0;freq.fill(Math.round(energy*160));Mv.frame(g,cover,freq,t,clip.length,style,ref.sceneImage||null,settings);host.querySelector('output').textContent=Math.floor(t+1)+' / '+Math.ceil(clip.length)+' seconds';}ref.motionPreviewFrame=requestAnimationFrame(draw);};ref.motionPreviewFrame=requestAnimationFrame(draw);
}
function footageList(ref=modal){
 const host=root.querySelector('#ms-footage-list'),input=root.querySelector('#ms-footage-files');if(!host||!input)return;const clips=ref?.music?.footage||[];host.replaceChildren();
 for(const [i,clip] of clips.entries()){const row=document.createElement('div');row.className='ms-footage-item';const img=document.createElement('img');img.alt='';img.src=clip.thumbnail.toDataURL('image/jpeg',.8);row.append(img);const info=document.createElement('div');const source=window.DTRMSMusic.stockSource(clip.source);info.innerHTML='<strong>'+e(clip.name)+'</strong><small>'+clip.duration.toFixed(1)+' seconds · '+(clip.blob.size/1000000).toFixed(1)+' MB</small>'+(source?'<small>Source: <a href="'+e(source.page)+'" target="_blank" rel="noopener noreferrer">'+e(source.provider)+'</a> · '+e(source.creator||'Creator not recorded')+'</small>':'');row.append(info);const remove=document.createElement('button');remove.className='ms-btn quiet';remove.type='button';remove.dataset.action='footage-remove:'+i;remove.textContent='Remove';row.append(remove);host.append(row);}
 input.disabled=clips.length>=window.DTRMSMusic.footageLimits.count;autoMusicSummary(ref);
}
function footageChanged(ref){
 resetVideoPreviews(ref);const f=root.querySelector('#ms-draft-form'),m=ref.music;m.footageDirty=true;f.dataset.edited='1';f.elements.approved.checked=false;f.elements.videoApproved.checked=false;root.querySelector('#ms-music-rights').checked=false;videoStyleDescription();footageList(ref);
 updateVideoReview(ref);root.querySelector('#ms-footage-status').textContent=m.footage.length?m.footage.length+' clip(s) ready. Studio will choose short excerpts in this order. Recreate the video to use them.':'No footage selected. Studio can still generate animated scenes.';
}
async function footageUpload(input){
 const ref=modal,m=ref?.music,f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-footage-status'),files=Array.from(input.files||[]);if(!m?.audio||!f||!s||!files.length||wizardBusy())return;
 const E=window.DTRMSMusic,old=m.footage||[],limits=E.footageLimits;if(old.length+files.length>limits.count||old.reduce((n,c)=>n+c.blob.size,0)+files.reduce((n,c)=>n+c.size,0)>limits.totalBytes){s.textContent='Choose up to three clips, 16 MB each and 36 MB combined.';input.value='';return;}
 stopMotionPreview(ref);ref.footagePreparing=true;ref.footageController=new AbortController();const popup=aiProgressPopup('Opening your video clips','Checking footage locally. Your existing clips are safe.',()=>ref.footageController?.abort());lockMediaForm(f,true);
 try{const added=[];for(const file of files){const clip=await E.inspectFootage(file,ref.footageController.signal);added.push({...clip,name:String(file.name||'Video clip').slice(0,100),id:''});popup.update(added.length/files.length);}if(modal!==ref||ref.music!==m)return;m.footage=[...old,...added];if(!E.cinematicStyle(root.querySelector('#ms-music-style').value))root.querySelector('#ms-music-style').value='Psychedelic Rave';footageChanged(ref);popup.finish(true,'Your footage is ready','Studio will edit the selected clips into your video. Their sound will not be used. Review the preview before approving.');}
 catch(ex){if(modal===ref){s.textContent=ex.message+' Existing clips were not changed.';popup.finish(false,'Could not open your footage',s.textContent);}else popup.dispose();}finally{ref.footagePreparing=false;ref.footageController=null;if(modal!==ref)popup.dispose();if(f.isConnected){lockMediaForm(f,false);input.value='';footageList(ref);}}
}
function footageRemove(index){const ref=modal,m=ref?.music;if(!m?.footage||wizardBusy()||!Number.isInteger(index)||index<0||index>=m.footage.length)return;m.footage.splice(index,1);footageChanged(ref);}
function stockLinks(){
 const q=root.querySelector('#ms-stock-query')?.value||'Abstract neon lights',host=root.querySelector('#ms-stock-links');if(!host)return;
 host.innerHTML='<a target="_blank" rel="noopener noreferrer" href="https://www.pexels.com/search/videos/'+encodeURIComponent(q)+'/">Browse Pexels</a> · <a target="_blank" rel="noopener noreferrer" href="https://pixabay.com/videos/search/'+encodeURIComponent(q)+'/">Browse Pixabay</a>';
}
function stockMarkup(){
 const terms=M.businessFootageTerms(c())||window.DTRMSMusic.stockSuggestions(c().genre,root.querySelector('#ms-music-style')?.value||'Psychedelic Rave');
 return '<details class="ms-stock-box"><summary>Find free stock footage</summary><p>Choose a visual theme. Search Pexels in Studio if configured, or browse either library directly. Use abstract, unbranded scenes where possible.</p><label class="ms-field"><span>Suggested footage theme</span><select id="ms-stock-query">'+terms.map(q=>'<option>'+e(q)+'</option>').join('')+'</select></label>'+(cfg.stockReady?btn('Find matching videos','stock-search','primary'):'<p class="ms-muted">In-app search is not configured. You can still browse free footage without an API key.</p>')+'<div id="ms-stock-links"><a target="_blank" rel="noopener noreferrer" href="https://www.pexels.com/search/videos/'+encodeURIComponent(terms[0])+'/">Browse Pexels</a> · <a target="_blank" rel="noopener noreferrer" href="https://pixabay.com/videos/search/'+encodeURIComponent(terms[0])+'/">Browse Pixabay</a></div><p class="ms-muted">Read the <a href="https://www.pexels.com/license/" target="_blank" rel="noopener noreferrer">Pexels licence</a> or <a href="https://pixabay.com/service/license-summary/" target="_blank" rel="noopener noreferrer">Pixabay licence</a>. Check people, logos, property, third-party rights and no implied endorsement. Not every clip is suitable for an advert.</p><p id="ms-stock-status" role="status"></p><div id="ms-stock-results"></div><details><summary>Downloaded a stock clip? Record its source</summary><p>Enter the original video page and creator before choosing one downloaded MP4 or WebM. This records your source, not independent rights clearance.</p><label class="ms-field"><span>Original Pexels or Pixabay video page</span><input id="ms-stock-source" type="url" maxlength="500"></label><label class="ms-field"><span>Creator name (optional)</span><input id="ms-stock-creator" maxlength="100"></label><label class="ms-field"><span>Choose downloaded clip</span><input id="ms-stock-file" type="file" accept="video/mp4,video/webm,.mp4,.webm"></label></details></details>';
}
async function stockSearch(){
 const ref=modal,f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-stock-status'),host=root.querySelector('#ms-stock-results'),query=root.querySelector('#ms-stock-query')?.value;if(!ref?.music?.audio||!s||!query||!cfg.stockReady||wizardBusy())return;
 stopMotionPreview(ref);ref.footagePreparing=true;const popup=aiProgressPopup('Finding stock footage','Searching Pexels for '+query+'…');lockMediaForm(f,true);host.replaceChildren();ref.stockResults=[];
 try{const data=await request('dtrms_stock_search',{query});if(modal!==ref)return;ref.stockResults=window.DTRMSMusic.rankStock((Array.isArray(data.results)?data.results:[]).filter(r=>window.DTRMSMusic.stockSource({provider:'Pexels',page:r.page,creator:r.creator})),query).slice(0,8);
 for(const [i,r] of ref.stockResults.entries()){const row=document.createElement('article');row.className='ms-stock-result';const image=stockURL(r.image,['images.pexels.com','static-videos.pexels.com']);if(image){const img=document.createElement('img');img.src=image;img.alt='Stock footage preview';img.loading='lazy';img.referrerPolicy='no-referrer';row.append(img);}const info=document.createElement('div');info.innerHTML='<strong>'+e(r.creator||'Pexels contributor')+'</strong><small>'+e(r.duration)+' seconds · Pexels</small><a href="'+e(r.page)+'" target="_blank" rel="noopener noreferrer">Watch original / download</a>';if(stockURL(r.download,['videos.pexels.com','video.pexels.com','player.vimeo.com']))info.insertAdjacentHTML('beforeend',btn('Use this clip','stock-import:'+i,'quiet'));row.append(info);host.append(row);}
 s.textContent=ref.stockResults.length?ref.stockResults.length+' suggestions, ordered by theme words, clip length and available download links. Watch the original and check rights before selecting.':'No suitable short portrait clips found. Try another theme or browse the library.';popup.finish(true,'Stock footage search complete',s.textContent);}
 catch(ex){if(modal===ref){s.textContent=ex.message;popup.finish(false,'Stock search unavailable',ex.message+' You can still browse and download directly.');}}finally{ref.footagePreparing=false;if(modal!==ref)popup.dispose();if(f.isConnected)lockMediaForm(f,false);}
}
function stockURL(value,hosts){try{const url=new URL(value);return url.protocol==='https:'&&hosts.includes(url.hostname)&&!url.port&&!url.username&&!url.password?url.href:'';}catch{return '';}}
async function addStockClip(ref,source,load){
 const m=ref?.music,f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-stock-status');if(!m?.audio||!f||!s||wizardBusy()||!source)return;
 const E=window.DTRMSMusic,old=m.footage||[],limits=E.footageLimits,remaining=Math.min(limits.bytes,limits.totalBytes-old.reduce((n,c)=>n+c.blob.size,0));if(old.length>=limits.count||remaining<12){s.textContent='Remove an existing clip before adding another.';return;}
 if(!await studioConfirm('Have you reviewed the original clip and its licence, and confirmed you may use it in this commercial promotion? Studio will keep the source details with your draft.'))return;
 if(modal!==ref||ref.music!==m)return;stopMotionPreview(ref);ref.footagePreparing=true;ref.footageController=new AbortController();const signal=ref.footageController.signal,popup=aiProgressPopup('Adding stock footage','Preparing your selected clip locally…',()=>ref.footageController?.abort());lockMediaForm(f,true);
 try{const file=await load(signal,remaining);if(file.size>remaining)throw Error('The clip exceeds the remaining footage limit.');const clip=await E.inspectFootage(file,signal);if(modal!==ref||ref.music!==m)return;m.footage=[...old,{...clip,name:(source.provider+' · '+(source.creator||'Stock clip')).slice(0,100),id:'',source}];if(!E.cinematicStyle(root.querySelector('#ms-music-style').value))root.querySelector('#ms-music-style').value='Psychedelic Rave';footageChanged(ref);s.textContent='Stock clip added with its source details.';popup.finish(true,'Your stock clip is ready','Studio will use this clip in your next preview or render. Its original soundtrack is not used.');}
 catch(ex){if(modal===ref){s.textContent=ex.message+' Existing clips are unchanged. Download the clip from its original page and use the source-recording upload if needed.';popup.finish(false,'Stock clip not added',s.textContent);}}finally{ref.footagePreparing=false;ref.footageController=null;if(modal!==ref)popup.dispose();if(f.isConnected){lockMediaForm(f,false);footageList(ref);updateVideoReview(ref);}}
}
async function stockImport(index){
 const ref=modal,r=ref?.stockResults?.[index],url=stockURL(r?.download,['videos.pexels.com','video.pexels.com','player.vimeo.com']);if(!url)return;const source=window.DTRMSMusic.stockSource({provider:'Pexels',page:r.page,creator:r.creator,recordedOn:M.today()});
 await addStockClip(ref,source,async(signal,limit)=>{const abort=new AbortController(),stop=()=>abort.abort(),timer=setTimeout(stop,45000);signal.addEventListener('abort',stop,{once:true});try{const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:abort.signal});if(!response.ok||!response.body)throw Error('Direct import is not available from this provider.');const declared=Number(response.headers.get('content-length'));if(declared>limit)throw Error('The stock clip is too large. Download a smaller MP4.');const reader=response.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('The stock clip exceeds the footage size limit.');}chunks.push(value);}}finally{reader.releaseLock();}return new Blob(chunks,{type:'video/mp4'});}finally{clearTimeout(timer);signal.removeEventListener('abort',stop);}});
}
async function stockFile(input){
 const ref=modal,file=input.files?.[0],page=root.querySelector('#ms-stock-source')?.value||'',creator=root.querySelector('#ms-stock-creator')?.value||'',s=root.querySelector('#ms-stock-status');if(!file||!s)return;const source=['Pexels','Pixabay'].map(provider=>window.DTRMSMusic.stockSource({provider,page,creator,recordedOn:M.today()})).find(Boolean);
 if(!source){s.textContent='Enter the original Pexels or Pixabay video page before choosing the clip.';input.value='';return;}
 try{await addStockClip(ref,source,async()=>file);}finally{input.value='';}
}
function footageMarkup(){return '<section class="ms-footage-box"><h4>Add real video footage (optional)</h4><p>Choose up to three MP4 or WebM clips from your device. Studio automatically trims short excerpts and mixes them with your chosen visual style. Source footage audio is muted. Sound comes only from the optional selected track.</p><label class="ms-field"><span>Choose video clips</span><input type="file" id="ms-footage-files" multiple accept="video/mp4,video/webm,.mp4,.webm"></label><small>Up to 16 MB each, 36 MB combined and 60 seconds per source clip. Save the draft to retain the original clips privately.</small>'+libraryPicker('footage',['Footage'],'Choose saved footage')+'<div id="ms-footage-list"></div><p id="ms-footage-status" role="status">No footage selected. You can still create a video.</p>'+stockMarkup()+'</section>';}
function musicSceneMarkup(d){return `<details class="ms-music-scene"><summary>Optional: make my video more cinematic</summary><p>Optional: use another visual during the middle scene. The local engine creates animated backgrounds even without an uploaded or AI-generated image.</p><label class="ms-field"><span>Upload a second visual</span><input type="file" id="ms-music-scene-file" accept="image/png,image/jpeg,image/webp"></label>${libraryPicker('scene',['Artwork','Scene image'],'Choose a saved scene image')}${choiceField('Describe the additional scene','musicSceneBrief',d?.sceneBrief||('Atmospheric cinematic scene for '+String(c().genre||c().type||'promotion').slice(0,100)+', abstract lighting and movement, no lettering, logos or people required.'),'maxlength="500" rows="3"','textarea',false,[],'sceneBrief',true)}${imageAIControls('Generate additional scene with AI','music-scene-ai')}${btn('Remove additional scene','music-scene-clear')}<img id="ms-music-scene-preview" alt="Additional video scene" hidden><p id="ms-music-scene-status" role="status">Optional. Your cover alone works too.</p></details>`;}
function autoMusicMarkup(simple=false){const business=M.isBusinessCampaign(c());return '<section class="ms-auto-video"><span class="ms-eyebrow">'+(front?'READY TO CREATE':'RECOMMENDED · SIMPLE MODE')+'</span><h4>Create your video automatically</h4><p>'+(business?'Review the selected artwork, optional footage and rights.':front?'Review the suggested excerpt and confirm rights.':'Choose your music. Studio creates flowing, full-screen colour visuals matched to its energy.')+'</p><div id="ms-auto-video-summary" aria-live="polite"></div>'+(writing().length?(front?'<details class="ms-media-extra"><summary>Optional AI creative direction</summary>':'')+'<label class="ms-task"><input type="checkbox" id="ms-auto-video-ai"> Ask configured AI to choose the creative direction (optional)</label><small>AI uses campaign details and audio statistics, not your media files.</small>'+(front?'</details>':''):'<small>Free local creative direction. No AI service needed.</small>')+'<label class="ms-task"><input id="ms-music-rights" type="checkbox"> I have permission to use this music, artwork and any video footage for promotion</label>'+btn('Create my video automatically','music-auto-render','primary')+(simple?'':'<div class="ms-auto-video-links">'+btn('Add or find video footage','music-auto-footage','quiet')+btn('Fine-tune the video','music-auto-settings','quiet')+'</div>')+'<p class="ms-muted">Watch and approve before saving.</p></section>';}
function musicProfile(mode=root.querySelector('#ms-video-performance')?.value||'Auto'){
 return window.DTRMSMusic.renderProfile(mode,{mobile:!!navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(navigator.maxTouchPoints>1&&/Mac/i.test(navigator.platform||'')),memory:navigator.deviceMemory,cores:navigator.hardwareConcurrency});
}
// Cache only statistics for the current excerpt, never audio files or rendered media.
function currentMusicAnalysis(ref=modal){
 const m=ref?.music,clip=m?.clip;if(!m?.audio||!clip)return null;
 const cached=m.excerptAnalysis;if(cached?.audio===m.audio&&cached.start===clip.start&&cached.length===clip.length)return cached;
 const engine=window.DTRMSMusic,analysis=engine.analyseClip(m.audio.getChannelData(0),m.audio.sampleRate,clip.start,clip.length);
 return m.excerptAnalysis={audio:m.audio,start:clip.start,length:clip.length,analysis,summary:engine.audioSummary(analysis,clip.length)};
}
function autoMusicSummary(ref=modal){
 const host=root.querySelector('#ms-auto-video-summary'),m=ref?.music;if(!host)return;const clip=m?.clip,stats=currentMusicAnalysis(ref),dir=videoDirection(ref)||(stats?(M.businessVideoDirection(c())||window.DTRMSMusic.localDirection(c()?.genre||c()?.type,stats.summary)):null),n=m?.footage?.length||0;host.replaceChildren();
 for(const [label,value] of [[m?.silent?'Silent video':'Music excerpt',clip?clip.length.toFixed(1)+' seconds':'Select a track'],['Creative direction',dir?dir.styles.slice(0,2).join(' → ')+' · '+dir.intensity:M.isBusinessCampaign(c())?'Calm artwork-led visuals':'Automatic liquid & cinematic visuals'],['Real footage',n?n+' selected clip'+(n===1?'':'s'):'Optional'],['Rendering',musicProfile().name+' · 720 × 1280']]){const row=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;row.append(a,b);host.append(row);}
}
function openMusicSettings(footage=false){
 const ref=modal,details=root.querySelector('#ms-video-advanced');if(!ref?.music?.audio||!details||wizardBusy())return;details.open=true;
 if(footage){const stock=root.querySelector('.ms-stock-box'),query=root.querySelector('#ms-stock-query'),box=root.querySelector('.ms-footage-box');if(stock)stock.open=true;if(query){const terms=M.businessFootageTerms(c())||window.DTRMSMusic.stockSuggestions(c()?.genre,videoDirection(ref)?.styles[1]||root.querySelector('#ms-music-style')?.value);if(terms.includes(query.value)===false||query.value!==terms[0])query.value=terms[0];stockLinks();}box?.scrollIntoView({block:'nearest'});root.querySelector('#ms-footage-files')?.focus({preventScroll:true});}
 else details.scrollIntoView({block:'start'});
}
let libraryFilter='All assets',libraryQuery='';
function mediaLibraryRows(){return M.mediaCatalogue(state,c()?.id||'');}
function libraryPicker(target,kinds,label){
 const {related,other,recommended}=M.mediaReuseChoices(state,c()?.id||'',kinds,target);if(!related.length&&!other.length)return '';
 const noun=target==='track'?'track':target==='footage'?'footage':'image',option=r=>'<option value="'+e(r.kind+'|'+r.id)+'">'+e((r.pinned?'Favourite · ':'')+r.name+(r.campaignName?' ('+r.campaignName+')':''))+'</option>',group=(name,rows)=>rows.length?'<optgroup label="'+e(name)+'">'+rows.map(option).join('')+'</optgroup>':'';
 const quick=front&&recommended?'<div class="ms-library-reuse-card"><span class="ms-eyebrow">ALREADY IN THIS CAMPAIGN</span><strong>'+e(recommended.name)+'</strong>'+btn('Reuse campaign '+noun,'library-quick:'+target+'|'+recommended.kind+'|'+recommended.id,'quiet')+'</div>':'';
 return '<div class="ms-library-reuse">'+quick+'<details class="ms-library-picker"><summary>'+e(label)+'</summary><p>Choose a saved private asset. Check it belongs to this campaign and that you have permission to reuse it.</p><label class="ms-field"><span>Saved asset</span><select id="ms-library-'+e(target)+'"><option value="">Choose from your library…</option>'+group('This campaign',related)+group('Favourites & other saved assets',other)+'</select></label>'+btn('Use selected '+noun,'library-use:'+target,'quiet')+'</details><p data-library-status="'+e(target)+'" role="status"></p></div>';
}
function logoUploadDialog(asBrand=false){
 if(busy||dirty||err||mediaSaving)return;
 show(asBrand?'Add your brand logo':'Add a reusable logo','<form id="ms-logo-upload">'+field('Logo name','name','','text','required maxlength="120"')+'<label class="ms-field"><span>Logo file (transparent PNG recommended)</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp" required></label><label class="ms-task"><input name="rights" type="checkbox" required> I have permission to use this logo.</label><p class="ms-muted">'+(asBrand?'This becomes your Studio logo and is saved privately in your library.':'Saved privately in the media library. Choose it in brand settings or when creating an artist campaign.')+'</p><p data-logo-status role="status"></p>'+submit('Save logo')+'</form>',btn('Cancel','close','quiet'),{lesson:false,simpleGuide:true,asBrand});
}
async function saveLibraryLogo(f,d){
 if(busy||dirty||err||mediaSaving||!d.rights||!d.name.trim())return;
 const ref=modal,st=f.querySelector('[data-logo-status]'),file=f.elements.logo.files[0],pins=(Array.isArray(state.mediaFavourites)?state.mediaFavourites:[]).map(M.mediaRecord).filter(Boolean);if(!file)return;
 if(pins.length>=150){st.textContent='Favourite limit reached. Remove an unused favourite first.';return;}
 mediaSaving=true;lockMediaForm(f,true);st.textContent='Saving your private logo…';try{const data=await window.DTRMSArt.readFile(file),id=await storeMedia(data);if(modal!==ref)return;const record=M.mediaRecord({kind:'Logo',id,name:d.name.trim()});state.mediaFavourites=[...pins.filter(p=>!(p.kind==='Logo'&&p.id===id)),record];if(ref.asBrand)state.defaultLogoId=id;await close(true);await confirmedChange(()=>studioAlert(ref.asBrand?'Brand logo saved. It appears in Studio and on its opening screen unless you choose separate splash artwork.':'Logo saved. Select it in brand settings or when creating a campaign.'));}catch(ex){if(modal===ref)st.textContent=ex.message;}finally{mediaSaving=false;if(f.isConnected)lockMediaForm(f,false);}
}
async function libraryPreview(key,gallery=null){
 const row=mediaLibraryRows().find(r=>r.kind+'|'+r.id===key);if(!row)return;
 // Keep the original grid focus on gallery navigation; do not reopen the background between assets.
 if(modal?.previewGallery?.kind!=='media'&&!await close())return;
 show(row.name,'<p class="ms-eyebrow">'+e(row.kind)+(row.campaignName?' · '+e(row.campaignName):'')+'</p>'+galleryMarkup(gallery)+'<div class="ms-inline-media ms-library-preview" data-preview-media data-post-swipe><button class="ms-btn quiet" type="button" data-action="preview-video">Open preview</button><p role="status" data-preview-media-status></p><div data-preview-player></div></div>',btn('Download original','library-download:'+key,'quiet')+btn('Close','close','primary'),{lesson:false,simpleGuide:true,phonePreview:true,previewMedia:row,previewGallery:gallery});
 await loadPreviewMedia();
}
let libraryThumbObserver=null;
function hydrateLibraryThumbs(){
 libraryThumbObserver?.disconnect();libraryThumbObserver=null;const nodes=[...root.querySelectorAll('[data-library-thumb]')];
 const load=async el=>{try{
  const id=el.dataset.libraryThumb,v=await cachedRenderedPreview('asset:'+id,async()=>{const r=await loadPreviewImage(id),cv=document.createElement('canvas'),scale=Math.min(1,320/Math.max(r.image.naturalWidth,r.image.naturalHeight));cv.width=Math.max(1,Math.round(r.image.naturalWidth*scale));cv.height=Math.max(1,Math.round(r.image.naturalHeight*scale));cv.getContext('2d').drawImage(r.image,0,0,cv.width,cv.height);return {image:previewThumbnail(cv,true)};});
  if(!el.isConnected||sessionMismatch||!v?.image)return;const img=el.querySelector('img');img.src=v.image;img.decoding='async';img.hidden=false;el.querySelector('.ms-media-type-icon').hidden=true;
 }catch(ex){if(el.isConnected)el.title='Preview unavailable — open asset to retry.';}};
 libraryThumbObserver=observeCardArtwork(nodes,load);
}
function mobileMediaResults(){
 const rows=mediaLibraryRows(),terms=libraryQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const shown=rows.filter(r=>(libraryFilter==='All assets'||(libraryFilter==='Favourites'?r.pinned:libraryFilter==='Images'?['Artwork','Logo','Scene image'].includes(r.kind):libraryFilter==='Videos'?['Footage','Finished video'].includes(r.kind):r.kind===libraryFilter))&&terms.every(q=>[r.name,r.kind,r.campaignName,r.genre].join(' ').toLowerCase().includes(q)));
 const cards=shown.map(r=>{const key=r.kind+'|'+r.id,image=['Artwork','Logo','Scene image'].includes(r.kind),source=window.DTRMSMusic.stockSource(r.source);return '<article class="ms-library-row ms-mobile-media-card"><button type="button" class="ms-media-open" data-action="library-preview:'+e(key)+'" aria-label="Preview '+e(r.name)+'"'+(image?' data-library-thumb="'+e(r.id)+'"':'')+'><span class="ms-media-type-icon" aria-hidden="true">'+(r.kind==='Music track'?'♫':image?'▧':'▶')+'</span><img alt="" hidden><span class="ms-media-open-label">Preview</span></button><div class="ms-asset-info"><small>'+e(r.kind)+'</small><strong>'+e(r.name)+'</strong><small>'+e(r.campaignName||'Saved asset')+'</small>'+(source?'<small><a href="'+e(source.page)+'" target="_blank" rel="noopener noreferrer">'+e(source.provider)+'</a> · '+e(source.creator||'Creator not recorded')+'</small>':'')+'</div><button type="button" class="ms-btn quiet ms-asset-favourite" data-action="library-pin:'+e(key)+'" aria-pressed="'+!!r.pinned+'" aria-label="'+e((r.pinned?'Remove favourite: ':'Keep as favourite: ')+r.name)+'"><span aria-hidden="true">'+(r.pinned?'★':'☆')+'</span> '+(r.pinned?'Favourite':'Favourite')+'</button></article>';}).join('');
 return {count:shown.length,total:rows.length,cards:cards||'<p class="ms-library-empty">'+(rows.length?'No matching assets. Try another search or filter.':'No saved assets yet. Save artwork or music in a draft, or add a logo.')+'</p>'};
}
function updateMobileLibrary(){
 const result=mobileMediaResults(),host=root.querySelector('#ms-mobile-media-grid'),count=root.querySelector('#ms-library-count');
 if(!host||!count)return;const changed=replaceResults(host,result.cards),label=result.count+' of '+result.total+' asset records';if(count.textContent!==label)count.textContent=label;for(const b of root.querySelectorAll('[data-action^="library-filter:"]'))b.setAttribute('aria-pressed',String(b.dataset.action==='library-filter:'+libraryFilter));if(changed)hydrateLibraryThumbs();
}
function mobileMediaLibrary(){
 const result=mobileMediaResults(),filters=[['All assets','All'],['Images','Images'],['Music track','Music'],['Videos','Video'],['Favourites','Favourites']];
 return '<section class="ms-campaign-launch"><h2>Your saved media</h2><p>Find artwork, music and videos to reuse in your next post.</p>'+btn('Add a logo','logo-upload','primary')+'</section><section class="ms-panel ms-mobile-library"><label class="ms-field"><span>Search media</span><input id="ms-library-search" type="search" value="'+e(libraryQuery)+'" placeholder="Name or campaign"></label><div class="ms-library-filters" aria-label="Filter media">'+filters.map(([key,label])=>btn(label,'library-filter:'+key,'quiet','aria-pressed="'+(key===libraryFilter)+'"')).join('')+'</div><p id="ms-library-count" role="status">'+result.count+' of '+result.total+' asset records</p><div id="ms-mobile-media-grid">'+result.cards+'</div></section>'+campaignTools('About saved media & storage','<p>Favourites are protected from cleanup. Check rights before reusing assets. Finished videos may contain older release details. Storage: 100 images / 30 MB; 30 audio-video files / 160 MB. Removing a favourite does not delete files used by drafts.</p>');
}
function mediaLibraryPage(){
 if(front)return mobileMediaLibrary();
 const rows=mediaLibraryRows(),shown=rows.filter(r=>libraryFilter==='All assets'||(libraryFilter==='Favourites'?r.pinned:r.kind===libraryFilter));
 return panel('Media library',btn('Add a logo','logo-upload','primary')+'<p>Reuse saved artwork, music and footage. Check rights before use.</p><details><summary>About saved media</summary><p>Favourites are protected from cleanup. Finished videos can be downloaded but may contain old release details.</p></details><label class="ms-field"><span>Show</span><select id="ms-library-filter">'+['All assets','Favourites',...M.mediaKinds].map(k=>'<option '+(k===libraryFilter?'selected':'')+'>'+e(k)+'</option>').join('')+'</select></label><p role="status">'+shown.length+' of '+rows.length+' asset records</p>'+(shown.length?shown.map(r=>{const source=window.DTRMSMusic.stockSource(r.source);return '<article class="ms-library-row'+(front?' ms-mobile-media-card':'')+'">'+(front?'<button type="button" class="ms-media-open" data-action="library-preview:'+e(r.kind+'|'+r.id)+'" aria-label="Preview '+e(r.name)+'"'+(['Artwork','Logo','Scene image'].includes(r.kind)?' data-library-thumb="'+e(r.id)+'"':'')+'><span class="ms-media-type-icon" aria-hidden="true">'+(['Music track'].includes(r.kind)?'♫':['Finished video','Footage'].includes(r.kind)?'▶':'▧')+'</span><img alt="" hidden><span>Preview '+e(r.kind.toLowerCase())+'</span></button>':'')+'<div><strong>'+e(r.name)+'</strong><small>'+e(r.kind)+' · '+e(r.campaignName||'Saved asset')+(r.pinned?' · Favourite':'')+(r.references?' · '+r.references+' saved use(s)':' · Kept in library')+'</small>'+(source?'<small><a href="'+e(source.page)+'" target="_blank" rel="noopener noreferrer">'+e(source.provider)+'</a> · '+e(source.creator||'Creator not recorded')+'</small>':'')+'</div><div class="ms-library-actions">'+btn(r.pinned?'Remove favourite':'Keep as favourite','library-pin:'+r.kind+'|'+r.id,'quiet')+btn('Download original','library-download:'+r.kind+'|'+r.id,'quiet')+'</div></article>';}).join(''):'<p>No matching assets. Save a campaign draft or artwork first.</p>')+'<details><summary>Storage limits</summary><p>100 images / 30 MB; 30 audio-video files / 160 MB. Removing a favourite does not delete files used by drafts.</p></details>'+btn('Back to Content Studio','nav:studio','primary'));
}
async function libraryPin(key){
 if(busy||dirty||mediaSaving)return studioAlert('Finish saving your workspace first.');
 const row=mediaLibraryRows().find(r=>r.kind+'|'+r.id===key);if(!row)return;
 const pins=(Array.isArray(state.mediaFavourites)?state.mediaFavourites:[]).map(M.mediaRecord).filter(Boolean);
 if(row.pinned){if(!await studioConfirm('Remove this favourite? Assets still used by a saved draft or artwork remain protected.'))return;state.mediaFavourites=pins.filter(r=>r.kind+'|'+r.id!==key);}
 else{if(pins.length>=150)return studioAlert('Favourite limit reached. Remove an older favourite first.');state.mediaFavourites=[...pins,M.mediaRecord(row)];}
 await change();
}
async function libraryDownload(key){
 const r=mediaLibraryRows().find(r=>r.kind+'|'+r.id===key);if(!r||busy||mediaSaving)return;
 const popup=aiProgressPopup('Opening your private asset','Loading the saved original file…');
 try{let blob;if(['Artwork','Logo','Scene image'].includes(r.kind)){const image=await loadMedia(r.id);blob=await (await fetch(image.data)).blob();}else blob=await window.DTRMSAV.load(request,r.id,v=>popup.status.textContent='Opening saved media… '+Math.round(v*100)+'%');
 const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/wav':'wav','audio/mpeg':'mp3','video/mp4':'mp4','video/webm':'webm'}[blob.type];if(!ext)throw Error('Saved asset type is unsupported.');window.DTRMSArt.saveFile(r.name.replace(/[^a-zA-Z0-9 _-]/g,'').slice(0,80)+'.'+ext,blob);popup.finish(true,'Original asset downloaded','The saved source has not been changed. Check rights before using it again.');}
 catch(ex){popup.finish(false,'Asset unavailable',ex.message);}
}
async function libraryUse(target){
 const ref=modal,f=root.querySelector('#ms-draft-form')||root.querySelector('#ms-art-form'),status=root.querySelector('[data-library-status="'+target+'"]'),value=root.querySelector('#ms-library-'+target)?.value,row=mediaLibraryRows().find(r=>r.kind+'|'+r.id===value),session=artSession;
 const allowed={cover:['Artwork','Scene image','Logo'],scene:['Artwork','Scene image'],track:['Music track'],footage:['Footage'],background:['Artwork','Scene image'],logo:['Logo','Artwork']};
 if(!ref||!f||!status||!row||!allowed[target]?.includes(row.kind)||wizardBusy()||session?.loading){if(status&&!row)status.textContent='Choose an asset first.';return;}
 if(['background','logo'].includes(target)?!ref.art:!ref.instagram)return;
 if(['scene','track','footage'].includes(target)&&!isMusicKind(ref.kind))return;
 const m=ref.music,E=window.DTRMSMusic;
 if(target==='footage'){if(!m?.audio)return studioAlert('Choose how to create your video before adding footage.');if((m.footage||[]).some(c=>c.id===row.id)){status.textContent='This footage is already selected.';return;}if((m.footage||[]).length>=E.footageLimits.count){status.textContent='Remove a selected clip first.';return;}}
 if(target==='track'&&m?.audioId===row.id&&m.audio){status.textContent='This track is already selected.';return;}
 if(!await studioConfirm('Use '+row.name+' in this draft? Check that the asset belongs to this campaign and you have permission to reuse it. Previous saved drafts will not be changed.'))return;
 if(modal!==ref)return;stopMotionPreview(ref);ref.footagePreparing=true;ref.footageController=new AbortController();const signal=ref.footageController.signal,popup=aiProgressPopup('Opening saved media','Loading '+row.name+' from your private library…',()=>ref.footageController?.abort());lockMediaForm(f,true);
 try{
  if(target==='track'||target==='footage'){
   const blob=await window.DTRMSAV.load(request,row.id,v=>popup.update(v*.75));if(signal.aborted||modal!==ref)throw Error('Media selection cancelled.');
   if(target==='track'){
    const audio=await E.decode(blob);if(signal.aborted||modal!==ref)throw Error('Media selection cancelled.');
    const next=ref.music||{};if(next.audioUrl)URL.revokeObjectURL(next.audioUrl);next.file=blob;next.audio=audio;next.silent=false;next.audioId=row.id;next.audioName=row.name;next.audioUrl=URL.createObjectURL(blob);next.direction=null;next.directionSource='';next.footageDirty=!!next.blob||!!next.footage?.length;ref.music=next;videoRecovery(ref);
    const el=root.querySelector('#ms-music-audio');el.src=next.audioUrl;el.addEventListener('loadedmetadata',()=>{if(modal===ref&&next.clip)el.currentTime=next.clip.start;},{once:true});root.querySelector('#ms-music-clip').hidden=false;root.querySelector('#ms-music-rights').checked=false;musicUpdateClip(ref);videoStyleDescription();directionSummary(ref);footageList(ref);root.querySelector('#ms-music-status').textContent='Track ready. Confirm rights and create your video.';
   }else{
    const old=m.footage||[];if(old.reduce((n,c)=>n+c.blob.size,0)+blob.size>E.footageLimits.totalBytes)throw Error('Selected footage exceeds the combined size limit.');
    const clip=await E.inspectFootage(blob,signal);if(signal.aborted||modal!==ref||ref.music!==m)throw Error('Media selection cancelled.');m.footage=[...old,{...clip,id:row.id,name:row.name,source:E.stockSource(row.source)}];if(!E.cinematicStyle(root.querySelector('#ms-music-style').value))root.querySelector('#ms-music-style').value='Psychedelic Rave';footageChanged(ref);
   }
  }else{
   const r=await loadMedia(row.id);if(signal.aborted||modal!==ref)throw Error('Media selection cancelled.');
   if(target==='cover'){ref.igPrevious=null;ref.igModel='';ref.igData=r.data;ref.igImage=r.image;ref.igStoredData=r.data;ref.igStoredId=row.id;ref.igProjectSaved=true;ref.igLoadError=false;f.elements.postImageMode.value='Image only';instagramDraw();root.querySelector('#ms-instagram-image-status').textContent='Library image ready. Save this draft to retain it.';}
   else if(target==='scene'){musicSceneSet(ref,r.data,r.image,row.id);root.querySelector('#ms-music-scene-status').textContent='Library scene ready.';}
   else{if(artSession!==session)throw Error('The design is no longer open.');session[target]=r.image;session[target+'Data']=r.data;session[target+'StoredData']=r.data;session[target+'StoredId']=row.id;session.projectSaved=false;artDraw();artStatus('Library image added to your design.');}
   if(ref.music?.blob){invalidateRenderedVideo('Library visual changed.',ref);root.querySelector('#ms-music-rights').checked=false;}
  }
  f.dataset.edited='1';if(f.elements.approved)f.elements.approved.checked=false;if(f.elements.videoApproved)f.elements.videoApproved.checked=false;
  updateVideoReview(ref);status.textContent='Saved asset selected.';popup.finish(true,'Library asset ready','Your draft now uses the existing private file. Save the draft to keep this selection. Nothing has been published.');
 }catch(ex){if(modal===ref){status.textContent=ex.message+' Existing saved assets remain safe.';popup.finish(false,'Could not use saved asset',status.textContent);}}
 finally{ref.footagePreparing=false;ref.footageController=null;if(modal!==ref)popup.dispose();if(f.isConnected){lockMediaForm(f,false);if(ref.music)footageList(ref);}}
}
function mobileVideoStyles(selected){
 const business=M.isBusinessCampaign(c()),cards=business?[['Release showcase','Clean product or service showcase','showcase'],['Aurora Flow','Gentle flowing colour','prism'],['Ocean Caustics','Soft moving light','ocean'],['Artwork pulse','Simple artwork-led motion','showcase']]:[['Prism Tide','Iridescent water and neon ripples','prism'],['Liquid Chrome','Flowing liquid metal','liquid'],['Psychedelic Rave','Bold, swirling rave colour','rave'],['Ocean Caustics','Shimmering underwater light','ocean'],['Cosmic Bloom','Luminous clouds and stars','cosmic'],['Release showcase','Artwork-led promotion','showcase']];
 return '<div class="ms-video-style-picker"><h4>Choose a visual mood</h4><p>See a sample of each look. You can preview the animation below.</p><div class="ms-video-style-grid" role="group" aria-label="Video visual styles">'+cards.filter(([name])=>window.DTRMSMusic.styles.includes(name)).map(([name,desc,tone])=>'<button type="button" class="ms-video-style-tile" data-action="music-style-pick:'+e(name)+'" aria-pressed="'+(selected===name)+'"><span class="ms-video-style-swatch '+tone+'" aria-hidden="true">'+(!window.DTRMSMusic.cinematicStyle(name)||name==='Release showcase'?'':'<canvas data-style-sample="'+e(name)+'" hidden></canvas>')+'</span><strong>'+e(name)+'</strong><small>'+e(desc)+'</small><span class="ms-theme-selected" aria-hidden="true">✓</span></button>').join('')+'</div><p class="ms-muted">Use the manual create button to keep your chosen style. Automatic creation picks a mix of styles for you.</p></div>';
}
function musicMarkup(d,simple=false){const defaultStyle=window.DTRMSMusic.styles.includes(d?.musicSettings?.style)?d.musicSettings.style:savedCreationDefaults().videoStyle,existing=M.dexReusableVideo(c(),d),business=M.isBusinessCampaign(c());return `<section id="ms-music-tools" class="ms-music-tools">${simple?'':'<h3>'+(front?'Your promotional video':'4. Create a music video — free')+'</h3>'}${existing?'<div class="ms-video-source-card" id="ms-dex-video-reuse"><h4>Already made a clip for this campaign?</h4><p>Open the saved video without changing this caption. Watch it and review the rights before approving.</p>'+btn('Use saved campaign video','dex-video-reuse','primary')+'</div>':''}${business?'<div class="ms-video-source-card"><span class="ms-eyebrow">RECOMMENDED · NO MUSIC NEEDED</span><h4>Create from your artwork</h4><p>Make a short, silent promotional video with your own artwork and optional footage. You can add a cleared track instead.</p>'+btn('Create without music','music-silent','primary')+'</div>':''}${front?(business?'<details class="ms-video-source-card ms-media-extra"><summary>Add music (optional)</summary>':'<div class="ms-video-source-card">'+(simple?'':'<span class="ms-eyebrow">RECOMMENDED</span>')+'<h4>Create from your music</h4>')+'<p>Studio chooses the excerpt and animated visuals. You review the finished video.</p>'+mediaFileChoice('Choose your own MP3 or WAV track','Select music from your phone','ms-music-file','.mp3,.wav,audio/mpeg,audio/wav,audio/x-wav','music')+libraryPicker('track',['Music track'],'Choose a saved music track')+(business?'</details>':'</div>')+'<details class="ms-video-source-card ms-media-extra"><summary>Already have a finished video?</summary>'+mediaFileChoice('Choose a finished MP4 or WebM (up to 16 MB)','If your camera saves MOV, export as MP4 first','ms-finished-video','video/mp4,video/webm,.mp4,.webm','video')+'</details>':'<div class="ms-phone-media-choice"><h4>Already have a video?</h4><label class="ms-field"><span>Choose a finished MP4 or WebM (up to 16 MB)</span><input id="ms-finished-video" type="file" accept="video/mp4,video/webm,.mp4,.webm"></label><p class="ms-muted">Use a video from your phone or another editor. If your camera saves MOV, export as MP4 first.</p><h4>Or create one from your music</h4></div><p>Choose your track and a visual style. Studio creates a vertical video with animated scenes, artwork reveals and music-reactive effects on this device. No paid video generator is needed.</p><label class="ms-field"><span>Choose your own MP3 or WAV track</span><input id="ms-music-file" type="file" accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"></label>'+libraryPicker('track',['Music track'],'Choose a saved music track')}<p id="ms-music-status" role="status">${simple?'':business?'Choose artwork, optional music or a finished video. No video subscription is needed.':'Choose a track to get started. No video subscription is needed.'}</p><section id="ms-video-recovery" class="ms-video-recovery" aria-labelledby="ms-video-recovery-title" hidden><h4 id="ms-video-recovery-title"></h4><p data-video-recovery-copy></p><div class="ms-video-recovery-actions">${btn('Retry in Lightweight mode','music-retry-light','primary')}${btn('Choose a finished video','music-recovery-file','quiet')}</div><details data-video-recovery-details hidden><summary>Technical details</summary><p></p></details></section><div id="ms-music-clip" hidden><p id="ms-music-recommend"></p><audio id="ms-music-audio" controls preload="metadata"></audio>${autoMusicMarkup(simple)}<details id="ms-video-advanced" class="ms-video-advanced"><summary>${simple?'Fine-tune styles, clips and previews':'Advanced video settings and previews'}</summary>${front?mobileVideoStyles(defaultStyle):''}<label class="ms-field ms-video-style"><span>${front?'All video styles':'Choose your video style'}</span><select id="ms-music-style">${(business?M.businessVideoOptions(M.campaignBusinessProfile(c()),window.DTRMSMusic.styles,defaultStyle):['Liquid Chrome',...window.DTRMSMusic.styles.filter(s=>s!=='Liquid Chrome')]).map((style,index)=>'<option value="'+e(style)+'" '+(style===defaultStyle?'selected':'')+'>'+e(business&&style==='Release showcase'?'Artwork and product showcase':style)+(index===0?' (recommended)':'')+'</option>').join('')}</select></label><div class="ms-director-box"><strong>Let Studio design your video</strong><p>${business?'Get a recommended visual treatment for your promotion.':'Get a recommended combination of scene styles, colours and pacing for your music.'}</p>${btn(writing().length?'Design my video with AI':'Recommend a video style','music-direction','primary')}${writing().length?btn('Use free local recommendation','music-direction-local','text-link'):''}<div id="ms-director-result" hidden></div></div><label class="ms-field"><span>Video performance</span><select id="ms-video-performance"><option>Auto</option><option>High quality</option><option>Lightweight</option></select><small>Auto adapts to your device. All modes retain 720 × 1280 output; Lightweight uses fewer frames and less footage memory.</small></label><p id="ms-style-description" role="status">Full-screen flowing water and liquid-metal reflections in electric blue and turquoise.</p><label class="ms-field" id="ms-intensity-control"><span>Visual intensity</span><select id="ms-music-intensity"><option>Subtle</option><option selected>Balanced</option><option>High</option></select></label><div class="ms-video-plan"><strong>Automatic scene plan</strong><span>${business?'Opening → Product or service visuals → Artwork reveal → Final message':'Opening → Music-reactive visuals → Artwork reveal → Final message'}</span>${btn('Preview the four scenes','music-style-preview','quiet','aria-controls="ms-video-frames" aria-expanded="false"')}<div id="ms-video-frames" hidden></div><small>Scenes automatically blend together with colour-graded footage and a clean artwork reveal. Still previews use representative footage thumbnails.</small>${btn('Play animated preview','music-motion-preview','quiet','aria-controls="ms-motion-preview" aria-expanded="false"')}<div id="ms-motion-preview" hidden><canvas width="360" height="640" aria-label="Animated video preview"></canvas><output></output><small>Silent preview using the selected track's energy envelope. The finished video includes music and live frequency analysis.</small></div></div>${footageMarkup()}${musicSceneMarkup(d)}<details><summary>Adjust the suggested music excerpt</summary><label class="ms-field"><span>Start (seconds into the track)</span><input id="ms-music-start" type="number" min="0" step="0.25" value="0"></label><label class="ms-field"><span>Video length</span><select id="ms-music-length"><option value="15">15 seconds (recommended)</option><option value="30">30 seconds</option></select></label></details>${btn(business?'Create my promotional video':'Create my music video','music-render','primary')}</details>${btn('Cancel video creation','music-cancel','quiet','hidden')}<progress id="ms-music-progress" max="1" value="0" hidden></progress></div><div id="ms-music-result" hidden><h4>Your video is ready to review</h4><div id="ms-video-player-slot"><video id="ms-music-preview" controls playsinline></video></div><p id="ms-video-review-status" class="ms-video-warning" role="status" hidden></p><p>Watch and listen before approving. I will keep this video with your draft so you can schedule it without downloading.</p><div id="ms-video-caption-review">${area('Public video caption','videoCaption',d?.videoCaption||c().name+' — '+brand()+'. Follow us for more updates.','maxlength="2200" rows="4"')}</div><label class="ms-task"><input name="videoApproved" type="checkbox" ${d?.videoApproved?'checked':''}> I have watched this exact video, checked its caption and confirmed music, artwork and footage rights</label>${btn(business?'Download promotional video':'Download music video','music-download')}<p class="ms-muted">Save draft to retain your video. Download is optional; Buffer accepts MP4 and WebM uploads, subject to the destination platform's requirements.</p></div></section>`;}

function musicSceneSet(ref,data,img,id=''){
 if(modal!==ref)return;ref.sceneData=data;ref.sceneImage=img;ref.sceneId=id;const el=root.querySelector('#ms-music-scene-preview');if(el){el.hidden=!data;if(data)el.src=data;else el.removeAttribute('src');}
}
async function musicSceneUpload(input){
 const ref=modal,file=input.files?.[0],status=root.querySelector('#ms-music-scene-status');if(!ref?.instagram||!file||!status||ref.music?.controller||ref.sceneBusy)return;ref.sceneBusy=true;
 try{const data=await window.DTRMSArt.readFile(file),img=await window.DTRMSArt.imageFromData(data);if(modal!==ref)return;musicSceneSet(ref,data,img);invalidateRenderedVideo('Additional scene changed.',ref);root.querySelector('#ms-draft-form').dataset.edited='1';status.textContent='Additional scene ready. Create the video to use it.';}catch(ex){if(modal===ref)status.textContent=ex.message;}finally{ref.sceneBusy=false;input.value='';}
}
async function musicSceneAI(){
 const ref=modal,f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-music-scene-status');if(!ref?.instagram||!f||!s||wizardBusy())return;
 const brief=f.elements.musicSceneBrief.value.trim();if(!brief){s.textContent='Describe the scene first.';return;}
 ref.sceneBusy=true;artBusy=true;s.textContent='Creating visual…';const progress=aiProgressPopup('AI is creating your video visual',s.textContent,null,true);
 try{const button=root.querySelector('[data-action="music-scene-ai"]'),r=await generateCreativeImage(creativeRequest(brief,button,'Story / short video cover'),progress),data='data:'+r.mime+';base64,'+r.image,img=await window.DTRMSArt.imageFromData(data);if(modal!==ref)return;musicSceneSet(ref,data,img);showImageModel(button,generatedLabel(r));invalidateRenderedVideo('Additional AI scene changed.',ref);f.dataset.edited='1';s.textContent='Additional AI scene ready. Create your video to combine it with the cover.';progress.finish(true,'Your additional visual is ready',imageResultText(r),generatedLabel(r));}catch(ex){if(modal===ref){s.textContent=ex.message+' You can still use your cover or upload an image.';progress.finish(false,'AI visual unavailable',s.textContent);}else progress.dispose();}finally{if(modal!==ref)progress.dispose();ref.sceneBusy=false;artBusy=false;}
}

function musicDispose(ref){ref?.footageController?.abort();stopMotionPreview(ref);const m=ref?.music;if(!m)return;m.controller?.abort();if(m.audioUrl)URL.revokeObjectURL(m.audioUrl);if(m.videoUrl)URL.revokeObjectURL(m.videoUrl);ref.music=null;}
function makeSilentAudio(){return new AudioBuffer({numberOfChannels:1,length:16000*30,sampleRate:16000});}
function updateSilentControls(ref){
 const silent=ref?.music?.silent===true,a=root.querySelector('#ms-music-audio'),start=root.querySelector('#ms-music-start');
 if(a){a.hidden=silent;if(silent&&a.hasAttribute('src')){a.pause();a.removeAttribute('src');a.load();}}
 if(start?.closest('label'))start.closest('label').hidden=silent;
 const rights=root.querySelector('#ms-music-rights')?.closest('label');
 if(rights){const input=rights.querySelector('input');for(const n of [...rights.childNodes])if(n!==input)n.remove();rights.append(document.createTextNode(silent?' I have permission to use this artwork and any video footage for promotion':' I have permission to use this music, artwork and any video footage for promotion'));}
}
async function chooseSilentVideo(){
 const ref=modal,f=root.querySelector('#ms-draft-form'),status=root.querySelector('#ms-music-status'),old=ref?.music;
 if(!ref?.instagram||!f||!status||!M.isBusinessCampaign(c())||wizardBusy())return;
 if(old?.silent&&old.audio){root.querySelector('#ms-music-clip').scrollIntoView({block:'nearest'});return;}
 if(old?.audio&&!await studioConfirm('Use a silent video instead of the selected track? Your previous saved draft will not change until you save.'))return;
 if(modal!==ref)return;
 try{
  const audio=makeSilentAudio(),m={...(old||{}),audio,silent:true,file:null,audioId:'',audioName:'',audioUrl:'',direction:M.businessVideoDirection(c()),directionSource:'Business artwork recommendation',footageDirty:!!old?.blob||!!old?.footage?.length};
  if(old?.audioUrl)URL.revokeObjectURL(old.audioUrl);resetVideoPreviews(ref);ref.music=m;videoRecovery(ref);
  const d=m.direction;root.querySelector('#ms-music-style').value=d.styles[0];root.querySelector('#ms-music-intensity').value=d.intensity;
  root.querySelector('#ms-music-clip').hidden=false;root.querySelector('#ms-music-rights').checked=false;updateSilentControls(ref);musicUpdateClip(ref,false);videoStyleDescription();directionSummary(ref);footageList(ref);
  f.dataset.edited='1';f.elements.approved.checked=false;f.elements.videoApproved.checked=false;updateVideoReview(ref);
  status.textContent='Silent video ready to create. Confirm artwork and footage rights, then create your video.';
  root.querySelector('#ms-music-clip').scrollIntoView({block:'nearest'});
 }catch(ex){status.textContent='Silent video creation is unavailable on this device. Choose a finished video instead.';}
}
function musicUpdateClip(ref,recommend=true){
 const m=ref?.music,s=root.querySelector('#ms-music-start'),length=root.querySelector('#ms-music-length'),a=root.querySelector('#ms-music-audio'),label=root.querySelector('#ms-music-recommend');if(!m?.audio||!s||!length)return;
 updateSilentControls(ref);const clip=m.silent?window.DTRMSMusic.clampClip(m.audio.duration,0,Number(length.value)):recommend?window.DTRMSMusic.chooseClip(m.audio.getChannelData(0),m.audio.sampleRate,Number(length.value)):window.DTRMSMusic.clampClip(m.audio.duration,Number(s.value),Number(length.value));s.max=Math.max(0,m.audio.duration-clip.length);s.value=clip.start.toFixed(2);m.clip=clip;label.textContent=m.silent?'Silent promotional video: '+clip.length.toFixed(1)+' seconds. No music file will be saved.':(recommend?'Suggested':'Selected')+' excerpt: '+clip.start.toFixed(1)+'s to '+(clip.start+clip.length).toFixed(1)+'s. '+(recommend?'I chose a section with relatively high audio energy. Listen and adjust if you prefer another part.':'Listen to check this section.');if(a?.readyState>=1)a.currentTime=clip.start;autoMusicSummary(ref);
}
async function musicLoad(input){
 const ref=modal,file=input.files?.[0],s=root.querySelector('#ms-music-status'),f=root.querySelector('#ms-draft-form');if(!ref?.instagram||!file||!s||!f||wizardBusy())return;
 const old=ref.music;resetVideoPreviews(ref);ref.footagePreparing=true;lockMediaForm(f,true);s.textContent='Analysing your music on this device…';
 try{const audio=await window.DTRMSMusic.decode(file);if(modal!==ref)return;const m={...(old||{}),file,audio,silent:false,audioName:String(file.name||'Music track').slice(0,120),audioId:'',direction:null,directionSource:'',footageDirty:!!old?.blob||!!old?.footage?.length};if(old?.audioUrl)URL.revokeObjectURL(old.audioUrl);m.audioUrl=URL.createObjectURL(file);ref.music=m;videoRecovery(ref);f.dataset.edited='1';f.elements.approved.checked=false;f.elements.videoApproved.checked=false;const a=root.querySelector('#ms-music-audio');a.src=m.audioUrl;a.addEventListener('loadedmetadata',()=>{if(modal===ref&&m.clip)a.currentTime=m.clip.start;},{once:true});root.querySelector('#ms-music-clip').hidden=false;root.querySelector('#ms-music-rights').checked=false;musicUpdateClip(ref);videoStyleDescription();directionSummary(ref);footageList(ref);s.textContent='Track ready. Confirm rights and create automatically, or open advanced settings to customise.';updateVideoReview(ref);}
 catch(ex){if(modal===ref)s.textContent=ex.message+' Try a shorter MP3 or WAV file. Your previous track and video remain unchanged.';}finally{ref.footagePreparing=false;if(f.isConnected){lockMediaForm(f,false);footageList(ref);}input.value='';}
}
async function finishedVideoLoad(input){
 const ref=modal,file=input.files?.[0];
 if(!file)return;
 const type=file.type==='video/mp4'||file.type==='video/webm'?file.type:!file.type&&/\.mp4$/i.test(file.name)?'video/mp4':!file.type&&/\.webm$/i.test(file.name)?'video/webm':'';
 try{await loadFinishedVideo(ref,()=>new Blob([file],{type}));}
 finally{input.value='';}
}
async function useDexCampaignVideo(){
 const ref=modal,x=c(),target=x?.drafts.find(d=>d.id===ref?.draftId),source=M.dexReusableVideo(x,target);
 const status=root.querySelector('#ms-music-status');
 if(!source||!status||wizardBusy())return;
 if(ref.music){status.textContent='You already started a video here. Your current work has not changed.';return;}
 await loadFinishedVideo(ref,()=>window.DTRMSAV.load(request,source.videoId,v=>{
  if(modal===ref)status.textContent='Opening your saved campaign video… '+Math.round(v*100)+'%';
 }),{x,target,source});
}
async function loadFinishedVideo(ref,load,existing=null){
 const f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-music-status');
 if(modal!==ref||!ref?.instagram||!isMusicKind(ref.kind)||!f||!s||wizardBusy())return;
 let url='';ref.videoImporting=true;lockMediaForm(f,true);s.textContent=existing?'Opening your saved campaign video…':'Checking your video on this device…';
 try{
  const blob=await load(),type=blob.type;
  if(modal!==ref||!f.isConnected)return;
  if(!['video/mp4','video/webm'].includes(type)||blob.size<12||blob.size>16000000)throw Error('Choose a finished MP4 or WebM video up to 16 MB.');
  const bytes=new Uint8Array(await blob.slice(0,4096).arrayBuffer());
  if(type==='video/mp4'&&String.fromCharCode(...bytes.slice(4,8))!=='ftyp'||type==='video/webm'&&(bytes[0]!==26||bytes[1]!==69||bytes[2]!==223||bytes[3]!==163||!new TextDecoder().decode(bytes).includes('webm')))throw Error('The video file does not match its selected format.');
  url=URL.createObjectURL(blob);
  const v=document.createElement('video');v.preload='metadata';v.playsInline=true;
  let media;
  try{
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Video preview timed out. Try a shorter MP4.')),10000);v.onloadedmetadata=()=>{clearTimeout(timer);resolve();};v.onerror=()=>{clearTimeout(timer);reject(Error('This browser cannot play that video. Export a compatible MP4.'));};v.src=url;});
   media={width:v.videoWidth,height:v.videoHeight,duration:v.duration,type};
  }finally{v.onloadedmetadata=v.onerror=null;v.removeAttribute('src');v.load();}
  if(modal!==ref||!f.isConnected)return;
  if(!media.width||!media.height||!Number.isFinite(media.duration)||media.duration<=0||media.duration>180)throw Error('Choose a playable video no longer than three minutes.');
  if(existing&&(c()!==existing.x||c().drafts.find(d=>d.id===existing.target.id)!==existing.target||M.dexReusableVideo(c(),existing.target)!==existing.source||ref.music))throw Error('The draft or saved video changed. Reopen this TikTok draft.');
  if(existing&&Math.abs(media.width/media.height-9/16)>.06)throw Error('This saved clip is not vertical (9:16). Make a vertical clip or choose another finished file.');
  const compat=M.videoCompatibility(ref.kind,media);
  videoRecovery(ref);musicDispose(ref);ref.music={blob,videoUrl:url,videoId:existing?.source.videoId||'',downloaded:false};url='';
  ref.musicRestoreError=false;f.dataset.edited='1';f.elements.approved.checked=false;f.elements.videoApproved.checked=false;
  root.querySelector('#ms-music-clip').hidden=true;root.querySelector('#ms-music-preview').src=ref.music.videoUrl;root.querySelector('#ms-music-result').hidden=false;
  const reuse=root.querySelector('#ms-dex-video-reuse');if(reuse)reuse.hidden=true;
  updateVideoReview(ref);
  s.textContent=(existing?'Saved campaign video attached':'Finished video ready')+' ('+Math.round(media.duration)+' seconds). Watch it, check the caption and rights, then save. '+compat.join(' ');
  if(existing){s.tabIndex=-1;s.focus({preventScroll:true});}
 }catch(ex){if(modal===ref)s.textContent=String(ex.message).replace(/[.!?]$/,'')+'. Your draft has not been changed.';}
 finally{if(url)URL.revokeObjectURL(url);ref.videoImporting=false;if(f.isConnected)lockMediaForm(f,false);}
}
function videoRecovery(ref,kind='',error=''){
 if(modal!==ref)return null;
 const box=root.querySelector('#ms-video-recovery');if(!box)return null;
 box.hidden=!kind;ref.videoRecovery=kind;ref.videoRecoveryDetail=kind?error:'';
 if(!kind)return null;
 const retry=box.querySelector('[data-action="music-retry-light"]'),choose=box.querySelector('[data-action="music-recovery-file"]'),details=box.querySelector('[data-video-recovery-details]');
 retry.hidden=kind!=='retry';choose.classList.toggle('primary',retry.hidden);choose.classList.toggle('quiet',!retry.hidden);
 box.querySelector('h4').textContent=kind==='unsupported'?'This browser can’t create the video':'The video couldn’t be created';
 const kept=ref.music?.blob?' Your previous video is still here.':'';
 box.querySelector('[data-video-recovery-copy]').textContent=(kind==='retry'?'Try a lighter render. It uses fewer frames and keeps the same vertical size.':kind==='unsupported'?'Upload a finished clip here, or try creating the video in a desktop browser.':'Upload a finished MP4 or WebM, or save this draft to continue later.')+kept;
 details.open=false;details.hidden=!error;details.querySelector('p').textContent=error;
 return retry.hidden?choose:retry;
}
function showFinishedVideoPicker(){
 const input=root.querySelector('#ms-finished-video');if(!input||!modal?.videoRecovery||wizardBusy())return;
 for(let el=input.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
 input.focus({preventScroll:true});input.scrollIntoView({block:'center'});
}
async function musicRender(automatic=false,retry=false){
 const ref=modal,m=ref?.music,canvas=root.querySelector('#ms-instagram-canvas'),s=root.querySelector('#ms-music-status'),form=root.querySelector('#ms-draft-form');if(!m?.audio||!canvas||!form||wizardBusy()||(retry&&ref.videoRecovery!=='retry'))return;
 if(!window.DTRMSMusic.supportedMime()||!canvas.captureStream){s.textContent='Video creation unavailable on this device.';const action=videoRecovery(ref,'unsupported');action?.focus();action?.scrollIntoView({block:'nearest'});return;}
 if(!root.querySelector('#ms-music-rights').checked){if(automatic&&c()?.drafts.find(d=>d.id===ref.draftId)?.reusedFrom){if(!await studioConfirm('Confirm you have permission to use this music, artwork and footage for promotion?')||modal!==ref||ref.music!==m)return;root.querySelector('#ms-music-rights').checked=true;}else{s.textContent=m.silent?'Confirm you have permission to use the artwork and footage first.':'Confirm you have permission to use the music, artwork and footage first.';root.querySelector('#ms-music-rights')?.focus();return;}}if(!automatic&&m.footage?.length&&!window.DTRMSMusic.cinematicStyle(root.querySelector('#ms-music-style').value)&&!videoDirection(ref)){s.textContent='Choose a cinematic style to include the selected footage, or remove the clips.';return;}
 stopMotionPreview(ref);musicUpdateClip(ref,false);const clip=m.clip,x=c(),o=instagramValues(form),meta={title:x.name,brand:brand(),genre:x.genre||x.type||'',artworkMode:o.postImageMode==='Image only'?'cover':'background',date:date(x.date),cta:M.promotionArtworkCTA(x,o.postPhase)};
 let style=root.querySelector('#ms-music-style').value,intensity=root.querySelector('#ms-music-intensity').value,direction=videoDirection(ref),directionSource=m.directionSource||'Local recommendation';const askAI=!retry&&automatic&&root.querySelector('#ms-auto-video-ai')?.checked&&M.aiOrder(writing()).length>0;const queue=askAI?M.aiOrder(writing()):[],profile=musicProfile(retry?'Lightweight':undefined);
 if(m.blob&&!await studioConfirm('Replace this video with a new version? The current video is kept if creation fails.'))return;
 if(modal!==ref||ref.music!==m)return;
 resetVideoPreviews(ref);
 const priorRecovery={kind:ref.videoRecovery,detail:ref.videoRecoveryDetail,automatic:m.lastRenderAutomatic};
 const source=canvas,scene=ref.sceneImage||null;root.querySelector('#ms-music-audio').pause();const progress=root.querySelector('#ms-music-progress'),cancel=root.querySelector('[data-action="music-cancel"]');m.controller=new AbortController();m.lastRenderAutomatic=automatic;videoRecovery(ref);const popup=aiProgressPopup('Creating your promotional video','Keep Studio visible.',()=>m.controller?.abort(),true);lockMediaForm(form,true);cancel.disabled=false;cancel.hidden=false;progress.hidden=false;progress.value=0;s.textContent=m.silent?'Creating your silent promotional video…':'Creating your music-reactive video…';
 try{
 const engine=window.DTRMSMusic,signal=m.controller.signal;
 if(automatic){
  popup.status.textContent='Planning your four scenes…';popup.update(.04);
  const {summary}=currentMusicAnalysis(ref),existing=direction;
  direction=engine.validateDirection(direction)||M.businessVideoDirection(x)||engine.autoDirection(x.genre||x.type,summary,direction);directionSource=existing?(m.directionSource||'Saved direction'):'Local recommendation';
  if(askAI){const ctx={action:'video_direction',name:String(x.name||'').slice(0,120),genre:String(x.genre||x.type||'').slice(0,150),audience:String(x.drafts.find(d=>d.id===ref.draftId)?.batchAudience??x.audience??'').slice(0,500),audio:summary,businessType:x.businessType||'',silent:m.silent===true};const result=await guidedAI(ctx,ref,engine.parseDirection,popup.status,[],signal);if(signal.aborted)throw Error('Video creation cancelled.');if(result){direction=result.value;directionSource='AI recommendation · '+result.model;}else directionSource=existing?'Saved direction · AI unavailable':'Local recommendation · AI unavailable';}
  if(modal!==ref||ref.music!==m||signal.aborted)throw Error('Video creation cancelled.');
  style=direction.styles[0];intensity=direction.intensity;popup.status.textContent='Creative direction ready. Preparing the video…';popup.update(.1);
 }
 const seed=(m.renderSeed||0)+1,planning=automatic ? .1 : 0,prep=m.footage?.length ? .25 : 0;
 const result=await engine.render({audio:m.audio,cover:source,start:clip.start,length:clip.length,style,scene,artwork:ref.igImage||null,meta,intensity,direction,footageClips:m.footage||[],seed,signal,profile,onPrepare:v=>{popup.status.textContent='Preparing real footage… '+Math.round(v*100)+'%';popup.update(planning+(1-planning)*prep*v);},onProgress:v=>{if(modal===ref){progress.value=v;s.textContent='Creating your video… '+Math.round(v*100)+'%';popup.status.textContent=s.textContent;popup.update(planning+(1-planning)*(prep+(1-prep)*v));}}});m.renderSeed=seed;if(modal!==ref)return;if(automatic){m.direction=direction;m.directionSource=directionSource;root.querySelector('#ms-music-style').value=style;root.querySelector('#ms-music-intensity').value=intensity;videoStyleDescription();directionSummary(ref);}const newUrl=URL.createObjectURL(result.blob);if(m.videoUrl)URL.revokeObjectURL(m.videoUrl);m.footageDirty=false;m.lastProfile=result.profile;m.blob=result.blob;m.videoUrl=newUrl;if(retry){root.querySelector('#ms-video-performance').value='Lightweight';autoMusicSummary(ref);}m.downloaded=false;m.videoId='';m.videoBlobStored=null;form.dataset.edited='1';form.elements.approved.checked=false;form.elements.videoApproved.checked=false;root.querySelector('#ms-music-preview').src=m.videoUrl;root.querySelector('#ms-music-result').hidden=false;updateVideoReview(ref);s.textContent=m.silent?'Silent video ready. Preview the picture and caption, approve it, then save your draft.':'Video ready. Preview the picture and sound, approve it, then save your draft.';progress.value=1;popup.finish(true,'Your promotional video is ready','Watch and listen before approving.',automatic?directionSource:'',root.querySelector('#ms-music-preview'));}
 catch(ex){if(modal===ref){
  const cancelled=m.controller.signal.aborted;
  s.textContent=(cancelled?'Video creation cancelled.':'Video creation stopped.')+' Your artwork and caption are unchanged.'+(m.blob?' Your previous video is still here.':'');
  let action=null;
  if(cancelled){
   m.lastRenderAutomatic=priorRecovery.automatic;
   // An interrupted retry has not failed. Restore the previous options
   // instead of returning keyboard focus to the now-hidden retry button.
   action=videoRecovery(ref,priorRecovery.kind,priorRecovery.detail);
  }else action=videoRecovery(ref,profile.name==='Lightweight'?'file':'retry',String(ex.message||''));
  popup.finish(false,cancelled?'Video creation cancelled':'Couldn’t create your video',cancelled?'Return to your draft whenever you’re ready.':'Return to the editor for the next step. Your draft hasn’t been replaced.','',action);
 }else popup.dispose();}finally{if(modal!==ref)popup.dispose();m.controller=null;if(form.isConnected){lockMediaForm(form,false);footageList(ref);updateVideoReview(ref);cancel.hidden=true;progress.hidden=true;}}
}
function musicDownload(){const m=modal?.music;if(!m?.blob)return;window.DTRMSArt.saveFile('music-promotion.'+(m.blob.type.startsWith('video/mp4')?'mp4':'webm'),m.blob);m.downloaded=true;root.querySelector('#ms-music-status').textContent='Video downloaded. You can also save it privately with your draft.';}


function isMusicKind(kind){return ['TikTok video','Short video idea'].includes(kind);}
function musicSaveSettings(ref){const m=ref.music;return {silent:m?.silent===true,start:m?.clip?.start||0,length:Number(root.querySelector('#ms-music-length')?.value)||15,style:root.querySelector('#ms-music-style')?.value||'Liquid Chrome',intensity:root.querySelector('#ms-music-intensity')?.value||'Balanced',performance:root.querySelector('#ms-video-performance')?.value||'Auto',direction:videoDirection(ref),directionSource:ref.music?.directionSource||'',footageDirty:!!m?.footageDirty};}
async function saveMusicAssets(ref,f,status){
 if(!isMusicKind(ref.kind))return {};
 if(ref.musicRestoring||ref.musicRestoreError)throw Error('Saved music could not be restored. Reopen the draft before saving.');
 const m=ref.music,data={audioId:'',audioName:'',videoId:'',videoCaption:f.elements.videoCaption.value.trim(),videoApproved:false,footageClips:[],musicSettings:musicSaveSettings(ref)};
 data.sceneBrief=f.elements.musicSceneBrief?.value||'';data.sceneId=ref.sceneData?(ref.sceneId||await storeMedia(ref.sceneData)):'';if(data.sceneId)ref.sceneId=data.sceneId;
 if(!m)return data;
 if(m.loading||ref.footagePreparing)throw Error('Wait for the media preparation to complete.');
 if(m.file){data.audioId=m.audioId||await window.DTRMSAV.store(request,m.file,'audio',v=>status.textContent='Saving private audio… '+Math.round(v*100)+'%');m.audioId=data.audioId;data.audioName=String(m.audioName||c().name+' — music').slice(0,120);}
 for(const [i,clip] of (m.footage||[]).entries()){clip.id=clip.id||await window.DTRMSAV.store(request,clip.blob,'video',v=>status.textContent='Saving private footage '+(i+1)+'… '+Math.round(v*100)+'%');data.footageClips.push({id:clip.id,name:clip.name,...(window.DTRMSMusic.stockSource(clip.source)?{source:window.DTRMSMusic.stockSource(clip.source)}:{})});}
 if(m.blob){data.videoId=m.videoId||await window.DTRMSAV.store(request,m.blob,'video',v=>status.textContent='Saving private video… '+Math.round(v*100)+'%');m.videoId=data.videoId;data.videoApproved=!!f.elements.videoApproved.checked&&!!data.videoCaption&&!m.footageDirty;}
 return data;
}
async function restoreMusicAssets(ref,d){
 if(!isMusicKind(ref.kind)||(!d.audioId&&!d.videoId&&!d.footageClips?.length&&!d.musicSettings?.silent))return;
 const f=root.querySelector('#ms-draft-form'),s=root.querySelector('#ms-music-status'),m={};ref.music=m;ref.musicRestoring=true;lockMediaForm(f,true);
 try{
  if(d.audioId){s.textContent='Opening your saved track…';const blob=await window.DTRMSAV.load(request,d.audioId,v=>{if(modal===ref)s.textContent='Opening your saved track… '+Math.round(v*100)+'%';});if(modal!==ref)return;m.file=blob;m.audioId=d.audioId;m.audioName=String(d.audioName||c().name+' — music').slice(0,120);m.audio=await window.DTRMSMusic.decode(blob);if(modal!==ref)return;m.audioUrl=URL.createObjectURL(blob);const a=root.querySelector('#ms-music-audio');a.src=m.audioUrl;root.querySelector('#ms-music-clip').hidden=false;root.querySelector('#ms-music-length').value=String(d.musicSettings?.length===30?30:15);root.querySelector('#ms-music-style').value=window.DTRMSMusic.styles.includes(d.musicSettings?.style)?d.musicSettings.style:'Audio spectrum';root.querySelector('#ms-music-intensity').value=window.DTRMSMusic.intensities.includes(d.musicSettings?.intensity)?d.musicSettings.intensity:'Balanced';root.querySelector('#ms-video-performance').value=window.DTRMSMusic.renderModes.includes(d.musicSettings?.performance)?d.musicSettings.performance:'Auto';m.direction=window.DTRMSMusic.validateDirection(d.musicSettings?.direction);m.directionSource=String(d.musicSettings?.directionSource||'Saved direction').slice(0,100);if(m.direction){root.querySelector('#ms-music-style').value=m.direction.styles[0];root.querySelector('#ms-music-intensity').value=m.direction.intensity;}videoStyleDescription();directionSummary(ref);root.querySelector('#ms-music-start').value=String(d.musicSettings?.start||0);musicUpdateClip(ref,!d.musicSettings&&!!d.reusedFrom);a.addEventListener('loadedmetadata',()=>{if(modal===ref&&m.clip)a.currentTime=m.clip.start;},{once:true});}
  if(!d.audioId&&d.musicSettings?.silent===true){m.silent=true;m.audio=makeSilentAudio();root.querySelector('#ms-music-clip').hidden=false;root.querySelector('#ms-music-length').value=String(d.musicSettings.length===30?30:15);root.querySelector('#ms-music-style').value=window.DTRMSMusic.styles.includes(d.musicSettings.style)?d.musicSettings.style:'Release showcase';root.querySelector('#ms-music-intensity').value=window.DTRMSMusic.intensities.includes(d.musicSettings.intensity)?d.musicSettings.intensity:'Subtle';root.querySelector('#ms-video-performance').value=window.DTRMSMusic.renderModes.includes(d.musicSettings.performance)?d.musicSettings.performance:'Auto';m.direction=window.DTRMSMusic.validateDirection(d.musicSettings.direction);m.directionSource=String(d.musicSettings.directionSource||'Business artwork recommendation').slice(0,100);updateSilentControls(ref);musicUpdateClip(ref,false);videoStyleDescription();directionSummary(ref);}
  m.footage=[];const decodedClips=new Map();m.footageDirty=!!d.musicSettings?.footageDirty;if(d.footageClips?.length){if(!Array.isArray(d.footageClips)||d.footageClips.length>window.DTRMSMusic.footageLimits.count)throw Error('Saved footage references need attention.');for(const record of d.footageClips){s.textContent='Opening your saved private footage…';let clip=decodedClips.get(record.id);if(!clip){const blob=await window.DTRMSAV.load(request,record.id);if(modal!==ref)return;clip=await window.DTRMSMusic.inspectFootage(blob);if(modal!==ref)return;decodedClips.set(record.id,clip);}m.footage.push({...clip,id:record.id,name:String(record.name||'Saved video clip').slice(0,100),source:window.DTRMSMusic.stockSource(record.source)});}footageList(ref);root.querySelector('#ms-footage-status').textContent=m.footage.length+' saved clip(s) restored.';}
  if(d.videoId){s.textContent='Opening your saved video…';m.blob=await window.DTRMSAV.load(request,d.videoId,v=>{if(modal===ref)s.textContent='Opening your saved video… '+Math.round(v*100)+'%';});if(modal!==ref)return;m.videoId=d.videoId;m.videoUrl=URL.createObjectURL(m.blob);root.querySelector('#ms-music-preview').src=m.videoUrl;root.querySelector('#ms-music-result').hidden=false;}
  s.textContent=d.reusedFrom&&m.audio&&!m.blob?'Campaign track selected. Confirm rights and create your video automatically.':m.silent?'Saved silent video settings restored. Review before publishing.':'Saved music and video restored. Review or schedule the approved video.';updateVideoReview(ref);
 }catch(ex){if(modal===ref){ref.musicRestoreError=true;s.textContent='Saved music or footage could not be opened.';recoveryInline(s,'media-read',ex.message);}}finally{ref.musicRestoring=false;if(f.isConnected){lockMediaForm(f,false);footageList(ref);updateVideoReview(ref);}}
}
async function restorePromotionAssets(ref,d){const x=c(),logoId=M.validLogoId(x?.identity?.logoId);if(logoId){const f=root.querySelector('#ms-draft-form'),status=root.querySelector('#ms-identity-logo-status');ref.igLoading=true;lockMediaForm(f,true);if(status)status.textContent='Opening the campaign logo…';try{ref.identityLogo=await campaignLogo(x);if(modal===ref){if(status)status.textContent='Campaign logo included in the free design. Image only leaves your artwork unchanged.';instagramDraw();}}catch(ex){if(modal===ref){ref.identityLogoError=true;if(status)status.textContent='Campaign logo unavailable. Reopen this draft to retry. '+ex.message;}}finally{ref.igLoading=false;if(f.isConnected)lockMediaForm(f,false);}}if(modal!==ref)return;if(d?.imageId){ref.igModel=/^(Cloudflare|Pollinations) · FLUX\.(1 Schnell|2 Klein 4B)$/.test(d.imageModel||'')?d.imageModel:'';await restorePostImage(ref,d.imageId);}if(modal===ref&&d)await restoreMusicAssets(ref,d);if(modal===ref&&d?.sceneId){const f=root.querySelector('#ms-draft-form');ref.musicRestoring=true;lockMediaForm(f,true);try{const r=await loadMedia(d.sceneId);if(modal===ref){musicSceneSet(ref,r.data,r.image,d.sceneId);root.querySelector('#ms-music-scene-status').textContent='Saved additional scene restored.';}}catch(ex){if(modal===ref){ref.musicRestoreError=true;root.querySelector('#ms-music-status').textContent=ex.message+' Reopen this draft before saving.';}}finally{ref.musicRestoring=false;if(f.isConnected)lockMediaForm(f,false);}}}
async function cleanupAV(){if(busy||dirty||mediaSaving)return studioAlert('Finish saving your workspace first.');if(!await studioConfirm('Remove unused audio and video uploads older than one day? Media referenced by saved drafts or favourites is kept.'))return;try{const r=await request('dtrms_av_cleanup',{});studioAlert(r.removed+' unused media item(s) removed.');}catch(ex){studioAlert(ex.message);}}

function mediaChoiceIcon(kind){const icons={image:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',camera:'<path d="M4 6h4l2-3h4l2 3h4v15H4z"/><circle cx="12" cy="13" r="4"/>',music:'<path d="M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3"/>',video:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>'};
 return '<span class="ms-media-choice-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[kind]||icons.image)+'</svg></span>';
}
function mediaFileChoice(title,detail,id,accept,kind,capture=''){
 return '<label class="ms-field ms-media-file-choice">'+mediaChoiceIcon(kind)+'<span class="ms-media-file-copy"><strong>'+e(title)+'</strong><small>'+e(detail)+'</small></span><input type="file" id="'+e(id)+'" accept="'+e(accept)+'" '+(capture?'capture="'+e(capture)+'"':'')+'></label>';
}
function mobileArtworkLayout(profile,o){
 const A=window.DTRMSArt,labels={'Square post':'Square','Portrait feed':'Portrait','Landscape promotion':'Landscape','Story / short video cover':'Full screen'};
 const formats=profile.formats.map(name=>{const [w,h]=A.formats[name];return '<button type="button" class="ms-art-layout-tile" data-action="instagram-layout:postFormat|'+e(name)+'" aria-pressed="'+(o.postFormat===name)+'"><span class="ms-art-layout-icon" aria-hidden="true"><i style="aspect-ratio:'+w+'/'+h+'"></i></span><strong>'+e(labels[name]||name)+'</strong><small>'+w+' × '+h+'</small></button>';}).join('');
 const choice=(field,value,label,detail,active)=>'<button type="button" class="ms-art-layout-tile" data-action="instagram-layout:'+field+'|'+e(value)+'" aria-pressed="'+active+'"><strong>'+e(label)+'</strong><small>'+e(detail)+'</small></button>';
 return '<section class="ms-art-layout" aria-label="Artwork layout"><h4>Image format</h4>'+(profile.formats.length>1?'<div class="ms-art-layout-grid" role="group" aria-label="Image format">'+formats+'</div>':'<p class="ms-art-fixed-format">'+e(labels[profile.formats[0]]||profile.formats[0])+' · '+A.formats[profile.formats[0]].join(' × ')+' · selected for this platform</p>')+'<div id="ms-art-image-layout" hidden><h4>Fit your artwork</h4><div class="ms-art-layout-grid" role="group" aria-label="Image framing">'+choice('postImageFit','Crop to fill','Fill the frame','May crop the edges',o.postImageFit!=='Preserve artwork')+choice('postImageFit','Preserve artwork','Keep whole image','Keep all the original artwork',o.postImageFit==='Preserve artwork')+'</div><h4>Text on the image</h4><div class="ms-art-layout-grid" role="group" aria-label="Text overlay">'+choice('postImageMode','Add campaign text','Add campaign text','Use the branded layout',o.postImageMode==='Add campaign text')+choice('postImageMode','Image only','Image only','Keep your supplied design',o.postImageMode==='Image only')+'</div></div></section>';
}
function mobileArtworkThemes(selected){
 const themes=window.DTRMSArt.themes;
 return '<div class="ms-artwork-theme-picker" id="ms-artwork-theme-picker" hidden><p>Tap a colour to preview it on your artwork.</p><div class="ms-artwork-theme-grid" role="group" aria-label="Artwork colour themes">'+Object.entries(themes).map(([name,colors])=>'<button type="button" class="ms-artwork-theme-tile" data-action="instagram-theme-pick:'+e(name)+'" aria-pressed="'+(selected===name)+'"><span class="ms-artwork-theme-swatch" aria-hidden="true" style="--art-theme-start:'+e(colors[0])+';--art-theme-end:'+e(colors[1])+'"></span><strong>'+e(name)+'</strong><span class="ms-theme-selected" aria-hidden="true">✓</span></button>').join('')+'</div></div>';
}
function dexSiblingArtwork(x,d){
 const kinds=['Facebook post','Instagram post'];
 if(!d?.batchId||d.imageId||!['Dex weekly drafts','Dex shop suggestion'].includes(d.batchLabel)||(!kinds.includes(d.kind)&&d.kind!=='Instagram / Facebook Story'))return null;
 const source=x?.drafts.find(a=>a.id!==d.id&&a.batchId===d.batchId&&a.kind!==d.kind&&kinds.includes(a.kind)&&/^[a-f0-9]{64}$/.test(a.imageId||''));
 return source||null;
}
async function useDexSiblingArtwork(button){
 const ref=modal,x=c(),f=root.querySelector('#ms-draft-form');
 if(!ref?.instagram||!f||wizardBusy()||ref.igImage||ref.igData||ref.igLoadError)return;
 const source=dexSiblingArtwork(x,x?.drafts.find(d=>d.id===ref.draftId));
 if(!source)return;
 const status=f.querySelector('#ms-instagram-image-status'),imageId=source.imageId;
 ref.igLoading=true;lockMediaForm(f,true);status.textContent='Opening the saved image…';
 try{
  const {data,image}=await loadMedia(imageId);
  if(modal!==ref||!f.isConnected||c()!==x)return;
  ref.igPrevious=null;ref.igModel=source.imageModel||'';ref.igData=data;ref.igImage=image;ref.igStoredData=data;ref.igStoredId=imageId;
  f.elements.postImageMode.value=M.promotionOptions(x,source,source.kind).postImageMode;
  f.elements.postImageFit.value='Preserve artwork';
  f.elements.approved.checked=false;f.dataset.edited='1';
  instagramDraw();
  status.textContent='Image reused. Check the preview and image description before saving.';
  if(document.activeElement===button||document.activeElement===document.body)status.focus({preventScroll:true});
 }catch{
  if(modal===ref)status.textContent='Could not open that image. Your current design is unchanged. Try again or choose a different image.';
 }finally{ref.igLoading=false;if(f.isConnected)lockMediaForm(f,false);}
}
function photoReviewActions(){
 return '<div class="ms-photo-review-edit" role="group" aria-label="Edit your post">'+
 btn('Edit wording & link','wizard-review-edit:wording','quiet')+
 btn('Change artwork','wizard-review-edit:artwork','quiet')+'</div>';
}
function editPhotoReview(part){
 const w=modal?.wizard,f=root.querySelector('#ms-draft-form');
 if(!modal?.simplePhoto||!w||w.parts[w.index]!=='review'||wizardBusy()||!['wording','artwork'].includes(part))return;
 f.querySelector('.ms-photo-review-options').open=false;
 w.index=w.parts.indexOf(part);
 wizardRender();
}
function shopTrackingEditorMarkup(x,d,kind){
 if(d.approved||d.videoApproved||(d.id&&studioProtected(x,d)))return '';
 const facebook=kind==='Facebook post',shop=['Facebook post','Instagram post','TikTok video'].includes(kind)&&shopTrackingAvailable(x);
 if(!facebook&&!shop)return '';
 const platform=kind==='Instagram post'?'Instagram':'TikTok';
 return '<details class="ms-facebook-tags" data-facebook-tags><summary>Measure visits from this post</summary>'+
  (shop?'<p class="ms-muted">'+(facebook?'Connect this draft to the shop order report using the saved campaign link.':'Prepare a verified '+platform+' profile or supported link-field URL. Caption links may not be clickable; Studio will not change your social account.')+'</p><button type="button" class="ms-btn primary" data-facebook-shop-track>Track shop orders from this post</button>':'')+
  (facebook?'<p class="ms-muted">Use a public campaign label to find visits in your website analytics. This changes the draft link and caption only.</p><label class="ms-field"><span>Campaign label</span><input type="text" maxlength="60" placeholder="e.g. Winter release" data-facebook-tag-label autocomplete="off"></label><button type="button" class="ms-btn quiet" data-facebook-tag-apply>Add campaign tags</button>':'')+
  '<div class="ms-form-actions">'+(!facebook?'<button type="button" class="ms-btn quiet" data-shop-copy-profile hidden>Copy profile link</button>':'')+'<button type="button" class="ms-btn quiet" data-facebook-tag-undo hidden>Undo tags</button></div><p class="ms-muted" role="status"></p></details>';
}
function facebookCampaignLinkUI(form){
 const tags=form?.querySelector('[data-facebook-tags]');
 if(!tags)return;
 const editor=modal,platform={'Facebook post':'facebook','Instagram post':'instagram','TikTok video':'tiktok'}[editor.kind],facebook=platform==='facebook';
 const url=form.elements.postLink,caption=platform==='tiktok'?form.elements.videoCaption:form.elements.text,label=tags.querySelector('[data-facebook-tag-label]'),notice=tags.querySelector('[role=status]'),
  apply=tags.querySelector('[data-facebook-tag-apply]'),shop=tags.querySelector('[data-facebook-shop-track]'),undo=tags.querySelector('[data-facebook-tag-undo]'),copy=tags.querySelector('[data-shop-copy-profile]');
 const suggested=String(c()?.name||'').trim();
 if(label&&M.campaignTrackingLabel(suggested))label.value=suggested;
 let change=null,pending=false,editSequence=0,verifiedLink='';
 function reset(){editSequence++;change=null;verifiedLink='';undo.hidden=true;if(copy){copy.hidden=true;copy.textContent='Copy profile link';}notice.textContent='';}
 function setLink(link,text){
  url.value=link;if(facebook)caption.value=text;
  url.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function canEdit(){
  if(!form.isConnected||modal!==editor||!platform||wizardBusy()||sessionMismatch||form.elements.approved.checked||form.elements.videoApproved?.checked)return false;
  const campaign=c(),saved=campaign?.drafts.find(d=>d.id===editor.draftId);
  if(editor.draftId&&(!saved||studioProtected(campaign,saved)||saved.videoApproved)){notice.textContent='This post is protected. Use a new draft to tag a link.';return false;}
  return !!campaign;
 }
 function applyResult(result,message){
  if(result.error){notice.textContent=result.error;return;}
  const original={link:url.value,text:caption.value};
  setLink(result.link,result.text);
  change={original,result};undo.hidden=false;notice.textContent=message;
 }
 function add(){
  if(pending||!canEdit())return;
  applyResult(M.facebookCampaignLink(url.value,label.value,caption.value),'Tagged link added to the caption. Review it before saving your draft.');
 }
 async function trackShop(){
  if(pending||!canEdit())return;
  const campaign=c(),original={link:url.value,text:caption.value},sequence=editSequence,step=editor.wizard?.index;
  const base=original.link.trim(),already=!facebook&&M.shopTaggedBase(base)===campaign.link;
  if(!shopTrackingAvailable(campaign)||(!already&&base!==campaign.link)){notice.textContent='Use the saved campaign website link before adding shop tracking.';return;}
  pending=true;shop.disabled=true;if(apply)apply.disabled=true;notice.textContent='Checking your saved campaign link…';
  try{
   const data=await request('dtrms_shop_campaign_tracking',{campaign:campaign.id,days:'7',source:platform,mode:'links'});
   if(!canEdit()||c()?.id!==campaign.id||c()?.link!==campaign.link||editSequence!==sequence||url.value!==original.link||caption.value!==original.text)return;
   if(editor.wizard?.index!==step){notice.textContent='Return to this step and try again.';return;}
   const checked=M.shopCampaignTrackingInfo(data,campaign,cfg.siteHome||cfg.siteUrl||location.origin+'/',7,platform);
   if(!shopTrackingAvailable(campaign)||!checked)throw Error('The campaign link could not be verified.');
   if(facebook){
    const tag=new URL(checked.links.facebook).searchParams.get('utm_campaign');
    const result=M.facebookCampaignLink(original.link,tag,original.text);
    if(!result.error&&new URL(result.link).href!==checked.links.facebook)throw Error('The returned link did not match the saved destination.');
    applyResult(result,'Shop tracking added to your draft. Review before saving; no post has been sent.');
   }else{
    if(already&&base!==checked.links[platform])throw Error('This is not the verified link for this platform. Restore the original campaign link first.');
    if(!already)applyResult({link:checked.links[platform],text:original.text},'');
    verifiedLink=checked.links[platform];copy.hidden=false;copy.textContent='Copy profile link';
    notice.textContent='Tracking link ready. Copy it into your '+(platform==='instagram'?'Instagram':'TikTok')+' profile or supported link field. Your caption and account are unchanged.';
   }
  }catch(ex){if(form.isConnected&&modal===editor&&editSequence===sequence)notice.textContent=ex.message||'Shop tracking is unavailable.';}
  finally{pending=false;if(form.isConnected){shop.disabled=false;if(apply)apply.disabled=false;}}
 }
 url.addEventListener('input',reset);
 caption.addEventListener('input',reset);
 label?.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();add();}});
 apply?.addEventListener('click',add);
 shop?.addEventListener('click',trackShop);
 copy?.addEventListener('click',async()=>{if(canEdit()&&verifiedLink&&url.value===verifiedLink)await copyValue(verifiedLink,copy,url);});
 undo.addEventListener('click',()=>{
  if(!change||pending||!canEdit()||url.value!==change.result.link||caption.value!==change.result.text)return;
  setLink(change.original.link,change.original.text);
  (shop||apply).focus({preventScroll:true});
  notice.textContent='Original link and caption restored.';
 });
}
function bindPastEventFollowUp(x,d,editor){
 const box=root.querySelector('[data-dex-event-follow-up]'),f=root.querySelector('#ms-draft-form');
 if(!box||!f)return;
 const apply=box.querySelector('[data-use-event-follow-up]'),undo=box.querySelector('[data-undo-event-follow-up]'),status=box.querySelector('[role="status"]');
 const fields=['text','postLink','postPhase'],read=()=>Object.fromEntries(fields.map(key=>[key,f.elements[key].value]));
 const suggestion={text:M.weeklyEventFollowUpText(x),postLink:'',postPhase:'After launch'};
 const canEdit=()=>modal===editor&&!wizardBusy()&&!sessionMismatch&&!studioProtected(x,d);
 let previous=null;
 function set(values){
  for(const key of fields)f.elements[key].value=values[key];
  f.elements.approved.checked=false;f.dataset.edited='1';
  editor.igLastCTA=M.promotionCTA(editor.kind,instagramValues(f),x);
  instagramDraw();updateWizardGuide();
 }
 apply.addEventListener('click',()=>{
  if(!canEdit()||previous)return;
  previous=read();set(suggestion);
  apply.disabled=true;undo.hidden=false;undo.focus({preventScroll:true});
  status.textContent='Added to the editor, not saved. Check artwork for the old date before approving.';
 });
 undo.addEventListener('click',()=>{
  if(!canEdit()||!previous)return;
  if(fields.some(key=>read()[key]!==suggestion[key])){
   status.textContent='Your newer edits were kept. Undo is only available before you edit the suggestion.';
   return;
  }
  set(previous);previous=null;apply.disabled=false;apply.focus({preventScroll:true});undo.hidden=true;
  status.textContent='Restored your previous wording, link and timing.';
 });
}
function instagramForm(d,kind='Instagram post',guided=false){return withChoiceProfile(M.campaignBusinessProfile(c()),()=>instagramFormInner(d,kind,guided),c());}
function instagramFormInner(d,kind='Instagram post',guided=false){
 const x=c();if(!x){studioAlert('Choose a campaign before creating a promotional post.');return;}d=d||{};const prefs=savedCreationDefaults(),o=M.promotionOptions(x,d.id||d.post?d:{...d,post:{postTone:prefs.tone,postTheme:prefs.theme}},kind),profile=M.promotionProfileFor(x,kind),A=window.DTRMSArt;const imageReady=!!cfg.providers?.cloudflare_image?.ready,styles=M.reusableStyles(x,state.campaigns,kind),simpleVideo=front&&guided&&isMusicKind(kind),simplePhoto=front&&guided&&!isMusicKind(kind);const siblingArtwork=dexSiblingArtwork(x,d),pastEventDraft=M.weeklyEventDraftNeedsReview(x,d);
 const offerFollowUp=guided&&pastEventDraft&&['Facebook post','Instagram post'].includes(kind)&&!studioProtected(x,d);
 const followUpChoice=offerFollowUp?'<details data-dex-event-follow-up><summary>See a suggested follow-up</summary><p data-event-follow-up-sample>'+e(M.weeklyEventFollowUpText(x))+'</p><p>This replaces the wording in the editor and clears the old link. Add a replay link only if you have one.</p><div class="ms-links"><button type="button" class="ms-btn quiet" data-use-event-follow-up>Use this wording</button><button type="button" class="ms-btn quiet" data-undo-event-follow-up hidden>Undo</button></div><p role="status"></p></details>':'';

 show('Create your '+kind,`${front&&guided?'<div class="ms-editor-campaign"><span class="ms-eyebrow">CAMPAIGN</span><strong>'+e(x.name)+'</strong></div>':'<p class="ms-eyebrow">PREPARE PROMOTION · '+e(kind.toUpperCase())+'</p>'}<p class="${front&&guided?'ms-step-intro':''}">${guided?(d?.reusedFrom?'Artwork and link reused. Check this platform’s wording and final preview.':'Check the suggested wording, then review the artwork.') : e(profile.tip)+' Check the destination link, preview and save.'}</p>${d.dexCaption?'<p class="ms-note">Dex caption · New draft. Your existing posts won’t change. Check the wording and link before saving.</p>':''}${d.id&&M.draftCaptionIssue(d)?'<p class="ms-note" role="status">Public wording needs correction: '+e(M.draftCaptionIssue(d))+' Use suggested wording or edit the caption before approving.</p>':''}${pastEventDraft?'<div class="ms-note" data-dex-past-event><strong>This event date has passed</strong><p>Before publishing, turn the invitation into a follow-up. Replace or remove the old event link in both the caption and the destination field. Only mention a replay if you have a working link.</p>'+(guided?'<button type="button" class="ms-btn quiet" data-dex-past-event-review>Review wording and link</button>':'')+followUpChoice+'</div>':d?.packageDate?'<p class="ms-note">Suggested publishing day: '+e(date(d.packageDate))+' (not scheduled).</p>':''}<form id="ms-draft-form" ${guided?'class="ms-wizard-form'+(simpleVideo?' ms-simple-video-wizard':simplePhoto?' ms-simple-photo-wizard':'')+'"':''}>${guided?'<div id="ms-wizard-progress" class="ms-wizard-progress" role="status"></div><aside id="ms-context-guide" class="ms-context-guide" aria-label="Studio next action"><span class="ms-eyebrow">STUDIO GUIDE</span><div role="status" aria-live="polite" aria-atomic="true"><strong data-guide-title></strong><p data-guide-detail></p></div>'+btn('Show me','wizard-show-next','text-link','hidden')+'<details class="ms-editor-help"><summary>Instructions for this step</summary><div data-editor-help></div></details></aside>':''}<div class="ms-instagram-grid"><div data-wizard-inputs><section data-wizard-part="wording"><h3>${guided?'Destination link':'1. Where should people go?'}</h3>${field(M.isBusinessCampaign(x)?'Website, product or booking URL':'Release, pre-save or website URL','postLink',o.postLink,'url','maxlength="1000" placeholder="https://…"')}${shopTrackingEditorMarkup(x,d,kind)}<p class="ms-muted">${guided?'Add the page you want people to visit, or leave blank if it is not ready.':e(profile.guidance)+' If you have no link yet, leave it blank.'}</p><details><summary>Personalise the wording (optional)</summary>${select('Writing style','postTone',studioToneOptions(M.campaignBusinessProfile(x),o.postTone),o.postTone)}${select('When will this post go live?','postPhase',M.instagramPhases,o.postPhase)}${area(M.businessCampaignGuidance(x)?'Extra verified business details':'Extra verified details (artist, track names or release information)','postDetail',o.postDetail,'maxlength="500" rows="3"')}</details><h3>${guided?'': '2. '}${e(profile.label)}</h3>${styles.length?`<details><summary>Reuse a previous post style (optional)</summary><p>Suggested: ${e(styles[0].campaignName)}. Reuse its tone, colour and format, with fresh wording and the current campaign link. No previous media or approval is copied.</p>${btn('Reuse this style','reuse-style')}</details>`:''}${writing().length?btn(isMusicKind(kind)?'Write my public video caption with AI':'Write this for me with AI','instagram-ai','primary'):''}${btn(kind==='Instagram post'?'Use suggested caption':'Use suggested wording','instagram-template')}<p data-smart-status role="status"></p>${writing().length?'<small class="ms-ai-disclosure">AI uses campaign details to prepare wording.</small>':''}${isMusicKind(kind)?'<div id="ms-video-caption-wording"></div><details class="ms-private-storyboard"><summary>Optional private video plan (not published)</summary>'+area('Private video storyboard','text',d?.text||M.promotionText(x,brand(),kind,o),'required maxlength="2200" rows="5"')+'</details>':area('Your promotional content','text',d?.text||M.promotionText(x,brand(),kind,o),'required maxlength="2200" rows="8"')}<p class="ms-muted" id="ms-instagram-link-status"></p></section><section data-wizard-part="artwork"><h3>${guided?'':'3. '}${profile.vertical?'Your vertical cover / frame':'Your image'}</h3>${simpleVideo?'<p class="ms-muted">Use this vertical cover or change it below.</p><details class="ms-video-cover-options"><summary>Change the cover</summary>':front&&guided?'<p class="ms-muted">Happy with your preview? Continue. Otherwise choose a different image below.</p>':'<p>Start with the ready-made graphic, upload your own cover artwork, or generate a background with AI.</p>'}${siblingArtwork?btn('Reuse '+siblingArtwork.kind.replace(' post','')+' image','dex-art-reuse','quiet') :''}${front?mediaFileChoice('Choose photo or artwork','Use an image from your phone','ms-instagram-upload','image/*','image'):'<label class="ms-field"><span>Upload your own image (PNG, JPEG or WebP)</span><input type="file" id="ms-instagram-upload" accept="image/png,image/jpeg,image/webp"></label>'}${libraryPicker('cover',['Artwork','Scene image','Logo'],'Choose artwork from your library')}${front?'<details class="ms-media-extra"><summary>Take a photo or check image formats</summary>'+mediaFileChoice('Take a photo (if supported)','Use your camera','ms-instagram-camera','image/*','camera','environment')+'<p class="ms-muted">Large photos are resized automatically. If HEIC does not open, export as JPEG.</p></details>':''}${imageAIControls('Generate image with AI','instagram-image-ai')}${btn('Restore previous artwork','instagram-undo-ai','quiet','hidden')}<div class="ms-artwork-choice"><p id="ms-artwork-choice" role="status" aria-live="polite"></p>${btn('View free design','instagram-image-clear','quiet')}${btn('Choose a colour theme','instagram-design-theme',front&&guided?'quiet':'text-link',front&&guided?'aria-expanded="false" aria-controls="ms-artwork-theme-picker"':'')}${front&&guided?mobileArtworkThemes(o.postTheme):''}</div>${front&&guided?mobileArtworkLayout(profile,o):''}<details id="ms-image-style"><summary>Image settings</summary>${select('Image size','postFormat',profile.formats,o.postFormat)}${select('How to use your image','postImageMode',['Add campaign text','Image only'],o.postImageMode)}${select('Artwork framing','postImageFit',['Crop to fill','Preserve artwork'],o.postImageFit||'Crop to fill')}${select('Colour theme','postTheme',Object.keys(A.themes),o.postTheme)}${choiceField('AI image description','postImageBrief',o.postImageBrief,'maxlength="500" rows="3"','textarea',false,[],'brief',true)}${field('Image description for accessibility (optional)','postAlt',o.postAlt,'text','maxlength="300"')}<p class="ms-muted">Restore a previously downloaded Studio image project (JSON).</p><label class="ms-field"><span>Restore editable project</span><input type="file" id="ms-instagram-import" accept=".json,application/json"></label></details>${simpleVideo?'</details>':''}<p id="ms-identity-logo-status" role="status"></p><p id="ms-instagram-image-status" role="status" tabindex="-1"></p></section></div><div class="ms-instagram-preview"><div class="ms-instagram-header"><strong>${e(brand())}</strong><small>${e(profile.preview)}</small></div><canvas id="ms-instagram-canvas" aria-label="Promotional graphic preview"></canvas>${front&&guided?'<button type="button" class="ms-btn quiet ms-artwork-enlarge" data-action="artwork-enlarge">View larger artwork</button>':''}${front&&guided?'<button type="button" class="ms-btn quiet ms-wording-preview-toggle" data-action="wizard-caption-preview" aria-expanded="false" aria-controls="ms-instagram-preview-text ms-instagram-count">Show caption preview</button>':''}<p class="ms-caption-label" id="ms-caption-label">${e(isMusicKind(kind)?'Private storyboard':profile.label)} preview</p><p id="ms-instagram-preview-text" aria-labelledby="ms-caption-label"></p><p class="ms-muted" id="ms-instagram-count"></p>${simplePhoto?'<div class="ms-photo-review-link"><strong>Destination link</strong><p data-review-link></p></div>':''}<details class="ms-post-exports" ${guided?'':'open'}><summary>Export options</summary>${btn('Download post image','instagram-download','quiet')}${profile.vertical&&kind!=='Instagram / Facebook Story'?btn('Export silent 6-second teaser','promotion-video'):''}${btn('Download editable image project','instagram-project')}<p class="ms-muted">Editable project: a Studio backup you can restore to change the design later.</p></details></div></div>${profile.vertical&&kind!=='Instagram / Facebook Story'?'<div data-wizard-part="video">'+musicMarkup(d,simpleVideo)+'</div>':''}<section data-wizard-part="review">${front&&guided?'<div class="ms-final-check-intro"><strong>Final check</strong><p>'+ (simplePhoto?'Check the preview and confirm you have permission to use the artwork. Next you can choose how to publish. Nothing is sent here.':'Check the finished content and confirm permission to use it. Approving alone does not publish anything.')+'</p></div>':''}${simplePhoto?photoReviewActions():''}${guided&&isMusicKind(kind)?'<div id="ms-final-video-summary"><h3>Review the actual finished video</h3><div id="ms-final-video-player"></div><p data-final-video-status role="status"></p><strong>Public caption</strong><p data-final-caption class="ms-final-caption"></p><strong>Destination</strong><p data-final-link></p></div>':''}<label class="ms-task"><input name="approved" type="checkbox" ${d?.approved?'checked':''}> I have checked the wording, link and artwork rights</label><div class="ms-form-actions" ${guided?'hidden':''}>${btn('Copy destination URL','instagram-copy-link')}${btn(isMusicKind(kind)?'Copy public video caption':'Copy text','copy-draft')}${d?.id?btn('Remove draft','remove-draft:'+d.id,'danger'):''}${submit('Save draft')}${d?.approved&&(['Instagram post','Facebook post'].includes(kind)||(isMusicKind(kind)&&d.videoId&&d.videoApproved))?btn('Schedule approved post','pub-start','primary'):''}</div></section>${guided?'<div class="ms-wizard-actions"><p id="ms-wizard-status" role="status"></p>'+btn('Back','wizard-back','quiet')+btn('Continue','wizard-next','primary')+'<button class="ms-btn primary" type="submit" data-publish-after>'+ (simplePhoto?'Approve &amp; continue':'Approve &amp; publish')+'</button>'+(simplePhoto?'<details class="ms-photo-review-options" hidden><summary>Save without publishing</summary><button class="ms-btn quiet" type="submit">Approve &amp; save</button>'+btn('Save for later','wizard-later','quiet')+'</details>'+btn('Save for later','wizard-later','quiet','data-save-before-review'):'<button class="ms-btn quiet" type="submit">Approve &amp; save</button>'+btn('Save for later','wizard-later','quiet'))+'</div>':''}</form>`,'',{draftId:d?.id,kind,instagram:true,igImage:null,igData:'',igProjectSaved:false,igLastCTA:M.promotionCTA(kind,o,x),lesson:false,simpleVideo,simplePhoto,simpleGuide:simpleVideo,wizard:guided?{index:M.resumePromotionStep(d,kind),parts:isMusicKind(kind)?['wording','artwork','video','review']:['wording','artwork','review']}:null});
 const eventReview=root.querySelector('[data-dex-past-event-review]'),editor=modal;
 eventReview?.addEventListener('click',()=>{
  if(modal!==editor||wizardBusy())return;
  const w=editor.wizard,index=w?.parts.indexOf('wording')??-1;
  if(index>=0){w.index=index;wizardRender();}
 });
 bindPastEventFollowUp(x,d,editor);
 facebookCampaignLinkUI(root.querySelector('#ms-draft-form'));placeVideoCaption('wording');instagramDraw();if(isMusicKind(kind))videoStyleDescription();if(guided)wizardRender(false);restorePromotionAssets(modal,d);
}
function placeVideoCaption(part){const f=root.querySelector('#ms-draft-form'),field=f?.elements.videoCaption?.closest('label'),slot=f?.querySelector(part==='video'?'#ms-video-caption-review':'#ms-video-caption-wording');if(field&&slot&&field.parentElement!==slot)slot.append(field);}
function invalidateRenderedVideo(reason,ref=modal){
 const f=root.querySelector('#ms-draft-form');if(!ref?.instagram||!isMusicKind(ref.kind)||!f)return;
 if(!ref.music?.blob)return;
 ref.music.footageDirty=true;f.elements.videoApproved.checked=false;f.elements.approved.checked=false;f.dataset.edited='1';
 const status=root.querySelector('#ms-music-status');if(status)status.textContent=reason+' Create a new video or import a finished video to approve. Your previous video is retained.';
 updateVideoReview(ref);
}
function currentPromotionGuide(ref=modal){
 const f=root.querySelector('#ms-draft-form'),w=ref?.wizard;if(!f||!w)return null;
 const video=isMusicKind(ref.kind);
 return M.promotionGuidance({kind:ref.kind,business:M.isBusinessCampaign(c()),silent:ref.music?.silent===true,step:w.parts[w.index],busy:!!wizardBusy(),caption:video?f.elements.videoCaption?.value:f.elements.text.value,phase:f.elements.postPhase.value,link:f.elements.postLink.value,hasImage:!!ref.igImage,imageError:!!ref.igLoadError,mediaError:!!ref.musicRestoreError,hasVideo:!!ref.music?.blob,staleVideo:!!ref.music?.footageDirty,hasAudio:!!ref.music?.audio,rights:!!f.querySelector('#ms-music-rights')?.checked,videoApproved:!!f.elements.videoApproved?.checked,approved:!!f.elements.approved.checked});
}
function updateWizardGuide(){
 const host=root.querySelector('#ms-context-guide'),g=currentPromotionGuide();if(!host||!g)return;
 host.dataset.guideState=g.state;host.dataset.guideTarget=g.target;
 const title=host.querySelector('[data-guide-title]'),detail=host.querySelector('[data-guide-detail]'),button=host.querySelector('[data-action="wizard-show-next"]');
 if(title.textContent!==g.title)title.textContent=g.title;if(detail.textContent!==g.detail)detail.textContent=g.detail;
 // The ordinary Continue/Save buttons already provide the primary action.
 button.hidden=!g.target||['next','save'].includes(g.target)||(modal?.simpleVideo&&!['artwork-step','wording-step','video-step'].includes(g.target));const slot=host.querySelector('[data-editor-help]'),step=modal?.wizard?.parts[modal.wizard.index];if(slot&&slot.dataset.step!==step){slot.dataset.step=step;slot.innerHTML=M.editorHelp(step).map(id=>visibleHelp().find(a=>a.id===id)).filter(Boolean).map(helpArticle).join('');slot.parentElement.open=false;}
}
function showWizardNext(){
 const f=root.querySelector('#ms-draft-form'),w=modal?.wizard,g=currentPromotionGuide();if(!f||!w||!g||wizardBusy())return;
 const steps={'artwork-step':'artwork','wording-step':'wording','video-step':'video'};
 if(steps[g.target]){const index=w.parts.indexOf(steps[g.target]);if(index>=0){w.index=index;wizardRender();}return;}
 const selectors={link:'[name="postLink"]',caption:isMusicKind(modal.kind)?'[name="videoCaption"]':'[name="text"]',music:'#ms-music-file','silent-video':'[data-action="music-silent"]',rights:'#ms-music-rights','create-video':'[data-action="music-auto-render"]','video-approval':'[name="videoApproved"]',approval:'[name="approved"]'};
 const target=selectors[g.target]&&f.querySelector(selectors[g.target]);if(!target||target.disabled)return;for(let el=target.parentElement;el&&el!==f;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
 if(target.closest('[hidden]'))return;target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'auto'});
}
function updateVideoReview(ref=modal){
 const f=root.querySelector('#ms-draft-form'),note=f?.querySelector('#ms-video-review-status'),approval=f?.elements.videoApproved;
 if(!f||!isMusicKind(ref?.kind)){updateWizardGuide();return;}
 const dirty=!!ref.music?.footageDirty,ready=!!ref.music?.blob&&!dirty;
 if(ref.simpleVideo&&f.dataset.wizardCurrent==='video')f.querySelector('[data-action="wizard-next"]').hidden=!ready;
 if(approval){if(!('mediaDisabled' in approval.dataset))approval.disabled=dirty;if(dirty)approval.checked=false;}
 if(note){note.hidden=!dirty;note.textContent=dirty?'Video needs updating. Your previous video is kept for reference, but cannot be approved or published until you create or import a replacement.':'';}
 const summary=f.querySelector('#ms-final-video-summary');if(summary){summary.querySelector('[data-final-caption]').textContent=f.elements.videoCaption.value;summary.querySelector('[data-final-link]').textContent=f.elements.postLink.value||'No destination link supplied';summary.querySelector('[data-final-video-status]').textContent=ready?'Review the finished video and public caption.':'Return to the video step to create or approve a current video.';}updateWizardGuide();
}
function placeFinalVideo(part){
 const f=root.querySelector('#ms-draft-form'),video=f?.querySelector('#ms-music-preview'),slot=f?.querySelector(part==='review'?'#ms-final-video-player':'#ms-video-player-slot');if(video&&slot&&video.parentElement!==slot){video.pause();slot.append(video);}
}
function wizardRender(focus=true){const f=root.querySelector('#ms-draft-form'),w=modal?.wizard;if(!f||!w)return;const part=w.parts[w.index];placeVideoCaption(part);placeFinalVideo(part);f.dataset.wizardCurrent=part;const previewToggle=f.querySelector('[data-action="wizard-caption-preview"]');if(previewToggle){previewToggle.hidden=part!=='wording';setWizardCaptionPreview(!!w.captionPreview);}const previewLabel=f.querySelector('.ms-instagram-header small');if(previewLabel)previewLabel.textContent=part==='wording'?'Live wording preview — updates as you edit':M.promotionProfile(modal.kind).preview;const names={wording:'Check your wording and link',artwork:modal.simpleVideo?'Review your cover':'Choose your artwork',video:modal.simpleVideo?'Make your video':'Create and review your video',review:modal.simplePhoto?'Review your post':'Approve your finished draft'};const progress=f.querySelector('#ms-wizard-progress');progress.innerHTML=modal.simpleVideo?'<span class="ms-eyebrow">STEP '+(w.index+1)+' OF '+w.parts.length+'</span><h3 tabindex="-1">'+e(names[part])+'</h3>':front?guidedSteps(w.parts.map(p=>({wording:'Wording',artwork:'Artwork',video:'Video',review:'Review'})[p]),w.index)+'<h3 tabindex="-1">'+e(names[part])+'</h3>':'<span class="ms-eyebrow">STEP '+(w.index+1)+' OF '+w.parts.length+'</span><h3 tabindex="-1">'+e(names[part])+'</h3><div class="ms-journey-track" aria-hidden="true">'+w.parts.map((_,i)=>'<span class="'+(i<w.index?'done':i===w.index?'current':'')+'"></span>').join('')+'</div>';for(const el of f.querySelectorAll('[data-wizard-part]'))el.hidden=el.dataset.wizardPart!==part;f.querySelector('[data-wizard-inputs]').hidden=!['wording','artwork'].includes(part);const grid=f.querySelector('.ms-instagram-grid');if(modal.simpleVideo){const preview=grid.querySelector('.ms-instagram-preview');if(part==='artwork'&&grid.firstElementChild!==preview)grid.prepend(preview);else if(part!=='artwork'&&grid.lastElementChild!==preview)grid.append(preview);}grid.hidden=part==='video'||(part==='review'&&isMusicKind(modal.kind));grid.classList.toggle('ms-wizard-preview-only',part==='review');f.querySelector('[data-action="wizard-back"]').hidden=w.index===0||(modal.simplePhoto&&part==='review');if(modal.simplePhoto){f.querySelector('.ms-photo-review-options').hidden=part!=='review';f.querySelector('[data-save-before-review]').hidden=part==='review';}const next=f.querySelector('[data-action="wizard-next"]');if(modal.simpleVideo){const actions=next.parentElement;actions.append(next,...actions.querySelectorAll('button[type="submit"]'),actions.querySelector('[data-action="wizard-back"]'),actions.querySelector('[data-action="wizard-later"]'));}next.hidden=part==='review';next.textContent=part==='wording'?'Continue to artwork':part==='artwork'?(w.parts.includes('video')?'Continue to video':'Review my draft'):'Review my draft';for(const button of f.querySelectorAll('.ms-wizard-actions button[type="submit"]'))button.hidden=part!=='review';f.querySelector('#ms-wizard-status').textContent='';instagramDraw();updateVideoReview();if(focus){progress.querySelector('h3').focus();progress.scrollIntoView({block:'start'});}}
function setWizardCaptionPreview(open){
 const f=root.querySelector('#ms-draft-form'),w=modal?.wizard,b=f?.querySelector('[data-action="wizard-caption-preview"]');if(!f||!w||!b)return;
 w.captionPreview=!!open;f.dataset.captionPreview=String(w.captionPreview);b.setAttribute('aria-expanded',String(w.captionPreview));b.textContent=w.captionPreview?'Hide caption preview':'Show caption preview';
}
function wizardBusy(){return modal?.footagePreparing||mediaSaving||artBusy||aiBusy||modal?.videoImporting||modal?.igLoading||modal?.musicRestoring||modal?.music?.controller||modal?.music?.loading||modal?.sceneBusy;}
function wizardValidate(f){const w=modal.wizard;if(!f.elements.postLink.checkValidity()||(f.elements.postLink.value&&!M.instagramLink(f.elements.postLink.value))||!f.elements.text.value.trim()){w.index=0;wizardRender();f.querySelector('#ms-wizard-status').textContent='Enter your promotional wording and a valid public destination URL, or leave the URL blank.';return false;}return true;}
function wizardMove(delta){const f=root.querySelector('#ms-draft-form'),w=modal?.wizard;if(!w||!f)return;if(wizardBusy()){f.querySelector('#ms-wizard-status').textContent='Finish the current media or AI operation before continuing.';return;}if(delta>0&&!wizardValidate(f))return;if(delta>0&&w.parts[w.index]==='wording'){const issue=M.captionIssue(isMusicKind(modal.kind)?f.elements.videoCaption.value:f.elements.text.value,f.elements.postPhase.value);if(issue){f.querySelector('#ms-wizard-status').textContent=issue+' You can correct it now or save for later.';updateWizardGuide();return;}}if(delta>0&&w.parts[w.index]==='video'&&!(modal.music?.blob&&!modal.music.footageDirty&&f.elements.videoApproved.checked&&f.elements.videoCaption.value.trim()&&!M.captionIssue(f.elements.videoCaption.value,f.elements.postPhase.value))){f.querySelector('#ms-wizard-status').textContent='Create, watch and approve your current video and check the public caption, or save for later.';return;}w.index=Math.max(0,Math.min(w.parts.length-1,w.index+delta));wizardRender();}
function wizardLater(){const f=root.querySelector('#ms-draft-form'),w=modal?.wizard;if(!w||!f)return;if(wizardBusy()){f.querySelector('#ms-wizard-status').textContent='Finish the current operation before saving.';return;}if(!wizardValidate(f))return;f.elements.approved.checked=false;if(f.elements.videoApproved)f.elements.videoApproved.checked=false;w.saveLater=true;f.requestSubmit();w.saveLater=false;}
function instagramValues(f){const x=c(),data=Object.fromEntries(new FormData(f));return M.promotionOptions(x,{post:data},modal.kind);}
function artworkChoice(ref=modal){
 const status=root.querySelector('#ms-artwork-choice'),button=root.querySelector('[data-action="instagram-image-clear"]');if(!ref?.instagram||!status||!button)return;
 const custom=!!(ref.igImage||ref.igData||ref.igLoadError);const reuse=root.querySelector('[data-action="dex-art-reuse"]');if(reuse)reuse.hidden=custom;showImageModel(root.querySelector('[data-action="instagram-image-ai"]'),ref.igModel);const undo=root.querySelector('[data-action="instagram-undo-ai"]');if(undo)undo.hidden=!ref.igPrevious;
 status.textContent=ref.igLoadError?'Saved artwork unavailable — restore it or switch to the free design.':custom?'Your selected image is in use.':front?'Free design active — ready to use.':'Free design active — your campaign graphic is already generated. No AI credits needed.';status.closest('.ms-artwork-choice').dataset.artworkState=ref.igLoadError?'error':custom?'custom':'ready';
 button.textContent=custom?'Switch to free design':'View free design';
 const theme=root.querySelector('#ms-draft-form [name="postTheme"]');if(theme)for(const tile of root.querySelectorAll('[data-action^="instagram-theme-pick:"]'))tile.setAttribute('aria-pressed',String(tile.dataset.action==='instagram-theme-pick:'+theme.value));
 const form=root.querySelector('#ms-draft-form'),layout=root.querySelector('#ms-art-image-layout');if(layout)layout.hidden=!ref.igImage;for(const tile of root.querySelectorAll('[data-action^="instagram-layout:"]')){const [field,value]=tile.dataset.action.slice('instagram-layout:'.length).split('|');tile.setAttribute('aria-pressed',String(form?.elements[field]?.value===value));}
}
async function useFreeDesign(){
 const ref=modal,f=root.querySelector('#ms-draft-form'),canvas=root.querySelector('#ms-instagram-canvas'),status=root.querySelector('#ms-instagram-image-status');if(!ref?.instagram||!f||!canvas||wizardBusy())return;
 const replace=!!(ref.igImage||ref.igData||ref.igLoadError);
 if(replace&&!await studioConfirm('Replace the selected artwork in this draft with the free campaign design? Your previously saved draft and original file are not changed until you save.'))return;
 if(modal!==ref)return;
 if(replace){ref.igPrevious=null;ref.igModel='';ref.igImage=null;ref.igData='';ref.igProjectSaved=false;ref.igLoadError=false;ref.igStoredData='';ref.igStoredId='';f.elements.postImageMode.value='Add campaign text';f.elements.approved.checked=false;f.dataset.edited='1';clearRecovery(status,'media-read');instagramDraw();invalidateRenderedVideo('Artwork changed to the free design.',ref);}
 if(status)status.textContent=replace?'Free design selected. Review the updated preview before saving.':'Free design is already active. Choose a colour theme to change its appearance.';
 if(!front)await studioQuestion(replace?'The free campaign design is now selected. Review the updated graphic before saving. No AI credits were used.':'The free campaign design is already displayed in your preview. You can keep it, choose a different colour theme or upload your own artwork. No AI credits are needed.',true);
 if(modal===ref)canvas.scrollIntoView({block:'nearest',behavior:'auto'});
}
// Independent native dialog keeps editor form, approval state and scroll intact.
function enlargeArtwork(){
 const source=root.querySelector('#ms-instagram-canvas');if(!modal?.instagram||!source||!source.width||wizardBusy()||root.querySelector('.ms-confirm-dialog'))return;
 const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='ms-dialog ms-confirm-dialog ms-artwork-fullscreen';dialog.setAttribute('aria-labelledby','ms-large-artwork-title');
 dialog.innerHTML='<header><h2 id="ms-large-artwork-title">Artwork preview</h2><p>'+source.width+' × '+source.height+' px</p></header><div class="ms-artwork-fullscreen-media"><canvas role="img" aria-label="Current promotional artwork"></canvas></div><div class="ms-dialog-foot"><button type="button" class="ms-btn primary" data-artwork-preview-close>Return to my artwork</button></div>';
 const canvas=dialog.querySelector('canvas');canvas.width=source.width;canvas.height=source.height;canvas.getContext('2d').drawImage(source,0,0);
 dialog.querySelector('[data-artwork-preview-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{canvas.width=canvas.height=1;dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});},{once:true});
 root.append(dialog);dialog.showModal();
}
function instagramDraw(){
 const f=root.querySelector('#ms-draft-form'),canvas=root.querySelector('#ms-instagram-canvas');if(!modal?.instagram||!f||!canvas)return;
 const o=instagramValues(f),x=c(),A=window.DTRMSArt,d={...A.defaults(x,brand()),format:o.postFormat,theme:o.postTheme,fit:o.postImageFit,cta:M.promotionArtworkCTA(x,o.postPhase)};
 // Caption-only edits must not repaint a full-resolution artwork canvas.
 const signature=JSON.stringify([d,o.postImageMode]),previous=modal.igPaint,dimensions=A.formats[o.postFormat],image=modal.igImage||null,logo=modal.identityLogo||null;
 if(!previous||previous.canvas!==canvas||previous.signature!==signature||previous.image!==image||previous.logo!==logo||canvas.width!==dimensions[0]||canvas.height!==dimensions[1]){
  if(image&&o.postImageMode==='Image only')A.drawImageOnly(canvas,o.postFormat,o.postTheme,image,o.postImageFit);else A.draw(canvas,d,image,logo);
  modal.igPaint={canvas,signature,image,logo};
 }
 const nextCTA=M.promotionCTA(modal.kind,o,c());if(modal.igLastCTA&&modal.igLastCTA!==nextCTA&&f.elements.text.value.includes(modal.igLastCTA)){f.elements.text.value=f.elements.text.value.replace(modal.igLastCTA,nextCTA);f.elements.approved.checked=false;}modal.igLastCTA=nextCTA;const caption=isMusicKind(modal.kind)?f.elements.videoCaption.value:f.elements.text.value;root.querySelector('#ms-caption-label').textContent=isMusicKind(modal.kind)?'Public video caption preview':M.promotionProfile(modal.kind).label+' preview';root.querySelector('#ms-instagram-preview-text').textContent=caption;root.querySelector('#ms-instagram-count').textContent=caption.length+' / 2,200 characters'+(modal.wizard?.parts[modal.wizard.index]==='wording'?'':' · '+canvas.width+' × '+canvas.height+' px');
 artworkChoice();const link=M.instagramLink(f.elements.postLink.value),reviewLink=f.querySelector('[data-review-link]');if(reviewLink)reviewLink.textContent=link||'No link added';root.querySelector('#ms-instagram-link-status').textContent=link?M.promotionProfile(modal.kind).guidance+' Check it opens the right page before publishing.':M.businessCampaignGuidance(c())?'No destination URL yet. Invite an enquiry, or add the correct public link.':'No destination URL yet. Use a follow-for-updates call to action, or add a release link.';updateWizardGuide();
}
function instagramTemplate(){const f=root.querySelector('#ms-draft-form');if(!modal?.instagram||!f||aiBusy)return;const o=instagramValues(f);f.elements.text.value=M.promotionText(c(),brand(),modal.kind,o);if(isMusicKind(modal.kind)){f.elements.videoCaption.value=M.promotionText(c(),brand(),M.businessCampaignGuidance(c())?'Instagram post':'General promotion',o).replace(/Find out more: https?:\/\/\S+/,'Find out more via our profile.');f.elements.videoApproved.checked=false;}f.elements.approved.checked=false;f.dataset.edited='1';const status=f.querySelector('[data-smart-status]');if(status)status.textContent='Suggested wording restored. Review before saving.';f.querySelector('[data-writing-details]')?.remove();clearRecovery(status,'ai');instagramDraw();}
async function instagramAI(){
 const f=root.querySelector('#ms-draft-form'),ref=modal,x=c();if(!ref?.instagram||!f||aiBusy)return;
 if(f.elements.postLink.value&&!M.instagramLink(f.elements.postLink.value)){studioAlert('Enter a valid public http or https destination link, or leave it blank.');return;}
 const o=instagramValues(f),queue=M.aiOrder(writing());if(!queue.length){showWritingFailure(f.querySelector('[data-smart-status]'),[]);return;}
  if(modal!==ref)return;const status=f.querySelector('[data-smart-status]'),target=isMusicKind(ref.kind)?f.elements.videoCaption:f.elements.text,before=target.value,signature=JSON.stringify(o),failures=[];aiBusy=true;const progress=aiProgressPopup('AI is writing your caption','Preparing your wording…',null,true);
 try{const batchAudience=x.drafts.find(d=>d.id===ref.draftId)?.batchAudience;const ctx={...M.context({...x,audience:batchAudience??x.audience},brand(),ref.kind==='Instagram post'?'instagram_post':'platform_post'),link:o.postLink,postTone:o.postTone,postPhase:o.postPhase,postDetail:o.postDetail,draftKind:ref.kind};const r=await guidedAI(ctx,ref,t=>M.cleanAICaption(t,ref.kind,o.postPhase),progress.status,failures);
 if(modal!==ref||!f.isConnected){progress.dispose();return;}if(target.value!==before||JSON.stringify(instagramValues(f))!==signature){progress.finish(false,'Your wording was not replaced','The draft changed while AI was working. Your current wording is unchanged.');return;}
 if(!r){showWritingFailure(status,failures);status.textContent='AI did not return usable public wording. Your existing text is unchanged. Try again or use suggested wording.';progress.finish(false,'AI could not prepare your caption','Your existing wording is unchanged. Try again or use suggested wording.');return;}
 const cta=M.businessCampaignCTA(x,ref.kind,o)|| (isMusicKind(ref.kind)||ref.kind==='Instagram / Facebook Story'?(o.postLink?'Find out more via our profile.':'Follow for more updates.'):M.promotionCTA(ref.kind,o));
 target.value=[r.value,cta].filter(Boolean).join('\n\n');if(f.elements.videoApproved)f.elements.videoApproved.checked=false;f.elements.approved.checked=false;f.dataset.edited='1';const details=status.parentElement.querySelector('[data-writing-details]');if(details)details.remove();status.textContent='Caption prepared by '+r.provider+'. '+r.model;clearRecovery(status,'ai');instagramDraw();progress.finish(true,'Your AI caption is ready',r.switched?'Switched to an available AI.':'Review your wording.',r.model,target);
 }catch(ex){if(modal===ref){status.textContent=ex.message;progress.finish(false,'AI writing needs attention',ex.message+' Your draft has not been published.');}else progress.dispose();}finally{aiBusy=false;}
}
async function instagramUpload(input,project=false){
 const ref=modal,f=root.querySelector('#ms-draft-form'),file=input.files[0],A=window.DTRMSArt;if(!ref?.instagram||!f||!file)return;
 const status=root.querySelector('#ms-instagram-image-status');
 if(ref.igLoading||artBusy||mediaSaving)return;ref.igLoading=true;lockMediaForm(f,true);status.textContent='Opening your image…';
 try{let data,settings=null,resized=false;if(project){if(file.size>9000000)throw Error('Image project is too large.');const v=JSON.parse(await file.text());if(v.schema!=='dtrms-instagram-image-1')throw Error('Not a Studio Instagram image project.');data=v.background||'';settings=v.post||{};}else if(front){const result=await A.phonePhoto(file);data=result.data;resized=result.resized;}else data=await A.readFile(file);
 const img=data?await A.imageFromData(data):null;if(modal!==ref)return;ref.igPrevious=null;ref.igModel='';ref.igData=data;ref.igImage=img;ref.igProjectSaved=project;ref.igLoadError=false;if(settings){const o=M.promotionOptions(c(),{post:settings},ref.kind);for(const k of ['postTheme','postFormat','postImageMode','postImageBrief','postAlt'])f.elements[k].value=o[k];f.elements.postImageFit.value=o.postImageFit||'Crop to fill';}else f.elements.postImageMode.value='Image only';f.dataset.edited='1';f.elements.approved.checked=false;instagramDraw();invalidateRenderedVideo('Artwork changed.',ref);status.textContent=project?'Image project restored.':resized?'Photo resized on your device. Save the draft to keep it privately.':'Your image is ready. Save the draft to keep it in WordPress.';
 }catch(ex){if(modal===ref)status.textContent=ex.message;}finally{ref.igLoading=false;if(f.isConnected)lockMediaForm(f,false);input.value='';}
}
async function instagramImageAI(){
 const ref=modal,f=root.querySelector('#ms-draft-form');if(!ref?.instagram||!f||wizardBusy())return;
 const brief=instagramValues(f).postImageBrief,status=root.querySelector('#ms-instagram-image-status'),b=root.querySelector('[data-action="instagram-image-ai"]');if(!brief.trim()){studioAlert('Add a short image description first.');return;}
 artBusy=true;if(b)b.disabled=true;status.textContent='Creating artwork…';const progress=aiProgressPopup('AI is creating your artwork',status.textContent,null,true);
 try{const r=await generateCreativeImage(creativeRequest(brief,b,instagramValues(f).postFormat,!!ref.igModel),progress),data='data:'+r.mime+';base64,'+r.image,img=await window.DTRMSArt.imageFromData(data);if(modal!==ref)return;ref.igPrevious={data:ref.igData,image:ref.igImage,model:ref.igModel,mode:f.elements.postImageMode.value};ref.igModel=generatedLabel(r);showImageModel(b,ref.igModel);ref.igData=data;ref.igImage=img;ref.igProjectSaved=false;ref.igLoadError=false;f.elements.postImageMode.value='Add campaign text';f.dataset.edited='1';f.elements.approved.checked=false;instagramDraw();invalidateRenderedVideo('AI artwork changed.',ref);status.textContent='AI background ready. Review it and save your draft.';progress.finish(true,'Your AI artwork is ready',imageResultText(r),ref.igModel,b);}catch(ex){if(modal===ref){status.textContent='Image unavailable. '+ex.message+' You can still upload a cover or use the free design.';progress.finish(false,'AI artwork unavailable',status.textContent);}else progress.dispose();}finally{if(modal!==ref)progress.dispose();artBusy=false;if(b?.isConnected)b.disabled=false;}
}
function instagramExport(project=false){
 const ref=modal,f=root.querySelector('#ms-draft-form'),canvas=root.querySelector('#ms-instagram-canvas');if(!ref?.instagram||!f||!canvas)return;
 const A=window.DTRMSArt,status=root.querySelector('#ms-instagram-image-status'),name=(c().name.toLowerCase().replace(/[^a-z0-9]+/g,'-')||'instagram').slice(0,70);if(project){const o=instagramValues(f),post={postTheme:o.postTheme,postFormat:o.postFormat,postImageMode:o.postImageMode,postImageFit:o.postImageFit,postImageBrief:o.postImageBrief,postAlt:o.postAlt};A.saveFile(name+'.instagram.json',new Blob([JSON.stringify({schema:'dtrms-instagram-image-1',post,background:ref.igData||''})],{type:'application/json'}));ref.igProjectSaved=true;status.textContent='Editable image project downloaded. Campaign logos are applied separately from the saved campaign identity.';}else{canvas.toBlob(blob=>{if(!blob)return;A.saveFile(name+'-instagram.png',blob);if(modal===ref){ref.igProjectSaved=true;status.textContent='Post image downloaded. Keep it with your caption; download the editable project if you want to change it later.';}},'image/png');}
}


async function promotionVideo(){
 const ref=modal,canvas=root.querySelector('#ms-instagram-canvas'),status=root.querySelector('#ms-instagram-image-status'),b=root.querySelector('[data-action="promotion-video"]');
 if(!ref?.instagram||!canvas||!b||b.disabled)return;
 if(!window.MediaRecorder||!canvas.captureStream){status.textContent='This browser cannot export a video. Download the cover and use the storyboard in your video editor.';return;}
 const mime=['video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime){status.textContent='No supported video recording format. Download the cover instead.';return;}
 if(!await studioConfirm('Create a silent six-second animated teaser from your current cover? Add cleared audio and check format compatibility in your video editor before posting.'))return;
 if(modal!==ref)return;b.disabled=true;status.textContent='Creating a silent six-second teaser…';
 const cv=document.createElement('canvas');cv.width=canvas.width;cv.height=canvas.height;const source=document.createElement('canvas');source.width=cv.width;source.height=cv.height;source.getContext('2d').drawImage(canvas,0,0);const ctx=cv.getContext('2d'),stream=cv.captureStream(24),chunks=[];let recorder,frame=0;
 try{recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3000000});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};const done=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(Error('Video export failed.'));});const start=performance.now();const draw=now=>{const t=Math.min(1,(now-start)/6000),z=1+t*.06;ctx.drawImage(source,(cv.width-cv.width*z)/2,(cv.height-cv.height*z)/2,cv.width*z,cv.height*z);if(t<1&&modal===ref)frame=requestAnimationFrame(draw);else if(recorder.state==='recording')recorder.stop();};ctx.drawImage(source,0,0);recorder.start();frame=requestAnimationFrame(draw);await done;if(modal!==ref)return;const blob=new Blob(chunks,{type:recorder.mimeType||mime});if(!blob.size)throw Error('No video data was recorded.');window.DTRMSArt.saveFile('promotion-teaser.'+(mime.startsWith('video/mp4')?'mp4':'webm'),blob);status.textContent='Silent teaser exported. Add cleared audio and check the video format before posting.';}catch(ex){if(modal===ref)status.textContent=ex.message+' Download the cover instead.';}finally{cancelAnimationFrame(frame);if(recorder?.state==='recording')recorder.stop();stream.getTracks().forEach(t=>t.stop());if(b.isConnected)b.disabled=false;}
}

function draftForm(kind,d){if(d?.contactId&&!M.canOutreach(contactById(d.contactId))){show('Contact restricted','<p>This linked message cannot be copied or approved because the contact preference is not suitable. Review the contact first.</p>',btn('Close','close'));return;}if(M.promotionProfile(kind)){instagramForm(d,kind);return;}show(kind,`<p>Check wording, details, rights and links before approving. Nothing is published automatically.</p><form id="ms-draft-form">${smartWriteButton('draft','Write this for me with AI')}${area('Your promotional content','text',d?.text||M.draft(c(),kind,brand()),'required maxlength="16000" rows="10"')}<label class="ms-task"><input name="approved" type="checkbox" ${d?.approved?'checked':''}> I have checked and approved this draft</label><div class="ms-form-actions">${btn('Copy text','copy-draft')}${d?.id?btn('Remove draft','remove-draft:'+d.id,'danger'):''}${submit('Save draft')}</div></form>`,'',{draftId:d?.id,kind});}
function contactById(id){return c()?.contacts.find(p=>p.id===id);}
function outreachWorkspace(x){const contacts=x.contacts.filter(p=>p.shortlisted||p.stage!=='Identified'||(p.history||[]).length||(p.collaborations||[]).length),total=M.collaborationTotals(x);return panel('Creator outreach assistant',`<p>Prepare messages and record your outreach. Send messages yourself.</p><div class="ms-note">Agreed fees: £${total.toFixed(2)} / £${e(x.budget||0)} budget.</div>${contacts.length?contacts.map(p=>`<div class="ms-campaign-row ms-contact-row"><div><strong>${e(p.name)} · ${e(p.platform)}</strong><small>${e(M.nextOutreach(p))}</small><small>${e(p.stage)} · ${(p.history||[]).length} activity record(s)</small>${p.followup?'<small>Follow-up review: '+e(date(p.followup))+'</small>':''}</div>${btn('Open relationship','relationship:'+p.id,'primary')}</div>`).join(''):'<p class="ms-muted">Start by reviewing a creator and adding them to your shortlist.</p>'}${btn('Find and review creators','step:research')}`,'ms-guide');}
function relationship(p){
 if(!p)return;const x=c(),can=M.canOutreach(p),g=M.relationshipGuide(x,p),drafts=M.relationshipDrafts(x,p);const prior=M.contactDirectory(state.campaigns,x).find(r=>r.key===M.profileKey(p.url));
 const next=g.kind==='draft'?btn('Continue saved message','rel-open-draft:'+g.draftId,'primary'):g.kind==='new'?btn('Prepare a personalised message','rel-draft:'+p.id,'primary'):g.kind==='verify'||g.kind==='restricted'?btn('Review contact details','contact:'+p.id,'primary'):g.kind==='due'?btn('Review follow-up','rel-follow-review:'+p.id,'primary'):g.kind==='reply'?btn('Review communication history','rel-history','primary'):g.kind==='waiting'?btn('Review communication history','rel-history','primary'):'';
 show(p.name+' — relationship',`<div class="ms-flow-context"><strong>${e(p.name)}</strong><small>${e(p.stage||'Identified')} · ${e(p.platform||'Public source')}</small><small>${e(x.name)}</small></div><div class="ms-context-guide ms-relationship-guide"><span class="ms-eyebrow">YOUR NEXT ACTION</span><strong>${e(g.title)}</strong><p>${e(g.detail)}</p>${next}</div><p>Contact preference: ${e(p.permission||'Not checked')}. Check channel rules and applicable requirements before contacting anyone.</p>${safeUrl(p.url)?'<p><a href="'+e(safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">Open original profile ↗</a></p>':''}${prior?.previousSends?'<details class="ms-relationship-section"><summary>Previous campaign conversations</summary><p>'+prior.previousSends+' recorded message(s) sent in other campaigns. Review the original conversations before sending anything else.</p>'+prior.sources.filter(s=>s.campaignId!==x.id).map(s=>'<p>'+e(s.campaignName)+' · '+M.sentCount(s.p)+' recorded send(s)</p>').join('')+'</details>':''}${p.followup?'<p class="ms-note">Follow-up review: '+e(date(p.followup))+(x.checked?.['follow-'+p.id]?' · completed':'')+'</p>':''}<div class="ms-links">${can&&g.kind!=='new'?btn('Prepare a personalised message','rel-draft:'+p.id,'quiet'):''}${btn('Record activity','rel-log:'+p.id)}${can&&!['Agreed','Published'].includes(p.stage)?btn('Plan follow-up','rel-follow:'+p.id):''}${btn('Record collaboration','rel-deal:'+p.id)}${!['verify','restricted'].includes(g.kind)?btn('Review contact details','contact:'+p.id):''}</div><details class="ms-relationship-section" ${drafts.length?'open':''}><summary>Saved messages (${drafts.length})</summary><p>These are drafts, not records of messages sent.</p>${drafts.map(d=>'<article class="ms-campaign-row"><div><strong>'+e(d.approved?'Approved draft':'Needs review')+'</strong><p>'+e(M.searchExcerpt(d.text,150))+'</p></div>'+(can?btn('Open saved message','rel-open-draft:'+d.id,'quiet'):'<small>Contact restricted or not verified</small>')+'</article>').join('')||'<p>No messages saved.</p>'}</details><details class="ms-relationship-section" data-relationship-history ${g.kind==='due'||g.kind==='reply'?'open':''}><summary>Communication history (${(p.history||[]).length})</summary>${(p.history||[]).slice().reverse().map(h=>`<div class="ms-campaign-row"><div><strong>${e(h.kind)} · ${e(date(h.date))}</strong><p>${e(h.text)}</p></div>${btn('Remove record','rel-log-remove:'+h.id,'danger')}</div>`).join('')||'<p>No activity recorded yet.</p>'}</details><details class="ms-relationship-section"><summary>Collaborations (${(p.collaborations||[]).length})</summary>${(p.collaborations||[]).map(r=>`<div class="ms-campaign-row"><div><strong>${e(r.stage)} · ${r.fee===''?'Fee not recorded':'£'+e(Number(r.fee).toFixed(2))}</strong><small>${e(date(r.due))}</small><p>${e(r.deliverables)}</p></div>${btn('Review details','rel-deal-edit:'+r.id)}</div>`).join('')||'<p>No collaborations recorded yet.</p>'}</details>`,btn('Close','close'),{relationshipId:p.id,lesson:false,simpleGuide:front});
}

function messageForm(p,kind='',personal='',text='',draftId=''){
 if(!M.canOutreach(p))return;
 kind=M.outreachKinds.includes(kind)?kind:M.suggestedOutreachKind(p);
 if(!text)text=M.outreachDraft(c(),p,kind,brand(),personal);
 show('Prepare a personalised message',`<div class="ms-flow-context"><strong>${e(p.name)}</strong><small>${e(c().name)} · ${e(p.platform||'Public contact')}</small><small>${e(M.nextOutreach(p))}</small></div><p>Use a genuine detail from their public content. Check contact rules before sending yourself. The free template uses no AI credits.</p><form id="ms-rel-draft-form"><div class="ms-context-guide ms-message-guide" role="status"><span class="ms-eyebrow">YOUR NEXT ACTION</span><strong data-message-title></strong><p data-message-detail></p></div>${select('Message type','kind',M.outreachKinds,kind)}<details class="ms-message-source"><summary>Previously checked source & notes</summary>${safeUrl(p.url)?'<p><a href="'+e(safeUrl(p.url))+'" target="_blank" rel="noopener noreferrer">Open original profile ↗</a></p>':''}<p>${e(p.evidence||'No recorded source notes.')}</p><p class="ms-muted">Use only a genuine detail you checked yourself. Do not paste private information into a message.</p></details>${area('Personal detail / reason for fit','personal',personal,'maxlength="600" placeholder="Mention a specific recent mix, show or relevant post you reviewed."')}${btn('Prepare message','rel-generate','primary')}${smartWriteButton('message','Write personalised draft with AI')}${area('Editable message','text',text,'required rows="9" maxlength="6000"')}<label class="ms-task"><input type="checkbox" name="approved"> I reviewed the wording and checked that this contact is appropriate.</label><div class="ms-form-actions">${btn('Copy approved message','rel-copy','quiet')}${submit('Save message as draft')}</div></form>`,'',{relationshipId:p.id,relationshipDraftId:draftId,lesson:false,simpleGuide:front});
 const f=root.querySelector('#ms-rel-draft-form');if(f){f.addEventListener('input',ev=>{if(['kind','personal','text'].includes(ev.target.name))f.elements.approved.checked=false;updateMessageGuide(f);});f.addEventListener('change',ev=>{if(['kind','personal','text'].includes(ev.target.name))f.elements.approved.checked=false;updateMessageGuide(f);});updateMessageGuide(f);}
}
function updateMessageGuide(f){
 if(!f||!modal?.relationshipId)return;
 const p=contactById(modal.relationshipId),g=M.outreachMessageGuide(p,f.elements.kind.value,f.elements.personal.value,f.elements.text.value,f.elements.approved.checked);
 const title=f.querySelector('[data-message-title]'),detail=f.querySelector('[data-message-detail]');if(title)title.textContent=g.title;if(detail)detail.textContent=g.detail;
 const copy=f.querySelector('[data-action="rel-copy"]');if(copy)copy.disabled=!M.canOutreach(p)||!f.elements.approved.checked||!!M.outreachMessageIssue(f.elements.text.value);
}

function communicationForm(p){if(!p)return;show('Record real activity',`<p>Record only what actually happened. Do not store unnecessary personal information.</p><form id="ms-rel-log-form">${select('What happened?','kind',M.communicationKinds,'Internal note')}${field('Date','date',M.today(),'date','required max="'+M.today()+'"')}${area('Summary','text','','required maxlength="2000"')}${submit('Save activity')}</form>`,'',{relationshipId:p.id});}
function followForm(p){
 if(!M.canOutreach(p)||['Agreed','Published'].includes(p.stage))return;
 const x=c(),status=M.followupReviewState(x,p),suggested=status.status==='completed'?M.offsetDate(M.today(),7):p.followup||M.offsetDate(M.today(),7);
 show('Plan a follow-up review',`<div class="ms-flow-context"><strong>${e(p.name)}</strong><small>${e(x.name)}</small></div><p>Choose when to review the conversation again. This is a reminder, not a scheduled message. Only contact them again if appropriate.</p><form id="ms-rel-follow-form"><div class="ms-follow-options" aria-label="Suggested review dates">${[3,7,14].map(n=>btn('In '+n+' days','rel-follow-date:'+n,'quiet')).join('')}</div>${field('Review date','followup',suggested,'date','required')}${submit('Save follow-up')}</form>`,p.followup?btn('Remove follow-up','rel-follow-remove','danger'):'',{relationshipId:p.id,lesson:false,simpleGuide:front});
}
function followupReview(p){
 if(!p)return;const x=c(),s=M.followupReviewState(x,p);
 if(!['due','overdue'].includes(s.status)){relationship(p);return;}
 const history=(p.history||[]).filter(h=>['Message sent','Reply received','Call or meeting','Opt-out received'].includes(h.kind)).slice().reverse().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,3);
 show('Review your follow-up',`<div class="ms-flow-context"><strong>${e(p.name)}</strong><small>${e(x.name)} · ${s.status==='overdue'?'Overdue':'Due today'} · ${e(date(s.date))}</small></div><p>Check what actually happened before choosing your next step. You do not have to send another message.</p><h3>Recent recorded conversations</h3>${history.map(h=>'<div class="ms-follow-history"><strong>'+e(h.kind)+' · '+e(date(h.date))+'</strong><p>'+e(h.text)+'</p></div>').join('')||'<p>No conversation is recorded. Check your original messages first.</p>'}<div class="ms-context-guide"><strong>Finish this review when no more action is needed today.</strong><p>Or choose a later review date if there is a genuine reason to revisit the conversation.</p></div>`,btn('Mark review complete','rel-follow-complete:'+p.id,'primary')+btn('Choose another date','rel-follow:'+p.id,'quiet')+btn('Return to contact','relationship:'+p.id,'quiet'),{relationshipId:p.id,lesson:false,simpleGuide:true});
}

function dealForm(p,r){if(!p)return;const proposal=r||M.proposalDefaults(c(),p);show('Record a collaboration',`<p>Record a proposal or an arrangement agreed separately in writing. This is a tracking record, not a contract or payment authorisation.</p><form id="ms-rel-deal-form">${select('Status','stage',M.collaborationStages,r?.stage||'Proposed')}${choiceField('Deliverables / content','deliverables',proposal.deliverables,'required maxlength="1500"','textarea')}${choiceField('Agreed or proposed fee (£, leave blank if unknown)','fee',proposal.fee,'min="0" max="1000000" step="0.01"','number')}${field('Delivery date','due',proposal.due,'date','required')}${smartWriteButton('proposal','Suggest collaboration terms with AI')}${area('Rights, disclosure, approval and reporting terms','terms',proposal.terms,'maxlength="2000"')}${field('External agreement reference (optional)','reference',r?.reference,'text','maxlength="300"')}${submit('Save collaboration')}</form>`,r?btn('Remove record','rel-deal-remove:'+r.id,'danger'):'',{relationshipId:p.id,dealId:r?.id});}
function relBack(p){close(true);change();relationship(p);}
function outreach(x){const own=M.isBusinessCampaign(x)&&!x.contacts.length,main=own?panel('Publish and review your promotion','<p>You can promote on your own website and social channels. Check the approved posts and publishing records before marking anything complete.</p>'+btn('Open publishing calendar','nav:publishing','primary'),'ms-guide')+campaignTools('Optional customer or partner outreach',outreachWorkspace(x)+contacts(x)):outreachWorkspace(x)+submissionPanel(x)+contacts(x);return main+campaignTools('Additional outreach tools',assistantCard('outreach')+panel('Before you contact anyone',`<p>Personalise each message, check that the channel permits outreach, honour opt-outs and agree payment, rights and disclosure in writing. Send messages manually.</p>${btn('Create an outreach draft','draft:Creator outreach','primary')}${btn('Create a creator brief','draft:Creator brief')}`))+tasks(x,'outreach')+stepEnd(x,'outreach');}
const money=v=>v===null?'Not measured':'£'+v.toFixed(2);
const quantity=v=>v===null?'Not measured':v.toLocaleString('en-GB');
function measurementInputs(r,x){const choices=M.businessOutcomeChoices(x),has=choices.length>0;return (has?select('What customer action are you counting?','conversionKind',['Not specified',...choices],M.outcomeKind(x,r)||'Not specified')+'<p class="ms-muted">Suggested: '+e(choices[0])+'. Use actual booking, enquiry, shop or website records. Do not combine different actions or guess missing figures.</p>':'')+ `<div class="ms-fields">${[['Actual spend (£)','spend'],['Views / impressions','views'],['Link clicks','clicks'],[has?'Recorded customer actions':'Sales / conversions','conversions']].map(([l,k])=>field(l,k,r[k]??'','number','min="0" max="1000000000" step="'+(k==='spend'?'0.01':'1')+'"')).join('')}</div>${select('What does the view count measure?','viewKind',['Not specified',...M.measurementKinds],r.viewKind||'Not specified')}${select('What do the clicks measure?','clickKind',['Not specified','Outbound link clicks','Other clicks'],r.clickKind||'Not specified')}<div class="ms-fields">${field('Reporting period starts','from',r.from,'date','max="'+M.today()+'"')}${field('Reporting period ends','to',r.to,'date','max="'+M.today()+'"')}</div>${choiceField('Measurement source / date','source',r.source,'maxlength="300"')}<label class="ms-task"><input type="checkbox" name="complete" value="yes" ${r.complete==='yes'?'checked':''}> Figures cover the same reporting period and scope</label>`;}
function validMeasurement(d){const choices=M.businessOutcomeChoices(c());if(choices.length&&d.conversionKind&&d.conversionKind!=='Not specified'&&!choices.includes(d.conversionKind))return 'Choose a valid recorded customer action.';if(M.metricKeys.some(k=>d[k]!==''&&M.metric(d[k])===null))return 'Enter valid non-negative figures or leave unknown values blank.';if(['views','clicks','conversions'].some(k=>d[k]!==''&&!Number.isInteger(Number(d[k]))))return 'Use whole numbers for counts.';if((d.from||d.to)&&(!M.periodValid(d)||d.to>M.today()))return 'Check the start and end of your reporting period.';if(d.complete==='yes'&&(!M.periodValid(d)||!d.source.trim()))return 'Record both reporting dates and the source before confirming the scope.';return '';}
function metricsTiles(r,x){const v=M.metrics(r),sector=M.businessOutcomeChoices(x).length,kind=M.outcomeKind(x,r);return `<div class="ms-metrics-grid">${[['Actual spend',money(v.spend)],['Recorded clicks',quantity(v.clicks)],['Cost per click',money(v.cpc)],...(sector?[[M.outcomeLabel(x,r),quantity(v.conversions)],['Cost per recorded outcome',kind&&kind!=='Other recorded action'?money(v.cpa):'Not comparable']]:[['Cost per conversion',money(v.cpa)]]),['Click-through rate',v.ctr===null?'Not measured':v.ctr.toFixed(2)+'%']].map(([k,val])=>`<div><small>${e(k)}</small><strong>${e(val)}</strong></div>`).join('')}</div>`;}
function experimentPanel(x){
 const exp=x.experiment,choices=M.learningSuggestions(x,state.campaigns);
 if(exp){const b=exp.baseline,r=M.experimentResult(x),label=b.metric==='conversions'?b.conversionKind:b.metric==='clicks'?'Outbound link clicks':'Impressions';return panel('Your campaign experiment',`<p class="ms-eyebrow">LEARN FROM A PREVIOUS CAMPAIGN</p><h3>${e(exp.action)}</h3><p>Baseline: ${e(b.campaignName)} · ${e(label)}: ${e(quantity(b.value))} · ${e(b.from)} to ${e(b.to)}</p><p>Suggested matching reporting window: ${e(M.offsetDate(x.date,b.startOffset))} to ${e(M.offsetDate(x.date,b.endOffset))}. Source: ${e(b.source)}</p>${r?.state==='recorded'?`<p><strong>Recorded comparison: ${e(quantity(r.actual))} vs ${e(quantity(r.baseline))}</strong> · ${r.percent===null?'Percentage change unavailable (zero baseline)':e((r.percent>0?'+':'')+r.percent.toFixed(1)+'%')}</p><p>Spend: ${e(money(r.spend))} vs baseline ${e(money(r.baselineSpend))}. This is a descriptive comparison, not proof that the experiment caused the change.</p>`:`<p>${e(r?.reason||'Record the matching results when available.')}</p>`}${btn('Edit experiment','experiment-edit')}${btn('Remove experiment','experiment-remove','quiet')}`,'ms-guide');}
 if(!choices.length)return '';
 const choice=choices[0],b=choice.baseline;
 return panel('Learn from a previous campaign',`<p>Try one measurable improvement rather than changing everything at once. Based on your saved results for ${e(b.campaignName)}.</p><strong>${e(choice.action)}</strong><p>${e(choice.origin)} · ${choice.similar?'Matching recorded genre/topic':'Same campaign type; audience and topic may differ'}</p>${btn('Plan my next experiment','experiment-choose','primary')}`,'ms-guide');
}
function experimentChoose(){const x=c(),choices=M.learningSuggestions(x,state.campaigns);if(!choices.length)return;show('Choose a previous campaign',`<p>These are earlier campaigns of the same type with recorded, scope-confirmed results. Choose the most relevant baseline; none is guaranteed to have been successful.</p>${choices.map(z=>`<div class="ms-campaign-row"><div><strong>${e(z.baseline.campaignName)}</strong><small>${e(z.baseline.metric==='conversions'?z.baseline.conversionKind:z.baseline.metric==='clicks'?'Outbound link clicks':'Impressions')}: ${e(quantity(z.baseline.value))} · ${e(z.baseline.to)}</small><p>${e(z.action)}</p></div>${btn('Use this baseline','experiment-plan:'+z.baseline.campaignId,'primary')}</div>`).join('')}`,btn('Cancel','close'),{lesson:false});}
function experimentForm(sourceId){const x=c(),existing=x.experiment,choice=sourceId?M.learningSuggestions(x,state.campaigns).find(z=>z.baseline.campaignId===sourceId):null,b=choice?.baseline||existing?.baseline;if(!b)return;show('Plan one measurable improvement',`<p>Compare against ${e(b.campaignName)}: ${e(quantity(b.value))} ${e(b.metric==='conversions'?b.conversionKind:b.metric==='clicks'?'outbound link clicks':'impressions')}. Keep the reporting source, launch-relative window and other variables as consistent as practical.</p><form id="ms-experiment-form">${choiceField('What one thing will you change?','action',choice?.action||existing?.action,'required maxlength="1000" rows="4"','textarea',false,[],'learning')}<p>Matching reporting window: ${e(M.offsetDate(x.date,b.startOffset))} to ${e(M.offsetDate(x.date,b.endOffset))}. No target, spending or publishing settings will be changed.</p>${submit('Save experiment')}</form>`,btn('Cancel','close'),{lesson:false,experimentBaseline:b,experimentCampaign:x.id});}
function lessons(x){return panel('What should I do differently?',`<p>Based on your recorded results, not predictions.</p><ul>${M.performanceAdvice(x).map(z=>'<li>'+e(z)+'</li>').join('')}</ul>`,'ms-guide');}
function measurementForm(r){show(r?'Edit promotional result':'Record a promotional result',`<p>Enter a separate result for a channel, creator or content format. These figures may overlap, so they are never added to campaign totals automatically.</p><form id="ms-measurement-form">${select('Result type','kind',['Channel','Creator','Content format'],r?.kind||'Channel')}${choiceField('Name of channel, creator or format','label',r?.label,'required maxlength="150"','text',false,(c()?.contacts||[]).map(p=>p.name).filter(Boolean))}${measurementInputs(r||{},c())}${area('What did you observe?','notes',r?.notes,'maxlength="1500"')}${submit('Save promotional result')}</form>`,r?btn('Remove result','metric-remove:'+r.id,'danger'):'',{measurementId:r?.id});}
function breakdown(x){const rows=M.breakdownRows(x);return panel('Channel, creator and content results',`<p>Separate reports — not added to campaign totals.</p>${btn('Add promotional result','metric-new','primary')}${rows.map(r=>`<div class="ms-campaign-row"><div><strong>${e(r.label)} · ${e(r.kind)}</strong><small>${e(r.source||'Source not recorded')} · ${r.from&&r.to?e(date(r.from)+' – '+date(r.to)):'Period not recorded'}</small><p>${e(quantity(r.metrics.clicks))} clicks · ${e(money(r.metrics.cpc))} per click</p>${M.businessOutcomeChoices(x).length&&r.metrics.conversions!==null?'<p>'+e(quantity(r.metrics.conversions))+' · '+e(M.outcomeLabel(x,r))+'</p>':''}${r.notes?'<p>'+e(r.notes)+'</p>':''}</div>${btn('Edit result','metric-edit:'+r.id)}</div>`).join('')||'<p>No separate promotional results recorded yet.</p>'}`);}
function promotionalComparisonPanel(){
 const groups=M.promotionalComparisons(M.businessCampaignGroups(state).active);
 return panel('Compare promotional results','<p>Compare separate channel, creator and content-format reports within the same campaign and reporting dates. Only recorded outbound link clicks with confirmed scope and spend are eligible. Results may overlap; they are not added together or treated as proof of causation.</p>'+ (groups.length?groups.map(g=>'<section class="ms-panel"><h3>'+e(g.campaignName)+' · '+e(g.kind)+'</h3><small>'+e(date(g.from)+' – '+date(g.to))+'</small>'+g.rows.map(r=>'<div class="ms-campaign-row"><div><strong>'+e(r.label)+'</strong><small>'+e(quantity(r.metrics.clicks))+' outbound clicks · '+e(money(r.metrics.spend))+' spend</small><small>'+e(r.source)+'</small></div><strong>'+e(money(r.metrics.cpc))+' / click</strong></div>').join('')+btn('Review campaign results','performance-open:'+g.campaignId,'quiet')+'</section>').join(''):'<p>No comparable separate reports yet. Record at least two channel, creator or format results with matching dates, scope and click definition.</p>'+btn('Choose a campaign','nav:campaigns','quiet')),'ms-comparison-panel');
}
function shopReportAvailable(){
 return cfg.shopReports===true&&businessWebsiteIdeaLocal()&&!sessionMismatch;
}
function shopReportButton(style='quiet'){
 return shopReportAvailable()?btn('Shop performance','shop-performance:7',style):'';
}
function shopPerformancePanel(){
 return shopReportAvailable()?panel('Live local shop results','<p>Read actual paid order counts from WooCommerce and compare two equal periods. No manual figures needed.</p>'+shopReportButton('primary')):'';
}
async function shopPerformanceOpen(days=7){
 if(!shopReportAvailable()||![7,30].includes(days))return;
 show('WooCommerce shop results','<p role="status">Reading paid order counts from the local shop…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,shopReportLoading:true});
 const ref=modal;
 try{
  const result=M.shopPerformanceSummary(await request('dtrms_shop_performance_report',{days:String(days)}),days);
  if(modal!==ref)return;
  if(!shopReportAvailable()||!result)throw Error('The shop could not confirm both reporting periods.');
  const periods='<div class="ms-metrics-grid"><div><small>'+e(date(result.from)+' – '+date(result.to))+'</small><strong>'+result.paidOrders+'</strong><small>Paid orders</small></div><div><small>'+e(date(result.previousFrom)+' – '+date(result.previousTo))+'</small><strong>'+result.previousPaidOrders+'</strong><small>Previous paid orders</small></div></div>';
  const choices='<div class="ms-home-actions">'+btn('Last 7 complete days','shop-performance:7',days===7?'primary':'quiet','aria-pressed="'+(days===7)+'"')+btn('Last 30 complete days','shop-performance:30',days===30?'primary':'quiet','aria-pressed="'+(days===30)+'"')+'</div>';
  show('WooCommerce shop results','<div class="ms-context-guide"><strong>Entire local shop</strong><p>Counts use paid dates and orders currently Processing or Completed. Pending, cancelled and fully refunded statuses are excluded. Partial refunds do not change the order count.</p></div>'+choices+periods+'<div class="ms-context-guide"><strong>'+e(result.detail)+'</strong><p>'+e(result.advice)+'</p></div><p class="ms-muted">These are whole-shop counts, not sales assigned to any campaign. Revenue and customer details are not included. Checked '+e(new Date(result.checkedAt).toLocaleString())+' · Store time zone: '+e(result.timezone)+'.</p>',btn('Refresh counts','shop-performance:'+days,'quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});
 }catch(ex){if(modal===ref)show('Shop results unavailable','<p role="status">'+e(ex.message||'No shop results could be confirmed.')+'</p><p>No values have been saved or treated as zero.</p>',btn('Try again','shop-performance:'+days,'primary')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});}
}
function weeklyMailButton(){return cfg.mailReports===true&&!sessionMismatch?btn('Check email results','mail-weekly-report','primary'):'';}
async function weeklyMailOpen(){
 if(cfg.mailReports!==true||sessionMismatch)return;
 show('Dex · Email results','<p role="status">Reading newsletter activity…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,mailWeeklyLoading:true});
 const ref=modal;
 try{
  const summary=M.weeklyMailSummary(await request('dtrms_mail_weekly_report',{}));
  if(modal!==ref)return;
  if(!summary||sessionMismatch)throw Error('Email results could not be verified.');
  const metric=(label,n)=>'<div><strong>'+n+'</strong><small>'+e(label)+'</small></div>';
  const labels={queued:'Queued',paused:'Paused',complete:'Complete',cancelled:'Cancelled'};
  const cards=summary.campaigns.map(c=>'<article class="ms-panel"><strong>'+e(c.subject||'Newsletter')+'</strong><p>'+e(date(c.start)+' · '+labels[c.state])+'</p><div class="ms-metrics-grid">'+metric('Handed to mailer',c.accepted)+metric('Audience',c.total)+metric('Failed',c.failed)+metric('Skipped',c.skipped)+metric('Uncertain',c.uncertain)+'</div>'+(c.visits!==null?'<p>'+c.visits+' recorded website visits (includes repeats and automated requests).</p>':'<p class="ms-muted">Website visits not available for this campaign.</p>')+'</article>').join('');
  show('Dex · Email results','<div class="ms-context-guide"><strong>Your newsletter list</strong><p>'+e(date(summary.from)+' – '+date(summary.to))+' · last seven complete days, latest dates held per address.</p></div><div class="ms-metrics-grid">'+metric('Active now',summary.active)+metric('Confirmed',summary.joined)+metric('Unsubscribed',summary.withdrawn)+'</div><h3>Recent email campaigns</h3><p class="ms-muted">Up to six recent campaign counters since their scheduled start (last 30 days or an active queue), not sends within the seven-day window. Mailer acceptance is not proof of inbox receipt; visits are not unique readers.</p>'+ (cards||'<p>No recent campaigns recorded.</p>')+'<div class="ms-context-guide"><strong>Dex recommends</strong><p>'+e(summary.advice)+'</p></div><p class="ms-muted">No mailing list, consent settings, queue or campaign results were changed.</p>',btn('Refresh results','mail-weekly-report','quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});
 }catch(ex){if(modal===ref)show('Email results unavailable','<p role="status">'+e(ex.message||'Could not confirm newsletter results.')+'</p><p>No figures were assumed or saved.</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true});}
}
function weeklyShopRows(){
 return shopReportAvailable()&&cfg.shopTracking===true?M.weeklyShopCandidates(state,cfg.siteHome||cfg.siteUrl||location.origin+'/'):[];
}
function weeklyShopButton(){
 return weeklyShopRows().length?btn('Check campaign shop orders','shop-weekly-orders','primary'):'';
}
async function weeklyShopOpen(){
 const campaigns=weeklyShopRows();if(!campaigns.length)return;
 show('Dex · Campaign shop orders','<p role="status">Reading recent campaign-tagged orders from WooCommerce…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,shopWeeklyLoading:true});
 const ref=modal,ids=campaigns.map(x=>x.id);
 try{
  const data=await request('dtrms_shop_weekly_campaign_tracking',{campaigns:JSON.stringify(ids)});
  if(modal!==ref)return;
  const current=weeklyShopRows(),result=M.weeklyShopSummary(data,current);
  if(!result||JSON.stringify(current.map(x=>x.id))!==JSON.stringify(ids))throw Error('The campaign list or reporting window changed. Check again.');
  const r=result.period,period=r?'<p class="ms-eyebrow">'+e(date(r.from)+' – '+date(r.to))+' · Previous: '+e(date(r.previousFrom)+' – '+date(r.previousTo))+'</p>':'';
  const cards=result.rows.map(row=>'<article class="ms-panel"><strong>'+e(row.name)+'</strong>'+(row.report?'<div class="ms-metrics-grid"><div><strong>'+row.report.paidOrders+'</strong><small>Tagged orders</small></div><div><strong>'+row.report.previousPaidOrders+'</strong><small>Previous tagged orders</small></div></div>':'<p class="ms-muted">Counts unavailable; not treated as zero.</p>')+btn('Review tracking link','shop-campaign-tracking:'+row.campaign,'quiet')+'</article>').join('');
  show('Dex · Campaign shop orders','<p>Last seven complete store days compared with the previous seven, for up to six recent local campaigns. All three social platforms are combined. These are recorded tags, not proof a campaign caused an order.</p>'+period+cards+'<div class="ms-context-guide"><strong>Dex recommends</strong><p>'+e(result.advice)+'</p></div><p class="ms-muted">No figures are saved into your campaign results. Other shop orders, personal information and revenue are not included.</p>',btn('Refresh counts','shop-weekly-orders','quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});
 }catch(ex){if(modal===ref)show('Campaign order counts unavailable','<p role="status">'+e(ex.message||'Shop campaign counts could not be verified.')+'</p><p>No figures were assumed or saved.</p>',btn('Try again','shop-weekly-orders','primary')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true});}
}
function shopTrackingAvailable(x){
 return !!x&&cfg.shopTracking===true&&businessWebsiteIdeaLocal()&&M.currentBusinessCampaign(state,x)&&!sessionMismatch;
}
function shopTrackingEntry(x){
 return shopTrackingAvailable(x)?panel('Track campaign orders','<p>Copy a campaign-specific link for your next promotion, then check the orders WooCommerce recorded with that tag.</p>'+btn('Track shop orders','shop-campaign-tracking:'+x.id,'primary')):'';
}
async function shopCampaignTrackingOpen(x,days=7,source='all'){
 if(!shopTrackingAvailable(x)||![7,30].includes(days)||!['all','facebook','instagram','tiktok'].includes(source))return;
 const home=cfg.siteHome||cfg.siteUrl||location.origin+'/';
 show('Track shop orders','<p role="status">Checking the saved campaign and WooCommerce tracking…</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,shopTrackingLoading:true});
 const ref=modal;
 try{
  const data=await request('dtrms_shop_campaign_tracking',{campaign:x.id,days:String(days),source});
  if(modal!==ref)return;
  const checked=M.shopCampaignTrackingInfo(data,x,home,days,source);
  if(!shopTrackingAvailable(x)||!checked)throw Error('The campaign tracking link could not be verified. Check the saved website link.');
  const platformLabels={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',all:'All three social platforms'};
  const options=(keys,selected)=>keys.map(k=>'<option value="'+k+'"'+(k===selected?' selected':'')+'>'+e(platformLabels[k])+'</option>').join('');
  const r=checked.report,report=r?'<div class="ms-metrics-grid"><div><small>'+e(date(r.from)+' – '+date(r.to))+'</small><strong>'+r.paidOrders+'</strong><small>Orders with campaign tag</small></div><div><small>'+e(date(r.previousFrom)+' – '+date(r.previousTo))+'</small><strong>'+r.previousPaidOrders+'</strong><small>Previous tagged orders</small></div></div><p class="ms-muted">'+e(r.timezone)+' · complete paid-date periods. Zero means no matching recorded orders, not that nobody bought.</p>':'<p role="status">'+e(checked.reason||'No campaign order counts could be verified.')+'</p>';
  const guide='<div class="ms-context-guide"><strong>'+e(x.name)+'</strong><p>Use this link in your next post or profile where permitted. WooCommerce may record the campaign tag when someone orders. Existing approved posts are not changed.</p></div>';
  show('Track shop orders',guide+'<label class="ms-field"><span>Where are you sharing?</span><select data-shop-track-platform>'+options(['facebook','instagram','tiktok'],'facebook')+'</select></label><label class="ms-field"><span>Campaign tracking link</span><input data-shop-track-link readonly value="'+e(checked.links.facebook)+'"></label>'+btn('Copy tracking link','copy-shop-tracking','primary')+'<div class="ms-context-guide"><strong>Recorded campaign-tagged orders</strong><p>Uses WooCommerce’s existing order attribution, not a guarantee of which promotion caused a sale. No tracking settings or consent preferences are changed.</p>'+report+'</div><form id="ms-shop-tracking-report"><label class="ms-field"><span>Reporting period</span><select name="days"><option value="7"'+(days===7?' selected':'')+'>Last 7 complete days</option><option value="30"'+(days===30?' selected':'')+'>Last 30 complete days</option></select></label><label class="ms-field"><span>Platform results</span><select name="source">'+options(['all','facebook','instagram','tiktok'],source)+'</select></label>'+submit('Check order counts')+'</form><p class="ms-muted">Orders are counted only when the matching tag was recorded and they are currently Processing or Completed. Other purchases and customer details are not included; figures are not copied into campaign results.</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true,shopTrackingCampaign:x.id,shopTrackingLinks:checked.links});
  const select=root.querySelector('[data-shop-track-platform]'),input=root.querySelector('[data-shop-track-link]');
  select.addEventListener('change',()=>{input.value=checked.links[select.value]||'';root.querySelector('[data-action=copy-shop-tracking]').textContent='Copy tracking link';});
 }catch(ex){if(modal===ref)show('Campaign tracking unavailable','<p role="status">'+e(ex.message||'No tracking link is available.')+'</p><p>No tracking settings or campaign results were changed.</p>',btn('Close','close','quiet'),{lesson:false,simpleGuide:true});}
}
function dexPerformanceFocus(){
 const active=M.businessCampaignGroups(state).active,ids=new Set(active.map(x=>x.id)),w=weeklyData(),lesson=M.proactiveLearning(active,M.today()),x=w.results.find(x=>ids.has(x.id))||w.learned.find(x=>ids.has(x.id));
 if(x)return panel('Dex recommends', '<p><strong>'+e(x.name)+'</strong></p><p>'+e(M.performanceAdvice(x)[0])+'</p>'+btn('Review campaign results','performance-open:'+x.id,'primary'));
 if(lesson)return panel('Dex recommends','<p><strong>'+e(lesson.campaignName)+'</strong></p><p>'+e(lesson.action)+'</p><p class="ms-muted">Based on '+e(lesson.baseline)+'. Test one change rather than assuming it will improve results.</p>'+btn('Open campaign','open:'+lesson.campaignId,'primary'));
 return panel('Dex recommends','<p>Use actual campaign figures to choose your next improvement. Your weekly review helps you decide what to do first.</p>'+btn('Open weekly review','nav:weekly','quiet'));
}
function businessOutcomePanel(){
 const active=M.businessCampaignGroups(state).active;if(!active.some(x=>M.businessOutcomeChoices(x).length))return '';
 const groups=M.outcomeComparisons(active);
 return campaignTools('Compare customer outcomes','<p>Compare the same recorded action, campaign type, reporting source and period length. Unknown or differently defined counts are excluded.</p>'+(groups.length?groups.map(g=>'<section class="ms-panel"><h3>'+e(g.kind)+'</h3><small>'+e(g.source)+' · '+g.days+' day measurement</small>'+g.rows.map(r=>'<div class="ms-campaign-row"><div><strong>'+e(r.name)+'</strong><small>'+e(quantity(r.metrics.conversions))+' recorded · '+e(money(r.metrics.spend))+' spend</small></div><strong>'+e(money(r.metrics.cpa))+' per outcome</strong></div>').join('')+'</section>').join(''):'<p>Not enough comparable business outcomes yet. Save at least two reports with the same action, source and reporting duration.</p>'));
}
function mobilePerformancePage(p,groups){
 const missing=M.businessCampaignGroups(state).active.filter(x=>!M.measured(x.results||{}));
 const next=missing[0],summary='<div class="ms-performance-stats">'+[['With results',p.recorded],['Scope confirmed',p.verified.length],['Awaiting results',p.unmeasured]].map(([label,n])=>'<div><strong>'+n+'</strong><small>'+e(label)+'</small></div>').join('')+'</div>';
 return '<section class="ms-campaign-launch"><h2>Your campaign performance</h2><p>Based on saved figures for this business, not live platform analytics.</p>'+summary+(next?'<p><strong>Next:</strong> Record results for '+e(next.name)+'.</p>'+btn('Record campaign results','performance-open:'+next.id,'primary'):btn('View campaigns','nav:campaigns','primary'))+'</section>'+shopPerformancePanel()+dexPerformanceFocus()+panel('Campaign results',p.records.length?p.records.map(r=>'<article class="ms-performance-card"><h3>'+e(r.name)+'</h3><p>'+e(r.comparable?'Reporting scope confirmed':'Incomplete reporting context')+'</p><small>'+e(r.results.from&&r.results.to?date(r.results.from)+' – '+date(r.results.to):'Reporting period not recorded')+'</small>'+metricsTiles(r.results,state.campaigns.find(x=>x.id===r.id))+btn('Review campaign','performance-open:'+r.id,'primary')+'</article>').join(''):'<p>No campaign figures recorded yet.</p>')+(missing.length?campaignTools('Campaigns awaiting results',missing.map(x=>'<div class="ms-campaign-row"><strong>'+e(x.name)+'</strong>'+btn('Record results','performance-open:'+x.id,'quiet')+'</div>').join('')):'')+businessOutcomePanel()+campaignTools('Compare promotional results',promotionalComparisonPanel())+campaignTools('Comparable cost per click','<p>Comparable reporting scope only. Lower cost does not prove higher value.</p>'+(groups.length?groups.map(g=>'<section class="ms-panel"><strong>'+e(g.label)+'</strong>'+g.rows.map(r=>'<div class="ms-campaign-row"><span>'+e(r.name)+'</span><strong>'+e(money(r.metrics.cpc))+'</strong></div>').join('')+'</section>').join(''):'<p>Not enough comparable records yet.</p>'))+campaignTools('Learn from previous campaigns',p.records.map(r=>'<div class="ms-panel"><strong>'+e(r.name)+'</strong><ul>'+M.performanceAdvice(state.campaigns.find(c=>c.id===r.id)).map(z=>'<li>'+e(z)+'</li>').join('')+'</ul></div>').join('')||'<p>Record results to receive guidance.</p>');
}
function performancePage(){const active=M.businessCampaignGroups(state).active,p=M.performance(active),groups=M.compareGroups(p.records);if(front)return mobilePerformancePage(p,groups);return panel('Your campaign performance',`<p>Recorded campaign results only.</p><div class="ms-metrics-grid"><div><small>Campaigns measured</small><strong>${p.recorded}</strong></div><div><small>Scope confirmed</small><strong>${p.verified.length}</strong></div><div><small>No results yet</small><strong>${p.unmeasured}</strong></div></div>`,'ms-guide')+shopPerformancePanel()+dexPerformanceFocus()+panel('Campaign results',p.records.length?p.records.map(r=>`<div class="ms-panel"><h3>${e(r.name)}</h3><p>${e(r.type||'Campaign')} · ${e(r.comparable?'Scope confirmed':'Incomplete reporting context')}</p>${metricsTiles(r.results,state.campaigns.find(x=>x.id===r.id))}${btn('Review campaign','performance-open:'+r.id,'primary')}</div>`).join(''):'<p>No campaign figures recorded. Open a campaign and save results when you have platform reports.</p>'+btn('View campaigns','nav:campaigns'))+businessOutcomePanel()+promotionalComparisonPanel()+campaignTools('Comparable cost per click',`<p>Comparable reporting scope only. Lower cost does not prove higher value.</p>${groups.length?groups.map(g=>`<section class="ms-panel"><strong>${e(g.label)}</strong>${g.rows.map(r=>`<div class="ms-campaign-row"><span>${e(r.name)}</span><strong>${e(money(r.metrics.cpc))}</strong></div>`).join('')}</section>`).join(''):'<p class="ms-muted">Not enough comparable campaign records yet. Record consistent reporting periods and outbound link clicks.</p>'}`)+campaignTools('Learn from previous campaigns',p.records.length?p.records.map(r=>{const x=state.campaigns.find(c=>c.id===r.id);return `<div class="ms-panel"><strong>${e(r.name)}</strong><ul>${M.performanceAdvice(x).map(z=>'<li>'+e(z)+'</li>').join('')}</ul></div>`;}).join(''):'<p>Recommendations appear as you record real results.</p>');}
function review(x){const r={...M.targetSuggestion(x),...(x.results||{})};return (front?panel('Results at a glance','<p class="ms-muted">'+(M.measured(x.results||{})?'Your last saved report.':'No results recorded yet. Add the figures below.')+'</p>'+metricsTiles(x.results||{},x),'ms-mobile-result-overview'):'')+shopTrackingEntry(x)+panel('Record actual results',`<p>For posts sent through Buffer, check Dex’s weekly review for available stats. Use platform reports for outbound clicks. For bookings, enquiries, sales or visits, use actual business records. Leave unknown figures blank and avoid double counting.</p><details><summary>Help with results</summary>${lessonMarkup('results',true)}</details><details><summary>Where do I find these figures?</summary><p>Open the analytics or insights area of the platform you promoted on. Views or impressions describe how often content was viewed or shown, link clicks describe visits to a destination, and conversions describe recorded actions such as sales or enquiries. Use the same reporting period and avoid adding overlapping counts.</p></details><form id="ms-results-form">${measurementInputs(r,x)}<details class="ms-result-target"><summary>Numerical target (optional)</summary>${select('Target metric','targetMetric',['Not specified','views','clicks','conversions'],r.targetMetric||'Not specified')}${choiceField('Target value','target',r.target,'min="0" max="1000000000" step="1"','number')}</details>${area('What worked?','worked',r.worked,'maxlength="3000"')}${smartWriteButton('results','Analyse these figures and suggest improvements')}${choiceField('What will you improve?','improve',r.improve,'maxlength="3000"','textarea',false,[],'learning',true)}${submit('Save results')}</form>${front?'':metricsTiles(r,x)}`)+experimentPanel(x)+lessons(x)+breakdown(x)+campaignTools('Additional results guidance',assistantCard('review'))+tasks(x,'review')+stepEnd(x,'review');}
const setupProviders=[{id:'gemini',title:'Gemini',desc:'Campaign plans and writing assistance',url:'https://aistudio.google.com/apikey',model:true,example:'Suggested: gemini-3.8-flash. Check your project and free-plan eligibility; older 2.5 models may no longer be available.',colour:'blue'},{id:'groq',title:'Groq',desc:'Fast writing and optional backup',url:'https://console.groq.com/keys',model:true,example:'Default: openai/gpt-oss-20b. Check availability in your account.',colour:'purple'},{id:'cloudflare',title:'Cloudflare text',desc:'Optional writing assistance',url:'https://dash.cloudflare.com/',model:true,account:true,example:'Default: @cf/meta/llama-3.1-8b-instruct. Check availability.',colour:'orange'},{id:'cloudflare_image',title:'Cloudflare artwork',desc:'FLUX artwork and backgrounds',url:'https://dash.cloudflare.com/',account:true,example:'Cloudflare artwork shares the text connection’s credentials but has a separate Studio attempt limit. On a genuinely free-only account, choose the provider allowance instead of the three-attempt default.',colour:'teal'},{id:'pollinations_image',title:'Pollinations artwork',desc:'Optional earned-credit fallback',url:'https://enter.pollinations.ai/',example:'Use a dedicated secret key restricted to earned Quest credits, with account:usage permission and no paid balance or automatic top-ups. Studio checks the account balance before generation; access to earned credits may be restricted.',colour:'teal'},{id:'tavily',title:'Tavily',desc:'Public web research',url:'https://app.tavily.com/',colour:'green'}];
// Distinct vector tiles and private starter artwork; no AI generation or external asset requests.
const businessIcons={
 dtr:'<path d="M18 35v-4a30 30 0 0 1 60 0v4m0 4v12c0 4-3 7-7 7h-5V36h5c4 0 7 3 7 7Zm-60 0v12c0 4 3 7 7 7h5V36h-5c-4 0-7 3-7 7Z"/><path d="M36 39v18m12-31v44m12-31v18M34 77h28"/>',
 music:'<path d="M26 40v-9a22 22 0 0 1 44 0v9M26 40h8v18h-8a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5Zm44 0h-8v18h8a5 5 0 0 0 5-5v-8a5 5 0 0 0-5-5Z"/><path d="M40 52V34m8 24V27m8 25V34"/>',
 scissors:'<circle cx="29" cy="32" r="10"/><circle cx="29" cy="64" r="10"/><path d="m37 39 37 31M37 57l37-31M47 48l10 2"/>',
 coffee:'<path d="M22 35h44v21a16 16 0 0 1-16 16H38a16 16 0 0 1-16-16ZM66 40h7a10 10 0 0 1 0 20h-7M15 77h61M35 26c-7-8 6-10 0-17M47 26c-7-8 6-10 0-17M59 26c-7-8 6-10 0-17"/>',
 house:'<path d="m17 44 31-27 31 27M24 40v34h48V40M41 74V54h14v20M32 46h8v8h-8m24-8h8v8h-8"/>',
 shop:'<path d="M20 35h56l-6-15H26Zm0 0v11c0 7 14 7 14 0V35m0 11c0 7 14 7 14 0V35m0 11c0 7 14 7 14 0V35m0 11c0 7 14 7 14 0V35M24 52v24h48V52M32 62h17v14m8-15h8v8h-8"/>',
 bag:'<path d="M22 33h52l5 44H17Zm14 4V25a12 12 0 0 1 24 0v12M37 53l7 7 15-16"/>',
 restaurant:'<path d="M25 18v22q0 9 8 9t8-9V18M33 18v60M60 18q-10 9-10 28h12v32M62 18v28"/>',
 pub:'<path d="M28 32h36v40q0 6-6 6H34q-6 0-6-6ZM64 39h9a10 10 0 0 1 0 20h-9M31 41c-13-2-12-13-4-16 0-9 12-11 17-5 6-8 18-5 20 3 10 1 13 12 3 16M39 46v20m12-20v20"/>',
 service:'<path d="M48 15 55 28l15 3-10 11 2 16-14-7-14 7 2-16-10-11 15-3ZM27 55l-9 15 17 1 8 10 5-19m21-7 9 15-17 1-8 10-5-19"/>',
 custom:'<path d="M19 22h25v25H19Zm33 0h25v25H52ZM19 55h25v25H19Zm33 0h25v25H52ZM64 60v15m-7-7h14"/>'
};
function businessSvg(p,colour=p.accent){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none" stroke="'+colour+'" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+businessIcons[p.icon]+'</svg>';}
function workspaceBusiness(){return M.businessProfile(state.businessProfile);}
function activeBusiness(){return M.businessPreset(workspaceBusiness().id);}
function businessTypes(extra=[]){const p=activeBusiness();return [...new Set([...p.types.filter(t=>t!=='Other'),...extra.filter(Boolean),'Other'])];}
function businessValueFor(profile,key){const p=M.businessPreset(profile.id);return p.id==='music'?'':(key==='genre'?(p.id==='custom'?profile.label:p.topics[0]):key==='audience'?p.audiences[0]:key==='goal'?p.goals[0]:'');}
function businessValue(key){return businessValueFor(workspaceBusiness(),key);}
let launchBusinessDraft=null,launchBrandDraft=null,launchLookDraft=null;
function businessReview(){return launchBusinessDraft||workspaceBusiness();}
function previousBusinessSetupsMarkup(){
 const active=M.captureBusinessSetup(state)?.key,rows=M.savedBusinessSetups(state).filter(r=>r.key!==active);
 if(!rows.length)return '';
 return '<details class="ms-panel" data-tool-group="saved-business-setups"><summary><strong>Return to a saved business</strong></summary><p>Restore its website, colours, logo, opening screen and creation defaults. Check publishing accounts again before sending.</p>'+rows.map((row,i)=>'<div class="ms-launch-card"><strong>'+e(row.brand)+'</strong><p>'+e(row.profile.label)+'</p>'+btn('Switch to '+row.brand,'launch-restore:'+i,'quiet')+'</div>').join('')+'</details>';
}
async function launchRestore(index){
 if(modal?.launchStep!=='business'||busy||dirty||err||mediaSaving||publishingBusy)return;
 const active=M.captureBusinessSetup(state)?.key,rows=M.savedBusinessSetups(state).filter(r=>r.key!==active),row=rows[Number(index)];
 if(!row)return;
 const restored=M.restoreBusinessSetup(state,row.key);if(!restored){studioAlert('Your saved setup limit has been reached. Your existing choices have not changed.');return;}
 if(!await studioConfirm('Switch to '+row.brand+' using its saved branding and website? All campaigns and account connections stay saved. You will review publishing choices before continuing.')||modal?.launchStep!=='business')return;
 if(!state.businessProfile){const seeded=M.seedLegacyBusinessChoices(state);if(seeded)state.businessChoiceLibraries=seeded;}
 state.campaigns=M.snapshotLegacyCampaigns(state);
 const {channels,...settings}=restored;Object.assign(state,settings);campaignPicker='';campaignFilter='all';launchAccounts=null;launchMail=null;launchBusinessDraft=null;launchBrandDraft=null;launchLookDraft=null;
 await launchSaveStep('channels',{...channels,done:false,socialMode:M.savedBusinessPublishing(state)?.mode||''});
}
function businessTileMarkup(p){
 const selected=workspaceBusiness().id===p.id&&!!state.businessProfile;
 return '<button type="button" class="ms-business-tile" data-action="launch-business:'+e(p.id)+'" style="--biz-accent:'+p.accent+';--biz-tint:'+p.background+';--biz-ink:'+p.ink+'"><span class="ms-business-art">'+businessSvg(p)+'<span class="ms-business-orb"></span></span><span class="ms-business-info"><strong>'+e(p.title)+'</strong><small>'+e(p.sub)+'</small>'+(selected?'<span class="ms-business-current">Current setup</span>':p.id==='dtr'?'<span class="ms-business-current">Ready-made DTR setup</span>':'')+'</span><span class="ms-business-arrow" aria-hidden="true">›</span></button>';
}
function launchBrandMode(profile,draft){
 if(draft?.mode)return draft.mode;
 return state.businessProfile&&workspaceBusiness().id!==profile.id?'new':'keep';
}
function businessBrandStartingValues(profile,mode){
 const preset=M.businessPreset(profile.id),fresh=!state.welcome&&!state.businessProfile,known=preset.id==='dtr';
 if(mode==='new')return {name:known?'Dark Trooper Recordings':'',site:known?preset.website:'',source:known?preset.website:'',custom:''};
 return {name:known&&!state.businessProfile?'Dark Trooper Recordings':fresh&&defaultBrand()==='Dark Trooper Recordings'?'':defaultBrand(),site:known&&!state.businessProfile?preset.website:state.defaultPromotionUrl||'',source:known&&!state.businessProfile?preset.website:state.sourceWebsite||'',custom:profile.label==='Custom business'?'':profile.label};
}
function changeLaunchBrandMode(form){
 const profile=businessReview(),mode=form.elements.businessSetupMode.value,v=businessBrandStartingValues(profile,mode);
 form.elements.brand.value=v.name;form.elements.site.value=v.site;form.elements.source.value=v.source;
 if(form.elements.businessLabel)form.elements.businessLabel.value=v.custom;
 launchLookDraft=null;launchBrandDraft={id:profile.id,mode,...v};
 launchStatus(mode==='new'?'New business details and starter branding. Your old setup stays saved.':'Your current business name, links and artwork are retained unless you change them.');
}
function businessPresetReviewMarkup(p){
 return '<div class="ms-business-summary" style="--biz-accent:'+p.accent+';--biz-tint:'+p.background+';--biz-ink:'+p.ink+'"><div class="ms-business-summary-icon">'+businessSvg(p)+'</div><div><strong>'+e(p.title)+'</strong><p>'+e(p.types.slice(0,3).join(' · '))+'</p><small>'+e(p.tone)+' writing · '+e(p.theme)+' artwork</small></div><span class="ms-business-swatch" aria-hidden="true"></span></div>';
}
function businessThemeRecommended(p){return {accent:p.accent,background:p.background,text:p.ink,sections:p.id==='dtr'?'sections':'brand',splash:p.splash};}
function businessScheme(p,key){
 if(key==='recommended'||!studioPalettes[key])return businessThemeRecommended(p);
 const [,accent,background,text,sections]=studioPalettes[key];
 return {accent,background,text,sections,splash:themeHex(themeRGB(accent).map(v=>v*.55))};
}
function businessLookControls(p,profile){
 const recommended=businessThemeRecommended(p),creative=M.businessCreationDefaults(profile);
 const schemes='<label class="ms-field"><span>Colour scheme</span><select name="businessPalette" aria-label="Colour scheme"><option value="recommended">Recommended for '+e(p.title)+'</option>'+Object.entries(studioPalettes).map(([id,row])=>'<option value="'+e(id)+'">'+e(row[0])+'</option>').join('')+'<option value="custom">Custom colours</option></select></label>';
 const custom='<div data-business-custom-colours hidden><div class="ms-theme-fields">'+field('Brand colour','businessAccent',recommended.accent,'color')+field('Background tint','businessBackground',recommended.background,'color')+field('Text colour','businessInk',recommended.text,'color')+'</div><label class="ms-field"><span>Section colours</span><select name="businessSections"><option value="brand" '+(recommended.sections==='brand'?'selected':'')+'>Brand colour throughout</option><option value="sections" '+(recommended.sections==='sections'?'selected':'')+'>Colourful sections</option></select></label></div>';
 return '<details class="ms-business-customise"><summary>Personalise colours and creative defaults</summary><p class="ms-muted">The suggested settings are ready to use. Change any option here to make them your own.</p>'+schemes+custom+field('Opening screen background colour','businessSplash',recommended.splash,'color')+
  select('Writing tone','businessTone',M.businessToneOptions(profile,creative.tone),creative.tone)+select('Artwork theme','businessArtwork',M.creativeThemes,creative.theme)+select('Video style','businessVideo',M.businessVideoOptions(profile,window.DTRMSMusic?.styles||[creative.videoStyle],creative.videoStyle),creative.videoStyle)+
  '<fieldset class="ms-business-platforms"><legend>Preferred social formats</legend>'+M.batchPlatforms.map(kind=>'<label class="ms-task"><input type="checkbox" name="businessPlatform" value="'+e(kind)+'" '+(creative.platforms.includes(kind)?'checked':'')+'><span>'+e(kind)+'</span></label>').join('')+'<small class="ms-muted">Defaults only. You can use email alone or change platforms for every promotion.</small></fieldset></details>';
}
function businessLookValues(form,p){
 const f=form.elements,base=businessThemeRecommended(p),apply=f.applyPreset.checked;
 const chosen=apply?{accent:studioColour(f.businessAccent.value,base.accent),background:studioColour(f.businessBackground.value,base.background),text:studioColour(f.businessInk.value,base.text),sections:f.businessSections.value==='brand'?'brand':'sections',splash:studioColour(f.businessSplash.value,base.splash)}:{...base,...(state.studioTheme?{accent:studioColour(state.studioTheme.accent,base.accent),background:studioColour(state.studioTheme.background,base.background),text:studioColour(state.studioTheme.text,base.text),sections:state.studioTheme.sections==='brand'?'brand':'sections'}:{}),splash:studioColour(state.splashBackground,base.splash)};
 const preferred=M.batchPlatforms.filter(kind=>[...form.querySelectorAll('[name=businessPlatform]:checked')].some(v=>v.value===kind));
 const creative=apply?M.creationDefaults({platforms:preferred.length?preferred:M.businessCreationDefaults(businessReview()).platforms,tone:f.businessTone.value,theme:f.businessArtwork.value,videoStyle:(window.DTRMSMusic?.styles||[]).includes(f.businessVideo.value)?f.businessVideo.value:p.video}):state.creationDefaults?M.creationDefaults(state.creationDefaults):M.businessCreationDefaults(businessReview());
 // A light logo tint and contrasting lettering keep arbitrary custom colours readable.
 const logoTint=themeHex(themeRGB(chosen.background).map(v=>v*.46+255*.54)),logoInk=themeHex(readableRGB(themeRGB(chosen.text),themeRGB(logoTint))),artAccent=themeHex(readableRGB(themeRGB(chosen.accent),themeRGB(logoTint)));
 const splashRGB=themeRGB(chosen.splash),dark=themeLuminance(splashRGB)<.179;
 const splashEnd=themeHex(splashRGB.map(v=>dark?v*.84:v*.9+25.5)),splashText=dark?'#ffffff':'#000000';
 return {theme:{accent:chosen.accent,background:chosen.background,text:chosen.text,sections:chosen.sections},creative,splash:chosen.splash,art:{...p,accent:chosen.accent,background:logoTint,ink:logoInk,artAccent,splash:chosen.splash,splashEnd,splashText}};
}
function updateBusinessLook(form,changed=''){
 if(!form?.isConnected)return;
 const p=M.businessPreset(businessReview().id),f=form.elements;
 if(changed==='businessPalette'){
  if(f.businessPalette.value!=='custom'){
   const v=businessScheme(p,f.businessPalette.value);
   [f.businessAccent.value,f.businessBackground.value,f.businessInk.value,f.businessSections.value,f.businessSplash.value]=[v.accent,v.background,v.text,v.sections,v.splash];
  }
 }
 if(['businessAccent','businessBackground','businessInk','businessSections'].includes(changed))f.businessPalette.value='custom';
 if(changed.startsWith('business'))f.applyPreset.checked=true;
 const custom=form.querySelector('[data-business-custom-colours]');if(custom)custom.hidden=f.businessPalette.value!=='custom';
 if(changed){launchLookDraft={id:businessReview().id,apply:f.applyPreset.checked,values:Object.fromEntries(['businessPalette','businessAccent','businessBackground','businessInk','businessSections','businessSplash','businessTone','businessArtwork','businessVideo','logoMode','defaultLogoId','splashMode'].map(key=>[key,f[key]?.value||''])),platforms:[...form.querySelectorAll('[name=businessPlatform]:checked')].map(v=>v.value)};}
 const look=businessLookValues(form,p),preview=form.querySelector('.ms-business-preview-pair');
 for(const [key,value] of Object.entries({'--biz-accent':look.art.artAccent,'--biz-tint':look.art.background,'--biz-splash':look.art.splash,'--biz-splash-end':look.art.splashEnd,'--biz-splash-text':look.art.splashText}))preview?.style.setProperty(key,value);
 for(const art of preview?.querySelectorAll('svg')||[])art.setAttribute('stroke',look.art.artAccent);
 const values={writing:look.creative.tone,artwork:look.creative.theme,platforms:look.creative.platforms.map(v=>v.replace(' post','').replace(' video','')).join(' · ')||'Choose later'};
 for(const [key,value] of Object.entries(values)){const el=form.querySelector('[data-business-default="'+key+'"]');if(el)el.textContent=value;}
 const indicator=form.querySelector('[data-business-look-status]');if(indicator)indicator.textContent=f.applyPreset.checked?'New choices will be applied on save.':'Your current colours and creation defaults will be kept.';
 for(const key of ['accent','background','splash']){const el=form.querySelector('[data-business-swatch="'+key+'"]');if(el)el.style.backgroundColor=key==='splash'?look.splash:look.theme[key];}
}
function businessStarterArtwork(p,name,splash=false){
 return new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>{
   try{
    const canvas=document.createElement('canvas'),w=splash?640:360,h=splash?420:360;canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Artwork preview unavailable.');
    const gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,splash?p.splash:p.background);gradient.addColorStop(1,splash?(p.splashEnd||p.accent):'#ffffff');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
    const ink=splash?(p.splashText||'#ffffff'):p.ink;
    ctx.globalAlpha=.13;ctx.fillStyle=splash?'#ffffff':p.accent;
    for(const [x,y,r] of [[w*.92,h*.08,h*.32],[w*.07,h*.9,h*.22]]){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
    ctx.globalAlpha=1;
    const mark=splash?120:156;
    // A starter mark is an original sector graphic, not an existing brand logo.
    ctx.fillStyle=splash?'#ffffff':p.background;ctx.beginPath();ctx.arc(w/2,h*.34,mark*.58,0,Math.PI*2);ctx.fill();
    ctx.drawImage(img,w/2-mark/2,h*.34-mark/2,mark,mark);
    const label=String(name||p.title).trim().slice(0,120);
    const fit=(text,max,initial)=>{let size=initial;while(size>12){ctx.font='700 '+size+'px Arial, sans-serif';if(ctx.measureText(text).width<=max)break;size--;}return size;};
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
    const shown=label.length>54?label.slice(0,51)+'…':label;fit(shown,w*.85,splash?38:28);ctx.fillText(shown,w/2,h*.68,w*.86);
    ctx.font='500 '+(splash?18:14)+'px Arial, sans-serif';ctx.globalAlpha=.88;
    ctx.fillText(splash?'Your marketing workspace':p.title,w/2,h*.80,w*.85);ctx.globalAlpha=1;
    let data=splash?canvas.toDataURL('image/jpeg',.78):canvas.toDataURL('image/png');
    if(splash&&data.length>80000)data=canvas.toDataURL('image/jpeg',.55);
    if(splash&&data.length>80000)throw Error('Starter splash is too large. Try the logo-only option.');
    canvas.width=canvas.height=1;resolve(data);
   }catch(ex){reject(ex);}
  };img.onerror=()=>reject(Error('Could not create the starter artwork. Choose an uploaded image or keep existing branding.'));
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(businessSvg(p,p.artAccent||p.accent));
 });
}

let setupData=null,setupBusy=false,geminiModels=[];
function launchProgress(){
 const p=state.launchSetup||{};
 return {step:['business','brand','appearance','channels','social','email','finish'].includes(p.step)?p.step:'business',
  social:p.social===true,email:p.email===true,done:p.done===true,paused:p.paused===true,
  socialMode:M.savedBusinessPublishing(state)?.mode??(['buffer','phone'].includes(p.socialMode)?p.socialMode:'')};
}
const launchLink=(label,href,style='quiet')=>'<a class="ms-btn '+style+'" href="'+e(href)+'" target="_blank" rel="noopener noreferrer">'+e(label)+' ↗</a>';
let launchAccounts=null,launchMail=null;
function launchMailLink(step){const href=safeUrl(cfg.mailDesk);if(!href)return '';const url=new URL(href);url.searchParams.set('mail_step',step);return url.href;}
function launchUrl(value){
 const href=safeUrl(String(value||'').trim());if(!href)return '';
 const u=new URL(href);return !u.username&&!u.password&&href.length<=300?href:'';
}
function websiteBrandMatches(value){
 const home=launchUrl(cfg.websiteBrand?.home),site=launchUrl(value);if(!home||!site)return false;
 const a=new URL(home),b=new URL(site),base=a.pathname.replace(/\/$/,'');
 return a.origin===b.origin&&(b.pathname===base||b.pathname.startsWith(base+'/'));
}
function websiteBrandLinks(){
 return (Array.isArray(cfg.websiteBrand?.links)?cfg.websiteBrand.links:[]).filter(row=>row&&websiteBrandMatches(row.url)&&launchUrl(row.url)).slice(0,8);
}
function websiteBrandMarkup(){
 const w=cfg.websiteBrand,links=websiteBrandLinks();if(!w||!links.length)return '';
 return '<section class="ms-launch-card ms-website-found"><div><span class="ms-eyebrow">FOUND ON THIS WORDPRESS SITE</span><strong>'+e(w.name||'Website')+'</strong><small>'+e(new URL(w.home).hostname)+(w.logo?' · Website logo found':'')+'</small></div><p>Use these details only if this is the business you’re promoting.</p>'+btn('Use website name and homepage','launch-site-details','quiet')+
  (links.length>1?'<details><summary>Choose a different promotion link</summary><div class="ms-website-links">'+links.map((row,i)=>btn(row.label,'launch-site-link:'+i,'quiet')).join('')+'</div><small>These are published pages found on this site.</small></details>':'')+'</section>';
}
let websiteLogoPromise=null;
function websiteBrandLogo(){
 if(!websiteLogoPromise)websiteLogoPromise=request('dtrms_launch_website_logo',{}).then(result=>{
  if(!/^data:image\/(?:png|jpeg|webp);base64,/.test(result.data||''))throw Error('Website logo could not be read.');
  return result;
 }).catch(ex=>{websiteLogoPromise=null;throw ex;});
 return websiteLogoPromise;
}
function launchAccountChoices(rows,org){
 const prior=M.savedBufferBusiness(state),usable=rows.filter(ch=>pubDelivery(ch)==='automatic'||ch.hasActiveMemberDevice);
 if(!usable.length)return '<p>No account is ready to publish or receive phone reminders. Connect a professional account or choose phone publishing.</p>';
 return '<div class="ms-launch-account-choices"><p>Choose the social account for <strong>'+e(defaultBrand())+'</strong> on each platform. Leave a platform blank if you do not use it.</p>'+
 ['facebook','instagram','tiktok'].map(service=>{
  const label=({facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok'})[service],matches=usable.filter(ch=>ch.service===service);
  if(!matches.length)return '';
  const chosen=prior?.org===org&&matches.some(ch=>prior.channels.some(p=>p.service===service&&p.id===ch.id))?prior.channels.find(p=>p.service===service).id:matches.length===1?matches[0].id:'';
  return '<label class="ms-field"><span>'+label+' account</span><select data-launch-account="'+service+'" aria-label="'+label+' account"><option value="">Do not select</option>'+matches.map(ch=>'<option value="'+e(ch.id)+'" '+(chosen===ch.id?'selected':'')+'>'+e(ch.name)+' · '+(pubDelivery(ch)==='automatic'?'Automatic':'Phone reminder')+'</option>').join('')+'</select></label>';
 }).join('')+'<p class="ms-muted">Studio will suggest these verified accounts for future reviews. You still choose and confirm the destination and time for each post.</p></div>';
}
function chosenLaunchAccounts(){
 const rows=launchAccounts?.rows||[];
 return [...root.querySelectorAll('[data-launch-account]')].map(el=>rows.find(ch=>ch.id===el.value&&ch.service===el.dataset.launchAccount&&(pubDelivery(ch)==='automatic'||ch.hasActiveMemberDevice))).filter(Boolean);
}
function launchReadyMarkup(p){
 const logo=!!M.validLogoId(state.defaultLogoId),url=launchUrl(state.defaultPromotionUrl);
 const rows=[
  ['Business profile','Ready',workspaceBusiness().label,'ready'],
  ['Brand logo',logo?'Saved':'Optional',logo?'Used in new promotions and Studio.':'You can add a logo later in Help & settings.',logo?'ready':'optional'],
  ['Website link',url?'Saved':'Add later',url?new URL(url).hostname:'Add a link when creating your first campaign.',url?'ready':'optional'],
  ['Social media',!p.social?'Not selected':p.socialMode==='phone'?'Phone publishing':p.socialMode==='buffer'&&launchAccounts?.rows?.length?'Accounts checked':p.socialMode==='buffer'?'Recheck accounts':'Setup remaining',!p.social?'Enable it whenever needed.':p.socialMode==='phone'?'Review and share from your phone.':p.socialMode==='buffer'&&launchAccounts?.rows?.length?(M.savedBufferBusiness(state)?.channels.map(ch=>ch.name||ch.service).join(' · ')||'Check the destination when scheduling.'):'Open social setup before scheduling.',!p.social?'optional':p.socialMode==='phone'||p.socialMode==='buffer'&&launchAccounts?.rows?.length?'ready':'review'],
  ['Email marketing',!p.email?'Not selected':launchMail?.identityMatches===false?'Check business identity':launchMail?.sending?'Private test needed':'Setup remaining',!p.email?'Add email marketing later.':launchMail?.identityMatches===false?'The mailing list belongs to '+launchMail.emailBrand+'. Review email setup.':launchMail?.sending?'Sending limits configured. Check delivery in your own inbox.':'Check signup and sending settings before emailing subscribers.',!p.email?'optional':'review']
 ];
 return '<div class="ms-launch-ready"><div class="ms-launch-ready-hero"><span class="ms-eyebrow">YOUR WORKSPACE</span><h3>'+e(defaultBrand())+'</h3><p>You can create drafts now. Check any remaining items before publishing.</p></div>'+rows.map(([title,status,description,kind])=>'<div class="ms-launch-ready-row"><div><strong>'+e(title)+'</strong><small>'+e(description)+'</small></div><span class="ms-launch-ready-badge" data-kind="'+kind+'">'+e(status)+'</span></div>').join('')+'</div><p class="ms-muted">Nothing has been posted or emailed. You can revisit Guided setup at any time.</p>';
}
function setupHealthDraw(checks,loading=false,notice=''){
 const rows=M.setupHealthRows(state,checks),next=rows.find(row=>row.kind==='review'&&row.action!=='none'),review=rows.filter(row=>row.kind==='review').length;
 const title=defaultBrand(),hero='<section class="ms-setup-health-hero ms-launch-ready-hero"><span class="ms-eyebrow">YOUR BUSINESS WORKSPACE</span><h3>'+e(title)+'</h3><p>'+(loading?'Checking saved settings. Nothing is sent.':review?review+' item'+(review===1?'':'s')+' to review. You can still create drafts.':'Your saved choices are ready for drafting. Check each promotion before publishing.')+'</p></section>';
 const cards='<div class="ms-setup-health-list">'+rows.map(row=>{
  const body='<div><strong>'+e(row.title)+'</strong><small>'+e(row.detail)+'</small></div><span class="ms-launch-ready-badge" data-kind="'+row.kind+'">'+e(row.badge)+'</span>';
  return row.action==='none'?'<div class="ms-launch-ready-row">'+body+'</div>':'<button type="button" class="ms-setup-health-row ms-launch-ready-row" data-action="setup-health-action:'+e(row.id)+'" aria-label="'+e(row.title+' · '+row.badge+' · '+row.label)+'">'+body+'</button>';
 }).join('')+'</div>';
 const footer=(loading?'':next?btn(next.label,'setup-health-action:'+next.id,'primary'):btn('Get ideas from Dex','dex-starter','primary'))+btn('Recheck saved settings','setup-health','quiet')+btn('Close','close','quiet');
 show('Check my setup',hero+'<p class="ms-muted">Read-only review of saved settings. Tap a row for the next step. No posts or emails are sent.</p><p data-health-status role="status" aria-live="polite">'+e(notice)+'</p>'+cards,footer,{lesson:false,simpleGuide:true,setupHealth:true,healthChecks:checks,healthRows:rows});
}
async function setupHealthOpen(){
 if(busy||dirty||err||mediaSaving||publishingBusy){studioAlert('Finish saving your work before checking setup.');return;}
 const checks={mailAvailable:!!cfg.mailDesk,dexEnabled:!!cfg.dexWeekly?.enabled||!!cfg.background?.mode,buffer:null,mail:null,live:null};
 setupHealthDraw(checks,true);
 const ref=modal;
 const [buffer,mail]=await Promise.allSettled([request('dtrms_pub_settings',{}),cfg.mailDesk?request('dtrms_launch_status',{}):Promise.resolve(null)]);
 if(modal!==ref)return;
 if(buffer.status==='fulfilled'&&typeof buffer.value?.connected==='boolean')checks.buffer=buffer.value.connected;
 if(mail.status==='fulfilled'&&typeof mail.value?.signups==='boolean')checks.mail=mail.value;
 setupHealthDraw(checks,false,buffer.status==='rejected'||mail.status==='rejected'?'Some saved settings could not be checked. Recheck when connected.':'Saved settings checked.');
}
async function setupHealthBuffer(){
 const ref=modal;if(!ref?.setupHealth||ref.healthBusy||ref.healthChecks.buffer!==true)return;
 ref.healthBusy=true;const checked={...ref.healthChecks},status=root.querySelector('[data-health-status]');
 status.textContent='Reading Buffer workspaces and accounts. Nothing will be scheduled.';
 try{
  const {organizations}=await request('dtrms_pub_orgs',{});
  if(modal!==ref)return;
  if(!Array.isArray(organizations))throw Error('Buffer workspaces unavailable');
  const saved=M.savedBufferBusiness(state);
  if(saved&&!organizations.some(o=>o.id===saved.org))checked.live=M.checkSavedBusinessChannels(state,organizations,[]);
  else if(!saved&&organizations.length>1)checked.live={status:'choose',workspaces:organizations.length};
  else if(!organizations.length)checked.live={status:'success',usable:0};
  else{
   const {channels}=await request('dtrms_pub_channels',{org:saved?saved.org:organizations[0].id});
   if(modal!==ref)return;
   if(!Array.isArray(channels))throw Error('Buffer accounts unavailable');
   checked.live=saved?M.checkSavedBusinessChannels(state,organizations,channels):{status:'success',usable:channels.filter(ch=>['facebook','instagram','tiktok'].includes(ch.service)&&(pubDelivery(ch)==='automatic'||ch.hasActiveMemberDevice)).length};
  }
 }catch{checked.live={status:'error'};}
 finally{if(modal===ref)setupHealthDraw(checked,false,checked.live?.status==='error'?'Could not confirm the connection. Check it again when ready.':'Buffer account check complete. Nothing scheduled.');}
}
async function setupHealthAction(id){
 const ref=modal,row=ref?.healthRows?.find(r=>r.id===id);if(!ref?.setupHealth||!row||ref.healthBusy)return;
 const action=row.action;
 if(action==='buffer'){await setupHealthBuffer();return;}
 if(action==='refresh'){await setupHealthOpen();return;}
 if(['email-setup','email-preview','email-compose'].includes(action)){
  const step=action==='email-setup'?(canConfigure?'setup':'compose'):action==='email-preview'?'preview':'compose',href=launchMailLink(step);
  if(href)window.open(href,'_blank','noopener,noreferrer');return;
 }
 if(!await close())return;
 if(action==='profile'){launchBusinessDraft=null;launchBrandDraft=null;launchLookDraft=null;launchShow('business');}
 if(action==='brand'){go('settings');focusGuided('#ms-settings-form');}
 if(action==='website'){const profile=workspaceBusiness();launchBusinessDraft=profile;launchBrandDraft={id:profile.id,name:defaultBrand(),custom:profile.label,site:state.defaultPromotionUrl||'',source:state.sourceWebsite||''};launchLookDraft=null;launchShow('brand');}
 if(action==='social'){launchAccounts=null;launchShow(launchProgress().social?'social':'channels');}
 if(action==='dex'){go('weekly');calendarLoad();}
}
function launchTitle(step){return {business:'Choose your business',brand:'Your brand and website',appearance:'Choose your Studio appearance',channels:'How do you want to promote?',social:'Set up social publishing',email:'Set up email marketing',finish:'Your setup summary'}[step];}
function launchStatus(text){const target=root.querySelector('[data-launch-status]');if(target)target.textContent=text;}
function launchNav(next,back){
 return (next?btn(next[0],next[1],'primary'):'')+(back?btn('Back','launch-step:'+back,'quiet'):'')+btn('Finish later','launch-pause','text-link');
}
function launchShow(step=launchProgress().step,autoRead=true){
 if(!cfg.launchWizard)return;
 const p=launchProgress(),steps=['business','brand','appearance','channels',...(p.social||step==='social'?['social']:[]),...(p.email||step==='email'?['email']:[]),'finish'];
 const currentStep=Math.max(0,steps.indexOf(step));
 const header='<div class="ms-launch-progress"><span class="ms-eyebrow">STUDIO SETUP</span><ol aria-label="Setup progress">'+steps.map((s,i)=> '<li aria-label="'+e((i+1)+' '+launchTitle(s))+'" '+(s===step?'aria-current="step"':'')+' data-complete="'+(i<currentStep)+'">'+(i+1)+'<span> '+e(({business:'Business',brand:'Brand',appearance:'Look',channels:'Channels',social:'Social',email:'Email',finish:'Finish'})[s])+'</span></li>').join('')+'</ol></div>';
 const status='<p data-launch-status role="status" aria-live="polite" class="ms-launch-status"></p>';
 let body='',footer='';
 if(step==='business'){
  body='<p class="ms-business-intro">Choose your business. Studio prepares matching campaign choices, creative defaults and a starter look. Everything stays editable.</p>'+previousBusinessSetupsMarkup()+'<div class="ms-business-grid">'+M.businessPresets.map(businessTileMarkup).join('')+'</div><p class="ms-muted">Not listed? Choose Custom business. Existing campaigns and publishing connections stay unchanged.</p>';
  footer=btn('Finish later','launch-pause','text-link');
 }else if(step==='brand'){
  const profile=businessReview(),preset=M.businessPreset(profile.id);
  const draft=launchBrandDraft?.id===profile.id?launchBrandDraft:null;
  const known=preset.id==='dtr',mode=launchBrandMode(profile,draft),starting=businessBrandStartingValues(profile,mode);
  const suggestedName=draft?.name??starting.name,site=draft?.site??starting.site;
  const modeMarkup=state.businessProfile?'<label class="ms-field"><span>What are you setting up?</span><select name="businessSetupMode"><option value="new" '+(mode==='new'?'selected':'')+'>A separate business (new brand and look)</option><option value="keep" '+(mode==='keep'?'selected':'')+'>Update my current business (keep existing details)</option></select><small>Previous campaigns and saved business setups are kept.</small></label>':'';
  body=businessPresetReviewMarkup(preset)+'<p>Check what customers should see. You can edit these details any time.</p><form id="ms-launch-brand">'+modeMarkup+
   (profile.id==='custom'?field('Business type (your own description)','businessLabel',draft?.custom??starting.custom,'text','required maxlength="100" placeholder="e.g. Garden centre"'):'')+
   field('Brand name','brand',suggestedName,'text','required maxlength="120"')+
   field('Main website or shop link','site',site,'url','maxlength="300" placeholder="https://your-website.co.uk"')+
   (known?'<div class="ms-note"><strong>DTR website suggested</strong><p>Music releases, radio shows, merchandise, mentoring and education are the starting choices. Confirm the actual link for each promotion.</p></div>':'')+
   (websiteBrandMarkup()||(launchUrl(cfg.siteHome)?btn('Use this WordPress website','launch-use-site','quiet'):''))+
   '<p class="ms-muted">Used as the starting link for new posts and emails. Replace it with the product, booking or release page when needed.</p>'+
   '<details><summary>Import content from a different WordPress site?</summary>'+field('WordPress site for imports','source',draft?.source??starting.source,'url','maxlength="300" placeholder="https://your-wordpress-site.co.uk"')+'<small class="ms-muted">If left blank, Studio uses the main website as a suggestion.</small></details>'+status+'</form>';
  footer='<button class="ms-btn primary" type="submit" form="ms-launch-brand">Continue to appearance</button>'+launchNav(null,'business');
 }else if(step==='appearance'){
  const profile=businessReview(),preset=M.businessPreset(profile.id),fresh=!state.welcome&&!state.businessProfile;
  const draft=launchBrandDraft?.id===profile.id?launchBrandDraft:{id:profile.id,mode:'keep',name:defaultBrand(),custom:profile.label,site:state.defaultPromotionUrl||'',source:state.sourceWebsite||''};
  launchBrandDraft=draft;
  const separate=draft.mode==='new',hasLogo=separate?'':M.validLogoId(state.defaultLogoId),hasSplash=separate?'':M.validLogoId(state.splashArtworkId);
  const websiteLogo=!!cfg.websiteBrand?.logo&&websiteBrandMatches(draft.site),preferWebsite=websiteLogo&&!hasLogo;
  const opts=M.mediaCatalogue(state).some(row=>row.kind==='Logo')?logoSelect('defaultLogoId',hasLogo):'<input type="hidden" name="defaultLogoId" value="">';
  body='<p>Here is your suggested look. Keep existing artwork, use the starter design, or upload your own.</p><form id="ms-launch-appearance">'+
   '<div class="ms-business-preview-pair" style="--biz-accent:'+preset.accent+';--biz-tint:'+preset.background+';--biz-splash:'+preset.splash+'"><div class="ms-business-preview-card"><small>Brand mark</small><div class="ms-business-preview-logo" data-business-logo>'+businessSvg(preset)+'<img alt="Selected logo" hidden></div><strong>'+e(draft.name)+'</strong><span data-business-logo-label>Starter design</span></div><div class="ms-business-preview-card"><small>Opening screen</small><div class="ms-business-preview-splash" data-business-splash>'+businessSvg(preset)+'<img alt="Selected splash image" hidden><b>'+e(draft.name)+'</b><small>Opening your workspace…</small></div><span data-business-splash-label>Matching starter splash</span></div></div>'+
   '<div class="ms-launch-card ms-business-look"><h3>Suggested defaults</h3><div class="ms-business-settings-preview"><span><b>Writing</b><span data-business-default="writing">'+e(preset.tone)+'</span></span><span><b>Artwork</b><span data-business-default="artwork">'+e(preset.theme)+'</span></span><span><b>Platforms</b><span data-business-default="platforms">'+e(M.businessCreationDefaults(profile).platforms.map(v=>v.replace(' post','').replace(' video','')).join(' · '))+'</span></span></div>'+
   '<label class="ms-task"><input type="checkbox" name="applyPreset" '+(fresh||separate||!state.studioTheme?'checked':'')+'><span>Apply these colours and creation defaults</span></label><p class="ms-muted ms-business-look-status" data-business-look-status></p><div class="ms-business-palette-preview" aria-label="Selected colours"><span><i data-business-swatch="accent"></i>Brand</span><span><i data-business-swatch="background"></i>Background</span><span><i data-business-swatch="splash"></i>Opening screen</span></div>'+businessLookControls(preset,profile)+
   '<label class="ms-field"><span>Logo choice</span><select name="logoMode"><option value="keep" '+(hasLogo?'selected':'')+'>Keep or choose a saved logo</option>'+(websiteLogo?'<option value="website" '+(preferWebsite?'selected':'')+'>Use website logo</option>':'')+'<option value="starter" '+(!hasLogo&&!preferWebsite?'selected':'')+'>Create my starter logo</option><option value="none">No logo</option></select></label>'+
   '<details><summary>Choose an existing logo or upload my own</summary>'+opts+'<label class="ms-field"><span>Upload a new logo (optional)</span><input name="logo" type="file" accept="image/png,image/jpeg,image/webp"></label><small class="ms-muted">Starter marks are original illustrations, not official brand logos. Your upload takes priority.</small></details>'+
   '<label class="ms-field"><span>Opening splash screen</span><select name="splashMode"><option value="keep" '+(hasSplash?'selected':'')+'>Keep existing appearance</option><option value="starter" '+(!hasSplash&&!preferWebsite?'selected':'')+'>Create matching starter artwork</option><option value="logo" '+(!hasSplash&&preferWebsite?'selected':'')+'>Use the selected logo only</option></select></label>'+
   '<details><summary>Upload my own splash artwork</summary><label class="ms-field"><span>Custom splash image (optional)</span><input name="splashFile" type="file" accept="image/png,image/jpeg,image/webp"></label><small class="ms-muted">An upload overrides the starter splash. Studio stores a small private JPEG for fast opening.</small></details></div>'+
   status+'</form>';
  footer='<button class="ms-btn primary" type="submit" form="ms-launch-appearance">Save &amp; continue</button>'+launchNav(null,'brand');
 }else if(step==='channels'){
  body='<p>Pick one or both. You can also skip both and add them later.</p><form id="ms-launch-channels"><div class="ms-launch-picks"><label><input type="checkbox" name="social" '+(p.social?'checked':'')+'><span><strong>Social media</strong><small>Use Buffer or publish from your phone.</small></span></label><label><input type="checkbox" name="email" '+(p.email?'checked':'')+'><span><strong>Email marketing</strong><small>Collect signups and test a newsletter.</small></span></label></div></form>';
  footer='<button class="ms-btn primary" type="submit" form="ms-launch-channels">Continue</button>'+launchNav(null,'appearance');
 }else if(step==='social'){
  const rows=launchAccounts?.rows,orgs=launchAccounts?.orgs,org=launchAccounts?.org;
  body='<p>Buffer can schedule approved posts to your connected accounts. If you prefer, use your phone and skip Buffer.</p>'+
   (rows?'<div class="ms-launch-card"><strong>'+e(rows.length?rows.length+' supported account'+(rows.length===1?'':'s')+' found':'No supported accounts found')+'</strong>'+
    (rows.length?launchAccountChoices(rows,org):'<p>Connect a Facebook Page, Instagram account or TikTok account in Buffer, then check again.</p>')+'</div>':'')+
   (orgs?.length>1?'<form id="ms-launch-org"><label class="ms-field"><span>Buffer workspace</span><select name="org">'+orgs.map(o=>'<option value="'+e(o.id)+'" '+(org===o.id?'selected':'')+'>'+e(o.name)+'</option>').join('')+'</select></label>'+submit('Check this workspace')+'</form>':'')+
   (!rows?.length?btn('Check an existing Buffer connection','launch-buffer-check','primary'):'')+
   '<details '+(rows&&!rows.length?'open':'')+'><summary>New to Buffer? Connect in three steps</summary><ol class="ms-launch-steps"><li><strong>Create or sign in to Buffer</strong>'+launchLink('See Buffer plans','https://buffer.com/pricing')+'</li><li><strong>Connect your social accounts</strong>'+launchLink('Open Buffer to add channels','https://publish.buffer.com/')+' <small>Choose a Facebook Page or your professional Instagram account. '+launchLink('Buffer’s channel guide','https://support.buffer.com/en-us/articles/connecting-your-channels-to-buffer-HvWLgAJvL9','text-link')+'</small></li><li><strong>Create an API key</strong>'+launchLink('Open Buffer API settings','https://publish.buffer.com/settings/api')+'<small>Choose Personal Access → New Key. Give it account/channel read, post creation and asset upload permissions. Paste it below.</small></li></ol>'+
   '<form id="ms-launch-buffer">'+field('Buffer API key','key','','password','required autocomplete="new-password" maxlength="512"')+
   '<label class="ms-task"><input type="checkbox" name="free" value="yes" required> I’ve checked my Buffer plan and limits.</label>'+submit('Save key & check accounts')+'</form></details>'+status;
  const usable=rows?.some(ch=>pubDelivery(ch)==='automatic'||ch.hasActiveMemberDevice);
  body+='<details class="ms-launch-alternatives"><summary>Other social options</summary>'+(usable?btn('Use my phone instead','launch-social:phone','quiet'):'')+btn('Skip social setup','launch-social:','quiet')+'</details>';
  footer=launchNav(usable?['Use these Buffer accounts','launch-social:buffer']:['Use my phone instead','launch-social:phone'],'channels');
 }else if(step==='email'){
  const href=launchMailLink(canConfigure?'setup':'compose');
  body='<p>'+ (canConfigure?'Set up signups and review delivery limits in Email marketing. Then send a private preview to check it arrives in your own inbox.':'You can draft and test a newsletter. The site administrator manages signup placement and sending to subscribers.')+'</p>'+
   (launchMail?.emailBrand?'<div class="ms-note"><strong>Mailing list: '+e(launchMail.emailBrand)+'</strong><p>'+(launchMail.identityMatches===false?'This is a different business. Ask an administrator to configure the correct list before sending.':'This matches your business workspace.')+'</p></div>':'')+
   '<div class="ms-launch-card"><ul><li>Signup form: <strong>'+(launchMail?launchMail.signups?'Enabled':'Not enabled':'Not checked')+'</strong></li><li>Subscriber sends: <strong>'+(launchMail?launchMail.sending?'Limits configured':'Not enabled':'Not checked')+'</strong></li><li>Inbox delivery: <strong>Check with a private test</strong></li></ul></div>'+
   (href?launchLink(canConfigure?'Open newsletter setup':'Open email composer',href,'primary'):'')+
   '<p class="ms-muted">Opens in a new tab. Return here after saving, then check your settings.</p>'+btn('Recheck email settings','launch-mail-check','quiet')+status;
  footer=launchNav(['Continue to summary','launch-step:finish'],p.social?'social':'channels');
 }else{
  body=launchReadyMarkup(p);
  footer=launchNav(['Finish setup','launch-finish'],p.email?'email':p.social?'social':'channels');
 }
 show(launchTitle(step),header+body,footer,{lesson:false,simpleGuide:true,launchStep:step});
 if(step==='email'&&autoRead&&!launchMail)queueMicrotask(launchCheckMail);
 if(step==='appearance'){const form=root.querySelector('#ms-launch-appearance'),draft=launchLookDraft;if(draft?.id===businessReview().id){form.elements.applyPreset.checked=draft.apply;for(const [key,value] of Object.entries(draft.values)){const field=form.elements[key];if(field&&(!field.options||[...field.options].some(o=>o.value===value)))field.value=value;}for(const field of form.querySelectorAll('[name=businessPlatform]'))field.checked=draft.platforms.includes(field.value);}updateBusinessLook(form);updateBusinessPreview(form);}

}
async function launchNavigate(step){
 if(!modal?.launchStep||!['business','brand','appearance','channels','social','email','finish'].includes(step)||publishingBusy||mediaSaving||busy||dirty||err)return;
 const retain=modal.launchStep==='appearance'&&step==='brand';
 if(retain){
  const form=root.querySelector('#ms-launch-appearance');
  if((form.elements.logo?.files.length||form.elements.splashFile?.files.length)&&!await studioConfirm('Go back to the brand details? Your colour and creative choices will be kept, but please select your uploaded image again after returning.'))return;
  updateBusinessLook(form,'navigate');
 }
 if(!await close(retain))return;
 if(['business','brand','appearance','channels','social'].includes(step))launchShow(step);
 else{launchShow(step);await launchSaveStep(step);}
}
async function launchSaveStep(step,changes={}){
 if(busy||dirty||err||!modal?.launchStep||publishingBusy)return;
 state.launchSetup={...launchProgress(),...changes,step,paused:false};
 await confirmedChange(()=>launchShow(step));
}
async function updateBusinessPreview(form){
 if(!form?.isConnected)return;
 const logoLabel=form.querySelector('[data-business-logo-label]'),splashLabel=form.querySelector('[data-business-splash-label]'),host=form.querySelector('[data-business-logo]'),img=host?.querySelector('img'),art=host?.querySelector('svg');
 const file=form.elements.logo?.files[0],mode=form.elements.logoMode.value,splashFile=form.elements.splashFile?.files[0],splashMode=form.elements.splashMode.value,id=form.elements.defaultLogoId?.value||M.validLogoId(state.defaultLogoId);
 logoLabel.textContent=file?'Selected upload':mode==='keep'?'Saved logo':mode==='website'?'Website logo':mode==='none'?'No logo':'Starter design';
 splashLabel.textContent=splashFile?'Selected upload':splashMode==='keep'?'Current splash retained':splashMode==='logo'?'Selected logo only':'Matching starter splash';
 if(!img||!art)return;
 img.hidden=true;art.hidden=mode==='none'&&!file;art.style.display=art.hidden?'none':'';
 const token=Symbol();form._businessPreview=token;
 try{
  const data=file?{data:await window.DTRMSArt.readFile(file)}:mode==='keep'&&M.validLogoId(id)?await loadMedia(id):mode==='website'&&websiteBrandMatches(launchBrandDraft?.site)?await websiteBrandLogo():null;
  if(form.isConnected&&form._businessPreview===token&&data?.data){img.src=data.data;img.hidden=false;art.style.display='none';}
  const splash=form.querySelector('[data-business-splash]'),splashImg=splash.querySelector('img'),current=M.validLogoId(state.splashArtworkId);
  if(!form.isConnected||form._businessPreview!==token)return;
  splash.classList.remove('ms-business-splash-real','ms-business-splash-logo');splashImg.hidden=true;
  const result=splashFile?{data:await window.DTRMSArt.readFile(splashFile)}:splashMode==='keep'&&current?await loadMedia(current):splashMode==='logo'?data:null;
  if(form.isConnected&&form._businessPreview===token&&result?.data){splashImg.src=result.data;splashImg.hidden=false;splash.classList.add(splashMode==='logo'&&!splashFile?'ms-business-splash-logo':'ms-business-splash-real');}
 }catch{if(form.isConnected&&form._businessPreview===token)logoLabel.textContent='Preview unavailable; you may select a different logo.';}
}
async function businessSplashUpload(file){
 const image=await readBrandImage(file),canvas=document.createElement('canvas');let edge=640,data='';
 try{
  while(edge>=200){
   const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#162333';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   data=canvas.toDataURL('image/jpeg',.79);if(data.startsWith('data:image/jpeg;base64,')&&data.length<=80000)return data;edge=Math.floor(edge*.75);
  }
  throw Error('Choose a smaller splash image.');
 }finally{canvas.width=canvas.height=1;}
}
async function launchBrandNext(f,d){
 if(modal?.launchStep!=='brand'||busy||dirty||err||mediaSaving)return;
 const profile=businessReview(),name=String(d.brand||'').trim(),site=launchUrl(d.site),source=launchUrl(d.source),custom=String(d.businessLabel||'').trim();
 if(!name||profile.id==='custom'&&!custom||String(d.site||'').trim()&&!site||String(d.source||'').trim()&&!source){launchStatus('Enter your business and brand name, and check website links. Use http or https with no login details.');return;}
 const mode=d.businessSetupMode==='new'?'new':'keep';if(launchBrandDraft?.mode&&launchBrandDraft.mode!==mode)launchLookDraft=null;launchBrandDraft={id:profile.id,mode,name,site,source,custom};launchShow('appearance');
}
async function launchBrandSave(f,d){
 if(modal?.launchStep!=='appearance'||busy||dirty||err||mediaSaving||!launchBrandDraft)return;
 const profile=businessReview(),preset=M.businessPreset(profile.id),look=businessLookValues(f,preset),{name,site,source,custom}=launchBrandDraft;
 const savedSetups=M.rememberBusinessSetup(state);if(!savedSetups){launchStatus('Your saved setup limit has been reached. Your existing choices have not changed.');return;}
 const logos=M.mediaCatalogue(state).filter(r=>r.kind==='Logo'),ref=modal,file=f.elements.logo?.files[0],splashFile=f.elements.splashFile?.files[0];
 let logo=d.logoMode==='none'?'':logos.some(r=>r.id===d.defaultLogoId)?d.defaultLogoId:M.validLogoId(state.defaultLogoId),splash=M.validLogoId(state.splashArtworkId);
 mediaSaving=true;lockMediaForm(f,true);
 try{
  if(file){launchStatus('Saving your own logo privately…');logo=await storeMedia(await window.DTRMSArt.readFile(file));}
  else if(d.logoMode==='website'&&cfg.websiteBrand?.logo&&websiteBrandMatches(site)){launchStatus('Saving the website logo privately…');logo=await storeMedia((await websiteBrandLogo()).data);}
  else if(d.logoMode==='starter'){launchStatus('Creating your starter logo…');logo=await storeMedia(await businessStarterArtwork(look.art,name,false));}
  if(modal!==ref)return;
  if(splashFile){launchStatus('Saving your splash artwork privately…');splash=await storeMedia(await businessSplashUpload(splashFile));}
  else if(d.splashMode==='starter'){launchStatus('Creating your matching splash artwork…');splash=await storeMedia(await businessStarterArtwork(look.art,name,true));}
  else if(d.splashMode==='logo')splash='';
  if(modal!==ref)return;
 }catch(ex){if(modal===ref)launchStatus(ex.message+' Your previous workspace remains unchanged. Choose Keep existing branding and try again.');return;}
 finally{mediaSaving=false;if(f.isConnected)lockMediaForm(f,false);}
 if(modal!==ref)return;
 const first=!state.businessProfile&&!state.welcome,separate=launchBrandDraft.mode==='new',previous=launchProgress(),oldScope=M.bufferBusinessKey(state);
 if(!state.businessProfile){const seeded=M.seedLegacyBusinessChoices(state);if(seeded)state.businessChoiceLibraries=seeded;}state.businessSetups=savedSetups;state.campaigns=M.snapshotLegacyCampaigns(state);campaignPicker='';campaignFilter='all';launchAccounts=null;launchMail=null;state.businessProfile=M.businessProfile({id:profile.id,label:custom});state.brand=name;state.defaultLogoId=logo;state.splashArtworkId=splash;state.defaultPromotionUrl=site;state.sourceWebsite=source;
 if(d.applyPreset){state.studioTheme=look.theme;state.creationDefaults=look.creative;state.splashBackground=look.splash;}
 else if(d.splashMode==='starter'&&!splashFile)state.splashBackground=look.splash;
 launchBusinessDraft=null;launchBrandDraft=null;launchLookDraft=null;
 const sameScope=M.bufferBusinessKey(state)===oldScope;await launchSaveStep('channels',first||separate?{social:true,email:true,done:false,socialMode:''}:{social:previous.social,email:previous.email,done:false,socialMode:sameScope?previous.socialMode:M.savedBusinessPublishing(state)?.mode||''});
}
async function launchBufferCheck(f=null,d={},organization=''){
 if(modal?.launchStep!=='social'||publishingBusy)return;
 const ref=modal;publishingBusy=true;if(f)lockMediaForm(f,true);launchStatus('Checking Buffer. Nothing will be scheduled…');
 try{
  let orgs=launchAccounts?.orgs||[];
  if(!organization){
   const result=await request('dtrms_pub_settings',f?{key:d.key,free:d.free,verify:'yes'}:{});
   if(modal!==ref)return;if(f)f.elements.key.value='';
   if(!result.connected){launchStatus('No saved key yet. Open “New to Buffer?” for the three steps.');return;}
   orgs=result.organizations||((await request('dtrms_pub_orgs',{})).organizations||[]);
   if(modal!==ref)return;
   organization=orgs.length===1?orgs[0].id:launchAccounts?.org||'';
  }
  const channels=organization?(await request('dtrms_pub_channels',{org:organization})).channels||[]:null;
  if(modal!==ref)return;
  launchAccounts={orgs,org:organization,rows:channels?.filter(c=>['facebook','instagram','tiktok'].includes(c.service))||null};
  launchShow('social');
  if(orgs.length===0)launchStatus('No Buffer workspace found. Open Buffer and connect a social account first.');
  else if(!organization)launchStatus('Choose the Buffer workspace that contains your social accounts.');
 }catch(ex){if(modal===ref)launchStatus(ex.message);}
 finally{publishingBusy=false;if(f?.isConnected)lockMediaForm(f,false);}
}
async function launchCheckMail(){
 if(modal?.launchStep!=='email'||launchCheckMail.busy)return;
 const ref=modal;launchCheckMail.busy=true;launchStatus('Checking newsletter settings…');
 try{const data=await request('dtrms_launch_status',{});if(modal!==ref)return;launchMail=data;launchShow('email',false);launchStatus('Saved settings checked. No email was sent.');}
 catch(ex){if(modal===ref)launchStatus(ex.message);}finally{launchCheckMail.busy=false;}
}
async function launchLeave(finish){
 const step=modal?.launchStep;
 if(!step||busy||dirty||err||mediaSaving||publishingBusy||!await close())return;
 const p=launchProgress();
 state.launchSetup={...p,step:!finish&&['brand','appearance'].includes(step)&&launchBusinessDraft?'business':step,done:finish||p.done,paused:!finish};launchBusinessDraft=null;launchBrandDraft=null;launchLookDraft=null;state.welcome=true;
 await confirmedChange(()=>{
  if(!finish)return;
  const options=(p.social||!p.email?btn('Get first ideas from Dex','dex-starter','primary')+btn('Create a campaign','new','quiet'):'')+
   (p.email&&cfg.mailDesk?launchLink('Write your first email',launchMailLink('compose'),p.social?'quiet':'primary'):'')+btn('Check my setup','setup-health','quiet')+btn('Explore Studio','close','quiet');
  show('You’re ready to create a draft','<p>Review every draft before publishing. You can return to guided setup from More or Help &amp; settings.</p>',options,{lesson:false,simpleGuide:true});
 });
}

function onboarding(){return state.onboarding&&typeof state.onboarding==='object'?state.onboarding:{stage:'new',index:0};}
function guidedSetupActive(){return canConfigure&&onboarding().stage==='connections';}
function startOnboarding(){close(true);state.onboarding={stage:'connections',index:0};save();go('setup');setupLoad();}
function onboardingNext(){const o=onboarding();if(!guidedSetupActive())return;state.onboarding={stage:'connections',index:Math.min(setupProviders.length,(Number(o.index)||0)+1)};save();render();}
function onboardingFinish(){close(true);state.onboarding={stage:'complete',index:setupProviders.length};state.welcome=true;save();go('home');show('Your workspace is ready','<p>Now choose how to begin. The practice campaign teaches you how to use the studio without contacting real creators or using AI credits. You can configure or change AI services at any time in Help & settings.</p>',btn('Try the practice campaign','training-start','primary')+btn('Start my first campaign','new')+btn('Explore first','close'));}
function onboardingPanel(){if(!guidedSetupActive())return '';const i=Number(onboarding().index)||0,p=setupProviders[i];return panel('First-time guided AI setup',`<p class="ms-eyebrow">STEP ${Math.min(i+1,setupProviders.length+1)} OF ${setupProviders.length+1}</p><div class="ms-progress" aria-label="Setup progress"><i style="width:${i/(setupProviders.length+1)*100}%"></i></div>${p?`<h3>${e(p.title)}</h3><p>${e(p.desc)}. This is optional. ${cfg.providers?.[p.id]?.configured?'A configuration already exists. You may review it or continue.':'Set it up if you have an account and want to use this feature.'}</p>${btn('Configure this connection','setup-provider:'+p.id,'primary')}${btn('Next connection / skip','onboarding-next')}`: `<h3>Choose your writing assistant</h3><p>The Studio automatically tries enabled writing services in its recommended order. Otherwise the built-in local assistant is available.</p>${btn('Review AI settings','nav:settings','primary')}${btn('Finish guided setup','onboarding-finish')}`}${p?btn('Skip remaining setup','onboarding-finish'):''}`,'ms-guide');}

function setupPage(){if(!canConfigure)return panel('AI configuration','<p>Your website administrator manages the shared AI services. You can use the free tools and any enabled services without entering credentials.</p>'+btn('Return to settings','nav:settings','primary'));return onboardingPanel()+panel('AI configuration wizard',`<p>Optional connections for the whole website. You can leave all services disabled and still use the local marketing guide, practice campaign and templates. Configure only the services you want. Existing wp-config.php values take priority.</p>${btn('Check or refresh configuration','setup-load','primary')}${setupData?'<p class="ms-note">'+(setupData.crypto&&setupData.https?'Encrypted credential storage available over HTTPS.':'HTTPS and OpenSSL AES-GCM are required to save keys. Use wp-config.php if unavailable.')+'</p>':''}<p id="ms-setup-status" role="status"></p><div class="ms-grid">${setupProviders.map(p=>{const r=setupData?.configuration?.[p.id],v=cfg.providers?.[p.id];return tile(p.title,(v?.ready?'Configured · '+p.desc:v?.configured?(v.reason==='local_cap'?'Studio limit reached':v.cooldown?'Provider temporarily limited':'Not ready')+' · '+p.desc:r?.hasKey?'Key present · review settings':p.desc),'⚙','setup-provider:'+p.id,p.colour);}).join('')}</div>`,'ms-guide')+panel('Finish setup',`<p>After saving, test a writing connection with a single sample request, then the Studio automatically chooses among the enabled writing services. Test search and artwork through their own campaign features. A successful connection does not verify billing or remaining provider allowance.</p>${btn('Review AI settings','nav:settings','primary')}${btn('Open help centre','nav:help')}`);}
async function setupLoad(provider){if(!canConfigure||setupBusy)return;setupBusy=true;const s=root.querySelector('#ms-setup-status');if(s)s.textContent='Checking saved configuration…';try{const r=await request('dtrms_config_read',{});if(view!=='setup')return;setupData=r;render();if(provider)setupForm(provider);}catch(ex){if(s?.isConnected)s.textContent=ex.message;}finally{setupBusy=false;}}
function setupModelOptions(id,r,l){
 const recommended=r.defaultModel||({gemini:'gemini-3.8-flash',groq:'openai/gpt-oss-20b',cloudflare:'@cf/meta/llama-3.1-8b-instruct'}[id]||'');
 if(l.model)return `<p class="ms-note">Model managed in wp-config.php: ${e(r.model)}. No model entry required here.</p>`;
 const override=r.modelOverride===undefined?(r.model&&r.model!==recommended?r.model:''):r.modelOverride;
 const usingDefault=!override||override===recommended;
 return `<div class="ms-note"><strong>${usingDefault?'Recommended model selected automatically':'Existing custom model: '+e(override)}</strong><p>${usingDefault?'No model ID needs to be entered.':'You can keep your existing selection or switch to the recommended model.'} Recommended: ${e(recommended)}.</p>${usingDefault?'':btn('Use recommended model','setup-default-model','primary')}</div><details id="ms-model-advanced"><summary>Advanced model options (optional)</summary>${choiceField('Model ID','model',override||'','maxlength="120"','text',false,[...new Set([recommended,...(id==='gemini'?['gemini-3.5-flash-lite',...geminiModels]:[])])])}<p class="ms-muted">Leave the model answer blank to use the maintained Studio default. Check provider eligibility and test the connection before use.</p>${btn('Use recommended default','setup-default-model')}${id==='gemini'?'<p class="ms-muted">Save your key first to retrieve the model catalogue. Listing a model does not prove generation access or free usage.</p>'+btn('Find Gemini models using saved key','setup-models'):''}</details>`;
}
function resetSetupModel(){const f=root.querySelector('#ms-setup-form');if(!f?.elements.model)return;assignAnswer(f.elements.model,'');f.dataset.edited='1';const s=f.querySelector('#ms-setup-form-status');if(s)s.textContent='Recommended default selected. Save provider settings to apply it.';const advanced=f.querySelector('#ms-model-advanced');if(advanced)advanced.open=false;}
async function useProviderAllowance(){
 const f=root.querySelector('#ms-setup-form'),ref=modal,s=f?.querySelector('#ms-setup-form-status'),limit=f?.elements.limit;
 if(!canConfigure||!limit||limit.disabled||!ref?.setupProvider?.endsWith('_image'))return;
 if(!await studioConfirm('Use the provider’s own allowance instead of the Studio image cap? Only continue if your account has billing disabled or a verified hard spending limit. A paid plan may charge for extra requests.'))return;
 if(modal!==ref||!f.isConnected)return;
 limit.value='0';f.dataset.edited='1';s.textContent='Provider allowance selected. Save provider settings to apply it.';
}
function setupForm(id){const p=setupProviders.find(x=>x.id===id),r=setupData?.configuration?.[id];if(!p||!r)return;const l=r.locked||{},max=id==='tavily'?100:id.endsWith('_image')?200:20,min=id==='tavily'?1:0,locked=k=>l[k]?' disabled aria-disabled="true"':'',hint=k=>l[k]?' (managed in wp-config.php)':'',available=setupData.crypto&&setupData.https;show('Configure '+p.title,`<p>${e(p.desc)}.</p><ol class="ms-tutor-outline"><li>Open the provider dashboard using the link below and sign in or create an account.</li><li>Check the plan and billing settings. Create a dedicated API key with only the necessary permissions.</li><li>Copy the key once and paste it into the password field below. Never paste it into campaign notes or share it in chat.</li>${p.account?'<li>Copy the account ID from the Cloudflare dashboard. Use a scoped token with Workers AI permissions.</li>':''}${p.model?'<li>The Studio selects a recommended writing model. Only change it in Advanced model options if necessary.</li>':''}<li>Set a conservative Studio usage limit, confirm you reviewed billing, and save. A live writing test is optional.</li></ol><p><a href="${e(p.url)}" target="_blank" rel="noopener noreferrer">Open provider dashboard ↗</a></p>${id.startsWith('cloudflare')?'<p>Cloudflare text and artwork share credentials. Changing or removing this token affects both connections. Enable their free-plan confirmations separately.</p>':''}<form id="ms-setup-form"><p class="ms-note">${r.keyUnreadable?'Stored key cannot be decrypted. Replace it; WordPress salt changes require re-entering credentials.':r.hasKey?'A key is already stored or configured. Leave blank to keep it.':'No key configured.'}</p>${field('API key or token'+hint('key'),'key','','password','autocomplete="new-password" maxlength="512"'+locked('key'))}${!l.key&&r.hasKey?'<label class="ms-task"><input name="remove" type="checkbox" value="yes"> Remove the stored key</label>':''}${p.account?field('Cloudflare account ID'+hint('account'),'account',r.account,'text','maxlength="32"'+locked('account')):''}${p.model?setupModelOptions(id,r,l):p.example?'<p class="ms-muted">'+e(p.example)+'</p>':''}${id==='gemini'&&r.hasKey&&r.free?btn('Check saved Gemini key and models','setup-test:gemini'):''}${field('Maximum Studio attempts per '+(id==='tavily'?'month':'day')+hint('limit'),'limit',r.limit,'number','min="'+min+'" max="'+max+'" required'+locked('limit'))}${id.endsWith('_image')&&!l.limit?btn('Use provider allowance','setup-provider-allowance','quiet'):''}<label class="ms-task"><input name="free" type="checkbox" value="yes" ${r.free?'checked':''}${locked('free')}> I have checked this provider's plan and billing settings and approve optional use${e(hint('free'))}</label><p class="ms-muted">${id==='tavily'?'':'Enter 0 to use the provider’s own limits instead of a Studio cap. Only choose this on an account with billing disabled or a verified hard spending limit. '}Local caps cannot guarantee zero charges or include use by other plugins. Keys are never displayed or included in workspace exports.</p><p id="ms-setup-form-status" role="status"></p>${available?submit('Save provider settings'):'<p>Credential saving is unavailable. Configure this service using wp-config.php.</p>'}</form>`,btn('Back to services','close'),{setupProvider:id});}
async function setupSave(f,d){if(setupBusy||!modal?.setupProvider)return;const id=modal.setupProvider,ref=modal,s=f.querySelector('#ms-setup-form-status'),b=f.querySelector('button[type="submit"]');if(d.remove==='yes'&&!await studioConfirm('Remove the stored key and disable dependent connections?'))return;setupBusy=true;b.disabled=true;s.textContent='Saving provider configuration…';try{const r=await request('dtrms_config_save',{...d,provider:id});if(modal!==ref)return;setupData=r;close(true);render();const ready=!!cfg.providers?.[id]?.ready;show('Provider settings saved',`<p>${e(setupProviders.find(p=>p.id===id)?.title)}: ${ready?'Configured and within the local limit.':'Not ready — check the key, model, confirmation and limit.'}</p><p>Credentials are not shown. No external test was run automatically.</p>`,(ready&&['gemini','groq','cloudflare'].includes(id)?btn(id==='gemini'?'Check Gemini key and models':'Test writing connection','setup-test:'+id,'primary'):'')+btn('Continue setup','close'),{setupProvider:id});}catch(ex){if(modal===ref){s.textContent=ex.message;b.disabled=false;}}finally{setupBusy=false;}}
async function setupModels(){if(setupBusy)return;const f=root.querySelector('#ms-setup-form'),s=f?.querySelector('#ms-setup-form-status'),ref=modal;if(!f||!s)return;if(f.elements.key?.value){s.textContent='Save the new key first, then reopen Gemini settings.';return;}if(!await studioConfirm('Retrieve the Gemini model catalogue using your saved key? No generation prompt is sent.'))return;setupBusy=true;s.textContent='Checking the model catalogue…';try{const r=await request('dtrms_config_models',{approved:'yes'});if(modal!==ref)return;geminiModels=Array.isArray(r.models)?r.models:[];const picker=f.querySelector('[data-choice-key="model"] [data-choice-picker]');if(picker)for(const v of geminiModels){if([...picker.options].some(o=>o.value===v))continue;const opt=document.createElement('option');opt.value=v;opt.textContent=v;picker.insertBefore(opt,picker.lastElementChild);}s.textContent=geminiModels.length+' Flash text models listed. Select a model, save, then test generation.'+(r.partial?' The catalogue has more pages.':'');}catch(ex){if(modal===ref)s.textContent=ex.message;}finally{setupBusy=false;}}
async function setupTest(id,generation=false){
 if(setupBusy||!['gemini','groq','cloudflare'].includes(id))return;
 const catalogue=id==='gemini'&&!generation;
 if(!await studioConfirm(catalogue?'Check your saved Gemini key and available models? No generation prompt is sent.':'Send one short sample prompt to '+providerLabels[id]+'? This uses one provider attempt and may incur charges. No campaign data is sent.'))return;
 show(catalogue?'Checking Gemini connection':'Testing writing connection','<p role="status">'+(catalogue?'Checking the key and model catalogue. No generation request is sent.':'Sending a short sample prompt with a '+(id==='gemini'?25:8)+'-second network timeout.')+'</p>',btn('Close','close'));
 const ref=modal;setupBusy=true;
 try{
  const r=await request('dtrms_config_test',{provider:id,approved:'yes',generation:generation?'yes':'no'});
  if(modal!==ref)return;
  if(r.mode==='catalogue'){
   geminiModels=Array.isArray(r.models)?r.models:[];
   const info=r.listed?'<p>Your selected model is listed: <strong>'+e(r.model)+'</strong>.</p><p>Key and catalogue access are verified, but generation and free quota are not yet verified. You can run a separate short writing test.</p>':'<p>Selected model: '+e(r.model)+'. '+(r.suggested?'A listed alternative is '+e(r.suggested)+'. Open advanced model options to choose and save it.':'Check the available models in advanced options.')+'</p>';
   show('Gemini key verified',`<p>${e(r.message)}</p>${info}`,(r.listed?btn('Test writing generation','setup-generation:'+id,'primary'):'')+btn('Review Gemini settings','setup-provider:'+id)+btn('Continue setup','close'),{setupProvider:id});
  }else show('Writing connection succeeded',`<p>${e(r.message)}</p>`,btn('Continue setup','close','primary'));
 }catch(ex){
  if(modal===ref)show('Writing connection not verified',`<p role="alert">${e(ex.message)}</p><p>No automatic retry or backup was used. ${catalogue?'This was a catalogue-only check.':'A writing request may have reached the provider.'} If a WordPress HTTP 502 or 504 persists, check the hosting PHP/gateway logs and outbound HTTPS access.</p>`,btn('Continue setup','close','primary')+btn('Review settings','setup-provider:'+id));
 }finally{setupBusy=false;}
}
function learnedPreferencesMarkup(){
 const p=M.preferenceEvidence(M.identityCampaignsForBusiness(state));
 if(!p.platforms.length&&!p.tone&&!p.theme)return '<p class="ms-muted">After approving content in at least two recent campaigns, Studio can suggest frequently used creative preferences here.</p>';
 return '<div class="ms-context-guide"><strong>Suggested from your approved content</strong><p>'+p.sample+' recent campaigns · Preferences are usage patterns, not proof of better engagement.</p>'+(p.platforms.length?'<p>Platforms: '+e(p.platforms.join(', '))+'</p>':'')+(p.tone?'<p>Writing style: '+e(p.tone)+'</p>':'')+(p.theme?'<p>Artwork: '+e(p.theme)+'</p>':'')+btn('Use suggested defaults','learned-preferences','quiet')+'</div>';
}
function reviewLearnedPreferences(){
 const p=M.preferenceEvidence(M.identityCampaignsForBusiness(state));if(!p.platforms.length&&!p.tone&&!p.theme)return;
 const f=root.querySelector('#ms-creation-preferences');if(!f)return;
 if(p.platforms.length)for(const el of f.querySelectorAll('[name="platform"]'))el.checked=p.platforms.includes(el.value);
 if(p.tone)f.elements.tone.value=p.tone;if(p.theme)f.elements.theme.value=p.theme;
 f.dataset.edited='1';f.querySelector('[data-learned-status]').textContent='Suggestions selected. Review and choose Save creation defaults to keep them.';
}
function earlierSavedChoices(){
 if(!state.businessProfile)return '';
 const legacy=M.normalBusinessChoices(state.choiceLibrary),scope=M.businessChoiceScope(state),existing=M.savedChoiceLibrary(state,scope),rows=Object.entries(legacy).flatMap(([key,values])=>values.filter(v=>!existing[key]?.some(x=>x.toLowerCase()===v.toLowerCase())).map(value=>({key,value})));
 if(!rows.length)return '';
 const labels={type:'Promotion type',genre:'Topic',audience:'Audience',goal:'Goal',platform:'Platform',deliverables:'Deliverables',action:'Action',cta:'Call to action',brief:'Artwork brief',learning:'Learning',source:'Source',label:'Label',promotionLabel:'Promotion label',sceneBrief:'Video scene'};
 return '<details class="ms-panel ms-campaign-tools" data-tool-group="earlier-dropdowns"><summary><strong>Earlier saved dropdown answers</strong></summary><p>Older Studio versions stored these choices together. Select only the answers that fit '+e(defaultBrand())+'. The originals stay saved.</p><form id="ms-earlier-choices">'+rows.map((row,i)=>'<label class="ms-task"><input type="checkbox" name="copyChoice" value="'+i+'"><span><strong>'+e(labels[row.key]||row.key)+'</strong><small>'+e(row.value)+'</small></span></label>').join('')+submit('Copy selected answers')+'</form><p class="ms-muted">Other businesses’ newer answers reappear when you switch back to that business.</p></details>';
}
async function copyEarlierChoices(f){
 const scope=M.businessChoiceScope(state),legacy=M.normalBusinessChoices(state.choiceLibrary),existing=M.savedChoiceLibrary(state,scope),rows=Object.entries(legacy).flatMap(([key,values])=>values.filter(v=>!existing[key]?.some(x=>x.toLowerCase()===v.toLowerCase())).map(value=>({key,value}))),selected=new FormData(f).getAll('copyChoice').map(v=>rows[Number(v)]).filter(Boolean);
 if(!scope||!selected.length){studioAlert('Select at least one saved answer to copy.');return;}
 let count=0;for(const row of selected)if(storeBusinessChoice(scope,row.key,row.value))count++;
 if(!count){studioAlert('No answers could be copied. A dropdown may already have 20 saved answers.');return;}
 await confirmedChange(()=>studioAlert(count+' earlier answer'+(count===1?'':'s')+' copied into this business. The originals are unchanged.'));
}
function creationPreferencesForm(){
 const p=savedCreationDefaults(null);
 return `<form id="ms-creation-preferences"><p>Defaults for new promotions. Existing saved content is not changed.</p>${learnedPreferencesMarkup()}<p data-learned-status role="status"></p><div class="ms-flow-platforms">${M.batchPlatforms.map(k=>`<label class="ms-task"><input type="checkbox" name="platform" value="${e(k)}" ${p.platforms.includes(k)?'checked':''}><span>${e(k)}</span></label>`).join('')}</div>${select('Writing style','tone',studioToneOptions(workspaceBusiness(),p.tone),p.tone)}${select('Artwork theme','theme',M.creativeThemes,p.theme)}${select('Video style','videoStyle',M.businessVideoOptions(workspaceBusiness(),window.DTRMSMusic?.styles||['Liquid Chrome'],p.videoStyle),p.videoStyle)}${submit('Save creation defaults')}</form>`;
}
function settingsAIUsage(){return cfg.providers?Object.entries(cfg.providers).map(([p,v])=>`<div class="ms-settings-usage"><strong>${e(providerLabels[p]||p)}</strong><small>${v.configured?e((v.cooldown?'Cooling down · ':'')+v.used+(v.limit===0?' · Provider-managed limit':' / '+v.limit)+' attempts this '+v.period):'Not enabled'}</small></div>`).join(''):'<p>Usage not checked.</p>';}
async function refreshAIAvailability(){
 const b=root.querySelector('[data-action="ai-availability-check"]'),s=root.querySelector('#ms-ai-availability-status');if(!b||!s||b.disabled)return;b.disabled=true;s.textContent='Checking enabled services…';
 try{const data=await request('dtrms_provider_status',{});if(!data?.providers)throw Error('No service status returned. Try again.');if(!s.isConnected)return;s.textContent=writing().length?'AI writing available: '+writing().map(p=>providerLabels[p]).join(', ')+'.':'Free guidance available. No writing service is ready at the moment.';const usage=root.querySelector('#ms-ai-usage-list');if(usage)usage.innerHTML=settingsAIUsage();}catch(ex){if(s.isConnected)s.textContent=ex.message;}finally{if(b.isConnected)b.disabled=false;}
}
function showPublicHeaderMark(){
 const frame=root.querySelector('[data-app-icon]');if(!frame)return;
 const url=safeUrl(cfg.publicAppMark||'');frame.hidden=true;
 frame.onload=()=>{if(frame.getAttribute('src')===url)frame.hidden=false;};
 frame.onerror=()=>{frame.hidden=true;};
 if(url)frame.src=url;else frame.removeAttribute('src');
}
const iconImages=new WeakMap();
async function readBrandImage(file){
 if(file.size>5500000)throw Error('Choose an image under 5.5 MB.');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer()),prefix=String.fromCharCode(...bytes);
 const type=prefix.startsWith('\x89PNG\r\n\x1a\n')?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':prefix.startsWith('RIFF')&&prefix.slice(8)==='WEBP'?'image/webp':'';
 if(!type)throw Error('Choose a PNG, JPEG or WebP image.');
 const art=window.DTRMSArt;return art.imageFromData(await art.readFile(new Blob([file],{type})));
}
function preparePublicIcon(file){
 if(!iconImages.has(file))iconImages.set(file,(async()=>{
  const img=await readBrandImage(file),canvas=document.createElement('canvas');
  try{
   canvas.width=canvas.height=512;
   const w=img.naturalWidth,h=img.naturalHeight,ratio=360/Math.max(w,h);
   canvas.getContext('2d').drawImage(img,(512-w*ratio)/2,(512-h*ratio)/2,w*ratio,h*ratio);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('This image could not be prepared. Try a different one.');
   return {blob,preview:canvas.toDataURL('image/png')};
  }finally{canvas.width=canvas.height=1;}
 })());
 return iconImages.get(file);
}
function installedIconSettings(){
 const icon=cfg.installIcon;if(!canConfigure||!icon)return '';
 return panel('Android app icon & launch screen',`<p>Set the icon Android uses and the colour behind it. The saved icon also appears beside the Studio name.</p><form id="ms-install-icon"><div class="ms-install-preview" data-install-preview style="background:${e(studioColour(icon.colour,'#0b4430'))}" aria-label="Android launch preview"><img src="${e(icon.preview)}" alt="Android app icon"></div><label class="ms-field"><span>Home-screen icon</span><select name="mode"><option value="built-in" ${icon.mode==='built-in'?'selected':''}>Built-in Studio icon</option><option value="upload" ${icon.mode==='upload'?'selected':''}>Upload a Studio icon</option>${icon.siteAvailable?'<option value="site" '+(icon.mode==='site'?'selected':'')+'>Use the WordPress Site Icon</option>':''}</select></label><div data-install-upload ${icon.mode==='upload'?'':'hidden'}><label class="ms-field"><span>${icon.hasUpload?'Replace icon image':'Choose icon image'}</span><input type="file" name="artwork" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"></label></div>${field('Android launch background','colour',studioColour(icon.colour,'#0b4430'),'color')}<p data-icon-status role="status" tabindex="-1"></p>${submit('Save Android branding')}<p class="ms-muted">Use a public brand image. The icon and launch colour apply to everyone who installs Studio from this site.</p></form>`);
}
async function previewInstallIcon(form){
 const icon=cfg.installIcon,mode=form.elements.mode.value,art=form.elements.artwork.files[0],box=form.querySelector('[data-install-preview]'),img=box.querySelector('img'),status=form.querySelector('[data-icon-status]');
 form.querySelector('[data-install-upload]').hidden=mode!=='upload';
 box.style.background=studioColour(form.elements.colour.value,'#0b4430');
 const original=mode==='site'&&icon.sitePreview?icon.sitePreview:mode==='upload'&&icon.hasUpload?icon.preview:icon.defaultIcon;
 if(mode!=='upload'||!art){img.src=original;status.textContent='Preview only. Tap Save Android branding to apply.';return;}
 status.textContent='Preparing your chosen icon…';
 const current=()=>form.isConnected&&form.elements.artwork.files[0]===art&&form.elements.mode.value==='upload'&&!form.querySelector('button').disabled;
 try{
  const data=await preparePublicIcon(art);
  if(current()){img.src=data.preview;status.textContent='New icon ready. Tap Save Android branding to apply.';}
 }catch(ex){if(current()){img.src=original;status.textContent=ex.message+' The saved icon has not changed.';}}
}
async function saveInstallIcon(form,d){
 if(!canConfigure||!cfg.installIcon)return;
 const button=form.querySelector('button'),status=form.querySelector('[data-icon-status]');if(!button||button.disabled)return;
 const art=form.elements.artwork.files[0];
 if(d.mode==='upload'&&!art&&!cfg.installIcon.hasUpload){status.textContent='Choose an image to use as the Android icon.';return;}
 lockMediaForm(form,true);status.textContent='Saving Android branding…';
 try{
  const payload={mode:d.mode,colour:d.colour,barAccent:studioColour(state.studioTheme?.accent)};
  if(d.mode==='upload'&&art)payload.artwork=(await preparePublicIcon(art)).blob;
  cfg.installIcon=await request('dtrms_install_icon_save',payload);
  cfg.publicAppMark=cfg.installIcon.mark||'';
  showPublicHeaderMark();
  hydrateSplashSettings();
  if(form.isConnected){
   const section=form.closest('.ms-panel'),replacement=document.createElement('div');
   replacement.innerHTML=installedIconSettings();section.replaceWith(replacement.firstElementChild);
   const next=root.querySelector('[data-icon-status]');
   next.textContent='Saved. If Android keeps the old icon or bottom bar, reinstall the Studio web app from Chrome.';
   next.focus({preventScroll:true});
  }
 }catch(ex){if(form.isConnected)status.textContent=ex.message;}finally{if(form.isConnected)lockMediaForm(form,false);}
}
function splashArtworkSettings(){
 const id=M.validLogoId(state.splashArtworkId),colour=studioColour(state.splashBackground,'');
 return panel('Studio splash artwork',`<p>Choose the artwork and background Studio shows after Android’s launch screen.</p><div class="ms-launch ms-splash-preview" data-splash-preview aria-label="Studio splash preview"><img class="ms-launch-art" alt="" hidden><h4>${e(state.businessProfile&&workspaceBusiness().id!=='dtr'?defaultBrand()+' · Marketing Studio':'DTR Marketing Studio')}</h4><p>Opening your workspace…</p></div><form id="ms-splash-form">${field('Studio splash background','splashBackground',colour||'#0b4833','color')}<label class="ms-check ms-splash-default"><input name="themeColour" type="checkbox" ${colour?'':'checked'}> Use Studio theme colour</label><label class="ms-field"><span>${id?'Replace splash artwork':'Import splash artwork'}</span><input name="artwork" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"></label><p data-splash-status role="status"></p>${submit('Save Studio splash')}${id?'<button class="ms-btn quiet" type="submit" value="remove">Use brand logo instead</button>':''}</form>`);
}
function renderSplashColour(form){
 const preview=root.querySelector('[data-splash-preview]');if(!preview)return;
 const colour=form?.elements.themeColour.checked?'':studioColour(form?.elements.splashBackground.value,'');
 if(colour){
  preview.style.setProperty('--splash-bg',colour);
  preview.style.setProperty('--splash-ink',themeLuminance(themeRGB(colour))>.179?'#000000':'#ffffff');
 }else{preview.style.removeProperty('--splash-bg');preview.style.removeProperty('--splash-ink');}
}
function hydrateSplashSettings(){
 const preview=root.querySelector('[data-splash-preview]');if(!preview)return;
 renderSplashColour(root.querySelector('#ms-splash-form'));
 const custom=M.validLogoId(state.splashArtworkId),logo=M.validLogoId(state.defaultLogoId);
 const showMark=()=>{const img=preview.querySelector('img'),url=safeUrl(cfg.publicAppMark||'');if(url){preview.classList.remove('ms-splash-uses-logo');img.onload=()=>{img.hidden=false;};img.onerror=()=>{img.hidden=true;};img.src=url;}};
 const fallback=()=>{preview.classList.add('ms-splash-uses-logo');showLogoIn(preview,logo,showMark);if(!logo)showMark();};
 preview.classList.remove('ms-splash-uses-logo');
 if(!custom){fallback();return;}
 showLogoIn(preview,custom,()=>{const status=preview.parentElement?.querySelector('[data-splash-status]');if(status)status.textContent='Custom artwork is unavailable. Studio will use your brand logo or the default icon.';fallback();});
}
async function saveSplashArtwork(form,remove){
 if(busy||dirty||err||mediaSaving)return;
 const status=form.querySelector('[data-splash-status]'),file=form.elements.artwork.files[0];
 const colour=form.elements.themeColour.checked?'':studioColour(form.elements.splashBackground.value,'');
 mediaSaving=true;lockMediaForm(form,true);
 try{
  let id=remove?'':M.validLogoId(state.splashArtworkId);
  if(!remove&&file){
   status.textContent='Preparing your splash artwork…';
   const image=await readBrandImage(file),canvas=document.createElement('canvas');
   let edge=640,data='';
   try{while(edge>=200){
    const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#162333';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    data=canvas.toDataURL('image/jpeg',.79);
    if(data.startsWith('data:image/jpeg;base64,')&&data.length<=80000)break;
    edge=Math.floor(edge*.75);
   }}finally{canvas.width=canvas.height=1;}
   if(edge<200)throw Error('Studio could not prepare this image. Try a different one.');
   if(!form.isConnected)return;
   status.textContent='Saving your artwork privately…';id=await storeMedia(data);
  }
  if(!form.isConnected)return;
  state.splashArtworkId=id;state.splashBackground=colour;
  await confirmedChange(()=>studioAlert(remove?'Default splash artwork restored.':'Studio splash saved. It will appear the next time Studio opens.'));
 }catch(error){if(form.isConnected)status.textContent=error.message;}finally{mediaSaving=false;if(form.isConnected)lockMediaForm(form,false);}
}
function settings(){
 return (cfg.launchWizard?panel('Guided setup','<p>Business type: <strong>'+e(workspaceBusiness().label)+'</strong>. Review brand, website and publishing connections.</p>'+btn('Check my setup','setup-health','primary')+btn('Open guided setup','launch-open','quiet')+btn('Change business type','launch-change-business','quiet')):'')+panel('Brand',`<form id="ms-settings-form">${field('Brand name','brand',defaultBrand(),'text','required maxlength="120"')}${logoSelect('defaultLogoId',M.validLogoId(state.defaultLogoId))}<div class="ms-brand-logo-preview" data-brand-logo-preview role="status"><img alt="Brand logo preview" hidden><span data-logo-fallback></span></div><p class="ms-muted">Shown in Studio and on its opening screen by default. Existing campaign artwork stays the same.</p>${btn('Add a logo','brand-logo-upload','quiet')}${studioThemeSettings()}<div class="ms-theme-fields">${field('Brand colour','accent',studioColour(state.studioTheme?.accent),'color')}${field('Background tint','background',studioColour(state.studioTheme?.background,'#f1f5f9'),'color')}${field('Text colour','textColour',studioColour(state.studioTheme?.text,'#162333'),'color')}</div><label class="ms-field"><span>Section colours</span><select name="sections" aria-label="Section colours"><option value="sections">Colourful sections</option><option value="brand" ${state.studioTheme?.sections==='brand'?'selected':''}>Use my brand colour throughout</option></select></label></details><div class="ms-appearance-preview"><strong>Studio appearance</strong><p>Live preview. Studio adjusts text contrast for readability.</p><div class="ms-appearance-actions"><span class="ms-btn primary" aria-hidden="true">Primary action</span><span class="ms-btn quiet" aria-hidden="true">Secondary action</span></div></div>${submit('Save settings')}</form>`)
 +(front?installedIconSettings()+splashArtworkSettings():'')+earlierSavedChoices()
 +panel('AI services',`<p id="ms-ai-availability-status" role="status">${writing().length?'AI writing available.':'Free guidance available.'}</p>${btn('Check AI availability','ai-availability-check','quiet')}${canConfigure?btn('Open AI configuration wizard','nav:setup','primary'):'<p>Your administrator manages AI services.</p>'}${guidedSetupActive()?btn('Return to guided AI setup','nav:setup'):''}${guidedSetupActive()?btn('Finish guided setup','onboarding-finish','quiet'):''}<details data-tool-group="settings-ai-usage"><summary>AI usage and billing</summary><div id="ms-ai-usage-list">${settingsAIUsage()}</div><p class="ms-muted">Last checked usage counts Studio attempts, not provider credits. Local limits do not guarantee free use. AI receives campaign details on request, not private contact lists or notes.</p></details>`)
 +((front||cfg.releaseCheck===true)&&appVersionValid(cfg.version)?panel('App updates',`<p id="ms-app-update-status" role="status"></p>${cfg.releaseCheck===true?'<p id="ms-release-status" role="status"></p>':''}${btn('Check for updates','app-update-check','quiet')}<p class="ms-muted">Published plugin updates require an authorised administrator. Studio refreshes an already installed version when safe.</p>`):'')
  +panel('Website source',`<form id="ms-website-preferences">${field('Default public WordPress website','sourceWebsite',state.sourceWebsite||'','url','maxlength="300" placeholder="https://darktrooperrecordings.co.uk"')}<p class="ms-muted">Leave empty to use your main website as the suggestion, or paste a different address when importing. No credentials are stored.</p>${submit('Save website address')}</form>`)+panel('Creation defaults',`<details data-tool-group="settings-creation"><summary>Preferred platforms &amp; creative style</summary>${creationPreferencesForm()}</details>`)
 +panel('Publishing',btn('Connect social publishing','pub-setup','quiet')+btn('Automatic Buffer figures','buffer-figures','quiet')+`<details data-tool-group="settings-publishing"><summary>Publishing preferences</summary>${publishingPreferencesForm()}</details>`)
 +panel('Media library',btn('Open media library','nav:library','quiet')+`<details data-tool-group="settings-storage"><summary>Storage and cleanup</summary><p>Images: 100 files / 30 MB per user; 5.5 MB per image. Unused images can be removed after one day.</p>${btn('Clear unused artwork','media-cleanup','quiet')}<p>Audio and video: 40 MB per track, 16 MB per finished clip, 160 MB per user.</p>${btn('Clear unused audio and video','av-cleanup','quiet')}</details>`)
 +`<details class="ms-panel ms-support-tools" data-tool-group="settings-support"><summary>Backup &amp; support</summary><p>Studio version ${e(cfg.version||'Unknown')}</p><p>Keep JSON backups secure. Original media files must be downloaded separately.</p>${btn('Export workspace','export')}${btn('Show introduction','welcome')}${canConfigure?btn('Run system check','diagnostics'):''}</details>`+btn('Open help centre','nav:help','quiet');
}
let renderedView='',renderedCampaign='';
let installPrompt=null,installMessage='';
function installedStudio(){return window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;}
function installStudioGuide(){const installed=installedStudio();show(installed?'DTR Studio is installed':'Add Studio to your home screen',`<div class="ms-install-hero">${cfg.pwaIcon?'<img alt="DTR Studio app icon" src="'+e(cfg.pwaIcon)+'">':''}<div><strong>DTR Marketing Studio</strong><p>Add a shortcut to Studio on your phone.</p></div></div>${installed?'<p>You are already using the standalone app.</p>':`${installPrompt?btn('Install DTR Studio','pwa-install','primary'):''}<div class="ms-install-steps"><h3>iPhone or iPad</h3><p>Open Studio in Safari, tap Share, then Add to Home Screen. If offered, turn on Open as Web App and tap Add.</p><h3>Android</h3><p>Open Studio in Chrome, tap the three-dot menu, then Install app or Add to Home screen. Follow the phone’s confirmation.</p><h3>Desktop</h3><p>Use the browser’s install icon or app menu if supported.</p></div>`}<p id="ms-install-status" role="status">${e(installMessage)}</p><p class="ms-muted">Internet access and your WordPress login are still required. No private campaigns, credentials or media are stored in an offline cache.</p>` ,btn('Done','close','primary'),{lesson:false,simpleGuide:true,installGuide:true});}
function updateInstallStatus(message){installMessage=message;const el=root.querySelector('#ms-install-status');if(el)el.textContent=message;}
async function installStudio(){const prompt=installPrompt;if(!prompt){updateInstallStatus('Use the browser instructions above if the install button is unavailable.');return;}installPrompt=null;try{await prompt.prompt();const choice=await prompt.userChoice;updateInstallStatus(choice.outcome==='accepted'?'Installation accepted. Look for DTR Studio on your device.':'Installation dismissed. You can use the browser menu later.');}catch(ex){updateInstallStatus('The browser could not open the install prompt. Follow the manual instructions.');}const b=root.querySelector('[data-action="pwa-install"]');if(b)b.hidden=true;}
if(front){window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installPrompt=ev;if(modal?.installGuide)installStudioGuide();});window.addEventListener('appinstalled',()=>{installPrompt=null;updateInstallStatus('DTR Studio was installed. Open its home-screen icon.');});if(cfg.pwaWorker&&navigator.serviceWorker&&window.isSecureContext){const worker=new URL(cfg.pwaWorker,location.href),scope=new URL('./',worker);if(worker.origin===location.origin&&scope.pathname.endsWith('/studio/')&&location.pathname===scope.pathname)navigator.serviceWorker.register(worker.href,{scope:scope.pathname,updateViaCache:'none'}).catch(()=>{});}}
function frontMore(){
 const group=items=>'<div class="ms-mobile-tile-grid">'+items.map(([label,dest])=>phoneTile(label,({daily:'Your next tasks',weekly:'Review the week',performance:'Track your results',library:'Images, music and video',help:'Find quick answers',training:'Learn without publishing',settings:'Personalise Studio'})[dest]||'Open tool','nav:'+dest,({daily:'tasks',weekly:'review',performance:'review',library:'library',help:'help',training:'help',settings:'campaign'})[dest]||'content')).join('')+'</div>';
 return panel('Marketing tools',group([['My daily marketing tasks','daily'],['Weekly marketing review','weekly'],['Campaign performance','performance'],['Media library','library']]))+panel('Help & settings',group([['Help centre','help'],['Practice campaign','training'],['Help & settings','settings']])+(cfg.launchWizard?'<div class="ms-mobile-tile-grid">'+phoneTile('Check my setup','See what’s ready','setup-health','tasks')+phoneTile('Guided setup','Configure your business','launch-open','campaign')+'</div>':'')+(canConfigure?'<div class="ms-front-more">'+btn('AI configuration','nav:setup','quiet')+'</div>':''))+panel('Your account','<p class="ms-muted">Signed in as <strong>'+e(cfg.name||'Marketing Studio Manager')+'</strong></p><div class="ms-front-more">'+btn(installedStudio()?'About installed app':'Install on my phone','pwa-guide','quiet')+btn('Sign out','front-logout','quiet')+'</div>');
}
function mobileNavIcon(kind){
 const shape={home:'<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/>',studio:phoneTileIcons.content,publishing:phoneTileIcons.calendar,campaigns:'<path d="M3 7V5h7l2 3h9v12H3z"/>',more:'<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'}[kind];
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
}
function frontTabs(){const campaign=['overview','plan','research','content','outreach','review','artwork','opportunities'].includes(view),active=campaign?'campaigns':view==='home'||view==='daily'?'home':['studio','batch','library'].includes(view)?'studio':view==='publishing'?'publishing':['campaigns'].includes(view)?view:'more';return `<nav class="ms-front-tabs" aria-label="Mobile navigation">${[['home','Today','⌂'],['studio','Content','▤'],['publishing','Calendar','▦'],['dex','Dex',''],['campaigns','Campaigns','▣'],['more','More','☰']].map(([dest,label,icon])=>dest==='dex'?'<button type="button" class="ms-dex-tab" data-action="marketing-assistant" aria-label="Ask Dex" aria-haspopup="dialog"><span class="ms-dex-tab-mark">'+dexMark+'</span><small>Dex</small></button>':`<button type="button" data-action="nav:${dest}" ${active===dest?'aria-current="page"':''}>${mobileNavIcon(dest)}<small>${label}</small></button>`).join('')}</nav>`;}
function render(){calendarDeferred=false;stopMarketingVoice();studioTheme();const keepTitleFocus=!modal&&document.activeElement?.id==='ms-main-title';agendaObserver?.disconnect();agendaObserver=null;desktopCalendarObserver?.disconnect();desktopCalendarObserver=null;studioThumbObserver?.disconnect();studioThumbObserver=null;libraryThumbObserver?.disconnect();libraryThumbObserver=null;const x=c(),same=renderedView===view&&renderedCampaign===(x?.id||''),keepScroll=front&&same&&!modal?window.scrollY:null,expanded=same?new Map([...root.querySelectorAll('.ms-shell details[data-tool-group]')].map(el=>[el.dataset.toolGroup,el.open])):new Map();let body,title;if(view==='home'){title='Marketing Studio';body=home();}else if(view==='campaigns'){title='My campaigns';body=front?mobileCampaigns():adminCampaigns();}else if(view==='batch'){title='Campaign publishing';body=flowPage();}else if(view==='studio'){title='Content studio';body=centralStudio();}else if(view==='library'){title='Media library';body=mediaLibraryPage();}else if(view==='more'){title='More';body=frontMore();}else if(view==='daily'){title='My daily marketing tasks';body=dailyDashboard();}else if(view==='publishing'){title='Publishing calendar';body=calendarPage();}else if(view==='weekly'){title='Weekly marketing review';body=weeklyPage();}else if(view==='performance'){title='Campaign performance';body=performancePage();}else if(view==='training'){title='Practice campaign';body=trainingPage();}else if(view==='help'){title='Help centre';body=helpCentre();}else if(view==='setup'){title='AI configuration';body=setupPage();}else if(view==='settings'){title='Help & settings';body=settings();}else if(x){title='Your campaign';const inner=view==='overview'||view==='plan'?overview(x):view==='research'?research(x):view==='opportunities'?opportunityPage(x):view==='artwork'?artworkPage(x):view==='content'?content(x):view==='outreach'?outreach(x):review(x);body=headerCampaign(x)+(view!=='overview'&&view!=='plan'&&!(front&&view==='research')?stageSummary(x):'')+inner;}else{view='home';title='Marketing Studio';body=home();}root.innerHTML=`<div class="ms-shell ${front?'ms-front-shell':'ms-admin-shell'}" ${front?'data-studio-view="'+e(view)+'"':''}><header class="ms-top"><div class="ms-logo">${'<span class="ms-header-brand" data-header-logo><img alt="'+e(defaultBrand()+' logo')+'" hidden><span class="ms-lettermark" data-logo-fallback>'+e(defaultBrand().split(/\s+/).filter(Boolean).slice(0,3).map(v=>[...v][0]).join('').toUpperCase()||'MS')+'</span></span><img class="ms-header-app-icon" data-app-icon alt="Studio app icon" hidden><span class="ms-wordmark">Marketing Studio</span>'}</div><nav aria-label="Main navigation">${btn('Home','nav:home','quiet',view==='home'?'aria-current="page"':'')}${btn('Campaigns','nav:campaigns','quiet',view==='campaigns'||(x&&['overview','plan','research','content','outreach','review','artwork','opportunities'].includes(view))?'aria-current="page"':'')}${btn('Content studio','nav:studio','quiet',view==='studio'?'aria-current="page"':'')}${btn('Daily tasks','nav:daily','quiet',view==='daily'?'aria-current="page"':'')}${btn('Publishing','nav:publishing','quiet',view==='publishing'?'aria-current="page"':'')}${btn('Help','help','quiet',['help','setup','settings'].includes(view)?'aria-current="page"':'')}</nav></header>${front?frontTabs():''}${workspaceBackMarkup()}<div class="ms-titleline"><h1 id="ms-main-title" tabindex="-1">${e(title)}</h1><div class="ms-title-actions">${!front&&cfg.studioUrl?'<a class="ms-front-launch" href="'+e(cfg.studioUrl)+'" target="_blank" rel="noopener">Open Studio ↗</a>':''}${!['home','help','training'].includes(view)?btn('Screen help','screen-help','quiet'):''}${!front&&['studio','publishing','daily','weekly','performance','library'].includes(view)?btn('Ask Studio','marketing-assistant:'+(x?.id||''),'quiet'):''}<span id="ms-status" role="status" aria-live="polite" aria-atomic="true" class="ms-status"></span>${btn('Retry save','retry','quiet','id="ms-retry" hidden')}${btn('Export unsaved workspace','export','quiet','id="ms-recovery" hidden')}</div></div>${connectionMarkup()}${appUpdateMarkup()}${body}${view==='training'?'<footer class="ms-footer">Practice data only</footer>':''}</div><div id="ms-modal" class="ms-overlay" hidden></div>`;renderedView=view;renderedCampaign=x?.id||'';rememberWorkspace();for(const el of root.querySelectorAll('.ms-shell details[data-tool-group]'))if(expanded.has(el.dataset.toolGroup))el.open=expanded.get(el.dataset.toolGroup);status();drawModal();if(keepTitleFocus&&!modal)root.querySelector('#ms-main-title')?.focus({preventScroll:true});if(view==='training')trainingPreview();if(view==='publishing')hydrateCalendarPreviews();if(view==='home'&&!modal)queueMicrotask(dexRepeatDue);if(front&&['home','campaigns'].includes(view))hydrateAgendaThumbs();if((front&&view==='studio')||view==='batch')hydratePhoneThumbs();if(front&&view==='library')hydrateLibraryThumbs();showLogoIn(root.querySelector('[data-header-logo]'),M.validLogoId(state.defaultLogoId));if(front)showPublicHeaderMark();if(view==='settings'){brandSettingsLogo();if(front)hydrateSplashSettings();}if(keepScroll!==null)window.scrollTo(0,keepScroll);}
function welcome(){if(cfg.launchWizard){launchShow(launchProgress().done?'business':launchProgress().step);return;}if(!canConfigure){show('Welcome to Studio','<p>Start with a real campaign, or practise with a fictional one. The practice guide does not publish posts or use AI credits. Your administrator manages optional AI services.</p>',btn('Start my first campaign','new','primary')+btn('Try the practice campaign','training-start')+btn('Explore first','close'),{lesson:false});return;}if(onboarding().stage!=='complete'){show('Welcome — let’s set up your marketing assistant','<p>First I’ll guide you through connecting the optional AI services. You do not need to subscribe or enter a key to use the studio.</p><p>Then we’ll practise a fictional release together, with an explanation and example for each field. Existing campaigns and practice progress are preserved.</p>',btn('Begin guided AI setup','onboarding-start','primary')+btn('Skip AI setup for now','onboarding-finish'));return;}show('Welcome to Marketing Studio','<p>Choose a guided fictional campaign or start a real promotion. You can revisit AI setup whenever you need it.</p>',btn('Try the practice campaign','training-start','primary')+btn('Start my first campaign','new')+btn('Explore first','close'));}
function adviceEdited(){const field=root.querySelector('[name="advice-text"]');return !!(field&&modal&&field.value!==modal.originalAdvice);}
function businessBudgetPreview(f,x){
 const host=f.querySelector('[data-business-budget-preview]'),input=f.elements.budget,valid=input.value.trim()!==''&&input.validity.valid,focus=M.businessMarketingFocus(x,valid?input.value:0);
 if(!host||!focus)return;
 host.innerHTML=valid?(focus.maximum?'<strong>Illustrative spending ceilings · £'+focus.maximum.toFixed(2)+'</strong><div class="ms-assistant-plan">'+focus.caps.map(r=>'<div><strong>'+e(r.label)+'</strong><small>Up to £'+r.amount.toFixed(2)+'</small></div>').join('')+'</div><p class="ms-muted">No spending is required. Keep the reserve unspent until you have useful evidence; deduct previous commitments separately.</p>':'<strong>£0 plan · no paid promotion needed</strong><p>Use your own content, website and social channels. Add permission-based email where available.</p>'):'<p>Enter a valid maximum budget, or 0 to plan free marketing.</p>';
 f.querySelector('[type=submit]').disabled=!valid;
}
function businessBudgetShow(x){
 const focus=M.businessMarketingFocus(x);if(!focus){assistant('plan');return;}
 const plan='<div class="ms-context-guide"><span class="ms-eyebrow">'+e(M.campaignBusinessProfile(x).label)+'</span><strong>'+e(x.name)+'</strong><p>Start with these three free actions. Review what works before paying for promotion.</p></div><ol class="ms-business-plan-steps">'+focus.steps.map(t=>'<li>'+e(t)+'</li>').join('')+'</ol><div class="ms-context-guide"><strong>Measure: '+e(focus.metric)+'</strong><p>'+e(focus.check)+'</p><p class="ms-muted">Use actual results, not estimates of future sales.</p></div>';
 show('Marketing plan & budget',plan+'<form id="ms-business-budget"><label class="ms-field"><span>Maximum campaign budget (£)</span><input name="budget" type="number" inputmode="decimal" min="0" max="1000000000" step="0.01" required value="'+focus.maximum.toFixed(2)+'"></label><p class="ms-muted">Set 0 to keep it free. This is a planning cap, not a payment or available balance.</p><div class="ms-context-guide" data-business-budget-preview aria-live="polite"></div><p class="ms-muted">Nothing will be booked, sent or purchased.</p>'+submit('Save budget & plan')+'</form>',btn('Open detailed guide','business-budget-guide','quiet')+btn('Close','close','quiet'),{lesson:false,simpleGuide:true,businessBudgetCampaign:x.id});
 const f=root.querySelector('#ms-business-budget');businessBudgetPreview(f,x);f.elements.budget.addEventListener('input',()=>businessBudgetPreview(f,x));
}
async function saveBusinessBudget(f){
 const x=c();if(!x||modal?.businessBudgetCampaign!==x.id||busy||dirty||err||publishingBusy||mediaSaving||sessionMismatch)return;
 const v=f.elements.budget,focus=M.businessMarketingFocus(x,v.value);
 if(!focus||!v.value.trim()||!v.validity.valid)return;
 const text=M.businessPlanAdvice(x,focus);
 if(x.advice.length>=100){studioAlert('Advice limit reached. Remove older advice first.');return;}
 x.budget=focus.maximum.toFixed(2);
 x.advice.push({id:M.id(),action:'plan',title:'Your promotional plan',source:'Free guide',text,date:M.today()});
 close(true);await confirmedChange(()=>show('Marketing plan saved','<div class="ms-context-guide"><strong>'+e(x.name)+'</strong><p>Budget cap: £'+focus.maximum.toFixed(2)+'</p><p>Your plan is saved under Campaign plan, advice &amp; checklist. No money was spent and no posts were scheduled.</p></div>',btn('Continue campaign','close','primary'),{lesson:false,simpleGuide:true}));
}
function assistant(action,text,source='Free guide',savedId,notice=''){const x=c();if(!x||!M.titles[action])return;const output=text??M.freeAdvice(x,brand(),action);show(M.titles[action],`<p class="ms-note">${e(source)} · ${source.endsWith(' AI')?'AI suggestions are not verified live research. Review before use.':'Suggestions only — check facts and adapt to your campaign.'}</p><p id="ms-ai-status" class="ms-ai-progress" role="status" aria-live="polite">${e(notice)}</p>${area('Your suggested plan or guidance','advice-text',output,'rows="12" maxlength="16000"')}<details><summary>About AI guidance</summary><p class="ms-muted">${cfg.aiReady?'AI uses campaign details, not private contacts or notes. Provider allowances apply.':'The free guide works without AI.'}</p></details>`,btn('Save advice','save-advice','primary')+btn('Copy','copy-advice')+(writing().length?btn('Generate with AI','choose-ai'):btn('Copy external AI prompt','external-prompt'))+btn('Use free guide','free-advice')+(action==='content'||action==='outreach'?btn('Use as draft','advice-draft'):'')+(savedId?btn('Remove advice','remove-advice','danger'):''),{action,source,savedId,originalAdvice:output});}
async function runAI(){
 if(aiBusy||!modal?.action||!c())return;
 const ref=modal,x=c(),action=ref.action,txt=root.querySelector('[name="advice-text"]'),previous=txt?.value||'';
 const queue=M.aiOrder(writing());if(!queue.length){const status=root.querySelector('#ms-ai-status');if(status)status.textContent='No enabled writing service is currently available. Your free guidance remains available.';return;}
 if(txt&&previous!==M.freeAdvice(x,brand(),action)&&!await studioConfirm('Replace the displayed guidance only if a usable new AI suggestion is received?'))return;
 
 aiBusy=true;
 const s=root.querySelector('#ms-ai-status'),b=root.querySelector('[data-action="choose-ai"]'),context=M.context(x,brand(),action),failures=[];
 if(b)b.disabled=true;if(txt)txt.readOnly=true;const blockedButtons=[...root.querySelectorAll('.ms-dialog-foot [data-action]')].filter(el=>el!==b);for(const el of blockedButtons)el.disabled=true;
 const active=()=>modal===ref&&c()?.id===x.id;
 try{
  for(let i=0;i<queue.length;i++){
   if(!active())return;const provider=queue[i];
   if(s)s.textContent=(i?'Switching to ':'Preparing guidance · ')+writingModelLabel(provider)+'…';
   try{
    const r=await request('dtrms_ai',{context:JSON.stringify({...context,provider})});
    if(!active())return;
    if(!M.usableAdvice(r.text)){failures.push(providerLabels[provider]+' returned an incomplete or unusable answer.');continue;}
    const actual=providerLabels[r.provider]||providerLabels[provider];
    assistant(action,r.text,actual,ref.savedId,'Advice prepared by '+actual+'. '+writingModelLabel(provider,r.model)+(failures.length?' · Used a fallback.':''));
    return;
   }catch(ex){
    if(!active())return;
    failures.push(providerLabels[provider]+': '+ex.message);
    if(ex.tryNext!==true)break;
   }
  }
  if(active()&&s)s.textContent=failures.join(' ')+' Your previous guidance has been kept. No more automatic attempts will be made.';
 }finally{aiBusy=false;if(b?.isConnected)b.disabled=false;if(txt?.isConnected)txt.readOnly=false;for(const el of blockedButtons)if(el.isConnected)el.disabled=false;}
}
async function copyValue(v,b,target=null){try{await navigator.clipboard.writeText(v);if(b)b.textContent='Copied ✓';}catch{const t=target||root.querySelector('.ms-dialog textarea');if(t&&!t.closest('[hidden]'))t.select();else if(target){show('Copy your public caption',area('Public caption','copy-public',v,'readonly rows="6"'),btn('Close','close'),{lesson:false,simpleGuide:true});root.querySelector('[name="copy-public"]')?.select();}if(b)b.textContent='Select and copy manually';}}
function unsavedRecovery(){let recovery=null;const allowed=['ms-campaign-form','ms-flow-new','ms-marketing-campaign','ms-results-form','ms-settings-form','ms-website-preferences','ms-creation-preferences','ms-publishing-preferences','ms-training-form','ms-weekly-form','ms-contact-form','ms-opp-form','ms-opp-task-form','ms-art-form','ms-rel-log-form','ms-rel-follow-form','ms-rel-deal-form','ms-rel-draft-form','ms-experiment-form','ms-measurement-form'];const selector=allowed.map(id=>'#'+id+'[data-edited]').join(','),unsaved=root.querySelector('#ms-modal')?.querySelector(selector)||root.querySelector(selector);if(unsaved){const values=Object.fromEntries([...new FormData(unsaved)].filter(([key,value])=>typeof value==='string'&&!/password|token|secret|api.?key|nonce|approved|consent/i.test(key)));if(['ms-creation-preferences','ms-marketing-campaign'].includes(unsaved.id))values.platforms=new FormData(unsaved).getAll('platform').filter(v=>typeof v==='string');recovery={form:unsaved.id,campaignId:modal?.campaignId||current,values};}const quick=root.querySelector('#ms-quick-post[data-edited]');if(quick){recovery={form:'ms-quick-post',campaignId:current,draftId:modal?.quickId||'',copy:!!modal?.quickCopy,values:Object.fromEntries(new FormData(quick))};}const draft=root.querySelector('#ms-draft-form[data-edited]');if(draft){const values={};for(const key of ['text','postLink','postTone','postPhase','postDetail','postFormat','postTheme','postImageMode','postImageFit','postImageBrief','postAlt','videoCaption'])if(typeof draft.elements[key]?.value==='string')values[key]=draft.elements[key].value;recovery={form:'ms-draft-form',campaignId:current,draftId:modal?.draftId||'',kind:modal?.kind||'',values};}if(adviceEdited())recovery={form:'advice',campaignId:current,action:modal.action,text:root.querySelector('[name="advice-text"]').value};return recovery;}
function exportData(){const snapshot={...state},recovery=unsavedRecovery();if(recovery)snapshot.recovery=recovery;const blob=new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='dtr-marketing-backup-'+M.today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function unsavedPage(){const f=root.querySelector('#ms-results-form[data-edited],#ms-settings-form[data-edited],#ms-training-form[data-edited],#ms-website-preferences[data-edited],#ms-creation-preferences[data-edited],#ms-publishing-preferences[data-edited]');return !f||await studioQuestion('You have unsaved changes. Continue without saving?',false,!!unsavedRecovery());}
root.addEventListener('click',async ev=>{if(root.querySelector('.ms-confirm-dialog'))return;const b=ev.target.closest('[data-action]');if(!b||b.disabled)return;if(b.dataset.action==='screen-help'){screenHelp();return;}if(!modal&&!['session-check','app-update-check','app-update-apply','ai-availability-check'].includes(b.dataset.action)&&!b.dataset.action.startsWith('training-')&&!b.dataset.action.startsWith('multi-add:')&&!b.dataset.action.startsWith('choice-remember:')&&!['export','retry','diagnostics'].includes(b.dataset.action)&&!await unsavedPage())return;const a=b.dataset.action,i=a.indexOf(':'),op=i<0?a:a.slice(0,i),arg=i<0?'':a.slice(i+1),x=c();if(modal?.saveProgress&&busy&&!['export'].includes(op))return;switch(op){
case 'dex-week-edit-schedule':dexWeekEditSchedule();break;case 'dex-check-times':await dexSend(root.querySelector('#ms-dex-schedule'),true);break;case 'dex-space':dexSpace();break;case 'dex-prefs':dexPreferences(arg);break;case 'dex-org':{const org=modal?.dexOrgs?.[Number(arg)];if(org)await dexAccounts(modal.dexApproved,org.id);break;}case 'dex-time':dexTimeHint(Number(arg),true);break;case 'dex-fill':dexFill(Number(arg));break;case 'dex-review':await dexReview(modal?.dexItems);break;case 'dex-accounts':await dexAccounts(modal?.dexApproved);break;case 'dex-repeat':if(['week','month','off'].includes(arg))dexRepeatSave(arg);break;case 'dex-starter':if(await close())businessStarterShow();break;case 'dex-real-ideas':await businessWebsiteIdeaCheck();break;case 'dex-real-pick':await businessWebsiteIdeaCheck(Number(arg));break;case 'dex-starter-pick':{const idea=M.businessStarterPlan(workspaceBusiness(),savedCreationDefaults(null))[Number(arg)];if(modal?.businessStarter&&idea&&await close()){marketingCampaignForm({...idea,starter:idea,link:state.defaultPromotionUrl||''});}break;}case 'dex-period':if(await close())show('How far ahead should Dex plan?','<p>Choose a period. You can review the ideas before Dex creates any drafts.</p><label class="ms-task"><input id="ms-dex-vertical" type="checkbox"> Include Stories and TikTok drafts</label><div class="ms-home-actions">'+btn('This week · next 7 days','autopilot','primary')+btn('Next month','dex-month','quiet')+'</div>'+(state.businessProfile?'<p>'+btn('Ideas for my business','dex-starter','quiet')+'</p>':''),btn('Close','close'),{lesson:false,simpleGuide:true});break;
case 'dex-plan-return':{const opts=modal?.weeklyWebsiteReturn;if(opts&&await close())await autopilotOpen(opts);break;}
case 'dex-plan-retry':case 'dex-plan-reset':{
 const opts=op==='dex-plan-retry'?modal?.autopilotRetry:modal?.autopilotOptions;
 if(opts&&!opts.weekPick&&!modal.autopilotBusy&&await close(true))await autopilotOpen({...opts,shopQuery:op==='dex-plan-reset'?'':opts.shopQuery,repeatDue:null});
 break;
}case 'dex-month':case 'autopilot':{
 const vertical=!!root.querySelector('#ms-dex-vertical:checked');
 const options=op==='dex-month'?M.autopilotRequest('Plan next month',[],M.today()):{};
 if(await close())await autopilotOpen({...options,vertical});break;
}case 'mail-weekly-report':if(cfg.mailReports===true&&!modal?.mailWeeklyLoading&&await close())await weeklyMailOpen();break;case 'shop-weekly-orders':if(!modal?.shopWeeklyLoading&&weeklyShopRows().length&&await close())await weeklyShopOpen();break;case 'shop-campaign-tracking':{const campaign=state.campaigns.find(c=>c.id===arg);if(!modal?.shopTrackingLoading&&shopTrackingAvailable(campaign)&&await close())await shopCampaignTrackingOpen(campaign);break;}case 'copy-shop-tracking':{const input=root.querySelector('[data-shop-track-link]');if(input&&Object.values(modal?.shopTrackingLinks||{}).includes(input.value))await copyValue(input.value,b,input);break;}case 'shop-performance':if(!modal?.shopReportLoading&&shopReportAvailable()&&await close())await shopPerformanceOpen(Number(arg));break;case 'shop-link-issues':if(await close())await shopLinkIssues(arg);break;case 'shop-link-detail':shopLinkDetail(arg);break;case 'shop-link-edit':await editShopLinkDraft(arg);break;case 'shop-review':if(await close())await reviewShopProduct(arg);break;case 'shop-review-apply':await applyShopProductLink();break;case 'ai-availability-check':await refreshAIAvailability();break;case 'learned-preferences':reviewLearnedPreferences();break;case 'website-import':if(await close())websiteImportForm(arg==='products'?'Products':'Auto');break;case 'native-shop-reset':if(!modal?.websiteBusy)await nativeShop();break;case 'native-shop':{const q=modal?.shopQuery||'',v=modal?.shopVisibility||'All products',cat=modal?.shopCategory||'';if(await close())await nativeShop(Math.max(1,Number(arg)||1),q,v,cat);break;}case 'website-select':websiteSelect(arg);break;case 'website-image':websitePreview(arg);break;case 'website-page':await websiteNextPage(arg);break;case 'website-use-link':if(modal?.websiteLink&&!modal.websiteBusy)marketingCampaignForm({link:modal.websiteLink,type:modal.websiteLinkType});break;case 'website-new':{const r=modal?.websiteNew;if(r)marketingCampaignForm({name:r.title,type:r.type,link:r.status&&r.status!=='publish'?'':r.link,source:r,platforms:[],websiteReturn:modal.websiteReturn});break;}case 'marketing-open':if(await close()){current=arg;go('overview');}break;case 'marketing-voice':startMarketingVoice(b);break;case 'marketing-assistant':if(await close()){if(b.matches('.ms-dex-tab'))b.focus({preventScroll:true});marketingAssistant('',arg);}break;case 'marketing-example':if(front)marketingAnswer(arg);else marketingAssistant(arg,modal?.marketingContext||'');break;case 'marketing-choose':{const p=modal?.marketingPlan,q=modal?.marketingQuery;if(p&&q)marketingAnswer(q,{...p,campaignId:''});break;}case 'marketing-go':await marketingGo(arg);break;case 'marketing-ai':await marketingAI();break;case 'wizard-show-next':showWizardNext();break;case 'wizard-caption-preview':setWizardCaptionPreview(!modal?.wizard?.captionPreview);break;case 'wizard-next':wizardMove(1);break;case 'wizard-back':wizardMove(-1);break;case 'wizard-review-edit':editPhotoReview(arg);break;case 'wizard-later':wizardLater();break;case 'package-review':packageReview();break;
case 'package-create':packageCreate();break;
case 'package-next':packageNext();break;case 'package-skip':packageNext(arg);break;case 'reuse-style':styleReview();break;
case 'art-new':artForm();break;
case 'art-open':{const d=(x.artworks||[]).find(z=>z.id===arg);if(d)artForm(d.design,d.id);break;}
case 'art-remove':if(await studioConfirm('Remove these saved design settings? Downloaded project files are unaffected.')){x.artworks=(x.artworks||[]).filter(d=>d.id!==arg);change();}break;
case 'art-bg-clear':if(artSession){artSession.background=null;artSession.backgroundData='';artSession.projectSaved=false;root.querySelector('#ms-art-form').dataset.edited='1';artDraw();}break;
case 'art-logo-clear':if(artSession){artSession.logo=null;artSession.logoData='';artSession.projectSaved=false;root.querySelector('#ms-art-form').dataset.edited='1';artDraw();}break;
case 'art-ai':artAI();break;
case 'art-png':artExport(false);break;
case 'art-project':artExport(true);break;
case 'training-start':close(true);current=null;state.training=trainingState();save();go('training');if(!trainingState().finished)trainingHelp();break;
case 'training-help':trainingHelp();break;
case 'training-highlight':trainingHighlight();break;
case 'training-example':trainingFill();break;case 'training-field':fillGuidedField('training',arg);break;case 'campaign-field':fillGuidedField('campaign',arg);break;case 'choice-remember':rememberChoice(arg,b);break;case 'multi-add':multiAdd(arg,b);break;
case 'training-back':{if(root.querySelector('#ms-training-form[data-edited]')&&!await studioConfirm('Leave this exercise without saving the current edits?'))break;const t=trainingState();const index=Math.max(0,t.index-1);state.training={...t,index,completed:t.completed.filter(id=>T.stepsFor(t).findIndex(s=>s.id===id)<index),finished:false};change();trainingHelp();break;}
case 'training-reset':if(await studioConfirm('Restart the fictional training and clear its practice answers? Real campaigns will not change.')){state.training=T.fresh(workspaceBusiness());change();trainingHelp();}break;
case 'training-leave':trainingLeave();break;
case 'training-real':go('home');formCampaign();break;
case 'close':{const statusCheck=modal?.statusCheck;if(await dismissStudioModal()&&view==='batch'&&!statusCheck)calendarLoad();break;}case 'quick-create':if(await close())quickCreate(arg);break;case 'flow-start':if(await close())flowStart(arg==='quick');break;case 'flow-new':if(await close())flowNew({},arg==='quick');break;case 'flow-campaign':if(await close())flowPlatforms(arg);break;case 'flow-open':if(await close())openFlowBatch(arg);break;case 'promotion-preflight':await openPromotionPreflight(arg);break;case 'dex-approval-check':await dexReviewedPost(arg);break;case 'flow-review':{const d=x?.drafts.find(z=>z.id===arg);if(!calendarLoaded||calendarLimited||calendarBusy){studioAlert('Check the complete saved publishing records first.');break;}if(d&&d.batchId&&!d.manualPublishedOn&&!d.manualHandoffAt&&!M.manualReminder(d)&&!calendarRecords.some(r=>r.campaign===x.id&&r.draft===d.id)){instagramForm(d,d.kind,true);modal.phoneIndividual=true;}break;}case 'new':formCampaign();break;case 'edit':if(x)formCampaign(x);break;case 'research-audience':researchAudienceForm();break;case 'app-update-check':await Promise.all([checkAppUpdate(true),checkRelease(true)]);break;case 'release-install':await installRelease();break;case 'app-update-apply':applyAppUpdate();break;case 'session-check':await renewStudioSession();break;case 'pwa-guide':installStudioGuide();break;case 'pwa-install':installStudio();break;case 'front-logout':if(busy||dirty||err){studioAlert('Save your changes before signing out.');break;}if(await close()&&await studioConfirm('Sign out of Studio?'))window.location.assign(cfg.logoutUrl);break;case 'nav':if(await close()){if(view==='help'&&arg!=='help')helpReturn=null;if(arg==='publishing'&&view!=='publishing'){calendarCampaignFilter='';}if(arg==='studio'&&view!=='studio'&&state.businessProfile&&(!c()||!M.currentBusinessCampaign(state,c())))current=businessCampaignGroups().active[0]?.id||null;go(arg);if(['publishing','daily','weekly','studio'].includes(arg)||arg==='home'&&front&&!calendarLoaded)calendarLoad();}break;case 'dex-week-calendar':if(view==='weekly'&&!modal&&dexNext(weeklyData()).calendar===arg){calendarFromDex={calendarCampaignFilter,calendarFilter,phoneCalendarFilter,phoneCalendarRange,calendarWeek};calendarCampaignFilter='';calendarFilter=arg;phoneCalendarFilter=arg;phoneCalendarRange='agenda';calendarWeek=0;go('publishing');calendarLoad(false);}break;case 'dex-calendar-back':if(view==='publishing'&&calendarFromDex&&await close()){go('weekly');(root.querySelector('[data-dex-week] [data-action^="dex-week-calendar:"]')||root.querySelector('#ms-dex-next-title'))?.focus({preventScroll:true});}break;case 'buffer-figures':await bufferMetricsSettings(arg||'');break;case 'dex-week-figures':await dexRefreshWeeklyFigures();break;case 'dex-week-example':await dexWeekExample(arg);break;case 'dex-week-draft':await dexOpenSavedWeekDraft(arg);break;case 'dex-week-pick':await dexOpenWeekPick(arg);break;case 'dex-week-plan':if(state.campaigns.some(x=>x.id===arg))await autopilotOpen({ids:[arg]});break;case 'dex-batch-link':dexBatchLink();break;case 'dex-week-queue':if(await close())await dexWeekQueueOpen();break;case 'dex-week-buffer':await dexWeekBufferOpen();break;case 'dex-week-approve':await dexWeekApproveOpen();break;case 'dex-week-booking':await dexWeekCheckBooking();break;case 'dex-week-followup':await dexWeekFollowup();break;case 'dex-week-followup-refresh':await dexWeekFollowup(true);break;case 'dex-week-queue-mode':await dexWeekQueueUpdate(arg);break;case 'dex-week-queue-skip':{const row=modal?.dexQueueRows?.[Number(arg)];if(row&&!row.saved&&!row.skipped)await dexWeekQueueUpdate('skip',row.key);break;}case 'dex-batch':dexOpenBatch(arg);break;case 'dex-draft':await dexOpenCaption(arg);break;case 'dex-copy':{const [cid,kind]=arg.split('|'),item=dexCurrentBackgroundItems().find(i=>i.id===cid),copy=kind==='Facebook'?item?.copy:item?.social?.[kind];if(copy)await copyValue(copy,root.querySelector('[data-action="dex-copy:'+arg+'"]'));break;}case 'dex-background':await dexBackgroundChange(arg);break;case 'weekly-report':weeklyReport();break;case 'weekly-copy':if(modal?.weeklyReport)await copyValue(modal.weeklyReport,root.querySelector('[data-action="weekly-copy"]'));break;case 'weekly-download':weeklyReportDownload();break;case 'weekly-note':weeklyNote();break;case 'weekly-upcoming':dailyFilter='upcoming';go('daily');if(!calendarLoaded)calendarLoad();break;case 'phone-home-handoff':await openTodayHandoff(arg);break;case 'phone-home-issues':calendarCampaignFilter='';phoneCalendarFilter='attention';phoneCalendarRange='agenda';go('publishing');calendarLoad();break;case 'phone-home-review':calendarCampaignFilter='';phoneCalendarFilter='review';phoneCalendarRange='agenda';go('publishing');calendarLoad();break;case 'publish-preview':{const [cid,did]=arg.split('|'),campaign=state.campaigns.find(z=>z.id===cid),d=campaign?.drafts.find(z=>z.id===did);if(!d||!await close())break;current=cid;phonePostPreview(did);break;}case 'phone-home-preview':{const [cid,did]=arg.split('|'),campaign=state.campaigns.find(z=>z.id===cid),d=campaign?.drafts.find(z=>z.id===did);if(!d||!await close())break;current=cid;studioFilter='all';studioPlatform='all';studioQuery='';go('studio');phonePostPreview(did);break;}case 'phone-home-ready':calendarCampaignFilter='';phoneCalendarFilter='ready';phoneCalendarRange='agenda';go('publishing');calendarLoad();break;case 'phone-home-queued':calendarCampaignFilter='';phoneCalendarFilter='scheduled';phoneCalendarRange='agenda';go('publishing');calendarLoad();break;case 'phone-cal-reset':calendarCampaignFilter='';phoneCalendarFilter='all';phoneCalendarRange='agenda';calendarWeek=0;root.querySelector('details[data-tool-group="calendar-filters"]')?.removeAttribute('open');render();root.querySelector('.ms-agenda-tile[data-action="phone-cal-filter:all"]')?.focus({preventScroll:true});break;case 'phone-cal-filter':phoneCalendarFilter=arg;render();(root.querySelector('.ms-agenda-tile[data-action="phone-cal-filter:'+arg+'"]')||root.querySelector('.ms-agenda-statuses [data-action="phone-cal-filter:'+arg+'"]'))?.focus({preventScroll:true});break;case 'phone-cal-range':phoneCalendarRange=arg;render();root.querySelector('[data-action="phone-cal-range:'+arg+'"]')?.focus({preventScroll:true});break;case 'phone-cal-preview':phoneCalendarPreview(arg,previewGallery('agenda',arg,b));break;case 'phone-cal-refresh':if(await close())await calendarRefresh(arg);break;case 'phone-cal-manual':if(await close())await calendarManual(arg);break;case 'phone-cal-draft':{const [cid,did]=arg.split('|'),campaign=state.campaigns.find(z=>z.id===cid),d=campaign?.drafts.find(z=>z.id===did);if(!d)break;current=cid;const status=phoneStatus(campaign,d);if(status.protected||!status.known){phonePostPreview(d.id,true);break;}if(M.promotionProfile(d.kind)&&!M.postReady(d)){instagramForm(d,d.kind,true);modal.phoneIndividual=true;}else draftForm(d.kind,d);break;}case 'phone-schedule':await phoneStartScheduling(arg);break;case 'pub-other-method':{if(publishingSession&&!publishingBusy){const arg=publishingSession.campaign+'|'+publishingSession.draft;if(await close(true))await publishingChoice(arg);}break;}case 'pub-check-attempt':await checkPublishingAttempt(publishingSession);break;case 'pub-return':if(publishingSession){publishingSession.uncertainChannel=null;publishingChannels(publishingSession.org,publishingSession.channels);}break;case 'pub-recover':{const item=calendarRecords.find(r=>r.key===arg);if(item?.receipt?.state==='pending'&&!item.receipt.id)showBufferRecovery(item);break;}case 'pub-resolve-absent':await resolveBufferAttempt(arg,true);break;case 'pub-resolve-link':await resolveBufferAttempt(arg,false);break;case 'today-refresh-status':await todayRefreshStatus();break;case 'calendar-load':calendarLoad();break;case 'calendar-bulk-check':await calendarBulkCheck();break;case 'calendar-bulk-stop':if(modal?.bulkChecking){modal.bulkStop=true;b.disabled=true;b.textContent='Stopping after this check…';}break;case 'calendar-refresh':calendarRefresh(arg);break;case 'calendar-filter':calendarFilter=arg;render();break;case 'mobile-deck':{const track=root.querySelector('.ms-mobile-deck-track'),card=track?.firstElementChild;if(track&&card){const amount=card.getBoundingClientRect().width+12;track.scrollBy({left:Number(arg)*amount,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}break;}case 'calendar-week':calendarWeek=arg==='0'?0:Math.max(-52,Math.min(52,calendarWeek+Number(arg)));render();break;case 'schedule-suggest':if(await close())reviewSuggestedDay(arg);break;case 'schedule-accept':await acceptSuggestedDay();break;case 'calendar-draft':calendarOpenDraft(arg);break;case 'calendar-manual':calendarManual(arg);break;case 'calendar-results':current=arg;go('review');break;case 'campaign-studio':if(state.campaigns.some(z=>z.id===arg)&&await close()){current=arg;studioFilter='all';studioPlatform='all';studioQuery='';go('studio');calendarLoad();}break;case 'campaign-calendar':if(state.campaigns.some(z=>z.id===arg)&&await close()){calendarCampaignFilter=arg;calendarFilter='priority';phoneCalendarFilter='all';phoneCalendarRange='agenda';go('publishing');calendarLoad();}break;case 'campaigns-other':campaignPicker='all-businesses';campaignFilter='all';go('campaigns');break;case 'campaign-filter':if(['all','active','complete'].includes(arg)){campaignFilter=arg;updateCampaignCards();}break;case 'open':current=arg;go('overview');if(front&&!calendarLoaded&&!calendarBusy)calendarLoad();break;
case 'performance-open':current=arg;go('review');break;
case 'experiment-choose':experimentChoose();break;case 'experiment-plan':experimentForm(arg);break;case 'experiment-edit':experimentForm();break;case 'experiment-remove':if(x?.experiment&&await studioConfirm('Remove the experiment plan? Recorded campaign results will not change.')){delete x.experiment;change();}break;
case 'metric-new':measurementForm();break;
case 'metric-edit':{const r=(x.measurements||[]).find(z=>z.id===arg);if(r)measurementForm(r);break;}
case 'metric-remove':if(await studioConfirm('Remove this separate promotional result? Campaign totals will not change.')){x.measurements=(x.measurements||[]).filter(r=>r.id!==arg);close(true);change();}break;
case 'daily-filter':if(['priority','all','overdue','today','upcoming'].includes(arg)){dailyFilter=arg;render();}break;
case 'daily-open':dailyOpen(arg);break;
case 'daily-done':dailyDone(arg);break;
case 'resume-campaign':{if(!x)break;const n=M.next(x);if(n){go(n.id);guide(n);}else go('overview');break;}
case 'recommend':{const p=state.campaigns.filter(z=>M.next(z)).pop();if(p){current=p.id;go('overview');guide(M.next(p));}else formCampaign();break;}
case 'guided-skip-outreach':{if(x&&['o1','o2'].includes(arg)&&!M.shortlist(x.contacts).length&&M.guidedNext(x,'outreach').taskId===arg&&await studioConfirm('Record this action as not required? No message or collaboration will be recorded.')){close(true);x.skippedActions=x.skippedActions||{};x.skippedActions[arg]='No creator outreach required';x.checked[arg]=true;change();go('outreach');guide(M.steps.find(s=>s.id==='outreach'));}break;}case 'guided-focus':if(await close())focusGuided(arg==='#ms-saved-drafts'?arg:'[data-task="'+arg+'"]');break;case 'guided-do':guidedDo(arg);break;case 'guided-confirm':guidedConfirm(arg);break;case 'guided-free-search':guidedFreeSearch();break;case 'guide':guide(M.steps.find(s=>s.id===arg));break;case 'step':if(await close())go(arg);break;case 'help':if(view==='help'){root.querySelector('#ms-help-search')?.focus();}else contextualHelp();break;case 'help-download':downloadHelp();break;case 'help-quick':quickHelp(arg);break;case 'help-best':if(helpQuery.trim())openHelpAnswer();else root.querySelector('#ms-help-search')?.focus();break;case 'help-clear':helpQuery='';helpGroup='';{const group=root.querySelector('#ms-help-group');if(group)group.value='';const field=root.querySelector('#ms-help-search');if(field){field.value='';field.focus();}updateHelpSearch();}break;case 'help-full':if(await close()){helpReturn={view,current};helpQuery='';helpGroup='';go('help');}break;case 'help-return':if(helpReturn&&await close()){const back=helpReturn;helpReturn=null;current=back.current;go(back.view);if(['publishing','daily','weekly','studio','batch'].includes(back.view))calendarLoad();}break;case 'diagnostics':diagnostics();break;case 'setup-health':if(await close())await setupHealthOpen();break;case 'setup-health-action':await setupHealthAction(arg);break;case 'launch-open':if(await close()){launchBusinessDraft=null;launchBrandDraft=null;launchLookDraft=null;launchShow(launchProgress().done?'business':launchProgress().step);}break;case 'launch-business':if(modal?.launchStep==='business'&&M.businessPresets.some(p=>p.id===arg)){launchBusinessDraft=M.businessProfile({id:arg,label:state.businessProfile?.id===arg?state.businessProfile.label:''});launchBrandDraft=null;launchLookDraft=null;launchShow('brand');}break;case 'launch-restore':await launchRestore(arg);break;case 'launch-site-details':{const f=root.querySelector('#ms-launch-brand'),w=cfg.websiteBrand;if(f&&websiteBrandMatches(w?.home)){f.elements.brand.value=String(w.name||f.elements.brand.value).slice(0,120);f.elements.site.value=w.home;f.elements.source.value=w.home;launchStatus('Website name, homepage and import site selected. Review them before continuing.');}break;}case 'launch-site-link':{const f=root.querySelector('#ms-launch-brand'),row=websiteBrandLinks()[Number(arg)];if(f&&row){f.elements.site.value=row.url;f.elements.source.value=cfg.websiteBrand.home;launchStatus(row.label+' selected. Your website is used for content imports.');}break;}case 'launch-use-site':{const f=root.querySelector('#ms-launch-brand');if(f&&launchUrl(cfg.siteHome))f.elements.site.value=launchUrl(cfg.siteHome);break;}case 'launch-change-business':if(await close()){launchBusinessDraft=null;launchBrandDraft=null;launchLookDraft=null;launchShow('business');}break;
case 'launch-step':await launchNavigate(arg);break;
case 'launch-buffer-check':await launchBufferCheck();break;
case 'launch-mail-check':await launchCheckMail();break;
case 'launch-social':if(modal?.launchStep==='social'&&['','phone','buffer'].includes(arg)&&!publishingBusy&&(!arg||arg==='phone'||launchAccounts?.rows?.some(ch=>pubDelivery(ch)==='automatic'||ch.hasActiveMemberDevice))){const p=launchProgress();
 const chosen=arg==='buffer'?chosenLaunchAccounts():[];
 if(arg==='buffer'&&!chosen.length){launchStatus('Choose at least one social account for this business first.');break;}
 if(arg==='buffer')state.bufferBusinessAccounts=M.rememberBufferBusiness(state,launchAccounts.org,launchAccounts.orgs.find(o=>o.id===launchAccounts.org)?.name,chosen);
 else if(arg==='phone')state.bufferBusinessAccounts=M.rememberBufferBusiness(state,'','',[]);
 const prefs={};
 if(arg==='phone')for(const k of ['facebook','instagram','tiktok','story'])prefs[k]='Use my phone';
 if(arg==='buffer')for(const ch of chosen)prefs[ch.service]='Schedule through Buffer';
 if(state.businessProfile)state.businessPublishingSettings=M.rememberBusinessPublishing(state,arg,prefs);
 else state.publishingPrefs={...state.publishingPrefs,...prefs};
 await launchSaveStep(p.email?'email':'finish',{socialMode:arg});}break;
case 'launch-pause':await launchLeave(false);break;case 'launch-finish':await launchLeave(true);break;
case 'onboarding-start':startOnboarding();break;case 'onboarding-next':onboardingNext();break;case 'onboarding-finish':onboardingFinish();break;case 'setup-load':setupLoad();break;case 'setup-provider':if(setupData)setupForm(arg);else setupLoad(arg);break;case 'setup-default-model':resetSetupModel();break;case 'setup-provider-allowance':useProviderAllowance();break;case 'setup-models':setupModels();break;case 'setup-test':setupTest(arg);break;case 'setup-generation':setupTest(arg,true);break;case 'welcome':welcome();break;
case 'example':{const f=root.querySelector('#ms-campaign-form'),profile=currentChoiceProfile(),preset=M.businessPreset(profile.id);f.dataset.edited='1';Object.entries(M.isMusicBusiness(profile)?{name:'Underground Frequencies EP (example)',type:'Music release',date:M.offsetDate(M.today(),28),budget:'100',genre:'Drum & bass / jungle',audience:'UK underground DnB fans',goal:'100 release link clicks'}:{name:preset.types[0]+' (example)',type:preset.types[0],date:M.offsetDate(M.today(),28),budget:'0',genre:businessValueFor(profile,'genre'),audience:businessValueFor(profile,'audience'),goal:businessValueFor(profile,'goal')}).forEach(([k,v])=>assignAnswer(f.elements[k],v));break;}
case 'opp-search':opportunitySearch(arg);break;
case 'opp-new':opportunityForm(null,arg);break;
case 'opp-edit':opportunityForm(x.opportunities.find(o=>o.id===arg));break;
case 'opp-result':{const z=modal.results?.[Number(arg)];if(z)opportunityForm({title:z.title,url:z.url},modal.oppKind);break;}
case 'opp-task':opportunityTask(x.opportunities.find(o=>o.id===arg));break;
case 'opp-remove':if(await studioConfirm('Remove this opportunity and any linked campaign task?')){x.opportunities=x.opportunities.filter(o=>o.id!==arg);delete x.checked['opp-'+arg];close(true);change();}break;
case 'opp-task-remove':{const o=x.opportunities.find(z=>z.id===arg);if(o&&await studioConfirm('Remove the linked task but keep the opportunity?')){delete o.action;delete o.due;delete x.checked['opp-'+arg];close(true);change();}break;}
case 'audience-add-suggestion':{const f=root.querySelector('#ms-research-audience'),box=f?.querySelector('.ms-multi'),profile=M.audienceProfiles(c())[Number(arg)];if(!box||!profile)break;const name=profile.name.slice(0,150),option=multiBoxes(box).find(el=>el.value.toLowerCase()===name.toLowerCase())||multiEnsureOption(box,name);option.checked=true;if(multiCommit(box))box.querySelector('details').open=true;break;}case 'audience-profile':{const form=root.querySelector('#ms-search-form'),choice=[...(form?.querySelectorAll('[name="researchTarget"]')||[])].find(el=>el.value===arg);if(choice){choice.checked=true;choice.dispatchEvent(new Event('change',{bubbles:true}));choice.closest('label')?.scrollIntoView({block:'center'});choice.focus({preventScroll:true});}break;}case 'contact-directory':contactDirectoryScreen();break;case 'contact-reuse':await reuseDirectoryContact(Number(arg));break;case 'live-search':researchForm();break;case 'research-retry-targeted':{const x=c();if(x){x.researchSearchMode=((Number(x.researchSearchMode)||0)+1)%3;save();researchForm(x.researchSearchMode);}break;}
case 'recovery-open':if(modal?.researchPicker)recoveryScreen(modal.researchQuery,modal.originLead,{total:modal.results.length,saved:modal.results.filter(z=>z.alreadySaved).length});break;case 'recovery-ai':recoveryAI();break;case 'recovery-run':recoveryRun();break;case 'recovery-back':if(modal?.recovery)recoveryScreen(modal.query,modal.originLead,modal.counts);break;case 'recovery-free':if(modal?.recovery)window.open('https://www.google.com/search?q='+encodeURIComponent(modal.plan.query),'_blank','noopener,noreferrer');break;case 'recovery-content':recoveryContent();break;case 'research-rank':rankResearchAI();break;case 'research-top':selectTopResearch();break;case 'research-summary-refine':recoveryScreen(searchHistory(c()).at(-1)||M.targetedSearch(c()),'',{});break;case 'research-resume':individualResearch=false;if(c()?.contacts.length)startLeadReview();else reviewSummary();break;case 'research-individual':individualResearch=true;nextLeadReview();break;case 'research-batch-accept':await acceptResearchBatch();break;case 'research-finish-current':finishCurrentResearch();break;case 'research-keep':await keepResearchLeads();break;case 'lead-assess':assessLeadAI(contactById(arg));break;case 'lead-retry':assessLeadAI(contactById(arg),true);break;case 'lead-find':findBetterLead(contactById(arg));break;case 'lead-return':{const p=contactById(arg);if(p){if(p.reviewDecision){individualResearch=false;nextLeadReview();}else leadRecommendation(p,p.leadAssessment||M.localLeadReview(p,c()));}break;}case 'contact-next-check':focusContactCheck();break;case 'lead-fill-evidence':fillLeadEvidence();break;case 'lead-manual':{const p=contactById(arg);if(p){contactForm(p,true);}break;}case 'lead-choices':leadChoices(contactById(arg));break;case 'lead-submission':leadDecision(arg,'submission');break;case 'lead-potential':leadDecision(arg,'potential');break;case 'dex-video-reuse':await useDexCampaignVideo();break;case 'music-scene-ai':musicSceneAI();break;case 'music-scene-clear':if(modal?.instagram&&!modal.sceneBusy&&!modal.music?.controller){musicSceneSet(modal,'',null);invalidateRenderedVideo('Additional scene removed.',modal);root.querySelector('#ms-draft-form').dataset.edited='1';root.querySelector('#ms-music-scene-status').textContent='Using your cover only for the next video.';}break;case 'av-cleanup':cleanupAV();break;case 'music-direction':recommendVideoDirection();break;case 'music-direction-local':recommendVideoDirection(true);break;case 'music-direction-clear':clearVideoDirection();break;case 'music-style-preview':previewMusicStyle();break;case 'music-motion-preview':motionPreview();break;case 'stock-search':stockSearch();break;case 'stock-import':stockImport(Number(arg));break;case 'footage-remove':footageRemove(Number(arg));break;case 'library-quick':{const [target,kind,id]=arg.split('|'),select=root.querySelector('#ms-library-'+target);if(!select)break;const row=mediaLibraryRows().find(r=>r.related&&r.kind===kind&&r.id===id);if(!row||![...select.options].some(o=>o.value===kind+'|'+id))break;select.value=kind+'|'+id;await libraryUse(target);break;}case 'library-use':libraryUse(arg);break;case 'brand-logo-upload':if(await unsavedPage()&&await close())logoUploadDialog(true);break;case 'logo-upload':if(await close())logoUploadDialog();break;case 'library-pin':libraryPin(arg);break;case 'library-filter':if(['All assets','Images','Music track','Videos','Favourites'].includes(arg)){libraryFilter=arg;updateMobileLibrary();}break;case 'library-preview':await libraryPreview(arg,previewGallery('media',arg,b));break;case 'library-download':libraryDownload(arg);break;case 'music-style-pick':{const select=root.querySelector('#ms-music-style');if(!select||!modal?.music?.audio||wizardBusy()||!window.DTRMSMusic.styles.includes(arg))break;if(select.value===arg&&!videoDirection())break;select.value=arg;select.dispatchEvent(new Event('change',{bubbles:true}));break;}case 'music-auto-settings':openMusicSettings();break;case 'music-auto-footage':openMusicSettings(true);break;case 'music-silent':await chooseSilentVideo();break;case 'music-auto-render':musicRender(true);break;case 'music-retry-light':musicRender(!!modal?.music?.lastRenderAutomatic,true);break;case 'music-recovery-file':showFinishedVideoPicker();break;case 'music-render':musicRender();break;case 'music-cancel':modal?.music?.controller?.abort();break;case 'music-download':musicDownload();break;case 'pub-setup':publishingSetup();break;case 'pub-start':startPublishing();break;case 'pub-disconnect':publishingDisconnect();break;case 'instagram-ai':instagramAI();break;case 'instagram-template':{const f=root.querySelector('#ms-draft-form');if(f&&await studioConfirm('Replace the caption with a fresh suggestion using these details?'))instagramTemplate();break;}case 'image-status':await checkImageAvailability(true);break;case 'instagram-undo-ai':{const ref=modal,f=root.querySelector('#ms-draft-form'),old=ref?.igPrevious;if(old&&f&&!wizardBusy()){ref.igData=old.data||'';ref.igImage=old.image||null;ref.igModel=old.model||'';ref.igPrevious=null;ref.igProjectSaved=false;f.elements.postImageMode.value=old.mode||'Add campaign text';f.elements.approved.checked=false;f.dataset.edited='1';instagramDraw();invalidateRenderedVideo('Previous artwork restored.',ref);root.querySelector('#ms-instagram-image-status').textContent='Previous artwork restored. Save the draft to retain this choice.';}break;}case 'instagram-image-ai':instagramImageAI();break;case 'dex-art-reuse':await useDexSiblingArtwork(root.querySelector('[data-action="dex-art-reuse"]'));break;case 'instagram-image-clear':await useFreeDesign();break;case 'instagram-design-theme':{const picker=root.querySelector('#ms-artwork-theme-picker'),details=root.querySelector('#ms-image-style'),theme=root.querySelector('#ms-draft-form [name="postTheme"]');if(!theme||wizardBusy())break;if(picker){picker.hidden=!picker.hidden;b.setAttribute('aria-expanded',String(!picker.hidden));b.textContent=picker.hidden?'Choose a colour theme':'Hide colour themes';if(!picker.hidden)picker.scrollIntoView({block:'nearest'});}else if(details){details.open=true;theme.focus();theme.scrollIntoView({block:'nearest'});}break;}case 'instagram-layout':{const [name,value]=arg.split('|'),form=root.querySelector('#ms-draft-form'),select=form?.elements[name];if(!modal?.instagram||wizardBusy()||!['postFormat','postImageFit','postImageMode'].includes(name)||!select||select.disabled||!Array.from(select.options).some(o=>o.value===value)||select.value===value)break;if(name!=='postFormat'&&!modal.igImage)break;select.value=value;select.dispatchEvent(new Event('input',{bubbles:true}));break;}case 'instagram-theme-pick':{const theme=root.querySelector('#ms-draft-form [name="postTheme"]');if(!theme||wizardBusy()||!Object.hasOwn(window.DTRMSArt.themes,arg)||theme.value===arg)break;theme.value=arg;theme.dispatchEvent(new Event('input',{bubbles:true}));break;}case 'promotion-video':promotionVideo();break;case 'media-cleanup':cleanupArtwork();break;case 'artwork-enlarge':enlargeArtwork();break;case 'instagram-download':instagramExport();break;case 'instagram-project':instagramExport(true);break;case 'instagram-copy-link':{const link=M.instagramLink(root.querySelector('#ms-draft-form')?.elements.postLink?.value);if(link){try{await navigator.clipboard.writeText(link);b.textContent='Copied ✓';}catch{root.querySelector('#ms-draft-form').elements.postLink.select();b.textContent='Select and copy URL manually';}}else studioAlert('Add a valid release or website URL first.');break;}case 'smart-write':smartWrite(arg);break;case 'lead-background':leadDecision(arg,'background');break;case 'lead-reject':leadDecision(arg,'rejected');break;case 'lead-defer':leadDecision(arg,'deferred');break;case 'lead-finish':finishLeadReview();break;case 'lead-resume':startLeadReview();break;case 'lead-verify-potential':{const p=contactById(arg);if(p){contactForm(p,true);}break;}case 'lead-reopen':{const p=contactById(arg);if(p){if(M.assess(p).blocked){contactForm(p);break;}delete p.reviewDecision;delete x.checked.r2;delete x.done.research;change();startLeadReview();}break;}
case 'result':{const z=modal.results?.[Number(arg)];if(z&&!z.alreadySaved){if(!await studioConfirm('Have you reviewed the original source and confirmed that it is relevant?'))break;contactForm({url:z.url,name:'',evidence:''});}break;}
case 'relationship':relationship(contactById(arg));break;
case 'rel-draft':{const p=contactById(arg);if(p)messageForm(p);break;}case 'rel-open-draft':{const p=contactById(modal?.relationshipId),d=x?.drafts.find(z=>z.id===arg&&z.contactId===p?.id);if(p&&d&&M.canOutreach(p))messageForm(p,d.outreachKind||'',d.outreachPersonal||'',d.text,d.id);break;}case 'rel-history':{const section=root.querySelector('[data-relationship-history]');if(section){section.open=true;section.scrollIntoView({block:'start'});section.querySelector('summary')?.focus();}break;}
case 'rel-generate':{const p=contactById(modal.relationshipId),f=root.querySelector('#ms-rel-draft-form');if(!M.canOutreach(p)||!f)break;const v=Object.fromEntries(new FormData(f));if(v.text.trim()&&!await studioConfirm('Replace this draft with the new template?'))break;f.elements.text.value=M.outreachDraft(x,p,v.kind,brand(),v.personal||'');f.elements.approved.checked=false;f.dataset.edited='1';updateMessageGuide(f);break;}
case 'rel-copy':{const p=contactById(modal.relationshipId),f=root.querySelector('#ms-rel-draft-form');if(!M.canOutreach(p)||!f?.elements.approved.checked){studioAlert('Review and approve the message before copying.');break;}const issue=M.outreachMessageIssue(f.elements.text.value);if(issue){studioAlert(issue);break;}copyValue(f.elements.text.value,b);break;}
case 'rel-log':communicationForm(contactById(arg));break;
case 'rel-follow':followForm(contactById(arg));break;case 'rel-follow-review':followupReview(contactById(arg));break;case 'rel-follow-date':{const f=root.querySelector('#ms-rel-follow-form'),n=Number(arg);if(f&&[3,7,14].includes(n)){f.elements.followup.value=M.offsetDate(M.today(),n);f.dataset.edited='1';}break;}case 'rel-follow-complete':{const p=contactById(arg);if(!p||!['due','overdue'].includes(M.followupReviewState(x,p).status))break;if(!await studioConfirm('Mark this follow-up review complete? No message or reply will be recorded.'))break;x.checked['follow-'+p.id]=true;close(true);await confirmedChange(()=>relationship(p));break;}
case 'rel-follow-remove':{const p=contactById(modal.relationshipId);if(p&&await studioConfirm('Remove this follow-up review?')){delete p.followup;delete x.checked['follow-'+p.id];close(true);await confirmedChange(()=>relationship(p));}break;}
case 'rel-log-remove':{const p=contactById(modal.relationshipId);if(p&&await studioConfirm('Remove this activity record? Contact restrictions will not be changed.')){p.history=(p.history||[]).filter(h=>h.id!==arg);relBack(p);}break;}
case 'rel-deal':dealForm(contactById(arg));break;
case 'rel-deal-edit':{const p=contactById(modal.relationshipId);if(p)dealForm(p,(p.collaborations||[]).find(r=>r.id===arg));break;}
case 'rel-deal-remove':{const p=contactById(modal.relationshipId);if(p&&await studioConfirm('Remove this collaboration record?')){p.collaborations=(p.collaborations||[]).filter(r=>r.id!==arg);relBack(p);}break;}
case 'shortlist':{const p=x.contacts.find(z=>z.id===arg);if(!p||!M.assess(p).candidate)break;const inQueue=modal?.leadQueue===true;p.shortlisted=!p.shortlisted;if(p.shortlisted)delete p.reviewDecision;if(modal)close(true);change();if(inQueue)nextLeadReview();else if(p.shortlisted&&guidedHere('research'))guide(M.steps.find(s=>s.id==='research'));break;}
case 'contact':contactForm(x.contacts.find(p=>p.id===arg));break;case 'draft':draftForm(arg);break;case 'dex-group-reminder':await openDuePromotionReminder(arg);break;case 'manual-plan':await manualPlan(arg);break;case 'manual-ics':exportManualICS(arg);break;case 'manual-cancel':await cancelManualPlan(arg);break;case 'preferred-publish':await openPreferredPublishing(arg);break;case 'phone-share-direct':{const [cid,did]=arg.split('|');if(await close())await phonePrepareShare(did,cid);break;}case 'publish-choice':await publishingChoice(arg);break;case 'hybrid-server':{const [cid,did]=arg.split('|');if(await freshPublishingChoice(cid,did,'server'))await phoneStartScheduling(arg);break;}case 'phone-handoff':await keepPhoneHandoff(arg);break;case 'phone-handoff-clear':await clearPhoneHandoff(arg);break;case 'phone-next-platform':await openNextPlatform(arg);break;case 'phone-published':await recordPhonePublication(arg);break;case 'phone-share-link':if(modal?.shareLink){try{await navigator.clipboard.writeText(modal.shareLink);b.textContent='Link copied ✓';}catch{root.querySelector('[name="share-link"]')?.select();b.textContent='Select and copy the link manually';}}break;case 'phone-share':await phonePrepareShare(arg);break;case 'phone-share-now':phoneShareNow();break;case 'phone-share-recover':recoverNativeShare();break;case 'phone-share-check':await reviewInterruptedShare();break;case 'phone-share-download':phoneShareDownload();break;case 'phone-share-release':await releaseUnusedPhoneShare();break;case 'phone-share-retry':await retryPhoneShare();break;case 'phone-share-caption':await copyShareCaption();break;case 'phone-caption-manual':manualShareCaption();break;case 'phone-preview':phonePostPreview(arg,false,previewGallery('draft',arg,b));break;case 'preview-move':await movePhonePreview(Number(arg));break;case 'preview-video':await loadPreviewMedia();break;case 'phone-preview-check':if(await close())await calendarLoad();break;case 'reload-studio':if(busy||dirty||err||publishingBusy){studioAlert('Save or export your work before reloading.');break;}if(await close()&&!busy&&!dirty&&!err&&!publishingBusy)window.location.reload();break;case 'resume-saved-draft':await resumeSavedDraft(arg);break;case 'phone-review':{const d=x?.drafts.find(z=>z.id===arg);if(d&&phoneStatus(x,d).review){instagramForm(d,d.kind,true);modal.phoneIndividual=true;}break;}case 'studio-new-post':phoneNewPost();break;case 'phone-new':if(M.promotionProfile(arg)){instagramForm(null,arg,true);modal.phoneIndividual=true;}break;case 'jump-posts':{
 const heading=root.querySelector('.ms-phone-library h3');
 if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}
 break;
}
case 'post-layout':{
 const library=root.querySelector('.ms-phone-library');
 if(!library||!['list','grid'].includes(arg))break;
 library.classList.replace('ms-layout-'+postLayout,'ms-layout-'+arg);
 postLayout=arg;
 for(const button of library.querySelectorAll('.ms-layout-choice button'))button.setAttribute('aria-pressed',String(button.dataset.action==='post-layout:'+arg));
 break;
}
case 'studio-filter':if(!['all','review','ready'].includes(arg))break;studioFilter=arg;if(front&&view==='studio')updatePhoneStudio();else render();break;
case 'studio-reset-filters':{const input=root.querySelector('#ms-studio-search'),select=root.querySelector('#ms-studio-platform');if(!input||!select)break;studioFilter='all';studioPlatform='all';studioQuery='';input.value='';select.value='all';updatePhoneStudio();input.focus({preventScroll:true});break;}
case 'studio-show-groups':{const heading=root.querySelector('.ms-mobile-groups h3');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}break;}case 'studio-create':go('content');packageReview(true);break;case 'cross-platform':await crossPlatformOpen(arg);break;case 'cross-multiple':await crossMultipleOpen(arg);break;case 'flow-quick-publish':await flowQuickPublish(arg);break;case 'cross-target':await crossPlatformTarget(arg);break;case 'cross-ai':await crossRewrite(arg);break;case 'quick-copy':await reuseQuickChoice(arg);break;case 'reuse-as-is':await reuseAsIs(arg);break;case 'reuse-modify':await reuseModify(arg);break;case 'quick-edit':quickPostForm(arg,false);break;case 'reuse-post':reuseOptions(arg);break;case 'review-draft':{const d=x.drafts.find(p=>p.id===arg);if(d){if(M.promotionProfile(d.kind)&&(!d.approved||isMusicKind(d.kind)&&!d.videoApproved)){instagramForm(d,d.kind,true);modal.packageGuided=!!d.packageDate;}else draftForm(d.kind,d);}break;}case 'draft-edit':{const d=x.drafts.find(p=>p.id===arg);if(d)draftForm(d.kind,d);break;}
case 'remove-contact':if(await studioConfirm('Remove this contact from this campaign?')){x.contacts=x.contacts.filter(p=>p.id!==arg);delete x.checked['follow-'+arg];close(true);change();}break;case 'remove-draft':if(x.drafts.find(p=>p.id===arg)?.manualHandoffAt){studioAlert('Resolve the phone handover before removing this draft.');break;}if(await studioConfirm('Remove this draft?')){x.drafts=x.drafts.filter(p=>p.id!==arg);close(true);change();}break;
case 'copy-draft':{const f=root.querySelector('#ms-draft-form'),d=x.drafts.find(z=>z.id===modal.draftId);if(d?.contactId&&!M.canOutreach(contactById(d.contactId))){studioAlert('Contact is restricted.');break;}if(!f.elements.approved.checked){studioAlert('Review and approve the wording before copying.');break;}const video=isMusicKind(modal.kind),target=video?f.elements.videoCaption:f.elements.text;if(d?.contactId&&M.outreachMessageIssue(target?.value)){studioAlert(M.outreachMessageIssue(target?.value));break;}if(modal.instagram){const issue=M.captionIssue(target?.value,f.elements.postPhase?.value);if(issue||!target?.value.trim()||video&&!f.elements.videoApproved.checked){studioAlert(issue||'Review and approve the public video caption before copying.');break;}}copyValue(target.value,b,target);break;}
case 'assist':if(arg==='plan'&&x&&M.businessMarketingFocus(x))businessBudgetShow(x);else assistant(arg);break;case 'business-budget-guide':if(modal?.businessBudgetCampaign===x?.id&&await close())assistant('plan');break;case 'choose-ai':runAI();break;
case 'back-advice':assistant(modal.action,modal.previous,modal.source,modal.savedId);break;
case 'provider':{const m=modal;assistant(m.action,m.previous,m.source,m.savedId);runAI();break;}
case 'ai-run':runAI(arg||writing()[0]);break;case 'free-advice':if(await studioConfirm('Replace the displayed guidance with the free guide?'))assistant(modal.action,undefined,'Free guide',modal.savedId);break;
case 'copy-advice':copyValue(root.querySelector('[name="advice-text"]').value,b);break;
case 'external-prompt':{const action=modal.action;show('Copy an AI prompt',`<p>Open ChatGPT or another assistant and paste this prompt. Check what you share and verify any results.</p>${area('Prompt','external-prompt',M.prompt(x,brand(),action),'readonly rows="9"')}<a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT ↗</a>`,btn('Copy prompt','copy-prompt','primary')+btn('Back to free guide','assist:'+action));break;}
case 'copy-prompt':copyValue(root.querySelector('[name="external-prompt"]').value,b);break;
case 'save-advice':{const value=root.querySelector('[name="advice-text"]').value.trim();if(!value){studioAlert('Enter some advice first.');return;}const data={action:modal.action,title:M.titles[modal.action],source:modal.source,text:value.slice(0,16000),date:M.today()};const old=x.advice.find(z=>z.id===modal.savedId);if(old)Object.assign(old,data);else{if(x.advice.length>=100){studioAlert('Advice limit reached. Remove older advice first.');return;}x.advice.push({...data,id:M.id()});}close(true);change();const n=M.next(x);show('Advice added to your campaign','<p>Find your saved advice under Campaign plan, advice &amp; checklist. Saving advice does not complete a task.</p>'+(n?'<p><strong>Next recommended action:</strong> '+e(M.guidedNext(x,n.id).title)+'</p>':''),(n?btn('Guide me to the next action','guide:'+n.id,'primary'):'')+btn('Continue campaign','close',n?'':'primary'));break;}
case 'advice':{const d=x.advice.find(z=>z.id===arg);if(d)assistant(d.action,d.text,d.source,d.id);break;}
case 'remove-advice':if(await studioConfirm('Remove this saved advice?')){x.advice=x.advice.filter(z=>z.id!==modal.savedId);close(true);change();}break;
case 'advice-draft':{const value=root.querySelector('[name="advice-text"]').value;if(await studioConfirm('Open this guidance as an unapproved promotional draft?'))draftForm('AI / guide draft',{text:value,approved:false});break;}
case 'finish':finishStage(arg);break;
case 'reopen':delete x.done[arg];change();break;case 'save-continue':retryContinuation();break;case 'save-return':saveContinuation=null;close(true);break;case 'retry':if(saveRetryBlocked())break;if(modal?.saveRecovery)retryContinuation();else save();break;case 'export':exportData();break;}});
root.addEventListener('focusin',ev=>{const item=ev.target.closest('.ms-guided-field');if(!item)return;const form=item.closest('form');form?.querySelectorAll('.ms-guided-field.current').forEach(el=>el.classList.remove('current'));item.classList.add('current');});
function invalidateWebsiteResults(){
 if(!modal?.websiteLink)return;
 modal.websiteRows=[];modal.websiteLink='';modal.websitePage=0;modal.websiteCanNext=false;
 root.querySelector('#ms-website-results').replaceChildren();
 root.querySelector('#ms-website-status').textContent='Search again to see matching content.';
}
root.addEventListener('input',ev=>{if(ev.target.matches('[data-facebook-tag-label]'))return;if(ev.target.form?.id==='ms-dex-schedule'&&modal?.dexSchedule?.weekly){dexWeekBufferInvalidate(ev.target.form,modal.dexSchedule);return;}if(ev.target.form?.id==='ms-dex-week-approval')return;if(ev.target.form?.id==='ms-splash-form'&&ev.target.name==='splashBackground'){ev.target.form.elements.themeColour.checked=false;renderSplashColour(ev.target.form);return;}if(ev.target.matches('[data-dex-week-edit]')){ev.target.form.dataset.edited='1';const preview=ev.target.closest('.ms-dex-caption-card')?.querySelector('[data-dex-week-preview]');if(preview)preview.textContent=ev.target.value;}if(ev.target.closest('#ms-website-import')&&ev.target.tagName==='INPUT')invalidateWebsiteResults();if(ev.target.id==='ms-flow-campaign-search'){updateFlowCampaignChoices(ev.target.value);return;}if(ev.target.id==='ms-library-search'){libraryQuery=ev.target.value;updateMobileLibrary();return;}if(ev.target.id==='ms-campaign-search'){campaignQuery=ev.target.value;updateCampaignCards();return;}if(ev.target.id==='ms-studio-search'){studioQuery=ev.target.value;updatePhoneStudio();return;}if(ev.target.id==='ms-help-search'){helpQuery=ev.target.value;updateHelpSearch();return;}if(ev.target.closest('#ms-music-tools')){if(['videoCaption','videoApproved','musicSceneBrief'].includes(ev.target.name)){const f=ev.target.closest('form');f.dataset.edited='1';if(ev.target.name==='videoCaption'){f.elements.videoApproved.checked=false;f.elements.approved.checked=false;instagramDraw();}}updateWizardGuide();return;}const f=ev.target.closest('.ms-dialog form,#ms-results-form,#ms-settings-form,#ms-training-form,#ms-website-preferences,#ms-creation-preferences,#ms-publishing-preferences');if(f){if(f.id==='ms-dex-caption-batch'){if(ev.target.matches('[data-dex-caption]'))dexUpdateBatchCaption(ev.target,f);return;}f.dataset.edited='1';if(f.id==='ms-settings-form'&&['palette','accent','background','textColour','sections'].includes(ev.target.name))previewStudioSettings(f,ev.target.name);if(ev.target.matches('[data-choice-picker],[data-multi-value],[data-multi-custom],[data-multi-remember]'))return;if(['ms-draft-form','ms-rel-draft-form'].includes(f.id)&&ev.target.name==='text')f.elements.approved.checked=false;if(modal?.instagram&&f.id==='ms-draft-form'&&ev.target.name!=='approved'){f.elements.approved.checked=false;if(ev.target.name==='videoCaption'&&f.elements.videoApproved)f.elements.videoApproved.checked=false;if(ev.target.name==='text'){const status=f.querySelector('[data-smart-status]');if(status)status.textContent='Your edited wording is shown in the live preview.';f.querySelector('[data-writing-details]')?.remove();clearRecovery(status,'ai');}if(['postTheme','postFormat','postImageMode','postImageFit','postImageBrief','postAlt'].includes(ev.target.name))modal.igProjectSaved=false;instagramDraw();if(['postTheme','postFormat','postImageMode','postImageFit','postPhase'].includes(ev.target.name))invalidateRenderedVideo('Artwork or release phase changed.',modal);}if(f.id==='ms-draft-form')updateWizardGuide();if(f.id==='ms-cross-platform'&&modal?.crossCandidate&&ev.target.name==='text'){const host=f.querySelector('.ms-cross-checks');if(host)host.outerHTML=crossChecks(modal.crossCandidate,ev.target.value);}if(f.id==='ms-cross-multiple'&&modal?.crossCandidates&&/^caption\d+$/.test(ev.target.name)){const i=Number(ev.target.name.slice(7)),host=ev.target.closest('[data-cross-index]')?.querySelector('.ms-cross-checks');if(host&&modal.crossCandidates[i])host.outerHTML=crossChecks(modal.crossCandidates[i],ev.target.value);}if(f.id==='ms-quick-post'){const preview=f.querySelector('#ms-quick-caption');if(preview){const old=modal.quickLink||'',next=f.elements.link.value.trim(),caption=f.elements.text.value;preview.textContent=M.captionLinkChange(caption,old,next).text;}}if(f.id==='ms-marketing-campaign')marketingCampaignPreview();if(f.id==='ms-training-form')trainingPreview();if(f.id==='ms-contact-form')previewFit(f);if(f.id==='ms-art-form'){if(artSession)artSession.projectSaved=false;artDraw();}if(f.id==='ms-opp-search-form'){const link=f.querySelector('#ms-opp-link');if(link)link.href='https://www.google.com/search?q='+encodeURIComponent(f.elements.query.value);}}});
// Reveal any folded field that needs attention before the browser focuses it.
root.addEventListener('invalid',ev=>{
 const field=ev.target;
 if(!field.closest('#ms-flow-new,#ms-flow-platforms'))return;
 for(let panel=field.closest('details');panel;panel=panel.parentElement.closest('details'))panel.open=true;
},true);
root.addEventListener('change',async ev=>{const t=ev.target;if(t.form?.id==='ms-launch-brand'&&t.name==='businessSetupMode'){changeLaunchBrandMode(t.form);return;}if(t.form?.id==='ms-launch-appearance'){if(t.name==='applyPreset'||t.name.startsWith('business'))updateBusinessLook(t.form,t.name);if(t.name==='defaultLogoId'&&t.value)t.form.elements.logoMode.value='keep';if(['logo','logoMode','defaultLogoId','splashFile','splashMode'].includes(t.name))updateBusinessPreview(t.form);return;}if(t.form?.id==='ms-splash-form'&&t.name==='themeColour'){renderSplashColour(t.form);return;}if(t.form?.id==='ms-install-icon'){t.form.querySelector('[data-icon-status]').textContent='';previewInstallIcon(t.form);return;}if(t.form?.id==='ms-settings-form'&&t.name==='defaultLogoId')brandSettingsLogo();if(t.id==='ms-campaign-picker'){
 campaignPicker=t.value;
 const custom=campaignPicker==='custom',field=root.querySelector('#ms-campaign-custom');
 field.hidden=!custom;
 if(campaignPicker.startsWith('id:'))campaignFilter='all';
 updateCampaignCards();
 if(custom)field.querySelector('input').focus();
 return;
 }if(t.closest('#ms-dex-schedule')&&/^(account|due)\d+$/.test(t.name)){dexTimeHint(Number(t.name.match(/\d+$/)[0]));return;}if(['timing','channel'].includes(t.name)&&t.closest('#ms-publishing-post'))updateScheduleTiming(t.closest('form'));if(t.closest('#ms-website-import')&&t.name==='collection'){root.querySelector('#ms-website-custom').hidden=t.value!=='Custom content';invalidateWebsiteResults();}if(t.name==='sourceArtwork'&&t.closest('#ms-marketing-campaign')){root.querySelector('#ms-source-art-options').hidden=t.value==='none';root.querySelector('#ms-source-art-file').hidden=t.value!=='upload';}if(t.closest('#ms-marketing-campaign'))marketingCampaignPreview();if(t.name==='platform'&&t.closest('#ms-cross-multiple')){if(!t.checked&&modal?.crossMedia?.[Number(t.value)]==='error')delete modal.crossMedia[Number(t.value)];crossMultipleUpdate(t.closest('form'));return;}if(t.name==='platform'&&t.closest('#ms-flow-platforms')){const f=t.closest('form'),chosen=Array.from(f.querySelectorAll('[name="platform"]:checked')).map(el=>el.value),guide=f.querySelector('#ms-platform-guide');if(guide){guide.dataset.guideState=chosen.length?'ready':'attention';guide.querySelector('strong').textContent=chosen.length?chosen.length+' platform'+(chosen.length===1?'':'s')+' selected':'Select your platforms';guide.querySelector('p').textContent=chosen.length?'Tap a tile to change your selection.':'Tap one or more tiles to choose where to post.';}const prepare=f.querySelector('#ms-flow-prepare');if(prepare)prepare.disabled=!chosen.length;return;}if(t.id==='ms-calendar-campaign'){calendarCampaignFilter=t.value;render();if(front)root.querySelector('#ms-calendar-campaign')?.focus({preventScroll:true});return;}if(t.id==='ms-studio-platform'){studioPlatform=t.value;updatePhoneStudio();return;}if(t.id==='ms-studio-campaign'){if(!state.campaigns.some(c=>c.id===t.value))return;current=t.value;studioFilter='all';studioPlatform='all';studioQuery='';render();return;}if(t.matches('[data-research-select]')){const n=root.querySelectorAll('[data-research-select]:checked').length,b=root.querySelector('#ms-research-save');if(b){b.textContent='Save selected leads ('+n+')';b.disabled=n===0;}return;}if(t.matches('[data-multi-value]')){multiCommit(t.closest('.ms-multi'));return;}if(t.matches('[data-choice-picker]')){choiceChanged(t);return;}if(t.closest('#ms-training-form'))trainingPreview();if(t.id==='ms-music-scene-file'){musicSceneUpload(t);return;}if(t.id==='ms-help-group'){helpGroup=t.value;updateHelpSearch();return;}if(t.id==='ms-library-filter'){libraryFilter=t.value;render();return;}if(t.id==='ms-music-file'){musicLoad(t);return;}if(t.id==='ms-footage-files'){footageUpload(t);return;}if(t.id==='ms-stock-query'){stockLinks();return;}if(t.id==='ms-stock-file'){stockFile(t);return;}if(t.id==='ms-video-performance'){stopMotionPreview(modal);autoMusicSummary();const form=t.closest('form');if(form)form.dataset.edited='1';return;}if(['ms-music-length','ms-music-start','ms-music-style','ms-music-intensity'].includes(t.id)){resetVideoPreviews(modal);if(['ms-music-length','ms-music-start'].includes(t.id))musicUpdateClip(modal,t.id==='ms-music-length');if(videoDirection()){if(t.id==='ms-music-intensity'){modal.music.direction.intensity=t.value;modal.music.directionSource='Custom direction';directionSummary();}else clearVideoDirection();}videoStyleDescription();const f=t.closest('form');if(f){f.dataset.edited='1';if(modal?.music?.blob){f.elements.videoApproved.checked=false;f.elements.approved.checked=false;invalidateRenderedVideo('Video settings changed.',modal);}}return;}if(['ms-instagram-upload','ms-instagram-camera'].includes(t.id)){instagramUpload(t);return;}if(t.id==='ms-finished-video'){finishedVideoLoad(t);return;}if(t.id==='ms-instagram-import'){instagramUpload(t,true);return;}if(t.id==='ms-art-bg'){artUpload(t,'background');return;}if(t.id==='ms-art-logo'){artUpload(t,'logo');return;}if(t.id==='ms-art-import'){artImport(t);return;}if(t.closest('#ms-art-form'))artDraw();if(t.closest('#ms-contact-form'))previewFit(t.closest('#ms-contact-form'));if(t.dataset.task&&c()){if(!await unsavedPage()){t.checked=!t.checked;return;}const x=c();x.checked[t.dataset.task]=t.checked;const step=M.taskList(x).find(z=>z.id===t.dataset.task)?.step;if(!t.checked&&step)delete x.done[step];change();if(t.checked&&step&&guidedHere(step))guide(M.steps.find(s=>s.id===step));}});
root.addEventListener('input',ev=>{if(ev.target.form?.id==='ms-dex-week-approval')return;if(ev.target.form?.id==='ms-splash-form'&&ev.target.name==='splashBackground'){ev.target.form.elements.themeColour.checked=false;renderSplashColour(ev.target.form);return;}
 const form=ev.target.closest('#ms-flow-new,#ms-flow-platforms');
 if(!form)return;
 const timing=form.querySelector('[data-flow-timing]'),basics=form.querySelector('[data-flow-basics]');
 const day=M.offsetDate(form.elements.date.value,0);
 if(timing)timing.textContent=(day?date(day):'Choose a day')+' · Not scheduled';
 if(basics)basics.textContent=(day?date(day):'Choose a date')+' · '+(form.elements.link.value.trim()?'Link added':'No link added');
});
root.addEventListener('invalid',ev=>{
 if(!ev.target.closest('#ms-flow-new,#ms-flow-platforms'))return;
 const details=ev.target.closest('details');if(details)details.open=true;
},true);
root.addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,d=Object.fromEntries(new FormData(f)),x=c();switch(f.id){
case 'ms-shop-tracking-report':{const campaign=state.campaigns.find(c=>c.id===modal?.shopTrackingCampaign);if(shopTrackingAvailable(campaign))await shopCampaignTrackingOpen(campaign,Number(d.days),d.source);break;}
case 'ms-business-budget':await saveBusinessBudget(f);break;
case 'ms-dex-week-approval':await dexWeekApproveSave(f);break;case 'ms-dex-week-queue':await dexWeekQueueSave(f);break;case 'ms-dex-caption-batch':await dexSaveBatch(f);break;case 'ms-dex-review':await dexApprove(f,ev.submitter?.value==='buffer');break;case 'ms-dex-schedule':await dexSend(f,f.hasAttribute('data-week-mobile')&&!modal?.dexSchedule?.checked);break;case 'ms-autopilot':await applyAutopilot(f);break;case 'ms-dex-shop-search':{
 const opts=modal?.autopilotOptions,query=String(d.query||'').trim().slice(0,100);
 if(query&&opts&&selectedNativeShop()&&!opts.weekPick&&!opts.ids?.length&&!modal.autopilotBusy&&await close(true))await autopilotOpen({...opts,shopQuery:query,repeatDue:null});break;
}case 'ms-native-shop':if(!modal?.websiteBusy)await nativeShop(1,d.query,d.visibility,d.category);break;case 'ms-website-import':await websiteSearch(f,d);break;case 'ms-marketing-campaign':await saveMarketingCampaign(f);break;case 'ms-marketing-assistant':{if(marketingVoice){stopMarketingVoice('Review the captured words, then continue.');return;}if(!d.query.trim())return;delete f.dataset.edited;marketingAnswer(d.query.trim());break;}case 'ms-marketing-followup':{if(marketingVoice){stopMarketingVoice('Review the captured words, then continue.');return;}if(!d.reply.trim()||!modal?.marketingPlan)return;const p=M.marketingFollowup(modal.marketingPlan,d.reply,state.campaigns),q=modal.marketingQuery;delete f.dataset.edited;marketingAnswer(d.reply.trim(),p,'',q);break;}case 'ms-flow-new':{if(!d.name.trim()||!M.offsetDate(d.date,0)||d.link&&!safeUrl(d.link)||state.campaigns.length>=100){studioAlert('Check the name, date and link, or the campaign limit.');return;}const x=M.newCampaign(identityForNewCampaign({...d,name:d.name.trim(),type:d.type||'Music release',genre:d.genre||'',audience:d.audience||'',goal:d.goal||'Awareness',budget:d.budget||'0'}));state.campaigns.push(x);current=x.id;state.welcome=true;const requested=modal?.assistantPlatforms||[],quick=modal?.quickNew===true;close(true);await confirmedChange(()=>flowPlatforms(x.id,quick,requested));break;}case 'ms-flow-platforms':{if(!x||modal?.flowCampaign!==x.id)return;const prefs=savedCreationDefaults(),kinds=new FormData(f).getAll('platform'),quick=modal.quickCreate===true,posts=M.promotionBatch(x,brand(),{...d,kinds,defaults:prefs});if(!posts.length||x.drafts.length+posts.length>100){f.querySelector('#ms-flow-status').textContent='Choose at least one platform and a valid date. Check the draft limit.';return;}if(busy||dirty||err||publishingBusy)return;state.creationDefaults=M.creationDefaults({...savedCreationDefaults(null),platforms:kinds});x.drafts.push(...posts);delete x.checked.c1;delete x.done.content;const arg=x.id+'|'+posts[0].batchId;close(true);await confirmedChange(async()=>{if(!quick){openFlowBatch(arg);return;}current=x.id;activeBatch=posts[0].batchId;go('batch');if(!calendarBusy)await calendarLoad();if(view==='batch'&&current===x.id&&activeBatch===posts[0].batchId&&!modal&&calendarLoaded&&!calendarLimited&&!calendarBusy&&!calendarRecords.some(r=>r.campaign===x.id&&r.draft===posts[0].id)){instagramForm(posts[0],posts[0].kind,true);modal.phoneIndividual=true;}});break;}case 'ms-manual-plan':await saveManualPlan(f,d);break;case 'ms-cross-platform':await saveCrossPlatform(f,d);break;case 'ms-cross-multiple':await saveCrossMultiple(f);break;case 'ms-quick-post':await saveQuickPost(f,{...d,quickPublish:ev.submitter?.name==='quickPublish'?'yes':''});break;case 'ms-reuse-form':await applyReuse(f);break;case 'ms-weekly-form':{const w=weeklyData(),note=String(d.note||'').trim();if(modal?.weeklyWeek!==w.start||!note){studioAlert('Enter a focus for the current week. Reopen the review if the week changed.');return;}const rows=Array.isArray(state.weeklyReviews)?state.weeklyReviews:[];state.weeklyReviews=[{week:w.start,date:M.today(),note:note.slice(0,500)},...rows.filter(r=>r.week!==w.start)].sort((a,b)=>b.week.localeCompare(a.week)).slice(0,52);close(true);change();break;}
case 'ms-launch-brand':await launchBrandNext(f,d);break;case 'ms-launch-appearance':await launchBrandSave(f,d);break;
case 'ms-launch-channels':{if(modal?.launchStep!=='channels')break;const social=!!d.social,email=!!d.email;await launchSaveStep(social?'social':email?'email':'finish',{social,email,socialMode:social?launchProgress().socialMode:''});break;}
case 'ms-launch-buffer':await launchBufferCheck(f,d);break;
case 'ms-launch-org':if(launchAccounts?.orgs?.some(o=>o.id===d.org))await launchBufferCheck(null,{},d.org);break;
case 'ms-publishing-key':publishingConnect(f,d);break;case 'ms-publishing-org':publishingLoadOrg(f,d);break;case 'ms-publishing-post':submitPublishing(f,d);break;
case 'ms-art-form':{const d=artValues();if(!d||!d.headline.trim()){artStatus('Enter a headline first.');return;}if(!Array.isArray(x.artworks))x.artworks=[];const old=x.artworks.find(z=>z.id===artSession.id);if(!old&&x.artworks.length>=30){artStatus('Design limit reached. Export or remove older designs.');return;}if(mediaSaving||artSession.loading)return;if(artSession.loadError){artStatus('A saved image could not be restored. Close and reopen the design before saving, so its original layers remain protected.');return;}const session=artSession;mediaSaving=true;lockMediaForm(f,true);artStatus('Saving your design and artwork privately…');try{const backgroundId=await persistArtLayer(session,'background'),logoId=await persistArtLayer(session,'logo');if(artSession!==session)return;const record={design:d,backgroundId,logoId};if(old)Object.assign(old,record);else{x.artworks.push({id:M.id(),...record});session.id=x.artworks.at(-1).id;}for(const key of ['background','logo']){session[key+'StoredId']=record[key+'Id'];session[key+'StoredData']=session[key+'Data'];}session.projectSaved=true;delete f.dataset.edited;await save();artStatus(err?'Artwork stored, but campaign saving failed. Retry saving before leaving.':'Design and artwork saved to your campaign.');}catch(ex){artStatus(ex.message+' Your previous saved design is unchanged.');}finally{mediaSaving=false;if(f.isConnected)lockMediaForm(f,false);}break;}
case 'ms-opp-search-form':opportunityWeb(f,d);break;
case 'ms-opp-form':{const url=safeUrl(d.url),validDate=v=>M.offsetDate(v,0)&&v<=M.today(),kind=M.opportunityKindsFor(x).find(k=>k.title===d.kindTitle)?.id;if(!url||!kind||!d.verified||!d.evidence.trim()||!d.title.trim()||!validDate(d.reviewedOn)||(d.sourceDate&&!validDate(d.sourceDate))){studioAlert('Check the source, evidence and review dates before saving.');return;}const old=x.opportunities.find(o=>o.id===modal.oppId),key=M.profileKey(url);if(x.opportunities.some(o=>o.id!==old?.id&&M.profileKey(o.url)===key&&o.kind===kind)){studioAlert('This source is already saved in this category.');return;}const data={title:d.title.trim(),url,kind,evidence:d.evidence.trim(),reviewedOn:d.reviewedOn,sourceDate:d.sourceDate};if(old)Object.assign(old,data);else{if(x.opportunities.length>=100){studioAlert('Opportunity limit reached.');return;}x.opportunities.push({...data,id:M.id()});}const saved=old||x.opportunities.at(-1);close(true);change();if(!saved.action)show('Opportunity saved','<p>Would you like to turn this into a practical marketing task?</p>',btn('Turn into a task','opp-task:'+saved.id,'primary')+btn('Later','close'));break;}
case 'ms-opp-task-form':{const o=x.opportunities.find(z=>z.id===modal.oppId);if(!o||!d.action.trim()||!M.offsetDate(d.due,0)){studioAlert('Enter an action and valid date.');return;}if(o.action!==d.action.trim()||o.due!==d.due){delete x.checked['opp-'+o.id];delete x.done.content;}o.action=d.action.trim();o.due=d.due;close(true);change();break;}
case 'ms-search-form':searchWeb(f,d);break;
case 'ms-training-form':{const t=trainingState(),r=T.advance(t,d);if(r.error){root.querySelector('#ms-training-error').textContent=r.error;return;}state.training=r.state;change();if(!r.state.finished)trainingHelp();else show('Congratulations — training complete','<p>You have worked through the fictional campaign from planning to results. Start your first real campaign whenever you are ready.</p>',btn('See my training summary','close','primary'));break;}
case 'ms-research-audience':{const audience=String(d.audience||'').trim();if(!x||!audience||audience.length>600){studioAlert('Choose at least one focused audience.');return;}if(audience!==x.audience){if(x.contacts.length&&!await studioConfirm('Change the audience? Previous contacts stay saved, but their audience fit must be checked again before shortlisting or outreach.'))return;x.audience=audience;for(const p of x.contacts){if(M.assess(p).blocked||['background','submission','deferred','rejected'].includes(p.reviewDecision))continue;p.fit={...p.fit,audience:'Not checked'};p.shortlisted=false;if(!p.reviewDecision)p.reviewDecision='potential';for(const draft of x.drafts)if(draft.contactId===p.id)draft.approved=false;}delete x.checked.r2;delete x.done.research;}close(true);await confirmedChange(()=>go('research'));break;}
case 'ms-campaign-form':if(!d.genre?.trim()||!d.audience?.trim()){studioAlert('Choose at least one genre and one target audience.');return;}if(!M.offsetDate(d.date,0)||d.link&&!safeUrl(d.link)){studioAlert('Enter a valid date and public http/https link, or leave the link empty.');return;}if(modal?.campaignId&&x){if(M.nativeProductId(x.nativeProductId)&&d.link!==x.link)x.shopLinkHistory=M.shopLinkHistory(x,d.link);Object.assign(x,d);close(true);change();}else{if(state.campaigns.length>=100){studioAlert('Campaign limit reached.');return;}const p=M.newCampaign(identityForNewCampaign(d));state.campaigns.push(p);current=p.id;state.welcome=true;close(true);view='overview';change();assistant('plan');}break;
case 'ms-rel-draft-form':{const p=contactById(modal.relationshipId);if(!M.canOutreach(p)||!M.outreachKinds.includes(d.kind)||!d.text.trim()){studioAlert('Check contact preferences and enter a message.');return;}if(d.approved&&M.outreachMessageIssue(d.text)){studioAlert(M.outreachMessageIssue(d.text));return;}const old=modal.relationshipDraftId?x.drafts.find(z=>z.id===modal.relationshipDraftId&&z.contactId===p.id):null;if(modal.relationshipDraftId&&!old){studioAlert('This saved message is no longer available.');return;}if(!old&&x.drafts.length>=100){studioAlert('Draft limit reached.');return;}const message={kind:'Creator outreach — '+p.name,text:d.text.trim().slice(0,6000),approved:!!d.approved,contactId:p.id,outreachKind:d.kind,outreachPersonal:String(d.personal||'').slice(0,600)};if(old)Object.assign(old,message);else x.drafts.push({id:M.id(),...message});close(true);await confirmedChange(()=>relationship(p));break;}
case 'ms-rel-log-form':{const p=contactById(modal.relationshipId);if(!p||!M.communicationKinds.includes(d.kind)||!M.offsetDate(d.date,0)||d.date>M.today()||!d.text.trim()){studioAlert('Check the activity details.');return;}if(!Array.isArray(p.history))p.history=[];if(p.history.length>=100){studioAlert('Activity limit reached. Export a backup before removing records.');return;}p.history.push({id:M.id(),kind:d.kind,date:d.date,text:d.text.trim().slice(0,2000)});if(d.kind==='Opt-out received'){p.permission='Do not contact';p.shortlisted=false;p.stage='Not proceeding';delete p.followup;delete x.checked['follow-'+p.id];for(const draft of x.drafts)if(draft.contactId===p.id)draft.approved=false;}else if(!M.assess(p).blocked){if(d.kind==='Message sent'&&['Identified','Reviewed'].includes(p.stage))p.stage='Contacted';if(d.kind==='Reply received'&&['Identified','Reviewed','Contacted'].includes(p.stage))p.stage='Replied';}relBack(p);break;}
case 'ms-rel-follow-form':{const p=contactById(modal.relationshipId);if(!M.canOutreach(p)||!M.offsetDate(d.followup,0)){studioAlert('Check contact preferences and date.');return;}if(['Agreed','Published'].includes(p.stage)){studioAlert('This contact no longer needs a follow-up reminder.');return;}if(p.followup!==d.followup||x.checked['follow-'+p.id]){p.followup=d.followup;delete x.checked['follow-'+p.id];delete x.done.outreach;}close(true);await confirmedChange(()=>relationship(p));break;}
case 'ms-rel-deal-form':{const p=contactById(modal.relationshipId),fee=d.fee===''?'':Number(d.fee);if(!p||!M.collaborationStages.includes(d.stage)||!d.deliverables.trim()||!M.offsetDate(d.due,0)||(fee!==''&&(!Number.isFinite(fee)||fee<0||fee>1000000))){studioAlert('Check the collaboration details.');return;}if(['Agreed externally','Delivered'].includes(d.stage)&&(!d.terms.trim()||!d.reference.trim()||!await studioConfirm('Confirm this arrangement was agreed externally. This does not create a contract or authorise a payment.'))){studioAlert('Enter the agreed terms and external reference before recording an agreement.');return;}if(!Array.isArray(p.collaborations))p.collaborations=[];const old=p.collaborations.find(r=>r.id===modal.dealId);if(!old&&p.collaborations.length>=30){studioAlert('Collaboration limit reached.');return;}const data={stage:d.stage,deliverables:d.deliverables.trim().slice(0,1500),fee:fee===''?'':Math.round(fee*100)/100,due:d.due,terms:d.terms.trim().slice(0,2000),reference:d.reference.trim().slice(0,300)};if(old)Object.assign(old,data);else p.collaborations.push({...data,id:M.id()});relBack(p);break;}
case 'ms-contact-form':{const data=contactData(f);if(!safeUrl(data.url)){studioAlert('Enter a valid public http or https URL.');return;}if(data.reviewedOn&&(!M.offsetDate(data.reviewedOn,0)||data.reviewedOn>M.today())){studioAlert('Choose a valid review date no later than today.');return;}const inQueue=modal.leadQueue===true;const old=x.contacts.find(p=>p.id===modal.contactId),key=M.profileKey(data.url);if(M.restrictedContactSource(state.campaigns,data.url)&&data.permission!=='Do not contact'){studioAlert('This source has a recorded do-not-contact restriction in your workspace. Keep that restriction.');return;}if(key&&x.contacts.some(p=>p.id!==old?.id&&M.profileKey(p.url)===key)){studioAlert('This source is already in your campaign. Review the existing contact instead.');return;}if(old){if(old.followup!==data.followup){delete x.checked['follow-'+old.id];if(data.followup)delete x.done.outreach;}Object.assign(old,data);old.sourceLead=false;if(inQueue&&old.reviewDecision==='potential'&&M.assess({...old,reviewDecision:undefined}).reviewed)delete old.reviewDecision;if(!M.assess(old).candidate)old.shortlisted=false;if(!M.canOutreach(old)){for(const draft of x.drafts)if(draft.contactId===old.id)draft.approved=false;}}else{if(x.contacts.length>=200){studioAlert('Contact limit reached.');return;}x.contacts.push({...data,id:M.id(),shortlisted:false});}close(true);change();const saved=old||x.contacts.at(-1);if(inQueue){leadReviewSaved(saved);break;}if(M.assess(saved).candidate&&!saved.shortlisted)show('This looks like a strong match','<p>Your checks indicate a good potential fit. Would you like to shortlist this creator for your campaign? No message will be sent.</p>',btn('Add to shortlist','shortlist:'+saved.id,'primary')+btn('Not now',guidedHere('research')?'guide:research':'close'));else if(guidedHere('research'))guide(M.steps.find(s=>s.id==='research'));break;}
case 'ms-draft-form':{if(modal?.instagram&&d.approved){const issue=M.captionIssue(isMusicKind(modal.kind)?d.videoCaption:d.text,d.postPhase);if(issue){f.elements.approved.checked=false;if(f.elements.videoApproved)f.elements.videoApproved.checked=false;studioAlert(issue+' Your draft has not been approved or sent.');return;}}const wizard=modal?.wizard,saveLater=wizard?.saveLater===true;if(wizard){if(wizardBusy()||!wizardValidate(f))return;if(!saveLater&&wizard.parts[wizard.index]!=='review'){wizardMove(1);return;}if(!saveLater&&(!f.elements.approved.checked||(isMusicKind(modal.kind)&&!(modal.music?.blob&&!modal.music.footageDirty&&f.elements.videoApproved.checked&&f.elements.videoCaption.value.trim())))){f.querySelector('#ms-wizard-status').textContent='Please confirm you have checked the finished content and rights, or choose Save for later.';return;}}if(modal?.footagePreparing||modal?.videoImporting||modal?.music?.controller||modal?.music?.loading||modal?.sceneBusy||modal?.musicRestoring)return;const old=x.drafts.find(p=>p.id===modal.draftId),data={kind:modal.kind,text:d.text,approved:!!d.approved,resumeStep:saveLater?wizard.parts[wizard.index]:''};if(modal.instagram){if(d.postLink&&!M.instagramLink(d.postLink)){studioAlert('Enter a valid public http or https destination URL, or leave it blank.');return;}if(mediaSaving||modal.igLoading||artBusy)return;if(!old&&x.drafts.length>=100){studioAlert('Draft limit reached.');return;}if(old?.contactId&&!M.canOutreach(contactById(old.contactId))){studioAlert('Contact is restricted.');return;}if(isMusicKind(modal.kind)&&d.approved&&modal.music?.footageDirty){studioAlert('Create a new video using the changed media or settings before approving it. You can save for later.');return;}data.post=instagramValues(f);const ref=modal,s=root.querySelector('#ms-wizard-status')||root.querySelector('#ms-instagram-image-status');mediaSaving=true;clearRecovery(s,'media-save');lockMediaForm(f,true);s.textContent='Saving your private artwork and draft…';try{data.imageId=await savePostImage(ref,f);data.imageModel=ref.igData?String(ref.igModel||'').slice(0,80):'';if(modal!==ref)return;Object.assign(data,await saveMusicAssets(ref,f,s));if(modal!==ref)return;}catch(ex){s.textContent='Your draft has not been saved.';recoveryInline(s,'media-save',ex.message);return;}finally{mediaSaving=false;if(f.isConnected)lockMediaForm(f,false);}}const publishAfter=!!ev.submitter?.hasAttribute('data-publish-after')&&!!data.approved&&!saveLater,packageGuided=modal.packageGuided===true,individual=modal.phoneIndividual===true,simplePhoto=modal.simplePhoto===true,savedId=old?.id||M.id();if(old){if(old.manualHandoffAt){studioAlert('Resolve the phone handover before editing this draft. Use a separate version for new content.');return;}if(old.contactId&&!M.canOutreach(contactById(old.contactId))){studioAlert('Contact is restricted.');return;}Object.assign(old,data);if(!M.postReady(old))delete old.manualReminderAt;}else{if(x.drafts.length>=100){studioAlert('Draft limit reached.');return;}x.drafts.push({...data,id:savedId,...(modal.dexNewDraft?{dexBackground:true}:{})});}const savedBatch=x.drafts.find(z=>z.id===savedId);if(savedBatch?.batchId){savedBatch.batchWaiting=false;M.seedBatch(x,brand(),savedBatch);}if(individual&&!M.postReady(x.drafts.find(z=>z.id===savedId))){delete x.checked.c1;delete x.done.content;}const paused=front&&saveLater&&M.savedDraftStep(savedBatch);
const weeklyResume=modal.weeklyResume===true&&view==='weekly';
const afterSave=next=>confirmedChange(()=>{if(paused)rememberPausedPost(x.id,savedId);next?.();});
close(true);if(publishAfter&&M.postReady(savedBatch)){await afterSave(()=>front&&!simplePhoto?openPreferredPublishing(x.id+'|'+savedId):publishingChoice(x.id+'|'+savedId));}else if(savedBatch?.batchId&&view==='batch'){const groupKey=x.id+'|'+savedBatch.batchId;if(data.approved&&['Dex weekly drafts','Dex shop suggestion'].includes(savedBatch.batchLabel))await afterSave(()=>dexReviewedPost(groupKey+'|'+savedId));else await afterSave(()=>openFlowBatch(groupKey));}else if(individual){await afterSave(()=>{const saved=x.drafts.find(z=>z.id===savedId),ready=M.postReady(saved);
if(weeklyResume&&!ready){show('Draft saved for later',`<p>Saved${paused?' at '+e(M.savedDraftStep(saved)):''}. You can pick it up again in Dex’s weekly review. Nothing has been published.</p>`,
btn('Back to weekly review','close','primary')+btn('Resume editing','dex-week-draft:'+x.id+'|'+savedId,'quiet'),{lesson:false,simpleGuide:true,mobileSheet:front});return;}
show(ready?'Post approved and saved':'Draft saved for later',`<p>${ready?'Your approved post is ready for the next action.':paused?'Saved at '+M.savedDraftStep(saved)+'. Return from Today on this device or find it in Content.':'Your draft is saved. You can return to finish it whenever you are ready.'} Nothing has been published.</p>`,(ready?btn('Choose how to publish','publish-choice:'+x.id+'|'+savedId,'primary')+btn('View saved post','phone-preview:'+savedId,'quiet'):front?btn('Resume editing','resume-saved-draft:'+x.id+'|'+savedId,'primary')+btn('View saved post','phone-preview:'+savedId,'quiet'):btn('View saved post','phone-preview:'+savedId,'primary'))+(ready?crossPlatformButton(x,saved):'')+(ready&&M.reuseTargets(x,saved,brand()).length?btn('Adapt for other platforms','reuse-post:'+savedId,'quiet'):'')+(weeklyResume?btn('Back to weekly review','close','text-link'):btn(paused?'Back to Today':'Return to Content Studio',paused?'nav:home':'nav:studio','text-link')),{lesson:false,simpleGuide:true});});}else if(packageGuided){await afterSave(()=>{const pending=M.pendingPackage(x),ready=!pending.some(z=>z.id===old?.id),next=pending.find(z=>z.id!==old?.id);show(ready?'Draft approved and saved':'Draft saved for later',`<p>${ready?'Your review is saved.':'Your draft still needs review.'} ${pending.length} prepared draft(s) still need attention.</p>${next?'<p>Next: <strong>'+e(next.kind)+'</strong></p>':''}`,next?(ready&&M.reuseTargets(x,old,brand()).length?btn('Adapt this post for other platforms','reuse-post:'+old.id,'primary')+btn('Continue to next draft','package-skip:'+old.id,'text-link'):btn('Continue to next draft','package-skip:'+old.id,'primary'))+btn('Pause review','close','text-link'):ready?(M.promotionReviewReady(x)&&M.guidedNext(x,'content').taskId==='c1'?btn('Confirm promotion is ready','guided-confirm:content','primary'):btn('Continue campaign','guide:content','primary')):btn('Return to promotion','close','primary'),{lesson:false,simpleGuide:true});});}else if(guidedHere('content'))await afterSave(()=>guide(M.steps.find(s=>s.id==='content')));else if(paused)await afterSave(()=>render());else await change();break;}
case 'ms-experiment-form':{if(!x||modal?.experimentCampaign!==x.id||!modal.experimentBaseline||!d.action.trim())return;x.experiment={baseline:modal.experimentBaseline,action:d.action.trim().slice(0,1000),created:M.today()};close(true);change();break;}
case 'ms-measurement-form':{const error=validMeasurement(d);if(error||!d.label.trim()||!M.measured(d)){studioAlert(error||'Enter a label and at least one measured figure.');return;}if(!Array.isArray(x.measurements))x.measurements=[];const old=x.measurements.find(r=>r.id===modal.measurementId);if(!old&&x.measurements.length>=100){studioAlert('Result limit reached.');return;}if(old)Object.assign(old,{...d,complete:d.complete||''});else x.measurements.push({...d,complete:d.complete||'',id:M.id()});close(true);change();break;}
case 'ms-setup-form':setupSave(f,d);break;
case 'ms-results-form':{const error=validMeasurement(d);if(error||(d.target!==''&&(M.metric(d.target)===null||!Number.isInteger(Number(d.target))||!['views','clicks','conversions'].includes(d.targetMetric)))){studioAlert(error||'Choose a target metric and a valid whole-number target.');return;}x.results={...d,complete:d.complete||''};delete f.dataset.edited;if(guidedHere('review'))await confirmedChange(()=>guide(M.steps.find(s=>s.id==='review')));else await change();break;}case 'ms-website-preferences':{if(busy||dirty||err)return;const raw=String(d.sourceWebsite||'').trim(),base=M.websiteBase(raw);if(raw&&!base){studioAlert('Enter a public HTTPS WordPress website address.');return;}state.sourceWebsite=base;delete f.dataset.edited;await confirmedChange(()=>show('Website address saved','<p>The importer will use this address next time.</p>',btn('Done','close','primary'),{lesson:false,simpleGuide:true}));break;}case 'ms-earlier-choices':await copyEarlierChoices(f);break;case 'ms-creation-preferences':{if(busy||dirty||err)return;state.campaigns=M.snapshotLegacyCampaigns(state);state.creationDefaults=M.creationDefaults({...d,platforms:new FormData(f).getAll('platform'),videoStyle:window.DTRMSMusic?.styles.includes(d.videoStyle)?d.videoStyle:'Liquid Chrome'});delete f.dataset.edited;await change();break;}case 'ms-publishing-preferences':{const prefs={};for(const key of ['instagram','facebook','tiktok','story'])prefs[key]=M.publishingPreference(Object.keys(M.publishingPlatformKeys).find(k=>M.publishingPlatformKeys[k]===key),d);if(state.businessProfile)state.businessPublishingSettings=M.rememberBusinessPublishing(state,M.publishingModeForPrefs(prefs),prefs);else state.publishingPrefs=prefs;delete f.dataset.edited;await confirmedChange(()=>show('Publishing preferences saved','<p>Your preferred method will be suggested next time. No post has been sent.</p>',btn('Done','close','primary'),{lesson:false,simpleGuide:true}));break;}case 'ms-install-icon':await saveInstallIcon(f,d);break;case 'ms-splash-form':await saveSplashArtwork(f,ev.submitter?.value==='remove');break;case 'ms-logo-upload':await saveLibraryLogo(f,d);break;case 'ms-settings-form':{if(d.brand!==state.brand||d.defaultLogoId!==state.defaultLogoId)state.campaigns=M.snapshotLegacyCampaigns(state);state.brand=d.brand;state.defaultLogoId=M.mediaCatalogue(state).some(r=>r.kind==='Logo'&&r.id===d.defaultLogoId)?d.defaultLogoId:'';state.studioTheme={accent:studioColour(d.accent),background:studioColour(d.background,'#f1f5f9'),text:studioColour(d.textColour,'#162333'),sections:d.sections==='brand'?'brand':'sections'};if(await change())updateInstallAppearance();break;}}});
root.addEventListener('keydown',async ev=>{if(root.querySelector('.ms-confirm-dialog'))return;if(ev.target.id==='ms-campaign-search'&&ev.key==='Enter'){ev.preventDefault();ev.target.blur();return;}if(ev.target.id==='ms-help-search'&&ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();if(helpQuery.trim())openHelpAnswer();return;}if(!modal)return;if(ev.key==='Escape'){ev.preventDefault();if(websiteQuickLook){closeWebsiteQuickLook();return;}void dismissStudioModal();}if(ev.key==='Tab'){const dialog=root.querySelector('#ms-modal .ms-dialog');if(!dialog)return;const nodes=[...dialog.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex],audio[controls],video[controls]')].filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[inert]')&&![...dialog.querySelectorAll('details:not([open])')].some(d=>d.contains(el)&&!d.querySelector(':scope > summary')?.contains(el)));if(!nodes.length){ev.preventDefault();dialog.querySelector('h2')?.focus();return;}const first=nodes[0],last=nodes[nodes.length-1],active=document.activeElement;if(ev.shiftKey&&(active===first||!nodes.includes(active))){ev.preventDefault();last.focus();}else if(!ev.shiftKey&&(active===last||!nodes.includes(active))){ev.preventDefault();first.focus();}}});
if(front){window.addEventListener('offline',()=>{connectionNote='';status();});window.addEventListener('online',()=>{connectionNote='Connection restored. Retry any interrupted save or action; nothing is published automatically.';status();});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')status();});}
window.addEventListener('beforeunload',ev=>{if(marketingVoice||busy||dirty||aiBusy||artBusy||mediaSaving||publishingBusy||modal?.shareBusy||modal?.music?.controller||modal?.videoImporting||modal?.footagePreparing||modal?.musicRestoring||modal?.igLoading||modal?.sceneBusy||adviceEdited()||root.querySelector('form[data-edited]')){ev.preventDefault();ev.returnValue='';}});document.addEventListener('visibilitychange',dexRepeatDue);render();if(cfg.launchWizard){const p=launchProgress();if(!p.done&&!p.paused&&(!state.campaigns.length&&!state.welcome||!!state.launchSetup&&!['business','brand','appearance'].includes(p.step)))launchShow();else if(state.campaigns.length)calendarLoad();}else if(guidedSetupActive()){go('setup');setupLoad();}else if(canConfigure?onboarding().stage!=='complete'||(!state.welcome&&!state.campaigns.length):!state.campaigns.length&&!state.welcome)welcome();else if(state.campaigns.length)calendarLoad();startAppUpdates();
})();
