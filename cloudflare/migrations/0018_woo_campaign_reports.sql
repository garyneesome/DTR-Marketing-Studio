-- A separate opt-in prevents existing shop-wide reporting users from
-- automatically enabling campaign-specific background data collection.
ALTER TABLE woo_report_preferences ADD COLUMN tracking_enabled INTEGER NOT NULL DEFAULT 0 CHECK(tracking_enabled IN (0,1));
