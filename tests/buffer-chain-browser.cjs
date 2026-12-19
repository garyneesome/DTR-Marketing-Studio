const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async function bufferChain(browser,only){
 for(const mode of (only?[only]:['continue','already-sent','unverified','weekly-final','weekly-limited','weekly-blocked','weekly-overdue','weekly-phone-due','weekly-phone-changed','late-companion','calendar-unavailable','three-platforms','facebook-receipt-missing'])){
  const page=await browser.newPage({viewport:{width:mode==='continue'?1120:390,height:850}});
  page.setDefaultTimeout(8000);
  const errors=[],posts=[],records=[],refreshes=[];page.on('pageerror',e=>errors.push(e.message));
  const weekly=mode.startsWith('weekly-'),missing=mode==='facebook-receipt-missing';
  const campaign='fixture-campaign',ref={state:'queued',status:'scheduled',id:'ig-receipt',delivery:'automatic'};
  let postSendCalendarFailed=false,preflightLimited=false;
  const saved=(draft,key,receipt)=>({key,campaign,draft,receipt});
  await page.route('https://buffer-chain.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'}));
  await page.route('https://buffer-chain.test/save',async route=>{
   const raw=route.request().postData(),p=new URLSearchParams(raw);
   if((route.request().headers()['content-type']||'').includes('multipart/form-data'))
    for(const m of raw.matchAll(/name="([^"]+)"\r\n\r\n([^\r\n]*)/g))p.set(m[1],m[2]);
   const action=p.get('action');
   let data={};
   if(action==='dtrms_pub_calendar'){
    if(mode==='calendar-unavailable'&&posts.length===1&&!postSendCalendarFailed){
     postSendCalendarFailed=true;
     return route.fulfill({status:503,json:{success:false,data:{message:'Fixture connection unavailable'}}});
    }
    data={items:missing?records.filter(r=>r.draft!=='facebook'):records,limited:preflightLimited||mode==='weekly-limited'&&posts.length===2};
   }
   if(action==='dtrms_pub_settings')data={connected:true};
   if(action==='dtrms_pub_orgs')data={organizations:[{id:'workspace',name:'Fixture workspace'}]};
   if(action==='dtrms_pub_channels')data={channels:[{id:'ig',name:'Fixture Instagram',service:'instagram',type:'business'},{id:'fb',name:'Fixture Facebook',service:'facebook',type:'page'}]};
   if(action==='dtrms_pub_receipt')data={receipt:records.find(r=>r.draft===p.get('draft'))?.receipt||null};
   if(action==='dtrms_pub_refresh'){
    const key=p.get('key');refreshes.push(key);
    const record=records.find(r=>r.key===key);
    record.receipt={...record.receipt,status:'sent',sentAt:new Date().toISOString(),checkedAt:new Date().toISOString()};
    data={receipt:record.receipt};
   }
   if(action==='dtrms_pub_schedule'){
    const draft=p.get('draft');posts.push([draft,p.get('channel')]);
    const receipt=draft==='instagram'?{...ref,...(mode==='unverified'?{contentVerified:false}:{})}:{...ref,id:'fb-receipt',...(missing?{dueAt:'2099-01-06T15:00:00Z'}:{})};
    const record={...saved(draft,draft+'-key',receipt),channelId:p.get('channel')};records.push(record);data={receipt,record};
    if(mode==='weekly-overdue'&&draft==='instagram')records.push(saved('facebook','fb-overdue',{...ref,id:'fb-overdue-id',dueAt:'2020-01-01T12:00:00Z'}));
    if(mode==='weekly-blocked'&&draft==='instagram')records.push(saved('facebook','fb-pending',{state:'pending'}));
    if(mode==='late-companion'&&draft==='instagram')records.push(saved('facebook','other-window',{...ref,id:'other-fb'}));
   }
   if(action==='dtrms_save')data={revision:1};
   return route.fulfill({json:{success:true,data}});
  });
  await page.goto('https://buffer-chain.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(({grouped,weekly,third,phone,missing})=>{
   const posts=[{id:'instagram',kind:'Instagram post',text:'Instagram fixture caption',approved:true,packageDate:'2027-01-05'},{id:'facebook',kind:'Facebook post',text:'Facebook fixture caption',approved:true,packageDate:'2027-01-05'}];
   if(phone)posts[1].manualReminderAt='2020-01-01T12:30:00Z';
   if(missing)posts.push({id:'separate-facebook',kind:'Facebook post',text:'Separate Facebook fixture caption',approved:true,packageDate:'2027-01-06'});
   if(third)posts.push({id:'video',kind:'TikTok video',text:'TikTok fixture caption',approved:false,packageDate:'2027-01-05'});
   if(grouped)for(const post of posts.filter(p=>p.id!=='separate-facebook')){post.batchId='batch-one';post.batchLabel=weekly?'Dex weekly drafts':'Release promotion';}
   window.DTRMS={front:true,canConfigure:false,sessionUser:7,ajax:'https://buffer-chain.test/save',nonce:'fixture',state:{revision:0,brand:'DTR',publishingPrefs:{instagram:'Schedule through Buffer',facebook:'Schedule through Buffer'},welcome:true,onboarding:{stage:'complete'},campaigns:[{id:'fixture-campaign',name:'Fixture release',type:'Music release',date:'2027-01-05',drafts:posts}]}};
   if(weekly){
    DTRMS.dexWeekly={week:'2027-01-04',enabled:false,items:[]};
    DTRMS.state.campaigns.unshift({id:'fixture-next',name:'Next fixture release',type:'Music release',date:'2027-01-06',drafts:[{id:'next-draft',kind:'Instagram post',text:'Next fixture caption',approved:true,packageDate:'2027-01-06',batchId:'batch-next',batchLabel:'Dex weekly drafts'}]});
   }
  },{grouped:mode!=='already-sent',weekly,third:mode==='three-platforms',phone:mode.startsWith('weekly-phone-'),missing});
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await page.locator('.ms-phone-library [data-action="studio-filter:ready"]').click();
  await page.locator('[data-phone-thumb="instagram"]').click();
  const publish=dialog.locator('[data-action^="preferred-publish:"]');
  await publish.click();
  await dialog.getByRole('radio',{name:'Publish now',exact:true}).check();
  await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).click();
  await dialog.getByRole('heading',{name:'Sent to Buffer',exact:true}).waitFor();
  assert.deepEqual(posts,[['instagram','ig']]);
  const next=dialog.getByRole('button',{name:'Continue to Facebook post',exact:true});
  if(mode==='unverified'){
   assert.equal(await next.count(),0);
   assert.ok(await dialog.getByText(/returned caption or artwork did not match/).isVisible());
  }else if(mode.startsWith('weekly-phone-')){
   await dialog.getByText('Facebook post still needs a check',{exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Open next saved promotion',exact:true}).count(),0);
   await dialog.getByRole('button',{name:'Review Facebook post status',exact:true}).click();
   const group=page.locator('.ms-flow-guide');
   await group.getByRole('heading',{name:'Facebook post phone reminder is due',exact:true}).waitFor();
   if(mode==='weekly-phone-changed')records.push(saved('facebook','fb-from-another-window',{...ref,id:'fb-booked'}));
   await group.getByRole('button',{name:'Review phone reminder',exact:true}).click();
   if(mode==='weekly-phone-changed'){
    await dialog.getByRole('heading',{name:'Could not open the reminder',exact:true}).waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Review how to publish',exact:true}).count(),0);
   }else{
    await dialog.getByRole('heading',{name:'Your phone reminder is due',exact:true}).waitFor();
    await dialog.getByText('Fixture release · Facebook post',{exact:true}).waitFor();
    await dialog.getByRole('button',{name:'Review how to publish',exact:true}).click();
    await dialog.getByRole('heading',{name:'Choose how to publish',exact:true}).waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Review & schedule',exact:true}).count(),0);
    await dialog.getByText('Cancel the reminder before switching to Buffer.',{exact:true}).waitFor();
   }
   assert.deepEqual(posts,[['instagram','ig']]);
   assert.deepEqual(refreshes,[]);
  }else if(mode==='weekly-overdue'){
   await dialog.getByText('Facebook post still needs a check',{exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Open next saved promotion',exact:true}).count(),0);
   await dialog.getByRole('button',{name:'Review Facebook post status',exact:true}).click();
   const group=page.locator('.ms-flow-guide');
   await group.getByRole('heading',{name:'Check Facebook post in Buffer',exact:true}).waitFor();
   assert.deepEqual(refreshes,[],'Opening the promotion does not contact Buffer');
   await group.getByRole('button',{name:'Check live status',exact:true}).click();
   await dialog.getByRole('heading',{name:'Buffer status updated',exact:true}).waitFor();
   assert.deepEqual(refreshes,['fb-overdue']);
   await dialog.getByRole('button',{name:'Done',exact:true}).click();
   await group.getByText('Your saved publishing records are below.',{exact:true}).waitFor();
   assert.equal(await group.getByRole('button',{name:'Check live status',exact:true}).count(),0);
   assert.deepEqual(posts,[['instagram','ig']]);
  }else if(mode==='weekly-blocked'){
   await dialog.getByText('Facebook post still needs a check',{exact:true}).waitFor();
   assert.equal(await next.count(),0);
   assert.equal(await dialog.getByRole('button',{name:'Open next saved promotion',exact:true}).count(),0);
   await dialog.getByRole('button',{name:'Review Facebook post status',exact:true}).click();
   const group=page.locator('.ms-flow-guide');
   await group.getByText('Fixture release',{exact:true}).waitFor();
   await group.getByRole('button',{name:'Resolve previous attempt',exact:true}).waitFor();
   assert.deepEqual(posts,[['instagram','ig']]);
   const tools=page.locator('details').filter({has:page.getByText('More campaign tools',{exact:true})});
   await tools.getByText('More campaign tools',{exact:true}).click();
   await tools.getByRole('button',{name:'Check before publishing',exact:true}).click();
   await dialog.getByRole('heading',{name:'Check before publishing',exact:true}).waitFor();
   const checks=dialog.getByRole('list',{name:'Saved post checks'});
   await checks.getByRole('listitem').filter({hasText:'Facebook post'}).getByText('Check previous attempt',{exact:true}).waitFor();
   await checks.getByRole('listitem').filter({hasText:'Instagram post'}).getByText('Already planned',{exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:/Send|Schedule/}).count(),0);
   await dialog.getByRole('button',{name:'Back to promotion',exact:true}).click();
   preflightLimited=true;
   const expand=tools.getByText('More campaign tools',{exact:true});
   const check=tools.getByRole('button',{name:'Check before publishing',exact:true});
   if(!await check.isVisible())await expand.click();
   await check.click();
   await dialog.getByRole('heading',{name:'Could not check the promotion',exact:true}).waitFor();
   assert.equal(await checks.count(),0);
   assert.deepEqual(posts,[['instagram','ig']]);assert.deepEqual(refreshes,[]);
  }else if(mode==='late-companion'||mode==='calendar-unavailable'){
   await dialog.getByText('Checking your saved promotions…',{exact:true}).waitFor({state:'hidden'});
   assert.equal(await next.count(),0);
   assert.equal(await dialog.getByRole('button',{name:/Use on another platform/}).count(),0);
   if(mode==='calendar-unavailable'){
    await dialog.getByText(/Your Buffer receipt is still saved/).waitFor();
    await dialog.getByRole('button',{name:'Open saved promotion',exact:true}).click();
    await page.locator('.ms-flow-guide').getByText('Fixture release',{exact:true}).waitFor();
   }
   assert.deepEqual(posts,[['instagram','ig']]);
  }else{
   await next.waitFor();
   if(mode==='already-sent')records.push(saved('facebook','from-another-tab',{...ref,id:'other-fb'}));
   await next.click();
   if(mode==='already-sent'){
    await dialog.getByRole('heading',{name:'Review your promotion',exact:true}).waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).count(),0);
   }else{
    await dialog.getByRole('heading',{name:'Facebook post',exact:true}).waitFor();
    await dialog.getByText('Facebook fixture caption',{exact:true}).waitFor();
    assert.notEqual(await page.locator('.ms-shell').getAttribute('inert'),null,'Publishing stays in the guide window');
    assert.deepEqual(posts,[['instagram','ig']],'Continuing only opens the existing draft');
    await dialog.locator('[data-action^="preferred-publish:"]').click();
    if(!missing)await dialog.getByRole('radio',{name:'Publish now',exact:true}).check();
    await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).click();
    await dialog.getByRole('heading',{name:'Sent to Buffer',exact:true}).waitFor();
    await dialog.getByRole('button',{name:'Finish',exact:true}).waitFor();
    assert.deepEqual(posts,[['instagram','ig'],['facebook','fb']]);
    assert.equal(await dialog.getByRole('button',{name:/Continue to/}).count(),0);
    const following=dialog.getByRole('button',{name:'Open next saved promotion',exact:true});
    if(missing){
     await dialog.getByRole('button',{name:'Open publishing calendar',exact:true}).click();
     await page.getByText('Saved records loaded.',{exact:true}).waitFor();
     const agenda=page.locator('.ms-phone-agenda');
     assert.equal(await agenda.locator('[data-action="phone-cal-preview:d|fixture-campaign|facebook"]').count(),0,'Calendar must not offer the same accepted Facebook draft again when a snapshot omits the receipt');
     assert.equal(await agenda.locator('[data-action="phone-cal-preview:r|facebook-key"]').count(),1,'Calendar retains the exact Facebook receipt');
     await agenda.locator('[data-action="phone-cal-preview:d|fixture-campaign|separate-facebook"]').click();
     await dialog.getByText('Separate Facebook fixture caption',{exact:true}).waitFor();
     assert.equal(await dialog.getByRole('button',{name:'Publish with Buffer',exact:true}).count(),1,'A distinct Facebook post remains publishable');
     assert.deepEqual(posts,[['instagram','ig'],['facebook','fb']]);
    }else if(mode==='weekly-final'){
     await following.waitFor();
     await dialog.getByText('Next saved promotion: Next fixture release',{exact:true}).waitFor();
     // A post booked after the handoff rendered must not be offered again when the promotion opens.
     records.push({key:'late-booking',campaign:'fixture-next',draft:'next-draft',receipt:{...ref,id:'from-another-tab'}});
     await following.click();
     const group=page.locator('.ms-flow-guide');
     await group.getByText('Next fixture release',{exact:true}).waitFor();
     await group.getByText('Your saved publishing records are below.',{exact:true}).waitFor();
     assert.equal(await group.getByRole('button',{name:/Choose how to publish/}).count(),0);
     assert.deepEqual(posts,[['instagram','ig'],['facebook','fb']]);
    }else if(mode==='three-platforms'){
     await dialog.getByRole('button',{name:'Review TikTok video',exact:true}).click();
     assert.equal(await dialog.locator('textarea[name=text]').inputValue(),'TikTok fixture caption');
     assert.deepEqual(posts,[['instagram','ig'],['facebook','fb']],'Opening the next editor never sends the TikTok draft');
    }else{
     if(mode==='weekly-limited')await dialog.getByText('Checking your saved promotions…',{exact:true}).waitFor({state:'hidden'});
     assert.equal(await following.count(),0);
    }
   }
   if(mode==='already-sent')assert.deepEqual(posts,[['instagram','ig']]);
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Buffer checks the next saved platform, then the next weekly promotion. Incomplete, stale or unverified records never cause a duplicate send.');
};
