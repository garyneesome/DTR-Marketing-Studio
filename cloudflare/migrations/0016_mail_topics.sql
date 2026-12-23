-- Legacy scalar interest is preserved; never reinterpret unknown imported lists.
ALTER TABLE mail_subscribers ADD COLUMN topics_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(topics_json) AND json_type(topics_json)='array');
ALTER TABLE mail_recipients ADD COLUMN topics_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(topics_json) AND json_type(topics_json)='array');
CREATE VIEW mail_subscriber_topic_list AS
 SELECT s.*,CASE WHEN json_array_length(s.topics_json)>0 THEN s.topics_json WHEN s.interest<>'' THEN json_array(s.interest) ELSE '[]' END AS effective_topics FROM mail_subscribers s;
DROP TRIGGER IF EXISTS mail_snapshot_audience;
CREATE TRIGGER mail_snapshot_audience AFTER INSERT ON mail_campaigns BEGIN
 INSERT INTO mail_recipients(campaign_id,subscriber_id,email,consent_at,status,topics_json)
 SELECT NEW.id,id,email,consent_at,'pending',s.effective_topics FROM mail_subscriber_topic_list s
 WHERE user_id=NEW.user_id AND scope=NEW.scope AND status='active'
 AND (CASE WHEN COALESCE(json_array_length(json_extract(NEW.body,'$.sections')),0)>0
 THEN EXISTS(SELECT 1 FROM json_each(NEW.body,'$.sections') x JOIN json_each(s.effective_topics) t ON t.value=json_extract(x.value,'$.interest'))
 ELSE NEW.interest='' OR EXISTS(SELECT 1 FROM json_each(s.effective_topics) t WHERE t.value=NEW.interest) END)
 AND NOT EXISTS(SELECT 1 FROM mail_suppressions m WHERE m.user_id=s.user_id AND m.scope=s.scope AND m.email=s.email);
 SELECT CASE WHEN (SELECT COUNT(*) FROM mail_recipients WHERE campaign_id=NEW.id)<>NEW.expected_count THEN RAISE(ABORT,'STUDIO_AUDIENCE_CHANGED') END;
END;
-- A fresh double opt-in without explicit topics must not inherit withdrawn
-- preferences from an earlier consent event.
DROP TRIGGER IF EXISTS mail_confirm_pending;
CREATE TRIGGER mail_confirm_pending AFTER UPDATE OF consumed ON mail_pending WHEN OLD.consumed=0 AND NEW.consumed=1 BEGIN
 INSERT INTO mail_subscribers(user_id,scope,id,email,name,interest,consent_source,consent_at,status,withdrawn_at)
 VALUES(NEW.user_id,NEW.scope,NEW.subscriber_id,NEW.email,'','','Public signup confirmed by email',CURRENT_TIMESTAMP,'active','')
 ON CONFLICT(user_id,scope,email) DO UPDATE SET status='active',consent_source=excluded.consent_source,consent_at=excluded.consent_at,withdrawn_at='',interest='',topics_json='[]';
END;
