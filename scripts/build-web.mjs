// Writes the Pliny web app into the website before it is published: Listen, a page for every story that can be
// played start to finish, a page for every topic, the Ideas and Library gates, and the sitemap. Every page is
// whole HTML with its words in it, so a search engine and a text-thread preview see the story without running
// any script. The script (app/web.js) then turns the pages into one app, so a story keeps playing as you browse.
//   node scripts/build-web.mjs <site folder> [base]
// `base` is where the app lives under the site: "" for itspliny.com itself, "/preview" while it is being tried.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const out = process.argv[2] || '_site';
const BASE = (process.argv[3] || process.env.WEB_BASE || '').replace(/\/+$/, '');
const API = 'https://ctssexvgotcdbuvlkrou.supabase.co/functions/v1/web';
const ORIGIN = 'https://itspliny.com';
const LIVE = BASE === '';
// The stylesheet and script are asked for by a name that changes whenever they do, so nobody is left on an old copy.
const V = createHash('sha1').update(readFileSync(join(out, 'app', 'web.css'))).update(readFileSync(join(out, 'app', 'web.js'))).digest('hex').slice(0, 10);

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A title as the app sets it on a card: closed with a full stop unless it already ends in a mark.
const stopped = (t) => { t = String(t || '').trim(); return !t || /[.?!\u2026]["'\u201d\u2019)]?$/.test(t) ? t : t + '.'; };

// The thirty story backgrounds, the same file the story pages have always used.
const ART = JSON.parse(readFileSync(join(out, 's', 'art.js'), 'utf8').replace(/^[\s\S]*?window\.PLINY_ART\s*=\s*/, '').replace(/;\s*$/, ''));
// Each public story's own cover: a square drawing, kept in docs/covers by the story's address. A story without one wears a stock background.
const COVERS = (() => { try { return JSON.parse(readFileSync(join(out, 'covers', 'covers.json'), 'utf8')); } catch { return {}; } })();
// The story list carries each story's cover too, which is how covers drawn after the first set arrive. A cover is put
// into a page only if it is nothing but plain shapes.
const SHAPES_ONLY = /^(<(rect|circle|ellipse|polygon|path)\b[^<>]*\/>\s*)+$/;
const coverOf = (s) => { const svg = s.cover?.svg ?? COVERS[s.slug]?.svg; return typeof svg === 'string' && SHAPES_ONLY.test(svg) && !/href|url\(|script|\bon[a-z]+=/i.test(svg) ? svg : undefined; };
/** A story's artwork: its own cover, or a stock background cut to the square its shapes sit in, or left wide. */
const art = (s, wide) => {
  if (coverOf(s)) return `<svg aria-hidden="true" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice">${coverOf(s)}</svg>`;
  const svg = ART[s.art % ART.length].svg;
  return wide ? svg.replace('<svg ', '<svg aria-hidden="true" ') : svg.replace('viewBox="0 0 684 300"', 'viewBox="384 0 300 300"').replace(/ width="684" height="300"/, '').replace('<svg ', '<svg aria-hidden="true" ');
};

// ---------- icons, the app's own ----------
const stroke = (d, size = 22, w = 2.2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const solid = (d, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const I = {
  list: (s) => stroke('M4 6h16M4 12h16M4 18h10', s, 2),
  star: (s) => solid('M12 1l1.6 8.4L22 12l-8.4 2.6L12 23l-1.6-8.4L2 12l8.4-2.6z', s),
  compass: (s) => stroke('M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z', s, 2),
  play: (s) => solid('M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z', s),
  down: (s) => stroke('M6 9l6 6 6-6', s),
  back: (s) => stroke('M15 5l-7 7 7 7', s),
  share: (s) => stroke('M12 15V3M7 8l5-5 5 5M5 12v8h14v-8', s),
  search: (s) => stroke('M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM20 20l-4-4', s, 2),
  shuffle: (s) => stroke('M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.6 0 2.8-1 3.8-2.4M21 7h-3.5c-1.6 0-2.8 1-3.8 2.4M18 4l3 3-3 3M18 14l3 3-3 3', s, 2),
  filter: (s) => stroke('M4 6h16M7 12h10M10 18h4', s, 2),
  up: (s) => stroke('M7 10v11M7 10l4-7c1.5 0 2.5 1 2.5 2.5V8h5a2 2 0 0 1 2 2.3l-1.2 8A2 2 0 0 1 17.3 20H7', s, 2),
  dn: (s) => stroke('M17 14V3M17 14l-4 7c-1.5 0-2.5-1-2.5-2.5V16H5.5a2 2 0 0 1-2-2.3l1.2-8A2 2 0 0 1 6.7 4H17', s, 2),
};
const skip = (forward) => `<svg width="30" height="30" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g${forward ? ' transform="translate(34 0) scale(-1 1)"' : ''}><path d="M5 17a12 12 0 1 0 12-12"/><path d="M17 1l-4 4 4 4"/></g><text x="17" y="22" text-anchor="middle" font-size="11" font-weight="700" font-family="Space Grotesk, sans-serif" fill="currentColor" stroke="none">15</text></svg>`;
const CHEV = `<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
const clock = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- the frame every page sits in ----------
const NAV = [['listen', 'Listen', '/', 'star'], ['ideas', 'Ideas', '/ideas/', 'compass'], ['library', 'Library', '/library/', 'list']];
function page({ path, name, title, description, image, body, head = '', data = null }) {
  const url = ORIGIN + BASE + path;
  const link = (key, label, href, icon, size) => `<a href="${BASE}${href}" data-nav="${key}"${key === name ? ' aria-current="page"' : ''}>${I[icon](size)}${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(LIVE ? url : ORIGIN + path)}">
${LIVE ? '' : '<meta name="robots" content="noindex">\n'}<meta property="og:site_name" content="Pliny">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image || ORIGIN + '/cover.png')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F7F7F4">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${BASE}/app/web.css?v=${V}">
${head}</head>
<body data-page="${name}" data-base="${BASE}" data-v="${V}">
<div class="shell">
<aside class="side">
<a class="wordmark sg" href="${BASE}/">pliny<span style="color:#FF5438">.</span></a>
<nav aria-label="Main">${NAV.map(([k, l, h, i]) => link(k, l, h, i, 20)).join('')}</nav>
</aside>
<div class="col">
<header class="top"><a class="wordmark sg" href="${BASE}/">pliny<span style="color:#FF5438">.</span></a><div class="auth"><button type="button" class="in" data-auth="in">Log in</button><button type="button" class="up" data-auth="up">Sign up</button></div></header>
<main id="view">
${body}
</main>
</div>
</div>
<nav class="tabs" aria-label="Main">${[NAV[2], NAV[0], NAV[1]].map(([k, l, h, i]) => link(k, l, h, i, 24)).join('')}</nav>
${data ? `<script type="application/json" id="story-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n` : ''}<script src="${BASE}/app/web.js?v=${V}" defer></script>
</body>
</html>
`;
}
const write = (path, html) => { const dir = join(out, BASE, path); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), html); };

// ---------- the stories ----------
const res = await fetch(`${API}?catalog=1`);
if (!res.ok) throw new Error(`The story list could not be read: ${res.status}`);
const { stories } = await res.json();
// The order of Listen: what people liked most (likes less dislikes), then what was listened to most, then newest.
const net = (s) => (s.likes || 0) - (s.dislikes || 0);
stories.sort((a, b) => net(b) - net(a) || (b.listens || 0) - (a.listens || 0) || Date.parse(b.made || 0) - Date.parse(a.made || 0));
const topics = [...new Map(stories.filter((s) => s.topic).map((s) => [s.topic.slug, s.topic])).values()]
  .map((t) => ({ ...t, count: stories.filter((s) => s.topic?.slug === t.slug).length }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

const meta = (s) => `${s.topic ? esc(s.topic.name) + '. ' : ''}${s.minutes} min`;
const attrs = (s) => `data-story="${s.slug}" data-topic="${s.topic?.slug ?? ''}" data-find="${esc((s.title + ' ' + (s.topic?.name ?? '')).toLowerCase())}"`;
const card = (s) => `<a class="card" href="${BASE}/s/${s.slug}/" ${attrs(s)}>${art(s)}<span class="txt"><span class="title sg">${esc(stopped(s.title))}</span><span class="meta">${meta(s)}</span></span></a>`;
const hero = (s) => `<a class="hero" href="${BASE}/s/${s.slug}/" ${attrs(s)}><span class="art">${art(s)}</span><span class="txt">${s.topic ? `<span class="tag">${esc(s.topic.name)}</span>` : ''}<span class="title sg">${esc(stopped(s.title))}</span><span class="go"><span class="playdot">${I.play(22)}</span>Play. ${s.minutes} min</span></span></a>`;
const chips = (on) => `<div class="chips" id="chips"${on ? '' : ' hidden'}><a href="${BASE}/" data-chip=""${on ? '' : ' aria-current="true"'}>All</a>${topics.map((t) => `<a href="${BASE}/topics/${t.slug}/" data-chip="${t.slug}"${on === t.slug ? ' aria-current="true"' : ''}>${esc(t.name)}</a>`).join('')}</div>`;
const finder = (on) => `<div class="find"><label class="search">${I.search(18)}<span class="sr">Search stories</span><input type="search" id="search" placeholder="Search" autocomplete="off"></label><button type="button" class="round" id="filters" aria-label="Topics" aria-expanded="${on ? 'true' : 'false'}" aria-controls="chips">${I.filter(20)}</button><button type="button" class="pill" id="shuffle">${I.shuffle(16)}Shuffle</button><button type="button" class="pill" id="play-all">${I.play(16)}Play all</button></div>${chips(on)}`;
const listing = (list) => (list.length ? `${hero(list[0])}<div class="grid" id="grid">${list.slice(1).map(card).join('')}</div>` : '') + `<p class="none" id="none"${list.length ? ' hidden' : ''}>No stories match that yet.</p>`;

// Listen: every story, free, no sign-up.
write('/', page({
  path: '/', name: 'listen',
  title: 'Pliny. True, strange stories, free to hear.',
  description: `${stories.length} true, strange audio stories on history, science and the odd corners of the world. Free to hear, no sign-up.`,
  body: `<div class="head"><div><h1 class="serif">Get lost in <em>something.</em></h1><p>True, strange stories, free to hear. No sign-up.</p></div></div>
${finder('')}
<div id="stories">${listing(stories)}</div>`,
  head: `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Pliny', url: ORIGIN + '/' })}</script>\n`,
}));

// A page for each topic: the same stories the chip filters to, at an address of its own.
for (const t of topics) {
  const list = stories.filter((s) => s.topic?.slug === t.slug);
  write(`/topics/${t.slug}`, page({
    path: `/topics/${t.slug}/`, name: 'listen',
    title: `${t.name}: true stories to hear. Pliny.`,
    description: `${list.length} true audio ${list.length === 1 ? 'story' : 'stories'} about ${t.name.toLowerCase()}, free to hear: ${list.slice(0, 3).map((s) => s.title).join('; ')}.`,
    body: `<div class="head"><div><h1 class="serif">${esc(t.name)}, <em>out loud.</em></h1><p>${list.length} true ${list.length === 1 ? 'story' : 'stories'}, free to hear. No sign-up.</p></div></div>
${finder(t.slug)}
<div id="stories">${listing(list)}</div>`,
  }));
}

// The Player: one page per story, with its chapters, its words and its sources in the page.
for (const s of stories) {
  const url = `${ORIGIN}${BASE}/s/${s.slug}/`;
  const sourcesNote = s.sources.length ? `Sources: ${[...new Set(s.sources.map((x) => { try { return new URL(x.url).hostname.replace(/^www\.|^en\./g, '').replace('wikipedia.org', 'Wikipedia'); } catch { return ''; } }).filter(Boolean))].join(', ')}.` : '';
  const ld = {
    '@context': 'https://schema.org', '@type': 'PodcastEpisode', name: s.title, description: s.hook || 'A true story from Pliny.', url: LIVE ? url : `${ORIGIN}/s/${s.slug}/`,
    datePublished: s.made, timeRequired: `PT${s.minutes}M`, inLanguage: 'en', isAccessibleForFree: true,
    associatedMedia: { '@type': 'AudioObject', contentUrl: s.chapters[0].url, encodingFormat: 'audio/mpeg', duration: `PT${Math.round(s.seconds)}S` },
    partOfSeries: { '@type': 'PodcastSeries', name: 'Pliny', url: ORIGIN + '/' },
  };
  const body = `<article class="player" data-slug="${s.slug}">
<div class="ptop"><a class="round" href="${BASE}/" aria-label="Back to Listen" id="p-back">${I.down(22)}</a><span class="right"><button type="button" class="round" id="p-share" aria-label="Share this story">${I.share(20)}</button><button type="button" class="pill dark" id="p-done">Done</button></span></div>
<p class="sent" id="p-sent" hidden></p>
<div class="lead"><div class="cover">${art(s)}</div><div class="about">${s.topic ? `<a class="tag" href="${BASE}/topics/${s.topic.slug}/">${esc(s.topic.name)}</a>` : ''}<h1 class="sg">${esc(stopped(s.title))}</h1>${s.hook ? `<p class="hook">${esc(s.hook)}</p>` : ''}</div></div>
<div>
<div class="scrub" id="p-scrub" role="slider" tabindex="0" aria-label="Position in the story" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="track"><div class="fill" id="p-fill"></div><span class="knob" id="p-knob"></span></div></div>
<div class="times"><span id="p-at">0:00</span><button type="button" class="speed" id="p-speed" aria-label="Playback speed">1× speed</button><span id="p-left">-${clock(s.seconds)}</span></div>
</div>
<div class="controls"><button type="button" class="round" id="p-dislike" aria-label="Dislike" aria-pressed="false">${I.dn(20)}</button><button type="button" class="skip" id="p-rew" aria-label="Back 15 seconds">${skip(false)}</button><button type="button" class="main" id="p-play" aria-label="Play">${I.play(34)}</button><button type="button" class="skip" id="p-fwd" aria-label="Forward 15 seconds">${skip(true)}</button><button type="button" class="round" id="p-like" aria-label="Like" aria-pressed="false">${I.up(20)}</button></div>
<details class="fold yellow" id="p-chapters"><summary><span class="label" id="p-ch-label">Chapter 1 of ${s.chapters.length}</span><span class="now" id="p-ch-now">${esc(s.chapters[0].title)}</span>${CHEV}</summary><ol class="chapters">${s.chapters.map((c, i) => `<li><button type="button" data-chapter="${i}"><span class="n">${i + 1}</span><span class="t">${esc(c.title)}</span><span class="d">${clock(c.seconds)}</span></button></li>`).join('')}</ol></details>
<details class="more" id="p-words"><summary>Transcript${CHEV}</summary><div class="words">${s.chapters.map((c) => `<h2 class="serif">${esc(c.title)}</h2>${c.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}</div></details>
${s.sources.length ? `<details class="more" id="p-sources"><summary>Sources (${s.sources.length})${CHEV}</summary><ol class="sources">${s.sources.map((x) => `<li><a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.title)}</a></li>`).join('')}</ol></details>` : ''}
<p class="note">Narrated with an AI voice. ${esc(sourcesNote)} Pliny writes each story from its sources.</p>
</article>`;
  // The page carries what the player needs, so play starts without another request. The words stay in the HTML.
  const data = { cover: coverOf(s), slug: s.slug, title: s.title, topic: s.topic, art: s.art, voice: s.voice, seconds: s.seconds, minutes: s.minutes, chapters: s.chapters.map((c) => ({ title: c.title, seconds: c.seconds, url: c.url })) };
  write(`/s/${s.slug}`, page({
    path: `/s/${s.slug}/`, name: 'story', title: `${s.title}. Pliny.`, description: s.hook || 'A true story from Pliny, free to hear.', image: existsSync(join(out, 'covers', `${s.slug}.png`)) ? `${ORIGIN}/covers/${s.slug}.png` : `${ORIGIN}/s/og/${s.art}.png`, body, data,
    head: `<meta property="og:type" content="article">\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`,
  }));
}

// Ideas and Library ask for an account. Until someone is signed in, each shows why, and the way back to listening.
// The stack of three covers on a gate: the top stories' artwork, as in the design.
const stack = `<div class="stack" aria-hidden="true">${stories.slice(0, 3).map((x) => `<span>${art(x)}</span>`).join('')}</div>`;
const gate = (name, path, what, why) => write(path, page({
  path: path + '/', name, title: `${what.charAt(0).toUpperCase() + what.slice(1)}. Pliny.`, description: why,
  body: `<section class="gate">${stack}<h1 class="serif">Log in to see <em>your ${what}.</em></h1><p>${why}</p><div class="row"><button type="button" class="pill dark" data-auth="up">Sign up</button><button type="button" class="pill" data-auth="in">Log in</button></div><a class="free" href="${BASE}/">Keep listening free, no account needed</a></section>`,
}));
gate('ideas', '/ideas', 'ideas', 'Ideas is where you tell us what you\u2019re into, and Pliny makes new stories about it. You need an account to use it.');
gate('profile', '/profile', 'profile', 'Your picture, your name and your interests. You need an account to have one.');
gate('library', '/library', 'library', 'Your library keeps every story you\u2019ve heard, on every device. You need an account to use it.');

// What the app script needs to play any story, search them and choose what comes next.
mkdirSync(join(out, BASE, 'app'), { recursive: true });
// The stylesheet and script live in docs/app. A preview gets its own copy beside its pages.
if (BASE) for (const f of ['web.css', 'web.js']) copyFileSync(join(out, 'app', f), join(out, BASE, 'app', f));
writeFileSync(join(out, BASE, 'app', 'catalog.json'), JSON.stringify({
  stories: stories.map((s) => ({ id: s.id, cover: coverOf(s), slug: s.slug, title: s.title, topic: s.topic, art: s.art, voice: s.voice, seconds: s.seconds, minutes: s.minutes, chapters: s.chapters.map((c) => ({ title: c.title, seconds: c.seconds, url: c.url })) })),
  art: ART.map((a) => a.svg.replace('viewBox="0 0 684 300"', 'viewBox="384 0 300 300"').replace(/ width="684" height="300"/, '')),
}));

// The sitemap: Listen, every topic, every story. Only written for the live site.
if (LIVE) {
  const urls = ['/', ...topics.map((t) => `/topics/${t.slug}/`), ...stories.map((s) => `/s/${s.slug}/`)];
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${ORIGIN}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  // Addresses the site used to have now lead to Listen.
  for (const gone of ['listen', 'watch', 'preview']) {
    mkdirSync(join(out, gone), { recursive: true });
    writeFileSync(join(out, gone, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Pliny</title><link rel="canonical" href="${ORIGIN}/"><meta http-equiv="refresh" content="0; url=/"><script>location.replace('/' + location.search)</script><a href="/">Pliny</a>\n`);
  }
}
console.log(`Wrote the web app under "${BASE || '/'}": ${stories.length} stories, ${topics.length} topics.`);
