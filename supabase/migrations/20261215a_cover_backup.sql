-- The covers stories had before the hand-drawn set replaced them, kept so any one can be put back.
create table if not exists public.cover_backup (topic_id uuid primary key, cover jsonb not null, saved_at timestamptz not null default now());
alter table public.cover_backup enable row level security;
insert into public.cover_backup (topic_id, cover) select id, cover from public.topics where cover is not null on conflict (topic_id) do nothing;
