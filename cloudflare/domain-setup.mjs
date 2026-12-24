// Local installation guide only. Read public DNS, never write records, use registrar
// credentials or call Cloudflare management APIs. DNS presence is not ownership.
import {Resolver} from 'node:dns/promises';
import {createInterface} from 'node:readline/promises';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {pilotHost} from './src/pilot.mjs';
import {validatePilot} from './pilot-preflight.mjs';
const cfDocs='https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/';
const domainDocs='https://developers.cloudflare.com/workers/configuration/routing/custom-domains/';
export const registrars={
 '1':{name:'Namecheap',steps:'Domain List → Manage → Nameservers → Custom DNS.',url:'https://www.namecheap.com/support/knowledgebase/article.aspx/767/10/how-to-change-dns-for-a-domain/'},
 '2':{name:'GoDaddy',steps:'Domain Portfolio → select domain → DNS → Nameservers → Change → use your own nameservers.',url:'https://www.godaddy.com/help/change-my-domain-nameservers-664'},
 '3':{name:'IONOS',steps:'Domains & SSL → select domain → Name Servers → Use Custom Name Servers.',url:'https://www.ionos.co.uk/help/domains/using-your-own-name-servers/using-your-own-name-servers-for-a-domain/'},
 '4':{name:'Other / not sure',steps:'Find the registrar account that controls the domain registration, then its nameserver or delegation settings. Ask the registrar if you cannot find them.',url:cfDocs}
};
const missing=new Set(['ENODATA','ENOTFOUND','NXDOMAIN','NOTFOUND']);
const clean=host=>String(host||'').trim().toLowerCase().replace(/\.$/,'');
export function zoneFor(host){
 host=clean(host);
 if(!pilotHost(host)||host.length>253||host.split('.').some(part=>part.length>63))throw Error('Enter a new hostname like studio-pilot.your-domain.co.uk, without https:// or a path.');
 return host.slice('studio-pilot.'.length);
}
const present=r=>r.state==='present';
// Always require the dashboard check too, including wildcard and Worker routes.
const checkTypes=['A','AAAA','CNAME','MX','TXT','NS','CAA'];
export async function inspectDomain(host,resolver=new Resolver({timeout:3000,tries:2})){
 host=clean(host);const zone=zoneFor(host);
 async function record(name,type){
  try{const results=await resolver.resolve(name,type);return {state:results.length?'present':'absent',values:results};}
  catch(e){return {state:missing.has(e?.code)?'absent':'unknown',values:[]};}
 }
 async function records(name,list){return Object.fromEntries(await Promise.all(list.map(async type=>[type,await record(name,type)])));}
 const [root,www,target,dmarc]=await Promise.all([
  records(zone,['NS','A','AAAA','CNAME','MX','TXT']),records('www.'+zone,['A','AAAA','CNAME']),
  records(host,checkTypes),record('_dmarc.'+zone,'TXT')
 ]);
 const ns=root.NS.values.map(clean);
 const cloudflare=ns.length>0&&ns.every(name=>name.endsWith('.ns.cloudflare.com'));
 const conflicts=checkTypes.filter(type=>present(target[type]));
 const unknown=checkTypes.filter(type=>target[type].state==='unknown');
 // A public record does not prove which Cloudflare account owns the zone.
 const zoneState=root.NS.state==='unknown'?'unknown':root.NS.state==='absent'?'missing':cloudflare?'cloudflare':'other';
 return {host,zone,zoneState,nameservers:ns,conflicts,unknown,root,www,dmarc,
  ready:zoneState==='cloudflare'&&!conflicts.length&&!unknown.length};
}
export function guidance(report,registrar='4'){
 const format=(record)=>record.state==='present'?'found':record.state==='absent'?'not found':'could not check';
 const web=records=>['A','AAAA','CNAME'].map(t=>t+': '+format(records[t])).join(', ');
 const selected=registrars[registrar]||registrars['4'];
 const lines=[
  '\nDomain: '+report.zone+'\nRequested private hostname: '+report.host,
  'Public nameservers: '+(report.nameservers.join(', ')||'not confirmed'),
  'Existing website (root): '+web(report.root),
  'Existing website (www): '+web(report.www),
  'Mail records: MX '+format(report.root.MX)+', root TXT '+format(report.root.TXT)+', DMARC '+format(report.dmarc),
  'This is a limited DNS scan, not a full backup. Never replace or delete existing website, email, SPF, DKIM or verification records.'
 ];
 if(report.zoneState==='cloudflare')lines.push('Cloudflare nameservers detected. No registrar changes needed. Verify the domain is Active in the intended Cloudflare account.');
 else if(report.zoneState==='other')lines.push(
  'Standard Cloudflare nameservers not detected. If your domain uses custom Cloudflare nameservers, do not migrate it: check your Cloudflare account and use a standard active zone for this pilot. Use an already-active Cloudflare domain if possible.',
  'If you must move this domain: add it to Cloudflare first, export and compare ALL existing records with your current DNS provider, verify mail and websites, and follow DNSSEC guidance before changing delegation.',
  selected.name+': '+selected.steps,'Registrar guide: '+selected.url,
  'Copy ONLY the exact nameservers assigned to this zone by Cloudflare; do not guess. Change them yourself only after the migration review.',
  'Wait until Cloudflare shows Active and DNS checks agree, then rerun this guide. '+cfDocs
 );
 else lines.push('Nameservers not confirmed. Check the exact registered zone, network and current registrar; do not make changes or deploy on this result.');
 if(report.conflicts.length)lines.push('STOP: requested pilot hostname already has public DNS records ('+report.conflicts.join(', ')+'). Do not remove or replace them. Choose another unused Cloudflare domain.');
 if(report.unknown.length)lines.push('STOP: DNS checks incomplete ('+report.unknown.join(', ')+'). Retry from your own computer.');
 if(report.ready)lines.push('DNS looks suitable for a NEW pilot hostname. In the Cloudflare dashboard confirm it is unused, including wildcard DNS, existing Worker routes and Access apps. Cloudflare will create the custom domain record and certificate on deploy; do not add a placeholder A/CNAME.',domainDocs);
 return lines.join('\n');
}
// Signed-out HTTPS check only: no credentials, no following redirects,
// default certificate verification. Confirm Access app audience and allowed
// identities in Cloudflare and use /pilot-check after login.
export async function checkAccess(host,team,{resolver=new Resolver({timeout:3000,tries:2}),fetcher=fetch}={}){
 host=clean(host);zoneFor(host);
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(team))throw Error('Use the configured Cloudflare Access team URL.');
 const root=await inspectDomain(host,resolver);
 if(root.zoneState!=='cloudflare'||!root.conflicts.some(t=>t==='A'||t==='AAAA'||t==='CNAME'))return {ok:false,message:'DNS is not ready. Check the attached Worker Custom Domain and retry.'};
 const paths=['/','/pilot-check'];
 for(const path of paths){
  let res;try{res=await fetcher('https://'+host+path,{redirect:'manual',signal:AbortSignal.timeout(10000),credentials:'omit'});}catch{return {ok:false,message:'HTTPS connection failed. Wait for the Cloudflare certificate or check the custom domain.'};}
  try{
   const dest=new URL(res.headers.get('location')||'', 'https://'+host);
   if(![301,302,303,307,308].includes(res.status)||dest.origin!==team||!dest.pathname.startsWith('/cdn-cgi/access/login/'))return {ok:false,message:'Expected a signed-out Cloudflare Access login redirect at '+path+'. Confirm Access covers the whole hostname before using the pilot.'};
  }finally{await res.body?.cancel().catch(()=>{});}
 }
 return {ok:true,message:'DNS, trusted HTTPS and signed-out Access redirects observed. Now sign in at https://'+host+'/pilot-check, check the account/audience and test an unapproved identity separately.'};
}
export async function runGuide(rl,host){
 host=clean(host||await rl.question('New private hostname (studio-pilot.your-domain.co.uk): '));
 zoneFor(host);
 console.log('Checking public DNS only; no registrar or Cloudflare settings will be changed.');
 const report=await inspectDomain(host);
 let registrar='4';
 if(report.zoneState==='other'){
  console.log('Choose the actual registrar (not necessarily the current DNS provider):\n1 Namecheap\n2 GoDaddy\n3 IONOS\n4 Other / not sure');
  registrar=(await rl.question('Registrar [1–4]: ')).trim();
 }
 console.log(guidance(report,registrar));
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const rl=createInterface({input:process.stdin,output:process.stdout});
 try{
  const mode=process.argv[2];
  if(mode==='--before'||mode==='--after'){
   const config=JSON.parse(await readFile(process.argv[3]||new URL('./wrangler.pilot.local.json',import.meta.url),'utf8'));
   const issues=validatePilot(config);if(issues.length)throw Error(issues.join('\n'));
   const host=config.vars.STUDIO_PILOT_HOST;
   if(mode==='--before'){
    const report=await runGuide(rl,host);if(!report.ready)process.exitCode=1;
   }else{
    const result=await checkAccess(host,config.vars.ACCESS_TEAM_DOMAIN);console.log(result.message);if(!result.ok)process.exitCode=1;
   }
  }else if(mode)throw Error('Usage: node domain-setup.mjs [--before|--after <local pilot config>]');
  else {const report=await runGuide(rl);if(!report.ready)process.exitCode=1;}
 }catch(e){console.error(e.message);process.exitCode=1;}finally{rl.close();}
}
