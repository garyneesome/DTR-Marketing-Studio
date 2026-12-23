-- Opt-out-only reconciliation retains the previous source identity and prevents old CSV files from refreshing it.
ALTER TABLE mail_migration_state ADD COLUMN snapshot_required INTEGER NOT NULL DEFAULT 0;
ALTER TABLE mail_migration_state ADD COLUMN snapshot_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_migration_state ADD COLUMN last_snapshot_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_migration_state ADD COLUMN source_site TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_migration_jobs ADD COLUMN snapshot_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_migration_jobs ADD COLUMN source_site TEXT NOT NULL DEFAULT '';
DROP TRIGGER IF EXISTS mail_migration_apply;
CREATE TRIGGER mail_migration_apply AFTER INSERT ON mail_migration_jobs BEGIN
 SELECT CASE WHEN COALESCE((SELECT revision FROM mail_audience_revision WHERE user_id=NEW.user_id AND scope=NEW.scope),0)<>NEW.audience_revision THEN RAISE(ABORT,'STUDIO_MIGRATION_CHANGED') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM mail_campaigns c JOIN mail_recipients r ON r.campaign_id=c.id WHERE c.user_id=NEW.user_id AND c.scope=NEW.scope AND r.status='sending') THEN RAISE(ABORT,'STUDIO_MIGRATION_SENDING') END;
 SELECT CASE WHEN NEW.snapshot_at<>'' AND EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=NEW.user_id AND scope=NEW.scope AND (source_site<>'' AND source_site<>NEW.source_site OR last_snapshot_at>NEW.snapshot_at)) THEN RAISE(ABORT,'STUDIO_MIGRATION_SOURCE') END;
 INSERT INTO mail_migration_state(user_id,scope,hold,imported_at,reviewed_until,digest,snapshot_required,snapshot_at,last_snapshot_at,source_site) VALUES(NEW.user_id,NEW.scope,1,NEW.imported_at,'',NEW.digest,CASE WHEN NEW.snapshot_at<>'' THEN 1 ELSE 0 END,NEW.snapshot_at,NEW.snapshot_at,NEW.source_site)
 ON CONFLICT(user_id,scope) DO UPDATE SET hold=1,imported_at=excluded.imported_at,reviewed_until='',digest=excluded.digest,
 snapshot_required=MAX(snapshot_required,excluded.snapshot_required),snapshot_at=excluded.snapshot_at,last_snapshot_at=MAX(last_snapshot_at,excluded.last_snapshot_at),source_site=CASE WHEN source_site<>'' THEN source_site ELSE excluded.source_site END;
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND scope=NEW.scope AND state='queued';
 INSERT OR IGNORE INTO mail_suppressions(user_id,scope,email,reason,created_at)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.email'),json_extract(j.value,'$.reason'),json_extract(j.value,'$.withdrawn') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed';
 UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=NEW.imported_at,name='',interest='',topics_json='[]' WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='active' AND email IN (SELECT json_extract(j.value,'$.email') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed');
 DELETE FROM mail_pending WHERE user_id=NEW.user_id AND scope=NEW.scope AND email IN (SELECT json_extract(j.value,'$.email') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed');
 -- Keep only the email address and withdrawal evidence for a legacy suppression.
 INSERT OR IGNORE INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,withdrawn_at)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.id'),json_extract(j.value,'$.email'),'','','Imported opt-out',NEW.imported_at,'unsubscribed',json_extract(j.value,'$.withdrawn') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed';
 INSERT OR IGNORE INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.id'),json_extract(j.value,'$.email'),json_extract(j.value,'$.name'),json_extract(j.value,'$.interest'),json_extract(j.value,'$.source'),json_extract(j.value,'$.confirmed'),'active'
 FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='active' AND NOT EXISTS(SELECT 1 FROM mail_suppressions s WHERE s.user_id=NEW.user_id AND s.scope=NEW.scope AND s.email=json_extract(j.value,'$.email'));
 SELECT CASE WHEN (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=NEW.user_id AND scope=NEW.scope)>5000 THEN RAISE(ABORT,'STUDIO_MIGRATION_LIMIT') END;
 DELETE FROM mail_migration_jobs WHERE user_id=NEW.user_id AND scope=NEW.scope;
END;
