// Offline administrator utility. No network, credentials, deploy or remote
// import. Operates only on an explicitly supplied local backup and new folder.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {createReadStream,constants} from 'node:fs';
import {lstat,realpath,mkdir,copyFile,writeFile,access,readdir} from 'node:fs/promises';
import {resolve,dirname,join,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {requiredSchema} from './src/pilot-readiness.mjs';

const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const owner=v=>Number.isSafeInteger(v)&&v>0;
const fail=msg=>{throw Error(msg);};
const exists=async p=>{try{await access(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
async function localFile(p){
 const s=await lstat(p);if(!s.isFile()||s.isSymbolicLink())fail('Expected a regular local file.');
 return s;
}
async function digestFile(p){
 const hash=createHash('sha256');let bytes=0;
 for await(const b of createReadStream(p)){bytes+=b.length;hash.update(b);}
 return {bytes,sha256:hash.digest('hex')};
}
async function safeMirrorFile(root,path){
 const parts=path.split('/');if(parts.some(p=>!p||p==='.'||p==='..'))fail('Invalid mirror path.');
 let item=root;
 for(let i=0;i<parts.length;i++){
  item=join(item,parts[i]);const s=await lstat(item);if(s.isSymbolicLink()||!(i===parts.length-1?s.isFile():s.isDirectory()))fail('Missing/unsafe media mirror object.');
 }
 return item;
}
const scalar=(db,sql)=>Number(Object.values(db.prepare(sql).get())[0]);
async function databaseReady(file){
 await localFile(file);
 for(const ext of ['-wal','-shm','-journal'])if(await exists(file+ext))fail('Database is not a closed standalone snapshot. Checkpoint/close the local copy first.');
}
function inspectDB(db){
 const integrity=db.prepare('PRAGMA integrity_check').all();
 if(integrity.length!==1||Object.values(integrity[0])[0]!=='ok'||db.prepare('PRAGMA foreign_key_check').get())fail('Database integrity or foreign keys failed.');
 const present=new Set(db.prepare("SELECT type,name FROM sqlite_master WHERE type IN ('table','view','trigger')").all().map(r=>r.type+':'+r.name));
 if(requiredSchema.some(r=>!present.has(r)))fail('Required schema is incomplete. Use the matching version and full migration set.');
 for(const entry of present){if(!entry.startsWith('table:'))continue;const n=entry.slice(6);if(!/^[a-zA-Z0-9_]+$/.test(n)||n==='studio_retirement_requests')continue;if(db.prepare('PRAGMA table_info('+n+')').all().some(x=>x.name==='user_id')&&scalar(db,'SELECT COUNT(*) FROM '+n+' t WHERE NOT EXISTS(SELECT 1 FROM studio_users u WHERE u.id=t.user_id)'))fail('Orphaned account-scoped records found.');}
 const users=scalar(db,'SELECT COUNT(*) FROM studio_users');
 if(scalar(db,'SELECT COUNT(*) FROM studio_users u WHERE NOT EXISTS(SELECT 1 FROM studio_account_activity a WHERE a.user_id=u.id AND a.paused=1)'))fail('Every account must be paused in the source snapshot. Stop writes while taking both copies.');
 if(scalar(db,"SELECT COUNT(*) FROM mail_recipients WHERE status='sending'")+scalar(db,"SELECT COUNT(*) FROM mail_welcome_jobs WHERE status='sending'"))fail('In-flight mail detected. Resolve delivery before taking a consistent backup.');
 if(scalar(db,"SELECT COUNT(*) FROM av_media WHERE state<>'ready'")+scalar(db,"SELECT COUNT(*) FROM media_cleanup_claims WHERE state='deleting'"))fail('Unfinished uploads or deletions detected. Resolve them before taking the snapshot.');
 if(scalar(db,"SELECT COUNT(*) FROM workspace_av_refs r WHERE NOT EXISTS(SELECT 1 FROM av_media a WHERE a.user_id=r.user_id AND a.id=r.id AND a.state='ready')"))fail('Saved audio/video references are missing.');
 const objects=[];
 for(const row of db.prepare('SELECT user_id,id,bytes,mime FROM private_media ORDER BY user_id,id').iterate()){
  if(!owner(row.user_id)||!hex(row.id)||!Number.isSafeInteger(row.bytes)||row.bytes<=0||!['image/png','image/jpeg','image/webp'].includes(row.mime))fail('Invalid image metadata.');
  const key='studio/'+row.user_id+'/'+row.id;objects.push({key,file:key+'.bin',bytes:row.bytes,sha256:row.id,mime:row.mime});
 }
 for(const row of db.prepare("SELECT user_id,id,bytes,mime FROM av_media WHERE state='ready' ORDER BY user_id,id").iterate()){
  if(!owner(row.user_id)||!hex(row.id)||!Number.isSafeInteger(row.bytes)||row.bytes<12||!['audio/mpeg','audio/wav','video/mp4','video/webm'].includes(row.mime))fail('Invalid audio/video metadata.');
  const key='studio-av/'+row.user_id+'/'+row.id;objects.push({key,file:key+'/object.bin',bytes:row.bytes,sha256:row.id,mime:row.mime});
 }
 const known=new Set(objects.map(o=>o.key)),imageFields=new Set(['imageId','logoId','defaultLogoId','splashArtworkId','sceneId','backgroundId']);
 const checkImage=(uid,id)=>{if(hex(id)&&!known.has('studio/'+uid+'/'+id))fail('An image reference in saved content is missing from the database.');};
 const inspectContent=(uid,value)=>{
  const stack=[value];while(stack.length){const node=stack.pop();if(!node||typeof node!=='object')continue;
   for(const [k,v] of Object.entries(node)){if(imageFields.has(k))checkImage(uid,v);if(v&&typeof v==='object')stack.push(v);}
   if(['Logo','Artwork','Scene image'].includes(node.kind))checkImage(uid,node.id);
   if(node.mode==='upload'||node.mode==='logo'){checkImage(uid,node.small);checkImage(uid,node.large);}
  }
 };
 for(const table of ['workspaces','mail_drafts','mail_campaigns'])for(const row of db.prepare('SELECT user_id,body FROM '+table).iterate())inspectContent(row.user_id,JSON.parse(row.body));
 // Completed AV part metadata is retained for cleanup, not for restoration.
 // A complete snapshot must contain the assembled ready object instead.
 return {users,workspaces:scalar(db,'SELECT COUNT(*) FROM workspaces'),drafts:scalar(db,'SELECT COUNT(*) FROM mail_drafts'),subscribers:scalar(db,'SELECT COUNT(*) FROM mail_subscribers'),suppressed:scalar(db,'SELECT COUNT(*) FROM mail_suppressions'),receipts:scalar(db,'SELECT COUNT(*) FROM buffer_receipts'),objects};
}
export async function planBackup(database){
 const file=resolve(database);await databaseReady(file);
 const db=new DatabaseSync(file,{readOnly:true});
 try{return inspectDB(db);}finally{db.close();}
}
export async function checkBackup(database,mirror){
 const file=resolve(database);await databaseReady(file);
 const before=await digestFile(file),plan=await planBackup(file),root=await realpath(mirror);
 if(!(await lstat(root)).isDirectory())fail('Choose a private local object-mirror directory.');
 const expected=new Set(plan.objects.map(o=>o.file)),dirs=[''];while(dirs.length){const parent=dirs.pop();for(const item of await readdir(join(root,parent),{withFileTypes:true})){const rel=parent?parent+'/'+item.name:item.name;if(item.isSymbolicLink())fail('Unsafe symbolic link in the object mirror.');if(item.isDirectory())dirs.push(rel);else if(!item.isFile()||!expected.has(rel))fail('Unmapped object in the mirror. Reconcile extra files before recovery.');}}
 let bytes=0;
 for(const object of plan.objects){
  let path;try{path=await safeMirrorFile(root,object.file);}catch{fail('Required media is missing or unsafe. No restore prepared.');}
  const info=await digestFile(path);
  if(info.bytes!==object.bytes||info.sha256!==object.sha256)fail('Media size or SHA-256 mismatch. No restore prepared.');
  bytes+=info.bytes;
 }
 const after=await digestFile(file);if(before.sha256!==after.sha256||before.bytes!==after.bytes)fail('Database snapshot changed while checking.');
 const {objects,...counts}=plan;return {counts:{...counts,media:objects.length,mediaBytes:bytes},database:before,objects};
}
function quarantine(db){
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec(`
   INSERT INTO studio_account_activity(user_id,paused,version,changed_at)
   SELECT id,1,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM studio_users WHERE 1
   ON CONFLICT(user_id) DO UPDATE SET paused=1,version=version+1,changed_at=excluded.changed_at;
   UPDATE mail_campaigns SET state='paused' WHERE state='queued';
   UPDATE mail_connections SET encrypted_key='',verified=0,signup_enabled=0,version=version+1;
   UPDATE mail_migration_state SET bridge_key='',bridge_version=bridge_version+1,bridge_checked_at='',bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1,bridge_state='paused',hold=1,reviewed_until='';
   UPDATE mail_webhooks SET encrypted_secret='',verified_at='';
   UPDATE mail_forward_webhooks SET encrypted_secret='',verified_at='';
   UPDATE mail_welcome_settings SET enabled=0,version=version+1;
   UPDATE mail_checkout_settings SET enabled=0;
   UPDATE woo_connections SET encrypted='',verified_at='',version=version+1;
   UPDATE woo_report_preferences SET enabled=0,tracking_enabled=0,visits_enabled=0,generation=generation+1;
   UPDATE buffer_metrics_settings SET enabled=0;
   UPDATE dex_weekly SET enabled=0,version=version+1;
   UPDATE dex_monthly SET enabled=0,version=version+1;
   UPDATE ai_preferences SET enabled=0,gemini=0,groq=0,fallback_enabled=0;
   UPDATE ai_artwork_preferences SET enabled=0,pollinations_enabled=0;
   UPDATE discovery_preferences SET tavily=0,pexels=0;
   DELETE FROM provider_credentials;
   DELETE FROM ai_owner_connections;
   DELETE FROM site_report_connections;
  `);
  if(scalar(db,"SELECT COUNT(*) FROM mail_connections WHERE verified<>0 OR signup_enabled<>0 OR encrypted_key<>''")+scalar(db,'SELECT COUNT(*) FROM provider_credentials')+scalar(db,'SELECT COUNT(*) FROM ai_owner_connections')+scalar(db,'SELECT COUNT(*) FROM site_report_connections')+scalar(db,"SELECT COUNT(*) FROM mail_migration_state WHERE bridge_key<>''")+scalar(db,"SELECT COUNT(*) FROM woo_connections WHERE encrypted<>''")+scalar(db,"SELECT COUNT(*) FROM mail_campaigns WHERE state='queued'"))fail('Quarantine verification failed.');
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
export async function rehearseBackup(database,mirror,destination){
 const input=resolve(database),root=await realpath(mirror),out=resolve(destination),checked=await checkBackup(input,root);
 // Never replace an existing folder, or create the rehearsal inside its
 // object mirror. Half-completed output remains visibly incomplete.
 const rel=relative(root,out);if(!rel||!rel.startsWith('..')&&!isAbsolute(rel))fail('Choose a new folder outside the source mirror.');
 await mkdir(out,{mode:0o700});
 await writeFile(join(out,'INCOMPLETE.txt'),'Local rehearsal is not complete. Do not use this copy to deploy.\n',{mode:0o600,flag:'wx'});
 const copy=join(out,'rehearsal.sqlite');await copyFile(input,copy,constants.COPYFILE_EXCL);
 const copied=await digestFile(copy);if(copied.sha256!==checked.database.sha256)fail('Source changed during copy.');
 const outMirror=join(out,'objects');await mkdir(outMirror,{mode:0o700});
 for(const obj of checked.objects){
  const target=join(outMirror,obj.file);await mkdir(dirname(target),{recursive:true,mode:0o700});await copyFile(await safeMirrorFile(root,obj.file),target,constants.COPYFILE_EXCL);
  const info=await digestFile(target);if(info.sha256!==obj.sha256||info.bytes!==obj.bytes)fail('Copied media failed verification.');
 }
 const db=new DatabaseSync(copy);
 try{quarantine(db);inspectDB(db);}finally{db.close();}
 const final=await checkBackup(copy,outMirror);
 if(JSON.stringify(final.counts)!==JSON.stringify(checked.counts))fail('Restored record totals do not match source.');
 await writeFile(join(out,'rehearsal-report.json'),JSON.stringify({format:'dtr-isolated-rehearsal-v1',complete:true,counts:final.counts,sourceDatabase:checked.database,rehearsalDatabase:final.database,objects:final.objects,credentialsRemoved:true,activityPaused:true,warning:'Local only. Never deploy this copy or unlock sending without a separate review.'},null,2),{mode:0o600,flag:'wx'});
 const {unlink}=await import('node:fs/promises');await unlink(join(out,'INCOMPLETE.txt'));
 return {complete:true,counts:final.counts,credentialsRemoved:true,activityPaused:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [mode,database,mirror,out,...extra]=process.argv.slice(2);
 try{
  if(extra.length||!database||!['plan','check','rehearse'].includes(mode)||mode!=='plan'&&!mirror||mode==='rehearse'&&!out||mode==='plan'&&mirror||mode==='check'&&out)fail('Usage: node backup-rehearsal.mjs plan DATABASE | check DATABASE MIRROR | rehearse DATABASE MIRROR NEW_FOLDER');
  const result=mode==='plan'?await planBackup(database):mode==='check'?await checkBackup(database,mirror):await rehearseBackup(database,mirror,out);
  console.log(JSON.stringify(result,null,2));
 }catch(e){console.error('Rehearsal stopped: '+(e?.code?'local file or storage error':e.message));process.exitCode=1;}
}
