(async()=>{
 const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of [320,390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:780}});
   // Representative core WordPress markup; no credentials or real authentication.
   await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>#login{width:320px;padding:8% 0 0;margin:auto}#login h1 a{display:block;width:84px;height:84px;text-indent:-9999px}form{padding:26px}form .submit .button-primary{float:right}.wp-pwd{position:relative}.wp-hide-pw{position:absolute;right:0;top:0}</style></head><body class="login dtrms-studio-login"><div id="login"><h1><a href="/studio/">DTR Marketing Studio</a></h1><div class="dtrms-login-intro"><span class="dtrms-login-kicker">DTR MARKETING STUDIO</span><h2>Welcome to Studio</h2><p>Sign in to your private marketing workspace.</p></div><div id="login_error" role="alert">Incorrect password. Try again.</div><form id="loginform" method="post"><p><label for="user_login">Username or Email Address</label><input type="text" id="user_login" name="log" class="input" autocomplete="username"></p><label for="user_pass">Password</label><div class="wp-pwd"><input type="password" id="user_pass" name="pwd" class="input" autocomplete="current-password"><button type="button" class="button wp-hide-pw" aria-label="Show password">Show</button></div><p class="forgetmenot"><input type="checkbox" id="rememberme" name="rememberme"><label for="rememberme">Remember Me</label></p><input type="hidden" name="redirect_to" value="/studio/"><p class="submit"><input type="submit" class="button-primary" value="Log In"></p></form><p id="nav"><a href="?action=lostpassword">Lost your password?</a></p><p id="backtoblog"><a href="/">Back to website</a></p></div></body></html>');
   await page.addStyleTag({path:path.resolve('assets/login.css')});
   assert.ok(await page.locator('#loginform').evaluate(el=>el.getBoundingClientRect().width<=window.innerWidth-20));
   assert.ok(await page.locator('#user_login').evaluate(el=>el.getBoundingClientRect().height>=44&&getComputedStyle(el).fontSize==='16px'));
   assert.ok(await page.getByRole('button',{name:'Log In',exact:true}).evaluate(el=>el.getBoundingClientRect().height>=44));
   await page.getByLabel('Username or Email Address').fill('fixture@example.test');await page.getByLabel('Password',{exact:true}).fill('fixture-only');
   assert.equal(await page.locator('#user_pass').getAttribute('type'),'password');assert.equal(await page.locator('#user_pass').getAttribute('autocomplete'),'current-password');
   await page.getByLabel('Remember Me').check();assert.ok(await page.getByRole('link',{name:'Lost your password?'}).isVisible());assert.ok(await page.getByRole('alert').isVisible());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
   await page.evaluate(()=>document.body.classList.remove('dtrms-studio-login'));assert.notEqual(await page.locator('#loginform').evaluate(el=>getComputedStyle(el).borderRadius),'18px');
   await page.close();
  }
  console.log('Scoped login responsive checks passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
