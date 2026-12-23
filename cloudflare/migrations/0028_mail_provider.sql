ALTER TABLE mail_connections ADD COLUMN provider TEXT NOT NULL DEFAULT 'resend' CHECK(provider IN ('resend','forwardemail'));
ALTER TABLE mail_connections ADD COLUMN daily_limit INTEGER NOT NULL DEFAULT 20 CHECK(daily_limit BETWEEN 1 AND 150);
CREATE TABLE mail_forward_webhooks (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 encrypted_secret TEXT NOT NULL,
 config_version INTEGER NOT NULL,
 verified_at TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(user_id,scope)
);
