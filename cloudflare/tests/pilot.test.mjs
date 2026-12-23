import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validatePilot} from '../pilot-preflight.mjs';
import {harness,token} from './harness.mjs';
const template=JSON.parse(await readFile(new URL('../wrangler.pilot.json',import.meta.url),'utf8'));
const host='studio-pilot.example.test';
const ready=()=>{const c=structuredClone(template);c.d1_databases[0].database_id='12345678-1234-1234-1234-123456789abc';Object.assign(c.vars,{ACCESS_TEAM_DOMAIN:'https://example.cloudflareaccess.com',ACCESS_AUD:'a'.repeat(64),STUDIO_PILOT_HOST:host});c.routes=[{pattern:host,custom_domain:true}];return c;};
test('pilot template is safe but not deployable; configured pilot must be isolated',()=>{
 assert.deepEqual(validatePilot(template,{template:true}),[]);
 assert.ok(validatePilot(template).length);
 assert.deepEqual(validatePilot(ready()),[]);
 for(const mutate of [
 c=>c.workers_dev=true,c=>c.preview_urls=true,c=>c.name='dtr-marketing-studio-cloud',
 c=>c.triggers.crons.push('* * * * *'),c=>c.r2_buckets[0].bucket_name='dtr-marketing-studio-private-media',
 c=>c.d1_databases[0].database_name='dtr-marketing-studio-cloud',c=>c.d1_databases[0].database_id=template.d1_databases[0].database_id,
 c=>c.vars.STUDIO_ENABLE_EMAIL_DELIVERY='yes',c=>c.vars.STUDIO_ENABLE_FORWARD_EMAIL='yes',c=>c.vars.STUDIO_ENABLE_WORKERS_AI='yes',c=>c.vars.STUDIO_ENABLE_GEMINI='yes',c=>c.vars.STUDIO_ENABLE_GROQ='yes',
 c=>c.vars.STUDIO_CREDENTIAL_KEY='a'.repeat(64),c=>c.vars.ACCESS_AUD='',c=>c.vars.ACCESS_TEAM_DOMAIN='https://example.org',
 c=>c.routes.push({pattern:'example.org',custom_domain:true}),c=>c.routes[0].pattern='example.org',
 c=>c.ai={binding:'AI'},c=>c.env={production:{}},c=>c.vars.STUDIO_PUBLIC_WEBSITE_HOSTS='example.org'
 ]){const c=ready();mutate(c);assert.ok(validatePilot(c).length);}
});
test('pilot runtime refuses wrong hostname, public routes, configured credentials and scheduled work',async()=>{
 const h=await harness(),jwt=await token('alice');
 delete h.env.STUDIO_CREDENTIAL_KEY;
 delete h.env.AI;
 const env={...h.env,...template.vars,ACCESS_TEAM_DOMAIN:h.env.ACCESS_TEAM_DOMAIN,ACCESS_AUD:h.env.ACCESS_AUD,STUDIO_PILOT_HOST:host};
 const get=(path='/',e=env,site=host,auth=jwt)=>h.worker.fetch(new Request('https://'+site+path,{headers:auth?{'cf-access-jwt-assertion':auth}:{}}),e);
 assert.equal((await get()).status,200);
 assert.equal((await get('/',env,host,'')).status,401);
 assert.equal((await get('/',env,'another.example.test')).status,503);
 assert.equal((await get('/',{...env,STUDIO_ENABLE_EMAIL_DELIVERY:'yes'})).status,503);
 assert.equal((await get('/',{...env,STUDIO_CREDENTIAL_KEY:'a'.repeat(64)})).status,503);
 assert.equal((await get('/',{...env,STUDIO_GEMINI_KEY:'fixture-secret-key'})).status,503);
 for(const path of ['/subscribe/test','/confirm/test','/unsubscribe/test','/mail-webhook/test','/preferences/test','/preferences-confirm/test','/checkout-signup/test'])assert.equal((await get(path)).status,404);
 // A scheduled invocation must do nothing even without any database or provider bindings.
 for(const cron of template.triggers.crons.concat(['17 * * * *','*/5 * * * *']))await h.worker.scheduled({cron},{STUDIO_PILOT:'yes'});
 h.sqlite.close();
});

