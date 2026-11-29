-- Social posts go to YouTube as well as Instagram, and remember where each one ended up.
alter table public.posts add column if not exists link text;
comment on column public.posts.link is 'Where the post lives on its network, once it is out.';
insert into public.settings (key, value) values ('social_youtube_channel', '6b0cab418541f09ecbeba52b') on conflict (key) do nothing;
-- How many stories may wait for review at once. The scheduled job makes nothing new past this.
insert into public.settings (key, value) values ('social_draft_cap', '6') on conflict (key) do nothing;
