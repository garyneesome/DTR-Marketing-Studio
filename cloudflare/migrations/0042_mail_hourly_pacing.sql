-- Hourly Studio attempt cap, independent of the provider's daily allowance.
ALTER TABLE mail_connections ADD COLUMN hourly_limit INTEGER NOT NULL DEFAULT 30 CHECK(hourly_limit BETWEEN 1 AND 30);
UPDATE mail_connections SET hourly_limit=10 WHERE provider='resend';
ALTER TABLE mail_welcome_jobs ADD COLUMN not_before TEXT NOT NULL DEFAULT '';
