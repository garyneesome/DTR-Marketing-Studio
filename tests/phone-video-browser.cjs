async function phoneVideoChecks(){
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const browser=await chromium.launch({headless:true,...(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{})});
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
