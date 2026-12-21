(async function(){
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const browser=await chromium.launch({headless:true,...(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{})});
try{
 for(const {viewport,completion} of [{viewport:{width:390,height:844}},{viewport:{width:320,height:530}},{viewport:{width:390,height:844},completion:'already-booked'},{viewport:{width:390,height:844},completion:'unavailable'},{viewport:{width:390,height:844},completion:'previous-attempt'}]){
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let saved=null,revision=0,publishes=0,unexpectedRequests=0,calendarItems=[],testCompletion=false,holdCheck=null,checkIntercepted=false,signalCheck;
  const checkArrived=new Promise(resolve=>{signalCheck=resolve;});
  await page.route('**/*',async route=>{
   const request=route.request();
   if(request.url()==='https://phone.test/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'});
   if(request.url()!=='https://phone.test/save'){unexpectedRequests++;return route.abort();}
   const params=new URLSearchParams(request.postData()),action=params.get('action');
   let data={};
   if(action==='dtrms_pub_calendar'){
    if(testCompletion&&saved?.campaigns.find(c=>c.id==='release').drafts[0].manualPublishedOn&&!checkIntercepted){
     checkIntercepted=true;
     await new Promise(resolve=>{holdCheck=resolve;signalCheck();});
     if(completion==='unavailable')return route.fulfill({status:503,json:{success:false,data:{message:'Fixture records unavailable'}}});
    }
    data={limited:false,items:calendarItems};
   }
   if(action==='dtrms_save'){saved=JSON.parse(params.get('state'));data={revision:++revision};}
   if(action==='dtrms_pub_schedule')publishes++;
   return route.fulfill({json:{success:true,data}});
  });
  await page.goto('https://phone.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(ready=>{
   window.DTRMS={front:true,canConfigure:false,sessionUser:7,ajax:'https://phone.test/save',nonce:'fixture',providers:{},
    state:{revision:0,publishingPrefs:{facebook:'Use my phone'},campaigns:[{id:'release',name:'Test release',type:'Music release',date:'2027-01-09',
    drafts:[{id:'facebook-draft',kind:'Facebook post',text:'Test caption for the release',approved:true,packageDate:'2027-01-09',post:{postPhase:'Launch day / available now'},batchId:'dex-group',batchLabel:'Dex weekly drafts'},
    {id:'instagram-draft',kind:'Instagram post',text:'Instagram test caption',approved:ready,packageDate:'2027-01-09',batchId:'dex-group',batchLabel:'Dex weekly drafts'}]}],
    brand:'DTR',welcome:true,onboarding:{stage:'complete'},studioTheme:{accent:'#22824a',background:'#f7faf8',textColour:'#173b28'}}};
   if(ready){
    DTRMS.dexWeekly={week:'2027-01-04',enabled:false,items:[]};
    DTRMS.state.campaigns.unshift({id:'next-release',name:'Next test release',type:'Music release',date:'2027-01-09',drafts:[{id:'next-fb',kind:'Facebook post',text:'The next release still needs review.',approved:false,packageDate:'2027-01-09',batchId:'next-group',batchLabel:'Dex weekly drafts'}]});
   }
   window.shareInvocations=0;window.shareAvailabilityProbes=0;
   Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>{window.shareAvailabilityProbes++;return true;}});
   Object.defineProperty(navigator,'share',{configurable:true,value:()=>{window.shareInvocations++;return new Promise(()=>{});}});
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.testCaption=value;}}});
  },viewport.width===390);
  if(!completion)await page.evaluate(()=>DTRMS.state.campaigns.push({id:'tag-check',name:'Tagging practice',type:'Music release',date:'2030-12-01',
   drafts:[{id:'tag-fb',kind:'Facebook post',text:'Listen now.',approved:false,post:{postPhase:'Launch day / available now',postLink:'https://example.org/release?mix=vinyl%20edit#listen'}}]}));
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  const contrast=async()=>page.locator('.ms-mobile-tile:visible').evaluateAll(els=>els.map(el=>{
   const l=rgb=>rgb.match(/\d+/g).slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
   const a=l(getComputedStyle(el).backgroundColor);
   return Array.from(el.querySelectorAll('strong,small')).map(label=>{const b=l(getComputedStyle(label).color);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});
  }));
  await page.locator('.ms-today-tools>summary').tap();
  const todayRatios=(await contrast()).flat();
  assert.ok(todayRatios.length>=6&&todayRatios.every(n=>n>=4.5),'Today should not show washed-out tile labels.');
  const more=page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More',exact:true});
  await more.tap();
  await page.getByRole('button',{name:'Media library',exact:true}).waitFor();
  const ratios=(await contrast()).flat();
  assert.ok(ratios.length>=10&&ratios.every(n=>n>=4.5),'More should show readable labels and descriptions.');
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
  if(!completion){
   const tagged='https://example.org/release?mix=vinyl%20edit&utm_source=facebook&utm_medium=social&utm_campaign=winter-release#listen';
   const edit=page.locator('#ms-draft-form'),link=edit.locator('[name=postLink]'),caption=edit.locator('[name=text]');
   await page.locator('#ms-studio-campaign').selectOption('tag-check');
   await page.locator('#ms-studio-search').fill('Listen now.');
   await page.locator('[data-phone-thumb="tag-fb"]').tap();
   await page.getByRole('button',{name:'Review this draft',exact:true}).tap();
   const tags=edit.locator('[data-facebook-tags]');
   const label=tags.getByRole('textbox',{name:'Campaign label'}),add=tags.getByRole('button',{name:'Add campaign tags'});
   assert.equal(await label.isVisible(),false,'Tagging is optional');
   await tags.locator('summary').tap();
   assert.equal(await label.inputValue(),'Tagging practice','Offer the campaign title without applying tags');
   await label.fill('Winter Release');
   assert.ok((await add.boundingBox()).height>=44);
   await label.press('Enter');
   assert.equal(await link.inputValue(),tagged);
   assert.equal(await caption.inputValue(),'Listen now.\n\n'+tagged);
   assert.equal(revision,0);
   await tags.getByRole('button',{name:'Undo tags'}).tap();
   assert.equal(await caption.inputValue(),'Listen now.');
   await add.tap();
   await edit.getByRole('button',{name:'Continue to artwork',exact:true}).tap();
   await edit.getByRole('button',{name:'Review my draft',exact:true}).tap();
   assert.equal(await edit.locator('[data-review-link]').textContent(),tagged);
   assert.equal(await edit.locator('[name=approved]').isChecked(),false);
   await edit.locator('.ms-photo-review-options > summary').tap();
   const recording=page.waitForResponse(r=>r.url()==='https://phone.test/save'&&new URLSearchParams(r.request().postData()).get('action')==='dtrms_save');
   await edit.getByRole('button',{name:'Save for later',exact:true}).tap();
   await recording;
   await edit.waitFor({state:'detached'});
   assert.equal(saved.campaigns.find(c=>c.id==='tag-check').drafts[0].text,'Listen now.\n\n'+tagged);
   assert.equal(saved.campaigns.find(c=>c.id==='tag-check').drafts[0].post.postLink,tagged);
   assert.equal(saved.campaigns.find(c=>c.id==='tag-check').drafts[0].approved,false);
   assert.equal(publishes,0);
   await page.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
   await page.getByRole('button',{name:'Close guide',exact:true}).tap();
   await page.locator('#ms-studio-campaign').selectOption('release');
  }
  // Searching Content also shows individual posts from a group.
  await page.locator('#ms-studio-search').fill('Test caption for the release');
  await page.locator('[data-phone-thumb="facebook-draft"]').tap();
  await page.getByRole('dialog').getByRole('button',{name:'Share on my phone',exact:true}).tap();
  await page.getByRole('heading',{name:'Publish to Facebook',exact:true}).waitFor();
  assert.ok(saved.campaigns.find(c=>c.id==='release').drafts[0].manualHandoffAt,'Prepare must save a recoverable handover.');
  const guide=page.getByRole('dialog'),main=guide.locator('[data-share-primary]'),options=guide.locator('.ms-share-options');
  assert.equal(await guide.getByRole('button',{name:'Open phone share sheet',exact:true}).count(),0);
  assert.equal(await main.getByRole('button').count(),1);
  assert.equal(await options.evaluate(el=>el.open),false);
  const box=await guide.boundingBox(),body=await guide.locator('.ms-dialog-body').boundingBox();
  assert.ok(box.height<=viewport.height&&body.height>=140,'Phone sheet must leave room for its actual controls.');
  await guide.locator('.ms-share-file-preview summary').tap();
  await guide.getByRole('img',{name:'Prepared promotional artwork'}).waitFor();
  await guide.locator('.ms-share-file-preview summary').tap();
  await main.getByRole('button',{name:'Copy caption',exact:true}).tap();
  assert.equal(await page.evaluate(()=>window.testCaption),'Test caption for the release');
  assert.equal(await main.getByRole('button').count(),1);
  const download=page.waitForEvent('download');
  await main.getByRole('button',{name:'Download finished image',exact:true}).tap();
  assert.equal((await download).suggestedFilename(),'dtr-promotion.png');
  assert.equal(await main.getByRole('button',{name:'I have published this post',exact:true}).count(),1);
  assert.equal(await guide.getByRole('button',{name:'Not published — try again',exact:true}).count(),0);
  await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));});
  await guide.getByRole('button',{name:'Close guide',exact:true}).tap();
  await guide.waitFor({state:'hidden'});
  assert.equal(await page.locator('.ms-shell').getAttribute('inert'),null);
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More',exact:true}).tap();
  await page.getByRole('button',{name:'Media library',exact:true}).waitFor();
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
  await page.locator('[data-phone-thumb="facebook-draft"]').tap();
  await guide.getByRole('button',{name:'Check phone publication',exact:true}).tap();
  await guide.getByRole('button',{name:'I checked — not published',exact:true}).tap();
  await page.locator('.ms-confirm-dialog [data-confirm-yes]').tap();
  await page.getByRole('heading',{name:'Phone handover cleared',exact:true}).waitFor();
  assert.ok((await guide.boundingBox()).height<viewport.height*.72,'Recovery should not have a full-height blank page.');
  await guide.getByRole('button',{name:'Close guide',exact:true}).tap();
  await guide.waitFor({state:'hidden'});
  assert.equal(saved.campaigns.find(c=>c.id==='release').drafts[0].manualHandoffAt,undefined);
  assert.equal(saved.campaigns.find(c=>c.id==='release').drafts[0].manualPublishedOn,undefined);
  // Reopen a manual handover after leaving the guide, record Facebook and continue to the exact Instagram draft.
  await page.locator('[data-phone-thumb="facebook-draft"]').tap();
  await guide.getByRole('button',{name:'Share on my phone',exact:true}).tap();
  await guide.getByRole('heading',{name:'Publish to Facebook',exact:true}).waitFor();
  await guide.getByRole('button',{name:'Close guide',exact:true}).tap();
  await guide.waitFor({state:'hidden'});
  const nav=page.getByRole('navigation',{name:'Mobile navigation'});
  await nav.getByRole('button',{name:'Today',exact:true}).tap();
  const shortcut=page.locator('.ms-phone-home').getByRole('button',{name:'Check phone publication',exact:true});
  await page.locator('.ms-phone-home').getByText(/Test release · Facebook post/).waitFor();
  const beforeReview=revision;
  // A Buffer record created after Today renders must block the exact shortcut.
  calendarItems=[{key:'prior',campaign:'release',draft:'facebook-draft',receipt:{state:'pending'}}];
  await shortcut.tap();
  await guide.getByText('A Buffer publishing record already exists. Check it before creating another post.',{exact:true}).waitFor();
  assert.equal(await guide.getByRole('button',{name:'Record manual publication',exact:true}).count(),0);
  assert.equal(revision,beforeReview);
  calendarItems=[];
  await guide.getByRole('button',{name:'Open publishing calendar',exact:true}).tap();
  await page.getByText('Saved records loaded.',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Today',exact:true}).tap();
  await shortcut.tap();
  await guide.getByRole('heading',{name:'Check your earlier phone post',exact:true}).waitFor();
  assert.equal(await nav.locator('[aria-current=page]').innerText(),'Today');
  assert.equal(await guide.locator('.ms-publish-context strong').textContent(),'Facebook post');
  assert.equal(await guide.getByRole('button',{name:/Send to Buffer|Prepare for sharing/}).count(),0);
  await guide.locator('.ms-handoff-reference summary').tap();
  await guide.getByText('Test caption for the release',{exact:true}).waitFor();
  assert.equal(revision,beforeReview);
  await guide.getByRole('button',{name:'Record manual publication',exact:true}).tap();
  testCompletion=!!completion;
  await page.locator('.ms-confirm-dialog [data-confirm-yes]').tap();
  await guide.getByRole('heading',{name:'Manual publication recorded',exact:true}).waitFor();
  assert.equal(saved.campaigns.find(c=>c.id==='release').drafts[0].manualHandoffAt,undefined);
  assert.match(saved.campaigns.find(c=>c.id==='release').drafts[0].manualPublishedOn,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(saved.campaigns.find(c=>c.id==='release').drafts[1].manualPublishedOn,undefined);
  assert.equal(saved.campaigns.find(c=>c.id==='release').drafts[1].manualHandoffAt,undefined);
  const recordedRevision=revision;
  if(completion){
   await guide.getByText('Checking your saved promotions…',{exact:true}).waitFor({timeout:3500});
   assert.equal(await guide.getByRole('button',{name:'Choose how to publish Instagram post',exact:true}).count(),0);
   let checkDeadline;
   try{await Promise.race([checkArrived,new Promise((_,reject)=>{checkDeadline=setTimeout(()=>reject(Error('No refresh after the saved manual confirmation')),3500);})]);}finally{clearTimeout(checkDeadline);}
   if(completion==='already-booked')calendarItems=[{key:'booked-in-another-tab',campaign:'release',draft:'instagram-draft',receipt:{id:'instagram-booking',delivery:'automatic',state:'queued',status:'scheduled'}}];
   if(completion==='previous-attempt')calendarItems=[{key:'instagram-pending',campaign:'release',draft:'instagram-draft',receipt:{state:'pending'}}];
   holdCheck();
   if(completion==='previous-attempt'){
    await guide.getByText('Instagram post still needs a check',{exact:true}).waitFor();
    assert.equal(await guide.getByRole('button',{name:'Open next saved promotion',exact:true}).count(),0);
    await guide.getByRole('button',{name:'Review Instagram post status',exact:true}).tap();
    const group=page.locator('.ms-flow-guide');
    await group.getByText('Test release',{exact:true}).waitFor();
    await group.getByRole('button',{name:'Resolve previous attempt',exact:true}).waitFor();
   }else if(completion==='already-booked')await guide.getByText('Next saved promotion: Next test release',{exact:true}).waitFor();
   else{
    await guide.getByText(/Your confirmation is saved/).waitFor();
    assert.equal(await guide.getByRole('button',{name:'Open next saved promotion',exact:true}).count(),0);
    await guide.getByRole('button',{name:'Back to promotion',exact:true}).tap();
    await page.locator('.ms-flow-guide').getByRole('button',{name:/Choose how to publish Instagram/}).waitFor();
   }
   assert.equal(await guide.getByRole('button',{name:'Choose how to publish Instagram post',exact:true}).count(),0);
   assert.equal(revision,recordedRevision);
   assert.equal(publishes,0);
   assert.deepEqual(errors,[]);
   await page.close();
   continue;
  }
  if(viewport.width===390){
   await guide.getByRole('button',{name:'Choose how to publish Instagram post',exact:true}).tap();
   assert.equal(await guide.locator('.ms-publish-main .ms-btn.primary').innerText(),'Prepare for sharing');
   await guide.locator('.ms-publish-alternatives > summary').tap();
   await guide.getByText('Publish with Buffer',{exact:true}).waitFor();
   await guide.locator('.ms-publish-alternatives > summary').tap();
   assert.equal(await guide.locator('.ms-publish-context strong').textContent(),'Instagram post');
   assert.equal(await guide.getByRole('button',{name:'Send to Buffer',exact:true}).count(),0);
  }else{
   await guide.getByRole('button',{name:'Review Instagram post next',exact:true}).tap();
   await guide.getByRole('heading',{name:'Create your Instagram post',exact:true}).waitFor();
   assert.equal(await guide.getByLabel('Your promotional content').inputValue(),'Instagram test caption');
  }
  assert.equal(revision,recordedRevision);
  assert.equal(publishes,0);
  assert.equal(unexpectedRequests,0);
  assert.deepEqual(await page.evaluate(()=>[window.shareInvocations,window.shareAvailabilityProbes]),[0,0]);
  if(viewport.width===390){
   await guide.getByRole('button',{name:'Prepare for sharing',exact:true}).tap();
   await guide.getByRole('heading',{name:'Publish to Instagram',exact:true}).waitFor();
   await guide.getByRole('button',{name:'Close guide',exact:true}).tap();
   await guide.waitFor({state:'hidden'});
   await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
   await page.locator('#ms-studio-search').fill('Instagram test caption');
   await page.locator('[data-phone-thumb="instagram-draft"]').tap();
   await guide.getByRole('button',{name:'Check phone publication',exact:true}).tap();
   await guide.getByRole('button',{name:'Record manual publication',exact:true}).tap();
   await page.locator('.ms-confirm-dialog [data-confirm-yes]').tap();
   await guide.getByText('Next saved promotion: Next test release',{exact:true}).waitFor();
   const afterBoth=revision;
   await guide.getByRole('button',{name:'Open next saved promotion',exact:true}).tap();
   const nextGroup=page.locator('.ms-flow-guide');
   await nextGroup.getByText('Next test release',{exact:true}).waitFor();
   await nextGroup.getByRole('button',{name:'Review Facebook post',exact:true}).waitFor();
   assert.equal(revision,afterBoth);
   assert.equal(publishes,0);
   assert.equal(unexpectedRequests,0);
   assert.equal(await page.evaluate(()=>window.shareInvocations),0);
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Facebook on Android-sized touch screens: readable tiles, compact steps, local download only, unlocked Studio, and guarded same-platform-group and next-campaign handoffs after recording a Dex post.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
