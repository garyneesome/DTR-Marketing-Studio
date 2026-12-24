// Generate a local, dedicated pilot configuration; only read-only DNS checks.
import {readFile,writeFile} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {validatePilot} from './pilot-preflight.mjs';
import {runGuide} from './domain-setup.mjs';
const template=JSON.parse(await readFile(new URL('./wrangler.pilot.json',import.meta.url),'utf8'));
export function createPilotConfig({host,team,audience,database}){
 const c=structuredClone(template);
 c.vars.STUDIO_PILOT_HOST=String(host||'').trim().toLowerCase();
 c.vars.ACCESS_TEAM_DOMAIN=String(team||'').trim().replace(/\/$/,'');
 c.vars.ACCESS_AUD=String(audience||'').trim();
 c.d1_databases[0].database_id=String(database||'').trim();
 c.routes=[{pattern:c.vars.STUDIO_PILOT_HOST,custom_domain:true}];
 const issues=validatePilot(c);
 if(issues.length)throw Error(issues.join('\n'));
 return c;
}
export async function writePilotConfig(config,output=new URL('./wrangler.pilot.local.json',import.meta.url)){
 const issues=validatePilot(config);if(issues.length)throw Error(issues.join('\n'));
 // Fail if present: do not overwrite a real prepared pilot configuration.
 await writeFile(output,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const rl=createInterface({input:process.stdin,output:process.stdout});
 try{
  console.log('Private Studio pilot setup\nThis only prepares a local configuration. It creates no cloud resources or charges.\nUse a NEW private pilot Worker hostname, Access application, D1 database and R2 bucket.');
  const host=await rl.question('1/4 New hostname (studio-pilot.your-domain.co.uk): ');
  const domain=await runGuide(rl,host);
  if(!domain.ready)throw Error('Domain setup incomplete. Nothing was written. Follow the guidance and retry.');
  const confirmed=(await rl.question('Confirm Active zone in your Cloudflare account and UNUSED hostname (type YES): ')).trim();
  if(confirmed!=='YES')throw Error('Stopped before writing a configuration.');
  const team=await rl.question('2/4 Cloudflare Access team URL (https://your-team.cloudflareaccess.com): ');
  const audience=await rl.question('3/4 Dedicated pilot application AUD tag (64 hex characters): ');
  const database=await rl.question('4/4 New pilot D1 database UUID: ');
  await writePilotConfig(createPilotConfig({host,team,audience,database}));
  console.log('Saved cloudflare/wrangler.pilot.local.json. Run the local preflight and dry-run in PILOT.md. Verify the actual account and privacy settings before any remote operation.');
 }catch(ex){console.error(ex?.code==='EEXIST'?'A local pilot config already exists. It was not overwritten. Review it with pilot-preflight.mjs.':String(ex.message||'Invalid configuration.'));process.exitCode=1;}
 finally{rl.close();}
}
