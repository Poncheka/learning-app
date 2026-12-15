-- Accounts on the web. Anyone may sign up to listen and keep a library, but only people with full access may
-- have stories made for them. Nobody can read or change this table except the server.
create table if not exists public.access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_access boolean not null default false,
  granted_at timestamptz not null default now()
);
alter table public.access enable row level security;
-- Everyone who had an account before the web app opened keeps what they had.
insert into public.access (user_id, full_access) select id, true from auth.users on conflict (user_id) do nothing;

-- What a signed-in listener has heard on the web: where they got to, whether they finished, and their verdict.
create table if not exists public.listens (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  seconds integer not null default 0,
  finished boolean not null default false,
  verdict smallint not null default 0 check (verdict in (-1, 0, 1)),
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);
alter table public.listens enable row level security;
create policy "own listens read" on public.listens for select using (auth.uid() = user_id);
