(async function(){
const { chromium }=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const browser=await chromium.launch({headless:true});
try{
for(const width of [1440,390]){
const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
await page.route('https://studio.test/save',async route=>{const p=new URLSearchParams(route.request().postData());const action=p.get('action');const context=action==='dtrms_ai'?JSON.parse(p.get('context')):null;const data=action==='dtrms_ai'?{text:'AI sample suggestion for verification',provider:context.fallbackApproved?context.fallback:context.provider}:action==='dtrms_research'?{results:[{title:'Example test creator',url:'https://example.com/creator',snippet:'Fictional fixture',date:'2027-01-01'}]}:{revision:JSON.parse(p.get('state')).revision+1};await route.fulfill({json:{success:true,data}});});
await page.route('https://studio.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head></head><body><div class="dtrms-wrap"><div id="dtrms-app"></div></div></body></html>'}));
await page.goto('https://studio.test/');
await page.addStyleTag({path:path.resolve('assets/studio.css')});await page.evaluate(()=>{window.DTRMS={ajax:'https://studio.test/save',nonce:'test',aiReady:true,providers:{gemini:{ready:true},groq:{ready:true},cloudflare:{ready:true},tavily:{ready:true}},version:'0.6.0'};});
await page.addScriptTag({path:path.resolve('assets/model.js')});await page.addScriptTag({path:path.resolve('assets/studio.js')});
await page.getByRole('button',{name:'Start my first campaign'}).click();
await page.getByRole('button',{name:'Fill example'}).click();await page.getByRole('button',{name:'Create my campaign'}).click();
assert.ok((await page.locator('[name="advice-text"]').inputValue()).includes('£45.00'));
await page.getByRole('button',{name:'Generate with AI'}).click();await page.getByRole('button',{name:'Groq AI',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[name="advice-text"]')?.value==='AI sample suggestion for verification');
await page.getByRole('button',{name:'Save advice'}).click();await page.getByRole('button',{name:'Continue campaign'}).click();await page.getByText('Groq AI ·',{exact:false}).first().waitFor();
await page.locator('[data-action="nav:home"]').click();await page.getByRole('button',{name:/Help & settings/}).click();await page.locator('[name="primary"]').selectOption('Gemini AI');await page.locator('[name="fallback"]').selectOption('Groq AI');await page.getByRole('button',{name:'Save settings'}).click();await page.locator('[data-action="nav:home"]').click();await page.getByRole('button',{name:'Continue latest campaign'}).click();await page.getByRole('button',{name:'Create my marketing plan'}).click();await page.getByRole('button',{name:'Generate with AI'}).click();await page.getByText('Your preferred service was unavailable.',{exact:false}).waitFor();await page.getByRole('button',{name:'Close guide'}).click();
await page.locator('.ms-steps [data-action="step:research"]').click();await page.getByRole('button',{name:'Find real opportunities'}).click();await page.getByRole('button',{name:'Search the web'}).click();await page.getByRole('button',{name:'Review and add contact'}).click();await page.locator('[name="name"]').fill('Fictional test contact');await page.locator('[name="url"]').fill('https://example.com/creator');await page.locator('[name="evidence"]').fill('Test only');for(const k of ['genre','audience','activity','engagement','format'])await page.locator('[name="fit_'+k+'"]').selectOption('Yes');await page.locator('[name="reviewedOn"]').fill('2026-01-01');await page.locator('[name="permission"]').selectOption('Public business contact available');await page.getByRole('button',{name:'Save contact'}).click();await page.getByRole('dialog').getByRole('button',{name:'Add to shortlist',exact:true}).click();await page.getByRole('heading',{name:'Your shortlist (1)',exact:true}).waitFor();await page.getByRole('button',{name:'Review suitability'}).click();await page.locator('[name="permission"]').selectOption('Do not contact');await page.getByRole('button',{name:'Save contact'}).click();await page.getByRole('heading',{name:'Your shortlist (0)',exact:true}).waitFor();
await page.getByRole('button',{name:'Discover opportunities',exact:true}).click();await page.getByRole('button',{name:/Recent trends & sounds/}).click();await page.getByRole('button',{name:'Find opportunities'}).click();await page.getByRole('button',{name:'Review and save opportunity'}).click();await page.locator('[name="evidence"]').fill('Reviewed fictional fixture');await page.locator('[name="verified"]').check();await page.getByRole('button',{name:'Save opportunity'}).click();await page.getByRole('dialog').getByRole('button',{name:'Turn into a task'}).click();await page.getByRole('button',{name:'Save task'}).click();await page.getByRole('heading',{name:'Your saved opportunities (1)',exact:true}).waitFor();await page.locator('[data-task^="opp-"]').check();
for(const step of ['research','content','outreach','review']){
await page.locator('.ms-steps [data-action="step:'+step+'"]').click();
for(const t of await page.locator('[data-task]').all())await t.check();
await page.getByRole('button',{name:'Finish & continue'}).click();
if(step==='review')await page.getByRole('button',{name:'Back to campaign'}).click();else await page.getByRole('button',{name:'Take me there'}).click();
}
await page.getByText('Campaign complete',{exact:true}).first().waitFor();await page.getByText('All changes saved',{exact:true}).waitFor();assert.deepEqual(errors,[]);await page.close();
}
console.log('Desktop and mobile browser smoke checks passed');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
