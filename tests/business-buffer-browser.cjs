const assert=require('node:assert/strict'),path=require('node:path'),M=require('../assets/model.js');
module.exports=async function businessBuffer(browser){
 const origin='https://business-buffer.test',page=await browser.newPage({viewport:{width:390,height:844}}),requests=[],errors=[];
 page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 const org='fixture-org',fb={id:'cafe-fb',name:'Riverside Café Page',service:'facebook',type:'page'},salon={id:'salon-fb',name:'Salon Page',service:'facebook',type:'page'},ig={id:'cafe-ig',name:'Riverside Instagram',service:'instagram',type:'business'};
 let organizations=[{id:org,name:'Shared workspace'}],channelChecks=[],channels=[salon,fb,ig],profile={id:'coffee',label:'Coffee shop'};
 const make=(id,name,type,businessBrand)=>({...M.normalize(M.newCampaign({name,type:'Special offer',businessType:type,businessBrand,identity:{name:businessBrand,theme:'Warm café'},date:M.today()})),id,drafts:[{id:id+'-post',kind:'Facebook post',approved:true,text:'Fictional approved caption',packageDate:M.today()}]});
 let saved={revision:0,welcome:true,launchSetup:{done:true,social:true,email:false},brand:'Riverside Café',businessProfile:profile,publishingPrefs:{facebook:'Schedule through Buffer'},campaigns:[make('cafe','Café menu','Coffee shop','Riverside Café'),make('salon','Salon services','Hair & beauty','Salon')]};
 saved.bufferBusinessAccounts=M.rememberBufferBusiness({...saved,businessProfile:{id:'hair',label:'Hair & beauty'},brand:'Salon'},org,'Shared workspace',[salon]);
 await page.route(origin+'/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'}));
 await page.route(origin+'/ajax',route=>{
  const p=new URLSearchParams(route.request().postData()),a=p.get('action');requests.push(a);
  assert.ok(a!=='dtrms_pub_schedule'&&!a?.includes('send')&&a!=='dtrms_ai');
  let data={};
  if(a==='dtrms_save'){saved=JSON.parse(p.get('state'));saved.revision++;data={revision:saved.revision};}
  if(a==='dtrms_pub_calendar')data={items:[],limited:false,bufferConfigured:true};
  if(a==='dtrms_pub_settings')data={connected:true};
  if(a==='dtrms_pub_orgs')data={organizations};
  if(a==='dtrms_pub_channels'){channelChecks.push(p.get('org'));data={channels};}
  return route.fulfill({json:{success:true,data}});
 });
 const open=async()=>{await page.goto(origin+'/');await page.addStyleTag({path:path.resolve('assets/studio.css')});await page.evaluate(({origin,saved})=>{window.DTRMS={front:true,launchWizard:true,canConfigure:true,sessionUser:71,ajax:origin+'/ajax',nonce:'fixture',state:saved};},{origin,saved});for(const n of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+n+'.js')});};
 const nav=page.getByRole('navigation',{name:'Mobile navigation'}),dialog=page.getByRole('dialog');
 await open();await nav.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Guided setup',exact:true}).click();await dialog.locator('[data-action="launch-business:coffee"]').click();
 await dialog.getByRole('button',{name:'Continue to appearance'}).click();await dialog.getByLabel('Logo choice').selectOption('none');await dialog.getByLabel('Opening splash screen').selectOption('logo');
 await dialog.getByRole('button',{name:'Save & continue'}).click();await dialog.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
 await dialog.getByRole('checkbox',{name:/Social media/}).check();await dialog.getByRole('checkbox',{name:/Email marketing/}).uncheck();
 await dialog.getByRole('button',{name:'Continue',exact:true}).click();
 await dialog.getByRole('button',{name:'Check an existing Buffer connection'}).click();
 const fbPick=dialog.getByLabel('Facebook account'),igPick=dialog.getByLabel('Instagram account');
 await fbPick.waitFor();assert.equal(await fbPick.inputValue(),'');assert.equal(await igPick.inputValue(),'cafe-ig');
 await fbPick.selectOption('cafe-fb');await dialog.getByRole('button',{name:'Use these Buffer accounts'}).click();
 await dialog.getByRole('heading',{name:'Your setup summary'}).waitFor();
 assert.equal(M.savedBufferBusiness(saved).channels.find(ch=>ch.service==='facebook').id,'cafe-fb');
 assert.equal(M.savedBufferBusiness(saved,saved.campaigns[1]).channels[0].id,'salon-fb');
 await dialog.getByRole('button',{name:'Finish setup'}).click();await dialog.getByRole('button',{name:'Explore Studio'}).click();
 const review=async cid=>{
  await nav.getByRole('button',{name:'Content',exact:true}).click();
  await page.locator('#ms-studio-campaign').selectOption(cid);
  await page.locator('.ms-phone-library [data-action="studio-filter:ready"]').click();
  await page.locator('[data-phone-thumb="'+cid+'-post"]').click();
  await dialog.locator('[data-action^="preferred-publish:"]').click();
  await dialog.getByRole('heading',{name:'Review and schedule your post'}).waitFor();
  return dialog.locator('[name=channel]');
 };
 let select=await review('cafe');assert.equal(await select.inputValue(),'cafe-fb');assert.match(await dialog.innerText(),/Campaign business: Riverside Café/);
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 select=await review('salon');assert.equal(await select.inputValue(),'salon-fb');assert.match(await dialog.innerText(),/Campaign business: Salon/);
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 channels=[fb,ig];select=await review('salon');assert.equal(await select.inputValue(),'');assert.match(await dialog.innerText(),/A saved account was not verified/);
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 // Health checks the saved workspace even if more than one is connected.
 organizations=[{id:'different',name:'Other workspace'},{id:org,name:'Shared workspace'}];
 channels=[fb];const beforeChecks=channelChecks.length;
 await nav.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Check my setup',exact:true}).click();
 await dialog.getByText('Saved settings checked.',{exact:true}).waitFor();
 await dialog.locator('.ms-setup-health-row[data-action="setup-health-action:social"]').click();
 await dialog.getByText('Saved account missing',{exact:true}).waitFor();
 assert.match(await dialog.innerText(),/Unavailable: Riverside Instagram/);
 assert.deepEqual(channelChecks.slice(beforeChecks),[org]);
 await dialog.getByRole('button',{name:'Close',exact:true}).click();
 // Per-business settings change only the active business. The other saved
 // campaign remains configured for Buffer.
 await page.getByRole('button',{name:'Help & settings',exact:true}).click();
 await page.locator('details[data-tool-group="settings-publishing"] > summary').click();
 const prefs=page.locator('#ms-publishing-preferences');
 await prefs.locator('[name=facebook]').selectOption('Use my phone');
 await prefs.locator('[name=instagram]').selectOption('Use my phone');
 await prefs.getByRole('button',{name:'Save publishing preferences'}).click();
 await dialog.getByRole('heading',{name:'Publishing preferences saved'}).waitFor();
 assert.equal(M.businessPublishingMethods(saved,saved.campaigns[0]).facebook,'Use my phone');
 assert.equal(M.businessPublishingMethods(saved,saved.campaigns[1]).facebook,'Schedule through Buffer');
 await dialog.getByRole('button',{name:'Done',exact:true}).click();
 await nav.getByRole('button',{name:'Content',exact:true}).click();
 await page.locator('#ms-studio-campaign').selectOption('cafe');
 await page.locator('.ms-phone-library [data-action="studio-filter:ready"]').click();
 await page.locator('[data-phone-thumb="cafe-post"]').click();
 await dialog.getByRole('button',{name:'Share on my phone',exact:true}).waitFor();
 await dialog.locator('[data-action="close"]').first().click();
 assert.ok(!requests.includes('dtrms_pub_schedule'));assert.deepEqual(errors,[]);
 console.log('Business Buffer: choose verified channels, preserve other business mapping, correct live suggestions and missing-account blank selection; no sends.');
 await page.close();
};
