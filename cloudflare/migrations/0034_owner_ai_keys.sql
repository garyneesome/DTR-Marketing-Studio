-- Personal credentials are encrypted and isolated from workspace backups.
CREATE TABLE ai_owner_connections (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), provider TEXT NOT NULL CHECK(provider IN ('gemini','groq')),
 encrypted_key TEXT NOT NULL, model TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 verified_at TEXT NOT NULL DEFAULT '', last_check INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,provider)
);
