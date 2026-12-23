CREATE TABLE IF NOT EXISTS mail_imported_drafts (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), scope TEXT NOT NULL,
 digest TEXT NOT NULL, draft_id TEXT NOT NULL, body TEXT NOT NULL,
 source_revision INTEGER NOT NULL, imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,scope,digest)
);
CREATE TRIGGER mail_import_draft AFTER INSERT ON mail_imported_drafts BEGIN
 SELECT CASE WHEN (SELECT COUNT(*) FROM mail_drafts WHERE user_id=NEW.user_id AND scope=NEW.scope)>=50 THEN RAISE(ABORT,'STUDIO_MAIL_DRAFT_LIMIT') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM workspaces WHERE user_id=NEW.user_id AND revision=NEW.source_revision) THEN RAISE(ABORT,'STUDIO_MAIL_WORKSPACE_CHANGED') END;
 INSERT INTO mail_drafts(user_id,scope,id,body) VALUES(NEW.user_id,NEW.scope,NEW.draft_id,NEW.body);
 UPDATE mail_imported_drafts SET body='{}' WHERE user_id=NEW.user_id AND scope=NEW.scope AND digest=NEW.digest;
END;
