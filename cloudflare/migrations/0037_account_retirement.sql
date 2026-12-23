-- User requests are reversible until an administrator seals them outside the web app.
-- No real account is deleted by applying this migration.
CREATE TABLE studio_retirement_requests (
 user_id INTEGER PRIMARY KEY, subject TEXT NOT NULL UNIQUE,
 reference TEXT NOT NULL UNIQUE, state TEXT NOT NULL CHECK(state IN ('requested','sealed','retired')),
 requested_at TEXT NOT NULL, sealed_at TEXT NOT NULL DEFAULT '', retired_at TEXT NOT NULL DEFAULT '',
 media_verified INTEGER NOT NULL DEFAULT 0 CHECK(media_verified IN (0,1))
);
CREATE TRIGGER studio_retirement_transition BEFORE UPDATE ON studio_retirement_requests BEGIN
 SELECT CASE WHEN NEW.user_id<>OLD.user_id OR NEW.subject<>OLD.subject OR NEW.reference<>OLD.reference OR NEW.requested_at<>OLD.requested_at THEN RAISE(ABORT,'STUDIO_RETIREMENT_IDENTITY') END;
 SELECT CASE WHEN NOT ((OLD.state='requested' AND NEW.state='sealed' AND NEW.media_verified=0 AND datetime(NEW.sealed_at) IS NOT NULL AND datetime(NEW.sealed_at)>=datetime(OLD.requested_at) AND datetime(OLD.requested_at)<=datetime('now','-1 day') AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=OLD.user_id AND paused=1)) OR (OLD.state='sealed' AND NEW.state='retired' AND NEW.media_verified=1 AND NEW.sealed_at=OLD.sealed_at AND datetime(NEW.retired_at)>=datetime(OLD.sealed_at))) THEN RAISE(ABORT,'STUDIO_RETIREMENT_REVIEW') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM mail_recipients r JOIN mail_campaigns c ON c.id=r.campaign_id WHERE c.user_id=OLD.user_id AND r.status='sending') OR EXISTS(SELECT 1 FROM mail_welcome_jobs WHERE user_id=OLD.user_id AND status='sending') THEN RAISE(ABORT,'STUDIO_RETIREMENT_IN_FLIGHT') END;
END;
CREATE TRIGGER studio_retirement_no_unseal BEFORE DELETE ON studio_retirement_requests WHEN OLD.state<>'requested' BEGIN
 SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED');
END;
-- Prevent old signed-in sessions from recreating a retired account.
CREATE TRIGGER studio_retirement_no_recreate BEFORE INSERT ON studio_users
 WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE subject=NEW.subject AND state IN ('sealed','retired'))
 BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_no_unlock BEFORE UPDATE ON studio_account_activity
 WHEN NEW.paused=0 AND EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id)
 BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_LOCKED'); END;
-- Operator separately verifies the two exact R2 prefixes are empty, then
-- sets media_verified=1. Final D1 removal is one atomic statement.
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
 DELETE FROM studio_users WHERE id=NEW.user_id AND subject=NEW.subject;
END;
CREATE TRIGGER studio_retirement_guard_mail_delivery_events BEFORE INSERT ON mail_delivery_events WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_suppressions BEFORE INSERT ON mail_suppressions WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_audience_revision BEFORE INSERT ON mail_audience_revision WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_welcome_jobs BEFORE INSERT ON mail_welcome_jobs WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_welcome_settings BEFORE INSERT ON mail_welcome_settings WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_webhooks BEFORE INSERT ON mail_webhooks WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_migration_state BEFORE INSERT ON mail_migration_state WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
CREATE TRIGGER studio_retirement_guard_mail_migration_jobs BEFORE INSERT ON mail_migration_jobs WHEN EXISTS(SELECT 1 FROM studio_retirement_requests WHERE user_id=NEW.user_id AND state IN ('sealed','retired')) BEGIN SELECT RAISE(ABORT,'STUDIO_RETIREMENT_SEALED'); END;
