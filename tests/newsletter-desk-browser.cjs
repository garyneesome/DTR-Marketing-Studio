const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
module.exports = async function newsletterDesk(browser) {
    // These calls run the real PHP form handlers, not the browser fixture's router.
    const submitSettings = fields => JSON.parse(execFileSync(process.env.DTRMS_PHP || 'php',
        ['tests/newsletter-desk.php','settings-post',JSON.stringify({_wpnonce:'fixture',...fields})],{encoding:'utf8'}));
    const signup=submitSettings({task:'signup_settings'}), placement=submitSettings({task:'placement_settings',checkout_auto:'yes'});
    const delivery=submitSettings({task:'delivery_150',delivery:'yes',provider300:'yes',hourly_limit:'10',daily_limit:'37'});
    for(const [response,step,event] of [[signup,'placement','signups'],[placement,'delivery','placements'],[delivery,'delivery','delivery']]){
        assert.equal(response.status,303,'Refresh must not replay a settings POST');
        const url=new URL(response.url);
        assert.equal(url.searchParams.get('mail_step'),step);
        assert.equal(url.searchParams.get('mail_saved'),event);
    }
    assert.equal(signup.options.dtrms_mail_enabled,false);
    assert.equal(placement.options.dtrms_mail_checkout_auto,true);
    assert.deepEqual(delivery.options.dtrms_mail_limits,{hour:150,day:37});
    const runWelcome=(mode,fields)=>execFileSync(process.env.DTRMS_PHP||'php',['tests/newsletter-desk.php',mode,...(fields?[JSON.stringify(fields)]:[])],{encoding:'utf8'});
    assert.match(runWelcome('welcome-no-access'),/Administrator access required/);
    const welcomeFields={_wpnonce:'fixture',task:'welcome_preview',welcome_subject:'Welcome to the crew',welcome_body:'Glad you’re here.\nSee what’s coming next.'};
    const welcomePreview=runWelcome('welcome-preview',welcomeFields);
    const reviewed=welcomePreview.match(/name="welcome_review" value="([^"]+)"/)?.[1];
    assert.ok(reviewed,'Preview should authorise only the exact reviewed copy');
    const welcomeSave={...welcomeFields,task:'welcome_save',welcome_review:reviewed};
    const welcomeResult=JSON.parse(runWelcome('welcome-save',welcomeSave));
    assert.equal(welcomeResult.status,303);
    assert.ok(welcomeResult.url.endsWith('welcome_saved=1'));
    assert.deepEqual(welcomeResult.options.dtrms_newsletter_welcome,{subject:'Welcome to the crew',body:welcomeFields.welcome_body});
    assert.deepEqual(welcomeResult.mail,[]);
    assert.deepEqual(welcomeResult.scheduled,[]);
    assert.match(runWelcome('welcome-stale',welcomeSave),/saved wording or this preview changed/);
    assert.match(runWelcome('welcome-save',{...welcomeSave,welcome_body:'Edited after preview'}),/saved wording or this preview changed/);
    const screens = Object.fromEntries(['home', 'setup', 'placement', 'delivery', 'delivery-with-draft', 'compose', 'theme', 'compose-weekly', 'business-compose', 'business-setup', 'business-mismatch', 'business-mismatch-home', 'business-mismatch-manage', 'business-mismatch-welcome', 'weekly', 'weekly-empty', 'promotion', 'shop-search', 'preview-waiting', 'preview-received', 'preview-rejected', 'preview-hostname', 'preview-missing-image', 'preview-uncertain'].map(key =>
        [key, execFileSync(process.env.DTRMS_PHP || 'php', ['tests/newsletter-desk.php', key], { encoding: 'utf8' })]));
    for(const fixture of ['business-mismatch-home','business-mismatch-manage','business-mismatch-welcome']){
        assert.match(screens[fixture],/mailing list belongs to a different workspace/);
        assert.match(screens[fixture],/dtrms_switch_business=1/);
        assert.ok(!screens[fixture].includes('Private earlier draft')&&!screens[fixture].includes('Private draft body'));
        assert.ok(!/name="task" value="(?:csv|block|pause|resume|welcome_save|signup_settings)"/.test(screens[fixture]));
    }
    for(const task of ['csv','block','remove','pause','resume','cancel','signup_settings','placement_settings','delivery_settings','tracking_settings','save','test']){
        const result=execFileSync(process.env.DTRMS_PHP || 'php',['tests/newsletter-desk.php','business-mismatch-post',JSON.stringify({_wpnonce:'fixture',task})],{encoding:'utf8'});
        assert.match(result,/Return to the mailing-list business/);
    }
    for (const width of [320, 1024]) {
        const page = await browser.newPage({ viewport: { width, height: 800 } });
        const errors = [];
        let staleDraft=false;
        let previewPosts=0, mockMail=0, savePosts=0, queuePosts=0;
        const results=new Map();
        const php=(...args)=>execFileSync(process.env.DTRMS_PHP || 'php',['tests/newsletter-desk.php',...args],{encoding:'utf8',env:{...process.env,DTRMS_FIXTURE_UUID:String(previewPosts+savePosts+queuePosts+100)}});
        page.on('pageerror', error => errors.push(error.message));
        await page.route('https://desk.test/**', async route => {
            const url = new URL(route.request().url());
            if (url.pathname === '/assets/newsletter-desk.js') {
                return route.fulfill({ contentType: 'application/javascript', body: readFileSync('assets/newsletter-desk.js') });
            }
            if(route.request().method()==='POST'){
                const values=Object.fromEntries(await new Response(route.request().postDataBuffer(), {headers:{'Content-Type':route.request().headers()['content-type']}}).formData());
                if(values.task==='reuse'){
                    const body=execFileSync(process.env.DTRMS_PHP || 'php',['tests/newsletter-desk.php','reuse',JSON.stringify(values)],{encoding:'utf8'});
                    return route.fulfill({contentType:'text/html',body});
                }
                if(values.task==='business_idea')return route.fulfill({contentType:'text/html',body:php('business-idea',JSON.stringify(values))});
                if(values.task==='search')return route.fulfill({contentType:'text/html',body:screens['shop-search']});
                assert.equal(values.task,'save','No subscriber queue submission is permitted in this fixture');
                const fixture=staleDraft?'stale':values.replacement==='yes'?'replace':'save';
                let body=php(fixture,JSON.stringify(values));
                if(body.startsWith('{')){
                    // Navigation specifics are tested below by a real HTTP exchange.
                    const result=JSON.parse(body);
                    body=php('desk-result',JSON.stringify({...result,ticket:new URL(result.url).searchParams.get('mail_result')}));
                }
                return route.fulfill({contentType:'text/html',body});
            }
            const screen=url.searchParams.get('preview_fixture')||(url.searchParams.has('weekly_digest')?'weekly':url.searchParams.has('promotion')?'promotion':url.searchParams.get('mail_step')||'home');
            await route.fulfill({ contentType: 'text/html', body: screens[screen] });
        });
        const welcomePage=await browser.newPage({viewport:{width,height:800}});
        await welcomePage.route('https://desk.test/**', async route=>{
            const url=new URL(route.request().url());
            if(url.pathname.endsWith('.js'))return route.fulfill({body:''});
            if(route.request().method()==='POST'){
                const values=Object.fromEntries(await new Response(route.request().postDataBuffer(), {headers:{'Content-Type':route.request().headers()['content-type']}}).formData());
                assert.equal(values.task,'welcome_preview');
                return route.fulfill({contentType:'text/html',body:runWelcome('welcome-preview',values)});
            }
            return route.fulfill({contentType:'text/html',body:runWelcome('welcome')});
        });
        await welcomePage.goto('https://desk.test/?dtrms_mail=desk&mail_step=welcome');
        await welcomePage.getByRole('textbox',{name:'Welcome subject'}).fill('Welcome to the crew');
        await welcomePage.getByRole('textbox',{name:'Welcome message'}).fill('Glad you’re here.');
        await welcomePage.getByRole('button',{name:'Preview welcome email'}).click();
        await welcomePage.getByRole('heading',{name:'Welcome to the crew'}).waitFor();
        assert.equal(await welcomePage.getByRole('link',{name:'Change interests or unsubscribe'}).count(),0);
        assert.ok(await welcomePage.getByText('Change interests or unsubscribe',{exact:true}).isVisible());
        assert.ok(await welcomePage.getByRole('button',{name:'Save welcome wording'}).isVisible());
        assert.ok(await welcomePage.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
        await welcomePage.close();
        await page.goto('https://desk.test/?dtrms_mail=desk');
        await page.goto('https://desk.test/?dtrms_mail=desk&preview_fixture=theme');
        assert.ok(await page.getByText('Marketing Studio',{exact:true}).isVisible());
        const palette=await page.locator('body').evaluate(body=>({
            background:getComputedStyle(body).backgroundColor,
            text:getComputedStyle(body).color,
            action:getComputedStyle(body.querySelector('button[name="task"][value="save"]')).backgroundColor,
            scheme:getComputedStyle(body).colorScheme
        }));
        assert.deepEqual(palette,{background:'rgb(255, 239, 232)',text:'rgb(40, 29, 87)',action:'rgb(77, 58, 176)',scheme:'light'});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.goto('https://desk.test/?dtrms_mail=desk');
        assert.equal(await page.getByRole('checkbox').count(), 0);
        await page.getByRole('link', { name: 'Start guided setup' }).click();
        assert.equal(await page.getByRole('checkbox').count(), 1);
        assert.match(await page.getByRole('link',{name:'Edit the welcome email'}).getAttribute('href'),/mail_step=welcome$/);
        await page.getByRole('link', { name: '2 · Where to show it' }).click();
        assert.ok(await page.getByText('Found this site’s classic WooCommerce checkout.').isVisible());
        assert.equal(await page.getByRole('checkbox', { name: /unticked signup/ }).isChecked(), false);
        await page.getByRole('link', { name: '3 · Sending' }).click();
        assert.ok(!(await page.getByRole('checkbox', { name: /verified at least/ }).isVisible()));
        await page.locator('summary').filter({ hasText: 'Use 150/hour' }).click();
        assert.equal(await page.getByRole('checkbox', { name: /verified at least/ }).isChecked(), false);
        await page.getByRole('link', { name: 'Create a test draft' }).click();
        await page.locator('[data-dm-live]').waitFor();
        assert.equal(await page.getByRole('button', { name: /test|queue/i }).count(), 0);
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=delivery&preview_fixture=delivery-with-draft');
        assert.equal(await page.getByRole('link',{name:'Create a test draft'}).count(),0);
        assert.match(await page.getByRole('link',{name:'Open saved preview and test'}).getAttribute('href'),/mail_step=preview$/);
        await page.getByText('Help with the mail connection',{exact:true}).click();
        assert.ok(await page.getByText(/open its Email Test in WordPress/).isVisible());
        assert.equal(await page.getByRole('button',{name:/Email saved preview/}).count(),0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=compose&preview_fixture=compose-weekly');
        await page.locator('details[data-dm-starter] > summary').click();
        await page.getByRole('link',{name:/Review Dex’s weekly newsletter draft/}).click();
        assert.equal(await page.getByRole('textbox',{name:'Subject line'}).inputValue(),'Dark Trooper Recordings | Coming up this week');
        assert.equal(await page.getByRole('textbox',{name:'Section 1'}).inputValue(),'Approved show details.');
        assert.equal(await page.getByText(/Never use this private draft/).count(),0);
        assert.equal(await page.getByRole('checkbox',{name:/replace the saved draft/i}).count(),1);
        assert.equal(await page.getByRole('button',{name:/test|queue/i}).count(),0);
        assert.equal(savePosts+mockMail+queuePosts,0,'Opening Dex email must not call a write or send endpoint');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=compose&weekly_digest=1&preview_fixture=weekly-empty');
        await page.getByText('No eligible approved promotions for the next seven days. Your saved draft is unchanged.').waitFor();
        assert.equal(await page.getByRole('textbox',{name:'Subject line'}).inputValue(),'Earlier plain draft');
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=setup&preview_fixture=business-setup');
        assert.equal(await page.getByRole('button',{name:'Use this business for email'}).count(),1);
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=compose&preview_fixture=business-compose');
        assert.match(await page.locator('select[name=topic]').textContent(),/menu favourites and specials/i);
        await page.getByText('Ideas for Riverside Café',{exact:true}).click();
        await page.getByRole('textbox',{name:'Real promotion title'}).fill('Cinnamon cake');
        await page.getByRole('textbox',{name:'Accurate details'}).fill('Freshly baked cinnamon cake.');
        await page.getByRole('button',{name:'Prepare email draft'}).click();
        assert.equal(await page.getByRole('textbox',{name:'Subject line'}).inputValue(),'Cinnamon cake');
        assert.match(await page.getByRole('textbox',{name:'Message'}).inputValue(),/Freshly baked cinnamon cake.*Riverside Café/s);
        assert.equal(await page.getByRole('checkbox',{name:/replace the saved draft/i}).count(),1);
        assert.equal(await page.getByRole('button',{name:/test|queue/i}).count(),0);
        assert.equal(savePosts+mockMail+queuePosts,0);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=compose&preview_fixture=business-mismatch');
        await page.getByText(/Return to the workspace for/).waitFor();
        assert.equal(await page.getByRole('textbox',{name:'Subject line'}).count(),0);
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=compose');
        const starter=page.locator('details[data-dm-starter]');
        const subject=page.getByRole('textbox',{name:'Subject line'});
        const message=page.getByRole('textbox',{name:'Message'});
        assert.equal(await starter.evaluate(el=>el.open),false);
        const quick=page.locator('details[data-dm-live]');
        const extras=page.getByRole('group',{name:'Optional extras'});
        const imageTile=extras.locator('.dm-image-editor');
        const linkTile=extras.locator('.dm-link-editor');
        assert.equal(await quick.evaluate(el=>el.open),width>=840);
        assert.equal(await extras.locator('details[open]').count(),0);
        assert.ok(await page.locator('select[name="topic"]').evaluate(node=>
            !!(node.compareDocumentPosition(document.querySelector('.dm-compose-extras'))&Node.DOCUMENT_POSITION_FOLLOWING)));
        assert.ok((await imageTile.locator('summary').boundingBox()).height>=44);
        assert.ok((await linkTile.locator(':scope > summary').boundingBox()).height>=44);
        assert.ok((await quick.locator('summary').boundingBox()).height>=44);
        assert.ok((await page.getByRole('button',{name:/Save and preview/}).boundingBox()).height>=44);

        assert.equal(await page.getByText('Let Dex write a product email').isVisible(),false);
        assert.ok((await subject.boundingBox()).y < 500, 'The subject is reachable on the first mobile screen');
        assert.ok((await message.boundingBox()).y < (await page.locator('select[name="topic"]').boundingBox()).y);
        await starter.locator(':scope > summary').click();
        await page.getByText('Let Dex write a product email').click();
        await page.getByRole('textbox',{name:'Product name or SKU'}).fill('Vinyl');
        await page.getByRole('button',{name:'Find products'}).click();
        await page.getByText('No eligible products here.',{exact:false}).waitFor();
        assert.equal(await starter.evaluate(el=>el.open),true,'Results keep the starter and shop search open');
        assert.equal(await page.getByRole('textbox',{name:'Product name or SKU'}).inputValue(),'Vinyl');
        await starter.locator(':scope > summary').click();
        await subject.fill('<Try our new release>');
        await message.fill('First line\nSecond line');
        await starter.locator(':scope > summary').click();
        await page.getByText('Reuse an approved social post').click();
        let confirmMessage='';
        page.once('dialog',async dialog=>{confirmMessage=dialog.message();await dialog.dismiss();});
        await page.getByRole('button',{name:'Use this post'}).click();
        assert.match(confirmMessage,/unsaved edits/);
        assert.equal(await subject.inputValue(),'<Try our new release>');
        assert.equal(await message.inputValue(),'First line\nSecond line');
        await starter.locator(':scope > summary').click();
        assert.equal(await page.locator('[data-dm-subject]').textContent(), '<Try our new release>');
        assert.equal(await page.locator('[data-dm-body]').textContent(), 'First line\nSecond line');
        await linkTile.locator(':scope > summary').click();
        const destination=page.getByRole('textbox',{name:'Destination'});
        await destination.fill('not-a-url');
        await linkTile.locator(':scope > summary').click();
        const beforeInvalid=savePosts;
        await page.getByRole('button',{name:/Save and preview/}).click();
        assert.equal(await linkTile.evaluate(el=>el.open),true,'Invalid optional link opens its panel for correction');
        assert.equal(await destination.evaluate(el=>el===document.activeElement),true);
        assert.equal(savePosts,beforeInvalid);
        const originalURL='https://example.test/release?edition=vinyl%20deluxe#listen';
        const taggedURL='https://example.test/release?edition=vinyl%20deluxe&utm_source=dtr-studio&utm_medium=email&utm_campaign=winter-release#listen';
        const tags=linkTile.locator('[data-dm-link-tags]');
        const label=tags.getByRole('textbox',{name:'Campaign label'});
        const add=tags.getByRole('button',{name:'Add campaign tags'});
        const undo=tags.getByRole('button',{name:'Undo tags'});
        assert.equal(await label.isVisible(),false,'Tagging remains optional and collapsed');
        await tags.locator('summary').click();
        await label.fill('Winter Release');
        await destination.fill('https://example.test/release?preview=1');
        await add.click();
        assert.match(await tags.getByRole('status').textContent(),/public page address/);
        assert.equal(await destination.inputValue(),'https://example.test/release?preview=1');
        await destination.fill('https://example.test/?UtM_Medium=social');
        await add.click();
        assert.match(await tags.getByRole('status').textContent(),/already has campaign tags/);
        assert.equal(await destination.inputValue(),'https://example.test/?UtM_Medium=social');
        await destination.fill(originalURL);
        await label.fill('somebody@example.test');
        await add.click();
        assert.match(await tags.getByRole('status').textContent(),/not an email address/);
        assert.equal(await destination.inputValue(),originalURL);
        await label.fill('Winter Release');
        await label.press('Enter');
        assert.equal(await destination.inputValue(),taggedURL,'Tagging preserves existing query values and the fragment');
        assert.ok((await add.boundingBox()).height>=44);
        await undo.click();
        assert.equal(await destination.inputValue(),originalURL);
        await add.click();
        assert.equal(await destination.inputValue(),taggedURL);
        assert.equal(savePosts+mockMail+queuePosts,0,'Adding campaign tags does not save or send');
        await linkTile.locator(':scope > summary').getByText('Added').waitFor();
        await linkTile.locator(':scope > summary').click();
        if(width<840)await quick.locator('summary').click();
        assert.ok(await page.locator('[data-dm-link]').isVisible());
        assert.equal(await message.inputValue(),'First line\nSecond line');
        assert.equal(savePosts+mockMail+queuePosts,0,'Expanding the preview does not save or send anything');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(errors, []);
        if(process.env.DTRMS_NEWSLETTER_SCREENSHOTS)await page.screenshot({path:process.env.DTRMS_NEWSLETTER_SCREENSHOTS+'/'+width+'.png',fullPage:true});
        await page.getByRole('textbox', { name: 'Subject line' }).fill('Release preview');
        await page.getByRole('button', { name: /Save and preview/ }).click();
        await page.locator('.dm-saved[open] > summary').filter({hasText:'Review your email'}).waitFor();
        assert.ok(await page.getByRole('heading',{name:'Release preview'}).isVisible());
        assert.equal(await page.locator('.dm-saved a').filter({hasText:'Listen now'}).getAttribute('href'),taggedURL);
        assert.ok(await page.getByText('studio-operator@example.test',{exact:true}).isVisible());
        assert.ok(await page.getByRole('link',{name:'Set up local signup'}).isVisible());
        assert.ok(await page.getByRole('button',{name:'Email saved preview to myself'}).isVisible());
        assert.equal(await page.getByRole('button',{name:/Queue for/}).count(),0);
        await page.goto('https://desk.test/?dtrms_mail=desk&mail_step=compose');
        await starter.locator(':scope > summary').click();
        await page.getByText('Reuse an approved social post').click();
        await page.getByRole('button',{name:'Use this post'}).click();
        assert.equal(await subject.inputValue(),'Friday radio');
        assert.equal(await page.getByRole('checkbox',{name:/Replace the saved draft/}).isChecked(),false);
        const reusedLink='https://example.test/listen?mix=vinyl%20edit#play';
        const reusedTagged='https://example.test/listen?mix=vinyl%20edit&utm_source=dtr-studio&utm_medium=email&utm_campaign=friday-live#play';
        await linkTile.locator(':scope > summary').click();
        assert.equal(await destination.inputValue(),reusedLink);
        assert.match(await message.inputValue(),/More \(https:\/\/example\.test\/listen\?mix=vinyl%20edit#play\)\./);
        assert.doesNotMatch(await message.inputValue(),/utm_source=facebook/);
        assert.ok(await page.getByText(/Facebook tags were removed from the reused link/).isVisible());
        await tags.locator('summary').click();
        assert.equal(await label.inputValue(),'friday-live','Use the saved campaign tag even if it differs from the campaign title');
        await add.click();
        assert.equal(await destination.inputValue(),reusedTagged);
        assert.doesNotMatch(await message.inputValue(),/utm_/,'Only the email button gains tags');
        await linkTile.locator(':scope > summary').click();
        const artwork=page.locator('[data-dm-preview-image]');
        assert.match(await artwork.getAttribute('src'),/^data:image\/png;base64,/);
        assert.equal(await artwork.getAttribute('alt'),'Green Friday radio artwork');
        assert.equal(await artwork.evaluate(x=>x.nextElementSibling.matches('[data-dm-body]')),true);
        await page.getByRole('checkbox',{name:'Include this image'}).uncheck();
        assert.equal(await artwork.getAttribute('hidden'),'');
        await page.getByRole('checkbox',{name:'Include this image'}).check();
        const imageFields=page.locator('.dm-image-fields');
        assert.equal(await imageFields.locator('[name=email_image_alt]').getAttribute('aria-describedby'),'dm-image-alt-help');
        assert.ok(await imageFields.evaluate(el=>[...el.querySelectorAll('label')].every(label=>{
            const title=label.querySelector('span').getBoundingClientRect(),field=label.querySelector('input,select').getBoundingClientRect();
            return title.bottom<=field.top&&field.right<=el.getBoundingClientRect().right+1;
        })),'Image labels sit above their own controls without horizontal overflow');
        await imageFields.getByLabel('Image placement').selectOption('below');
        assert.equal(await artwork.evaluate(x=>x.previousElementSibling.matches('[data-dm-body]')),true);
        await page.locator('[name=email_image_upload]').setInputFiles({name:'new.png',mimeType:'image/png',buffer:Buffer.from((await artwork.getAttribute('src')).split(',')[1],'base64')});
        assert.match(await artwork.getAttribute('src'),/^blob:/);
        await page.locator('[name=email_image_upload]').setInputFiles([]);
        await page.getByRole('checkbox',{name:/Replace the saved draft/}).check();
        await page.getByRole('button',{name:/Save and preview/}).click();
        const savedArt=page.locator('.dm-saved img[alt="Green Friday radio artwork"]');
        await savedArt.waitFor();
        assert.match(await savedArt.getAttribute('src'),/^data:image\/png;base64,/);
        assert.equal(await page.locator('.dm-saved a').filter({hasText:'Show details'}).getAttribute('href'),reusedTagged);
        assert.match(await savedArt.evaluate(x=>x.previousElementSibling.textContent),/Tune in on Friday/);
        assert.equal(await page.getByRole('button',{name:/Queue for/}).count(),0);
        await page.goto('https://desk.test/?dtrms_mail=desk&promotion=week-radio&batch=weekly-batch');
        const replacement=page.getByRole('checkbox',{name:/Replace the saved draft/});
        assert.ok((await replacement.getAttribute('required'))!==null);
        assert.equal(await replacement.isChecked(),false);
        assert.equal(await page.getByRole('textbox',{name:'Subject line'}).inputValue(),'Friday radio');
        const text=await page.getByRole('textbox',{name:'Message'}).inputValue();
        assert.match(text,/Tune in on Friday/);
        assert.doesNotMatch(text,/#IndependentMusic|tag someone/);
        assert.equal(await page.locator('select[name="topic"]').inputValue(),'radio');
        await page.getByRole('button',{name:/Save and preview/}).click();
        assert.equal(await page.locator('.dm-saved').count(),0);
        await replacement.check();
        staleDraft=true;
        await page.getByRole('button',{name:/Save and preview/}).click();
        await page.getByText(/Your saved draft changed/).waitFor();
        staleDraft=false;
        await page.goto('https://desk.test/?dtrms_mail=desk&promotion=week-radio&batch=weekly-batch');
        await replacement.check();
        await page.getByRole('button',{name:/Save and preview/}).click();
        await page.getByRole('heading',{name:'Friday radio'}).waitFor();
        assert.equal(await page.getByRole('button',{name:/Queue for/}).count(),0);
        assert.deepEqual(errors,[]);
        // Use a real HTTP redirect here: Playwright interception does not follow
        // a mocked 303 through its route handler.
        let savedForLater;
        const server=createServer(async (request,response)=>{
            try {
                const url=new URL(request.url,origin);
                if(url.pathname==='/assets/newsletter-desk.js'){
                    response.writeHead(200,{'Content-Type':'application/javascript'});
                    response.end(readFileSync('assets/newsletter-desk.js'));
                    return;
                }
                if(url.pathname==='/favicon.ico'){response.writeHead(204);response.end();return;}
                if(request.method==='POST'){
                    let body='';
                    for await(const chunk of request) body+=chunk;
                    const values=Object.fromEntries(await new Response(body,{headers:{'Content-Type':request.headers['content-type']}}).formData());
                    const before=results.get(url.searchParams.get('mail_result'));
                    const queue=['queue','pause','resume','cancel'].includes(values.task);
                    let fixture;
                    if(queue){
                        queuePosts++;
                        fixture=['queue-post',JSON.stringify(values),...(before?[JSON.stringify(before.options)]:[])];
                    }else if(['save','save_later'].includes(values.task)){
                        savePosts++;
                        fixture=['save',JSON.stringify(values)];
                    }else{
                        assert.ok(['test','receipt'].includes(values.task));
                        previewPosts++;
                        fixture=[values.task==='test'?'preview-test':'preview-receipt',JSON.stringify(values),url.searchParams.get('simulate')||'accept'];
                    }
                    const result=JSON.parse(php(...fixture));
                    const next=new URL(result.url);
                    const step=queue?'manage':values.task==='save_later'?'home':'preview';
                    assert.equal(result.status,303,'The result must load with a fresh GET');
                    assert.equal(next.searchParams.get('mail_step'),step);
                    const ticket=next.searchParams.get('mail_result');
                    assert.match(ticket,/^[a-f0-9-]{36}$/);
                    assert.equal(next.searchParams.size,3,'Only the result screen and an opaque ID belong in the URL');
                    assert.equal(result.mail.length,values.task==='test'?1:0);
                    assert.equal(result.scheduled.length,['queue','resume'].includes(values.task)?1:0);
                    for(const message of result.mail) assert.deepEqual(message,{to:'studio-operator@example.test',subject:'[Test] June release'});
                    mockMail+=result.mail.length;
                    // Preserve the result URL as returned by PHP. Uniquely seed the
                    // fixture PHP process so separate requests get different UUIDs.
                    results.set(ticket,{...result,ticket,step});
                    if(step==='home')savedForLater=result;
                    response.writeHead(result.status,{location:origin+next.pathname+next.search});
                    response.end();
                    return;
                }
                const ticket=url.searchParams.get('mail_result');
                const result=results.get(ticket);
                const step=url.searchParams.get('mail_step')||'home';
                const body=result?php('desk-result',JSON.stringify(result)):
                    savedForLater&&['compose','home'].includes(step)?php('desk-result',JSON.stringify({...savedForLater,ticket:'',step})):
                    screens[url.searchParams.get('preview_fixture')||step];
                assert.ok(body);
                response.writeHead(200,{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store'});
                response.end(body.replaceAll('https://desk.test',origin));
            }catch(error){
                errors.push(String(error));
                response.writeHead(500);
                response.end('Fixture failed');
            }
        });
        await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
        const origin='http://127.0.0.1:'+server.address().port;
        try{
            await page.goto(origin+'/?dtrms_mail=desk&mail_step=compose');
            await subject.fill('Weekend release');
            await message.fill(Array.from({length:32},(_,i)=>'Line '+(i+1)+': this long email is only a disconnected practice draft.').join('\n'));
            await page.getByRole('button',{name:/Save and preview/}).click();
            await page.getByRole('heading',{name:'Weekend release'}).waitFor();
            await page.getByRole('status').getByText('Saved your draft.').waitFor();
            const privateJump=page.getByRole('link',{name:'Go to private test'});
            const privateTitle=page.getByRole('heading',{name:'Test it yourself'});
            if(width<840){
                const jumpBounds=await privateJump.boundingBox();
                assert.ok(jumpBounds.height>=44&&jumpBounds.y+jumpBounds.height<800,'The shortcut fits on a phone without scrolling the email');
                assert.ok((await privateTitle.boundingBox()).y>800,'This long email puts the private test below the fold');
                await privateJump.focus();
                await page.keyboard.press('Enter');
                assert.ok((await privateTitle.boundingBox()).y>=0&&(await privateTitle.boundingBox()).y<800);
                assert.equal(await privateTitle.evaluate(node=>document.activeElement===node),true,'Keyboard focus moves to the private test');
                assert.equal(await page.locator('.dm-saved').evaluate(node=>node.open),true,'The jump does not close the saved email');
            }else{
                assert.equal(await privateJump.count(),0,'Desktop does not need the phone shortcut');
                const previewBounds=await page.locator('.dm-saved').boundingBox();
                const testBounds=await page.locator('.dm-test-check').boundingBox();
                assert.ok(testBounds.x>=previewBounds.x+previewBounds.width&&Math.abs(testBounds.y-previewBounds.y)<2,'The private test sits beside the preview on desktop');
            }
            assert.equal(previewPosts+mockMail+queuePosts,0,'Navigating between the saved preview and test does not send, test or queue');
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
            if(process.env.DTRMS_NEWSLETTER_SCREENSHOTS){
                await page.evaluate(()=>scrollTo(0,0));
                await page.screenshot({path:process.env.DTRMS_NEWSLETTER_SCREENSHOTS+'/saved-'+width+'.png'});
            }
            await page.reload();
            await page.getByRole('heading',{name:'Weekend release'}).waitFor();
            assert.equal(savePosts,1,'Refreshing the saved preview must not save again');
            const failed=php('save-failed',JSON.stringify({
                _wpnonce:'fixture',task:'save',subject:'Kept for retry',body:'An unsaved edit.',topic:'music',
                draft_stamp:screens.promotion.match(/name="draft_stamp" value="([^"]+)"/)[1],
                replacement:'yes',confirm_replace:'yes'
            }));
            assert.match(failed,/Could not save/);
            assert.match(failed,/Kept for retry/);
            assert.doesNotMatch(failed,/Email saved preview to myself|Queue for/);
            assert.equal(mockMail,0);
            const reviewURL=origin+'/?dtrms_mail=desk&mail_step=preview&preview_fixture=';
            await page.goto(reviewURL+'preview-waiting');
            const check=page.getByRole('region',{name:'Test it yourself'});
            const audience=page.getByRole('region',{name:'Check the audience'});
            const retry=check.getByRole('button',{name:'Email saved preview to myself'});
            await check.getByText('Check your inbox',{exact:true}).waitFor();
            assert.equal(await retry.isVisible(),false);
            const savedPreview=page.locator('.dm-saved');
            assert.equal(await savedPreview.getAttribute('open'),null,'Returning to the inbox check should collapse the long preview');
            const receiptButton=check.getByRole('button',{name:'Mark test as received'});
            await receiptButton.waitFor();
            const bounds=await receiptButton.boundingBox();
            assert.ok(bounds.height>=44&&bounds.y+bounds.height<=800,'The next action should be within reach at '+width+'px: '+JSON.stringify(bounds));
            assert.ok(await check.getByText(/Open the test on your phone/).isVisible());
            await savedPreview.locator(':scope > summary').click();
            assert.ok(await savedPreview.getByRole('heading',{name:'June release'}).isVisible());
            await savedPreview.locator(':scope > summary').click();
            assert.ok(await audience.getByText('1 confirmed subscriber matches the saved draft.').isVisible());
            assert.equal(await page.getByRole('button',{name:'Queue for 1 subscriber'}).isVisible(),false);
            await check.getByText('Send another test',{exact:true}).click();
            assert.equal(await retry.isVisible(),true);
            assert.ok(await check.getByText(/The test’s Unsubscribe label is for preview only/).isVisible());
            await check.getByText('Send another test',{exact:true}).click();
            if(process.env.DTRMS_NEWSLETTER_SCREENSHOTS)await page.screenshot({path:process.env.DTRMS_NEWSLETTER_SCREENSHOTS+'/review-'+width+'.png',fullPage:true});
            await check.getByRole('button',{name:'Mark test as received'}).click();
            await check.getByText('Test received',{exact:true}).waitFor();
            assert.ok(await page.getByRole('status').getByText(/No email was sent or queued/).isVisible());
            assert.equal(previewPosts,1);
            await page.reload();
            await check.getByText('Test received',{exact:true}).waitFor();
            assert.equal(previewPosts,1,'Refreshing after recording a receipt only reads the preview');
            assert.equal(mockMail,0);
            assert.equal(await check.getByRole('button',{name:'Mark test as received'}).count(),0);
            assert.equal(await retry.isVisible(),false);
            await page.getByText('Schedule saved newsletter',{exact:true}).click();
            const approved=page.getByRole('checkbox',{name:/approve sending/});
            assert.equal(await approved.isChecked(),false);
            assert.notEqual(await approved.getAttribute('required'),null);
            await page.goto(reviewURL+'preview-hostname');
            await check.getByText(/SMTP server name does not match its certificate/).waitFor();
            assert.equal(await check.getByRole('button',{name:'Mark test as received'}).count(),0);
            assert.equal(mockMail,0);
            await page.reload();
            await check.getByText(/keep certificate verification enabled/).waitFor();
            assert.equal(mockMail,0);
            await page.goto(reviewURL+'preview-uncertain');
            await check.getByText('Check before retrying',{exact:true}).waitFor();
            assert.equal(await retry.isVisible(),false);
            assert.ok(await receiptButton.isVisible());
            await page.goto(reviewURL+'preview-missing-image');
            await check.getByText('Image needs fixing',{exact:true}).waitFor();
            const repair=check.getByRole('link',{name:'Edit the email image'});
            assert.match(await repair.getAttribute('href'),/mail_step=compose/);
            assert.equal(await retry.count(),0);
            assert.equal(await receiptButton.count(),0);
            assert.equal(await page.getByText('Schedule saved newsletter',{exact:true}).count(),0);
            assert.equal(mockMail,0);
            await page.goto(reviewURL+'preview-rejected');
            await check.getByText('Test failed',{exact:true}).waitFor();
            assert.ok(await check.getByText(/FluentSMTP/).isVisible());
            assert.equal(await retry.isVisible(),true);
            assert.equal(await check.getByRole('button',{name:'Mark test as received'}).count(),0);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            assert.deepEqual(errors,[]);
            await retry.click();
            await page.getByRole('status').getByText(/Test accepted by WordPress/).waitFor();
            assert.equal(previewPosts,2);
            assert.equal(mockMail,1);
            await page.reload();
            await page.getByRole('status').getByText(/Test accepted by WordPress/).waitFor();
            assert.equal(previewPosts,2,'Refresh must not resubmit a test');
            assert.equal(mockMail,1,'Exactly one mock mail handoff even after refresh');
            const savedResult=results.get(new URL(page.url()).searchParams.get('mail_result'));
            for(const variation of [{operator:8},{edit:true},{ticket:'malformed'},{transients:{}}]){
                const otherView=php('preview-result',JSON.stringify({...savedResult,...variation}));
                assert.doesNotMatch(otherView,/role="status">Test accepted by WordPress/);
            }
            await page.goto(reviewURL+'preview-rejected&simulate=reject');
            await retry.click();
            await page.getByRole('status').getByText(/WordPress could not send the test/).waitFor();
            await page.reload();
            await page.getByRole('status').getByText(/WordPress could not send the test/).waitFor();
            assert.equal(previewPosts,3,'Refresh must not resend on a failed test either');
            assert.equal(mockMail,2);
            const staleAudience=JSON.parse(php('queue-post',JSON.stringify({_wpnonce:'fixture',task:'queue',approve:'yes',version:'outdated'})));
            const failedQueueURL=new URL(staleAudience.url);
            assert.equal(failedQueueURL.searchParams.get('mail_step'),'preview','An audience change returns to the saved preview, not the queue');
            assert.equal(staleAudience.options.dtrms_newsletter_job,undefined);
            assert.equal(staleAudience.scheduled.length,0);
            assert.match(php('desk-result',JSON.stringify({...staleAudience,ticket:failedQueueURL.searchParams.get('mail_result')})),/Audience or draft changed/);
            await page.goto(reviewURL+'preview-waiting');
            await page.getByText('Schedule saved newsletter',{exact:true}).click();
            await approved.check();
            await page.getByRole('button',{name:'Queue for 1 subscriber'}).click();
            const queueStatus=page.getByRole('status');
            await queueStatus.getByText('Campaign queued.',{exact:true}).waitFor();
            const queued=results.get(new URL(page.url()).searchParams.get('mail_result'));
            for(const variation of [{operator:8},{job_state:'paused'},{step:'preview'},{not_admin:true}]){
                const otherView=php('desk-result',JSON.stringify({...queued,...variation}));
                assert.doesNotMatch(otherView,/role="status">Campaign queued/);
            }
            await page.reload();
            await queueStatus.getByText('Campaign queued.',{exact:true}).waitFor();
            assert.equal(queuePosts,1);
            for(const [action,state] of [['Pause','paused'],['Resume','queued'],['Cancel remaining emails','cancelled']]){
                if(state==='cancelled')await page.getByText('Stop campaign',{exact:true}).click();
                await page.getByRole('button',{name:action,exact:true}).click();
                await queueStatus.getByText('Campaign '+state+'.',{exact:true}).waitFor();
                await page.reload();
                await queueStatus.getByText('Campaign '+state+'.',{exact:true}).waitFor();
            }
            assert.equal(queuePosts,4,'Refresh never repeats a queue action');
            assert.equal(mockMail,2,'No subscriber messages were created by these browser actions');
            await page.goto(origin+'/?dtrms_mail=desk&mail_step=compose');
            await subject.fill('A draft for later');
            await message.fill('Pick up this exact message.');
            let leaveWarning='';
            page.once('dialog',async dialog=>{leaveWarning=dialog.message();await dialog.dismiss();});
            await page.getByRole('link',{name:'Email home'}).click();
            assert.match(leaveWarning,/unsaved edits/);
            assert.equal(await message.inputValue(),'Pick up this exact message.');
            const saveLater=page.getByRole('button',{name:'Save for later'});
            assert.ok((await saveLater.boundingBox()).height>=44);
            const beforeLater=savePosts;
            await saveLater.click();
            await page.getByRole('status').getByText('Draft saved. Nothing was sent.').waitFor();
            const draftTile=page.locator('.dm-resume');
            await draftTile.getByRole('heading',{name:'A draft for later'}).waitFor();
            assert.ok((await draftTile.getByRole('link',{name:'Continue your draft'}).boundingBox()).height>=44);
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
            assert.equal(await page.getByRole('button',{name:'Email saved preview to myself'}).count(),0);
            await page.reload();
            assert.equal(savePosts,beforeLater+1,'Reloading the hub must not repeat the save');
            await page.goto(origin+'/?dtrms_mail=desk');
            await draftTile.getByRole('link',{name:'Continue your draft'}).click();
            assert.equal(await subject.inputValue(),'A draft for later');
            assert.equal(await message.inputValue(),'Pick up this exact message.');
            assert.equal(mockMail,2);

        }finally{
            await page.close();
            server.closeAllConnections();
            await new Promise(resolve=>server.close(resolve));
        }
    }
    console.log('Newsletter setup and composer browser checks passed at 320px and 1024px');
};
