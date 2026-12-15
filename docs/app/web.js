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
    if (!asking) asking = fetch(BASE + '/app/catalog.json').then(function (r) { return r.json(); }).then(function (c) { catalog = c; return c; }).catch(function () { asking = null; return null; });
    return asking;
  }
  function artOf(story) { return catalog && catalog.art ? catalog.art[story.art % catalog.art.length] : ''; }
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
    paint();
  }

  // ---------- likes, kept in this browser until there is an account to hold them ----------
  function verdictOf(slug) { return store.get('likes', {})[slug] || 0; }
  function setVerdict(slug, v) {
    var likes = store.get('likes', {});
    if (likes[slug] === v) delete likes[slug]; else { likes[slug] = v; note('web', v > 0 ? 'like' : 'dislike', slug); }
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
        '<div class="ptop"><a class="wordmark sg" href="' + BASE + '/">pliny.</a><button type="button" class="round" data-do="share" aria-label="Share this story">' + icon('share', 20) + '</button></div>' +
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
    if (navigator.share) return navigator.share(data).catch(function () {});
    if (navigator.clipboard) return navigator.clipboard.writeText(url).then(function () { toast('Link copied.'); }, function () { toast(url); });
    toast(url);
  }

  // ---------- the bar that follows a playing story around ----------
  var bar = document.createElement('div');
  bar.className = 'bar'; bar.hidden = true;
  bar.innerHTML = '<a class="open" href="#"><span class="disc"></span><span class="words-col"><div class="t"></div><div class="s"></div></span></a>' +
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
    $('play-all').addEventListener('click', function () {
      var queue = visibleStories();
      if (!queue.length) return;
      loadCatalog().then(function () { var first = catalog && catalog.stories.find(function (s) { return s.slug === queue[0]; }); if (first) start(first, 0, 0, queue); });
    });
  }

  // ---------- accounts: the next step ----------
  document.addEventListener('click', function (e) { if (e.target.closest('[data-auth]')) { e.preventDefault(); toast('Accounts open soon. Everything here is free to hear without one.'); } });

  // ---------- one app: moving between pages without stopping the sound ----------
  function initView(data) { initListen(); initPlayer(data); paint(); }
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
    if (!/^\/($|s\/|topics\/|ideas\/|library\/)/.test(rest)) return;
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
      navigator.mediaSession.metadata = new MediaMetadata({ title: P.story.title, artist: 'Pliny', album: P.story.topic ? P.story.topic.name : 'Pliny', artwork: [{ src: location.origin + '/s/og/' + (P.story.art % 30) + '.png', sizes: '1200x630', type: 'image/png' }] });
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
})();
