const assert=require('node:assert/strict'),path=require('node:path');
const M=require('../assets/model.js');
module.exports=async function businessScope(browser){
 const origin='https://business-scope.test',page=await browser.newPage({viewport:{width:390,height:844}}),requests=[],errors=[];
 page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 const date=M.offsetDate(M.today(),3),make=(id,name,businessType,brand)=>({...M.normalize(M.newCampaign({name,businessType,type:businessType==='Coffee shop'?'Menu highlight':'Music release',genre:'Promotion',date})),id,identity:{name:brand,theme:'Warm café'}});
 const active=make('active','Seasonal café menu','Coffee shop','Riverside Café'),other=make('other','Old music release','Dark Trooper Recordings','Dark Trooper Recordings'),otherCafe=make('other-cafe','Previous café offer','Coffee shop','Corner Café');
 let saved={revision:0,welcome:true,launchSetup:{done:true},brand:'Riverside Café',businessProfile:{id:'coffee',label:'Coffee shop'},campaigns:[active,other,otherCafe]};
 await page.route(origin+'/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'}));
 await page.route(origin+'/ajax',route=>{
  const p=new URLSearchParams(route.request().postData()),a=p.get('action');requests.push(a);
  assert.ok(!a?.includes('send')&&a!=='dtrms_pub_schedule'&&a!=='dtrms_ai');
  let data={};
  if(a==='dtrms_save'){saved=JSON.parse(p.get('state'));saved.revision++;data={revision:saved.revision};}
  if(a==='dtrms_pub_calendar')data={items:[],limited:false};
  return route.fulfill({json:{success:true,data}});
 });
 const open=async()=>{await page.goto(origin+'/');await page.addStyleTag({path:path.resolve('assets/studio.css')});await page.evaluate(({origin,saved})=>{window.DTRMS={front:true,launchWizard:true,canConfigure:true,sessionUser:31,ajax:origin+'/ajax',nonce:'fixture',state:saved};},{origin,saved});for(const n of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+n+'.js')});};
 const nav=page.getByRole('navigation',{name:'Mobile navigation'}),dialog=page.getByRole('dialog');
 await open();
 const deck=page.getByRole('region',{name:'Recent campaigns'});
 await deck.getByText('Seasonal café menu',{exact:true}).waitFor();
 assert.equal(await deck.getByText('Old music release',{exact:true}).count(),0);
 await nav.getByRole('button',{name:'Campaigns',exact:true}).click();
 const picker=page.locator('#ms-campaign-picker'),cards=page.locator('#ms-campaign-cards');
 assert.equal(await cards.locator('article').count(),1);
 assert.equal(await picker.locator('option').first().textContent(),'This business');
 await picker.selectOption('all-businesses');assert.equal(await cards.locator('article').count(),3);
 assert.equal(await cards.locator('[data-other=true]').count(),2);
 await picker.selectOption('custom');await page.locator('#ms-campaign-search').fill('Corner Café');
 assert.equal(await cards.locator('article').count(),1);
 await picker.selectOption('id:other');
 await cards.getByRole('button',{name:'Open',exact:true}).click();
 await page.locator('.ms-other-business').getByText('Dark Trooper Recordings',{exact:false}).waitFor();
 await nav.getByRole('button',{name:'Content',exact:true}).click();
 const selector=page.locator('#ms-studio-campaign');assert.equal(await selector.inputValue(),'active');
 assert.equal(await selector.locator('optgroup[label="Other saved businesses"] option').count(),2);
 await selector.selectOption('other');await page.locator('.ms-other-business').getByText('Dark Trooper Recordings',{exact:false}).waitFor();
 await page.getByText('More content tools',{exact:true}).click();
 await page.getByRole('button',{name:'Create & publish',exact:true}).click();
 const oldChoices=dialog.locator('.ms-other-campaigns');
 assert.equal(await oldChoices.evaluate(el=>el.open),false);
 await oldChoices.locator('summary').click();await oldChoices.getByText('Old music release',{exact:true}).waitFor();
 assert.ok(!requests.includes('dtrms_save'),'Viewing campaigns never changes saved work');
 // Older publishing handoffs remain prominent even while creative suggestions are scoped.
 saved.campaigns.find(x=>x.id==='other').drafts=[{id:'old-handoff',kind:'Facebook post',text:'Already handed over',approved:true,manualHandoffAt:new Date().toISOString()}];
 await open();await page.locator('.ms-phone-home').getByRole('button',{name:'Check phone publication'}).waitFor();
 assert.match(await page.locator('.ms-phone-home').innerText(),/Earlier business: Dark Trooper Recordings/);
 // After configuring a new sector, a legacy campaign with no saved identity
 // retains the original brand and preferences rather than taking the new name.
 const legacy=M.normalize(M.newCampaign({name:'Legacy audio project',type:'Music release',genre:'Music',date}));
 legacy.drafts=[{id:'fixture-draft',kind:'Facebook post',text:'Original caption',approved:true}];
 saved={revision:0,welcome:true,brand:'Legacy recording studio',creationDefaults:{tone:'Friendly',theme:'Jungle green',videoStyle:'Liquid Chrome'},campaigns:[legacy],launchSetup:{done:true}};
 await open();await nav.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Guided setup',exact:true}).click();await dialog.locator('[data-action="launch-business:coffee"]').click();
 await dialog.getByLabel('Brand name').fill('Riverside Café');await dialog.getByLabel('Main website or shop link').fill('https://cafe.example.test/');
 await dialog.getByRole('button',{name:'Continue to appearance'}).click();
 await dialog.getByLabel('Logo choice').selectOption('none');await dialog.getByLabel('Opening splash screen').selectOption('logo');
 await dialog.getByRole('button',{name:'Save & continue'}).click();await dialog.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
 assert.equal(saved.brand,'Riverside Café');assert.equal(saved.campaigns[0].identity.name,'Legacy recording studio');assert.equal(saved.campaigns[0].identity.theme,'Jungle green');assert.deepEqual(saved.campaigns[0].drafts,legacy.drafts);
 // Two recording businesses are separate even though both promote music.
 const indigo=make('indigo','Indigo recording session','Recording studio','Indigo Recording');indigo.businessBrand='Indigo Recording';
 const dtr=make('mike','Mike’s next release','Dark Trooper Recordings','DJ alias');dtr.businessBrand='Dark Trooper Recordings';
 const indieOther=make('indie-other','Other recording session','Recording studio','Other Studio');indieOther.businessBrand='Other Studio';
 saved={revision:0,welcome:true,launchSetup:{done:true},brand:'Indigo Recording',businessProfile:{id:'music'},campaigns:[indigo,dtr,indieOther]};
 await open();await nav.getByRole('button',{name:'Campaigns',exact:true}).click();
 assert.equal(await cards.locator('article').count(),1);await cards.getByText('Indigo recording session',{exact:true}).waitFor();
 await picker.selectOption('all-businesses');assert.equal(await cards.locator('[data-other=true]').count(),2);
 saved.businessProfile={id:'dtr'};saved.brand='Dark Trooper Recordings';await open();
 await nav.getByRole('button',{name:'Campaigns',exact:true}).click();
 assert.equal(await cards.locator('article').count(),1);await cards.getByText('Mike’s next release',{exact:true}).waitFor();
 await picker.selectOption('all-businesses');assert.equal(await cards.locator('[data-other=true]').count(),2);
 assert.deepEqual(errors,[]);
 console.log('Business scope: active campaigns first, older campaigns available, explicit brand warning, legacy branding preserved without changes to drafts.');
 await page.close();
};
