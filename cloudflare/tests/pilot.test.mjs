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
 c=>c.vars.STUDIO_ENABLE_EMAIL_DELIVERY='yes',c=>c.vars.STUDIO_ENABLE_WORKERS_AI='yes',c=>c.vars.STUDIO_ENABLE_GEMINI='yes',c=>c.vars.STUDIO_ENABLE_GROQ='yes',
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
 for(const path of ['/subscribe/test','/confirm/test','/unsubscribe/test','/mail-webhook/test'])assert.equal((await get(path)).status,404);
 // A scheduled invocation must do nothing even without any database or provider bindings.
 for(const cron of template.triggers.crons.concat(['17 * * * *','*/5 * * * *']))await h.worker.scheduled({cron},{STUDIO_PILOT:'yes'});
 h.sqlite.close();
});
