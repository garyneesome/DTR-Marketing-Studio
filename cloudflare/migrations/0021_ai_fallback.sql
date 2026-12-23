ALTER TABLE ai_preferences ADD COLUMN gemini INTEGER NOT NULL DEFAULT 0 CHECK(gemini IN (0,1));
ALTER TABLE ai_preferences ADD COLUMN groq INTEGER NOT NULL DEFAULT 0 CHECK(groq IN (0,1));
ALTER TABLE ai_preferences ADD COLUMN fallback_enabled INTEGER NOT NULL DEFAULT 0 CHECK(fallback_enabled IN (0,1));
ALTER TABLE ai_attempts ADD COLUMN provider TEXT NOT NULL DEFAULT 'cloudflare';
ALTER TABLE ai_attempts ADD COLUMN request_id TEXT NOT NULL DEFAULT '';
