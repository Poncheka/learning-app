-- Automated social posts: which recording Pliny shares for a story, the posts themselves, and
-- first-party page events. Applied to the live database on 27 Nov 2026.

-- The recording Pliny itself shares for a story. When set, the story's page plays it for anyone, with no sender's name.
-- No foreign key on purpose: a second link between topics and lessons makes every "lessons with their topic" read ambiguous to the API.
alter table public.topics add column if not exists public_lesson_id uuid;

-- One row per social post. A story is never posted twice on the same channel.
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  channel text not null default 'instagram',
  variant text not null default 'main',
  status text not null default 'planned',
  turn_ms integer,
  caption text,
  video_path text,
  cover_path text,
  story_image_path text,
  buffer_post_id text,
  instagram_media_id text,
  scheduled_for timestamptz,
  approved_at timestamptz,
  posted_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (topic_id, channel)
);
alter table public.posts enable row level security;

-- What happened on a story page, and where the visitor came from. No names, emails or device ids.
create table if not exists public.page_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  topic_id uuid references public.topics(id) on delete cascade,
  kind text not null,
  src text,
  via text,
  pct integer,
  visit text
);
alter table public.page_events enable row level security;
create index if not exists page_events_topic_at on public.page_events (topic_id, at);
create index if not exists page_events_src on public.page_events (src);

-- The stories whose whole telling is recorded in the new voice get their public recording: the fullest such telling.
with l as (
  select l.id, l.topic_id, count(*) n,
         count(*) filter (where s.status = 'ready' and s.audio_path is not null and s.voice_model ilike '%eleven%') good,
         sum(coalesce(s.duration_sec, 0)) secs
  from public.lessons l join public.segments s on s.lesson_id = l.id group by 1, 2),
best as (
  select distinct on (topic_id) topic_id, id from l where n >= 2 and good = n order by topic_id, secs desc)
update public.topics t set public_lesson_id = best.id from best where best.topic_id = t.id and t.status = 'ready' and t.public_lesson_id is null;

-- To undo: update public.topics set public_lesson_id = null; drop table public.page_events; drop table public.posts;

-- Added 29 Nov 2026: where rendered Reels and covers are kept (public, so Buffer and Instagram can fetch them),
-- and which Buffer channel is Pliny's Instagram.
insert into storage.buckets (id, name, public) values ('social', 'social', true) on conflict (id) do nothing;
insert into public.settings (key, value, note) values ('social_instagram_channel', '6b0a36b08541f09ecbcc1cbf', 'The Buffer channel id of the itspliny Instagram account. Reels are filed there as drafts.') on conflict (key) do nothing;
