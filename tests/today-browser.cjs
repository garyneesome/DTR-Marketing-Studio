(async function(){
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const browser=await chromium.launch({headless:true,...(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{})});
try{
 for(const [width,height,mobile,campaigns] of [[320,570,true,true],[360,800,true,true],[390,844,true,true],[915,415,true,true],[980,1550,true,true],[390,844,true,false],[1280,900,false,true]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile}),errors=[],writes=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',err=>errors.push(err.message));
  let stored,finishCalendar,calendarRequests=0;const calendar=new Promise(resolve=>{finishCalendar=resolve;});
  await page.route('**/*',async route=>{
   const req=route.request();
   if(req.url()==='https://today.test/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'});
   if(req.url()!=='https://today.test/save')return route.abort();
   const op=new URLSearchParams(req.postData()).get('action');
   if(op==='dtrms_pub_calendar'){
    await calendar;
    calendarRequests++;
    if(width===320&&calendarRequests===1)return route.fulfill({status:503,json:{success:false,data:{message:'Private fixture diagnostic that shouldn’t crowd Today'}}});
   }
   if(/save|send|schedule/.test(op))writes.push(op);
   if(op==='dtrms_save'){
    stored=JSON.parse(new URLSearchParams(req.postData()).get('state'));
    return route.fulfill({json:{success:true,data:{revision:stored.revision+1}}});
   }
   return route.fulfill({json:{success:true,data:{limited:false,items:[]}}});
  });
  await page.goto('https://today.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(campaigns=>{
   const future=new Date(Date.now()+15*86400000).toISOString().slice(0,10);
   window.DTRMS={front:true,canConfigure:false,sessionUser:7,ajax:'https://today.test/save',nonce:'fixture',
    mailDesk:'https://today.test/newsletter',providers:{},state:{revision:0,brand:'DTR',welcome:true,onboarding:{stage:'complete'},studioTheme:{accent:'#18834d',background:'#edf3ef',text:'#17241c'},
    campaigns:campaigns?[{id:'education',name:'Education studio sessions',type:'Education course',date:future,drafts:[]},{id:'ep',name:'Underground Frequencies EP',type:'Music release',date:future,drafts:[]}]:[]}};
  },campaigns);
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  const nav=page.getByRole('navigation',{name:'Mobile navigation'}),dock=nav.getByRole('button',{name:'Ask Dex',exact:true}),hero=page.locator('.ms-phone-home'),actions=hero.getByRole('button');
  await hero.waitFor();
  assert.equal(await actions.count(),1);
  await hero.getByRole('button',{name:'Create & publish',exact:true}).waitFor();
  const progress=page.locator('.ms-today-tools'),summary=progress.locator(':scope>summary');
  assert.equal(await progress.evaluate(el=>el.open),false,'Secondary tools should not compete with the first action.');
  assert.equal(await progress.getByRole('button',{name:'Media library'}).count(),0);
  const email=page.getByRole('link',{name:'Email marketing',exact:true});
  assert.equal(await email.getAttribute('href'),'https://today.test/newsletter');
  assert.ok((await email.boundingBox()).height>=64,'Newsletter tile must stay a large target.');
  if(!campaigns){
   assert.equal(await hero.getByRole('heading',{name:'Make your first social post'}).count(),1);
   await page.getByRole('button',{name:'Try a practice campaign'}).waitFor();
   if(process.env.DTR_TODAY_SCREEN)await page.screenshot({path:'/tmp/dtr-today-first.png'});
   await hero.getByRole('button',{name:'Create & publish',exact:true}).click();
   const first=page.getByRole('dialog',{name:'1 of 4 — Create a campaign'});
   await first.getByLabel('What should we call it?',{exact:false}).waitFor();
   assert.equal(await first.locator('#ms-flow-new input[name=date]').isVisible(),false);
   assert.equal(await first.locator('#ms-flow-new input[name=link]').isVisible(),false);
   await first.locator('#ms-flow-new summary').filter({hasText:'Link, date and topic'}).click();
   assert.equal(await first.locator('#ms-flow-new input[name=date]').isVisible(),true);
   assert.equal(await first.locator('#ms-flow-new input[name=link]').isVisible(),true);
   const start=first.getByRole('button',{name:'Save campaign & choose platforms'});
   const details=first.locator('details').first();
   const link=first.locator('input[name=link]');
   const name=first.locator('input[name=name]');
   assert.equal(await start.evaluate(el=>Boolean(el.compareDocumentPosition(el.form.querySelector('details')) & Node.DOCUMENT_POSITION_FOLLOWING)),true);
   assert.ok((await start.boundingBox()).height>=48);
   await name.fill('Practice course');
   await link.fill('unfinished link');
   await details.locator('summary').click();
   assert.equal(await link.isVisible(),false);
   await start.click();
   assert.equal(await link.isVisible(),true,'Studio should reveal an invalid optional field when continuing');
   assert.equal(await link.evaluate(el=>el===document.activeElement),true);
   assert.deepEqual(writes,[]);
   await first.getByRole('button',{name:'Back to Today'}).click();
   await page.getByRole('button',{name:'Discard changes',exact:true}).click();
   await first.waitFor({state:'hidden'});
  }
  if(campaigns){
   await summary.click();
   await page.getByText('Checking publishing records…',{exact:true}).waitFor();
   assert.equal(await progress.locator('.ms-phone-home-stats button').count(),0,'Unknown records must not appear as counts.');
   finishCalendar();
   if(width===320){
    const unavailable=progress.getByText('Couldn’t load publishing status.',{exact:true});
    const refresh=progress.getByRole('button',{name:'Refresh status',exact:true});
    await unavailable.waitFor();
    assert.equal(await progress.locator('.ms-phone-home-stats button').count(),0);
    assert.equal(await progress.getByText(/Private fixture diagnostic/).count(),0);
    const shape=await refresh.evaluate(el=>{
     const range=document.createRange();range.selectNodeContents(el);
     const rects=Array.from(range.getClientRects());return {height:el.offsetHeight,lines:new Set(rects.map(r=>r.top)).size,width:el.clientWidth,scroll:el.scrollWidth};
    });
    assert.ok(shape.height>=44&&shape.lines===1&&shape.scroll<=shape.width+1,'Refresh status must fit on one line at 320px.');
    if(process.env.DTR_TODAY_SCREEN){const card=progress.locator('.ms-today-counts');await card.evaluate(el=>el.scrollIntoView({block:'center'}));await card.screenshot({path:'/tmp/dtr-today-status-error.png'});}
    await refresh.focus();await page.keyboard.press('Enter');
    await progress.locator('.ms-phone-home-stats button').first().waitFor();
    assert.equal(await progress.locator('#ms-today-counts-title').evaluate(el=>el===document.activeElement),true);
    assert.equal(calendarRequests,2);
    if(process.env.DTR_TODAY_SCREEN)await progress.locator('.ms-today-counts').screenshot({path:'/tmp/dtr-today-status-loaded.png'});
   }
   await page.getByText('Checking publishing records…',{exact:true}).waitFor({state:'hidden'});
   assert.equal(await progress.evaluate(el=>el.open),true,'A live refresh should keep the user’s disclosure open.');
  }else{
   finishCalendar();
   assert.equal(await page.locator('.ms-today-counts').count(),0);
  }
  assert.equal(await actions.count(),1);
  assert.equal(await page.getByRole('button',{name:'Create & publish',exact:true}).count(),1);
  assert.equal(await page.locator('.ms-ask-entry').count(),0);
  assert.equal(await nav.getByRole('button').count(),6);
  assert.equal(await nav.locator('[aria-current=page]').innerText(),'Today');
  const palette=await nav.locator('[aria-current=page]').evaluate(el=>({active:getComputedStyle(el).color,inactive:getComputedStyle(el.parentElement.querySelector('[data-action="nav:more"]')).color,bg:getComputedStyle(el).backgroundColor}));
  assert.notEqual(palette.active,palette.inactive);
  assert.notEqual(palette.bg,'rgba(0, 0, 0, 0)');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No whole-page horizontal overflow: '+width);
  for(const box of await nav.getByRole('button').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON())))assert.ok(box.width>=44&&box.height>=44,'Targets should be at least 44px: '+width);
  const dockPlacement=await nav.evaluate(el=>({position:getComputedStyle(el).position,bottom:el.getBoundingClientRect().bottom,window:innerHeight}));
  if(mobile)assert.ok(dockPlacement.position==='fixed'&&Math.abs(dockPlacement.bottom-dockPlacement.window)<2,'Dex must stay at the bottom on phones.');
  else assert.notEqual(dockPlacement.position,'fixed','Desktop should keep its top navigation.');
  const contrast=async selector=>page.locator(selector).evaluateAll(els=>els.map(el=>{
   const l=rgb=>rgb.match(/\d+/g).slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
   const bg=l(getComputedStyle(el).backgroundColor);
   const fg=l(getComputedStyle(el.querySelector('strong,span')||el).color);
   return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);
  }));
  if(campaigns&&mobile&&width<=390){
   await page.getByRole('button',{name:'Create & publish',exact:true}).tap();
   await page.getByRole('dialog').getByRole('button',{name:/Underground Frequencies EP/}).tap();
   const guide=page.getByRole('dialog',{name:'2 of 4 — Choose your platforms'});
   const action=guide.getByRole('button',{name:'Prepare my drafts'});
   await action.waitFor();
   assert.equal(await action.isEnabled(),false);
   const fb=guide.getByRole('checkbox',{name:'Facebook post',exact:true});
   const ig=guide.getByRole('checkbox',{name:'Instagram post',exact:true});
   for(const tile of [fb,ig])assert.ok(await tile.evaluate(el=>el.parentElement.getBoundingClientRect().height>=120));
   await fb.check();
   await guide.getByRole('status').getByText('1 platform selected',{exact:true}).waitFor();
   assert.equal(await action.isEnabled(),true);
   assert.match(await action.getAttribute('aria-describedby'),/ms-prepare-note/);
   await guide.getByText('This makes drafts for you to review. Nothing is published.',{exact:true}).waitFor();
   const timing=guide.locator('.ms-flow-timing');
   assert.equal(await timing.evaluate(el=>el.open),false);
   assert.equal(await action.evaluate((el)=>Boolean(el.compareDocumentPosition(document.querySelector('.ms-flow-timing')) & Node.DOCUMENT_POSITION_FOLLOWING)),true);
   if(height>=800){const box=await action.boundingBox();assert.ok(box.height>=48&&box.y+box.height<=height-50,'Main draft action fits above the bottom controls at '+width+'px: '+JSON.stringify(box));}
   if(process.env.DTR_TODAY_SCREEN&&width===390)await page.screenshot({path:'/tmp/dtr-platforms-85.png'});
   const more=guide.getByText('More formats: Stories and TikTok',{exact:true});
   await more.tap();
   await guide.getByRole('checkbox',{name:'TikTok video',exact:true}).check();
   await guide.getByRole('status').getByText('2 platforms selected',{exact:true}).waitFor();
   await timing.locator('summary').tap();
   assert.equal(await timing.getByLabel('Suggested publishing day').isVisible(),true);
   await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'Discard changes',exact:true}).click();
   await guide.waitFor({state:'hidden'});
   assert.deepEqual(writes,[],'Selecting platforms and previewing optional choices never writes');
  }
  if(campaigns){
   const counts=await contrast('.ms-today-counts .ms-phone-home-stats button');assert.ok(counts.length===3&&counts.every(x=>x>=4.5));
   assert.equal(new Set(await page.locator('.ms-today-counts button').evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor))).size,3);
   if(mobile&&width<=390){
    const toolsBox=await progress.boundingBox(),campaignBox=await page.locator('.ms-today-campaigns').boundingBox();
    assert.ok(toolsBox.y+toolsBox.height<=campaignBox.y+1,'Progress must be reachable before recent campaigns.');
   }
   if(width===980){
    const heroBox=await hero.boundingBox(),countsBox=await page.locator('.ms-today-counts').boundingBox();
    assert.ok(heroBox.width>=width*.8&&heroBox.y+heroBox.height<countsBox.y,'Wide portrait touch viewport must use one readable column.');
    assert.ok((await nav.getByRole('button',{name:'Today',exact:true}).boundingBox()).height>=98,'Wide portrait tablets get proportionally larger targets.');
   }
   if(width===320){
    await progress.getByRole('button',{name:/Need review/}).click();
    await page.locator('[data-action="phone-cal-filter:review"][aria-pressed=true]').waitFor();
    await nav.getByRole('button',{name:'Today',exact:true}).click();
   }
   for(const [label,selector] of [['Content','.ms-mobile-content-guide'],['Calendar','.ms-phone-calendar-guide'],['Campaigns','.ms-campaign-mobile-card'],['More','.ms-mobile-tile']]){
    await nav.getByRole('button',{name:label,exact:true}).click();
    await page.locator(selector).first().waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No overflow in '+label+' at '+width);
    if(label==='Calendar'){
     await page.getByText('Saved records loaded.',{exact:true}).waitFor();
     await page.locator('.ms-agenda-tiles button').first().waitFor({state:'visible'});
     const labels=await page.locator('.ms-agenda-tiles button').evaluateAll(items=>items.map(el=>({text:el.textContent,width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.offsetHeight})));
     assert.equal(labels.length,3);
     for(const item of labels)assert.ok(item.scrollWidth<=item.width+1&&item.height>=44,width+'px calendar filter: '+JSON.stringify(item));
    }
    if(label==='Campaigns'){
     const colours=await page.locator('.ms-campaign-card-icon').evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor));
     assert.equal(new Set(colours).size,2,'Music and education campaigns have distinct artwork accents.');
    }
    if(process.env.DTR_TODAY_SCREEN&&[390,980].includes(width))await page.screenshot({path:'/tmp/dtr-'+label.toLowerCase()+'-19-'+width+'.png'});
   }
   await nav.getByRole('button',{name:'Today',exact:true}).click();
   if(process.env.DTR_TODAY_SCREEN&&[390,980].includes(width))await page.screenshot({path:'/tmp/dtr-today-19-'+width+'.png'});
  }
  if(campaigns&&mobile)await summary.scrollIntoViewIfNeeded();
  const previous=await page.evaluate(()=>scrollY);
  await dock.click();
  const dialog=page.getByRole('dialog',{name:'Ask Dex',exact:true});
  await dialog.waitFor();
  assert.equal(await page.locator('.ms-shell').getAttribute('inert'),'');
  assert.equal(await dialog.getByRole('link',{name:'Email marketing'}).getAttribute('href'),'https://today.test/newsletter');
  await dialog.getByRole('button',{name:'Import website content'}).waitFor();
  await dialog.getByRole('button',{name:'Promote a shop product'}).waitFor();
  assert.equal(await dialog.locator('.ms-dex-examples').evaluate(el=>el.open),false);
  assert.ok((await contrast('.ms-dex-shortcuts .ms-dex-shortcut')).every(x=>x>=4.5));
  assert.equal(new Set(await dialog.locator('.ms-dex-shortcut').evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor))).size,4);
  if(process.env.DTR_TODAY_SCREEN&&campaigns&&[390,980].includes(width))await page.screenshot({path:'/tmp/dtr-dex-19-'+width+'.png'});
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await dock.evaluate(el=>el===document.activeElement),true);
  assert.equal(await page.locator('.ms-shell').getAttribute('inert'),null);
  if(mobile)assert.ok(Math.abs(await page.evaluate(()=>scrollY)-previous)<=1,'Closing Dex should preserve Today’s scroll.');
  await dock.click();
  await dialog.getByRole('button',{name:'Plan my marketing',exact:true}).click();
  await page.getByRole('dialog',{name:'How far ahead should Dex plan?'}).waitFor();
  assert.deepEqual(writes,[]);
  if(!campaigns){
   await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'Create & publish',exact:true}).tap();
   const first=page.getByRole('dialog',{name:'1 of 4 — Create a campaign'});
   await first.locator('input[name=name]').fill('Fictional teaching session');
   await first.getByRole('combobox',{name:'What are you promoting?'}).selectOption('Education course');
   const start=first.getByRole('button',{name:'Save campaign & choose platforms'});
   if(process.env.DTR_TODAY_SCREEN)await page.screenshot({path:'/tmp/dtr86-first-campaign.png'});
   await start.tap();
   await page.getByRole('dialog',{name:'2 of 4 — Choose your platforms'}).getByText('Fictional teaching session',{exact:true}).waitFor();
   assert.deepEqual(writes,['dtrms_save'],'A minimal form should save once, without publishing');
   assert.equal(stored.campaigns.length,1);
   assert.equal(stored.campaigns[0].type,'Education course');
   assert.equal(stored.campaigns[0].link,'');
   assert.deepEqual(stored.campaigns[0].drafts,[]);
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Today: responsive navigation, thumb-reachable Dex, real shortcuts, saved scroll and accessible focus.');
}finally{await browser.close();}
await require('./phone-video-browser.cjs')();
})().catch(e=>{console.error(e);process.exitCode=1;});
