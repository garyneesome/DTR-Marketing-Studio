ALTER TABLE site_report_connections ADD COLUMN auto_enabled INTEGER NOT NULL DEFAULT 0 CHECK(auto_enabled IN (0,1));
ALTER TABLE site_report_connections ADD COLUMN auto_generation INTEGER NOT NULL DEFAULT 1;
ALTER TABLE site_report_connections ADD COLUMN next_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE site_report_connections ADD COLUMN checked_at TEXT NOT NULL DEFAULT '';
ALTER TABLE site_report_connections ADD COLUMN report_state TEXT NOT NULL DEFAULT '';
ALTER TABLE site_report_connections ADD COLUMN report_json TEXT NOT NULL DEFAULT '';
CREATE INDEX site_auto_due ON site_report_connections(auto_enabled,next_at);
CREATE TRIGGER site_reports_pause_insert AFTER INSERT ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE site_report_connections SET auto_enabled=0,auto_generation=auto_generation+1,report_json='',checked_at='',report_state='' WHERE user_id=NEW.user_id AND auto_enabled=1;
END;
CREATE TRIGGER site_reports_pause_update AFTER UPDATE ON studio_account_activity WHEN NEW.paused=1 BEGIN
 UPDATE site_report_connections SET auto_enabled=0,auto_generation=auto_generation+1,report_json='',checked_at='',report_state='' WHERE user_id=NEW.user_id AND auto_enabled=1;
END;
CREATE TRIGGER site_reports_pause_guard_insert BEFORE INSERT ON site_report_connections
 WHEN NEW.auto_enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
CREATE TRIGGER site_reports_pause_guard_update BEFORE UPDATE ON site_report_connections
 WHEN NEW.auto_enabled=1 AND EXISTS(SELECT 1 FROM studio_account_activity WHERE user_id=NEW.user_id AND paused=1)
 BEGIN SELECT RAISE(ABORT,'STUDIO_ACCOUNT_PAUSED'); END;
