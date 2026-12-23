CREATE TABLE IF NOT EXISTS mail_drafts (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 id TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 body TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,scope,id)
);
CREATE TABLE IF NOT EXISTS mail_subscribers (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 id TEXT NOT NULL,
 email TEXT NOT NULL,
 name TEXT NOT NULL DEFAULT '',
 interest TEXT NOT NULL DEFAULT '',
 consent_source TEXT NOT NULL,
 consent_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('active','unsubscribed')),
 withdrawn_at TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(user_id,scope,id),
 UNIQUE(user_id,scope,email)
);
