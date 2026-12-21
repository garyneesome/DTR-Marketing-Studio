'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 for(const [width,mixed] of [[320,false],[390,false],[1120,false],[320,true],[390,true]]){
  const front=width<600,page=await browser.newPage({viewport:{width,height:860}});
  page.setDefaultTimeout(9000);
  let workspace,weekly,bufferConfigured=false,conflict=false,uncertain=false;
  const items=[],attempts=[],actions=[],errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  try{
   await page.route('https://dexplan.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main class="dtrms-wrap'+(front?' dtrms-front':'')+'"><div id="dtrms-app"></div></main>'}));
   await page.route('https://dexplan.test/ajax',async r=>{
    const raw=r.request().postData(),p=new URLSearchParams(raw);
    if((r.request().headers()['content-type']||'').includes('multipart/form-data')){
     for(const m of raw.matchAll(/name="([^"]+)"\r\n\r\n([^\r\n]*)/g))p.set(m[1],m[2]);
    }
    const action=p.get('action');actions.push(action);
    let data={};
    if(action==='dtrms_pub_calendar')data={items,limited:false,bufferConfigured};
    if(action==='dtrms_dex_weekly_status')data={weekly};
    if(action==='dtrms_pub_orgs')data={organizations:[{id:'first',name:'First test workspace'},{id:'second',name:'Second test workspace'}]};
    if(action==='dtrms_pub_channels')data={channels:p.get('org')==='first'?[]:[{id:'fb-page',name:'Test Facebook page',service:'facebook',type:'page'},{id:'ig-business',name:'Test Instagram business',service:'instagram',type:'business'},{id:'ig-reminder',name:'Personal Instagram',service:'instagram',type:'profile'}]};
    if(action==='dtrms_pub_slots')data={slots:conflict?[{channelId:'fb-page',dueAt:new Date(workspace.campaigns[0].drafts[0].packageDate+'T20:30').toISOString()}]:[],cursor:''};
    if(action==='dtrms_pub_receipt')data={receipt:null};
    if(action==='dtrms_pub_schedule'){
     attempts.push(Object.fromEntries([...p].filter(([key])=>!['image','preview'].includes(key))));
     assert.match(p.get('image'),/^data:image\/png;base64,/);
     if(uncertain||(mixed&&attempts.length===2))return r.fulfill({status:503,json:{success:false,data:{message:'Fixture uncertain outcome'}}});
     const receipt={id:'scheduled-'+attempts.length,state:'scheduled',status:'scheduled',delivery:'automatic',dueAt:p.get('due')};
     const {campaign,draft,channel}=attempts.at(-1);
     items.push({key:receipt.id,campaign,draft,channelId:channel,kind:'Facebook post',receipt});
     data={receipt};
    }
    await r.fulfill({json:{success:true,data}});
   });
   await page.goto('https://dexplan.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
   ({workspace,weekly}=await page.evaluate(mixed=>{
    const M=DTRMSModel,today=M.today(),day=M.offsetDate(today,1);
    const make=(id,name,kind,approved=true,opts={})=>{
     const x={...M.newCampaign({name,type:'Music release',date:day,link:'https://dexplan.test/music'}),id,...opts};
     x.drafts=M.promotionBatch(x,'DTR',{kinds:[kind],date:day,phase:M.instagramPhases[0],label:'Dex weekly drafts'});
     for(const d of x.drafts){d.approved=approved;d.text='Test caption for '+name;}
     return x;
    };
    const campaigns=[make('fb','Demo release','Facebook post'),make('ig','Demo event','Instagram post'),make('draft','Not approved','Facebook post',false),make('booked','Existing booking','Facebook post'),make('shop','Shop offer','Instagram post',true,{nativeProductId:22})];
    if(mixed)campaigns.push(make('third','Third promotion','Facebook post'),make('skip','Leave for later','Instagram post'));
    return {workspace:{revision:0,brand:'DTR',welcome:true,campaigns},weekly:{enabled:true,prepared:true,week:today,items:[]}};
   },mixed));
   items.push({key:'previous',campaign:'booked',draft:workspace.campaigns[3].drafts[0].id,channelId:'fb-page',receipt:{id:'previous',state:'scheduled',status:'scheduled',delivery:'automatic',dueAt:new Date(Date.now()+86400000).toISOString()}});
   await page.evaluate(({front,workspace,weekly})=>{window.DTRMS={front,state:workspace,dexWeekly:weekly,ajax:'https://dexplan.test/ajax',nonce:'test',version:'0.275.103'};},{front,workspace,weekly});
   await page.addScriptTag({path:path.resolve('assets/studio.js')});
   const guide=page.getByRole('button',{name:'Close guide',exact:true});if(await guide.count())await guide.click();
   const dialog=page.locator('#ms-modal'),plan=dialog.getByRole('button',{name:'Plan approved posts in Buffer',exact:true});
   const open=async()=>{
    const tools=page.locator('.ms-today-tools:not([open])>summary');if(await tools.count())await tools.click();
    await page.getByRole('button',{name:'Review my week',exact:true}).click();
    await dialog.getByRole('heading',{name:'This week’s saved posts'}).waitFor();
   };
   await open();
   assert.equal(await plan.count(),0);
   assert.equal(actions.includes('dtrms_pub_orgs'),false);
   bufferConfigured=true;
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await open();await plan.click();
   await dialog.getByRole('button',{name:'First test workspace'}).click();
   await dialog.getByText(/no matching automatic/).waitFor();
   await dialog.getByRole('button',{name:'Back to weekly review'}).click();
   await plan.click();
   await dialog.getByRole('button',{name:'Second test workspace'}).click();
   const f=dialog.locator('#ms-dex-schedule'),next=f.locator('button[type=submit]'),check=f.getByRole('button',{name:'Check accounts and times'});
   await next.waitFor({state:'attached'});
   if(front){
    await f.getByText('Step 1 of 2',{exact:true}).waitFor();
    assert.equal(await next.isVisible(),false);
    assert.equal(await f.getByRole('img').count(),0);
    assert.equal(await f.locator('input[type=datetime-local]:visible').count(),0);
    assert.equal(await dialog.getByRole('button',{name:'Step help'}).count(),0);
    const preview=f.getByText(/^Preview post/).first();
    await preview.click();
    await f.getByRole('img',{name:'Approved artwork'}).waitFor();
    await preview.click();
    assert.ok(await check.evaluate(el=>el.getBoundingClientRect().height>=44));
    if(width===320&&!mixed&&process.env.DTR_MOBILE_SCREENSHOTS)await page.screenshot({path:process.env.DTR_MOBILE_SCREENSHOTS+'/phone-plan.png'});
   }
   const select=f.locator('select');
   if(mixed){
    for(const [title,time] of [['Demo release','20:00'],['Demo event','20:30'],['Third promotion','21:00']]){
     const card=f.locator('section').filter({hasText:title});
     await card.locator('select').selectOption('0');
     await card.locator('input').fill(workspace.campaigns[0].drafts[0].packageDate+'T'+time);
    }
    await check.click();await f.getByText(/No clashes found/).waitFor();
    await next.click();await dialog.getByRole('heading',{name:'Scheduling stopped'}).waitFor();
    const group=title=>dialog.locator('section').filter({has:page.getByRole('heading',{name:title,exact:true})});
    assert.match(await group('Booked in Buffer (1)').innerText(),/Demo release.*Facebook post[\s\S]*Test Facebook page/);
    assert.match(await group('Check in Buffer (1)').innerText(),/Demo event.*Instagram post[\s\S]*Test Instagram business/);
    assert.match(await group('Not sent to Buffer (1)').innerText(),/Third promotion/);
    await dialog.getByText('Not selected (1)',{exact:true}).click();
    await dialog.getByText('Leave for later · Instagram post',{exact:true}).waitFor();
    assert.ok(await dialog.locator('.ms-dex-approval-list').first().evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.equal(await dialog.getByRole('button',{name:/schedule|retry/i}).count(),0);
    await dialog.getByRole('button',{name:'Open publishing calendar'}).click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(attempts.length,2,'A mixed batch must not submit after an uncertain attempt');
    assert.deepEqual(errors,[]);
    continue;
   }
   assert.equal(await select.count(),2);
   assert.deepEqual(await select.evaluateAll(els=>els.map(el=>el.value)),['','']);
   assert.equal(await f.getByRole('option',{name:/Personal Instagram/}).count(),0);
   assert.ok(await f.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await check.click();await f.getByText('Choose at least one account.').waitFor();
   assert.equal(await next.isEnabled(),false);
   const facebook=f.locator('section').filter({hasText:'Demo release'});
   await facebook.locator('select').selectOption('0');
   await facebook.locator('input[type=datetime-local]').waitFor();
   const day=workspace.campaigns[0].drafts[0].packageDate;
   await facebook.locator('[type=datetime-local]').fill(day+'T20:00');
   await check.click();await f.getByText('Demo release · Facebook post',{exact:false}).last().waitFor();
   await f.getByText(/No clashes found/).waitFor();
   assert.match(await f.getByRole('status').innerText(),/Test Facebook page[\s\S]*Skipped 1/);
   assert.ok(await next.isEnabled());
   assert.equal(attempts.length,0);
   if(front){
    await f.getByText('Step 2 of 2',{exact:true}).waitFor();
    assert.equal(await check.isVisible(),false);
    assert.ok(await next.evaluate(el=>el.getBoundingClientRect().height>=44));
    assert.ok(await f.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(width===320&&process.env.DTR_MOBILE_SCREENSHOTS)await page.screenshot({path:process.env.DTR_MOBILE_SCREENSHOTS+'/phone-review.png'});
    await f.getByRole('button',{name:'Edit accounts and times'}).click();
    assert.equal(await facebook.locator('[type=datetime-local]').inputValue(),day+'T20:00');
    assert.equal(await next.isVisible(),false);
    await f.getByText('Step 1 of 2',{exact:true}).waitFor();
   }
   await facebook.locator('[type=datetime-local]').fill(day+'T20:30');
   assert.equal(await next.isEnabled(),false);
   await check.click();await f.getByText(/No clashes found/).waitFor();
   conflict=true;
   await next.click();
   await f.getByText(/Already scheduled in Buffer or Studio/).waitFor();
   assert.equal(attempts.length,0,'A fresh clash must prevent submission');
   assert.equal(await next.isEnabled(),false);
   if(front)assert.equal(await check.isVisible(),true);
   conflict=false;
   await check.click();await f.getByText(/No clashes found/).waitFor();
   await next.click();
   await dialog.getByRole('heading',{name:'Buffer schedule confirmed'}).waitFor();
   await dialog.getByRole('heading',{name:'Booked in Buffer (1)'}).waitFor();
   assert.equal(attempts.length,1);
   assert.equal(attempts[0].campaign,'fb');
   assert.equal(attempts[0].channel,'fb-page');
   assert.equal(attempts[0].due,new Date(day+'T20:30').toISOString());
   await dialog.getByRole('button',{name:'Back to weekly review'}).click();
   await plan.click();
   await dialog.getByRole('button',{name:'Second test workspace'}).click();
   await f.waitFor();
   assert.equal(await f.locator('select').count(),1);
   assert.match(await f.innerText(),/Demo event/);
   assert.doesNotMatch(await f.innerText(),/Demo release/);
   assert.equal(attempts.length,1);
   await f.locator('select').selectOption('0');
   await f.locator('[type=datetime-local]').fill(day+'T21:00');
   await check.click();await f.getByText(/No clashes found/).waitFor();
   const existing={key:'late-record',campaign:'ig',draft:workspace.campaigns[1].drafts[0].id,channelId:'ig-business',receipt:{state:'pending'}};
   items.push(existing);
   await next.click();
   await dialog.getByRole('heading',{name:'Scheduling stopped'}).waitFor();
   assert.equal(attempts.length,1,'A new pending receipt must stop submission');
   items.pop();
   await dialog.getByRole('button',{name:'Back to weekly review'}).click();
   await plan.click();await dialog.getByRole('button',{name:'Second test workspace'}).click();
   await f.locator('select').selectOption('0');
   await f.locator('[type=datetime-local]').fill(day+'T21:00');
   await check.click();await f.getByText(/No clashes found/).waitFor();
   uncertain=true;
   await next.click();
   await dialog.getByText(/The last request may have succeeded/).waitFor();
   assert.equal(attempts.length,2,'Uncertain requests are not retried automatically');
   assert.equal(actions.includes('dtrms_save'),false,'Planning must not mutate workspace drafts');
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
};
