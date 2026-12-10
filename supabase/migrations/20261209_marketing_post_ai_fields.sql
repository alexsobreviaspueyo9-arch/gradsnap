-- Marketing posts: record which tool made/assisted the post and whether any
-- visual is AI-generated. ai_generated drives validatePost's upload-label gate
-- and lets the admin UI show the AI flag. Idempotent; run in the SQL Editor.

alter table public.marketing_posts
  add column if not exists tool text,
  add column if not exists ai_generated boolean not null default false;
