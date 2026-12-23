CREATE TABLE IF NOT EXISTS ai_preferences (
 user_id INTEGER PRIMARY KEY REFERENCES studio_users(id),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS ai_attempts (
 id INTEGER PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 day TEXT NOT NULL,
 at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_attempts_day ON ai_attempts(day,user_id,at);
