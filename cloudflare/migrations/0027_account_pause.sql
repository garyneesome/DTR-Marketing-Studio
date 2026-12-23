-- Account-wide pause is reversible; never delete data or resume old queues automatically.
CREATE TABLE studio_account_activity (
 user_id INTEGER PRIMARY KEY REFERENCES studio_users(id),
 paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),
 version INTEGER NOT NULL DEFAULT 1,
 changed_at TEXT NOT NULL
);
CREATE TRIGGER account_pause_insert AFTER INSERT ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND state='queued';
 UPDATE mail_connections SET signup_enabled=0 WHERE user_id=NEW.user_id AND signup_enabled=1;
 UPDATE buffer_metrics_settings SET enabled=0 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_weekly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_monthly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE woo_report_preferences SET enabled=0,tracking_enabled=0,generation=generation+1 WHERE user_id=NEW.user_id AND (enabled=1 OR tracking_enabled=1);
END;
CREATE TRIGGER account_pause_update AFTER UPDATE ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE mail_campaigns SET state='paused' WHERE user_id=NEW.user_id AND state='queued';
 UPDATE mail_connections SET signup_enabled=0 WHERE user_id=NEW.user_id AND signup_enabled=1;
 UPDATE buffer_metrics_settings SET enabled=0 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_weekly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE dex_monthly SET enabled=0,version=version+1 WHERE user_id=NEW.user_id AND enabled=1;
 UPDATE woo_report_preferences SET enabled=0,tracking_enabled=0,generation=generation+1 WHERE user_id=NEW.user_id AND (enabled=1 OR tracking_enabled=1);
END;
CREATE TRIGGER account_pause_guard_mail_campaigns_insert BEFORE INSERT ON mail_campaigns
 WHEN NEW.state='queued' AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_mail_campaigns_update BEFORE UPDATE ON mail_campaigns
 WHEN NEW.state='queued' AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_mail_connections_insert BEFORE INSERT ON mail_connections
 WHEN NEW.signup_enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_mail_connections_update BEFORE UPDATE ON mail_connections
 WHEN NEW.signup_enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_buffer_metrics_settings_insert BEFORE INSERT ON buffer_metrics_settings
 WHEN NEW.enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_buffer_metrics_settings_update BEFORE UPDATE ON buffer_metrics_settings
 WHEN NEW.enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_dex_weekly_insert BEFORE INSERT ON dex_weekly
 WHEN NEW.enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_dex_weekly_update BEFORE UPDATE ON dex_weekly
 WHEN NEW.enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_dex_monthly_insert BEFORE INSERT ON dex_monthly
 WHEN NEW.enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_dex_monthly_update BEFORE UPDATE ON dex_monthly
 WHEN NEW.enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_woo_report_preferences_insert BEFORE INSERT ON woo_report_preferences
 WHEN (NEW.enabled=1 OR NEW.tracking_enabled=1) AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER account_pause_guard_woo_report_preferences_update BEFORE UPDATE ON woo_report_preferences
 WHEN (NEW.enabled=1 OR NEW.tracking_enabled=1) AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
