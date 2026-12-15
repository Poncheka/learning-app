-- How many times a cover has been asked for, so a story whose drawing keeps failing is left with a stock background.
alter table public.topics add column if not exists cover_tries integer not null default 0;
