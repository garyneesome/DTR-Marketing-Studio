'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{});
 try{
  const page=await browser.newPage({viewport:{width:390,height:900},timezoneId:'Europe/London'}),actions=[],saves=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(9000);
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
  const entry=(id,campaign,clicks)=>({key:id,campaign,draft:id,kind:'Instagram post',channelId:'dtr-ig',channel:'DTR Instagram',receipt:{state:'queued',status:'sent',id,delivery:'automatic',sentAt:'2026-12-07T12:00:00Z',dueAt:'2026-12-07T12:00:00Z',bufferCounts:{clicks,impressions:200}}});
  const records=[entry('receipt-a','older',5),entry('receipt-b','release',20)];
  const conflict={key:'occupied',campaign:'different',draft:'already-scheduled',kind:'Instagram post',channelId:'dtr-ig',receipt:{state:'queued',status:'scheduled',id:'occupied-post',dueAt:'2026-12-20T12:00:00Z'}};
  let occupied=false;
  await page.route('https://studio.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body>'}));
  await page.route('https://studio.test/save',r=>{
   const p=new URLSearchParams(r.request().postData()),action=p.get('action');
   actions.push({action,revision:p.get('revision')});
   if(action==='dtrms_pub_calendar')return r.fulfill({json:{success:true,data:{limited:false,items:occupied?[...records,conflict]:records}}});
   if(action==='dtrms_save'){
    const state=JSON.parse(p.get('state'));saves.push(state);
    return r.fulfill({json:{success:true,data:{revision:state.revision+1}}});
   }
   return r.fulfill({status:400,json:{success:false,data:{message:'Unexpected request'}}});
  });
  await page.goto('https://studio.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
  await page.evaluate(()=>{window.DTRMS={front:true,nativeShop:true,version:'0.275.5',ajax:'https://studio.test/save',nonce:'test',state:{revision:7,brand:'DTR',welcome:true,campaigns:[
   {id:'older',name:'Previous show',type:'Radio show',date:'2026-10-25'},
   {id:'release',name:'Winter Release',type:'Music release',date:'2026-12-20'}
  ]}};});
  await page.addScriptTag({path:path.resolve('assets/studio.js')});
  const initialClose=page.getByRole('button',{name:'Close guide',exact:true});
  if(await initialClose.count())await initialClose.click();
  await page.locator('[data-action="nav:weekly"]').filter({visible:true}).first().click();
  const hint=page.locator('[data-dex-week]'),dialog=page.locator('#ms-modal'),plan=hint.getByRole('button',{name:'Plan this promotion',exact:true});
  await plan.waitFor();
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
  await dialog.getByRole('heading',{name:'Dex · Promotions prepared'}).waitFor();
  assert.equal(saves.length,1);
  const [draft]=saves[0].campaigns.find(c=>c.id==='release').drafts;
  assert.equal(saves[0].campaigns.find(c=>c.id==='release').drafts.length,1);
  assert.equal(draft.kind,'Instagram post');assert.equal(draft.packageDate,'2026-12-20');assert.equal(draft.approved,false);
  assert.ok(actions.every(r=>['dtrms_save','dtrms_pub_calendar'].includes(r.action)),JSON.stringify(actions));
  assert.ok(actions.filter(r=>r.revision==='7').length>=4);
  assert.deepEqual(errors,[]);
  console.log('Dex weekly plan: exact campaign, day and format; occupied slots fail closed; one unapproved draft');
 } finally {await browser.close();}
})().catch(ex=>{console.error(ex);process.exitCode=1;});
