-- Legacy files have unknown age: grant them a full day of grace from migration.
ALTER TABLE private_media ADD COLUMN last_touched_at INTEGER NOT NULL DEFAULT 0;
UPDATE private_media SET last_touched_at=unixepoch()*1000 WHERE last_touched_at=0;
CREATE TABLE IF NOT EXISTS media_cleanup_claims (
 user_id INTEGER NOT NULL REFERENCES studio_users(id), image_id TEXT NOT NULL,
 claim TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('deleting','deleted')),
 claimed_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,image_id)
);
-- Conservative substring matching includes every nested saved business,
-- branding record, favourite, draft, campaign and receipt. Saved reusable
-- newsletter uploads and stock source assets are intentionally protected.
CREATE VIEW media_usage AS
 SELECT m.*,
 CASE WHEN
 EXISTS(SELECT 1 FROM workspaces w WHERE w.user_id=m.user_id AND instr(w.body,m.id)>0)
 OR EXISTS(SELECT 1 FROM mail_drafts d WHERE d.user_id=m.user_id AND instr(d.body,m.id)>0)
 OR EXISTS(SELECT 1 FROM mail_campaigns c WHERE c.user_id=m.user_id AND instr(c.body,m.id)>0)
 OR EXISTS(SELECT 1 FROM buffer_receipts b WHERE b.user_id=m.user_id AND (instr(b.receipt,m.id)>0 OR instr(COALESCE(b.preview,''),m.id)>0))
 OR EXISTS(SELECT 1 FROM mail_artwork a WHERE a.user_id=m.user_id AND a.image_id=m.id)
 OR EXISTS(SELECT 1 FROM stock_photo_sources s WHERE s.user_id=m.user_id AND s.image_id=m.id)
 OR EXISTS(SELECT 1 FROM dex_weekly w WHERE w.user_id=m.user_id AND instr(w.items,m.id)>0)
 OR EXISTS(SELECT 1 FROM dex_monthly w WHERE w.user_id=m.user_id AND instr(w.items,m.id)>0)
 THEN 1 ELSE 0 END AS protected
 FROM private_media m;
-- A claim is the atomic boundary: subsequent writes cannot attach a
-- deleting or removed file. A deliberate re-upload clears a completed claim
-- only after the file has been written again.
CREATE TRIGGER media_reference_workspaces_insert BEFORE INSERT ON workspaces
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.body,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_workspaces_update BEFORE UPDATE ON workspaces
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.body,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_mail_drafts_insert BEFORE INSERT ON mail_drafts
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.body,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_mail_drafts_update BEFORE UPDATE ON mail_drafts
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.body,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_mail_campaigns_insert BEFORE INSERT ON mail_campaigns
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.body,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_mail_campaigns_update BEFORE UPDATE ON mail_campaigns
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.body,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_buffer_receipts_insert BEFORE INSERT ON buffer_receipts
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND (instr(NEW.receipt,c.image_id)>0 OR instr(COALESCE(NEW.preview,''),c.image_id)>0))
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_buffer_receipts_update BEFORE UPDATE ON buffer_receipts
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND (instr(NEW.receipt,c.image_id)>0 OR instr(COALESCE(NEW.preview,''),c.image_id)>0))
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_mail_artwork_insert BEFORE INSERT ON mail_artwork
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND NEW.image_id=c.image_id)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_mail_artwork_update BEFORE UPDATE ON mail_artwork
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND NEW.image_id=c.image_id)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_stock_photo_sources_insert BEFORE INSERT ON stock_photo_sources
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND NEW.image_id=c.image_id)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_stock_photo_sources_update BEFORE UPDATE ON stock_photo_sources
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND NEW.image_id=c.image_id)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_dex_weekly_insert BEFORE INSERT ON dex_weekly
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.items,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_dex_weekly_update BEFORE UPDATE ON dex_weekly
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.items,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_dex_monthly_insert BEFORE INSERT ON dex_monthly
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.items,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
CREATE TRIGGER media_reference_dex_monthly_update BEFORE UPDATE ON dex_monthly
 WHEN EXISTS(SELECT 1 FROM media_cleanup_claims c WHERE c.user_id=NEW.user_id AND instr(NEW.items,c.image_id)>0)
 BEGIN SELECT RAISE(ABORT,'STUDIO_MEDIA_REFERENCE'); END;
