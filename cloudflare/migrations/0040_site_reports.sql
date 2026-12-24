CREATE TABLE site_report_connections (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 home TEXT NOT NULL, encrypted TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 verified_at TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(user_id,scope)
);
DROP TRIGGER IF EXISTS studio_retirement_purge;
CREATE TRIGGER studio_retirement_purge AFTER UPDATE OF state ON studio_retirement_requests WHEN OLD.state='sealed' AND NEW.state='retired' BEGIN
 DELETE FROM mail_recipients WHERE campaign_id IN (SELECT id FROM mail_campaigns WHERE user_id=NEW.user_id);
 DELETE FROM mail_send_usage WHERE bucket='forward-owner:'||NEW.user_id OR bucket LIKE 'scope:'||NEW.user_id||':%' OR bucket LIKE 'forward-scope:'||NEW.user_id||':%';
 DELETE FROM mail_artwork WHERE user_id=NEW.user_id;
 DELETE FROM stock_photo_sources WHERE user_id=NEW.user_id;
 DELETE FROM av_parts WHERE user_id=NEW.user_id;
 DELETE FROM media_cleanup_claims WHERE user_id=NEW.user_id;
 DELETE FROM ai_artwork_attempts WHERE user_id=NEW.user_id;
 DELETE FROM ai_artwork_preferences WHERE user_id=NEW.user_id;
 DELETE FROM ai_attempts WHERE user_id=NEW.user_id;
 DELETE FROM ai_owner_connections WHERE user_id=NEW.user_id;
 DELETE FROM ai_preferences WHERE user_id=NEW.user_id;
 DELETE FROM buffer_metrics_settings WHERE user_id=NEW.user_id;
 DELETE FROM buffer_receipts WHERE user_id=NEW.user_id;
 DELETE FROM buffer_recovery_audit WHERE user_id=NEW.user_id;
 DELETE FROM dex_monthly WHERE user_id=NEW.user_id;
 DELETE FROM dex_weekly WHERE user_id=NEW.user_id;
 DELETE FROM discovery_attempts WHERE user_id=NEW.user_id;
 DELETE FROM discovery_preferences WHERE user_id=NEW.user_id;
 DELETE FROM mail_audience_revision WHERE user_id=NEW.user_id;
 DELETE FROM mail_campaigns WHERE user_id=NEW.user_id;
 DELETE FROM mail_checkout_settings WHERE user_id=NEW.user_id;
 DELETE FROM mail_connections WHERE user_id=NEW.user_id;
 DELETE FROM mail_delivery_events WHERE user_id=NEW.user_id;
 DELETE FROM mail_drafts WHERE user_id=NEW.user_id;
 DELETE FROM mail_forward_webhooks WHERE user_id=NEW.user_id;
 DELETE FROM mail_imported_drafts WHERE user_id=NEW.user_id;
 DELETE FROM mail_legacy_history WHERE user_id=NEW.user_id;
 DELETE FROM mail_migration_jobs WHERE user_id=NEW.user_id;
 DELETE FROM mail_migration_state WHERE user_id=NEW.user_id;
 DELETE FROM mail_pending WHERE user_id=NEW.user_id;
 DELETE FROM mail_preference_requests WHERE user_id=NEW.user_id;
 DELETE FROM mail_subscribers WHERE user_id=NEW.user_id;
 DELETE FROM mail_suppressions WHERE user_id=NEW.user_id;
 DELETE FROM mail_tests WHERE user_id=NEW.user_id;
 DELETE FROM mail_unsubscribe_tokens WHERE user_id=NEW.user_id;
 DELETE FROM mail_webhooks WHERE user_id=NEW.user_id;
 DELETE FROM mail_welcome_jobs WHERE user_id=NEW.user_id;
 DELETE FROM mail_welcome_settings WHERE user_id=NEW.user_id;
 DELETE FROM provider_credentials WHERE user_id=NEW.user_id;
 DELETE FROM provider_daily_usage WHERE user_id=NEW.user_id;
 DELETE FROM stock_photo_choices WHERE user_id=NEW.user_id;
 DELETE FROM stock_video_choices WHERE user_id=NEW.user_id;
 DELETE FROM woo_connections WHERE user_id=NEW.user_id;
 DELETE FROM woo_report_preferences WHERE user_id=NEW.user_id;
 DELETE FROM private_media WHERE user_id=NEW.user_id;
 DELETE FROM av_media WHERE user_id=NEW.user_id;
 DELETE FROM workspaces WHERE user_id=NEW.user_id;
 DELETE FROM studio_account_activity WHERE user_id=NEW.user_id;
 DELETE FROM site_report_connections WHERE user_id=NEW.user_id;
 DELETE FROM studio_users WHERE id=NEW.user_id AND subject=NEW.subject;
END;
