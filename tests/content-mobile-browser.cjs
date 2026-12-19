'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 for(const width of [320,390]){
  const page=await browser.newPage({viewport:{width,height:760},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[],actions=[],variants=[];let records=[],image,allowFirstArtwork,artworkMissing=false;
  const firstArtwork=new Promise(resolve=>{allowFirstArtwork=resolve;});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://saved.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="cold-load-spacer" aria-hidden="true" style="height:900px"></div><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  await page.route('https://saved.test/save',async r=>{
   const params=new URLSearchParams(r.request().postData()),action=params.get('action');
   actions.push(action);
   if(action==='dtrms_media_read'){variants.push(params.get('variant'));await firstArtwork;return artworkMissing?r.fulfill({status:404,json:{success:false,data:{message:'Saved artwork could not be found.'}}}):r.fulfill({json:{success:true,data:{data:image}}});}
   return r.fulfill({json:{success:true,data:{items:records,limited:false}}});
  });
  await page.goto('https://saved.test/');
  image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(0,0,64,64);return c.toDataURL();});
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(()=>{
   const NativeObserver=window.IntersectionObserver,observe=NativeObserver.prototype.observe;
   window.coverObservers=[];
   NativeObserver.prototype.observe=function(el){
    if(el.matches('.ms-mobile-campaign-tile,.ms-deck-cover'))window.coverObservers.push(this.rootMargin);
    return observe.call(this,el);
   };
   window.DTRMS={front:true,canConfigure:false,ajax:'https://saved.test/save',nonce:'fixture',providers:{},
   state:{revision:0,welcome:true,onboarding:{stage:'complete'},campaigns:[{id:'release',name:'Saved test release',type:'Music release',drafts:[
    {id:'resume',kind:'Instagram post',text:'Listen using the saved draft',approved:false,resumeStep:'artwork'},
    {id:'ready',kind:'Facebook post',text:'Ready to go',approved:true,imageId:'a'.repeat(64)},
    {id:'grouped',kind:'Facebook post',text:'Grouped draft only',approved:false,imageId:'a'.repeat(64),post:{postFormat:'Landscape promotion'},batchId:'promotion',batchLabel:'First promotion'}
   ]},{id:'empty',name:'No artwork yet',type:'Other',drafts:[]}]}};});
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  const recent=page.locator('.ms-mobile-deck [data-action="open:release"]');
  // The campaign tile is just below the fold on a cold load.
  await recent.evaluate(async el=>{
   window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top-window.innerHeight-30,behavior:'instant'});
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  const below=await recent.evaluate(el=>el.getBoundingClientRect().top-innerHeight);
  assert.ok(below>=20&&below<=70,'The card is within look-ahead distance without entering the screen');
  const margins=await page.evaluate(()=>window.coverObservers);
  assert.ok(margins.length>0&&margins.every(v=>v==='0px 0px 0px 0px'),'Artwork visibility on phones has no off-screen look-ahead');
  assert.equal(actions.filter(a=>a==='dtrms_media_read').length,0,'An off-screen cover does not compete for bandwidth on the initial phone screen');
  await Promise.all([
   page.waitForRequest(r=>r.url()==='https://saved.test/save'&&new URLSearchParams(r.postData()).get('action')==='dtrms_media_read'),
   recent.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  ]);
  const coverGeometry=el=>{
   const card=el.getBoundingClientRect(),art=el.querySelector('.ms-deck-cover').getBoundingClientRect();
   return {height:card.height,width:card.width,artHeight:art.height,artWidth:art.width,details:el.querySelector(':scope > small').getBoundingClientRect().top-card.top};
  };
  const before=await recent.evaluate(coverGeometry);
  assert.ok(before.artHeight>=140&&before.artWidth>=before.width-42,'A known cover gets a full-width preview slot before the download finishes: '+JSON.stringify(before));
  assert.equal(await recent.locator('.ms-artwork-placeholder:visible small').innerText(),'Artwork preview');
  if(process.env.DTR_ARTWORK_SCREEN&&width===390)await recent.screenshot({path:'/tmp/dtr89-before.png'});
  const recentImage=recent.locator('.ms-deck-cover img:not([hidden])');
  allowFirstArtwork();
  await recentImage.waitFor();
  const after=await recent.evaluate(coverGeometry);
  if(process.env.DTR_ARTWORK_SCREEN&&width===390)await recent.screenshot({path:'/tmp/dtr89-after.png'});
  for(const key of Object.keys(before))assert.ok(Math.abs(before[key]-after[key])<1,'The cover must not shift its card or details: '+key);
  await page.locator('#cold-load-spacer').evaluate(el=>el.remove());
  assert.ok(await recentImage.evaluate(img=>{
   const card=img.closest('button'),rect=img.getBoundingClientRect();
   return rect.width>=card.offsetWidth-42&&rect.top>=card.querySelector('strong').getBoundingClientRect().bottom&&rect.bottom<=card.querySelector(':scope > small').getBoundingClientRect().top;
  }),'Today stacks a full-width campaign cover between the name and its details');
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
  await page.locator('#ms-studio-campaign').selectOption('release');
  const search=page.getByRole('searchbox',{name:'Search saved posts',exact:true}),results=page.locator('#ms-phone-posts'),group=page.locator('.ms-mobile-groups'),count=page.locator('#ms-phone-count');
  const filters=page.locator('#ms-studio-filters'),resume=results.getByRole('button',{name:'Resume Instagram post at artwork',exact:true});
  await resume.waitFor();
  const postImage=results.locator('[data-phone-thumb="ready"]');
  await postImage.scrollIntoViewIfNeeded();
  await postImage.locator('img:not([hidden])').waitFor();
  const firstRendered=await postImage.locator('img').getAttribute('src');
  const layout=await postImage.evaluate(el=>({width:el.offsetWidth,above:el.getBoundingClientRect().bottom<=el.nextElementSibling.getBoundingClientRect().top}));
  assert.ok(layout.width>=width-105&&layout.above,'A saved image fills the phone card above its text');
  assert.ok(await results.locator('[data-phone-thumb="resume"]').evaluate(el=>el.offsetWidth<100),'A card without saved artwork stays compact');
  assert.equal(await filters.evaluate(el=>el.open),false);
  assert.equal(await page.locator('.ms-phone-library').evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('.ms-mobile-groups'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
  assert.ok(await resume.evaluate(el=>el.offsetHeight>=44&&el.scrollWidth<=el.clientWidth+1));
  assert.equal(await results.locator('[data-phone-thumb="grouped"]').count(),0);
  await search.fill('grouped draft');
  const alternate=results.locator('[data-phone-thumb="grouped"]');
  await alternate.scrollIntoViewIfNeeded();
  await alternate.locator('img:not([hidden])').waitFor();
  assert.notEqual(await alternate.locator('img').getAttribute('src'),firstRendered,'Different designs must still render separately');
  assert.equal(actions.filter(a=>a==='dtrms_media_read').length,1,'A differently styled draft reuses the same private card artwork read');
  assert.equal(await count.innerText(),'1 post shown');
  assert.equal(await results.getByRole('button',{name:/^Resume/}).count(),0);
  await search.fill('no matches here');
  await results.getByRole('button',{name:'Reset post filters',exact:true}).tap();
  assert.equal(await search.inputValue(),'');
  assert.equal(await search.evaluate(el=>el===document.activeElement),true);
  assert.equal(await count.innerText(),'2 posts shown');
  await filters.locator('summary').tap();
  await page.locator('#ms-studio-platform').selectOption('Instagram post');
  assert.equal(await count.innerText(),'1 post shown');
  await page.locator('[data-action="studio-filter:ready"]').tap();
  assert.equal(await filters.evaluate(el=>el.open),true);
  await results.getByRole('button',{name:'Reset post filters',exact:true}).tap();
  assert.equal(await count.innerText(),'2 posts shown');
  await resume.tap();
  await page.locator('#ms-draft-form[data-wizard-current="artwork"]').waitFor();
  assert.equal(await page.locator('#ms-draft-form [name="text"]').inputValue(),'Listen using the saved draft');
  await page.getByRole('button',{name:'Close guide',exact:true}).tap();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await resume.waitFor();
  records=[{key:'receipt',campaign:'release',draft:'resume',receipt:{id:'already-sent',state:'queued',status:'sent',delivery:'automatic'}}];
  await resume.tap();
  await page.getByText('This draft is no longer available for editing. Check the saved publishing records in Calendar.',{exact:true}).waitFor();
  assert.equal(await page.locator('#ms-draft-form').count(),0);
  assert.equal(await resume.count(),0);
  assert.ok(await group.isVisible());
  await page.getByRole("button",{name:"Understood",exact:true}).tap();
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Campaigns',exact:true}).tap();
  const artworkCampaign=page.locator('.ms-campaign-mobile-card').filter({hasText:'Saved test release'});
  const cover=artworkCampaign.locator('.ms-campaign-card-cover img:not([hidden])');
  await artworkCampaign.scrollIntoViewIfNeeded();
  await cover.waitFor();
  assert.ok(await cover.evaluate(el=>el.offsetWidth>=el.closest('.ms-campaign-mobile-card').offsetWidth-40));
  assert.equal(await page.locator('.ms-campaign-mobile-card').filter({hasText:'No artwork yet'}).locator('.ms-campaign-card-cover').count(),0);
  assert.equal(actions.filter(a=>a==='dtrms_media_read').length,1,'The phone can reuse artwork across Today, Content and Campaigns');
  // Simulate leaving the app; a fresh view must check WordPress again.
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
  const again=page.locator('#ms-phone-posts [data-phone-thumb="ready"]');
  await again.evaluate(el=>el.scrollIntoView({block:"center"}));
  await again.locator('img:not([hidden])').waitFor();
  assert.equal(actions.filter(a=>a==='dtrms_media_read').length,2,'Leaving the page clears both source artwork previews and rendered cards');
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Campaigns',exact:true}).tap();
  await artworkCampaign.getByRole('button',{name:'Open',exact:true}).tap();
  await page.getByRole('heading',{name:'Saved test release'}).waitFor();
  if(width===320){
   artworkMissing=true;
   await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
   await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Campaigns',exact:true}).tap();
   await artworkCampaign.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await artworkCampaign.getByText('Preview unavailable',{exact:true}).waitFor();
   assert.equal(await cover.count(),0);
   assert.ok(await artworkCampaign.locator('.ms-campaign-card-cover').evaluate(el=>el.offsetHeight>140),'Missing artwork keeps its card steady and displays a clear fallback');
   await artworkCampaign.getByRole('button',{name:'Open',exact:true}).tap();
   await page.getByRole('heading',{name:'Saved test release'}).waitFor();
  }
  assert.ok(actions.length>0&&actions.every(a=>['dtrms_pub_calendar','dtrms_media_read'].includes(a)));
  assert.ok(variants.length>0&&variants.every(v=>v==='card'),'Phone artwork cards request the lightweight variant');
  assert.deepEqual(errors,[]);
  await page.close();
 }
 await fastCampaignScroll(browser);
 console.log('Phone Content: search finds grouped posts, filters reset, direct resume reopens the saved step, and a new receipt blocks editing without writes.');
};

