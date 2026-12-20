'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
 const page=await browser.newPage({viewport:{width:390,height:760},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(8000);
 const errors=[],writes=[],androidWrites=[],id='a'.repeat(64),logoId='b'.repeat(64),media={};
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('https://branding.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main>'}));
  await page.route('https://branding.test/icon*',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jHCcAAAAASUVORK5CYII=','base64')}));
  await page.route('https://branding.test/ajax',async r=>{
   const raw=r.request().postData();
   const p=new URLSearchParams(raw);
   if(raw.includes('name="action"')&&raw.includes('dtrms_install_icon_save')){
    const bytes=r.request().postDataBuffer(),png=bytes.indexOf(Buffer.from([137,80,78,71,13,10,26,10]));
    assert.ok(raw.includes('name="mode"\r\n\r\nupload')&&raw.includes('name="colour"\r\n\r\n#352176')&&raw.includes('name="barAccent"\r\n\r\n#175dc3'));
    assert.ok(png>0&&bytes.readUInt32BE(png+16)===512&&bytes.readUInt32BE(png+20)===512);
    assert.ok(!raw.includes(logoId)&&!raw.includes(id),'Private asset IDs are not sent with Android branding');
    androidWrites.push(true);
    return r.fulfill({json:{success:true,data:{mode:'upload',colour:'#352176',siteAvailable:false,hasUpload:true,preview:'/icon-new.png',defaultIcon:'/icon.png',mark:'https://branding.test/icon-new.png'}}});
   }
   if(raw.includes('name="action"')&&raw.includes('dtrms_media_store')){
    const image=raw.match(/data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+/)?.[0]||'';
    assert.ok(image.length>30&&image.length<=80000);
    const key=image.startsWith('data:image/png')?logoId:id;
    media[key]=image;
    return r.fulfill({json:{success:true,data:{id:key}}});
   }
   if(p.get('action')==='dtrms_media_read'){
    assert.ok(media[p.get('id')]);
    return r.fulfill({json:{success:true,data:{data:media[p.get('id')]}}});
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
   window.DTRMS={front:true,canConfigure:true,installIcon:{mode:'built-in',colour:'#0b4430',siteAvailable:false,hasUpload:false,preview:'/icon.png',defaultIcon:'/icon.png'},ajax:'https://branding.test/ajax',nonce:'fixture',providers:{},state:{revision:0,welcome:true,studioTheme:{accent:'#984315'},onboarding:{stage:'complete'},campaigns:[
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
  const palette=page.getByLabel('Colour scheme',{exact:true}),settings=page.locator('#ms-settings-form');
  assert.equal(await palette.inputValue(),'custom','Saved custom colours are not replaced with a preset');
  await palette.selectOption('ocean');
  assert.equal(await settings.locator('[name=accent]').inputValue(),'#175dc3');
  assert.equal(await settings.locator('[name=sections]').inputValue(),'brand');
  assert.equal(await page.locator('#dtrms-app').evaluate(el=>el.style.getPropertyValue('--studio-accent')),'#175dc3');
  assert.equal(writes.length,0,'Preview does not persist until Save settings');
  await palette.selectOption('custom');
  assert.equal(await settings.locator('.ms-theme-custom').evaluate(el=>el.open),true);
  await settings.locator('[name=accent]').fill('#19634b');
  assert.equal(await palette.inputValue(),'custom');
  await palette.selectOption('ocean');
  await page.getByRole('button',{name:'Save settings',exact:true}).tap();
  await page.waitForFunction(()=>document.querySelector('#ms-status').dataset.saveState==='saved');
  assert.deepEqual(writes.at(-1).studioTheme,{accent:'#175dc3',background:'#dbeafe',text:'#122744',sections:'brand'});
  assert.equal(await palette.inputValue(),'ocean');
  await nav.getByRole('button',{name:'Content',exact:true}).tap();
  assert.equal(await page.locator('[data-studio-view="studio"]').evaluate(el=>{
   const style=getComputedStyle(el);return style.getPropertyValue('--route-ink').trim()===style.getPropertyValue('--studio-accent').trim();
  }),true);
  await nav.getByRole('button',{name:'More',exact:true}).tap();
  await page.locator('[data-action="nav:settings"]:visible').tap();
  const bytes=Buffer.from(png,'base64');
  await page.getByRole('button',{name:'Add a logo',exact:true}).tap();
  const upload=page.locator('#ms-logo-upload');
  await upload.getByLabel('Logo name',{exact:true}).fill('Demo brand');
  await upload.locator('input[type=file]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:bytes});
  await upload.locator('[name=rights]').check();
  await upload.getByRole('button',{name:'Save logo',exact:true}).tap();
  await page.getByText('Brand logo saved.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Understood',exact:true}).tap();
  const brandImage=page.locator('[data-brand-logo-preview] img'),headerImage=page.locator('[data-header-logo] img'),splashImage=page.locator('[data-splash-preview] img');
  await brandImage.waitFor();await headerImage.waitFor();await splashImage.waitFor();
  assert.equal(writes.at(-1).defaultLogoId,logoId);
  assert.equal(await splashImage.getAttribute('src'),media[logoId]);
  assert.equal(await page.locator('[data-header-logo] [data-logo-fallback]').isVisible(),false);
  const form=page.locator('#ms-splash-form');
  await form.locator('input[type=file]').setInputFiles({name:'private-cover.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await form.getByLabel('Studio splash background').fill('#ffffb0');
  assert.equal(await form.getByLabel('Use Studio theme colour').isChecked(),false);
  assert.deepEqual(await page.locator('[data-splash-preview]').evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el.querySelector('h4')).color]),['rgb(255, 255, 176)','rgb(0, 0, 0)']);
  await form.getByRole('button',{name:'Save Studio splash',exact:true}).tap();
  await page.getByText('Studio splash saved.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Understood',exact:true}).tap();
  await page.locator('[data-splash-preview] img').waitFor({state:'visible'});
  assert.equal(writes.at(-1).splashArtworkId,id);
  assert.equal(writes.at(-1).splashBackground,'#ffffb0');
  assert.equal(await splashImage.getAttribute('src'),media[id]);
  assert.equal(await headerImage.getAttribute('src'),media[logoId]);
  const android=page.locator('#ms-install-icon');
  assert.equal(await android.locator('[name=artwork]').isVisible(),false);
  await android.getByLabel('Home-screen icon').selectOption('upload');
  assert.equal(await android.locator('[name=artwork]').isVisible(),true);
  await android.getByRole('button',{name:'Save Android branding'}).tap();
  await android.getByText('Choose an image to use as the Android icon.').waitFor();
  await android.getByLabel('Android launch background').fill('#352176');
  await android.locator('[name=artwork]').setInputFiles({name:'public-icon.png',mimeType:'application/octet-stream',buffer:bytes});
  await android.getByText(/New icon ready/).waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-install-preview] img').src.startsWith('data:image/png;'));
  assert.equal(androidWrites.length,0);
  await android.getByRole('button',{name:'Save Android branding'}).tap();
  await android.getByText(/Saved\. If Android/).waitFor();
  assert.equal(androidWrites.length,1);
  assert.equal(await android.locator('img').getAttribute('src'),'/icon-new.png');
  await page.locator('[data-app-icon]').waitFor({state:'visible'});
  assert.equal(await page.locator('[data-app-icon]').getAttribute('src'),'https://branding.test/icon-new.png');
  assert.equal(await splashImage.getAttribute('src'),media[id]);
  await form.getByRole('button',{name:'Use brand logo instead',exact:true}).tap();
  await page.getByText('Default splash artwork restored.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Understood',exact:true}).tap();
  assert.equal(writes.at(-1).splashArtworkId,'');
  assert.equal(writes.at(-1).splashBackground,'#ffffb0');
  await form.getByLabel('Use Studio theme colour').check();
  await form.getByRole('button',{name:'Save Studio splash',exact:true}).tap();
  await page.getByText('Studio splash saved.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Understood',exact:true}).tap();
  assert.equal(writes.at(-1).splashBackground,'');
  await splashImage.waitFor();
  assert.equal(await splashImage.getAttribute('src'),media[logoId]);
  await settings.getByLabel('Brand logo',{exact:true}).selectOption('');
  assert.equal(await brandImage.isVisible(),false);
  await settings.getByRole('button',{name:'Save settings',exact:true}).tap();
  await page.waitForFunction(()=>document.querySelector('#ms-status').dataset.saveState==='saved');
  assert.equal(writes.at(-1).defaultLogoId,'');
  assert.equal(await headerImage.isVisible(),false);
  await splashImage.waitFor({state:'visible'});
  assert.equal(await splashImage.getAttribute('src'),'https://branding.test/icon-new.png');
  assert.deepEqual(errors,[]);
  console.log('Campaign picker supports exact selection and free search; brand palette and private splash can be saved and restored on mobile.');
 }finally{await page.close();}
};
