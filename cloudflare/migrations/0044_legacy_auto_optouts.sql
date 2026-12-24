ALTER TABLE mail_migration_state ADD COLUMN bridge_auto_enabled INTEGER NOT NULL DEFAULT 0 CHECK(bridge_auto_enabled IN(0,1));
ALTER TABLE mail_migration_state ADD COLUMN bridge_auto_generation INTEGER NOT NULL DEFAULT 0;
ALTER TABLE mail_migration_state ADD COLUMN bridge_next_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE mail_migration_state ADD COLUMN bridge_state TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_migration_jobs ADD COLUMN bridge_auto INTEGER NOT NULL DEFAULT 0 CHECK(bridge_auto IN(0,1));
CREATE INDEX legacy_bridge_due ON mail_migration_state(bridge_auto_enabled,bridge_next_at);
CREATE TRIGGER legacy_bridge_pause_insert AFTER INSERT ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE mail_migration_state SET bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1,hold=1,reviewed_until='',bridge_state='paused' WHERE user_id=NEW.user_id AND bridge_auto_enabled=1;
END;
CREATE TRIGGER legacy_bridge_pause_update AFTER UPDATE ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE mail_migration_state SET bridge_auto_enabled=0,bridge_auto_generation=bridge_auto_generation+1,hold=1,reviewed_until='',bridge_state='paused' WHERE user_id=NEW.user_id AND bridge_auto_enabled=1;
END;
CREATE TRIGGER legacy_bridge_pause_guard BEFORE UPDATE ON mail_migration_state WHEN NEW.bridge_auto_enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1) BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
DROP TRIGGER IF EXISTS mail_migration_apply;
CREATE TRIGGER mail_migration_apply AFTER INSERT ON mail_migration_jobs BEGIN
 SELECT CASE WHEN COALESCE((SELECT revision FROM mail_audience_revision WHERE user_id=NEW.user_id AND scope=NEW.scope),0)<>NEW.audience_revision THEN RAISE(ABORT,'STUDIO_MIGRATION_CHANGED') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM mail_campaigns c JOIN mail_recipients r ON r.campaign_id=c.id WHERE c.user_id=NEW.user_id AND c.scope=NEW.scope AND r.status='sending') THEN RAISE(ABORT,'STUDIO_MIGRATION_SENDING') END;
 SELECT CASE WHEN (NEW.source_site LIKE 'cloud:%' OR NEW.bridge_auto=1) AND EXISTS(SELECT 1 FROM mail_welcome_jobs WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='sending') THEN RAISE(ABORT,'STUDIO_MIGRATION_SENDING') END;
 SELECT CASE WHEN NEW.snapshot_at<>'' AND EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=NEW.user_id AND scope=NEW.scope AND (source_site<>'' AND source_site<>NEW.source_site OR last_snapshot_at>NEW.snapshot_at)) THEN RAISE(ABORT,'STUDIO_MIGRATION_SOURCE') END;
 SELECT CASE WHEN NEW.bridge_auto=1 AND (NEW.snapshot_at='' OR NEW.source_site LIKE 'cloud:%' OR EXISTS(SELECT 1 FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status') IS NOT 'suppressed') OR NOT EXISTS(SELECT 1 FROM mail_migration_state WHERE user_id=NEW.user_id AND scope=NEW.scope AND bridge_auto_enabled=1 AND bridge_key<>'' AND hold=0 AND source_site=NEW.source_site)) THEN RAISE(ABORT,'STUDIO_BRIDGE_NOT_REVIEWED') END;
 INSERT INTO mail_migration_state(user_id,scope,hold,imported_at,reviewed_until,digest,snapshot_required,snapshot_at,last_snapshot_at,source_site) VALUES(NEW.user_id,NEW.scope,1,NEW.imported_at,'',NEW.digest,CASE WHEN NEW.snapshot_at<>'' THEN 1 ELSE 0 END,NEW.snapshot_at,NEW.snapshot_at,NEW.source_site)
 ON CONFLICT(user_id,scope) DO UPDATE SET hold=CASE WHEN NEW.bridge_auto=1 THEN 0 ELSE 1 END,imported_at=excluded.imported_at,reviewed_until=CASE WHEN NEW.bridge_auto=1 THEN strftime('%Y-%m-%dT%H:%M:%fZ',NEW.snapshot_at,'+1 day') ELSE '' END,digest=excluded.digest,
 bridge_auto_enabled=CASE WHEN NEW.bridge_auto=1 THEN bridge_auto_enabled ELSE 0 END,bridge_auto_generation=bridge_auto_generation+CASE WHEN NEW.bridge_auto=1 THEN 0 ELSE 1 END,bridge_checked_at=CASE WHEN NEW.bridge_auto=1 THEN NEW.snapshot_at ELSE bridge_checked_at END,bridge_state=CASE WHEN NEW.bridge_auto=1 THEN 'complete' ELSE '' END,
 snapshot_required=MAX(snapshot_required,excluded.snapshot_required),snapshot_at=excluded.snapshot_at,last_snapshot_at=MAX(last_snapshot_at,excluded.last_snapshot_at),source_site=CASE WHEN source_site<>'' THEN source_site ELSE excluded.source_site END;
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND scope=NEW.scope AND state='queued' AND NEW.bridge_auto=0;
 UPDATE mail_welcome_settings SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND scope=NEW.scope AND enabled=1 AND NEW.source_site LIKE 'cloud:%';
 INSERT OR IGNORE INTO mail_suppressions(user_id,scope,email,reason,created_at)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.email'),json_extract(j.value,'$.reason'),json_extract(j.value,'$.withdrawn') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed';
 UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=NEW.imported_at,name='',interest='',topics_json='[]' WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='active' AND email IN (SELECT json_extract(j.value,'$.email') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed');
 DELETE FROM mail_pending WHERE user_id=NEW.user_id AND scope=NEW.scope AND email IN (SELECT json_extract(j.value,'$.email') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed');
 -- Keep only the email address and withdrawal evidence for a legacy suppression.
 INSERT OR IGNORE INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,withdrawn_at)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.id'),json_extract(j.value,'$.email'),'','','Imported opt-out',NEW.imported_at,'unsubscribed',json_extract(j.value,'$.withdrawn') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed';
 INSERT OR IGNORE INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,topics_json)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.id'),json_extract(j.value,'$.email'),json_extract(j.value,'$.name'),json_extract(j.value,'$.interest'),json_extract(j.value,'$.source'),json_extract(j.value,'$.confirmed'),'active',COALESCE(json_extract(j.value,'$.topics'),'[]')
 FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='active' AND NOT EXISTS(SELECT 1 FROM mail_suppressions s WHERE s.user_id=NEW.user_id AND s.scope=NEW.scope AND s.email=json_extract(j.value,'$.email'));
 SELECT CASE WHEN (SELECT COUNT(*) FROM mail_subscribers WHERE user_id=NEW.user_id AND scope=NEW.scope)>5000 THEN RAISE(ABORT,'STUDIO_MIGRATION_LIMIT') END;
 DELETE FROM mail_migration_jobs WHERE user_id=NEW.user_id AND scope=NEW.scope;
END;
