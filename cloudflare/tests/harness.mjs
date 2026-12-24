import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createWorker } from '../src/worker.mjs';
import { authenticate } from '../src/auth.mjs';
const team='https://studio-test.cloudflareaccess.com',aud='fixture-application';
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'fixture',alg:'RS256',use:'sig'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
export async function token(subject='owner',changes={}){
 const now=Math.floor(Date.now()/1000),unsigned=encode({alg:'RS256',kid:'fixture'})+'.'+encode({iss:team,aud:[aud],exp:now+3600,nbf:now-1,sub:subject,email:subject+'@example.test',...changes});
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,Buffer.from(unsigned));return unsigned+'.'+Buffer.from(sig).toString('base64url');
}
export async function harness(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile(new URL('../migrations/0001_workspace.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0002_buffer.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0003_buffer_receipts.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0004_metrics.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0005_av.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0006_mail.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0007_mail_delivery.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0008_mail_queue.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0009_mail_webhooks.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0010_ai.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0011_dex_weekly.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0012_woo.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0013_woo_reports.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0014_ai_artwork.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0015_mail_migration.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0016_mail_topics.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0017_mail_signup_topics.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0018_woo_campaign_reports.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0019_dex_monthly.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0020_mail_artwork.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0021_ai_fallback.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0022_discovery.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0023_media_cleanup.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0024_mail_draft_transfer.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0025_mail_history.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0026_mail_optout_snapshot.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0027_account_pause.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0028_mail_provider.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0029_mail_welcome.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0030_mail_checkout.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0031_mail_preferences.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0032_stock_video.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0033_artwork_engines.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0034_owner_ai_keys.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0035_owner_discovery_keys.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0036_cloud_consent_recovery.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0037_account_retirement.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0038_retention.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0039_woo_auto_visits.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0040_site_reports.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0041_site_auto_reports.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0042_mail_hourly_pacing.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0043_legacy_optout_bridge.sql',import.meta.url),'utf8'));sqlite.exec(await readFile(new URL('../migrations/0044_legacy_auto_optouts.sql',import.meta.url),'utf8'));
 const r2=new Map(),bufferCalls=[],bufferPosts=new Map(),mailCalls=[],websiteCalls=[],wooCalls=[],behavior={unknown:false,rejected:false,uploadFailure:false,metricsUnavailable:false,mailUnknown:false,mailRejected:false};
 const env={ACCESS_TEAM_DOMAIN:team,ACCESS_AUD:aud,STUDIO_CREDENTIAL_KEY:'11'.repeat(32),
 DB:{prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...args){return {async first(){return stmt.get(...args)||null},async all(){return {results:stmt.all(...args)}},async run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}}}}}}},
 MEDIA:{async put(k,bytes,options){r2.set(k,{bytes:Buffer.from(bytes),mime:options?.httpMetadata?.contentType||''});},async get(k,options){const r=r2.get(k);if(!r)return null;const range=options?.range,b=range?r.bytes.subarray(range.offset,range.offset+range.length):r.bytes;return {body:new Uint8Array(b),size:r.bytes.length,arrayBuffer:async()=>Uint8Array.from(b).buffer};},async delete(keys){if(behavior.mediaDeleteUncertain)throw Error('fixture deletion unavailable');for(const k of Array.isArray(keys)?keys:[keys])r2.delete(k);}},
 ASSETS:{async fetch(req){const url=new URL(req.url);try{const contents=await readFile(new URL('../dist'+url.pathname,import.meta.url));return new Response(contents,{headers:{'content-type':url.pathname.endsWith('.js')?'application/javascript':url.pathname.endsWith('.css')?'text/css':url.pathname.endsWith('.svg')?'image/svg+xml':url.pathname.endsWith('.png')?'image/png':'application/json'}});}catch{return new Response('Not found',{status:404})}}}
 };
 const bufferFetch=async(url,init)=>{
  if(init.method!=='POST'||init.redirect!=='error')throw Error('Unexpected provider request');
  if(url==='https://uploads.buffer.com/uploads'){bufferCalls.push({query:'upload',key:init.headers.Authorization});if(behavior.uploadFailure)return Response.json({error:'fixture failure'},{status:403});return Response.json({id:'fixture-asset-'+bufferCalls.length,status:'ready',type:Buffer.from(init.headers['Upload-Metadata'].split(',')[0].split(' ')[1],'base64').toString().match(/\.(mp4|webm)$/)?'video':'image'},{status:201});}
  if(url!=='https://api.buffer.com')throw Error('Unexpected provider request');
  const query=JSON.parse(init.body).query,key=init.headers.Authorization;bufferCalls.push({query,key});
  if(query.includes('mutation')){
   if(env.STUDIO_ENABLE_BUFFER_PUBLISHING!=='yes')throw Error('Publishing fixture not enabled');
   const input=JSON.parse(init.body).variables.input;
   if(behavior.rejected)return Response.json({data:{createPost:{message:'Fixture rejected'}}});
   const post={id:'fixture-post-'+(bufferPosts.size+1),channelId:input.channelId,text:input.text,dueAt:input.dueAt||'2027-01-01T12:00:00Z',status:'scheduled',assets:[{id:(input.assets[0].image||input.assets[0].video).id}],schedulingType:'automatic'};
   bufferPosts.set(post.id,post);if(behavior.unknown)throw Error('Fixture response lost after creation');
   return Response.json({data:{createPost:{post}}});
  }
  if(query.includes('post(input:')){const match=query.match(/id: "([^"]+)"/);if(query.includes('metricsUpdatedAt')&&behavior.metricsUnavailable)return Response.json({errors:[{extensions:{code:'GRAPHQL_VALIDATION_FAILED'}}]});return Response.json({data:{post:bufferPosts.get(match?.[1])||null}});}
  if(query.includes('posts(first:')){const ids=JSON.parse(query.match(/channelIds: (\[[^\]]+\])/)[1]);return Response.json({data:{posts:{edges:[...bufferPosts.values()].filter(p=>p.status==='scheduled'&&ids.includes(p.channelId)).map(p=>({node:{channelId:p.channelId,dueAt:p.dueAt}})),pageInfo:{hasNextPage:false,endCursor:null}}}});}
  if(key!=='Bearer fixture-buffer-alice'&&key!=='Bearer fixture-buffer-bob')return Response.json({error:'Invalid key'},{status:401});
  if(query.includes('account { organizations'))return Response.json({data:{account:{organizations:[{id:'fixture-org',name:'Fixture workspace'}]}}});
  if(query.includes('channels(input:')&&query.includes('fixture-org'))return Response.json({data:{channels:[{id:'fixture-fb',name:'Fixture Facebook',service:'facebook',type:'page',hasActiveMemberDevice:false,metadata:null},{id:'fixture-ig',name:'Fixture Instagram',service:'instagram',type:'business',hasActiveMemberDevice:true,metadata:{defaultToReminders:false}},{id:'fixture-tt',name:'Fixture TikTok',service:'tiktok',type:'business',hasActiveMemberDevice:true,metadata:{defaultToReminders:false}}]}});
  throw Error('Unexpected Buffer query');
 };
 const mailFetch=async(url,init)=>{
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify')return Response.json({success:init.body.get('response')==='fixture-turnstile-token',hostname:'studio.example.test'});
  if(url==='https://api.forwardemail.net/v1/emails'){
   if(init.method!=='POST'||init.redirect!=='error'||init.headers.Authorization!=='Basic '+Buffer.from('studio@fixture.example.test:fixture-forward-password').toString('base64'))return Response.json({message:'fixture rejection'},{status:401});
   const payload=JSON.parse(init.body);mailCalls.push({payload,provider:'forwardemail'});
   if(behavior.mailUnknown)throw Error('fixture unknown outcome');if(behavior.mailRejected)return Response.json({error:'fixture rejected'},{status:422});
   return Response.json({id:'fixture-forward-'+mailCalls.length,status:'queued'},{status:202});
  }
  if(url!=='https://api.resend.com/emails'||init.method!=='POST'||init.redirect!=='error')throw Error('Unexpected mail request');
  if(init.headers.Authorization!=='Bearer re_fixture_key_123456')return Response.json({message:'fixture rejection'},{status:401});
  const payload=JSON.parse(init.body);mailCalls.push({payload,key:init.headers['Idempotency-Key']});if(behavior.mailUnknown)throw Error('fixture unknown outcome');if(behavior.mailRejected)return Response.json({error:'fixture rejection'},{status:422});return Response.json({id:'fixture-email-'+mailCalls.length});
 };
 const websiteFetch=async(value,init)=>{
  const u=new URL(value);if(!['gardencentre.example.test','cafe.example.test'].includes(u.hostname)||init.method!=='GET'||init.redirect!=='error'||init.headers.Authorization||init.headers.Cookie)throw Error('Unexpected public website request');
  websiteCalls.push({url:u.href,method:init.method,redirect:init.redirect});
  if(behavior.websiteRedirect)return new Response('',{status:302,headers:{Location:'https://unapproved.example.test/'}});
  if(behavior.websiteOversize)return new Response('x'.repeat(525000),{headers:{'Content-Type':'application/json'}});
  const path=u.searchParams.get('rest_route')||u.pathname;
  if(path==='/wp-json/dtr-studio/v1/legacy-optouts'){
   if(!behavior.optoutKey||init.headers['X-DTR-Optout-Key']!==behavior.optoutKey)return Response.json({message:'Invalid opt-out key'},{status:403});
   return Response.json({...behavior.optoutSnapshot,challenge:behavior.optoutWrongChallenge?'0'.repeat(32):u.searchParams.get('challenge')});
  }
  if(path==='/wp-json/dtr-studio/v1/visits'){
   if(!behavior.siteReportKey||init.headers['X-DTR-Report-Key']!==behavior.siteReportKey)return Response.json({message:'Invalid reporting key'},{status:403});
   const days=Number(u.searchParams.get('days')),tag=u.searchParams.get('tag'),source=u.searchParams.get('source'),day=new Date().toISOString().slice(0,10),offset=n=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
   return Response.json({tag:behavior.siteReportWrongTag?'dtrms-'+'0'.repeat(32):tag,source,days,from:offset(-days),to:offset(-1),previousFrom:offset(-days*2),previousTo:offset(-days-1),requests:8,previousRequests:3,trackingSince:offset(-70),timezone:'Europe/London',checkedAt:new Date().toISOString(),private_field:'never-return'});
  }

  if(path==='/wp-json/')return Response.json({name:behavior.brandWrongHome?'Other business':'Fixture website name',home:behavior.brandWrongHome?'https://unapproved.example.test/':u.origin+'/',site_logo:behavior.brandIconOnly?0:21,site_icon_url:u.origin+'/wp-content/uploads/site-icon.png',private_field:'never-return'});
  if(path==='/wp-json/wp/v2/media/21')return Response.json({id:21,status:behavior.brandPrivate?'private':'inherit',media_type:'image',mime_type:'image/png',source_url:behavior.brandWrongImage?'https://unapproved.example.test/wp-content/uploads/logo.png':u.origin+'/wp-content/uploads/logo.png'});
  if(path.startsWith('/wp-content/uploads/'))return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV/0AAAAASUVORK5CYII=','base64'),{headers:{'Content-Type':behavior.artworkBad?'image/svg+xml':'image/png'}});
  if(path.endsWith('/products')){
   const slug=u.searchParams.get('slug'),p=Number(slug?.match(/^fixture-(\d+)$/)?.[1]||u.searchParams.get('page')||1),name=slug&&!/^fixture-\d+$/.test(slug)?slug:'Fixture product page '+p;
   const row={id:p,name,permalink:u.origin+'/product/'+(slug||'fixture-'+p)+'/',short_description:'Public item',is_in_stock:[1,6].includes(p)&&!behavior.shopOutOfStock,is_purchasable:[1,6].includes(p),is_password_protected:false,has_options:false,on_sale:p===1&&!behavior.shopSaleEnded,images:[{src:u.origin+'/wp-content/uploads/fixture-'+p+'.png',thumbnail:u.origin+'/wp-content/uploads/fixture-'+p+'.png'}]};
   const additional=u.searchParams.has('stock_status[]')&&!slug?[{...row,id:3,name:'Variable product',permalink:u.origin+'/product/variable/',has_options:true},{...row,id:4,name:'Protected product',permalink:u.origin+'/product/protected/',is_password_protected:true},{...row,id:5,name:'Unknown stock',permalink:u.origin+'/product/unknown/',is_in_stock:undefined},{...row,id:6,name:'Fixture product page 6',permalink:u.origin+'/product/fixture-6/',is_in_stock:true,is_purchasable:true,on_sale:false}]:[];
   return Response.json([row,...additional,{id:99,name:'Wrong host',permalink:'https://unapproved.example.test/product/secret/'}],{headers:{'X-WP-TotalPages':'2'}});
  }
  if(path.endsWith('/pages')){
   const slug=u.searchParams.get('slug')||'menu';return Response.json([{id:1,status:'publish',title:{rendered:'Menu and services'},link:u.origin+'/'+slug+'/',excerpt:{rendered:'Public menu',protected:false},_embedded:{'wp:featuredmedia':[{source_url:u.origin+'/wp-content/uploads/menu.png'}]}},{id:2,status:'private',title:{rendered:'Private data'},link:u.origin+'/private/'},{id:3,status:'publish',title:{rendered:'Protected'},link:u.origin+'/protected/',excerpt:{protected:true}},{id:4,status:'publish',title:{rendered:'Account page'},link:u.origin+'/my-account/'}]);
  }
  if(path.endsWith('/posts'))return Response.json([]);
  if(path.endsWith('/public-events'))return Response.json([{id:1,status:'publish',title:{rendered:'Public event'},link:u.origin+'/event/public-event/',excerpt:{rendered:'Public event'}}]);
  return Response.json({message:'Not found'},{status:404});
 };
 const wooFetch=async(value,init)=>{
  const u=new URL(value),base='/wp-json/wc/v3/';
  if(!['gardencentre.example.test','cafe.example.test'].includes(u.hostname)||init.method!=='GET'||init.redirect!=='error'||!u.pathname.startsWith(base)||u.searchParams.has('consumer_key')||u.searchParams.has('consumer_secret'))throw Error('Unexpected private Woo request');
  const path=u.pathname.slice(base.length),authorized=init.headers.Authorization==='Basic '+btoa('ck_'+'a'.repeat(40)+':cs_'+'b'.repeat(40));
  wooCalls.push({url:u.href,path,method:init.method,authorized,redirect:init.redirect});
  if(!authorized||behavior.wooRejected)return Response.json({message:'Private provider error'}, {status:401});
  if(behavior.wooRedirect)return new Response('',{status:302,headers:{Location:'https://unapproved.example.test/'}});
  const visible={id:11,name:'Visible private catalogue item',type:'simple',status:'publish',catalog_visibility:'visible',stock_status:'instock',purchasable:true,price:'12.50',on_sale:false,variations:[],secret_field:'never returned'};
  const hidden={id:12,name:'Hidden variable item',type:'variable',status:'publish',catalog_visibility:'hidden',stock_status:'instock',purchasable:true,price:'15.00',on_sale:false,variations:[21,22]};
  if(path==='products'&&u.searchParams.get('per_page')==='1')return Response.json([{id:11}]);
  if(path==='products')return Response.json([visible,hidden,{...visible,id:13,status:'private',name:'Private draft must not appear'}],{headers:{'X-WP-TotalPages':'2'}});
  if(path==='products/12')return Response.json(hidden);
  if(path==='products/1'||path==='products/6'){const id=Number(path.split('/')[1]);return Response.json({...visible,id,name:'Fixture product page '+id,permalink:u.origin+'/product/fixture-'+id+'/'});}
  if(path==='products/12/variations')return Response.json([{id:21,status:'publish',stock_status:'instock',purchasable:true,price:'15.00',attributes:[{name:'Size',option:'Small'}]},{id:22,status:'publish',stock_status:'outofstock',purchasable:false,price:'15.00',attributes:[{name:'Size',option:'Large'}]},{id:23,status:'private',price:'1'}],{headers:{'X-WP-TotalPages':'1'}});
  if(path==='dtr-studio-visits'){
   if(behavior.wooVisitsUnavailable)return Response.json({message:'Unavailable'},{status:403});
   const days=Number(u.searchParams.get('days')),tag=u.searchParams.get('tag'),source=u.searchParams.get('source'),day=new Date().toISOString().slice(0,10),offset=n=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
   return Response.json({tag:behavior.wooVisitsWrongTag?'dtrms-'+'0'.repeat(32):tag,source,days,from:offset(-days),to:offset(-1),previousFrom:offset(-days*2),previousTo:offset(-days-1),requests:behavior.wooVisitsNew?null:13,previousRequests:behavior.wooVisitsNew?null:4,trackingSince:offset(behavior.wooVisitsNew?-1:-61),timezone:'Europe/London',checkedAt:new Date().toISOString(),customer_email:'must-not-return@example.test'});
  }
  if(path==='dtr-studio-attribution'){
   if(behavior.wooTrackingUnavailable)return Response.json({message:'Unavailable'},{status:409});
   const days=Number(u.searchParams.get('days')),tag=u.searchParams.get('tag'),source=u.searchParams.get('source'),day=new Date().toISOString().slice(0,10),offset=n=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
   return Response.json({tag:behavior.wooTrackingWrongTag?'dtrms-'+'0'.repeat(32):tag,source,days,from:offset(-days),to:offset(-1),previousFrom:offset(-days*2),previousTo:offset(-days-1),paidOrders:source==='all'?3:1,previousPaidOrders:1,timezone:'Europe/London',checkedAt:new Date().toISOString(),customer_email:'must-not-return@example.test'});
  }
  if(path==='reports/sales'){const prior=u.searchParams.get('date_min')===new Date(Date.now()-14*86400000).toISOString().slice(0,10);return Response.json(prior&&behavior.wooPreviousMissing?[]:[{total_sales:prior?'70.00':'102.00',net_sales:prior?'50.00':'80.00',total_orders:prior?2:3,total_items:prior?3:5,customer_email:'must-not-return@example.test'}]);}
  if(path==='reports/top_sellers')return Response.json([{title:'Fixture product page 6',product_id:6,quantity:9,customer_email:'private@example.test'},{title:'Hidden variable item',product_id:12,quantity:5},{title:'Fixture product page 1',product_id:1,quantity:3},{title:'Duplicate',product_id:6,quantity:2}]);
  return Response.json({message:'Fixture not found'},{status:404});
 };
 const aiCalls=[];
 const aiFetch=async(value,init)=>{
  const u=new URL(value),p=u.hostname==='generativelanguage.googleapis.com'?'gemini':u.hostname==='api.groq.com'?'groq':'';
  if(u.hostname==='gen.pollinations.ai'){
   if(init.method!=='GET'||init.redirect!=='error'||!init.headers.Authorization?.startsWith('Bearer sk_'))throw Error('Unexpected artwork request');
   aiCalls.push({provider:'pollinations',path:u.pathname,query:u.search,personal:init.headers.Authorization.includes('fixture_personal')});
   if(u.pathname==='/image/models')return Response.json(behavior.pollNotFree?[]:[{name:'black-forest-labs/flux.1-schnell',required_safety:[]}]);
   if(u.pathname.startsWith('/image/')&&u.searchParams.get('model')==='black-forest-labs/flux.1-schnell')return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2UAAAAASUVORK5CYII=','base64'),{headers:{'Content-Type':'image/png'}});
   throw Error('Unexpected artwork route');
  }
  if(p&&init.method==='GET'&&init.redirect==='error'){
   aiCalls.push({provider:p,metadata:true,path:u.pathname});
   if(behavior.ownerAIUnavailable)return Response.json({error:'fixture unavailable'},{status:403});
   const model=decodeURIComponent(u.pathname.split('/models/')[1]||'');
   return Response.json(p==='gemini'?{name:'models/'+model,supportedGenerationMethods:['generateContent']}:{id:model,object:'model'});
  }
  if(!p||init.method!=='POST'||init.redirect!=='error'||u.search)throw Error('Unexpected AI request');
  const body=JSON.parse(init.body);aiCalls.push({provider:p,body,personal:init.headers?.Authorization==='Bearer gsk_fixture_personal_key'||init.headers?.['x-goog-api-key']==='AIza_fixture_personal_key'});
  if(behavior.aiUnknown===p)throw Error('synthetic timeout with private provider error');
  if(behavior.aiRate===p)return Response.json({error:'private error'},{status:429});
  if(behavior.aiBlocked===p)return Response.json(p==='gemini'?{promptFeedback:{blockReason:'SAFETY'}}:{choices:[{finish_reason:'content_filter',message:{}}]});
  const text='Discover our garden centre and explore the spring planting ideas.';
  return Response.json(p==='gemini'?{candidates:[{finishReason:'STOP',content:{parts:[{text:'private reasoning',thought:true},{text}]}}]}:{choices:[{finish_reason:'stop',message:{content:text}}]});
 };
 const discoveryCalls=[];
 const discoveryFetch=async(value,init)=>{
  const u=new URL(value);if(init.redirect!=='error')throw Error('unexpected redirect policy');
  discoveryCalls.push({url:u.href,method:init.method,body:init.body?JSON.parse(init.body):null,personal:!!init.headers?.Authorization?.includes('fixture-personal')});
  if(behavior.discoveryFailed)return Response.json({message:'fixture secret error'},{status:429});
  if(u.hostname==='api.tavily.com'&&init.method==='POST')return Response.json({results:[{url:'https://www.youtube.com/channel/fixture',title:'Fixture garden channel',content:'Gardening tips. private@example.test'},{url:'https://unrelated.example.com/',title:'Other source',content:'Other snippet'},{url:'http://127.0.0.1/',title:'Private host',content:'not public'}]});
  const item={id:321,url:'https://www.pexels.com/photo/fixture-garden-321/',photographer:'Fixture photographer',alt:'Garden background',src:{medium:'https://images.pexels.com/photos/321/pexels-photo-321.png',large:'https://images.pexels.com/photos/321/pexels-photo-321.png'}};
  const video={id:456,url:'https://www.pexels.com/video/fixture-garden-456/',duration:9,image:'https://images.pexels.com/videos/456/preview.jpg',user:{name:'Fixture filmmaker'},video_files:[{id:1,width:360,height:640,file_type:'video/mp4',link:'https://videos.pexels.com/video-files/456/clip.mp4'}]};
  if(u.hostname==='api.pexels.com'&&u.pathname==='/v1/videos/search')return Response.json({videos:[video,{...video,id:457,url:'https://www.pexels.com/video/wrong-457/',video_files:[{...video.video_files[0],link:'https://evil.example.com/file.mp4'}]}]});
  if(u.hostname==='api.pexels.com'&&u.pathname==='/v1/videos/videos/456')return Response.json(behavior.videoChanged?{...video,user:{name:'Other person'}}:video);
  if(u.hostname==='videos.pexels.com'&&u.pathname==='/video-files/456/clip.mp4')return new Response(behavior.videoBad?Buffer.from('not real video'):Buffer.concat([Buffer.from([0,0,0,24]),Buffer.from('ftypisom'),Buffer.alloc(24)]),{headers:{'Content-Type':'video/mp4'}});
  if(u.hostname==='api.pexels.com'&&u.pathname==='/v1/curated')return Response.json({photos:[item]});
  if(u.hostname==='api.pexels.com'&&u.pathname==='/v1/search')return Response.json({photos:[item,{...item,id:322,src:{medium:'https://evil.example.com/',large:'https://evil.example.com/'}}]});
  if(u.hostname==='api.pexels.com'&&u.pathname==='/v1/photos/321')return Response.json(item);
  if(u.hostname==='images.pexels.com'&&u.pathname==='/photos/321/pexels-photo-321.png')return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2UAAAAASUVORK5CYII=','base64'),{headers:{'Content-Type':'image/png'}});
  throw Error('Unexpected fixture discovery call');
 };
 const worker=createWorker({bufferFetch,mailFetch,websiteFetch,wooFetch,aiFetch,discoveryFetch,verify:(r,e)=>authenticate(r,e,async url=>{if(url!==team+'/cdn-cgi/access/certs')throw Error('Unexpected JWKS request');return Response.json({keys:[jwk]});})});
 return {env,worker,sqlite,r2,bufferCalls,bufferPosts,mailCalls,websiteCalls,wooCalls,aiCalls,discoveryCalls,behavior};
}
export async function server(){
 const h=await harness();
 const node=createServer(async(req,res)=>{
  try{
   const body=[];for await(const chunk of req)body.push(chunk);
   const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(req.method!=='GET'&&req.method!=='HEAD'?{body:Buffer.concat(body)}:{})});
   const response=await h.worker.fetch(request,h.env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Fixture server error');}
 });
 await new Promise(resolve=>node.listen(0,'127.0.0.1',resolve));
 return {...h,origin:'http://127.0.0.1:'+node.address().port,close:()=>new Promise(resolve=>node.close(resolve))};
}
