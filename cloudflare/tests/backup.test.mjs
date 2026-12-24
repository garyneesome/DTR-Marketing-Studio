import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {harness} from './harness.mjs';
import {planBackup,checkBackup,rehearseBackup} from '../backup-rehearsal.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');

test('complete offline installation rehearsal checks D1, hashes R2 data and quarantines only a new copy',async()=>{
 const root=await mkdtemp(join(tmpdir(),'studio-rehearsal-')),h=await harness();
 try{
  const db=h.sqlite,scope='a'.repeat(64),at=new Date().toISOString();
  const insert=db.prepare('INSERT INTO studio_users(subject) VALUES(?)');
  const a=Number(insert.run('fixture-a').lastInsertRowid),b=Number(insert.run('fixture-b').lastInsertRowid);
  const pic=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2UAAAAASUVORK5CYII=','base64'),clip=Buffer.concat([Buffer.from([0,0,0,24]),Buffer.from('ftypisom'),Buffer.alloc(24)]);
  const img=sha(pic),av=sha(clip);
  db.prepare("INSERT INTO private_media(user_id,id,mime,bytes) VALUES(?,?,'image/png',?)").run(a,img,pic.length);
  db.prepare("INSERT INTO av_media(user_id,id,mime,bytes,state) VALUES(?,?,'video/mp4',?,'ready')").run(b,av,clip.length);
  const insertWorkspace=db.prepare('INSERT INTO workspaces(user_id,revision,body) VALUES(?,1,?)');
  insertWorkspace.run(a,JSON.stringify({brand:'Fixture A',defaultLogoId:img,campaigns:[]}));
  insertWorkspace.run(b,JSON.stringify({brand:'Fixture B',campaigns:[{drafts:[{videoId:av}]}]}));
  db.prepare("INSERT INTO provider_credentials(user_id,provider,encrypted) VALUES(?,'buffer','fixture-encrypted-buffer')").run(a);
  db.prepare("INSERT INTO ai_owner_connections(user_id,provider,encrypted_key,model) VALUES(?,'groq','fixture-encrypted-key','openai/gpt-oss-20b')").run(b);
  db.prepare("INSERT INTO mail_connections(user_id,scope,slug,brand,sender,encrypted_key,verified,signup_enabled) VALUES(?,?,?,?,?,?,1,1)").run(a,scope,'fixture-slug','Fixture A','sender@example.test','fixture-secret');
  db.prepare("INSERT INTO mail_subscribers(user_id,scope,id,email,consent_source,consent_at,status) VALUES(?,?,?,?,?,?,'active')").run(a,scope,'reader','reader@example.test','Fixture consent',at);
  db.prepare("INSERT INTO mail_suppressions(user_id,scope,email,reason,created_at) VALUES(?,?,?,?,?)").run(a,scope,'blocked@example.test','fixture suppression',at);
  db.prepare("INSERT INTO mail_unsubscribe_tokens(token_hash,user_id,scope,subscriber_id) VALUES(?,?,?,?)").run('fixture-unsubscribe',a,scope,'reader');
  db.prepare("INSERT INTO mail_drafts(user_id,scope,id,body) VALUES(?,?,?,?)").run(a,scope,'draft',JSON.stringify({subject:'Fixture',imageId:img}));
  db.prepare("INSERT INTO mail_campaigns(id,user_id,scope,draft_id,draft_revision,config_version,audience_revision,expected_count,interest,body,contact_address,due_at,created_at,state) VALUES(?,?,?,?,1,1,1,1,'','{}','Fixture',?,?,'queued')").run('newsletter',a,scope,'draft',at,at);
  const snapshot=name=>{const file=join(root,name);db.exec("VACUUM INTO '"+file.replaceAll("'","''")+"'");return file;};
  const unpaused=snapshot('unpaused.sqlite');
  await assert.rejects(()=>planBackup(unpaused),/paused/);
  const pause=db.prepare('INSERT INTO studio_account_activity(user_id,paused,changed_at) VALUES(?,1,?)');pause.run(a,at);pause.run(b,at);
  const database=snapshot('source.sqlite'),before=sha(await readFile(database)),mirror=join(root,'mirror');await mkdir(mirror);
  const plan=await planBackup(database);assert.equal(plan.users,2);assert.equal(plan.objects.length,2);assert.equal(plan.subscribers,1);assert.equal(plan.suppressed,1);
  await assert.rejects(()=>checkBackup(database,mirror),/media is missing/);
  for(const obj of plan.objects){const path=join(mirror,obj.file);await mkdir(dirname(path),{recursive:true});await writeFile(path,obj.sha256===img?pic:clip);}
  const checked=await checkBackup(database,mirror);assert.equal(checked.counts.mediaBytes,pic.length+clip.length);
  const damaged=join(mirror,plan.objects[0].file);await writeFile(damaged,Buffer.alloc(pic.length));await assert.rejects(()=>checkBackup(database,mirror),/SHA-256 mismatch/);await writeFile(damaged,pic);
  const output=join(root,'restored');
  const r=await rehearseBackup(database,mirror,output);assert.equal(r.complete,true);assert.equal(r.credentialsRemoved,true);assert.equal(r.counts.workspaces,2);
  assert.equal(sha(await readFile(database)),before);
  const copy=new DatabaseSync(join(output,'rehearsal.sqlite'),{readOnly:true});try{
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM provider_credentials').get().n,0);
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM ai_owner_connections').get().n,0);
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM studio_account_activity WHERE paused=1').get().n,2);
   assert.equal(copy.prepare("SELECT encrypted_key FROM mail_connections").get().encrypted_key,'');
   assert.equal(copy.prepare('SELECT state FROM mail_campaigns').get().state,'paused');
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM mail_unsubscribe_tokens').get().n,1);
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM mail_recipients').get().n,1);
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM mail_suppressions').get().n,1);
  }finally{copy.close();}
  const report=JSON.parse(await readFile(join(output,'rehearsal-report.json'),'utf8'));assert.equal(report.complete,true);assert.doesNotMatch(JSON.stringify(report),/reader@example|fixture-secret|fixture-encrypted/);
  await assert.rejects(()=>rehearseBackup(database,mirror,output),/exist/i);
  assert.equal(h.mailCalls.length,0);assert.equal(h.bufferCalls.length,0);
 }finally{h.sqlite.close();await rm(root,{recursive:true,force:true});}
});
