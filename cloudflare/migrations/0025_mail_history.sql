-- Historical snapshots are isolated from live campaign queues and analytics.
CREATE TABLE mail_legacy_history (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 digest TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body)),
 imported_at TEXT NOT NULL,
 PRIMARY KEY(user_id,scope)
);
