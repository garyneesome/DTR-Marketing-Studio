(async function(){
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const browser=await chromium.launch({headless:true,...(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{})});
try{
 for(const [width,height,mobile,campaigns] of [[320,570,true,true],[390,844,true,true],[915,415,true,true],[390,844,true,false],[1280,900,false,true]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile}),errors=[],writes=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',err=>errors.push(err.message));
  let finishCalendar;const calendar=new Promise(resolve=>{finishCalendar=resolve;});
  await page.route('**/*',async route=>{
   const req=route.request();
   if(req.url()==='https://today.test/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'});
   if(req.url()!=='https://today.test/save')return route.abort();
   const op=new URLSearchParams(req.postData()).get('action');
   if(op==='dtrms_pub_calendar')await calendar;
   if(/save|send|schedule/.test(op))writes.push(op);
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
  if(campaigns){
   await page.getByText('Checking publishing records…',{exact:true}).waitFor();
   finishCalendar();
   await page.getByText('Checking publishing records…',{exact:true}).waitFor({state:'hidden'});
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
  if(process.env.DTR_TODAY_SCREEN&&campaigns&&width===390)await page.screenshot({path:'/tmp/dtr-today-18.png',fullPage:true});
  if(campaigns&&mobile)await page.locator('.ms-today-tools').scrollIntoViewIfNeeded();
  const previous=await page.evaluate(()=>scrollY);
  await dock.click();
  const dialog=page.getByRole('dialog',{name:'Ask Dex',exact:true});
  await dialog.waitFor();
  assert.equal(await page.locator('.ms-shell').getAttribute('inert'),'');
  assert.equal(await dialog.getByRole('link',{name:'Email marketing'}).getAttribute('href'),'https://today.test/newsletter');
  await dialog.getByRole('button',{name:'Import website content'}).waitFor();
  await dialog.getByRole('button',{name:'Promote a shop product'}).waitFor();
  assert.equal(await dialog.locator('.ms-dex-examples').evaluate(el=>el.open),false);
  if(process.env.DTR_TODAY_SCREEN&&campaigns&&width===390)await page.screenshot({path:'/tmp/dtr-dex-18.png'});
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await dock.evaluate(el=>el===document.activeElement),true);
  assert.equal(await page.locator('.ms-shell').getAttribute('inert'),null);
  if(mobile)assert.ok(Math.abs(await page.evaluate(()=>scrollY)-previous)<=1,'Closing Dex should preserve Today’s scroll.');
  await dock.click();
  await dialog.getByRole('button',{name:'Plan my marketing',exact:true}).click();
  await page.getByRole('dialog',{name:'How far ahead should Dex plan?'}).waitFor();
  assert.deepEqual(writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Today: responsive navigation, thumb-reachable Dex, real shortcuts, saved scroll and accessible focus.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
