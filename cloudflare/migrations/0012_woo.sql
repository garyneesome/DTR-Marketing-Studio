CREATE TABLE IF NOT EXISTS woo_connections (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 scope TEXT NOT NULL,
 home TEXT NOT NULL,
 encrypted TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1,
 verified_at TEXT NOT NULL,
 PRIMARY KEY(user_id,scope)
);
