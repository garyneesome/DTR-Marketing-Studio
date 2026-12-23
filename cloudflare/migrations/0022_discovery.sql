CREATE TABLE IF NOT EXISTS discovery_preferences (
 user_id INTEGER PRIMARY KEY REFERENCES studio_users(id),
 tavily INTEGER NOT NULL DEFAULT 0 CHECK(tavily IN (0,1)),
 pexels INTEGER NOT NULL DEFAULT 0 CHECK(pexels IN (0,1))
);
CREATE TABLE IF NOT EXISTS discovery_attempts (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES studio_users(id),
 provider TEXT NOT NULL CHECK(provider IN ('tavily','pexels')), month TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS discovery_attempts_period ON discovery_attempts(provider,month,day,user_id,at);
CREATE TABLE IF NOT EXISTS stock_photo_choices (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 photo_id INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,scope,photo_id)
);
CREATE TABLE IF NOT EXISTS stock_photo_sources (
 user_id INTEGER NOT NULL, scope TEXT NOT NULL, image_id TEXT NOT NULL, photo_id INTEGER NOT NULL,
 creator TEXT NOT NULL, page TEXT NOT NULL, imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,scope,image_id),
 FOREIGN KEY(user_id,image_id) REFERENCES private_media(user_id,id)
);
