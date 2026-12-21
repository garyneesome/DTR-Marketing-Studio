const assert=require('node:assert/strict');
const path=require('node:path');
module.exports=async function websiteImageBrowser(browser){
 // Real browser events and the plugin scripts; no live shop or WordPress traffic.
 const origin='https://image-shop.test';
 const shop='https://darktrooperrecordings.co.uk';
 for(const touch of [false,true]){
  const width=touch?390:1024;
  const page=await browser.newPage({viewport:{width,height:820},hasTouch:touch,isMobile:touch});
  try{
   let catalogueCalls=0,saves=0,png,externalImages=0,proxyCalls=0;
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route(origin+'/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"></div></main></body></html>'}));
   const product={id:17,title:'Green beanie',sku:'BEANIE',status:'draft',visibility:'hidden',link:'',summary:'A pre-launch product.',image:origin+'/thumb.png',imagePreview:origin+'/large.png'};
   await page.route(origin+'/*.png',route=>route.fulfill({contentType:'image/png',body:png}));
   await page.route(shop+'/**',route=>{externalImages++;return route.abort();});
   await page.route(origin+'/wp-admin/admin-post.php?**',route=>{
    proxyCalls++;
    const q=new URL(route.request().url()).searchParams;
    assert.equal(q.get('proof'),(q.get('source').includes('thumb')?'a':'b').repeat(64));
    return route.fulfill({contentType:'image/png',body:png});
   });
   await page.route(origin+'/save',route=>{
    const fields=new URLSearchParams(route.request().postData()||''),action=fields.get('action');
    if(action==='dtrms_shop_products'){
     catalogueCalls++;
     return route.fulfill({json:{success:true,data:{products:[product],categories:[],more:false}}});
    }
    if(action==='dtrms_public_shop_products'){
     catalogueCalls++;
     return route.fulfill({json:{success:true,data:{totalPages:1,items:[{id:24,name:'Public hoodie',permalink:shop+'/shop/hoodie/',images:[{thumbnail:shop+'/wp-content/uploads/thumb.png',thumbnail_proof:'a'.repeat(64),src:shop+'/wp-content/uploads/large.png',src_proof:'b'.repeat(64)}]}]}}});
    }
    if(action==='dtrms_save'||action==='dtrms_pub_schedule')saves++;
    return route.fulfill({json:{success:true,data:{items:[],limited:false,revision:1}}});
   });
   await page.goto(origin+'/');
   const base64=await page.evaluate(()=>{const image=document.createElement('canvas');image.width=image.height=64;image.getContext('2d').fillRect(0,0,64,64);return image.toDataURL().split(',')[1];});
   png=Buffer.from(base64,'base64');
   await page.addStyleTag({path:path.resolve('assets/studio.css')});
   await page.evaluate(({origin,shop})=>{window.DTRMS={front:true,nativeShop:true,publicShopOrigin:shop+'/',publicShopImage:origin+'/wp-admin/admin-post.php?action=dtrms_public_shop_image&_wpnonce=fixture',version:'fixture',ajax:origin+'/save',nonce:'fixture',providers:{},state:{revision:0,campaigns:[],brand:'DTR',welcome:true,onboarding:{stage:'complete'}}};},{origin,shop});
   for(const src of ['model','artwork','av','music','training','studio'])await page.addScriptTag({path:path.resolve('assets/'+src+'.js')});
   const activate=locator=>touch?locator.tap():locator.click();
   const close=page.getByRole('button',{name:'Close guide',exact:true});
   await activate(page.getByRole('button',{name:'Ask Dex',exact:true}));
   await activate(page.getByRole('button',{name:'Promote a shop product',exact:true}));
   const input=page.getByRole('searchbox',{name:'Search products'});
   await input.fill('beanie');
   await activate(page.getByRole('button',{name:'Find products',exact:true}));
   const nativePhoto=page.getByRole('button',{name:'View larger image: Green beanie',exact:true});
   await activate(nativePhoto);
   await page.getByRole('heading',{name:'Product image'}).waitFor();
   assert.equal(await page.locator('.ms-import-large-preview img').getAttribute('src'),origin+'/large.png');
   await activate(page.getByRole('button',{name:'Back to results'}));
   await nativePhoto.waitFor();
   assert.equal(await input.inputValue(),'beanie');
   assert.ok(await nativePhoto.evaluate(button=>button===document.activeElement));
   assert.equal(catalogueCalls,2);
   await activate(page.locator('.ms-native-shop-tile [data-action="website-select:0"]'));
   await page.getByRole('heading',{name:'Prepare my campaign'}).waitFor();
   await activate(close);
   await nativePhoto.waitFor();
   assert.equal(await input.inputValue(),'beanie');
   assert.equal(catalogueCalls,2);
   await activate(close);
   await activate(page.getByRole('button',{name:'Ask Dex',exact:true}));
   await activate(page.getByRole('button',{name:'Import website content',exact:true}));
   await page.getByRole('textbox',{name:'Website link'}).fill(shop+'/shop/');
   await activate(page.getByRole('button',{name:'Find website content'}));
   const publicPhoto=page.getByRole('button',{name:'View larger image: Public hoodie',exact:true});
   const quick=page.locator('.ms-import-quicklook:popover-open');
   await publicPhoto.waitFor();
   if(!touch){
    await publicPhoto.hover();
    await quick.waitFor();
    assert.match(new URL(await quick.locator('img').getAttribute('src')).searchParams.get('source'),/large[.]png$/);
    assert.ok(await page.getByRole('heading',{name:'Import website content'}).isVisible(),'Hover cannot replace the results');
    const bounds=await quick.boundingBox();
    assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width&&bounds.y>=0&&bounds.y+bounds.height<=820);
    await quick.hover();
    await page.mouse.move(0,0);
    await quick.waitFor({state:'hidden'});
    await page.keyboard.press('Tab');await publicPhoto.focus();
    await quick.waitFor();
    await page.keyboard.press('Escape');await quick.waitFor({state:'hidden'});
    assert.ok(await publicPhoto.evaluate(button=>button===document.activeElement));
    await page.keyboard.press('Enter');
   }else await publicPhoto.tap();
   await page.getByRole('heading',{name:'Product image'}).waitFor();
   assert.equal(await quick.count(),0);
   assert.match(new URL(await page.locator('.ms-import-large-preview img').getAttribute('src')).searchParams.get('source'),/large[.]png$/);
   if(touch)await activate(page.getByRole('button',{name:'Back to results'}));
   else await page.keyboard.press('Escape');
   await publicPhoto.waitFor();
   assert.ok(await publicPhoto.evaluate(button=>button===document.activeElement));
   assert.equal(await quick.count(),0,'Restoring keyboard focus does not reopen the larger quick look');
   assert.equal(catalogueCalls,3);
   assert.ok(proxyCalls>=2);
   assert.equal(externalImages,0);
   assert.equal(saves,0);
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 console.log('Website importer image quick look, tap, and return checks passed at 390px and 1024px');
};
