CREATE TABLE IF NOT EXISTS provider_credentials (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 provider TEXT NOT NULL,
 encrypted TEXT NOT NULL,
 PRIMARY KEY(user_id,provider)
);
CREATE TABLE IF NOT EXISTS provider_daily_usage (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 provider TEXT NOT NULL,
 day TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
 PRIMARY KEY(user_id,provider,day)
);
