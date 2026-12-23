CREATE TABLE IF NOT EXISTS mail_migration_state (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 hold INTEGER NOT NULL DEFAULT 1 CHECK(hold IN (0,1)),
 imported_at TEXT NOT NULL,
 reviewed_until TEXT NOT NULL DEFAULT '',
 digest TEXT NOT NULL,
 PRIMARY KEY(user_id,scope)
);
-- The staged input is consumed in the same atomic statement, not kept as a raw CSV.
CREATE TABLE IF NOT EXISTS mail_migration_jobs (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 digest TEXT NOT NULL,
 imported_at TEXT NOT NULL,
 rows TEXT NOT NULL,
 audience_revision INTEGER NOT NULL,
 PRIMARY KEY(user_id,scope)
);
CREATE TRIGGER IF NOT EXISTS mail_migration_apply AFTER INSERT ON mail_migration_jobs BEGIN
 SELECT CASE WHEN COALESCE((SELECT revision FROM mail_audience_revision WHERE user_id=NEW.user_id AND scope=NEW.scope),0)<>NEW.audience_revision THEN RAISE(ABORT,'STUDIO_MIGRATION_CHANGED') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM mail_campaigns c JOIN mail_recipients r ON r.campaign_id=c.id WHERE c.user_id=NEW.user_id AND c.scope=NEW.scope AND r.status='sending') THEN RAISE(ABORT,'STUDIO_MIGRATION_SENDING') END;
 INSERT INTO mail_migration_state(user_id,scope,hold,imported_at,reviewed_until,digest) VALUES(NEW.user_id,NEW.scope,1,NEW.imported_at,'',NEW.digest)
 ON CONFLICT(user_id,scope) DO UPDATE SET hold=1,imported_at=excluded.imported_at,reviewed_until='',digest=excluded.digest;
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND scope=NEW.scope AND state='queued';
 INSERT OR IGNORE INTO mail_suppressions(user_id,scope,email,reason,created_at)
 SELECT NEW.user_id,NEW.scope,json_extract(j.value,'$.email'),json_extract(j.value,'$.reason'),json_extract(j.value,'$.withdrawn') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed';
 UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=NEW.imported_at,name='',interest='' WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='active' AND email IN (SELECT json_extract(j.value,'$.email') FROM json_each(NEW.rows) j WHERE json_extract(j.value,'$.status')='suppressed');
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
DROP TRIGGER IF EXISTS mail_snapshot_audience;
CREATE TRIGGER mail_snapshot_audience AFTER INSERT ON mail_campaigns BEGIN
 INSERT INTO mail_recipients(campaign_id,subscriber_id,email,consent_at,status)
 SELECT NEW.id,id,email,consent_at,'pending' FROM mail_subscribers s WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='active' AND (NEW.interest='' OR interest=NEW.interest) AND NOT EXISTS(SELECT 1 FROM mail_suppressions m WHERE m.user_id=s.user_id AND m.scope=s.scope AND m.email=s.email);
 SELECT CASE WHEN (SELECT COUNT(*) FROM mail_recipients WHERE campaign_id=NEW.id)<>NEW.expected_count THEN RAISE(ABORT,'STUDIO_AUDIENCE_CHANGED') END;
END;
