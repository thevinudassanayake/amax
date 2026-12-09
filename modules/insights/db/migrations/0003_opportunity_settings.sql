-- 209: the skills, match words, internet sources and limits the Opportunities tab uses are company
-- settings. Null means "the built-in defaults", so nothing changes until an Admin edits them in chat.
alter table insights.settings add column opportunity jsonb;
