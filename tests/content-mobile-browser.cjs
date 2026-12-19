'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 for(const width of [320,390]){
  const page=await browser.newPage({viewport:{width,height:760},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[],actions=[];let records=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://saved.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  await page.route('https://saved.test/save',r=>{
   const action=new URLSearchParams(r.request().postData()).get('action');
   actions.push(action);
   return r.fulfill({json:{success:true,data:{items:records,limited:false}}});
  });
  await page.goto('https://saved.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(()=>{window.DTRMS={front:true,canConfigure:false,ajax:'https://saved.test/save',nonce:'fixture',providers:{},
   state:{revision:0,welcome:true,onboarding:{stage:'complete'},campaigns:[{id:'release',name:'Saved test release',type:'Music release',drafts:[
    {id:'resume',kind:'Instagram post',text:'Listen using the saved draft',approved:false,resumeStep:'artwork'},
    {id:'ready',kind:'Facebook post',text:'Ready to go',approved:true},
    {id:'grouped',kind:'Facebook post',text:'Grouped draft only',approved:false,batchId:'promotion',batchLabel:'First promotion'}
   ]}]}};});
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
  const search=page.getByRole('searchbox',{name:'Search saved posts',exact:true}),results=page.locator('#ms-phone-posts'),group=page.locator('.ms-mobile-groups'),count=page.locator('#ms-phone-count');
  const filters=page.locator('#ms-studio-filters'),resume=results.getByRole('button',{name:'Resume Instagram post at artwork',exact:true});
  await resume.waitFor();
  assert.equal(await filters.evaluate(el=>el.open),false);
  assert.equal(await page.locator('.ms-phone-library').evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('.ms-mobile-groups'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
  assert.ok(await resume.evaluate(el=>el.offsetHeight>=44&&el.scrollWidth<=el.clientWidth+1));
  assert.equal(await results.locator('[data-phone-thumb="grouped"]').count(),0);
  await search.fill('grouped draft');
  await results.locator('[data-phone-thumb="grouped"]').waitFor();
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
  assert.ok(actions.length>0&&actions.every(a=>a==='dtrms_pub_calendar'));
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Phone Content: search finds grouped posts, filters reset, direct resume reopens the saved step, and a new receipt blocks editing without writes.');
};
