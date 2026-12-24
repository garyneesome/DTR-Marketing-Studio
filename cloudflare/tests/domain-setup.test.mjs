import test from 'node:test';
import assert from 'node:assert/strict';
import {zoneFor,inspectDomain,guidance,checkAccess,registrars} from '../domain-setup.mjs';
const host='studio-pilot.example.co.uk',zone='example.co.uk',team='https://example.cloudflareaccess.com';
function fixture(entries={}){
 return {async resolve(name,type){
  const key=name+' '+type;
  const value=Object.hasOwn(entries,key)?entries[key]:key===zone+' NS'?['one.ns.cloudflare.com.','two.ns.cloudflare.com.']:null;
  if(value instanceof Error)throw value;
  if(value===null)throw Object.assign(Error('missing'),{code:'ENODATA'});
  return value;
 }};
}
test('domain wizard validates exact isolated hostname and does not guess public suffixes',()=>{
 assert.equal(zoneFor(host),zone);
 for(const bad of ['example.co.uk','https://'+host,host+'/path','studio-pilot.local','studio-pilot.example.workers.dev','studio-pilot.'+'a'.repeat(64)+'.test'])assert.throws(()=>zoneFor(bad));
});
test('active standard Cloudflare DNS skips registrar changes, reports existing site and mail',async()=>{
 const r=await inspectDomain(host,fixture({[zone+' A']:['192.0.2.1'],[zone+' MX']:[{exchange:'mail.example.co.uk'}],['_dmarc.'+zone+' TXT']:[['v=DMARC1']]}));
 assert.equal(r.ready,true);assert.equal(r.zoneState,'cloudflare');assert.deepEqual(r.conflicts,[]);
 const g=guidance(r,'1');assert.match(g,/No registrar changes needed/);assert.match(g,/MX found/);assert.match(g,/do not add a placeholder/);assert.doesNotMatch(g,/Custom DNS/);
});
test('external registrar guidance is personalised and blocks setup, preserves existing DNS',async()=>{
 const r=await inspectDomain(host,fixture({[zone+' NS']:['ns1.example.net','ns2.example.net']}));
 assert.equal(r.ready,false);assert.equal(r.zoneState,'other');
 for(const [key,reg] of Object.entries(registrars)){
  const g=guidance(r,key);assert.ok(g.includes(reg.steps));assert.ok(g.includes(reg.url));assert.match(g,/export and compare ALL/);assert.match(g,/DNSSEC/);
 }
});
test('existing hostname records and failed DNS checks do not pass readiness',async()=>{
 for(const type of ['A','AAAA','CNAME','MX','TXT','NS','CAA']){
  const r=await inspectDomain(host,fixture({[host+' '+type]:['fixture']}));
  assert.equal(r.ready,false);assert.ok(r.conflicts.includes(type));assert.match(guidance(r),/STOP/);
 }
 const error=Object.assign(Error('timeout'),{code:'ETIMEOUT'});
 for(const type of [host+' AAAA',zone+' NS']){
  const r=await inspectDomain(host,fixture({[type]:error}));assert.equal(r.ready,false);
 }
 const r=await inspectDomain(host,fixture({[zone+' NS']:null}));assert.equal(r.ready,false);assert.equal(r.zoneState,'missing');
});
test('post-deploy connection check requires exact signed-out Access redirects, with no credentials or following',async()=>{
 const resolver=fixture({[host+' A']:['192.0.2.2']});const calls=[];
 const ok=await checkAccess(host,team,{resolver,fetcher:async(url,opts)=>{
  calls.push(url);assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');
  return new Response(null,{status:302,headers:{location:team+'/cdn-cgi/access/login/'+host}});
 }});
 assert.equal(ok.ok,true);assert.deepEqual(calls,['https://'+host+'/','https://'+host+'/pilot-check']);
 for(const [status,location] of [[200,''],[401,''],[302,'https://other.cloudflareaccess.com/cdn-cgi/access/login/'+host],[302,team+'/elsewhere']]){
  assert.equal((await checkAccess(host,team,{resolver,fetcher:async()=>new Response(null,{status,headers:{location}})})).ok,false);
 }
 assert.equal((await checkAccess(host,team,{resolver:fixture(),fetcher:async()=>{throw Error('unexpected fetch');}})).ok,false);
 assert.equal((await checkAccess(host,team,{resolver,fetcher:async()=>{throw Error('TLS');}})).ok,false);
 await assert.rejects(checkAccess(host,'https://example.com',{resolver}),/team URL/);
});
