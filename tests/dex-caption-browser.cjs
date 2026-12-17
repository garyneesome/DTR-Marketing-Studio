'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.DTR_CHROMIUM?{executablePath:process.env.DTR_CHROMIUM}:{});
 try{
  for(const [width,front] of [[1440,false],[390,true]]){
   const page=await browser.newPage({viewport:{width,height:900}}),actions=[],saves=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://studio.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><div class="dtrms-wrap"><div id="dtrms-app"></div></div>'}));
   await page.route('https://studio.test/save',r=>{
    const p=new URLSearchParams(r.request().postData()),action=p.get('action');
    actions.push(action);
    let data={items:[],records:[],receipts:[]};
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
    window.DTRMS={front,version:'0.275.3',ajax:'https://studio.test/save',nonce:'test',state:{revision:0,brand:'DTR',welcome:true,campaigns:[
     {id:'release',name:'Test Release',type:'Music release',date:day,drafts:[old]},
     {id:'renamed',name:'New name',type:'Radio show',date:day}
    ]},background:{mode:'weekly',next:day,items:[
     {id:'release',name:'Test Release',type:'Music release',date:day,copy:fb,social:{Instagram:ig,Story:story,TikTok:tt}},
     {id:'renamed',name:'Old name',type:'Radio show',date:day,copy:'Stale copy'}
    ]}};
   },front);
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
   for(const [platform,field,copy] of [['Instagram','text','New Instagram copy.'],['Story','text','New story copy.'],['TikTok','videoCaption','Public TikTok copy. #MusicTok']]){
    const related=panel.getByText('Instagram, Story and TikTok',{exact:true});
    if(await related.evaluate(el=>!el.parentElement.open))await related.click();
    await panel.getByRole('button',{name:'Use '+platform+' caption',exact:true}).click();
    assert.equal(await editor.locator('[name="'+field+'"]').inputValue(),copy);
    assert.equal(await editor.locator('[name="approved"]').isChecked(),false);
    if(platform==='TikTok')assert.notEqual(await editor.locator('[name="text"]').inputValue(),copy);
    await dialog.getByRole('button',{name:'Close guide',exact:true}).click();
   }
   assert.equal(saves.length,0,'Opening or closing an editor must not create a draft');
   await panel.getByRole('button',{name:'Use Facebook caption',exact:true}).click();
   assert.equal(await editor.locator('[name="text"]').inputValue(),'New Facebook copy.\n\nRead more.');
   await editor.locator('[name="text"]').fill('Edited before saving.');
   await editor.getByRole('button',{name:'Save for later',exact:true}).click();
   await dialog.getByRole('heading',{name:'Draft saved for later',exact:true}).waitFor();
   assert.equal(saves.length,1);
   const [old,added]=saves[0].campaigns.find(c=>c.id==='release').drafts;
   assert.equal(old.id,'already-approved');assert.equal(old.text,'Keep this approved text');assert.equal(old.approved,true);
   assert.notEqual(added.id,old.id);assert.equal(added.kind,'Facebook post');assert.equal(added.text,'Edited before saving.');assert.equal(added.approved,false);
   assert.ok(actions.every(a=>['dtrms_save','dtrms_pub_calendar'].includes(a)),JSON.stringify(actions));
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Dex captions: desktop and mobile editor, cancellation, new draft save and no publishing passed');
 } finally {await browser.close();}
})().catch(ex=>{console.error(ex);process.exitCode=1;});
