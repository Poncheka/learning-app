// The Pliny web app's script. Every page is whole HTML already; this turns them into one app: a story keeps
// playing while you browse, the player follows you as a bar, and Listen can be searched and filtered in place.
// No account is needed for any of it. What a listener likes and where they are in a story is kept in this
// browser, and counted on the server without a name.
(function () {
  'use strict';
  var BASE = document.body.getAttribute('data-base') || '';
  var API = 'https://ctssexvgotcdbuvlkrou.supabase.co/functions/v1/';
  var STING = '/s/sting.mp3';
  var RATES = [0.8, 0.9, 1, 1.1, 1.25];
  // A narrator who reads a little fast is played a little slower, the same as in the app.
  var PACE = { ella: 0.97 };
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem('pliny.' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('pliny.' + k, JSON.stringify(v)); } catch (e) { /* a private window: nothing is kept */ } },
  };
  function clock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function stopped(t) { t = String(t || '').trim(); return !t || /[.?!…]["'”’)]?$/.test(t) ? t : t + '.'; }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var ICON = {
    play: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
    pause: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    up: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v11M7 10l4-7c1.5 0 2.5 1 2.5 2.5V8h5a2 2 0 0 1 2 2.3l-1.2 8A2 2 0 0 1 17.3 20H7"/></svg>',
    dn: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V3M17 14l-4 7c-1.5 0-2.5-1-2.5-2.5V16H5.5a2 2 0 0 1-2-2.3l1.2-8A2 2 0 0 1 6.7 4H17"/></svg>',
    share: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 12v8h14v-8"/></svg>',
    arrow: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    gear: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
    back: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    chevron: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    search: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM20 20l-4-4"/></svg>',
    close: '<svg width="SZ" height="SZ" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };
  function icon(name, size) { return ICON[name].replace(/SZ/g, size || 22); }
  function skipIcon(forward) { return '<svg width="24" height="24" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g' + (forward ? ' transform="translate(34 0) scale(-1 1)"' : '') + '><path d="M5 17a12 12 0 1 0 12-12"/><path d="M17 1l-4 4 4 4"/></g></svg>'; }

  // ---------- what happened, counted without a name ----------
  var src = (function () {
    var given = new URLSearchParams(location.search).get('src');
    if (given && /^[a-z0-9_]{1,60}$/.test(given)) { try { sessionStorage.setItem('pliny.src', given); } catch (e) { /* fine */ } return given; }
    try { return sessionStorage.getItem('pliny.src'); } catch (e) { return null; }
  })();
  var visit = Math.random().toString(36).slice(2, 12);
  var noted = {};
  function note(fn, event, slug, pct) {
    var key = event + '|' + slug + '|' + (pct || '');
    if (noted[key] && event !== 'like' && event !== 'dislike') return;
    noted[key] = true;
    try {
      fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ event: event, slug: slug, src: src || undefined, pct: pct, visit: visit }) }).catch(function () {});
    } catch (e) { /* never in the listener's way */ }
  }

  // ---------- the stories ----------
  var catalog = null, asking = null;
  function loadCatalog() {
    if (!asking) asking = fetch(BASE + '/app/catalog.json?v=' + (document.body.getAttribute('data-v') || '')).then(function (r) { return r.json(); }).then(function (c) { catalog = c; return c; }).catch(function () { asking = null; return null; });
    return asking;
  }
  /** A story's artwork: its own cover when it has one, otherwise a stock background. */
  function artOf(story) {
    if (story.cover) return '<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + story.cover + '</svg>';
    return catalog && catalog.art ? catalog.art[story.art % catalog.art.length] : '';
  }
  function storyUrl(story) { return BASE + '/s/' + story.slug + '/'; }

  // ---------- the player ----------
  var audio = new Audio();
  audio.preload = 'auto';
  var P = { story: null, at: 0, wanted: false, sting: null, finished: false, rate: store.get('rate', 1), queue: null, seekTo: null };
  if (RATES.indexOf(P.rate) < 0) P.rate = 1;
  function before(i) { return P.story.chapters.slice(0, i).reduce(function (s, c) { return s + c.seconds; }, 0); }
  function total() { return P.story.seconds || before(P.story.chapters.length); }
  function position() {
    if (!P.story) return 0;
    if (P.finished) return total();
    if (P.sting) return before(P.sting.next);
    return before(P.at) + (audio.currentTime || 0);
  }
  function speed() { return P.rate * (P.story && PACE[P.story.voice] ? PACE[P.story.voice] : 1); }
  function applyRate() { audio.playbackRate = P.sting ? 1 : speed(); }

  function load(url, time, play) {
    P.seekTo = time > 0 ? time : null;
    audio.src = url;
    applyRate();
    if (play) { var going = audio.play(); if (going && going.catch) going.catch(function () { P.wanted = false; paint(); }); }
  }
  function setChapter(i, time, play) {
    P.at = i; P.sting = null; P.finished = false;
    load(P.story.chapters[i].url, time || 0, play);
    paint();
  }
  function start(story, chapter, time, queue) {
    hideFinished();
    P.story = story; P.queue = queue || null; P.wanted = true;
    setChapter(chapter || 0, time || 0, true);
    note('site', 'play', story.slug);
    session();
    document.body.classList.add('playing');
  }
  function toggle() {
    if (!P.story) return;
    if (P.finished) return start(P.story, 0, 0, P.queue);
    if (audio.paused) { P.wanted = true; var going = audio.play(); if (going && going.catch) going.catch(function () { P.wanted = false; paint(); }); }
    else { P.wanted = false; audio.pause(); }
    paint();
  }
  /** Moves to a moment of the whole story, across chapters. */
  function seek(seconds) {
    if (!P.story) return;
    seconds = Math.max(0, Math.min(total() - 1, seconds));
    var i = 0;
    while (i < P.story.chapters.length - 1 && seconds >= before(i + 1)) i++;
    var inside = seconds - before(i);
    if (i === P.at && !P.sting && !P.finished) { try { audio.currentTime = inside; } catch (e) { /* not loaded yet */ } paint(); }
    else setChapter(i, inside, P.wanted);
  }
  function stop() {
    audio.pause();
    P.story = null; P.wanted = false; P.sting = null; P.finished = false; P.queue = null;
    document.body.classList.remove('playing');
    paint();
  }
  audio.addEventListener('loadedmetadata', function () {
    if (P.seekTo != null) { try { audio.currentTime = P.seekTo; } catch (e) { /* fine */ } P.seekTo = null; }
    applyRate();
  });
  audio.addEventListener('ended', function () {
    if (!P.story) return;
    if (P.sting) {
      var next = P.sting.next;
      if (next < P.story.chapters.length) return setChapter(next, 0, true);
      P.sting = null;
      return finish(true);
    }
    var last = P.at === P.story.chapters.length - 1;
    // The short sound that closes the opening and the whole story, as in the app.
    if (P.at === 0 || last) { P.sting = { next: P.at + 1 }; load(STING, 0, true); return paint(); }
    setChapter(P.at + 1, 0, true);
  });
  ['play', 'pause', 'timeupdate', 'waiting', 'playing'].forEach(function (name) { audio.addEventListener(name, tick); });
  audio.addEventListener('error', function () { if (P.sting) { var n = P.sting.next; P.sting = null; if (P.story && n < P.story.chapters.length) setChapter(n, 0, true); else finish(true); } });
  var lastSave = 0;
  function tick() {
    if (!P.story) return;
    var pct = (position() / total()) * 100;
    [25, 50, 75].forEach(function (mark) { if (pct >= mark) note('site', 'progress', P.story.slug, mark); });
    if (Date.now() - lastSave > 4000 && !P.sting) { lastSave = Date.now(); store.set('at', { slug: P.story.slug, chapter: P.at, time: Math.floor(audio.currentTime || 0) }); }
    if (!P.sting && !P.finished && !audio.paused) saveListen(false);
    paint();
  }

  // ---------- likes, kept in this browser until there is an account to hold them ----------
  function verdictOf(slug) { return store.get('likes', {})[slug] || 0; }
  function setVerdict(slug, v) {
    var likes = store.get('likes', {});
    if (likes[slug] === v) delete likes[slug]; else { likes[slug] = v; note('web', v > 0 ? 'like' : 'dislike', slug); }
    if (A.email) { touch(slug, { verdict: likes[slug] || 0 }); mine({ action: 'verdict', slug: slug, verdict: likes[slug] || 0 }); }
    store.set('likes', likes);
    paint();
  }

  // ---------- Done and Finished: the app's "That's a wrap" ----------
  function nextStory() {
    if (!catalog || !P.story) return null;
    var list = P.queue && P.queue.length ? P.queue.map(function (slug) { return catalog.stories.find(function (s) { return s.slug === slug; }); }).filter(Boolean) : catalog.stories;
    var heard = store.get('heard', []);
    var i = list.findIndex(function (s) { return s.slug === P.story.slug; });
    var rest = list.slice(i + 1).concat(list.slice(0, Math.max(i, 0)));
    if (P.queue && P.queue.length) return rest[0] || null;
    var topic = P.story.topic && P.story.topic.slug;
    var fresh = rest.filter(function (s) { return heard.indexOf(s.slug) < 0; });
    return fresh.find(function (s) { return topic && s.topic && s.topic.slug === topic; }) || rest.find(function (s) { return topic && s.topic && s.topic.slug === topic; }) || fresh[0] || rest[0] || null;
  }
  function finish(natural) {
    if (!P.story) return;
    audio.pause();
    P.wanted = false; P.finished = true; P.sting = null;
    var heard = store.get('heard', []);
    if (heard.indexOf(P.story.slug) < 0) { heard.push(P.story.slug); store.set('heard', heard.slice(-400)); }
    if (natural) saveListen(true); else { lastSent = 0; saveListen(false); }
    store.set('at', null);
    note('site', natural ? 'finish' : 'progress', P.story.slug, natural ? undefined : Math.round((position() / total()) * 100));
    if (!natural) note('web', 'done', P.story.slug);
    // Playing a list carries straight on. Otherwise the listener is asked how it was, as in the app.
    if (natural && P.queue && P.queue.length) { var n = nextStory(); if (n) { start(n, 0, 0, P.queue); if (document.body.getAttribute('data-page') === 'story') go(storyUrl(n)); return; } }
    showFinished();
    paint();
  }
  var doneEl = null;
  function hideFinished() { if (doneEl) { doneEl.remove(); doneEl = null; } }
  function showFinished() {
    hideFinished();
    var story = P.story;
    loadCatalog().then(function () {
      if (!P.story || P.story !== story || !P.finished) return;
      var next = nextStory(), v = verdictOf(story.slug);
      doneEl = document.createElement('div');
      doneEl.className = 'done';
      doneEl.setAttribute('role', 'dialog');
      doneEl.setAttribute('aria-label', 'Story finished');
      doneEl.innerHTML = '<div class="in"><div class="disc" aria-hidden="true"></div><div class="stripe" aria-hidden="true"></div>' +
        '<div class="ptop"><a class="wordmark sg" href="' + BASE + '/">pliny<span style="color:#FF5438">.</span></a><button type="button" class="round" data-do="share" aria-label="Share this story">' + icon('share', 20) + '</button></div>' +
        '<div style="flex:1;min-height:120px"></div><p class="eyebrow">' + esc(story.title) + '</p><h2 class="serif">That’s<br><em>a wrap.</em></h2>' +
        '<p class="sum">How was it? It helps us choose what to make next.</p>' +
        '<div class="verdicts"><button type="button" data-do="love" aria-pressed="' + (v > 0) + '">' + icon('up', 22) + 'Loved it</button><button type="button" data-do="no" aria-pressed="' + (v < 0) + '">' + icon('dn', 22) + 'Not for me</button></div>' +
        (next ? '<button type="button" class="big" data-do="next"><span class="lbl">Play next: ' + esc(next.title) + '</span><span class="c">' + icon('play', 20) + '</span></button>' : '') +
        '<a class="pill quiet" href="' + BASE + '/" data-do="pick">Pick the next one</a></div>';
      document.body.appendChild(doneEl);
      doneEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-do]');
        if (!b) return;
        var what = b.getAttribute('data-do');
        if (what === 'share') return share(story);
        if (what === 'love' || what === 'no') {
          var want = what === 'love' ? 1 : -1;
          if (verdictOf(story.slug) !== want) setVerdict(story.slug, want);
          doneEl.querySelector('[data-do=love]').setAttribute('aria-pressed', String(want > 0));
          doneEl.querySelector('[data-do=no]').setAttribute('aria-pressed', String(want < 0));
          return;
        }
        if (what === 'next' && next) { e.preventDefault(); start(next, 0, 0, P.queue); return go(storyUrl(next)); }
        if (what === 'pick') { e.preventDefault(); stop(); hideFinished(); return go(BASE + '/'); }
      });
    });
  }

  function toast(text) {
    var t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }
  function share(story) {
    var url = location.origin + storyUrl(story), data = { title: story.title, text: story.title, url: url };
    // On a computer the link is copied, and a note says so. On a phone the usual share sheet opens.
    var desk = window.matchMedia('(min-width:900px)').matches || !navigator.share;
    if (!desk) return navigator.share(data).catch(function () {});
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(url).then(function () { toast('Link copied.'); }, function () { toast(url); });
    toast(url);
  }

  // ---------- the bar that follows a playing story around ----------
  var bar = document.createElement('div');
  bar.className = 'bar'; bar.hidden = true;
  bar.innerHTML = '<span class="prog" aria-hidden="true"><i></i></span><a class="open" href="#"><span class="disc"></span><span class="words-col"><div class="t"></div><div class="s"></div></span></a>' +
    '<span class="mid"><button type="button" class="wide" data-do="dislike" aria-label="Dislike" aria-pressed="false">' + icon('dn', 18) + '</button><button type="button" class="wide" data-do="rew" aria-label="Back 15 seconds">' + skipIcon(false) + '</button>' +
    '<button type="button" class="tog" data-do="toggle" aria-label="Play"></button>' +
    '<button type="button" class="wide" data-do="fwd" aria-label="Forward 15 seconds">' + skipIcon(true) + '</button><button type="button" class="wide" data-do="like" aria-label="Like" aria-pressed="false">' + icon('up', 18) + '</button></span>' +
    '<span class="end"><span class="time"></span><button type="button" class="wide" data-do="share" aria-label="Share this story">' + icon('share', 18) + '</button><button type="button" class="pill" data-do="done">Done</button></span>';
  document.body.appendChild(bar);
  function act(what) {
    if (!P.story && what !== 'toggle') return;
    if (what === 'toggle') return toggle();
    if (what === 'rew') return seek(position() - 15);
    if (what === 'fwd') return seek(position() + 15);
    if (what === 'like') return setVerdict(P.story.slug, 1);
    if (what === 'dislike') return setVerdict(P.story.slug, -1);
    if (what === 'share') return share(P.story);
    if (what === 'done') return finish(false);
  }
  bar.addEventListener('click', function (e) { var b = e.target.closest('[data-do]'); if (b) { e.preventDefault(); e.stopPropagation(); act(b.getAttribute('data-do')); } });

  // ---------- drawing ----------
  var barFor = null;
  function paint() {
    var playing = !!P.story && !audio.paused && !P.finished;
    var view = document.querySelector('.player');
    var shown = view ? view.getAttribute('data-slug') : null;
    var own = !!P.story && shown === P.story.slug;
    document.body.classList.toggle('own', own);
    // The bar.
    bar.hidden = !P.story;
    if (P.story) {
      if (barFor !== P.story.slug) {
        barFor = P.story.slug;
        bar.querySelector('.open').setAttribute('href', storyUrl(P.story));
        bar.querySelector('.disc').innerHTML = artOf(P.story);
        bar.querySelector('.t').textContent = stopped(P.story.title);
      }
      if (!bar.querySelector('.disc').firstChild && catalog) bar.querySelector('.disc').innerHTML = artOf(P.story);
      bar.querySelector('.s').textContent = 'Ch. ' + (P.at + 1) + ': ' + P.story.chapters[P.at].title;
      bar.querySelector('.time').textContent = clock(position()) + ' / ' + clock(total());
      bar.querySelector('.prog i').style.width = Math.min(100, (position() / total()) * 100) + '%';
      var tog = bar.querySelector('.tog');
      tog.innerHTML = icon(playing ? 'pause' : 'play', 20); tog.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      var v = verdictOf(P.story.slug);
      bar.querySelector('[data-do=like]').setAttribute('aria-pressed', String(v > 0));
      bar.querySelector('[data-do=dislike]').setAttribute('aria-pressed', String(v < 0));
    }
    // The cards on Listen: the one that is playing is marked.
    document.querySelectorAll('[data-story]').forEach(function (c) { c.classList.toggle('on', !!P.story && c.getAttribute('data-story') === P.story.slug); });
    // The Player page, when it is showing the story that is playing, or one waiting to be played.
    if (!view) return;
    var story = own ? P.story : pageStory;
    if (!story) return;
    var pos = own ? position() : resumeAt(story), all = story.seconds, frac = dragging != null ? dragging : all ? Math.min(1, pos / all) : 0;
    var at = own ? P.at : chapterAt(story, pos);
    $('p-fill').style.width = (frac * 100) + '%';
    $('p-knob').style.left = (frac * 100) + '%';
    $('p-scrub').setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    $('p-at').textContent = clock(dragging != null ? dragging * all : pos);
    $('p-left').textContent = '-' + clock(all - (dragging != null ? dragging * all : pos));
    $('p-speed').textContent = P.rate + '× speed';
    var main = $('p-play'), on = own && playing;
    if (main.getAttribute('data-on') !== String(on)) { main.setAttribute('data-on', String(on)); main.innerHTML = icon(on ? 'pause' : 'play', 34); main.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    $('p-ch-label').textContent = 'Chapter ' + (at + 1) + ' of ' + story.chapters.length;
    $('p-ch-now').textContent = story.chapters[at].title;
    view.querySelectorAll('[data-chapter]').forEach(function (b) { if (Number(b.getAttribute('data-chapter')) === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    var mine = verdictOf(story.slug);
    $('p-like').setAttribute('aria-pressed', String(mine > 0));
    $('p-dislike').setAttribute('aria-pressed', String(mine < 0));
  }
  function chapterAt(story, seconds) { var i = 0, sum = 0; while (i < story.chapters.length - 1 && seconds >= sum + story.chapters[i].seconds) { sum += story.chapters[i].seconds; i++; } return i; }
  function resumeAt(story) { var at = store.get('at', null); if (!at || at.slug !== story.slug) return 0; return story.chapters.slice(0, at.chapter).reduce(function (s, c) { return s + c.seconds; }, 0) + (at.time || 0); }

  // ---------- the Player page ----------
  var pageStory = null, dragging = null;
  function playPage(seconds) {
    var story = pageStory;
    if (!story) return;
    if (P.story && P.story.slug === story.slug && !P.finished) { if (seconds != null) return seek(seconds); return toggle(); }
    var from = seconds != null ? seconds : resumeAt(story), i = chapterAt(story, from);
    start(story, i, from - story.chapters.slice(0, i).reduce(function (s, c) { return s + c.seconds; }, 0));
  }
  function initPlayer(data) {
    var view = document.querySelector('.player');
    pageStory = null;
    if (!view) return;
    var slug = view.getAttribute('data-slug');
    pageStory = data && data.slug === slug ? data : catalog ? catalog.stories.find(function (s) { return s.slug === slug; }) : null;
    if (!pageStory) loadCatalog().then(function () { if (catalog && document.querySelector('.player[data-slug="' + slug + '"]')) { pageStory = catalog.stories.find(function (s) { return s.slug === slug; }) || null; paint(); } });
    note('site', 'view', slug);
    $('p-play').addEventListener('click', function () { playPage(null); });
    $('p-rew').addEventListener('click', function () { playPage(Math.max(0, (P.story && P.story.slug === slug ? position() : resumeAt(pageStory || { chapters: [] })) - 15)); });
    $('p-fwd').addEventListener('click', function () { playPage((P.story && P.story.slug === slug ? position() : resumeAt(pageStory || { chapters: [] })) + 15); });
    $('p-like').addEventListener('click', function () { setVerdict(slug, 1); });
    $('p-dislike').addEventListener('click', function () { setVerdict(slug, -1); });
    $('p-share').addEventListener('click', function () { if (pageStory) share(pageStory); });
    $('p-speed').addEventListener('click', function () { P.rate = RATES[(RATES.indexOf(P.rate) + 1) % RATES.length]; store.set('rate', P.rate); applyRate(); paint(); });
    $('p-done').addEventListener('click', function () {
      if (P.story && P.story.slug === slug) return finish(false);
      // Done on a story that was never started just goes back to Listen.
      go(BASE + '/');
    });
    view.querySelectorAll('[data-chapter]').forEach(function (b) {
      b.addEventListener('click', function () { if (!pageStory) return; var i = Number(b.getAttribute('data-chapter')); playPage(pageStory.chapters.slice(0, i).reduce(function (s, c) { return s + c.seconds; }, 0)); });
    });
    // The bar under the title can be dragged, or clicked, to move through the whole story.
    var scrub = $('p-scrub');
    function fractionAt(x) { var r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)); }
    scrub.addEventListener('pointerdown', function (e) { if (!pageStory) return; scrub.setPointerCapture(e.pointerId); scrub.classList.add('held'); dragging = fractionAt(e.clientX); paint(); });
    scrub.addEventListener('pointermove', function (e) { if (dragging != null) { dragging = fractionAt(e.clientX); paint(); } });
    function drop(e) { if (dragging == null) return; var f = dragging; dragging = null; scrub.classList.remove('held'); if (e.type === 'pointerup' && pageStory) playPage(f * pageStory.seconds); else paint(); }
    scrub.addEventListener('pointerup', drop);
    scrub.addEventListener('pointercancel', drop);
    scrub.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); $('p-fwd').click(); } if (e.key === 'ArrowLeft') { e.preventDefault(); $('p-rew').click(); } });
    // A link someone sent carries their code: the page says who it is from.
    var code = new URLSearchParams(location.search).get('r');
    if (code && /^[A-Za-z0-9_-]{4,40}$/.test(code)) {
      fetch(API + 'site?who=' + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (w) { if (w && w.name && $('p-sent')) { $('p-sent').textContent = w.name + ' sent you this story.'; $('p-sent').hidden = false; } }).catch(function () {});
    }
  }

  // ---------- Listen ----------
  function visibleStories() { return Array.prototype.slice.call(document.querySelectorAll('#stories [data-story]')).filter(function (c) { return !c.hidden; }).map(function (c) { return c.getAttribute('data-story'); }); }
  function shuffled(list) { list = list.slice(); for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; } return list; }
  function initListen() {
    var search = $('search');
    if (!search) return;
    function filter() {
      var q = search.value.trim().toLowerCase(), shown = 0;
      document.querySelectorAll('#stories [data-story]').forEach(function (c) { var ok = !q || c.getAttribute('data-find').indexOf(q) >= 0; c.hidden = !ok; if (ok) shown++; });
      $('none').hidden = shown > 0;
    }
    search.addEventListener('input', filter);
    $('filters').addEventListener('click', function () { var open = $('chips').hidden; $('chips').hidden = !open; $('filters').setAttribute('aria-expanded', String(open)); store.set('chips', open); });
    if (store.get('chips', false) && $('chips').hidden) { $('chips').hidden = false; $('filters').setAttribute('aria-expanded', 'true'); }
    if ($('shuffle')) $('shuffle').addEventListener('click', function () {
      var queue = shuffled(visibleStories());
      if (!queue.length) return;
      loadCatalog().then(function () { var first = catalog && catalog.stories.find(function (s) { return s.slug === queue[0]; }); if (first) start(first, 0, 0, queue); });
    });
    $('play-all').addEventListener('click', function () {
      var queue = visibleStories();
      if (!queue.length) return;
      loadCatalog().then(function () { var first = catalog && catalog.stories.find(function (s) { return s.slug === queue[0]; }); if (first) start(first, 0, 0, queue); });
    });
  }

  // ---------- accounts: an email link, no password. The same account as the iPhone app. ----------
  var SB = 'https://ctssexvgotcdbuvlkrou.supabase.co';
  var KEY = 'sb_publishable_2z0K3QTxhNCHb1S6cDEBIw_AxU6nVaz';
  var A = { session: store.get('session', null), email: null, full: false, library: null, ready: false };
  function auth(path, body) {
    return fetch(SB + '/auth/v1/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; }); });
  }
  function keep(t) {
    A.session = t && t.access_token ? { access: t.access_token, refresh: t.refresh_token, until: Date.now() + (Number(t.expires_in) || 3600) * 1000 } : null;
    store.set('session', A.session);
  }
  var renewing = null;
  /** The signed-in person's pass, renewed when it is about to run out. Null when signed out. */
  function pass() {
    if (!A.session) return Promise.resolve(null);
    if (A.session.until - Date.now() > 60000) return Promise.resolve(A.session.access);
    if (!renewing) renewing = auth('token?grant_type=refresh_token', { refresh_token: A.session.refresh }).then(function (r) {
      renewing = null;
      // Only a clear "no" signs the person out. A dropped connection keeps them in and tries again later.
      if (r.ok) keep(r.body); else if (r.status === 400 || r.status === 401) { keep(null); signedOut(); }
      return A.session ? A.session.access : null;
    }, function () { renewing = null; return null; });
    return renewing;
  }
  function mine(body) {
    return pass().then(function (p) {
      if (!p) return null;
      return fetch(API + 'web', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + p }, keepalive: true, body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : null; });
    }).catch(function () { return null; });
  }
  /** Someone signed in never sees the 'log in' page while their account is being read. */
  function waiting() { if (A.session && /^(ideas|library|profile)$/.test(document.body.getAttribute('data-page')) && document.querySelector('#view .gate')) $('view').innerHTML = '<div class="mine"><p class="none">One moment\u2026</p></div>'; }
  function signedOut() { store.set('me', null); kept.interests = kept.ideas = null; A.email = null; A.full = false; A.library = null; A.ready = true; paintAccount(); }
  function loadMe() {
    if (!A.session) { A.ready = true; paintAccount(); return Promise.resolve(); }
    var seen = store.get('me', null), again = false;
    if (seen && seen.email) { A.email = seen.email; A.full = !!seen.full_access; A.library = seen.library || []; A.name = seen.first_name || null; A.avatar = seen.avatar_url || null; A.interests = seen.interests || []; A.ready = true; again = true; paintAccount(); }
    else waiting();
    return mine({ action: 'me' }).then(function (me) {
      A.ready = true;
      // Shown from the last visit already. Only what changed needs drawing again.
      if (me && again && me.email === seen.email && !!me.full_access === !!seen.full_access) { A.library = me.library || []; A.name = me.first_name || null; A.avatar = me.avatar_url || null; A.interests = me.interests || []; store.set('me', me); personalize(); if (document.body.getAttribute('data-page') === 'library') loadCatalog().then(paintLibrary); return; }
      if (!me) { paintAccount(); return; }
      A.email = me.email; A.full = !!me.full_access; A.library = me.library || []; A.name = me.first_name || null; A.avatar = me.avatar_url || null; A.interests = me.interests || [];
      store.set('me', me);
      // What was liked before signing in moves to the account, and the account's verdicts come to this browser.
      var likes = store.get('likes', {}), known = {};
      A.library.forEach(function (row) { known[row.slug] = row; });
      Object.keys(likes).forEach(function (slug) { if (!known[slug] || known[slug].verdict !== likes[slug]) { mine({ action: 'verdict', slug: slug, verdict: likes[slug] }); touch(slug, { verdict: likes[slug] }); } });
      A.library.forEach(function (row) { if (row.verdict && !likes[row.slug]) likes[row.slug] = row.verdict; });
      store.set('likes', likes);
      paintAccount(); paint();
    });
  }
  /** Keeps this browser's copy of the library in step with what was just sent to the server. */
  function touch(slug, change) {
    if (!A.library) return;
    var row = A.library.find(function (r) { return r.slug === slug; });
    if (!row) { row = { slug: slug, seconds: 0, finished: false, verdict: 0, at: '' }; A.library.unshift(row); }
    Object.keys(change).forEach(function (k) { row[k] = change[k]; });
    row.at = new Date().toISOString();
  }
  var lastSent = 0;
  function saveListen(finished) {
    if (!A.email || !P.story) return;
    if (!finished && Date.now() - lastSent < 15000) return;
    lastSent = Date.now();
    var seconds = Math.floor(position());
    touch(P.story.slug, finished ? { seconds: seconds, finished: true } : { seconds: seconds });
    mine({ action: 'listen', slug: P.story.slug, seconds: seconds, finished: !!finished });
  }

  // The sheet that asks for an email.
  var sheet = null;
  function closeSheet() { if (sheet) { sheet.remove(); sheet = null; } }
  function openSheet(mode) {
    closeSheet();
    sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.innerHTML = '<form class="in" novalidate><button type="button" class="round x" aria-label="Close">' + icon('close', 20) + '</button>' +
      '<h2 class="serif">' + (mode === 'up' ? 'Make it <em>yours.</em>' : 'Welcome <em>back.</em>') + '</h2>' +
      '<p class="why">' + (mode === 'up' ? 'Keep a library of what you hear, on every device. No password: we email you a link.' : 'No password. We email you a link that signs you in.') + '</p>' +
      '<label class="sr" for="sheet-email">Email</label><input id="sheet-email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<p class="err" role="alert" hidden></p><button type="submit" class="pill dark">Email me a link</button></form>';
    document.body.appendChild(sheet);
    var form = sheet.querySelector('form'), input = sheet.querySelector('input'), err = sheet.querySelector('.err'), send = sheet.querySelector('[type=submit]');
    input.focus();
    sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('.x')) closeSheet(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = input.value.trim().toLowerCase();
      function fail(text) { err.textContent = text; err.hidden = false; send.disabled = false; send.textContent = 'Email me a link'; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('That email does not look right.');
      send.disabled = true; send.textContent = 'Sending…'; err.hidden = true;
      // The link comes back to the page the person is on, so a story they were hearing is where they land.
      var back = location.origin + location.pathname;
      auth('otp?redirect_to=' + encodeURIComponent(back), { email: email, create_user: true }).then(function (r) {
        if (r.ok) { form.innerHTML = '<button type="button" class="round x" aria-label="Close">' + icon('close', 20) + '</button><h2 class="serif">Check <em>your inbox.</em></h2><p class="why">We sent a link to ' + esc(email) + '. Open it on this device and you are in.</p>'; return; }
        var code = r.body && (r.body.error_code || r.body.code);
        if (code === 'email_address_not_authorized') {
          // Accounts are opening in stages. Until this email can have one, it joins the waitlist, so nobody who asks is lost.
          return fetch(API + 'site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, source: 'web_signup', src: src || undefined }) }).then(function (w) {
            if (!w.ok) throw new Error('refused');
            form.innerHTML = '<button type="button" class="round x" aria-label="Close">' + icon('close', 20) + '</button><h2 class="serif">You\u2019re <em>on the list.</em></h2><p class="why">Accounts are opening a few at a time. We will email ' + esc(email) + ' the moment yours is ready. Everything here is free to hear in the meantime.</p>';
          }).catch(function () { fail('Sign-ups open very soon. Try again in a little while.'); });
        }
        if (r.status === 429) return fail('A link was just sent. Check your inbox, or try again in a minute.');
        fail('The link could not be sent. Try again in a moment.');
      }, function () { fail('The link could not be sent. Check your connection and try again.'); });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-auth]');
    if (!b) return;
    e.preventDefault();
    var what = b.getAttribute('data-auth');
    if (what === 'out') { closeSheet(); var p = A.session && A.session.access; keep(null); signedOut(); if (p) fetch(SB + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + p } }).catch(function () {}); toast('You are logged out.'); return; }
    openSheet(what);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  // A sign-in link lands back here with the session in the address. It is kept, and taken out of the address.
  (function () {
    var h = location.hash.slice(1);
    if (!/access_token=|error_description=/.test(h)) return;
    var q = new URLSearchParams(h);
    history.replaceState({}, '', location.pathname + location.search);
    if (q.get('access_token')) { keep({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: q.get('expires_in') }); setTimeout(function () { toast('You are in.'); }, 400); }
    else setTimeout(function () { toast('That link has expired. Ask for a new one.'); }, 400);
  })();

  // ---------- your profile: the same screen as the app's. Picture, name, interests, signing out. ----------
  /** Their picture, or the first letter of their name on a colored disc, as the app's badge shows it. */
  function face() {
    return A.avatar ? '<img src="' + esc(A.avatar) + '" alt="">' : '<span>' + esc(((A.name || '').trim().charAt(0) || 'P').toUpperCase()) + '</span>';
  }
  function paintProfile() {
    var view = $('view');
    if (!A.email || document.body.getAttribute('data-page') !== 'profile') return;
    view.innerHTML = '<div class="mine profile"><div class="ptop"><a class="round" href="' + BASE + '/" aria-label="Back">' + icon('back', 22) + '</a></div>' +
      '<h1 class="serif">Your <em>profile.</em></h1>' +
      '<div class="pic"><span class="face">' + face() + '</span><label class="pill"><span class="lbl">Change photo</span><input type="file" accept="image/*" class="sr"></label></div>' +
      '<p class="eyebrow">Your name</p><form class="name-row"><label class="sr" for="pf-name">Your first name</label><input id="pf-name" type="text" maxlength="40" placeholder="First name" autocomplete="given-name" value="' + esc(A.name || '') + '"><button type="submit" class="save" hidden>Save</button></form>' +
      '<p class="hint" id="pf-hint">Friends see it when you send them a story.</p>' +
      (A.full ? '<p class="eyebrow">Your interests</p><a class="row-link" href="' + BASE + '/ideas/">Edit interests' + icon('chevron', 20) + '</a><button type="button" class="reset" data-set="reset">Reset my interests</button>' : '') +
      '<p class="eyebrow">Account</p><p class="account">Signed in as ' + esc(A.email) + '</p><button type="button" class="pill out" data-auth="out">Sign out</button></div>';
    var box = view.querySelector('.profile'), input = $('pf-name'), save = box.querySelector('.save'), hint = $('pf-hint');
    function changed() { var n = input.value.trim(); return n.length > 0 && n !== (A.name || ''); }
    input.addEventListener('input', function () { save.hidden = !changed(); hint.textContent = 'Friends see it when you send them a story.'; });
    box.querySelector('.name-row').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!changed() || save.disabled) return;
      save.disabled = true; save.textContent = 'Saving';
      mine({ action: 'set_profile', first_name: input.value.trim() }).then(function (saved) {
        save.disabled = false; save.textContent = 'Save';
        if (!saved) { hint.textContent = 'That did not save. Try again.'; return; }
        A.name = saved.first_name; save.hidden = true; hint.textContent = 'Saved.'; input.blur();
        var badge = document.querySelector('.auth .me'); if (badge) badge.innerHTML = face();
        box.querySelector('.face').innerHTML = face();
      });
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-set=reset]');
      if (!b) return;
      if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = 'Tap again to clear them all'; return; }
      b.disabled = true;
      mine({ action: 'reset_interests' }).then(function (d) { if (!d) { b.disabled = false; return toast('That did not work. Try again.'); } toast('Your interests are cleared.'); go(BASE + '/ideas/', true); });
    });
    box.querySelector('input[type=file]').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0], label = box.querySelector('.pic .lbl');
      if (!file) return;
      label.textContent = 'Uploading';
      squared(file).then(function (blob) {
        return mine({ action: 'avatar_upload' }).then(function (up) {
          if (!up || !up.url) throw new Error('no address');
          return fetch(up.url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: blob }).then(function (r) { if (!r.ok) throw new Error('refused'); return mine({ action: 'set_profile', avatar_path: up.path }); });
        });
      }).then(function (saved) { if (!saved) throw new Error('not saved'); A.avatar = saved.avatar_url; paintAccount(); }).catch(function () { label.textContent = 'Change photo'; toast('The picture did not upload. Try again.'); });
    });
  }
  /** A photo cut to a square and made small, so it loads fast everywhere it is shown. */
  function squared(file) {
    return new Promise(function (done, fail) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
        c.width = c.height = 400;
        c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 400, 400);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) done(b); else fail(new Error('no picture')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { fail(new Error('not a picture')); };
      img.src = url;
    });
  }

  // ---------- Ideas, as in the app: story ideas from your interests. Tap one to have it made. ----------
  var kept = { interests: null, ideas: null }, ideaFilter = null, ideaTimer = null;
  function artOfId(id) { var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return catalog && catalog.art ? catalog.art[h % catalog.art.length] : ''; }
  function onIdeas() { return document.body.getAttribute('data-page') === 'ideas' && A.full; }
  function showIdeas() {
    clearTimeout(ideaTimer);
    if (!onIdeas()) return;
    var editing = /[?&]interests\b/.test(location.search);
    // What was read last time is shown at once, and then read again quietly.
    if (kept.interests && (editing || !kept.interests.interests.length)) paintInterests(kept.interests);
    else if (kept.interests && kept.ideas) paintIdeaList(kept.ideas);
    else $('view').innerHTML = '<div class="mine"><p class="none">One moment…</p></div>';
    loadCatalog().then(function () { return Promise.all([mine({ action: 'interests' }), editing ? null : mine({ action: 'ideas' })]); }).then(function (got) {
      if (!onIdeas()) return;
      if (got[0]) kept.interests = got[0];
      if (got[1]) kept.ideas = got[1];
      if (!kept.interests) { $('view').innerHTML = '<div class="mine"><p class="none">Your ideas could not be loaded. Check your connection and try again.</p></div>'; return; }
      if (editing || !kept.interests.interests.length) { if (!document.querySelector('#view .ideas.editing')) paintInterests(kept.interests); return; }
      if (kept.ideas) paintIdeaList(kept.ideas);
    });
  }
  function lookAgain(soon) {
    clearTimeout(ideaTimer);
    ideaTimer = setTimeout(function () {
      if (!onIdeas() || /[?&]interests\b/.test(location.search)) return;
      if (document.hidden) return lookAgain(soon);
      mine({ action: 'ideas' }).then(function (d) { if (d && d.ideas && onIdeas() && !document.querySelector('#view .ideas.editing')) { kept.ideas = d; paintIdeaList(d); } else lookAgain(soon); });
    }, soon ? 6000 : 30000);
  }
  function banner(title, note) {
    var t = document.createElement('div');
    t.className = 'toast two'; t.setAttribute('role', 'status');
    t.innerHTML = '<b>' + esc(title) + '</b><span>' + esc(note) + '</span>';
    document.querySelectorAll('.toast.two').forEach(function (old) { old.remove(); });
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 6000);
  }
  function paintIdeaList(d) {
    var view = $('view');
    if (!onIdeas()) return;
    var tags = d.tags || [], ideas = d.ideas || [];
    var chosen = ideaFilter && tags.indexOf(ideaFilter) >= 0 ? ideaFilter : null;
    var shown = ideas.filter(function (i) { return !chosen || i.tag === chosen; });
    var fresh = ideas.some(function (i) { return !i.ready; }), inQueue = d.in_queue || 0;
    var usedUp = d.queued_today >= d.per_day;
    var list = shown.map(function (i) {
      return '<div class="idea" data-idea="' + esc(i.id) + '"><button type="button" class="take" aria-label="' + esc(i.title) + '. Add to my stories."><span class="thumb">' + artOfId(i.id) + '</span><span class="title sg">' + esc(i.title.replace(/[.\s]+$/, '')) + '</span><span class="plus">+</span></button><button type="button" class="round sm drop" aria-label="Not for me" title="Not for me">' + icon('close', 16) + '</button></div>';
    }).join('');
    var empty = '';
    if (!shown.length) empty = '<div class="empty"><h2 class="serif">' + (!chosen && !fresh ? 'Making your <em>ideas.</em>' : 'More ideas <em>soon.</em>') + '</h2><p>' + (chosen ? 'Nothing under that interest yet. New ideas for it arrive within a few minutes.' : 'Pliny is creating story ideas from your interests right now. The first ones appear here in about a minute.') + '</p></div>';
    else if (!fresh && !chosen) empty = '<p class="none">Making new ideas from your interests. They appear here as they’re ready.</p>';
    view.innerHTML = '<div class="mine ideas"><div class="head"><div><h1 class="serif">Pick what comes <em>next.</em></h1></div></div>' +
      '<div class="chips wrap">' + [null].concat(tags).map(function (t) { return '<button type="button" data-tag="' + esc(t || '') + '" aria-pressed="' + (chosen === t) + '">' + esc(t || 'All') + '</button>'; }).join('') + '<a class="add" href="' + BASE + '/ideas/?interests" aria-label="Edit interests">+</a></div>' +
      (inQueue > 0 ? '<p class="queue">' + (inQueue === 1 ? '1 story in your queue.' : inQueue + ' stories in your queue.') + ' They arrive in the iPhone app as they are made.</p>' : '') +
      '<div class="idea-list">' + list + '</div>' + empty + '</div>';
    view.querySelector('.ideas').addEventListener('click', function (e) {
      var tag = e.target.closest('[data-tag]'), row = e.target.closest('[data-idea]');
      if (tag) { ideaFilter = tag.getAttribute('data-tag') || null; return paintIdeaList(d); }
      if (!row) return;
      var id = row.getAttribute('data-idea'), idea = ideas.find(function (i) { return i.id === id; });
      if (!idea) return;
      var before = d.ideas;
      d.ideas = ideas.filter(function (i) { return i.id !== id; });
      if (e.target.closest('.drop')) { mine({ action: 'dismiss_idea', topic_id: id }); return paintIdeaList(d); }
      if (!e.target.closest('.take')) { d.ideas = before; return; }
      // A story that is already finished and on the website plays at once. Anything else is made first.
      var here = idea.ready && catalog ? catalog.stories.find(function (s) { return s.id === id; }) : null;
      if (here) { mine({ action: 'queue', topic_id: id }); start(here, 0, 0); return go(storyUrl(here), true); }
      paintIdeaList(d);
      if (idea.ready) banner('In the iPhone app now.', 'Already made, so it plays the moment you tap it there.');
      else if (usedUp) banner('Queued for later.', 'Today’s stories are all made. This one is next in line.');
      else banner('Queued. It is being made.', 'Ready in the iPhone app in about 5 minutes.');
      mine({ action: 'queue', topic_id: id }).then(function (answer) {
        if (!answer || answer.error) { d.ideas = before; paintIdeaList(d); return banner('Not queued.', (answer && answer.error) || 'Please try again.'); }
        if (answer.ideas) { kept.ideas = answer; }
        d.in_queue = answer.in_queue || 0;
        if (!idea.ready && !answer.used_up && !answer.starts) banner('Queued. It is being made soon.', answer.ahead > 0 ? 'Number ' + (answer.ahead + 1) + ' in your queue. Stories are made a few at a time.' : 'It is next. Stories are made a few at a time.');
      });
    });
    lookAgain(!fresh);
  }

  // ---------- your interests: picked when you first arrive, and changed whenever you like ----------
  var picked = [];
  function paintInterests(d) {
    var view = $('view');
    if (!A.full || document.body.getAttribute('data-page') !== 'ideas') return;
    var have = d.interests || [], max = d.max || 20;
    var names = have.map(function (t) { return t.label.toLowerCase(); });
    var seen = {}, offer = (d.suggestions || []).concat(catalog ? catalog.stories.map(function (s) { return s.topic ? s.topic.name : ''; }) : []).filter(function (n) { var k = n.toLowerCase(); if (!n || seen[k] || names.indexOf(k) >= 0) return false; seen[k] = 1; return true; }).slice(0, 14);
    var adder = '<form class="find" id="own"><label class="search"><span class="sr">Add an interest</span><input type="text" maxlength="40" placeholder="Add your own, like Roman engineering" autocomplete="off"></label><button type="submit" class="pill">Add</button></form>';
    if (!have.length) {
      picked.forEach(function (n) { if (offer.indexOf(n) < 0) offer.unshift(n); });
      view.innerHTML = '<div class="mine ideas editing"><div class="head"><div><h1 class="serif">What are you <em>into?</em></h1><p>Pick a few, or add your own. Pliny makes true stories about them, just for you.</p></div></div>' +
        '<div class="chips wrap">' + offer.map(function (n) { return '<button type="button" data-pick="' + esc(n) + '" aria-pressed="' + (picked.indexOf(n) >= 0) + '">' + esc(n) + '</button>'; }).join('') + '</div>' + adder +
        '<button type="button" class="pill dark wide-go" id="save-picks"' + (picked.length ? '' : ' disabled') + '>' + (picked.length ? 'Save ' + picked.length + (picked.length === 1 ? ' interest' : ' interests') : 'Pick at least one') + '</button></div>';
    } else {
      view.innerHTML = '<div class="mine ideas editing"><div class="head"><div><h1 class="serif">Your <em>interests.</em></h1><p>Pliny thinks up story ideas from these.</p></div><a class="pill dark" href="' + BASE + '/ideas/">Done</a></div>' +
        '<div class="chips wrap">' + have.map(function (t) { return '<button type="button" class="has" data-drop="' + esc(t.id) + '" aria-label="Remove ' + esc(t.label) + '">' + esc(t.label) + icon('close', 14) + '</button>'; }).join('') + '</div>' +
        (have.length < max ? adder + (offer.length ? '<p class="eyebrow">More to try</p><div class="chips wrap">' + offer.map(function (n) { return '<button type="button" data-add="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>' : '') : '<p class="none">That is the most interests you can have. Remove one to add another.</p>') + '</div>';
    }
    var box = view.querySelector('.ideas');
    function send(body) {
      var first = !have.length;
      return mine(body).then(function (r) {
        if (!r || !r.interests) return toast('That could not be saved. Try again.');
        picked = []; kept.interests = r; kept.ideas = null;
        // First picks: ideas are thought up at once, and the list of them is where to go next.
        if (first && r.interests.length) { mine({ action: 'stock' }); return go(BASE + '/ideas/', true); }
        paintInterests(r);
      });
    }
    box.addEventListener('click', function (e) {
      var pick = e.target.closest('[data-pick]'), drop = e.target.closest('[data-drop]'), add = e.target.closest('[data-add]'), save = e.target.closest('#save-picks');
      if (pick) { var n = pick.getAttribute('data-pick'), i = picked.indexOf(n); if (i >= 0) picked.splice(i, 1); else picked.push(n); return paintInterests(d); }
      if (drop) { drop.disabled = true; return send({ action: 'remove_interest', id: drop.getAttribute('data-drop') }); }
      if (add) { add.disabled = true; return send({ action: 'add_interests', labels: [add.getAttribute('data-add')] }); }
      if (save && picked.length) { save.disabled = true; return send({ action: 'add_interests', labels: picked }); }
    });
    var own = box.querySelector('#own');
    if (own) own.addEventListener('submit', function (e) {
      e.preventDefault();
      var label = own.querySelector('input').value.trim().replace(/\s+/g, ' ');
      if (!label) return;
      if (!have.length) { if (picked.indexOf(label) < 0) picked.push(label); return paintInterests(d); }
      send({ action: 'add_interests', labels: [label] });
    });
  }

  // ---------- Listen, for someone signed in: their interests first, then what they have not heard ----------
  function personalize() {
    var box = $('stories');
    if (!A.email || !catalog || !box || document.body.getAttribute('data-page') !== 'listen') return;
    var heard = {}, into = (A.interests || []).map(function (t) { return t.toLowerCase(); });
    (A.library || []).forEach(function (r) { if (r.finished || r.seconds > 30) heard[r.slug] = true; });
    var mark = Object.keys(heard).length + '|' + into.join(',');
    if (box.getAttribute('data-for') === mark) return;
    var list = Array.prototype.map.call(box.querySelectorAll('[data-story]'), function (el) { return catalog.stories.find(function (s) { return s.slug === el.getAttribute('data-story'); }); }).filter(Boolean);
    if (!list.length) return;
    function mine2(s) { var t = s.topic ? s.topic.name.toLowerCase() : ''; return !!t && into.some(function (i) { return i === t || i.indexOf(t) >= 0 || t.indexOf(i) >= 0; }); }
    function rank(s) { return heard[s.slug] ? 2 : mine2(s) ? 0 : 1; }
    // The order the page came in (best liked, most heard) is kept inside each group.
    list = list.map(function (s, i) { return { s: s, i: i, r: rank(s) }; }).sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (x) { return x.s; });
    function attrs(s) { return 'data-story="' + s.slug + '" data-topic="' + (s.topic ? s.topic.slug : '') + '" data-find="' + esc((s.title + ' ' + (s.topic ? s.topic.name : '')).toLowerCase()) + '"'; }
    var first = list[0];
    box.innerHTML = '<a class="hero" href="' + storyUrl(first) + '" ' + attrs(first) + '><span class="art">' + artOf(first) + '</span><span class="txt">' + (first.topic ? '<span class="tag">' + esc(first.topic.name) + '</span>' : '') + '<span class="title sg">' + esc(stopped(first.title)) + '</span><span class="go"><span class="playdot">' + icon('play', 22) + '</span>Play. ' + first.minutes + ' min</span></span></a>' +
      '<div class="grid" id="grid">' + list.slice(1).map(function (s) { return '<a class="card' + (heard[s.slug] ? ' heard' : '') + '" href="' + storyUrl(s) + '" ' + attrs(s) + '>' + artOf(s) + '<span class="txt"><span class="title sg">' + esc(stopped(s.title)) + '</span><span class="meta">' + (s.topic ? esc(s.topic.name) + '. ' : '') + (heard[s.slug] ? 'Heard' : s.minutes + ' min') + '</span></span></a>'; }).join('') + '</div><p class="none" id="none" hidden>No stories match that yet.</p>';
    box.setAttribute('data-for', mark);
    // The page's own headline stays on a topic page. On Listen itself it says whose this is.
    var h1 = document.querySelector('#view .head h1'), sub = document.querySelector('#view .head p');
    if (h1 && /^\/?$/.test(location.pathname.slice(BASE.length))) { h1.innerHTML = A.name ? 'For you, <em>' + esc(A.name) + '.</em>' : 'Picked <em>for you.</em>'; if (sub) sub.textContent = into.length ? 'Your interests first, then stories you have not heard yet.' : 'Stories you have not heard yet come first.'; }
    var q = $('search'); if (q && q.value) q.dispatchEvent(new Event('input'));
    paint();
  }

  // ---------- what changes on the page for someone signed in ----------
  var libView = store.get('libview', 'list'), libShelf = null, libQuery = '';
  function paintAccount() {
    var box = document.querySelector('.auth');
    if (box) box.innerHTML = A.email
      ? '<a class="me" href="' + BASE + '/profile/" aria-label="Your profile" title="' + esc(A.email) + '">' + face() + '</a>'
      : '<button type="button" class="in" data-auth="in">Log in</button><button type="button" class="up" data-auth="up">Sign up</button>';
    if (!A.email) { if (document.querySelector('#view .mine')) go(location.pathname, false); return; }
    var page = document.body.getAttribute('data-page');
    if (page === 'library') loadCatalog().then(paintLibrary);
    if (page === 'listen') loadCatalog().then(personalize);
    if (page === 'profile') paintProfile();
    if (page === 'ideas' && A.full) return showIdeas();
    if (page === 'ideas' && document.querySelector('#view .gate')) {
      var g = document.querySelector('#view .gate');
      g.querySelector('h1').innerHTML = A.full ? 'Ideas live in <em>the app.</em>' : 'You’re <em>on the list.</em>';
      g.querySelector('p').textContent = A.full ? 'You have full access. For now, new stories are asked for in the iPhone app, and they show up here to hear.' : 'Stories made for you are by invite for now. Your account is set, and your place in line opens here soon.';
      g.querySelector('.row').hidden = true;
      g.querySelector('.free').textContent = 'Keep listening';
    }
  }
  function libRows(rows) {
    if (!rows.length) return '<p class="none">Nothing here yet. Play a story and it will be kept for you.</p>';
    return '<div class="rows">' + rows.map(function (x) {
      var s = x.story, left = Math.max(1, Math.round((s.seconds - x.row.seconds) / 60));
      var state = x.row.finished ? 'Heard' : x.row.seconds > 5 ? left + ' min left' : s.minutes + ' min';
      return '<div class="row-story" data-find="' + esc((s.title + ' ' + (s.topic ? s.topic.name : '')).toLowerCase()) + '"><a class="go" href="' + storyUrl(s) + '" data-story="' + s.slug + '"><span class="thumb">' + artOf(s) + '</span><span class="txt"><span class="title sg">' + esc(stopped(s.title)) + '</span><span class="meta">' + (s.topic ? esc(s.topic.name) + '. ' : '') + state + '</span></span></a>' + (x.row.verdict > 0 ? '<span class="liked" aria-label="Liked">' + icon('up', 18) + '</span>' : '') + '<button type="button" class="round sm" data-share="' + s.slug + '" aria-label="Share ' + esc(s.title) + '">' + icon('share', 18) + '</button></div>';
    }).join('') + '</div><p class="none" id="lib-none" hidden>No stories match that.</p>';
  }
  function paintLibrary() {
    var view = $('view');
    if (!A.email || !catalog || document.body.getAttribute('data-page') !== 'library') return;
    var all = (A.library || []).map(function (row) { return { row: row, story: catalog.stories.find(function (s) { return s.slug === row.slug; }) }; }).filter(function (x) { return x.story; });
    var shelves = [{ name: 'Everything', rows: all }, { name: 'Liked', rows: all.filter(function (x) { return x.row.verdict > 0; }) }];
    all.forEach(function (x) { if (!x.story.topic) return; var sh = shelves.find(function (q) { return q.name === x.story.topic.name; }); if (!sh) shelves.push(sh = { name: x.story.topic.name, rows: [] }); sh.rows.push(x); });
    var open = libShelf && shelves.find(function (q) { return q.name === libShelf; });
    var body;
    if (!all.length) body = '<p class="none">Nothing here yet. Play a story and it will be kept for you.</p>';
    else if (libView === 'list' || open) {
      var rows = open ? open.rows : all;
      body = '<div class="find"><label class="search">' + icon('search', 18) + '<span class="sr">Search your library</span><input type="search" id="lib-q" placeholder="Search your library" autocomplete="off" value="' + esc(libQuery) + '"></label></div>' + (open ? '<div class="find"><button type="button" class="pill" data-lib="back">' + icon('close', 16) + esc(open.name) + '</button><button type="button" class="pill" id="lib-play">' + icon('play', 16) + 'Play all</button><button type="button" class="pill" id="lib-shuffle">Shuffle</button></div>' : '') + libRows(rows);
    } else {
      body = '<div class="shelves">' + shelves.filter(function (q) { return q.rows.length || q.name === 'Everything' || q.name === 'Liked'; }).map(function (q) {
        return '<button type="button" class="shelf" data-shelf="' + esc(q.name) + '"><span class="stack small" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<span>' + (q.rows[i] ? artOf(q.rows[i].story) : '') + '</span>'; }).join('') + '</span><span class="title sg">' + esc(q.name) + '.</span><span class="meta">' + q.rows.length + (q.rows.length === 1 ? ' story' : ' stories') + '</span></button>';
      }).join('') + '</div>';
    }
    view.innerHTML = '<div class="mine"><div class="head"><div><h1 class="serif">Your <em>library.</em></h1><p>Everything you have heard, here and in the app.</p></div>' +
      '<div class="toggle" role="group" aria-label="View"><button type="button" data-lib="list" aria-pressed="' + (libView === 'list') + '">List</button><button type="button" data-lib="shelves" aria-pressed="' + (libView !== 'list') + '">Playlists</button></div></div>' + body + '</div>';
    var q = $('lib-q');
    function narrow() {
      libQuery = q.value;
      var want = libQuery.trim().toLowerCase(), shown = 0;
      view.querySelectorAll('.row-story').forEach(function (r) { var ok = !want || r.getAttribute('data-find').indexOf(want) >= 0; r.hidden = !ok; if (ok) shown++; });
      var none = $('lib-none'); if (none) none.hidden = shown > 0;
    }
    if (q) { q.addEventListener('input', narrow); narrow(); }
    view.querySelector('.mine').addEventListener('click', function (e) {
      var t = e.target.closest('[data-lib]'), sh = e.target.closest('[data-shelf]');
      var give = e.target.closest('[data-share]');
      if (give) { var told = catalog.stories.find(function (q) { return q.slug === give.getAttribute('data-share'); }); if (told) share(told); return; }
      if (t) { var v = t.getAttribute('data-lib'); if (v === 'back') libShelf = null; else { libView = v; libShelf = null; store.set('libview', v); } return paintLibrary(); }
      if (sh) { libShelf = sh.getAttribute('data-shelf'); return paintLibrary(); }
      if (e.target.closest('#lib-play') && open && open.rows.length) start(open.rows[0].story, 0, 0, open.rows.map(function (x) { return x.story.slug; }));
      if (e.target.closest('#lib-shuffle') && open && open.rows.length) { var q = shuffled(open.rows.map(function (x) { return x.story.slug; })); start(catalog.stories.find(function (s) { return s.slug === q[0]; }), 0, 0, q); }
    });
    paint();
  }

  // ---------- one app: moving between pages without stopping the sound ----------
  function initView(data) { initListen(); initPlayer(data); paint(); if (A.ready) paintAccount(); else waiting(); }
  function swap(html, url, push) {
    var doc = new DOMParser().parseFromString(html, 'text/html'), next = doc.getElementById('view');
    if (!next) { location.href = url; return; }
    hideFinished();
    $('view').innerHTML = next.innerHTML;
    document.title = doc.title;
    document.body.setAttribute('data-page', doc.body.getAttribute('data-page') || 'listen');
    document.querySelectorAll('[data-nav]').forEach(function (a) { var on = doc.querySelector('[data-nav="' + a.getAttribute('data-nav') + '"][aria-current]'); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (push) history.pushState({}, '', url);
    window.scrollTo(0, 0);
    var raw = doc.getElementById('story-data'), data = null;
    try { data = raw ? JSON.parse(raw.textContent) : null; } catch (e) { data = null; }
    initView(data);
  }
  function go(url, push) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('no page'); return r.text(); }).then(function (html) { swap(html, url, push !== false); }).catch(function () { location.href = url; });
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname.indexOf(BASE + '/') !== 0 || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;
    // Only pages of the app are swapped in place. Privacy, Terms and old pages load the usual way.
    var rest = url.pathname.slice(BASE.length);
    if (!/^\/($|s\/|topics\/|ideas\/|library\/|profile\/)/.test(rest)) return;
    e.preventDefault();
    // A tap anywhere on a story's card starts it playing, and opens its player.
    var card = a.closest('[data-story]');
    if (card && catalog) {
      var slug = card.getAttribute('data-story'), picked = catalog.stories.find(function (x) { return x.slug === slug; });
      if (picked && !(P.story && P.story.slug === slug && !P.finished)) { var from = resumeAt(picked), i = chapterAt(picked, from); start(picked, i, from - picked.chapters.slice(0, i).reduce(function (t, c) { return t + c.seconds; }, 0)); }
    }
    go(url.pathname + url.search, true);
  });
  window.addEventListener('popstate', function () { go(location.pathname + location.search, false); });
  document.addEventListener('keydown', function (e) { if (e.code === 'Space' && P.story && !/^(INPUT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); toggle(); } });

  // ---------- the lock screen and headphone buttons ----------
  function session() {
    if (!('mediaSession' in navigator) || !P.story) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: P.story.title, artist: 'Pliny', album: P.story.topic ? P.story.topic.name : 'Pliny', artwork: [P.story.cover ? { src: location.origin + '/covers/' + P.story.slug + '.png', sizes: '1024x1024', type: 'image/png' } : { src: location.origin + '/s/og/' + (P.story.art % 30) + '.png', sizes: '1200x630', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('play', toggle);
      navigator.mediaSession.setActionHandler('pause', toggle);
      navigator.mediaSession.setActionHandler('seekbackward', function () { seek(position() - 15); });
      navigator.mediaSession.setActionHandler('seekforward', function () { seek(position() + 15); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { if (P.at < P.story.chapters.length - 1) setChapter(P.at + 1, 0, true); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { setChapter(Math.max(0, P.at - (audio.currentTime > 4 ? 0 : 1)), 0, true); });
    } catch (e) { /* an older browser */ }
  }

  var first = null;
  try { first = $('story-data') ? JSON.parse($('story-data').textContent) : null; } catch (e) { first = null; }
  loadCatalog().then(paint);
  initView(first);
  loadMe();
})();
