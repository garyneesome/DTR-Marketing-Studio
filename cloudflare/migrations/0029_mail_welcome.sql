-- A reviewed, business-scoped welcome note. Only a new public double opt-in
-- creates a receipt; imports/manual contacts and replayed confirmations do not.
CREATE TABLE mail_welcome_settings (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1, config_version INTEGER NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 subject TEXT NOT NULL, body TEXT NOT NULL, contact_address TEXT NOT NULL,
 PRIMARY KEY(user_id,scope)
);
CREATE TABLE mail_welcome_jobs (
 user_id INTEGER NOT NULL, scope TEXT NOT NULL, subscriber_id TEXT NOT NULL,
 email TEXT NOT NULL, consent_at TEXT NOT NULL, settings_version INTEGER NOT NULL,
 config_version INTEGER NOT NULL, created_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','accepted','rejected','uncertain','skipped')),
 attempt_at TEXT NOT NULL DEFAULT '', provider_id TEXT NOT NULL DEFAULT '', send_ref TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(user_id,scope,subscriber_id)
);
DROP TRIGGER IF EXISTS mail_confirm_pending;
CREATE TRIGGER mail_confirm_pending AFTER UPDATE OF consumed ON mail_pending WHEN OLD.consumed=0 AND NEW.consumed=1 BEGIN
 INSERT INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,withdrawn_at,topics_json)
 VALUES(NEW.user_id,NEW.scope,NEW.subscriber_id,NEW.email,'','',CASE WHEN json_array_length(NEW.topics_json)>0 THEN 'Public signup confirmed by email (selected interests)' ELSE 'Public signup confirmed by email' END,CURRENT_TIMESTAMP,'active','',NEW.topics_json)
 ON CONFLICT(user_id,scope,email) DO UPDATE SET status='active',consent_source=excluded.consent_source,consent_at=excluded.consent_at,withdrawn_at='',interest='',topics_json=excluded.topics_json WHERE mail_subscribers.status<>'active';
 INSERT OR IGNORE INTO mail_welcome_jobs(user_id,scope,subscriber_id,email,consent_at,settings_version,config_version,created_at)
 SELECT s.user_id,s.scope,s.id,s.email,s.consent_at,w.version,c.version,strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM mail_subscribers s JOIN mail_welcome_settings w ON w.user_id=s.user_id AND w.scope=s.scope
 JOIN mail_connections c ON c.user_id=s.user_id AND c.scope=s.scope
 WHERE changes()=1 AND s.user_id=NEW.user_id AND s.scope=NEW.scope AND s.id=NEW.subscriber_id
 AND s.status='active' AND w.enabled=1 AND c.verified=1 AND c.signup_enabled=1 AND c.version=w.config_version AND NEW.config_version=c.version;
END;
-- Changing sender or pausing signup invalidates approval and unsent welcomes.
CREATE TRIGGER mail_welcome_connection_changed AFTER UPDATE ON mail_connections
 WHEN NEW.version<>OLD.version OR (OLD.signup_enabled=1 AND NEW.signup_enabled=0) BEGIN
 UPDATE mail_welcome_settings SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND scope=NEW.scope;
 UPDATE mail_welcome_jobs SET status='skipped' WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='pending';
END;
CREATE TRIGGER mail_welcome_settings_changed AFTER UPDATE ON mail_welcome_settings
 WHEN NEW.version<>OLD.version OR NEW.enabled=0 BEGIN
 UPDATE mail_welcome_jobs SET status='skipped' WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='pending';
END;
CREATE TRIGGER mail_welcome_event AFTER INSERT ON mail_delivery_events WHEN NEW.source='welcome' BEGIN
 UPDATE mail_welcome_jobs SET provider_id=NEW.provider_id,status=CASE WHEN status IN ('sending','uncertain') THEN 'accepted' ELSE status END
 WHERE user_id=NEW.user_id AND scope=NEW.scope AND subscriber_id=NEW.subscriber_id AND config_version=NEW.config_version AND (provider_id='' OR provider_id=NEW.provider_id);
 INSERT OR IGNORE INTO mail_suppressions(user_id,scope,email,reason,created_at)
 SELECT NEW.user_id,NEW.scope,NEW.email,CASE WHEN NEW.kind='email.complained' THEN 'complaint' WHEN NEW.kind='email.suppressed' THEN 'provider suppression' ELSE 'hard bounce' END,NEW.event_at
 WHERE NEW.hard_bounce=1 OR NEW.kind IN ('email.complained','email.suppressed');
 UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=NEW.event_at
 WHERE user_id=NEW.user_id AND scope=NEW.scope AND email=NEW.email AND status='active' AND (NEW.hard_bounce=1 OR NEW.kind IN ('email.complained','email.suppressed'));
END;
