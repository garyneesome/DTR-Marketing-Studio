CREATE TABLE IF NOT EXISTS mail_connections (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 slug TEXT NOT NULL UNIQUE,
 brand TEXT NOT NULL,
 sender TEXT NOT NULL,
 encrypted_key TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1,
 verified INTEGER NOT NULL DEFAULT 0,
 signup_enabled INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,scope)
);
CREATE TABLE IF NOT EXISTS mail_tests (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 draft_id TEXT NOT NULL,
 draft_revision INTEGER NOT NULL,
 config_version INTEGER NOT NULL,
 state TEXT NOT NULL,
 provider_id TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,scope,draft_id,draft_revision,config_version)
);
CREATE TABLE IF NOT EXISTS mail_send_usage (
 bucket TEXT NOT NULL,
 day TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(bucket,day)
);
CREATE TABLE IF NOT EXISTS mail_pending (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 email TEXT NOT NULL,
 subscriber_id TEXT NOT NULL,
 token_hash TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 consumed INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,scope,email)
);
CREATE TRIGGER IF NOT EXISTS mail_confirm_pending
AFTER UPDATE OF consumed ON mail_pending WHEN OLD.consumed=0 AND NEW.consumed=1
BEGIN
 INSERT INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,withdrawn_at)
 VALUES(NEW.user_id,NEW.scope,NEW.subscriber_id,NEW.email,'','','Public signup confirmed by email',CURRENT_TIMESTAMP,'active','')
 ON CONFLICT(user_id,scope,email) DO UPDATE SET status='active',consent_source=excluded.consent_source,consent_at=excluded.consent_at,withdrawn_at='';
END;
CREATE TABLE IF NOT EXISTS mail_unsubscribe_tokens (
 token_hash TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 subscriber_id TEXT NOT NULL
);
