async function phoneVideoChecks(){
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const browser=await chromium.launch({headless:true,...(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']}:{})});
try{
 for(const viewport of [{width:320,height:570},{width:390,height:844},{width:980,height:1550}]){
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true}),errors=[],requests=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const req=route.request();
   if(req.url()==='https://video.test/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'});
   if(req.url()!=='https://video.test/ajax')return route.abort();
   const action=new URLSearchParams(req.postData()).get('action');requests.push(action);
   return route.fulfill({json:{success:true,data:action==='dtrms_pub_calendar'?{limited:false,items:[]}:{}}});
  });
  await page.goto('https://video.test/');
  await page.addStyleTag({path:path.resolve('assets/studio.css')});
  await page.evaluate(()=>{
   window.DTRMS={front:true,canConfigure:false,sessionUser:7,ajax:'https://video.test/ajax',nonce:'fixture',providers:{},state:{revision:0,
    campaigns:[{id:'release',name:'Club-Ready Mixdowns: Drum & Bass',type:'Music release',date:'2027-01-09',drafts:[]}],
    brand:'DTR',welcome:true,onboarding:{stage:'complete'}}};
  });
  for(const name of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).tap();
  await page.getByRole('button',{name:'Create a post',exact:true}).tap();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'TikTok video',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Create your TikTok video',exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Continue to artwork',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Review your cover',exact:true}).waitFor();
  const actions=dialog.locator('.ms-wizard-actions'),cover=dialog.locator('.ms-video-cover-options'),canvas=dialog.locator('#ms-instagram-canvas');
  assert.equal(await cover.evaluate(e=>e.open),false);
  assert.equal(await dialog.locator('#ms-instagram-upload').isVisible(),false);
  assert.equal(await dialog.getByRole('button',{name:'Generate image with AI'}).isVisible(),false);
  assert.equal(await actions.evaluate(e=>getComputedStyle(e).position),'static');
  assert.deepEqual(await actions.locator('.primary:visible').allTextContents(),['Continue to video']);
  assert.ok((await canvas.boundingBox()).y<(await cover.boundingBox()).y,'Show the cover before optional controls.');
  const primary=await actions.locator('.primary:visible').boundingBox(),later=await actions.getByRole('button',{name:'Save for later'}).boundingBox();
  assert.ok(primary.height>=44&&primary.y+primary.height<=later.y,'Primary action comes before secondary actions.');
  if(process.env.DTR_VIDEO_SCREEN&&viewport.width===390)await page.screenshot({path:'/tmp/dtr20-cover.png'});
  await cover.locator(':scope > summary').tap();
  await dialog.locator('#ms-instagram-upload').waitFor({state:'visible'});
  await dialog.getByRole('button',{name:'Generate image with AI'}).waitFor({state:'visible'});
  await dialog.getByRole('button',{name:'Choose a colour theme'}).tap();
  await dialog.locator('.ms-artwork-theme-tile').first().waitFor({state:'visible'});
  await cover.locator(':scope > summary').tap();
  await actions.getByRole('button',{name:'Continue to video',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Make your video',exact:true}).waitFor();
  assert.equal(await actions.getByRole('button',{name:'Review my draft'}).isVisible(),false);
  await dialog.locator('#ms-music-file').waitFor({state:'visible'});
  assert.equal(await dialog.locator('#ms-finished-video').isVisible(),false);
  if(process.env.DTR_VIDEO_SCREEN&&viewport.width===390)await page.screenshot({path:'/tmp/dtr20-video.png'});
  await dialog.getByText('Already have a finished video?',{exact:true}).tap();
  await dialog.locator('#ms-finished-video').waitFor({state:'visible'});
  if(viewport.width===390){
   const wav=Buffer.alloc(44+16000*2);
   wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
   for(let i=0;i<16000;i++)wav.writeInt16LE(Math.round(1500*Math.sin(i/8)),44+i*2);
   await page.evaluate(()=>{
    window.videoTest={choice:'pass',profiles:[],styles:[],supported:true};
    const engine=window.DTRMSMusic;
    engine.supportedMime=()=>window.videoTest.supported?'video/webm':'';
    engine.render=async ({profile,signal,style})=>{
     const fixture=window.videoTest;fixture.profiles.push(profile.name);fixture.styles.push(style);
     if(fixture.choice==='fail')throw new Error('Fixture encoder stopped.');
     if(fixture.choice==='cancel')await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('Video creation cancelled.')),{once:true}));
     return {profile,blob:new Blob(['test renderer output'],{type:'video/webm'})};
    };
   });
   await dialog.locator('#ms-music-file').setInputFiles({name:'fixture.wav',mimeType:'audio/wav',buffer:wav});
   const create=dialog.getByRole('button',{name:'Create my video automatically',exact:true}),recovery=dialog.locator('#ms-video-recovery'),progress=page.locator('.ms-ai-operation[open]'),replaceConfirm=page.locator('.ms-confirm-dialog[open] [data-confirm-yes]'),rights=dialog.locator('#ms-music-rights'),performance=dialog.locator('#ms-video-performance'),video=dialog.locator('#ms-music-preview'),approval=dialog.locator('[name="videoApproved"]');
   await rights.check();
   const advanced=dialog.locator('#ms-video-advanced'),styleGrid=advanced.locator('.ms-video-style-grid'),sample=styleGrid.locator('[data-style-sample="Prism Tide"]');
   assert.equal(await sample.evaluate(el=>el.hidden),true,'Do not paint the samples until requested.');
   await advanced.locator(':scope > summary').tap();
   await sample.waitFor({state:'visible'});
   const stats=await sample.evaluate(el=>{
    const ctx=el.getContext('2d'),colors=ctx.getImageData(0,0,el.width,el.height).data;
    let count=0;for(let i=3;i<colors.length;i+=4)if(colors[i]===255)count++;
    return {filled:count===el.width*el.height,width:el.width,height:el.height};
   });
   assert.deepEqual(stats,{filled:true,width:160,height:90});
   assert.equal(await styleGrid.locator('canvas:visible').count(),5);
   const prism=styleGrid.getByRole('button',{name:/Prism Tide/});
   await prism.tap();
   assert.equal(await dialog.locator('#ms-music-style').inputValue(),'Prism Tide');
   assert.equal(await prism.getAttribute('aria-pressed'),'true');
   assert.equal(await styleGrid.locator('[aria-pressed="true"]').count(),1);
   assert.equal(await dialog.locator('#ms-motion-preview').isVisible(),false,'Style tiles must not start motion unexpectedly.');
   if(process.env.DTR_VIDEO_SCREEN)await styleGrid.screenshot({path:'/tmp/dtr57-grid.png'});
   await performance.selectOption('High quality');
   // Selecting a style keeps the first-time rights requirement in place.
   await rights.check();
   await advanced.getByRole('button',{name:'Create my music video',exact:true}).tap();
   assert.deepEqual(await page.evaluate(()=>window.videoTest.styles),['Prism Tide']);
   await progress.getByRole('button',{name:'Review my changes'}).tap();
   await approval.check();
   const previous=await video.getAttribute('src');
   await page.evaluate(()=>{window.videoTest.choice='fail';});
   await create.tap();await replaceConfirm.tap();
   await progress.getByRole('heading',{name:'Couldn’t create your video'}).waitFor();
   await progress.getByRole('button',{name:'Return to editor'}).tap();
   const retry=recovery.getByRole('button',{name:'Retry in Lightweight mode'}),upload=recovery.getByRole('button',{name:'Choose a finished video'});
   // Native dialog removal/focus happens in its queued close event.
   await page.locator('.ms-ai-operation').waitFor({state:'detached'});
   await page.waitForFunction(()=>document.activeElement?.dataset.action==='music-retry-light');
   await retry.waitFor();
   assert.equal(await recovery.locator('details').evaluate(el=>el.open),false);
   assert.equal(await video.getAttribute('src'),previous);
   assert.equal(await approval.isChecked(),true,'A failed replacement must not revoke approval for the unchanged video.');
   assert.equal(await rights.isChecked(),true);
   assert.ok((await retry.boundingBox()).height>=44);
   await retry.tap();await replaceConfirm.tap();await progress.getByRole('button',{name:'Return to editor'}).tap();
   assert.equal(await retry.isVisible(),false,'Do not suggest the same failed mode again.');
   assert.equal(await performance.inputValue(),'High quality','A failed retry must not change render preferences.');
   assert.equal(await video.getAttribute('src'),previous);
   await dialog.getByText('Already have a finished video?',{exact:true}).tap();
   assert.equal(await dialog.locator('#ms-finished-video').isVisible(),false);
   await upload.tap();
   assert.equal(await dialog.locator('#ms-finished-video').evaluate(el=>document.activeElement===el),true);
   await page.evaluate(()=>{window.videoTest.choice='cancel';});
   await create.tap();await replaceConfirm.tap();
   await progress.getByRole('button',{name:'Cancel creation'}).tap();
   await progress.getByRole('heading',{name:'Video creation cancelled',exact:true}).waitFor();
   await progress.getByRole('button',{name:'Return to editor'}).tap();
   assert.equal(await recovery.isVisible(),false);
   assert.equal(await video.getAttribute('src'),previous);
   assert.equal(await approval.isChecked(),true);
   await page.evaluate(()=>{window.videoTest.supported=false;});
   await create.tap();
   await recovery.getByRole('heading',{name:'This browser can’t create the video'}).waitFor();
   assert.equal(await retry.isVisible(),false);
   assert.equal(await upload.isVisible(),true);
   assert.deepEqual(await page.evaluate(()=>window.videoTest.profiles),['High quality','High quality','Lightweight','High quality']);
   await page.evaluate(()=>{window.videoTest.supported=true;window.videoTest.choice='fail';});
   await create.tap();await replaceConfirm.tap();await progress.getByRole('button',{name:'Return to editor'}).tap();
   await page.evaluate(()=>{window.videoTest.choice='pass';});
   await retry.tap();await replaceConfirm.tap();await progress.getByRole('button',{name:'Review my changes'}).tap();
   assert.equal(await recovery.isVisible(),false);
   assert.equal(await performance.inputValue(),'Lightweight');
   assert.notEqual(await video.getAttribute('src'),previous);
   assert.equal(await approval.isChecked(),false,'A replacement must be reviewed and approved separately.');
  }
  await actions.getByRole('button',{name:'Back',exact:true}).tap();
  await dialog.getByRole('heading',{name:'Review your cover',exact:true}).waitFor();
  assert.equal(await cover.evaluate(e=>e.open),false);
  assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'No horizontal overflow');
  assert.ok(await actions.evaluate(node=>node.querySelector('[data-action="wizard-next"]').compareDocumentPosition(node.querySelector('[data-action="wizard-back"]'))&Node.DOCUMENT_POSITION_FOLLOWING));
  assert.deepEqual(requests.filter(a=>/save|send|schedule/.test(a)),[]);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('TikTok phone editor: preview first, optional controls collapsed, in-flow navigation and no unintended writes.');
}finally{await browser.close();}
}
module.exports=phoneVideoChecks;
if(require.main===module)phoneVideoChecks().catch(e=>{console.error(e);process.exitCode=1;});
