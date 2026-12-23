CREATE TABLE IF NOT EXISTS ai_artwork_preferences (
 user_id INTEGER PRIMARY KEY REFERENCES studio_users(id),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS ai_artwork_attempts (
 id INTEGER PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 job TEXT NOT NULL,
 day TEXT NOT NULL,
 at INTEGER NOT NULL,
 UNIQUE(user_id,job)
);
CREATE INDEX IF NOT EXISTS ai_artwork_attempts_day ON ai_artwork_attempts(day,user_id,at);
