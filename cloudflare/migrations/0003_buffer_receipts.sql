CREATE TABLE IF NOT EXISTS buffer_receipts (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 campaign TEXT NOT NULL,
 draft TEXT NOT NULL,
 receipt_key TEXT NOT NULL UNIQUE,
 channel_id TEXT NOT NULL,
 kind TEXT NOT NULL,
 channel_name TEXT NOT NULL,
 receipt TEXT NOT NULL,
 preview TEXT,
 created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,campaign,draft)
);
CREATE TABLE IF NOT EXISTS buffer_recovery_audit (
 user_id INTEGER NOT NULL REFERENCES studio_users(id),
 receipt_key TEXT NOT NULL,
 attempt_at TEXT NOT NULL,
 resolved_at TEXT NOT NULL,
 PRIMARY KEY(user_id,receipt_key,attempt_at)
);
-- This executes atomically with the workspace write, including racing tabs.
-- No phone handover/reminder/manual completion can be added to a claimed draft.
CREATE TRIGGER IF NOT EXISTS prevent_manual_after_buffer
BEFORE UPDATE OF body ON workspaces
WHEN EXISTS (
 SELECT 1 FROM buffer_receipts r
 JOIN json_each(NEW.body,'$.campaigns') c
 JOIN json_each(c.value,'$.drafts') d
 WHERE r.user_id=NEW.user_id
 AND json_extract(c.value,'$.id')=r.campaign
 AND json_extract(d.value,'$.id')=r.draft
 AND (COALESCE(json_extract(d.value,'$.manualHandoffAt'),'')<>''
 OR COALESCE(json_extract(d.value,'$.manualReminderAt'),'')<>''
 OR COALESCE(json_extract(d.value,'$.manualPublishedOn'),'')<>'')
)
BEGIN
 SELECT RAISE(ABORT,'STUDIO_BUFFER_CLAIM');
END;
