-- Short-lived, one-use mailbox-verified preference recovery. No address in
-- the public URL. Changing interests creates a fresh consent revision.
CREATE TABLE mail_preference_requests (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 subscriber_id TEXT NOT NULL, email TEXT NOT NULL, token_hash TEXT NOT NULL PRIMARY KEY,
 consent_at TEXT NOT NULL, topics_json TEXT NOT NULL, interest TEXT NOT NULL,
 config_version INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
 consumed INTEGER NOT NULL DEFAULT 0, selected_json TEXT NOT NULL DEFAULT '[]',
 provider_id TEXT NOT NULL DEFAULT ''
);
CREATE INDEX mail_preferences_recent ON mail_preference_requests(user_id,scope,subscriber_id,created_at);
CREATE TRIGGER mail_preference_apply AFTER UPDATE OF consumed ON mail_preference_requests
 WHEN OLD.consumed=0 AND NEW.consumed=1 BEGIN
 UPDATE mail_subscribers SET interest='',topics_json=NEW.selected_json,
 status=CASE WHEN json_array_length(NEW.selected_json)>0 THEN 'active' ELSE 'unsubscribed' END,
 withdrawn_at=CASE WHEN json_array_length(NEW.selected_json)>0 THEN '' ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END,
 consent_at=CASE WHEN json_array_length(NEW.selected_json)>0 THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE consent_at END,
 consent_source=CASE WHEN json_array_length(NEW.selected_json)>0 THEN 'Public signup confirmed by email (selected interests)' ELSE consent_source END
 WHERE user_id=NEW.user_id AND scope=NEW.scope AND id=NEW.subscriber_id AND email=NEW.email
 AND status='active' AND consent_at=NEW.consent_at AND interest=NEW.interest AND topics_json=NEW.topics_json;
END;
CREATE TRIGGER mail_preference_bounce AFTER INSERT ON mail_delivery_events WHEN NEW.source='preference' BEGIN
 INSERT OR IGNORE INTO mail_suppressions(user_id,scope,email,reason,created_at)
 SELECT NEW.user_id,NEW.scope,NEW.email,CASE WHEN NEW.kind='email.complained' THEN 'complaint' WHEN NEW.kind='email.suppressed' THEN 'provider suppression' ELSE 'hard bounce' END,NEW.event_at
 WHERE NEW.hard_bounce=1 OR NEW.kind IN ('email.complained','email.suppressed');
 UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=NEW.event_at
 WHERE user_id=NEW.user_id AND scope=NEW.scope AND email=NEW.email AND status='active' AND (NEW.hard_bounce=1 OR NEW.kind IN ('email.complained','email.suppressed'));
END;
