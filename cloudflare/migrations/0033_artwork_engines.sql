-- Provider opt-ins remain independent, while all variants share the existing
-- owner and installation attempt limits.
ALTER TABLE ai_artwork_preferences ADD COLUMN pollinations_enabled INTEGER NOT NULL DEFAULT 0 CHECK(pollinations_enabled IN (0,1));
