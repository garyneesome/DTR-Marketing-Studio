'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 const page=await browser.newPage({viewport:{width:390,height:760},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(8000);
 const errors=[],writes=[],id='a'.repeat(64);let artwork='';
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('https://branding.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  await page.route('https://branding.test/ajax',async r=>{
   const raw=r.request().postData();
   const p=new URLSearchParams(raw);
   if(raw.includes('name="action"')&&raw.includes('dtrms_media_store')){
    artwork=raw.match(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/)?.[0]||'';
    assert.ok(artwork.length>30&&artwork.length<=80000);
    return r.fulfill({json:{success:true,data:{id}}});
   }
   if(p.get('action')==='dtrms_media_read'){
    assert.equal(p.get('id'),id);
    return r.fulfill({json:{success:true,data:{data:artwork}}});
   }
   if(p.get('action')==='dtrms_save'){
    const state=JSON.parse(p.get('state'));writes.push(state);
    return r.fulfill({json:{success:true,data:{revision:state.revision+1}}});
   }
   return r.fulfill({json:{success:true,data:{items:[],limited:false}}});
  });
  await page.goto('https://branding.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  const png=await page.evaluate(()=>{
   window.DTRMS={front:true,canConfigure:false,ajax:'https://branding.test/ajax',nonce:'fixture',providers:{},state:{revision:0,welcome:true,studioTheme:{accent:'#984315'},onboarding:{stage:'complete'},campaigns:[
    {id:'a',name:'Same release title',date:'2027-01-01',type:'Music release',genre:'Jungle'},
    {id:'b',name:'Same release title',date:'2027-02-01',type:'Music release',genre:'Breaks'}]}};
   const c=document.createElement('canvas');c.width=640;c.height=400;c.getContext('2d').fillRect(0,0,640,400);return c.toDataURL().split(',')[1];
  });
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  const nav=page.getByRole('navigation',{name:'Mobile navigation'});
  await nav.getByRole('button',{name:'Campaigns',exact:true}).tap();
  const picker=page.getByRole('combobox',{name:'Search campaigns'}),cards=page.locator('.ms-campaign-mobile-card'),query=page.getByRole('searchbox',{name:'Search by name, type or genre'});
  assert.equal(await query.isVisible(),false);
  await picker.selectOption('id:a');
  assert.equal(await cards.count(),1);
  assert.ok(await cards.getByText(/01\/01\/2027/).isVisible());
  await picker.selectOption('custom');
  assert.equal(await query.evaluate(el=>el===document.activeElement),true);
  await query.fill('Breaks');
  assert.equal(await cards.count(),1);
  assert.ok(await cards.getByText(/01\/02\/2027/).isVisible());
  await picker.selectOption('');
  assert.equal(await query.isVisible(),false);
  assert.equal(await cards.count(),2);
  assert.equal(writes.length,0,'Browsing or searching never edits a campaign');
  await nav.getByRole('button',{name:'More',exact:true}).tap();
  await page.locator('[data-action="nav:settings"]:visible').tap();
  await page.getByLabel('Section colours',{exact:true}).selectOption('brand');
  await page.getByRole('button',{name:'Save settings',exact:true}).tap();
  await page.waitForFunction(()=>document.querySelector('#ms-status').dataset.saveState==='saved');
  assert.equal(writes.at(-1).studioTheme.sections,'brand');
  await nav.getByRole('button',{name:'Content',exact:true}).tap();
  assert.equal(await page.locator('[data-studio-view="studio"]').evaluate(el=>{
   const style=getComputedStyle(el);return style.getPropertyValue('--route-ink').trim()===style.getPropertyValue('--studio-accent').trim();
  }),true);
  await nav.getByRole('button',{name:'More',exact:true}).tap();
  await page.locator('[data-action="nav:settings"]:visible').tap();
  const form=page.locator('#ms-splash-form');
  await form.locator('input[type=file]').setInputFiles({name:'private-cover.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await form.getByRole('button',{name:'Save splash artwork',exact:true}).tap();
  await page.getByText('Splash artwork saved.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Understood',exact:true}).tap();
  await page.locator('[data-splash-preview] img').waitFor({state:'visible'});
  assert.equal(writes.at(-1).splashArtworkId,id);
  await form.getByRole('button',{name:'Use default splash',exact:true}).tap();
  await page.getByText('Default splash restored.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Understood',exact:true}).tap();
  assert.equal(writes.at(-1).splashArtworkId,'');
  assert.equal(await page.locator('[data-splash-preview] img').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('Campaign picker supports exact selection and free search; brand palette and private splash can be saved and restored on mobile.');
 }finally{await page.close();}
};
