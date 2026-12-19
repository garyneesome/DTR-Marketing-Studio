'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
// A one-second, synthetic 90 × 160 WebM, with no real tracks or footage.
const clipBytes=Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAIzEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggId7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAj0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIr3N2Ppe7l/ecgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QdzWUA4JCwgVq6gaCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIr3N2Ppe7l/dnyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAxLjAwMDAwMDAwMAAfQ7Z19eeBAKPWgQAAgDAGAJ0BKloAoAAARwiFhYiFhIgCAgJ1qgP4A/oCBsqT4Iaqk13EOqpNdxDqqTXcQ6qk13EOqpNdxBgA/v1u8//itYdZxf+K3//TZPFXjP/piwCjmIEB9AARAgAJESQAGAAYWC/0AAiFa2AAABxTu2uRu4+zgQC3iveBAfGCAaPwgQM=','base64');
const reusableId=require('node:crypto').createHash('sha256').update(clipBytes).digest('hex');
module.exports=async browser=>{
 for(const [width,front] of [[1120,false],[390,true],[320,true]]){
  const page=await browser.newPage({viewport:{width,height:860}});
  let heldCalendar,heldSave,refreshCount=0;
  page.setDefaultTimeout(8000);
  let pack,workspace,calendarLimited=false,storedImage='',mediaFailure=false,saveFailure=false,clipUnavailable=true,clipCorrupted=false;const imgId='a'.repeat(64),saves=[],actions=[],errors=[],calendarItems=[],statusChecks=[];
  page.on('pageerror',err=>errors.push(err.message));
  try{
   await page.route('https://studioweek.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main class="dtrms-wrap'+(front?' dtrms-front':'')+'"><div id="dtrms-app"></div></main>'}));
   await page.route('https://studioweek.test/ajax',async r=>{
    const raw=r.request().postData(),p=new URLSearchParams(raw);
    if((r.request().headers()['content-type']||'').includes('multipart/form-data')){
     for(const match of raw.matchAll(/name="([^"]+)"\r\n\r\n([^\r\n]*)/g))p.set(match[1],match[2]);
    }
    const action=p.get('action');actions.push(action);
    let data={};
    if(action==='dtrms_dex_weekly_status'){if(p.get('refresh')==='1')refreshCount++;data={weekly:pack};}
    if(action==='dtrms_dex_weekly_update'){
     const mode=p.get('mode');
     if(mode==='start')pack.enabled=true;
     if(mode==='pause')pack.enabled=false;
     if(mode==='story-on'){
      pack.storyEnabled=true;
      pack.items[0].drafts.push({platform:'Story',text:'Demo release\nTonight\nFollow for updates.'});
     }
     if(mode==='story-off'){
      pack.storyEnabled=false;
      pack.items[0].drafts=pack.items[0].drafts.filter(d=>d.platform!=='Story');
     }
     if(mode==='tiktok-on'){
      pack.tiktokEnabled=true;
      const item=pack.items.find(i=>i.id==='changed');
      item.name='Updated title';
      item.drafts=[{platform:'Facebook',text:'Facebook feed for the event.'},{platform:'TikTok',text:'Public caption for the event.'}];
     }
     if(mode==='tiktok-off'){pack.tiktokEnabled=false;pack.items.forEach(i=>{i.drafts=i.drafts.filter(d=>d.platform!=='TikTok');});}
     if(mode==='shop-on')pack.shopEnabled=true;
     if(mode==='shop-replace'){
      assert.equal(p.get('key'),'shop-22');
      assert.equal(p.get('week'),pack.week);
      pack.shop={...fixtures.pack.originalShop,id:'shop-88',name:'Replacement cap',productId:88};
      pack.shopReplacementKey='';
     }
     if(mode==='shop-off')pack.shopEnabled=false;
     if(mode==='skip')pack.skipped.push(p.get('key'));
     data={weekly:pack};
    }
    if(action==='dtrms_av_info'){
     if(clipUnavailable||p.get('id')!==reusableId)return r.fulfill({json:{success:false,data:{message:'Saved clip is unavailable'}}});
     data={mime:'video/webm',bytes:clipBytes.length,chunk:524288};
    }
    if(action==='dtrms_av_read'){assert.equal(p.get('id'),reusableId);assert.equal(p.get('part'),'0');data={payload:(clipCorrupted?Buffer.alloc(clipBytes.length):clipBytes).toString('base64')};}
    if(action==='dtrms_media_store'){storedImage=p.get('image');data={id:imgId};}
    if(action==='dtrms_media_read'){
     if(mediaFailure||p.get('id')!==imgId)return r.fulfill({json:{success:false,data:{message:'Image unavailable'}}});
     data={data:storedImage};
    }
    if(action==='dtrms_pub_calendar'){if(heldCalendar)await heldCalendar;data={items:calendarItems,limited:calendarLimited};}
    if(action==='dtrms_pub_refresh'){
     const key=p.get('key');statusChecks.push(key);
     const saved=calendarItems.find(item=>item.key===key);
     if(!saved)return r.fulfill({json:{success:false,data:{message:'Saved reference unavailable'}}});
     saved.receipt={...saved.receipt,status:'sent',sentAt:'2026-01-01T12:30:00Z',checkedAt:'2026-01-01T12:31:00Z'};
     data={receipt:saved.receipt};
    }
    if(action==='dtrms_save'){
     if(heldSave)await heldSave;
     if(saveFailure)return r.fulfill({status:503,json:{success:false,data:{message:'Not saved'}}});
     workspace=JSON.parse(p.get('state'));workspace.revision++;saves.push(workspace);data={revision:workspace.revision};}
    return r.fulfill({json:{success:true,data}});
   });
   await page.goto('https://studioweek.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
   const fixtures=await page.evaluate(reusableId=>{
    const d=DTRMSModel.offsetDate(DTRMSModel.today(),1);
    const campaigns=[
     {id:'release',name:'Demo release',type:'Music release',date:d,drafts:[{id:'keep',kind:'Facebook post',text:'Original Facebook post',approved:true}]},
     {id:'radio',name:'Demo radio',type:'Radio show',date:d,drafts:[]},
     {id:'changed',name:'Updated title',type:'Event',date:d,drafts:[{id:'known-clip',kind:'Short video idea',videoId:reusableId,videoCaption:'Original saved caption.',text:'Original clip plan.',approved:true,videoApproved:true}]}
    ];
    return {workspace:{revision:0,brand:'DTR',welcome:true,campaigns},pack:{enabled:false,prepared:true,storyEnabled:false,tiktokEnabled:false,shopAvailable:true,shopEnabled:false,week:DTRMSModel.today(),skipped:[],items:[
     {...campaigns[0],drafts:[{platform:'Facebook',text:'Duplicate Facebook copy.'},{platform:'Instagram',text:'Dex drafted an Instagram caption.'}]},
     {...campaigns[1],drafts:[{platform:'Facebook',text:'Tune in for Demo radio.\n\nWhere to tune in:\nhttps://studioweek.test/listen/?show=7&ref=dex\n\n— Nightshift Radio'},{platform:'Instagram',text:'Save the date for Demo radio.\n\n— Nightshift Radio'}]},
     {...campaigns[2],name:'Original title',drafts:[{platform:'Facebook',text:'Old campaign title.'}]}
    ],shop:{id:'shop-22',productId:22,name:'New vinyl',type:'Shop product',link:'https://studioweek.test/product/vinyl/',
     date:DTRMSModel.today(),reason:'sale',saleEndsOn:DTRMSModel.offsetDate(DTRMSModel.today(),2),saleEndsAt:1800000000,drafts:[{platform:'Facebook',text:'Take a closer look at New vinyl.\n\nhttps://studioweek.test/product/vinyl/'},{platform:'Instagram',text:'Get to know New vinyl.'}]}}};
   },reusableId);
   workspace=fixtures.workspace;pack=fixtures.pack;
   await page.evaluate(({front,workspace,pack})=>{window.DTRMS={front,nativeShop:true,mailDesk:'https://studioweek.test/?dtrms_mail=desk',version:'0.275.26',ajax:'https://studioweek.test/ajax',nonce:'test',state:workspace,dexWeekly:pack};},{front,workspace,pack});
   await page.addScriptTag({path:path.resolve('assets/studio.js')});
   const guide=page.getByRole('button',{name:'Close guide',exact:true});if(await guide.count())await guide.click();
   const dialog=page.locator('#ms-modal');
   const enter=async()=>{
    const closed=page.locator('.ms-today-tools:not([open])>summary');
    if(await closed.count())await closed.click();
    await page.getByRole('button',{name:'Review my week',exact:true}).click();
   };
   await enter();
   await dialog.getByRole('button',{name:'Start weekly preparation'}).click();
   assert.equal(refreshCount,1,'Opening weekly review must request fresh suggestions');
   await dialog.getByText('Caption ready · artwork to check',{exact:true}).first().waitFor();
   assert.equal(saves.length,0);
   assert.equal(await dialog.getByText('Old campaign title.',{exact:true}).count(),0);
   assert.equal(await dialog.getByText('Duplicate Facebook copy.',{exact:true}).count(),0);
   const release=dialog.locator('.ms-dex-queue-group').filter({has:page.getByRole('heading',{name:'Demo release'})});
   const radio=dialog.locator('.ms-dex-queue-group').filter({has:page.getByRole('heading',{name:'Demo radio'})});
   assert.match(await radio.locator('[data-dex-week-preview]').first().innerText(),/listen\/\?show=7&ref=dex/);
   assert.doesNotMatch(await radio.locator('[data-dex-week-preview]').last().innerText(),/https?:/);
   assert.equal(await dialog.getByRole('heading',{name:'New vinyl'}).count(),0);
   await dialog.getByRole('button',{name:'Suggest a shop product'}).click();
   const shop=dialog.locator('.ms-dex-queue-group').filter({has:page.getByRole('heading',{name:'New vinyl'})});
   await shop.getByRole('heading').waitFor();
   assert.match(await shop.innerText(),/Sale ending soon · Listed sale ends/);
   const sale=pack.shop;
   assert.equal(await dialog.getByRole('button',{name:'Find another shop product'}).count(),0);
   pack.originalShop=sale;
   pack.shop=null;pack.shopReplacementKey='shop-22';
   await dialog.getByRole('button',{name:'Turn off shop suggestions'}).click();
   await dialog.getByRole('button',{name:'Suggest a shop product'}).click();
   await dialog.getByRole('button',{name:'Find another shop product'}).click();
   await dialog.getByRole('heading',{name:'Replacement cap'}).waitFor();
   assert.equal(await dialog.locator('.ms-dex-queue-group').filter({has:dialog.getByRole('heading',{name:'Replacement cap'})}).locator('input:checked').count(),0);
   assert.equal(saves.length,0);

   pack.shop={...sale,reason:'new',hasOptions:true,saleEndsOn:'',saleEndsAt:0};
   await dialog.getByRole('button',{name:'Turn off shop suggestions'}).click();
   await dialog.getByRole('button',{name:'Suggest a shop product'}).click();
   await shop.getByText(/with at least one option in stock when checked/).waitFor();
   assert.equal(await shop.locator('input:checked').count(),0);
   pack.shop=sale;
   await dialog.getByRole('button',{name:'Turn off shop suggestions'}).click();
   await dialog.getByRole('button',{name:'Suggest a shop product'}).click();
   await shop.getByText(/Sale ending soon/).waitFor();
   assert.equal(await shop.locator('input:checked').count(),0);
   assert.equal(await shop.getByRole('link',{name:'View product in the shop'}).getAttribute('href'),'https://studioweek.test/product/vinyl/');
   await radio.getByRole('button',{name:'Skip Instagram this week'}).click();
   await dialog.getByText('Skipped this week',{exact:true}).waitFor();
   assert.deepEqual(pack.skipped,['radio|Instagram']);
   await release.locator('summary').filter({hasText:'Edit Instagram caption'}).click();
   await release.getByLabel('Instagram caption for Demo release').fill('My edited Instagram caption for this release.');
   const save=dialog.getByRole('button',{name:'Save selected drafts'});
   calendarLimited=true;await save.click();
   await dialog.getByText('Publishing records are incomplete. No drafts were saved.',{exact:true}).waitFor();
   assert.equal(saves.length,0);
   calendarLimited=false;
   await shop.getByRole('checkbox').first().check();
   const product=pack.shop;pack.shop={...product,saleEndsAt:product.saleEndsAt+86400};
   await save.click();
   await dialog.getByText('The product changed or is no longer available. No drafts were saved. Reopen your weekly review.',{exact:true}).waitFor();
   assert.equal(saves.length,0,'A changed sale deadline must not save a draft');
   pack.shop=null;
   await save.click();
   await dialog.getByText('The product changed or is no longer available. No drafts were saved. Reopen your weekly review.',{exact:true}).waitFor();
   assert.equal(saves.length,0);
   let releaseSave;
   heldSave=new Promise(resolve=>{releaseSave=resolve;});
   pack.shop=product;await shop.getByRole('checkbox').last().check();await save.click();
   try{
    await dialog.getByRole('heading',{name:'Saving your work',exact:true}).waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Review first promotion',exact:true}).count(),0);
    assert.equal(saves.length,0);
   }finally{releaseSave();heldSave=null;}
   await dialog.getByRole('heading',{name:'Weekly drafts saved'}).waitFor();
   const nextReview=dialog.getByRole('button',{name:'Review first promotion',exact:true});
   const others=dialog.locator('.ms-dex-handoff-others');
   assert.equal(await dialog.locator('.ms-dex-handoff .ms-btn.primary').count(),1);
   await dialog.getByText('4 drafts saved · Nothing scheduled or sent.',{exact:true}).waitFor();
   assert.ok((await nextReview.boundingBox()).height>=44);
   assert.equal(await others.evaluate(el=>el.open),false);
   assert.equal(await others.getByRole('button',{name:'Open Demo radio',exact:true}).count(),0);
   assert.ok(await dialog.locator('.ms-dex-handoff').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await others.locator('summary').click();
   assert.equal(await others.getByRole('button',{name:'Open Demo radio',exact:true}).count(),1);
   await others.locator('summary').click();
   assert.equal(saves.length,1);
   assert.equal(refreshCount,1,'Saving a selection must not refresh its suggestions');
   const byId=id=>workspace.campaigns.find(x=>x.id===id).drafts;
   assert.deepEqual(byId('release').map(d=>[d.kind,d.text,d.approved]),[['Facebook post','Original Facebook post',true],['Instagram post','My edited Instagram caption for this release.',false]]);
   assert.deepEqual(byId('radio').map(d=>[d.kind,d.text,d.approved]),[['Facebook post','Tune in for Demo radio.\n\nWhere to tune in:\nhttps://studioweek.test/listen/?show=7&ref=dex\n\n— Nightshift Radio',false]]);
   assert.ok(byId('radio')[0].batchId);
   assert.equal(await nextReview.getAttribute('data-action'),'flow-open:release|'+byId('release')[1].batchId);
   const merch=workspace.campaigns.find(c=>c.nativeProductId===22);
   assert.ok(merch);
   assert.equal(merch.link,'https://studioweek.test/product/vinyl/');
   assert.deepEqual(merch.drafts.map(d=>[d.kind,d.approved]).sort(),[['Facebook post',false],['Instagram post',false]]);
   const mailChoices=dialog.locator('.ms-dex-mail');
   await mailChoices.locator('summary').click();
   const single=new URL(await mailChoices.getByRole('link',{name:'Demo radio',exact:true}).getAttribute('href'));
   assert.equal(single.searchParams.get('promotion'),'radio');
   assert.equal(single.searchParams.get('batch'),byId('radio')[0].batchId);
   const roundup=new URL(await mailChoices.getByRole('link',{name:'Combine these promotions into one email'}).getAttribute('href'));
   const refs=JSON.parse(roundup.searchParams.get('roundup'));
   assert.deepEqual(refs,[['release',byId('release')[1].batchId],['radio',byId('radio')[0].batchId],[merch.id,merch.drafts[0].batchId]]);

   await dialog.getByRole('button',{name:'Back to weekly review'}).click();
   await dialog.getByText('Already in your campaign',{exact:true}).first().waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Save selected drafts'}).count(),0);
   assert.equal(await dialog.getByRole('heading',{name:'New vinyl'}).count(),0);
   const saved=dialog.locator('.ms-dex-saved');
   const continueSaved=dialog.getByRole('button',{name:'Continue saved promotion',exact:true});
   const resumeCard=dialog.locator('.ms-dex-resume');
   await resumeCard.getByText('Next to review: Instagram post.',{exact:true}).waitFor();
   assert.equal(await continueSaved.getAttribute('data-action'),'flow-open:release|'+byId('release')[1].batchId);
   assert.equal(await saved.evaluate(el=>el.open),false);
   await saved.locator('summary').click();
   assert.equal(await saved.getByRole('button',{name:/^Review /}).count(),3);
   assert.equal(await saved.getByText('0 of 1 approved',{exact:true}).count(),2);
   assert.equal(await saved.getByText('0 of 2 approved',{exact:true}).count(),1);
   assert.equal(await saved.getByRole('button',{name:'Review Demo release',exact:true}).getAttribute('data-action'),'flow-open:release|'+byId('release')[1].batchId);
   await mailChoices.locator('summary').click();
   assert.equal(await mailChoices.getByRole('link',{name:'Demo radio',exact:true}).getAttribute('href'),single.href);
   calendarLimited=true;
   await dialog.getByRole('button',{name:'Close',exact:true}).click();await enter();
   await dialog.getByText('Publishing records are incomplete. Open a saved promotion to check its status.',{exact:true}).waitFor();
   assert.equal(await continueSaved.count(),0);
   assert.equal(await saved.getByRole('button',{name:'Review Demo release',exact:true}).isVisible(),true);
   calendarLimited=false;
   calendarItems.push({key:'release-sent-demo',campaign:'release',draft:byId('release')[1].id,receipt:{state:'sent',status:'sent',delivery:'automatic',id:'published-demo'}});
   await dialog.getByRole('button',{name:'Close',exact:true}).click();await enter();
   await resumeCard.getByRole('heading',{name:'Demo radio',exact:true}).waitFor();
   assert.equal(await continueSaved.getAttribute('data-action'),'flow-open:radio|'+byId('radio')[0].batchId);
   calendarItems.pop();
   await dialog.getByRole('button',{name:'Pause weekly preparation'}).click();
   await dialog.getByText('Weekly preparation paused. Saved campaign drafts are unchanged.',{exact:true}).waitFor();
   // Starting a new week or pausing preparation must not strand a just-saved promotion.
   const originalWeek=pack.week;
   pack.week=await page.evaluate(d=>DTRMSModel.offsetDate(d,7),originalWeek);
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await enter();
   await resumeCard.getByRole('heading',{name:'Demo release',exact:true}).waitFor();
   let finishCalendar;
   heldCalendar=new Promise(resolve=>{finishCalendar=resolve;});
   try{
    await continueSaved.click();
    await page.getByRole('heading',{name:'Your selected campaign',exact:true}).waitFor();
    const flow=page.locator('.ms-flow-guide');
    await flow.getByRole('heading',{name:'Checking publishing status…',exact:true}).waitFor();
    await flow.getByRole('status').filter({hasText:'Review and publishing actions will be available when the check finishes.'}).waitFor();
    assert.equal(await page.locator('button[data-action^="flow-review:"]').count(),0);
    assert.equal(await page.locator('button[data-action^="publish-choice:"]').count(),0);
   }finally{heldCalendar=null;finishCalendar();}
   await page.getByRole('button',{name:'Review Instagram post',exact:true}).waitFor();
   assert.equal(await page.locator('.ms-flow-post').count(),1);
   assert.equal(await page.locator('.ms-flow-post').getByText('Facebook post',{exact:true}).count(),0);
   pack.week=await page.evaluate(d=>DTRMSModel.offsetDate(d,14),originalWeek);
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await dialog.getByRole('button',{name:'Start weekly preparation'}).waitFor();
   assert.equal(await saved.count(),0);
   assert.equal(saves.length,1);
   // Use an existing private image in the other post without re-uploading, changing copy or approving it.
   pack.week=originalWeek;
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await saved.locator('summary').click();
   await saved.getByRole('button',{name:'Review New vinyl',exact:true}).click();
   const batchPosts=page.locator('.ms-flow-phone-posts'), nextTile=page.locator('.ms-flow-next-tile');
   if(front){
    await nextTile.getByRole('button',{name:'Review Instagram post',exact:true}).waitFor();
    assert.equal(await batchPosts.evaluate(el=>el.open),false);
    assert.equal(await batchPosts.locator('.ms-flow-post').first().isVisible(),false);
    assert.equal(await batchPosts.locator('summary').boundingBox().then(box=>box.height>=44),true);
    assert.ok(await nextTile.getByRole('button',{name:'Review Instagram post',exact:true}).boundingBox().then(box=>box.height>=48));
    await batchPosts.locator('summary').click();
   }
   await page.locator('.ms-flow-post').filter({hasText:'Facebook post'}).getByRole('button',{name:'Review',exact:true}).click();
   await dialog.getByRole('button',{name:'Continue to artwork',exact:true}).click();
   assert.equal(await dialog.getByRole('button',{name:/Reuse .* image/}).count(),0);
   const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(0,0,64,64);return c.toDataURL();});
   await dialog.locator('#ms-instagram-upload').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:Buffer.from(png.split(',')[1],'base64')});
   await dialog.getByText(/Your image is ready|Photo resized on your device/).waitFor();
   await dialog.getByRole('button',{name:'Save for later',exact:true}).click();
   await page.getByRole('button',{name:'Review Instagram post',exact:true}).click();
   await dialog.getByRole('button',{name:'Continue to artwork',exact:true}).click();
   const reuse=dialog.getByRole('button',{name:'Reuse Facebook image',exact:true});
   mediaFailure=true;await reuse.click();
   await dialog.getByText('Could not open that image.',{exact:false}).waitFor();
   assert.equal(saves.length,2);
   mediaFailure=false;await reuse.click();
   await dialog.getByText('Image reused.',{exact:false}).waitFor();
   assert.equal(await reuse.isVisible(),false);
   assert.equal(saves.length,2);
   await dialog.getByRole('button',{name:'Save for later',exact:true}).click();
   await page.getByRole('heading',{name:'Your selected campaign',exact:true}).waitFor();
   assert.deepEqual(byId(merch.id).map(d=>[d.imageId,d.approved]),[[imgId,false],[imgId,false]]);
   assert.equal(byId(merch.id).find(d=>d.kind==='Instagram post').text,'Get to know New vinyl.');
   assert.equal(byId(merch.id).find(d=>d.kind==='Instagram post').post.postImageFit,'Preserve artwork');
   assert.equal(actions.filter(a=>a==='dtrms_media_store').length,1);
   assert.equal(saves.length,3);
   // The next action is earned only after the current draft is saved and publishing records are complete.
   const approve=async kind=>{
    await dialog.getByRole('heading',{name:'Create your '+kind,exact:true}).waitFor();
    await dialog.getByRole('button',{name:'Review my draft',exact:true}).click();
    await dialog.getByRole('checkbox',{name:'I have checked the wording, link and artwork rights'}).check();
    if(await dialog.locator('.ms-photo-review-options').isVisible())await dialog.getByText('Save without publishing',{exact:true}).click();
    await dialog.getByRole('button',{name:'Approve & save',exact:true}).click();
   };
   await page.getByRole('button',{name:'Review Instagram post',exact:true}).click();
   saveFailure=true;await approve('Instagram post');
   await dialog.getByRole('heading',{name:'Your changes are not confirmed',exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Review Facebook post next',exact:true}).count(),0);
   assert.equal(saves.length,3);
   saveFailure=false;calendarLimited=true;
   await dialog.getByRole('button',{name:'Retry & continue',exact:true}).click();
   await dialog.getByRole('button',{name:'Check again',exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Review Facebook post next',exact:true}).count(),0);
   assert.equal(saves.length,4);
   calendarLimited=false;
   await dialog.getByRole('button',{name:'Check again',exact:true}).click();
   await dialog.getByRole('button',{name:'Review Facebook post next',exact:true}).click();
   await approve('Facebook post');
   await dialog.getByText(/All posts in this promotion are approved/).waitFor();
   assert.equal(saves.length,5);
   assert.equal(await dialog.getByRole('button',{name:/Review .* next/}).count(),0);
   const publishFirst=dialog.getByRole('button',{name:'Choose how to publish Instagram post',exact:true});
   await publishFirst.click();
   const methods=dialog.locator('.ms-publish-methods');
   await methods.getByText('Share on my phone',{exact:true}).waitFor();
   if(await dialog.locator('.ms-publish-alternatives').isVisible())await dialog.locator('.ms-publish-alternatives > summary').click();
   await methods.getByText('Publish with Buffer',{exact:true}).waitFor();
   assert.equal(await dialog.locator('.ms-publish-context strong').textContent(),'Instagram post');
   assert.equal(await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).count(),0);
   await dialog.getByRole('button',{name:'Back to promotion',exact:true}).click();
   if(front&&!await batchPosts.evaluate(el=>el.open))await batchPosts.locator('summary').click();
   await page.locator('.ms-batch-summary').getByText('2/2',{exact:true}).waitFor();
   // If the first post was sent elsewhere after the group opened, the shortcut must not let it go out again.
   const alreadySent=byId(merch.id).find(d=>d.kind==='Instagram post');
   const groupAction=page.getByRole('button',{name:'Choose how to publish Instagram post',exact:true});
   await groupAction.waitFor();
   calendarItems.push({key:'already-sent',campaign:merch.id,draft:alreadySent.id,receipt:{state:'sent',status:'sent',delivery:'automatic',id:'already-published'}});
   await groupAction.click();
   await dialog.getByRole('heading',{name:'Check before publishing',exact:true}).waitFor();
   assert.equal(await methods.count(),0);
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await page.locator('.ms-flow-guide').getByRole('button',{name:'Choose how to publish Facebook post',exact:true}).click();
   await methods.getByText('Share on my phone',{exact:true}).waitFor();
   assert.equal(await dialog.locator('.ms-publish-context strong').textContent(),'Facebook post');
   assert.equal(saves.length,5);
   assert.ok(!actions.some(a=>a.startsWith('dtrms_pub_')&&!['dtrms_pub_calendar','dtrms_pub_refresh'].includes(a)||a==='dtrms_ai'));
   assert.deepEqual(errors,[]);
   // Optional vertical Story stays out of the default flow; a Story-only group is not a newsletter source.
   await dialog.getByRole('button',{name:'Back to promotion',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await dialog.getByRole('button',{name:'Start weekly preparation',exact:true}).click();
   const options=dialog.locator('details').filter({has:page.locator('summary').filter({hasText:'Weekly options'})});
   const suggest=options.getByRole('button',{name:'Suggest Story drafts',exact:true});
   assert.equal(await suggest.isVisible(),false);
   await options.locator('summary').click();await suggest.click();
   const story=dialog.locator('.ms-dex-caption-card').filter({has:page.getByText('Story',{exact:true})});
   await story.getByText('Wording ready · vertical artwork to check',{exact:true}).waitFor();
   assert.equal(await story.getByRole('checkbox').isChecked(),false);
   for(const box of await dialog.locator('#ms-dex-week-queue input[name=include]').all())if(await box.isChecked())await box.uncheck();
   await story.locator('summary').click();
   await story.getByLabel('Story wording for Demo release').fill('Demo Story wording');
   await story.getByRole('checkbox').check();
   await dialog.getByRole('button',{name:'Save selected drafts',exact:true}).click();
   await dialog.getByRole('heading',{name:'Weekly drafts saved',exact:true}).waitFor();
   assert.equal(await dialog.getByText('Prepare a newsletter',{exact:true}).count(),0);
   const savedStory=byId('release').find(d=>d.kind==='Instagram / Facebook Story');
   assert.equal(savedStory.approved,false);assert.equal(savedStory.text,'Demo Story wording');
   assert.equal(savedStory.post.postFormat,'Story / short video cover');
   assert.equal(await dialog.locator('.ms-dex-handoff-others').count(),0);
   await dialog.getByRole('button',{name:'Review this promotion',exact:true}).click();
   await page.getByRole('button',{name:'Review Instagram / Facebook Story',exact:true}).click();
   await dialog.getByRole('button',{name:'Continue to artwork',exact:true}).click();
   assert.deepEqual(await dialog.locator('canvas').first().evaluate(el=>[el.width,el.height]),[1080,1920]);
   await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await options.locator('summary').click();
   await options.getByRole('button',{name:'Turn off Story suggestions',exact:true}).click();
   await dialog.getByText('Story draft suggestions turned off. Saved Stories are unchanged.',{exact:true}).waitFor();
   assert.equal(byId('release').find(d=>d.kind==='Instagram / Facebook Story').id,savedStory.id);
   const viewBefore=await dialog.getByText('TikTok',{exact:true}).count();assert.equal(viewBefore,0);
   await options.getByRole('button',{name:'Suggest TikTok drafts',exact:true}).click();
   const video=dialog.locator('.ms-dex-caption-card').filter({has:page.getByText('TikTok',{exact:true})});
   await video.getByText('Caption ready · video to make or import',{exact:true}).waitFor();
   assert.equal(await video.getByRole('checkbox').isChecked(),false);
   for(const box of await dialog.locator('#ms-dex-week-queue input[name=include]').all())if(await box.isChecked())await box.uncheck();
   const both=dialog.locator('.ms-dex-queue-group').filter({has:page.getByRole('heading',{name:'Updated title',exact:true})});
   await both.locator('.ms-dex-caption-card').filter({has:page.getByText('Facebook',{exact:true})}).getByRole('checkbox').check();
   await video.locator('summary').click();
   await video.getByLabel('TikTok caption for Updated title').fill('My public TikTok copy.');
   await video.getByRole('checkbox').check();
   await dialog.getByRole('button',{name:'Save selected drafts',exact:true}).click();
   await dialog.getByRole('heading',{name:'Weekly drafts saved',exact:true}).waitFor();
   const [original,feed,clip]=byId('changed');
   assert.equal(feed.kind,'Facebook post');
   assert.equal(clip.kind,'TikTok video');assert.equal(clip.videoCaption,'My public TikTok copy.');
   assert.match(clip.text,/HOOK/);assert.doesNotMatch(clip.text,/Caption:|My public TikTok copy/);
   assert.equal(clip.videoId,undefined);assert.equal(clip.approved,false);assert.equal(clip.videoApproved,false);
   assert.notEqual(clip.batchId,feed.batchId,'A TikTok video must not block the saved feed promotion');
   assert.equal(await dialog.getByRole('button',{name:'Review first promotion',exact:true}).getAttribute('data-action'),'flow-open:changed|'+feed.batchId);
   assert.equal(await dialog.getByRole('button',{name:'Open Updated title · TikTok',exact:true}).count(),0);
   await dialog.locator('.ms-dex-handoff-others summary').click();
   await dialog.getByRole('button',{name:'Open Updated title · TikTok',exact:true}).click();
   await page.getByRole('button',{name:'Review TikTok video',exact:true}).click();
   assert.equal(await dialog.locator('[name="videoCaption"]').inputValue(),'My public TikTok copy.');
   assert.match(await dialog.locator('[name="text"]').inputValue(),/HOOK/);
   await dialog.getByRole('button',{name:'Continue to artwork',exact:true}).click();
   await dialog.getByRole('button',{name:'Continue to video',exact:true}).click();
   const useClip=dialog.getByRole('button',{name:'Use saved campaign video',exact:true});
   const savedCount=saves.length;
   await useClip.click();
   await dialog.getByText('Saved clip is unavailable. Your draft has not been changed.',{exact:true}).waitFor();
   assert.equal(saves.length,savedCount);
   assert.equal(byId('changed').find(d=>d.kind==='TikTok video').videoId,undefined);
   clipUnavailable=false;clipCorrupted=true;
   await useClip.click();
   await dialog.getByText('Saved media verification failed. Your draft has not been changed.',{exact:true}).waitFor();
   assert.equal(saves.length,savedCount);
   clipCorrupted=false;
   await useClip.click();
   await dialog.getByText(/Saved campaign video attached/).waitFor();
   assert.equal(await dialog.locator('video#ms-music-preview').isVisible(),true);
   assert.ok((await dialog.locator('video#ms-music-preview').getAttribute('src')).startsWith('blob:'));
   assert.equal(await dialog.locator('[name="videoApproved"]').isChecked(),false);
   assert.equal(await dialog.locator('[name="approved"]').isChecked(),false);
   assert.equal(await dialog.locator('[name="videoCaption"]').inputValue(),'My public TikTok copy.');
   assert.equal(saves.length,savedCount);
   await dialog.getByRole('button',{name:'Save for later',exact:true}).click();
   await dialog.waitFor({state:'hidden'});
   const attached=byId('changed').find(d=>d.kind==='TikTok video');
   assert.equal(attached.videoId,reusableId);
   assert.equal(attached.videoCaption,'My public TikTok copy.');
   assert.equal(attached.videoApproved,false);
   assert.equal(attached.approved,false);
   assert.deepEqual(byId('changed').find(d=>d.id===original.id),original);
   assert.ok(!actions.some(a=>['dtrms_av_begin','dtrms_av_put','dtrms_av_finish'].includes(a)),'Reusing a clip must not re-upload it');
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await options.locator('summary').click();
   await options.getByRole('button',{name:'Turn off TikTok suggestions',exact:true}).click();
   await dialog.getByText('TikTok draft suggestions turned off. Saved drafts are unchanged.',{exact:true}).waitFor();
   assert.equal(byId('changed').find(d=>d.kind==='TikTok video').id,clip.id);
   if(!await dialog.locator('.ms-dex-saved').evaluate(el=>el.open))await dialog.locator('.ms-dex-saved summary').click();
   await dialog.getByRole('button',{name:'Review Updated title · TikTok',exact:true}).waitFor();
   // Simulate confirmed receipts for the other feeds. An unfinished Story or TikTok must not hide the ready shop post.
   for(const candidate of ['release','radio','changed']){
    const d=byId(candidate).find(d=>d.batchLabel==='Dex weekly drafts'&&['Facebook post','Instagram post'].includes(d.kind));
    calendarItems.push({key:'finished-'+candidate,campaign:candidate,draft:d.id,receipt:{state:'sent',status:'sent',delivery:'automatic',id:'confirmed-'+candidate}});
   }
   const beforePublishPreview=saves.length;
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   const openApproved=dialog.getByRole('button',{name:'Open approved promotion',exact:true});
   await resumeCard.getByRole('heading',{name:'New vinyl',exact:true}).waitFor();
   await resumeCard.getByText('1 approved post to publish. Opening this does not send anything.',{exact:true}).waitFor();
   await resumeCard.getByText(/Suggested day: .*not scheduled/).waitFor();
   assert.equal(await openApproved.getAttribute('data-action'),'flow-open:'+merch.id+'|'+byId(merch.id)[0].batchId);
   // If it becomes scheduled before we open the group, the group’s fresh check removes the publishing action.
   const shopFb=byId(merch.id).find(d=>d.kind==='Facebook post');
   calendarItems.push({key:'now-booked',campaign:merch.id,draft:shopFb.id,receipt:{state:'queued',status:'scheduled',delivery:'automatic',id:'booking-demo',dueAt:'2027-01-01T10:00:00Z'}});
   await openApproved.click();
   const batch=page.locator('.ms-flow-guide');
   await batch.getByRole('heading',{name:front?'You’re all caught up':'No further immediate action',exact:true}).waitFor();
   assert.equal(await batch.getByRole('button',{name:/Choose how to publish/}).count(),0);
   calendarItems.pop();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await openApproved.click();
   await batch.getByRole('button',{name:'Choose how to publish Facebook post',exact:true}).waitFor();
   assert.equal(saves.length,beforePublishPreview);
   // An unclear Buffer handoff is visible without hiding a different ready promotion.
   const finishedIndex=calendarItems.findIndex(r=>r.campaign==='release'),confirmed=calendarItems[finishedIndex];
   calendarItems[finishedIndex]={...confirmed,key:'waiting-release',channel:'Demo Buffer account',receipt:{state:'pending',at:new Date().toISOString()}};
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await openApproved.waitFor();
   const recovery=dialog.getByRole('region',{name:'Check a previous post',exact:true});
   await recovery.getByText(/Demo release · /).waitFor();
   await recovery.getByRole('button',{name:'Open publishing check',exact:true}).click();
   await batch.getByRole('heading',{name:'Resolve the previous publishing attempt',exact:true}).waitFor();
   assert.equal(await batch.getByRole('button',{name:/Choose how to publish/}).count(),0);
   const resolvePrevious=batch.getByRole('button',{name:'Resolve previous attempt',exact:true});
   assert.equal(await resolvePrevious.count(),1,'The recommended recovery action must not appear twice when progress is open.');
   await resolvePrevious.click();
   await dialog.getByText(/If the post is already there, do not send it again/).waitFor();
   await dialog.getByRole('button',{name:'Check later',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await recovery.getByRole('button',{name:'Open publishing check',exact:true}).waitFor();
   // If the receipt changes after the card renders, reopening checks again rather than using the old lock.
   calendarItems[finishedIndex]=confirmed;
   await recovery.getByRole('button',{name:'Open publishing check',exact:true}).click();
   await batch.getByRole('heading',{name:front?'You’re all caught up':'No further immediate action',exact:true}).waitFor();
   assert.equal(await batch.getByRole('button',{name:'Resolve previous attempt',exact:true}).count(),0);
   assert.equal(saves.length,beforePublishPreview);
   // Advance the local day without altering any saved draft, then replan only the old suggestion.
   const upcoming=await page.evaluate(d=>DTRMSModel.offsetDate(d,2),shopFb.packageDate);
   await page.clock.setFixedTime(new Date(upcoming+'T12:00:00'));
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await resumeCard.getByText('A suggested day has passed. Check the timing and wording before publishing.',{exact:true}).waitFor();
   await openApproved.click();
   const missed=batch.locator('[data-dex-missed]');
   await missed.getByText('Suggested day passed',{exact:true}).waitFor();
   const change=missed.getByRole('button',{name:'Review a new suggested day',exact:true});
   const originalShop=structuredClone(byId(merch.id));
   await change.click();
   const saveDay=dialog.getByRole('button',{name:'Save suggested day',exact:true});
   calendarItems.push({key:'booked-before-resave',campaign:merch.id,draft:shopFb.id,receipt:{state:'queued',status:'scheduled',id:'booking-demo',dueAt:upcoming+'T20:00:00Z'}});
   await saveDay.click();
   await dialog.getByRole('status').filter({hasText:'Nothing was changed.'}).waitFor();
   assert.equal(saves.length,beforePublishPreview);
   calendarItems.pop();
   await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   await change.click();
   await saveDay.click();
   await dialog.getByRole('heading',{name:'Suggested day saved',exact:true}).waitFor();
   assert.equal(saves.length,beforePublishPreview+1);
   assert.deepEqual(byId(merch.id),originalShop.map(d=>d.id===shopFb.id?{...d,packageDate:upcoming}:d));

   // Complete the report with simulated saved receipts, then make a booking due.
   await dialog.getByRole('button',{name:'Done',exact:true}).click();
   const weekEnd=await page.evaluate(week=>DTRMSModel.offsetDate(week,6),pack.week);
   const weekly=workspace.campaigns.flatMap(c=>c.drafts.filter(d=>['Dex weekly drafts','Dex shop suggestion','Dex weekly TikTok'].includes(d.batchLabel)&&d.packageDate>=pack.week&&d.packageDate<=weekEnd).map(d=>({c,d})));
   assert.ok(weekly.length>=3);
   calendarItems.length=0;
   weekly.forEach(({c,d},index)=>{
    calendarItems.push({key:'progress-'+index,campaign:c.id,draft:d.id,receipt:{state:'saved',status:index===1?'scheduled':'sent',delivery:index===2?'notification':'automatic',id:'progress-'+index,...(index===2?{notificationStatus:'markedAsPublished'}:{}),...(index===1?{dueAt:new Date(new Date(upcoming+'T12:00:00').getTime()+8*60*60*1000).toISOString()}:{})}});
   });
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   const progress=dialog.getByRole('region',{name:'This week’s saved posts',exact:true});
   await progress.getByText('No more steps for these saved posts.',{exact:false}).waitFor();
   assert.deepEqual(await progress.getByRole('listitem').allTextContents(),[(weekly.length-2)+' confirmed published','1 recorded manually','1 booked']);
   assert.equal(await dialog.locator('.ms-dex-saved').evaluate(el=>el.open),false);
   assert.ok(await progress.evaluate(el=>el.scrollWidth<=el.clientWidth));
   assert.equal(await progress.getByRole('button').count(),0);
   calendarItems[1].receipt.dueAt='2000-01-01T12:00:00Z';
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await progress.getByText('1 to finish or check',{exact:true}).waitFor();
   const dueCheck=progress.getByRole('button',{name:'Check overdue post',exact:true});
   await dueCheck.waitFor();
   await progress.getByText(weekly[1].c.name+' · '+weekly[1].d.kind,{exact:true}).waitFor();
   assert.equal(await progress.getByText('No more steps', {exact:false}).count(),0);
   assert.equal(statusChecks.length,0,'The weekly panel only reads saved records');
   // A different receipt between render and click cannot be checked by the old control.
   const originalId=calendarItems[1].receipt.id;
   calendarItems[1].receipt.id='different-reference';
   await dueCheck.click();
   await dialog.getByText(/The saved booking changed/).waitFor();
   assert.equal(statusChecks.length,0);
   calendarItems[1].receipt.id=originalId;
   await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await dueCheck.click();
   await dialog.getByRole('heading',{name:'Buffer status updated',exact:true}).waitFor();
   await dialog.getByText(weekly[1].c.name+' · '+weekly[1].d.kind,{exact:true}).waitFor();
   assert.deepEqual(statusChecks,['progress-1']);
   assert.equal(await dialog.getByRole('button',{name:/Publish|Schedule/}).count(),0);
   await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await progress.getByText((weekly.length-1)+' confirmed published',{exact:true}).waitFor();
   assert.equal(await dueCheck.count(),0);
   calendarLimited=true;
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await dialog.getByText('Publishing records are incomplete. Open a saved promotion to check its status.',{exact:true}).waitFor();
   assert.equal(await progress.count(),0);
   assert.equal(saves.length,beforePublishPreview+1);

   // Restore the studio with deliberate saved follow-ups, and no live accounts.
   calendarLimited=false;
   calendarItems.length=0;
   const day=await page.evaluate(()=>DTRMSModel.today()),stamp=day+'T00:00:00Z';
   const savedPosts=[
    {id:'handoff',name:'Phone check release',kind:'Instagram post',data:{manualHandoffAt:stamp}},
    {id:'local',name:'Local reminder release',kind:'Facebook post',data:{manualReminderAt:stamp}},
    {id:'buffer',name:'Buffer reminder release',kind:'Instagram post',data:{}}
   ];
   workspace={...workspace,campaigns:savedPosts.map(({id,name,kind,data})=>({
    id,name,type:'Music release',date:day,drafts:[{id:id+'-draft',kind,text:name+' wording',approved:true,
      batchId:id+'-batch',batchLabel:'Dex weekly drafts',packageDate:day,...data}]
   }))};
   pack={...pack,week:day,items:[],shop:null};
   await page.goto('https://studioweek.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
   await page.evaluate(({front,workspace,pack})=>{window.DTRMS={front,version:'0.275.56',ajax:'https://studioweek.test/ajax',nonce:'test',state:workspace,dexWeekly:pack};},{front,workspace,pack});
   calendarItems.push({key:'notification',campaign:'buffer',draft:'buffer-draft',channel:'Demo Instagram account',channelId:'ig',receipt:{state:'saved',status:'sent',delivery:'notification',id:'notification-ref',notificationStatus:'reminderSent'}});
   await page.addScriptTag({path:path.resolve('assets/studio.js')});
   if(await guide.count())await guide.click();
   await enter();
   const callout=dialog.locator('[aria-labelledby="ms-dex-followup-title"]');
   await callout.getByRole('button',{name:'Check phone publication',exact:true}).click();
   await dialog.getByRole('heading',{name:'Check your earlier phone post',exact:true}).waitFor();
   await dialog.getByText('Phone check release',{exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:/Prepare for sharing|Review & schedule/}).count(),0);
   await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await callout.getByRole('button',{name:'Check phone publication',exact:true}).waitFor();
   calendarItems.push({key:'new-handoff-receipt',campaign:'handoff',draft:'handoff-draft',receipt:{state:'saved',status:'sent',delivery:'automatic',id:'now-sent'}});
   await callout.getByRole('button',{name:'Check phone publication',exact:true}).click();
   await dialog.getByText(/saved post or its publishing status changed/).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Record manual publication'}).count(),0);
   await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await callout.getByRole('button',{name:'Review Buffer reminder',exact:true}).click();
   await dialog.getByRole('heading',{name:'Finish a Buffer mobile reminder',exact:true}).waitFor();
   await dialog.getByText('Demo Instagram account',{exact:true}).waitFor();
   assert.ok(await dialog.getByRole('link',{name:'Open Buffer ↗',exact:true}).isVisible());
   assert.deepEqual(statusChecks,['progress-1'],'Opening the follow-up guide never makes a live Buffer request');
   calendarItems[0].receipt.status='needs_approval';
   await dialog.getByRole('button',{name:'Check Buffer status',exact:true}).click();
   await dialog.getByText(/saved post or its publishing status changed/).waitFor();
   assert.deepEqual(statusChecks,['progress-1'],'A different state cannot be checked using an old button');
   await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await callout.getByRole('button',{name:'Review Buffer approval',exact:true}).click();
   await dialog.getByRole('heading',{name:'A post is awaiting approval in Buffer',exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:/^Approve|^Publish/}).count(),0);
   await dialog.getByRole('button',{name:'Check Buffer status',exact:true}).click();
   await dialog.getByRole('heading',{name:'Buffer status updated',exact:true}).waitFor();
   assert.deepEqual(statusChecks,['progress-1','notification']);
   // The fake live result can now be marked externally, then the local reminder is next.
   calendarItems[0].receipt.notificationStatus='markedAsPublished';
   await dialog.getByRole('button',{name:'Back to weekly review',exact:true}).click();
   await callout.getByRole('button',{name:'Review phone reminder',exact:true}).click();
   await dialog.getByRole('heading',{name:'Your phone reminder is due',exact:true}).waitFor();
   await dialog.getByText('Local reminder release · Facebook post',{exact:true}).waitFor();
   assert.ok(await dialog.getByText(/Studio did not post this for you/).isVisible());
   assert.equal(saves.length,beforePublishPreview+1,'Reviewing follow-ups never modifies the workspace');
   assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));

   assert.ok(!actions.some(a=>a.startsWith('dtrms_pub_')&&!['dtrms_pub_calendar','dtrms_pub_refresh'].includes(a)||a==='dtrms_ai'));
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 console.log('Dex weekly review: desktop/mobile, opt-in, skip, edit, grouped drafts, duplicate and incomplete-record protection, private artwork reuse, confirmed next-draft review and a duplicate-safe method picker with no publishing.');
};
