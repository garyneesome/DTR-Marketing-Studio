const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async function launchWizard(browser){
 for(const mode of ['social-and-email','email-manager','existing']){
  const page=await browser.newPage({viewport:{width:mode==='social-and-email'?360:1120,height:840}});
  page.setDefaultTimeout(10000);
  const requests=[],errors=[],seen=new Map();
  const origin='https://first-setup.test';
  const fbp={id:'fixture-facebook',name:'Fixture Facebook Page',service:'facebook',type:'page'};
  let mailReady=false;
  let png='',madeKey=false,saved={revision:0,campaigns:[],welcome:false,brand:'Original brand'};
  if(mode==='existing')saved={revision:5,welcome:true,brand:'Saved brand',sourceWebsite:'https://existing.test/',onboarding:{stage:'connections',index:2},campaigns:[{id:'prior',name:'Existing campaign',link:'https://old.example/event',date:'2027-02-01',drafts:[]}]};
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(origin+'/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'}));
  await page.route(origin+'/ajax',route=>{
   const raw=route.request().postData(),p=new URLSearchParams(raw);
   if((route.request().headers()['content-type']||'').includes('multipart/form-data'))for(const m of raw.matchAll(/name="([^"]+)"\r\n\r\n([^\r\n]*)/g))p.set(m[1],m[2]);
   const action=p.get('action');requests.push(action);let data={};
   if(action==='dtrms_pub_schedule'||action?.includes('send'))throw Error('The setup wizard must not send anything');
   if(action==='dtrms_save'){saved=JSON.parse(p.get('state'));saved.revision++;data={revision:saved.revision};seen.set(saved.revision,structuredClone(saved));}
   if(action==='dtrms_pub_settings'){
    if(p.has('key')){
     assert.equal(p.get('verify'),'yes');assert.equal(p.get('free'),'yes');
     if(p.get('key')==='invalid')return route.fulfill({status:403,json:{success:false,data:{message:'Key not accepted. Previous key unchanged.'}}});
     assert.equal(p.get('key'),'private-fixture-key');madeKey=true;
     data={connected:true,organizations:[{id:'workspace',name:'DTR'},{id:'other',name:'Other'}]};
    }else data={connected:madeKey};
   }
   if(action==='dtrms_pub_orgs')data={organizations:[{id:'workspace',name:'DTR'},{id:'other',name:'Other'}]};
   if(action==='dtrms_pub_channels')data={channels:p.get('org')==='workspace'?[fbp,{id:'ignore',name:'Unsupported channel',service:'linkedin'}]:[]};
   if(action==='dtrms_launch_status')data={signups:mailReady,sending:mailReady};
   if(action==='dtrms_pub_calendar')data={items:[],limited:false};
   if(action==='dtrms_media_store'){png=p.get('image');assert.match(png,/^data:image\/(png|jpeg);base64,/);data={id:'a'.repeat(64)};}
   if(action==='dtrms_media_read')data={data:png};
   return route.fulfill({json:{success:true,data}});
  });
  const open=async()=>{
   await page.goto(origin+'/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   await page.evaluate(({origin,mode,saved})=>{window.DTRMS={front:true,launchWizard:true,canConfigure:mode!=='email-manager',sessionUser:37,ajax:origin+'/ajax',mailDesk:origin+'/mail?dtrms_mail=desk',nonce:'fixture',state:saved};},{origin,mode,saved});
   for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  };
  await open();
  const dialog=page.getByRole('dialog');
  if(mode==='existing'){
   assert.equal(await dialog.count(),0);
   assert.equal(saved.campaigns[0].link,'https://old.example/event');
   await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More',exact:true}).click();
   await page.getByRole('button',{name:'Guided setup',exact:true}).click();
   await dialog.getByRole('heading',{name:'Choose your business'}).waitFor();await dialog.locator('[data-action="launch-business:music"]').click();
   await dialog.getByRole('heading',{name:'Your brand and website'}).waitFor();
   assert.equal(await dialog.getByLabel('Brand name').inputValue(),'Saved brand');
   assert.equal(await dialog.locator('[name=source]').inputValue(),'https://existing.test/');
   assert.deepEqual(errors,[]);await page.close();continue;
  }
  await dialog.getByRole('heading',{name:'Choose your business'}).waitFor();await dialog.locator('[data-action="launch-business:music"]').click();
   await dialog.getByRole('heading',{name:'Your brand and website'}).waitFor();
  await page.waitForTimeout(250);const initialCTA=await dialog.getByRole('button',{name:'Continue to appearance'}).boundingBox();
  assert.ok(initialCTA&&initialCTA.y+initialCTA.height<=840,'Brand primary action is within the initial viewport');
  await dialog.getByLabel('Brand name').fill('The Green Label');
  await dialog.getByLabel('Main website or shop link').fill('https://public-example.test/shop');
  if(mode==='social-and-email'){
   await dialog.getByText('Import content from a different WordPress site?',{exact:true}).click();
   await dialog.getByLabel('WordPress site for imports').fill('https://content-example.test');
  }
  await dialog.getByRole('button',{name:'Continue to appearance'}).click();
  await dialog.getByRole('heading',{name:'Choose your Studio appearance'}).waitFor();
  if(mode==='social-and-email'){
   const base64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=24;c.height=24;const ctx=c.getContext('2d');ctx.fillStyle='green';ctx.fillRect(0,0,24,24);return c.toDataURL().split(',')[1];});
   await dialog.getByText('Choose an existing logo or upload my own',{exact:true}).click();
   await dialog.getByLabel('Upload a new logo (optional)').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')});
  }
  await dialog.getByLabel('Opening splash screen').selectOption('logo');
  await dialog.getByRole('button',{name:'Save & continue'}).click();
  await dialog.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
  assert.equal(saved.brand,'The Green Label');assert.equal(saved.defaultPromotionUrl,'https://public-example.test/shop');
  assert.equal(saved.campaigns.length,0);
  if(mode==='social-and-email'){
   assert.equal(saved.defaultLogoId,'a'.repeat(64));assert.equal(saved.sourceWebsite,'https://content-example.test/');
   await dialog.getByRole('checkbox',{name:/Social media/}).check();
  }
  if(mode==='email-manager')await dialog.getByRole('checkbox',{name:/Social media/}).uncheck();
  await dialog.getByRole('checkbox',{name:/Email marketing/}).check();
  await dialog.getByRole('button',{name:'Continue',exact:true}).click();
  if(mode==='social-and-email'){
   await dialog.getByRole('heading',{name:'Set up social publishing'}).waitFor();
   await open();
   await dialog.getByRole('heading',{name:'Set up social publishing'}).waitFor();
   await dialog.getByRole('button',{name:'Check an existing Buffer connection'}).click();
   await dialog.getByText(/No saved key yet/).waitFor();
   await dialog.getByText('New to Buffer? Connect in three steps',{exact:true}).click();
   await dialog.getByLabel('Buffer API key').fill('invalid');
   await dialog.getByRole('checkbox',{name:/checked my Buffer plan/}).check();
   await dialog.getByRole('button',{name:'Save key & check accounts'}).click();
   await dialog.getByText(/Previous key unchanged/).waitFor();
   await dialog.getByLabel('Buffer API key').fill('private-fixture-key');
   await dialog.getByRole('button',{name:'Save key & check accounts'}).click();
   await dialog.getByLabel('Buffer workspace').waitFor();
   await dialog.getByLabel('Buffer workspace').selectOption('workspace');
   await dialog.getByRole('button',{name:'Check this workspace'}).click();
   await dialog.getByLabel('Facebook account').waitFor();
   assert.match(await dialog.getByLabel('Facebook account').locator('option:checked').textContent(),/Fixture Facebook Page/);
   assert.equal(await dialog.getByText('Unsupported channel').count(),0);
   const finish=await dialog.getByRole('button',{name:'Finish later'}).boundingBox();
   assert.ok(finish&&finish.width>95&&finish.height<64,'Footer controls must not wrap letter-by-letter at mobile width');
   await dialog.getByRole('button',{name:'Use these Buffer accounts'}).click();
   await dialog.getByRole('heading',{name:'Set up email marketing'}).waitFor();
   assert.equal(saved.bufferBusinessAccounts[0].channels[0].id,fbp.id);
   assert.equal(saved.bufferBusinessAccounts[0].org,'workspace');
  }
  await dialog.getByRole('heading',{name:'Set up email marketing'}).waitFor();
  assert.match(await dialog.getByRole('link',{name: mode==='email-manager'?/Open email composer/:/Open newsletter setup/}).getAttribute('href'),mode==='email-manager'?/mail_step=compose$/:/mail_step=setup$/);
  await dialog.getByText('Saved settings checked. No email was sent.').waitFor();
  if(mode==='email-manager'){
   assert.ok(!requests.includes('dtrms_pub_settings'));
   await dialog.getByRole('button',{name:'Finish later'}).click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(saved.launchSetup.paused,true);
   await open();assert.equal(await dialog.count(),0);
   await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More',exact:true}).click();
   await page.getByRole('button',{name:'Guided setup',exact:true}).click();
   await dialog.getByRole('heading',{name:'Set up email marketing'}).waitFor();
  }
  mailReady=true;
  await dialog.getByRole('button',{name:'Recheck email settings'}).click();
  await dialog.getByText('Limits configured',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Continue to summary'}).click();
  await dialog.getByRole('heading',{name:'Your setup summary'}).waitFor();
  await dialog.getByRole('button',{name:'Finish setup'}).click();
  await dialog.getByRole('heading',{name:'You’re ready to create a draft'}).waitFor();
  assert.equal(saved.launchSetup.done,true);
  if(mode==='social-and-email')assert.deepEqual(saved.businessPublishingSettings[0].prefs,{facebook:'Schedule through Buffer'});
  assert.equal(JSON.stringify([...seen.values()]).includes('private-fixture-key'),false,'Do not put Buffer credentials into workspace saves');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(mode==='social-and-email'){
   await dialog.getByRole('button',{name:'Create a campaign'}).click();
   assert.equal(await dialog.getByLabel('Website or booking link (optional)').inputValue(),'https://public-example.test/shop');
   assert.equal(await dialog.locator('[name=type]').inputValue(),'Recording session');
   assert.equal(await dialog.locator('[name=goal]').inputValue(),'Generate studio enquiries');
   await dialog.getByRole('button',{name:'Fill example',exact:true}).click();
   assert.equal(await dialog.locator('[name=name]').inputValue(),'Recording session (example)');
   assert.equal(await dialog.locator('[name=genre]').inputValue(),'Recording sessions');
   assert.equal(await dialog.locator('[name=audience]').inputValue(),'Local musicians');
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Studio setup: mobile full setup, logo and default links, Buffer verification, email-only with limited role, pause/reload/resume, existing Workspace, and no sends.');
};
