'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 for(const width of [320,390]){
  const page=await browser.newPage({viewport:{width,height:760},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[],actions=[],snapshotReads=[];
  page.on('pageerror',err=>errors.push(err.message));
  const future=new Date(Date.now()+12*864e5).toISOString(),past=new Date(Date.now()-4*864e5).toISOString();
  let limited=true;
  const receipt=(key,draft,status,dueAt)=>({key,campaign:'first',draft,kind:'Facebook post',channel:'Fixture Facebook',receipt:{id:key,state:'queued',status,delivery:'automatic',dueAt}});
  const records=[receipt('earlier','published','sent',past),receipt('next','queued','scheduled',future),receipt('error','error','error',past)];
  records[1].receipt.hasPreview=true;
  const snapshot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
  await page.route('https://calendar.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  await page.route('https://calendar.test/save',r=>{
   const params=new URLSearchParams(r.request().postData()),action=params.get('action');
   actions.push(action);
   if(action==='dtrms_pub_preview'){
    snapshotReads.push(params.get('key'));
    return r.fulfill({json:{success:true,data:{image:snapshot,text:'Exact caption submitted to Buffer',video:false}}});
   }
   return r.fulfill({json:{success:true,data:{items:records,limited}}});
  });
  await page.goto('https://calendar.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(date=>{window.DTRMS={front:true,canConfigure:false,ajax:'https://calendar.test/save',nonce:'fixture',providers:{},state:{welcome:true,onboarding:{stage:'complete'},campaigns:[
   {id:'first',name:'Shop news',type:'Merchandise',drafts:[{id:'pending',kind:'Instagram post',text:'Draft for review',approved:false},
    {id:'manual',kind:'Facebook post',text:'Future phone post',approved:true,manualReminderAt:date}]},
   {id:'other',name:'Radio show',type:'Radio show',drafts:[{id:'other-draft',kind:'Instagram post',text:'Radio draft',approved:false}]}
  ]}};},future);
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Calendar',exact:true}).tap();
  const guide=page.locator('.ms-agenda-next'),tiles=page.locator('.ms-agenda-tiles'),posts=page.locator('.ms-phone-agenda-post'),status=page.locator('.ms-agenda-result'),filters=page.locator('.ms-agenda-options');
  await guide.getByRole('button',{name:'Load publishing records'}).waitFor();
  assert.equal(await tiles.locator('.ms-agenda-total').allTextContents().then(xs=>xs.join('')),'———','Incomplete history cannot imply a zero or permissions to publish');
  assert.equal(await filters.evaluate(el=>el.open),false);
  limited=false;
  await guide.getByRole('button',{name:'Load publishing records'}).tap();
  await guide.getByRole('button',{name:'Check live status'}).waitFor();
  assert.equal(await guide.locator('button').count(),1);
  assert.equal(await guide.getAttribute('data-agenda-lead'),'check');
  assert.ok((await guide.locator('button').boundingBox()).height>=52);
  assert.equal(await tiles.getByRole('button').count(),3);
  await tiles.locator('[data-action="phone-cal-filter:priority"]').tap();
  assert.match(await status.innerText(),/^3 posts · Needs action$/);
  assert.equal(await posts.count(),3);
  assert.equal(await posts.filter({hasText:'Published by Buffer'}).count(),0);
  await tiles.locator('[data-action="phone-cal-filter:planned"]').tap();
  assert.match(await status.innerText(),/^2 posts · Scheduled$/);
  assert.equal(await posts.filter({hasText:'Manual reminder planned'}).count(),1);
  assert.equal(await posts.filter({hasText:'Scheduled'}).count(),1);
  assert.equal(await posts.filter({hasText:'Needs your review'}).count(),0);
  await filters.locator('summary').tap();
  await page.locator('#ms-calendar-campaign').selectOption('other');
  assert.equal(await posts.count(),0);
  assert.match(await status.innerText(),/Radio show/);
  await filters.getByRole('button',{name:'Week view',exact:true}).tap();
  await page.getByText('Swipe left or right to change week',{exact:true}).waitFor();
  await filters.getByRole('button',{name:'Reset calendar filters',exact:true}).tap();
  assert.match(await status.innerText(),/^6 posts · All posts$/);
  assert.equal(await filters.evaluate(el=>el.open),false);
  assert.equal(await tiles.locator('[data-action="phone-cal-filter:all"]').evaluate(el=>el===document.activeElement),true);
  assert.equal(await posts.filter({hasText:'Published by Buffer'}).count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const scheduled=page.locator('[data-action="phone-cal-preview:r|next"]');
  const dialog=page.getByRole('dialog');
  const open=async()=>{
   await scheduled.tap();
   await dialog.getByText('Exact caption submitted to Buffer',{exact:true}).waitFor();
   assert.equal(await dialog.locator('#ms-agenda-image').getAttribute('src'),snapshot);
   await dialog.getByText('Artwork and caption at submission; later Buffer edits are not reflected.',{exact:true}).waitFor();
   await dialog.getByRole('button',{name:'Close guide',exact:true}).tap();
   await dialog.waitFor({state:'hidden'});
  };
  await open();
  assert.deepEqual(snapshotReads,['next'],'The card and its full review share the immutable submission snapshot');
  await open();
  assert.deepEqual(snapshotReads,['next'],'Reopening the same receipt must not download its artwork twice');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await open();
  assert.deepEqual(snapshotReads,['next','next'],'Leaving the page clears saved submission previews too');
  assert.ok(actions.length>=2&&actions.every(a=>['dtrms_pub_calendar','dtrms_pub_preview'].includes(a)));
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Mobile calendar: quick views, incomplete history, scoped filters, reset and read-only guards passed at 320px and 390px.');
};
