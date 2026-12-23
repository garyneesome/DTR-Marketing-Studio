import {digest} from './auth.mjs';
const enc=new TextEncoder(),now=()=>new Date().toISOString();
const error=(message,status=400)=>({message,status}),result=data=>({data});
const header=['Email','First name','Status','Topics','Source','Requested UTC','Confirmed UTC','Withdrawn UTC','Consent wording'];
const normalize=v=>String(v||'').trim().toLowerCase();
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
function parseCSV(raw){
 if(typeof raw!=='string'||enc.encode(raw).length>1500000)return null;
 const rows=[];let row=[],value='',quoted=false,closed=false;
 raw=raw.replace(/^\uFEFF/,'');
 const cell=()=>{row.push(value);value='';closed=false;};
 const line=()=>{cell();if(row.some(x=>x!==''))rows.push(row);row=[];};
 for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;}
 else if(c===',' ){cell();}
 else if(c==='\r'||c==='\n'){if(c==='\r'&&raw[i+1]==='\n')i++;line();}
 else if(c==='"'&&!value&&!closed)quoted=true;
 else if(closed||c==='"')return null;else value+=c;
 if(value.length>2000||row.length>9||rows.length>5001)return null;}
 if(quoted)return null;if(value||row.length||closed)line();
 if(!rows.length||rows[0].length!==header.length||rows[0].some((x,i)=>x!==header[i])||rows.slice(1).some(r=>r.length!==9))return null;
 return rows.slice(1);
}
function utc(v){if(!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v))return '';const d=new Date(v.replace(' ','T')+'Z');return Number.isFinite(+d)&&d.toISOString().slice(0,19).replace('T',' ')===v&&+d<=Date.now()+60000?d.toISOString():'';}
function wordingMatches(text,brand){const w=normalize(text),b=normalize(brand);return w==='i agree to receive marketing emails from '+b+' about my selected topics. i can unsubscribe at any time.'||w==='email me '+b+' news about its products, services, offers, events and helpful tips. i can unsubscribe at any time.'||b==='dark trooper recordings'&&w==='email me dark trooper recordings news about music, merchandise, offers, radio and education. i can unsubscribe at any time.';}
function classify(rows,brand){
 const map=new Map(),counts={invalid:0,mismatch:0,duplicates:0,uncertain:0};
 for(const [rawEmail,name,status,topics,source,requested,confirmed,withdrawn,wording] of rows){
  const email=normalize(/^'[=+@-]/.test(rawEmail)?rawEmail.slice(1):rawEmail),st=normalize(status);
  if(email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)){counts.invalid++;continue;}
  // WP export has no separate brand column; first insist on the known consent
  // wording for this exact business. A blank opt-out wording is accepted only
  // because the operator explicitly identifies the source as this same list.
  if(wording&&!wordingMatches(wording,brand)){counts.mismatch++;continue;}
  const req=utc(requested),conf=utc(confirmed),wd=utc(withdrawn);
  let row;
  if(['unsubscribed','blocked'].includes(st)||wd)row={id:crypto.randomUUID(),email,status:'suppressed',reason:st==='blocked'?'legacy blocked':'legacy unsubscribe',withdrawn:wd||now()};
  else if(st==='active'&&wordingMatches(wording,brand)&&req&&conf&&conf>=req&&!withdrawn&&clean(source,80)){
   row={id:crypto.randomUUID(),email,status:'active',name:clean(name,100),interest:clean(topics,120),confirmed:conf,source:clean('WordPress Studio | '+source+' | '+wording+' | requested '+req,500)};
  }else row={email,status:'uncertain'};
  const current=map.get(email);if(current){counts.duplicates++;const rank={active:0,uncertain:1,suppressed:2};if(rank[current.status]>=rank[row.status])continue;}map.set(email,row);
 }
 const entries=[...map.values()];counts.uncertain=entries.filter(r=>r.status==='uncertain').length;
 return {rows:entries.filter(r=>r.status!=='uncertain'),counts};
}
export async function migrationOpen(env,uid,scope){const r=await env.DB.prepare('SELECT hold,reviewed_until FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope).first();return !r||r.hold===0&&r.reviewed_until>now();}
const revision=async(env,uid,scope)=> (await env.DB.prepare('SELECT revision FROM mail_audience_revision WHERE user_id=? AND scope=?').bind(uid,scope).first())?.revision||0;
const csvCell=v=>{let s=String(v??'').replace(/[\r\n\t]/g,' ');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export async function mailMigration(env,uid,scope,data){
 const action=data.get('action');
 if(action==='mail_migration_status'){const r=await env.DB.prepare('SELECT hold,imported_at,reviewed_until FROM mail_migration_state WHERE user_id=? AND scope=?').bind(uid,scope.key).first();return result({exists:!!r,blocked:!await migrationOpen(env,uid,scope.key),importedAt:r?.imported_at||'',reviewedUntil:r?.reviewed_until||''});}
 if(action==='mail_migration_suppressions'){
  const {results:rows}=await env.DB.prepare("SELECT email,withdrawn_at AS at,'unsubscribe' reason FROM mail_subscribers WHERE user_id=? AND scope=? AND status='unsubscribed' UNION SELECT email,created_at AS at,reason FROM mail_suppressions WHERE user_id=? AND scope=? ORDER BY email LIMIT 10001").bind(uid,scope.key,uid,scope.key).all();
  if(rows.length>10000)return error('Too many suppression records to export in one file.',413);
  const map=new Map();for(const r of rows){const old=map.get(r.email);if(!old||r.at>old.at)map.set(r.email,r);}
  const csv=[['Email','Status','Withdrawn UTC','Reason'],...[...map.values()].map(r=>[r.email,'unsubscribed',r.at,r.reason])].map(r=>r.map(csvCell).join(',')).join('\r\n');
  return result({csv,count:map.size});
 }
 if(normalize(data.get('brand'))!==normalize(scope.brand))return error('Type the name of the current business exactly. Do not import a different business’s list.');
 if(action==='mail_migration_release'){
  if(data.get('confirm')!=='yes')return error('Confirm the cutover safeguards.');
  const r=await env.DB.prepare("UPDATE mail_migration_state SET hold=0,reviewed_until=? WHERE user_id=? AND scope=? AND imported_at>=?").bind(new Date(Date.now()+86400000).toISOString(),uid,scope.key,new Date(Date.now()-1800000).toISOString()).run();
  return r.meta.changes===1?result({reviewedUntil:new Date(Date.now()+86400000).toISOString()}):error('Reconcile a fresh WordPress export first. The previous review is too old.',409);
 }
 const raw=data.get('csv'),parsed=parseCSV(raw);if(!parsed)return error('Choose the original Studio subscriber CSV with its nine column headings (up to 5,000 records).');
 const plan=classify(parsed,scope.brand),audienceRevision=await revision(env,uid,scope.key);
 const {results:existing}=await env.DB.prepare('SELECT email,status FROM mail_subscribers WHERE user_id=? AND scope=?').bind(uid,scope.key).all(),{results:suppressions}=await env.DB.prepare('SELECT email FROM mail_suppressions WHERE user_id=? AND scope=?').bind(uid,scope.key).all();
 const old=new Map(existing.map(r=>[r.email,r.status])),blocked=new Set(suppressions.map(r=>r.email));
 const stats={total:parsed.length,eligible:0,suppressed:0,alreadyRecorded:0,...plan.counts};
 for(const r of plan.rows){if(r.status==='suppressed')stats.suppressed++;else if(old.has(r.email)||blocked.has(r.email))stats.alreadyRecorded++;else stats.eligible++;}
 const review=await digest(enc.encode(JSON.stringify([uid,scope.key,audienceRevision,raw])));
 if(action==='mail_migration_preview')return result({stats,review,audienceRevision});
 if(action!=='mail_migration_apply'||data.get('confirm')!=='yes'||data.get('review')!==review)return error('Review this exact source list and confirm again if the audience changed.',409);
 try{
  await env.DB.prepare('INSERT INTO mail_migration_jobs(user_id,scope,digest,imported_at,rows,audience_revision) VALUES(?,?,?,?,?,?)').bind(uid,scope.key,review,now(),JSON.stringify(plan.rows),audienceRevision).run();
 }catch(ex){const message=String(ex?.message);return error(message.includes('STUDIO_MIGRATION_SENDING')?'A newsletter is currently sending. Pause it and wait for in-flight delivery to finish before importing.':message.includes('STUDIO_MIGRATION_LIMIT')?'The combined list exceeds 5,000 subscribers. No records were imported.':'The audience changed or storage was unavailable. Review again; no records were imported.',409);}
 return result({stats,held:true});
}
