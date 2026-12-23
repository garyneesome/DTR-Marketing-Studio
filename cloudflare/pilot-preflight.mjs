import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { pilotHost,pilotSafe } from './src/pilot.mjs';
const zero='00000000-0000-0000-0000-000000000000';
const base=JSON.parse(await readFile(new URL('./wrangler.pilot.json',import.meta.url),'utf8'));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validatePilot(c,{template=false}={}){
 const issues=[],check=(condition,message)=>{if(!condition)issues.push(message);};
 if(!c||typeof c!=='object'||Array.isArray(c))return ['Expected a JSON configuration object.'];
 const allowed=new Set([...Object.keys(base),'routes']);
 check(Object.keys(c).every(k=>allowed.has(k)),'Unexpected configuration field (bindings, overrides or secrets are not allowed).');
 check(c.name==='dtr-marketing-studio-pilot','Use the dedicated pilot Worker name.');
 for(const k of ['main','compatibility_date','build','assets','r2_buckets'])check(same(c[k],base[k]),'Unexpected '+k+'; copy the pilot template.');
 check(c.workers_dev===false&&c.preview_urls===false,'Disable workers.dev and preview URLs.');
 check(same(c.triggers,{crons:[]}),'Pilot cron triggers must be empty.');
 const v=c.vars||{};
 check(Object.keys(v).every(k=>Object.hasOwn(base.vars,k)),'Unexpected environment variable; do not put credentials in this file.');
 check(v.STUDIO_PILOT==='yes'&&pilotSafe(v),'Pilot mode must be enabled with every optional integration off and public settings empty.');
 const d=c.d1_databases?.[0];
 check(Array.isArray(c.d1_databases)&&c.d1_databases.length===1&&d?.binding==='DB'&&d?.database_name==='dtr-marketing-studio-pilot'&&d?.migrations_dir==='migrations'&&Object.keys(d).length===4,'Use only the dedicated pilot D1 binding.');
 if(template){
  check(d?.database_id===zero&&!v.ACCESS_TEAM_DOMAIN&&!v.ACCESS_AUD&&!v.STUDIO_PILOT_HOST&&c.routes===undefined,'Template must not contain account-specific values or routes.');
 }else{
  check(typeof d?.database_id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(d.database_id)&&d.database_id!==zero,'Supply the new pilot D1 UUID.');
  check(/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(v.ACCESS_TEAM_DOMAIN||'')&&/^[a-f0-9]{64}$/i.test(v.ACCESS_AUD||'')&&!/^0+$/.test(v.ACCESS_AUD||''),'Supply the pilot Access team URL and audience tag.');
  check(pilotHost(v.STUDIO_PILOT_HOST)&&same(c.routes,[{pattern:v.STUDIO_PILOT_HOST,custom_domain:true}]),'Use one dedicated studio-pilot custom hostname matching STUDIO_PILOT_HOST.');
 }
 return issues;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const template=process.argv[2]==='--template';
 const path=template?new URL('./wrangler.pilot.json',import.meta.url):process.argv[2];
 if(!path){console.error('Usage: node pilot-preflight.mjs <local-pilot.json> or --template');process.exitCode=1;}
 else try{
  const issues=validatePilot(JSON.parse(await readFile(path,'utf8')),{template});
  if(issues.length){console.error(issues.map(x=>'• '+x).join('\n'));process.exitCode=1;}
  else console.log(template?'Safe unconfigured pilot template.':'Local pilot configuration passed. Verify the actual Access policy, private bucket and database in Cloudflare before deployment.');
 }catch{console.error('Could not read valid JSON from pilot configuration.');process.exitCode=1;}
}
