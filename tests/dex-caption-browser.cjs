'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{});
 try{
  for(const [width,front] of [[1440,false],[390,true]]){
   const page=await browser.newPage({viewport:{width,height:900}}),actions=[],saves=[],errors=[];let fixtureBackground,calendarBroken=false;
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://studio.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body'+(front?' class="dtrms-front-body"':'')+'><main class="dtrms-wrap'+(front?' dtrms-front':'')+'"><div id="dtrms-app"></div></main></body>'}));
   await page.route('https://studio.test/save',r=>{
    const p=new URLSearchParams(r.request().postData()),action=p.get('action');
    actions.push(action);
    let data={limited:false,items:[{key:'story-receipt',campaign:'protected',draft:'recorded-story',kind:'Instagram / Facebook Story',receipt:{state:'queued',status:'scheduled',id:'story-on-buffer',dueAt:'2027-01-01T11:00:00Z'}}]};
    if(action==='dtrms_background'){
     const background=fixtureBackground;
     data={background:{...background,items:background.items.map(i=>i.id==='release'?{...i,copy:'Fresh Dex wording, separate from saved copy.'}:i)}};
    }
    if(action==='dtrms_pub_calendar'&&calendarBroken)data={limited:false};
    if(action==='dtrms_save'){
     const state=JSON.parse(p.get('state'));saves.push(state);
     data={revision:state.revision+1};
    }
    return r.fulfill({json:{success:true,data}});
   });
   await page.goto('https://studio.test/');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   for(const asset of ['model','artwork','training','music','av'])await page.addScriptTag({path:path.resolve('assets/'+asset+'.js')});
   await page.evaluate(front=>{
    const day=DTRMSModel.today(),fb='New Facebook copy.\n\nRead more.',ig='New Instagram copy.',story='New story copy.',tt='Public TikTok copy. #MusicTok';
    const old={id:'already-approved',kind:'Facebook post',text:'Keep this approved text',approved:true};
    window.DTRMS={front,version:'0.275.4',ajax:'https://studio.test/save',nonce:'test',state:{revision:0,brand:'DTR',welcome:true,campaigns:[
     {id:'release',name:'Test Release',type:'Music release',date:day,drafts:[old]},
     {id:'renamed',name:'New name',type:'Radio show',date:day},
     {id:'linked',name:'Linked release',type:'Music release',date:day,link:'https://studio.test/linked-release/'},
     {id:'protected',name:'Protected release',type:'Music release',date:day,drafts:[
      {id:'approved-dex',kind:'Facebook post',text:'Approved wording stays',approved:true,dexBackground:true},
      {id:'recorded-story',kind:'Instagram / Facebook Story',text:'Scheduled Story wording stays',approved:false,dexBackground:true}
     ]}
    ]},background:{mode:'weekly',next:day,items:[
     {id:'release',name:'Test Release',type:'Music release',date:day,copy:fb,social:{Instagram:ig,Story:story,TikTok:tt}},
     {id:'renamed',name:'Old name',type:'Radio show',date:day,copy:'Stale copy'},
     {id:'linked',name:'Linked release',type:'Music release',date:day,copy:'Listen to the linked release.'},
     {id:'protected',name:'Protected release',type:'Music release',date:day,copy:fb,social:{Story:story}}
    ]}};
   },front);
   fixtureBackground=await page.evaluate(()=>DTRMS.background);
   await page.addScriptTag({path:path.resolve('assets/studio.js')});
   const initialClose=page.getByRole("button",{name:"Close guide",exact:true});
   if(await initialClose.count())await initialClose.click();
   page.setDefaultTimeout(8000);
   const weekly=page.locator('[data-action="nav:weekly"]').filter({visible:true});
   if(!await weekly.count()&&front)await page.getByRole('button',{name:'More',exact:true}).click();
   await weekly.first().click();
   const panel=page.locator('#ms-dex-background');
   await panel.locator(':scope > summary').click();
   assert.equal(await panel.getByText('Stale copy',{exact:true}).count(),0);
   const editor=page.locator('#ms-draft-form'),dialog=page.locator('#ms-modal');
   const release=panel.locator('article').filter({has:page.getByText('Test Release',{exact:true})});
   const protectedRelease=panel.locator('article').filter({has:page.getByText('Protected release',{exact:true})});
   await protectedRelease.getByRole('button',{name:'View saved Facebook post',exact:true}).click();
   await dialog.getByText('Approved wording stays',{exact:true}).waitFor();
   assert.equal(await editor.count(),0);
   await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   await protectedRelease.getByText('Instagram, Story and TikTok',{exact:true}).click();
   await protectedRelease.getByRole('button',{name:'View saved Story post',exact:true}).click();
   await dialog.getByText('Scheduled Story wording stays',{exact:true}).waitFor();
   assert.equal(await editor.count(),0);
   await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   for(const [platform,field,copy] of [['Instagram','text','New Instagram copy.'],['Story','text','New story copy.'],['TikTok','videoCaption','Public TikTok copy. #MusicTok']]){
    const related=release.getByText('Instagram, Story and TikTok',{exact:true});
    if(await related.evaluate(el=>!el.parentElement.open))await related.click();
    await release.getByRole('button',{name:'Use '+platform+' caption',exact:true}).click();
    assert.equal(await editor.locator('[name="'+field+'"]').inputValue(),copy);
    assert.equal(await editor.locator('[name="approved"]').isChecked(),false);
    if(platform==='TikTok')assert.notEqual(await editor.locator('[name="text"]').inputValue(),copy);
    await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   }
   assert.equal(saves.length,0,'Opening or closing an editor must not create a draft');
   await release.getByRole('button',{name:'Use Facebook caption',exact:true}).click();
   assert.equal(await editor.locator('[name="text"]').inputValue(),'New Facebook copy.\n\nRead more.');
   await editor.locator('[name="text"]').fill('Edited before saving.');
   await editor.getByRole('button',{name:'Save for later',exact:true}).click();
   await dialog.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
   assert.equal(saves.length,1);
   const [old,added]=saves[0].campaigns.find(c=>c.id==='release').drafts;
   assert.equal(old.id,'already-approved');assert.equal(old.text,'Keep this approved text');assert.equal(old.approved,true);
   assert.notEqual(added.id,old.id);assert.equal(added.kind,'Facebook post');assert.equal(added.text,'Edited before saving.');assert.equal(added.approved,false);
   assert.equal(added.dexBackground,true);
   await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   await panel.getByRole('button',{name:'Refresh captions now',exact:true}).click();
   await release.getByText('Fresh Dex wording, separate from saved copy.',{exact:true}).waitFor();
   await release.getByRole('button',{name:'Continue Facebook draft',exact:true}).click();
   await editor.locator('[name="text"]').waitFor();
   assert.equal(await editor.locator('[name="text"]').inputValue(),'Edited before saving.');
   await editor.locator('[name="text"]').fill('Continued the same draft.');
   await editor.getByRole('button',{name:'Save for later',exact:true}).click();
   await dialog.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
   assert.equal(saves.length,2);
   const reopened=saves[1].campaigns.find(c=>c.id==='release').drafts;
   assert.equal(reopened.length,2);assert.equal(reopened[1].id,added.id);
   assert.equal(reopened[1].text,'Continued the same draft.');
   await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   if(!await weekly.count())await page.getByRole('button',{name:front?'More':'Home',exact:true}).click();
   await Promise.all([page.waitForResponse(r=>new URLSearchParams(r.request().postData()).get('action')==='dtrms_pub_calendar'),weekly.first().click()]);
   await page.waitForFunction(()=>document.querySelector('#ms-dex-background')?.open===true);
   calendarBroken=true;
   await release.getByRole('button',{name:'Continue Facebook draft',exact:true}).click();
   await page.getByText('This draft is no longer available for editing. Check the saved publishing records in Calendar.',{exact:true}).waitFor();
   assert.equal(await editor.count(),0);assert.equal(saves.length,2);
   const alert=page.locator('.ms-confirm-dialog');
   await alert.getByRole('button',{name:'Understood',exact:true}).click();
   const group=release.getByRole('button',{name:'Review captions together',exact:true});
   await group.click();
   const groupForm=dialog.locator('#ms-dex-caption-batch');
   await groupForm.waitFor();
   assert.equal(await groupForm.locator('[name=platform]').count(),3);
   assert.equal(await groupForm.locator('[value=Facebook]').count(),0);
   await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(saves.length,2,'Cancelling the batch should not save');
   await group.click();
   const submitBatch=groupForm.getByRole('button',{name:'Save selected drafts',exact:true});
   await groupForm.getByText('Edit TikTok caption',{exact:true}).click();
   const tiktokField=groupForm.getByRole('textbox',{name:'TikTok public caption'});
   await tiktokField.fill('Storyboard: show a private shot.');
   const actionsBeforeBadCaption=actions.length;
   await submitBatch.click();
   await groupForm.getByText(/TikTok: This contains planning instructions/).waitFor();
   assert.equal(await tiktokField.getAttribute('aria-invalid'),'true');
   assert.equal(actions.length,actionsBeforeBadCaption,'Invalid public wording should stop before WordPress requests');
   await tiktokField.fill('Revised public TikTok caption. #MusicTok');
   await submitBatch.click();
   await groupForm.getByText('Publishing records are incomplete. No drafts were saved. Try again.',{exact:true}).waitFor();
   assert.equal(saves.length,2);
   assert.equal(await tiktokField.inputValue(),'Revised public TikTok caption. #MusicTok');
   calendarBroken=false;
   await groupForm.locator('[value=Story]').uncheck();
   await submitBatch.click();
   await page.getByText(front?'Dex background captions · 2 posts':'Dex background captions · 2 platform(s)',{exact:true}).waitFor();
   assert.equal(saves.length,3,'A batch should save all selected drafts in one write');
   const campaign=saves[2].campaigns.find(c=>c.id==='release');
   assert.deepEqual(campaign.drafts.slice(0,2),reopened);
   const [ig,tt]=campaign.drafts.slice(2);
   assert.equal(campaign.drafts.length,4);
   assert.equal(ig.kind,'Instagram post');assert.equal(ig.text,'New Instagram copy.');
   assert.equal(tt.kind,'TikTok video');assert.equal(tt.videoCaption,'Revised public TikTok caption. #MusicTok');
   assert.notEqual(tt.text,tt.videoCaption);
   assert.ok(ig.batchId&&ig.batchId===tt.batchId);
   assert.ok([ig,tt].every(d=>d.approved===false&&d.dexBackground===true&&!d.batchWaiting&&!d.manualReminderAt));
   if(!await weekly.count())await page.getByRole('button',{name:front?'More':'Home',exact:true}).click();
   await weekly.first().click();
   await release.getByRole('button',{name:'Open saved caption group',exact:true}).waitFor();
   await group.click();
   assert.deepEqual(await groupForm.locator('[name=platform]').evaluateAll(nodes=>nodes.map(n=>n.value)),['Story']);
   await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(saves.length,3);
   const linked=panel.locator('article').filter({has:page.getByText('Linked release',{exact:true})});
   await linked.getByRole('button',{name:'Review captions together',exact:true}).click();
   await groupForm.getByText('Edit Facebook caption',{exact:true}).click();
   const facebookField=groupForm.getByRole('textbox',{name:'Facebook public caption'});
   const linkButton=groupForm.getByRole('button',{name:'Add campaign link to Facebook'});
   await facebookField.fill('Keep this different link: https://example.test/other/');
   await linkButton.click();
   await groupForm.getByText('Facebook already has a link. Check or replace it in the caption.',{exact:true}).waitFor();
   assert.equal(await facebookField.inputValue(),'Keep this different link: https://example.test/other/');
   await facebookField.fill('Our new release is out.');
   await linkButton.click();
   await linkButton.click();
   const withLink='Our new release is out.\n\nhttps://studio.test/linked-release/';
   assert.equal(await facebookField.inputValue(),withLink);
   await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
   await alert.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(await facebookField.inputValue(),withLink);
   await submitBatch.click();
   await page.getByText(front?'Dex background captions · 1 post':'Dex background captions · 1 platform(s)',{exact:true}).waitFor();
   assert.equal(saves.length,4);
   const [fb]=saves[3].campaigns.find(c=>c.id==='linked').drafts;
   assert.equal(fb.text,withLink);assert.equal(fb.approved,false);
   assert.ok(actions.every(a=>['dtrms_save','dtrms_pub_calendar','dtrms_background'].includes(a)),JSON.stringify(actions));
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Dex captions: desktop and mobile editor, cancellation, one draft per caption, protected preview, batch selection and no publishing passed');
 } finally {await browser.close();}
})().catch(ex=>{console.error(ex);process.exitCode=1;});
