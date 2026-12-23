import M from '../../assets/model.js';
import {hex} from './auth.mjs';
import {validateImageBytes,toData} from './media.mjs';
const allow=env=>String(env.STUDIO_PUBLIC_WEBSITE_HOSTS||'').split(',').map(x=>x.trim().toLowerCase()).filter(x=>/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(x)&&M.websiteBase('https://'+x+'/')).slice(0,30);
export const websiteHosts=allow;
const result=data=>({data}),error=(message,status=400)=>({message,status});
const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const sensitive=/\b(?:cart|checkout|account|login|register|password|unsubscribe|admin|dashboard|private)\b|members?[-_ ]only|thank[-_ ]you/i;
const forbiddenCollection=/(?:attachment|order|customer|subscriber|member|account|cart|payment|invoice|booking|appointment|reservation|ticket|private|user|form|template|revision|comment|media|log)/i;
const customTypes=env=>String(env.STUDIO_PUBLIC_CONTENT_TYPES||'').split(',').map(v=>v.trim()).filter(v=>M.websiteCustomCollection(v)&&!forbiddenCollection.test(v)&&!['products','product','pages','posts'].includes(v)).slice(0,12);
function homeFor(env,state){
 if(!state?.businessProfile)return '';
 const source=M.websiteTarget(state.sourceWebsite||state.defaultPromotionUrl||'');
 if(!source||source.preferredBase||!allow(env).includes(new URL(source.base).hostname))return '';
 return source.base;
}
export const websiteHome=homeFor;
const loadState=async(env,uid)=>JSON.parse((await env.DB.prepare('SELECT body FROM workspaces WHERE user_id=?').bind(uid).first())?.body||'{}');
const cleanURL=(v,base,external=false)=>{
 try{const u=new URL(v),b=new URL(base);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!M.websiteBase(u.origin)||u.href.length>1000||!external&&(u.origin!==b.origin||!M.localDestinationForCheck(u.href,base)||sensitive.test(u.pathname.replace(/[-_]/g,' '))))return '';return u.href;}catch{return '';}
};
async function reserve(env,uid,provider='public-website'){
 const day=new Date().toISOString().slice(0,10);
 const r=await env.DB.prepare('INSERT INTO provider_daily_usage(user_id,provider,day,attempts) SELECT ?,?,?,1 WHERE (SELECT COALESCE(SUM(attempts),0) FROM provider_daily_usage WHERE provider=? AND day=?)<240 ON CONFLICT(user_id,provider,day) DO UPDATE SET attempts=attempts+1 WHERE attempts<60').bind(uid,provider,day,provider,day).run();
 return r.meta.changes===1;
}
async function readResponse(response){
 if(!response.body||!/^application\/(?:[a-z.+-]*\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')||Number(response.headers.get('content-length'))>524288)throw Error('Invalid public API response');
 const reader=response.body.getReader(),chunks=[];let count=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>524288){await reader.cancel();throw Error('Response too large');}chunks.push(value);}}finally{reader.releaseLock();}
 return JSON.parse(await new Blob(chunks).text());
}
function sanitize(rows,collection,home){
 if(!Array.isArray(rows))throw Error('Invalid collection');
 const items=[];
 for(const v of rows.slice(0,12)){
  if(!v||!Number.isSafeInteger(v.id)||v.id<1)continue;
  const product=collection==='Products',link=cleanURL(product?v.permalink:v.link,home);
  if(!link||product&&v.is_password_protected===true||(!product&&(v.status!=='publish'||v.excerpt?.protected===true||v.content?.protected===true)))continue;
  const title=M.websiteText(product?v.name:v.title?.rendered,120);if(!title)continue;
  if(product){
   const im=v.images?.[0]||{},image=cleanURL(im.src,home,true),thumbnail=cleanURL(im.thumbnail,home,true);
   items.push({id:v.id,name:title,permalink:link,short_description:M.websiteText(v.short_description||v.description,500),images:image||thumbnail?[{src:image||thumbnail,thumbnail:thumbnail||image}]:[],...Object.fromEntries(['is_in_stock','is_purchasable','is_password_protected','has_options','on_sale'].filter(k=>typeof v[k]==='boolean').map(k=>[k,v[k]]))});
  }else{
   const image=cleanURL(v._embedded?.['wp:featuredmedia']?.[0]?.source_url,home,true);
   items.push({id:v.id,status:'publish',title:{rendered:title},link,excerpt:{rendered:M.websiteText(v.excerpt?.rendered,500),protected:false},...(image?{_embedded:{'wp:featuredmedia':[{source_url:image}]}}:{})});
  }
 }
 return items;
}
// Image previews are not an arbitrary fetching service. Only an exact public
// WordPress uploads path returned by the trusted catalogue receives a short-lived
// owner-and-business-bound capability. The signing key is domain-separated.
const enc=new TextEncoder(),bucket=now=>Math.floor(now/900000);
const imageCache=M.previewImageCache({limit:24,maxBytes:16*1024*1024,ttl:300000});
function imageSource(value,home){
 try{
  const u=new URL(value);
  if(u.origin!==new URL(home).origin||u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.href!==value||u.href.length>1000)return '';
  if(!/^\/wp-content\/uploads\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:png|jpe?g|webp)$/i.test(u.pathname)||u.pathname.includes('..'))return '';
  return u.href;
 }catch{return '';}
}
async function signingKey(env){
 if(!/^[a-f0-9]{64}$/i.test(env.STUDIO_CREDENTIAL_KEY||''))return null;
 const key=await crypto.subtle.digest('SHA-256',enc.encode('dtrms:website-image:v1:'+env.STUDIO_CREDENTIAL_KEY));
 return crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
const message=(uid,scope,source,epoch)=>enc.encode(JSON.stringify(['website-image-v1',uid,scope,source,epoch]));
async function addProofs(env,uid,state,home,items){
 const key=await signingKey(env),scope=M.bufferBusinessKey(state);if(!key||!scope)return items;
 const epoch=bucket(Date.now());
 for(const item of items){
  const entry=item.images?.[0]||item._embedded?.['wp:featuredmedia']?.[0];if(!entry)continue;
  for(const prop of item.images?['src','thumbnail']:['source_url']){
   const source=imageSource(entry[prop],home);if(source)entry[prop+'_proof']=hex(await crypto.subtle.sign('HMAC',key,message(uid,scope,source,epoch)));
  }
 }
 return items;
}
async function loadArtwork(env,uid,source,fetcher){
 if(!await reserve(env,uid,'public-artwork'))throw Error('limit');
 const r=await fetcher(source,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'image/png,image/jpeg,image/webp'},signal:AbortSignal.timeout(8000)});
 const mime=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 if(!r.ok||!['image/png','image/jpeg','image/webp'].includes(mime)||!r.body||Number(r.headers.get('content-length'))>5500000)throw Error('invalid');
 const reader=r.body.getReader(),parts=[];let n=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>5500000){await reader.cancel();throw Error('size');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(await new Blob(parts).arrayBuffer()),image=await validateImageBytes(bytes,mime);
 if(!image)throw Error('invalid');return image;
}
export async function websiteImage(env,uid,url,fetcher){
 const state=await loadState(env,uid),home=homeFor(env,state),scope=M.bufferBusinessKey(state),source=url.searchParams.get('source')||'',proof=url.searchParams.get('proof')||'';
 const key=await signingKey(env);
 if(!home||!scope||!key||!imageSource(source,home)||!/^([a-f0-9]{64})$/.test(proof)||[...url.searchParams].length!==2)return error('Image unavailable.',404);
 const sig=Uint8Array.from(proof.match(/../g),v=>parseInt(v,16)),epoch=bucket(Date.now());
 let valid=false;
 for(const e of [epoch,epoch-1])if(await crypto.subtle.verify('HMAC',key,sig,message(uid,scope,source,e))){valid=true;break;}
 if(!valid)return error('Image preview expired. Find the item again.',404);
 try{const image=await imageCache.get(JSON.stringify([uid,scope,source]),()=>loadArtwork(env,uid,source,fetcher),v=>v.bytes.length);return {image};}
 catch(ex){return error(ex.message==='limit'?'Daily artwork preview limit reached.':'Website artwork unavailable or unsupported.',ex.message==='limit'?429:502);}
}
async function collection(env,uid,home,opts,fetcher){
 const {kind,query='',slug='',custom='',page=1,recommend=false}=opts;
 if(!['Pages','Posts','Products','Custom content','Types'].includes(kind)||kind==='Custom content'&&!customTypes(env).includes(custom))return error('This public collection is not enabled on this installation.');
 if(query.length>100||slug&&!/^[a-zA-Z0-9_-]{1,200}$/.test(slug)||!Number.isSafeInteger(page)||page<1||page>100)return error('Choose a shorter search or valid product page.');
 if(kind==='Types')return result({items:Object.fromEntries(customTypes(env).map(t=>[t,{rest_namespace:'wp/v2',rest_base:t,name:t.replace(/[-_]/g,' ')}])),totalPages:null});
 for(const plain of [false,true]){
  let endpoint=M.websiteEndpoint(home,kind,query,custom,slug,plain,page);
  if(endpoint&&kind==='Products'){const u=new URL(endpoint);u.searchParams.set('_fields','id,name,permalink,short_description,description,images,is_in_stock,is_purchasable,is_password_protected,has_options,on_sale');if(recommend){u.searchParams.set('catalog_visibility','visible');u.searchParams.set('type','simple');u.searchParams.set('stock_status[]','instock');}endpoint=u.href;}
  if(!endpoint||new URL(endpoint).origin!==new URL(home).origin)return error('Unsupported public website endpoint.');
  // No arbitrary URL proxy: only the canonical REST paths constructed from
  // fixed collection routes and an operator-allowlisted HTTPS origin.
  if(!await reserve(env,uid))return error('Daily public website search limit reached. Try tomorrow or enter the real details manually.',429);
  let response;
  try{response=await fetcher(endpoint,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)});}catch{return error('The website could not be checked. No information was imported.',502);}
  if(!plain&&(response.status===404||response.ok&&!/^application\/(?:[a-z.+-]*\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')))continue;
  if(!response.ok)return error('The website did not provide the public catalogue or page collection.',502);
  try{const rows=await readResponse(response);return result({items:sanitize(rows,kind,home),totalPages:M.websiteTotalPages(response.headers.get('x-wp-totalpages'))});}catch{return error('The website returned an unreadable or oversized public response.',502);}
 }
 return error('The public API could not be found.',502);
}
const recommendable=v=>v?.is_in_stock===true&&v.is_purchasable===true&&v.is_password_protected===false&&v.has_options===false&&typeof v.on_sale==='boolean';
const canonical=v=>String(v||'').replace(/\/$/,'');
function publicRows(state,home,items){
 const profile=M.businessProfile(state.businessProfile);
 const raw=(Array.isArray(items)?items:[]).filter(recommendable);
 return M.websiteItems(raw,'Products',home,profile).map(row=>{
  const src=raw.find(v=>v.id===row.id);
  return {...row,websiteIdeaKind:'public-product',publicProductId:row.id,onSale:src.on_sale,checkedAt:new Date().toISOString(),reason:src.on_sale?'Public shop reports a sale now. Confirm the actual price and terms before mentioning an offer.':'Public shop reports an in-stock, purchasable product. Check the price and availability before publishing.'};
 });
}
export async function newsletterProducts(env,uid,state,fetcher){
 const home=homeFor(env,state);if(!home)return error('Set up and allow the current business HTTPS shop first.',409);
 const r=await collection(env,uid,home,{kind:'Products',recommend:true},fetcher);
 if(r.status)return r;
 return result({products:publicRows(state,home,r.data.items).slice(0,12).map(p=>({id:p.publicProductId,title:p.title,link:p.link}))});
}
export async function checkPublicProduct(env,uid,state,reference,fetcher){
 const home=homeFor(env,state),target=M.websiteTarget(reference?.link||''),id=reference?.id;
 if(!home||!target||target.base!==home||target.preferredBase||!target.slug||!Number.isSafeInteger(id)||id<=0||canonical(reference.link)!==canonical(target.link)||sensitive.test(new URL(target.link).pathname.replace(/[-_]/g,' ')))return error('Choose the verified product from the active business website.',409);
 const r=await collection(env,uid,home,{kind:'Products',slug:target.slug,recommend:true},fetcher);
 if(r.status)return r;
 const items=await addProofs(env,uid,state,home,r.data.items);
 const row=publicRows(state,home,items).find(v=>v.publicProductId===id&&canonical(v.link)===canonical(reference.link));
 if(!row)return error('The shop no longer reports this exact visible product as in stock and purchasable. Review the product before continuing.',409);
 return result({product:row});
}
// The setup wizard may be configuring a new business, so do not read the
// current workspace site. Only the explicitly supplied, administrator-allowed
// HTTPS root is queried; no redirects, credentials, HTML, or arbitrary media.
export async function websiteBrandAction(env,uid,data,fetcher){
 const target=M.websiteTarget(data.get('site')||''),home=target?.base;
 if(!home||target.preferredBase||!allow(env).includes(new URL(home).hostname)||sensitive.test(new URL(target.link).pathname.replace(/[-_]/g,' ')))return error('Choose an administrator-approved public HTTPS website.',409);
 async function read(path,fields){
  if(!await reserve(env,uid))throw Error('Daily website read limit reached.');
  const u=new URL(path,home);u.searchParams.set('_fields',fields);
  const r=await fetcher(u.href,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('Public WordPress identity unavailable.');
  return readResponse(r);
 }
 try{
  const v=await read('wp-json/','name,home,site_logo,site_icon_url');
  if(!v||M.websiteBase(v.home)!==home)return error('The website did not report the exact requested homepage.',409);
  const name=M.websiteText(v.name,120);if(!name)return error('The public website name could not be verified.',502);
  const links=[{label:'Homepage',url:home}],seen=new Set([home.replace(/\/$/,'')]);let logo=null,logoKind='';
  if(Number.isSafeInteger(v.site_logo)&&v.site_logo>0&&v.site_logo<1e9){
   try{const media=await read('wp-json/wp/v2/media/'+v.site_logo,'id,status,media_type,mime_type,source_url');
    if(media.id===v.site_logo&&['inherit','publish'].includes(media.status)&&media.media_type==='image'&&['image/png','image/jpeg','image/webp'].includes(media.mime_type)){
     const source=imageSource(media.source_url,home);if(source){logo=await loadArtwork(env,uid,source,fetcher);if(logo.mime!==media.mime_type)logo=null;else logoKind='site logo';}
    }
   }catch{}
  }
  if(!logo){try{const source=imageSource(v.site_icon_url,home);if(source){logo=await loadArtwork(env,uid,source,fetcher);logoKind='site icon';}}catch{}}
  try{
   const r=await collection(env,uid,home,{kind:'Pages'},fetcher);
   for(const row of r.data?.items||[]){
    const url=row.link,title=row.title?.rendered,key=url?.replace(/\/$/,'');
    if(!url||!title||seen.has(key)||!/\b(?:contact|book|menu|service|shop|products|offers|events|courses|studio|property|properties|valuations|takeaway|appointments|reservations)\b/i.test(title+' '+new URL(url).pathname.replace(/[-_]/g,' ')))continue;
    seen.add(key);links.push({label:title,url});if(links.length===8)break;
   }
  }catch{}
  return result({site:{name,home,links,logo:!!logo,logoKind},...(logo?{data:toData(logo.bytes,logo.mime)}:{})});
 }catch{return error('Could not verify this site’s public WordPress branding. Enter the details or upload your own artwork instead.',502);}
}
export async function websiteAction(env,uid,data,fetcher){
 const state=await loadState(env,uid),home=homeFor(env,state),action=data.get('action');
 if(!home)return error('Save your public website in Guided setup. The Cloudflare administrator must allow this exact HTTPS domain first; manual promotion links still work.',409);
 if(action==='dtrms_cloud_website_collection'){
  const target=M.websiteTarget(data.get('target')||'');
  if(!target||target.base!==home||target.preferredBase||sensitive.test(new URL(target.link).pathname.replace(/[-_]/g,' ')))return error('Choose a public link on the active business’s configured website.',403);
  const r=await collection(env,uid,home,{kind:data.get('collection'),query:text(data.get('query'),101),slug:text(data.get('slug'),201),custom:text(data.get('custom'),61),page:Number(data.get('page')||1)},fetcher);
  if(Array.isArray(r.data?.items))r.data.items=await addProofs(env,uid,state,home,r.data.items);return r;
 }
 if(action==='dtrms_cloud_product_check'){const id=Number(data.get('productId'));return checkPublicProduct(env,uid,state,{id,link:text(data.get('link'),1000)},fetcher);}
 if(action==='dtrms_business_website_ideas'){
  const [rows,shop]=await Promise.all([Promise.all(['Pages','Posts'].map(kind=>collection(env,uid,home,{kind},fetcher))),data.get('pages_only')==='1'?Promise.resolve(null):collection(env,uid,home,{kind:'Products',recommend:true},fetcher)]);
  if(rows.every(r=>r.status)&&(!shop||shop.status))return error('No public website pages could be verified. Try the importer or use your own link.',502);
  const pages=rows.flatMap((r,i)=>(r.data?.items||[]).map(x=>({title:x.title.rendered,url:x.link,contentType:i?'post':'page'})));
  const source=M.websiteTarget(state.sourceWebsite||state.defaultPromotionUrl||'');
  const links=pages.filter(x=>source&&x.url.replace(/\/$/,'')===source.link.replace(/\/$/,'')).map(x=>({url:x.url,title:x.title,label:''}));
  const publicProducts=shop?.data?.items?publicRows(state,home,await addProofs(env,uid,state,home,shop.data.items)).sort((a,b)=>Number(b.onSale)-Number(a.onSale)):[];
  return result({site:{home,pages,links},products:[],publicProducts});
 }
 if(action==='dtrms_business_destination_check'){
  const link=text(data.get('link'),301),target=M.websiteTarget(link);
  if(!target||target.base!==home||target.preferredBase||!target.slug||target.link.replace(/\/$/,'')!==link.replace(/\/$/,'')||sensitive.test(new URL(target.link).pathname.replace(/[-_]/g,' ')))return result({status:'unsupported'});
  const choices=target.kind==='product'?['Products']:['Pages','Posts'];
  for(const kind of choices){
   const r=await collection(env,uid,home,{kind,slug:target.slug},fetcher),match=(r.data?.items||[]).find(item=>(item.permalink||item.link).replace(/\/$/,'')===target.link.replace(/\/$/,''));
   if(match)return result({status:kind==='Products'?'product-review':'published'});
  }
  return result({status:'unavailable'});
 }
 return error('Unsupported public website action.',501);
}
