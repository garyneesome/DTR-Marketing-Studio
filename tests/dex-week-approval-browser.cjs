'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 for(const width of [320,390,1120]){
  const front=width<600,page=await browser.newPage({viewport:{width,height:844}});
  const errors=[],saves=[],actions=[];
  let workspace,weekly,limited=false,items=[],holdSave=null;
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>errors.push(error.message));
  try{
   await page.route('https://approval.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main class="dtrms-wrap'+(front?' dtrms-front':'')+'"><div id="dtrms-app"></div></main>'}));
   await page.route('https://approval.test/ajax',async r=>{
    const p=new URLSearchParams(r.request().postData()),action=p.get('action');actions.push(action);
    let data={};
    if(action==='dtrms_dex_weekly_status')data={weekly};
    if(action==='dtrms_pub_calendar'){
     data={items,limited};
    }
    if(action==='dtrms_media_read')return r.fulfill({status:404,json:{success:false,data:{message:'Missing artwork'}}});
    if(action==='dtrms_save'){
     if(holdSave)await holdSave;
     workspace=JSON.parse(p.get('state'));workspace.revision++;saves.push(workspace);
     data={revision:workspace.revision};
    }
    return r.fulfill({json:{success:true,data}});
   });
   await page.goto('https://approval.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
   ({workspace,weekly}=await page.evaluate(()=>{
    const M=DTRMSModel,day=M.today(),tomorrow=M.offsetDate(day,1),yesterday=M.offsetDate(day,-1),link='https://approval.test/listen';
    const campaign=(name,id,kinds,opts={})=>{
     const x={...M.newCampaign({name,type:'Music release',date:tomorrow,link}),id,...opts};
     x.drafts=M.promotionBatch(x,'Test',{kinds,date:day,phase:M.instagramPhases[0],label:'Dex weekly drafts'});
     for(const d of x.drafts){d.approved=false;d.batchWaiting=false;d.text='Caption for '+name+' on '+d.kind;}
     return x;
    };
    const first=campaign('Demo release','release',['Facebook post','Instagram post','Instagram / Facebook Story']);
    const second=campaign('Demo radio','radio',['Facebook post','Instagram post']);
    second.drafts.find(d=>d.kind==='Instagram post').imageId='b'.repeat(64);
    const shop=campaign('Example shop','shop',['Facebook post'],{nativeProductId:123});
    const old=campaign('Earlier post','older',['Facebook post']);old.drafts[0].packageDate=yesterday;
    const booked=campaign('Other release','booked',['Instagram post']);
    const video=campaign('Video release','clip',['TikTok video']);
    return {workspace:{revision:0,brand:'DTR',welcome:true,campaigns:[first,second,shop,old,booked,video]},weekly:{enabled:true,prepared:true,week:day,items:[]}};
   }));
   const booked=workspace.campaigns.find(x=>x.id==='booked').drafts[0];
   const receipt={key:'existing',campaign:'booked',draft:booked.id,kind:booked.kind,receipt:{id:'existing',state:'scheduled',status:'scheduled',delivery:'automatic',dueAt:new Date(Date.now()+86400000).toISOString()}};
   items=[receipt];
   await page.evaluate(({front,workspace,weekly})=>{window.DTRMS={front,state:workspace,dexWeekly:weekly,ajax:'https://approval.test/ajax',nonce:'test',version:'0.275.99'};},{front,workspace,weekly});
   await page.addScriptTag({path:path.resolve('assets/studio.js')});
   const closeGuide=page.getByRole('button',{name:'Close guide',exact:true});if(await closeGuide.count())await closeGuide.click();
   const dialog=page.locator('#ms-modal');
   const entry=dialog.getByRole('button',{name:'Review this week’s feed posts',exact:true});
   const review=async()=>{
    const tools=page.locator('.ms-today-tools:not([open])>summary');if(await tools.count())await tools.click();
    await page.getByRole('button',{name:'Review my week',exact:true}).click();
   };
   limited=true;await review();
   await dialog.getByText(/Publishing records are incomplete/).waitFor();
   assert.equal(await entry.count(),0);
   limited=false;await dialog.getByRole('button',{name:'Close',exact:true}).click();await review();
   await entry.click();
   const form=dialog.locator('#ms-dex-week-approval'),boxes=form.getByRole('checkbox'),submit=form.getByRole('button',{name:'Approve selected posts'});
   await form.getByText('1 more post needs a separate review. They will not be changed here.').waitFor();
   assert.equal(await boxes.count(),3,'Only eligible & renderable feed posts are selectable');
   assert.equal(await boxes.evaluateAll(els=>els.some(el=>el.checked)),false);
   assert.equal(await submit.isEnabled(),false);
   assert.equal(await form.locator('img').count(),3);
   assert.ok(await form.locator('img').first().evaluate(img=>img.complete&&img.naturalWidth>0));
   assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.ok(await form.locator('label').evaluateAll(els=>els.every(el=>el.getBoundingClientRect().height>=44)));
   await form.getByRole('checkbox',{name:'Approve Facebook post for Demo release',exact:true}).check();
   await form.getByRole('checkbox',{name:'Approve Facebook post for Demo radio',exact:true}).check();
   assert.equal(await form.getByRole('status').innerText(),'2 selected');
   const first=workspace.campaigns[0].drafts.find(d=>d.kind==='Facebook post');
   items=[receipt,{...receipt,key:'late-attempt',campaign:'release',draft:first.id,kind:first.kind}];
   await submit.click();
   await form.getByText(/Nothing was approved/).waitFor();
   assert.equal(saves.length,0);
   items=[receipt];limited=true;
   await submit.click();
   await form.getByText(/Nothing was approved/).waitFor();
   assert.equal(saves.length,0);
   limited=false;
   let finish;holdSave=new Promise(resolve=>{finish=resolve;});
   try{
    await submit.click();
    await dialog.getByRole('heading',{name:'Saving your work'}).waitFor();
    assert.equal(await dialog.getByRole('heading',{name:'Feed posts approved'}).count(),0);
   }finally{finish();holdSave=null;}
   await dialog.getByText('2 posts approved. Nothing scheduled or sent.').waitFor();
   assert.equal(saves.length,1);
   const approved=workspace.campaigns.flatMap(x=>x.drafts.filter(d=>d.approved).map(d=>[x.id,d.kind]));
   assert.deepEqual(approved,[['release','Facebook post'],['radio','Facebook post']]);
   await dialog.getByRole('button',{name:'Back to weekly review'}).click();
   await entry.waitFor();
   assert.ok(!actions.some(x=>/^dtrms_pub_(?!calendar$)|^dtrms_ai/.test(x)));
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
};
