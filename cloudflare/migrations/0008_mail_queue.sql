CREATE TABLE IF NOT EXISTS mail_audience_revision (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(user_id,scope)
);
INSERT OR IGNORE INTO mail_audience_revision(user_id,scope) SELECT DISTINCT user_id,scope FROM mail_subscribers;
CREATE TRIGGER IF NOT EXISTS mail_audience_insert AFTER INSERT ON mail_subscribers BEGIN
 INSERT INTO mail_audience_revision(user_id,scope,revision) VALUES(NEW.user_id,NEW.scope,1) ON CONFLICT(user_id,scope) DO UPDATE SET revision=revision+1;
END;
CREATE TRIGGER IF NOT EXISTS mail_audience_update AFTER UPDATE ON mail_subscribers BEGIN
 INSERT INTO mail_audience_revision(user_id,scope,revision) VALUES(NEW.user_id,NEW.scope,1) ON CONFLICT(user_id,scope) DO UPDATE SET revision=revision+1;
END;
CREATE TABLE IF NOT EXISTS mail_campaigns (
 id TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 draft_id TEXT NOT NULL,
 draft_revision INTEGER NOT NULL,
 config_version INTEGER NOT NULL,
 audience_revision INTEGER NOT NULL,
 expected_count INTEGER NOT NULL,
 interest TEXT NOT NULL,
 body TEXT NOT NULL,
 contact_address TEXT NOT NULL,
 due_at TEXT NOT NULL,
 created_at TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('queued','paused','cancelled','complete')),
 UNIQUE(user_id,scope,draft_id,draft_revision,config_version)
);
CREATE TABLE IF NOT EXISTS mail_recipients (
 campaign_id TEXT NOT NULL REFERENCES mail_campaigns(id),
 subscriber_id TEXT NOT NULL,
 email TEXT NOT NULL,
 consent_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','sending','accepted','rejected','uncertain','skipped')),
 attempt_at TEXT NOT NULL DEFAULT '',
 not_before TEXT NOT NULL DEFAULT '',
 provider_id TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(campaign_id,subscriber_id)
);
CREATE TRIGGER IF NOT EXISTS mail_snapshot_audience AFTER INSERT ON mail_campaigns BEGIN
 INSERT INTO mail_recipients(campaign_id,subscriber_id,email,consent_at,status)
 SELECT NEW.id,id,email,consent_at,'pending' FROM mail_subscribers WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='active' AND (NEW.interest='' OR interest=NEW.interest);
 SELECT CASE WHEN (SELECT COUNT(*) FROM mail_recipients WHERE campaign_id=NEW.id)<>NEW.expected_count THEN RAISE(ABORT,'STUDIO_AUDIENCE_CHANGED') END;
END;
CREATE INDEX IF NOT EXISTS mail_queue_due ON mail_campaigns(state,due_at);
CREATE INDEX IF NOT EXISTS mail_queue_recipients ON mail_recipients(campaign_id,status,not_before);
