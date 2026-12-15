-- Listen is ordered by what people liked and what they listened to, so the story list also carries dislikes
-- and listens. Nothing else about the list changes.
create or replace function public.web_catalog() returns json
language sql stable security definer set search_path = public as $$
  with retired(v) as (values ('alloy'),('ash'),('ballad'),('coral'),('echo'),('fable'),('nova'),('onyx'),('sage'),('shimmer'),('verse'),('marin'),('cedar')),
  -- A telling that can be played start to finish: every chapter recorded, none in a retired voice.
  whole as (
    select l.id, l.topic_id, count(*) as chapters, sum(coalesce(s.duration_sec, 0)) as seconds
    from lessons l join segments s on s.lesson_id = l.id
    group by l.id, l.topic_id
    having bool_and(s.status = 'ready' and s.audio_path is not null and s.script is not null and s.voice is not null and s.voice not in (select v from retired))
  ),
  -- The telling the site already plays is kept when it is whole. Otherwise the longest whole one.
  pick as (
    select distinct on (t.id) t.id as topic_id, w.id as lesson_id, w.seconds
    from topics t join whole w on w.topic_id = t.id
    where t.status = 'ready' and t.slug is not null and not t.web_hidden
    order by t.id, (w.id = t.public_lesson_id) desc, w.seconds desc
  ),
  liked as (
    select topic_id, count(*) as n from (
      select coalesce(g.topic_id, l.topic_id) as topic_id from signals g left join lessons l on l.id = g.lesson_id where g.type in ('thumbs_up', 'loved')
      union all select topic_id from page_events where kind = 'like'
    ) x where topic_id is not null group by topic_id
  ),
  disliked as (
    select topic_id, count(*) as n from (
      select coalesce(g.topic_id, l.topic_id) as topic_id from signals g left join lessons l on l.id = g.lesson_id where g.type in ('thumbs_down', 'not_for_me')
      union all select topic_id from page_events where kind = 'dislike'
    ) x where topic_id is not null group by topic_id
  ),
  -- A listen: a telling someone started in the app, or a play on the website.
  heard as (
    select topic_id, count(*) as n from (
      select topic_id from lessons where coalesce(heard_position, 0) > 0 or finished_at is not null
      union all select topic_id from page_events where kind = 'play'
    ) x where topic_id is not null group by topic_id
  )
  select coalesce(json_agg(json_build_object(
    'id', t.id, 'slug', t.slug, 'title', t.title, 'hook', coalesce(t.hook, ''), 'tag', nullif(t.tag, 'Off the map'),
    'cover', t.cover, 'sources', t.sources, 'made', t.prepared_at, 'likes', coalesce(k.n, 0), 'dislikes', coalesce(d.n, 0), 'listens', coalesce(h.n, 0), 'seconds', p.seconds,
    'chapters', (select json_agg(json_build_object('title', s.title, 'seconds', s.duration_sec, 'path', s.audio_path, 'voice', s.voice, 'script', s.script) order by s.position) from segments s where s.lesson_id = p.lesson_id)
  ) order by t.prepared_at desc), '[]'::json)
  from pick p join topics t on t.id = p.topic_id left join liked k on k.topic_id = t.id left join disliked d on d.topic_id = t.id left join heard h on h.topic_id = t.id
$$;
revoke all on function public.web_catalog() from public, anon, authenticated;
grant execute on function public.web_catalog() to service_role;
