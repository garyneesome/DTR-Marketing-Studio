CREATE TABLE IF NOT EXISTS mail_artwork (
 user_id INTEGER NOT NULL,
 scope TEXT NOT NULL,
 image_id TEXT NOT NULL,
 label TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,scope,image_id),
 FOREIGN KEY(user_id,image_id) REFERENCES private_media(user_id,id)
);