test('guided pilot configuration only produces validated non-overwriting local files',async()=>{
 const {createPilotConfig,writePilotConfig}=await import('../pilot-configure.mjs');
 const {mkdtemp,readFile,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const valid={host,team:'https://example.cloudflareaccess.com',audience:'a'.repeat(64),database:'12345678-1234-1234-1234-123456789abc'};
 const c=createPilotConfig(valid);assert.deepEqual(c,ready());
 assert.throws(()=>createPilotConfig({...valid,host:'studio.example.test'}),/dedicated/);
 const dir=await mkdtemp(join(tmpdir(),'studio-pilot-fixture-')),path=join(dir,'pilot.json');
 try{await writePilotConfig(c,path);assert.deepEqual(JSON.parse(await readFile(path,'utf8')),c);await assert.rejects(writePilotConfig(c,path),{code:'EEXIST'});assert.deepEqual(JSON.parse(await readFile(path,'utf8')),c);}finally{await rm(dir,{recursive:true,force:true});}
});

test('authenticated pilot readiness detects incomplete schema and bindings without creating account or data',async()=>{
 const {requiredSchema}=await import('../src/pilot-readiness.mjs'),{readdir}=await import('node:fs/promises');
 // Keep schema checks current as migrations add tables/views/guards.
 const actual=new Set();
 for(const filename of await readdir(new URL('../migrations/',import.meta.url)))if(filename.endsWith('.sql')){
  const sql=await readFile(new URL('../migrations/'+filename,import.meta.url),'utf8');
  for(const [,type,name] of sql.matchAll(/^CREATE (TABLE|VIEW|TRIGGER) (?:IF NOT EXISTS )?([a-zA-Z0-9_]+)/gm))actual.add(type.toLowerCase()+':'+name);
 }
 assert.deepEqual(requiredSchema,[...actual].sort());
 const h=await harness(),jwt=await token('pilot-check-owner');delete h.env.STUDIO_CREDENTIAL_KEY;delete h.env.AI;
 const env={...h.env,...template.vars,ACCESS_TEAM_DOMAIN:h.env.ACCESS_TEAM_DOMAIN,ACCESS_AUD:h.env.ACCESS_AUD,STUDIO_PILOT_HOST:host};
 const get=(path,e=env,auth=jwt)=>h.worker.fetch(new Request('https://'+host+path,{headers:auth?{'cf-access-jwt-assertion':auth}:{}}),e);
 assert.equal((await get('/pilot-check',env,'')).status,401);
 assert.equal((await get('/pilot-check',{...env,STUDIO_PILOT:'no'})).status,404);
 const res=await get('/pilot-check');assert.equal(res.status,200,await res.clone().text());const html=await res.text();assert.match(html,/Read-only checks passed/);assert.match(html,/5 of 5 checks passed/);assert.match(html,/Guided first test/);assert.match(res.headers.get('cache-control'),/no-store/);
 assert.equal(h.sqlite.prepare('SELECT COUNT(*) n FROM studio_users').get().n,0);assert.equal(h.r2.size,0);
 const broken=await get('/pilot-check',{...env,MEDIA:undefined});assert.equal(broken.status,503);assert.match(await broken.text(),/Check · Private media binding/);
 h.sqlite.exec('DROP TRIGGER account_pause_guard_mail_campaigns_insert');
 const incomplete=await get('/pilot-check');assert.equal(incomplete.status,503);assert.match(await incomplete.text(),/Required schema objects missing: 1/);
 assert.equal(h.sqlite.prepare('SELECT COUNT(*) n FROM studio_users').get().n,0);assert.equal(h.mailCalls.length,0);assert.equal(h.bufferCalls.length,0);h.sqlite.close();
});
