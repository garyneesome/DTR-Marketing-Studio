CREATE TABLE IF NOT EXISTS av_media (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 id TEXT NOT NULL,
 mime TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes >= 12 AND bytes <= 40000000),
 state TEXT NOT NULL CHECK(state IN ('uploading','ready','deleting')),
 touched TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,id)
);
CREATE TABLE IF NOT EXISTS av_parts (
 user_id INTEGER NOT NULL,
 id TEXT NOT NULL,
 part INTEGER NOT NULL,
 digest TEXT NOT NULL,
 PRIMARY KEY(user_id,id,part),
 FOREIGN KEY(user_id,id) REFERENCES av_media(user_id,id)
);
CREATE VIEW IF NOT EXISTS workspace_av_refs AS
 SELECT w.user_id,json_extract(d.value,'$.audioId') AS id FROM workspaces w JOIN json_each(w.body,'$.campaigns') c JOIN json_each(c.value,'$.drafts') d WHERE json_extract(d.value,'$.audioId') IS NOT NULL AND json_extract(d.value,'$.audioId')<>''
 UNION
 SELECT w.user_id,json_extract(d.value,'$.videoId') FROM workspaces w JOIN json_each(w.body,'$.campaigns') c JOIN json_each(c.value,'$.drafts') d WHERE json_extract(d.value,'$.videoId') IS NOT NULL AND json_extract(d.value,'$.videoId')<>''
 UNION
 SELECT w.user_id,json_extract(f.value,'$.id') FROM workspaces w JOIN json_each(w.body,'$.campaigns') c JOIN json_each(c.value,'$.drafts') d JOIN json_each(d.value,'$.footageClips') f WHERE json_extract(f.value,'$.id') IS NOT NULL AND json_extract(f.value,'$.id')<>''
 UNION
 SELECT w.user_id,json_extract(f.value,'$.id') FROM workspaces w JOIN json_each(w.body,'$.mediaFavourites') f WHERE json_extract(f.value,'$.kind') IN ('Music track','Footage','Finished video') AND json_extract(f.value,'$.id') IS NOT NULL AND json_extract(f.value,'$.id')<>'';
CREATE TRIGGER IF NOT EXISTS av_refs_update AFTER UPDATE OF body ON workspaces
WHEN EXISTS (SELECT 1 FROM workspace_av_refs r WHERE r.user_id=NEW.user_id AND NOT EXISTS(SELECT 1 FROM av_media a WHERE a.user_id=r.user_id AND a.id=r.id AND a.state='ready'))
BEGIN SELECT RAISE(ABORT,'STUDIO_AV_REFERENCE'); END;
CREATE TRIGGER IF NOT EXISTS av_refs_insert AFTER INSERT ON workspaces
WHEN EXISTS (SELECT 1 FROM workspace_av_refs r WHERE r.user_id=NEW.user_id AND NOT EXISTS(SELECT 1 FROM av_media a WHERE a.user_id=r.user_id AND a.id=r.id AND a.state='ready'))
BEGIN SELECT RAISE(ABORT,'STUDIO_AV_REFERENCE'); END;
