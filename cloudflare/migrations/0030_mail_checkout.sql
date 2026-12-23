-- Pair an explicitly authorised WooCommerce website with a business signup.
-- The one-time displayed signing secret is derived, never stored in D1.
CREATE TABLE mail_checkout_settings (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 generation TEXT NOT NULL, home TEXT NOT NULL, brand TEXT NOT NULL,
 config_version INTEGER NOT NULL, woo_version INTEGER NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 PRIMARY KEY(user_id,scope)
);
CREATE TRIGGER mail_checkout_sender_changed AFTER UPDATE ON mail_connections
 WHEN NEW.version<>OLD.version OR (OLD.signup_enabled=1 AND NEW.signup_enabled=0) BEGIN
 UPDATE mail_checkout_settings SET enabled=0 WHERE user_id=NEW.user_id AND scope=NEW.scope;
END;
CREATE TRIGGER mail_checkout_shop_changed AFTER UPDATE ON woo_connections
 WHEN NEW.version<>OLD.version OR NEW.home<>OLD.home BEGIN
 UPDATE mail_checkout_settings SET enabled=0 WHERE user_id=NEW.user_id AND scope=NEW.scope;
END;
