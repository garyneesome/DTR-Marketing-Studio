'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{});
 try{
  const page=await browser.newPage({viewport:{width:Number(process.env.DTR_DEX_WEEK_WIDTH)||390,height:900},timezoneId:'Europe/London'}),actions=[],saves=[],errors=[],refreshes=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
  const entry=(id,campaign,clicks)=>({key:id,campaign,draft:id,kind:'Instagram post',channelId:'dtr-ig',channel:'DTR Instagram',receipt:{state:'queued',status:'sent',id,delivery:'automatic',sentAt:'2026-12-07T12:00:00Z',dueAt:'2026-12-07T12:00:00Z',bufferCounts:{clicks,impressions:200}}});
  const records=[entry('receipt-a','older',0),entry('receipt-b','release',20)];
  records[1].receipt.hasPreview=true;
  const conflict={key:'occupied',campaign:'different',draft:'already-scheduled',kind:'Instagram post',channelId:'dtr-ig',receipt:{state:'queued',status:'scheduled',id:'occupied-post',dueAt:'2026-12-20T12:00:00Z'}};
  let occupied=false,publishingRecord=null,refreshFailure='',limited=false,previewMissing=false,statsEnabled=false;
  const statsModes=[];
  await page.route('https://studio.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body>'}));
  await page.route('https://studio.test/save',r=>{
   const p=new URLSearchParams(r.request().postData()),action=p.get('action');
   actions.push({action,revision:p.get('revision')});
   if(action==='dtrms_pub_calendar')return r.fulfill({json:{success:true,data:{limited,bufferConfigured:true,items:[...records,...(occupied?[conflict]:[]),...(publishingRecord?[publishingRecord]:[])]}}});
   if(action==='dtrms_pub_metrics_settings'){
    const mode=p.get('mode')||'';statsModes.push(mode);
    if(mode)statsEnabled=mode==='on';
    return r.fulfill({json:{success:true,data:{enabled:statsEnabled,connected:true,last:'',checked:0}}});
   }
   if(action==='dtrms_pub_preview'){
    assert.equal(p.get('key'),'receipt-b');
    if(previewMissing)return r.fulfill({status:404,json:{success:false,data:{message:'No saved submission preview.'}}});
    return r.fulfill({json:{success:true,data:{text:'Caption as originally submitted to Buffer.'}}});
   }
   if(action==='dtrms_pub_refresh'){
    const key=p.get('key');refreshes.push(key);
    if(key===refreshFailure)return r.fulfill({status:503,json:{success:false,data:{message:'Buffer not available'}}});
    const row=records.find(r=>r.key===key);
    if(row){
     const checkedAt='2026-12-17T12:00:00Z';
     row.receipt={...row.receipt,checkedAt,...(key==='sixth'?{}:{countsAt:checkedAt,bufferCounts:{impressions:250,clicks:key==='receipt-b'?30:5}})};
     return r.fulfill({json:{success:true,data:{receipt:row.receipt}}});
    }
   }
   if(action==='dtrms_save'){
    const state=JSON.parse(p.get('state'));saves.push(state);
    return r.fulfill({json:{success:true,data:{revision:state.revision+1}}});
   }
   return r.fulfill({status:400,json:{success:false,data:{message:'Unexpected request'}}});
  });
  async function openWeekly(savedState=null){
   await page.goto('https://studio.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
   await page.evaluate(saved=>{window.DTRMS={front:true,nativeShop:true,mailDesk:'https://studio.test/?dtrms_mail=desk',version:'0.275.7',ajax:'https://studio.test/save',nonce:'test',state:saved||{revision:7,brand:'DTR',welcome:true,campaigns:[
    {id:'older',name:'Previous show',type:'Radio show',date:'2026-10-25'},
    {id:'release',name:'Winter Release',type:'Music release',date:'2026-12-20'}
   ]}};},savedState);
   await page.addScriptTag({path:path.resolve('assets/studio.js')});
   const initialClose=page.getByRole('button',{name:'Close guide',exact:true});
   if(await initialClose.count())await initialClose.click();
   const toolsSummary=page.locator(".ms-today-tools:not([open])>summary");
   if(await toolsSummary.count())await toolsSummary.click();
   await page.locator('[data-action="nav:weekly"]').filter({visible:true}).first().click();
  }
  await openWeekly();
  const hint=page.locator('[data-dex-week]'),dialog=page.locator('#ms-modal'),plan=hint.getByRole('button',{name:'Plan this promotion',exact:true});
  await plan.waitFor();
  const next=hint.getByRole('region',{name:'What to promote next'}),previous=hint.getByRole('region',{name:'What worked last week'});
  assert.equal(await next.evaluate(node=>node.nextElementSibling.getAttribute('aria-label')),'What worked last week','Reading order puts the next promotion before results');
  assert.ok((await next.boundingBox()).y<(await previous.boundingBox()).y,'The recommendation is the first part of the brief');
  assert.ok((await plan.boundingBox()).height>=44);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const figures=hint.locator('.ms-dex-figure-tools'),figureToggle=figures.getByText('Buffer figure tools',{exact:true});
  const automatic=figures.getByRole('button',{name:'Automatic Buffer figures',exact:true});
  assert.equal(await automatic.isVisible(),false,'Figure settings belong under optional tools');
  assert.ok((await figureToggle.boundingBox()).height>=44);
  if(process.env.DTR_DEX_WEEK_SCREEN)await hint.screenshot({path:process.env.DTR_DEX_WEEK_SCREEN});
  await figureToggle.click();
  assert.deepEqual(statsModes,[],'Opening the tools does not contact Buffer');
  await automatic.click();
  await dialog.getByText('Collection is off',{exact:true}).waitFor();
  assert.deepEqual(statsModes,[''],'Opening settings does not start collection');
  await dialog.getByRole('button',{name:'Turn on automatic collection'}).click();
  await dialog.getByText('Collection is on',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Close',exact:true}).last().click();
  await automatic.click();
  await dialog.getByText('Collection is on',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Pause automatic collection'}).click();
  await dialog.getByText('Collection is off',{exact:true}).waitFor();
  assert.deepEqual(statsModes,['','on','','off']);
  await dialog.getByRole('button',{name:'Close',exact:true}).last().click();
  const evidence=hint.locator('.ms-dex-week-evidence'),example=hint.getByRole('button',{name:'View submitted post',exact:true});
  assert.match(await evidence.innerText(),/20 post clicks from 200 impressions/);
  assert.match(await evidence.innerText(),/2 comparable posts on the same account in this format/);
  await hint.getByRole('region',{name:'What to promote next'}).getByText('A post in this format led a comparable group for this campaign last week (20 clicks from 200 impressions). Try a different opening.',{exact:true}).waitFor();
  const details=hint.getByText('How Dex compares posts',{exact:true});
  await details.click();
  await hint.getByText(/A missing figure does not mean zero/).waitFor();
  await details.click();
  await example.click();
  await dialog.getByText('Caption as originally submitted to Buffer.',{exact:true}).waitFor();
  assert.equal(await dialog.locator('form').count(),0);
  assert.equal(await dialog.getByRole('button',{name:/publish|approve|reuse/i}).count(),0);
  await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
  previewMissing=true;
  await example.click();
  await dialog.getByText('The saved submission is unavailable. The weekly figures are unchanged.',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
  assert.match(await hint.innerText(),/Winter Release.*20\/12\/2026.*Instagram post/);
  await plan.click();
  await dialog.getByRole('heading',{name:'Dex · Review the recommended post'}).waitFor();
  const row=dialog.locator('.ms-autopilot-choice');
  assert.equal(await row.count(),1);assert.match(await row.innerText(),/20\/12\/2026.*Instagram post/);assert.doesNotMatch(await row.innerText(),/Facebook/);
  assert.equal(saves.length,0);
  occupied=true;
  await dialog.getByRole('button',{name:'Prepare this draft',exact:true}).click();
  await dialog.locator('#ms-autopilot-status').filter({hasText:'The weekly recommendation changed.'}).waitFor();
  assert.equal(saves.length,0,'A newly occupied slot must not create or move a draft');
  await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
  await plan.click();
  await dialog.getByRole('heading',{name:'Dex · Plan unavailable'}).waitFor();
  assert.equal(saves.length,0,'A stale weekly card cannot reopen the occupied slot');
  occupied=false;
  await dialog.getByRole('button',{name:'Refresh weekly review',exact:true}).click();
  await plan.click();
  await dialog.getByRole('button',{name:'Prepare this draft',exact:true}).click();
  await dialog.getByRole('heading',{name:'Dex · Weekly draft saved'}).waitFor();
  assert.equal(saves.length,1);
  const [draft]=saves[0].campaigns.find(c=>c.id==='release').drafts;
  assert.equal(saves[0].campaigns.find(c=>c.id==='release').drafts.length,1);
  assert.equal(draft.kind,'Instagram post');assert.equal(draft.packageDate,'2026-12-20');assert.equal(draft.approved,false);
  assert.equal(draft.dexReviewWeek,'2026-12-14');
  const editor=page.locator('#ms-draft-form');
  await dialog.getByRole('button',{name:'Review this draft',exact:true}).click();
  await editor.waitFor();
  assert.equal(await editor.locator('[name="text"]').inputValue(),draft.text);
  await editor.locator('[name="text"]').fill('Kept my changes after reopening Dex.');
  await editor.getByRole('button',{name:'Save for later',exact:true}).click();
  await dialog.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
  assert.equal(saves.length,2);
  const resumed=saves[1].campaigns.find(c=>c.id==='release').drafts;
  assert.equal(resumed.length,1);assert.equal(resumed[0].id,draft.id);
  assert.equal(resumed[0].dexReviewWeek,'2026-12-14');
  const persisted={...saves[1],revision:saves[1].revision+1};
  await openWeekly(persisted);
  const draftLink=new URL(await hint.locator('[data-dex-week-draft]').getByRole('link',{name:'Prepare a newsletter'}).getAttribute('href'));
  assert.equal(draftLink.searchParams.get('promotion'),'release');
  assert.equal(draftLink.searchParams.get('batch'),draft.batchId);
  await hint.getByRole('button',{name:'Continue weekly draft',exact:true}).click();
  await editor.waitFor();
  assert.equal(await editor.locator('[name="text"]').inputValue(),'Kept my changes after reopening Dex.');
  publishingRecord={...conflict,campaign:'release',draft:draft.id};
  await openWeekly(persisted);
  await hint.getByRole('button',{name:'View saved weekly post',exact:true}).click();
  await dialog.getByText('Kept my changes after reopening Dex.',{exact:true}).waitFor();
  assert.equal(await editor.count(),0);assert.equal(saves.length,2);
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
  await openWeekly(persisted);
  await hint.waitFor();
  assert.equal(await hint.locator('[data-dex-week-draft]').count(),0);
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
  publishingRecord=null;
  const other=entry('new-week','older',40),manual=entry('notification','older',40),recent=entry('recent-check','older',5);
  other.receipt.sentAt='2026-12-15T12:00:00Z';manual.receipt.delivery='notification';recent.receipt.checkedAt='2026-12-17T11:58:00Z';
  records.push(...['third','fourth','fifth','sixth'].map(key=>entry(key,'older',1)),other,manual,recent);
  await openWeekly(persisted);
  const refresh=figures.getByRole('button',{name:'Refresh last week’s figures',exact:true}),status=hint.locator('#ms-dex-figures-status');
  await figureToggle.click();
  await refresh.click();
  await status.filter({hasText:'Checked 5 posts; 5 have newly saved figures. 1 post is still to check.'}).waitFor();
  assert.deepEqual(refreshes,['receipt-a','receipt-b','third','fourth','fifth']);
  assert.equal(await figures.evaluate(node=>node.open),true,'Refresh leaves the tools open');
  assert.equal(await refresh.evaluate(node=>document.activeElement===node),true,'Refresh returns keyboard focus to the same control');
  assert.match(await hint.innerText(),/30 post clicks from 250 impressions/);
  refreshFailure='sixth';
  await refresh.click();
  await status.filter({hasText:'A Buffer check didn’t complete. Existing figures were kept.'}).waitFor();
  assert.match(await hint.innerText(),/30 post clicks from 250 impressions/);
  refreshFailure='';
  await refresh.click();
  await status.filter({hasText:'Checked 1 post; 0 have newly saved figures.'}).waitFor();
  await refresh.click();
  await status.filter({hasText:'No posts to refresh now.'}).waitFor();
  assert.deepEqual(refreshes,['receipt-a','receipt-b','third','fourth','fifth','sixth','sixth']);
  assert.equal(saves.length,2);
  limited=true;
  await openWeekly(persisted);
  await hint.getByText('Check the publishing calendar before comparing results.',{exact:true}).waitFor();
  assert.equal(await example.count(),0);
  assert.equal(await plan.count(),0);
  assert.ok(actions.every(r=>['dtrms_save','dtrms_pub_calendar','dtrms_pub_refresh','dtrms_pub_preview','dtrms_pub_metrics_settings'].includes(r.action)),JSON.stringify(actions));
  assert.ok(actions.filter(r=>r.revision==='7').length>=4);
  assert.deepEqual(errors,[]);
  console.log('Dex weekly plan: exact campaign, day and format; occupied slots fail closed; saved draft resumes across reload; booked posts stay read-only; weekly figures refresh is limited and never publishes');
 } finally {await browser.close();}
})().catch(ex=>{console.error(ex);process.exitCode=1;});