async function fastCampaignScroll(browser){
 const page=await browser.newPage({viewport:{width:390,height:760},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(8000);
 const reads=[],errors=[];
 let release;
 const held=new Promise(resolve=>{release=resolve;});
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('https://scroll.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div style="height:1000px"></div><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
  await page.route('https://scroll.test/ajax',async r=>{
   const params=new URLSearchParams(r.request().postData());
   if(params.get('action')==='dtrms_media_read'){
    const id=params.get('id')[0];reads.push(id);
    if('ab'.includes(id))await held;
    return r.fulfill({json:{success:true,data:{data:image}}});
   }
   return r.fulfill({json:{success:true,data:{items:[],limited:false}}});
  });
  await page.goto('https://scroll.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.addStyleTag({content:'.ms-campaign-mobile-card { min-height: 900px; }'});
  await page.evaluate(()=>{
   const Original=window.IntersectionObserver;
   window.scrollCardVisible={};
   window.IntersectionObserver=class extends Original{
    constructor(callback,opts){
     super((entries,observer)=>{
      for(const entry of entries)if(entry.target.matches('.ms-campaign-mobile-card')){
       const id=entry.target.querySelector('[data-agenda-thumb]').dataset.campaign;
       window.scrollCardVisible[id]=entry.isIntersecting&&entry.intersectionRatio>0;
      }
      callback(entries,observer);
     },opts);
    }
   };
   window.DTRMS={front:true,ajax:'https://scroll.test/ajax',nonce:'fixture',providers:{},state:{revision:0,welcome:true,onboarding:{stage:'complete'},
    campaigns:[...'abcde'].map(id=>({id,name:'Scroll campaign '+id,type:'Music release',drafts:[{id:'post-'+id,kind:'Facebook post',text:'Post for '+id,approved:true,imageId:id.repeat(64)}]}))}};
  });
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Campaigns',exact:true}).tap();
  const card=id=>page.locator('.ms-campaign-mobile-card').filter({hasText:'Scroll campaign '+id});
  const scroll=async id=>{
   await card(id).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await page.waitForFunction(i=>window.scrollCardVisible[i]===true,id);
  };
  const requestFor=id=>page.waitForRequest(r=>new URLSearchParams(r.postData()).get('id')===id.repeat(64));
  await Promise.all([requestFor('a'),scroll('a')]);
  await Promise.all([requestFor('b'),scroll('b')]);
  await scroll('c');await scroll('d');await scroll('e');
  assert.deepEqual(reads,['a','b'],'Two held reads fill the queue');
  release();
  await card('e').locator('img:not([hidden])').waitFor();
  assert.deepEqual(reads,['a','b','e'],'An off-screen backlog must not use bandwidth once a slot is free');
  await scroll('c');
  await card('c').locator('img:not([hidden])').waitFor();
  assert.deepEqual(reads,['a','b','e','c'],'Scrolling back requeues the earlier visible card once');
  assert.deepEqual(errors,[]);
  console.log('Fast phone scrolling skips queued, off-screen artwork and loads it on return.');
 }finally{release();await page.close();}
}
