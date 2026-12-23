ALTER TABLE mail_recipients ADD COLUMN send_ref TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN delivered_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN opened_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN clicked_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN bounced_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN complained_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN suppressed_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_recipients ADD COLUMN failed_at TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_tests ADD COLUMN recipient TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_tests ADD COLUMN send_ref TEXT NOT NULL DEFAULT '';
ALTER TABLE mail_pending ADD COLUMN provider_id TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS mail_webhooks (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 encrypted_secret TEXT NOT NULL,
 verified_at TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(user_id,scope)
);
CREATE TABLE IF NOT EXISTS mail_suppressions (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 email TEXT NOT NULL,
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,scope,email)
);
CREATE TABLE IF NOT EXISTS mail_delivery_events (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 event_id TEXT NOT NULL,
 provider_id TEXT NOT NULL,
 source TEXT NOT NULL,
 config_version INTEGER NOT NULL DEFAULT 0,
 campaign_id TEXT NOT NULL DEFAULT '',
 subscriber_id TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL,
 kind TEXT NOT NULL,
 event_at TEXT NOT NULL,
 hard_bounce INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,scope,event_id)
);
CREATE INDEX IF NOT EXISTS mail_recipient_provider ON mail_recipients(provider_id);
CREATE INDEX IF NOT EXISTS mail_recipient_send_ref ON mail_recipients(send_ref);
CREATE TRIGGER IF NOT EXISTS mail_delivery_apply AFTER INSERT ON mail_delivery_events BEGIN
 UPDATE mail_recipients SET
  provider_id=CASE WHEN provider_id='' THEN NEW.provider_id ELSE provider_id END,
  status=CASE WHEN status IN ('sending','uncertain') THEN 'accepted' ELSE status END,
  delivered_at=CASE WHEN NEW.kind='email.delivered' AND delivered_at='' THEN NEW.event_at ELSE delivered_at END,
  opened_at=CASE WHEN NEW.kind='email.opened' AND opened_at='' THEN NEW.event_at ELSE opened_at END,
  clicked_at=CASE WHEN NEW.kind='email.clicked' AND clicked_at='' THEN NEW.event_at ELSE clicked_at END,
  bounced_at=CASE WHEN NEW.kind='email.bounced' AND bounced_at='' THEN NEW.event_at ELSE bounced_at END,
  complained_at=CASE WHEN NEW.kind='email.complained' AND complained_at='' THEN NEW.event_at ELSE complained_at END,
  suppressed_at=CASE WHEN NEW.kind='email.suppressed' AND suppressed_at='' THEN NEW.event_at ELSE suppressed_at END,
  failed_at=CASE WHEN NEW.kind='email.failed' AND failed_at='' THEN NEW.event_at ELSE failed_at END
 WHERE NEW.source='campaign' AND campaign_id=NEW.campaign_id AND subscriber_id=NEW.subscriber_id AND (provider_id='' OR provider_id=NEW.provider_id);
 INSERT OR IGNORE INTO mail_suppressions(user_id,scope,email,reason,created_at)
 SELECT NEW.user_id,NEW.scope,NEW.email,CASE WHEN NEW.kind='email.complained' THEN 'complaint' WHEN NEW.kind='email.suppressed' THEN 'provider suppression' ELSE 'hard bounce' END,NEW.event_at
 WHERE NEW.source IN ('campaign','signup') AND (NEW.hard_bounce=1 OR NEW.kind IN ('email.complained','email.suppressed'));
 UPDATE mail_subscribers SET status='unsubscribed',withdrawn_at=NEW.event_at
 WHERE user_id=NEW.user_id AND scope=NEW.scope AND email=NEW.email AND status='active' AND NEW.source IN ('campaign','signup') AND (NEW.hard_bounce=1 OR NEW.kind IN ('email.complained','email.suppressed'));
 UPDATE mail_webhooks SET verified_at=NEW.event_at WHERE user_id=NEW.user_id AND scope=NEW.scope AND EXISTS(SELECT 1 FROM mail_connections c WHERE c.user_id=NEW.user_id AND c.scope=NEW.scope AND c.version=NEW.config_version);
END;
