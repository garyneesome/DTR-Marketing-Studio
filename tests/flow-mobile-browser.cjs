'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async browser=>{
for(const [width,height] of [[320,570],[390,844]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true}),actions=[];
 page.setDefaultTimeout(8000);
 await page.route('https://flow.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body class="dtrms-front-body"><main class="dtrms-front dtrms-wrap"><div id="dtrms-app"></div></main>'}));
 await page.route('https://flow.test/ajax',r=>{const a=new URLSearchParams(r.request().postData()).get('action');actions.push(a);return r.fulfill({json:{success:true,data:{items:[],limited:false}}});});
 await page.goto('https://flow.test/');
 await page.addStyleTag({path:path.resolve('assets/studio.css')});
 await page.addScriptTag({path:path.resolve('assets/model.js')});
 await page.evaluate(()=>{
 const name='Underground Frequencies',model=window.DTRMSModel, date=model.today(),c=model.newCampaign({id:'test',name,date,type:'Music release'});
 c.drafts=model.promotionBatch(c,'DTR',{kinds:['Instagram post','Facebook post'],date,phase:model.instagramPhases[0],label:'Launch posts'});
 window.DTRMS={front:true,ajax:'/ajax',nonce:'fixture',providers:{},state:{welcome:true,onboarding:{stage:'complete'},campaigns:[c],resume:{campaignId:c.id,batchId:c.drafts[0]?.batchId}}};
 });
 for(const name of ['artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+name+'.js')});
 await page.getByRole('button',{name:'Resume my promotion',exact:true}).tap({timeout:8000});
 const cta=page.locator('.ms-flow-next-tile').getByRole('button',{name:/^Review /});
 await cta.waitFor({state:'visible'});
 const box=await cta.boundingBox();
 assert.ok(box&&box.height>=48&&box.y+box.height<=height-58,JSON.stringify({width,height,box}));
 const all=page.locator('.ms-flow-phone-posts');
 assert.equal(await all.evaluate(el=>el.open),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await all.locator('summary').tap();
 assert.equal(await all.locator('.ms-flow-post:visible').count(),2);
 assert.ok(actions.every(x=>x==='dtrms_pub_calendar'));
 await page.close();
}
console.log('The one review action fits on short 320px and 390px phones, above the dock. Secondary posts are available without writes.');
};
