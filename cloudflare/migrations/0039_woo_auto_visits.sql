-- Separate opt-in for aggregate website request collection; old preferences remain off.
ALTER TABLE woo_report_preferences ADD COLUMN visits_enabled INTEGER NOT NULL DEFAULT 0 CHECK(visits_enabled IN (0,1));
DROP TRIGGER IF EXISTS account_pause_insert;
CREATE TRIGGER account_pause_insert AFTER INSERT ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND state='queued';
 UPDATE mail_connections SET signup_enabled=0 WHERE user_id=NEW.user_id AND signup_enabled=1;
 UPDATE buffer_metrics_settings SET enabled=0 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_weekly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_monthly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE woo_report_preferences SET enabled=0,tracking_enabled=0,visits_enabled=0,generation=generation+1 WHERE user_id=NEW.user_id AND (enabled=1 OR tracking_enabled=1 OR visits_enabled=1);
END;
DROP TRIGGER IF EXISTS account_pause_update;
CREATE TRIGGER account_pause_update AFTER UPDATE ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND state='queued';
 UPDATE mail_connections SET signup_enabled=0 WHERE user_id=NEW.user_id AND signup_enabled=1;
 UPDATE buffer_metrics_settings SET enabled=0 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_weekly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_monthly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE woo_report_preferences SET enabled=0,tracking_enabled=0,visits_enabled=0,generation=generation+1 WHERE user_id=NEW.user_id AND (enabled=1 OR tracking_enabled=1 OR visits_enabled=1);
END;
DROP TRIGGER IF EXISTS account_pause_guard_woo_report_preferences_insert;
CREATE TRIGGER account_pause_guard_woo_report_preferences_insert BEFORE INSERT ON woo_report_preferences
 WHEN (NEW.enabled=1 OR NEW.tracking_enabled=1 OR NEW.visits_enabled=1) AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
DROP TRIGGER IF EXISTS account_pause_guard_woo_report_preferences_update;
CREATE TRIGGER account_pause_guard_woo_report_preferences_update BEFORE UPDATE ON woo_report_preferences
 WHEN (NEW.enabled=1 OR NEW.tracking_enabled=1 OR NEW.visits_enabled=1) AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
