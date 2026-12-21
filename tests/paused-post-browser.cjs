'use strict';
const assert=require('node:assert/strict'),path=require('node:path');

module.exports=async browser=>{
 for(const width of [320,390]){
  const page=await browser.newPage({viewport:{width,height:760},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(10000);
  const actions=[],errors=[];
  const key='dtrms-navigation-v1:/:7:paused-post';
  let failSave=true,records=[],saves=0;
  let workspace={revision:0,welcome:true,onboarding:{stage:'complete'},campaigns:[
   {id:'campaign',name:'Mobile release',type:'Music release',drafts:[
    {id:'paused',kind:'Instagram post',text:'Listen to the new release.',resumeStep:'wording'},
    {id:'other',kind:'Facebook post',text:'An unrelated draft.',batchId:'group',batchLabel:'Another promotion'}
   ]},
   {id:'older',name:'Other campaign',type:'Other',drafts:[{id:'other-checkpoint',kind:'Facebook post',text:'Other work.',resumeStep:'review'}]}
  ]};
  page.on('pageerror',ex=>errors.push(ex.message));
  await page.route('https://pause.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  await page.route('https://pause.test/save',r=>{
   const p=new URLSearchParams(r.request().postData()),action=p.get('action');
   actions.push(action);
   if(action==='dtrms_save'){
    if(failSave)return r.fulfill({status:503,json:{success:false,data:{message:'Fixture save unavailable'}}});
    workspace=JSON.parse(p.get('state'));workspace.revision++;saves++;
    return r.fulfill({json:{success:true,data:{revision:workspace.revision}}});
   }
   return r.fulfill({json:{success:true,data:{items:records,limited:false}}});
  });
  async function openStudio(user=7){
   await page.goto('https://pause.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   await page.evaluate(({state,user})=>{window.DTRMS={front:true,canConfigure:false,sessionUser:user,ajax:'https://pause.test/save',nonce:'fixture',providers:{},state};},{state:workspace,user});
   for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  }
  const tabs=page.getByRole('navigation',{name:'Mobile navigation'}),dialog=page.getByRole('dialog'),today=page.locator('.ms-phone-home');
  const heading=today.getByRole('heading',{name:'Pick up where you left off',exact:true});
  const button=today.getByRole('button',{name:'Resume my draft',exact:true});
  const artwork=page.locator('#ms-draft-form[data-wizard-current="artwork"]');
  const caption=page.locator('#ms-draft-form [name="text"]');
  await openStudio();
  await tabs.getByRole('button',{name:'Content',exact:true}).tap();
  await page.locator('#ms-studio-campaign').selectOption('campaign');
  await page.getByRole('button',{name:'Resume Instagram post at wording',exact:true}).tap();
  await caption.fill('Listen to the release on Saturday.');
  await dialog.getByRole('button',{name:'Continue to artwork',exact:true}).tap();
  await dialog.getByRole('button',{name:'Save for later',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Your changes are not confirmed',exact:true}).waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  failSave=false;
  await dialog.getByRole('button',{name:'Retry & continue',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
  assert.match(await dialog.innerText(),/Saved at Artwork/);
  assert.equal(workspace.campaigns[0].drafts[0].approved,false);
  await dialog.getByRole('button',{name:'Back to Today',exact:true}).tap();
  await heading.waitFor();
  assert.match(await today.innerText(),/Mobile release[\s\S]*Instagram post · Artwork/);
  assert.ok(await button.evaluate(el=>el.offsetHeight>=44&&el.clientWidth>=el.scrollWidth));
  await openStudio(8);
  await page.getByRole('heading',{name:'Create & explore',exact:true}).waitFor();
  assert.equal(await heading.count(),0,'Another account must not show this device shortcut');
  await openStudio();
  await heading.waitFor();
  await button.tap();
  await artwork.waitFor();
  assert.equal(await caption.inputValue(),'Listen to the release on Saturday.');
  await dialog.getByRole('button',{name:'Close guide',exact:true}).tap();
  records=[{key:'error',campaign:'campaign',draft:'other',kind:'Facebook post',receipt:{id:'saved',state:'queued',status:'error',delivery:'automatic'}}];
  await openStudio();
  await today.getByRole('button',{name:'Review publishing issues',exact:true}).waitFor();
  await page.getByRole('button',{name:'Resume saved draft',exact:true}).waitFor();
  await button.count().then(n=>assert.equal(n,0));
  records=[{key:'receipt',campaign:'campaign',draft:'paused',kind:'Instagram post',receipt:{id:'posted',state:'queued',status:'sent',delivery:'automatic'}}];
  await page.getByRole('button',{name:'Resume saved draft',exact:true}).tap();
  await page.getByText('This draft is no longer available for editing. Check the saved publishing records in Calendar.',{exact:true}).waitFor();
  assert.equal(await artwork.count(),0);
  assert.equal(saves,1);
  // An older release stored a single pointer; the next successful pause keeps both.
  records=[];
  await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({campaignId:'campaign',draftId:'paused'})),key);
  await openStudio();
  await heading.waitFor();
  assert.equal(await page.locator('.ms-today-saved-drafts').count(),0);
  await tabs.getByRole('button',{name:'Content',exact:true}).tap();
  await page.locator('#ms-studio-campaign').selectOption('older');
  await page.getByRole('button',{name:'Resume Facebook post at final review',exact:true}).tap();
  await dialog.getByText('Save without publishing',{exact:true}).tap();
  await dialog.getByRole('button',{name:'Save for later',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Back to Today',exact:true}).tap();
  await heading.waitFor();
  assert.match(await today.innerText(),/Other campaign[\s\S]*Facebook post · Final review/);
  await openStudio();
  await heading.waitFor();
  const more=page.locator('.ms-today-saved-drafts'),tile=more.getByRole('button',{name:'Resume Instagram post for Mobile release',exact:true});
  assert.equal(await more.evaluate(el=>el.open),false);
  assert.equal(await tile.count(),0);
  await more.getByText('Other saved drafts',{exact:true}).tap();
  assert.ok((await tile.boundingBox()).height>=44);
  await tile.tap();
  await artwork.waitFor();
  assert.equal(await caption.inputValue(),'Listen to the release on Saturday.');
  await dialog.getByRole('button',{name:'Close guide',exact:true}).tap();
  assert.equal(saves,2,'Browsing older pauses does not edit, duplicate or publish drafts');
  // A completed older draft is not offered after the publishing check.
  records=[{key:'receipt',campaign:'campaign',draft:'paused',kind:'Instagram post',receipt:{id:'posted',state:'queued',status:'sent',delivery:'automatic'}}];
  await openStudio();
  await heading.waitFor();
  assert.equal(await more.count(),0);
  assert.ok(actions.every(a=>['dtrms_save','dtrms_pub_calendar'].includes(a)),JSON.stringify(actions));
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Phone pause/resume: waits for save confirmation, restores the exact step and text, scopes shortcuts to the signed-in user, and never edits a published post.');
};
