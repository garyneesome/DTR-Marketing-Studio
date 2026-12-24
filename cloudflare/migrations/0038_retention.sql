-- No deletion on migration. Administrator opts into bounded scheduled cleanup.
CREATE TABLE studio_retention_state (
 id INTEGER PRIMARY KEY CHECK(id=1),
 last_day TEXT NOT NULL, checked_at TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('running','complete','partial')),
 counts TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX retention_pending_expiry ON mail_pending(expires_at);
CREATE INDEX retention_preferences_expiry ON mail_preference_requests(expires_at);
CREATE INDEX retention_stock_photo_expiry ON stock_photo_choices(expires_at);
CREATE INDEX retention_stock_video_expiry ON stock_video_choices(expires_at);
CREATE INDEX retention_discovery_day ON discovery_attempts(day);
CREATE INDEX retention_provider_day ON provider_daily_usage(day);
CREATE INDEX retention_mail_usage_day ON mail_send_usage(day);
