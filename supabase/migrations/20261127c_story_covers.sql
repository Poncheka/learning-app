-- A story's own cover: a short list of flat shapes the planner designs in the planning call.
-- Null means the story shows one of the thirty stock covers, as every story did before.
alter table public.topics add column if not exists cover jsonb;

-- "on" asks the planner for a cover. "off" stops asking, and stories keep their stock covers.
insert into public.settings (key, value) values ('cover_art', 'on') on conflict (key) do nothing;

-- To undo: update public.settings set value = 'off' where key = 'cover_art';
-- and, to return every story to its stock cover: update public.topics set cover = null;
