(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.DTRMSModel=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const steps=[{id:'plan',title:'Plan your campaign',desc:'Choose what you are promoting and set your goal.'},{id:'research',title:'Find your audience',desc:'Discover suitable creators and promotional opportunities.'},{id:'content',title:'Prepare promotion',desc:'Create posts, briefs and outreach messages.'},{id:'outreach',title:'Contact & launch',desc:'Manage conversations and tick off your launch tasks.'},{id:'review',title:'Review results',desc:'Record results and decide what to improve.'}];
const stages=['Identified','Reviewed','Contacted','Replied','Agreed','Published','Not proceeding'];
const types=['Music release','Radio show','Merchandise','Education course','Mentoring','Other'];
// Local, editable presets: never configure credentials, publish content or
// change older campaigns merely because the workspace changes industry.
const businessPresets=[
 {id:'dtr',title:'Dark Trooper Recordings',sub:'Label, DJ releases, radio & education',icon:'dtr',accent:'#137855',background:'#e8f4ec',ink:'#16352e',splash:'#10392e',theme:'Jungle green',tone:'Energetic / underground',video:'Liquid Chrome',website:'https://darktrooperrecordings.co.uk/',types:['Music release','Radio show','Merchandise','Education course','Mentoring','Artist','Event','Other'],topics:['Drum & bass / jungle','Breakbeat','DJ mixing','Music production','Radio and broadcasting','Record label promotion','Music education','Mentoring'],audiences:['UK underground drum & bass and jungle fans','DJs and selectors','Radio and mix show listeners','Beginner DJs','Music course learners','Existing label followers','Merchandise customers'],goals:['Increase music streams','Increase radio show listeners','Increase course enrolments','Generate mentoring enquiries','Sell merchandise','Grow the mailing list'],cta:['Listen now','Listen to the show','Pre-save now','Explore the course','Book a session','Shop now']},

 {id:'music',title:'Recording studio',sub:'Artists, labels & music production',icon:'music',accent:'#137855',background:'#edf5ee',ink:'#16352e',splash:'#10392e',theme:'Jungle green',tone:'Energetic / underground',video:'Liquid Chrome',types:['Recording session','Studio hire','Mixing & mastering','Production workshop','Music release','Radio show','Merchandise','Education course','Mentoring','Artist','Event','Other'],topics:['Recording sessions','Mixing and mastering','Music production','Vocal recording','Studio equipment','Artist development','DJ mixing','Independent releases'],audiences:['Local musicians','Artists and producers','Music fans'],goals:['Generate studio enquiries','Increase studio bookings','Increase music streams','Grow the mailing list'],cta:['Book a session','Enquire about studio hire','Request a mixing quote','Listen now','Explore the course']},
 {id:'hair',title:'Hair & beauty',sub:'Salons, barbers & beauticians',icon:'scissors',accent:'#a34f72',background:'#f9e9ef',ink:'#40263b',splash:'#532b43',theme:'Rose salon',tone:'Friendly',video:'Artwork pulse',types:['Salon service','Appointments','Special offer','New product','Before & after','Event','Other'],topics:['Hair colour','Haircuts and styling','Treatments','Salon appointments','Beauty services','Colour consultations','Bridal styling','Haircare products'],audiences:['Local clients','Existing clients','New clients','Occasion and bridal clients'],goals:['Increase appointment bookings','Fill quieter appointment slots','Promote a new service','Encourage repeat appointments'],cta:['Book an appointment','Message us to book','View our services']},
 {id:'coffee',title:'Coffee shop',sub:'Cafés, bakeries & tea rooms',icon:'coffee',accent:'#9a5b30',background:'#fbf1e1',ink:'#453024',splash:'#563720',theme:'Warm café',tone:'Friendly',video:'Artwork pulse',types:['Menu highlight','Seasonal special','New product','Special offer','Local event','Other'],topics:['Coffee and cake','Breakfast and brunch','Seasonal drinks','Fresh bakes','Local café','Loyalty offers','Takeaway drinks','Café events'],audiences:['Local residents','Regular customers','Visitors','People working nearby'],goals:['Increase café visits','Promote a seasonal menu','Encourage repeat visits','Grow the mailing list'],cta:['Pop in today','View our menu','Find us']},
 {id:'property',title:'Property & real estate',sub:'Estate agents, lettings & property',icon:'house',accent:'#356d9b',background:'#e9f2f8',ink:'#213c50',splash:'#15425e',theme:'Estate blue',tone:'Professional',video:'Release showcase',types:['Property listing','Open house','Lettings promotion','Valuation service','Market update','Other'],topics:['Residential property','Property viewings','Lettings','Home valuations','Local property market','New instructions','Property photography','Buyer and seller guidance'],audiences:['Local home buyers','Homeowners considering selling','Prospective tenants','Property investors'],goals:['Generate viewing enquiries','Book valuations','Increase property page visits','Generate qualified enquiries'],cta:['Arrange a viewing','View the property','Request a valuation']},
 {id:'retail',title:'Local shops',sub:'Fashion, gifts & specialist retail',icon:'shop',accent:'#bf543d',background:'#fff0e7',ink:'#4a2c26',splash:'#623121',theme:'Retail coral',tone:'Friendly',video:'Artwork pulse',types:['Product launch','New arrivals','Special offer','Seasonal collection','Shop event','Other'],topics:['New products','Seasonal collections','Gift ideas','Local shopping','Special offers','In-stock favourites','Window displays','Shop events'],audiences:['Local shoppers','Existing customers','Gift buyers','New customers'],goals:['Increase shop visits','Sell products','Promote new arrivals','Increase repeat purchases'],cta:['Shop now','Visit our shop','Explore the collection']},
 {id:'online',title:'Online shop',sub:'E-commerce & independent brands',icon:'bag',accent:'#6257ad',background:'#f0edfc',ink:'#343051',splash:'#382b66',theme:'Purple pulse',tone:'Friendly',video:'Release showcase',types:['Product launch','Restock','Special offer','Collection launch','Product guide','Other'],topics:['New arrivals','Bestsellers','Product benefits','Seasonal collection','Stock updates','Product demonstrations','Gift ideas','Customer questions'],audiences:['Existing customers','Online shoppers','Repeat buyers','Gift buyers'],goals:['Increase online sales','Increase product page visits','Promote a restock','Grow the mailing list'],cta:['Shop now','Discover the collection','View product']},
 {id:'restaurant',title:'Restaurant',sub:'Dining, takeaways & hospitality',icon:'restaurant',accent:'#668044',background:'#f4f3e7',ink:'#393f27',splash:'#394b29',theme:'Restaurant olive',tone:'Friendly',video:'Artwork pulse',types:['Menu launch','Dish highlight','Special offer','Seasonal menu','Event','Takeaway promotion','Other'],topics:['Dining and food','Signature dishes','Seasonal menu','Lunch offers','Takeaway','Dietary information','Table reservations','Special occasions'],audiences:['Local diners','Regular guests','Visitors','Families','Couples'],goals:['Increase table bookings','Increase takeaway orders','Promote a new menu','Fill quieter dining times'],cta:['Book a table','View the menu','Order online']},
 {id:'pub',title:'Pub & bar',sub:'Pubs, bars & live entertainment',icon:'pub',accent:'#9d7127',background:'#fbf2dd',ink:'#3e301b',splash:'#503a19',theme:'Pub amber',tone:'Friendly',video:'Artwork pulse',types:['Pub event','Food special','Live music','Quiz night','Seasonal menu','Other'],topics:['Pub food','Live entertainment','Quiz night','Community events','Seasonal specials','Table bookings','Opening hours','Family-friendly events'],audiences:['Local adults','Regular guests','Visitors','Event attendees'],goals:['Increase visits','Increase table bookings','Promote an event','Fill quieter times'],cta:['Book a table','See what’s on','Join us']},
 {id:'services',title:'Local services',sub:'Trades, wellness & professionals',icon:'service',accent:'#247c81',background:'#e9f6f5',ink:'#23464a',splash:'#174b50',theme:'Estate blue',tone:'Professional',video:'Artwork pulse',types:['Service promotion','New service','Availability','Customer story','Event','Other'],topics:['Service benefits','Availability','Customer questions','Local services','Helpful tips','Case studies','Consultations','Quotes and enquiries'],audiences:['Local customers','Existing clients','New enquiries','Business customers'],goals:['Generate enquiries','Increase bookings','Increase website visits','Encourage repeat business'],cta:['Get in touch','Request a quote','Book a consultation']},
 {id:'custom',title:'Custom business',sub:'Build your own marketing workspace',icon:'custom',accent:'#3f617b',background:'#ecf2f6',ink:'#26394b',splash:'#263d51',theme:'Midnight blue',tone:'Professional',video:'Artwork pulse',types:['Product promotion','Service promotion','Special offer','Event','Announcement','Other'],topics:['Products and services','Customer questions','Special offers','Business news'],audiences:['Potential customers','Existing customers','Local customers'],goals:['Generate enquiries','Increase sales','Increase website visits','Grow the mailing list'],cta:['Find out more','Get in touch','Visit our website']}
];
// Custom setup is entirely local and deterministic. Store only the user's
// confirmed business description, not external AI suggestions or credentials.
function customBusinessSettings(value){
 if(!value||typeof value!=='object')return null;
 const list=v=>[...new Set((Array.isArray(v)?v:typeof v==='string'?v.split(/[,;\n]/):[]).filter(x=>typeof x==='string').map(x=>x.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,70)).filter(Boolean))].slice(0,4);
 const offers=list(value.offers),customers=list(value.customers);
 if(!offers.length||!customers.length)return null;
 const pick=(v,options,fallback)=>options.includes(v)?v:fallback;
 return {model:pick(value.model,['Products','Services','Products and services','Events or membership'],'Products and services'),reach:pick(value.reach,['Local','Online','Both'],'Both'),goal:pick(value.goal,['Sales','Bookings','Enquiries','Visits','Signups'],'Enquiries'),offers,customers};
}
function customBusinessGoal(goal){
 return ({Sales:['Increase sales','Shop or enquire','Product orders','Sales or order records'],Bookings:['Increase bookings','Enquire about a booking','Bookings','Booking system report'],Enquiries:['Generate enquiries','Get in touch','Enquiries','Enquiry or quote records'],Visits:['Increase visits','Plan a visit','Visits','Visit or footfall records'],Signups:['Increase signups','Find out how to join','Signups','Signup or membership records']})[goal]||['Generate enquiries','Get in touch','Enquiries','Enquiry records'];
}
function businessPreset(value){
 const id=typeof value==='object'?value?.id:value,base=businessPresets.find(p=>p.id===id)||businessPresets.find(p=>p.id==='music');
 const q=id==='custom'?customBusinessSettings(value?.customSettings):null;if(!q)return base;
 const [goal,cta]=customBusinessGoal(q.goal),isProduct=['Products','Products and services'].includes(q.model),isService=['Services','Products and services'].includes(q.model),events=q.model==='Events or membership';
 const style=businessPresets.find(p=>p.id===(q.model==='Products'?'retail':events?'online':'services'));
 const types=[...q.offers.map(x=>x+' promotion'),...(isProduct?['Product promotion','New arrival']:[]),...(isService?['Service promotion','Availability']:[]),...(events?['Event','Membership introduction']:[]),'Special offer','Announcement','Helpful tip','Other'];
 const unique=v=>[...new Set(v)];
 return {...base,title:String(value.label||base.title).slice(0,100),icon:style.icon,accent:style.accent,background:style.background,ink:style.ink,splash:style.splash,theme:style.theme,tone:style.tone,video:style.video,types:unique(types),topics:unique([...q.offers,...base.topics]),audiences:unique([...q.customers,...base.audiences]),goals:unique([goal,...base.goals]),cta:unique([cta,...base.cta])};
}
function businessProfile(value){let v=value&&typeof value==='object'?value:{};const p=businessPreset(v.id),profile={id:p.id,label:p.id==='custom'?String(v.label||'Custom business').trim().slice(0,100)||'Custom business':p.title};const q=p.id==='custom'?customBusinessSettings(v.customSettings):null;return q?{...profile,customSettings:q}:profile;}
function isMusicBusiness(value){return ['music','dtr','Recording studio','Dark Trooper Recordings'].includes(typeof value==='object'?value?.id:value);}
// A saved campaign retains its own sector even when the workspace changes.
function campaignBusinessProfile(c){
 const name=String(c?.businessType||'').trim();
 if(!name)return businessProfile({id:'music'});
 if(c?.customBusiness?.id==='custom'&&c.customBusiness.label===name&&customBusinessSettings(c.customBusiness.customSettings))return businessProfile(c.customBusiness);
 const known=businessPresets.find(p=>p.id===name||p.title===name);
 return businessProfile(known?{id:known.id}:{id:'custom',label:name});
}
const studioServiceTypes=['Recording session','Studio hire','Mixing & mastering','Production workshop'];
function isBusinessCampaign(c){const profile=campaignBusinessProfile(c);return !!c?.businessType&&(!isMusicBusiness(profile)||profile.id==='music'&&studioServiceTypes.includes(c.type));}
// A saved campaign keeps its business/brand. Match the current workspace for
// recommendations, never for deleting records or hiding publishing receipts.
function currentBusinessCampaign(state,c){
 if(!state?.businessProfile)return true;
 const profile=businessProfile(state.businessProfile),cp=campaignBusinessProfile(c);
 const brand=String(state.brand||'').trim().toLowerCase(),identity=String(c?.businessBrand||c?.identity?.name||'').trim().toLowerCase();
 if(isMusicBusiness(profile)){
  if(!isMusicBusiness(cp)||!brand)return false;
  // Historical DTR campaigns may contain an artist alias rather than the
  // business name; only an explicit DTR type is evidence of that relationship.
  if(c?.businessType&&cp.id==='dtr'&&!c.businessBrand)
   return profile.id==='dtr'&&(brand==='dark trooper recordings'||brand===identity);
  if(!c?.businessType&&!c?.businessBrand)
   return !!identity&&identity===brand;
  return profile.id===cp.id&&!!identity&&identity===brand;
 }
 if(profile.id!==cp.id||profile.id==='custom'&&profile.label.toLowerCase()!==cp.label.toLowerCase())return false;
 return !brand||!identity||brand===identity;
}
// A Buffer destination is a suggestion tied to the original business, not
// proof of account ownership or authorization to schedule a post.
function bufferBusinessKey(state,c=null){
 if(!state?.businessProfile)return '';
 const profile=c?campaignBusinessProfile(c):businessProfile(state.businessProfile),name=String(c?(c.businessBrand||c.identity?.name||''):state.brand||'').trim().toLowerCase();
 return name?JSON.stringify([profile.id,profile.id==='custom'?profile.label.trim().toLowerCase():'',name]):'';
}
// Saved setup snapshots are private workspace preferences only, never
// credentials, mailing lists, queue entries or publishing permissions.
function cleanBusinessSetup(row){
 if(!row||!row.profile||!businessPresets.some(p=>p.id===row.profile.id)||typeof row.brand!=='string'||!row.brand.trim())return null;
 const profile=businessProfile(row.profile),brand=row.brand.trim().slice(0,120);
 const colour=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v.toLowerCase():'';
 const theme=row.studioTheme&&typeof row.studioTheme==='object'?{accent:colour(row.studioTheme.accent),background:colour(row.studioTheme.background),text:colour(row.studioTheme.text),sections:row.studioTheme.sections==='brand'?'brand':'sections'}:null;
 const url=v=>typeof v==='string'&&v.length<=300?instagramLink(v):'';
 const key=bufferBusinessKey({businessProfile:profile,brand});
 return {key,profile,brand,defaultPromotionUrl:url(row.defaultPromotionUrl),sourceWebsite:url(row.sourceWebsite),studioTheme:theme,creationDefaults:row.creationDefaults?creationDefaults(row.creationDefaults):null,defaultLogoId:validLogoId(row.defaultLogoId),splashArtworkId:validLogoId(row.splashArtworkId),splashBackground:colour(row.splashBackground),social:row.social===true,email:row.email===true};
}
function savedBusinessSetups(state){
 const result=[],seen=new Set();
 for(const row of Array.isArray(state?.businessSetups)?state.businessSetups:[]){const clean=cleanBusinessSetup(row);if(!clean||seen.has(clean.key))continue;seen.add(clean.key);result.push(clean);if(result.length===24)break;}
 return result;
}
function captureBusinessSetup(state){
 if(!state?.businessProfile&&!state?.welcome)return null;
 const brand=String(state.brand||'Dark Trooper Recordings'),profile=state.businessProfile||{id:brand.trim().toLowerCase()==='dark trooper recordings'?'dtr':'music'};
 return cleanBusinessSetup({profile,brand,defaultPromotionUrl:state.defaultPromotionUrl,sourceWebsite:state.sourceWebsite,studioTheme:state.studioTheme,creationDefaults:state.creationDefaults,defaultLogoId:state.defaultLogoId,splashArtworkId:state.splashArtworkId,splashBackground:state.splashBackground,social:state.launchSetup?.social,email:state.launchSetup?.email});
}
function rememberBusinessSetup(state){
 const current=captureBusinessSetup(state),rows=savedBusinessSetups(state);
 if(!current)return rows;
 const other=rows.filter(r=>r.key!==current.key);
 if(other.length>=24)return null;
 return [current,...other];
}
function restoreBusinessSetup(state,key){
 const row=savedBusinessSetups(state).find(r=>r.key===key);if(!row)return null;
 const setups=rememberBusinessSetup(state);if(!setups)return null;
 return {businessSetups:setups,businessProfile:row.profile,brand:row.brand,defaultPromotionUrl:row.defaultPromotionUrl,sourceWebsite:row.sourceWebsite,studioTheme:row.studioTheme,creationDefaults:row.creationDefaults,defaultLogoId:row.defaultLogoId,splashArtworkId:row.splashArtworkId,splashBackground:row.splashBackground,channels:{social:row.social,email:row.email}};
}
function cleanBufferSelection(row){
 if(!row||typeof row!=='object'||typeof row.key!=='string'||!row.key||row.key.length>500||typeof row.org!=='string'||!row.org||row.org.length>150)return null;
 const channels=[];
 for(const ch of Array.isArray(row.channels)?row.channels:[]){
  if(!ch||!['facebook','instagram','tiktok'].includes(ch.service)||typeof ch.id!=='string'||!ch.id||ch.id.length>150||channels.some(x=>x.service===ch.service))continue;
  channels.push({service:ch.service,id:ch.id,name:String(ch.name||'').slice(0,150)});
 }
 return channels.length?{key:row.key,org:row.org,orgName:String(row.orgName||'').slice(0,150),channels}:null;
}
function savedBufferBusiness(state,c=null){
 const key=bufferBusinessKey(state,c);if(!key)return null;
 return (Array.isArray(state.bufferBusinessAccounts)?state.bufferBusinessAccounts:[]).map(cleanBufferSelection).find(row=>row?.key===key)||null;
}
function rememberBufferBusiness(state,org,orgName,channels){
 const key=bufferBusinessKey(state),list=(Array.isArray(state.bufferBusinessAccounts)?state.bufferBusinessAccounts:[]).map(cleanBufferSelection).filter(row=>row&&row.key!==key);
 if(!key)return list;
 const chosen=cleanBufferSelection({key,org,orgName,channels});
 return (chosen?[chosen,...list]:list).slice(0,24);
}
function bufferChannelUsable(ch){return !!ch&&['facebook','instagram','tiktok'].includes(ch.service)&&(!(ch.service==='instagram'&&ch.type==='profile'||ch.service==='facebook'&&ch.type==='group'||['instagram','tiktok'].includes(ch.service)&&ch.metadata?.defaultToReminders)||ch.hasActiveMemberDevice===true);}
function matchingBusinessChannel(state,c,org,service,channels){
 const saved=savedBufferBusiness(state,c);
 if(!saved||saved.org!==org)return '';
 const expected=saved.channels.find(ch=>ch.service===service);
 return expected&&channels.some(ch=>ch.id===expected.id&&ch.service===expected.service&&bufferChannelUsable(ch))?expected.id:'';
}
function bufferPreferenceScope(state,c){
 return bufferBusinessKey(state,c)||(state?.businessProfile?'unknown:'+String(c?.id||''):'');
}
function normalBusinessMethods(prefs){
 const p={};for(const key of ['facebook','instagram','tiktok','story']){
  const val=prefs?.[key];if(publishingPreferenceOptions.includes(val))p[key]=val;
 }return p;
}
function savedBusinessPublishing(state,c=null){
 const key=bufferBusinessKey(state,c);if(!key)return null;
 const record=(Array.isArray(state.businessPublishingSettings)?state.businessPublishingSettings:[]).find(row=>row?.key===key);
 if(record)return {mode:['buffer','phone'].includes(record.mode)?record.mode:'',prefs:normalBusinessMethods(record.prefs)};
 const saved=savedBufferBusiness(state,c);
 if(saved){const prefs={};for(const ch of saved.channels)prefs[ch.service]='Schedule through Buffer';return {mode:'buffer',prefs};}
 return null;
}
function businessPublishingMethods(state,c=null){
 if(!state?.businessProfile)return state?.publishingPrefs||{};
 return savedBusinessPublishing(state,c)?.prefs||{};
}
function rememberBusinessPublishing(state,mode,prefs){
 const key=bufferBusinessKey(state),existing=(Array.isArray(state.businessPublishingSettings)?state.businessPublishingSettings:[]).filter(row=>row&&typeof row.key==='string'&&row.key!==key);
 if(!key)return existing;
 return [{key,mode:['buffer','phone'].includes(mode)?mode:'',prefs:normalBusinessMethods(prefs)},...existing].slice(0,24);
}
function publishingModeForPrefs(prefs){
 const values=Object.values(normalBusinessMethods(prefs));
 return values.includes('Schedule through Buffer')?'buffer':values.includes('Use my phone')?'phone':'';
}
function checkSavedBusinessChannels(state,organizations,channels){
 const saved=savedBufferBusiness(state);if(!saved)return null;
 if(!Array.isArray(organizations)||!organizations.some(o=>o.id===saved.org))return {status:'saved-missing',missing:saved.channels.map(ch=>ch.name||ch.service)};
 if(!Array.isArray(channels))return null;
 const eligible=channels.filter(bufferChannelUsable);
 const missing=saved.channels.filter(ch=>!eligible.some(row=>row.id===ch.id&&row.service===ch.service));
 return missing.length?{status:'saved-missing',missing:missing.map(ch=>ch.name||ch.service)}:{status:'saved-verified',usable:saved.channels.length};
}
const reusableBusinessChoiceKeys=['type','genre','audience','goal','platform','deliverables','action','cta','brief','learning','source','label','promotionLabel','sceneBrief'];
function normalBusinessChoices(source){
 const out={};for(const key of reusableBusinessChoiceKeys){
  const values=Array.isArray(source?.[key])?source[key]:[],seen=new Set(),clean=[];
  for(const value of values){if(typeof value!=='string')continue;const v=value.trim(),norm=v.toLowerCase();if(!v||v.length>200||seen.has(norm))continue;seen.add(norm);clean.push(v);if(clean.length===20)break;}
  if(clean.length)out[key]=clean;
 }return out;
}
function businessChoiceScope(state,c=null){
 const campaign=c&&!c.businessBrand&&['dtr','Dark Trooper Recordings'].includes(c.businessType)?{...c,businessBrand:'Dark Trooper Recordings'}:c;
 return bufferBusinessKey(state,campaign)||(state?.businessProfile?'campaign:'+String(c?.id||'workspace'):'');
}
function savedChoiceLibrary(state,scope=businessChoiceScope(state)){
 if(!scope)return normalBusinessChoices(state?.choiceLibrary);
 const row=(Array.isArray(state?.businessChoiceLibraries)?state.businessChoiceLibraries:[]).find(r=>r?.key===scope);
 return normalBusinessChoices(row?.choices);
}
function saveBusinessChoiceLibrary(state,scope,choices){
 const existing=(Array.isArray(state?.businessChoiceLibraries)?state.businessChoiceLibraries:[]).filter(r=>r&&typeof r.key==='string'&&r.key!==scope);
 if(!scope||existing.length>=24)return existing;
 return [{key:scope,choices:normalBusinessChoices(choices)},...existing];
}
function withBusinessChoice(state,scope,key,value){
 const library=savedChoiceLibrary(state,scope),v=typeof value==='string'?value.trim():'';
 if(!reusableBusinessChoiceKeys.includes(key)||!v||v.length>200)return {library,added:false};
 const items=library[key]||[];
 if(items.length>=20||items.some(saved=>saved.toLowerCase()===v.toLowerCase()))return {library,added:false};
 return {library:{...library,[key]:[...items,v]},added:true};
}
function seedLegacyBusinessChoices(state){
 // Before the first business setup, the legacy Studio was a music workspace.
 // Keep the unscoped originals; seed a copy for the previously named business.
 if(state.businessProfile||!Object.keys(normalBusinessChoices(state.choiceLibrary)).length)return state.businessChoiceLibraries;
 const brand=String(state.brand||'Dark Trooper Recordings'),profile={id:brand==='Dark Trooper Recordings'?'dtr':'music'};
 const scope=bufferBusinessKey({...state,businessProfile:profile,brand});
 const merged=savedChoiceLibrary(state,scope);for(const [key,values] of Object.entries(normalBusinessChoices(state.choiceLibrary)))merged[key]=[...(merged[key]||[]),...values];
 return saveBusinessChoiceLibrary(state,scope,normalBusinessChoices(merged));
}
function identityCampaignsForBusiness(state){
 const list=state?.campaigns||[];
 if(!state?.businessProfile)return list;
 const scope=bufferBusinessKey(state),profile=businessProfile(state.businessProfile);
 if(!scope)return [];
 return list.filter(c=>{
  if(bufferBusinessKey(state,c)===scope)return true;
  // Older DTR artist campaigns did not yet have a business-brand snapshot.
  if(profile.id==='dtr'&&!c.businessBrand&&currentBusinessCampaign(state,c))return true;
  return false;
 });
}
function businessCampaignGroups(state,campaigns=state?.campaigns||[]){
 const active=[],older=[];
 for(const c of campaigns)(currentBusinessCampaign(state,c)?active:older).push(c);
 return {active,older};
}
function snapshotLegacyCampaigns(state){
 const defaults={...creationDefaults(state.creationDefaults),logoId:validLogoId(state.defaultLogoId)},name=String(state.brand||'Dark Trooper Recordings');
 return (state.campaigns||[]).map(c=>{
  const migrated=c.identity?.name?c:{...c,identity:campaignIdentity(c.identity,name,defaults)};
  // A pre-wizard Studio was a single music workspace. Capture its actual
  // owner brand once so artist aliases cannot become a different business.
  if(!state.businessProfile&&!c.businessType&&!c.businessBrand)return {...migrated,businessType:name.trim().toLowerCase()==='dark trooper recordings'?'Dark Trooper Recordings':'Recording studio',businessBrand:name};
  return migrated;
 });
}

// Readiness is based on saved settings or explicit read-only checks, never an assumed delivery.
// The first-use path follows the channels the operator actually chose,
 // rather than assuming every business wants to publish a social post.
function firstBusinessStart(state,mailAvailable,mailStatus=null){
 if(!state?.businessProfile||businessCampaignGroups(state).active.length)return null;
 const progress=state.launchSetup||{},profile=businessProfile(state.businessProfile),emailOnly=progress.email===true&&progress.social!==true;
 if(emailOnly){
  if(!mailAvailable)return {mode:'setup',title:'Set up your email workspace',detail:'Email marketing is not available here yet. Check your setup; you can still use the practice campaign without sending anything.',steps:[]};
  if(mailStatus?.identityMatches===false)return {mode:'setup',title:'Check your mailing-list business',detail:'Your selected business does not match the configured newsletter list. Review the email identity before preparing or sending an email.',steps:[]};
  const next=(title,detail,action,step)=>({mode:'email',title,detail,action,step,steps:[]});
  if(mailStatus?.identityMatches===true){
   if(mailStatus.queueState==='paused')return next('Your newsletter needs a check','The sending queue is paused. Check its status and the email logs before retrying.','Review newsletter queue','home');
   if(mailStatus.queueState==='queued')return next('Your newsletter is queued','Review the saved sending progress. There is no need to send the campaign again.','Review newsletter queue','home');
   if(mailStatus.queueState==='complete')return next('Review your newsletter results','See recorded mailer handoffs and available website visits. A mailer handoff is not a confirmed inbox receipt.','Review email activity','home');
   if(mailStatus.queueState==='cancelled')return next('Review your cancelled newsletter','Check the saved queue before preparing another email. Do not resend automatically.','Review newsletter queue','home');
   if(mailStatus.deliveryCheck==='account-email-needed')return {mode:'setup',title:'Check your account email',detail:'A valid account email is needed for a private newsletter test.',steps:[]};
   if(mailStatus.deliveryCheck==='accepted')return next('Check your private email test','The email provider accepted your test. Check your inbox and junk folder, then mark it received only if it arrived.','Review private test','preview');
   if(mailStatus.deliveryCheck==='rejected'||mailStatus.deliveryCheck==='uncertain')return next('Review your email test','The previous test failed or its outcome is uncertain. Check the inbox and mail logs before trying again.','Review private test','preview');
   if(mailStatus.deliveryCheck==='receipt-confirmed')return mailStatus.sending?next('Review your newsletter before sending','Your private test was marked received. Review the subscriber audience and current sending options before queueing.','Review newsletter','preview'):next('Finish email sending setup','Your private test was marked received. Subscriber sending is not enabled. Review the setup and limits first.','Review email setup','setup');
   if(mailStatus.deliveryCheck==='not-tested')return next('Continue your first newsletter','Your draft is saved. Preview the wording, check its audience and send yourself a private test.','Review saved email','preview');
  }
  return {mode:'email',title:'Start your first newsletter',detail:'Choose a real topic for your '+profile.label.toLowerCase()+'. Prepare a draft, check the subscriber interests and send a private test before anything goes to your list.',action:'Write your first email',step:'compose',steps:['Choose a useful topic','Preview and test your email','Review before sending']};
 }
 return {mode:'social',title:'What should we promote first?',detail:'Dex has three ideas for your '+profile.label.toLowerCase()+'. Choose one or start your own promotion below.',steps:['Choose a promotion','Add real details and a link','Review your draft before publishing']};
}
function setupWebsiteTargets(state,home,links=[]){
 const promotion=instagramLink(state?.defaultPromotionUrl),source=instagramLink(state?.sourceWebsite),rows=[];
 if(promotion)rows.push({role:'Promotion link',link:promotion});
 if(source&&source!==promotion)rows.push({role:'Import source',link:source});
 const local=!!state?.businessProfile&&businessNativeShop(state,home,links);
 return rows.map(row=>({...row,check:local?localDestinationForCheck(row.link,home):''}));
}
function setupWebsiteReview(state,checks){
 if(!Array.isArray(checks)||!checks.length)return null;
 const promotion=instagramLink(state.defaultPromotionUrl),source=instagramLink(state.sourceWebsite);
 const expected=[...(promotion?[{role:'Promotion link',link:promotion}]:[]),...(source&&source!==promotion?[{role:'Import source',link:source}]:[])];
 if(expected.length!==checks.length||!expected.every((r,i)=>r.link===checks[i]?.link&&r.role===checks[i]?.role))return null;
 const ok=new Set(['home','published','product']),known=new Set([...ok,'product-review','unavailable','unsupported','manual','error']);
 if(checks.some(r=>!known.has(r.status)))return null;
 const detail=checks.map(row=>row.role+': '+(ok.has(row.status)?row.status==='home'?'WordPress home address confirmed':row.status==='product'?'Published, sellable product reported':'Published WordPress page':row.status==='manual'||row.status==='unsupported'?'open the public link yourself':row.status==='product-review'?'review availability':row.status==='unavailable'?'public page not confirmed':'check unavailable')).join(' · ')+'. Booking details and live browser access still need review.';
 const kind=checks.every(r=>ok.has(r.status))?'ready':'review',badge=kind==='ready'?'WordPress checked':checks.some(r=>r.status==='unavailable'||r.status==='product-review')?'Review destination':checks.some(r=>r.status==='error')?'Check unavailable':'Manual check needed';
 return promotion?{kind,badge,detail}:{kind:'optional',badge:'Add promotion link',detail};
}
function setupHealthRows(state={},checks={}){
 const p=state.launchSetup||{},profile=state.businessProfile?businessProfile(state.businessProfile):null,brand=String(state.brand||'Dark Trooper Recordings');
 const rows=[],add=(id,title,badge,detail,kind,action,label)=>rows.push({id,title,badge,detail,kind,action,label});
 const site=instagramLink(state.defaultPromotionUrl),source=instagramLink(state.sourceWebsite);
 add('profile','Business profile',profile?'Saved':'Choose business',profile?brand+' · '+profile.label:'Select your sector for useful campaign and design suggestions.',profile?'ready':'review','profile',profile?'Review my business':'Choose my business');
 const logo=!!validLogoId(state.defaultLogoId),splash=!!validLogoId(state.splashArtworkId);
 add('appearance','Brand and appearance',logo||splash?'Selected':'Optional',logo||splash?[logo?'Logo selected':'No default logo',splash?'Splash artwork selected':'Opening screen uses brand or app icon'].join(' · '):'Add a logo or splash artwork whenever you are ready.',logo||splash?'ready':'optional','brand','Review appearance');
 const reviewed=setupWebsiteReview(state,checks.website);
 add('website','Website and import source',reviewed?.badge||(site?'Link saved':'Add later'),reviewed?.detail||(site?new URL(site).hostname+(source&&source!==site?' · Imports: '+new URL(source).hostname:'')+' · Public availability not checked.':'Add the actual website, booking or shop link for new promotions.'),reviewed?.kind||(site?'ready':'optional'),'website','Review website links');
 const saved=checks.buffer,live=checks.live,mode=savedBusinessPublishing(state)?.mode??p.socialMode;
 if(mode==='phone')add('social','Social publishing','Phone sharing','Review each post and use the phone publishing handoff. Device sharing is not tested here.','ready','social','Review social options');
 else if(live?.status==='saved-missing')add('social','Social publishing','Saved account missing','Unavailable: '+live.missing.join(', ')+'. Review the business accounts before publishing.','review','social','Review saved accounts');
 else if(live?.status==='saved-verified')add('social','Social publishing','Saved accounts checked',live.usable+' saved business account'+(live.usable===1?' is':'s are')+' still accessible. Confirm each destination before publishing.','ready','social','Review social options');
 else if(live?.status==='success'&&live.usable>0&&profile)add('social','Social publishing','Select business accounts',live.usable+' supported account'+(live.usable===1?' is':'s are')+' accessible, but no business destinations are saved.','review','social','Choose business accounts');
 else if(live?.status==='success'&&live.usable>0)add('social','Social publishing','Accounts checked',live.usable+' supported account'+(live.usable===1?'':'s')+' accessible; verify the destination and time for each post.','ready','social','Review social options');
 else if(live?.status==='choose')add('social','Social publishing','Choose workspace',live.workspaces+' Buffer workspaces found; select the one for this business.','review','social','Choose Buffer workspace');
 else if(live?.status==='success')add('social','Social publishing','No usable accounts','Connect a supported account or choose phone sharing.','review','social','Review social options');
 else if(live?.status==='error')add('social','Social publishing','Could not verify','Buffer did not confirm the account check. Nothing was scheduled.','review','buffer','Check Buffer again');
 else if(saved===true)add('social','Social publishing','Key saved',('A Buffer key is stored. '+(savedBufferBusiness(state)?'Saved business choices: '+savedBufferBusiness(state).channels.map(ch=>ch.name||ch.service).join(', ')+'. ':'')+'Check the connected accounts before scheduling.'),p.social?'review':'optional','buffer','Check Buffer accounts');
 else if(saved===false)add('social','Social publishing',p.social?'Choose a method':'Not selected','Connect Buffer or choose phone sharing.',p.social?'review':'optional','social','Review social options');
 else add('social','Social publishing','Not checked','Could not check saved connection settings.',p.social?'review':'optional','refresh','Recheck setup');
 const m=checks.mail,d=m?.deliveryCheck;
 if(!checks.mailAvailable)add('email','Email marketing','Not available','Email marketing is not available in this workspace.','optional','none','');
 else if(!m)add('email','Email marketing','Not checked','Could not read local newsletter settings.',p.email?'review':'optional','refresh','Recheck setup');
 else if(m.identityMatches===false)add('email','Email marketing','Different business','The mailing list belongs to '+String(m.emailBrand||'another business')+'. Do not send this business’s promotions to it.',p.email?'review':'optional','email-setup','Review email identity');
 else if(!m.signups||!m.sending)add('email','Email marketing',m.signups?'Sending off':'Signups off',d==='receipt-confirmed'?'Your private preview was marked received. Subscriber sending is not enabled.':'You can prepare drafts; configure signups and sending separately.',p.email?'review':'optional','email-setup','Review email setup');
 else if(d==='receipt-confirmed')add('email','Email marketing','Test confirmed','You marked your current saved private preview received. Subscriber delivery is not verified.','ready','email-preview','Review saved email');
 else {
  const labels={accepted:'Confirm inbox receipt',rejected:'Test failed',uncertain:'Check test outcome','account-email-needed':'Add account email','no-draft':'Draft an email','not-tested':'Private test needed'};
  const details={accepted:'WordPress accepted the test; check your own inbox before confirming receipt.',rejected:'The last private test failed. Check the saved preview and mailer.',uncertain:'Check the inbox and email logs before retrying.','account-email-needed':'A valid WordPress account email is required.','no-draft':'Prepare a newsletter to test delivery.','not-tested':'No test for your current saved email. Send yourself a private preview.'};
  add('email','Email marketing',labels[d]||'Private test needed',details[d]||'Sending limits are configured but private delivery has not been confirmed.',p.email?'review':'optional',d==='no-draft'?'email-compose':'email-preview',d==='no-draft'?'Prepare first email':'Review private email test');
 }
 add('dex','Dex automation',checks.dexEnabled?'Preparation enabled':'Optional',checks.dexEnabled?'Dex can prepare suggestions; approval and publishing remain separate.':'Turn on weekly preparation only when you want it.','optional','dex','Open weekly review');
 return rows;
}
function businessCreationDefaults(value){const p=businessPreset(businessProfile(value));return creationDefaults({platforms:isMusicBusiness(p.id)?['Instagram post','Facebook post','TikTok video']:['Instagram post','Facebook post'],tone:p.tone,theme:p.theme,videoStyle:p.video});}
// Three concrete, editable starting points, not claims about the actual business.
const businessStarterIdeas={
 dtr:[
  ['Showcase a release','Music release','Drum & bass / jungle','UK underground drum & bass and jungle fans','Increase music streams','Choose a real release and its listening link. Include the artist and release date.'],
  ['Promote the next radio show','Radio show','Radio and broadcasting','Radio and mix show listeners','Increase radio show listeners','Confirm the show name, station, time and public listening link.'],
  ['Spotlight education or mentoring','Education course','Music education','Music course learners','Increase course enrolments','Choose one actual course or mentoring offer and describe what learners gain.']],
 music:[
  ['Showcase a recording session','Recording session','Recording sessions','Local musicians','Generate studio enquiries','Choose a real approved session example and confirm permission to share it.'],
  ['Promote studio bookings','Studio hire','Studio equipment','Local musicians','Increase studio bookings','Describe a real studio service, available dates if confirmed and the enquiry link.'],
  ['Share a useful production tip','Production workshop','Music production','Artists and producers','Grow the mailing list','Use a genuine technique from your studio, not invented credentials.']],
 hair:[
  ['Fill appointment slots','Appointments','Salon appointments','Local clients','Fill quieter appointment slots','Confirm actual availability and a booking link.'],
  ['Showcase a signature service','Salon service','Hair colour','New clients','Increase appointment bookings','Choose one service, with an accurate description and client-approved photo.'],
  ['Share a before and after','Before & after','Haircuts and styling','Existing clients','Encourage repeat appointments','Use a real result, only with the client’s permission.']],
 coffee:[
  ['Showcase a menu favourite','Menu highlight','Coffee and cake','Local residents','Increase café visits','Choose a real drink or dish and a photo; confirm any price or availability.'],
  ['Promote a seasonal special','Seasonal special','Seasonal drinks','Regular customers','Promote a seasonal menu','Confirm what is available and when.'],
  ['Invite nearby customers','Local event','Local café','People working nearby','Encourage repeat visits','Share a verified reason to visit and your opening times.']],
 property:[
  ['Showcase a property','Property listing','Residential property','Local home buyers','Generate viewing enquiries','Use a real listing, current details and the actual property link.'],
  ['Invite people to a viewing','Open house','Property viewings','Local home buyers','Generate viewing enquiries','Confirm availability, date and the correct viewing details.'],
  ['Explain a valuation service','Valuation service','Home valuations','Homeowners considering selling','Book valuations','Describe the real service and link to the enquiry page.']],
 retail:[
  ['Showcase new arrivals','New arrivals','New products','Local shoppers','Promote new arrivals','Select a real in-stock product or collection.'],
  ['Share gift ideas','Seasonal collection','Gift ideas','Gift buyers','Sell products','Choose actual products and verify prices before posting.'],
  ['Encourage a shop visit','Shop event','Local shopping','Existing customers','Increase shop visits','Use genuine opening times or a confirmed event.']],
 online:[
  ['Showcase a product','Product launch','Product benefits','Online shoppers','Increase online sales','Choose a real product with its exact public shop link.'],
  ['Announce a restock','Restock','Stock updates','Existing customers','Promote a restock','Only use this when stock is actually available or a date is confirmed.'],
  ['Share a product guide','Product guide','Bestsellers','Repeat buyers','Increase product page visits','Explain how a real product helps; avoid unverified claims.']],
 restaurant:[
  ['Showcase a signature dish','Dish highlight','Signature dishes','Local diners','Increase table bookings','Choose a real dish and use an accurate description and photo.'],
  ['Promote a menu','Seasonal menu','Seasonal menu','Regular guests','Promote a new menu','Confirm dates, prices and the menu link.'],
  ['Encourage bookings','Special offer','Dining and food','Couples','Fill quieter dining times','Confirm actual table availability and any offer terms.']],
 pub:[
  ['Showcase food','Food special','Pub food','Local adults','Increase visits','Choose a real dish or food offer and check dates.'],
  ['Promote an event','Pub event','Live entertainment','Event attendees','Promote an event','Confirm the event, date, age rules and entry details.'],
  ['Invite people to quiz night','Quiz night','Quiz night','Regular guests','Fill quieter times','Confirm the quiz actually runs and the booking arrangements.']],
 services:[
  ['Showcase a service','Service promotion','Service benefits','Local customers','Generate enquiries','Choose an actual service and a genuine customer benefit.'],
  ['Share appointment availability','Availability','Availability','Existing clients','Increase bookings','Confirm available times or invite customers to enquire.'],
  ['Answer a customer question','Customer story','Customer questions','New enquiries','Increase website visits','Share a real helpful tip or approved customer story.']],
 custom:[
  ['Showcase a product or service','Product promotion','Products and services','Potential customers','Increase sales','Choose a real offer and confirm the link.'],
  ['Answer a common question','Service promotion','Customer questions','Existing customers','Generate enquiries','Use a real question and trustworthy answer.'],
  ['Share business news','Announcement','Business news','Local customers','Increase website visits','Choose a verified update, without invented offers.']]
};
function businessStarterPlan(value,prefs){
 const profile=businessProfile(value),p=businessPreset(profile),standard=businessCreationDefaults(profile).platforms,selected=creationDefaults(prefs).platforms,custom=selected.length&&JSON.stringify(selected)!==JSON.stringify(standard),platforms=custom?selected:standard.filter(k=>k!=='TikTok video');
 const q=profile.customSettings,offer=q?.offers[0],goal=q?customBusinessGoal(q.goal)[0]:'';
 const rows=q?[
  ['Showcase '+offer,p.types[0],offer,q.customers[0],goal,'Use a real example, verified details and the appropriate public link.'],
  ['Answer a question about '+(q.offers[1]||offer),'Helpful tip',q.offers[1]||offer,q.customers[1]||q.customers[0],goal,'Choose an actual customer question and give an accurate answer.'],
  ['Share an update about '+(q.offers[2]||offer),'Announcement',q.offers[2]||offer,q.customers[0],goal,'Confirm what is genuinely new and what customers should do next.']
 ]:(businessStarterIdeas[profile.id]||businessStarterIdeas.custom);
 return rows.map((row,index)=>({
  id:index,title:row[0],type:row[1],genre:row[2],audience:row[3],goal:row[4],help:row[5],
  platforms:platforms.slice()
 }));
}
// Industry-specific suggestions come first; common controls stay available.
// These are draft/research/report choices, not claims of live integrations.
const sectorChoices={
 music:{
  platform:['Instagram','YouTube','Spotify','SoundCloud','Mixcloud','Bandcamp','Radio','Facebook'],
  deliverables:['Studio session behind-the-scenes video','Recording studio tour','Cleared artist performance clip','Mixing or mastering tip','Studio booking announcement'],
  action:['Show available studio sessions','Prepare a studio tour','Share a cleared recording example','Check the studio booking link','Prepare a mixing or production tip'],
  brief:['Warm recording studio lighting and close-up of a mixing console, no lettering','Abstract rhythm-inspired textures and studio ambience, no lettering','Neutral studio backdrop for an actual artist photo, no lettering'],
  learning:['Compare studio tour and session spotlight enquiries.','Compare two booking messages using verified enquiries.','Compare cleared performance clips with production tips.'],
  source:['Studio booking records','Studio enquiry records','YouTube Studio','Spotify for Artists','Mixcloud statistics','SoundCloud statistics','Bandcamp statistics'],
  label:['Studio website','Studio enquiry form','Studio tour video','Artist session spotlight','YouTube','Spotify','Mixcloud'],
  promotionLabel:['Studio session spotlight','Recording availability','Production tip','Studio tour','Music release','Mixing and mastering spotlight'],
  sceneBrief:['Slow camera movement across a recording desk in warm light, no lettering','Subtle studio monitor lights and sound-inspired motion, no lettering','Neutral backdrop for an actual studio or artist clip, no lettering']
 },
 hair:{
  platform:['Instagram','Facebook','Google Business Profile','Salon website','Local community group'],
  deliverables:['One client-approved before-and-after carousel','Haircare tip video','Appointment availability Story','Salon service showcase','Client-approved transformation photo'],
  action:['Promote verified available appointments','Photograph a client-approved transformation','Share a haircare tip','Check service and booking links','Promote a confirmed treatment or service'],
  brief:['Soft salon lighting and a neutral blush backdrop for actual hair photography, no lettering','Close-up of clean salon tools and textures, no lettering','Elegant neutral beauty editorial background, no lettering'],
  learning:['Compare appointment booking enquiries from availability posts and haircare tips.','Compare a before-and-after carousel with a service explanation, using client permission.','Compare booking link clicks for two service calls to action.'],
  source:['Salon booking system report','Salon appointment record','Enquiry log','Google Business Profile report'],
  label:['Booking website','Appointment availability Story','Hair transformation carousel','Haircare tip video','Salon service page'],
  promotionLabel:['Appointment availability','Client-approved transformation','Salon service spotlight','Haircare tips','Seasonal treatment','Last-minute openings'],
  sceneBrief:['Soft light across a salon workstation, no lettering','Slow movement of clean styling tools against a rose-toned backdrop, no lettering','Neutral elegant background for a real client-approved transformation, no lettering']
 },
 coffee:{
  platform:['Instagram','Facebook','Google Business Profile','Café website','Local community group'],
  deliverables:['Menu favourite photo','Coffee-making short video','Seasonal drinks Story','Opening hours update','Café event announcement'],
  action:['Confirm today’s menu and prices','Photograph an actual menu favourite','Promote a verified seasonal drink','Check opening hours and directions','Invite regular customers to a real event'],
  brief:['Warm coffee and pastry-inspired tabletop background, no lettering','Natural café window light and warm wood texture, no lettering','Neutral backdrop for actual menu photography, no lettering'],
  learning:['Compare menu photos and coffee-making clips using menu page visits.','Compare morning and lunch promotion reactions in the same reporting period.','Compare visit enquiries from two genuine seasonal offers.'],
  source:['Café till or POS report','Menu page analytics','Footfall or visit record','Loyalty report','Google Business Profile report'],
  label:['Menu page','Seasonal drink Story','Café visit post','Coffee-making video','Local listings'],
  promotionLabel:['Seasonal drink spotlight','Menu favourite','Breakfast or brunch','Café event','Opening hours update','Fresh bakes'],
  sceneBrief:['Gentle steam and warm café light, no lettering','Slow close-up of coffee pouring, no lettering','Soft tabletop motion for verified menu imagery, no lettering']
 },
 property:{
  platform:['Property website','Instagram','Facebook','Google Business Profile','Property portal','Email newsletter'],
  deliverables:['Verified property photo carousel','Viewing invitation graphic','Property walk-through using actual footage','Valuation service post','Market guidance carousel'],
  action:['Check the actual listing, price and availability','Confirm viewing arrangements','Prepare a verified property photo carousel','Check valuation enquiry link','Share a sourced local market tip'],
  brief:['Clean architectural editorial backdrop for verified listing photographs, no lettering','Neutral blue-toned graphic background for property details, no lettering','Abstract home-inspired shapes, no lettering; not an image of the listed property'],
  learning:['Compare viewing enquiries from verified property carousels and walk-throughs.','Compare calls to arrange a viewing or request details.','Compare valuation page visits from two genuine educational posts.'],
  source:['Property enquiries report','Viewing appointment record','Valuation enquiry log','Property portal report','Google Business Profile report'],
  label:['Property listing page','Viewing enquiry form','Valuation page','Property photo carousel','Property walk-through'],
  promotionLabel:['New property listing','Viewing invitation','Open house','Valuation advice','Property market update','Price or availability update'],
  sceneBrief:['Subtle clean blue architectural shapes, no lettering','Neutral moving backdrop for actual listing footage, no lettering','Soft daylight texture for verified property photography, no lettering']
 },
 retail:{
  platform:['Instagram','Facebook','Google Business Profile','Shop website','Local community group'],
  deliverables:['New arrivals photo carousel','Actual product demo','Gift guide graphic','Shop event Story','Window display video'],
  action:['Check actual stock and prices','Photograph in-stock new arrivals','Prepare a gift selection','Confirm shop opening hours','Check product or directions link'],
  brief:['Colourful retail display-inspired editorial backdrop, no lettering','Warm simple gift packaging textures, no lettering','Neutral display plinth for real product photography, no lettering'],
  learning:['Compare new-arrival and gift-guide product interest.','Compare product demo links with carousel links using measured clicks.','Compare visits linked to two verified shop events.'],
  source:['Shop till or POS report','Product sales report','Stock report','WooCommerce reports','Google Business Profile report'],
  label:['Shop website','New arrivals carousel','Window display video','Gift guide','Shop event Story'],
  promotionLabel:['New arrivals','Gift guide','Seasonal collection','Stock highlight','Shop event','Confirmed offer'],
  sceneBrief:['Gentle motion across colourful display textures, no lettering','Soft lighting on a neutral product plinth, no lettering','Warm moving background for real product images, no lettering']
 },
 online:{
  platform:['Instagram','Facebook','TikTok','YouTube','Online shop','Email newsletter'],
  deliverables:['Product benefits carousel','Actual product demonstration video','New collection email','Restock Story','Packing or unboxing video'],
  action:['Check actual stock and current prices','Confirm the product page and shipping details','Prepare an actual product demo','Promote a verified restock','Check checkout and tracking links'],
  brief:['Clean contemporary product plinth background, no lettering','Minimal lifestyle-inspired texture for an actual product photo, no lettering','Soft branded gradient for a collection showcase, no lettering'],
  learning:['Compare sales or product page visits from a demonstration and carousel.','Compare two product calls to action using the same reporting period.','Compare restock interest and measured purchases.'],
  source:['WooCommerce reports','Online shop order report','Product page analytics','Cart and checkout report','Email campaign report'],
  label:['Product page','Collection page','Online shop email','Product demonstration','Restock Story'],
  promotionLabel:['New collection','Restock announcement','Product guide','Bestseller spotlight','Confirmed offer','Gift ideas'],
  sceneBrief:['Slow camera drift across a neutral product plinth, no lettering','Soft moving brand-colour gradients, no lettering','Simple unboxing-inspired texture for actual product footage, no lettering']
 },
 restaurant:{
  platform:['Instagram','Facebook','Google Business Profile','Restaurant website','Menu or reservation page'],
  deliverables:['Actual signature dish carousel','Chef preparation clip','Table availability Story','Seasonal menu graphic','Takeaway promotion post'],
  action:['Confirm menu items, prices and availability','Photograph an actual dish','Check table booking link and available times','Share a verified seasonal menu','Confirm takeaway order details'],
  brief:['Warm restaurant tabletop and soft natural dining light, no lettering','Neutral editorial background for actual dish photography, no lettering','Soft olive and cream food-inspired textures, no lettering'],
  learning:['Compare table booking enquiries from menu and atmosphere posts.','Compare actual dish photos and preparation videos using menu visits.','Compare midday and evening bookings within equivalent reporting periods.'],
  source:['Reservation system report','Restaurant POS report','Takeaway order report','Menu page analytics','Google Business Profile report'],
  label:['Restaurant menu page','Reservation link','Signature dish carousel','Chef preparation video','Takeaway promotion'],
  promotionLabel:['Signature dish','Seasonal menu','Lunch special','Table booking invitation','Takeaway promotion','Restaurant event'],
  sceneBrief:['Soft dining light and gentle tabletop movement, no lettering','Slow close-up of actual food preparation footage, no lettering','Neutral background for verified menu photography, no lettering']
 },
 pub:{
  platform:['Facebook','Instagram','Google Business Profile','Pub website','Local event listings'],
  deliverables:['Quiz night graphic','Verified event invitation','Food menu photo','Live entertainment Story','Venue atmosphere video'],
  action:['Confirm event date, time and any age rules','Check table booking and menu links','Photograph an actual pub dish','Promote verified quiz or live entertainment','Check opening hours and location'],
  brief:['Warm amber pub interior-inspired textures, no lettering','Soft evening light and neutral event poster backdrop, no lettering','Clean tabletop background for actual food photography, no lettering'],
  learning:['Compare event page clicks and genuine attendance.','Compare food promotion and quiz night engagement.','Compare two event reminders against confirmed reservations.'],
  source:['Event attendance record','Pub booking report','Pub till or POS report','Event listing analytics','Google Business Profile report'],
  label:['Event listing','Table booking link','Quiz night graphic','Food menu post','Venue atmosphere video'],
  promotionLabel:['Quiz night','Live entertainment','Food spotlight','Seasonal menu','Community event','Table booking invitation'],
  sceneBrief:['Warm amber light over a neutral bar-inspired background, no lettering','Subtle stage lighting for actual performer footage, no lettering','Soft pub tabletop motion for verified food photography, no lettering']
 },
 services:{
  platform:['Service website','Google Business Profile','Facebook','Instagram','LinkedIn','Local directory'],
  deliverables:['Service demonstration video','Verified customer-approved case study','Useful FAQ carousel','Availability announcement','Service benefits graphic'],
  action:['Confirm service scope and availability','Prepare a genuine customer question and answer','Check the enquiry or quote link','Share an approved case study','Review local service listings'],
  brief:['Clean professional workspace-inspired backdrop, no lettering','Neutral detailed textures for actual service photography, no lettering','Subtle teal brand-colour shapes, no lettering'],
  learning:['Compare quote enquiries from a case study and service explainer.','Compare booking link clicks and verified appointments.','Compare helpful tips with a direct service message.'],
  source:['Enquiry or CRM report','Booking system report','Quote follow-up record','Service website analytics','Google Business Profile report'],
  label:['Service page','Quote request form','Service explainer video','FAQ carousel','Customer-approved case study'],
  promotionLabel:['Service spotlight','Availability update','Helpful FAQ','Customer-approved case study','Quote invitation','Seasonal service'],
  sceneBrief:['Gentle motion across a clean professional background, no lettering','Neutral service-tool textures with soft lighting, no lettering','Simple teal gradient for actual service footage, no lettering']
 },
 custom:{
  platform:['Business website','Facebook','Instagram','Google Business Profile','Email newsletter'],
  deliverables:['Actual product or service showcase','Helpful tip carousel','Customer-approved testimonial','Short demonstration video','Business announcement'],
  action:['Check actual business details and links','Prepare a genuine product or service example','Share a helpful customer tip','Review relevant public channels','Record the measured business outcome'],
  brief:['Neutral professional background for real business imagery, no lettering','Simple high-contrast brand shapes, no lettering','Soft natural light for actual product or service photography, no lettering'],
  learning:['Compare two genuine promotion formats using actual business enquiries.','Compare a helpful tip and direct offer with matching reporting periods.','Compare two clear calls to action using recorded results.'],
  source:['Business enquiry records','Actual order or booking records','Business website analytics','Manual business records'],
  label:['Business website','Enquiry form','Product or service showcase','Helpful tip carousel','Business update'],
  promotionLabel:['Business update','Product or service spotlight','Helpful tip','Confirmed offer','Customer-approved story'],
  sceneBrief:['Subtle neutral brand-colour movement, no lettering','Clean professional backdrop for an actual product or service clip, no lettering','Gentle movement of simple geometric shapes, no lettering']
 }
};
function businessChoiceValues(value,key){
 const profile=businessProfile(value),p=businessPreset(profile);
 // The original Dark Trooper workflow retains its full music choices.
 if(p.id==='dtr')return null;
 const generic={
 type:p.types,genre:profile.id==='custom'&&!profile.customSettings?[profile.label,...p.topics]:p.topics,audience:p.audiences,goal:[...p.goals,'Awareness','Grow the mailing list','Increase website visits'],
 platform:['Instagram','Facebook','TikTok','YouTube','Email newsletter','Website','Other'],
 deliverables:['One Instagram feed post','One Facebook post','One short promotional video','One Story','Email newsletter'],
 action:['Prepare promotional artwork','Check destination links','Schedule approved posts','Record campaign results'],
 cta:[...p.cta,'Find out more','Follow for updates'],
 brief:['Clear editorial background, brand colours, no lettering','Clean neutral background for actual business photography, no lettering'],
 learning:['Compare two calls to action using measured results.','Compare posting times and link clicks.'],
 source:['Facebook Insights','Instagram Insights','TikTok Analytics','Website analytics','Email campaign report','Manual campaign records'],
 label:['Instagram','Facebook','TikTok','Website','Short video','Feed post','Story','Email newsletter'],
 promotionLabel:[p.types[0],'Weekly promotion','Special offer','Customer story','Seasonal promotion','Follow-up promotion'],
 sceneBrief:['Clean branded background with soft natural motion, no lettering','Subtle light and gentle camera movement, no lettering'],
 format:['Square post','Portrait feed','Story / short video cover','Landscape promotion']
 };
 const q=profile.customSettings,offer=q?.offers[0],audience=q?.customers[0],g=q?customBusinessGoal(q.goal):null;
 const tailored=q?{
  platform:q.reach==='Local'?['Business website','Google Business Profile','Local community group']:q.reach==='Online'?['Business website','Email newsletter','Instagram','Facebook']:['Business website','Google Business Profile','Email newsletter'],
  deliverables:[offer+' photo or video showcase','Helpful '+offer+' carousel','Customer-approved example for '+audience],
  action:['Confirm actual '+offer+' details and public link','Prepare content for '+audience,'Record actual '+g[2].toLowerCase()],
  brief:['Clean backdrop for real '+offer+' imagery, no lettering','Brand-colour editorial background for '+offer+', no lettering'],
  learning:['Compare '+offer+' promotions using recorded '+g[2].toLowerCase()+'.','Compare genuine customer questions from '+audience+'.'],
  source:[g[3],'Website analytics','Manual business records'],
  label:[offer+' spotlight',offer+' guide','Business website'],
  promotionLabel:[offer+' spotlight',offer+' update','Helpful '+offer+' tip'],
  sceneBrief:['Subtle brand-colour movement behind actual '+offer+' footage, no lettering','Clean visual backdrop for '+offer+', no lettering']
 }:{};
 const specific=[...(tailored[key]||[]),...(sectorChoices[p.id]?.[key]||[])];
 if(!generic[key])return null;
 return [...new Set([...specific,...generic[key]])];
}

const sectorArtworkLayouts={
 music:['Release announcement','Recording session','Studio tour','Production tip','Radio show','Countdown','Minimal cover'],
 hair:['Salon spotlight','Appointment invitation','Haircare tip','Client transformation','Countdown','Minimal cover'],
 coffee:['Menu spotlight','Seasonal drinks','Visit the café','Café event','Countdown','Minimal cover'],
 property:['Property spotlight','Viewing invitation','Valuation invitation','Property guidance','Countdown','Minimal cover'],
 retail:['New arrivals','Gift guide','Shop event','Product spotlight','Countdown','Minimal cover'],
 online:['Product spotlight','Collection reveal','Restock notice','Product guide','Countdown','Minimal cover'],
 restaurant:['Dish spotlight','Table invitation','Seasonal menu','Takeaway spotlight','Countdown','Minimal cover'],
 pub:['Pub event','Quiz night','Food spotlight','Venue invitation','Countdown','Minimal cover'],
 services:['Service spotlight','Availability update','Helpful guide','Quote invitation','Countdown','Minimal cover'],
 custom:['Business spotlight','Product or service showcase','Helpful guide','Business announcement','Countdown','Minimal cover']
};
const dtrArtworkLayouts=['Release announcement','Radio show','Countdown','Merchandise / service','Minimal cover'];
function businessArtworkLayouts(profile){
 const p=businessProfile(profile),q=p.customSettings;
 if(q){const specific={'Products':['Product spotlight','New arrivals','Product guide'],'Services':['Service spotlight','Availability update','Quote invitation'],'Products and services':['Product spotlight','Service spotlight','Helpful guide'],'Events or membership':['Venue invitation','Business announcement','Countdown']}[q.model];return [...new Set([...specific,...sectorArtworkLayouts.custom])];}
 return (sectorArtworkLayouts[p.id]||dtrArtworkLayouts).slice();
}
function businessVideoOptions(profile,available,selected=''){
 const p=businessProfile(profile),id=p.id,list=Array.isArray(available)?available:[],bySector={hair:['Artwork pulse','Aurora Flow','Release showcase','Prism Tide'],coffee:['Artwork pulse','Release showcase','Liquid Marble','Aurora Flow'],property:['Release showcase','Artwork pulse','Aurora Flow'],retail:['Artwork pulse','Release showcase','Prismatic Ink'],online:['Release showcase','Artwork pulse','Prismatic Ink'],restaurant:['Artwork pulse','Release showcase','Aurora Flow'],pub:['Artwork pulse','Release showcase','Prism Tide','High energy'],services:['Artwork pulse','Release showcase','Aurora Flow'],custom:['Artwork pulse','Release showcase','Aurora Flow']};
 if(id==='dtr'||id==='music')return list.slice();
 return [...new Set([...(p.customSettings?([businessPreset(p).video,...(bySector[id]||bySector.custom)]):(bySector[id]||bySector.custom)).filter(v=>list.includes(v)),...(list.includes(selected)?[selected]:[]),...list])];
}
function artworkLayoutForCampaign(c){
 if(!c?.businessType)return null;
 const profile=campaignBusinessProfile(c),list=businessArtworkLayouts(profile),type=String(c.type||'').toLowerCase();
 if(profile.id==='dtr'||profile.id==='music'&&/music release|radio|merchandise/i.test(type))return null;
 const matches={music:[[/recording session/,'Recording session'],[/studio hire/,'Studio tour'],[/mixing|mastering|workshop/,'Production tip']],hair:[[/appointment|availability/,'Appointment invitation'],[/before|after/,'Client transformation']],coffee:[[/seasonal/,'Seasonal drinks'],[/local event/,'Café event']],property:[[/open house|viewing/,'Viewing invitation'],[/valuation/,'Valuation invitation'],[/market update/,'Property guidance']],retail:[[/collection|gift/,'Gift guide'],[/event/,'Shop event']],online:[[/restock/,'Restock notice'],[/collection/,'Collection reveal'],[/guide/,'Product guide']],restaurant:[[/takeaway/,'Takeaway spotlight'],[/menu/,'Seasonal menu']],pub:[[/quiz/,'Quiz night'],[/food|menu/,'Food spotlight']],services:[[/availability/,'Availability update'],[/story|guide/,'Helpful guide']]};
 return (matches[profile.id]||[]).find(([pattern])=>pattern.test(type))?.[1]||list[0];
}

const kinds=['Instagram post','Facebook post','TikTok video','Instagram / Facebook Story','Short video idea','General promotion','Creator outreach','Creator brief','Press / radio pitch'];
const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
function offsetDate(date,days){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';const d=new Date(date+'T12:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return '';d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
function tasks(){return [{id:'r1',step:'research',days:-21,text:'Find relevant creators, DJs, radio shows or communities'},{id:'r2',step:'research',days:-14,text:'Review sources and shortlist the best contacts'},{id:'c1',step:'content',days:-14,text:'Prepare promotional copy and artwork or video'},{id:'c2',step:'content',days:-7,text:'Prepare a creator brief and check links'},{id:'o1',step:'outreach',days:-10,text:'Send approved, personalised outreach manually'},{id:'o2',step:'outreach',days:-3,text:'Follow up where appropriate and confirm collaborations'},{id:'o3',step:'outreach',days:0,text:'Publish approved launch content on chosen channels'},{id:'o4',step:'outreach',days:2,text:'Check live content and respond to engagement'},{id:'v1',step:'review',days:7,text:'Record campaign results and lessons learned'}];}
function newCampaign(data){return {...data,id:id(),done:{plan:true},checked:{},contacts:[],drafts:[],results:{},advice:[],opportunities:[],created:today()};}
const mediaKinds=['Artwork','Logo','Scene image','Music track','Footage','Finished video'];
function mediaRecord(value){
 if(!value||!mediaKinds.includes(value.kind)||typeof value.id!=='string'||!/^[a-f0-9]{64}$/.test(value.id))return null;
 const record={kind:value.kind,id:value.id,name:String(value.name||value.kind).slice(0,120),campaignId:String(value.campaignId||'').slice(0,80),campaignName:String(value.campaignName||'').slice(0,120),genre:String(value.genre||'').slice(0,100)};
 if(value.kind==='Footage'&&value.source&&typeof value.source==='object')record.source={provider:String(value.source.provider||'').slice(0,20),page:String(value.source.page||'').slice(0,500),creator:String(value.source.creator||'').slice(0,100),recordedOn:String(value.source.recordedOn||'').slice(0,10)};
 return record;
}
function mediaCatalogue(state,currentId=''){
 const map=new Map(),campaigns=Array.isArray(state?.campaigns)?state.campaigns:[],pins=Array.isArray(state?.mediaFavourites)?state.mediaFavourites:[];
 const add=(value,pinned=false)=>{const r=mediaRecord(value);if(!r)return;const key=r.kind+'|'+r.id,old=map.get(key);
  if(!old){map.set(key,{...r,pinned,references:pinned?0:1,related:r.campaignId===currentId&&!!currentId});return;}
  old.pinned=old.pinned||pinned;if(!pinned)old.references++;
  if(r.source?.page&&!old.source?.page)old.source=r.source;
  if(currentId&&r.campaignId===currentId&&!old.related){old.related=true;if(!old.pinned){old.name=r.name;old.campaignId=r.campaignId;old.campaignName=r.campaignName;old.genre=r.genre;}}
 };
 for(const value of pins.slice(0,150))add(value,true);
 add({kind:'Logo',id:state?.defaultLogoId,name:(state?.brand||'Default brand')+' — logo'});
 for(const row of savedBusinessSetups(state))add({kind:'Logo',id:row.defaultLogoId,name:row.brand+' — saved setup logo'});
 for(const c of campaigns){const context={campaignId:c.id,campaignName:c.name,genre:c.genre};add({...context,kind:'Logo',id:c.identity?.logoId,name:(c.identity?.name||c.name)+' — logo'});for(const d of c.drafts||[]){
  for(const [kind,id,name] of [['Artwork',d.imageId,c.name+' — post artwork'],['Scene image',d.sceneId,c.name+' — scene image'],['Music track',d.audioId,d.audioName||c.name+' — music'],['Finished video',d.videoId,c.name+' — '+d.kind]])add({...context,kind,id,name});
  for(const clip of Array.isArray(d.footageClips)?d.footageClips:[])add({...context,kind:'Footage',id:clip.id,name:clip.name,source:clip.source});
 }for(const art of c.artworks||[]){add({...context,kind:'Artwork',id:art.backgroundId,name:(art.design?.headline||c.name)+' — background'});add({...context,kind:'Logo',id:art.logoId,name:(art.design?.brand||c.name)+' — logo'});}}
 const genre=String(campaigns.find(c=>c.id===currentId)?.genre||'').toLowerCase().trim();
 return Array.from(map.values()).sort((a,b)=>Number(b.related)-Number(a.related)||Number(b.pinned)-Number(a.pinned)||Number(!!genre&&b.genre.toLowerCase().trim()===genre)-Number(!!genre&&a.genre.toLowerCase().trim()===genre)||a.name.localeCompare(b.name));
}
// Only offer a one-tap recommendation for a single unambiguous campaign asset.
function mediaReuseChoices(state,currentId,kinds,target){
 const rows=mediaCatalogue(state,currentId).filter(r=>kinds.includes(r.kind)),related=rows.filter(r=>r.related),other=rows.filter(r=>!r.related),preferredKind=({cover:'Artwork',background:'Artwork',scene:'Scene image',track:'Music track',footage:'Footage',logo:'Logo'})[target];
 const eligible=related.filter(r=>r.kind===preferredKind);
 return {related,other,recommended:eligible.length===1?eligible[0]:null};
}
function normalize(c){for(const k of ['done','checked','results']){if(!c[k]||Array.isArray(c[k])||typeof c[k]!=='object')c[k]={};}for(const k of ['contacts','drafts','advice','opportunities','measurements']){if(!Array.isArray(c[k]))c[k]=[];}return c;}
function next(c){return steps.find(s=>!c.done[s.id])||null;}
function progress(c){return Math.round(100*steps.filter(s=>c.done[s.id]).length/steps.length);}
function campaignTasks(c){
 const base=tasks();
 if(!isBusinessCampaign(c))return base;
 const labels={r1:'Choose customer channels or use your own website and social accounts',r2:'Review useful sources or decide to promote on your own channels',c1:'Prepare and review customer-facing posts and artwork',o3:'Publish approved content on your chosen channels',o4:'Check live posts, customer questions and link accuracy',v1:'Record actual enquiries, bookings, sales or other measured results'};
 const q=campaignBusinessProfile(c).customSettings;if(q){labels.r1='Choose channels that reach '+q.customers[0];labels.c1='Prepare accurate '+q.offers[0]+' promotional content';labels.v1='Record actual '+customBusinessGoal(q.goal)[2].toLowerCase()+' using your own records';}
 // Creator outreach is optional. If relationships or older actions exist, keep their checklist.
 const hasContacts=(c.contacts||[]).length>0||['c2','o1','o2'].some(k=>c.checked?.[k])||(c.drafts||[]).some(d=>d.kind==='Creator brief'||d.contactId);
 return base.filter(t=>hasContacts||!['c2','o1','o2'].includes(t.id)).map(t=>({...t,text:labels[t.id]||t.text,days:({r1:-7,r2:-5,c1:-3,c2:-2,o1:-3,o2:-1,o3:0,o4:2,v1:7})[t.id]??t.days}));
}
function taskList(c,step){return campaignTasks(c).map(t=>{const date=offsetDate(c.date,t.days);return {...t,date:isBusinessCampaign(c)&&date&&offsetDate(c.created,0)&&date<c.created?c.created:date,done:!!c.checked[t.id]};}).concat(opportunityTasks(c),followupTasks(c)).filter(t=>!step||t.step===step).sort((a,b)=>a.date.localeCompare(b.date));}
function searches(c){const q=[c.genre,c.audience].filter(Boolean).join(' ')||c.type;if(c.businessType&&!isMusicBusiness(c.businessType))return [{name:'Local communities',url:'https://www.google.com/search?q='+encodeURIComponent(q+' local community business events')},{name:'Instagram creators',url:'https://www.google.com/search?q='+encodeURIComponent('site:instagram.com '+q+' local creator')},{name:'Public business directories',url:'https://www.google.com/search?q='+encodeURIComponent(q+' local business directory')},{name:'Local press',url:'https://www.google.com/search?q='+encodeURIComponent(q+' local press events')}];return [{name:'TikTok creators',url:'https://www.google.com/search?q='+encodeURIComponent('site:tiktok.com '+q+' creator music')},{name:'Instagram creators',url:'https://www.google.com/search?q='+encodeURIComponent('site:instagram.com '+q+' DJ music creator')},{name:'YouTube channels',url:'https://www.youtube.com/results?search_query='+encodeURIComponent(q+' music DJ')},{name:'Radio and playlists',url:'https://www.google.com/search?q='+encodeURIComponent(q+' radio show playlist curator')},{name:'Recent trend research',url:'https://www.google.com/search?q='+encodeURIComponent(q+' music social media trends')},{name:'TikTok Creative Center',url:'https://ads.tiktok.com/business/creativecenter/'}];}
function draft(c,kind,brand){
 if(isBusinessCampaign(c)&&promotionProfile(kind))return promotionText(c,brand,kind,promotionOptions(c,{},kind));
 if(isBusinessCampaign(c)&&kind==='Press / radio pitch')return 'Subject: '+brand+' — '+c.name+'\n\nHello [name],\nI’m getting in touch about '+c.name+' because [verified reason this fits your readers].\n'+(c.link||'[verified public link]')+'\n[Add accurate business details and relevant dates.]\nThanks for considering it.';
 const n=c.name,b=brand||'Dark Trooper Recordings',g=c.genre||c.type,l=c.link||'[insert verified link]',d=c.date||'[date]';switch(kind){case 'Instagram post':return instagramCaption(c,b);case 'Short video idea':return `0–3s: Show the title ${n} and a strong visual hook.\n3–12s: Use a cleared clip or relevant product/course preview.\n12–20s: Explain why ${c.audience||'your audience'} might enjoy it.\nEnd: Add release date ${d} and clear call to action.\nUse only audio and visuals you have permission to use.`;case 'Creator outreach':return `Hi [name],\n\nI enjoyed [specific recent content you genuinely reviewed]. I’m working on ${n} at ${b} and thought it might suit your audience because [specific reason].\n\nWould you be interested in hearing more? Here’s a link: ${l}\n\nIf it isn’t a fit, no worries at all.\nThanks,\n[Your name]`;case 'Creator brief':return `Campaign: ${n}\nBrand: ${b}\nLaunch date: ${d}\nAudience: ${c.audience}\nGoal: ${c.goal}\nContent idea: [agree with creator]\nDeliverables and dates: [agree]\nPayment and usage rights: [agree in writing]\nDisclosure: Clearly disclose any paid or gifted promotion as required.\nLink: ${l}\nApproval and reporting: [agree]`;case 'Press / radio pitch':return `Subject: ${b} — ${n}\n\nHi [name],\nI’m getting in touch about ${n}, scheduled for ${d}. It may be relevant to your ${g} audience.\nListen / find out more: ${l}\n[Add verified release details, artist credits and why it fits the outlet.]\nThanks for considering it.`;default:return `Discover ${n} from ${b}. Available ${d}. Find out more: ${l}`;}}
const titles={plan:'Your promotional plan',research:'Find the right people',content:'Create promotional content',outreach:'Prepare to contact creators',review:'Understand your results',goal:'Choose a measurable goal'};
function context(c,brand,action){const out={action,brand};for(const key of ['name','type','date','genre','audience','goal','budget','link'])out[key]=String(c[key]??'').slice(0,1000);if(c.businessType)out.businessType=String(c.businessType).slice(0,100);return out;}
function prompt(c,brand,action){return `Act as a practical UK ${isBusinessCampaign(c)?'small-business':'independent music'} marketing adviser. Campaign details: ${JSON.stringify(context(c,brand,action))}. Task: ${titles[action]||action}. Provide plain English, specific steps and affordable options. Verify current claims against public sources if available; give URLs and dates. Do not invent names, metrics or contacts. Do not send messages or publish anything. Respect platform rules and UK marketing/privacy requirements.`;}
function budget(c){const p=Math.max(0,Math.round((Number(c.budget)||0)*100));if(!p)return {content:0,creators:0,test:0,reserve:0};const content=Math.floor(p*.25),creators=Math.floor(p*.45),test=Math.floor(p*.2);return {content:content/100,creators:creators/100,test:test/100,reserve:(p-content-creators-test)/100};}
// Sector-specific, illustrative spending ceilings. A budget is never an
// instruction to advertise; the free route is always available.
function businessMarketingFocus(c,amount=c?.budget){
 const sector=campaignBusinessProfile(c).id;
 if(!c?.businessType||sector==='dtr')return null;
 const type=String(c.type||''),goal=String(c.goal||'');
 const rows={
  music:[['Show the recording space or an approved session example.','Share the actual service and enquiry link with artists who already follow you.','Follow up on genuine enquiries and record booked sessions.'],['Session photography or editing','Small artist-facing promotion test','Keep uncommitted'],[40,20]],
  hair:[['Use a client-approved before-and-after photo or show the treatment.','Share your booking link and only confirmed appointment availability.','Invite existing opted-in clients to rebook, then record actual bookings.'],['Service photos or short clips','Small local appointment promotion test','Keep uncommitted'],[30,25]],
  coffee:[['Photograph the actual drink, cake or menu item.','Share opening times, location and the verified menu with local customers.','Use your own social and opted-in email audience, and record visits or orders.'],['Menu photography or design','Small local footfall promotion test','Keep uncommitted'],[30,20]],
  property:[['Use authorised photographs of the actual listing or explain the valuation service.','Share the verified listing or valuation link and accurate viewing details.','Record genuine viewing or valuation enquiries, not just clicks.'],['Listing or service photography','Small compliant listing promotion test','Keep uncommitted'],[40,20]],
  retail:[['Show actual stock, product details and the shop display.','Share the current collection, shop location or verified product link.','Ask existing opted-in customers what they want and record visits or sales.'],['Product photos or display artwork','Small local product promotion test','Keep uncommitted'],[30,30]],
  online:[['Show the actual product in use and confirm the product page and checkout.','Share the product with your own social and opted-in email audience.','Record actual orders and compare costs against product margins.'],['Product photos or demonstrations','Small product conversion test','Keep uncommitted'],[25,35]],
  restaurant:[['Use a photograph of the actual dish, menu or dining experience.','Share the verified reservation or takeaway link, with confirmed hours.','Record real table bookings or takeaway orders and adapt the next promotion.'],['Dish photography or menu creative','Small local reservation promotion test','Keep uncommitted'],[30,25]],
  pub:[['Show the venue, a real food special or an actual event.','Share verified opening times and event booking details with the appropriate audience.','Record actual bookings or visits; keep alcohol-related promotion age-appropriate.'],['Venue or event artwork','Small compliant local promotion test','Keep uncommitted'],[25,20]],
  services:[['Show a real service example or explain a common customer question.','Share a verified enquiry link and correct service area.','Measure genuine quote requests or bookings rather than predicted demand.'],['Service demonstration or photos','Small enquiry promotion test','Keep uncommitted'],[30,20]],
  custom:[['Show the actual product, service or event with confirmed facts.','Share through the website, own social channels and opted-in email if available.','Record the real customer action you want to improve.'],['Useful photos or content','Small measurable promotion test','Keep uncommitted'],[30,20]]
 };
 let [steps,labels,weights]=rows[sector]||rows.custom;
 const custom=campaignBusinessProfile(c).customSettings;if(custom){steps=['Show a real example of '+custom.offers[0]+'.','Share accurate details and the relevant public link with '+custom.customers[0]+'.','Record actual '+customBusinessGoal(custom.goal)[2].toLowerCase()+' and compare like-for-like results.'];}
 if(sector==='music'&&/release|radio show/i.test(type)){
  steps=['Use a cleared music clip and accurate artist, release or show information.','Share the verified listening link through your existing audience and relevant communities.','Record real listening or click figures and compare with similar promotions.'];
  labels=['Cleared audio or promotional artwork','Small listener promotion test','Keep uncommitted'];weights=[35,25];
 }
 if(sector==='restaurant'&&/takeaway/i.test(type))labels=[labels[0],'Small takeaway order promotion test',labels[2]];
 if(sector==='property'&&/valuation/i.test(type))labels=[labels[0],'Small valuation enquiry promotion test',labels[2]];
 const outcomes=businessOutcomeChoices(c),metric=sector==='hair'&&/repeat|rebook/i.test(goal)?'Repeat appointments':sector==='retail'&&/visits/i.test(goal)?'Shop visits':sector==='services'&&/quote/i.test(goal+' '+type)?'Quote requests':sector==='restaurant'&&/takeaway/i.test(type+' '+goal)?'Takeaway orders':sector==='music'&&/education|mentoring/i.test(type)?'Course enrolments':outcomes[0]||'Enquiries';
 const value=Number(amount),p=Number.isFinite(value)&&value>0?Math.round(Math.min(1000000000,value)*100):0;
 const first=Math.floor(p*weights[0]/100),second=Math.floor(p*weights[1]/100);
 const caps=[first,second,p-first-second].map((n,i)=>({label:labels[i],amount:n/100}));
 return {sector,steps,metric,maximum:p/100,caps,check:businessCampaignGuidance(c)?.check||'Confirm the real promotion, permissions and public destination.',testNote:'Start free. Only consider a small paid test after checking the destination, real customer demand, platform rules and earlier results. These are illustrative ceilings, not required spend or forecasts. Deduct any prior commitments separately.'};
}
function businessPlanAdvice(c,focus){
 const f=focus||businessMarketingFocus(c);
 if(!f)return '';
 return 'Campaign: '+(c.name||'Your promotion')+'\nGoal: '+(c.goal||'Choose one measurable outcome')+'\nAudience: '+(c.audience||'Your customers')+'\n\nStart free:\n'+f.steps.map((step,i)=>(i+1)+'. '+step).join('\n')+'\n\nBefore promoting: '+f.check+'\nMeasure: '+f.metric+' (record actual results).\n\n'+(f.maximum?'Illustrative maximum campaign budget: £'+f.maximum.toFixed(2)+'\n'+f.caps.map(r=>r.label+': £'+r.amount.toFixed(2)).join('\n'):'Zero-budget approach: use your own website, social and permission-based email channels.')+'\n'+f.testNote+'\n\n'+taskList(c).map(t=>(t.date||'Choose a date')+' — '+t.text).join('\n')+'\nReview dates and approve every post before publishing.';
}
function freeAdvice(c,brand,action){
 const focus=businessMarketingFocus(c);
 if(action==='plan'&&focus)return businessPlanAdvice(c,focus);
 if(action==='goal'&&focus)return 'Choose one primary outcome for '+(c.name||'this promotion')+': '+focus.metric+'. Record the actual customer action from a reliable source. Set your own target from past results. A target is not a forecast. Keep impressions and clicks separate.';
 if(action==='review'&&focus)return 'Record actual '+focus.metric.toLowerCase()+', where measured, along with impressions, clicks and spend. Compare the same outcome definition, reporting source and time window. Unknown values stay unknown. Note one action to repeat and one to change; do not assume every outcome came from this promotion.';
 if(action==='outreach'&&focus&&isBusinessCampaign(c))return 'Start with your own channels. '+focus.steps[1]+' Only contact a relevant person or business if useful, verify contact preferences and record agreed permissions. No creator outreach is required. Never send unsolicited bulk messages.';
if(isBusinessCampaign(c)){
 const a=c.audience||'your customers',n=c.name||'your promotion',goal=c.goal||'one measurable outcome';
 if(action==='research')return 'Reach '+a+' through public communities, local organisations and relevant social profiles. Check current activity and contact rules. If you already have an audience, use your own channels; no outside contacts are required. No live results have been researched.';
 if(action==='content')return 'Prepare a clear image or useful example of '+n+'. Verify details, price or availability, check permissions and include the actual destination link. Start with Facebook and Instagram. Add video only when useful.\n\n'+draft(c,'Facebook post',brand);

 }
 const a=c.audience||'your audience',g=c.genre||c.type||'your topic',money=budget(c),fmt=n=>'£'+n.toFixed(2),n=c.name||'your campaign';switch(action){
case 'goal':return `Choose one primary goal before starting:\n1. Awareness: track views or impressions of ${n}.\n2. Interest: track visits to your verified campaign link.\n3. Action: track sales, enquiries or bookings if relevant.\nChoose your own target based on previous results and budget. A target is not a forecast.`;
case 'research':return `Focus on people who already reach ${a}.\nSearch: ${g} DJ, ${g} music creator, ${g} community, ${g} radio show.\nOpen each profile and check recent posts, genre relevance, real interactions and contact preferences. Save the source and date checked. Avoid paying for followers or guaranteed streams. No live results have been researched.`;
case 'content':return `Prepare three pieces for ${n}:\n1. Teaser: a cleared music clip or relevant preview, with date.\n2. Story: explain why ${a} might enjoy it.\n3. Launch: share the verified link and one clear call to action.\n${draft(c,'Short video idea',brand)}\n${draft(c,'Instagram post',brand)}`;
case 'outreach':return `${draft(c,'Creator outreach',brand)}\n\n${draft(c,'Creator brief',brand)}\nCheck contact preferences and don't send duplicate unsolicited messages.`;
case 'review':return `Record spend, impressions, clicks and conversions using actual reports. Compare results with: ${c.goal||'your stated goal'}.\nCalculate cost per click only if clicks are known and greater than zero. Record one thing to repeat, one thing to change, and one uncertainty. Do not interpret an unmeasured result as zero.`;
default:return `Campaign: ${n}\nGoal: ${c.goal||'Choose one measurable outcome'}\nAudience: ${a}\nRecommended channels: your website, relevant music communities and one or two social channels you already use.\n${Number(c.budget)>0?`Illustrative maximum allocation (not spending instructions):\nContent ${fmt(money.content)}; creator collaborations ${fmt(money.creators)}; small tests ${fmt(money.test)}; reserve ${fmt(money.reserve)}.`:'Zero-budget approach: use owned channels, cleared clips, organic community participation and existing relationships.'}\n${taskList(c).map(t=>`${t.date||'Set a date'} — ${t.text}`).join('\n')}\nReview the proposed plan and adapt dates that have already passed. Do not spend or publish without approval.`;
}}
const fitCriteria=[{id:'genre',label:'Their content fits your genre or topic',weight:30},{id:'audience',label:'Their audience matches the people you want to reach',weight:30},{id:'activity',label:'They have recent, relevant public activity',weight:15},{id:'engagement',label:'Public interactions appear relevant and genuine',weight:15},{id:'format',label:'Their content format suits your promotion',weight:10}];
const fitOptions=['Not checked','Yes','No'];
function assess(p){
 const checks=p.fit&&typeof p.fit==='object'?p.fit:{};
 const known=fitCriteria.filter(k=>['Yes','No'].includes(checks[k.id]));
 const points=known.filter(k=>checks[k.id]==='Yes').reduce((n,k)=>n+k.weight,0);
 const coverage=known.reduce((n,k)=>n+k.weight,0);
 const evidence=typeof p.evidence==='string'&&p.evidence.trim().length>0;
 const reviewed=!!p.reviewedOn&&evidence&&known.length===fitCriteria.length;
 const blocked=p.permission==='Do not contact'||p.stage==='Not proceeding';
 const candidate=reviewed&&!blocked&&!p.reviewDecision&&points>=70&&checks.genre==='Yes'&&checks.audience==='Yes';
 return {points,coverage,checked:known.length,reviewed,candidate,blocked,label:blocked?'Do not contact':!reviewed?'Needs review':candidate?'Strong potential fit':points>=50?'Consider carefully':'Lower fit'};
}
function contactVerificationGuide(p={},day=today()){
 const a=assess(p),checks=p.fit||{},missing=fitCriteria.find(k=>!['Yes','No'].includes(checks[k.id]));
 if(a.blocked)return {step:'restricted',field:'permission',title:'Do not contact',detail:'Keep the restriction recorded. Do not prepare outreach.'};
 if(!String(p.name||'').trim()||!profileKey(p.url))return {step:'source',field:!String(p.name||'').trim()?'name':'url',title:'Check the original profile',detail:'Confirm the name and public source link.'};
 if(missing)return {step:'fit',field:'fit_'+missing.id,title:'Check suitability',detail:missing.label+'. Choose Not checked if the source does not establish this.'};
 if(!String(p.evidence||'').trim())return {step:'evidence',field:'evidence',title:'Record what you found',detail:'Add a short note about the original source and why it fits.'};
 if(!offsetDate(p.reviewedOn,0)||p.reviewedOn>day)return {step:'date',field:'reviewedOn',title:'Confirm the review date',detail:'Enter the date you personally checked the source.'};
 if(!['Public business contact available','Invited contact'].includes(p.permission))return {step:'permission',field:'permission',title:'Check contact preferences',detail:'Confirm whether business contact is welcome. Do not guess or send a message if uncertain.'};
 if(!assess({...p,reviewDecision:undefined}).candidate)return {step:'reviewed',field:'save',title:'Save your review',detail:'The checks do not suggest a strong fit. You can keep this source without pursuing it.'};
 return {step:'ready',field:'save',title:'Save your review',detail:'Your checks suggest a strong fit. Save before deciding whether to shortlist; no message will be sent.'};
}
function nextPotentialContact(contacts=[]){
 return contacts.filter(p=>p.reviewDecision==='potential'&&!assess(p).blocked&&!p.shortlisted).slice().sort((a,b)=>(Number.isFinite(b.leadPriority)?b.leadPriority:-1)-(Number.isFinite(a.leadPriority)?a.leadPriority:-1)||assess(b).checked-assess(a).checked||String(a.name).localeCompare(String(b.name)))[0]||null;
}
function shortlist(contacts){return contacts.filter(p=>p.shortlisted===true&&assess(p).candidate).sort((a,b)=>assess(b).points-assess(a).points||String(a.name).localeCompare(String(b.name)));}
function rankedContacts(contacts){return contacts.slice().sort((a,b)=>Number(assess(b).candidate)-Number(assess(a).candidate)||Number(assess(b).reviewed)-Number(assess(a).reviewed)||assess(b).points-assess(a).points||String(a.name).localeCompare(String(b.name)));}
function cleanSearchText(value){return String(value??'').replace(/<[^>]*>/g,' ').replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[#*_~`]+/g,' ').replace(/\s+/g,' ').trim();}
function searchExcerpt(value,max=190){const s=cleanSearchText(value);if(s.length<=max)return s;const part=s.slice(0,max-1),space=part.lastIndexOf(' ');return (space>max*.6?part.slice(0,space):part)+'…';}
function researchCards(rows,contacts=[]){
 const existing=new Set(contacts.map(p=>profileKey(p.url)).filter(Boolean)),seen=new Set(),out=[];
 for(const z of Array.isArray(rows)?rows.slice(0,8):[]){
  if(!z||typeof z.url!=='string')continue;
  let u;try{u=new URL(z.url);}catch{continue;}
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password)continue;
  const key=profileKey(u.href);if(!key||seen.has(key))continue;seen.add(key);
  const host=u.hostname.replace(/^www\./i,''),platform=platformHint(u.href),path=u.pathname.replace(/\/+$/,'');
  const profile=platform==='Instagram'?/^\/[A-Za-z0-9_.]+$/.test(path)&&!/^\/(?:p|reel|reels|explore|stories|accounts)$/i.test(path):platform==='TikTok'?/^\/@[A-Za-z0-9_.]+$/.test(path):platform==='YouTube'?/^\/(?:@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)$/.test(path):false;
  const title=searchExcerpt(z.title,150)||host;
  let snippet=cleanSearchText(z.snippet);
  const originalTitle=cleanSearchText(z.title);if(originalTitle&&snippet.toLowerCase().startsWith(originalTitle.toLowerCase()))snippet=snippet.slice(originalTitle.length).trim();
  snippet=snippet.replace(/^[\s|:–—-]+/,'');
  out.push({url:u.href,title,host,platform,kind:profile?'Profile / channel':platform!=='Other'?'Content / source':'Website / research source',profile,excerpt:searchExcerpt(snippet),snippet:String(z.snippet??'').slice(0,1000),date:z.date||'',alreadySaved:existing.has(key)});
 }
 return out.sort((a,b)=>Number(b.profile)-Number(a.profile));
}
function researchLead(z){return {id:id(),leadTitle:z.title,leadPriority:Number.isFinite(z.score)?z.score:null,leadReason:String(z.reason||'').slice(0,500),leadReviewMode:String(z.reviewMode||'').slice(0,80),leadExcerpt:String(z.excerpt||'').slice(0,190),name:z.title,platform:z.platform,url:z.url,stage:'Identified',permission:'Not checked',fit:{},evidence:'',reviewedOn:'',notes:'Saved search lead. Confirm the actual creator or organisation name and check the original source before outreach.',shortlisted:false,sourceLead:true};}
function profileKey(url){try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))return '';const host=u.hostname.toLowerCase().replace(/^www\./,'');const path=u.pathname.replace(/\/+$/,'')||'/';return host+path+(host==='youtube.com'&&path==='/watch'?'?v='+(u.searchParams.get('v')||''):'');}catch{return '';}}
// Directory identity is a matching public source URL, not a claim of real-world identity.
function contactDirectory(campaigns=[],target={}){
 const groups=new Map(),existing=new Set((target.contacts||[]).map(p=>profileKey(p.url)).filter(Boolean)),terms=leadTerms([target.genre,target.audience].join(' '));
 for(const campaign of campaigns||[])for(const p of campaign.contacts||[]){
  const key=profileKey(p.url);if(!key)continue;
  if(!groups.has(key))groups.set(key,{key,sources:[],restricted:false,existing:existing.has(key)});
  const row=groups.get(key);row.sources.push({campaignId:campaign.id,campaignName:campaign.name,p,genre:campaign.genre||'',audience:campaign.audience||''});
  if(p.permission==='Do not contact')row.restricted=true;
 }
 const rows=[];
 for(const row of groups.values()){
  const others=row.sources.filter(s=>s.campaignId!==target.id);if(!others.length)continue;
  const eligible=others.filter(s=>!assess(s.p).blocked&&!['background','rejected','deferred','submission'].includes(s.p.reviewDecision));
  if(!eligible.length&&!row.restricted)continue;
  const ranked=(eligible.length?eligible:others).map(s=>{const found=new Set(leadTerms([s.genre,s.audience,s.p.name].join(' ')));return {...s,matches:terms.filter(t=>found.has(t))};}).sort((a,b)=>b.matches.length-a.matches.length||Number(assess(b.p).reviewed)-Number(assess(a.p).reviewed)||String(b.p.reviewedOn||'').localeCompare(String(a.p.reviewedOn||'')));
  const best=ranked[0];rows.push({...row,source:best,matches:best.matches,previousSends:others.reduce((n,s)=>n+sentCount(s.p),0),campaignCount:new Set(others.map(s=>s.campaignId)).size});
 }
 return rows.sort((a,b)=>Number(a.restricted||a.existing)-Number(b.restricted||b.existing)||b.matches.length-a.matches.length||Number(assess(b.source.p).reviewed)-Number(assess(a.source.p).reviewed)||String(a.source.p.name).localeCompare(String(b.source.p.name)));
}
function restrictedContactSource(campaigns,url){
 const key=profileKey(url);return !!key&&(campaigns||[]).some(c=>(c.contacts||[]).some(p=>profileKey(p.url)===key&&p.permission==='Do not contact'));
}
function applyContactRestrictions(campaigns=[]){
 const keys=new Set(campaigns.flatMap(c=>(c.contacts||[]).filter(p=>p.permission==='Do not contact').map(p=>profileKey(p.url))).filter(Boolean));
 for(const c of campaigns)for(const p of c.contacts||[])if(keys.has(profileKey(p.url))){
  p.permission='Do not contact';p.shortlisted=false;p.stage='Not proceeding';delete p.followup;if(c.checked)delete c.checked['follow-'+p.id];
  for(const d of c.drafts||[])if(d.contactId===p.id)d.approved=false;
 }
}
function reuseContact(row){
 if(!row||row.restricted||row.existing||!row.source?.p)return null;const p=row.source.p;
 return {id:id(),name:String(p.name||'Public contact').slice(0,150),url:p.url,platform:p.platform||platformHint(p.url),stage:'Identified',permission:'Not checked',fit:{},evidence:'',reviewedOn:'',shortlisted:false,sourceLead:true,reviewDecision:'potential',notes:'Reused public contact from '+String(row.source.campaignName||'an earlier campaign').slice(0,120)+'. Review fit and contact preference for this campaign. Previous conversation records remain in their original campaigns.'};
}
function platformHint(url){try{const h=new URL(url).hostname.toLowerCase().replace(/^www\./,'');if(h==='tiktok.com'||h.endsWith('.tiktok.com'))return 'TikTok';if(h==='instagram.com'||h.endsWith('.instagram.com'))return 'Instagram';if(h==='youtube.com'||h.endsWith('.youtube.com')||h==='youtu.be')return 'YouTube';}catch{}return 'Other';}

const opportunityKinds=[{id:'formats',title:'Content ideas & formats',description:'Find ways to present your release or promotion.',query:'social media content formats short video music promotion',action:'Create and review one original promotional video idea'},{id:'communities',title:'Communities & audiences',description:'Find relevant music groups, channels and communities.',query:'music communities radio playlists events',action:'Review community rules and prepare an appropriate introduction'},{id:'collabs',title:'Collaborations & events',description:'Find potential partners and relevant events.',query:'music collaborations promoters events open submissions',action:'Check the opportunity requirements and prepare a personalised pitch'},{id:'trends',title:'Recent trends & sounds',description:'Find recent examples and investigate their relevance.',query:'recent music promotion trends sounds social media',action:'Check recency and music rights, then adapt one idea to your campaign'}];
const businessOpportunityKinds=[
 {id:'formats',title:'Content ideas & formats',description:'Find practical ways to show your products, services or helpful tips.',query:'business social media helpful content formats product service examples',action:'Create and review one useful customer-facing post'},
 {id:'communities',title:'Customer communities',description:'Find public local groups and relevant customer communities.',query:'local customer community groups public official events',action:'Check group rules and prepare a useful introduction only where permitted'},
 {id:'collabs',title:'Local partnerships & events',description:'Find potential business partners, public events and relevant publications.',query:'local business events community partnerships editorial listings',action:'Check the opportunity and prepare a personalised proposal if appropriate'},
 {id:'trends',title:'Current content ideas',description:'Explore relevant recent examples and check their source dates.',query:'recent small business customer marketing content ideas examples',action:'Verify recency and artwork permissions, then adapt one suitable idea'}
];
function opportunityKindsFor(c){return isBusinessCampaign(c)?businessOpportunityKinds:opportunityKinds;}
function opportunityQuery(c,kind){const kinds=opportunityKindsFor(c),k=kinds.find(x=>x.id===kind)||kinds[0];return [c.genre,c.audience,k.query,new Date().getFullYear()].filter(Boolean).join(' ').slice(0,300);}
function opportunityAction(kind,c){const kinds=opportunityKindsFor(c);return (kinds.find(x=>x.id===kind)||kinds[0]).action;}
function opportunityTasks(c){return (c.opportunities||[]).filter(o=>o.action&&o.due&&offsetDate(o.due,0)).map(o=>({id:'opp-'+o.id,step:'content',text:o.action,date:o.due,done:!!c.checked['opp-'+o.id],opportunity:true}));}


const outreachKinds=['Initial introduction','Follow-up','Creator brief'];
const communicationKinds=['Message sent','Reply received','Call or meeting','Internal note','Opt-out received'];
const collaborationStages=['Proposed','Agreed externally','Delivered','Cancelled'];
function canOutreach(p){return !!p&&!p.reviewDecision&&!assess(p).blocked&&['Public business contact available','Invited contact'].includes(p.permission)&&!!p.reviewedOn&&typeof p.evidence==='string'&&!!p.evidence.trim();}
function suggestedOutreachKind(p={}){
 if(p.stage==='Replied')return 'Creator brief';
 return sentCount(p)||p.stage==='Contacted'?'Follow-up':'Initial introduction';
}
function outreachMessageIssue(text){
 const value=String(text||'').trim();
 if(!value)return 'Enter your message first.';
 if(/\[(?:name|your name|insert verified campaign link|mention specific public content you reviewed and why it fits|confirm audience|agree externally in writing)\]/i.test(value))return 'Replace the remaining template placeholders before approving or copying.';
 return '';
}
function outreachMessageGuide(p,kind,personal,text,approved){
 if(!canOutreach(p))return {title:'Check contact preferences',detail:'Do not prepare outreach until the contact is suitable.'};
 if(!String(personal||'').trim()&&/\[mention specific public content/i.test(String(text||'')))return {title:'Make it personal',detail:'Use a real detail from their profile or your saved source checks. Then prepare the wording.'};
 const issue=outreachMessageIssue(text);
 if(issue)return {title:'Finish the message',detail:issue};
 if(!approved)return {title:'Review your message',detail:'Confirm the wording, contact rules and that it is appropriate to send.'};
 return {title:'Ready to copy',detail:'Copy and send yourself if appropriate, or save as a draft. Studio does not send messages.'};
}
function outreachDraft(c,p,kind,brand,personal=''){const name=p.name||'[name]',b=brand||'Dark Trooper Recordings',link=c.link||'[insert verified campaign link]',specific=personal.trim()||'[mention specific public content you reviewed and why it fits]';
if(kind==='Follow-up')return 'Hi '+name+',\n\nJust following up on my previous message about '+c.name+' from '+b+'. '+specific+'\n\nIf this is of interest, I would be happy to share further details: '+link+'\n\nIf it is not a fit, no need to reply. I will leave it there.\nThanks,\n[Your name]';
if(kind==='Creator brief')return 'Proposed collaboration — '+c.name+'\nCreator: '+name+'\nBrand: '+b+'\nAudience: '+(c.audience||'[confirm audience]')+'\nLaunch: '+c.date+'\nReason for fit: '+specific+'\nDeliverables, timing, fees, approval, disclosure and usage rights: [agree externally in writing]\nCampaign link: '+link;
return 'Hi '+name+',\n\nI am reaching out from '+b+' about '+c.name+'. '+specific+'\n\nWould you be interested in hearing more about a potential collaboration? Here is a link: '+link+'\n\nNo worries if it is not right for you.\nThanks,\n[Your name]';}
function sentCount(p){return (Array.isArray(p.history)?p.history:[]).filter(h=>h.kind==='Message sent').length;}
function followupReviewState(c,p,day=today()){
 if(!canOutreach(p)||['Agreed','Published'].includes(p.stage))return {status:'unavailable',date:''};
 if(!offsetDate(p.followup,0))return {status:'none',date:''};
 return {status:c?.checked?.['follow-'+p.id]?'completed':p.followup<day?'overdue':p.followup===day?'due':'upcoming',date:p.followup};
}
function followupTasks(c){return (c.contacts||[]).filter(p=>canOutreach(p)&&p.followup&&offsetDate(p.followup,0)&&!['Agreed','Published'].includes(p.stage)).map(p=>({id:'follow-'+p.id,step:'outreach',text:'Review follow-up with '+p.name,date:p.followup,done:!!c.checked['follow-'+p.id],followup:true}));}
function collaborationTotals(c){const rows=(c.contacts||[]).flatMap(p=>Array.isArray(p.collaborations)?p.collaborations:[]).filter(r=>['Agreed externally','Delivered'].includes(r.stage)&&r.fee!==''&&Number.isFinite(Number(r.fee))&&Number(r.fee)>=0);return rows.reduce((n,r)=>n+Math.round(Number(r.fee)*100),0)/100;}
function relationshipDrafts(c,p){
 return (c?.drafts||[]).filter(d=>d.contactId===p?.id&&String(d.text||'').trim()).slice().reverse();
}
function relationshipGuide(c,p,day=today()){
 const drafts=relationshipDrafts(c,p),can=canOutreach(p),due=offsetDate(p.followup,0)&&!c?.checked?.['follow-'+p.id],last=(p.history||[]).filter(h=>offsetDate(h.date,0)).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date))[0]||null;
 if(assess(p).blocked)return {kind:'restricted',title:'Do not contact',detail:'Keep the contact restriction and previous records. No outreach is recommended.',last};
 if(!can)return {kind:'verify',title:'Check contact details',detail:'Confirm the original source and contact preferences before preparing a message.',last};
 if(p.stage==='Published'||p.stage==='Agreed')return {kind:'collaboration',title:nextOutreach(p),detail:'Review your recorded arrangements and results.',last};
 if(due&&p.followup<=day)return {kind:'due',title:'Follow-up review due',detail:'Review the previous conversation. A reminder is not an instruction to send another message.',last};
 if(p.stage==='Replied')return {kind:'reply',title:'Review their reply',detail:'Read the recorded conversation before agreeing next steps.',last};
 if(drafts.length&&!sentCount(p)&&!['Contacted','Replied'].includes(p.stage))return {kind:'draft',title:'Continue your saved message',detail:'Review your existing wording instead of creating another introduction.',draftId:drafts[0].id,last};
 if(sentCount(p)||p.stage==='Contacted')return {kind:'waiting',title:'Review previous contact',detail:due?'Your next follow-up review is already planned.':'Consider whether a follow-up review is appropriate; do not send another introduction.',last};
 return {kind:'new',title:'Prepare a personalised introduction',detail:'Use a genuine detail from the contact’s public content and review the wording.',last};
}
function nextOutreach(p){if(assess(p).blocked)return 'Do not contact';if(!canOutreach(p))return 'Check contact preferences and source';if(p.stage==='Published')return 'Review results';if(p.stage==='Agreed')return 'Check agreed deliverables';if(p.stage==='Replied')return 'Review their reply and discuss next steps';if(sentCount(p)>0)return p.followup?'Review your scheduled follow-up':'Review previous conversation before contacting again';return 'Prepare a personalised introduction';}


function dailyQueue(campaigns,day=today(),publishing=[]){
 const items=[],launches=[];const end=offsetDate(day,7);
 for(const c of campaigns||[]){
  if(!c||!c.id||!c.checked||!c.done)continue;
  const tasksForCampaign=taskList(c);
  for(const t of tasksForCampaign){
   if(t.done||!offsetDate(t.date,0))continue;
   items.push({id:c.id+':'+t.id,campaignId:c.id,campaign:c.name,taskId:t.id,step:t.step,text:t.text,date:t.date,kind:t.followup?'followup':t.opportunity?'opportunity':'task'});
  }
  for(const p of c.contacts||[])for(const r of p.collaborations||[]){
   if(r.stage!=='Agreed externally'||!offsetDate(r.due,0))continue;
   items.push({id:c.id+':deal:'+p.id+':'+r.id,campaignId:c.id,campaign:c.name,contactId:p.id,dealId:r.id,step:'outreach',text:'Check agreed deliverables with '+p.name,date:r.due,kind:'collaboration'});
  }
  const nextStep=next(c);
  if(nextStep&&!tasksForCampaign.some(t=>!t.done&&t.step===nextStep.id))items.push({id:c.id+':step:'+nextStep.id,campaignId:c.id,campaign:c.name,step:nextStep.id,text:'Review and finish '+nextStep.title,date:day,kind:'step'});
  if(nextStep&&offsetDate(c.date,0)&&c.date>=day&&c.date<=end)launches.push({id:c.id,name:c.name,date:c.date});
 }
 for(const r of publishing){
  if(!r.exists||(!offsetDate(r.suggested,0)&&!localDay(r.due))||['published','marked','manualDone'].includes(r.status))continue;
  const action=publicationAction(r,day);if(!action)continue;
  items.push({id:r.campaign+':promotion:'+r.draft+':'+(r.key||'local'),campaignId:r.campaign,campaign:r.campaignName,draftId:r.draft,receiptKey:r.key||'',step:'content',text:action.text+' — '+r.kind,date:action.date,kind:'promotion'});
 }
 const priority={collaboration:0,followup:1,promotion:2,task:2,opportunity:2,step:3};
 const sorted=items.sort((a,b)=>a.date.localeCompare(b.date)||(priority[a.kind]-priority[b.kind])||String(a.campaign).localeCompare(String(b.campaign))||a.id.localeCompare(b.id));
 const overdue=sorted.filter(t=>t.date<day),due=sorted.filter(t=>t.date===day),upcoming=sorted.filter(t=>t.date>day&&t.date<=end),later=sorted.filter(t=>t.date>end);
 return {overdue,due,upcoming,later,launches:launches.sort((a,b)=>a.date.localeCompare(b.date)),recommended:overdue[0]||due[0]||upcoming[0]||later[0]||null,total:sorted.length};
}


// Conversions are business outcomes, not an interchangeable count. A saved
// definition travels with the report; older ambiguous figures remain ambiguous.
function businessOutcomeChoices(c){
 const id=campaignBusinessProfile(c).id;if(!c?.businessType||id==='dtr')return [];
 const choices={
  music:['Studio bookings','Studio enquiries','Course enrolments','Music streams','Product orders'],
  hair:['Appointment bookings','Enquiries','Repeat appointments','Product orders'],
  coffee:['Shop visits','Table bookings','Product orders','Enquiries'],
  property:['Viewing enquiries','Booked viewings','Valuation enquiries','Booked valuations','Letting enquiries'],
  retail:['Product orders','Shop visits','Repeat purchases','Enquiries'],
  online:['Product orders','Repeat purchases','Product enquiries'],
  restaurant:['Table bookings','Takeaway orders','Restaurant visits','Enquiries'],
  pub:['Event bookings','Table bookings','Venue visits','Enquiries'],
  services:['Appointment bookings','Quote requests','Service enquiries','Repeat appointments'],
  custom:['Enquiries','Bookings','Product orders','Repeat purchases']
 };
 const values=(choices[id]||choices.custom).slice(),type=String(c.type||''),goal=String(c.goal||'');
 const custom=campaignBusinessProfile(c).customSettings;if(custom)values.unshift(customBusinessGoal(custom.goal)[2]);
 const desired=id==='property'&&/valuation/i.test(type+' '+goal)?'Valuation enquiries':id==='restaurant'&&/takeaway/i.test(type+' '+goal)?'Takeaway orders':id==='pub'&&/event|quiz|live music/i.test(type+' '+goal)?'Event bookings':id==='online'&&/repeat/i.test(goal)?'Repeat purchases':id==='music'&&/release/i.test(type)?'Music streams':'';
 return [...new Set([...(desired?[desired]:[]),...values,'Website visits','Newsletter signups','Other recorded action'])];
}
// Shop-wide counts are not campaign conversions. Reject incomplete or
// mismatched reporting windows instead of interpreting unknowns as zero.
function shopPerformanceSummary(row,days){
 if(!row||![7,30].includes(days)||row.days!==days)return null;
 const {from,to,previousFrom,previousTo,paidOrders,previousPaidOrders,timezone,checkedAt}=row;
 if(![from,to,previousFrom,previousTo].every(v=>typeof v==='string'&&offsetDate(v,0)===v)||
  offsetDate(from,days-1)!==to||offsetDate(previousFrom,days-1)!==previousTo||offsetDate(previousTo,1)!==from||
  ![paidOrders,previousPaidOrders].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000)||
  typeof timezone!=='string'||!timezone||typeof checkedAt!=='string'||!Number.isFinite(Date.parse(checkedAt)))return null;
 const difference=paidOrders-previousPaidOrders;
 const detail=!difference?'The two periods have the same count.':difference>0?difference+' more paid orders than the previous period.':Math.abs(difference)+' fewer paid orders than the previous period.';
 const advice=paidOrders===0&&previousPaidOrders===0?'No paid processing/completed orders in either period. Check that the public product and checkout links work; do not assume a promotion has failed.':difference<0?'Review stock, checkout and customer-facing links. Compare campaign reports separately before changing the plan.':difference>0?'Review the products and promotions that were active. Verify any campaign-level attribution separately before repeating spend.':'Keep measuring the same period length and test one change at a time.';
 return {days,from,to,previousFrom,previousTo,paidOrders,previousPaidOrders,timezone,checkedAt,difference,detail,advice};
}
function shopCampaignTrackingInfo(row,c,home,days,source){
 if(!row||row.campaign!==c?.id||row.source!==source||![7,30].includes(days)||!['all','facebook','instagram','tiktok'].includes(source)||!websiteSameScope(c.link,home))return null;
 let original;try{original=new URL(c.link);}catch{return null;}
 if(original.protocol!=='https:'||original.search||original.hash||original.username||original.password)return null;
 const links={};let tag='';
 for(const platform of ['facebook','instagram','tiktok']){
  let url;try{url=new URL(row.links?.[platform]);}catch{return null;}
  if(url.origin!==original.origin||url.pathname!==original.pathname||url.hash||url.username||url.password||[...url.searchParams].length!==3)return null;
  const code=url.searchParams.get('utm_campaign')||'';
  if(!/^dtrms-[a-f0-9]{32}$/.test(code)||tag&&tag!==code||url.searchParams.get('utm_medium')!=='social'||url.searchParams.get('utm_source')!==platform)return null;
  tag=code;links[platform]=url.href;
 }
 const report=shopPerformanceSummary(row.report,days);
 return {links,report,reason:typeof row.reason==='string'?row.reason.slice(0,300):''};
}
function localDestinationForCheck(value,home){
 const base=shopTaggedBase(value)||String(value||'').trim();
 if(!websiteBase(home)||base.length>300||/[\s\\]/.test(base))return '';
 try{
  const u=new URL(base),h=new URL(websiteBase(home));
  if(u.origin!==h.origin||!(u.pathname===h.pathname||u.pathname.startsWith(h.pathname)||u.pathname+'/'===h.pathname))return '';
  if(u.protocol!=='https:'||u.username||u.password||u.hash||!/^\/(?:[A-Za-z0-9_-]+\/?)*$/.test(u.pathname))return '';
  if(u.search&&!/^\?(?:page_id|p)=[1-9][0-9]{0,14}$/.test(u.search))return '';
  return base;
 }catch{return '';}
}
function destinationChoices(state,c,site,home){
 if(!c||nativeProductId(c.nativeProductId)||!site?.home||!businessNativeShop(state,home,site.links)||websiteBase(site.home)!==websiteBase(home)||!currentBusinessCampaign(state,c))return [];
 const profile=campaignBusinessProfile(c),known=businessWebsiteIdeas({...state,campaigns:[]},site,[]),out=[],seen=new Set();
 const add=(title,url,type,rank)=>{
  const link=localDestinationForCheck(url,home);
  if(!link||seen.has(link)||!title)return;
  const key=shopTaggedBase(link)||link;
  if(seen.has(key))return;
  seen.add(key);out.push({title:websiteText(title,120),link,type,rank});
 };
 for(const row of known)if(row.websiteIdeaKind==='page')add(row.title,row.link,row.type,row.type===c.type?0:2);
 // Support plain WordPress permalinks too, with only recognised sector pages.
 const labels=({hair:['Bookings','Services','Offers'],coffee:['Menu','Bookings','Events','Offers'],property:['Property listings','Valuations','Bookings'],retail:['Shop','Offers','Events'],online:['Shop','Offers'],restaurant:['Menu','Bookings','Takeaway','Events'],pub:['Events','Menu','Bookings'],services:['Services','Bookings','Offers'],music:['Studio sessions','Bookings','Services','Courses','Events'],dtr:['Courses','Studio sessions','Events','Offers','Shop'],custom:['Services','Bookings','Shop','Events','Offers']})[profile.id]||[];
 for(const row of (Array.isArray(site.links)?site.links:[]).slice(0,20)){
  const pos=labels.indexOf(row.label);if(pos>=0)add(row.title||row.label,row.url,'Website page',3+pos/20);
  else if(['Contact','Homepage'].includes(row.label))add(row.title||row.label,row.url,row.label,5);
 }
 for(const row of (Array.isArray(site.pages)?site.pages:[]).slice(0,100)){
  const type=relevantWebsiteType(row,profile);if(type)add(row.title,row.url,type,type===c.type?0:4);
 }
 return out.sort((a,b)=>a.rank-b.rank).slice(0,8).map(({title,link,type})=>({title,link,type}));
}
function destinationCheckMessage(row){
 const messages={home:'Homepage address confirmed in WordPress. Open it to check what visitors actually see.',published:'WordPress confirms this page is published and not password protected. Still check the actual booking, menu or offer details.',product:'Product page is published and WooCommerce currently reports a sellable in-stock option. Check the real price and checkout before sharing.', 'product-review':'The product page is published, but Studio could not confirm an in-stock purchasable option. Review the shop before promoting it.',unavailable:'Studio could not confirm a public marketing page at this exact address. Check the URL before publishing.',unsupported:'Studio cannot check this URL automatically. Open the public destination yourself.'};
 return typeof row?.status==='string'&&Object.hasOwn(messages,row.status)?messages[row.status]:'';
}
function weeklyShopCandidates(state,home,day=today()){
 const end=offsetDate(day,7);
 if(!end)return [];
 const rows=businessCampaignGroups(state).active.filter(c=>{
  if(!/^[A-Za-z0-9_-]{1,80}$/.test(c.id||'')||!offsetDate(c.date,0)||c.date>end||!websiteSameScope(c.link,home))return false;
  try{const u=new URL(c.link);return u.protocol==='https:'&&!u.search&&!u.hash&&!u.username&&!u.password;}catch{return false;}
 }).sort((a,b)=>b.date.localeCompare(a.date));
 const unique=rows.filter((c,i)=>rows.findIndex(r=>r.id===c.id)===i);
 return unique.slice(0,6);
}
function weeklyShopSummary(data,campaigns){
 if(!Array.isArray(campaigns)||!campaigns.length||campaigns.length>6||!Array.isArray(data?.rows)||data.rows.length!==campaigns.length)return null;
 const rows=[];let windowKey='';
 for(const c of campaigns){
  const matches=data.rows.filter(r=>r?.campaign===c.id);
  if(matches.length!==1)return null;
  let report=shopPerformanceSummary(matches[0].report,7);
  if(report){
   const key=JSON.stringify([report.from,report.to,report.previousFrom,report.previousTo,report.timezone,report.checkedAt]);
   if(windowKey&&key!==windowKey)return null;windowKey=key;
  }
  rows.push({campaign:c.id,name:c.name,report});
 }
 const valid=rows.filter(r=>r.report),positive=valid.filter(r=>r.report.paidOrders>0);
 const advice=positive.length?'Review the content and working destination of campaigns with recorded tagged orders. Compare actual cost and outcome before repeating them.':valid.length?'Check that the correct tracking links are live and that checkout and consent settings work. Zero tagged orders is not proof the promotion failed.':'No campaign order counts were verified. Check the campaign links and shop reporting setup.';
 return {rows,period:valid[0]?.report||null,advice};
}
function weeklyMailSummary(row){
 const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000;
 if(!row||!offsetDate(row.from,0)||offsetDate(row.from,6)!==row.to||typeof row.timezone!=='string'||!row.timezone||!Number.isFinite(Date.parse(row.checkedAt))||
  ![row.active,row.joined,row.withdrawn].every(count)||!Array.isArray(row.campaigns)||row.campaigns.length>6)return null;
 const campaigns=[];
 for(const r of row.campaigns){
  if(!r||!offsetDate(r.start,0)||!['queued','paused','complete','cancelled'].includes(r.state)||typeof r.subject!=='string'||r.subject.length>150||
   ![r.total,r.accepted,r.failed,r.skipped,r.uncertain].every(n=>count(n)&&n<=500)||r.accepted+r.failed+r.skipped+r.uncertain>r.total||!(r.visits===null||count(r.visits)))return null;
  const reported={};for(const k of ['delivered','opened','clicked','bounced','complained','suppressed'])if(count(r[k])&&r[k]>0&&r[k]<=r.total)reported[k]=r[k];
  campaigns.push({start:r.start,state:r.state,subject:r.subject,visits:r.visits,total:r.total,accepted:r.accepted,failed:r.failed,skipped:r.skipped,uncertain:r.uncertain,...(Object.keys(reported).length?{reported}: {})});
 }
 const advice=campaigns.some(r=>r.state==='paused'||r.failed||r.uncertain)?'Check the email queue and mailer logs for failed or uncertain messages. Do not resend the entire campaign.':campaigns.some(r=>r.accepted&&r.visits>0)?'Review which newsletter content recorded website visits and consider a relevant follow-up to subscribers who chose those interests.':row.active===0?'Build your list with the consent-based signup form before creating a newsletter.':'Prepare a useful newsletter for a selected subscriber interest, and send yourself a test before queueing.';
 return {from:row.from,to:row.to,timezone:row.timezone,checkedAt:row.checkedAt,active:row.active,joined:row.joined,withdrawn:row.withdrawn,campaigns,advice};
}
function outcomeKind(c,r={}){
 const values=businessOutcomeChoices(c);return values.includes(r.conversionKind)?r.conversionKind:'';
}
function outcomeLabel(c,r={}){
 return outcomeKind(c,r)||(businessOutcomeChoices(c).length?'Outcomes (definition not recorded)':'Sales / conversions');
}
function resultBusinessScope(c){
 if(!c.businessType&&!c.businessBrand)return 'legacy';
 const profile=campaignBusinessProfile(c),brand=String(c.businessBrand||(profile.id==='dtr'?'Dark Trooper Recordings':c.identity?.name||'')).trim().toLowerCase();
 return brand?JSON.stringify([profile.id,profile.id==='custom'?profile.label.toLowerCase():'',brand]):'';
}
function outcomeComparisons(campaigns,day=today()){
 const groups=new Map();
 for(const c of campaigns||[]){
  const r=c.results||{},kind=outcomeKind(c,r),scope=resultBusinessScope(c),m=metrics(r);
  if(!kind||kind==='Other recorded action'||!scope||!comparable(c)||r.to>day||m.conversions===null||m.cpa===null)continue;
  const days=Math.round((Date.parse(r.to+'T12:00:00Z')-Date.parse(r.from+'T12:00:00Z'))/86400000)+1;
  const k=JSON.stringify([scope,c.type,kind,days,r.source.trim().toLowerCase()]);
  if(!groups.has(k))groups.set(k,{kind,days,source:r.source,rows:[]});
  groups.get(k).rows.push({id:c.id,name:c.name,metrics:m});
 }
 return [...groups.values()].filter(g=>g.rows.length>=2).map(g=>({...g,rows:g.rows.sort((a,b)=>a.metrics.cpa-b.metrics.cpa)}));
}
const measurementKinds=['Impressions','Video views','Other / mixed'];
const metricKeys=['spend','views','clicks','conversions'];
function metric(v){if(v===null||v===undefined||typeof v==='boolean'||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=1000000000?n:null;}
function metrics(r={}){const spend=metric(r.spend),views=metric(r.views),clicks=metric(r.clicks),conversions=metric(r.conversions);
return {spend,views,clicks,conversions,cpc:spend!==null&&clicks>0?spend/clicks:null,cpa:spend!==null&&conversions>0?spend/conversions:null,ctr:r.viewKind==='Impressions'&&views>0&&clicks!==null&&clicks<=views?100*clicks/views:null};}
function periodValid(r){return !!(r.from&&r.to&&offsetDate(r.from,0)&&offsetDate(r.to,0)&&r.from<=r.to);}
function measured(r){return metricKeys.some(k=>metric(r[k])!==null);}
function comparable(c){const r=c.results||{};return measured(r)&&periodValid(r)&&typeof r.source==='string'&&!!r.source.trim()&&r.complete==='yes';}
function performance(campaigns){
const records=(campaigns||[]).filter(c=>measured(c.results||{})).map(c=>({id:c.id,name:c.name,type:c.type,date:c.date,results:c.results,scope:resultBusinessScope(c),businessType:c.businessType,budget:metric(c.budget),metrics:metrics(c.results),comparable:comparable(c)}));
const verified=records.filter(r=>r.comparable);
return {records,verified,recorded:records.length,unmeasured:(campaigns||[]).length-records.length};
}
function compareGroups(records){const groups={};for(const r of records){if(!r.comparable||r.metrics.cpc===null)continue;const days=Math.round((Date.parse(r.results.to+'T12:00:00Z')-Date.parse(r.results.from+'T12:00:00Z'))/86400000)+1;if(r.scope==='')continue;const k=JSON.stringify([r.type||'Other',days,r.results.clickKind||'Unspecified',r.scope||'legacy']);if(r.results.clickKind!=='Outbound link clicks')continue;(groups[k]||(groups[k]=[])).push(r);}
return Object.entries(groups).filter(([,v])=>v.length>=2).map(([key,rows])=>({key,rows:rows.slice().sort((a,b)=>a.metrics.cpc-b.metrics.cpc),label:JSON.parse(key).slice(0,2).join(' · ')+' day measurement'}));}
// Compare separate, explicitly scoped reports only within the same campaign and exact period.
function promotionalComparisons(campaigns,day=today()){
 const groups=[];
 for(const c of campaigns||[]){
  const buckets=new Map();
  for(const r of breakdownRows(c)){
   if(!['Channel','Content format','Creator'].includes(r.kind)||r.complete!=='yes'||!periodValid(r)||r.to>day||!String(r.source||'').trim()||r.clickKind!=='Outbound link clicks'||r.metrics.cpc===null||!String(r.label||'').trim())continue;
   const key=JSON.stringify([r.kind,r.from,r.to]);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(r);
  }
  for(const [key,rows] of buckets){
   // Duplicate labels can describe overlapping reports: exclude all duplicates.
   const counts=new Map();for(const r of rows){const n=r.label.trim().toLowerCase();counts.set(n,(counts.get(n)||0)+1);}
   const unique=rows.filter(r=>counts.get(r.label.trim().toLowerCase())===1);
   if(unique.length<2)continue;
   const [kind,from,to]=JSON.parse(key);
   groups.push({campaignId:c.id,campaignName:c.name,kind,from,to,rows:unique.slice().sort((a,b)=>a.metrics.cpc-b.metrics.cpc)});
  }
 }
 return groups.sort((a,b)=>b.to.localeCompare(a.to)).slice(0,20);
}
function preferenceEvidence(campaigns,day=today()){
 const recent=offsetDate(day,-180),items=(campaigns||[]).filter(c=>offsetDate(c.date,0)&&c.date>=recent&&c.date<=day&&c.drafts?.some(d=>d.approved===true&&promotionProfile(d.kind)));
 const count=(values)=>{const map=new Map();for(const v of values)for(const k of new Set(v))map.set(k,(map.get(k)||0)+1);return [...map.entries()].sort((a,b)=>b[1]-a[1]);};
 const samples=items.map(c=>c.drafts.filter(d=>d.approved===true&&promotionProfile(d.kind)));
 const platforms=count(samples.map(ds=>ds.map(d=>d.kind).filter(k=>batchPlatforms.includes(k))));
 const tones=count(samples.map(ds=>ds.map(d=>d.post?.postTone).filter(k=>instagramTones.includes(k))));
 const themes=count(samples.map(ds=>ds.map(d=>d.post?.postTheme).filter(k=>creativeThemes.includes(k))));
 const pick=rows=>rows[0]?.[1]>=2&&rows[0][1]>(rows[1]?.[1]||0)?rows[0][0]:'';
 return {sample:items.length,platforms:platforms.filter(r=>r[1]>=2&&r[1]>=Math.ceil(items.length/2)).map(r=>r[0]),tone:pick(tones),theme:pick(themes),counts:platforms};
}
function proactiveLearning(campaigns,day=today()){
 const horizon=offsetDate(day,14);
 return (campaigns||[]).filter(c=>!c.experiment&&offsetDate(c.date,0)&&c.date>=day&&c.date<=horizon).sort((a,b)=>a.date.localeCompare(b.date)).map(c=>{const lesson=learningSuggestions(c,campaigns,day)[0];return lesson?{campaignId:c.id,campaignName:c.name,baseline:lesson.baseline.campaignName,action:lesson.action}:null;}).find(Boolean)||null;
}
function performanceAdvice(c){const r=c.results||{},m=metrics(r),out=[];
const kind=outcomeKind(c,r),choices=businessOutcomeChoices(c);
if(!measured(r))return [choices.length?'Record actual '+choices[0].toLowerCase()+' or another relevant outcome from your business records before deciding what worked.':'Record actual campaign results before deciding what worked.'];
if(choices.length){
 if(m.conversions===null)out.push('Record actual '+choices[0].toLowerCase()+' or another clearly defined outcome if available. Leave unknown counts blank.');
 else if(!kind)out.push('Choose what your recorded outcome count measures before comparing it with other campaigns.');
 else {out.push('Recorded '+kind.toLowerCase()+': '+m.conversions+'. '+(m.cpa!==null&&kind!=='Other recorded action'?'Cost per recorded outcome: £'+m.cpa.toFixed(2)+'.':'')+' Compare like-for-like business outcomes, not different types of customer action.');}
}
if(!comparable(c))out.push('Record the reporting dates and source, then confirm the figures cover the same period and scope.');
if(m.spend===null)out.push('Record actual spend to assess efficiency; blank is not zero.');
if(m.clicks===null)out.push('Record outbound link clicks if available. Use a consistent definition next time.');
else if(m.clicks===0)out.push('No clicks were recorded. Check tracking and test a clearer call to action; cost per click cannot be calculated.');
else if(m.cpc!==null)out.push('Recorded cost per click is £'+m.cpc.toFixed(2)+'. Compare only with similar campaigns and measurement definitions.');
if(metric(c.budget)!==null&&m.spend!==null&&m.spend>metric(c.budget))out.push('Recorded spend exceeds the campaign budget. Review costs before agreeing more spending.');
const goal=metric(r.target),actual=metric(r[r.targetMetric]);if(goal!==null&&actual!==null&&goal>0&&['views','clicks','conversions'].includes(r.targetMetric)&&!(choices.length&&r.targetMetric==='conversions'&&!kind))out.push('Recorded result is '+Math.round(100*actual/goal)+'% of the stated numerical target. Check the same measurement definition and period before drawing conclusions.');
if(r.improve?.trim())out.push('Your recorded next experiment: '+r.improve.trim());
else out.push('Choose one small, measurable experiment for the next campaign, changing one factor at a time.');
return out;}
function learningBaseline(c,day=today()){
 const r=c.results||{};if(!comparable(c)||!offsetDate(c.date,0)||r.to>day)return null;
 const kind=outcomeKind(c,r),k=kind&&kind!=='Other recorded action'&&metric(r.conversions)!==null?'conversions':r.clickKind==='Outbound link clicks'&&metric(r.clicks)!==null?'clicks':r.viewKind==='Impressions'&&metric(r.views)!==null?'views':'';
 if(!k)return null;
 const delta=(a,b)=>Math.round((Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/86400000);
 return {campaignId:c.id,campaignName:c.name,metric:k,...(c.businessType?{businessScope:resultBusinessScope(c)}:{}),...(k==='conversions'?{conversionKind:kind}:{}),value:metric(r[k]),from:r.from,to:r.to,source:r.source.trim(),startOffset:delta(r.from,c.date),endOffset:delta(r.to,c.date),spend:metric(r.spend)};
}
function learningSuggestions(c,campaigns,day=today()){
 const topics=String(c.genre||'').toLowerCase().split(';').map(s=>s.trim()).filter(Boolean);
 return (campaigns||[]).filter(p=>p.id!==c.id&&p.type===c.type&&p.date<c.date&&!!resultBusinessScope(c)&&resultBusinessScope(p)===resultBusinessScope(c)).map(p=>{
  const baseline=learningBaseline(p,day);if(!baseline)return null;
  const similar=String(p.genre||'').toLowerCase().split(';').some(t=>topics.includes(t.trim()));
  const note=String(p.results.improve||'').trim().slice(0,1000);
  const action=note||(baseline.metric==='conversions'?'Test one clearer customer action for '+baseline.conversionKind.toLowerCase()+' while keeping the audience and offer consistent.':baseline.metric==='clicks'?'Test one clearer call to action while keeping the other promotional elements similar.':'Test one different opening visual or headline while keeping the other promotional elements similar.');
  return {baseline,similar,action,origin:note?'Your recorded next experiment':'Suggested local experiment'};
 }).filter(Boolean).sort((a,b)=>Number(b.similar)-Number(a.similar)||b.baseline.to.localeCompare(a.baseline.to)).slice(0,5);
}
function experimentResult(c,day=today()){
 const x=c.experiment,b=x?.baseline;if(!b)return null;
 const r=c.results||{},label=b.metric==='conversions'?(b.conversionKind||'Recorded outcome'):b.metric==='clicks'?'Outbound link clicks':'Impressions';
 if((b.businessScope&&b.businessScope!==resultBusinessScope(c))||(businessOutcomeChoices(c).length&&!b.businessScope))return {state:'different',label,reason:'Choose a baseline from the same business with a confirmed reporting definition.'};
 if(!comparable(c)||!offsetDate(c.date,0)||r.to>day)return {state:'waiting',label,reason:'Record actual results, reporting dates and confirmed scope first.'};
 if((b.metric==='conversions'&&(!b.conversionKind||outcomeKind(c,r)!==b.conversionKind))||(b.metric==='clicks'&&r.clickKind!=='Outbound link clicks')||(b.metric==='views'&&r.viewKind!=='Impressions')||metric(r[b.metric])===null)return {state:'different',label,reason:'Record the same metric and definition as the baseline.'};
 if(r.from!==offsetDate(c.date,b.startOffset)||r.to!==offsetDate(c.date,b.endOffset))return {state:'different',label,reason:'Use the same reporting window relative to the launch date.'};
 if(r.source.trim().toLowerCase()!==b.source.trim().toLowerCase())return {state:'different',label,reason:'Source descriptions differ. Confirm and record a consistent reporting source before comparing.'};
 const actual=metric(r[b.metric]),spend=metric(r.spend);
 return {state:'recorded',label,actual,baseline:b.value,difference:actual-b.value,percent:b.value>0?100*(actual-b.value)/b.value:null,spend,baselineSpend:b.spend};
}
function breakdownRows(c){return (c.measurements||[]).filter(r=>r&&r.id&&typeof r.label==='string').map(r=>({...r,metrics:metrics(r)}));}

function aiOrder(available){return ['gemini','groq','cloudflare'].filter(p=>available.includes(p));}
function usableAdvice(value){if(typeof value!=='string')return false;const t=value.trim();return t.length>=120&&t.split(/\s+/).length>=18&&!/^(?:sorry[,!. ]+)?(?:i (?:cannot|can't|am unable to) (?:help|assist|generate)|error[: ]|service unavailable|quota exceeded)/i.test(t);}


function researchQueue(c){const rows=c.contacts||[];const pending=rows.filter(p=>!p.shortlisted&&!assess(p).blocked&&!['submission','potential','deferred','background','rejected','reviewed'].includes(p.reviewDecision)&&(!assess(p).reviewed||assess(p).candidate));return pending.sort((a,b)=>(Number.isFinite(b.leadPriority)?b.leadPriority:-1)-(Number.isFinite(a.leadPriority)?a.leadPriority:-1));}
function researchWorkspaceAction(c,campaigns=[]){
 const n=reviewCounts(c),ready=n.shortlisted+n.potential+n.submission,verify=!n.pending&&!n.shortlisted?nextPotentialContact(c.contacts):null;
 if(n.pending)return {kind:'review',title:'Review your saved leads',detail:'Studio will suggest what to keep. No contact is approved automatically.'};
 if(verify)return {kind:'verify',id:verify.id,title:'Check a promising contact',detail:'Start with '+verify.name+'. Check suitability and contact preference before shortlisting.'};
 if(c.done?.research)return {kind:'complete',title:'Your research is complete',detail:'Your findings are saved. Continue creating posts, or return to research if needed.'};
 if(ready)return {kind:'summary',title:'Review your research & continue',detail:'Your findings are saved. You can move on to promotion.'};
 const reusable=contactDirectory(campaigns,c).filter(r=>!r.existing&&!r.restricted&&r.matches.length);
 if(reusable.length)return {kind:'reuse',title:'Start with people you already know',detail:reusable.length+' saved source(s) share campaign terms. Review their suitability before approaching them.'};
 return {kind:'search',title:'Find people who can reach your audience',detail:'Choose who to find; Studio prepares the search.'};
}
function reviewCounts(c){const rows=c.contacts||[];return {total:rows.length,pending:researchQueue(c).length,submission:rows.filter(p=>p.reviewDecision==='submission').length,potential:rows.filter(p=>p.reviewDecision==='potential').length,shortlisted:shortlist(rows).length,deferred:rows.filter(p=>p.reviewDecision==='deferred').length,background:rows.filter(p=>p.reviewDecision==='background').length,rejected:rows.filter(p=>p.reviewDecision==='rejected'||(assess(p).blocked&&p.reviewDecision!=='background')).length};}

function stageDraft(c,kind){
 const drafts=(c.drafts||[]).filter(d=>d.kind===kind&&!d.contactId);
 return drafts.find(d=>!d.approved)||drafts[0]||null;
}
function promotionReviewReady(c,day=today()){
 const rows=promotionalPackage(c,day),drafts=c.drafts||[];
 if(!rows.length||rows.some(r=>!r.existingId)||pendingPackage(c).length)return false;
 return rows.every(r=>{const d=drafts.find(z=>z.id===r.existingId);return !!d&&postReady(d);});
}
function guideAction(c,a){
 const map={plan:'Check campaign details',discovery:'Find suitable contacts',shortlist:'Review my contacts','research-summary':'Review my research',brief:stageDraft(c,'Creator brief')?'Open my creator brief':'Create my creator brief',outreach:'Review creator outreach',followup:'Review my follow-ups',launch:'Open publishing calendar',engagement:'Check published posts',results:'Enter my results',opportunity:'Open my opportunity',finish:'Finish this stage'};
 if(a.kind==='create'){
  if(promotionReviewReady(c)&&!(c.drafts||[]).some(d=>promotionProfile(d.kind)&&!d.approved))return {label:'Confirm my promotion is ready',detail:'Your suggested posts are reviewed. Confirm they are ready before moving to the next campaign action.'};
  if(pendingPackage(c).length||(c.drafts||[]).some(d=>promotionProfile(d.kind)&&!d.approved))return {label:'Review my next draft',detail:'Check the wording, link and artwork of your next draft.'};
  const missing=promotionalPackage(c).filter(r=>!r.existingId);
  return missing.length?{label:'Prepare my promotional drafts',detail:'I’ll prepare your suggested posts for free, then guide you through reviewing them one at a time.'}:{label:'Review my prepared promotion',detail:'Check your saved promotional material before moving on.'};
 }
 return {label:map[a.kind]||'Continue this action',detail:a.detail};
}
function guidedNext(c,stage){
 const pending=taskList(c,stage).find(t=>!t.done);
 if(stage==='research'&&pending&&c.contacts?.length){const q=researchQueue(c);return q.length?{kind:'shortlist',title:'Review your saved leads',detail:q.length+' saved opportunities need a decision. Review a short group of recommendations together, without repeating the search.',taskId:'r2'}:{kind:'research-summary',title:'Review your research decisions',detail:'Your saved leads have decisions. Check the shortlist and any deferred leads before continuing.',taskId:'r2'};}
 if(stage==='plan')return {kind:'plan',title:'Check your campaign details',detail:'Confirm what you are promoting, the audience, primary goal and budget. You can edit the details before moving on.'};
 if(!pending)return {kind:'finish',title:'Ready to finish this stage',detail:'All the recorded checklist actions are complete. Confirm that you are ready to move to the next stage.'};
 const steps={
 r1:['discovery','Find real creators and communities','Start with live research or the free search links. Open relevant profiles and check the original source. AI suggestions alone are not verified research.'],
 r2:['shortlist','Review and shortlist suitable contacts','Let the assistant investigate the saved leads and explain its recommendations. Confirm a decision for each; verify suitable contacts before outreach.'],
 c1:['create','Prepare your promotional content','Create an editable promotional draft and prepare artwork or video. Check wording, rights and links before approving the finished content.'],
 c2:['brief','Prepare your creator brief','Create a brief with clear deliverables and check the actual release links and permissions.'],
 o1:['outreach','Prepare and send appropriate outreach','Open a reviewed creator relationship, check contact preferences and prepare a personal message. Send it yourself only where appropriate.'],
 o2:['followup','Review replies and collaborations','Check whether follow-up is appropriate and record any arrangements agreed externally.'],
 o3:['launch','Publish your approved promotion','Review the publishing calendar. Schedule approved posts or publish manually where needed; check the actual outcome before completing this action.'],
 o4:['engagement','Review published content','Check your live posts and respond where appropriate. Record any relevant observations.'],
 v1:['results','Record and review actual results','Enter real figures from your reports and record what you learned. Leave unmeasured fields blank.']
 };
 const tailored=isBusinessCampaign(c)?{
 r1:['discovery','Choose the best customer channels','Start with your own website or social accounts, or look for public groups that welcome relevant promotions. You can continue without outside contacts.'],
 r2:['shortlist','Review your customer research','Check the sources that actually fit your audience, or choose to focus on your own channels.'],
 c1:['create','Prepare your first customer-facing posts','Start with editable Facebook and Instagram drafts. Check the actual details, link and artwork before approval.'],
 o3:['launch','Publish your approved promotion','Check the destination account, date and wording before choosing how to publish.'],
 v1:['results','Review actual customer results','Record available clicks, enquiries, bookings or sales. Leave unknown figures blank.']
 }:{};
 const row=tailored[pending.id]||steps[pending.id]||(pending.followup?['followup','Review scheduled follow-up','Open the creator relationship and review whether further contact is appropriate.']:['opportunity',pending.text,'Open the saved opportunity and complete or review the planned action.']);
 return {kind:row[0],title:row[1],detail:row[2],taskId:pending.id,date:pending.date};
}


function leadTerms(s){return [...new Set(String(s||'').toLowerCase().replace(/\bdnb\b/g,'drum bass').match(/[a-z0-9]{3,}/g)||[])].filter(t=>!['and','the','for','with','fans','listeners','music','audience','underground','people','target','release','your','from'].includes(t));}
function leadRisk(z,year=new Date().getFullYear()){
 const title=String(z.title||''),text=title+' '+String(z.snippet||'');
 const years=(title.match(/\b(?:19[5-9]\d|20[0-2]\d)\b/g)||[]).map(Number);
 const historic=/\b(?:archives?|documentary|retrospective|historical|old school mix|rave classics)\b/i.test(title)||(!z.profile&&years.some(y=>y<year-3));
 const directory=/\b(?:directory|directories|podcasts to listen|best \d+|listen live|radio listing|curators with contact info|curator database|playlistlookup|list of curators)\b/i.test(title)||/^(?:allradio\.net|millionpodcasts\.com|playlistlookup\.com)$/i.test(z.host||'');
 return {historic,directory,cap:historic?25:directory?39:z.profile?100:submissionRoute(z)?85:65};
}
// Intent-specific public research queries; recommendations are local, not verified audience data.
// Planning hypotheses, not claims about observed demographics or individual people.
function audienceProfiles(c={}){
 const type=String(c.type||''),topic=String(c.genre||'your music or topic').slice(0,100);
 const profile=(name,interest,approach,route)=>({name,interest,approach,route});
 if(isBusinessCampaign(c)){
  const p=businessPreset(campaignBusinessProfile(c));
  return p.audiences.slice(0,3).map((name,i)=>profile(name,'Potential customers interested in '+topic,i===0?'Show an accurate product, service or useful update and give a clear next action.':i===1?'Share a helpful example or answer a genuine question.':'Look for a relevant public group or profile that welcomes appropriate promotions.',i===2?'creators':'community'));
 }
 if(/education|course|mentoring/i.test(type))return [
 profile('People learning '+topic,'Practical skills and guidance','Share a useful tip or sample lesson.','community'),
 profile('Developing artists & producers','Improving their work and confidence','Explain the outcome of a session or course.','community'),
 profile('Music education creators','Relevant learning resources for their followers','Find educators and communities that welcome recommendations.','creators')];
 if(/merchandise/i.test(type))return [
 profile('Existing label supporters','Clothing and accessories connected to the label','Show the actual designs and product details.','community'),
 profile('Fans of '+topic,'Music culture and identity','Show how the merchandise fits their interests.','creators'),
 profile('Music and lifestyle communities','Relevant independent brands','Look for groups that allow product promotion.','community')];
 if(/radio/i.test(type))return [
 profile('Listeners of '+topic,'Discovering tracks and mixes','Share a preview and the actual show time.','djs'),
 profile('DJs & selectors','New music and mixes','Highlight the show format and relevant music.','djs'),
 profile('Music discovery communities','Finding shows worth following','Share a listening link where permitted.','community')];
 if(type==='Music release'||/music|jungle|bass|dnb|breakbeat/i.test(topic))return [
 profile('Fans of '+topic,'Discovering relevant new releases','Use a cleared track preview and a listening link.','creators'),
 profile('DJs & radio presenters','Finding music to play','Provide a concise release introduction and appropriate listening link.','djs'),
 profile('Playlist listeners','Discovering tracks in their preferred style','Check curator submission terms before submitting.','playlists')];
 return [profile('People interested in '+topic,'Relevant information or offers','Explain the benefit clearly and link to the campaign.','community'),profile('Relevant creators and communities','Useful content to share','Look for public sources that welcome relevant promotions.','creators')];
}
// Prefer recorded due follow-up reviews; never suggest another introduction after a recorded send.
function shortlistNextAction(c,day=today()){
 const rows=shortlist(c?.contacts||[]).filter(p=>canOutreach(p)&&!['Agreed','Published','Not proceeding'].includes(p.stage));
 const due=rows.filter(p=>offsetDate(p.followup,0)&&p.followup<=day&&!c?.checked?.['follow-'+p.id]).sort((a,b)=>a.followup.localeCompare(b.followup))[0];
 if(due)return {id:due.id,name:due.name,kind:'followup',detail:'A recorded follow-up review is due. Check the previous conversation first.'};
 const replied=rows.find(p=>p.stage==='Replied');if(replied)return {id:replied.id,name:replied.name,kind:'reply',detail:'A reply is recorded. Review it before deciding what to do next.'};
 const fresh=rows.find(p=>p.stage==='Identified'&&!sentCount(p)&&!p.followup);
 return fresh?{id:fresh.id,name:fresh.name,kind:'introduction',detail:'Your suitability checks indicate a strong fit. Check contact rules before preparing an introduction.'}:null;
}
function audienceResearchPlan(c={}){
 if(c.businessType&&!isMusicBusiness(c.businessType)){const context=[c.genre||c.type,c.audience,c.businessType].filter(Boolean).join(' ').slice(0,180);return [{id:'community',title:'Local communities & customers',detail:'Find public groups, events and organisations that welcome relevant information.',phrase:'local public communities events businesses',recommended:true},{id:'creators',title:'Relevant social creators',detail:'Find public creators who reach your intended customers.',phrase:'local Instagram TikTok creators official profiles'},{id:'press',title:'Local publications',detail:'Find local editorial and event listings.',phrase:'local news event listings editorial guidelines'}].map(o=>({...o,query:(context+' '+o.phrase).slice(0,300)}));}
 const topic=String(c.genre||c.type||'independent music').slice(0,110),audience=String(c.audience||'').split('; ')[0].slice(0,80),context=[c.type,c.goal,c.audience].join(' ').toLowerCase();
 const options=[
 {id:'djs',title:'DJs & radio shows',detail:'Find people who play music to relevant listeners.',phrase:'active DJs radio shows official profile music contact'},
 {id:'creators',title:'Social media creators',detail:'Find creators who reach potential fans on social media.',phrase:'active Instagram TikTok YouTube music creators official profile'},
 {id:'playlists',title:'Playlist curators',detail:'Find official playlist submission routes.',phrase:'playlist curators official music submission guidelines'},
 {id:'press',title:'Music blogs & press',detail:'Find websites that cover releases and artists.',phrase:'music blogs press release coverage official submission guidelines'},
 {id:'community',title:'Communities & potential customers',detail:'Find relevant public communities, groups and organisations.',phrase:'active public communities groups official website events'}
 ];
 const education=/course|education|mentoring/i.test(String(c.type||'')+' '+String(c.goal||'')),merchandise=/merchandise|shop|customers/i.test(String(c.type||'')+' '+String(c.goal||''));
 if(education||merchandise){
  const community=options.find(o=>o.id==='community'),creators=options.find(o=>o.id==='creators'),press=options.find(o=>o.id==='press');
  if(education){community.detail='Find learning communities and organisations that welcome relevant educational resources.';community.phrase='music production DJ education learning communities public groups resources guidelines';creators.detail='Find music educators and creators who share useful learning resources.';creators.phrase='music education DJ production tutorial creators official profiles';press.detail='Find publications covering music education and artist development.';press.phrase='music education production tutorials publications official contribution guidelines';}
  else{community.detail='Find music culture communities that allow relevant merchandise promotion.';community.phrase='music culture communities independent label merchandise public groups promotion guidelines';creators.detail='Find music and lifestyle creators who feature independent merchandise.';creators.phrase='music culture lifestyle independent merchandise creators official profiles';press.detail='Find publications covering independent music culture and merchandise.';press.phrase='independent music culture lifestyle publications merchandise editorial guidelines';}
 }
 const preferred=/course|education|mentoring|merchandise|shop|customers|enquir/i.test(context)?'community':/playlist|pre.save|stream/i.test(context)?'playlists':/radio|dj|selector|mix show/i.test(context)?'djs':/press|blog|magazine/i.test(context)?'press':/follower|impression|social|awareness/i.test(context)?'creators':'djs';
 return options.map(o=>({...o,recommended:o.id===preferred,query:[topic,audience,o.phrase].filter(Boolean).join(' ').slice(0,300)})).sort((a,b)=>Number(b.recommended)-Number(a.recommended));
}
// A browser search must obey the same explicit scope as the connected search.
function freeResearchUrl(query,scope='All public web'){
 const sites={'TikTok':'tiktok.com','Instagram':'instagram.com','YouTube':'youtube.com'},site=sites[scope],phrase=String(query||'').trim().slice(0,300);
 return 'https://www.google.com/search?q='+encodeURIComponent((site?'site:'+site+' ':'')+phrase);
}
function targetedSearch(c,mode=0){if(isBusinessCampaign(c)){const options=audienceResearchPlan(c);return (options[Math.abs(mode)%options.length]||options[0]).query;}const genre=String(c.genre||c.type||'music').split('; ').slice(0,3).join(' '),audience=String(c.audience||'').split('; ')[0].slice(0,80),year=new Date().getFullYear();const phrases=['active DJs radio shows record labels music promotion official profile recent posts contact','active radio presenters playlist curators record label music submissions official website contact','active TikTok Instagram YouTube music creators recent posts official profile'];return [genre,audience,phrases[mode%phrases.length],String(year)].filter(Boolean).join(' ').slice(0,300);}

function rankResearch(cards,c){
 const terms=leadTerms([c.genre,c.audience].join(' '));
 return cards.map((z,i)=>{
  const content=(z.title+' '+z.snippet).toLowerCase().replace(/\bdnb\b/g,'drum bass'),words=new Set(leadTerms(content)),matches=terms.filter(t=>words.has(t));
  const risk=leadRisk(z),archive=risk.historic,route=submissionRoute(z)&&!isBusinessCampaign(c);
  const score=Math.max(0,Math.min(risk.cap,95,(z.profile?40:route?32:10)+Math.min(45,matches.length*12)+(z.excerpt?10:0)-(archive?30:0)-(risk.directory?15:0)));
  const reason=(matches.length?'Campaign terms found: '+matches.join(', ')+'. ':'No specific campaign terms matched in the excerpt. ')+(z.profile?'Direct profile or channel to investigate. ':route?'Possible music-submission route; verify the terms and any fees. ':'Content or website; find the actual creator or organisation first. ')+(archive?'Historical recording or archive: lower priority for current promotion. ':'')+(risk.directory?'Directory/listing: find the actual organisation first. ':'')+'Audience, activity and contact permission remain unverified.';
  return {...z,rankId:i+1,score,reason,reviewMode:'Local relevance guide',priority:score>=55?'Review first':score>=30?'Consider next':'Lower priority'};
 }).sort((a,b)=>b.score-a.score||a.rankId-b.rankId);
}
function researchReviewInput(cards){return cards.map(z=>({id:z.rankId,title:z.title.slice(0,150),kind:z.kind,host:z.host,excerpt:z.excerpt.slice(0,190)}));}
function applyResearchReview(cards,text){
 if(typeof text!=='string')return null;
 let parsed;try{parsed=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{return null;}
 if(!Array.isArray(parsed)||parsed.length!==cards.length)return null;
 const byId=new Map(cards.map(z=>[z.rankId,z])),seen=new Set(),out=[];
 for(const r of parsed){
  if(!r||!Number.isInteger(r.id)||!byId.has(r.id)||seen.has(r.id)||!Number.isInteger(r.score)||r.score<0||r.score>100||typeof r.reason!=='string'||r.reason.trim().length<15||r.reason.length>320)return null;
  const z=byId.get(r.id);if(typeof r.evidence!=='string'||r.evidence.trim().length<3||r.evidence.length>150||!(z.title+' '+z.excerpt).toLowerCase().includes(r.evidence.trim().toLowerCase()))return null;
  const risk=leadRisk(z),score=Math.min(r.score,risk.cap);seen.add(r.id);out.push({...z,score,reason:r.reason.trim()+(score<r.score?' Source-type or historical-content safeguard applied.':''),reviewEvidence:r.evidence.trim(),reviewMode:'AI excerpt assessment',priority:score>=70?'Review first':score>=40?'Consider next':'Lower priority'});
 }
 return out.sort((a,b)=>b.score-a.score||a.rankId-b.rankId);
}


function leadPlatform(p){const actual=platformHint(p.url);if(actual!=='Other')return actual;const text=[p.name,p.leadExcerpt].join(' ');if(/\bradio\b/i.test(text))return 'Radio';if(/\bpodcasts?\b/i.test(text))return 'Podcast / directory';if(/\bplaylist\b/i.test(text))return 'Playlist';return 'Website / directory';}
function leadSources(p,rows=[]){const original={title:searchExcerpt(p.leadTitle||p.name,150),url:p.url,excerpt:searchExcerpt(p.leadExcerpt||'',350)};return [original,...researchCards(rows).filter(z=>profileKey(z.url)!==profileKey(p.url)).slice(0,3).map(z=>({title:z.title,url:z.url,excerpt:searchExcerpt(z.snippet,350)}))].map((z,i)=>({...z,id:i+1}));}
function leadType(p){const card=researchCards([{title:p.leadTitle||p.name,url:p.url,snippet:p.leadExcerpt}])[0];if(!card)return 'unclear';const risk=leadRisk(card);if(risk.directory)return 'directory';if(risk.historic)return 'historical';return submissionRoute({...card,leadExcerpt:p.leadExcerpt})?'submission':card.profile?'profile':'unclear';}
function leadNextSearch(p,c){if(isBusinessCampaign(c))return [c.genre||c.type,c.audience,'current official public local organisation social profile relevant customer community',new Date().getFullYear()].filter(Boolean).join(' ').slice(0,300);const type=leadType(p),text=[p.leadTitle||p.name,p.leadExcerpt].join(' '),topic=String(c.genre||'music').slice(0,100),audience=String(c.audience||'').split('; ')[0].slice(0,60);
 const aim=/playlist|curator/i.test(text)?'independent Spotify playlist curator official music submission page drum and bass playlist submit tracks':/radio|podcast/i.test(text)?'active radio show presenter official station website music submissions contact': 'active independent DJ creator official profile music promotion recent releases';
 return [topic,audience,aim,type==='historical'?'current official profile':'',String(new Date().getFullYear())].filter(Boolean).join(' ').slice(0,300);
}
function localLeadReview(p,c,sources=leadSources(p)){const type=leadType(p);const recommendation=['directory','historical'].includes(type)?'background':type==='profile'?'potential':'deferred';const reason=type==='directory'?'This is a list or discovery resource, not an individual you can approach. Use a targeted search to find named curators or organisations with their own public submission or profile pages.':type==='historical'?'This is historical material. It may help you discover names, but does not establish current promotional activity. Search for current official profiles instead.':type==='profile'?'This appears to be a direct profile. Keep it as a possible contact for planning, then verify its recent activity and appropriate contact route before sending anything.':'The available information does not identify a clear promotional contact. Search for a named creator or official submission page rather than guessing.';
 return {name:p.name,platform:leadPlatform(p),recommendation,reason,findings:fitCriteria.map(k=>({key:k.id,value:'Unknown',source:0,quote:'',reason:'Not established by the available excerpt.'})),sources,mode:'Local evidence guide',nextSearch:leadNextSearch(p,c),sourceType:type};}
function parseLeadReview(text,sources,p){let r;try{r=JSON.parse(String(text).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{return null;}if(!r||!['potential','background','rejected','deferred'].includes(r.recommendation)||typeof r.reason!=='string'||r.reason.length<15||r.reason.length>500||!Array.isArray(r.findings)||r.findings.length!==5)return null;
 const seen=new Set(),findings=[];for(const z of r.findings){if(!z||!fitCriteria.some(k=>k.id===z.key)||seen.has(z.key)||!['Yes','No','Unknown'].includes(z.value)||typeof z.reason!=='string'||z.reason.length>220)return null;seen.add(z.key);if(z.value!=='Unknown'){const s=sources.find(s=>s.id===z.source);if(!s||typeof z.quote!=='string'||z.quote.trim().length<3||z.quote.length>150||!(s.title+' '+s.excerpt).toLowerCase().includes(z.quote.trim().toLowerCase()))return null;}findings.push({key:z.key,value:z.value,source:z.value==='Unknown'?0:z.source,quote:z.value==='Unknown'?'':z.quote,reason:z.reason});}
 return {name:p.name,platform:leadPlatform(p),recommendation:r.recommendation,reason:r.reason,findings,sources,mode:'AI evidence assessment'};
}
function targetSuggestion(c){const match=String(c.goal||'').match(/^\s*([\d,]+)\s+(?:release\s+)?(link clicks|outbound link clicks|impressions|sales|merchandise orders)\b/i);if(!match)return {};return {target:Number(match[1].replace(/,/g,'')),targetMetric:/clicks/i.test(match[2])?'clicks':/impressions/i.test(match[2])?'views':'conversions'};}
function proposalDefaults(c,p){return {stage:'Proposed',deliverables:p.platform==='Radio'?'Propose one radio feature or music preview, subject to agreement.':'Propose one short promotional feature using approved material, subject to agreement.',fee:'',due:c.date>=today()?c.date:today(),terms:'Proposal only — agree content, fee, timing, approval, '+(isBusinessCampaign(c)?'content and image permissions':'music and image permissions')+', disclosure and reporting in writing before any commitment.',reference:''};}

const marketingLessons={
 plan:{purpose:'Decide exactly what success looks like before spending time or money.',why:'A clear audience, release date and goal help us choose relevant people, messages and activities instead of promoting to everyone.',assistant:'I use your answers to prepare a timeline, suggested activities and a budget allocation. These are suggestions, not spending commitments.',you:'Tell me what you are promoting, when it launches and what you can afford. Review the suggested goal and plan.',steps:['Describe your release, service or product.','Choose the people you want to reach and one measurable goal.','Review the suggested plan and continue to finding people.'],done:'You have a clear campaign goal, date and budget.',example:'For a new drum & bass EP, a goal could be 100 release-link clicks with a £100 total budget.'},
 discovery:{purpose:'Find people who could introduce your music or product to the right audience.',why:'An existing relevant audience is more useful than a long list of unrelated or historical search results.',assistant:'I prepare a public search using your genre and audience, remove duplicate sources and rank the results. Optional AI can review the evidence.',you:'Approve the search and choose useful results to investigate. You do not have to select three.',steps:['Search for relevant creators, radio presenters or playlist curators.','Compare the ranked results and the reasons for their priority.','Save promising leads for review, or try a different search.'],done:'You have saved useful leads, or deliberately decided to promote without creator contacts.',example:'A playlist curator chooses tracks for a playlist; a directory lists curators but is not itself a promotional contact.'},
 shortlist:{purpose:'Work out which of the discovered people or organisations are worth investigating further.',why:'A relevant genre alone does not mean someone is active, interested in promotion or appropriate to contact.',assistant:'I investigate public evidence, explain what it supports and recommend a planning decision. I keep missing information marked unknown.',you:'Accept the recommendation or correct it. Verify the original profile and appropriate contact route before any outreach.',steps:['Let the assistant investigate a saved lead.','Read its recommendation and why it could help.','Accept a decision, find better contacts or verify a promising contact.','Repeat for remaining leads, then review the summary.'],done:'Every saved lead has a decision; verified contacts are separated from potential contacts and background resources.',example:'An old DJ mix can help identify a name, but it is not evidence that the DJ is still active.'},
 'research-summary':{purpose:'Decide whether the research has produced enough useful opportunities.',why:'A list of links is not success on its own. We want contacts worth investigating or a deliberate content-only plan.',assistant:'I count the saved decisions and recommend more targeted research if no promising contacts were found.',you:'Choose whether to find more contacts or proceed with promotion using your own channels.',steps:['Review the number of promising or verified contacts.','Search again if the results are weak.','Confirm you are ready to prepare promotion.'],done:'You have chosen a practical route into promotion.',example:'Two directories and four deferred leads mean no actionable contact has yet been identified.'},
 create:{purpose:'Prepare something people will actually see or hear when you promote the campaign.',why:'Clear wording, an appealing graphic or short video and a working link make it easier for interested people to act.',assistant:'I provide campaign-specific draft wording, artwork templates and optional AI writing.',you:'Check the facts, spelling, rights and links, then approve or edit the content. Nothing is posted automatically.',steps:['Create a promotional post or video idea.','Prepare a suitable graphic or video using approved material.','Check the release link, wording and permissions.','Save the finished material and confirm this action when ready.'],done:'You have reviewed content and supporting media ready for your chosen channels.',example:'A short teaser with the EP title, release date and “Listen now” link.'},
 brief:{purpose:'Explain clearly what you want a promotional partner to produce.',why:'A short brief avoids misunderstandings about the content, timing, payment and permissions.',assistant:'I prepare a suggested brief with editable wording and placeholders for missing details.',you:'Confirm actual requirements, links, rights and any arrangements. Do not treat a draft as an agreement.',steps:['Prepare the creator brief.','Check the proposed content, release link and dates.','Confirm rights, approval and disclosure requirements.','Save the brief for use if a suitable partner agrees.'],done:'The brief is ready, or you have chosen not to use creator collaborations.',example:'Ask for one short video featuring an approved clip; agree fee and timing separately.'},
 outreach:{purpose:'Invite appropriate people to consider promoting your release.',why:'Personal, relevant messages are more useful than generic mass messages and should respect contact preferences.',assistant:'I help draft a short introduction and keep records of conversations. I will not send messages or claim permission.',you:'Verify the contact route and rules, check the message and send it yourself only if appropriate.',steps:['Choose a verified, suitable contact.','Prepare and review a personalised message.','Send it manually through an appropriate channel.','Record what actually happened.'],done:'Appropriate outreach has been handled, or you have explicitly chosen a content-only campaign.',example:'Ask a radio presenter whether they accept new music submissions and follow their submission instructions.'},
 followup:{purpose:'Keep track of replies and agreed promotional arrangements.',why:'Following up only when appropriate avoids repeated unwanted contact and helps prevent missed commitments.',assistant:'I suggest next actions and provide draft wording and proposed collaboration terms.',you:'Record real replies, respect opt-outs and agree any fees, dates and rights separately.',steps:['Review communication history.','Decide whether a follow-up is appropriate.','Record agreed arrangements or leave unknowns blank.'],done:'Replies and commitments are recorded, or no follow-up is required.',example:'A presenter requests a clean preview; record the request and agreed delivery date.'},
 launch:{purpose:'Put your reviewed promotional materials in front of your chosen audience.',why:'Coordinating posts with the release date and using working links helps listeners find the release.',assistant:'I organise your drafts, artwork and launch checklist.',you:'Publish the approved material yourself on the appropriate date and channel. Check that the published link works.',steps:['Open the approved draft and artwork.','Publish manually on your chosen channel.','Check the live post and its link.','Confirm only after completing the action.'],done:'Your chosen launch material has been published and checked.',example:'Post the release graphic with the official listening link on launch day.'},
 engagement:{purpose:'Check what happens after you publish.',why:'Real interactions can reveal questions, problems and interest in your promotion.',assistant:'I help you remember the review and record what you learned.',you:'Check the live posts, respond where appropriate and record observations.',steps:['Open your published content.','Check links, comments and reactions.','Respond appropriately and record useful observations.'],done:'You have checked the live promotion and noted anything useful.',example:'If listeners report a broken link, correct it before the next post.'},
 results:{purpose:'Find out whether your promotion achieved its goal.',why:'Actual results show what is worth repeating, changing or stopping. They are more useful than guesses.',assistant:'I calculate supported measures from your figures and can suggest improvements using AI.',you:'Enter actual platform figures and reporting dates. Leave unmeasured information blank.',steps:['Open the relevant platform reports.','Record spend, views, link clicks and sales only where measured.','Check the reporting period and scope.','Review the results and choose one improvement.'],done:'You have recorded the available results and decided what to test next.',example:'£50 spent and 100 comparable outbound clicks gives a cost of £0.50 per click; this does not prove sales.'},
 opportunity:{purpose:'Turn useful research into a specific promotional activity.',why:'A trend or idea is useful only if it fits your audience and can be acted on.',assistant:'I help find, organise and suggest actions for saved opportunities.',you:'Check the original evidence and choose a realistic action and date.',steps:['Review the source and its relevance.','Choose one practical action.','Save the task and confirm when completed.'],done:'The opportunity has been acted on or reviewed.',example:'Test one short video format using your own cleared music.'},
 finish:{purpose:'Confirm that this stage is ready before moving on.',why:'Finishing a stage should mean the work is done or deliberately reviewed, not simply that a button was clicked.',assistant:'I keep your progress and open the next recommended action.',you:'Check that the completed actions reflect what actually happened.',steps:['Review the completed actions.','Confirm any outstanding decisions.','Continue into the next stage.'],done:'The next stage opens with its own guidance.',example:'Saving AI advice alone does not mean research or publication has taken place.'}
};
function marketingLesson(kind,c){
 const base=marketingLessons[kind];if(!base||!isBusinessCampaign(c))return base||null;
 const overrides={
 plan:{why:'Clear customer groups, actual dates and a measurable goal help you focus the campaign.',steps:['Describe the actual product, service or event.','Choose a customer group and one measurable goal.','Review timing and continue to customer channels.'],example:'A salon could measure real appointment enquiries from its booking link.'},
 discovery:{purpose:'Find useful ways to reach customers.',why:'Your own social accounts and website may already be enough. Public communities can help when their rules permit promotion.',assistant:'I suggest relevant customer channels and free public research routes.',you:'Check original sources or choose to promote through your own channels. No outside contacts are required.',steps:['Choose customer groups, relevant public contacts or local publications.','Review the original source and its rules.','Save useful leads or continue with your own channels.'],example:'A café could share a real menu favourite on its own page or in a local group that allows relevant posts.'},
 shortlist:{why:'A relevant topic does not mean a contact is active or appropriate to approach.',example:'A public business directory is not itself a verified contact. Check the actual organisation first.'},
 create:{purpose:'Create clear, accurate posts for your customers.',why:'Useful imagery and a verified destination reduce confusion and help customers act.',steps:['Prepare the recommended Facebook and Instagram drafts.','Confirm price, availability, dates and image permissions.','Review wording and artwork before approval.'],example:'A shop could use a genuine product photo and direct product link.'},
 brief:{example:'Agree what a partner will create, how it can be used, and the timing before committing.'},
 launch:{example:'Publish a real service or product image with its checked booking or shop link.'},
 engagement:{example:'If customers report a broken booking link, fix it before the next promotion.'},
 opportunity:{example:'Try one helpful product or service tip using your own permitted imagery.'}
 };
 return {...base,...overrides[kind]};
}
function campaignLesson(c,stage){const action=guidedNext(c,stage);return marketingLesson(action.kind,c);}

function queryKey(q){return String(q||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function recoveryPlan(c,last='',attempted=[]){
 if(isBusinessCampaign(c)){
  const used=new Set([last,...attempted].map(queryKey)),base=[c.genre||c.type,c.audience].filter(Boolean).join(' ').slice(0,115);
  const options=[['local public events official listings','Look for genuine public events or organisations that welcome relevant information.'],['local community organisations official websites','Find a named organisation rather than a directory. Check its current activity.'],['small business local editorial coverage submission guidelines','Look for public local publications and check whether relevant submissions are accepted.']];
  const candidates=options.map(([suffix,reason])=>({query:(base+' '+suffix).slice(0,200),reason}));
  return candidates.find(o=>!used.has(queryKey(o.query)))||{query:(base+' relevant public customer community official website').slice(0,200),reason:'Try a broader public community search, or continue with your own channels.'};
 }
 const genre=String(c.genre||c.type||'music').split('; ')[0].slice(0,90),used=new Set([last,...attempted].map(queryKey));
 const options=[['radio show submit music','Radio presenters may have a public process for receiving new music. Search for one contact type rather than a mixture of platforms.'],['independent playlist music submissions','Playlist curators choose music for listeners. Look for official submission pages instead of lists of names.'],['music blog submit release','Music blogs may feature new releases. Look for their official submission guidelines.'],['DJ music promo submission','DJs may accept suitable new tracks through public promotional channels.'],['record label radio show contact','Look for official label or radio show pages that identify a real organisation.']];
 const candidates=options.map(([suffix,reason])=>({query:(genre+' '+suffix).slice(0,200),reason}));
 return candidates.find(o=>!used.has(queryKey(o.query)))||{query:(genre+' independent music community official website').slice(0,200),reason:'Try a broader community search, or continue with your own promotional channels if the results remain weak.'};
}
function parseRecoveryPlan(text,attempted=[]){let r;try{r=JSON.parse(String(text).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{return null;}if(!r||typeof r.query!=='string'||typeof r.reason!=='string')return null;const q=r.query.trim(),reason=r.reason.trim();if(q.length<8||q.length>200||reason.length<20||reason.length>400||/https?:\/\/|@|[\r\n<>]/i.test(q)||attempted.some(s=>queryKey(s)===queryKey(q)))return null;return {query:q,reason};}
function submissionRoute(z){
 const title=String(z.title||z.leadTitle||z.name||''),text=title+' '+String(z.excerpt||z.leadExcerpt||'');
 return !/\b(?:guide|how to|tips|directory|database|list of|curators with contact info)\b/i.test(title)&&/\b(?:submit (?:your )?(?:music|tracks?|release|drum|intelligent|songs?)|send (?:your )?(?:dnb|music|tracks?)|playlist submission|music submissions?)\b/i.test(text);
}
function researchDecision(p,c){
 const type=leadType(p),report=p.leadAssessment,route=type==='submission'&&!isBusinessCampaign(c);
 if(type==='submission'&&isBusinessCampaign(c))return {decision:'background',label:'Keep as reference only',reason:'This appears to be a music-submission source rather than a verified customer channel for this business.'};
 if(route)return {decision:'submission',label:'Try this submission page',reason:'This source appears to offer a way to submit music. Check eligibility, fees, rights and terms on the original page before using it; placement is not guaranteed.'};
 if(type==='directory'||type==='historical')return {decision:'background',label:'Keep as reference only',reason:'This is a list or older resource rather than a confirmed current contact. No further research is required to finish this round.'};
 if(report&&['potential','background','rejected','deferred'].includes(report.recommendation)&&!String(report.mode||'').startsWith('Local'))return {decision:report.recommendation,label:({potential:'Keep as a possible contact',background:'Keep as reference only',rejected:'Do not pursue',deferred:'Leave for later'})[report.recommendation],reason:report.reason};
 if(type==='profile'&&(!Number.isFinite(p.leadPriority)||p.leadPriority>=40))return {decision:'potential',label:'Keep as a possible contact',reason:'A public profile is available to investigate. Check its activity and appropriate contact route before approaching it.'};
 return {decision:'deferred',label:'Leave for later',reason:'The available evidence does not identify a clear route for promotion. Keep the source saved without spending more time on it now.'};
}
function searchPurpose(query,c){if(isBusinessCampaign(c)){const q=String(query||'');return /press|editorial|publication/i.test(q)?'Find relevant public publications or community listings':/creator|instagram|tiktok/i.test(q)?'Find public profiles that reach your customers':'Find relevant customer communities or local organisations';}const q=String(query||'');if(/\bplaylist|spotify|curator/i.test(q))return 'Find places to submit music to playlists';if(/\bradio|presenter|podcast/i.test(q))return 'Find relevant radio shows and music submission opportunities';if(/\bblog|press|magazine/i.test(q))return 'Find music blogs and release coverage';if(/\bdj|creator|tiktok|instagram|youtube/i.test(q))return 'Find people with relevant music audiences';return 'Find relevant promotional opportunities';}
function refinementAvailable(c){return Math.max(0,Number(c.researchRefinements)||0)<1;}
// Batch review can accept a suggested route or choose a more conservative decision.
function researchDecisionOptions(p,c){
 const suggestion=researchDecision(p,c);
 const labels={potential:'Keep as a possible contact',submission:'Save submission page',background:'Keep as reference only',deferred:'Leave for later',rejected:'Do not pursue'};
 const options=[suggestion.decision,'deferred','background','rejected'].filter((v,i,a)=>a.indexOf(v)===i);
 return options.map(value=>({value,label:labels[value]}));
}
function researchSuggestions(c){return researchQueue(c).slice(0,5).map(p=>({id:p.id,...researchDecision(p,c),options:researchDecisionOptions(p,c)}));}
function suggestedResearch(cards){return cards.filter(z=>!z.alreadySaved&&!z.restricted&&leadRisk(z).cap>39&&z.score>=40).slice(0,3);}
function researchResultGuide(z,recommended=false){
 const risk=leadRisk(z),route=submissionRoute(z);
 const label=z.alreadySaved?'Already in this campaign':risk.historic||risk.directory?'Reference only':recommended?'Recommended to review':'Optional lead';
 const next=z.alreadySaved?'Review your existing saved lead rather than adding another copy.':risk.historic||risk.directory?'Use as background only; look for a current named organisation or profile.':route?'Check the submission terms, eligibility and any fees.':z.profile?'Check recent posts, audience fit and whether contact is welcome.':'Find the actual person or organisation and check its official contact route.';
 const reason=String(z.reason||'').trim().slice(0,420)||'There is not enough evidence to confirm suitability yet.';
 return {label,next,reason};
}

function instagramLink(v){try{const u=new URL(String(v||'').trim());return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
const instagramTones=['Energetic / underground','Professional','Friendly','Warm and welcoming','Premium / elegant','Helpful / educational','Playful and lively','Direct and concise'];
function businessToneOptions(profile,selected=''){
 const p=businessProfile(profile),id=p.id,common=['Professional','Friendly'],bySector={hair:['Friendly','Premium / elegant','Warm and welcoming'],coffee:['Warm and welcoming','Friendly','Playful and lively'],property:['Professional','Premium / elegant','Helpful / educational','Direct and concise'],retail:['Friendly','Playful and lively','Premium / elegant'],online:['Friendly','Direct and concise','Helpful / educational'],restaurant:['Warm and welcoming','Premium / elegant','Friendly'],pub:['Playful and lively','Friendly','Warm and welcoming'],services:['Professional','Helpful / educational','Direct and concise'],custom:['Professional','Friendly','Helpful / educational'],music:['Professional','Friendly','Energetic / underground','Helpful / educational']};
 const values=id==='dtr'?instagramTones.slice(0,3):[...new Set([...(p.customSettings?[businessPreset(p).tone]:[]),...(bySector[id]||common),...common])];
 return [...new Set([...values,...(instagramTones.includes(selected)?[selected]:[])])];
}

const instagramPhases=['Before launch','Launch day / available now','After launch'];
function instagramOptions(c,d={}){const p=d?.post||{};return {postLink:instagramLink(p.postLink??c.link),postTone:instagramTones.includes(p.postTone)?p.postTone:isBusinessCampaign(c)?businessPreset(campaignBusinessProfile(c)).tone:instagramTones[0],postPhase:instagramPhases.includes(p.postPhase)?p.postPhase:c.date>today()?instagramPhases[0]:instagramPhases[1],postDetail:String(p.postDetail||'').slice(0,500),postAlt:String(p.postAlt||'').slice(0,300),postImageMode:p.postImageMode==='Image only'?'Image only':'Add campaign text',postTheme:creativeThemes.includes(p.postTheme)?p.postTheme:isBusinessCampaign(c)?businessPreset(campaignBusinessProfile(c)).theme:'Dark Trooper red',postFormat:p.postFormat==='Square post'?'Square post':'Portrait feed',postImageBrief:String(p.postImageBrief||(isBusinessCampaign(c)?'Editorial imagery relevant to '+String(c.genre||c.type||'the business').slice(0,90)+', natural lighting, clear composition, brand colours, no lettering or logos.':('Editorial artwork for '+String(c.genre||c.type||'independent music').slice(0,90)+', dramatic abstract textures, high contrast, no lettering or logos.'))).slice(0,500)};}
function instagramCTA(o){return instagramLink(o.postLink)?'Find out more via the link in our bio.':'Follow us for more updates.';}
// Guided copy uses the saved campaign's sector and promotion type, never the
// currently selected workspace. These actions invite enquiries, not claims that
// stock, appointments, events or offers have been verified by Studio.
function businessCampaignGuidance(c){
 const profile=campaignBusinessProfile(c),id=profile.id,t=String(c?.type||'');
 if(profile.customSettings){const q=profile.customSettings,g=customBusinessGoal(q.goal);return {linkLabel:'More information',action:g[1]+'.',check:'Confirm the actual '+(q.model==='Products'?'product, price and availability':q.model==='Services'?'service, terms and availability':'promotion details and availability')+', permissions and public link.',visual:'Show a genuine example of '+(q.offers.includes(c.genre)?c.genre:q.offers[0])+' or an accurate branded visual.'};}
 if(!c?.businessType||id==='dtr'||id==='music'&&!['Other','Education course','Mentoring',...studioServiceTypes].includes(t))return null;
 const rows={
  music:[['Mixing & mastering','Mixing and mastering details','Enquire about a mixing or mastering quote.','Confirm the actual service, deliverables, turnaround if known and quote link.','Show an approved studio mixing or mastering example.'],['Studio hire','Studio hire details','Enquire about studio hire.','Confirm studio facilities, any verified dates and hire enquiry link.','Show actual studio facilities.'],['Production workshop','Workshop details','Ask us about the production workshop.','Confirm the topic, instructor, date and booking link if available.','Show a genuine production demonstration.'],['Education course|Mentoring','Course or session details','Ask us about learning or mentoring.','Confirm the course or session, what is included and the enquiry link.','Show a genuine lesson or studio demonstration.'],['','Studio booking details','Enquire about a studio session.','Confirm the real studio service, availability if known, and enquiry link.','Show the recording space or an approved session clip.']],
  hair:[['New product','Product details','Ask us about the product.','Confirm the product, price and stock before mentioning them.','Show the actual haircare product.'],['Before & after','Salon service details','Ask us about this service.','Use a real result and confirm client permission.','Show the client-approved transformation.'],['','Appointment and service details','Enquire about an appointment.','Confirm the treatment, any actual appointment times, offer terms and booking link.','Show the salon, treatment or client-approved result.']],
  coffee:[['Local event','Event details','Ask us about the event.','Confirm the event, date, opening times and any booking requirements.','Show the café or actual event setup.'],['','Menu and café details','Ask us about the menu or visiting.','Confirm the actual drink or dish, opening times, price and availability if mentioned.','Show the real drink, cake or café.']],
  property:[['Valuation service','Valuation details','Enquire about a valuation.','Confirm the valuation service, service area and enquiry link.','Show a genuine property or approved valuation explainer.'],['Market update','Property market details','Ask us about the local property market.','Check the source, date and area of any market figures.','Show the area or verified market information.'],['','Property and viewing details','Enquire about a viewing.','Confirm the actual listing, current price and viewing arrangements.','Show approved photography of the actual property.']],
  retail:[['Shop event','Shop event details','Ask us about visiting the event.','Confirm event details, opening times and any booking requirements.','Show the actual shop or event.'],['','Shop and product details','Ask us about the range.','Confirm the actual product or collection, price, stock and offer terms.','Show the actual product or shop display.']],
  online:[['Product guide','Product guide','Ask us about the product.','Confirm the product and accurate usage or care information.','Show the actual product in use.'],['','Product details','Ask us about the product.','Confirm the exact product link, stock, price and any offer or restock date.','Show the actual product and its genuine features.']],
  restaurant:[['Takeaway promotion','Takeaway menu','Enquire about takeaway orders.','Confirm the menu, order method, collection or delivery terms and availability.','Show the actual takeaway dish.'],['Menu launch|Dish highlight|Seasonal menu','Menu details','Ask us about the menu or table bookings.','Confirm the dish or menu, prices, dietary information and dates if mentioned.','Show the actual dish or menu.'],['','Dining and reservation details','Enquire about a table.','Confirm reservation arrangements, actual availability and any offer terms.','Show the restaurant or real dining experience.']],
  pub:[['Pub event|Live music|Quiz night','Event details','Ask us about the event.','Confirm the event, time, admission, age requirements and booking arrangements.','Show the actual venue or an approved event visual.'],['','Food and venue details','Ask us about visiting or booking.','Confirm the food, opening times, any age restrictions and offer details.','Show the real venue or food.']],
  services:[['Availability','Availability and enquiry details','Enquire about an appointment.','Confirm available times, service area and booking arrangements.','Show the actual service or approved workspace.'],['','Service and enquiry details','Enquire about this service.','Confirm the service, service area, actual benefits and permission for any customer story.','Show a real example of the service.']],
  custom:[['','Further details','Get in touch to find out more.','Confirm the real product, service or event, any price or terms and the public link.','Show a genuine product, service or event.']]
 };
 const [_,linkLabel,action,check,visual]=(rows[id]||rows.custom).find(r=>!r[0]||r[0].split('|').includes(t));
 return {linkLabel,action,check,visual};
}
function businessCampaignCTA(c,kind,o){
 const g=businessCampaignGuidance(c);if(!g)return '';
 const link=instagramLink(o?.postLink);
 return link&&['Facebook post','General promotion'].includes(kind)?g.linkLabel+': '+link:g.action;
}
function businessPublicCaption(c,brand,kind,o){
 const title=c.name||'Our business',b=brand||'Our business',detail=String(o.postDetail||'').trim();
 const guidance=businessCampaignGuidance(c),intro='From '+b+'.';
 const action=businessCampaignCTA(c,kind,o)||'Get in touch to find out more.';
 const heading=({'Professional':title,'Friendly':'Take a look: '+title,'Warm and welcoming':'We’d love to welcome you: '+title,'Premium / elegant':'Discover '+title,'Helpful / educational':'A closer look at '+title,'Playful and lively':'Something to look forward to: '+title,'Direct and concise':title})[o.postTone]||'Discover '+title;
 if(kind==='TikTok video'||kind==='Short video idea')return '0–3 seconds • HOOK\nShow '+title+' with a clear opening visual.\n\n3–10 seconds • PREVIEW\n'+(guidance?.visual||'Show a genuine product, service or scene from the business.')+'\n\n10–15 seconds • CALL TO ACTION\n'+action+'\n\nCaption: '+[heading,intro,detail,action,'#IndependentBusiness'].filter(Boolean).join(' ');
 if(kind==='Instagram / Facebook Story')return [title,intro,detail,action].filter(Boolean).join('\n');
 return [heading,intro,detail,action,kind==='Instagram post'?'#IndependentBusiness':''].filter(Boolean).join('\n\n');
}
function instagramCaption(c,brand,o=instagramOptions(c)){
 if(businessCampaignGuidance(c))return businessPublicCaption(c,brand,'Instagram post',o);
 const n=c.name||'Our next release',g=c.genre||c.type||'independent music',b=brand||'Dark Trooper Recordings',music=/music|release|radio|drum|jungle|dnb|bass|dj|producer/i.test([c.type,c.genre].join(' ')),date=c.date&&/^\d{4}-\d\d-\d\d$/.test(c.date)?c.date.split('-').reverse().join('/'):'';
 const hook=o.postTone==='Professional'?'Introducing '+n:o.postTone==='Friendly'?'Something new for your feed: '+n:music?'🔊 Turn it up. '+n:'Discover '+n;
 const when=o.postPhase===instagramPhases[0]?(date?'Coming '+date+' from '+b+'.':'Coming soon from '+b+'.'):o.postPhase===instagramPhases[1]?'Available now from '+b+'.':'Discover more from '+b+'.';
 const audience=music?'Into '+g+'? This one is for you.':'Interested in '+g+'? Take a look.';
 const tags=/drum\s*(?:&|and)?\s*bass|\bdnb\b|jungle/i.test(g)?['#DrumAndBass','#DnB','#Jungle','#IndependentMusic']:music?['#IndependentMusic','#NewMusic']:['#IndependentBusiness'];
 return [hook,when+' '+audience,String(o.postDetail||'').trim(),instagramCTA(o),tags.join(' ')].filter(Boolean).join('\n\n');
}
function usableInstagram(value){return typeof value==='string'&&value.trim().length>=35&&value.trim().length<=1800&&value.trim().split(/\s+/).length>=6&&!/^(?:sorry\b|i (?:cannot|can't|am unable)|error\b|service unavailable|quota exceeded)/i.test(value.trim())&&!/https?:\/\/|link in (?:our |the |my )?bio/i.test(value);}


const promotionProfiles={
 'Instagram post':{formats:['Portrait feed','Square post'],label:'Caption',preview:'Instagram feed preview',guidance:'Use the link in your profile for most accounts. Copy the destination URL into your profile before publishing.',tip:'A strong visual and short opening line help people notice your release.',vertical:false},
 'Facebook post':{formats:['Square post','Landscape promotion','Portrait feed'],label:'Post wording',preview:'Facebook feed preview',guidance:'Include the destination link in the post so people can visit your release or website. Check the live link preview after posting.',tip:'Explain why the release is relevant, include a clear link and invite a genuine response.',vertical:false},
 'TikTok video':{formats:['Story / short video cover'],label:'Video script and caption',preview:'TikTok vertical cover preview',guidance:'Use an eligible profile link if available, or direct viewers to the profile. Add your own cleared music when editing or publishing.',tip:'Hook viewers in the first few seconds. Plan a short clip, not just a static advert.',vertical:true},
 'Instagram / Facebook Story':{formats:['Story / short video cover'],label:'Story frames and wording',preview:'Story vertical preview',guidance:'Add the destination using a link sticker if your account supports it. The downloaded graphic does not contain a clickable link.',tip:'Keep the text short, with a clear action. Keep important content away from the top and bottom interface overlays.',vertical:true},
 'Short video idea':{formats:['Story / short video cover','Square post'],label:'Storyboard and caption',preview:'Short video cover preview',guidance:'Use the destination link in the supported link field on your chosen platform. Add cleared audio separately.',tip:'Plan a hook, a short preview and a final action.',vertical:true},
 'General promotion':{formats:['Landscape promotion','Square post','Portrait feed'],label:'Promotional wording',preview:'Promotional graphic preview',guidance:'Include your verified destination link in the channel you choose.',tip:'Keep the message specific and the next action clear.',vertical:false}
};
function promotionProfile(kind){return promotionProfiles[kind]||null;}
function promotionProfileFor(c,kind){
 const profile=promotionProfile(kind);if(!profile||!isBusinessCampaign(c))return profile;
 const guidance={...profile};
 if(kind==='Facebook post'){guidance.tip='Show a real product, service or event. Give customers a clear next action.';guidance.guidance='Include the actual booking, product or website link and check the live preview.';}
 if(kind==='Instagram post'){guidance.tip='Show an accurate, relevant visual and lead with a helpful detail.';guidance.guidance='If referring to your profile link, check that it points to the correct destination before posting.';}
 if(['TikTok video','Short video idea'].includes(kind)){guidance.tip='Show a real product or service, use a clear opening and end with a useful action.';guidance.guidance='Create an artwork-led video without audio, add a cleared track if you want, or use a finished clip. Check the destination before publishing.';}
 return guidance;
}
function promotionOptions(c,d={},kind='Instagram post'){const p=promotionProfile(kind)||promotionProfiles['Instagram post'],o=instagramOptions(c,d);return {...o,postFormat:p.formats.includes(d?.post?.postFormat)?d.post.postFormat:p.formats[0],...(d?.post?.postImageFit==='Preserve artwork'?{postImageFit:'Preserve artwork'}:{})};}
function promotionCTA(kind,o,c){const sector=businessCampaignCTA(c,kind,o);if(sector)return sector;const link=instagramLink(o.postLink);if(!link)return 'Follow us for more updates.';if(kind==='Facebook post'||kind==='General promotion')return 'Find out more: '+link;if(kind==='Instagram / Facebook Story')return 'Add a link sticker to the Story: '+link;if(kind==='TikTok video'||kind==='Short video idea')return 'Direct viewers to your profile or supported link field.';return instagramCTA(o);}
function promotionText(c,brand,kind,o=promotionOptions(c,{},kind)){if(businessCampaignGuidance(c))return businessPublicCaption(c,brand,kind,o);if(kind==='Instagram post')return instagramCaption(c,brand,o);const b=brand||'Dark Trooper Recordings',title=c.name||'Our next release',date=c.date||'the release date',genre=c.genre||c.type||'independent music',when=o.postPhase===instagramPhases[0]?'Coming '+date:o.postPhase===instagramPhases[1]?'Available now':'Discover more',detail=o.postDetail?'\n'+o.postDetail:'',cta=promotionCTA(kind,o);
 if(kind==='TikTok video'||kind==='Short video idea')return '0–3 seconds • HOOK\nShow '+title+' with a strong opening visual.\n\n3–10 seconds • PREVIEW\nAdd a cleared '+genre+' clip or a relevant product preview.\n\n10–15 seconds • CALL TO ACTION\n'+when+' — '+b+'.\n'+cta+'\n\nCaption: '+title+' | '+when+'.'+detail+'\n#IndependentMusic';
 if(kind==='Instagram / Facebook Story')return title+'\n'+when+'.'+detail+'\n'+(o.postLink?'Find out more.':'Follow for updates.');
 const hook=o.postTone==='Professional'?'Introducing '+title:o.postTone==='Friendly'?'Something new to share: '+title:'Discover '+title;
 return hook+'\n\n'+when+' from '+b+'. For fans of '+genre+'.'+detail+'\n\n'+cta+(kind==='Facebook post'?'\n\nWhat are you listening to at the moment?':'');
}
function captionIssue(value,phase=''){
 if(typeof value!=='string')return '';
 const s=value.trim();
 if(!s)return 'Enter the public wording.';
 if(/(?:\*\*|__|```|^\s*#{1,6}\s|<\/?[a-z][^>]*>)/im.test(s))return 'Remove formatting or AI headings from the public caption.';
 if(/^\s*(?:[-*]\s*)?(?:(?:facebook|instagram|tiktok(?:\s*\/\s*short video)?|short video|general promotion|story(?:board)?|video script|caption|post wording|image prompt|visual prompt|prompt|creative brief|call to action|hashtags|hook|preview|end frame)(?:\s+(?:post|caption|storyboard|video|script))?\s*(?::|$|\(|—)|frame\s+\d+\b|\d+\s*[–—-]\s*\d+\s*(?:s\b|sec(?:onds?)?\b))/im.test(s)||/\b(?:storyboard|text overlay|camera angle|voiceover|shot list|image prompt|link sticker)\s*:|\b(?:add|insert|show|use)\s+(?:a |your |the )?(?:cleared clip|link sticker|camera shot|text overlay)\b/i.test(s))return 'This contains planning instructions or platform headings. Keep only the wording your audience should see.';
 if(phase==='Before launch'&&/\b(?:out now|available now|drops today|released today|launches today|stream now|listen now|buy now|is now available)\b/i.test(s))return 'The wording says the release is available now but your artwork says Coming soon. Check the promotion timing.';
 if(phase==='Launch day / available now'&&/\b(?:coming soon|drops tomorrow|coming tomorrow|not yet released)\b/i.test(s))return 'The wording says the release is still to come. Check the promotion timing.';
 return '';
}
function cleanAICaption(text,kind,phase){
 if(typeof text!=='string')return null;
 // Remove paired emphasis, but reject platform headings, instructions and multi-part output.
 const clean=text.trim().replace(/\*\*([^*\n]+)\*\*/g,'$1').replace(/__([^_\n]+)__/g,'$1');
 if(!usablePromotion(clean)||captionIssue(clean,phase)||kind==='Instagram post'&&!usableInstagram(clean))return null;
 return clean;
}
function publicCaption(d){return ['TikTok video','Short video idea'].includes(d?.kind)?d.videoCaption:d?.text;}
function draftCaptionIssue(d){return captionIssue(publicCaption(d),d?.post?.postPhase);}
function usablePromotion(text){return typeof text==='string'&&text.trim().length>=35&&text.trim().length<=1800&&text.trim().split(/\s+/).length>=6&&!/^(?:sorry\b|i (?:cannot|can't|am unable)|error\b|service unavailable|quota exceeded)/i.test(text.trim())&&!/https?:\/\//i.test(text);}


function publicationStatus(r){if(!r||r.state==='pending')return 'uncertain';if(r.status==='error')return 'error';if(['draft','needs_approval'].includes(r.status))return 'approval';if(r.status==='sent')return r.delivery==='notification'?(r.notificationStatus==='markedAsPublished'?'marked':'reminder'):r.delivery==='automatic'?'published':'uncertain';if(['scheduled','sending'].includes(r.status))return r.status;return 'uncertain';}
function localDay(value){const d=new Date(value);return value&&Number.isFinite(+d)?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):'';}
function publicationAction(r,day=today()){
 if(['published','marked','manualDone'].includes(r.status))return null;
 if(['error','uncertain','reminder','approval'].includes(r.status))return {text:r.status==='reminder'?'Finish mobile reminder':'Check previous publishing attempt',date:day};
 if(r.status==='manualCheck')return {text:'Check whether your phone post is live',date:localDay(r.due)||day};
 if(r.status==='manualPlanned')return {text:'Publish using your phone',date:localDay(r.due)||day};
 if(['scheduled','sending'].includes(r.status)){const date=localDay(r.due);return {text:'Check publishing status',date:date||day};}
 if(!offsetDate(r.suggested,0))return null;
 return {text:r.status==='draft'?'Review wording and media':r.status==='manual'?'Publish manually and record completion':'Choose publishing account and time',date:r.status==='draft'?offsetDate(r.suggested,-2):r.status==='ready'?offsetDate(r.suggested,-1):r.suggested};
}
// A due Buffer receipt needs checking, not resubmission. Use the same rule
// in the dashboard, weekly review and mobile agenda.
function publishingReceiptNeedsCheck(r,day=today()){
 return !!(r.receipt&&(['error','uncertain','reminder','approval'].includes(r.status)||(['scheduled','sending'].includes(r.status)&&(!localDay(r.due)||localDay(r.due)<=day))));
}
// A malformed successful response is not evidence of an empty publishing history.
function calendarSnapshot(value){
 if(!value||!Array.isArray(value.items)||typeof value.limited!=='boolean')return null;
 const seen=new Set();
 for(const record of value.items){
  if(!record||typeof record.key!=='string'||!record.key||seen.has(record.key)||typeof record.campaign!=='string'||!record.campaign||typeof record.draft!=='string'||!record.draft||!record.receipt||typeof record.receipt!=='object'||Array.isArray(record.receipt)||typeof record.receipt.state!=='string'||!record.receipt.state)return null;
  seen.add(record.key);
 }
 return {items:value.items,limited:value.limited};
}
// Only confirmed, due Buffer references; recently checked receipts remain available for individual review.
function dueBufferChecks(rows,day=today(),now=Date.now(),max=5){
 const seen=new Set(),items=[];
 for(const r of rows){
  if(!r.key||!r.receipt?.id||!publishingReceiptNeedsCheck(r,day)||seen.has(r.key))continue;
  const checked=Date.parse(r.receipt.checkedAt||'');
  if(Number.isFinite(checked)&&now-checked<10*60000)continue;
  seen.add(r.key);items.push(r);
  if(items.length>=Math.max(1,Math.min(5,max)))break;
 }
 return items;
}
function nextPublishingAction(rows,day=today(),now=Date.now()){
 return rows.find(r=>publishingReceiptNeedsCheck(r,day))||rows.find(r=>r.status==='manualCheck')||rows.find(r=>r.status==='manualPlanned'&&Date.parse(r.due)<=now)||rows.find(r=>['ready','manual','draft'].includes(r.status))||null;
}
// Shared definitions for dashboard counts, work lists and mobile agendas.
function publishingWorkRows(rows,filter='all',day=today(),now=Date.now()){
 const check=r=>publishingReceiptNeedsCheck(r,day)||['error','uncertain','reminder','approval','manualCheck'].includes(r.status)||r.status==='manualPlanned'&&Date.parse(r.due)<=now;
 const ready=r=>['ready','manual'].includes(r.status),review=r=>r.status==='draft';
 const tests={all:()=>true,check,attention:r=>check(r)||review(r),priority:r=>check(r)||ready(r)||review(r),ready,review,scheduled:r=>['scheduled','sending'].includes(r.status),planned:r=>['scheduled','sending','manualPlanned'].includes(r.status),manual:r=>['manualPlanned','manualCheck'].includes(r.status),published:r=>['published','marked','manualDone'].includes(r.status)};
 return rows.filter(Object.prototype.hasOwnProperty.call(tests,filter)?tests[filter]:tests.all);
}
function publishingAgenda(rows,filter='all',day=today(),now=Date.now()){
 const groups=new Map();
 for(const r of publishingWorkRows(rows,filter,day,now)){const groupDay=localDay(r.due)||offsetDate(r.manualPublishedOn||'',0)||offsetDate(r.suggested||'',0)||'';if(!groups.has(groupDay))groups.set(groupDay,[]);groups.get(groupDay).push(r);}
 return [...groups].sort(([a],[b])=>(a||'9999').localeCompare(b||'9999')).map(([day,items])=>({day,items:items.slice().sort((a,b)=>String(a.due||'').localeCompare(String(b.due||'')))}));
}
const publishingPreferenceOptions=['Ask me each time','Use my phone','Remind me later','Schedule through Buffer'];
const publishingPlatformKeys={ 'Instagram post':'instagram','Facebook post':'facebook','TikTok video':'tiktok','Short video idea':'tiktok','Instagram / Facebook Story':'story','General promotion':'general' };
function publishingPreference(kind,prefs){const v=prefs?.[publishingPlatformKeys[kind]];return publishingPreferenceOptions.includes(v)&&!(v==='Schedule through Buffer'&&publishingPlatformKeys[kind]==='general')?v:publishingPreferenceOptions[0];}
function manualReminder(d){const v=d?.manualReminderAt;return typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&!d.manualPublishedOn?v:'';}
function reminderTime(value,now=Date.now()){const v=new Date(value);return typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)&&Number.isFinite(+v)&&+v>now?v.toISOString():'';}
function reminderICS(due,uid,studioUrl,now=new Date()){
 const stamp=v=>new Date(v).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const esc=v=>String(v).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 if(!Number.isFinite(Date.parse(due)))return '';
 // Generic event only: no caption, campaign name, private media, or credentials.
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DTR Studio//Manual publishing//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+esc(uid),'DTSTAMP:'+stamp(now),'DTSTART:'+stamp(due),'DTEND:'+stamp(Date.parse(due)+15*60000),'SUMMARY:DTR Studio - publish a post','DESCRIPTION:'+esc('Open your private Studio publishing calendar. Check the correct social account and publish manually. No automatic posting.'),'URL:'+esc(studioUrl),'BEGIN:VALARM','TRIGGER:-PT0M','ACTION:DISPLAY','DESCRIPTION:Review and publish your Studio post','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
function publishingMethods(d,records,campaign,loaded=true,limited=false){
 if(!d||(!postReady(d)&&!d.manualHandoffAt)||!loaded||limited)return {phone:false,server:false,reason:'Check saved publishing records and approve the post first.'};
 if(d.manualPublishedOn)return {phone:false,server:false,reason:'You have already recorded manual publication. Reuse the post as a new version if needed.'};
 if((records||[]).some(r=>r.campaign===campaign&&r.draft===d.id))return {phone:false,server:false,reason:'A Buffer publishing record already exists. Check it before creating another post.'};
 const supported=!!promotionProfile(d.kind),server=['Instagram post','Facebook post','TikTok video','Short video idea','Instagram / Facebook Story'].includes(d.kind);
 if(d.manualHandoffAt)return {phone:false,server:false,record:supported,clear:supported,reason:'Check the earlier phone handover before publishing again.'};
 return {phone:supported,record:supported,server:server&&!manualReminder(d),reason:manualReminder(d)?'Cancel the manual reminder before scheduling through Buffer.':''};
}
function publishingRows(campaigns,records){
 const rows=[],seen=new Set(),byId=new Map(campaigns.map(c=>[c.id,c]));
 for(const rec of records){const c=byId.get(rec.campaign),d=c?.drafts?.find(d=>d.id===rec.draft);seen.add(rec.campaign+'|'+rec.draft);rows.push({...rec,campaignName:c?.name||'Previous campaign',kind:d?.kind||rec.kind||'Social post',status:publicationStatus(rec.receipt),due:rec.receipt?.dueAt||'',suggested:offsetDate(d?.packageDate||'',0),exists:!!d});}
 for(const c of campaigns)for(const d of c.drafts||[]){if(!['Facebook post','Instagram post','TikTok video','Short video idea','Instagram / Facebook Story'].includes(d.kind)||seen.has(c.id+'|'+d.id))continue;const video=['TikTok video','Short video idea'].includes(d.kind),ready=postReady(d);rows.push({campaign:c.id,draft:d.id,campaignName:c.name,kind:d.kind,status:d.manualPublishedOn?'manualDone':d.manualHandoffAt?'manualCheck':ready?(manualReminder(d)?'manualPlanned':'ready'):'draft',due:d.manualHandoffAt&&!d.manualPublishedOn?d.manualHandoffAt:ready?manualReminder(d):'',suggested:offsetDate(d.packageDate||'',0),manualPublishedOn:offsetDate(d.manualPublishedOn||'',0),exists:true});}
 const priorities={error:0,uncertain:1,reminder:2,approval:3,ready:4,manual:4,manualPlanned:5,manualCheck:1,draft:5,sending:6,scheduled:7,published:8,marked:9,manualDone:9};return rows.sort((a,b)=>priorities[a.status]-priorities[b.status]||String(a.due||a.suggested||'9999').localeCompare(String(b.due||b.suggested||'9999')));
}

// Changing a plan must never alter an existing receipt, manual handover or reminder.
function canChangeSuggestedDay(c,d,records=[],loaded=false){return !!(loaded&&c&&d&&promotionProfile(d.kind)&&!d.manualPublishedOn&&!d.manualHandoffAt&&!d.manualReminderAt&&!records.some(r=>r.campaign===c.id&&r.draft===d.id));}
// Advisory planning only: date-only suggestions never become bookings.
function dexUsualTime(records,channelId,now=Date.now()){
 if(!channelId||!Array.isArray(records))return null;
 const groups=new Map();
 for(const r of records){
  const receipt=r?.receipt;
  if(r?.channelId!==channelId||receipt?.status!=='sent'||receipt.delivery!=='automatic'||typeof receipt.sentAt!=='string')continue;
  const sent=new Date(receipt.sentAt);
  if(!Number.isFinite(+sent)||+sent>now||now-sent>90*86400000)continue;
  const time=String(sent.getHours()).padStart(2,'0')+(sent.getMinutes()<30?':00':':30');
  if(!groups.has(time))groups.set(time,new Set());
  groups.get(time).add(sent.toDateString());
 }
 const ranked=[...groups].sort((a,b)=>b[1].size-a[1].size);
 if(!ranked.length||ranked[0][1].size<3||ranked[0][1].size===ranked[1]?.[1].size)return null;
 return {time:ranked[0][0],days:ranked[0][1].size};
}
function schedulingInsights(campaigns,records=[],day=today(),loaded=false,{campaignId=null,draftId=null}={}){
 if(!loaded||!offsetDate(day,0))return {known:false,days:[],issues:[],covered:0,planned:0};
 const end=offsetDate(day,6),rows=publishingRows(campaigns,records),byId=new Map(campaigns.map(c=>[c.id,c]));
 const days=Array.from({length:7},(_,i)=>({date:offsetDate(day,i),booked:0,planned:0,reminders:0,review:0}));
 const lookup=new Map(days.map(d=>[d.date,d])),occupied=new Map(),seen=new Set(),issues=[];
 const actionable=r=>!r.receipt&&['draft','ready','manual'].includes(r.status)&&canChangeSuggestedDay(byId.get(r.campaign),byId.get(r.campaign)?.drafts?.find(d=>d.id===r.draft),records,loaded);
 const booked=r=>['scheduled','sending'].includes(r.status)&&!!localDay(r.due);
 const dayFor=r=>booked(r)||r.status==='manualPlanned'?localDay(r.due):actionable(r)?r.suggested:'';
 const keyFor=r=>publishingPlatformKeys[r.kind]||r.kind;
 for(const r of rows){
  const date=dayFor(r),d=lookup.get(date),key=keyFor(r);
  if(date&&(booked(r)||actionable(r)||r.status==='manualPlanned'))occupied.set(date+'|'+key,(occupied.get(date+'|'+key)||0)+1);
  if(d){if(booked(r))d.booked++;else if(r.status==='manualPlanned')d.reminders++;else if(actionable(r))d.planned++;}
  if(d&&r.status==='draft')d.review++;
 }
 const suggest=(r,c,day0)=>{
  const draft=c?.drafts?.find(d=>d.id===r.draft);if(!draft)return '';
  const phase=draft.post?.postPhase||promotionOptions(c,draft,r.kind).postPhase;
  const release=offsetDate(c.date,0);if(!release)return '';
  const key=keyFor(r);
  for(let i=0;i<14;i++){
   const date=offsetDate(day0,i);if(phase===instagramPhases[0]&&date>=release)break;
   if(phase===instagramPhases[1]&&date<release)continue;
   if(phase===instagramPhases[2]&&date<=release)continue;
   if(date===r.suggested)continue;
   if(!occupied.get(date+'|'+key))return date;
  }return '';
 };
 for(const r of rows){
  if(!actionable(r))continue;
  const c=byId.get(r.campaign),key=r.campaign+'|'+r.draft;if(!c||seen.has(key))continue;
  const date=r.suggested,overdue=!!date&&date<day,collision=!!date&&date>=day&&date<=end&&(occupied.get(date+'|'+keyFor(r))||0)>1;
  if(!overdue&&!collision&&!date){/* Undated drafts are included only for near-term campaigns. */if(!offsetDate(c.date,0)||c.date<offsetDate(day,-14)||c.date>offsetDate(day,14))continue;}
  else if(!overdue&&!collision)continue;
  const alternative=suggest(r,c,overdue||!date?day:offsetDate(date,1));
  seen.add(key);issues.push({kind:overdue?'overdue':collision?'crowded':'undated',campaignId:c.id,draftId:r.draft,campaignName:c.name,platform:r.kind,date:date||'',alternative});
 }
 const launch=campaigns.filter(c=>offsetDate(c.date,0)&&c.date>=day&&c.date<=end&&!rows.some(r=>r.campaign===c.id&&(actionable(r)||booked(r)||r.status==='manualPlanned')&&dayFor(r)===c.date));
 for(const c of launch)issues.push({kind:'launch',campaignId:c.id,campaignName:c.name,date:c.date,alternative:''});
 const rank={overdue:0,launch:1,crowded:2,undated:3};issues.sort((a,b)=>rank[a.kind]-rank[b.kind]||String(a.date).localeCompare(String(b.date)));
 return {known:true,days,issues:issues.filter(r=>campaignId===null||r.campaignId===campaignId&&r.draftId===draftId).slice(0,8),covered:days.filter(d=>d.booked||d.reminders).length,planned:days.filter(d=>d.booked||d.reminders||d.planned).length};
}
function suggestedDayChange(campaigns,records,cid,did,expected,proposed,day=today(),loaded=false){
 const c=campaigns.find(z=>z.id===cid),d=c?.drafts?.find(z=>z.id===did);
 if(!canChangeSuggestedDay(c,d,records,loaded)||!offsetDate(proposed,0)||String(d.packageDate||'')!==expected)return false;
 return schedulingInsights(campaigns,records,day,loaded,{campaignId:cid,draftId:did}).issues.some(r=>r.alternative===proposed);
}
function promotionalPackage(c,day=today()){
 if(!offsetDate(day,0)||!offsetDate(c.date,0))return [];
 const before=instagramPhases[0],launch=instagramPhases[1],after=instagramPhases[2],past=c.date<day;
 const music=/music|release|radio|drum|jungle|dnb|bass|dj|producer/i.test([c.type,c.genre].join(' '));
 const goal=String(c.goal||'');
 const traffic=/click|sales|orders|traffic|conversion|sign.?up|website/i.test(goal);
 const rows=[];
 const add=(kind,phase,date,why)=>{const existing=(c.drafts||[]).find(d=>d.kind===kind&&(d.post?.postPhase||promotionOptions(c,d,kind).postPhase)===phase);rows.push({kind,phase,date,why,existingId:existing?.id||''});};
 if(isBusinessCampaign(c)){
  const mainDate=past?day:c.date,phase=past?after:launch;
  const selected=[...new Set((c.drafts||[]).filter(d=>!d.contactId&&['Facebook post','Instagram post'].includes(d.kind)).map(d=>d.kind))],feeds=selected.length?selected:['Facebook post','Instagram post'];
  if(c.date>day)add(feeds.includes('Instagram post')?'Instagram post':feeds[0],before,[day,offsetDate(c.date,-3)].sort().at(-1),'Introduce the real promotion and check the destination link.');
  for(const kind of feeds)add(kind,phase,mainDate,kind==='Facebook post'?'Explain the verified product, service or event and give customers a useful next action.':'Use a relevant image and clear wording. Stories and videos are optional.');
  return rows;
 }
 if(c.date>day)add('Instagram post',before,[day,offsetDate(c.date,-7)].sort().at(-1),'Introduce the campaign with artwork and a verified destination.');
 const mainDate=past?day:c.date,mainPhase=past?after:launch;
 if(traffic)add('Facebook post',mainPhase,mainDate,'Lead with a clear destination link and invite interested people to visit.');
 add('Instagram post',mainPhase,mainDate,'Show the main campaign artwork and a clear next action.');
 if(!traffic)add('Facebook post',mainPhase,mainDate,'Give your audience more context and a direct link.');
 add('Instagram / Facebook Story',mainPhase,mainDate,'Use a short visual reminder and a link sticker if supported.');
 add(music?'TikTok video':'Short video idea',after,past?offsetDate(day,2):offsetDate(c.date,3),'Make a short preview using your own cleared media, then review the finished video.');
 return rows;
}
function packageDraft(c,brand,row){const post=promotionOptions(c,{post:{postPhase:row.phase,postTone:c.identity?.tone,postTheme:c.identity?.theme}},row.kind);return {id:id(),kind:row.kind,text:promotionText(c,brand,row.kind,post),approved:false,post,packageDate:row.date};}
function reusableStyles(c,campaigns,kind){
 if(!promotionProfile(kind))return [];
 const topic=String(c.genre||'').toLowerCase().split(';').map(s=>s.trim()).filter(Boolean);
 return (campaigns||[]).filter(p=>p.id!==c.id&&p.type===c.type&&offsetDate(p.date,0)&&p.date<c.date).flatMap(p=>(p.drafts||[]).filter(d=>d.kind===kind&&d.approved===true&&d.post&&!d.contactId).map(d=>{
 const o=promotionOptions(p,d,kind),similar=String(p.genre||'').toLowerCase().split(';').some(t=>topic.includes(t.trim()));
 return {campaignId:p.id,draftId:d.id,campaignName:p.name,date:p.date,similar,style:{postTone:o.postTone,postTheme:o.postTheme,postFormat:o.postFormat}};
 })).sort((a,b)=>Number(b.similar)-Number(a.similar)||b.date.localeCompare(a.date)).slice(0,3);
}
function applyPromotionStyle(c,brand,kind,current,style){
 const o=promotionOptions(c,{post:{postPhase:current?.postPhase,postLink:current?.postLink??c.link,postTone:style?.postTone,postTheme:style?.postTheme,postFormat:style?.postFormat}},kind);
 return {post:o,text:promotionText(c,brand,kind,o),approved:false};
}
function reuseTargets(c,source,brand){
 if(!source?.approved||!['Instagram post','Facebook post','General promotion'].includes(source.kind)||!source.post||source.contactId)return [];
 const phase=promotionOptions(c,source,source.kind).postPhase,channels=['Instagram post','Facebook post','Instagram / Facebook Story','TikTok video'],drafts=c.drafts||[];
 const eligible=d=>!d.batchId&&!d.approved&&!d.contactId&&!d.imageId&&!d.audioId&&!d.videoId&&!d.sceneId&&!d.manualPublishedOn&&!d.reusedFrom&&d.text===promotionText(c,brand,d.kind,promotionOptions(c,d,d.kind));
 const list=[];
 for(const kind of channels){
  if(kind===source.kind)continue;
  const same=drafts.filter(d=>d.kind===kind&&promotionOptions(c,d,kind).postPhase===phase);
  if(!same.length)list.push({key:'new:'+kind,kind,phase,date:source.packageDate||'',existingId:'',same:true,optional:true});
  for(const d of drafts.filter(d=>d.kind===kind&&eligible(d)))list.push({key:d.id,kind,phase:promotionOptions(c,d,kind).postPhase,date:d.packageDate||'',existingId:d.id,same:promotionOptions(c,d,kind).postPhase===phase,optional:false});
 }
 return list.sort((a,b)=>Number(b.same)-Number(a.same)||String(a.date||'9999').localeCompare(String(b.date||'9999')));
}
// A copied destination is not the original platform's impression or click.
 // Strip only exact Studio order tags; leave other website parameters intact.
function stripStudioShopTags(text){
 return String(text||'').replace(/https?:\/\/[^\s<>"']+/gi,token=>{
  const trimmed=token.replace(/[.,;!?\])}]+$/g,'');
  const plain=shopTaggedBase(token)||shopTaggedBase(trimmed);
  if(!plain)return token;
  const hit=shopTaggedBase(token)?token:trimmed;
  return plain+token.slice(hit.length);
 });
}
function reusePostOptions(c,source,kind){
 const from=promotionOptions(c,source,source.kind);
 if(kind===source.kind)return from;
 return {...from,postLink:shopTaggedBase(from.postLink)||from.postLink,postDetail:stripStudioShopTags(from.postDetail)};
}
function reusedShopTracking(source,kind){
 return kind!==source.kind&&!!(shopTaggedBase(source?.post?.postLink)||stripStudioShopTags(publicCaption(source))!==String(publicCaption(source)||'')||stripStudioShopTags(source?.post?.postDetail)!==String(source?.post?.postDetail||''));
}
// Keep the source's factual message, but remove platform-specific calls to action.
function crossCaption(c,source,kind,post,override){
 const original=String(override??publicCaption(source)??'').trim(),old=promotionCTA(source.kind,promotionOptions(c,source,source.kind),c),link=post.postLink||'',story=kind==='Instagram / Facebook Story',video=kind==='TikTok video'||kind==='Short video idea',facebook=kind==='Facebook post';
 let body=original.replace(/\*\*([^*\n]+)\*\*/g,'$1').replace(/__([^_\n]+)__/g,'$1');
 if(old)body=body.split(old).join('');
 if(source.kind!==kind)body=stripStudioShopTags(body);
 body=body.split(/\n/).filter(line=>!(/^\s*(?:what are you listening to at the moment\?|find out more via the link in our bio\.?|visit our profile for more information\.?|follow (?:us )?for (?:more )?updates\.?|find out more\.?|direct viewers to your profile or supported link field\.?)\s*$/i.test(line))).join('\n');
 if(!facebook&&link){body=body.split(link).join('');body=body.replace(/^\s*(?:find out more|listen here|listen now|shop now|learn more|website|link)\s*:\s*$/gim,'');}
 const tags=[...new Set(body.match(/#[\p{L}\p{N}_]+/gu)||[])];
 if(!facebook)body=body.replace(/#[\p{L}\p{N}_]+/gu,'').replace(/[ \t]+$/gm,'');
 body=body.replace(/\n{3,}/g,'\n\n').trim();
 if(!body)body=String(c.name||'Discover more');
 const sector=businessCampaignCTA(c,kind,post),cta=sector?(facebook&&link&&body.includes(link)?'':sector):facebook?(link&&!body.includes(link)?'Find out more: '+link:''):story?(link?'Find out more.':'Follow for updates.'):link?'Visit our profile for more information.':'Follow us for more updates.';
 const suggested=/drum\s*(?:&|and)\s*bass|\bdnb\b|jungle/i.test(String(c.genre||''))?['#DrumAndBass','#DnB']:/music|release|radio/i.test(String(c.type||''))?['#IndependentMusic']:[];
 const chosen=story||facebook?[]:[...new Set([...tags,...suggested])].slice(0,video?4:5);
 const budget=story?180:video?350:facebook?2100:1800,suffix=[cta,chosen.join(' ')].filter(Boolean).join('\n\n'),space=Math.max(40,budget-(suffix?suffix.length+2:0));
 if(body.length>space){const head=body.slice(0,space-1),boundary=head.lastIndexOf(' ');body=(boundary>space*.65?head.slice(0,boundary):head).trimEnd()+'…';}
 return [body,suffix].filter(Boolean).join('\n\n');
}
function crossCompatibility(kind,post,text){
 const p=promotionProfile(kind),video=kind==='TikTok video'||kind==='Short video idea',story=kind==='Instagram / Facebook Story',caption=String(text||'').trim(),notes=[];
 const target={'Facebook post':'facebook','Instagram post':'instagram','TikTok video':'tiktok'}[kind],
  mismatched=[post?.postLink,...(caption.match(/https?:\/\/[^\s<>"']+/gi)||[])].some(token=>{
   const raw=String(token||''),trimmed=raw.replace(/[.,;!?\])}]+$/g,'');
   const tagged=shopTaggedBase(raw)?raw:shopTaggedBase(trimmed)?trimmed:'';
   return tagged&&(!target||new URL(tagged).searchParams.get('utm_source')!==target);
  });
 const issue=!p?'Unsupported platform.':mismatched?'Remove the other platform’s shop tracking link before saving.':!caption?'Enter public wording.':caption.length>2200?'Studio allows up to 2,200 caption characters.':captionIssue(caption,post?.postPhase)||(!p.formats.includes(post?.postFormat)?'Choose a supported artwork format.':'');
 if(video||story)notes.push('9:16 vertical artwork; keep text clear of app controls.');
 if(post?.postImageFit==='Preserve artwork')notes.push('Full source image retained inside the new frame.');
 if(video)notes.push('A finished, approved video is required; 15–30 seconds is Studio’s suggested length.');
 if(kind==='Instagram post'||video)notes.push('Check the profile link in the social app; caption links may not be clickable.');
 if(story)notes.push('Add the link sticker in the social app if supported.');
 if(caption.length>(story?180:video?350:1800))notes.push('Consider shortening the wording for this platform.');
 return {issue,notes};
}
function videoCompatibility(kind,media={}){
 const notes=[];
 if(kind==='TikTok video'&&media.width>0&&media.height>0&&Math.abs(media.width/media.height-9/16)>.06)notes.push('This video is not 9:16. A vertical replacement is recommended; check its appearance in TikTok.');
 if(Number.isFinite(media.duration)&&media.duration>30)notes.push('Consider a shorter 15–30 second promotional excerpt.');
 if(media.type&&media.type!=='video/mp4')notes.push('MP4 is the preferred interchange format; check whether your publishing route accepts this file.');
 return notes;
}
function relatedReuseTrack(c,source){
 const rows=(c?.drafts||[]).filter(d=>/^[a-f0-9]{64}$/.test(String(d.audioId||''))),ids=[...new Set(rows.map(d=>d.audioId))];
 const d=/^[a-f0-9]{64}$/.test(String(source?.audioId||''))?source:ids.length===1?rows.find(r=>r.audioId===ids[0]):null;
 return d?{audioId:d.audioId,audioName:String(d.audioName||c.name+' — music').slice(0,120)}:{};
}
function adaptedDraft(c,brand,source,target){
 const from=reusePostOptions(c,source,target.kind),dest=promotionOptions(c,{post:{...from,postImageFit:'Preserve artwork',postPhase:target.phase,postDetail:target.same?from.postDetail:''}},target.kind);
 const video=['TikTok video','Short video idea'].includes(target.kind),story=target.kind==='Instagram / Facebook Story';
 const suggested=promotionText(c,brand,target.kind,dest),text=target.same&&!video?crossCaption(c,source,target.kind,dest):suggested;
 const caption=video?(target.same?crossCaption(c,source,target.kind,dest):crossCaption(c,{kind:'General promotion',text:promotionText(c,brand,'General promotion',dest),post:dest},target.kind,dest)):'';
 return {kind:target.kind,text,post:dest,approved:false,imageId:source.imageId||'',reusedFrom:source.id,packageDate:target.date||'',...(video?{videoCaption:caption,videoApproved:false,resumeStep:'video',...relatedReuseTrack(c,source)}:{})};
}
// Quick cross-platform copies deliberately do not inherit approval, dates,
 // batch membership, media handovers or publishing receipts.
function crossPlatformTargets(source){
 if(!source||!postReady(source)||source.contactId||!['Facebook post','Instagram post','Instagram / Facebook Story','General promotion'].includes(source.kind))return [];
 return ['Instagram post','Facebook post','Instagram / Facebook Story','TikTok video'].filter(k=>k!==source.kind);
}
function crossPlatformDraft(c,brand,source,kind){
 if(!crossPlatformTargets(source).includes(kind))return null;
 const from=reusePostOptions(c,source,kind),post=promotionOptions(c,{post:{...from,postImageFit:'Preserve artwork'}},kind);
 const isVideo=kind==='TikTok video',text=crossCaption(c,source,kind,post);
 const out={kind,post,text,approved:false,imageId:source.imageId||'',reusedFrom:source.id,packageDate:'',resumeStep:'',...(reusedShopTracking(source,kind)?{shopTrackingReset:true}:{})};
 if(isVideo){out.videoCaption=text;out.text=promotionText(c,brand,kind,post);out.videoApproved=false;out.resumeStep='video';Object.assign(out,relatedReuseTrack(c,source));}
 return out;
}
// Reuse must not duplicate an active or unresolved publishing attempt.
function reusePublishingBlock(c,source,kinds,records=[],loaded=false,limited=false){
 if(!loaded||limited||!Array.isArray(records))return 'Check complete saved publishing records before creating another copy.';
 if(!c||!source||!Array.isArray(kinds)||!kinds.length)return 'Choose a saved post and destination first.';
 const relevant=records.filter(r=>r.campaign===c.id),sourceRows=relevant.filter(r=>r.draft===source.id);
 if(source.manualHandoffAt||sourceRows.some(r=>['uncertain','sending'].includes(publicationStatus(r.receipt))))return 'Resolve the earlier publishing attempt before reusing this post.';
 const previous=(c.drafts||[]).filter(d=>d.reusedFrom===source.id&&kinds.includes(d.kind)),ids=new Set(previous.map(d=>d.id));
 if(previous.some(d=>d.manualHandoffAt||manualReminder(d))||relevant.some(r=>ids.has(r.draft)&&['uncertain','sending','scheduled','reminder','approval','error'].includes(publicationStatus(r.receipt))))return 'Check the earlier publishing attempt for the selected platform before making another copy.';
 return '';
}
// Validate all selected versions before mutating the workspace.
function crossPlatformBatch(c,brand,source,selection){
 if(!Array.isArray(selection)||!selection.length||selection.length>3)return null;
 const allowed=crossPlatformTargets(source),seen=new Set(),drafts=[];
 for(const choice of selection){
  if(!choice||!allowed.includes(choice.kind)||seen.has(choice.kind))return null;
  seen.add(choice.kind);
  const d=crossPlatformDraft(c,brand,source,choice.kind),text=typeof choice.text==='string'?choice.text.trim():'';
  if(!d||crossCompatibility(d.kind,d.post,text).issue)return null;
  if(choice.kind==='TikTok video')d.videoCaption=text;else{d.text=text;d.approved=true;}
  drafts.push(d);
 }
 const batchId=id();
 return drafts.map(d=>({...d,id:id(),batchId,batchLabel:'Cross-platform promotion',batchMaster:false,batchWaiting:false,crossBatch:true}));
}
function dexWeeklyRank({x,drafts}){
 return drafts.some(d=>['Facebook post','Instagram post'].includes(d.kind))?(x.nativeProductId?1:0):drafts.some(d=>d.kind==='Instagram / Facebook Story')?2:3;
}
function dexWeeklyHandoff(batches){
 return batches.filter(row=>row?.x&&row.drafts?.length).sort((a,b)=>dexWeeklyRank(a)-dexWeeklyRank(b)||String(a.x.date||'9999').localeCompare(String(b.x.date||'9999')));
}
function dexWeeklySavedGroups(campaigns,week){
 const start=offsetDate(week,-7),end=offsetDate(week,13);
 if(!start||!end)return [];
 const labels=['Dex weekly drafts','Dex shop suggestion','Dex weekly TikTok'];
 return (campaigns||[]).flatMap(x=>batchGroups(x).flatMap(g=>{
  if(!labels.includes(g.label))return [];
  const day=g.items.find(d=>d.packageDate>=start&&d.packageDate<=end)?.packageDate;
  return day?[{x,g,day}]:[];
 })).sort((a,b)=>b.day.localeCompare(a.day)||Number(a.g.label==='Dex weekly TikTok')-Number(b.g.label==='Dex weekly TikTok'));
}
function dexWeeklyNextAction(groups,week,calendar,{recovery=false}={}){
 const snapshot=calendarSnapshot(calendar);
 if(!snapshot||snapshot.limited)return null;
 const recordsByCampaign=new Map();
 for(const record of snapshot.items){
  if(!recordsByCampaign.has(record.campaign))recordsByCampaign.set(record.campaign,[]);
  recordsByCampaign.get(record.campaign).push(record);
 }
 const work=(groups||[]).flatMap(row=>{
  const journey=batchJourney(row.x,row.g,recordsByCampaign.get(row.x.id)||[],true);
  if(recovery)return journey.action==='check-post'?[{...row,action:'check',check:journey.check,drafts:row.g.items}]:[];
  if(journey.action==='review')return [{...row,action:'review',review:journey.next.d,drafts:journey.pending.map(i=>i.d)}];
  if(journey.action==='publish'&&journey.ready.length){
   const drafts=journey.ready.map(i=>i.d);
   return [{...row,action:'publish',drafts}];
  }
  return [];
 });
 const end=offsetDate(week,6),current=work.filter(row=>row.day>=week&&row.day<=end),prior=work.filter(row=>row.day<week);
 return dexWeeklyHandoff(current.length?current:prior.length?prior:work).sort((a,b)=>dexWeeklyRank(a)-dexWeeklyRank(b)||Number(a.action==='publish')-Number(b.action==='publish'))[0]||null;
}
// Select only feed drafts with time left this week. An incomplete
// calendar is not evidence that a post is safe to approve in bulk.
function dexWeekFeedRows(groups,week,calendar,day=today(),approved=false){
 const snapshot=calendarSnapshot(calendar),start=offsetDate(week,0),end=offsetDate(week,6);
 if(!snapshot||snapshot.limited||!start||!offsetDate(day,0))return [];
 const ordered=dexWeeklyHandoff((groups||[]).filter(({x,g})=>!x.nativeProductId&&g.label==='Dex weekly drafts').map(({x,g})=>({x,drafts:g.items})));
 return ordered.flatMap(({x,drafts})=>drafts.filter(d=>{
  const suggested=offsetDate(d.packageDate,0);
  return ['Facebook post','Instagram post'].includes(d.kind)&&(approved?postReady(d):!d.approved)&&d.text?.trim()&&!draftCaptionIssue(d)&&
   suggested&&suggested>=start&&suggested>=day&&suggested<=end&&canChangeSuggestedDay(x,d,snapshot.items,true);
 }).map(d=>({x,d})));
}
// Summarise only Dex posts with a suggested day in the displayed week.
// A receipt is saved evidence, not a fresh check of the live social platform.
function dexWeeklyProgress(groups,week,calendar,now=Date.now()){
 const start=offsetDate(week,0),end=offsetDate(week,6),snapshot=calendarSnapshot(calendar);
 if(!start||!snapshot||snapshot.limited)return null;
 const byCampaign=new Map(),count={total:0,published:0,recorded:0,booked:0,remaining:0};
 for(const {campaign,draft,receipt} of snapshot.items){
  if(!byCampaign.has(campaign))byCampaign.set(campaign,new Map());
  const posts=byCampaign.get(campaign);
  if(!posts.has(draft))posts.set(draft,[]);
  posts.get(draft).push(receipt);
 }
 const status=r=>{
  if(!r.id||r.contentVerified===false)return 'remaining';
  const state=publicationStatus(r);
  if(state==='published')return 'published';
  if(state==='marked')return 'recorded';
  if(state==='scheduled'&&r.delivery==='automatic'&&Date.parse(r.dueAt)>now)return 'booked';
  return 'remaining';
 };
 for(const {x,g} of groups)for(const d of g.items){
  const day=offsetDate(d.packageDate,0);
  if(!day||day<start||day>end)continue;
  const statuses=(byCampaign.get(x.id)?.get(d.id)||[]).map(status);
  const kind=statuses.includes('remaining')?'remaining':statuses.includes('published')?'published':
   statuses.includes('recorded')?'recorded':statuses.includes('booked')?'booked':
   offsetDate(d.manualPublishedOn,0)?'recorded':'remaining';
  count[kind]++;
  count.total++;
 }
 return count.total?count:null;
}
// Different jobs need different next steps. Never pick an ambiguous receipt,
// a future local reminder, or a phone draft with conflicting Buffer evidence.
function dexWeeklyFollowups(groups,calendar,now=Date.now()){
 const snapshot=calendarSnapshot(calendar);
 if(!snapshot||snapshot.limited)return [];
 const records=new Map();
 for(const r of snapshot.items){
  const key=JSON.stringify([r.campaign,r.draft]);
  const matches=records.get(key)||[];
  matches.push(r);records.set(key,matches);
 }
 const rows=[];
 for(const {x,g} of groups||[])for(const d of g.items){
  if(!promotionProfile(d.kind)||d.manualPublishedOn)continue;
  const found=records.get(JSON.stringify([x.id,d.id]))||[],reminder=manualReminder(d);
  let status,when='',key='',id='',channelId='',channel='';
  if(!found.length){
   if(d.manualHandoffAt&&Number.isFinite(Date.parse(d.manualHandoffAt))){status='manualCheck';when=d.manualHandoffAt;}
   else if(!d.manualHandoffAt&&reminder&&Date.parse(reminder)<=now&&postReady(d)){status='manualPlanned';when=reminder;}
  }else if(found.length===1&&!d.manualHandoffAt&&!d.manualReminderAt){
   const r=found[0],receipt=r.receipt,kind=publicationStatus(receipt);
   if(typeof receipt.id==='string'&&receipt.id&&receipt.contentVerified!==false&&['reminder','approval'].includes(kind)){
    status=kind;when=typeof receipt.dueAt==='string'?receipt.dueAt:'';key=r.key;id=receipt.id;
    channelId=r.channelId||receipt.channelId||'';channel=r.channel||receipt.channel||'';
   }
  }
  if(status)rows.push({x,g,d,status,when,key,channel,stamp:JSON.stringify([x.id,g.id,d.id,d.kind,status,when,key,id,channelId,channel])});
 }
 const order={manualCheck:0,reminder:1,approval:2,manualPlanned:3};
 return rows.sort((a,b)=>order[a.status]-order[b.status]||a.when.localeCompare(b.when)||a.stamp.localeCompare(b.stamp));
}
// A weekly shortcut may look up one existing Buffer booking, never another attempt.
function dexWeeklyDueBooking(groups,week,calendar,now=Date.now()){
 const start=offsetDate(week,0),end=offsetDate(week,6),snapshot=calendarSnapshot(calendar);
 if(!start||!snapshot||snapshot.limited)return null;
 const due=(groups||[]).flatMap(({x,g})=>g.items.flatMap(d=>{
  const day=offsetDate(d.packageDate,0);
  if(!day||day<start||day>end||d.manualPublishedOn||d.manualHandoffAt||manualReminder(d))return [];
  const matching=snapshot.items.filter(r=>r.campaign===x.id&&r.draft===d.id);
  if(matching.length!==1)return [];
  const record=matching[0],r=record.receipt,when=Date.parse(r.dueAt);
  if(!r.id||r.contentVerified===false||r.delivery!=='automatic'||!['scheduled','sending'].includes(publicationStatus(r))||!Number.isFinite(when)||when>now)return [];
  return [{x,d,key:record.key,id:r.id,when,channel:record.channelId||r.channelId||''}];
 }));
 return due.sort((a,b)=>a.when-b.when||a.key.localeCompare(b.key))[0]||null;
}
// Crossing to another campaign is navigation only, and requires a settled source promotion.
function dexWeeklyAfterGroup(campaigns,cid,did,week,calendar,now=Date.now()){
 const snapshot=calendarSnapshot(calendar);
 if(!snapshot||snapshot.limited||!offsetDate(week,0))return null;
 const x=campaigns.find(c=>c.id===cid),source=x?.drafts?.find(d=>d.id===did);
 const g=source?.batchId&&batchGroups(x).find(g=>g.id===source.batchId);
 if(!g||!['Dex weekly drafts','Dex shop suggestion','Dex weekly TikTok'].includes(g.label))return null;
 const rows=snapshot.items.filter(r=>r.campaign===cid),journey=batchJourney(x,g,rows,true,false,now);
 if(journey.action!=='done'||!journey.items.every(({r})=>r?.status==='manualDone'||!!r?.receipt?.id&&r.receipt.contentVerified!==false&&(
  ['published','marked'].includes(r.status)||r.status==='scheduled'&&r.receipt.delivery==='automatic'
 )))return null;
 // Do not jump away while any destination record for this group is unresolved.
 if(rows.some(r=>g.items.some(d=>d.id===r.draft)&&(r.receipt.contentVerified===false||
  !['published','marked','scheduled'].includes(publicationStatus(r.receipt))||
  publicationStatus(r.receipt)==='scheduled'&&r.receipt.delivery!=='automatic')))return null;
 return dexWeeklyNextAction(dexWeeklySavedGroups(campaigns.filter(c=>c.id!==cid),week),week,snapshot);
}
// A missed suggestion is not a booking. Only suggest a nearby replacement for a still-relevant post.
function dexMissedDay(campaigns,records,c,g,day=today(),loaded=false){
 if(!loaded||!offsetDate(day,0)||!c||!['Dex weekly drafts','Dex shop suggestion','Dex weekly TikTok'].includes(g?.label))return null;
 const journey=batchJourney(c,g,records.filter(r=>r.campaign===c.id),true);
 if(journey.action==='check-post')return null;
 const target=[...journey.ready,...journey.pending].map(i=>i.d).find(d=>offsetDate(d.packageDate,0)&&d.packageDate<day&&canChangeSuggestedDay(c,d,records,true));
 if(!target)return null;
 const pastEvent=['Event','Radio show','Podcast'].includes(c.type)&&!!offsetDate(c.date,0)&&c.date<day;
 const issue=pastEvent?null:schedulingInsights(campaigns,records,day,true,{campaignId:c.id,draftId:target.id}).issues[0];
 const alternative=issue?.alternative&&issue.alternative<=offsetDate(day,6)?issue.alternative:'';
 return {draft:target,alternative,pastEvent};
}
function dexReusableVideo(c,target){
 if(target?.kind!=='TikTok video'||target.batchLabel!=='Dex weekly TikTok'||target.videoId||target.audioId||target.sceneId||target.footageClips?.length)return null;
 const drafts=Array.isArray(c?.drafts)?c.drafts:[];
 return drafts.slice().reverse().find(d=>d&&d.id!==target.id&&!d.contactId&&['Short video idea','TikTok video'].includes(d.kind)&&/^[a-f0-9]{64}$/.test(d.videoId||'')&&postReady(d))||null;
}
function videoNeedsRender(d){return !!d?.musicSettings?.footageDirty;}
function postReady(d){return !!(d.approved&&!draftCaptionIssue(d)&&(!['TikTok video','Short video idea'].includes(d.kind)||d.videoId&&d.videoApproved&&!videoNeedsRender(d)&&String(d.videoCaption||'').trim()));}
// Contextual advice describes observed editor state, not an automatic approval.
function businessVideoDirection(c){
 if(!isBusinessCampaign(c))return null;
 return {styles:['Release showcase','Aurora Flow','Release showcase','Release showcase'],intensity:'Subtle',pacing:'Balanced'};
}
function businessFootageTerms(c){
 if(!isBusinessCampaign(c))return null;
 const p=campaignBusinessProfile(c);if(p.customSettings)return [...p.customSettings.offers.map(v=>v+' detail'),'Actual business workspace','Subtle abstract background'];
 const terms={hair:['Salon styling detail','Hair salon interior','Beauty product closeup'],coffee:['Coffee pouring','Cafe interior','Fresh pastry closeup'],property:['Home interior','Property exterior','Garden and neighbourhood'],retail:['Shop window','Product display','Gift packaging'],online:['Product closeup','Packing an order','Lifestyle product display'],restaurant:['Food preparation','Dining table','Restaurant interior'],pub:['Pub interior','Food closeup','Live event venue'],services:['Tools at work','Professional workspace','Service detail'],custom:[String(c.genre||c.type||'Local business').slice(0,80),'Product or service detail','Business workspace']};
 return [...(terms[p.id]||terms.custom),'Soft natural light','Subtle abstract background'];
}
function promotionArtworkCTA(c,phase){
 return phase===instagramPhases[0]?'Coming soon':isBusinessCampaign(c)?'Find out more':phase===instagramPhases[1]?'Out now':'Discover more';
}
function promotionGuidance(v={}){
 const video=['TikTok video','Short video idea'].includes(v.kind),step=v.step||'wording',caption=String(v.caption||''),issue=captionIssue(caption,v.phase),validLink=!v.link||!!instagramLink(v.link);
 const hint=(state,title,detail,target='')=>({state,title,detail,target});
 if(v.busy)return hint('working','Studio is working','Finish the current operation before continuing. Your existing saved work is retained.');
 if(v.imageError)return hint('attention','Restore or replace your artwork','The saved image could not be opened. Return to artwork and select a replacement or the free design before saving.','artwork-step');
 if(v.mediaError)return hint('attention','Reopen your saved media','Studio could not restore all saved video assets. Reopen the saved draft before saving changes; the original references are protected.');
 if(step==='wording'){
  if(!validLink)return hint('attention','Check the destination link',v.business?'Enter a public http or https URL, or leave it blank if the promotion link is not ready.':'Enter a public http or https URL, or leave it blank if the release link is not ready.','link');
  if(issue||caption.length>2200)return hint('attention','Review the public wording',issue||'Shorten the public caption to 2,200 characters or fewer.','caption');
  return hint('ready','Your wording is ready to review',v.link?(v.business?'Read the caption and check the link opens the intended product, booking or website page. Continue to artwork when happy.':'Read the caption and check the link opens the intended release page. Continue to artwork when happy.'):'A link is optional. Check that the caption makes sense without one, then continue to artwork.','next');
 }
 if(step==='artwork'){
  return hint('ready',v.hasImage?'Check your chosen artwork':'The free design is ready',video?'Check your cover, then continue to video.':'Check your artwork, then continue.','next');
 }
 if(step==='video'){
  if(!v.hasVideo||v.staleVideo){
   if(!v.hasAudio)return hint('attention',v.staleVideo?'Replace the previous video':v.business?'Choose how to create your video':'Choose your music or a finished video',v.business?'Create a video from your artwork without music, add an optional track, or choose a finished video.':'Upload an MP3 or WAV to create a video, or choose an existing MP4 or WebM. Footage and AI are optional.',v.business?'silent-video':'music');
   if(!v.rights)return hint('attention','Confirm your media rights',v.silent?'Confirm you have permission to use the artwork and footage. Then create the video automatically.':'Listen to the suggested excerpt and confirm permission to use the music, artwork and footage. Then create the video automatically.','rights');
   return hint('attention',v.staleVideo?'Create the updated video':'Create your video automatically','Keep Studio visible while the video is created.','create-video');
  }
  if(issue||caption.length>2200)return hint('attention','Check the public video caption',issue||'Shorten the caption to 2,200 characters or fewer.','caption');
  if(!v.videoApproved)return hint('attention','Watch and approve the finished video',v.business?'Play the actual video. Check the caption, promotion details and media rights before ticking the video approval.':'Play the actual video with sound. Check the caption, release details and media rights before ticking the video approval.','video-approval');
  return hint('ready','Your video is ready for final review','Continue to the final check. Nothing will be published when you save.','next');
 }
 if(!validLink||issue||caption.length>2200)return hint('attention','Correct the wording or link before approving',!validLink?'Return to wording and correct the destination link.':issue||'Shorten the public caption to 2,200 characters or fewer.','wording-step');
 if(video&&(!v.hasVideo||v.staleVideo||!v.videoApproved))return hint('attention','Review the current video first','Return to the video step and finish the video approval.','video-step');
 if(!v.approved)return hint('attention','Confirm your final review','Check the actual content, link and rights, then tick the approval box.','approval');
 return hint('ready','Ready to approve and save','Save now. Publish separately.','save');
}
function resumePromotionStep(d,kind){const video=['TikTok video','Short video idea'].includes(kind),step=d?.resumeStep;if(step==='artwork')return 1;if(video&&['video','review'].includes(step))return 2;if(!video&&step==='review')return 2;return 0;}
// Recovery advice is based on the failed operation, not inferred success.
function operationRecovery(operation,options={}){
 const offline=options.offline===true,session=options.session===true,conflict=options.conflict===true||options.code===409;
 if(operation==='publish-uncertain')return {title:'Check before sending again',retained:'Your saved draft remains available. The publishing outcome is not confirmed.',next:'Open Buffer and check the account and queue for this post. Do not submit another copy until the earlier attempt is resolved.',action:'check-publishing',retry:false};
 const retained=operation==='save'?'Your latest workspace changes remain in this open tab. The server has not confirmed them.':operation==='media-save'?'The editor remains open. Your previously saved draft has not been replaced; some uploaded files may already exist on the server.':operation==='media-read'?'The original saved media references are protected. The missing file has not been replaced.':operation==='publishing-read'?'Your saved draft is unchanged. This check did not submit a new post.':'Your existing draft wording has not been replaced.';
 if(operation==='publishing-read'&&conflict)return {title:'A newer workspace exists',retained,next:'Reload Studio to open the latest saved version before publishing. No new post was submitted by this check.',action:'reload-workspace',retry:false};
 if(operation==='save'&&conflict)return {title:'A newer or different workspace revision exists',retained,next:'Export a private workspace backup before reloading. Ask your administrator to reconcile the changes; do not overwrite the newer version.',action:'export',retry:false};
 if(session)return {title:'Check your sign-in',retained,next:'Keep this editor open. Sign in with the original WordPress account in a separate tab, then check your session here before retrying.',action:'session',retry:false};
 if(offline)return {title:'Reconnect to the internet',retained,next:'Keep this editor open. Reconnect and then retry the interrupted action.',action:'reconnect',retry:false};
 if(operation==='save'&&[400,413].includes(options.code))return {title:'The server rejected the save',retained,next:'Export a private backup. Return to the workspace and correct the reported problem before trying again.',action:'export',retry:false};
 if(operation==='save')return {title:'Save confirmation missing',retained,next:'Retry the same save to check whether WordPress already accepted it. Export a private backup before closing or reloading.',action:'retry-save',retry:true};
 if(operation==='media-save')return {title:'Private media could not be saved',retained,next:'Check the technical details. Retry using the existing save button, or export a text backup and download any new media separately before leaving.',action:'editor',retry:true};
 if(operation==='media-read')return {title:'Saved media could not be opened',retained,next:'If you have unsaved changes, export them and download new media first. Reopen the saved draft to retry, or deliberately choose a replacement where allowed.',action:'editor',retry:true};
 if(operation==='publishing-read')return {title:'Publishing records unavailable',retained,next:'Reload saved records after reconnecting. Do not schedule or send until the check succeeds.',action:'check-records',retry:true};
 return {title:'AI suggestion unavailable',retained,next:'Continue with your existing wording, edit it yourself or choose the built-in suggested wording if offered. Retry AI only if you want another provider attempt.',action:'editor',retry:true};
}
function phoneStatusForRow(d,row,loaded,limited){
 const known=loaded&&!limited,protectedPost=!!(row?.receipt||d.manualPublishedOn||d.manualHandoffAt||manualReminder(d));
 const status=protectedPost&&row?row.status:!known?'unchecked':row?.status||(postReady(d)?'ready':'draft');
 return {row,status,known,protected:protectedPost,review:known&&!protectedPost&&status==='draft',ready:known&&!protectedPost&&['ready','manual'].includes(status)};
}
function phonePostStatus(c,d,records=[],loaded=false,limited=false){
 const row=publishingRows([c],records.filter(r=>r.campaign===c.id)).find(r=>r.draft===d.id);
 return phoneStatusForRow(d,row,loaded,limited);
}
function phonePostStatuses(c,records=[],loaded=false,limited=false){
 const rows=publishingRows([c],records.filter(r=>r.campaign===c.id)),byDraft=new Map();
 for(const row of rows)if(!byDraft.has(row.draft))byDraft.set(row.draft,row);
 return new Map((c.drafts||[]).map(d=>[d.id,phoneStatusForRow(d,byDraft.get(d.id),loaded,limited)]));
}
function phoneStudioPriority(c,records=[],loaded=false,limited=false,day=today(),now=Date.now()){
 if(!loaded||limited)return null;
 const rows=publishingRows([c],records.filter(r=>r.campaign===c.id)),priority=nextPublishingAction(rows,day,now);
 return priority&&(publishingReceiptNeedsCheck(priority,day)||priority.status==='manualCheck'||priority.status==='manualPlanned')?priority:null;
}
function savedDraftStep(d){
 if(!d||d.approved||!promotionProfile(d.kind))return '';
 return ({wording:'Wording',artwork:'Artwork',video:'Video',review:['TikTok video','Short video idea'].includes(d.kind)?'Video review':'Final review'})[d.resumeStep]||'';
}
function resumableStandalone(campaigns,records=[],loaded=false,limited=false,preferred=''){
 if(!loaded||limited)return null;
 const ordered=(campaigns||[]).slice().reverse().sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
 for(const c of ordered){const d=(c.drafts||[]).slice().reverse().find(d=>!d.batchId&&savedDraftStep(d)&&phonePostStatus(c,d,records,loaded,limited).review);if(d)return {campaignId:c.id,draftId:d.id,campaignName:c.name,kind:d.kind,step:savedDraftStep(d)};}
 return null;
}
function phoneLibrary(c,records=[],loaded=false,limited=false,filter='all',platform='all',query=''){
 const statuses=phonePostStatuses(c,records,loaded,limited);
 return studioPosts(c,'all',platform,query).filter(d=>{const s=statuses.get(d.id);return (filter==='all'||(filter==='review'?s.review:s.ready))&&(!d.batchId||String(query||'').trim()||platform!=='all'||filter!=='all');});
}
function studioPosts(c,filter='all',platform='all',query=''){
 const q=String(query||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
 return (c.drafts||[]).filter(d=>promotionProfile(d.kind)&&(platform==='all'||d.kind===platform)&&(filter==='all'||(filter==='ready'?postReady(d):!postReady(d)))&&q.every(term=>[d.kind,d.text,d.videoCaption,d.packageDate,d.post?.postLink].join(' ').toLowerCase().includes(term)));
}
// Match complete URL tokens, preserving surrounding punctuation and unrelated links.
function captionLinkChange(value,oldLink,nextLink){
 const old=shopStoredLink(oldLink),next=String(nextLink||'').trim(),text=String(value||'');let matches=0;
 if(!old)return {text,matches};
 const result=text.replace(/https?:\/\/[^\s<>"']+/gi,token=>{
  const trimmed=token.replace(/[.,;!?\])}]+$/g,'');
  const hit=shopStoredLink(token)===old?token:shopStoredLink(trimmed)===old?trimmed:'';
  if(!hit)return token;matches++;return next&&shopStoredLink(next)&&shopStoredLink(next)!==old?next+token.slice(hit.length):token;
 });
 return {text:result,matches};
}
function campaignTrackingLabel(value){
 const raw=String(value||'').trim();
 if(raw.length>60||/[@/:?&=#]/.test(raw))return '';
 return raw.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
}
function facebookCampaignLink(destination,label,caption){
 const original=String(destination||'').trim(),text=String(caption||''),raw=String(label||'').trim();
 let url;try{url=new URL(original);}catch{}
 if(!url||!/^https:\/\//i.test(original)||!instagramLink(original)||/[\s\\]/.test(original))return {error:'Enter a public HTTPS destination first.'};
 const names=Array.from(url.searchParams.keys(),name=>name.toLowerCase());
 if(names.some(name=>name.startsWith('utm_')))return {error:'This link already has campaign tags. They haven’t been changed.'};
 if(names.some(name=>/^(?:x-amz-|x-goog-|token$|access_token$|signature$|sig$|preview$|preview_nonce$|_wpnonce$|key$|nonce$|auth$|expires$|policy$)/.test(name)))return {error:'Use the public page address, not a private, signed or preview link.'};
 const slug=campaignTrackingLabel(raw);
 if(!slug)return {error:'Enter a short campaign label, not an email address or a link.'};
 const hash=original.indexOf('#'),base=hash<0?original:original.slice(0,hash),fragment=hash<0?'':original.slice(hash);
 const link=base+(base.includes('?')?(/[?&]$/.test(base)?'':'&'):'?')+'utm_source=facebook&utm_medium=social&utm_campaign='+slug+fragment;
 const updated=captionLinkChange(text,original,link);
 if(!updated.matches&&/https?:\/\//i.test(text))return {error:'The caption contains a different link. Check it before adding campaign tags.'};
 const wording=updated.matches?updated.text:[text.trimEnd(),link].filter(Boolean).join('\n\n');
 if(!shopStoredLink(link)||wording.length>2200)return {error:'The result is too long. Shorten the caption or use a shorter destination link.'};
 return {link,text:wording};
}
function quickPostBlock(c,source,copy,records=[],loaded=false,limited=false){
 if(!loaded||limited)return 'Check complete saved publishing records before saving this change.';
 if(!source||!c)return 'This saved post is no longer available.';
 if(copy)return reusePublishingBlock(c,source,[source.kind],records,loaded,limited);
 if(source.approved||!phonePostStatus(c,source,records,loaded,limited).review)return 'This post is protected. Reopen it using Reuse post to create a new version.';
 return '';
}
function quickPost(c,source,values){
 if(!source||!promotionProfile(source.kind)||['TikTok video','Short video idea'].includes(source.kind)||source.contactId)return null;
 const day=String(values.date||''),link=String(values.link||'').trim(),phase=values.phase;let text=String(values.text||'').trim();const old=promotionOptions(c,source,source.kind).postLink;const changed=captionLinkChange(text,old,link);if(old&&!link&&changed.matches)return null;text=changed.text;
 if((day&&!offsetDate(day,0))||(link&&!instagramLink(link))||!text||text.length>2200||!instagramPhases.includes(phase))return null;
 const post=promotionOptions(c,{post:{...source.post,postLink:link,postPhase:phase}},source.kind);
 return {kind:source.kind,post,text,packageDate:day,approved:false,imageId:source.imageId||''};
}
const batchPlatforms=['Instagram post','Facebook post','Instagram / Facebook Story','TikTok video'];
const creativeThemes=['Midnight blue','Dark Trooper red','Jungle green','Purple pulse','Rose salon','Warm café','Estate blue','Retail coral','Restaurant olive','Pub amber'];
function creationDefaults(value={}){
 const p=value&&typeof value==='object'?value:{};
 return {platforms:batchPlatforms.filter(k=>Array.isArray(p.platforms)&&p.platforms.includes(k)),tone:instagramTones.includes(p.tone)?p.tone:instagramTones[0],theme:creativeThemes.includes(p.theme)?p.theme:'Dark Trooper red',videoStyle:typeof p.videoStyle==='string'?p.videoStyle.slice(0,80):'Liquid Chrome'};
}
// Campaign identity is a snapshot, never a live reference to another campaign.
function validLogoId(id){return typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)?id:'';}
function campaignIdentity(value,defaultName='Dark Trooper Recordings',defaults={}){
 const v=value&&typeof value==='object'?value:{},p=creationDefaults({...defaults,...v});
 return {name:String(v.name||defaultName||'Dark Trooper Recordings').trim().slice(0,120)||'Dark Trooper Recordings',tone:p.tone,theme:p.theme,videoStyle:p.videoStyle,...(validLogoId(v.logoId??defaults.logoId)?{logoId:validLogoId(v.logoId??defaults.logoId)}:{})};
}
function identityChoices(campaigns){
 const seen=new Set(),out=[];
 for(const c of (Array.isArray(campaigns)?campaigns:[]).slice().reverse()){
  if(!c.identity?.name)continue;
  const p=campaignIdentity(c.identity),key=JSON.stringify(p);
  if(seen.has(key))continue;seen.add(key);out.push({...p,id:c.id});
  if(out.length===30)break;
 }
 return out;
}
function campaignIdentityFromForm(campaigns,form,defaultName,defaults,availableLogos=[]){
 const source=identityChoices(campaigns).find(p=>p.id===form.identitySource),base=campaignIdentity(source,defaultName,source?{...defaults,logoId:''}:defaults);
 const name=String(form.identityName||'').trim()||base.name;
 // A renamed artist must never silently inherit somebody else's mark.
 const logoId=form.identityLogo==='none'?'':form.identityLogo?availableLogos.includes(form.identityLogo)?validLogoId(form.identityLogo):'':name===base.name?validLogoId(base.logoId):'';
 return campaignIdentity({...base,name,logoId,tone:instagramTones.includes(form.identityTone)?form.identityTone:base.tone,theme:creativeThemes.includes(form.identityTheme)?form.identityTheme:base.theme,videoStyle:base.videoStyle},defaultName,defaults);
}
function campaignCreationDefaults(c,defaults){
 const p=creationDefaults(defaults);if(!c?.identity?.name)return p;
 const i=campaignIdentity(c.identity,'Dark Trooper Recordings',p);
 return {...p,tone:i.tone,theme:i.theme,videoStyle:i.videoStyle};
}
function quickCreationPlan(c,prefs={},day=today()){
 const p=creationDefaults(prefs),valid=offsetDate(day,0)||today();
 return {...p,date:valid,phase:offsetDate(c?.date||'',0)&&c.date>valid?instagramPhases[0]:instagramPhases[1]};
}
function promotionBatch(c,brand,values){
 const kinds=batchPlatforms.filter(k=>(values.kinds||[]).includes(k)),day=offsetDate(values.date||'',0),phase=values.phase;
 if(!kinds.length||!day||!instagramPhases.includes(phase))return [];
 const batchId=id(),label=String(values.label||'Promotion').trim().slice(0,100)||'Promotion',audience=String(values.audience??c.audience??'').trim().slice(0,500);
 const prefs=creationDefaults(values.defaults);
 return kinds.map((kind,i)=>{const d=packageDraft(c,brand,{kind,phase,date:day});d.post=promotionOptions(c,{post:{...d.post,postTone:prefs.tone,postTheme:prefs.theme}},kind);d.text=promotionText(c,brand,kind,d.post);if(businessCampaignGuidance(c)&&kind==='TikTok video'){d.videoCaption=d.text.split(/\n\nCaption: \s*/).at(-1);d.videoApproved=false;}return {...d,batchId,batchLabel:label,batchAudience:audience,batchMaster:i===0,batchWaiting:i!==0};});
}
function batchGroups(c){
 const groups=new Map();
 for(const d of c.drafts||[]){if(!d.batchId||!promotionProfile(d.kind))continue;if(!groups.has(d.batchId))groups.set(d.batchId,{id:d.batchId,label:d.batchLabel||'Promotion',items:[]});groups.get(d.batchId).items.push(d);}
 return [...groups.values()].reverse();
}
// Resume pointers are navigation hints, never publishing permissions.
function resumeWorkspace(campaigns,pointer){
 const c=(campaigns||[]).find(c=>c.id===pointer?.campaignId);
 if(!c)return {campaignId:'',batchId:''};
 const batch=batchGroups(c).find(g=>g.id===pointer?.batchId);
 return {campaignId:c.id,batchId:batch?.id||''};
}
function batchJourney(c,g,records=[],loaded=false,limited=false,now=Date.now()){
 const scoped=records.filter(r=>r.campaign===c.id),rows=publishingRows([c],scoped),weekly=['Dex weekly drafts','Dex shop suggestion','Dex weekly TikTok'].includes(g.label);
 const items=g.items.map(d=>({d,r:rows.find(r=>r.draft===d.id)}));
 // No edits or publishing recommendations until the saved receipt list is complete.
 const known=loaded&&!limited,protectedPost=({d,r})=>!!(r?.receipt||d.manualPublishedOn||d.manualHandoffAt||manualReminder(d));
 const pending=items.filter(i=>!protectedPost(i)&&!postReady(i.d)),next=pending.find(i=>i.d.batchMaster)||pending[0];
 const issue=items.find(({r})=>['manualCheck','error','uncertain','approval','reminder'].includes(r?.status));
 // A past appointment with Buffer is not a completed post. Only offer a status check for an exact, unambiguous reference.
 const overdue=known&&weekly?items.find(({d,r})=>{
  const due=Date.parse(r?.due||'');
  return ['scheduled','sending'].includes(r?.status)&&r.receipt?.delivery==='automatic'&&!!r.receipt.id&&r.receipt.contentVerified!==false&&
   !d.manualPublishedOn&&!d.manualHandoffAt&&!manualReminder(d)&&Number.isFinite(due)&&due<=now&&scoped.filter(row=>row.draft===d.id).length===1;
 }):null;
 const phoneDue=known&&weekly?items.find(({d,r})=>r?.status==='manualPlanned'&&Number.isFinite(Date.parse(r.due))&&Date.parse(r.due)<=now&&postReady(d)):null;
 const check=issue||overdue||phoneDue;
 const ready=items.filter(({r})=>['ready','manual'].includes(r?.status)),planned=items.filter(({r})=>['scheduled','sending','manualPlanned'].includes(r?.status)).length,completed=items.filter(({r})=>['published','marked','manualDone'].includes(r?.status)).length;
 const quick=g.items.some(d=>d.crossBatch===true),action=!known?'check-records':check?'check-post':quick&&ready.length?'publish':next?'review':ready.length?'publish':'done';
 return {items,pending,next,check,overdue,phoneDue,ready,planned,completed,approved:g.items.filter(postReady).length,known,action};
}
// No-send check scoped to the exact saved promotion and complete local publishing records.
function promotionPreflight(c,g,value){
 const snapshot=calendarSnapshot(value);
 if(!c||!g||!snapshot||snapshot.limited)return null;
 return g.items.map(d=>{
  const records=snapshot.items.filter(r=>r.campaign===c.id&&r.draft===d.id),r=records[0]?.receipt;
  const video=['TikTok video','Short video idea'].includes(d.kind);
  let state='ready',detail='';
  if(records.length>1){state='check';detail='More than one publishing record exists. Check the previous attempts before doing anything else.';}
  else if(r){
   const status=publicationStatus(r);
   if(r.contentVerified===false){state='check';detail='Buffer reported a caption or artwork mismatch. Check the saved post; don’t send it again.';}
   else if(status==='published'||status==='marked'){state='recorded';detail=status==='published'?'Buffer reports this post was published.':'Marked published in Buffer; check the actual post if unsure.';}
   else if(status==='scheduled'||status==='sending'){state='planned';detail='Buffer already has a booking or is processing this post. Check its status rather than resending.';}
   else{state='check';detail='An earlier Buffer attempt needs attention. Check it before trying again.';}
  }else if(d.manualPublishedOn){state='recorded';detail='You recorded that this went live. Studio hasn’t verified it on the social account.';}
  else if(d.manualHandoffAt){state='check';detail='Check whether the earlier phone post went live before preparing another copy.';}
  else if(manualReminder(d)){state='planned';detail='A phone reminder is already saved. Studio won’t post it automatically.';}
  else if(video&&(!d.videoId||videoNeedsRender(d))){state='review';detail='Make or attach a finished video, then review the saved post.';}
  else if(draftCaptionIssue(d)){state='review';detail='Check the saved caption before approving this post.';}
  else if(!postReady(d)){state='review';detail='Review and approve the caption and media in the saved post.';}
  else detail='The draft is approved and has no saved publishing record. Review the media and destination account before posting.';
  return {kind:d.kind,state,detail};
 });
}
// Recover an unfinished promotion from saved campaigns, even without device navigation history.
function resumablePromotion(campaigns,records=[],loaded=false,limited=false,preferred='',day=today()){
 if(!loaded||limited)return null;
 const ordered=(campaigns||[]).slice().reverse().sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
 for(const x of ordered){
  for(const g of batchGroups(x)){
   const journey=batchJourney(x,g,records,loaded,limited);
   if(journey.action==='review'||journey.action==='publish'&&journey.ready.some(({d})=>!d.packageDate||d.packageDate<=day))return {x,g,journey};
  }
 }
 return null;
}
// Prefer an existing companion over creating a duplicate platform version.
function nextPlatformDraft(c,source,records=[],loaded=false,limited=false){
 if(!c||!source||!loaded||limited||source.contactId)return null;
 const group=source.batchId?batchGroups(c).find(g=>g.id===source.batchId):null;
 if(source.batchId&&!group)return null;
 // Older campaigns can have individually saved posts. Use only approved, ungrouped companions there.
 const items=group?group.items:(c.drafts||[]).filter(d=>!d.batchId&&postReady(d));
 const sourcePlatform=publishingPlatformKeys[source.kind];
 const statuses=phonePostStatuses(c,records,loaded,limited);
 const candidates=items.filter(d=>d.id!==source.id&&!d.contactId&&publishingPlatformKeys[d.kind]&&publishingPlatformKeys[d.kind]!=='general'&&publishingPlatformKeys[d.kind]!==sourcePlatform)
  .map(d=>({d,s:statuses.get(d.id)})).filter(({d,s})=>!d.manualReminderAt&&s&&!s.protected&&(s.ready||s.review));
 const next=candidates.find(r=>r.s.ready)||candidates[0];
 return next?{draftId:next.d.id,kind:next.d.kind,action:next.s.ready?'publish':'review'}:null;
}
function seedBatch(c,brand,source){
 if(!source?.batchId||!source.batchMaster||!postReady(source)||source.batchSeeded)return 0;
 source.batchSeeded=true;let count=0;
 for(const d of c.drafts||[]){
  if(d.batchId!==source.batchId||!d.batchWaiting||d.id===source.id)continue;
  d.batchWaiting=false;
  if(d.approved||d.imageId||d.videoId||d.audioId||d.reusedFrom||d.manualPublishedOn||d.manualHandoffAt||d.manualReminderAt||d.text!==promotionText(c,brand,d.kind,promotionOptions(c,d,d.kind)))continue;
  const target={kind:d.kind,phase:promotionOptions(c,d,d.kind).postPhase,date:d.packageDate,same:true};
  Object.assign(d,adaptedDraft(c,brand,source,target));count++;
 }
 return count;
}
function contactGroups(contacts){
 const groups={shortlist:[],potential:[],submission:[],review:[],background:[],deferred:[],closed:[]},chosen=new Set(shortlist(contacts).map(p=>p.id));
 for(const p of rankedContacts(contacts)){
  const decision=p.reviewDecision,r=assess(p);
  const key=chosen.has(p.id)?'shortlist':r.blocked||decision==='rejected'?'closed':decision==='background'?'background':decision==='deferred'||decision==='reviewed'?'deferred':decision==='submission'?'submission':decision==='potential'||r.candidate?'potential':'review';
  groups[key].push(p);
 }
 return groups;
}
function draftGroups(c){
 const groups=[{label:'Before launch',items:[]},{label:'Launch day',items:[]},{label:'After launch',items:[]},{label:'Other drafts',items:[]}];
 for(const d of c.drafts||[]){const index=promotionProfile(d.kind)?instagramPhases.indexOf(promotionOptions(c,d,d.kind).postPhase):-1;groups[index<0?3:index].items.push(d);}
 for(const g of groups)g.items.sort((a,b)=>String(a.packageDate||'9999').localeCompare(String(b.packageDate||'9999'))||String(a.kind).localeCompare(String(b.kind)));
 return groups.filter(g=>g.items.length);
}
function pendingPackage(c){return (c.drafts||[]).filter(d=>offsetDate(d.packageDate||'',0)&&promotionProfile(d.kind)&&!postReady(d)).sort((a,b)=>a.packageDate.localeCompare(b.packageDate));}
function weeklyBusinessScope(state,records=[]){
 const campaigns=businessCampaignGroups(state).active;
 if(!state?.businessProfile)return {campaigns,records};
 const ids=new Set(campaigns.map(c=>c.id));
 return {campaigns,records:(Array.isArray(records)?records:[]).filter(r=>ids.has(r?.campaign))};
}
function weeklyBufferPosts(records,start){
 const from=offsetDate(start,-7),to=offsetDate(start,-1),seen=new Set(),posts=[];
 if(!from||!to)return posts;
 for(const row of records){
  const r=row.receipt,day=localDay(r?.sentAt);
  if(!r?.id||r.delivery!=='automatic'||r.status!=='sent'||!day||day<from||day>to||seen.has(r.id))continue;
  seen.add(r.id);posts.push({row,day});
 }
 return posts;
}
function weeklyBufferRefreshRows(records,start,now=Date.now()){
 return weeklyBufferPosts(records,start).map(p=>p.row)
 .filter(r=>r.key&&!(Date.parse(r.receipt.checkedAt)>now-600000))
 .sort((a,b)=>(Date.parse(a.receipt.checkedAt)||0)-(Date.parse(b.receipt.checkedAt)||0));
}
function weeklyBuffer(campaigns,records,start){
 const from=offsetDate(start,-7),to=offsetDate(start,-1);
 const posts=weeklyBufferPosts(records,start),groups=new Map(),leaders=[],wins=[],excluded=[];
 let counted=0,eligible=0;
 for(const {row,day} of posts){
  const r=row.receipt,counts=r.bufferCounts,campaign=campaigns.find(c=>c.id===row.campaign);
  const label={day,name:campaign?.name||'Saved post',kind:row.kind||'Social post',channel:row.channel||''};
  const saved=counts&&Object.values(counts).some(n=>Number.isSafeInteger(n)&&n>=0);
  if(saved)counted++;
  const click=counts?.clicks,views=counts?.impressions;
  let reason='';
  if(!saved)reason='no-figures';
  else if(r.contentVerified===false)reason='content-mismatch';
  else if(!campaign||!row.kind||!row.channelId)reason='missing-context';
  else if(!Number.isSafeInteger(views)||views<0)reason='no-impressions';
  else if(!Number.isSafeInteger(click)||click<0)reason='no-clicks';
  else if(click>views)reason='inconsistent';
  else if(views<100)reason='low-impressions';
  if(reason){excluded.push({...label,reason});continue;}
  eligible++;
  const key=JSON.stringify([row.channelId,row.kind]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({id:campaign.id,day,name:campaign.name,kind:row.kind,channel:row.channel||'',key:typeof row.key==='string'?row.key:'',hasPreview:r.hasPreview===true,clicks:counts.clicks,impressions:counts.impressions,rate:counts.clicks/counts.impressions});
 }
 for(const group of groups.values()){
  group.sort((a,b)=>b.rate-a.rate);
  if(group.length<2){
   const {day,name,kind,channel}=group[0];
   excluded.push({day,name,kind,channel,reason:'no-peer'});
   continue;
  }
  if(group[0].clicks===0||group[0].rate===group[1].rate)continue;
  wins.push({...group[0],peers:group.length});
 }
 // Surface better-supported groups first without comparing rates across formats/accounts.
 wins.sort((a,b)=>b.peers-a.peers||b.day.localeCompare(a.day)||a.key.localeCompare(b.key)||a.id.localeCompare(b.id));
 for(const top of wins){
  leaders.push(top.name+' · '+top.kind+(top.channel?' · '+top.channel:'')+' — '+top.clicks+' post clicks from '+top.impressions+' impressions. Highest ratio among '+top.peers+' comparable posts. Posted '+top.day+'.');
 }
 excluded.sort((a,b)=>b.day.localeCompare(a.day));
 return {from,to,sent:posts.length,counted,eligible,leaders,wins,excluded};
}
function weeklyEventType(type){return /radio|event|show|livestream/i.test(type||'');}
// Advisory only: timing can go stale while an unpublished draft is saved.
function weeklyEventFollowUpText(c){
 const title=String(c?.name||'The event').trim().slice(0,120)||'The event';
 return title+'\n\nWhat would you like to hear or see in a future edition?';
}
function weeklyEventDraftNeedsReview(c,d,day=today()){
 const event=offsetDate(c?.date,0),suggested=offsetDate(d?.packageDate,0);
 return !!(offsetDate(d?.dexReviewWeek,0)&&weeklyEventType(c?.type)&&event&&suggested&&
  offsetDate(day,0)&&suggested<=event&&event<day&&d?.post?.postPhase!=='After launch');
}
function weeklyPromotionTiming(plan){
 const launch=offsetDate(plan?.release,0),post=offsetDate(plan?.date,0);
 if(!launch||!post)return null;
 const event=weeklyEventType(plan.type);
 if(post<launch)return event?
  {label:'Before the event',verb:'Preview',tip:'Say who it’s for and double-check the event details.'}:
  {label:'Before launch',verb:'Preview',tip:'Give people one reason to look out for it. Mention a pre-save only if it’s available.'};
 if(post===launch)return event?
  {label:'On the event date',verb:'Highlight',tip:'Lead with what’s happening and check the time and how to join before posting.'}:
  {label:'On the launch date',verb:'Highlight',tip:'Lead with what’s new and check that the link will be ready when the post goes out.'};
 return event?
  {label:'After the event date',verb:'Follow up on',tip:'Share one real highlight. Dex leaves the old event link out of the draft. Only mention a replay if there’s one to link to.'}:
  {label:'After the launch date',verb:'Follow up on',tip:'Give people a fresh reason to take a look. Check that the offer or link still applies.'};
}
function weeklyPick(plans,wins,day){
 const launches=plans.filter(p=>p.release>=day);
 const pool=launches.length?launches:plans;
 for(const p of pool){
  const win=wins.find(w=>w.id===p.campaignId&&p.platforms.includes(w.kind));
  if(win)return {...p,learned:win.kind,evidence:win};
 }
 return pool[0];
}
function weeklyReview(campaigns,records=[],day=today(),loaded=false){
 const start=offsetDate(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7)),end=offsetDate(start,6),horizon=offsetDate(day,7),since=offsetDate(day,-30);
 const rows=loaded?publishingRows(campaigns,records):[],queue=dailyQueue(campaigns,day,rows);
 const issues=rows.filter(r=>publishingReceiptNeedsCheck(r,day));
 const overdue=[...queue.overdue,...queue.due].filter(t=>!t.receiptKey);
 const upcoming=queue.upcoming.filter(t=>!t.receiptKey);
 const launches=campaigns.filter(c=>offsetDate(c.date,0)&&c.date>=day&&c.date<=horizon).sort((a,b)=>a.date.localeCompare(b.date));
 const results=campaigns.filter(c=>offsetDate(c.date,0)&&c.date>=since&&c.date<=offsetDate(day,-7)&&(!comparable(c)||c.results.to<offsetDate(c.date,6))).sort((a,b)=>b.date.localeCompare(a.date));
 const learned=campaigns.filter(c=>comparable(c)&&c.results.to>=offsetDate(day,-7)&&c.results.to<=day).sort((a,b)=>b.results.to.localeCompare(a.results.to));
 const priority=!loaded?{kind:'load',text:'Check saved publishing records'}:issues.length?{kind:'publishing',text:'Review an outstanding publishing issue'}:overdue.length?{kind:'task',text:overdue[0].text,id:overdue[0].id,campaign:overdue[0].campaign}:upcoming.length?{kind:'task',text:upcoming[0].text,id:upcoming[0].id,campaign:upcoming[0].campaign}:results.length?{kind:'results',text:'Review recorded campaign results',id:results[0].id,campaign:results[0].name}:learned.length?{kind:'results',text:'Choose one improvement from your results',id:learned[0].id,campaign:learned[0].name}:{kind:'plan',text:'Choose a focus for the coming week'};
 return {start,end,horizon,loaded,issues,overdue,upcoming,launches,results,learned,priority};
}
// Show one outstanding item per type. Never suggest an already booked post.
function focusTasks(queue,rows,exclude={}){
 const due=[...queue.overdue,...queue.due].filter(t=>t.id!==exclude.id);
 const people=due.find(t=>['followup','collaboration'].includes(t.kind));
 const eligible=new Map();
 for(const r of rows){
  if(!r.exists||r.receipt||!['ready','manual','draft'].includes(r.status))continue;
  if(r.campaign===exclude.campaignId&&(!exclude.draftId||r.draft===exclude.draftId))continue;
  eligible.set(r.campaign+'|'+r.draft,r.status);
 }
 const posts=due.filter(t=>t.kind==='promotion'&&!t.receiptKey&&eligible.has(t.campaignId+'|'+t.draftId));
 const draft=t=>eligible.get(t.campaignId+'|'+t.draftId)==='draft';
 return [people,posts.find(t=>!draft(t)),posts.find(draft),due.find(t=>['task','step','opportunity'].includes(t.kind))].filter(Boolean).slice(0,3);
}
function homeRecommendation(campaigns,records=[],day=today(),loaded=false,weeklyNotes=[]){
 if(!campaigns.length)return {kind:'new',title:'Start your first campaign',detail:'Tell me what you want to promote. I will guide you through the plan, content and launch.'};
 const w=weeklyReview(campaigns,records,day,loaded),q=dailyQueue(campaigns,day,loaded?publishingRows(campaigns,records):[]);
 const hasSocial=campaigns.some(c=>(c.drafts||[]).some(d=>promotionProfile(d.kind)&&d.approved));
 if(loaded&&w.issues.length)return {kind:'publishing',title:'Check a publishing issue',detail:'Review the previous attempt before scheduling anything again.'};
 const handoff=loaded?publishingRows(campaigns,records).find(r=>r.status==='manualCheck'&&Number.isFinite(Date.parse(r.due))):null;
 if(handoff)return {kind:'publishing',title:'Check your earlier phone post',detail:handoff.campaignName+' · '+handoff.kind+' — confirm the outcome before sharing again.',manual:true,campaignId:handoff.campaign,draftId:handoff.draft,handoffAt:handoff.due};
 if(!loaded&&hasSocial)return {kind:'load',title:'Check your publishing records',detail:'Load the saved records so I can distinguish posts already scheduled from work still to do. No post will be sent.'};
 const task=q.overdue[0]||q.due[0]||q.upcoming[0];
 if(task)return {kind:'task',title:task.text,detail:task.campaign+' · '+(task.date<day?'Overdue — check whether it is still relevant.':task.date===day?'Due today.':'Coming up on '+task.date+'.'),id:task.id};
 if(w.results.length)return {kind:'results',title:'Review your recent campaign results',detail:w.results[0].name+' — record the figures and what you learned.',id:w.results[0].id};
 if(!weeklyNotes.some(n=>n.week===w.start))return {kind:'weekly',title:'Choose your focus for this week',detail:'Review upcoming campaigns and choose one manageable priority.'};
 const active=campaigns.filter(c=>next(c)).slice().sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')))[0];
 if(active)return {kind:'campaign',title:'Continue '+active.name,detail:next(active).desc,id:active.id};
 return {kind:'new',title:'Plan your next campaign',detail:'Your recorded priorities are up to date. Start planning something new when you are ready.'};
}
// Suggest only genuinely missing formats for a recent or upcoming campaign.
 // Existing drafts (even unapproved ones) count as coverage. Never create or send
 // anything from a recommendation; the existing guided editors handle review.
function recommendedReuseTargets(c,source,records=[],loaded=true,limited=false){
 if(!c||!source||!loaded||limited)return [];
 const covered=new Set((c.drafts||[]).filter(d=>promotionProfile(d.kind)).map(d=>d.kind));
 return crossPlatformTargets(source).filter(k=>!covered.has(k)&&!reusePublishingBlock(c,source,[k],records,loaded,limited));
}
function homeCreativeActions(campaigns,day=today(),records=[],loaded=true,limited=false){
 if(!loaded||limited)return [];
 const first=offsetDate(day,-14),last=offsetDate(day,14);
 if(!first||!last)return [];
 const active=(Array.isArray(campaigns)?campaigns:[]).filter(c=>offsetDate(c.date,0)&&c.date>=first&&c.date<=last).sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(day))-Math.abs(Date.parse(b.date)-Date.parse(day)));
 const actions=[];
 for(const c of active){
  const drafts=Array.isArray(c.drafts)?c.drafts:[],social=drafts.filter(d=>promotionProfile(d.kind));
  if(!social.length){actions.push({kind:'create',campaignId:c.id,campaignName:c.name,title:'Prepare your campaign promotion',detail:'Create posts for your usual platforms.',date:c.date});continue;}
  const source=social.slice().reverse().find(d=>recommendedReuseTargets(c,d,records,loaded,limited).length);
  if(source){const targets=recommendedReuseTargets(c,source,records,loaded,limited);actions.push({kind:'reuse',campaignId:c.id,campaignName:c.name,draftId:source.id,targets,title:'Reuse your approved '+source.kind.toLowerCase(),detail:'Missing formats: '+targets.join(', ')+'.',date:c.date});}
 }
 return actions.slice(0,2);
}
// Free, local intent routing. Never treat user text as an executable action.
function marketingRestricted(value){return /\b(?:delete|remove|erase|cancel|disable|refund|password|credentials|reset|change settings|don't|do not|never|not create|no post)\b/i.test(String(value||'').replace(/[’‘]/g,"'"));}
// Public website metadata only: no server proxy or authentication.
function websiteBase(value){
 try{const u=new URL(String(value||'').trim()),host=u.hostname.toLowerCase();
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||!host.includes('.')||/^[\d.]+$/.test(host)||host.includes(':')||/\.(?:localhost|local|internal|lan|home|onion)$/.test(host)||!/^\/(?:[a-zA-Z0-9_-]+\/?)*$/.test(u.pathname))return '';
 return u.origin+u.pathname.replace(/\/+$/,'')+'/';}catch{return '';}
}
const websiteCollections={'Posts':'wp/v2/posts','Pages':'wp/v2/pages','Products':'wc/store/v1/products'};
function websiteCustomCollection(value){return typeof value==='string'&&/^[a-z][a-z0-9_-]{0,59}$/.test(value)&&!['users','settings','comments','media','types','taxonomies','statuses','search','blocks','templates','template-parts','plugins','themes','application-passwords'].includes(value)?value:'';}
// Treat a pasted page as a destination, not as the WordPress installation path.
function websiteTarget(value){
 let text=String(value||'').trim();
 if(!/^[a-z][a-z0-9+.-]*:/i.test(text))text='https://'+text;
 try{
  const u=new URL(text);
  // Drop tracking and fragments; only recognise pagination parameters on a shop link.
  const pageKeys=['product-page','paged'],pageValues=[...u.searchParams].filter(([k])=>pageKeys.includes(k));
  if(pageValues.length>1||pageValues.some(([,n])=>!/^\d{1,3}$/.test(n))||[...u.searchParams.keys()].some(k=>!pageKeys.includes(k)&&!/^utm_[a-z_]+$|^(?:fbclid|gclid)$/i.test(k)))return null;
  u.search='';u.hash='';
  const link=websiteBase(u.href);if(!link)return null;
  const bits=u.pathname.split('/').filter(Boolean),end=bits.at(-1)||'';
  const shopAt=bits.findIndex(x=>/^(?:shop|store|products|product-category)$/i.test(x));
  const productAt=bits.findIndex(x=>/^product$/i.test(x));
  const shopItem=shopAt>=0&&/^(?:shop|store|products)$/i.test(bits[shopAt])&&bits.length===shopAt+2&&!/^(?:page|category)$/i.test(end);
  const kind=!bits.length?'site':shopItem||productAt>=0&&bits.length>productAt+1?'product':shopAt>=0?'shop':'page';
  if(pageValues.length&&kind!=='shop')return null;
  const marker=kind==='shop'?shopAt:kind==='product'?(shopItem?shopAt:productAt):-1;
  const page=kind==='shop'?websitePage(pageValues[0]?.[1]||(/\/page\/([0-9]+)\/?$/i.exec(u.pathname)||[])[1]):1;
  return {link,base:u.origin+'/',kind,slug:kind==='page'||kind==='product'?end:'',preferredBase:marker>0?u.origin+'/'+bits.slice(0,marker).join('/')+'/':'',page};
 }catch{return null;}
}
// Native WooCommerce can be used automatically only for the chosen site's own catalogue.
function websiteSameScope(value,base){
 const target=websiteTarget(value),home=websiteBase(base);if(!target||!home)return false;
 const a=new URL(target.link),b=new URL(home);
 return a.origin===b.origin&&(a.pathname===b.pathname||a.pathname.startsWith(b.pathname));
}
function businessNativeShop(state,home,links=[]){
 if(!state?.businessProfile)return true; // preserve the legacy single-site workflow
 const source=websiteTarget(state.sourceWebsite||state.defaultPromotionUrl||'');
 const base=websiteBase(home);
 if(!source||!base||!websiteSameScope(source.link,base))return false;
 return source.link===base||source.kind==='shop'&&(!source.preferredBase||source.preferredBase===base)||
  (Array.isArray(links)&&links.some(row=>websiteTarget(row?.url)?.link===source.link));
}
// Make concrete suggestions only from a fresh, bounded read of the selected
// site's public pages and authorised catalogue. Never infer booking slots.
function relevantWebsiteType(row,profile){
 const p=businessProfile(profile);let path='';try{path=new URL(row?.url||'').pathname.split('/').filter(Boolean).at(-1)||'';}catch{}
 const text=[row?.title,path,row?.contentType].join(' ').toLowerCase().replace(/[’']/g,'').replace(/[_-]/g,' ');
 if(/\b(?:privacy|cookie|cookies|terms|policy|cart|checkout|account|login|register|password|thank you|unsubscribe|admin|dashboard|members only|private)\b/.test(text))return '';
 if(p.customSettings){const q=p.customSettings,hit=q.offers.find(v=>text.includes(v.toLowerCase()));if(hit)return hit+' promotion';}
 const rules={
  dtr:[[/\b(?:mentoring|coaching)\b/,'Mentoring'],[/\b(?:academy|course|courses|lessons|training|masterclass)\b/,'Education course'],[/\b(?:radio|mixcloud|broadcast)\b/,'Radio show'],[/\b(?:release|releases|album|remix|single)\b/,'Music release'],[/\b(?:merchandise|merch|clothing)\b/,'Merchandise'],[/\b(?:event|events|festivals|gigs)\b/,'Event']],
  music:[[/\b(?:mixing|mastering)\b/,'Mixing & mastering'],[/\b(?:workshop|workshops)\b/,'Production workshop'],[/\b(?:studio hire|studio rental|bookings)\b/,'Studio hire'],[/\b(?:recording|studio|vocal|session|sessions)\b/,'Recording session'],[/\b(?:academy|course|courses|lessons|training)\b/,'Education course'],[/\b(?:release|album|remix|single)\b/,'Music release'],[/\b(?:event|events|gigs)\b/,'Event']],
  hair:[[/\b(?:book|booking|appointments|consultation|consultations)\b/,'Appointments'],[/\b(?:before and after|transformations)\b/,'Before & after'],[/\b(?:shampoo|conditioner|haircare products)\b/,'New product'],[/\b(?:hair|colour|color|salon|styling|balayage|highlights|bridal|beauty|treatments|barber|cuts)\b/,'Salon service']],
  coffee:[[/\b(?:events|event|workshop|whats on)\b/,'Local event'],[/\b(?:seasonal|specials|limited menu)\b/,'Seasonal special'],[/\b(?:coffee|cafe|café|menu|brunch|bakes|bakery|cake|pastry|pastries|tea|teas|scones|lunch|breakfast)\b/,'Menu highlight']],
  property:[[/\b(?:valuation|valuations|appraisal|appraisals)\b/,'Valuation service'],[/\b(?:viewing|viewings|open house)\b/,'Open house'],[/\b(?:lettings|rental|rentals|to let)\b/,'Lettings promotion'],[/\b(?:market update|market report)\b/,'Market update'],[/\b(?:property|properties|estate|listing|listings|for sale)\b/,'Property listing']],
  retail:[[/\b(?:events|event|pop up)\b/,'Shop event'],[/\b(?:sale|offers|discounts)\b/,'Special offer'],[/\b(?:collection|collections|seasonal|gift guide)\b/,'Seasonal collection'],[/\b(?:new arrivals|new products|shop|store)\b/,'New arrivals']],
  online:[[/\b(?:restock|back in stock)\b/,'Restock'],[/\b(?:product guide|care guide|buying guide|how to use)\b/,'Product guide'],[/\b(?:collection|collections)\b/,'Collection launch'],[/\b(?:sale|offers|discounts)\b/,'Special offer'],[/\b(?:new arrivals|product launch|products|shop|store)\b/,'Product launch']],
  restaurant:[[/\b(?:takeaway|collection|order online|delivery menu)\b/,'Takeaway promotion'],[/\b(?:book a table|reserve|reservations|table bookings)\b/,'Other'],[/\b(?:events|event|private dining)\b/,'Event'],[/\b(?:seasonal|menu|food and drink|dishes|dining|brunch|lunch|dinner|sunday roast)\b/,'Seasonal menu'],[/\b(?:offers|specials)\b/,'Special offer']],
  pub:[[/\b(?:quiz|trivia)\b/,'Quiz night'],[/\b(?:live music|gig|gigs|bands)\b/,'Live music'],[/\b(?:events|event|whats on|entertainment)\b/,'Pub event'],[/\b(?:menu|food|dining|sunday roast|food and drink)\b/,'Food special']],
  services:[[/\b(?:availability|appointment|appointments|book a consultation)\b/,'Availability'],[/\b(?:case study|case studies|testimonials)\b/,'Customer story'],[/\b(?:services|service|consultation|consultations|repairs|installation|therapy|treatments|quotes)\b/,'Service promotion'],[/\b(?:events|event)\b/,'Event']],
  custom:[[/\b(?:events|event)\b/,'Event'],[/\b(?:offers|sale)\b/,'Special offer'],[/\b(?:services|service|appointments)\b/,'Service promotion'],[/\b(?:products|shop|collection|store)\b/,'Product promotion'],[/\b(?:announcement|news)\b/,'Announcement']]
 }[p.id]||[];
 return rules.find(([regex])=>regex.test(text))?.[1]||'';
}
function businessWebsiteIdeas(state,site,products=[]){
 if(!state?.businessProfile||!site?.home||!businessNativeShop(state,site.home,site.links))return [];
 const profile=businessProfile(state.businessProfile),p=businessPreset(profile);
 const types={
  dtr:{'Courses':'Education course','Events':'Event','Studio sessions':'Mentoring','Offers':'Merchandise'},
  music:{'Studio sessions':'Recording session','Bookings':'Studio hire','Services':'Recording session','Courses':'Education course','Events':'Event'},
  hair:{'Bookings':'Appointments','Services':'Salon service','Offers':'Special offer','Events':'Event'},
  coffee:{'Menu':'Menu highlight','Events':'Local event','Offers':'Seasonal special','Bookings':'Other'},
  property:{'Property listings':'Property listing','Valuations':'Valuation service','Bookings':'Open house','Services':'Valuation service'},
  retail:{'Shop':'New arrivals','Offers':'Special offer','Events':'Shop event'},
  online:{'Shop':'Product launch','Offers':'Special offer'},
  restaurant:{'Menu':'Seasonal menu','Bookings':'Other','Takeaway':'Takeaway promotion','Events':'Event','Offers':'Special offer'},
  pub:{'Events':'Pub event','Menu':'Food special','Bookings':'Other','Offers':'Food special'},
  services:{'Services':'Service promotion','Bookings':'Availability','Offers':'Other','Events':'Event'},
  custom:{'Services':'Service promotion','Shop':'Product promotion','Bookings':'Service promotion','Events':'Event','Offers':'Special offer'}
 }[profile.id]||{};
 const active=businessCampaignGroups(state).active,seen=new Set(),out=[];
 const local=url=>websiteSameScope(url,site.home)&&!!websiteLink(url,site.home);
 const add=(row,priority)=>{
  if(!local(row.link)||!row.title||seen.has(row.link)||!p.types.includes(row.type))return;
  // An existing promotion is useful, but not a recommendation to duplicate it.
  if(websiteCampaignMatches(row,active).length)return;
  seen.add(row.link);out.push({...row,priority});
 };
 for(const row of (Array.isArray(products)?products:[]).slice(0,24)){
  if(row.visibility!=='visible'||row.promotionReady!==true||!autopilotProduct(row))continue;
  const type=businessImportType(row.title,row.link,'Products',profile)||shopCampaignType(row.title),sale=row.onSale===true&&offsetDate(row.saleEndsOn||'',0)&&row.saleEndsOn>=today()&&row.saleEndsOn<=offsetDate(today(),7);
  add({...row,type,nativeProductId:nativeProductId(row.id),websiteIdeaKind:'product',reason:sale?'Shop reports a sale ending soon. Confirm current price and terms before using it.':'Shop reports a currently sellable product. Check price and availability before publishing.'},sale?0:3);
 }
 for(const row of (Array.isArray(site.links)?site.links:[]).slice(0,20)){
  const type=types[row.label];if(!type)continue;
  const title=websiteText(row.title||row.label,120);
  // These are destination pages, not proof of an individual event, menu item
  // or available appointment. The operator supplies actual promotional facts.
  const help=businessCampaignGuidance({businessType:profile.label,type})?.check||'Confirm the actual promotion and its public destination.';
  add({title,link:row.url,type,status:'publish',summary:'Public '+row.label.toLowerCase()+' page. '+help,websiteIdeaKind:'page',reason:'Published '+row.label.toLowerCase()+' page · '+help},1+Object.keys(types).indexOf(row.label)/20);
 }
 for(const row of (Array.isArray(site.pages)?site.pages:[]).slice(0,100)){
  if(!row||!local(row.url))continue;
  const title=websiteText(row.title,120),type=relevantWebsiteType({...row,title},profile);
  if(!title||!type)continue;
  const help=businessCampaignGuidance({businessType:profile.label,type})?.check||'Confirm the exact promotion and customer destination.';
  add({title,link:row.url,type,status:'publish',summary:'Public website content. '+help,websiteIdeaKind:'page',reason:'Relevant public '+(row.contentType==='post'?'post':'page or listing')+' found · '+help},2);
 }
 const sorted=out.sort((a,b)=>a.priority-b.priority),pages=sorted.filter(r=>r.websiteIdeaKind==='page'),items=sorted.filter(r=>r.websiteIdeaKind==='product');
 return pages.length&&items.length?[...pages.slice(0,4),...items.slice(0,Math.max(2,6-Math.min(4,pages.length)))].sort((a,b)=>a.priority-b.priority).slice(0,6):sorted.slice(0,6);
}
// Website-backed ideas need human confirmation before they become campaigns.
function weeklyWebsiteIdeas(state,site,products=[],planned=[]){
 const links=new Set(planned.map(r=>r.link).filter(Boolean)),ids=new Set(planned.map(r=>nativeProductId(r.productId)).filter(Boolean));
 return businessWebsiteIdeas(state,site,products).filter(r=>!links.has(r.link)&&(!r.nativeProductId||!ids.has(r.nativeProductId)));
}
function businessWebsiteTarget(value,source,home){
 const target=websiteTarget(value);if(!target)return null;
 for(const root of [websiteBase(source),websiteBase(home)].filter(Boolean)){
  const candidate=websiteTarget(root);if(!candidate||candidate.kind==='shop'||candidate.kind==='product'||!websiteSameScope(target.link,root))continue;
  if(target.link===root)return {...target,kind:'site',slug:'',preferredBase:root!==target.base?root:''};
  if(root!==target.base&&!target.preferredBase)return {...target,preferredBase:root};
 }
 return target;
}
function businessImportCollections(profile,target,choice='Auto'){
 if(choice!=='Auto')return [choice];
 if(target.kind==='shop'||target.kind==='product')return ['Products'];
 const p=profile&&businessProfile(profile);
 if(p?.customSettings&&['Services','Events or membership'].includes(p.customSettings.model))return ['Pages','Posts'];
 if(!p||p.id==='dtr'||['retail','online','custom'].includes(p.id))return ['Products','Pages','Posts'];
 return ['Pages','Posts'];
}
function businessImportType(title,link,collection,profile){
 const p=profile&&businessProfile(profile);
 if(!p||p.id==='dtr')return '';
 const t=(String(title||'')+' '+String(link||'')).toLowerCase();
 const product=collection==='Products';
 if(p.customSettings){const offer=p.customSettings.offers.find(v=>t.includes(v.toLowerCase()));if(offer)return offer+' promotion';}
 const rules={
  music:[[/mixing|mastering/,'Mixing & mastering'],[/workshop/,'Production workshop'],[/studio.hire|studio.rental|book.studio/,'Studio hire'],[/recording.session|vocal.recording|recording.service/,'Recording session']],
  hair:[[/book|appointment|availability/,'Appointments'],[/before.*after/,'Before & after'],[/product|shampoo|conditioner|serum/,'New product']],
  coffee:[[/event/,'Local event'],[/seasonal/,'Seasonal special'],[/menu|dish|coffee|cake/,'Menu highlight']],
  property:[[/valuation/,'Valuation service'],[/viewing|open.house/,'Open house'],[/letting|rent/,'Lettings promotion'],[/market/,'Market update']],
  retail:[[/event/,'Shop event'],[/collection/,'Seasonal collection'],[/offer|sale/,'Special offer']],
  online:[[/guide/,'Product guide'],[/restock/,'Restock'],[/collection/,'Collection launch'],[/offer|sale/,'Special offer']],
  restaurant:[[/takeaway/,'Takeaway promotion'],[/event/,'Event'],[/menu/,'Seasonal menu'],[/offer|special/,'Special offer']],
  pub:[[/quiz/,'Quiz night'],[/live.music|live-music/,'Live music'],[/event/,'Pub event'],[/menu|food/,'Food special']],
  services:[[/availability|book|appointment/,'Availability'],[/event/,'Event'],[/case.study|testimonial/,'Customer story']],
  custom:[[/event/,'Event'],[/offer/,'Special offer'],[/service|book/,'Service promotion']]
 };
 const match=(rules[p.id]||[]).find(([pattern])=>pattern.test(t));
 if(match)return match[1];
 if(p.id==='music')return ''; // retain release/product classification for other music content
 const fallback={hair:product?'New product':'Salon service',coffee:'Menu highlight',property:'Property listing',retail:'Product launch',online:'Product launch',restaurant:'Dish highlight',pub:'Other',services:'Service promotion',custom:product?'Product promotion':'Other'};
 return fallback[p.id]||'Other';
}
function websiteTypes(payload){
 if(!payload||typeof payload!=='object'||Array.isArray(payload))return [];
 return Object.values(payload).filter(t=>t?.rest_namespace==='wp/v2'&&websiteCustomCollection(t.rest_base)&&!['posts','pages','products','product','attachments','attachment'].includes(t.rest_base)&&websiteText(t.name,50)).slice(0,3).map(t=>({collection:'Custom content',custom:t.rest_base,label:websiteText(t.name,50)}));
}
function websitePage(value){const p=Number(value);return Number.isSafeInteger(p)?Math.max(1,Math.min(100,p)):1;}
function websiteTotalPages(value){const s=String(value??'').trim();return /^[0-9]{1,10}$/.test(s)?Math.min(100,Number(s)):null;}
function websiteEndpoint(base,collection,query='',custom='',slug='',plain=false,page=1){
 const b=websiteBase(base),path=collection==='Custom content'?(websiteCustomCollection(custom)?'wp/v2/'+custom:''):Object.prototype.hasOwnProperty.call(websiteCollections,collection)?websiteCollections[collection]:'';
 if(!b||!path)return '';
 const u=new URL(plain?b:'wp-json/'+path,b);if(plain)u.searchParams.set('rest_route','/'+path);u.searchParams.set('per_page','12');
 if(collection==='Products'){u.searchParams.set('_fields','id,name,permalink,short_description,description,images,is_in_stock');if(!slug){u.searchParams.set('catalog_visibility','visible');u.searchParams.set('page',String(websitePage(page)));}}
 else{u.searchParams.set('status','publish');u.searchParams.set('_embed','wp:featuredmedia');u.searchParams.set('_fields','id,title,excerpt,link,status,_links,_embedded');}
 if(/^[a-z0-9_-]{1,200}$/i.test(slug))u.searchParams.set('slug',slug);
 else if(String(query).trim())u.searchParams.set('search',String(query).trim().slice(0,100));return u.href;
}
function websiteText(value,max=300){
 const raw=String(typeof value==='string'?value:'').slice(0,16000).replace(/<[^>]*>/g,' ').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(all,code)=>{
 const k=code.toLowerCase();if(k[0]==='#'){const n=k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):' ';}
 return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '}[k]||' ';
 });return raw.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
}
function websiteLink(value,base,external=false){
 try{const u=new URL(String(value||'')),b=new URL(base);if(u.protocol!=='https:'||u.username||u.password||u.port||(!external&&u.origin!==b.origin)||!websiteBase(u.origin))return '';return u.href.length<=1000?u.href:'';}catch{return '';}
}
// Native product IDs are scoped to this WordPress workspace. External catalogue IDs are not comparable.
function nativeProductId(value){return Number.isSafeInteger(value)&&value>0?value:0;}
function websiteCampaignMatches(source,campaigns=[]){
 const productId=nativeProductId(source?.nativeProductId),link=typeof source?.link==='string'?source.link:'';
 return (Array.isArray(campaigns)?campaigns:[]).filter(c=>{
  const savedId=nativeProductId(c?.nativeProductId);
  if(productId&&savedId)return productId===savedId;
  return !!(link&&c?.link===link);
 });
}
function shopStoredLink(value){
 if(typeof value!=='string'||!value||value.length>1000)return '';
 try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password&&url.href.length<=1000?url.href:'';}catch{return '';}
}
// Only recognise our exact local social tag shape. Other query parameters
// can change a destination's meaning and are never silently removed.
function shopTaggedBase(value){
 const stored=shopStoredLink(value);if(!stored)return '';
 const u=new URL(stored),p=u.searchParams;
 if(u.protocol!=='https:'||u.hash||[...p].length!==3||!['facebook','instagram','tiktok'].includes(p.get('utm_source'))||p.get('utm_medium')!=='social'||!/^dtrms-[a-f0-9]{32}$/.test(p.get('utm_campaign')||''))return '';
 u.search='';return u.href;
}
function shopLinkHistory(campaign,nextLink){
 if(!nativeProductId(campaign?.nativeProductId))return [];
 const current=shopStoredLink(nextLink),previous=shopStoredLink(campaign.link);
 const list=[...(Array.isArray(campaign.shopLinkHistory)?campaign.shopLinkHistory:[]),previous].map(shopStoredLink).filter(x=>x&&x!==current);
 return [...new Set(list)].slice(-20);
}
function shopDraftLinkIssues(campaign,nextLink=campaign?.link){
 if(!nativeProductId(campaign?.nativeProductId))return [];
 const old=new Set(shopLinkHistory(campaign,nextLink)),out=[];
 if(!old.size)return out;
 for(const d of Array.isArray(campaign.drafts)?campaign.drafts:[]){
  if(!promotionProfile(d?.kind)||typeof d.id!=='string')continue;
  const matched=new Set(),isOld=link=>old.has(link)||old.has(shopTaggedBase(link));
  const destination=shopStoredLink(d.post?.postLink);if(isOld(destination))matched.add(destination);
  for(const token of String(publicCaption(d)||'').match(/https?:\/\/[^\s<>"']+/gi)||[]){
   const exact=shopStoredLink(token),trimmed=shopStoredLink(token.replace(/[.,;!?\])}]+$/g,''));
   if(isOld(exact))matched.add(exact);else if(isOld(trimmed))matched.add(trimmed);
  }
  if(matched.size)out.push({id:d.id,kind:d.kind,links:[...matched],destination:isOld(destination)});
 }
 return out;
}
function shopLinkReview(campaign,product){
 const id=nativeProductId(campaign?.nativeProductId);
 if(!id||id!==nativeProductId(product?.id)||!['publish','private','draft','pending','future'].includes(product.status))return null;
 const unavailable=product.status!=='publish'||product.passwordProtected===true;
 const saved=typeof campaign.link==='string'?campaign.link:'';
 let link='';
 if(!unavailable){
  try{const url=new URL(product.link);if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>1000)return null;link=url.href;}catch{return null;}
 }
 const affected=shopDraftLinkIssues(campaign,link).length;
 return {id,link,saved,changed:link!==saved,unavailable,hidden:product.visibility==='hidden',protected:product.passwordProtected===true,affected};
}
function shopCampaignType(title){
 const text=String(title||'').toLowerCase();
 if(/\b(?:mug|mugs|beanie|beanies|hoodie|hoodies|t[ -]?shirt|t[ -]?shirts|cap|caps|sticker|stickers|clothing|merchandise)\b/.test(text))return 'Merchandise';
 if(/\b(?:mentoring|mentorship|mentor|coaching)\b/.test(text))return 'Mentoring';
 if(/\b(?:course|courses|academy|workshop|workshops|training|masterclass)\b/.test(text))return 'Education course';
 return 'Merchandise';
}
function websiteItems(payload,collection,base,profile){
 if(!Array.isArray(payload)||!websiteBase(base)||!(collection==='Custom content'||Object.prototype.hasOwnProperty.call(websiteCollections,collection)))return [];
 const products=collection==='Products',out=[],seen=new Set();
 for(const v of payload.slice(0,12)){
  if(!v||typeof v!=='object'||!Number.isInteger(v.id)||v.id<1||seen.has(v.id)||(!products&&(v.status!=='publish'||v.excerpt?.protected)))continue;
  const title=websiteText(products?v.name:v.title?.rendered,120),link=websiteLink(products?v.permalink:v.link,base);
  if(!title||!link)continue;seen.add(v.id);
  const summary=websiteText(products?v.short_description||v.description:v.excerpt?.rendered,500),image=websiteLink(products?v.images?.[0]?.src:v._embedded?.['wp:featuredmedia']?.[0]?.source_url,base,true);
  const hint=(title+' '+new URL(link).pathname).toLowerCase(),type=businessImportType(title,link,collection,profile)||(products?shopCampaignType(title):/\b(?:radio|podcast|mixcloud)\b/.test(hint)?'Radio show':/\b(?:course|academy|education|training)\b/.test(hint)?'Education course':/\bmentor(?:ing|ship)?\b/.test(hint)?'Mentoring':/\b(?:release|releases|single|album|ep)\b/.test(hint)?'Music release':'Other');
  const small=products?websiteLink(v.images?.[0]?.thumbnail,base,true):'',thumbnail=small||image;
  const proof=(kind)=>{const value=products?v.images?.[0]?.[kind+'_proof']:v._embedded?.['wp:featuredmedia']?.[0]?.source_url_proof;return /^[a-f0-9]{64}$/.test(value||'')?value:'';};
  out.push({id:v.id,title,link,summary,image,thumbnail,imageProof:proof('src'),thumbProof:proof(small?'thumbnail':'src'),type,inStock:products&&typeof v.is_in_stock==='boolean'?v.is_in_stock:undefined});
 }return out;
}
function marketingDate(value,day=today()){
 const q=String(value||'').toLowerCase(),iso=q.match(/\b\d{4}-\d{2}-\d{2}\b/);if(iso)return offsetDate(iso[0],0);
 if(!offsetDate(day,0))return '';
 if(/\b(?:day after tomorrow)\b/.test(q))return offsetDate(day,2);
 if(/\btomorrow\b/.test(q))return offsetDate(day,1);
 if(/\btoday\b/.test(q))return day;
 const weekday=q.match(/\bnext (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
 if(!weekday)return '';
 const days=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'],current=new Date(day+'T12:00:00Z').getUTCDay(),delta=(days.indexOf(weekday[1])-current+7)%7||7;
 return offsetDate(day,delta);
}
function marketingCampaignPlan(c,requested=[],prefs={},day=today()){
 if(!offsetDate(day,0)||!offsetDate(c?.date||'',0))return [];
 const preferred=creationDefaults(prefs).platforms;
 const kinds=batchPlatforms.filter(k=>requested.includes(k));
 if(!kinds.length)return [];
 const social=kinds.filter(k=>k!=='TikTok video'),video=kinds.includes('TikTok video'),future=c.date>day,past=c.date<day,rows=[];
 const add=(label,phase,date,platforms)=>{if(platforms.length)rows.push({label,phase,date,platforms});};
 const guidance=businessCampaignGuidance(c);
 if(future)add(guidance?'Preview':'Teaser',instagramPhases[0],[day,offsetDate(c.date,-7)].sort().at(-1),social.length?social.filter(k=>k!=='Instagram / Facebook Story').length?social.filter(k=>k!=='Instagram / Facebook Story'):social:kinds);
 add(guidance?'Main promotion':past?'Available now':'Launch day',instagramPhases[1],past?day:c.date,kinds);
 add('Follow-up',instagramPhases[2],offsetDate(past?day:c.date,3),video?['TikTok video']:social.filter(k=>k==='Instagram post'||k==='Facebook post').slice(0,1).concat(social.every(k=>k==='Instagram / Facebook Story')?social:[]));
 return rows;
}
function marketingCampaignPlatforms(type,requested=[],prefs={}){
 const selected=batchPlatforms.filter(k=>requested.includes(k));if(selected.length)return selected;
 const saved=creationDefaults(prefs).platforms;if(saved.length)return saved;
 return /music|radio|artist/i.test(type||'')?batchPlatforms.slice():batchPlatforms.filter(k=>k!=='TikTok video');
}
function marketingCampaignDrafts(c,brand,requested,prefs,day=today()){
 return marketingCampaignPlan(c,requested,prefs,day).flatMap(row=>promotionBatch(c,brand,{kinds:row.platforms,date:row.date,phase:row.phase,label:row.label,audience:c.audience||'',defaults:prefs}));
}
function marketingCampaignMatches(value,campaigns=[]){
 const q=String(value||'').trim().slice(0,500).toLowerCase().replace(/[’‘]/g,"'");
 const names=(Array.isArray(campaigns)?campaigns:[]).filter(c=>{const name=String(c.name||'').trim().toLowerCase().replace(/[’‘]/g,"'");if(name.length<2)return false;const i=q.indexOf(name);return i>=0&&(!i||!/[a-z0-9]/.test(q[i-1]))&&!/[a-z0-9]/.test(q[i+name.length]||'');}).sort((a,b)=>b.name.length-a.name.length);
 return names.filter(c=>!names.some(a=>a!==c&&a.name.length>c.name.length&&a.name.toLowerCase().includes(c.name.toLowerCase())));
}
function contextualMarketingIntent(value,campaigns=[],contextId='',day=today()){
 const plan=marketingIntent(value,campaigns,day);
 // Use context only for an explicitly opened campaign guide, never to resolve
 // conflicting named campaigns or a request that names an unknown destination.
 if(plan.campaignId||!['create','reuse','research','results','resume'].includes(plan.intent)||!campaigns.some(c=>c.id===contextId)||marketingCampaignMatches(value,campaigns).length)return plan;
 const q=String(value||'').trim();
 if(/\b(?:another|different|other|new)\s+(?:campaign|release|artist)\b/i.test(q))return plan;
 if(/\b(?:for|about|on|of)\s+(?!this\b|my\b|the\b|our\b|facebook\b|instagram\b|tiktok\b|stories\b|a\b|an\b)[\w"“]/i.test(q))return plan;
 return {...plan,campaignId:contextId};
}
// Autopilot is an advisory, bounded draft planner. It never books publication.
function autopilotRequest(value,campaigns=[],day=today()){
 const q=String(value||'').trim().toLowerCase().replace(/[’‘]/g,"'");
 if(!offsetDate(day,0)||marketingRestricted(q))return null;
 const matches=marketingCampaignMatches(q,campaigns),type=/\b(?:mentoring|mentorship|coaching)\b/.test(q)?'Mentoring':/\b(?:merchandise|merch|clothing)\b/.test(q)?'Merchandise':/\b(?:course|courses|education|academy)\b/.test(q)?'Education course':'';
 const products=/\b(?:products?|shop|woocommerce|merchandise|merch|mentoring|courses?)\b/.test(q);
 const weekly=/\b(?:autopilot|weekly (?:marketing|promotion|plan)|(?:this|next) week(?:'s)? (?:marketing|promotion|posts|campaign)|(?:plan|prepare) (?:my |the |next |this )?week|week's worth of posts|what haven't we promoted recently)\b/.test(q);
 const twoWeeks=/\b(?:next|coming) two weeks\b/.test(q);
 if(/\b(?:next month(?:'s)?|monthly (?:marketing|plan|promotion)|plan my marketing month)\b/.test(q)&&/\b(?:plan|marketing|promote|promotions?|prepare|posts|campaigns?)\b/.test(q)){
  const first=offsetDate(day.slice(0,8)+'01',32).slice(0,8)+'01';
  const after=offsetDate(first,32).slice(0,8)+'01';
  return {start:first,days:Number(offsetDate(after,-1).slice(-2)),monthly:true,type,products,ids:matches.map(c=>c.id)};
 }
 if(!weekly&&!(twoWeeks&&(matches.length||type||products)))return null;
 const start=/\bnext week(?:'s)?\b/.test(q)?offsetDate(day,((8-new Date(day+'T12:00:00Z').getUTCDay())%7)||7):day;
 return {start,days:twoWeeks?14:7,type,products,ids:matches.map(c=>c.id)};
}
function autopilotProduct(p){
 if(!p||!nativeProductId(p.id)||p.status!=='publish'||!['visible','hidden','catalog','search'].includes(p.visibility)||p.passwordProtected!==false||p.inStock!==true||p.promotionReady===false||p.stockStatus&&p.stockStatus!=='instock'||typeof p.title!=='string'||!p.title.trim())return false;
 try{const u=new URL(p.link);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=1000;}catch{return false;}
}
// Local, platform-specific drafts from verified catalogue data. No AI calls or offer claims.
function dexCaption(value,title,phase){
 const clean=cleanAICaption(value,'Instagram post',phase);
 if(!clean||clean.length>600||!clean.toLowerCase().includes(title.toLowerCase())||/[$£€%]|\b(?:sale|discount|offer|free|limited|guaranteed|save|hurry|exclusive|only|sold out|link|bio|click|tap|www)\b|[<>@]|\w\.\w{2,}\b/i.test(clean))return null;
 return clean;
}
function autopilotDrafts(c,brand,values,product){
 // Only the one-post weekly recommendation uses the reviewed campaign date
 // as a timing commitment. Ordinary plans and shop promotion are unchanged.
 const launch=offsetDate(c.date,0),post=offsetDate(values.date,0);
 const timed=values.weeklyRecommendation===true&&!product&&launch&&post;
 const followUp=timed&&post>launch;
 const sector=businessCampaignGuidance(c),sectorEvent=sector&&/event|open house|live music|quiz night/i.test(c.type||'');
 const eventDay=timed&&post===launch&&!sector&&weeklyEventType(c.type);
 const drafts=promotionBatch(c,brand,followUp?{...values,phase:'After launch'}:values);
 if(!autopilotProduct(product)){
  if(followUp&&(weeklyEventType(c.type)||sectorEvent)){
   const message=weeklyEventFollowUpText(c);
   for(const d of drafts){
    d.post.postLink='';
    if(d.kind==='TikTok video'){
     d.text='0–3 seconds • HOOK\nShow the event title.\n\n'+'3–10 seconds • PREVIEW\nUse only a real highlight you have permission to share.\n\n'+'10–15 seconds • CALL TO ACTION\nAsk what people would like to see next.';
     d.videoCaption=message;
     d.videoApproved=false;
    }else d.text=message;
   }
  }else if(eventDay){
   const title=String(c.name||'The event').trim().slice(0,120)||'The event';
   const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(launch+'T12:00:00Z'));
   for(const d of drafts){
    const link=d.post.postLink,heading=title+'\n\n'+date+'.';
    if(d.kind==='TikTok video'){
     d.text='0–3 seconds • HOOK\nShow the event title and date.\n\n3–10 seconds • PREVIEW\nUse a relevant photo or clip you have permission to share.\n\n10–15 seconds • CALL TO ACTION\nShow confirmed details for how to join, if available.';
     d.videoCaption=heading+'\n\nWill you be joining us?';
     d.videoApproved=false;
    }else if(d.kind==='Instagram / Facebook Story'){
     d.text=title+'\n'+date+'\nSee you there?';
    }else{
     d.text=heading+'\n\n'+(d.kind==='Facebook post'&&link?'Event details: '+link:'Will you be joining us?');
    }
   }
  }
  return drafts;
 }
 const title=websiteText(product.title,120),business=isBusinessCampaign(c),type=business?c.type:shopCampaignType(title),b=websiteText(brand||'Dark Trooper Recordings',120);
 const topic=type==='Mentoring'?'Explore the mentoring programme and see if it is right for you.':type==='Education course'?'Explore the course details and what you can learn.':'Take a closer look at the product and shop details.';
 const tags=business?'#IndependentBusiness':type==='Mentoring'?'#MusicMentoring #IndependentMusic':type==='Education course'?'#MusicEducation #IndependentMusic':'#Merchandise #IndependentMusic';
 for(const d of drafts){
  const o=d.post=promotionOptions(c,{post:{...d.post,postLink:product.link,postAlt:title,postImageBrief:'Promotional artwork for '+title+' from '+b+'. Bold brand-led design, no invented product appearance or lettering.'}},d.kind);
  if(sector){d.text=businessPublicCaption({...c,name:title},b,d.kind,o);if(d.kind==='TikTok video'){d.videoCaption=d.text.split(/\n\nCaption: \s*/).at(-1);d.videoApproved=false;}continue;}
  const hook=o.postTone==='Professional'?'Explore '+title:o.postTone==='Friendly'?'Take a look at '+title:'Discover '+title;
  const intro=hook+' from '+b+'.';
  if(d.kind==='Instagram / Facebook Story'){d.text=title+'\n'+(type==='Mentoring'?'Explore mentoring':type==='Education course'?'Explore the course':'Explore the product')+'\nFind out more.';}
  else if(d.kind==='TikTok video'){
   d.text='0–3 seconds • HOOK\nShow the actual '+title+'.\n\n3–10 seconds • PREVIEW\nUse cleared product footage or a product photo.\n\n10–15 seconds • CALL TO ACTION\nShow the product name and a profile call to action.';
   d.videoCaption=[intro,topic,'Find out more via our profile.',tags].join('\n\n');d.videoApproved=false;
  }else{d.text=[intro,topic,promotionCTA(d.kind,o,c),tags].join('\n\n');}
 }
 return drafts;
}
// Only reorder comparable, already eligible campaigns within their existing priority.
function dexRankResults(candidates,campaigns,day){
 const groups=new Map(),byId=new Map(campaigns.map(c=>[c.id,c]));
 candidates.forEach((row,index)=>{
  if(!row.campaignId||row.priority<2||(row.visibility&&row.visibility!=='visible'))return;
  const c=byId.get(row.campaignId),baseline=c&&learningBaseline(c,day);
  if(!baseline||baseline.metric!=='clicks'||baseline.spend===null||baseline.to<offsetDate(day,-180)||c.date>=day)return;
  const {views,clicks,ctr}=metrics(c.results);
  if(ctr===null||views<100||!Number.isInteger(views)||!Number.isInteger(clicks))return;
  const key=JSON.stringify([row.priority,c.type,c.goal||'',baseline.source.toLowerCase(),baseline.spend,baseline.startOffset,baseline.endOffset]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({row,index,ctr,clicks,views});
 });
 for(const group of groups.values()){
  if(group.length<3)continue;
  const best=group.reduce((a,b)=>a.ctr>b.ctr?a:b);
  if(group.some(item=>item!==best&&item.ctr===best.ctr))continue;
  best.row.reason+=' · Highest outbound click rate of '+group.length+' similar campaigns ('+best.clicks+' clicks from '+best.views+' impressions)';
  for(let i=group.indexOf(best);i>0;i--)candidates[group[i].index]=group[i-1].row;
  candidates[group[0].index]=best.row;
 }
}
function autopilotPlan(campaigns=[],products=[],records=[],options={},prefs={},day=today()){
 const start=offsetDate(options.start||day,0),monthly=options.monthly===true&&[28,29,30,31].includes(options.days),days=monthly?options.days:options.days===14?14:7,end=offsetDate(start,days-1);
 if(!start||start<day||!end)return [];
 const ids=Array.isArray(options.ids)?options.ids:[],eligible=products.filter(autopilotProduct),all=Array.isArray(campaigns)?campaigns:[],recent=offsetDate(start,-7);
 const exact=options.exactDay==null?'':offsetDate(options.exactDay,0);
 if(options.exactDay!=null&&(!exact||exact<start||exact>end||ids.length!==1))return [];
 const rows=publishingRows(all,records),dateFor=r=>localDay(r.due)||r.suggested||r.manualPublishedOn||'',occupied=new Set();
 for(const r of rows){const d=dateFor(r);if(d>=start&&d<=end)occupied.add(d+'|'+(publishingPlatformKeys[r.kind]||r.kind));}
 const recentCampaign=c=>rows.some(r=>r.campaign===c.id&&(!dateFor(r)&&!['published','marked','manualDone'].includes(r.status)||dateFor(r)>=recent&&dateFor(r)<=end));
 const history=new Map(),blocked=new Set();
 for(const c of all){
  const id=nativeProductId(c.nativeProductId)||products.find(p=>p.link&&p.link===c.link)?.id;
  if(!id)continue;
  if(recentCampaign(c))blocked.add(id);
  for(const r of rows){
   if(r.campaign!==c.id)continue;
   const d=dateFor(r);
   if(d&&d<start&&d>(history.get(id)||''))history.set(id,d);
  }
 }
 const candidates=[];
 const profile=options.businessProfile?businessProfile(options.businessProfile):null;
 for(const c of all){
  if(profile&&!ids.length&&!options.weekPick){
   if(!currentBusinessCampaign({businessProfile:profile,brand:options.brandName},c))continue;
  }
  if(ids.length&&!ids.includes(c.id)||options.type&&c.type!==options.type||options.products&&!nativeProductId(c.nativeProductId)&&!['Merchandise','Mentoring','Education course'].includes(c.type))continue;
  if(!offsetDate(c.date,0)||c.date>end||recentCampaign(c)||c.drafts?.length>=100||!c.name)continue;
  const id=nativeProductId(c.nativeProductId),linked=products.find(p=>id?nativeProductId(p.id)===id:!!p.link&&p.link===c.link);
  if(options.shopQuery&&!autopilotProduct(linked))continue;
  if((id||linked||!isBusinessCampaign(c)&&!businessCampaignGuidance(c)&&['Merchandise','Mentoring','Education course'].includes(c.type))&&(!autopilotProduct(linked)||linked.link!==c.link))continue;
  candidates.push({key:'campaign:'+c.id,campaignId:c.id,productId:linked?.id||0,visibility:linked?.visibility||'',title:c.name,type:c.type,link:c.link||'',release:c.date,reason:c.date>=start?'Upcoming campaign':'No dated promotion in the recent planning window',priority:c.date>=start?0:2,capacity:100-(c.drafts?.length||0)});
 }
 if(!ids.length&&all.length<100){
  for(const p of eligible){
   const type=businessImportType(p.title,p.link,'Products',profile)||shopCampaignType(p.title);
   if(options.type&&type!==options.type||websiteCampaignMatches({...p,nativeProductId:p.id},all).length)continue;
   candidates.push({key:'product:'+p.id,campaignId:'',productId:p.id,visibility:p.visibility,title:p.title,type,link:p.link,release:'',reason:p.onSale?'Available shop product currently on sale; verify offer details':'Available shop product without a saved campaign',priority:p.onSale?1:3,capacity:4});
  }
 }
 for(let i=candidates.length-1;i>=0;i--){
  const c=candidates[i],p=eligible.find(p=>p.id===c.productId);
  if(!p)continue;
  if(blocked.has(p.id)){candidates.splice(i,1);continue;}
  if(c.priority===0)continue;
  const last=history.get(p.id),created=offsetDate(p.createdOn||'',0);
  const saleEnd=offsetDate(p.saleEndsOn||'',0);
  if(p.onSale&&(!saleEnd||saleEnd>=start)){
   c.priority=1;c.reason=saleEnd?'Offer ends '+saleEnd+' · verify before posting':'On sale now · verify the offer before posting';
   c.offerUntil=saleEnd;
  }else if(created&&created<=day&&created>=offsetDate(start,-14)){
   c.priority=1.5;c.reason='Added to the shop in the last two weeks';
  }else{
   c.priority=last?3:2;
   c.reason=last?'Last recorded promotion '+last:'No dated promotion recorded for this product';
  }
 }
 candidates.sort((a,b)=>a.priority-b.priority||(history.get(a.productId)||'').localeCompare(history.get(b.productId)||'')||(a.release||end).localeCompare(b.release||end)||String(a.title).localeCompare(String(b.title)));
 dexRankResults(candidates,all,day);
 const plan=[],seen=new Set();let newCount=0;
 const target=Math.min(8,new Set(candidates.map(c=>c.productId||c.key)).size);
 const usedTypes=new Map();
 if(monthly){
  const ranked=candidates.map(c=>{
   const group=c.visibility&&c.visibility!=='visible'?'optional':c.release>=start?'launch':c.type;
   const rank=usedTypes.get(group)||0;usedTypes.set(group,rank+1);
   return {c,rank:group==='launch'?-1:group==='optional'?1000+rank:rank};
  }).sort((a,b)=>a.rank-b.rank);
  candidates.splice(0,candidates.length,...ranked.map(r=>r.c));
 }
 for(const c of candidates){
  if(seen.has(c.key)||c.productId&&seen.has('product-id:'+c.productId)||!c.campaignId&&all.length+newCount>=100)continue;
  const requested=batchPlatforms.filter(k=>Array.isArray(options.platforms)&&options.platforms.includes(k));
  const preferred=creationDefaults(prefs).platforms;
  // Default to two text/image channels unless the user has chosen other platforms.
  const baseKinds=requested.length?requested:preferred.length?preferred:['Facebook post','Instagram post'];
  const kinds=[...new Set([...baseKinds,...(options.vertical===true?['Instagram / Facebook Story','TikTok video']:[])])].slice(0,c.capacity);
  if(!kinds.length)continue;
  let slot='',slots=exact?[exact]:[];
  if(!exact)for(let i=0;i<days;i++)slots.push(offsetDate(start,i));
  if(monthly){
   const preferredDay=slots[Math.floor(plan.length*days/target)];
   const distance=d=>Math.abs(Number(d.slice(-2))-Number(preferredDay.slice(-2)));
   slots.sort((a,b)=>distance(a)-distance(b));
  }
  if(!exact&&c.release>=start&&c.release<=end)slots=[c.release,...slots.filter(d=>d!==c.release)];
  for(const d of slots){if(c.offerUntil&&d>c.offerUntil)continue;if(kinds.every(k=>!occupied.has(d+'|'+(publishingPlatformKeys[k]||k)))){slot=d;break;}}
  if(!slot)continue;
  for(const k of kinds)occupied.add(slot+'|'+(publishingPlatformKeys[k]||k));
  plan.push({...c,date:slot,platforms:kinds,phase:c.release&&slot<c.release?instagramPhases[0]:instagramPhases[1]});seen.add(c.key);if(c.productId)seen.add('product-id:'+c.productId);if(!c.campaignId)newCount++;
  if(plan.length>=(monthly?8:5))break;
 }
 return monthly?plan.sort((a,b)=>a.date.localeCompare(b.date)):plan;
}
function marketingIntent(value,campaigns=[],day=today()){
 const raw=String(value||'').trim().slice(0,500),q=raw.toLowerCase().replace(/[’‘]/g,"'");
 const has=re=>re.test(q),platforms=batchPlatforms.filter(k=>k==='Facebook post'?has(/\bfacebook\b|\bfb\b/):k==='Instagram post'?has(/\binstagram\b|\binsta\b|\big\b/)&&!has(/\b(?:instagram|insta|ig)\s+stor(?:y|ies)\b/):k==='TikTok video'?has(/\btik\s*tok\b|\bmusic video\b|\bvideo\b/):has(/\bstor(?:y|ies)\b/));
 const matches=marketingCampaignMatches(raw,campaigns);
 const campaignId=matches.length===1?matches[0].id:'';
 const result=(intent,extra={})=>({intent,campaignId,platforms,...extra});
 if(!raw||marketingRestricted(raw))return result('unknown');
 if(has(/\b(?:failed|failure|error|not working|quota|problem|trouble)\b/))return result('help');
 const auto=autopilotRequest(raw,campaigns,day);if(auto)return result('autopilot',{autopilot:{...auto,platforms}});
 if(has(/\b(?:import|promote|use|find|fetch|bring)\b/)&&has(/\b(?:website|wordpress|woocommerce|web site)\b/))return result('website');
 if(has(/\b(?:reuse|repurpose|adapt|recycle|same post|another platform)\b/))return result('reuse');
 if(!platforms.length&&!campaignId&&has(/\b(?:what (?:should|can|could) i promote|what (?:should|can|could) we promote|(?:campaign|marketing|promotion) ideas|what to promote|suggest (?:something|an idea) to promote)\b/)&&!has(/\b(?:schedule|publish|queue|send|book)\b/))return result('ideas');
 if(has(/\b(?:new campaign|start a campaign|plan a campaign|create (?:a |my )?(?:marketing )?campaign|prepare (?:a |my )?(?:marketing )?campaign|new (?:music |drum and bass |drum & bass |jungle |dnb )?release|new radio show|new event)\b/)){
  const type=has(/\bradio\b/)?'Radio show':has(/\b(?:merchandise|merch)\b/)?'Merchandise':has(/\b(?:course|education)\b/)?'Education course':has(/\bmentoring\b/)?'Mentoring':has(/\bevent\b/)?'Event':has(/\bartist\b/)?'Artist':'Music release';
  const quoted=raw.match(/["“]([^"”]{1,120})["”]/),iso=raw.match(/\b\d{4}-\d{2}-\d{2}\b/);
  const genre=has(/\b(?:drum\s*(?:&|and|n)\s*bass|dnb)\b/)?'Drum & bass':has(/\bjungle\b/)?'Jungle':has(/\bbreakbeat\b/)?'Breakbeat':'';
  return result('new',{type,name:quoted?.[1]||'',date:marketingDate(raw,day),genre});
 }
 if(has(/\b(?:publish|schedule|queue|calendar|posting status|ready to post)\b/))return result('publishing');
 if(has(/\b(?:resume|continue|finish my promotion)\b/))return result('resume');
 if(has(/\b(?:results|analytics|performance|how did|review campaign)\b/))return result('results');
 if(has(/\b(?:find|research|discover|search for)\b/)&&has(/\b(?:dj|djs|creator|creators|influencer|influencers|contacts|radio|playlist|audience)\b/))return result('research');
 if(has(/\b(?:logo|media library|saved artwork|saved music|saved assets)\b/))return result('library');
 if(has(/\b(?:today|next|tasks|prioritise|prioritize|what should i do)\b/)&&!platforms.length)return result('daily');
 if(has(/\b(?:create|make|write|prepare|promote|promotion|post|video|caption)\b/)&&!has(/\b(?:don't|do not|not create|no post)\b/))return result('create');
 if(has(/\b(?:help|how do i|how to)\b/))return result('help');
 return result('unknown');
}
function marketingFollowup(previous,value,campaigns=[]){
 const q=String(value||'').trim().slice(0,500),next=marketingIntent(q,campaigns);
 if(!previous||marketingRestricted(q))return next;
 if(!['create','reuse','research','results'].includes(previous.intent))return next;
 // A new explicit request changes direction; short answers keep the current task.
 const explicit=/\b(?:create|make|write|prepare|promote|reuse|adapt|recycle|schedule|publish|find|research|results|analytics|help|new campaign|resume|continue)\b/i.test(q);
 if(explicit)return next;
 const normal=q.toLowerCase().replace(/[.!?]+$/,'').trim(),all=Array.isArray(campaigns)?campaigns:[];
 const exact=all.filter(c=>String(c.name||'').trim().toLowerCase()===normal),match=exact.length===1?exact[0].id:next.campaignId;
 const onlyPlatform=/^(?:(?:also|and|just|only|for|on|both|please)\s+)*(?:facebook|fb|instagram|insta|ig|tiktok|tik tok|stories|story|video)(?:[\s,]+(?:and|also|or|only|please|facebook|fb|instagram|insta|ig|tiktok|tik tok|stories|story|video))*$/i.test(normal);
 if(!match&&!onlyPlatform)return next;
 const replace=/\b(?:only|just)\b/i.test(q),platforms=onlyPlatform&&next.platforms.length?(replace?next.platforms:batchPlatforms.filter(k=>[...(previous.platforms||[]),...next.platforms].includes(k))):previous.platforms||[];
 return {...previous,campaignId:match||previous.campaignId||'',platforms};
}
function parseMarketingRoute(value,query,campaigns=[]){
 if(marketingRestricted(query))return null;
 let v;try{v=JSON.parse(String(value||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{return null;}
 const allowed=['create','reuse','research','results','new','daily','publishing','resume','library','help'];
 if(!v||Array.isArray(v)||typeof v!=='object'||Object.keys(v).some(k=>!['intent','platforms'].includes(k))||!allowed.includes(v.intent)||!Array.isArray(v.platforms)||v.platforms.length>4||v.platforms.some(k=>!batchPlatforms.includes(k)))return null;
 const local=marketingIntent(query,campaigns);
 return {...local,intent:v.intent,platforms:batchPlatforms.filter(k=>v.platforms.includes(k)||local.platforms.includes(k))};
}
const helpArticles=[{"id":"business-setup","group":"Getting started","title":"Set up your business and find campaign ideas","views":["home","settings","help","setup","campaigns"],"keywords":"business type wizard fresh salon cafe shop real estate ideas branding logo splash colours","intro":"Choose your business type to prepare a starting look, promotion choices and customer goals.","steps":["Open More → Guided setup, select your business tile and check the brand and website.","Choose a matching logo, colours and opening screen; review the publishing channels before finishing.","On Today, open Get campaign ideas, or ask Dex ‘What should I promote?’ Choose an idea and add real facts, a date and the platforms you want.","Return to More → Check my setup to see what remains. You can create drafts before connecting any publishing service."],"example":"A café can choose a menu highlight and prepare customer-facing posts with its real name, date and link.","note":"Ideas are suggestions, not verified offers or stock. No posts or emails are sent automatically."},{"id":"start","group":"Getting started","title":"Start your first campaign","views":["home","campaigns","plan","overview","studio"],"keywords":"begin new release goals budget practice training","intro":"Start with one real release, event or service. Use the simple publishing flow for posts, or the full campaign guide for research and results.","steps":["Open Today or Home and choose Create & publish. Select a saved campaign or Create a new campaign.","On your phone, name the campaign and choose what you are promoting. Open Link, date and topic to change the default date or add a link. Select Save campaign & choose platforms. You can also ask Dex to import a shop or page link if you want to start with website content.","Choose the platforms and prepare the posts. Return to Today to resume your saved promotion."],"example":"For a jungle EP, aim for 100 outbound release-link clicks rather than vague exposure.","note":"Practice campaign uses fictional data. No real publishing or external AI requests are made in practice mode."},{"id":"daily","group":"Everyday work","title":"What should I do today?","views":["daily","home"],"keywords":"tasks overdue checklist next action","intro":"Use the daily work list instead of opening every campaign.","steps":["Open My daily marketing tasks.","Review overdue work first and decide whether it is still relevant.","Open the recommended action and confirm completion only after doing or reviewing the actual activity."],"example":"Review a post two days before its suggested date; schedule it when approved.","note":"Publishing actions require loaded saved receipts. A task date is not a confirmed publishing time."},{"id":"research","group":"Campaign creation","title":"Find and review suitable contacts","views":["research","opportunities"],"keywords":"search tavily creator radio playlist submissions leads AI investigate shortlist","intro":"Find real sources and decide which are worth pursuing.","steps":["Start recommended research. Use free search links or optional web search.","Open original sources, save useful leads and review recommendations.","Shortlist suitable verified contacts; keep submission pages and background research separate."],"example":"A radio submission form may be useful even if it is not an individual creator contact.","note":"AI findings are suggestions, not verification. Public contact information is not consent."},{"id":"drafts","group":"Campaign creation","title":"Create and review a multi-platform promotion","views":["studio","batch","content"],"keywords":"instagram facebook stories tiktok draft package reuse caption links approval","intro":"Use one promotion group for the same release and audience across your chosen platforms.","steps":["Choose Create & publish, pick a campaign and tap the platform tiles you want. On the Studio front end, find Stories and TikTok under More formats. Choose Prepare my drafts to make drafts without publishing. Change the suggested timing, group name or audience only if needed. Or ask Dex to prepare a teaser, launch and follow-up plan.","Choose Prepare my drafts. Review the first recommended post: public wording, destination, artwork and finished video where required.","Choose Approve & publish to save and proceed to publishing, or Approve & save to review other platform drafts. Studio adapts untouched companion drafts. Each platform requires review; Save for later pauses the editor.","Return to Today and choose Resume my promotion, or open the group in Content. Preview & publish is offered for a ready individual post."],"example":"Prepare a teaser, release announcement and follow-up using current release information.","note":"Suggested dates are not bookings. Each post must be approved. Studio checks saved publishing records before sending."},{"id":"art","group":"Campaign creation","title":"Create and keep your artwork","views":["artwork","content"],"keywords":"image upload png design cloudflare AI export private storage","intro":"Use the free artwork designer, your own image or an optional generated background.","steps":["Open an individual post or Artwork Studio under additional tools. For a public WordPress item, use Import website content and select source artwork or upload the original after confirming permission.","Use the free campaign design, choose a colour theme, upload your own cleared image or generate an optional AI background. View larger artwork on mobile to check details. Restore previous artwork if a generated alternative is unsuitable.","Save the draft or artwork. Download the final image for use outside Studio. The editable image project can be imported into the artwork designer to edit its layers later."],"example":"Use portrait artwork for a feed post and a vertical cover for Stories.","note":"The editable project is not a social media image. Export a finished PNG for sharing. Workspace backups do not include private media bytes."},{"id":"video","group":"Campaign creation","title":"Create a free promotional video","views":["content","studio","batch"],"keywords":"tiktok reels short video mp3 wav clip music upload render audio reactive psychedelic cinematic footage automatic lightweight","intro":"Create a vertical promotional video with music-reactive cinematic scenes, your cover and optional real footage, using local rendering.","steps":["Open a TikTok video or Short video idea. Check the public caption and cover before continuing to video.","For a non-music business, choose Create without music, or upload an optional cleared track. For music campaigns, choose a track and listen to the suggested excerpt. Use advanced settings only if you need them.","Confirm usage rights, then choose Create my video automatically. AI creative direction is optional; free local recommendations work without it.","Keep Studio visible during rendering. Watch and listen to the actual video, check its public caption and approve before saving.","If you change artwork, creative settings or footage, create or import a replacement before approving again."],"example":"A 15-second drum & bass excerpt with psychedelic motion, release-art reveal and readable promotional ending.","note":"The local engine creates motion graphics and can use selected real clips; it does not generate new filmed footage. Auto selects a device profile; both output modes retain 720 × 1280."},{"id":"outreach","group":"Campaign creation","title":"Contact creators and record collaborations","views":["outreach"],"keywords":"message email follow up agreements budget permission brief","intro":"Prepare appropriate personal outreach without sending automatically.","steps":["Open a shortlisted contact and check preferences and platform rules.","Prepare and review a personal message or brief. Send it yourself only when appropriate.","Record actual replies, agreed fees, deliverables and follow-up dates."],"example":"Ask a suitable radio presenter about their stated submission process.","note":"Do not treat a public email as permission; honour opt-outs. No messages, agreements or payments are sent automatically."},{"id":"publish","group":"Publishing","title":"Schedule an approved post with Buffer","views":["publishing","content","studio","batch","settings"],"keywords":"buffer free API key schedule instagram facebook reels tiktok social publish","intro":"Use optional server-side scheduling when the selected account and format support it.","steps":["Connect Buffer once in Help & settings and check the account, permissions and plan.","Choose Approve & publish or open a saved approved post, then select Review & schedule. Studio automatically opens your only Buffer workspace; choose a workspace if several exist.","Choose the intended social account and delivery time. Review the exact caption and media, tick approval, and choose Send to Buffer. No second confirmation or draft save is needed.","Check the receipt in Calendar. For a mobile reminder, finish the post in the social app."],"example":"Schedule a release announcement for your chosen release time.","note":"A scheduling receipt is not proof of live publication. Provider plan, channel and media restrictions apply. Eligible Facebook Pages and Instagram business accounts can send artwork-only Stories via Buffer. Manual publishing is needed for stickers and other unsupported features."},{"id":"status","group":"Publishing","title":"A post is missing or publishing is uncertain","views":["publishing","batch","studio"],"keywords":"buffer error duplicate pending failed scheduled sending mobile reminder live status","intro":"Check the previous attempt before doing anything else.","steps":["Open Calendar and check saved publishing records.","Refresh an existing Buffer receipt when offered, or open Buffer directly and check the correct account.","If an earlier request was unconfirmed, do not submit another copy, even to another channel. Resolve the previous attempt first.","For a saved phone handover, open Check phone publication. Record publication only if the post is live, or choose I checked — not published only after verifying that it was not sent."],"example":"A mobile reminder may be marked sent even though the post still needs publication.","note":"Studio does not automatically resend uncertain posts. A manual confirmation is your record, not platform verification."},{"id":"story","group":"Publishing","title":"Publish a Story","views":["publishing","content","studio","batch"],"keywords":"instagram facebook story sticker download manual","intro":"Prepare approved vertical artwork, then choose direct Buffer publishing or manual phone sharing.","steps":["Create and approve a Story with vertical artwork.","For a connected Facebook Page or Instagram business account, use Buffer and confirm artwork-only publishing. Otherwise choose phone sharing; the finished file is already prepared.","For manual sharing, add optional stickers in the social app. If a photo picker interrupts sharing, dismiss it and recover the interrupted share in Studio. Check the live Story before recording or retrying."],"example":"Add a listen-now link sticker on release day.","note":"Manual publication is your confirmation, not independent platform verification."},{"id":"results","group":"Review and improve","title":"Record and compare campaign results","views":["review","performance"],"keywords":"analytics impressions clicks conversions cost spend metrics reporting experiment","intro":"Use real numbers and comparable reporting periods.","steps":["Open Review results and obtain platform reports.","Enter actual figures, source, dates and metric definitions. Leave unknown figures blank.","Record what worked and one improvement. Compare matching launch-relative periods using the experiment guide."],"example":"Compare outbound clicks in the first seven days of two similar releases.","note":"An increase does not prove your experiment caused it. Do not add overlapping figures together."},{"id":"weekly","group":"Review and improve","title":"Complete a weekly marketing review","views":["weekly","home"],"keywords":"weekly focus priorities launches review history","intro":"Choose one manageable priority for the coming week.","steps":["Open Weekly marketing review and check saved publishing records.","Review outstanding tasks, upcoming launches and recent reports.","Save one weekly focus; return to daily tasks to carry out the work."],"example":"Prepare next week's release assets and test a clearer opening line.","note":"Recording a weekly focus does not complete tasks."},{"id":"ai","group":"Troubleshooting","title":"AI unavailable, quota or rate limit","views":["setup","settings","content","studio","batch"],"keywords":"gemini groq cloudflare tavily 429 billing fallback credits API model","intro":"The free local guide remains available when optional AI services fail.","steps":["Optional AI shows generation progress and the provider/model. Writing uses an approved fallback where eligible. Artwork may try the next approved model after a definite model or quota rejection; Cloudflare account limits skip its other model. Pollinations requires confirmed free-credit eligibility. Uncertain responses stop rather than retry.","For a writing suggestion, read the result and choose Use suggestion or Keep my wording. For captions and artwork, review the generated content before approving or saving.","If the approved sequence cannot finish, continue with local tools or ask your administrator to check the provider allowance. Expand technical details only when troubleshooting."],"example":"If Gemini hits a rate limit, an eligible configured fallback may be tried within the approved sequence.","note":"Only enabled services are tried within the approved sequence. Local caps do not guarantee zero charges; failed or timed-out calls may consume allowance."},{"id":"save","group":"Troubleshooting","title":"Saving failed or a newer workspace exists","views":["settings","home","studio","batch"],"keywords":"save failed revision conflict unsaved recovery backup retry 409 reload","intro":"Keep this tab open until changes are confirmed.","steps":["Wait for All changes saved. If confirmation is missing, keep the tab open and choose Retry & continue when offered. A lost response may already have saved your work.","If your session expired, sign in again with your original account in a separate tab and choose Check my session. Do not switch accounts in an open workspace.","If a publishing check reports Your workspace has changed and all your changes are saved, choose Reload Studio. If you have unsaved changes or a save conflict, export a private backup and ask the administrator to reconcile changes first."],"example":"Retry an interrupted draft save rather than creating a second draft.","note":"JSON backups contain workspace data and media references, not the media itself. They are not a one-click restore. Do not reload an editor with unsaved work."},{"id":"media","group":"Troubleshooting","title":"Image, music or video will not upload or restore","views":["settings","content","artwork","studio","library","batch"],"keywords":"media storage limit file upload download missing private audio video mp4 webm","intro":"Keep original files and check library limits.","steps":["Check file type, size and available private storage. Retry a failed upload from the same editor.","If saved media cannot open, keep its references; export unsaved text and download any new media before reopening or deliberately replacing it.","Only clear unused media after saving and downloading important assets. Saved draft and favourite references remain protected."],"example":"Audio up to 40 MB; finished video or individual footage clip up to 16 MB; three footage clips up to 36 MB combined.","note":"Private storage: 100 images / 30 MB (5.5 MB per image) and 30 audio/video files / 160 MB per account. Browser and HTTPS requirements apply."},{"id":"backup","group":"Troubleshooting","title":"Back up the workspace and check system health","views":["settings","help"],"keywords":"export backup restore wordpress PHP health diagnostics credentials","intro":"Keep independent copies of important work.","steps":["Export the workspace JSON and keep it private; it can contain contact data and media references.","Download original media, final images, editable artwork projects and videos separately.","Open Help & settings > Backup & support to export the workspace. Ask your administrator to arrange full WordPress backups and run the system check if troubleshooting."],"example":"Export before a plugin update or when troubleshooting a failed save.","note":"A JSON export is not a full site backup and cannot automatically restore the workspace. Never share credentials in support messages."},{"id":"phone-start","group":"Getting started","title":"Use Studio on your phone","views":["home","more","studio","help"],"keywords":"mobile app install home screen iphone android login private /studio","intro":"Open the private web app and use the five bottom navigation tabs.","steps":["Sign in to your website's private Studio address using your assigned WordPress account.","Use Today to resume work, Content for posts, Calendar for publishing, Campaigns for campaign details and More for tools.","In More choose Install on my phone when available. Follow the device instructions or use your browser normally."],"example":"On the default unoccupied route, use your website address followed by /studio/.","note":"The app is browser-based. Installation depends on device support; it is not an offline publishing service."},{"id":"resume","group":"Everyday work","title":"Resume or find your previous work","views":["home","studio","batch","campaigns"],"keywords":"resume saved draft later campaign group search filters","intro":"Continue existing work without creating duplicate drafts.","steps":["Open Today and choose Resume my promotion if shown.","In Content, choose the campaign, open its promotion group or search individual posts.","Use Review and Ready filters after loading saved records. Tap a post to preview its wording and status."],"example":"Find a previously saved release post by searching a word in its caption.","note":"Remembered campaign/group navigation is browser-specific; saved drafts live in the WordPress workspace."},{"id":"caption","group":"Campaign creation","title":"Check the public caption and destination link","views":["content","studio","batch"],"keywords":"wording prompts caption public private storyboard hashtags URL text template","intro":"Check that the audience will see the right words rather than private writing instructions.","steps":["Use the suggested wording, edit it or request optional AI wording.","Check release timing, remove private prompts and placeholders, and verify the destination URL. Leave the URL blank if not ready.","For a video, distinguish the private creative brief from the public video caption. Review the public caption and final media before approval."],"example":"A release that is not yet available should say when it is coming, not claim it is out now.","note":"Studio checks common caption problems but cannot guarantee factual accuracy, rights or that a link reaches the intended page."},{"id":"footage","group":"Campaign creation","title":"Add cinematic footage and creative direction","views":["content","studio","batch","library"],"keywords":"stock pexels pixabay video clips footage licence creator psychedelic creative director","intro":"Use optional real footage to complement locally generated motion graphics.","steps":["Choose a music track, then Add or find video footage. Upload your own cleared MP4/WebM clips or select saved clips.","Browse suggested Pexels or Pixabay searches; review the original video and applicable licence. Download and upload with its source information, or use in-app search if configured.","Use automatic creative direction or Fine-tune the video. Preview and render again after any changes."],"example":"Combine a nightclub clip with neon animation and a clear cover-art reveal.","note":"Up to three clips, 16 MB each, 36 MB total, 60 seconds per source. Studio does not establish usage rights or automatically download stock footage."},{"id":"library","group":"Everyday work","title":"Reuse private media and favourites","views":["library","studio","content","artwork","settings"],"keywords":"media library favourites logo artwork track footage reuse download","intro":"Save assets once and reuse them without repeated uploads.","steps":["Open Media library from Content or More. Filter by media type or Favourites.","Choose Keep as favourite for important reusable files. Download an original if you need an independent copy.","In the editor, use Reuse campaign image or Reuse campaign track if there is one matching saved asset. Otherwise open the grouped library selector. Check it belongs to this campaign and confirm permission; review and save the new draft."],"example":"Keep a label logo and a favourite cleared video clip for future release campaigns.","note":"Favourites are protected from unused-file cleanup; existing limits still apply. Finished videos are download-only in the library because they may contain old release details."},{"id":"phone-publish","group":"Publishing","title":"Publish using your phone","views":["publishing","studio","batch","content"],"keywords":"phone manual share download instagram facebook tiktok handover native social app start phone handover copy caption prepare for sharing missing text Facebook Instagram TikTok","intro":"Prepare an approved post and complete publication yourself in the intended social app.","steps":["Choose Approve & publish at final review, or open an approved post and choose Publish this post. Select Prepare for sharing.","Studio prepares your media and saves the handover automatically. Wait for the single publishing screen; if the save fails, retry before sharing. Expand Preview finished image or Preview finished video to check the prepared file.","Choose Copy caption first. If clipboard access fails, copy the selected wording manually and choose I copied the caption manually. Studio shows one main action at a time. For a Facebook feed post, download the finished image, then open Facebook yourself, attach it and paste the caption. Studio does not open the Facebook photo picker. On other platforms use the phone share sheet when supported; More options also offers a download. Stories may need the app’s text tool.","Check both caption and media in the social app. Record publication only after confirming the exact post is live, or open More options and choose Check publication later. If sharing has an uncertain outcome, Studio blocks another file transfer until the saved handover is checked."],"example":"Share a finished TikTok video, paste its public caption and check the correct account before posting.","note":"Studio sends media and wording together when supported; receiving apps can ignore the wording. The clipboard is the fallback. A saved handover blocks duplicate publishing through Studio, including Buffer. Never resend an uncertain attempt."},{"id":"reminders","group":"Publishing","title":"Plan manual reminders and publishing preferences","views":["publishing","settings","studio"],"keywords":"calendar reminder ICS phone buffer method time notification preference","intro":"Choose how you normally publish without committing to automatic posting.","steps":["In Help & settings choose a preferred publishing method for each platform and save.","From an approved post, choose a manual reminder time if you want to publish yourself later.","Review the reminder in Calendar. Download the calendar event if offered and finish the actual post when due."],"example":"Plan a phone reminder for Friday evening instead of scheduling automatically.","note":"A manual reminder is not a Buffer booking or automatic publication. Device calendar notifications depend on your calendar app."},{"id":"render-recovery","group":"Troubleshooting","title":"Video rendering is slow or interrupted","views":["content","studio","batch"],"keywords":"mobile lightweight performance battery screen hidden video failed playback","intro":"Keep the previous output and reduce rendering load if needed.","steps":["Keep the page visible, with the device awake, while Studio creates the video.","In Fine-tune the video choose Lightweight if the render struggles, or use the offered retry button. Try a shorter excerpt or fewer clips.","Preview the completed output. Save only after confirming the video and caption; download the finished video before leaving if needed."],"example":"Use Lightweight mode on a phone with several real footage clips.","note":"Screen wake lock and media recording depend on browser support. Interrupted renders are not valid finished videos; actual app format acceptance must be tested."},{"id":"admin-install","group":"Administrator","title":"Install, update and grant Studio access","views":["setup","settings","help"],"keywords":"wordpress plugin zip staging role manager access login install update PHP backup database restore rollback salts encryption","intro":"Install a successful release on a staging site first.","steps":["Before updating, take a full site backup: database including the Studio media tables, WordPress files and configuration. Keep the backup and wp-config.php private; encrypted credentials depend on the original authentication keys and salts.","On staging, upload the ZIP from a successful GitHub release through Plugins > Add New > Upload Plugin. Keep the previous successful ZIP.","Open Marketing Studio in WordPress admin. Assign the Marketing Studio Manager role to the intended user. Check HTTPS, saved campaigns and media, permissions and the intended phone.","If a release fails, stop publishing. A compatible plugin-only rollback can retain newer saved work; restore the database and matching configuration only if needed, after preserving newer work. Verify restoration on staging first.","After any database restoration, compare publishing records against the actual Buffer queue and social accounts before enabling publishing again. Restore does not undo external posts.","Before live use, complete RELEASE-CHECKLIST.md and the detailed DEPLOYMENT.md in the GitHub repository with the intended manager: test sign-in, save and resume, artwork and video, phone handover, account permissions and hosting recovery. Test live publishing only with explicit approval."],"example":"Use a separate manager account for Mike; test an update on your staging website first.","note":"WordPress 6.4+ and PHP 7.4+ are declared minimums; use supported PHP in production. Confirm HTTPS including admin AJAX. A database restore can lose changes made after the backup. Do not rotate or expose authentication keys merely to recover credentials. Workspaces are per user. A successful automated build is not live-site sign-off.","admin":true},{"id":"admin-ai","group":"Administrator","title":"Configure optional AI and stock services","views":["setup","settings","help"],"keywords":"administrator Gemini Groq Cloudflare Tavily Pexels API key quota wp-config","intro":"Keep credentials server-side and use optional providers only after checking their plans.","steps":["Open the AI configuration wizard as an administrator. Enable only the providers needed and set appropriate attempt limits.","Check provider-side quotas, model access and billing settings; test only the intended connection. Never place actual keys in a campaign or screenshot.","Optional Pexels in-app search can be configured with DTRMS_PEXELS_KEY in wp-config.php. Manual stock browsing remains available without it."],"example":"Enable a writing provider for optional captions; keep free templates available if the provider fails.","note":"Provider allowances can change. Studio attempt caps are not monetary guarantees; do not share API keys or real account tokens.","admin":true},{"id":"admin-support","group":"Administrator","title":"Diagnose problems and support a manager","views":["settings","help","setup"],"keywords":"administrator hosting health backup security revisions session conflict PHP logs","intro":"Use staging checks and minimal diagnostic information to investigate without exposing private content.","steps":["Open System health and check the installed version, WordPress connection, HTTPS and optional service configuration.","For a save conflict, keep the original tab open and export a private backup before reconciling revisions. Never ask a user to send credentials.","For a publishing error, inspect the existing receipt and the destination social account before any further submission. No automatic retries should be made.","Check relevant hosting PHP/security logs. Test updates as both an administrator and manager, and on the intended physical phones."],"example":"Collect the plugin version, operation, time and technical error text, not API credentials.","note":"Health checks are not a penetration test, live provider billing check or confirmation of actual social publication.","admin":true}];
const helpAliases={"phone-publish":"facebook post missing text image only no caption share from phone","phone-start":"log in login sign in add app to home screen put app on phone","save":"lost work save error wont save cannot save","resume":"find old draft continue previous promotion","ai":"ai not working out of credits quota exhausted","status":"post not showing not published missing post duplicate","render-recovery":"video stuck slow frozen render interrupted","media":"upload failed file too large missing media","drafts":"same post different platforms reuse post","research":"find audience find contacts influencers djs","admin-install":"plugin update rollback install zip manager access"};
function helpNormalize(value){return String(value??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
function helpSearch(query='',area='',admin=false,group=''){
 const visible=helpArticles.filter(a=>(admin||!a.admin)&&(!group||a.group===group)&&(!area||a.views.includes(area)));
 const phrase=helpNormalize(query);
 if(!phrase)return visible;
 const ignored=new Set('a an the i my me we our you your how what why when where can could would should do does did is are was were to for on in of with and or it this that please cant cannot wont not'.split(' '));
 const terms=[...new Set(phrase.split(' ').filter(t=>!ignored.has(t)))];
 if(!terms.length)return visible;
 return visible.map((a,index)=>{
 const title=helpNormalize(a.title),keywords=helpNormalize(a.keywords),aliases=helpNormalize(helpAliases[a.id]||'');
 const content=helpNormalize([a.group,a.intro,...a.steps,a.example,a.note].join(' '));
 const full=[title,keywords,aliases,content].join(' ');
 if(!terms.every(t=>full.includes(t)))return null;
 const score=terms.reduce((n,t)=>n+(title.includes(t)?5:0)+(keywords.includes(t)?3:0)+(aliases.includes(t)?3:0)+(content.includes(t)?1:0),0)+(title.includes(terms.join(' '))?10:0)+(aliases.includes(terms.join(' '))?6:0);
 return {a,index,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index).map(row=>row.a);
}
function phoneCaptionReady(ref={}){return !String(ref.shareCaption||'').trim()||ref.captionReady===true;}
function phoneTransferActions(ref={}){
 const handed=!!(ref.shareDelivered||ref.shareDownloaded),uncertain=!!ref.shareUncertain,attempted=!!ref.shareAttempted;
 return {transfer:!handed&&!uncertain&&!attempted,record:handed&&!uncertain,check:handed||uncertain||attempted};
}
function helpQuickTopics(){return [{"label":"Post missing text","query":"Why is my Facebook post missing text?","id":"phone-publish"},{"label":"Find contacts","query":"How can I find contacts?","id":"research"},{"label":"Video stuck","query":"My video is frozen!","id":"render-recovery"},{"label":"Save failed","query":"saving failed","id":"save"}];}
function editorHelp(step){return ({wording:['caption','ai'],artwork:['art','library'],video:['video','footage','render-recovery'],review:['caption','save','phone-publish']})[step]||[];}
function helpText(admin=false){const rows=helpSearch('','',admin);return ['DTR Marketing Studio — '+(admin?'User and administrator guide':'User guide'),'Built-in guide • local workflows and optional services',...rows.flatMap(a=>['',a.group.toUpperCase()+' — '+a.title,a.intro,...a.steps.map((s,i)=>(i+1)+'. '+s),'Example: '+a.example,'Important: '+a.note])].join('\n');}
// Small shared queue for background thumbnails. Discard obsolete jobs before work starts.
function previewQueue(limit=2){
 const capacity=Math.max(1,Math.floor(limit)||1),waiting=[];let active=0;
 function drain(){
  while(active<capacity&&waiting.length){
   const job=waiting.shift();if(!job.valid()){job.resolve(undefined);continue;}
   active++;Promise.resolve().then(()=>job.valid()?job.run():undefined).then(job.resolve,job.reject).finally(()=>{active--;drain();});
  }
 }
 return function(run,valid=()=>true){return new Promise((resolve,reject)=>{waiting.push({run,valid,resolve,reject});drain();});};
}
// In-memory only. Pending reads share a promise, but a cleared cache cannot
// be repopulated by a response from the previous visibility/session.
function previewImageCache({limit=4,maxBytes=12*1024*1024,ttl=45000,now=Date.now}={}){
 const capacity=Math.max(1,Math.floor(limit)||1),pending=new Map(),ready=new Map();let bytes=0;
 function drop(key){const entry=ready.get(key);if(entry){bytes-=entry.size;ready.delete(key);}}
 function clear(test){
  if(!test){pending.clear();ready.clear();bytes=0;return;}
  for(const key of pending.keys())if(test(key))pending.delete(key);
  for(const key of ready.keys())if(test(key))drop(key);
 }
 function get(key,load,weight){
  const time=now();
  for(const [id,item] of ready)if(item.until<=time)drop(id);
  const cached=ready.get(key);
  if(cached){ready.delete(key);ready.set(key,cached);return Promise.resolve(cached.value);}
  if(pending.has(key))return pending.get(key);
  let result;
  result=Promise.resolve().then(load).then(value=>{
   if(pending.get(key)!==result)return value;
   pending.delete(key);
   const size=weight(value);
   if(size>0&&size<=maxBytes){
    while(ready.size>=capacity||bytes+size>maxBytes)drop(ready.keys().next().value);
    ready.set(key,{value,size,until:now()+ttl});bytes+=size;
   }
   return value;
  },error=>{if(pending.get(key)===result)pending.delete(key);throw error;});
  pending.set(key,result);
  return result;
 }
 return {get,clear};
}
return {firstBusinessStart,setupWebsiteTargets,setupWebsiteReview,destinationChoices,localDestinationForCheck,destinationCheckMessage,weeklyBusinessScope,weeklyMailSummary,weeklyShopCandidates,weeklyShopSummary,shopTaggedBase,shopCampaignTrackingInfo,shopPerformanceSummary,businessMarketingFocus,businessPlanAdvice,relevantWebsiteType,businessWebsiteIdeas,weeklyWebsiteIdeas,businessOutcomeChoices,outcomeKind,outcomeLabel,outcomeComparisons,resultBusinessScope,businessCampaignGuidance,businessCampaignCTA,businessVideoOptions,businessArtworkLayouts,artworkLayoutForCampaign,businessToneOptions,savedBusinessSetups,captureBusinessSetup,rememberBusinessSetup,restoreBusinessSetup,businessChoiceScope,savedChoiceLibrary,saveBusinessChoiceLibrary,withBusinessChoice,normalBusinessChoices,seedLegacyBusinessChoices,identityCampaignsForBusiness,reusableBusinessChoiceKeys,savedBusinessPublishing,businessPublishingMethods,rememberBusinessPublishing,publishingModeForPrefs,checkSavedBusinessChannels,bufferBusinessKey,savedBufferBusiness,rememberBufferBusiness,matchingBusinessChannel,bufferPreferenceScope,currentBusinessCampaign,businessCampaignGroups,snapshotLegacyCampaigns,businessVideoDirection,businessFootageTerms,promotionArtworkCTA,businessPresets,businessPreset,businessProfile,customBusinessSettings,businessStarterPlan,setupHealthRows,businessNativeShop,businessWebsiteTarget,businessImportCollections,businessImportType,websiteSameScope,campaignBusinessProfile,isBusinessCampaign,campaignTasks,opportunityKindsFor,isMusicBusiness,businessCreationDefaults,businessChoiceValues,weeklyEventFollowUpText,weeklyEventDraftNeedsReview,weeklyPromotionTiming,campaignTrackingLabel,facebookCampaignLink,promotionPreflight,weeklyPick,weeklyBuffer,weeklyBufferRefreshRows,dexUsualTime,dexCaption,autopilotDrafts,autopilotRequest,autopilotProduct,autopilotPlan,captionLinkChange,quickPostBlock,calendarSnapshot,dueBufferChecks,publishingWorkRows,nativeProductId,websiteCampaignMatches,shopLinkHistory,shopDraftLinkIssues,shopLinkReview,shopCampaignType,phoneCaptionReady,phoneTransferActions,helpQuickTopics,contextualMarketingIntent,marketingCampaignMatches,nextPlatformDraft,canChangeSuggestedDay,suggestedDayChange,websiteCustomCollection,promotionalComparisons,preferenceEvidence,proactiveLearning,websiteBase,websiteTarget,websiteTypes,websitePage,websiteTotalPages,websiteEndpoint,websiteItems,websiteText,schedulingInsights,marketingDate,marketingCampaignPlatforms,marketingCampaignPlan,marketingCampaignDrafts,marketingIntent,marketingRestricted,marketingFollowup,parseMarketingRoute,validLogoId,campaignIdentity,campaignIdentityFromForm,identityChoices,campaignCreationDefaults,homeCreativeActions,recommendedReuseTargets,previewQueue,previewImageCache,operationRecovery,phonePostStatus,phonePostStatuses,phoneStudioPriority,savedDraftStep,resumableStandalone,resumablePromotion,phoneLibrary,promotionGuidance,resumeWorkspace,batchJourney,dexWeeklyHandoff,dexWeeklySavedGroups,dexWeekFeedRows,dexWeeklyNextAction,dexWeeklyProgress,dexWeeklyFollowups,dexWeeklyDueBooking,dexWeeklyAfterGroup,dexMissedDay,dexReusableVideo,videoNeedsRender,resumePromotionStep,mediaKinds,mediaRecord,mediaCatalogue,mediaReuseChoices,captionIssue,cleanAICaption,publicCaption,draftCaptionIssue,batchPlatforms,creativeThemes,creationDefaults,quickCreationPlan,promotionBatch,batchGroups,seedBatch,contactGroups,publishingPreferenceOptions,publishingPlatformKeys,publishingPreference,manualReminder,reminderTime,reminderICS,publishingMethods,publishingAgenda,nextPublishingAction,publishingReceiptNeedsCheck,postReady,studioPosts,quickPost,reuseTargets,adaptedDraft,crossPlatformTargets,crossPlatformDraft,crossPlatformBatch,reusePublishingBlock,crossCaption,crossCompatibility,videoCompatibility,relatedReuseTrack,draftGroups,promotionReviewReady,guideAction,helpArticles,helpSearch,editorHelp,helpText,stageDraft,homeRecommendation,weeklyReview,reusableStyles,applyPromotionStyle,pendingPackage,learningBaseline,learningSuggestions,experimentResult,localDay,publicationAction,promotionalPackage,packageDraft,publicationStatus,publishingRows,promotionProfile,promotionProfileFor,promotionOptions,promotionCTA,promotionText,usablePromotion,instagramLink,instagramTones,instagramPhases,instagramOptions,instagramCTA,instagramCaption,usableInstagram,audienceProfiles,shortlistNextAction,audienceResearchPlan,freeResearchUrl,searchPurpose,submissionRoute,researchDecision,refinementAvailable,researchSuggestions,researchDecisionOptions,suggestedResearch,researchResultGuide,recoveryPlan,parseRecoveryPlan,marketingLesson,campaignLesson,leadType,leadNextSearch,leadRisk,targetedSearch,leadPlatform,leadSources,localLeadReview,parseLeadReview,targetSuggestion,proposalDefaults,researchQueue,reviewCounts,researchWorkspaceAction,rankResearch,researchReviewInput,applyResearchReview,researchCards,researchLead,cleanSearchText,searchExcerpt,guidedNext,aiOrder,usableAdvice,measurementKinds,metricKeys,metric,metrics,periodValid,measured,comparable,performance,compareGroups,performanceAdvice,breakdownRows,dailyQueue,focusTasks,outreachKinds,communicationKinds,collaborationStages,canOutreach,suggestedOutreachKind,outreachMessageIssue,outreachMessageGuide,outreachDraft,sentCount,followupReviewState,followupTasks,collaborationTotals,relationshipDrafts,relationshipGuide,nextOutreach,opportunityKinds,opportunityQuery,opportunityAction,opportunityTasks,fitCriteria,fitOptions,assess,contactVerificationGuide,nextPotentialContact,shortlist,rankedContacts,contactDirectory,restrictedContactSource,applyContactRestrictions,reuseContact,profileKey,platformHint,steps,stages,types,kinds,id,today,offsetDate,tasks,newCampaign,normalize,next,progress,taskList,searches,draft,prompt,titles,context,budget,freeAdvice};
});
