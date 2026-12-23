-- Preserve the encrypted writing keys; extend the same owner vault to discovery/artwork.
ALTER TABLE ai_owner_connections RENAME TO ai_owner_connections_previous;
CREATE TABLE ai_owner_connections (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 provider TEXT NOT NULL CHECK(provider IN ('gemini','groq','tavily','pexels','pollinations_image')),
 encrypted_key TEXT NOT NULL, model TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 verified_at TEXT NOT NULL DEFAULT '', last_check INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,provider)
);
INSERT INTO ai_owner_connections SELECT * FROM ai_owner_connections_previous;
DROP TABLE ai_owner_connections_previous;
