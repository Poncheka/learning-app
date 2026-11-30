-- Each post records which video template made it, so skip rate and watch time can be compared by version.
alter table public.posts add column if not exists template text;
comment on column public.posts.template is 'Which video template made this post (v1, v2, ...).';
update public.posts set template = case when channel = 'youtube_full' then 'full-v1' else 'v1' end where template is null;
