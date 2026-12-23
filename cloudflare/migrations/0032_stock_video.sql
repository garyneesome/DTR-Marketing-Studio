-- Short-lived, exact Pexels selections. No direct provider download URL or
-- credential is persisted. Imports recheck the selected source metadata.
CREATE TABLE stock_video_choices (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 video_id INTEGER NOT NULL, page TEXT NOT NULL, creator TEXT NOT NULL,
 expires_at INTEGER NOT NULL, PRIMARY KEY(user_id,scope,video_id)
);
