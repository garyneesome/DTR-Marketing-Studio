import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { chromium } from 'playwright';
import { server,token,harness } from './harness.mjs';
const app=await server(),browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},extraHTTPHeaders:{'cf-access-jwt-assertion':await token('studio-owner')}});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(app.origin);
 const dialog=page.getByRole('dialog');
 await dialog.getByRole('heading',{name:'Choose your business'}).waitFor();
 assert.equal(await dialog.locator('.ms-business-tile').count(),11);
 await dialog.locator('[data-action="launch-business:custom"]').click();
 await dialog.getByLabel('Brand name').fill('Fixture Garden Centre');
 await dialog.getByLabel('Business type (your own description)').fill('Garden centre');
 await dialog.getByLabel('Main website or shop link').fill('https://gardencentre.example.test/');
 await dialog.getByRole('button',{name:'Continue to business details'}).click();
 await dialog.getByRole('radio',{name:'Products and services',exact:true}).check();
 await dialog.getByLabel('Your main products, services or activities').fill('Plants, Garden design');
 await dialog.getByRole('button',{name:'Continue to customers'}).click();
 await dialog.getByLabel('Who are your customers?').fill('Local gardeners, New homeowners');
 await dialog.getByLabel('Your main marketing goal').selectOption('Visits');
 await dialog.getByRole('radio',{name:'Local',exact:true}).check();
 await dialog.getByRole('button',{name:'Continue to appearance'}).click();
 await dialog.getByRole('button',{name:'Save & continue'}).click();
 await dialog.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
 assert.equal(await dialog.getByRole('checkbox',{name:/Email marketing/}).isDisabled(),false);
 await dialog.getByRole('button',{name:'Continue',exact:true}).click();
 await dialog.getByText('New to Buffer? Connect in three steps',{exact:true}).click();
 await dialog.getByLabel('Buffer API key',{exact:true}).fill('fixture-buffer-alice');
 await dialog.getByRole('checkbox',{name:/checked my Buffer plan/}).check();
 await dialog.getByRole('button',{name:'Save key & check accounts'}).click();
 await dialog.getByLabel('Facebook account',{exact:true}).waitFor();
 assert.equal(await dialog.getByLabel('Facebook account',{exact:true}).inputValue(),'');
 await dialog.getByLabel('Facebook account',{exact:true}).selectOption('fixture-fb');
 await dialog.getByLabel('Instagram account',{exact:true}).selectOption('fixture-ig');
 await dialog.getByLabel('TikTok account',{exact:true}).selectOption('fixture-tt');
 await dialog.getByRole('button',{name:'Save these accounts'}).click();
 await dialog.getByRole('button',{name:'Finish setup'}).click();
 await dialog.getByRole('heading',{name:'You’re ready to create a draft'}).waitFor();
 await dialog.getByRole('button',{name:'Get first ideas from Dex'}).click();
 await dialog.getByRole('heading',{name:'Dex · Your first marketing ideas'}).waitFor();
 await dialog.locator('[data-action="dex-starter-pick:0"]').click();
 await dialog.getByRole('heading',{name:'Prepare my campaign'}).waitFor();
 await dialog.locator('[name=name]').fill('Spring planting fixture');
 await dialog.locator('[name=date]').fill(await page.evaluate(()=>window.DTRMSModel.offsetDate(window.DTRMSModel.today(),3)));
 await dialog.getByLabel('Real promotion details (optional)').fill('Fictional campaign for automated tests only.');
 await dialog.getByRole('button',{name:'Create campaign & draft posts'}).click();
 await dialog.getByRole('heading',{name:'Your campaign is ready'}).waitFor();
 const row=app.sqlite.prepare('SELECT revision,body FROM workspaces').get(),saved=JSON.parse(row.body);
 assert.equal(saved.brand,'Fixture Garden Centre');assert.equal(saved.businessProfile.customSettings.offers[0],'Plants');assert.equal(saved.campaigns.length,1);assert.ok(saved.campaigns[0].drafts.length>=2);assert.ok(saved.campaigns[0].drafts.every(d=>!d.approved));assert.ok(saved.defaultLogoId&&saved.splashArtworkId);
 assert.ok(app.r2.size>=2);assert.equal(saved.bufferBusinessAccounts[0].channels.length,3);assert.equal(saved.launchSetup.socialMode,'phone');assert.doesNotMatch(row.body,/fixture-buffer-alice/);assert.ok(app.bufferCalls.every(c=>!c.query.includes('mutation')));
 await page.reload();
 await page.getByRole('navigation',{name:'Mobile navigation'}).waitFor();
 assert.equal(await page.evaluate(()=>window.DTRMS.state.campaigns[0].name),'Spring planting fixture');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // A deliberately enabled test installation: no real Buffer calls. Reuse the
 // exact saved business/account setup and prepare two already-reviewed drafts.
 app.env.STUDIO_ENABLE_BUFFER_PUBLISHING='yes';
 const videoId=await page.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=160;c.height=284;const ctx=c.getContext('2d'),stream=c.captureStream(15);
  const mime='video/webm',recorder=new MediaRecorder(stream,{mimeType:mime}),chunks=[];
  const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=resolve;recorder.onerror=reject;});
  recorder.start();
  for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#258757':'#136843';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='white';ctx.fillText('Studio fixture '+i,20,100);await new Promise(r=>setTimeout(r,90));}
  recorder.stop();await done;stream.getTracks().forEach(t=>t.stop());
  const blob=new Blob(chunks,{type:mime}),request=async(action,data)=>{
   const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action,nonce:window.DTRMS.nonce,...data})});const j=await r.json();if(!j.success)throw Error(j.data.message);return j.data;
  };
  const id=await DTRMSAV.store(request,blob,'video'),loaded=await DTRMSAV.load(request,id);
  const url=URL.createObjectURL(loaded),video=document.createElement('video');
  await new Promise((resolve,reject)=>{video.onloadedmetadata=()=>video.videoWidth===160&&video.videoHeight===284?resolve():reject(Error('Wrong video dimensions'));video.onerror=()=>reject(Error('Saved video could not be decoded'));video.src=url;});
  URL.revokeObjectURL(url);return id;
 });
 assert.match(videoId,/^[a-f0-9]{64}$/);
 const seeded=await page.evaluate(async videoId=>{
  const s=window.DTRMS.state,M=window.DTRMSModel,c=s.campaigns[0];
  c.drafts=[
   {id:'instagram-fixture',kind:'Instagram post',text:'Explore our spring plants.',approved:true,packageDate:M.offsetDate(M.today(),3),batchId:'test-batch',batchLabel:'Spring planting'},
   {id:'facebook-fixture',kind:'Facebook post',text:'Visit our garden centre.',imageId:s.defaultLogoId,approved:true,packageDate:M.offsetDate(M.today(),3),batchId:'test-batch',batchLabel:'Spring planting'},
   {id:'story-fixture',kind:'Instagram / Facebook Story',text:'Discover our spring plants.',approved:true,packageDate:M.offsetDate(M.today(),3),batchId:'story-batch',batchLabel:'Spring Story'},
   {id:'video-fixture',kind:'TikTok video',text:'See our garden centre.',videoCaption:'See our garden centre.',videoId,videoApproved:true,approved:true,packageDate:M.offsetDate(M.today(),3),batchId:'video-batch',batchLabel:'Spring video'}
  ];
  s.businessPublishingSettings=M.rememberBusinessPublishing(s,'buffer',{instagram:'Schedule through Buffer',facebook:'Schedule through Buffer',story:'Schedule through Buffer',tiktok:'Schedule through Buffer'});
  const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_save',nonce:window.DTRMS.nonce,state:JSON.stringify(s)})});return r.status;
 },videoId);
 assert.equal(seeded,200);
 await page.reload();
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).click();
 await page.locator('.ms-phone-library [data-action="studio-filter:ready"]').click();
 await page.locator('[data-phone-thumb="instagram-fixture"]').click();
 await dialog.locator('[data-action^="preferred-publish:"]').click();
 await dialog.getByRole('heading',{name:'Review and schedule your post'}).waitFor();
 await dialog.getByRole('radio',{name:'Publish now',exact:true}).check();
 await dialog.getByRole('checkbox',{name:/approve this exact caption/}).check();
 await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).click();
 await dialog.getByRole('heading',{name:'Sent to Buffer',exact:true}).waitFor();
 await dialog.getByRole('button',{name:'Continue to Facebook post',exact:true}).waitFor();
 assert.equal(app.bufferPosts.size,1);
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) AS count FROM buffer_receipts').get().count,1);
 await page.reload();
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).click();
 await page.locator('.ms-phone-library [data-action="studio-filter:ready"]').click();
 assert.equal(await page.locator('[data-phone-thumb="instagram-fixture"]').count(),0);
 assert.equal(await page.locator('[data-phone-thumb="facebook-fixture"]').count(),1);
 await page.locator('[data-phone-thumb="story-fixture"]').click();
 await dialog.locator('[data-action^="preferred-publish:"]').click();
 await dialog.getByRole('heading',{name:'Review and schedule your post'}).waitFor();
 await dialog.getByLabel('Social account',{exact:true}).selectOption('fixture-fb');
 await dialog.getByRole('radio',{name:'Publish now',exact:true}).check();
 await dialog.getByRole('checkbox',{name:/approve publishing this artwork/}).check();
 await dialog.getByRole('checkbox',{name:/approve this exact caption/}).check();
 await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).click();
 await dialog.getByRole('heading',{name:'Sent to Buffer',exact:true}).waitFor();
 assert.equal(app.bufferPosts.size,2);
 assert.equal([...app.bufferPosts.values()].at(-1).text,'');
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) AS count FROM buffer_receipts').get().count,2);
 await page.reload();
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).click();
 await page.locator('.ms-phone-library [data-action="studio-filter:ready"]').click();
 await page.locator('[data-phone-thumb="video-fixture"]').click();
 await dialog.locator('[data-action^="preferred-publish:"]').click();
 await dialog.getByRole('heading',{name:'Review and schedule your post'}).waitFor();
 await dialog.getByRole('radio',{name:'Publish now',exact:true}).check();
 await dialog.getByRole('checkbox',{name:/approve this exact caption/}).check();
 await dialog.getByRole('button',{name:'Send to Buffer',exact:true}).click();
 await dialog.getByRole('heading',{name:'Sent to Buffer',exact:true}).waitFor();
 assert.equal(app.bufferPosts.size,3);
 assert.equal([...app.bufferPosts.values()].at(-1).channelId,'fixture-tt');
 await page.goto(app.origin+'/mail');
 await page.locator('[data-action="reuse"]').click();
 await page.locator('.row').filter({hasText:'Facebook post'}).getByRole('button',{name:'Reuse this post'}).click();
 assert.ok(await page.locator('textarea[name="body"]').inputValue());
 assert.equal(await page.getByRole('checkbox',{name:/Include the saved social post image/}).isChecked(),true);
 await page.locator('input[name="subject"]').fill('Spring newsletter fixture');
 await page.getByRole('button',{name:'Save & preview'}).click();
 await page.getByRole('heading',{name:'Your saved email'}).waitFor();
 await page.locator('#preview-image img').waitFor();
 await page.getByText('Unsubscribe',{exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) count FROM mail_drafts').get().count,1);
 await page.locator('[data-action="home"]').click();
 await page.locator('[data-action="subscribers"]').click();
 await page.getByRole('button',{name:'Record an existing consent'}).click();
 await page.getByLabel('Email address',{exact:true}).fill('fixture-subscriber@example.test');
 await page.getByLabel('Where and when did they give consent?',{exact:true}).fill('Synthetic consent record for tests only');
 await page.getByRole('checkbox',{name:/evidence of consent/}).check();
 await page.getByRole('button',{name:'Record consent'}).click();
 await page.getByText('fixture-subscriber@example.test',{exact:true}).first().waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Unsubscribe',exact:true}).click();
 await page.getByText('unsubscribed',{exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT status FROM mail_subscribers').get().status,'unsubscribed');
 app.env.STUDIO_ENABLE_EMAIL_DELIVERY='yes';
 await page.goto(app.origin+'/mail');
 await page.locator('[data-action="delivery"]').click();
 await page.getByLabel('Verified sender email',{exact:true}).fill('mail@fixture.example.test');
 await page.getByLabel('Resend API key',{exact:true}).fill('re_fixture_key_123456');
 await page.getByRole('checkbox',{name:/verified this sending domain/}).check();
 await page.getByRole('button',{name:'Save connection'}).click();
 await page.getByText(/Saved sender: mail@fixture.example.test/).waitFor();
 await page.locator('[data-action="home"]').click();
 await page.locator('[data-action="drafts"]').click();
 await page.getByRole('button',{name:'Open email'}).click();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Send private test'}).click();
 await page.getByRole('button',{name:'Mark received'}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Mark received'}).click();
 await page.getByText(/You confirmed it arrived/).waitFor();
 assert.equal(app.mailCalls.length,1);
 assert.equal(app.mailCalls[0].payload.to[0],'studio-owner@example.test');
 Object.assign(app.env,{STUDIO_ENABLE_NEWSLETTERS:'yes',STUDIO_REQUIRE_EMAIL_WEBHOOK:'yes',STUDIO_MAIL_PUBLIC_ORIGIN:'https://studio.example.test',STUDIO_TURNSTILE_SITE_KEY:'fixture-public-key',STUDIO_TURNSTILE_SECRET:'fixture-secret'});
 await page.locator('[data-action="home"]').click();
 await page.locator('[data-action="delivery"]').click();
 const secret='whsec_'+Buffer.alloc(32,7).toString('base64');
 await page.getByLabel('Resend webhook signing secret',{exact:true}).fill(secret);
 await page.getByRole('checkbox',{name:/secret belongs/}).check();
 await page.getByRole('button',{name:'Save webhook secret'}).click();
 await page.getByText(/Signing secret saved/).waitFor();
 const hookURL=await page.getByLabel('Webhook URL in Resend',{exact:true}).inputValue();
 const time=String(Math.floor(Date.now()/1000)),eventId='msg_browser_test',body=JSON.stringify({type:'email.delivered',created_at:new Date().toISOString(),data:{email_id:'fixture-email-1',to:['studio-owner@example.test']}});
 const key=await crypto.subtle.importKey('raw',Buffer.alloc(32,7),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const sig=Buffer.from(await crypto.subtle.sign('HMAC',key,Buffer.from(eventId+'.'+time+'.'+body))).toString('base64');
 const hook=await app.worker.fetch(new Request(hookURL,{method:'POST',headers:{'svix-id':eventId,'svix-timestamp':time,'svix-signature':'v1,'+sig},body}),app.env);
 assert.equal(hook.status,200);
 await page.locator('[data-action="home"]').click();
 await page.locator('[data-action="drafts"]').click();
 await page.getByRole('button',{name:'Open email'}).click();

 await page.evaluate(async()=>{
  const cfg=window.CLOUD_MAIL,post=async(action,fields={})=>{const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action,scope:cfg.scope,nonce:cfg.nonce,...fields})});if(!r.ok)throw Error(await r.text());};
  await post('mail_signup_toggle',{mode:'on',confirm:'yes'});
  await post('mail_confirm_contact',{email:'queue-fixture@example.test',source:'Synthetic opt-in for browser test',consent:'yes'});
 });
 await page.getByRole('button',{name:'Review audience & schedule'}).click();
 await page.getByText('1 active subscriber',{exact:true}).waitFor();
 await page.getByLabel('Business contact address for the email footer',{exact:true}).fill('Fixture business, Test Street');
 await page.getByRole('checkbox',{name:/approve this exact saved newsletter/}).check();
 await page.getByRole('button',{name:'Approve & queue newsletter'}).click();
 await page.getByRole('heading',{name:/Scheduled emails/}).waitFor();
 assert.equal(app.mailCalls.length,1);
 await app.worker.scheduled({cron:'*/5 * * * *'},app.env);
 await page.getByRole('button',{name:'Refresh',exact:true}).click();
 await page.getByText(/1 accepted · 0 pending/).waitFor();
 assert.equal(app.mailCalls.length,2);
 assert.equal(app.mailCalls[1].payload.to[0],'queue-fixture@example.test');
 assert.equal(app.mailCalls[1].payload.headers['List-Unsubscribe-Post'],'List-Unsubscribe=One-Click');
 await page.locator('[data-action="home"]').click();
 await page.locator('[data-action="delivery"]').click();
 await page.getByRole('button',{name:'Copy signup link'}).waitFor();
 assert.equal(await page.getByRole('link',{name:'Download WordPress signup companion'}).getAttribute('href'),'/assets/dtr-studio-signup.zip');
 const publicSignup=await page.getByLabel('Share this signup link',{exact:true}).inputValue();
 const preferences=await page.getByLabel('Share preference recovery link',{exact:true}).inputValue();
 const preferencePage=await app.worker.fetch(new Request(preferences),app.env);
 assert.equal(preferencePage.status,200);assert.match(await preferencePage.text(),/Send private preference link/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const publicForm=await app.worker.fetch(new Request(publicSignup),app.env);
 assert.equal(publicForm.status,200);
 assert.match(await publicForm.text(),/Plants/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);



 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);





 // Optional AI uses a simulated binding, with an explicit mobile opt-in.
 const aiCalls=[];app.env.STUDIO_ENABLE_WORKERS_AI='yes';
 app.env.AI={async run(model,input){aiCalls.push({model,input});return {response:'Discover spring planting at our garden centre.'};}};
 await page.goto(app.origin);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.getByRole('button',{name:'AI configuration',exact:true}).click();
 await page.getByRole('heading',{name:'Optional AI writing'}).waitFor();
 assert.equal(aiCalls.length,0);
 await page.getByRole('button',{name:'Enable optional AI writing'}).click();
 await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Turn off AI writing'}).waitFor();
 const suggestion=await page.evaluate(async()=>{const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_ai',nonce:window.DTRMS.nonce,context:JSON.stringify({action:'instagram_post',provider:'cloudflare',name:'Spring planting fixture',businessType:'Garden centre'})})});return (await r.json()).data;});
 assert.equal(suggestion.text,'Discover spring planting at our garden centre.');
 assert.equal(aiCalls.length,1);
 await page.getByRole('button',{name:'Turn off AI writing'}).click();
 await page.getByRole('button',{name:'Enable optional AI writing'}).waitFor();
 assert.equal(aiCalls.length,1);
 Object.assign(app.env,{STUDIO_ENABLE_GEMINI:'yes',STUDIO_GEMINI_FREE_CONFIRMED:'yes',STUDIO_GEMINI_KEY:'fixture-gemini-key',STUDIO_ENABLE_GROQ:'yes',STUDIO_GROQ_FREE_CONFIRMED:'yes',STUDIO_GROQ_KEY:'fixture-groq-key'});
 await page.reload();await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.getByRole('button',{name:'AI configuration',exact:true}).click();
 await page.getByRole('button',{name:'Enable Gemini AI',exact:true}).click();
 await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Turn off Gemini AI',exact:true}).waitFor();
 await page.getByRole('button',{name:'Enable Groq AI',exact:true}).click();
 await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Enable AI fallback',exact:true}).click();
 await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Turn off AI fallback',exact:true}).waitFor();
 app.sqlite.prepare('UPDATE ai_attempts SET at=0').run();app.behavior.aiRate='gemini';
 const fallback=await page.evaluate(async()=>{const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_ai',nonce:window.DTRMS.nonce,context:JSON.stringify({action:'instagram_post',provider:'gemini',name:'Fixture garden centre'})})});return (await r.json()).data;});
 assert.equal(fallback.provider,'groq');assert.deepEqual(fallback.attempts,['gemini','groq']);app.behavior.aiRate='';
 await page.getByRole('button',{name:'Turn off AI fallback',exact:true}).click();
 await page.getByRole('button',{name:'Enable AI fallback',exact:true}).waitFor();
 await page.getByRole('button',{name:'Turn off Gemini AI',exact:true}).click();
 await page.getByRole('button',{name:'Enable Gemini AI',exact:true}).waitFor();
 await page.getByRole('button',{name:'Turn off Groq AI',exact:true}).click();
 await page.getByRole('button',{name:'Enable Groq AI',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

 // A fresh dated campaign exercises the mobile weekly review with a saved
 // business-scoped snapshot and the actual draft-saving UI, not a provider.
 const mutationsBefore=app.bufferCalls.filter(c=>c.query.includes('mutation')).length;
 await page.evaluate(async()=>{const s=window.DTRMS.state,M=window.DTRMSModel,source=s.campaigns[0];const c=M.newCampaign({...source,name:'Weekly garden workshop',date:M.offsetDate(M.today(),2)});s.campaigns.push(c);const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_save',nonce:window.DTRMS.nonce,state:JSON.stringify(s)})});if(!r.ok)throw Error('Weekly fixture save failed');});
 await page.reload();
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.locator('[data-action="nav:weekly"]').click();
 await page.getByRole('button',{name:'Review my week',exact:true}).click();
 await page.getByRole('button',{name:'Start weekly preparation'}).click();
 await page.getByRole('heading',{name:'Weekly garden workshop',exact:true}).waitFor();
 await page.getByRole('button',{name:'Save selected drafts',exact:true}).click();
 await page.getByRole('heading',{name:'Weekly drafts saved'}).waitFor();
 const weeklySaved=JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces').get().body).campaigns.find(c=>c.name==='Weekly garden workshop');
 assert.equal(weeklySaved.drafts.length,2);
 assert.ok(weeklySaved.drafts.every(d=>!d.approved&&d.batchLabel==='Dex weekly drafts'));
 assert.equal(app.bufferCalls.filter(c=>c.query.includes('mutation')).length,mutationsBefore);
 assert.equal(aiCalls.length,1);

 // Follow the real Dex handoff, review the selected feed and save a separate
 // newsletter without triggering delivery or modifying the source drafts.
 const mailBefore=app.mailCalls.length,draftsBefore=app.sqlite.prepare('SELECT COUNT(*) n FROM mail_drafts').get().n;
 await page.locator('details.ms-dex-mail summary').click();
 const handoff=await page.getByRole('link',{name:'Draft email for Weekly garden workshop',exact:true}).getAttribute('href');
 assert.ok(handoff.includes('/mail?promotion='));
 await page.goto(handoff);
 await page.getByRole('heading',{name:'Prepare a newsletter',exact:true}).waitFor();
 await page.getByText('Social draft not yet approved',{exact:false}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM mail_drafts').get().n,draftsBefore);
 await page.getByRole('button',{name:'Prepare my email'}).click();
 assert.equal(await page.getByLabel('Subject',{exact:true}).inputValue(),'Weekly garden workshop');
 assert.ok((await page.locator('textarea[name=body]').inputValue()).includes('Weekly garden workshop'));
 await page.getByRole('button',{name:'Save & preview'}).click();
 await page.getByRole('heading',{name:'Your saved email'}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM mail_drafts').get().n,draftsBefore+1);
 assert.equal(app.mailCalls.length,mailBefore);
 await page.getByRole('button',{name:'Email home',exact:true}).click();
 await page.locator('[data-action="dex-weekly"]').click();
 await page.getByRole('heading',{name:'Dex · Weekly newsletter'}).waitFor();
 await page.getByText('Weekly garden workshop',{exact:true}).waitFor();
 assert.equal(app.mailCalls.length,mailBefore);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

 // Imported catalogue is served by the bounded Worker fixture, not CORS or
 // a real website. Verify page two and returning from a selected item.
 app.env.STUDIO_PUBLIC_WEBSITE_HOSTS='gardencentre.example.test';
 await page.goto(app.origin);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Ask Dex'}).click();
 await page.locator('#ms-modal [data-action="website-import:products"]').click();
 await page.getByRole('heading',{name:'Promote a shop product'}).waitFor();
 await page.getByLabel('Website link',{exact:true}).fill('https://gardencentre.example.test/shop/');
 await page.getByRole('button',{name:'Find website content'}).click();
 await page.getByRole('button',{name:/^Fixture product page 1/}).waitFor();
 await page.getByRole('button',{name:'More products'}).click();
 await page.getByRole('button',{name:/^Fixture product page 2/}).waitFor();
 assert.ok(app.websiteCalls.some(x=>x.url.includes('page=2')));
 await page.waitForFunction(()=>!!document.querySelector('.ms-import-zoom img')?.naturalWidth);
 const previewsBefore=app.websiteCalls.filter(c=>c.url.includes('/uploads/fixture-2.png')).length;
 assert.equal(previewsBefore,1);
 await page.getByRole('button',{name:'View larger image: Fixture product page 2',exact:true}).click();
 await page.getByRole('heading',{name:'Product image',exact:true}).waitFor();
 await page.waitForFunction(()=>!!document.querySelector('.ms-import-large-preview img')?.naturalWidth);
 assert.equal(app.websiteCalls.filter(c=>c.url.includes('/uploads/fixture-2.png')).length,previewsBefore);
 await page.getByRole('button',{name:'Back to results',exact:true}).click();
 await page.getByRole('button',{name:/^Fixture product page 2/}).waitFor();

 await page.getByRole('button',{name:/^Fixture product page 2/}).click();
 await page.getByRole('heading',{name:'Prepare my campaign'}).waitFor();
 await page.getByRole('button',{name:'Close guide'}).click();
 await page.getByRole('button',{name:/^Fixture product page 2/}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('button',{name:/^Fixture product page 2/}).click();
 await page.getByRole('heading',{name:'Prepare my campaign'}).waitFor();
 await page.locator('#ms-marketing-campaign [name=date]').fill(await page.evaluate(()=>DTRMSModel.offsetDate(DTRMSModel.today(),3)));
 await page.locator('#ms-marketing-campaign [name=sourceArtwork]').selectOption('website');
 await page.getByRole('checkbox',{name:/I have permission to use this artwork/}).check();
 await page.getByRole('button',{name:'Create campaign & draft posts'}).click();
 await page.getByRole('heading',{name:'Your campaign is ready'}).waitFor();
 const imported=JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces').get().body).campaigns.find(c=>c.name==='Fixture product page 2');
 assert.ok(imported.drafts.length>0&&imported.drafts.every(d=>d.imageId&&!d.approved));
 assert.equal(app.websiteCalls.filter(c=>c.url.includes('/uploads/fixture-2.png')).length,previewsBefore);


 // Actual Dex starter ideas surface public sellable products and block a
 // stock change before creating a new campaign.
 await page.getByRole('button',{name:'Close guide'}).click();
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Ask Dex'}).click();
 await page.getByRole('button',{name:'Get campaign ideas',exact:true}).click();
 await page.getByRole('button',{name:'Find real website promotions'}).click();
 await page.getByRole('button',{name:/^Fixture product page 1/}).waitFor();
 assert.equal(await page.getByRole('button',{name:/^Variable product/}).count(),0);
 assert.equal(await page.getByRole('button',{name:/^Protected product/}).count(),0);
 await page.getByRole('button',{name:/^Fixture product page 1/}).click();
 await page.getByRole('heading',{name:'Prepare my campaign'}).waitFor();
 await page.locator('#ms-marketing-campaign [name=date]').fill(await page.evaluate(()=>DTRMSModel.offsetDate(DTRMSModel.today(),3)));
 const campaignCount=JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces').get().body).campaigns.length;
 app.behavior.shopOutOfStock=true;
 await page.getByRole('button',{name:'Create campaign & draft posts'}).click();
 await page.getByText(/no longer reports this exact visible product/).waitFor();
 assert.equal(JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces').get().body).campaigns.length,campaignCount);
 app.behavior.shopOutOfStock=false;
 await page.getByRole('button',{name:'Create campaign & draft posts'}).click();
 await page.getByRole('heading',{name:'Your campaign is ready'}).waitFor();
 const stockCampaign=JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces').get().body).campaigns.find(c=>c.name==='Fixture product page 1');
 assert.equal(stockCampaign.publicCatalogue.id,1);assert.equal(stockCampaign.nativeProductId,undefined);
 assert.ok(stockCampaign.drafts.every(d=>!d.approved));
 assert.equal(app.bufferCalls.filter(c=>c.query.includes('mutation')).length,mutationsBefore);

 // Private read-only WooCommerce setup and catalogue/report pages on mobile.
 app.env.STUDIO_ENABLE_PRIVATE_WOO='yes';app.env.STUDIO_ENABLE_AUTO_WOO_REPORTS='yes';
 await page.goto(app.origin);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.getByRole('link',{name:'WooCommerce shop intelligence'}).click();
 await page.getByRole('heading',{name:'Shop intelligence'}).waitFor();
 await page.getByRole('button',{name:/^Connect WooCommerce/}).click();
 await page.getByLabel('Consumer key',{exact:true}).fill('ck_'+'a'.repeat(40));
 await page.getByLabel('Consumer secret',{exact:true}).fill('cs_'+'b'.repeat(40));
 await page.getByRole('checkbox',{name:/I created a Read-only key/}).check();
 await page.getByRole('button',{name:'Connect read-only shop'}).click();
 await page.getByText('WooCommerce connection verified',{exact:true}).waitFor();
 await page.getByRole('button',{name:/^Browse catalogue/}).click();
 await page.getByText('Visible private catalogue item',{exact:true}).waitFor();
 await page.locator('select[name=visibility]').selectOption('hidden');
 await page.getByRole('button',{name:'Find products'}).click();
 await page.getByText('Hidden variable item',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Check variations'}).click();
 await page.getByRole('heading',{name:'Hidden variable item',exact:true}).waitFor();
 await page.getByText('Size: Small',{exact:true}).waitFor();
 await page.getByText(/Out of stock · Not purchasable/).waitFor();
 await page.getByRole('button',{name:'Back to products'}).click();
 await page.getByRole('button',{name:'Shop home',exact:true}).click();
 await page.getByRole('button',{name:/^Weekly sales totals/}).click();
 await page.getByRole('heading',{name:'Shop-wide sales',exact:true}).waitFor();
 await page.getByRole('heading',{name:'102.00',exact:true}).waitFor();
 await page.getByRole('button',{name:'Shop home',exact:true}).click();
 await page.getByRole('button',{name:/^Campaign orders/}).click();
 await page.getByRole('heading',{name:'Campaign order tracking',exact:true}).waitFor();
 await page.locator('select[name=campaign]').selectOption(stockCampaign.id);
 await page.getByRole('button',{name:'Check campaign orders'}).click();
 await page.getByText('Matched paid orders',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Check website visits',exact:true}).click();
 await page.getByText('13 recorded tagged page requests',{exact:true}).waitFor();
 assert.match(await page.getByLabel('facebook link',{exact:true}).inputValue(),/utm_campaign=dtrms-[a-f0-9]{32}/);

 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.ok(app.wooCalls.every(c=>c.authorized&&c.method==='GET'&&!/\/orders|\/customers|consumer_key|consumer_secret/.test(c.url)));

 // Direct editor tracking uses the same verified campaign tag, not a report
 // API call or a publication. Seed a temporary editable draft and undo.
 await page.goto(app.origin);
 await page.getByRole('navigation',{name:'Mobile navigation'}).waitFor();
 const trackingDraft=await page.evaluate(async campaignId=>{
  const s=window.DTRMS.state,c=s.campaigns.find(c=>c.id===campaignId);
  c.drafts.push({id:'tracking-editor-fixture',kind:'Facebook post',text:'Explore our garden plants.',approved:false,post:{postLink:c.link,postPhase:'Launch day / available now'}});
  const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_save',nonce:window.DTRMS.nonce,state:JSON.stringify(s)})});return r.status;
 },stockCampaign.id);assert.equal(trackingDraft,200);
 await page.reload();await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Content',exact:true}).click();
 await page.locator('#ms-studio-campaign').selectOption(stockCampaign.id);
 await page.locator('[data-phone-thumb="tracking-editor-fixture"]').click();
 await page.getByRole('button',{name:'Review this draft',exact:true}).click();
 const trackEditor=page.locator('#ms-draft-form'),trackDetails=trackEditor.locator('[data-facebook-tags]'),trackLink=trackEditor.locator('[name=postLink]'),trackCaption=trackEditor.locator('[name=text]');
 await trackDetails.locator('summary').click();
 const originalTrackingLink=await trackLink.inputValue(),originalTrackingCaption=await trackCaption.inputValue(),beforeTrackingReads=app.wooCalls.length,beforeTrackingPosts=app.bufferPosts.size;
 await trackDetails.getByRole('button',{name:'Track website response from this post',exact:true}).click();
 await trackDetails.getByText('Campaign tracking added to your draft. Review before saving; no post has been sent.',{exact:true}).waitFor();
 assert.match(await trackLink.inputValue(),/utm_campaign=dtrms-[a-f0-9]{32}/);
 assert.ok((await trackCaption.inputValue()).includes(await trackLink.inputValue()));
 assert.equal(app.wooCalls.length,beforeTrackingReads);assert.equal(app.bufferPosts.size,beforeTrackingPosts);
 await trackDetails.getByRole('button',{name:'Undo tags',exact:true}).click();
 assert.equal(await trackLink.inputValue(),originalTrackingLink);assert.equal(await trackCaption.inputValue(),originalTrackingCaption);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const acceptReload=d=>d.accept();page.on('dialog',acceptReload);try{await page.reload();}finally{page.off('dialog',acceptReload);}
 await page.getByRole('navigation',{name:'Mobile navigation'}).waitFor();
 const removedTrackingDraft=await page.evaluate(async campaignId=>{
  const s=window.DTRMS.state,c=s.campaigns.find(c=>c.id===campaignId);
  c.drafts=c.drafts.filter(d=>d.id!=='tracking-editor-fixture');
  const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_save',nonce:window.DTRMS.nonce,state:JSON.stringify(s)})});return r.status;
 },stockCampaign.id);assert.equal(removedTrackingDraft,200);



 // Use the existing verified fictional sender and connected shop. Tag only
 // after the preview/test, and show the aggregate report on a narrow screen.
 await page.goto(app.origin+'/mail');
 await page.getByRole('button',{name:/Write an email/}).click();
 await page.getByRole('button',{name:'Write my own'}).click();
 await page.getByLabel('Subject',{exact:true}).fill('Tracked garden newsletter');
 await page.getByLabel('Your message',{exact:true}).fill('See our garden products.\nhttps://gardencentre.example.test/shop/');
 await page.getByRole('button',{name:'Save & preview'}).click();
 await page.getByRole('heading',{name:'Your saved email'}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Send private test'}).click();
 await page.getByRole('button',{name:'Mark received'}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Mark received'}).click();
 await page.getByText(/You confirmed it arrived/).waitFor();
 await page.getByRole('button',{name:'Review audience & schedule'}).click();
 await page.getByText('1 active subscriber',{exact:true}).waitFor();
 await page.getByText('Measure shop orders (optional)',{exact:true}).click();
 await page.getByRole('checkbox',{name:/Add campaign tracking/}).check();
 await page.getByLabel('Business contact address for the email footer',{exact:true}).fill('Fixture garden address');
 await page.getByRole('checkbox',{name:/approve this exact saved newsletter/}).check();
 await page.getByRole('button',{name:'Approve & queue newsletter'}).click();
 await page.getByRole('heading',{name:/Scheduled emails/}).waitFor();
 await app.worker.scheduled({cron:'*/5 * * * *'},app.env);
 await page.getByRole('button',{name:'Refresh',exact:true}).click();
 await page.locator('.row').filter({hasText:'Tracked garden newsletter'}).getByRole('button',{name:'Shop orders',exact:true}).click();
 await page.getByText('1 matching paid orders',{exact:true}).waitFor();
 await page.getByRole('button',{name:'30 days',exact:true}).click();
 await page.getByText('1 matching paid orders',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Check website visits',exact:true}).click();
 await page.getByText('13 recorded tagged page requests',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.match(app.mailCalls.at(-1).payload.text,/utm_medium=email/);
 // Pair this fictional shop before continuing. No contact data or provider call.
 app.env.STUDIO_ENABLE_CHECKOUT_SIGNUP='yes';
 const callsBeforePair=app.mailCalls.length;
 await page.goto(app.origin+'/mail');
 await page.getByRole('button',{name:/^Website signup/}).click();
 await page.getByRole('heading',{name:'Connect your website',exact:true}).waitFor();
 await page.getByRole('button',{name:'Copy signup link',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('button',{name:'Email home',exact:true}).click();
 await page.getByRole('button',{name:/Checkout signup/}).click();
 await page.getByRole('button',{name:'Generate pairing code',exact:true}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Generate pairing code',exact:true}).click();
 await page.locator('#checkout-code').waitFor();
 const paired=JSON.parse(await page.locator('#checkout-code').inputValue());
 assert.equal(paired.site,'https://gardencentre.example.test/');assert.match(paired.key,/^[a-f0-9]{64}$/);
 assert.equal(app.mailCalls.length,callsBeforePair);
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Disable checkout signup',exact:true}).click();
 await page.getByRole('button',{name:'Generate pairing code',exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT enabled FROM mail_checkout_settings').get().enabled,0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.goto(app.origin+'/shop');

 // Opt in explicitly, trigger the Worker cron once and use the saved report
 // without making a fresh private shop request when the review opens.
 await page.getByRole('button',{name:'Enable automatic reports',exact:true}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Enable automatic reports',exact:true}).click();
 await page.getByRole('button',{name:'Turn off automatic reports',exact:true}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Enable campaign reports',exact:true}).click();
 await page.getByRole('button',{name:'Pause campaign reports',exact:true}).waitFor();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Enable website reports',exact:true}).click();
 await page.getByRole('button',{name:'Pause website reports',exact:true}).waitFor();
 app.sqlite.prepare("DELETE FROM provider_daily_usage WHERE provider='private-woo'").run(); // fixture simulates the next collection day
 await app.worker.scheduled({cron:'47 * * * *'},app.env);
 assert.equal(app.sqlite.prepare('SELECT last_result FROM woo_report_preferences').get().last_result,'complete');
 assert.ok(JSON.parse(app.sqlite.prepare('SELECT report_json FROM woo_report_preferences').get().report_json).campaignOrders.some(r=>r.report?.paidOrders===3));
 const shopReadsBeforeReview=app.wooCalls.length;
 // The same saved shop connection feeds Dex’s weekly review. Top sellers
 // remain private unless the current public product is independently verified.
 await page.getByRole('link',{name:'Back to Studio',exact:true}).click();
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.locator('[data-action="nav:weekly"]').click();
 await page.getByRole('button',{name:'Monthly plan',exact:true}).click();
 await page.getByRole('heading',{name:'Dex · Month ahead',exact:true}).waitFor();
 await page.getByRole('button',{name:'Enable monthly preparation',exact:true}).click();
 await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Pause monthly preparation',exact:true}).waitFor();
 assert.ok(app.sqlite.prepare('SELECT enabled,items FROM dex_monthly').get().enabled);
 assert.ok(JSON.parse(app.sqlite.prepare('SELECT items FROM dex_monthly').get().items).length);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
 await page.locator('[data-action="weekly-results-hub"]').click();
 await page.getByRole('heading',{name:'WooCommerce shop performance',exact:true}).waitFor();
 await page.getByText(/Saved shop report · checked/).waitFor();
 await page.getByRole('heading',{name:'Website response',exact:true}).waitFor();
 await page.getByText(/13 requests; previous 4/).first().waitFor();
 assert.equal(app.wooCalls.length,shopReadsBeforeReview);
 const featured=page.locator('.ms-weekly-source .ms-campaign-row').filter({hasText:'Fixture product page 6'});
 await featured.getByRole('button',{name:'Plan a promotion'}).waitFor();
 assert.equal(await page.locator('.ms-weekly-source .ms-campaign-row').filter({hasText:'Hidden variable item'}).getByRole('button',{name:'Plan a promotion'}).count(),0);
 assert.equal(await page.locator('.ms-weekly-source .ms-campaign-row').filter({hasText:'Fixture product page 1'}).getByRole('button',{name:'Plan a promotion'}).count(),0);
 await featured.getByRole('button',{name:'Plan a promotion'}).click();
 await page.getByRole('heading',{name:'Prepare my campaign'}).waitFor();
 assert.equal(await page.locator('#ms-marketing-campaign [name=name]').inputValue(),'Fixture product page 6');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Optional image generation requires its own opt-in. Use a valid browser-created
 // fixture image and the actual mobile design editor, never a live AI account.
 app.env.STUDIO_ENABLE_WORKERS_AI_ARTWORK='yes';app.env.STUDIO_ENABLE_FLUX2_ARTWORK='yes';
 Object.assign(app.env,{STUDIO_ENABLE_TAVILY:'yes',STUDIO_TAVILY_FREE_CONFIRMED:'yes',STUDIO_TAVILY_KEY:'fixture-tavily-key',STUDIO_ENABLE_PEXELS:'yes',STUDIO_PEXELS_FREE_CONFIRMED:'yes',STUDIO_PEXELS_KEY:'fixture-pexels-key'});
 await page.route('https://images.pexels.com/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2UAAAAASUVORK5CYII=','base64')}));

 const imageFixture=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=128;c.height=128;const x=c.getContext('2d');x.fillStyle='#283c52';x.fillRect(0,0,128,128);x.fillStyle='#97bb63';x.fillRect(35,35,58,58);return c.toDataURL('image/jpeg').split(',')[1];});
 const imageCalls=[];app.env.AI={async run(model,input){imageCalls.push({model,input});return {image:imageFixture};}};
 await page.goto(app.origin);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.getByRole('button',{name:'AI configuration',exact:true}).click();
 await page.getByRole('heading',{name:'Optional AI artwork'}).waitFor();
 await page.getByRole('button',{name:'Enable optional AI artwork'}).click();
 await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Turn off AI artwork'}).waitFor();
 await page.getByRole('button',{name:'Enable Tavily public research',exact:true}).click();await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Turn off Tavily public research',exact:true}).waitFor();
 await page.getByRole('button',{name:'Enable Pexels stock photos and videos',exact:true}).click();await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Turn off Pexels stock photos and videos',exact:true}).waitFor();

 assert.equal(imageCalls.length,0);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Campaigns'}).click();
 const campaignId=await page.evaluate(()=>window.DTRMS.state.campaigns.find(c=>c.name==='Spring planting fixture').id);
 await page.locator('[data-action="open:'+campaignId+'"]').first().click();
 await page.locator('details[data-tool-group="Planning, research and outreach"] summary').click();
 await page.locator('[data-action="step:artwork"]').click();
 await page.getByRole('button',{name:'Create a promotional graphic'}).click();
 await page.locator('#ms-art-form [name=brief]').fill('Garden foliage, painterly green and gold shapes');
 await page.getByText('Find a free stock photo',{exact:true}).click();
 await page.getByLabel('Photo theme',{exact:true}).fill('garden plants');
 await page.getByRole('button',{name:'Find stock photos',exact:true}).click();
 await page.getByText('Photo by Fixture photographer on Pexels',{exact:true}).waitFor();
 app.sqlite.prepare('UPDATE discovery_attempts SET at=0').run();
 await page.getByRole('button',{name:'Use photo as background',exact:true}).click();await page.locator('[data-confirm-yes]').click();
 await page.getByText(/Stock background selected/).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM stock_photo_sources').get().n,1);

 // Exercise the browser-to-Worker stock media response without writing a
 // draft or relying on an external codec in the fictional transport fixture.
 app.sqlite.prepare('UPDATE discovery_attempts SET at=0').run();
 const stockVideo=await page.evaluate(async()=>{const session=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_session'})});const {data}=await session.json();const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_stock_search',query:'Garden plants',nonce:data.nonce})});return (await r.json()).data.results;});
 assert.equal(stockVideo[0].creator,'Fixture filmmaker');assert.equal(stockVideo[0].download,undefined);
 app.sqlite.prepare('UPDATE discovery_attempts SET at=0').run();
 const r2BeforeStock=app.r2.size;
 const videoTransport=await page.evaluate(async()=>{const session=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_session'})});const {data}=await session.json();const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_stock_video_import',id:'456',confirm:'yes',maxBytes:'1000000',nonce:data.nonce})});const bytes=new Uint8Array(await r.arrayBuffer());return {status:r.status,type:r.headers.get('content-type'),magic:String.fromCharCode(...bytes.slice(4,8))};});
 assert.deepEqual(videoTransport,{status:200,type:'video/mp4',magic:'ftyp'});assert.equal(app.r2.size,r2BeforeStock);
 const storedBeforeArtwork=app.r2.size;
 await page.locator('#ms-art-form select[data-image-engine]').selectOption('klein');
 await page.getByRole('button',{name:'Generate AI background'}).click();
 await page.getByRole('heading',{name:'Your AI artwork is ready'}).waitFor();
 await page.locator('[data-ai-done]').click();
 assert.equal(imageCalls.length,1);assert.equal(imageCalls[0].model,'@cf/black-forest-labs/flux-2-klein-4b');
 assert.equal(app.r2.size,storedBeforeArtwork);
 await page.getByText('Generated with Cloudflare · FLUX.2 Klein 4B',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Save design settings'}).click();
 await page.getByText('Design and artwork saved to your campaign.',{exact:true}).waitFor();
 const artworkSaved=JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces').get().body).campaigns.find(c=>c.id===campaignId).artworks.at(-1);
 assert.match(artworkSaved.backgroundId,/^[a-f0-9]{64}$/);
 assert.ok(app.r2.size>storedBeforeArtwork);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // The real mobile settings journey creates two mask-safe private icon sizes.
 await page.goto(app.origin);
 const manifestBefore=await page.evaluate(async()=>await(await fetch('/manifest.webmanifest')).json());
 assert.equal(manifestBefore.display,'standalone');assert.match(manifestBefore.name,/Fixture Garden Centre/);
 assert.deepEqual(manifestBefore.icons.map(i=>i.sizes),['192x192','512x512']);
 assert.ok(manifestBefore.icons.every(i=>i.src.startsWith('/app-icon/'))); // wizard starter logo
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.locator('[data-action="nav:settings"]').click();
 await page.getByRole('heading',{name:'Home-screen icon & launch colour'}).waitFor();
 await page.locator('#ms-cloud-install select[name=mode]').selectOption('upload');
 await page.locator('#ms-cloud-install [name=artwork]').setInputFiles({name:'fixture-icon.jpg',mimeType:'image/jpeg',buffer:Buffer.from(imageFixture,'base64')});
 await page.locator('#ms-cloud-install [name=colour]').fill('#c3d6ab');
 await page.getByRole('button',{name:'Save home-screen branding'}).click();
 await page.getByText(/Home-screen branding saved/).waitFor();
 const installed=await page.evaluate(async()=>await(await fetch('/manifest.webmanifest')).json());
 assert.equal(installed.background_color,'#c3d6ab');assert.notEqual(installed.icons[1].src,manifestBefore.icons[1].src);
 const iconSizes=await page.evaluate(async icons=>Promise.all(icons.map(async i=>{const image=new Image();image.src=i.src;await image.decode();return [image.naturalWidth,image.naturalHeight];})),installed.icons);
 assert.deepEqual(iconSizes,[[192,192],[512,512]]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.getByRole('button',{name:'Install on my phone'}).click();
 await page.getByText(/Cloudflare Access login are still required/).waitFor();
 await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration('/'))?.active);
 // Root network-only worker is registered; no private response is cached.
 assert.equal(await page.evaluate(async()=> (await caches.keys()).length),0);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);
 await page.goto(app.origin);
 await page.getByRole('heading',{name:'You’re offline'}).waitFor();
 assert.equal(await page.evaluate(()=>typeof window.DTRMS),'undefined');
 await context.setOffline(false);
 await page.getByRole('link',{name:'Try again'}).click();
 await page.getByRole('navigation',{name:'Mobile navigation'}).waitFor();
 // Download the portable binary package using the real settings UI.
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.locator('[data-action="nav:settings"]').click();
 await page.locator('.ms-support-tools summary').click();
 await page.getByRole('button',{name:'Portable backup with media'}).click();
 await page.getByRole('button',{name:'Download portable backup'}).waitFor();
 const downloadWait=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download portable backup'}).click();
 const download=await downloadWait;assert.match(download.suggestedFilename(),/\.dtrstudio$/);
 const portableBytes=await (await import('node:fs/promises')).readFile(await download.path());
 assert.equal(portableBytes.subarray(0,8).toString(),'DTRFILE1');
 const second=await browser.newContext({extraHTTPHeaders:{'cf-access-jwt-assertion':await token('another-owner')}});
 const other=await second.newPage();await other.goto(app.origin);await other.getByRole('heading',{name:'Choose your business'}).waitFor();assert.equal(await other.evaluate(()=>window.DTRMS.state.campaigns.length),0);
 // A clean owner imports a WordPress JSON workspace through the first-run wizard.
 const legacyBytes=Buffer.from(imageFixture,'base64'),legacyId=createHash('sha256').update(legacyBytes).digest('hex');
 const legacy={brand:'Migrated Hair Studio',businessProfile:{id:'hair'},defaultLogoId:legacyId,revision:9,campaigns:[{id:'old-campaign',name:'Salon appointment week',date:'2027-03-01',businessType:'Hair & beauty',businessBrand:'Migrated Hair Studio',drafts:[{id:'old-post',kind:'Facebook post',text:'Book your next appointment.',approved:true,packageDate:'2027-03-01',imageId:legacyId}]}]};
 await other.getByRole('button',{name:'Import a Studio backup'}).click();
 await other.locator('#ms-migration-file').setInputFiles({name:'studio-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
 await other.getByRole('button',{name:'Review backup'}).click();
 await other.getByRole('heading',{name:'Review your import'}).waitFor();
 await other.getByText('1 campaigns · 1 editable social drafts',{exact:true}).waitFor();
 await other.locator('#ms-migration-images').setInputFiles({name:'original.jpg',mimeType:'image/jpeg',buffer:legacyBytes});
 await other.getByRole('button',{name:'Match selected artwork'}).click();
 await other.getByText('1 of 1 images matched.',{exact:true}).waitFor();
 await other.locator('#ms-migration-confirm').check();
 await other.getByRole('button',{name:'Import into new workspace'}).click();
 await other.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
 assert.equal(await other.evaluate(()=>window.DTRMS.state.brand),'Migrated Hair Studio');
 const migratedDraft=await other.evaluate(()=>window.DTRMS.state.campaigns[0].drafts[0]);assert.equal(migratedDraft.approved,false);assert.equal(migratedDraft.packageDate,undefined);assert.equal(migratedDraft.imageId,legacyId);
 assert.equal(app.sqlite.prepare("SELECT COUNT(*) AS count FROM workspaces").get().count,2);
 // Restore the downloaded package into a separate clean owner with original media.
 const third=await browser.newContext({viewport:{width:390,height:844},extraHTTPHeaders:{'cf-access-jwt-assertion':await token('portable-owner')}});
 const target=await third.newPage();await target.goto(app.origin);
 await target.getByRole('button',{name:'Import a Studio backup'}).click();
 await target.locator('#ms-migration-file').setInputFiles({name:'studio.dtrstudio',mimeType:'application/octet-stream',buffer:portableBytes});
 await target.getByRole('button',{name:'Review backup'}).click();
 await target.getByRole('heading',{name:'Review your import'}).waitFor();
 await target.getByRole('button',{name:'Restore included media'}).click();
 await target.getByText(/original media files restored/).waitFor();
 await target.locator('#ms-migration-confirm').check();
 await target.getByRole('button',{name:'Import into new workspace'}).click();
 await target.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
 const restored=await target.evaluate(()=>window.DTRMS.state);assert.equal(restored.brand,'Fixture Garden Centre');
 assert.ok(restored.defaultLogoId);assert.ok(restored.splashArtworkId);
 assert.ok(restored.campaigns.some(c=>c.drafts.some(d=>d.videoId&&d.videoApproved===false)));
 assert.ok(restored.campaigns.every(c=>c.drafts.every(d=>!d.approved&&!d.packageDate)));
 assert.equal(app.sqlite.prepare("SELECT COUNT(*) AS count FROM workspaces").get().count,3);
 // Import the exact WordPress CSV format into the restored fictional business.
 await target.goto(app.origin+'/mail');
 await target.locator('[data-action="subscribers"]').click();
 await target.getByRole('button',{name:'Import or reconcile WordPress list'}).click();
 await target.getByRole('heading',{name:'Import subscribers for Fixture Garden Centre'}).waitFor();
 const wording='I agree to receive marketing emails from Fixture Garden Centre about my selected topics. I can unsubscribe at any time.';
 const importCSV=[['Email','First name','Status','Topics','Source','Requested UTC','Confirmed UTC','Withdrawn UTC','Consent wording'],['garden-active@example.test','Fixture','active','Plants','signup','2026-12-01 10:00:00','2026-12-01 10:05:00','',wording],['garden-optout@example.test','','unsubscribed','Plants','signup','2026-12-01 10:00:00','2026-12-01 10:05:00','2026-12-02 11:00:00',wording]].map(r=>r.map(v=>'"'+v+'"').join(',')).join('\r\n');
 await target.locator('#migration-preview input[type=file]').setInputFiles({name:'dtr-newsletter.csv',mimeType:'text/csv',buffer:Buffer.from(importCSV)});
 await target.getByLabel('Confirm the original business name').fill('Fixture Garden Centre');
 await target.locator('#migration-preview [name=same]').check();
 await target.getByRole('button',{name:'Review subscriber import'}).click();
 await target.getByText('1 confirmed new subscribers',{exact:true}).waitFor();
 await target.getByText('1 opt-out or blocked records',{exact:true}).waitFor();
 await target.locator('#migration-apply [name=confirm]').check();
 await target.getByRole('button',{name:'Import reviewed subscribers'}).click();
 await target.getByText('Sending held',{exact:true}).waitFor();
 await target.getByRole('button',{name:'Review sending handover'}).click();
 await target.getByLabel('Confirm business name').fill('Fixture Garden Centre');
 await target.locator('#migration-release [name=confirm]').check();
 await target.getByRole('button',{name:'Confirm reconciled list'}).click();
 await target.getByText(/Reconciliation current until/).waitFor();
 await target.getByRole('button',{name:'Reconcile latest opt-outs',exact:true}).click();
 const optout=JSON.stringify({format:'dtr-wordpress-optouts-v1',brand:'Fixture Garden Centre',profile:'custom',source:'https://gardencentre.example.test/',exportedAt:Math.floor(Date.now()/1000),records:[{email:'garden-active@example.test',status:'unsubscribed',withdrawn:0}]});
 await target.locator('#optout-preview input[type=file]').setInputFiles({name:'optouts.json',mimeType:'application/json',buffer:Buffer.from(optout)});
 await target.getByRole('button',{name:'Review opt-out snapshot',exact:true}).click();
 await target.getByRole('heading',{name:'Review latest opt-outs'}).waitFor();
 await target.locator('#optout-apply [name=confirm]').check();
 await target.getByRole('button',{name:'Import opt-outs',exact:true}).click();
 await target.getByText('Sending held',{exact:true}).waitFor();
 assert.equal(app.sqlite.prepare("SELECT status FROM mail_subscribers WHERE email='garden-active@example.test'").get().status,'unsubscribed');
 app.env.STUDIO_ENABLE_LEGACY_OPTOUT_BRIDGE='yes';
 await target.reload();
 await target.locator('[data-action="subscribers"]').click();
 await target.getByRole('button',{name:'Import or reconcile WordPress list'}).click();
 await target.getByRole('button',{name:'Generate opt-out pairing',exact:true}).waitFor();
 target.once('dialog',d=>d.accept());
 await target.getByRole('button',{name:'Generate opt-out pairing',exact:true}).click();
 await target.getByText('Pairing generated. Copy it now.',{exact:true}).waitFor();
 const bridgeCode=target.locator('#bridge-pair');await bridgeCode.waitFor();
 const legacyPair=JSON.parse(await bridgeCode.inputValue());assert.equal(legacyPair.site,'https://gardencentre.example.test/');assert.match(legacyPair.key,/^[a-f0-9]{64}$/);
 app.behavior.optoutKey=legacyPair.key;app.behavior.optoutSnapshot={...JSON.parse(optout),exportedAt:Math.floor(Date.now()/1000),records:[{email:'legacy-late-browser@example.test',status:'blocked',withdrawn:0}]};
 const sendsBeforeBridge=app.mailCalls.length;target.once('dialog',d=>d.accept());
 await target.getByRole('button',{name:'Fetch and reconcile latest opt-outs',exact:true}).click();
 await target.getByText('1 opt-out records reconciled. Confirm the handover before sending.',{exact:true}).waitFor();
 assert.doesNotMatch(await target.locator('body').innerText(),new RegExp(legacyPair.key));
 assert.equal(app.sqlite.prepare("SELECT status FROM mail_subscribers WHERE email='legacy-late-browser@example.test'").get().status,'unsubscribed');
 assert.equal(app.mailCalls.length,sendsBeforeBridge);
 await target.getByRole('button',{name:'Review sending handover'}).click();
 await target.getByLabel('Confirm business name').fill('Fixture Garden Centre');
 await target.locator('#migration-release [name=confirm]').check();
 await target.getByRole('button',{name:'Confirm reconciled list'}).click();
 await target.getByRole('button',{name:'Enable automatic opt-out sync',exact:true}).waitFor();
 target.once('dialog',d=>d.accept());await target.getByRole('button',{name:'Enable automatic opt-out sync',exact:true}).click();
 await target.getByRole('button',{name:'Pause automatic opt-out sync',exact:true}).waitFor();
 app.behavior.optoutSnapshot={...JSON.parse(optout),exportedAt:Math.floor(Date.now()/1000),records:[{email:'legacy-auto-browser@example.test',status:'blocked',withdrawn:0}]};
 await app.worker.scheduled({cron:'*/5 * * * *'},app.env);
 assert.equal(app.sqlite.prepare("SELECT status FROM mail_subscribers WHERE email='legacy-auto-browser@example.test'").get().status,'unsubscribed');
 target.once('dialog',d=>d.accept());await target.getByRole('button',{name:'Pause automatic opt-out sync',exact:true}).click();
 await target.getByText('Automatic sync paused. Sending is held.',{exact:true}).waitFor();
 target.once('dialog',d=>d.accept());await target.getByRole('button',{name:'Fetch and reconcile latest opt-outs',exact:true}).click();
 await target.getByText('1 opt-out records reconciled. Confirm the handover before sending.',{exact:true}).waitFor();
 target.once('dialog',d=>d.accept());await target.getByRole('button',{name:'Remove opt-out pairing',exact:true}).click();
 await target.getByText('Pairing removed.',{exact:true}).waitFor();
 await target.getByRole('button',{name:'Review sending handover'}).click();
 await target.getByLabel('Confirm business name').fill('Fixture Garden Centre');
 await target.locator('#migration-release [name=confirm]').check();
 await target.getByRole('button',{name:'Confirm reconciled list'}).click();
 await target.getByText(/Reconciliation current until/).waitFor();

 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Prepare two upcoming fictional promotions through the real workspace
 // API in the isolated restored account. Selecting a month is read-only.
 await target.goto(app.origin);
 await target.waitForFunction(()=>!!window.DTRMS?.nonce);
 const month=await target.evaluate(async()=>{
  const cfg=window.DTRMS,st=structuredClone(cfg.state),d=new Date();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
  const when=d.toISOString().slice(0,10);
  for(const [id,name] of [['monthly-a','Spring plants'],['monthly-b','Garden design workshop']])st.campaigns.push({id,name,date:when,businessType:st.businessProfile.label,businessBrand:st.brand,link:'https://gardencentre.example.test/'+id,drafts:[{id:id+'-post',kind:'Facebook post',text:'Explore '+name,batchId:id+'-batch',batchLabel:'Dex monthly promotion',packageDate:when,approved:false}]});
  const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_save',nonce:cfg.nonce,state:JSON.stringify(st)})});
  if(!r.ok)throw Error('Fixture save failed '+r.status);return new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(d);
 });
 const beforeMonthly=app.sqlite.prepare('SELECT COUNT(*) n FROM mail_drafts').get().n,mailBeforeMonthly=app.mailCalls.length;
 await target.goto(app.origin+'/mail');
 await target.getByRole('button',{name:/Dex newsletters/}).click();
 await target.getByRole('button',{name:'Monthly roundup',exact:true}).click();
 await target.getByRole('heading',{name:'Dex · Monthly newsletter'}).waitFor();
 await target.getByText('Spring plants',{exact:true}).waitFor();
 await target.getByText('Garden design workshop',{exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM mail_drafts').get().n,beforeMonthly);
 await target.getByRole('button',{name:'Prepare my email'}).click();
 assert.equal(await target.getByLabel('Subject',{exact:true}).inputValue(),'Fixture Garden Centre | '+month);
 assert.match(await target.locator('textarea[name=body]').inputValue(),/https:\/\/gardencentre.example.test\/monthly-a/);
 await target.getByRole('button',{name:'Save & preview'}).click();
 await target.getByRole('heading',{name:'Your saved email'}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM mail_drafts').get().n,beforeMonthly+1);
 assert.equal(app.mailCalls.length,mailBeforeMonthly);
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Reopen the monthly roundup as a separate personalised email.
 await target.getByRole('button',{name:'Email home',exact:true}).click();
 await target.getByRole('button',{name:/Dex newsletters/}).click();
 await target.getByRole('button',{name:'Monthly roundup',exact:true}).click();
 await target.getByRole('checkbox',{name:'Personalise newsletter sections by subscriber interests'}).check();
 await target.getByRole('button',{name:'Prepare my email'}).click();
 const section1=target.getByLabel('Interest for section 1'),section2=target.getByLabel('Interest for section 2');
 const values=await section1.locator('option').allTextContents();
 await section1.selectOption({label:values[1]});await section2.selectOption({label:values[2]});
 await target.getByRole('button',{name:'Save & preview'}).click();
 await target.getByLabel('Preview by subscriber interest').waitFor();
 await target.getByLabel('Preview by subscriber interest').selectOption({label:values[1]});
 assert.equal(await target.locator('#section-preview-body section').count(),1);
 assert.match(await target.locator('#section-preview-body').innerText(),/Spring plants/);
 assert.doesNotMatch(await target.locator('#section-preview-body').innerText(),/Garden design workshop/);
 // A product newsletter selects real product rows, uploads new artwork,
 // and places the image below the body without sending anything.
 await target.getByRole('button',{name:'Email home',exact:true}).click();
 await target.getByRole('button',{name:/Product newsletter/}).click();
 await target.getByRole('heading',{name:'Show customers what’s in your shop'}).waitFor();
 await target.locator('#product-picks [name=pick]').first().check();
 await target.getByRole('button',{name:'Prepare product newsletter',exact:true}).click();
 await target.getByText('Upload your own artwork',{exact:true}).click();
 await target.locator('[name=artworkFile]').setInputFiles({name:'newsletter.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2UAAAAASUVORK5CYII=','base64')});
 await target.locator('[name=artworkRights]').check();
 await target.getByRole('button',{name:'Upload and include image',exact:true}).click();
 await target.getByText('Artwork uploaded and selected. Save the email to include it.',{exact:true}).waitFor();
 await target.getByLabel('Image placement',{exact:true}).selectOption('below');
 await target.getByLabel('Image description for accessibility',{exact:true}).fill('Newsletter artwork');
 await target.getByRole('button',{name:'Save & preview'}).click();
 await target.getByRole('heading',{name:'Your saved email'}).waitFor();
 await target.locator('#preview-image img').waitFor();
 assert.equal(await target.locator('.product-email-card').count(),1);
 assert.equal(await target.locator('.preview>article').evaluate(el=>el.nextElementSibling.id),'preview-image');
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

 assert.equal(app.mailCalls.length,mailBeforeMonthly);
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Inspect and explicitly remove a synthetic aged unreferenced image on mobile.
 await target.goto(app.origin);await target.waitForFunction(()=>!!window.DTRMS?.nonce);
 // The restored workspace still has its setup wizard pending. Pause it using the actual UI.
 await target.getByRole('button',{name:'Finish later',exact:true}).click();
 await target.getByRole('dialog').waitFor({state:'hidden'});
 await target.waitForFunction(()=>window.DTRMS.state.launchSetup?.paused===true);
 const unused=await target.evaluate(async()=>{const cfg=window.DTRMS,base='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2UAAAAASUVORK5CYII=',image='data:image/png;base64,'+btoa(atob(base)+'cleanup-fixture');const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_media_store',nonce:cfg.nonce,image})});return (await r.json()).data.id;});
 app.sqlite.prepare('UPDATE private_media SET last_touched_at=1 WHERE id=?').run(unused);
 await target.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await target.locator('[data-action="nav:settings"]').click();
 await target.getByText('Storage and cleanup',{exact:true}).click();
 await target.getByRole('button',{name:'Clear unused artwork',exact:true}).click();
 await target.getByRole('heading',{name:'Review private artwork storage',exact:true}).waitFor();
 const unusedCheckbox=target.locator('input[name=cleanup-image][value="'+unused+'"]');
 await unusedCheckbox.check();
 await target.getByRole('button',{name:'Remove selected artwork',exact:true}).click();
 await target.locator('[data-confirm-yes]').click();
 await target.getByRole('heading',{name:'Artwork cleanup complete',exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM private_media WHERE id=?').get(unused).n,0);
 assert.equal(app.sqlite.prepare("SELECT state FROM media_cleanup_claims WHERE image_id=?").get(unused).state,'deleted');
 await target.goto(app.origin+'/mail');
 await target.getByRole('button',{name:/Saved drafts/}).click();
 await target.getByRole('button',{name:'Import newsletter draft',exact:true}).click();
 const draftFile=JSON.stringify({format:'dtr-wordpress-newsletter-v1',brand:'Fixture Garden Centre',profile:'custom',subject:'Imported fixture email',body:'A private imported newsletter.',link:'',topic:'business_offers',personalised:false,sections:[],image:null});
 await target.locator('#transfer-preview [name=archive]').setInputFiles({name:'newsletter.json',mimeType:'application/json',buffer:Buffer.from(draftFile)});
 await target.getByRole('button',{name:'Review draft file',exact:true}).click();
 await target.getByRole('heading',{name:'Review imported email',exact:true}).waitFor();
 await target.locator('#transfer-apply [name=confirm]').check();
 await target.getByRole('button',{name:'Import review-only draft',exact:true}).click();
 await target.getByRole('heading',{name:'Write your email',exact:true}).waitFor();
 await target.locator('select[name=interest]').selectOption({index:1});
 await target.getByRole('button',{name:'Save & preview',exact:true}).click();
 await target.getByRole('heading',{name:'Your saved email',exact:true}).waitFor();
 assert.equal(app.mailCalls.length,mailBeforeMonthly);

 await target.getByRole('button',{name:'Email home',exact:true}).click();
 await target.getByRole('button',{name:/Scheduled emails/}).click();
 await target.getByRole('button',{name:'WordPress history',exact:true}).click();
 await target.getByRole('button',{name:'Import WordPress history',exact:true}).click();
 const historical=JSON.stringify({format:'dtr-wordpress-newsletter-history-v1',brand:'Fixture Garden Centre',profile:'custom',campaigns:[{id:'a2345678-1234-1234-1234-123456789012',start:1700000000,state:'complete',subject:'Previous garden newsletter',total:5,accepted:4,failed:1,skipped:0,uncertain:0}]});
 await target.locator('#history-preview input[type=file]').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(historical)});
 await target.getByRole('button',{name:'Review history file'}).click();
 await target.locator('#history-apply [name=confirm]').check();
 await target.getByRole('button',{name:'Import historical results'}).click();
 await target.getByRole('heading',{name:'WordPress campaign history'}).waitFor();
 await target.getByText('Previous garden newsletter',{exact:true}).waitFor();
 assert.equal(app.mailCalls.length,mailBeforeMonthly);
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

 await target.goto(app.origin);
 await target.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await target.locator('[data-action="nav:settings"]').click();
 await target.getByRole('link',{name:'Account & data',exact:true}).click();
 await target.getByRole('heading',{name:'Account & data',exact:true}).waitFor();
 await target.getByRole('heading',{name:'Temporary data cleanup',exact:true}).waitFor();
 await target.getByText('Off · your administrator can enable the daily cleanup.',{exact:true}).waitFor();
 await target.getByText('portable-owner@example.test',{exact:true}).waitFor();
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.doesNotMatch(await target.locator('body').innerText(),/garden-active@example.test/);
 await target.getByRole('checkbox',{name:/I will keep this file private/}).check();
 const registerWait=target.waitForEvent('download');
 await target.getByRole('button',{name:'Download consent register',exact:true}).click();
 const register=await registerWait;assert.equal(register.suggestedFilename(),'studio-consent-register.json');
 const registerData=JSON.parse(await (await import('node:fs/promises')).readFile(await register.path(),'utf8'));
 assert.equal(registerData.brand,'Fixture Garden Centre');
 assert.ok(registerData.suppressions.some(row=>row.email==='garden-active@example.test'));
 assert.equal(app.mailCalls.length,mailBeforeMonthly);

 await target.getByRole('checkbox',{name:/I understand this pauses new activity/}).check();
 await target.getByRole('button',{name:'Pause account activity',exact:true}).click();
 await target.getByText('Account paused',{exact:true}).waitFor();
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const activityRow=app.sqlite.prepare('SELECT paused,version FROM studio_account_activity').get();assert.equal(activityRow.paused,1);
 await target.getByLabel('Type your signed-in email',{exact:true}).fill('portable-owner@example.test');
 await target.getByRole('checkbox',{name:/I want to request administrator-led retirement/}).check();
 await target.getByRole('button',{name:'Request account retirement',exact:true}).click();
 await target.getByText('Retirement requested',{exact:true}).waitFor();
 assert.equal(await target.getByRole('button',{name:'Unlock account activity',exact:true}).count(),0);
 await target.getByLabel('Type your signed-in email',{exact:true}).fill('portable-owner@example.test');
 await target.getByRole('checkbox',{name:/Cancel this retirement request/}).check();
 await target.getByRole('button',{name:'Cancel retirement request',exact:true}).click();
 await target.getByText('Account paused',{exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM studio_retirement_requests').get().n,0);

 await target.getByRole('checkbox',{name:/I understand that I must review and restart/}).check();
 await target.getByRole('button',{name:'Unlock account activity',exact:true}).click();
 await target.getByText('Account unlocked',{exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT paused FROM studio_account_activity').get().paused,0);
 assert.equal(app.mailCalls.length,mailBeforeMonthly);

 const recoveryPosts=[];target.on('request',req=>{if(req.method()==='POST')recoveryPosts.push(req.url());});
 await target.getByLabel('Portable backup file').setInputFiles({name:'verified.dtrstudio',mimeType:'application/octet-stream',buffer:portableBytes});
 await target.getByRole('button',{name:'Check backup file',exact:true}).click();
 await target.getByText('Metadata checksum verified',{exact:true}).waitFor();
 assert.match(await target.locator('#recovery-result').innerText(),/Backup (integrity checked|checked)/);
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const corrupted=Buffer.from(portableBytes);corrupted[corrupted.length-1]^=1;
 await target.getByLabel('Portable backup file').setInputFiles({name:'damaged.dtrstudio',mimeType:'application/octet-stream',buffer:corrupted});
 await target.getByRole('button',{name:'Check backup file',exact:true}).click();
 await target.getByText(/Backup could not be verified/).waitFor();
 assert.deepEqual(recoveryPosts,[]);

 // Test the authenticated pilot-only page in the actual browser via a
 // fixture hostname routed to the Worker handler; never contact a real host.
 const pilot=await harness(),pilotHost='studio-pilot.example.test';
 const pilotTemplate=JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../wrangler.pilot.json',import.meta.url),'utf8'));
 delete pilot.env.STUDIO_CREDENTIAL_KEY;delete pilot.env.AI;
 const pilotEnv={...pilot.env,...pilotTemplate.vars,ACCESS_TEAM_DOMAIN:pilot.env.ACCESS_TEAM_DOMAIN,ACCESS_AUD:pilot.env.ACCESS_AUD,STUDIO_PILOT_HOST:pilotHost};
 const pilotContext=await browser.newContext({viewport:{width:320,height:720},extraHTTPHeaders:{'cf-access-jwt-assertion':await token('browser-pilot')}});
 try{
  await pilotContext.route('https://'+pilotHost+'/**',async route=>{
   const req=route.request();assert.equal(req.method(),'GET');
   const res=await pilot.worker.fetch(new Request(req.url(),{headers:await req.allHeaders()}),pilotEnv);
   await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())});
  });
  const pilotPage=await pilotContext.newPage();
  await pilotPage.goto('https://'+pilotHost+'/pilot-check');
  await pilotPage.getByRole('heading',{name:'Read-only checks passed'}).waitFor();
  assert.equal(await pilotPage.getByRole('checkbox').count(),8);
  await pilotPage.getByRole('checkbox').first().check();
  assert.equal(await pilotPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(pilot.sqlite.prepare('SELECT COUNT(*) n FROM studio_users').get().n,0);
  assert.equal(pilot.r2.size,0);
 }finally{await pilotContext.close();pilot.sqlite.close();}

 // Forward Email provider selection is explicit and never sends on save.
 app.env.STUDIO_ENABLE_FORWARD_EMAIL='yes';
 await target.goto(app.origin+'/mail');
 await target.getByRole('button',{name:/Email delivery/}).click();
 await target.locator('#delivery select[name=provider]').selectOption('forwardemail');
 await target.getByLabel('Verified sender email',{exact:true}).fill('studio@fixture.example.test');
 await target.getByLabel('Forward Email generated alias password',{exact:true}).fill('fixture-forward-password');
 await target.getByLabel('Studio daily attempt limit (max 150)',{exact:true}).fill('150');
 await target.getByRole('checkbox',{name:/I have verified this sending domain/}).check();
 await target.getByRole('button',{name:'Save connection',exact:true}).click();
 await target.getByText(/Saved sender: studio@fixture.example.test · Forward Email/).waitFor();
 await target.getByText('Forward Email public signup is held until the administrator enables campaigns and signed bounce reporting is verified.',{exact:true}).waitFor();
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(app.mailCalls.length,mailBeforeMonthly);
 await target.getByRole('button',{name:'Email home',exact:true}).click();
 await target.getByRole('button',{name:/Welcome email/}).click();
 await target.getByRole('heading',{name:'Welcome your customers'}).waitFor();
 await target.getByLabel('Business contact address',{exact:true}).fill('Fixture address');
 await target.getByRole('checkbox',{name:/I have reviewed this message/}).check();
 await target.getByRole('button',{name:'Save welcome settings'}).click();
 await target.getByText('Welcome settings saved.',{exact:true}).waitFor();
 assert.equal(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(app.mailCalls.length,mailBeforeMonthly);
 // Discover an existing identity during the initial setup of a fresh owner.
 const brandContext=await browser.newContext({viewport:{width:320,height:720},extraHTTPHeaders:{'cf-access-jwt-assertion':await token('brand-browser-owner')}});
 try{
  const bp=await brandContext.newPage();bp.on('pageerror',e=>errors.push(e.message));await bp.goto(app.origin);
  const wizard=bp.getByRole('dialog');await wizard.getByRole('heading',{name:'Choose your business'}).waitFor();
  await wizard.locator('[data-action="launch-business:coffee"]').click();
  await wizard.getByLabel('Brand name',{exact:true}).fill('Unchanged until selected');
  await wizard.getByLabel('Main website or shop link').fill('https://gardencentre.example.test/');
  await wizard.getByRole('button',{name:'Find my website branding',exact:true}).click();
  await wizard.getByText('Fixture website name',{exact:true}).waitFor();
  assert.equal(await wizard.getByLabel('Brand name',{exact:true}).inputValue(),'Unchanged until selected');
  await wizard.getByRole('button',{name:'Use website name and homepage',exact:true}).click();
  assert.equal(await wizard.getByLabel('Brand name',{exact:true}).inputValue(),'Fixture website name');
  await wizard.getByRole('button',{name:'Continue to appearance',exact:true}).click();
  await wizard.getByRole('heading',{name:'Choose your Studio appearance'}).waitFor();
  assert.equal(await wizard.locator('select[name=logoMode]').inputValue(),'website');
  await wizard.getByRole('button',{name:'Save & continue',exact:true}).click();
  await wizard.getByRole('heading',{name:'How do you want to promote?'}).waitFor();
  const brandOwner=await bp.evaluate(async()=>{const r=await fetch('/api/studio',{method:'POST',body:new URLSearchParams({action:'dtrms_session'})});return (await r.json()).data.user;});
  const saved=JSON.parse(app.sqlite.prepare('SELECT body FROM workspaces WHERE user_id=?').get(brandOwner).body);
  assert.equal(saved.brand,'Fixture website name');assert.ok(saved.defaultLogoId);assert.equal(saved.sourceWebsite,'https://gardencentre.example.test/');
  app.env.STUDIO_ENABLE_SITE_REPORTS='yes';
  await bp.goto(app.origin+'/website-stats');
  await bp.getByRole('button',{name:'Generate reporting key',exact:true}).waitFor();
  bp.once('dialog',d=>d.accept());
  await bp.getByRole('button',{name:'Generate reporting key',exact:true}).click();
  const siteKey=bp.getByLabel('Private website reporting key',{exact:true});await siteKey.waitFor();
  app.behavior.siteReportKey=await siteKey.inputValue();assert.match(app.behavior.siteReportKey,/^[a-f0-9]{64}$/);
  bp.once('dialog',d=>d.accept());await bp.getByRole('button',{name:'Check website connection',exact:true}).click();
  await bp.getByRole('heading',{name:'Website verified',exact:true}).waitFor();
  bp.once('dialog',d=>d.accept());await bp.getByRole('button',{name:'Enable automatic website reports',exact:true}).click();
  await bp.getByRole('button',{name:'Pause automatic website reports',exact:true}).waitFor();
  bp.once('dialog',d=>d.accept());await bp.getByRole('button',{name:'Pause automatic website reports',exact:true}).click();
  await bp.getByRole('button',{name:'Enable automatic website reports',exact:true}).waitFor();

  assert.doesNotMatch(await bp.locator('body').innerText(),new RegExp(app.behavior.siteReportKey));
  assert.equal(await bp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  assert.equal(await bp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await bp.goto(app.origin+'/account');
  await bp.getByRole('link',{name:'Recover a consent register',exact:true}).click();
  await bp.getByRole('heading',{name:'Recover consent for Fixture website name',exact:true}).waitFor();
  const freshRegister={format:'dtr-cloud-consent-register-v1',brand:'Fixture website name',profile:'coffee',sourceInstallation:'https://old-studio.example.test',sourceList:'a'.repeat(64),exportedAt:new Date().toISOString(),subscribers:[{email:'fictional-reader@example.test',name:'Reader',status:'active',interest:'',topics:[],consentSource:'Fixture recorded consent',consentAt:new Date(Date.now()-10000).toISOString(),withdrawnAt:''}],suppressions:[],pending:[]};
  await bp.locator('input[name=archive]').setInputFiles({name:'fixture-consent.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(freshRegister))});
  await bp.getByLabel('Confirm original business name',{exact:true}).fill('Fixture website name');
  await bp.getByRole('checkbox',{name:/original consent register for this exact business/}).check();
  await bp.getByRole('button',{name:'Review consent register',exact:true}).click();
  await bp.getByText('1 eligible new consent records',{exact:true}).waitFor();
  const beforeRestoreCalls=app.mailCalls.length;
  await bp.getByRole('checkbox',{name:/verified the original same-business evidence/}).check();
  await bp.getByRole('button',{name:'Recover reviewed records',exact:true}).click();
  await bp.getByText(/Original installation:.*Sending held/).waitFor();
  assert.equal(app.mailCalls.length,beforeRestoreCalls);
  assert.equal(await bp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

 }finally{await brandContext.close();}
 // Guided personal writing key: save privately, verify metadata rather
 // than generate, then remove it. Uses the existing original owner fixture.
 app.env.STUDIO_ALLOW_OWNER_AI_KEYS='yes';app.env.STUDIO_ENABLE_PEXELS='yes';
 const aiBeforePersonal=app.aiCalls.length;
 await page.goto(app.origin);
 await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'}).click();
 await page.getByRole('button',{name:'AI configuration',exact:true}).click();
 await page.getByRole('button',{name:'Configure personal Groq key',exact:true}).click();
 await page.getByLabel('Dedicated API key',{exact:true}).fill('gsk_fixture_personal_key');
 await page.locator('select[name=model]').selectOption('openai/gpt-oss-120b');
 await page.getByRole('checkbox',{name:/I checked this is a dedicated free-tier account/}).check();
 await page.getByRole('button',{name:'Save personal key',exact:true}).click();
 await page.getByRole('button',{name:'Check key and model',exact:true}).waitFor();
 assert.equal(app.aiCalls.length,aiBeforePersonal);
 await page.getByRole('button',{name:'Check key and model',exact:true}).click();
 await page.getByText('Personal connection verified. Your key is hidden.',{exact:true}).waitFor();
 assert.equal(app.aiCalls.length,aiBeforePersonal+1);assert.equal(app.aiCalls.at(-1).metadata,true);
 assert.doesNotMatch(await page.locator('body').innerText(),/gsk_fixture_personal_key/);
 await page.getByRole('button',{name:'Remove personal key',exact:true}).click();await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Save personal key',exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM ai_owner_connections').get().n,0);
 await page.getByRole('button',{name:'Back to AI configuration',exact:true}).click();
 app.env.STUDIO_ENABLE_PEXELS='yes';
 app.sqlite.prepare("DELETE FROM discovery_attempts WHERE provider='pexels'").run(); // isolated fixture allowance
 const discoveryBefore=app.discoveryCalls.length;
 await page.getByRole('button',{name:'Configure personal Pexels key',exact:true}).click();
 await page.getByLabel('Dedicated API key',{exact:true}).fill('fixture-personal-pexels-key');
 await page.getByRole('checkbox',{name:/I checked this is a dedicated free-tier account/}).check();
 await page.getByRole('button',{name:'Save personal key',exact:true}).click();
 await page.getByRole('button',{name:'Check personal key',exact:true}).waitFor();
 assert.equal(app.discoveryCalls.length,discoveryBefore);
 await page.getByRole('button',{name:'Check personal key',exact:true}).click();
 await page.getByText('Personal connection verified. Your key is hidden.',{exact:true}).waitFor();
 assert.equal(app.discoveryCalls.length,discoveryBefore+1);assert.match(app.discoveryCalls.at(-1).url,/curated/);
 assert.doesNotMatch(await page.locator('body').innerText(),/fixture-personal-pexels-key/);
 await page.getByRole('button',{name:'Remove personal key',exact:true}).click();await page.locator('[data-confirm-yes]').click();
 await page.getByRole('button',{name:'Save personal key',exact:true}).waitFor();
 assert.equal(app.sqlite.prepare('SELECT COUNT(*) n FROM ai_owner_connections').get().n,0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 // Actual bundled popup assets, running only in an isolated synthetic page.
 const popupContext=await browser.newContext({viewport:{width:390,height:844}});
 try{
  const {readFile}=await import('node:fs/promises'),base=new URL('../wordpress-companion/dtr-studio-signup/',import.meta.url),js=await readFile(new URL('newsletter-popup.js',base),'utf8'),css=await readFile(new URL('newsletter-popup.css',base),'utf8');
  const hp=await popupContext.newPage();
  const html='<html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/popup.css"><body><input aria-label="Example field"><dialog id="dtr-cloud-newsletter-popup" aria-labelledby="dtr-cloud-popup-title"><div class="dtr-cloud-popup-inner"><form method="dialog" class="dtr-cloud-popup-close"><button autofocus>Not now</button></form><h2 id="dtr-cloud-popup-title">Keep in touch</h2><p>Choose your news.</p><a class="dtr-cloud-popup-action" href="https://newsletter.example.test/subscribe/fixture">Join our newsletter</a></div></dialog><script src="/popup.js"></script></body></html>';
  await hp.route('https://popup.example.test/**',route=>route.fulfill({contentType:route.request().url().endsWith('.js')?'application/javascript':route.request().url().endsWith('.css')?'text/css':'text/html',body:route.request().url().endsWith('.js')?js:route.request().url().endsWith('.css')?css:html}));
  await hp.clock.install();
  await hp.goto('https://popup.example.test/');await hp.bringToFront();
  await hp.getByLabel('Example field').focus();await hp.clock.fastForward(13000);
  assert.equal(await hp.locator('dialog[open]').count(),0);
  await hp.goto('https://popup.example.test/?next=1');await hp.clock.fastForward(13000);
  await hp.getByRole('dialog',{name:'Keep in touch'}).waitFor();
  assert.equal(await hp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await hp.getByRole('button',{name:'Not now'}).click();assert.equal(await hp.locator('dialog[open]').count(),0);
  await hp.reload();await hp.clock.fastForward(13000);assert.equal(await hp.locator('dialog[open]').count(),0);
  assert.equal(await hp.evaluate(()=>document.cookie),'');
 }finally{await popupContext.close();}
 console.log('Cloudflare mobile setup, encrypted Buffer discovery, real API saves, R2 artwork, Dex drafts, simulated image and Story scheduling, receipt persistence, reload and owner isolation passed.');
}catch(error){console.error(error);throw error;}finally{await browser.close();await app.close();}
