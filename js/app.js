/* Arabic — personal flashcard app. Plain JS, no build step.
   Progress is saved in this browser (localStorage); use Export/Import on the dashboard to back it up. */
(function () {
  'use strict';

  // ─────────────────────────── Constants ───────────────────────────
  var STORE_KEY = 'arabic-app-v1';
  var DAY = 86400000;
  var COLORS = [
    { id: 'green', hex: '#2fa35a', name: 'Green' },
    { id: 'olive', hex: '#7a8f2e', name: 'Olive' },
    { id: 'blue', hex: '#1f6feb', name: 'Blue' },
    { id: 'orange', hex: '#d9480f', name: 'Orange' },
    { id: 'purple', hex: '#8b3fd9', name: 'Purple' },
    { id: 'grey', hex: '#8a8a8a', name: 'Grey' }
  ];
  // Arabic combining marks: harakat, tanwin, shadda, sukun, superscript alef, Quranic marks
  var MARK = /[ؐ-ًؚ-ٰٟۖ-ۭ]/;
  var LEARNED_DAYS = 3; // a card counts as learned once its interval reaches this

  var WORDS = window.WORDS;
  var THEMES = window.THEMES;
  var BY_ID = {};
  WORDS.forEach(function (w) { BY_ID[w.id] = w; });

  // ─────────────────────────── State ───────────────────────────
  // Bump when the saved data gains new parts: an older copy of the app that sees newer data online updates
  // itself instead of saving over it.
  var APP_VERSION = 18;
  var DEFAULT_STATE = {
    version: 1,
    settings: { showH: true, color: 'green', direction: 'mixed', newPerDay: 2, lvNewPerDay: 5, perDayV: 2 },
    cards: {},      // "wordId:ar" | "wordId:en" → { reps, interval, ease, due, lapses, last }
    log: {},        // "YYYY-MM-DD" → { n, ok }
    introduced: {}, // "YYYY-MM-DD" → number of new words started that day
    lv: { cards: {}, introduced: {} }, // Levantine sentences: kept apart, never counted in the word count / city
    lessons: { opened: {}, done: {} }, // conversation lessons: id → time first opened / marked done
    misbaha: { cur: null, count: 0, done: {}, days: {} }, // current sentence + reps; sentences finished; per-day totals
    stories: { done: {} },       // story id → { at, best }
    grammar: { done: {} },       // grammar lesson id → { at, best }
    focus: { opened: {}, cards: {} }, // focus circles: id → first opened; question id → { box, due, last }
    streak: { done: {}, days: {} } // streak lessons: id → { at, best, xp }; day → XP earned that day
  };

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return normalise({});
      return normalise(JSON.parse(raw));
    } catch (e) {
      return clone(DEFAULT_STATE);
    }
  }
  function normalise(s) {
    var base = clone(DEFAULT_STATE);
    if (!s || typeof s !== 'object') return base;
    base.settings = Object.assign(base.settings, s.settings || {});
    base.cards = s.cards && typeof s.cards === 'object' ? s.cards : {};
    base.log = s.log && typeof s.log === 'object' ? s.log : {};
    base.introduced = s.introduced && typeof s.introduced === 'object' ? s.introduced : {};
    base.savedAt = s.savedAt || 0;
    base.cityShown = Array.isArray(s.cityShown) ? s.cityShown : []; // city pieces already shown (new ones rise in)
    var lv = s.lv && typeof s.lv === 'object' ? s.lv : {};
    base.lv = { cards: lv.cards && typeof lv.cards === 'object' ? lv.cards : {}, introduced: lv.introduced && typeof lv.introduced === 'object' ? lv.introduced : {} };
    var ls = s.lessons && typeof s.lessons === 'object' ? s.lessons : {};
    base.lessons = { opened: ls.opened && typeof ls.opened === 'object' ? ls.opened : {}, done: ls.done && typeof ls.done === 'object' ? ls.done : {} };
    var mb = s.misbaha && typeof s.misbaha === 'object' ? s.misbaha : {};
    base.misbaha = { cur: typeof mb.cur === 'string' ? mb.cur : null, count: Math.max(0, Math.min(10, mb.count | 0)),
      done: mb.done && typeof mb.done === 'object' ? mb.done : {}, days: mb.days && typeof mb.days === 'object' ? mb.days : {} };
    var sk = s.streak && typeof s.streak === 'object' ? s.streak : {};
    base.streak = { done: sk.done && typeof sk.done === 'object' ? sk.done : {}, days: sk.days && typeof sk.days === 'object' ? sk.days : {} };
    var so = s.stories && typeof s.stories === 'object' ? s.stories : {};
    base.stories = { done: so.done && typeof so.done === 'object' ? so.done : {} };
    var gr = s.grammar && typeof s.grammar === 'object' ? s.grammar : {};
    base.grammar = { done: gr.done && typeof gr.done === 'object' ? gr.done : {} };
    var fo = s.focus && typeof s.focus === 'object' ? s.focus : {};
    base.focus = { opened: fo.opened && typeof fo.opened === 'object' ? fo.opened : {}, cards: fo.cards && typeof fo.cards === 'object' ? fo.cards : {} };
    // one-time switch to 2 new words a day (asked for in Nov 2026); later changes in Settings are kept
    if (!((s.settings || {}).perDayV >= 2)) { base.settings.newPerDay = 2; base.settings.perDayV = 2; }
    // keep anything this version doesn't know about (data from a newer version), so it is never dropped
    Object.keys(s).forEach(function (k) { if (!(k in base)) base[k] = s[k]; });
    return base;
  }

  // Combine progress from two devices: keep the most recently reviewed version of each card.
  function merge(a, b) {
    var newer = (b.savedAt || 0) > (a.savedAt || 0) ? b : a, older = newer === a ? b : a;
    var out = clone(newer);
    Object.keys(older).forEach(function (k) { if (!(k in out)) out[k] = clone(older[k]); });
    function mergeCards(x, y) {
      var o = Object.assign({}, x);
      Object.keys(y).forEach(function (k) { if (!o[k] || (y[k].last || 0) > (o[k].last || 0)) o[k] = y[k]; });
      return o;
    }
    function mergeCounts(x, y) {
      var o = Object.assign({}, x);
      Object.keys(y).forEach(function (d) { o[d] = Math.max(o[d] || 0, y[d]); });
      return o;
    }
    out.cards = mergeCards(a.cards, b.cards);
    out.lv = { cards: mergeCards(a.lv.cards, b.lv.cards), introduced: mergeCounts(a.lv.introduced, b.lv.introduced) };
    function mergeFirst(x, y) {
      var o = Object.assign({}, x);
      Object.keys(y).forEach(function (k) { o[k] = o[k] ? Math.min(o[k], y[k]) : y[k]; });
      return o;
    }
    out.lessons = { opened: mergeFirst(a.lessons.opened, b.lessons.opened), done: mergeFirst(a.lessons.done, b.lessons.done) };
    out.misbaha.done = mergeCounts(a.misbaha.done, b.misbaha.done);
    out.stories = { done: Object.assign({}, b.stories.done, a.stories.done) };
    Object.keys(b.stories.done).forEach(function (k) { var x = a.stories.done[k], y = b.stories.done[k]; if (x) out.stories.done[k] = { at: Math.min(x.at, y.at), best: Math.max(x.best || 0, y.best || 0) }; });
    out.grammar = { done: Object.assign({}, b.grammar.done, a.grammar.done) };
    Object.keys(b.grammar.done).forEach(function (k) { var x = a.grammar.done[k], y = b.grammar.done[k]; if (x) out.grammar.done[k] = { at: Math.min(x.at, y.at), best: Math.max(x.best || 0, y.best || 0) }; });
    out.focus = { opened: mergeFirst(a.focus.opened, b.focus.opened), cards: mergeCards(a.focus.cards, b.focus.cards) };
    out.streak = { days: mergeCounts(a.streak.days, b.streak.days), done: Object.assign({}, a.streak.done) };
    Object.keys(b.streak.done).forEach(function (k) {
      var x = out.streak.done[k], y = b.streak.done[k];
      out.streak.done[k] = !x ? y : { at: Math.min(x.at, y.at), best: Math.max(x.best || 0, y.best || 0), xp: Math.max(x.xp || 0, y.xp || 0) };
    });
    out.misbaha.days = {};
    [a.misbaha.days, b.misbaha.days].forEach(function (d) {
      Object.keys(d).forEach(function (k) {
        var o = out.misbaha.days[k] || { s: 0, r: 0 };
        out.misbaha.days[k] = { s: Math.max(o.s, d[k].s || 0), r: Math.max(o.r, d[k].r || 0) };
      });
    });
    out.log = Object.assign({}, a.log);
    Object.keys(b.log).forEach(function (d) {
      if (!out.log[d] || b.log[d].n > out.log[d].n) out.log[d] = b.log[d];
    });
    out.introduced = Object.assign({}, a.introduced);
    Object.keys(b.introduced).forEach(function (d) {
      out.introduced[d] = Math.max(out.introduced[d] || 0, b.introduced[d]);
    });
    out.savedAt = Math.max(a.savedAt || 0, b.savedAt || 0);
    out.appVersion = Math.max(a.appVersion || 0, b.appVersion || 0);
    return out;
  }
  function saveLocal() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save progress in this browser.'); }
  }
  function save() {
    state.savedAt = Date.now();
    saveLocal();
    schedulePush();
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var state = load();

  // ─────────────────────────── Online sync (Supabase) ───────────────────────────
  // The publishable key is meant to be public; the database only lets a signed-in user read/write their own row.
  var SB_URL = 'https://wvefczonbcyujdmxlumc.supabase.co';
  var SB_KEY = 'sb_publishable_i4L4eB8giIR0Uiv0iV-G4g_m757wEg0';
  var sb = null;
  try { if (window.supabase && window.supabase.createClient) sb = window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { sb = null; }
  var cloud = { user: null, status: 'idle', last: null, msg: '', email: '', timer: null, busy: false };

  function schedulePush() {
    if (!sb || !cloud.user) return;
    clearTimeout(cloud.timer);
    cloud.timer = setTimeout(sync, 1500);
  }
  // One sync = read the online copy, combine it with this device's progress, save the result on both sides.
  // Reading first means a device that has been open for a while can never overwrite what another device did.
  async function sync() {
    if (!sb || !cloud.user) return;
    if (cloud.busy) { cloud.again = true; return; }
    cloud.busy = true; cloud.again = false;
    clearTimeout(cloud.timer);
    cloud.status = 'saving'; renderSyncPanel();
    try {
      var res = await sb.from('progress').select('data').eq('user_id', cloud.user.id).maybeSingle();
      if (res.error) throw res.error;
      var remote = res.data && res.data.data;
      if (remote && (remote.appVersion || 0) > APP_VERSION) { updateApp(); return; } // never save over newer data
      if (remote) {
        var before = JSON.stringify(state);
        state = merge(state, normalise(remote));
        if (JSON.stringify(state) !== before) { saveLocal(); renderControls(); quietRerender(); }
      }
      state.appVersion = APP_VERSION;
      var up = await sb.from('progress').upsert({ user_id: cloud.user.id, data: state, updated_at: new Date().toISOString() });
      if (up.error) throw up.error;
      cloud.status = 'synced'; cloud.last = Date.now(); cloud.msg = '';
    } catch (e) {
      cloud.status = 'error'; cloud.msg = (e && e.message) || 'no connection';
    } finally {
      cloud.busy = false;
      renderSyncPanel();
      if (cloud.again) setTimeout(sync, 300);
    }
  }
  var push = sync, pull = sync;
  async function overwriteCloud() {
    if (!sb || !cloud.user) return;
    state.appVersion = APP_VERSION;
    var up = await sb.from('progress').upsert({ user_id: cloud.user.id, data: state, updated_at: new Date().toISOString() });
    cloud.status = up.error ? 'error' : 'synced'; cloud.msg = up.error ? up.error.message : ''; if (!up.error) cloud.last = Date.now();
    renderSyncPanel();
  }
  // redraw with merged progress, but never in the middle of a card, exercise, story or misbaha round
  function quietRerender() {
    if (['study', 'streak', 'story', 'grammar', 'focus', 'misbaha'].indexOf(route) > -1) return;
    rerender();
  }
  var updating = false;
  function updateApp() {
    if (updating) return; updating = true;
    cloud.busy = false; cloud.status = 'saving'; renderSyncPanel();
    toast('A newer version of the app is online. Updating…');
    var go = function () { location.reload(); };
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).then(function () { setTimeout(go, 800); }, go);
    else setTimeout(go, 800);
  }

  if (sb) {
    sb.auth.onAuthStateChange(function (event, session) {
      var u = session ? session.user : null;
      var changed = (u && u.id) !== (cloud.user && cloud.user.id);
      cloud.user = u;
      if (!u) cloud.status = 'idle';
      if (u && changed) setTimeout(pull, 0); // run outside the auth callback
      renderSyncPanel();
    });
    // pick up what another device did: when coming back to the app, when the connection returns, and every minute while open
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && cloud.user) sync(); });
    window.addEventListener('focus', function () { if (cloud.user && Date.now() - (cloud.last || 0) > 15000) sync(); });
    window.addEventListener('online', function () { if (cloud.user) sync(); });
    setInterval(function () { if (cloud.user && document.visibilityState === 'visible') sync(); }, 60000);
  }

  // ─────────────────────────── Helpers ───────────────────────────
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function strip(s) { return String(s).replace(new RegExp(MARK.source, 'g'), ''); }

  // Arabic text → HTML with coloured diacritics.
  // Browsers (Chrome especially) paint a mark in the same colour as its letter, even when the mark
  // is wrapped in its own coloured span. So we draw two layers instead: the full vowelled text in the
  // diacritic colour, and on top of it the same text without marks in black. Marks take no width,
  // so the letters line up exactly and only the marks show through in colour.
  function ar(text) {
    var bare = strip(text);
    if (!state.settings.showH || bare === text) return esc(bare);
    return '<span class="arx">' + esc(text) + '<span class="arx-top" aria-hidden="true">' + esc(bare) + '</span></span>';
  }

  // Mixed English/Arabic text (breakdown notes): colour the diacritics of each Arabic run only.
  function arMixed(text) {
    return String(text).split(/([\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+)*)/).map(function (part, i) {
      return i % 2 ? '<span class="ar-inline" dir="rtl">' + ar(part) + '</span>' : esc(part);
    }).join('');
  }


  // ── Look-alike options ──
  // Some choices differ only by a vowel (حَالُكَ / حَالُكِ). Text-to-speech drops a final vowel, so they also sound the
  // same. For those, show every vowel and a tag with just the part that differs, in large print + transliteration.
  var TR_C = { 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'ḥ', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
    'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ع': 'ʿ', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h',
    'و': 'w', 'ي': 'y', 'ة': 't', 'ء': 'ʾ', 'أ': 'ʾ', 'إ': 'ʾ', 'ؤ': 'ʾ', 'ئ': 'ʾ', 'ا': 'ā', 'ى': 'ā', 'آ': 'ʾā' };
  var TR_V = { 'َ': 'a', 'ِ': 'i', 'ُ': 'u', 'ً': 'an', 'ٍ': 'in', 'ٌ': 'un', 'ْ': '' };
  function clusters(t) { // [{c: letter, m: its marks}]
    var out = [];
    String(t).split('').forEach(function (ch) {
      if (MARK.test(ch) && out.length) out[out.length - 1].m += ch; else out.push({ c: ch, m: '' });
      MARK.lastIndex = 0;
    });
    return out;
  }
  function twinTags(options) {
    var tags = {};
    options.forEach(function (o, i) {
      if (!isArabic(o)) return;
      var twins = options.filter(function (x, j) { return j !== i && strip(x) === strip(o) && x !== o; });
      if (!twins.length) return;
      var a = clusters(o), lo = 1e9, hi = -1;
      twins.forEach(function (t) { var b = clusters(t); a.forEach(function (x, k) { if (b[k] && b[k].m !== x.m) { lo = Math.min(lo, k); hi = Math.max(hi, k); } }); });
      if (hi < 0) return;
      // give every twin the same span, so the tags line up
      tags[i] = { lo: lo, hi: hi };
    });
    // widen to the union of all spans
    var keys = Object.keys(tags); if (!keys.length) return null;
    var LO = Math.min.apply(null, keys.map(function (k) { return tags[k].lo; })), HI = Math.max.apply(null, keys.map(function (k) { return tags[k].hi; }));
    var out = {};
    keys.forEach(function (i) {
      var a = clusters(options[i]), part = a.slice(LO, HI + 1), prev = a[LO - 1];
      var joins = prev && prev.c !== ' ' && 'اأإآدذرزوؤةء؟ '.indexOf(prev.c) === -1;
      var tr = part.map(function (x) {
        var c = TR_C[x.c] != null ? TR_C[x.c] : x.c === ' ' ? ' ' : '';
        if (x.m.indexOf('ّ') > -1) c += c;
        var v = ''; x.m.split('').forEach(function (m) { if (TR_V[m] != null) v += TR_V[m]; });
        return c + v;
      }).join('');
      out[i] = '<span class="vtag"><span class="ar" lang="ar">' + ar((joins ? 'ـ' : '') + part.map(function (x) { return x.c + x.m; }).join('')) + '</span><span class="vtag-tr">-' + esc(tr) + '</span></span>';
    });
    return out;
  }

  // ── Fading diacritics ──
  // Once a word reaches the level chosen in Settings (default: “learned”, 3+ days), it is shown without
  // vowel marks: on its tile, on flashcards, and wherever it appears in a sentence. Tap a faded word or
  // sentence to see the vowels again.
  function fadeLevel() { var f = state.settings.fade; return f == null ? 3 : f; }
  function isFaded(w) { var f = fadeLevel(); return !!f && !!w && cardLevel(w) >= f; }
  var fadeCache = { key: null, set: null };
  function fadedForms() {
    var key = state.savedAt + ':' + fadeLevel() + ':' + state.settings.direction;
    if (fadeCache.key === key) return fadeCache.set;
    var set = {};
    if (fadeLevel()) availWords().forEach(function (w) {
      if (!isFaded(w)) return;
      set[strip(w.ar)] = 1;
      (w.forms || []).forEach(function (f) { if (/[ء-ي]/.test(f[1]) && !/\s/.test(f[1])) set[strip(f[1])] = 1; });
    });
    fadeCache = { key: key, set: set };
    return set;
  }
  // Is this sentence word (as written, with prefixes and a pronoun ending) one of the faded words?
  function tokenFaded(bare, set) {
    var stems = [bare];
    var a = bare.replace(/^[وف]/, '');
    [a, a.replace(/^[بلك]/, '')].forEach(function (x) {
      stems.push(x, x.replace(/^ال/, ''), x.replace(/^لل/, ''));
    });
    var more = [];
    stems.forEach(function (x) {
      var m = /^(.{2,}?)(ها|هم|هن|كم|كن|نا|ني|ه|ك|ي)$/.exec(x);
      if (m) more.push(m[1], m[1].replace(/ت$/, 'ة'));
    });
    return stems.concat(more).some(function (x) { return x.length > 1 && set[x]; });
  }
  // Remove the marks from every faded word in a sentence. Returns null when nothing changes.
  function fadeText(text) {
    if (!fadeLevel()) return null;
    var set = fadedForms(), changed = false;
    var out = text.replace(/[ء-يـً-ْٰ]+/g, function (tok) {
      var bare = strip(tok);
      if (bare !== tok && tokenFaded(bare, set)) { changed = true; return bare; }
      return tok;
    });
    return changed ? out : null;
  }
  // “Show vowels” button: shows the vowels of every faded word or sentence in its card (or the page).
  function vowelBtn(extra) {
    return '<button class="btn vbtn' + (extra ? ' ' + extra : '') + '" data-vowels aria-pressed="false">' +
      '<span class="ar" lang="ar" aria-hidden="true" style="font-size:20px;line-height:1">' + ar('حَـ') + '</span> <span class="vlabel">Show vowels</span></button>';
  }
  function setPeek(el, on) {
    var src = el.getAttribute('data-src'), sent = el.getAttribute('data-s');
    el.classList.toggle('peek', on);
    el.innerHTML = on ? (sent ? arS(src, true) : ar(src)) : (sent ? arS(fadeText(src) || src, true) : esc(strip(src)));
  }
  // A single word: bare if faded (tap to see the vowels), otherwise with coloured diacritics.
  function arW(w) {
    if (!state.settings.showH || !isFaded(w)) return ar(w.ar);
    return '<span class="fz" data-src="' + esc(w.ar) + '" title="Tap to see the vowels">' + esc(strip(w.ar)) + '</span>';
  }

  // ── Silent endings ──
  // Before a pause (end of a sentence, a comma) Arabic drops the final short vowel or -un/-in/-an:
  // الْبَيْتِ. → al-bayt, مُعَلِّمَةٌ. → muʿallima, شُكْرًا → shukrā. These are greyed out (Arabic mark and
  // transliteration), and the browser voice is given the paused form so it says what you should say.
  var SIL_SKIP = { 'هو': 1, 'هي': 1, 'أنت': 1, 'نحن': 1 }; // short words that keep their vowel
  var PAUSE_RE = /([ء-يـً-ْٰ]+)(?=\s*(?:[.!?؟،,:…؛»"”)]|$))/g;
  // One entry per word before a pause: { letterAt, markAt, len, kind } for its silent ending,
  // or { kind: null } when it has none, so the list lines up word for word with the transliteration.
  function pauseWords(text) {
    var out = [], m;
    PAUSE_RE.lastIndex = 0;
    while ((m = PAUSE_RE.exec(text))) {
      var w = m[1], at = m.index;
      if (SIL_SKIP[strip(w).replace(/^[وف]/, '')]) { out.push({ kind: null }); continue; }
      // the ending: a short vowel or tanwin on the last letter; an alif may follow only tanwin -an (شُكْرًا)
      var t = /([ء-يـٰ])([ّْ]?)(?:(ً)(ّ?)[اى]?|([ٌ-ِ])(ّ?))$/.exec(w);
      if (!t) { out.push({ kind: null }); continue; }
      var letter = t[1], vowel = t[3] || t[5], shadda = t[3] ? t[4] : t[6];
      var ta = letter === 'ة';
      var kind = vowel === 'ً' ? (ta ? 'ta-n' : 'an') : /[ٌٍ]/.test(vowel) ? (ta ? 'ta-n' : 'n') : (ta ? 'ta' : 'v');
      var letterAt = at + t.index;                    // the letter carrying the ending
      var markAt = letterAt + 1 + t[2].length;        // the vowel mark itself
      out.push({ letterAt: letterAt, markAt: markAt, len: 1 + shadda.length, kind: kind });
    }
    return out;
  }
  function silentSpots(text) { return pauseWords(text).filter(function (x) { return x.kind; }); }
  // Sentence with coloured diacritics and the silent endings in grey.
  function arS(text, full) {
    if (!full && state.settings.showH) {
      var faded = fadeText(text);
      if (faded) return '<span class="fz" data-src="' + esc(text) + '" data-s="1" title="Tap to see all the vowels">' + arS(faded, true) + '</span>';
    }
    if (!state.settings.showH || state.settings.silent === false) return ar(text);
    var spots = silentSpots(text);
    if (!spots.length) return ar(text);
    // colour layer: wrap letter + its marks in a grey span (browsers colour a mark like its letter)
    var html = '', pos = 0;
    spots.forEach(function (sp) {
      var end = sp.markAt + sp.len;
      html += esc(text.slice(pos, sp.letterAt)) + '<span class="sil">' + esc(text.slice(sp.letterAt, end)) + '</span>';
      pos = end;
    });
    html += esc(text.slice(pos));
    return '<span class="arx">' + html + '<span class="arx-top" aria-hidden="true">' + esc(strip(text)) + '</span></span>';
  }
  // Transliteration with the same endings in grey, matched word for word with the Arabic.
  function trS(tr, arText) {
    if (state.settings.silent === false) return esc(tr);
    var kinds = pauseWords(arText).map(function (x) { return x.kind; });
    var words = [], re = /([^\s.!?,:;…"”»)]+)(?=\s*(?:[.!?,:;…"”»)]|$))/g, m;
    while ((m = re.exec(tr))) words.push({ at: m.index, w: m[1] });
    if (words.length !== kinds.length) return esc(tr); // can't line them up safely: leave as is
    var cuts = [];
    for (var i = 0; i < kinds.length; i++) {
      var k = kinds[i], x = words[i], mm;
      if (!k) continue;
      var pat = k === 'ta-n' ? /t[aiu]n$/ : k === 'ta' ? /t[aiu]$/ : k === 'an' ? /(?<=a)n$/ : k === 'n' ? /[iu]n$/ : /[aiu]$/;
      mm = pat.exec(x.w);
      if (mm) cuts.push({ start: x.at + mm.index, end: x.at + x.w.length });
    }
    cuts.sort(function (a, b) { return a.start - b.start; });
    var out = '', pos = 0;
    cuts.forEach(function (c) { out += esc(tr.slice(pos, c.start)) + '<span class="sil">' + esc(tr.slice(c.start, c.end)) + '</span>'; pos = c.end; });
    return out + esc(tr.slice(pos));
  }
  // What the voice should read: the same sentence in its paused form.
  function pausal(text) {
    var spots = silentSpots(text);
    for (var i = spots.length - 1; i >= 0; i--) {
      var sp = spots[i];
      // drop the vowel/tanwin (keep a shadda that follows it)
      var tail = text.slice(sp.markAt + 1, sp.markAt + sp.len);
      text = text.slice(0, sp.markAt) + tail + text.slice(sp.markAt + sp.len);
    }
    return text;
  }

  function dayKey(t) {
    var d = new Date(t == null ? Date.now() : t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function startOfDay(t) { var d = new Date(t == null ? Date.now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  // ─────────────────────────── Audio (browser voice) ───────────────────────────
  var arVoice = null, lvVoice = null, lvVoiceIsLocal = false, allArVoices = [];
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    var voices = speechSynthesis.getVoices().filter(function (v) { return /^ar(-|_|$)/i.test(v.lang); });
    allArVoices = voices;
    arVoice = voices[0] || null;
    // Levantine: prefer a Lebanese, Syrian, Jordanian or Palestinian voice (Microsoft Edge has them)
    var lv = voices.find(function (v) { return /^ar[-_](LB|SY|JO|PS)/i.test(v.lang); });
    lvVoiceIsLocal = !!lv;
    lvVoice = lv || arVoice;
  }
  if ('speechSynthesis' in window) {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }
  // Build one utterance. If the browser lists an Arabic voice we use it; if not (Android Chrome often lists
  // none even when the phone has one), we just ask for Arabic and let the phone's speech engine pick its voice.
  function makeUtterance(text, voice) {
    var u = new SpeechSynthesisUtterance(pausal(text));
    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'ar-SA'; }
    u.rate = 0.85;
    u.onerror = function (e) {
      if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
      toast('Your phone couldn’t read Arabic. Check Settings → Text-to-speech: preferred engine = Google, with the Arabic voice downloaded.');
    };
    return u;
  }
  function speak(text, kind) {
    if (!('speechSynthesis' in window)) { toast('This browser has no speech support.'); return; }
    if (!arVoice) pickVoice();
    var voice = kind === 'lv' ? lvVoice : arVoice;
    speechSynthesis.cancel();
    speechSynthesis.speak(makeUtterance(text, voice));
  }

  // ─────────────────────────── Spaced repetition ───────────────────────────
  // Ratings: 1 Again · 2 Hard · 3 Good · 4 Easy. Intervals in days; 0 = still learning (seen again this session).
  function nextCard(card, rating) {
    var c = card ? Object.assign({}, card) : { reps: 0, interval: 0, ease: 2.5, lapses: 0 };
    var now = Date.now();
    var learning = !c.interval;
    if (rating === 1) {
      if (!learning) c.lapses = (c.lapses || 0) + 1;
      if (c.reps > 0) c.ease = Math.max(1.3, c.ease - 0.2);
      c.interval = 0;
    } else if (rating === 2) {
      c.ease = Math.max(1.3, c.ease - 0.15);
      c.interval = learning ? (c.reps > 0 ? 1 : 0) : Math.max(1, Math.round(c.interval * 1.2));
    } else if (rating === 3) {
      c.interval = learning ? 1 : Math.max(c.interval + 1, Math.round(c.interval * c.ease));
    } else {
      c.ease = c.ease + 0.15;
      c.interval = learning ? 4 : Math.max(c.interval + 2, Math.round(c.interval * c.ease * 1.3));
    }
    c.reps += 1;
    c.last = now;
    c.due = c.interval === 0 ? now : startOfDay(now) + c.interval * DAY;
    return c;
  }
  function intervalLabel(card, rating) {
    var d = nextCard(card, rating).interval;
    if (d === 0) return rating === 1 ? '< 1 min' : '< 10 min';
    if (d === 1) return '1 day';
    if (d < 30) return d + ' days';
    var m = Math.round(d / 30);
    return m === 1 ? '1 month' : m + ' months';
  }

  // New words come in theme order, interleaved, so each day mixes nouns, verbs and adjectives.
  var NEW_ORDER = (function () {
    var lists = THEMES.map(function (t) { return WORDS.filter(function (w) { return w.theme === t.id; }); });
    var out = [], i = 0, more = true;
    while (more) {
      more = false;
      lists.forEach(function (l) { if (l[i]) { out.push(l[i]); more = true; } });
      i++;
    }
    return out;
  })();

  // Words from a conversation lesson join the deck (themes, Words page, flashcards) when the lesson is opened.
  // Numbers (w.always) are part of the vocabulary from the start, even the ones a lesson also teaches.
  // Words a finished streak lesson teaches (its own new words + existing ones matching its vocabulary list).
  var streakCoverMap = null;
  var coverNorm = function (t) { return strip(String(t)).replace(/[أإآٱ]/g, 'ا').replace(/[؟?،.!:…«»"]/g, '').trim(); };
  var byFormMap = null;
  function formIndex() { // every written form of every word → the words
    if (byFormMap) return byFormMap;
    byFormMap = {};
    WORDS.forEach(function (w) {
      [w.ar].concat(w.ar.split(' / '), (w.forms || []).map(function (f) { return f[1]; })).forEach(function (f) {
        if (/[\u0600-\u06FF]/.test(f)) { var k = coverNorm(f); (byFormMap[k] = byFormMap[k] || []).indexOf(w) === -1 && byFormMap[k].push(w); }
      });
    });
    return byFormMap;
  }
  // Words a dialogue lesson uses: its own new words + any database word in its lines (as written, or without al-/wa-).
  var dlgCoverMap = null;
  function dialogueCover() {
    if (dlgCoverMap) return dlgCoverMap;
    var idx = formIndex(); dlgCoverMap = {};
    (window.LESSONS || []).forEach(function (l) {
      var list = (l.words || []).map(function (x) { return BY_ID[x.id]; }).filter(Boolean);
      var add = function (t) {
        var k = coverNorm(t); if (!k) return;
        [k, k.replace(/^و/, ''), k.replace(/^ال/, ''), k.replace(/^وال/, '')].forEach(function (c) { (idx[c] || []).forEach(function (w) { if (list.indexOf(w) === -1) list.push(w); }); });
      };
      (l.lines || []).forEach(function (ln) {
        (ln.p || []).forEach(function (r) { add(r[0]); });
        String(ln.ar).split(/[\s،]+/).forEach(add);
      });
      dlgCoverMap[l.id] = list;
    });
    return dlgCoverMap;
  }
  // Words you've met in lessons you opened or finished (shown as “Seen” even before their flashcard starts).
  var metCache = { key: '', set: {} };
  function metWords() {
    var key = Object.keys(state.lessons.opened).join() + '|' + Object.keys(state.streak.done).join() + '|' + Object.keys(state.stories.done).join() + '|' + Object.keys(state.focus.opened).join();
    if (metCache.key === key) return metCache.set;
    var set = {}, dc = dialogueCover(), sc = streakCover();
    Object.keys(state.lessons.opened).forEach(function (id) { (dc[id] || []).forEach(function (w) { set[w.id] = 1; }); });
    Object.keys(state.streak.done).concat(Object.keys(state.stories.done), Object.keys(state.focus.opened)).forEach(function (id) { (sc[id] || []).forEach(function (w) { set[w.id] = 1; }); });
    metCache = { key: key, set: set };
    return set;
  }
  function streakCover() {
    if (streakCoverMap) return streakCoverMap;
    var norm = coverNorm, byForm = formIndex();
    streakCoverMap = {};
    (window.STREAK || []).concat(window.STORIES || [], window.FOCUS || []).forEach(function (l) {
      var list = WORDS.filter(function (w) { return w.streak === l.id || w.story === l.id || w.focus === l.id; });
      (l.target_vocabulary || l.vocabulary || []).forEach(function (v) {
        (typeof v === 'string' ? v : v.arabic).split(' / ').forEach(function (part) { (byForm[norm(part)] || []).forEach(function (w) { if (list.indexOf(w) === -1) list.push(w); }); });
      });
      streakCoverMap[l.id] = list;
    });
    return streakCoverMap;
  }
  function streakUnlocked(w) {
    var c = streakCover();
    return Object.keys(state.streak.done).concat(Object.keys(state.stories.done), Object.keys(state.focus.opened)).some(function (id) { return (c[id] || []).indexOf(w) > -1; });
  }
  function isAvailable(w) {
    if (w.always) return true;
    if (w.lesson && state.lessons.opened[w.lesson]) return true;
    if (!w.lesson && !w.streak && !w.story && !w.focus) return true;
    return streakUnlocked(w);
  }
  function availWords() { return WORDS.filter(isAvailable); }
  // The same word filed in two categories (صِفْر: Numbers + Cognates) shares one flashcard: `same` points to it.
  function cw(w) { return (w && w.same && BY_ID[w.same]) || w; }
  // New-word order: words from opened lessons first (lesson by lesson), then the rest of the deck.
  function newOrder() {
    var first = [];
    (window.LESSONS || []).forEach(function (l) {
      if (state.lessons.opened[l.id]) l.words.forEach(function (x) { if (BY_ID[x.id]) first.push(BY_ID[x.id]); });
    });
    (window.LESSONS || []).forEach(function (l) {          // then the other words those dialogues use (numbers, etc.)
      if (state.lessons.opened[l.id]) dialogueCover()[l.id].forEach(function (w) { if (first.indexOf(w) === -1 && isAvailable(w)) first.push(w); });
    });
    (window.STREAK || []).forEach(function (l) {          // then the words of finished streak lessons
      if (state.streak.done[l.id]) streakCover()[l.id].forEach(function (w) { if (first.indexOf(w) === -1) first.push(w); });
    });
    (window.STORIES || []).forEach(function (l) {
      if (state.stories.done[l.id]) streakCover()[l.id].forEach(function (w) { if (first.indexOf(w) === -1) first.push(w); });
    });
    (window.FOCUS || []).forEach(function (l) {
      if (state.focus.opened[l.id]) streakCover()[l.id].forEach(function (w) { if (first.indexOf(w) === -1) first.push(w); });
    });
    var seen = {};
    first.forEach(function (w) { seen[w.id] = 1; });
    return first.filter(function (w) { return !w.same; }).concat(NEW_ORDER.filter(function (w) { return !w.same && ((!w.lesson && !w.streak && !w.story && !w.focus) || w.always) && !seen[w.id]; }));
  }

  function wordStatus(w) {
    var a = state.cards[cw(w).id + ':ar'], e = state.cards[cw(w).id + ':en'];
    if (!a && !e) return 'new';
    var dir = state.settings.direction;
    var need = dir === 'ar' ? [a] : dir === 'en' ? [e] : [a, e];
    var learned = need.every(function (c) { return c && c.interval >= LEARNED_DAYS; });
    return learned ? 'learned' : 'learning';
  }
  function isStarted(w) { return !!(state.cards[cw(w).id + ':ar'] || state.cards[cw(w).id + ':en']); }

  function introducedToday() { return state.introduced[dayKey()] || 0; }

  // Build a study queue: due reviews + up to N new words.
  function buildQueue(opts) {
    opts = opts || {};
    var dir = state.settings.direction;
    var now = Date.now();
    var pool = opts.theme ? availWords().filter(function (w) { return w.theme === opts.theme; }) : availWords();
    var due = [];
    pool.forEach(function (w) {
      ['ar', 'en'].forEach(function (d) {
        if (dir !== 'mixed' && dir !== d) return;
        var key = w.id + ':' + d, c = state.cards[key];
        if (c && c.due <= now) due.push(key);
        // English→Arabic opens up once the Arabic→English side has been seen once
        if (!c && d === 'en' && dir === 'mixed' && state.cards[w.id + ':ar']) due.push(key);
      });
    });
    var newLimit = opts.extraNew != null ? opts.extraNew : Math.max(0, state.settings.newPerDay - introducedToday());
    var order = opts.theme ? pool : newOrder();
    var fresh = order.filter(function (w) { return !isStarted(w); }).slice(0, newLimit);
    var newKeys = fresh.map(function (w) { return w.id + ':' + (dir === 'en' ? 'en' : 'ar'); });
    // reviews first (shuffled), new words spread through the second half
    var q = shuffle(due);
    newKeys.forEach(function (k, i) {
      var pos = Math.min(q.length, Math.floor(q.length / 2) + i * 2);
      q.splice(pos, 0, k);
    });
    return q;
  }

  function countDueToday() {
    var dir = state.settings.direction;
    var end = startOfDay() + DAY;
    var n = 0;
    Object.keys(state.cards).forEach(function (k) {
      var d = k.split(':')[1];
      if (dir !== 'mixed' && dir !== d) return;
      if (state.cards[k].due < end) n++;
    });
    if (dir === 'mixed') {
      WORDS.forEach(function (w) { if (state.cards[w.id + ':ar'] && !state.cards[w.id + ':en']) n++; });
    }
    return n;
  }

  function logReview(ok) {
    var k = dayKey();
    var e = state.log[k] || { n: 0, ok: 0 };
    e.n++; if (ok) e.ok++;
    state.log[k] = e;
  }
  function streak() {
    var t = Date.now(), n = 0;
    if (!state.log[dayKey(t)]) t -= DAY; // today not done yet: count from yesterday
    while (state.log[dayKey(t)] && state.log[dayKey(t)].n > 0) { n++; t -= DAY; }
    return n;
  }
  function accuracy7() {
    var n = 0, ok = 0;
    for (var i = 0; i < 7; i++) {
      var e = state.log[dayKey(Date.now() - i * DAY)];
      if (e) { n += e.n; ok += e.ok; }
    }
    return n ? Math.round((ok / n) * 100) : null;
  }

  // ─────────────────────────── Header controls ───────────────────────────
  function renderControls() {
    document.documentElement.style.setProperty('--h', (COLORS.find(function (c) { return c.id === state.settings.color; }) || COLORS[0]).hex);
    $all('[data-ar]').forEach(function (el) { el.innerHTML = ar(el.getAttribute('data-ar')); });
  }

  // ─────────────────────────── Shared: word details ───────────────────────────
  function detailsHTML(w, vowels) {
    var pills = ['<span class="pill">' + esc(w.pos) + '</span>'];
    w.forms.forEach(function (f) {
      pills.push('<span class="pill">' + esc(f[0]) + ' <span class="ar">' + ar(f[1]) + '</span> ' + esc(f[2]) + '</span>');
    });
    if (w.root && w.root !== '—') pills.push('<span class="pill">root <span class="ar">' + esc(w.root) + '</span></span>');

    var rows = w.p.map(function (r) {
      return '<div class="bd-row"><span class="ar" lang="ar">' + ar(r[0]) + '</span>' +
        '<span class="tr">' + esc(r[1]) + '</span>' +
        '<span><strong>' + esc(r[2]) + '</strong><span class="note">' + arMixed(r[3]) + '</span></span></div>';
    }).join('');

    return '' +
      '<div class="head">' +
        '<div class="ar word-ar" lang="ar">' + (vowels ? ar(w.ar) : arW(w)) + '</div>' +
        (!vowels && isFaded(w) && state.settings.showH ? '<div class="muted small">Shown without vowels, as you’d read it in the wild.</div>' : '') +
        '<div class="translit">' + esc(w.tr) + '</div>' +
        '<div class="meaning">' + esc(w.en) + '</div>' +
        '<div class="pills">' + pills.join('') + '</div>' +
        (w.cog ? '<div class="cog"><span class="label">Sounds familiar</span><div class="pills">' +
          w.cog.map(function (c) { return '<span class="pill cog-pill"><b>' + esc(c[0]) + '</b> ' + esc(c[1]) + '</span>'; }).join('') + '</div>' +
          (w.cogNote ? '<p class="muted small" style="margin:0">' + esc(w.cogNote) + '</p>' : '') + '</div>' : '') +
        (w.note ? '<p class="muted small" style="margin:0">' + arMixed(w.note) + '</p>' : '') +
        (w.lesson && LESSON_BY_ID[w.lesson] ? '<a class="small" href="#/lesson?id=' + w.lesson + '">From Lesson ' + LESSON_BY_ID[w.lesson].n + ': ' + esc(LESSON_BY_ID[w.lesson].title) + '</a>' : '') +
        '<div class="head-btns"><button class="btn icon-btn" data-speak="' + esc(w.ar) + '" aria-label="Play pronunciation">' + speakerIcon() + ' Listen</button>' +
          (state.settings.showH && ((!vowels && isFaded(w)) || fadeText(w.s.ar)) ? vowelBtn() : '') + '</div>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="stack" style="gap:10px">' +
        '<div class="label">Sample sentence</div>' +
        '<div class="ar sentence-ar" lang="ar">' + arS(w.s.ar) + '</div>' +
        '<div><button class="btn icon-btn" data-speak="' + esc(w.s.ar) + '" aria-label="Play sentence">' + speakerIcon() + ' Listen to the sentence</button></div>' +
        '<div class="sentence-tr">' + trS(w.s.tr, w.s.ar) + '</div>' +
        '<div class="sentence-en">' + esc(w.s.en) + '</div>' +
      '</div>' +
      '<div class="stack" style="gap:10px">' +
        '<div class="label">Breakdown</div>' +
        '<div class="breakdown">' + rows + '</div>' +
      '</div>';
  }
  function speakerIcon() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-speak]');
    if (b) speak(b.getAttribute('data-speak'), b.getAttribute('data-voice'));
  });

  // ─────────────────────────── Dashboard ───────────────────────────
  function viewDashboard() {
    var AV = availWords();
    var learned = AV.filter(function (w) { return wordStatus(w) === 'learned'; }).length;
    var started = AV.filter(isStarted).length;
    var hour = new Date().getHours();
    // Arabic greeting: صباح الخير in the morning, مساء الخير from noon on
    var greetAr = (hour < 12 ? 'صَبَاحُ الْخَيْرِ' : 'مَسَاءُ الْخَيْرِ') + ' يَا أنطوان';
    var greetTr = (hour < 12 ? 'ṣabāḥu l-khayri' : 'masāʾu l-khayri') + ' yā Anṭwān';
    var greetEn = hour < 12 ? 'Good morning, Antoine' : hour < 18 ? 'Good afternoon, Antoine' : 'Good evening, Antoine';

    // all-time numbers
    var totalReviews = Object.keys(state.log).reduce(function (n, d) { return n + (state.log[d].n || 0); }, 0);
    var mastered = AV.filter(function (w) { return wordLevel(w) === 5; }).length;

    // vocabulary by mastery level (white → dark olive)
    var counts = [0, 0, 0, 0, 0, 0];
    AV.forEach(function (w) { counts[wordLevel(w)]++; });
    var mastery = '<section class="panel"><h2>Your vocabulary</h2>' +
      '<div class="mbar" role="img" aria-label="' + counts.map(function (n, i) { return n + ' ' + LEVEL_NAMES[i].toLowerCase(); }).join(', ') + '">' +
        counts.map(function (n, i) { return n ? '<i class="m' + i + '" style="flex:' + n + '"></i>' : ''; }).join('') + '</div>' +
      '<div class="mlegend">' + counts.map(function (n, i) {
        return '<span><i class="wt-swatch m' + i + '"></i><b>' + n + '</b> ' + LEVEL_NAMES[i].toLowerCase() + '</span>';
      }).join('') + '</div></section>';

    // activity: reviews per day over the last 12 weeks, Monday-first columns
    var WEEKS = 12, today = startOfDay(), dow = (new Date(today).getDay() + 6) % 7;
    var first = today - (dow + (WEEKS - 1) * 7) * DAY;
    var cells = '', active = 0, weekReviews = 0, weekNew = 0;
    for (var i = 0; i < WEEKS * 7; i++) {
      var t = first + i * DAY, k = dayKey(t), n = state.log[k] ? state.log[k].n : 0;
      if (t > today) { cells += '<i class="hm-future"></i>'; continue; }
      if (n) active++;
      if (today - t < 7 * DAY) { weekReviews += n; weekNew += state.introduced[k] || 0; }
      var lvl = !n ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4;
      cells += '<i class="hm' + lvl + (t === today ? ' hm-today' : '') + '" title="' + esc(k) + ': ' + n + ' review' + (n === 1 ? '' : 's') + '"></i>';
    }
    var activity = '<section class="panel grow"><h2>Activity</h2>' +
      '<div class="hm" aria-label="Reviews per day, last ' + WEEKS + ' weeks">' + cells + '</div>' +
      '<div class="hm-foot muted small"><span>Last ' + WEEKS + ' weeks · ' + active + ' active day' + (active === 1 ? '' : 's') + '</span>' +
        '<span class="hm-key">less <i class="hm0"></i><i class="hm1"></i><i class="hm2"></i><i class="hm3"></i><i class="hm4"></i> more</span></div>' +
      '<p class="small" style="margin:10px 0 0">This week: <b>' + weekReviews + '</b> reviews · <b>' + weekNew + '</b> new word' + (weekNew === 1 ? '' : 's') + '</p>' +
    '</section>';

    var tricky = AV.map(function (w) {
      var a = state.cards[w.id + ':ar'], e = state.cards[w.id + ':en'];
      return { w: w, n: (a ? a.lapses || 0 : 0) + (e ? e.lapses || 0 : 0) };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
    var trickyHTML = tricky.length ? tricky.map(function (x) {
      return '<a class="tricky" href="#/word?id=' + encodeURIComponent(x.w.id) + '"><span class="ar" lang="ar">' + arW(x.w) + '</span><span class="muted">' + esc(x.w.en) + ' · missed ' + x.n + '×</span></a>';
    }).join('') : '<p class="muted small" style="margin:0">Words you forget will show up here.</p>';

    view.innerHTML = '' +
      '<div class="stack" style="gap:24px">' +
        '<div class="hello"><div><div class="muted small">' + esc(new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })) + '</div>' +
          '<h1 class="greet"><span class="ar" lang="ar">' + ar(greetAr) + '</span>' +
            '<button class="btn icon-btn greet-listen" data-speak="' + esc(greetAr) + '" aria-label="Listen to the greeting">' + speakerIcon() + '</button></h1>' +
          '<div class="muted small"><em>' + esc(greetTr) + '</em> · ' + esc(greetEn) + '</div></div></div>' +
        cityHTML(learned, started) +
        '<div class="tiles">' +
          tile('Words learned', learned + '<small> / ' + AV.length + '</small>', mastered + ' mastered') +
          tile('Words encountered', started, (AV.length - started) + ' still to meet') +
          tile('Day streak', streak(), 'best: ' + bestStreak() + ' day' + (bestStreak() === 1 ? '' : 's')) +
          tile('Reviews, all time', totalReviews.toLocaleString(), (state.log[dayKey()] ? state.log[dayKey()].n : 0) + ' today') +
        '</div>' +
        mastery +
        '<div class="row">' + activity +
          '<section class="panel side"><h2>Trickiest words</h2>' + trickyHTML + '</section></div>' +
        lessonsDashboardHTML() +
      '</div>';

    var pv = $('#city-preview');
    if (pv) pv.addEventListener('click', function () { cityPreview = !cityPreview; viewDashboard(); });
  }
  function bestStreak() {
    var days = Object.keys(state.log).filter(function (d) { return state.log[d].n > 0; }).sort();
    var best = 0, run = 0, prev = null;
    days.forEach(function (d) {
      var t = new Date(d + 'T12:00:00').getTime();
      run = prev != null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = t;
    });
    return best;
  }

  function renderSyncPanel() {
    var g = $('.gear');
    if (g) g.setAttribute('data-sync', !sb ? 'off' : !cloud.user ? 'out' : cloud.status === 'error' ? 'error' : cloud.status === 'saving' ? 'busy' : 'ok');
    var el = $('#sync-panel');
    if (!el) return;
    var emailEl = $('#auth-email');
    if (emailEl) cloud.email = emailEl.value;

    if (!sb) {
      el.innerHTML = '<p class="muted small" style="margin:0">Online sync isn’t reachable right now (no internet?). Progress is still saved in this browser.</p>';
      return;
    }
    if (cloud.user) {
      var line = cloud.status === 'saving' ? 'Syncing…' :
        cloud.status === 'error' ? 'Sync failed: ' + cloud.msg :
        cloud.last ? 'Synced at ' + new Date(cloud.last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Connected';
      el.innerHTML = '<p class="small" style="margin:0 0 4px">Saved online to <strong>' + esc(cloud.user.email || 'your account') + '</strong></p>' +
        '<p class="small ' + (cloud.status === 'error' ? '' : 'muted') + '" style="margin:0 0 12px">' + esc(line) + '</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn" id="sync-now">Sync now</button>' +
          '<button class="btn" id="sign-out">Sign out</button>' +
        '</div>';
      $('#sync-now').addEventListener('click', pull);
      $('#sign-out').addEventListener('click', async function () {
        await sb.auth.signOut();
        cloud.user = null; cloud.last = null; renderSyncPanel();
        toast('Signed out. Progress stays in this browser.');
      });
      return;
    }
    el.innerHTML = '<p class="muted small" style="margin:0 0 12px">Sign in to save your progress online and use it on any device.</p>' +
      '<form id="auth-form" class="auth">' +
        '<label>Email<input type="email" id="auth-email" autocomplete="email" required value="' + esc(cloud.email) + '"></label>' +
        '<label>Password<input type="password" id="auth-pw" autocomplete="current-password" minlength="6" required></label>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn primary" type="submit">Sign in</button>' +
          '<button class="btn" type="button" id="sign-up">Create account</button>' +
        '</div>' +
        (cloud.msg ? '<p class="small" id="auth-msg" style="margin:0">' + esc(cloud.msg) + '</p>' : '') +
      '</form>';
    $('#auth-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      cloud.email = $('#auth-email').value.trim();
      var pw = $('#auth-pw').value;
      setAuthMsg('Signing in…');
      try {
        var res = await sb.auth.signInWithPassword({ email: cloud.email, password: pw });
        cloud.msg = !res.error ? '' :
          /confirm/i.test(res.error.message) ? 'Please click the link in the confirmation email first.' :
          /fetch|network/i.test(res.error.message) ? 'Could not reach the server. Check your internet connection.' :
          'Sign-in failed: ' + res.error.message;
      } catch (err) { cloud.msg = 'Could not reach the server. Check your internet connection.'; }
      renderSyncPanel();
    });
    $('#sign-up').addEventListener('click', async function () {
      var form = $('#auth-form');
      if (!form.reportValidity()) return;
      cloud.email = $('#auth-email').value.trim();
      var pw = $('#auth-pw').value;
      setAuthMsg('Creating your account…');
      try {
        var res = await sb.auth.signUp({ email: cloud.email, password: pw });
        if (res.error) cloud.msg = 'Could not create the account: ' + res.error.message;
        else if (!res.data.session) cloud.msg = 'Account created. Open the confirmation email and click the link (the page it opens may show an error — that’s fine), then come back here and sign in.';
        else cloud.msg = '';
      } catch (err) { cloud.msg = 'Could not reach the server. Check your internet connection.'; }
      renderSyncPanel();
    });
  }
  function setAuthMsg(text) {
    var form = $('#auth-form');
    if (!form) return;
    var p = $('#auth-msg') || form.appendChild(Object.assign(document.createElement('p'), { id: 'auth-msg', className: 'small' }));
    p.style.margin = '0';
    p.textContent = text;
  }
  // The growing city: learned words count fully, words still being learned count half.
  var cityPreview = false;
  function cityHTML(learned, started) {
    if (!window.CITY) return '';
    var words = Math.floor(learned + (started - learned) * 0.5);
    var r = window.CITY.render(words, { seen: state.cityShown });               // your real city (and its counts)
    var shown = cityPreview ? window.CITY.render(words, { preview: true }) : r; // what the picture shows
    if (!cityPreview && r.visible.join() !== state.cityShown.join()) { state.cityShown = r.visible; save(); }
    var pct = Math.min(100, (words / window.CITY.FLUENT_WORDS) * 100);
    var status = cityPreview
      ? 'Preview: your city at fluency (about ' + window.CITY.FLUENT_WORDS.toLocaleString() + ' words).'
      : (r.last ? 'Latest: ' + r.last.name + '. ' : 'An empty desert, for now. ') +
        (r.next ? 'Next: ' + r.next.name + ' at ' + r.next.at.toLocaleString() + ' words.' : '') +
        (r.building.length ? ' Under construction: ' + r.building.map(function (b) { return b.name + ' (' + b.pct + '%)'; }).join(', ') + '.' : '');
    return '<section class="panel city">' +
      '<div class="city-frame">' + shown.svg + '</div>' +
      '<div class="city-info">' +
        '<h2>Your city</h2>' +
        '<div class="city-num">' + words.toLocaleString() + '<small> / ' + window.CITY.FLUENT_WORDS.toLocaleString() + ' words</small></div>' +
        '<div class="bar" role="img" aria-label="' + pct.toFixed(1) + '% to fluency"><div style="width:' + pct + '%"></div></div>' +
        '<div class="muted small">' + (pct < 1 && pct > 0 ? pct.toFixed(1) : Math.round(pct)) + '% of the way to fluency · ' + r.unlocked + ' of ' + r.total + ' levels</div>' +
        '<p style="margin:4px 0 0">' + esc(status) + '</p>' +
        '<p class="muted small" style="margin:0">Learned words count fully, words you’re still learning count half.</p>' +
        '<div><button class="btn" id="city-preview" aria-pressed="' + cityPreview + '">' + (cityPreview ? 'Back to my city' : 'Preview the fluent city') + '</button></div>' +
      '</div>' +
    '</section>';
  }
  function tile(label, num, sub) {
    return '<div class="tile"><div class="muted small">' + esc(label) + '</div><div class="num">' + num + '</div><div class="muted small">' + esc(sub) + '</div></div>';
  }
  function opt(v, label, cur) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(label) + '</option>'; }

  function exportData() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'arabic-progress-' + dayKey() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('Backup downloaded.');
  }
  function importData(e) {
    var f = e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var data = JSON.parse(r.result);
        if (!data || typeof data.cards !== 'object') throw new Error('bad');
        if (!confirm('Replace your current progress with this backup?')) return;
        state = normalise(data); state.savedAt = Date.now(); saveLocal(); renderControls(); rerender();
        overwriteCloud(); // the imported backup replaces the online copy too
        toast('Progress imported.');
      } catch (err) { toast('That file is not a valid backup.'); }
    };
    r.readAsText(f);
  }

  // ─────────────────────────── Study session ───────────────────────────
  var session = null;

  function startSession(opts) {
    session = { opts: opts || {}, queue: buildQueue(opts), done: 0, revealed: false, showTr: false, hint: false, stats: { n: 0, ok: 0 } };
    session.total = session.queue.length;
  }

  function viewStudy(params) {
    var theme = params.theme || null;
    if (!session || session.opts.theme !== theme || session.finished) startSession({ theme: theme });
    renderStudy();
  }

  function renderStudy() {
    var themeLabel = session.opts.theme ? (THEMES.find(function (t) { return t.id === session.opts.theme; }) || {}).label : 'All words';
    if (!session.queue.length) return renderSummary(themeLabel);

    var key = session.queue[0];
    var parts = key.split(':'), w = BY_ID[parts[0]], dir = parts[1];
    var card = state.cards[key];
    var pct = session.total ? Math.round((session.done / (session.done + session.queue.length)) * 100) : 0;
    var dirLabel = dir === 'ar' ? 'Arabic → English · what does it mean?' : 'English → Arabic · how do you say it?';
    var isNew = !card;

    var html = '<div class="narrow stack">' +
      '<div class="session-meta"><span>' + esc(themeLabel) + ' · ' + session.queue.length + ' left' + (isNew ? ' · <strong>new word</strong>' : '') + '</span><span>' + esc(dirLabel) + '</span></div>' +
      '<div class="progress" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><div style="width:' + pct + '%"></div></div>';

    if (!session.revealed) {
      if (dir === 'ar') {
        html += '<section class="card front">' +
          '<div class="ar word-ar" lang="ar">' + arW(w) + '</div>' +
          (isFaded(w) && state.settings.showH ? '<div class="muted small">No vowels: you’ve learned this one.</div>' : '') +
          (session.showTr ? '<div class="translit">' + esc(w.tr) + '</div>' : '') +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">' +
            '<button class="btn icon-btn" data-speak="' + esc(w.ar) + '" aria-label="Play pronunciation">' + speakerIcon() + ' Listen</button>' +
            (session.showTr ? '' : '<button class="btn" id="show-tr" style="border-radius:999px">Show transliteration</button>') +
            (isFaded(w) && state.settings.showH ? vowelBtn() : '') +
          '</div></section>';
      } else {
        var first = strip(w.ar).replace(/^ال/, '')[0];
        html += '<section class="card front">' +
          '<div class="label">How do you say this in Arabic?</div>' +
          '<div class="word-en">' + esc(w.en) + '</div>' +
          '<div class="muted">' + esc(w.pos) + '</div>' +
          (session.hint ? '<div class="hint">Starts with <span class="ar" style="font-size:34px">' + esc(first) + '</span></div>'
                        : '<button class="btn" id="hint" style="border-radius:999px">Hint: first letter</button>') +
          '</section>';
      }
      html += '<button class="btn primary big block" id="reveal">Show answer</button>' +
        '<div class="keys">Space to reveal · P to listen' + (dir === 'ar' ? ' · T for transliteration' : '') + '</div>';
    } else {
      html += '<section class="card">' + detailsHTML(w, true) + '</section>' +
        '<div class="stack" style="gap:10px"><div class="small muted" style="text-align:center">How well did you know it?</div>' +
        '<div class="ratings">' +
          rateBtn(1, 'Again', card) + rateBtn(2, 'Hard', card) + rateBtn(3, 'Good', card) + rateBtn(4, 'Easy', card) +
        '</div><div class="keys">Keys 1 · 2 · 3 · 4 · P to listen</div></div>';
    }
    html += '</div>';
    view.innerHTML = html;

    var r = $('#reveal'); if (r) r.addEventListener('click', reveal);
    var t = $('#show-tr'); if (t) t.addEventListener('click', function () { session.showTr = true; renderStudy(); });
    var h = $('#hint'); if (h) h.addEventListener('click', function () { session.hint = true; renderStudy(); });
    $all('[data-rate]').forEach(function (b) {
      b.addEventListener('click', function () { rate(parseInt(b.getAttribute('data-rate'), 10)); });
    });
  }
  function rateBtn(n, label, card) {
    return '<button class="rate' + (n === 3 ? ' good' : '') + '" data-rate="' + n + '"><b>' + label + '</b><span>' + intervalLabel(card, n) + '</span></button>';
  }
  function reveal() {
    session.revealed = true;
    renderStudy();
    window.scrollTo({ top: 0 });
    var key = session.queue[0], w = BY_ID[key.split(':')[0]];
    if (key.split(':')[1] === 'en') speak(w.ar); // after recalling, hear the answer
  }
  function rate(n) {
    var key = session.queue.shift();
    var wid = key.split(':')[0];
    var wasNew = !state.cards[key] && !state.cards[wid + ':ar'] && !state.cards[wid + ':en'];
    var c = nextCard(state.cards[key], n);
    state.cards[key] = c;
    if (wasNew) state.introduced[dayKey()] = introducedToday() + 1;
    logReview(n > 1);
    session.stats.n++; if (n > 1) session.stats.ok++;

    if (c.interval === 0) {
      // still learning: show again a few cards later
      session.queue.splice(Math.min(session.queue.length, 3), 0, key);
    } else {
      session.done++;
      // first time Arabic→English is passed in mixed mode: add the reverse card later in this session
      var rev = wid + ':en';
      if (key.endsWith(':ar') && state.settings.direction === 'mixed' && !state.cards[rev] && session.queue.indexOf(rev) === -1) {
        session.queue.splice(Math.min(session.queue.length, 5), 0, rev);
      }
    }
    save();
    session.revealed = false; session.showTr = false; session.hint = false;
    renderStudy();
  }
  function renderSummary(themeLabel) {
    session.finished = session.stats.n > 0 || session.total > 0;
    var s = session.stats;
    var remaining = availWords().filter(function (w) { return !isStarted(w) && (!session.opts.theme || w.theme === session.opts.theme); }).length;
    view.innerHTML = '<div class="narrow stack">' +
      '<section class="card front">' +
        '<div class="label">' + esc(themeLabel) + '</div>' +
        '<div class="word-en" style="font-size:40px">' + (s.n ? 'Session done' : 'Nothing due right now') + '</div>' +
        (s.n ? '<div class="muted">' + s.n + ' answers · ' + Math.round((s.ok / s.n) * 100) + '% not “Again”</div>' : '<div class="muted">You’re all caught up.</div>') +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:10px">' +
          (remaining ? '<button class="btn primary" id="more">Learn 5 more new words</button>' : '') +
          '<a class="btn" href="#/dashboard">Back to dashboard</a>' +
        '</div>' +
      '</section></div>';
    var m = $('#more');
    if (m) m.addEventListener('click', function () {
      var theme = session.opts.theme || null;
      startSession({ theme: theme, extraNew: 5 });
      session.opts = { theme: theme }; // keep the same theme when coming back to Study
      renderStudy();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (route !== 'study' || !session || e.target.matches('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!session.queue.length) return;
    var key = session.queue[0], w = BY_ID[key.split(':')[0]];
    if (!session.revealed && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); reveal(); }
    else if (session.revealed && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(parseInt(e.key, 10)); }
    else if (e.key === 'p' || e.key === 'P') {
      if (session.revealed || key.endsWith(':ar')) speak(w.ar);
    }
    else if ((e.key === 't' || e.key === 'T') && !session.revealed && key.endsWith(':ar')) { session.showTr = !session.showTr; renderStudy(); }
  });

  // ─────────────────────────── Misbaha (say a sentence 10 times) ───────────────────────────
  // A hanging string of 10 beads around a big centre bead. Swipe one bead down per repetition;
  // the next sentence only comes after the tenth. Sentences come from js/misbaha.js and are offered
  // only when every word they use has been studied in the flashcards.
  var MB = (window.MISBAHA || []).map(function (m) { return { ar: m[0], tr: m[1], en: m[2], w: m[3] }; });
  var MB_BY_AR = {};
  MB.forEach(function (x) { MB_BY_AR[x.ar] = x; });
  var MB_COLORS = { amber: ['#C98A3C', '#A86E2A'], ink: ['#3A3A3A', '#111111'], olive: ['#6E8A45', '#4E6630'] };
  function mbColors() { return MB_COLORS[state.settings.beadColor] || MB_COLORS.amber; }
  function mbEligible(x) { return x.w.every(function (id) { return BY_ID[id] && isStarted(BY_ID[id]); }); }
  function mbToday() { return state.misbaha.days[dayKey()] || { s: 0, r: 0 }; }
  function mbPick() {
    var pool = MB.filter(mbEligible);
    if (!pool.length) return null;
    var cand = pool.filter(function (x) { return x.ar !== state.misbaha.cur; });
    if (!cand.length) cand = pool;
    var min = Math.min.apply(null, cand.map(function (x) { return state.misbaha.done[x.ar] || 0; }));
    var least = cand.filter(function (x) { return (state.misbaha.done[x.ar] || 0) === min; });
    return least[Math.floor(Math.random() * least.length)];
  }
  function mbBeadTop(n, count) { return n < count ? 268 + (count - 1 - n) * 34 : 142 - (n - count) * 34; }
  function toArDigits(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }

  // The misbaha fills the screen between the header and the tab bar, so nothing needs scrolling while you count.
  // Only the bead strand in the middle catches swipes; the rest of the page scrolls normally.
  function mbFit() {
    var mb = $('.mb'); if (!mb) return;
    var top = mb.getBoundingClientRect().top + window.scrollY;
    var tb = $('.tabbar'), tbH = tb && getComputedStyle(tb).display !== 'none' ? tb.offsetHeight : 0;
    mb.style.height = Math.max(440, window.innerHeight - top - tbH - 12) + 'px';
    var str = $('#mb-string'); if (!str) return;
    var B = Math.round((str.clientHeight - 88) / 2);
    str.style.setProperty('--mb-b', B + 'px');
    str.setAttribute('data-b', B);
    if (state.misbaha.count < 10 && $('#mb-count')) mbLayout(); else mbDoneLayout();
  }
  window.addEventListener('resize', function () { if (route === 'misbaha') mbFit(); });
  function mbB() { var s = $('#mb-string'); return s ? +s.getAttribute('data-b') || 176 : 176; }
  function mbBeadTop(n, count) { var B = mbB(); return n < count ? B + 92 + (count - 1 - n) * 34 : B - 34 - (n - count) * 34; }

  function mbCardHTML(cur, done) {
    var open = state.settings.mbOpen !== false;
    var chips = cur.w.map(function (id) {
      var w = BY_ID[id];
      return '<button class="pill mb-chip" data-word="' + id + '"><span class="ar" lang="ar">' + arW(w) + '</span> ' + esc(w.en.split(/[,;(]/)[0].trim()) + '</button>';
    }).join('');
    return '<section class="card mb-card' + (open ? '' : ' closed') + (done ? ' mb-card-done' : '') + '">' +
      '<div class="mb-row mb-top">' +
        '<button class="btn icon-btn mb-listen" data-speak="' + esc(cur.ar) + '" aria-label="Listen to the sentence">' + speakerIcon() + '</button>' +
        '<div class="ar mb-sentence" lang="ar">' + arS(cur.ar) + '</div></div>' +
      (open ? '<div class="mb-tr">' + trS(cur.tr, cur.ar) + '</div><div class="mb-en">' + esc(cur.en) + '</div><div class="mb-words">' + chips + '</div>' : '') +
      '<div class="mb-links">' + '<button class="mb-trtoggle" id="mb-open" aria-expanded="' + open + '">' + (open ? 'Hide details ▴' : 'Transliteration, meaning & words ▾') + '</button>' +
        (state.settings.showH && fadeText(cur.ar) ? '<button class="mb-trtoggle" data-vowels aria-pressed="false"><span class="vlabel">Show vowels</span></button>' : '') + '</div>' +
    '</section>';
  }
  function mbBindCard() {
    $('#mb-open').addEventListener('click', function () { state.settings.mbOpen = state.settings.mbOpen === false; save(); viewMisbaha(); });
    $all('.mb-chip').forEach(function (b) { b.addEventListener('click', function () { openWord(BY_ID[b.getAttribute('data-word')]); }); });
  }

  function viewMisbaha() {
    var M = state.misbaha;
    var cur = M.cur && MB_BY_AR[M.cur];
    if (!cur) {
      var p = mbPick();
      if (p) { M.cur = p.ar; M.count = 0; save(); cur = p; }
    }
    var c = mbColors();
    if (!cur) {
      view.innerHTML = '<div class="narrow stack"><section class="card front"><div class="lv-front-en">Your misbaha needs a few more words</div>' +
        '<div class="muted">Sentences appear as soon as you’ve studied every word in them. Do a flashcard session and come back.</div>' +
        '<a class="btn primary" href="#/study">Open flashcards</a></section></div>';
      return;
    }
    if (M.count >= 10) { renderMisbahaDone(cur); return; }
    var t = mbToday(), beads = '';
    for (var n = 0; n < 10; n++) beads += '<span class="mb-bead" data-n="' + n + '"></span>';

    view.innerHTML = '<div class="mb">' + mbCardHTML(cur, false) +
      '<div class="mb-string" id="mb-string">' +
        '<div class="mb-strand" id="mb-strand" role="button" tabindex="0" aria-label="Swipe one bead down"><span class="mb-cord"></span><div class="mb-beads" id="mb-beads">' + beads + '</div>' +
          '<span class="mb-ball" style="background:' + c[1] + '"></span></div>' +
        '<div class="mb-left"><span class="mb-hint-title" id="mb-ht"></span><span class="small muted" id="mb-hint"></span></div>' +
        '<div class="mb-right"><span class="mb-count" id="mb-count"></span><span class="ar muted" id="mb-count-ar" lang="ar"></span>' +
          '<span class="small muted mb-today">Today: ' + t.r + ' reps</span></div>' +
      '</div>' +
    '</div>';

    mbFit();
    var str = $('#mb-strand'), wrap = $('#mb-beads'), drag = null;
    str.addEventListener('pointerdown', function (e) {
      if (M.count >= 10) return;
      drag = { y: e.clientY, t: Date.now(), dy: 0 };
      try { str.setPointerCapture(e.pointerId); } catch (err) {}
      wrap.style.transition = 'none';
    });
    str.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.dy = Math.max(0, Math.min(44, e.clientY - drag.y));
      wrap.style.transform = 'translateY(' + drag.dy + 'px)';
    });
    function end(e) {
      if (!drag) return;
      var d = drag; drag = null;
      var tap = Math.abs(e.clientY - d.y) < 6 && Date.now() - d.t < 500;
      if (d.dy >= 18 || tap) mbAdvance(d.dy);
      else { wrap.style.transition = 'transform .25s ease'; wrap.style.transform = 'translateY(0)'; }
    }
    str.addEventListener('pointerup', end);
    str.addEventListener('pointercancel', end);
    mbBindCard();
  }

  function mbLayout() {
    var M = state.misbaha, c = mbColors(), count = M.count;
    $all('.mb-bead').forEach(function (el) {
      var n = +el.getAttribute('data-n'), done = n < count;
      el.style.top = mbBeadTop(n, count) + 'px';
      el.style.background = done ? c[0] : '#ffffff';
      el.style.borderColor = done ? c[0] : '#cfcfcf';
    });
    var fin = count >= 10;
    $('#mb-count').innerHTML = count + '<small> / 10</small>';
    $('#mb-count-ar').textContent = toArDigits(count) + ' مِن ١٠';
    $('#mb-ht').innerHTML = fin ? '<span class="ar" lang="ar" style="font-size:22px">' + ar('مَا شَاءَ اللّٰه!') + '</span>' : (10 - count) + ' to go';
    $('#mb-hint').textContent = fin ? 'Ten times. On to the next one.' : 'Say it out loud, then swipe one bead down.';
    $('#mb-strand').setAttribute('aria-label', fin ? 'All ten beads done' : 'Swipe one bead down — ' + count + ' of 10 done');
  }
  function mbDoneLayout() {
    $all('.mb-bead.fin').forEach(function (el, j) { el.style.top = (mbB() + 92 + j * 34) + 'px'; });
  }

  function mbAdvance(dy) {
    var M = state.misbaha;
    if (M.count >= 10) return;
    var wrap = $('#mb-beads');
    // start the animation from where the finger left the beads, then let every bead slide one step down
    $all('.mb-bead').forEach(function (el) {
      el.style.transition = 'none';
      el.style.top = (mbBeadTop(+el.getAttribute('data-n'), M.count) + (dy || 0)) + 'px';
    });
    wrap.style.transition = 'none';
    wrap.style.transform = 'none';
    void wrap.offsetHeight;
    $all('.mb-bead').forEach(function (el) { el.style.transition = ''; });
    M.count++;
    var k = dayKey(), d = M.days[k] || { s: 0, r: 0 };
    d.r++;
    if (M.count >= 10) { d.s++; M.done[M.cur] = (M.done[M.cur] || 0) + 1; }
    M.days[k] = d;
    mbLayout();
    if (navigator.vibrate) { try { navigator.vibrate(M.count >= 10 ? [15, 60, 15] : 12); } catch (e) {} }
    save();
    if (M.count >= 10) setTimeout(function () { if (route === 'misbaha') viewMisbaha(); }, 700);
  }

  // The completed page: the sentence you practised, Next on top, the full string, today's totals.
  function renderMisbahaDone(cur) {
    var c = mbColors(), t = mbToday(), beads = '';
    for (var j = 0; j < 10; j++) beads += '<span class="mb-bead fin" style="background:' + c[0] + ';border-color:' + c[0] + '"></span>';
    view.innerHTML = '<div class="mb">' + mbCardHTML(cur, true) +
      '<div class="mb-done-actions">' +
        '<button class="btn primary big" id="mb-next">Next sentence</button>' +
        '<a class="btn big" href="#/dashboard">Done for today</a>' +
      '</div>' +
      '<div class="mb-string mb-string-done" id="mb-string" aria-label="All ten beads done">' +
        '<div class="mb-strand"><span class="mb-cord"></span><div class="mb-beads">' + beads + '</div>' +
          '<span class="mb-ball" style="background:' + c[1] + '"></span></div>' +
        '<div class="mb-left"><span class="ar mb-done-title" lang="ar">' + ar('مَا شَاءَ اللّٰه!') + '</span><span class="small muted">You said it ten times.</span></div>' +
        '<div class="mb-right mb-stats">' +
          '<span><span class="small muted">Today</span><strong>' + t.s + ' sentence' + (t.s === 1 ? '' : 's') + '</strong></span>' +
          '<span><span class="small muted">Repetitions</span><strong>' + t.r + '</strong></span>' +
        '</div>' +
      '</div>' +
    '</div>';
    mbFit();
    mbBindCard();
    $('#mb-next').addEventListener('click', mbNext);
    $('#mb-next').focus({ preventScroll: true });
  }
  function mbNext() {
    var p = mbPick();
    state.misbaha.cur = p ? p.ar : null;
    state.misbaha.count = 0;
    save();
    viewMisbaha();
    window.scrollTo({ top: 0 });
  }
  document.addEventListener('keydown', function (e) {
    if (route !== 'misbaha' || e.target.matches('input, select, textarea, button') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!$('.mb')) return;
    if (state.misbaha.count >= 10) { if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); mbNext(); } return; }
    if (e.code === 'Space' || e.key === 'ArrowDown') { e.preventDefault(); mbAdvance(0); }
    else if (e.key === 'p' || e.key === 'P') { var x = MB_BY_AR[state.misbaha.cur]; if (x) speak(x.ar); }
  });

  // ─────────────────────────── Settings & installing the app ───────────────────────────
  var installPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installPrompt = e;
    if (route === 'settings') viewSettings();
  });
  window.addEventListener('appinstalled', function () { installPrompt = null; toast('Installed — open Arabic from your home screen.'); });
  function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }

  function installHTML() {
    if (isStandalone()) return '<p style="margin:0">You’re using the installed app. ✓</p>';
    var onWeb = /^https?:/.test(location.protocol);
    if (!onWeb) return '<p class="muted" style="margin:0">To install, open the app from its web address: <strong>antoinesjc.github.io/arabic</strong>.</p>';
    if (installPrompt) return '<p class="muted" style="margin:0 0 12px">Add Arabic to your home screen or desktop. It opens full screen and works offline.</p><button class="btn primary" id="do-install">Install the app</button>';
    if (isIOS()) return '<ol class="steps"><li>In <strong>Safari</strong>, tap the <strong>Share</strong> button (the square with an arrow).</li><li>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li><li>Open <strong>Arabic</strong> from your home screen and sign in under “Account & sync” to bring your progress.</li></ol>';
    return '<ol class="steps"><li>In Chrome or Edge, open the browser menu (⋮).</li><li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li><li>Open <strong>Arabic</strong> from your home screen or app list.</li></ol>';
  }

  function viewSettings() {
    if (!arVoice) pickVoice();
    var st = state.settings;
    view.innerHTML = '<div class="narrow stack settings">' +

      '<section class="panel"><h2>Diacritics</h2>' +
        '<div class="field"><label for="s-h">Show diacritics</label><input type="checkbox" class="switch" id="s-h"' + (st.showH ? ' checked' : '') + '></div>' +
        '<div class="field"><span>Colour</span><div class="swatches" role="group" aria-label="Diacritic colour" id="s-sw">' +
          COLORS.map(function (c) {
            return '<button class="swatch" data-color="' + c.id + '" aria-label="' + c.name + '" aria-pressed="' + (c.id === st.color) + '"><span style="background:' + c.hex + '"></span></button>';
          }).join('') + '</div></div>' +
        '<div class="set-preview ar" lang="ar">' + ar('أَهْلًا وَسَهْلًا يَا أنطوان') + '</div>' +
        '<div class="field"><label for="s-fade">Hide vowels on words you know<span class="muted small" style="display:block;font-weight:400">Real Arabic is written without them. Tap a word or sentence to see them again.</span></label>' +
          '<select id="s-fade">' + [['0', 'Never'], ['3', 'From “Learned” (3+ days)'], ['4', 'From “Solid” (10+ days)'], ['5', 'Only “Mastered” (30+ days)']].map(function (o) { return opt(o[0], o[1], String(fadeLevel())); }).join('') + '</select></div>' +
        '<div class="field"><label for="s-sil">Grey out endings you don’t pronounce<span class="muted small" style="display:block;font-weight:400">The last vowel or -un/-in/-an before a pause (end of a sentence, a comma)</span></label><input type="checkbox" class="switch" id="s-sil"' + (st.silent !== false ? ' checked' : '') + '></div>' +
        '<div class="set-preview"><div class="ar" lang="ar">' + arS('هٰذِهِ الْمَرْأَةُ مُعَلِّمَةٌ.') + '</div><div class="sentence-tr" style="text-align:left">' + trS('hādhihi l-marʾatu muʿallimatun.', 'هٰذِهِ الْمَرْأَةُ مُعَلِّمَةٌ.') + '</div></div>' +
      '</section>' +

      '<section class="panel"><h2>Flashcards</h2>' +
        '<div class="field"><label for="s-dir">Card direction</label><select id="s-dir">' +
          opt('mixed', 'Mixed', st.direction) + opt('ar', 'Arabic → English', st.direction) + opt('en', 'English → Arabic', st.direction) + '</select></div>' +
        '<div class="field"><label for="s-new">New words per day</label><select id="s-new">' +
          [1, 2, 3, 5, 10, 15, 20, 30].map(function (n) { return opt(String(n), String(n), String(st.newPerDay)); }).join('') + '</select></div>' +
      '</section>' +

      '<section class="panel"><h2>Misbaha</h2>' +
        '<div class="field"><label for="s-bead">Bead colour</label><select id="s-bead">' +
          opt('amber', 'Amber', st.beadColor || 'amber') + opt('ink', 'Ink', st.beadColor || 'amber') + opt('olive', 'Olive', st.beadColor || 'amber') + '</select></div>' +
      '</section>' +

      '<section class="panel"><h2>Account &amp; sync</h2>' +
        '<div id="sync-panel"></div>' +
        '<p class="muted small" style="margin:16px 0 10px">Backup file</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn" id="export">Export backup</button>' +
          '<button class="btn" id="import">Import</button>' +
          '<input type="file" id="import-file" accept="application/json,.json" hidden>' +
        '</div>' +
      '</section>' +

      '<section class="panel"><h2>Install the app</h2>' + installHTML() + '</section>' +

      '<section class="panel"><h2>Sound</h2>' +
        '<div class="field"><label for="s-sfx">Sound effects<span class="muted small" style="display:block;font-weight:400">A chime when you’re right, a soft “bwomp” when you’re not (lessons and stories)</span></label><input type="checkbox" class="switch" id="s-sfx"' + (st.sfx !== false ? ' checked' : '') + '></div>' +
        '<div class="field"><span>Try them</span><span style="display:flex;gap:8px"><button class="btn" id="s-sfx-r">Right</button><button class="btn" id="s-sfx-w">Wrong</button></span></div>' +
      '</section>' +

      '<section class="panel"><h2>About</h2>' +
        '<p class="small muted" style="margin:0 0 6px">Audio: ' + (arVoice ? esc(arVoice.name) + ' (' + esc(arVoice.lang) + ')' : 'your device’s default Arabic voice (the browser doesn’t name it)') + '. <button class="btn" id="test-voice" style="min-height:36px;margin-left:6px">' + speakerIcon() + ' Test</button></p>' +
        '<p class="small muted" style="margin:0">' + WORDS.length + ' words · ' + (window.LESSONS || []).length + ' lessons · ' + MB.length + ' misbaha sentences (' + MB.filter(mbEligible).length + ' unlocked by the words you know)</p>' +
      '</section>' +
    '</div>';

    $('#s-h').addEventListener('change', function (e) { st.showH = e.target.checked; save(); renderControls(); viewSettings(); });
    $('#s-fade').addEventListener('change', function (e) { st.fade = parseInt(e.target.value, 10); save(); viewSettings(); });
    $('#s-sfx').addEventListener('change', function (e) { st.sfx = e.target.checked; save(); if (st.sfx) sfx('right'); });
    $('#s-sfx-r').addEventListener('click', function () { var was = st.sfx; st.sfx = true; sfx('right'); st.sfx = was; });
    $('#s-sfx-w').addEventListener('click', function () { var was = st.sfx; st.sfx = true; sfx('wrong'); st.sfx = was; });
    $('#s-sil').addEventListener('change', function (e) { st.silent = e.target.checked; save(); viewSettings(); });
    $('#s-sw').addEventListener('click', function (e) {
      var b = e.target.closest('[data-color]'); if (!b) return;
      st.color = b.getAttribute('data-color'); save(); renderControls(); viewSettings();
    });
    $('#s-dir').addEventListener('change', function (e) { st.direction = e.target.value; save(); });
    $('#s-new').addEventListener('change', function (e) { st.newPerDay = parseInt(e.target.value, 10); save(); });
    $('#s-bead').addEventListener('change', function (e) { st.beadColor = e.target.value; save(); });
    $('#export').addEventListener('click', exportData);
    $('#import').addEventListener('click', function () { $('#import-file').click(); });
    $('#import-file').addEventListener('change', importData);
    $('#test-voice').addEventListener('click', function () { speak('مَرْحَبًا يَا أنطوان، كَيْفَ حَالُكَ؟'); });
    var ib = $('#do-install');
    if (ib) ib.addEventListener('click', function () {
      if (!installPrompt) return;
      installPrompt.prompt();
      installPrompt.userChoice.then(function () { installPrompt = null; viewSettings(); });
    });
    renderSyncPanel();
  }

  // ─────────────────────────── Conversation lessons ───────────────────────────
  var LESSONS = window.LESSONS || [];
  var LESSON_BY_ID = {};
  LESSONS.forEach(function (l) { LESSON_BY_ID[l.id] = l; });
  var lessonUI = {}; // per lesson: role-play on/off, transliteration, English, revealed lines
  function lessonStatus(l) { return state.lessons.done[l.id] ? 'done' : state.lessons.opened[l.id] ? 'open' : 'new'; }
  function nextLesson() { return LESSONS.find(function (l) { return !state.lessons.done[l.id]; }) || null; }
  function lessonStatusLabel(l) { var st = lessonStatus(l); return st === 'done' ? 'Done ✓' : st === 'open' ? 'In progress' : 'Not started'; }

  // Each speaker gets a different Arabic voice when the device has more than one.
  function lineVoice(who) {
    if (!allArVoices.length) pickVoice();
    if (!allArVoices.length) return null;
    return who === 'A' ? allArVoices[0] : (allArVoices[1] || allArVoices[0]);
  }
  function speakLines(items) {
    if (!('speechSynthesis' in window)) { toast('This browser has no speech support.'); return; }
    speechSynthesis.cancel();
    items.forEach(function (it) { speechSynthesis.speak(makeUtterance(it.text, lineVoice(it.who))); });
  }

  function lessonsDashboardHTML() {
    if (!LESSONS.length) return '';
    var done = LESSONS.filter(function (l) { return state.lessons.done[l.id]; }).length;
    var nx = nextLesson();
    return '<section class="panel lv-panel">' +
      '<div style="flex:1 1 260px"><h2 style="margin:0 0 4px">Conversation lessons</h2>' +
      '<div class="muted small">' + done + ' of ' + LESSONS.length + ' done' + (nx ? ' · next: Lesson ' + nx.n + ', ' + esc(nx.title) : ' · all done!') + '</div>' +
      '<div class="bar" style="margin-top:10px" role="img" aria-label="' + done + ' of ' + LESSONS.length + ' lessons done"><div style="width:' + (done / LESSONS.length * 100) + '%"></div></div></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
        (nx ? '<a class="btn primary" href="#/lesson?id=' + nx.id + '">' + (lessonStatus(nx) === 'open' ? 'Continue' : 'Start') + ' Lesson ' + nx.n + '</a>' : '') +
        '<a class="btn" href="#/lessons">All lessons</a></div>' +
    '</section>';
  }

  // ─────────────────────────── Sound effects ───────────────────────────
  // Made on the device with the Web Audio API (no files to download, works offline).
  var actx = null;
  function audioCtx() {
    if (!actx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(ctx, at, freq, len, type, vol, slideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(ctx.destination);
    o.start(at); o.stop(at + len + 0.02);
  }
  // correct: a bright rising two-note chime · wrong: a soft falling “bwomp”
  function sfx(kind) {
    if (state.settings.sfx === false) return 0;
    var ctx = audioCtx(); if (!ctx) return 0;
    var t = ctx.currentTime + 0.01;
    if (kind === 'right') {
      tone(ctx, t, 784, 0.16, 'sine', 0.22); tone(ctx, t, 1568, 0.12, 'sine', 0.05);          // G5 + sparkle
      tone(ctx, t + 0.11, 1175, 0.32, 'sine', 0.24); tone(ctx, t + 0.11, 2350, 0.2, 'sine', 0.05); // D6 + sparkle
      return 380;
    }
    if (kind === 'wrong') {
      tone(ctx, t, 311, 0.2, 'triangle', 0.22, 290);
      tone(ctx, t + 0.17, 233, 0.38, 'triangle', 0.22, 196);
      return 520;
    }
    if (kind === 'done') {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(ctx, t + i * 0.1, f, i === 3 ? 0.5 : 0.18, 'sine', 0.2); });
      return 800;
    }
    return 0;
  }
  // play a sound, then let the voice speak once it's finished
  function sfxThenSpeak(kind, text) {
    var wait = sfx(kind);
    if (text) setTimeout(function () { speak(text); }, wait);
  }

  // ─────────────────────────── Streak lessons (Duolingo-style) ───────────────────────────
  var SL = window.STREAK || [];
  var SL_BY_ID = {};
  SL.forEach(function (l, i) { l.n = i + 1; SL_BY_ID[l.id] = l; });
  var XP_LESSON = 10, XP_PERFECT = 5;

  function flameIcon() {
    return '<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 5 5.6 5 10.2A5 5 0 0 1 7 12c0-2 .9-3.4 2-4.5.2 1.7 1 2.7 2 3.1C11.4 7.8 10.8 4.6 12 2z"/></svg>';
  }
  function streakDays() {
    var d = state.streak.days, n = 0, t = startOfDay();
    if (!d[dayKey(t)]) t -= DAY;                 // today not done yet: the streak still counts until midnight
    while (d[dayKey(t)]) { n++; t -= DAY; }
    return n;
  }
  function streakXP() { return Object.keys(state.streak.days).reduce(function (n, k) { return n + (state.streak.days[k] || 0); }, 0); }
  function slStatus(l) {
    if (state.streak.done[l.id]) return 'done';
    var i = SL.indexOf(l);
    return i === 0 || state.streak.done[SL[i - 1].id] ? 'open' : 'locked';
  }

  function viewStreakPath() {
    var days = streakDays(), today = !!state.streak.days[dayKey()], xp = streakXP();
    var done = SL.filter(function (l) { return state.streak.done[l.id]; }).length;
    var cur = SL.find(function (l) { return slStatus(l) === 'open'; });
    var offs = [0, 48, 72, 48, 0, -48, -72, -48];
    var nodes = SL.map(function (l, i) {
      var st = slStatus(l), isCur = cur === l;
      var inner = st === 'done' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
        : st === 'locked' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>'
        : '<span>' + l.n + '</span>';
      var best = state.streak.done[l.id];
      return '<div class="sl-node-wrap" style="--off:' + offs[i % offs.length] + 'px">' +
        (isCur ? '<div class="sl-start">' + (done ? 'Next' : 'Start') + '</div>' : '') +
        '<a class="sl-node st-' + st + (isCur ? ' cur' : '') + '" href="#/streak?id=' + l.id + '" data-sl="' + l.id + '" aria-label="Lesson ' + l.n + ': ' + esc(l.lesson_title) + ' (' + (st === 'done' ? 'done' : st === 'locked' ? 'locked' : 'open') + ')">' + inner + '</a>' +
        '<div class="sl-label"><b>' + esc(l.lesson_title) + '</b><span class="ar" lang="ar">' + ar(l.title_ar) + '</span>' +
          (best ? '<span class="muted small">Best ' + best.best + '%</span>' : '') + '</div>' +
      '</div>';
    }).join('');
    view.innerHTML = '<div class="stack" style="gap:22px">' + lessonTabs('streak') +
      '<section class="sl-hero">' +
        '<div class="sl-flame' + (today ? ' lit' : '') + '">' + flameIcon() + '<b>' + days + '</b></div>' +
        '<div class="sl-hero-txt"><div class="sl-hero-title">' + (days ? days + '-day streak' : 'Start your streak') + '</div>' +
          '<div class="muted small">' + (today ? 'Done for today. Come back tomorrow to keep it going.' : days ? 'Do one lesson today to keep your streak.' : 'One short lesson a day builds a streak.') + '</div></div>' +
        '<div class="sl-xp"><b>' + xp + '</b><span class="muted small">XP</span></div>' +
      '</section>' +
      '<div class="muted small">' + SL.length + ' bite-sized lessons in standard Arabic, from complete beginner. About 3 minutes each: ' + done + ' of ' + SL.length + ' done.</div>' +
      '<div class="sl-path">' + nodes + '</div>' +
    '</div>';
    $all('[data-sl]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var l = SL_BY_ID[a.getAttribute('data-sl')];
        if (slStatus(l) === 'locked') { e.preventDefault(); toast('Finish Lesson ' + (l.n - 1) + ' first.'); }
      });
    });
  }

  // ── checking answers ──
  var MARKS_RE = new RegExp(MARK.source, 'g');
  function normAr(t) {
    return String(t).replace(MARKS_RE, '').replace(/[ـ\u200b-\u200f\u2066-\u2069\ufeff]/g, '') // tatweel + invisible marks keyboards insert.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[؟?!.,،:؛"'«»()\-—]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function editDist(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function isArabic(t) { return /[؀-ۿ]/.test(t); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function exAnswerAr(ex) { // the Arabic to read out and show after checking
    if (ex.type === 'multiple_choice') return isArabic(ex.options[ex.correct_index]) ? ex.options[ex.correct_index] : ex.arabic_context;
    if (ex.type === 'word_bank') return ex.correct_order.join(' ');
    if (ex.type === 'fill_blank') return ex.prompt.replace('___', ex.answer);
    return ex.accepted_answers[0];
  }

  // ── the player ──
  var SP = null; // { l, queue, pos, total, right, firstTry, missed, ui, phase }
  function viewStreakLesson(params) {
    var l = SL_BY_ID[params.id];
    if (!l) { location.hash = '#/lessons?tab=streak'; return; }
    if (slStatus(l) === 'locked') { toast('Finish Lesson ' + (l.n - 1) + ' first.'); location.hash = '#/lessons?tab=streak'; return; }
    SP = { kind: 'streak', l: l, queue: l.exercises.map(function (_, i) { return i; }), pos: 0, total: l.exercises.length, right: 0, missed: {}, phase: 'intro' };
    renderSL();
  }
  // grammar lessons use the same player: an explanation page first, then the practice round
  var GR = window.GRAMMAR || [], GR_BY_ID = {};
  GR.forEach(function (g, i) { g.n = i + 1; GR_BY_ID[g.id] = g; });
  function viewGrammarLesson(params) {
    var g = GR_BY_ID[params.id];
    if (!g) { location.hash = '#/lessons?tab=grammar'; return; }
    SP = { kind: 'grammar', l: g, queue: g.exercises.map(function (_, i) { return i; }), pos: 0, total: g.exercises.length, right: 0, missed: {}, phase: 'intro' };
    renderSL();
  }
  function slBack() { return SP && SP.kind === 'grammar' ? '#/lessons?tab=grammar' : '#/lessons?tab=streak'; }
  function grammarLearnHTML(g) {
    return g.sections.map(function (sec) {
      var h = '<section class="gr-sec"><h2>' + esc(sec.h) + '</h2>' + (sec.text ? '<p>' + arMixed(sec.text) + '</p>' : '');
      if (sec.table) h += '<div class="gr-table-wrap"><table class="gr-table"><thead><tr>' + sec.table.head.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        sec.table.rows.map(function (r) {
          return '<tr>' + r.map(function (c) {
            return isArabic(c) ? '<td class="ar-cell"><button class="gr-say ar" lang="ar" data-speak="' + esc(c.replace(/ـ/g, '')) + '">' + ar(c) + '</button></td>' : '<td>' + esc(c) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
      if (sec.examples) h += '<div class="gr-ex">' + sec.examples.map(function (x) {
        return '<button class="gr-exrow" data-speak="' + esc(x[0]) + '"><span class="ar" lang="ar">' + arS(x[0]) + '</span><span class="gr-extr">' + trS(x[1], x[0]) + '</span><span class="gr-exen">' + esc(x[2]) + '</span></button>';
      }).join('') + '</div>';
      return h + '</section>';
    }).join('');
  }
  function slTop() {
    var pct = SP.phase === 'intro' ? 0 : Math.round(SP.right / SP.total * 100);
    return '<div class="sl-top"><a class="sl-x" href="' + slBack() + '" aria-label="Quit the lesson">×</a>' +
      '<div class="sl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div style="width:' + pct + '%"></div></div>' +
      '<span class="sl-count muted small">' + SP.right + '/' + SP.total + '</span></div>';
  }
  function renderSL() {
    var l = SP.l;
    if (SP.phase === 'intro' && SP.kind === 'grammar') {
      view.innerHTML = '<div class="sl-player gr">' + slTop() +
        '<div class="sl-body"><div class="label">Grammar ' + l.n + ' · ' + esc(l.level) + '</div>' +
          '<h1 class="sl-title">' + esc(l.lesson_title) + ' <span class="ar" lang="ar">' + ar(l.title_ar) + '</span></h1>' +
          '<p class="muted" style="margin:0">' + esc(l.summary) + ' Tap any Arabic to hear it.</p>' +
          grammarLearnHTML(l) + '</div>' +
        '<div class="sl-foot"><button class="btn primary big sl-main" id="sl-go">Practise · ' + l.exercises.length + ' exercises</button></div></div>';
      $('#sl-go').addEventListener('click', function () { SP.phase = 'ex'; renderSL(); window.scrollTo({ top: 0 }); });
      return;
    }
    if (SP.phase === 'intro') {
      view.innerHTML = '<div class="sl-player">' + slTop() +
        '<div class="sl-body"><div class="label">Lesson ' + l.n + ' · ' + esc(l.level) + '</div>' +
          '<h1 class="sl-title">' + esc(l.lesson_title) + ' <span class="ar" lang="ar">' + ar(l.title_ar) + '</span></h1>' +
          '<p class="muted" style="margin:0">Words in this lesson. Tap one to hear it.</p>' +
          '<div class="sl-vocab">' + l.target_vocabulary.map(function (v) {
            return '<button class="sl-vword" data-speak="' + esc(v.arabic.split(' / ')[0]) + '"><span class="ar" lang="ar">' + ar(v.arabic) + '</span>' +
              '<span class="sl-vtr">' + esc(v.transliteration) + '</span><span class="sl-ven">' + esc(v.meaning) + '</span></button>';
          }).join('') + '</div></div>' +
        '<div class="sl-foot"><button class="btn primary big sl-main" id="sl-go">Start · ' + l.exercises.length + ' exercises</button></div></div>';
      $('#sl-go').addEventListener('click', function () { SP.phase = 'ex'; renderSL(); });
      return;
    }
    if (SP.phase === 'end') { renderSLEnd(); return; }

    var ex = l.exercises[SP.queue[SP.pos]];
    SP.ui = { ex: ex, sel: null, built: [], tiles: null, typed: '', checked: false };
    var body = '<div class="sl-instr">' + esc(ex.instruction) + (SP.missed[ex.id] ? ' <span class="pill sl-again">Try again</span>' : '') + '</div>';

    if (ex.type === 'multiple_choice') {
      var order = shuffle(ex.options.map(function (_, i) { return i; }));
      SP.ui.order = order;
      body += '<div class="sl-prompt">' + arMixed(ex.prompt) + '</div>';
      if (ex.arabic_context) body += '<div class="sl-context">' + speakBtn(ex.arabic_context) + '<span class="ar" lang="ar">' + arS(ex.arabic_context) + '</span></div>';
      var tags = SP.ui.tags = twinTags(ex.options) || {};
      body += '<div class="sl-options">' + order.map(function (oi, k) {
        var o = ex.options[oi];
        return '<button class="sl-opt' + (isArabic(o) ? ' is-ar' : '') + '" data-opt="' + oi + '"><span class="sl-key">' + (k + 1) + '</span>' + (tags[oi] || '') +
          (isArabic(o) ? '<span class="ar" lang="ar">' + arS(o, !!tags[oi]) + '</span>' : '<span>' + esc(o) + '</span>') + '</button>';
      }).join('') + '</div>' + (Object.keys(tags).length ? '<div class="vtag-hint muted small">Some answers only differ by a vowel, which you can’t hear at the end of a word. Look at the vowel marks.</div>' : '');
    } else if (ex.type === 'word_bank') {
      SP.ui.tiles = shuffle(ex.word_bank.map(function (w, i) { return { w: w, i: i }; }));
      body += '<div class="sl-prompt big">' + esc(ex.prompt) + '</div>' +
        '<div class="sl-built" id="sl-built" dir="rtl" aria-label="Your answer"></div>' +
        '<div class="sl-bank" id="sl-bank" dir="rtl"></div>';
    } else if (ex.type === 'fill_blank') {
      SP.ui.order = shuffle(ex.options.map(function (_, i) { return i; }));
      var ftags = SP.ui.tags = twinTags(ex.options) || {};
      var parts = ex.prompt.split('___');
      body += '<div class="sl-context fill">' + speakBtn(ex.prompt.replace('___', ex.answer), true) + '<span class="ar" lang="ar">' + ar(parts[0]) + '<span class="sl-slot" id="sl-slot">&nbsp;</span>' + ar(parts[1] || '') + '</span></div>' +
        (ex.prompt_en ? '<div class="sl-gloss muted">' + esc(ex.prompt_en) + '</div>' : '') +
        '<div class="sl-bank" dir="rtl">' + SP.ui.order.map(function (oi) {
          return '<button class="sl-tile' + (ftags[oi] ? ' has-vtag' : '') + '" data-opt="' + oi + '"><span class="ar" lang="ar">' + ar(ex.options[oi]) + '</span>' + (ftags[oi] || '') + '</button>';
        }).join('') + '</div>' + (Object.keys(ftags).length ? '<div class="vtag-hint muted small">Some words only differ by a vowel. Look at the vowel marks.</div>' : '');
    } else {
      body += '<div class="sl-prompt big">' + esc(ex.prompt) + '</div>' +
        '<textarea class="sl-input" id="sl-input" dir="rtl" lang="ar" rows="2" placeholder="اُكْتُبْ هُنَا… (write in Arabic)" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>' +
        '<div class="sl-tools">' +
          (ex.hint_transliteration ? '<button class="mb-trtoggle" id="sl-hint">Show hint</button><span class="sl-hint muted" id="sl-hinttxt" hidden>' + esc(ex.hint_transliteration) + '</span>' : '') +
          '<button class="mb-trtoggle" id="sl-totiles">No Arabic keyboard? Use word tiles</button></div>' +
        '<div id="sl-tilebox" hidden><div class="sl-built" id="sl-built" dir="rtl"></div><div class="sl-bank" id="sl-bank" dir="rtl"></div></div>';
    }
    view.innerHTML = '<div class="sl-player">' + slTop() + '<div class="sl-body" data-ex="' + SP.queue[SP.pos] + '">' + body + '</div>' +
      '<div class="sl-foot" id="sl-foot"><button class="btn primary big sl-main" id="sl-check" disabled>Check</button></div></div>';
    bindSL(ex);
    if (ex.type === 'multiple_choice' && ex.arabic_context) speak(ex.arabic_context);
  }
  function speakBtn(text, small) {
    return '<button class="btn icon-btn sl-say' + (small ? ' sm' : '') + '" data-speak="' + esc(text) + '" aria-label="Listen">' + speakerIcon() + '</button>';
  }
  function slReady(on) { var b = $('#sl-check'); if (b) b.disabled = !on; }

  function renderTiles() {
    var U = SP.ui, built = $('#sl-built'), bank = $('#sl-bank');
    built.innerHTML = U.built.map(function (t, k) { return '<button class="sl-tile in" data-k="' + k + '"><span class="ar" lang="ar">' + ar(t.w) + '</span></button>'; }).join('');
    bank.innerHTML = U.tiles.map(function (t) {
      var used = U.built.indexOf(t) > -1;
      return '<button class="sl-tile' + (used ? ' used' : '') + '" data-t="' + t.i + '"' + (used ? ' disabled aria-hidden="true"' : '') + '><span class="ar" lang="ar">' + ar(t.w) + '</span></button>';
    }).join('');
    $all('[data-k]', built).forEach(function (b) { b.addEventListener('click', function () { if (U.checked) return; U.built.splice(+b.getAttribute('data-k'), 1); renderTiles(); }); });
    $all('[data-t]', bank).forEach(function (b) {
      b.addEventListener('click', function () {
        if (U.checked) return;
        var t = U.tiles.find(function (x) { return x.i === +b.getAttribute('data-t'); });
        U.built.push(t); speak(t.w); renderTiles();
      });
    });
    slReady(U.built.length > 0);
  }
  function bindSL(ex) {
    var U = SP.ui;
    if (ex.type === 'multiple_choice') {
      $all('.sl-opt').forEach(function (b) {
        b.addEventListener('click', function () {
          if (U.checked) return;
          U.sel = +b.getAttribute('data-opt');
          $all('.sl-opt').forEach(function (x) { x.classList.toggle('sel', x === b); });
          var o = ex.options[U.sel]; if (isArabic(o) && !(U.tags || {})[U.sel]) speak(o); // look-alikes sound the same: don't mislead
          slReady(true);
        });
      });
    } else if (ex.type === 'word_bank') {
      renderTiles();
    } else if (ex.type === 'fill_blank') {
      $all('.sl-tile').forEach(function (b) {
        b.addEventListener('click', function () {
          if (U.checked) return;
          U.sel = +b.getAttribute('data-opt');
          $all('.sl-tile').forEach(function (x) { x.classList.toggle('sel', x === b); });
          $('#sl-slot').innerHTML = ar(ex.options[U.sel]); $('#sl-slot').classList.add('filled');
          slReady(true);
        });
      });
    } else {
      var inp = $('#sl-input');
      inp.addEventListener('input', function () { U.typed = inp.value; slReady(!!normAr(inp.value)); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!$('#sl-check').disabled) slCheck(); } });
      if ($('#sl-hint')) $('#sl-hint').addEventListener('click', function () { $('#sl-hinttxt').hidden = false; this.hidden = true; });
      $('#sl-totiles').addEventListener('click', function () {
        // tiles from the first accepted answer, plus a few words from this lesson as decoys
        var words = strip(ex.accepted_answers[0]).split(/\s+/); // all tiles without vowels, so none stands out
        var pool = [];
        SP.l.target_vocabulary.forEach(function (v) { v.arabic.split(' / ').forEach(function (a) { a.split(/\s+/).forEach(function (w) { w = strip(w.replace(/[؟?]/g, '')); if (w && pool.indexOf(w) === -1) pool.push(w); }); }); });
        var decoys = shuffle(pool.filter(function (w) { return words.map(normAr).indexOf(normAr(w)) === -1; })).slice(0, 3);
        U.tiles = shuffle(words.concat(decoys).map(function (w, i) { return { w: w, i: i }; }));
        U.mode = 'tiles';
        $('#sl-input').hidden = true; this.hidden = true; $('#sl-tilebox').hidden = false;
        renderTiles();
      });
      setTimeout(function () { inp.focus({ preventScroll: true }); }, 50);
    }
    $('#sl-check').addEventListener('click', slCheck);
  }

  function slCheck() {
    var U = SP.ui, ex = U.ex, ok = false;
    if (U.checked) return;
    if (ex.type === 'multiple_choice') ok = U.sel === ex.correct_index;
    else if (ex.type === 'fill_blank') ok = ex.options[U.sel] === ex.answer;
    else if (ex.type === 'word_bank') ok = normAr(U.built.map(function (t) { return t.w; }).join(' ')) === normAr(ex.correct_order.join(' '));
    else {
      var given = U.mode === 'tiles' ? U.built.map(function (t) { return t.w; }).join(' ') : U.typed;
      ok = ex.accepted_answers.some(function (a) { return normAr(a) === normAr(given); });
      // forgiving like Duolingo: a stray space inside a word, or one wrong/missing/extra letter in a longer answer
      if (!ok) {
        var g = normAr(given), gs = g.replace(/ /g, '');
        var best = ex.accepted_answers.map(function (a) { return normAr(a); }).sort(function (x, y) { return editDist(x, g) - editDist(y, g); })[0];
        if (best.replace(/ /g, '') === gs) { ok = true; U.note = 'Right! Just watch the spaces. It’s written:'; }
        else if (best.length >= 5 && editDist(best.replace(/ /g, ''), gs) === 1) { ok = true; U.note = 'Almost! Watch the spelling. It’s written:'; }
        if (U.note) U.noteAns = ex.accepted_answers.find(function (a) { return normAr(a) === best; }) || ex.accepted_answers[0];
      }
      // right answer, plus words that weren't asked for: say so, instead of a bare “Not quite”
      if (!ok) {
        var gw = normAr(given).split(' ');
        if (ex.accepted_answers.some(function (a) { var aw = normAr(a).split(' '); return gw.length > aw.length && aw.every(function (w) { return gw.indexOf(w) > -1; }); }))
          U.why = 'You have the right word, but you wrote more than was asked. Only “' + ex.prompt + '” is needed here.';
      }
    }
    U.checked = true;
    // mark the options
    if (ex.type === 'multiple_choice') $all('.sl-opt').forEach(function (b) {
      var i = +b.getAttribute('data-opt');
      if (i === ex.correct_index) b.classList.add('right'); else if (i === U.sel) b.classList.add('wrong');
      b.disabled = true;
    });
    if (ex.type === 'fill_blank') { $('#sl-slot').classList.add(ok ? 'right' : 'wrong'); $all('.sl-tile').forEach(function (b) { b.disabled = true; }); }
    if (ok) { SP.right++; } else if (!SP.missed[ex.id]) { SP.missed[ex.id] = true; }
    if (!ok) SP.queue.push(SP.queue[SP.pos]); // missed exercises come back at the end
    var arAns = exAnswerAr(ex);
    var ci = ex.type === 'fill_blank' ? ex.options.indexOf(ex.answer) : ex.correct_index;
    sfxThenSpeak(ok ? 'right' : 'wrong', arAns);
    var foot = $('#sl-foot');
    foot.className = 'sl-foot sheet ' + (ok ? 'ok' : 'no');
    foot.innerHTML = '<div class="sl-fb">' +
        '<div class="sl-fb-head">' + (ok ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + pickPraise() : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>Not quite') + '</div>' +
        (!ok ? '<div class="sl-fb-ans"><span class="small">Correct answer:</span> ' + (isArabic(arAns || '') ? '<span class="ar" lang="ar">' + arS(arAns, !!(U.tags && U.tags[ci])) + '</span>' : esc(ex.options ? ex.options[ex.correct_index] : '')) +
          (U.tags && U.tags[ci] && U.tags[U.sel] ? '<div class="vtag-cmp small">You chose ' + U.tags[U.sel] + ', the answer is ' + U.tags[ci] + '</div>' : '') + '</div>' : '') +
        (ok && U.note ? '<div class="sl-fb-note">' + esc(U.note) + ' <span class="ar" lang="ar">' + ar(U.noteAns) + '</span></div>' : '') +
        (!ok && U.why ? '<div class="sl-fb-note">' + esc(U.why) + '</div>' : '') +
        '<div class="sl-fb-exp">' + arMixed(ex.explanation) + '</div>' +
      '</div>' +
      '<button class="btn big sl-main sl-next" id="sl-next">Continue</button>';
    // in multiple choice with an English answer, show it rather than the Arabic context
    if (!ok && ex.type === 'multiple_choice' && !isArabic(ex.options[ex.correct_index])) $('.sl-fb-ans').innerHTML = '<span class="small">Correct answer:</span> ' + esc(ex.options[ex.correct_index]);
    $('#sl-next').addEventListener('click', slNext);
    $('#sl-next').focus({ preventScroll: true });
    // update the bar
    var bar = $('.sl-bar > div'); if (bar) bar.style.width = Math.round(SP.right / SP.total * 100) + '%';
    var cnt = $('.sl-count'); if (cnt) cnt.textContent = SP.right + '/' + SP.total;
  }
  var PRAISE = ['Correct!', 'Nice!', 'Great!', 'Exactly!', 'Well done!', 'Perfect!', 'أَحْسَنْتَ!'];
  function pickPraise() { var p = PRAISE[Math.floor(Math.random() * PRAISE.length)]; return isArabic(p) ? '<span class="ar" lang="ar">' + ar(p) + '</span>' : p; }
  function slNext() {
    SP.pos++;
    if (SP.right >= SP.total || SP.pos >= SP.queue.length) { SP.phase = 'end'; finishSL(); }
    renderSL();
    window.scrollTo({ top: 0 });
  }
  function finishSL() {
    var l = SP.l, mistakes = Object.keys(SP.missed).length;
    var acc = Math.round((SP.total - mistakes) / SP.total * 100);
    var xp = XP_LESSON + (mistakes ? 0 : XP_PERFECT);
    var before = streakDays(), todayBefore = !!state.streak.days[dayKey()];
    if (SP.kind === 'grammar') {
      state.streak.days[dayKey()] = (state.streak.days[dayKey()] || 0) + xp;
      var pg = state.grammar.done[l.id];
      state.grammar.done[l.id] = { at: pg ? pg.at : Date.now(), best: Math.max(pg ? pg.best : 0, acc) };
      save();
      SP.result = { xp: xp, acc: acc, mistakes: mistakes, days: streakDays(), grew: !todayBefore, before: before, added: 0 };
      return;
    }
    var wasAvail = {};
    (streakCover()[l.id] || []).forEach(function (w) { wasAvail[w.id] = isAvailable(w); });
    state.streak.days[dayKey()] = (state.streak.days[dayKey()] || 0) + xp;
    var prev = state.streak.done[l.id];
    state.streak.done[l.id] = { at: prev ? prev.at : Date.now(), best: Math.max(prev ? prev.best : 0, acc), xp: (prev ? prev.xp : 0) + xp };
    save();
    var cover = streakCover()[l.id] || [];
    var added = prev ? 0 : cover.filter(function (w) { return !wasAvail[w.id]; }).length;
    SP.result = { xp: xp, acc: acc, mistakes: mistakes, days: streakDays(), grew: !todayBefore, before: before, added: added };
  }
  function renderSLEnd() {
    sfx('done');
    var r = SP.result, l = SP.l, list = SP.kind === 'grammar' ? GR : SL, next = list[list.indexOf(l) + 1];
    var nextHref = next ? (SP.kind === 'grammar' ? '#/grammar?id=' : '#/streak?id=') + next.id : '';
    view.innerHTML = '<div class="sl-player sl-end">' +
      '<div class="sl-body center">' +
        '<div class="sl-big-flame' + (r.grew ? ' grow' : '') + '">' + flameIcon() + '<b>' + r.days + '</b></div>' +
        '<h1 class="sl-title">' + (r.grew ? (r.days === 1 ? 'Streak started!' : r.days + '-day streak!') : 'Lesson complete!') + '</h1>' +
        '<p class="muted" style="margin:0">' + (r.grew ? 'Come back tomorrow to make it ' + (r.days + 1) + '.' : 'Your streak is safe for today.') + '</p>' +
        '<div class="sl-stats">' +
          '<div><span class="muted small">XP earned</span><b>+' + r.xp + '</b></div>' +
          '<div><span class="muted small">Accuracy</span><b>' + r.acc + '%</b></div>' +
          '<div><span class="muted small">' + (r.mistakes ? 'Fixed' : 'Mistakes') + '</span><b>' + r.mistakes + '</b></div>' +
        '</div>' +
        (r.mistakes ? '' : '<div class="pill pill-done">Perfect lesson: +' + XP_PERFECT + ' bonus XP</div>') +
        (r.added ? '<p class="small" style="margin:4px 0 0">' + r.added + ' new word' + (r.added === 1 ? '' : 's') + ' added to your Words page and flashcards.</p>' : '') +
      '</div>' +
      '<div class="sl-foot">' +
        (next ? '<a class="btn primary big sl-main" href="' + nextHref + '">Next: ' + esc(next.lesson_title) + '</a>' : '') +
        '<a class="btn big sl-main" href="' + slBack() + '">' + (SP.kind === 'grammar' ? 'Back to grammar' : 'Back to the path') + '</a>' +
      '</div></div>';
  }
  document.addEventListener('keydown', function (e) {
    if ((route !== 'streak' && route !== 'grammar') || !SP || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if (e.key === 'Enter') {
      var n = $('#sl-next') || (!($('#sl-check') || {}).disabled && $('#sl-check')) || $('#sl-go');
      if (n) { e.preventDefault(); n.click(); }
    } else if (/^[1-4]$/.test(e.key)) {
      var opts = $all('.sl-opt, .sl-bank .sl-tile:not(.used)'); var b = opts[+e.key - 1];
      if (b && !b.disabled) b.click();
    }
  });

  // ─────────────────────────── Stories ───────────────────────────
  var STO = window.STORIES || [];
  var STO_BY_ID = {};
  STO.forEach(function (s, i) { s.n = i + 1; STO_BY_ID[s.id] = s; });
  var XP_STORY = 10;

  function viewStories() {
    view.innerHTML = '<div class="stack" style="gap:22px">' + lessonTabs('stories') +
      '<div class="muted small">Short stories in standard Arabic, read one sentence at a time with audio, a word-by-word breakdown and a few questions along the way. Finishing a story adds its words to your flashcards and keeps your streak going.</div>' +
      '<div class="lesson-grid">' + STO.map(function (st) {
        var d = state.stories.done[st.id];
        return '<a class="lesson-card story-card' + (d ? ' st-done' : '') + '" href="#/story?id=' + st.id + '">' +
          '<div class="lesson-top"><span class="label">Story ' + st.n + ' · ' + esc(st.level) + '</span><span class="pill' + (d ? ' pill-done' : '') + '">' + (d ? 'Read · ' + d.best + '%' : 'New') + '</span></div>' +
          '<div class="lesson-title">' + esc(st.title) + '</div>' +
          '<div class="ar lesson-ar" lang="ar">' + ar(st.title_ar) + '</div>' +
          '<div class="small muted">' + esc(st.blurb) + '</div>' +
          '<div class="small">' + st.sentences.length + ' sentences · ' + st.questions.length + ' questions</div>' +
        '</a>';
      }).join('') + '</div>' +
      '<p class="muted small" style="margin:0">More stories are on the way.</p>' +
    '</div>';
  }

  var SR = null; // reader: { st, steps, pos, ui, answered: {qi: chosenIndex}, missed: {}, tr, en }
  function viewStory(params) {
    var st = STO_BY_ID[params.id];
    if (!st) { location.hash = '#/lessons?tab=stories'; return; }
    var steps = [];
    st.sentences.forEach(function (_, i) {
      steps.push({ s: i });
      st.questions.forEach(function (q, qi) { if (q.after === i) steps.push({ q: qi }); });
    });
    SR = { st: st, steps: steps, pos: 0, answered: {}, missed: {}, open: {}, en: {},
      tr: state.settings.storyTr !== false, enAll: !!state.settings.storyEn, done: false };
    renderStory();
    speak(st.sentences[0].ar);
  }
  function storyLine(st, i) {
    var x = st.sentences[i], showEn = SR.enAll || SR.en[i];
    return '<div class="sr-line' + (SR.open[i] ? ' open' : '') + '" data-line="' + i + '">' +
      '<div class="sr-row">' + speakBtn(x.ar, true) +
        '<button class="sr-ar ar" lang="ar" data-bd="' + i + '" aria-expanded="' + !!SR.open[i] + '" title="Tap for the word-by-word breakdown">' + arS(x.ar) + '</button></div>' +
      (SR.tr ? '<div class="sr-tr">' + trS(x.tr, x.ar) + '</div>' : '') +
      (showEn ? '<div class="sr-en">' + esc(x.en) + '</div>' : '<button class="sr-reveal" data-en="' + i + '">Show translation</button>') +
      (SR.open[i] ? '<div class="bd sr-bd">' + x.p.map(function (r) {
        return '<div class="bd-row"><span class="ar" lang="ar">' + ar(r[0]) + '</span><span class="tr">' + esc(r[1]) + '</span>' +
          '<span><strong>' + esc(r[2]) + '</strong>' + (r[3] ? '<span class="note">' + arMixed(r[3]) + '</span>' : '') + '</span></div>';
      }).join('') + '</div>' : '') +
    '</div>';
  }
  function storyQuestion(st, qi) {
    var q = st.questions[qi], chosen = SR.answered[qi], solved = chosen === q.correct_index;
    var tried = SR.tried && SR.tried[qi] || [];
    return '<div class="sr-q' + (solved ? ' solved' : '') + '" data-q="' + qi + '">' +
      '<div class="sr-q-head">Question</div>' +
      '<div class="sr-q-prompt">' + esc(q.prompt) + '</div>' +
      (q.arabic_context ? '<div class="sr-q-ar ar" lang="ar">' + arS(q.arabic_context) + '</div>' : '') +
      '<div class="sl-options sr-opts">' + q.options.map(function (o, oi) {
        var cls = oi === q.correct_index && solved ? ' right' : tried.indexOf(oi) > -1 ? ' wrong' : '';
        return '<button class="sl-opt' + (isArabic(o) ? ' is-ar' : '') + cls + '" data-qo="' + oi + '"' + (solved || tried.indexOf(oi) > -1 ? ' disabled' : '') + '>' +
          (isArabic(o) ? '<span class="ar" lang="ar">' + ar(o) + '</span>' : '<span>' + esc(o) + '</span>') + '</button>';
      }).join('') + '</div>' +
      (solved ? '<div class="sr-q-exp">' + arMixed(q.explanation) + '</div>' : tried.length ? '<div class="sr-q-exp no">Not quite, try another answer.</div>' : '') +
    '</div>';
  }
  function storyStepDone(step) { return step.s != null || SR.answered[step.q] === SR.st.questions[step.q].correct_index; }
  function renderStory() {
    var st = SR.st, total = SR.steps.length;
    var pct = Math.round((SR.done ? total : SR.pos) / total * 100);
    var body = '<div class="sr-title"><div class="label">Story ' + st.n + ' · ' + esc(st.level) + '</div>' +
      '<h1 class="sl-title">' + esc(st.title) + ' <span class="ar" lang="ar">' + ar(st.title_ar) + '</span></h1></div>';
    for (var k = 0; k <= Math.min(SR.pos, total - 1); k++) {
      var step = SR.steps[k];
      body += step.s != null ? storyLine(st, step.s) : storyQuestion(st, step.q);
    }
    var cur = SR.steps[SR.pos];
    var canGo = SR.done || storyStepDone(cur);
    var foot = SR.done
      ? '<button class="btn primary big sl-main" id="sr-finish">Finish story</button>'
      : '<button class="btn primary big sl-main" id="sr-next"' + (canGo ? '' : ' disabled') + '>' + (cur.q != null && !canGo ? 'Answer to continue' : 'Continue') + '</button>';
    view.innerHTML = '<div class="sl-player sr">' +
      '<div class="sl-top"><a class="sl-x" href="#/lessons?tab=stories" aria-label="Close the story">×</a>' +
        '<div class="sl-bar"><div style="width:' + pct + '%"></div></div></div>' +
      '<div class="sr-tools">' +
        '<label class="toggle"><input type="checkbox" id="sr-tr"' + (SR.tr ? ' checked' : '') + '> Transliteration</label>' +
        '<label class="toggle"><input type="checkbox" id="sr-en"' + (SR.enAll ? ' checked' : '') + '> English</label>' +
        (state.settings.showH && st.sentences.some(function (x) { return fadeText(x.ar); }) ? vowelBtn() : '') +
      '</div>' +
      '<div class="sl-body sr-body">' + body + '</div>' +
      '<div class="sl-foot">' + foot + '</div></div>';
    bindStory();
  }
  function bindStory() {
    $('#sr-tr').addEventListener('change', function (e) { SR.tr = e.target.checked; state.settings.storyTr = SR.tr; save(); renderStory(); });
    $('#sr-en').addEventListener('change', function (e) { SR.enAll = e.target.checked; state.settings.storyEn = SR.enAll; save(); renderStory(); });
    $all('[data-bd]').forEach(function (b) { b.addEventListener('click', function (e) { if (e.target.closest('.fz')) return; var i = +b.getAttribute('data-bd'); SR.open[i] = !SR.open[i]; renderStory(); }); });
    $all('[data-en]').forEach(function (b) { b.addEventListener('click', function () { SR.en[+b.getAttribute('data-en')] = true; renderStory(); }); });
    $all('[data-qo]').forEach(function (b) {
      b.addEventListener('click', function () {
        var qi = +b.closest('[data-q]').getAttribute('data-q'), oi = +b.getAttribute('data-qo'), q = SR.st.questions[qi];
        SR.tried = SR.tried || {};
        if (oi === q.correct_index) { SR.answered[qi] = oi; sfxThenSpeak('right', isArabic(q.options[oi]) ? q.options[oi] : null); }
        else { sfx('wrong'); (SR.tried[qi] = SR.tried[qi] || []).push(oi); SR.missed[qi] = true; }
        renderStory(); scrollStoryEnd();
      });
    });
    var nx = $('#sr-next');
    if (nx) nx.addEventListener('click', function () {
      if (SR.pos >= SR.steps.length - 1) { SR.done = true; renderStory(); scrollStoryEnd(); return; }
      SR.pos++;
      var step = SR.steps[SR.pos];
      renderStory();
      if (step.s != null) speak(SR.st.sentences[step.s].ar);
      scrollStoryEnd();
    });
    var fin = $('#sr-finish');
    if (fin) fin.addEventListener('click', finishStory);
  }
  function scrollStoryEnd() {
    var items = $all('.sr-line, .sr-q'), last = items[items.length - 1];
    if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function finishStory() {
    var st = SR.st, nq = st.questions.length, missed = Object.keys(SR.missed).length;
    var acc = Math.round((nq - missed) / nq * 100);
    var prev = state.stories.done[st.id];
    var wasAvail = {};
    (streakCover()[st.id] || []).forEach(function (w) { wasAvail[w.id] = isAvailable(w); });
    var todayBefore = !!state.streak.days[dayKey()];
    state.streak.days[dayKey()] = (state.streak.days[dayKey()] || 0) + XP_STORY;
    state.stories.done[st.id] = { at: prev ? prev.at : Date.now(), best: Math.max(prev ? prev.best : 0, acc) };
    save();
    var added = prev ? 0 : (streakCover()[st.id] || []).filter(function (w) { return !wasAvail[w.id]; }).length;
    var days = streakDays();
    sfx('done');
    view.innerHTML = '<div class="sl-player sl-end">' +
      '<div class="sl-body center">' +
        '<div class="sl-big-flame' + (!todayBefore ? ' grow' : '') + '">' + flameIcon() + '<b>' + days + '</b></div>' +
        '<h1 class="sl-title">Story complete!</h1>' +
        '<p class="muted" style="margin:0">' + (!todayBefore ? (days === 1 ? 'Your streak has started.' : days + '-day streak!') : 'Your streak is safe for today.') + '</p>' +
        '<div class="sl-stats">' +
          '<div><span class="muted small">XP earned</span><b>+' + XP_STORY + '</b></div>' +
          '<div><span class="muted small">Questions</span><b>' + (nq - missed) + '/' + nq + '</b></div>' +
          '<div><span class="muted small">Sentences</span><b>' + st.sentences.length + '</b></div>' +
        '</div>' +
        (added ? '<p class="small" style="margin:4px 0 0">' + added + ' new word' + (added === 1 ? '' : 's') + ' added to your Words page and flashcards.</p>' : '') +
      '</div>' +
      '<div class="sl-foot">' +
        '<a class="btn primary big sl-main" href="#/lessons?tab=stories">Back to stories</a>' +
        '<a class="btn big sl-main" href="#/story?id=' + st.id + '" id="sr-again">Read it again</a>' +
      '</div></div>';
    $('#sr-again').addEventListener('click', function (e) { e.preventDefault(); viewStory({ id: st.id }); });
  }

  function viewGrammarList() {
    var done = GR.filter(function (g) { return state.grammar.done[g.id]; }).length;
    view.innerHTML = '<div class="stack" style="gap:22px">' + lessonTabs('grammar') +
      '<div class="muted small">One rule per lesson: a short explanation with tables and examples you can listen to, then a practice round. ' + done + ' of ' + GR.length + ' done. Open any of them, in any order.</div>' +
      '<div class="gr-list">' + GR.map(function (g) {
        var d = state.grammar.done[g.id];
        return '<a class="gr-card' + (d ? ' done' : '') + '" href="#/grammar?id=' + g.id + '">' +
          '<span class="gr-num">' + (d ? '✓' : g.n) + '</span>' +
          '<span class="gr-txt"><b>' + esc(g.lesson_title) + '</b><span class="muted small">' + esc(g.summary) + '</span></span>' +
          '<span class="gr-ar ar" lang="ar">' + ar(g.title_ar) + '</span>' +
        '</a>';
      }).join('') + '</div>' +
      '<p class="muted small" style="margin:0">Coming next: “of” (the iḍāfa construction), plurals, roots and patterns, and questions.</p>' +
    '</div>';
  }
  // ─────────────────────────── Focus learning ───────────────────────────
  // Questions people ask you, with your own answers to memorise, in circles that widen out from you.
  // Practice: hear the question, say your answer aloud, reveal it, rate yourself; spaced like a Leitner box.
  var FOC = window.FOCUS || [];
  var FOC_BY_ID = {};
  FOC.forEach(function (c) { FOC_BY_ID[c.id] = c; });
  var FOC_GAPS = [0, 1, 3, 7, 14, 30, 60];      // days until the card comes back, by box
  var XP_FOCUS = 10, FOC_SESSION = 8;
  function focCard(id) { return state.focus.cards[id]; }
  function focDue(c) { return c.cards.filter(function (k) { var s = focCard(k.id); return s && s.due <= Date.now(); }); }
  function focNew(c) { return c.cards.filter(function (k) { return !focCard(k.id); }); }
  function focKnown(c) { return c.cards.filter(function (k) { var s = focCard(k.id); return s && s.box >= 3; }).length; }
  function focLen() { return state.settings.focusLen === 'short' ? 'short' : 'long'; }

  function focusRings(active) {
    // four concentric rings, “me” in the middle
    var R = [44, 82, 120, 158], cx = 170, cy = 170;
    var out = '<svg class="fc-rings" viewBox="0 0 340 340" role="img" aria-label="Four circles: me, my day, what I like, everything else">';
    for (var i = 3; i >= 0; i--) {
      var c = FOC[i], on = c && c.cards.length, cls = 'fc-ring r' + (i + 1) + (on ? ' on' : '') + (active === (c && c.id) ? ' sel' : '');
      out += '<circle class="' + cls + '" cx="' + cx + '" cy="' + cy + '" r="' + R[i] + '"/>';
    }
    out += '<text class="fc-rt me" x="170" y="166" text-anchor="middle">' + esc(FOC[0].title_ar ? strip(FOC[0].title_ar) : 'Me') + '</text>' +
      '<text class="fc-rl me" x="170" y="186" text-anchor="middle">Me</text>';
    [[1, 'My day'], [2, 'What I like'], [3, 'Everything else']].forEach(function (x) {
      out += '<text class="fc-rl" x="170" y="' + (cy - R[x[0]] + 22) + '" text-anchor="middle">' + x[1] + '</text>';
    });
    return out + '</svg>';
  }
  function viewFocusList() {
    view.innerHTML = '<div class="stack" style="gap:22px">' + lessonTabs('focus') +
      '<div class="muted small">The questions people ask you, with your own answers to learn by heart. It starts with you at the centre and widens out, one circle at a time.</div>' +
      '<div class="fc-hero">' + focusRings() + '</div>' +
      '<div class="fc-list">' + FOC.map(function (c) {
        if (!c.cards.length) return '<div class="fc-circle soon"><span class="fc-n">' + c.n + '</span><span class="fc-txt"><b>' + esc(c.title) +
          '</b><span class="muted small">' + esc(c.blurb) + '</span></span><span class="pill">Coming next</span></div>';
        var due = focDue(c).length, nw = focNew(c).length, known = focKnown(c);
        return '<a class="fc-circle" href="#/focus?id=' + c.id + '"><span class="fc-n">' + c.n + '</span>' +
          '<span class="fc-txt"><b>' + esc(c.title) + ' <span class="ar" lang="ar">' + ar(c.title_ar) + '</span></b>' +
          '<span class="muted small">' + esc(c.blurb) + '</span>' +
          '<span class="small">' + c.cards.length + ' questions · ' + known + ' known' + (due ? ' · ' + due + ' to review' : nw < c.cards.length && nw ? ' · ' + nw + ' new' : '') + '</span></span>' +
          '<span class="fc-go">›</span></a>';
      }).join('') + '</div></div>';
  }

  var FV = { open: {}, bd: {}, show: {} };      // circle page: which answers are open
  function focAnswer(k, len) {
    var x = k[len];
    return '<div class="fc-ans">' +
      '<div class="fc-ans-row">' + speakBtn(x.ar, true) + '<div class="ar fc-ar" lang="ar">' + arS(x.ar) + '</div></div>' +
      '<div class="fc-tr">' + trS(x.tr, x.ar) + '</div><div class="fc-en">' + esc(x.en) + '</div></div>';
  }
  function focBreakdown(k) {
    return '<div class="bd fc-bd">' + k.long.p.map(function (r) {
      return '<div class="bd-row"><span class="ar" lang="ar">' + ar(r[0]) + '</span><span class="tr">' + esc(r[1]) + '</span>' +
        '<span><strong>' + esc(r[2]) + '</strong>' + (r[3] ? '<span class="note">' + arMixed(r[3]) + '</span>' : '') + '</span></div>';
    }).join('') + '</div>';
  }
  function viewFocus(params) {
    var c = FOC_BY_ID[params.id];
    if (!c || !c.cards.length) { location.hash = '#/lessons?tab=focus'; return; }
    if (params.mode === 'practice') { startFocusPractice(c); return; }
    var wasAvail = {};
    if (!state.focus.opened[c.id]) {
      (streakCover()[c.id] || []).forEach(function (w) { wasAvail[w.id] = isAvailable(w); });
      state.focus.opened[c.id] = Date.now(); save();
      var added = (streakCover()[c.id] || []).filter(function (w) { return !wasAvail[w.id]; }).length;
      if (added) toastMsg(added + ' new words added to your Words page and flashcards.');
    }
    renderFocus(c);
  }
  function renderFocus(c) {
    var len = focLen(), due = focDue(c).length, nw = focNew(c).length;
    var todo = Math.min(FOC_SESSION, due + nw);
    view.innerHTML = '<div class="stack fc-page" style="gap:18px">' +
      '<a class="back" href="#/lessons?tab=focus">← Focus</a>' +
      '<div class="cat-head"><div><div class="label">Circle ' + c.n + '</div><h1>' + esc(c.title) + ' <span class="ar" lang="ar">' + ar(c.title_ar) + '</span></h1>' +
        '<div class="muted small">' + c.cards.length + ' questions · ' + focKnown(c) + ' known · ' + (due ? due + ' to review' : nw ? nw + ' not practised yet' : 'nothing due today') + '</div></div>' +
        '<a class="btn primary" href="#/focus?id=' + c.id + '&mode=practice">' + (todo ? 'Practise ' + todo : 'Practise all') + '</a></div>' +
      '<div class="fc-tools"><div class="seg seg2" role="tablist" aria-label="Answer length">' +
        '<button role="tab" data-len="short" aria-selected="' + (len === 'short') + '">Short answers</button>' +
        '<button role="tab" data-len="long" aria-selected="' + (len === 'long') + '">Long answers</button></div>' +
        (state.settings.showH ? vowelBtn() : '') + '</div>' +
      '<div class="fc-cards">' + c.cards.map(function (k, i) {
        var s = focCard(k.id), lvl = !s ? '' : s.box >= 3 ? ' known' : ' learning';
        return '<div class="fc-card' + lvl + '" data-k="' + k.id + '">' +
          '<div class="fc-q-row"><span class="fc-qn">' + (i + 1) + '</span>' + speakBtn(k.q.ar, true) +
            '<div class="fc-q"><div class="ar fc-qar" lang="ar">' + arS(k.q.ar) + '</div><div class="fc-tr">' + trS(k.q.tr, k.q.ar) + '</div><div class="muted small">' + esc(k.q.en) + '</div></div></div>' +
          (FV.show[k.id] ? focAnswer(k, len) +
            (k.note ? '<div class="fc-note">' + esc(k.note) + '</div>' : '') +
            '<button class="sr-reveal" data-fbd="' + k.id + '">' + (FV.bd[k.id] ? 'Hide' : 'Word by word') + ' (long answer)</button>' +
            (FV.bd[k.id] ? focBreakdown(k) : '')
          : '<button class="btn fc-show" data-fshow="' + k.id + '">Show my answer</button>') +
        '</div>';
      }).join('') + '</div>' +
      '<p class="muted small" style="margin:0">Tip: cover the answer, say it out loud, then check. Practice mode does this for you and brings each question back when you’re about to forget it.</p>' +
    '</div>';
    $all('[data-len]').forEach(function (b) { b.addEventListener('click', function () { state.settings.focusLen = b.getAttribute('data-len'); save(); renderFocus(c); }); });
    $all('[data-fshow]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-fshow'); FV.show[id] = true; renderFocus(c); var k = c.cards.find(function (x) { return x.id === id; }); speak(k[focLen()].ar); }); });
    $all('[data-fbd]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-fbd'); FV.bd[id] = !FV.bd[id]; renderFocus(c); }); });
  }
  function toastMsg(t) {
    var el = document.createElement('div'); el.className = 'fc-toast'; el.textContent = t;
    document.body.appendChild(el); setTimeout(function () { el.classList.add('out'); }, 2600); setTimeout(function () { el.remove(); }, 3200);
  }

  var FP = null; // practice: { c, queue: [card], pos, revealed, again: {}, n, rated: {knew, almost, not} }
  function startFocusPractice(c) {
    if (!state.focus.opened[c.id]) { state.focus.opened[c.id] = Date.now(); save(); }
    var due = focDue(c).sort(function (a, b) { return focCard(a.id).due - focCard(b.id).due; });
    var q = due.concat(focNew(c)).slice(0, FOC_SESSION);
    if (!q.length) q = c.cards.slice().sort(function () { return Math.random() - 0.5; }).slice(0, FOC_SESSION); // nothing due: free review
    FP = { c: c, queue: q, pos: 0, revealed: false, total: q.length, done: 0, score: { knew: 0, almost: 0, not: 0 }, seen: {} };
    renderFP(); speak(q[0].q.ar);
  }
  function renderFP() {
    var c = FP.c, k = FP.queue[FP.pos], len = focLen();
    var pct = Math.round(FP.done / FP.total * 100);
    var body = '<div class="label">Circle ' + c.n + ' · ' + esc(c.title) + '</div>' +
      '<div class="fp-q">' + speakBtn(k.q.ar) + '<div><div class="ar fp-qar" lang="ar">' + arS(k.q.ar) + '</div>' +
        '<div class="fc-tr">' + trS(k.q.tr, k.q.ar) + '</div><div class="muted small">' + esc(k.q.en) + '</div></div></div>';
    if (!FP.revealed) {
      body += '<div class="fp-hint">Answer out loud' + (len === 'long' ? ', with as much detail as you can' : '') + '. Then check.</div>';
    } else {
      body += '<div class="label" style="margin-top:6px">' + (len === 'long' ? 'Your long answer' : 'Your short answer') + '</div>' + focAnswer(k, len) +
        (k.note ? '<div class="fc-note">' + esc(k.note) + '</div>' : '');
    }
    var foot = !FP.revealed
      ? '<button class="btn primary big sl-main" id="fp-reveal">Show the answer</button>'
      : '<div class="fp-rate">' +
          '<button class="btn big fp-not" data-rate="not">Not yet</button>' +
          '<button class="btn big fp-almost" data-rate="almost">Almost</button>' +
          '<button class="btn primary big fp-knew" data-rate="knew">I knew it</button></div>';
    view.innerHTML = '<div class="sl-player fp">' +
      '<div class="sl-top"><a class="sl-x" href="#/focus?id=' + c.id + '" aria-label="Stop practising">×</a>' +
        '<div class="sl-bar"><div style="width:' + pct + '%"></div></div></div>' +
      '<div class="sr-tools"><div class="seg seg2" role="tablist" aria-label="Answer length">' +
        '<button role="tab" data-len="short" aria-selected="' + (len === 'short') + '">Short</button>' +
        '<button role="tab" data-len="long" aria-selected="' + (len === 'long') + '">Long</button></div>' +
        (state.settings.showH ? vowelBtn() : '') + '</div>' +
      '<div class="sl-body fp-body" data-k="' + k.id + '">' + body + '</div>' +
      '<div class="sl-foot">' + foot + '</div></div>';
    $all('[data-len]').forEach(function (b) { b.addEventListener('click', function () { state.settings.focusLen = b.getAttribute('data-len'); save(); renderFP(); }); });
    var rv = $('#fp-reveal');
    if (rv) rv.addEventListener('click', function () { FP.revealed = true; renderFP(); speak(k[focLen()].ar); });
    $all('[data-rate]').forEach(function (b) { b.addEventListener('click', function () { rateFP(b.getAttribute('data-rate')); }); });
  }
  function rateFP(r) {
    var k = FP.queue[FP.pos], s = focCard(k.id) || { box: 0 }, now = Date.now();
    var first = !FP.seen[k.id]; FP.seen[k.id] = true;
    if (first) FP.score[r]++;
    if (r === 'knew') s.box = Math.min(FOC_GAPS.length - 1, (s.box || 0) + 1);
    else if (r === 'not') s.box = 0;
    else s.box = Math.max(1, s.box || 0);
    s.due = startOfDay() + FOC_GAPS[s.box] * DAY;
    s.last = now;
    state.focus.cards[k.id] = s; save();
    if (r === 'knew') sfx('right'); else if (r === 'not') sfx('wrong');
    FP.requeued = FP.requeued || {};
    if (r === 'not' && !FP.requeued[k.id]) { FP.requeued[k.id] = true; FP.queue.push(k); FP.total++; } // once more at the end
    FP.done++; FP.pos++; FP.revealed = false;
    if (FP.pos >= FP.queue.length) { finishFP(); return; }
    renderFP(); speak(FP.queue[FP.pos].q.ar);
  }
  function finishFP() {
    var c = FP.c, todayBefore = !!state.streak.days[dayKey()];
    state.streak.days[dayKey()] = (state.streak.days[dayKey()] || 0) + XP_FOCUS;
    save(); sfx('done');
    var days = streakDays(), sc = FP.score;
    view.innerHTML = '<div class="sl-player sl-end">' +
      '<div class="sl-body center">' +
        '<div class="sl-big-flame' + (!todayBefore ? ' grow' : '') + '">' + flameIcon() + '<b>' + days + '</b></div>' +
        '<h1 class="sl-title">Practice done!</h1>' +
        '<p class="muted" style="margin:0">' + (!todayBefore ? (days === 1 ? 'Your streak has started.' : days + '-day streak!') : 'Your streak is safe for today.') + '</p>' +
        '<div class="sl-stats">' +
          '<div><span class="muted small">XP earned</span><b>+' + XP_FOCUS + '</b></div>' +
          '<div><span class="muted small">Knew it</span><b>' + sc.knew + '</b></div>' +
          '<div><span class="muted small">To work on</span><b>' + (sc.almost + sc.not) + '</b></div>' +
        '</div>' +
        '<p class="small muted" style="margin:4px 0 0">' + focKnown(c) + ' of ' + c.cards.length + ' answers known. Each question comes back just before you’d forget it.</p>' +
      '</div>' +
      '<div class="sl-foot">' +
        '<a class="btn primary big sl-main" href="#/focus?id=' + c.id + '">Back to the questions</a>' +
        '<a class="btn big sl-main" href="#/focus?id=' + c.id + '&mode=practice" id="fp-again">Practise again</a>' +
      '</div></div>';
    $('#fp-again').addEventListener('click', function (e) { e.preventDefault(); startFocusPractice(c); });
  }

  function lessonTabs(tab) {
    return '<div class="seg" role="tablist">' +
      '<a role="tab" href="#/lessons?tab=dialogues" aria-selected="' + (tab === 'dialogues') + '">Dialogues</a>' +
      '<a role="tab" href="#/lessons?tab=streak" aria-selected="' + (tab === 'streak') + '">' + flameIcon() + ' Streak</a>' +
      '<a role="tab" href="#/lessons?tab=stories" aria-selected="' + (tab === 'stories') + '">Stories</a>' +
      '<a role="tab" href="#/lessons?tab=grammar" aria-selected="' + (tab === 'grammar') + '">Grammar</a>' +
      '<a role="tab" href="#/lessons?tab=focus" aria-selected="' + (tab === 'focus') + '">Focus</a></div>';
  }
  function viewLessons(params) {
    var tab = params && params.tab || state.settings.lessonTab || 'streak';
    if (['dialogues', 'streak', 'stories', 'grammar', 'focus'].indexOf(tab) === -1) tab = 'streak';
    if (state.settings.lessonTab !== tab) { state.settings.lessonTab = tab; save(); }
    if (tab === 'streak') { viewStreakPath(); return; }
    if (tab === 'stories') { viewStories(); return; }
    if (tab === 'grammar') { viewGrammarList(); return; }
    if (tab === 'focus') { viewFocusList(); return; }
    var done = LESSONS.filter(function (l) { return state.lessons.done[l.id]; }).length;
    var nx = nextLesson();
    view.innerHTML = '<div class="stack" style="gap:28px">' + lessonTabs('dialogues') +
      '<div class="hello"><div><div class="muted small" style="max-width:520px">Beginner conversation. Short dialogues starring you. A lesson’s new words join your flashcards and the Words page as soon as you open it.</div></div>' +
        (nx ? '<a class="btn primary big" href="#/lesson?id=' + nx.id + '">' + (lessonStatus(nx) === 'open' ? 'Continue' : 'Start') + ' Lesson ' + nx.n + '</a>' : '') + '</div>' +
      '<div><div class="small muted" style="margin-bottom:6px">' + done + ' of ' + LESSONS.length + ' lessons done</div>' +
        '<div class="bar" role="img" aria-label="' + done + ' of ' + LESSONS.length + ' lessons done"><div style="width:' + (done / LESSONS.length * 100) + '%"></div></div></div>' +
      '<div class="lesson-grid">' + LESSONS.map(function (l) {
        var st = lessonStatus(l);
        return '<a class="lesson-card st-' + st + '" href="#/lesson?id=' + l.id + '">' +
          '<div class="lesson-top"><span class="label">Lesson ' + l.n + '</span><span class="pill' + (st === 'done' ? ' pill-done' : '') + '">' + lessonStatusLabel(l) + '</span></div>' +
          '<div class="lesson-title">' + esc(l.title) + '</div>' +
          '<div class="ar lesson-ar" lang="ar">' + ar(l.titleAr) + '</div>' +
          '<div class="small muted">' + esc(l.goal) + '</div>' +
          '<div class="small">' + l.lines.length + ' lines · ' + l.words.length + ' new words</div>' +
        '</a>';
      }).join('') + '</div>' +
    '</div>';
  }

  function viewLesson(params) {
    var l = LESSON_BY_ID[params.id] || LESSONS[0];
    if (!l) { location.hash = '#/lessons'; return; }
    if (!state.lessons.opened[l.id]) {
      state.lessons.opened[l.id] = Date.now();
      save();
      var added = l.words.filter(function (x) { return !(BY_ID[x.id] && BY_ID[x.id].always); }).length;
      if (added) toast(added + ' new words added to your flashcards and the Words page.');
    }
    renderLesson(l);
  }

  function renderLesson(l) {
    var U = lessonUI[l.id] || (lessonUI[l.id] = { role: false, tr: true, en: true, shown: {} });
    var idx = LESSONS.indexOf(l), prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
    var lines = l.lines.map(function (ln, i) {
      var me = ln.who === 'A', who = l.cast[ln.who];
      var hidden = U.role && me && !U.shown[i];
      var rows = ln.p.map(function (r) {
        return '<div class="bd-row"><span class="ar" lang="ar">' + ar(r[0]) + '</span><span class="tr">' + esc(r[1]) + '</span>' +
          '<span><strong>' + esc(r[2]) + '</strong>' + (r[3] ? '<span class="note">' + arMixed(r[3]) + '</span>' : '') + '</span></div>';
      }).join('');
      return '<div class="dl ' + (me ? 'me' : 'them') + '">' +
        '<div class="dl-who"><span class="ar" lang="ar">' + ar(who.ar) + '</span> <span class="small muted">' + esc(me ? 'you' : who.en) + '</span></div>' +
        '<div class="dl-bubble">' +
        (hidden
          ? '<div class="dl-prompt"><span class="label">Your turn — say it in Arabic</span><div class="dl-prompt-en">' + esc(ln.en) + '</div>' +
            '<button class="btn" data-showline="' + i + '">Show the answer</button></div>'
          : '<div class="ar dl-ar" lang="ar">' + arS(ln.ar) + '</div>' +
            (U.tr ? '<div class="dl-tr">' + trS(ln.tr, ln.ar) + '</div>' : '') +
            (U.en ? '<div class="dl-en">' + esc(ln.en) + '</div>' : '') +
            '<div class="dl-actions"><button class="btn dl-listen" data-speakline="' + i + '" aria-label="Listen to this line">' + speakerIcon() + '</button>' +
            '<details class="dl-details"><summary>Breakdown</summary><div class="breakdown">' + rows + '</div></details></div>') +
        '</div></div>';
    }).join('');

    var words = l.words.map(function (x) {
      var w = BY_ID[x.id];
      return '<button class="witem" data-word="' + w.id + '"><span style="display:flex;align-items:center;gap:10px"><i class="dot ' + wordStatus(w) + '" aria-hidden="true"></i><span class="en">' + esc(w.en) + '</span></span>' +
        '<span class="ar" lang="ar">' + arW(w) + '</span></button>';
    }).join('');

    view.innerHTML = '<div class="narrow stack" style="gap:24px">' +
      '<a class="small muted" href="#/lessons">← All lessons</a>' +
      '<div><div class="muted small">Lesson ' + l.n + ' of ' + LESSONS.length + ' · beginner</div>' +
        '<h1 class="greet" style="margin:2px 0 4px"><span>' + esc(l.title) + '</span><span class="ar" lang="ar">' + ar(l.titleAr) + '</span></h1>' +
        '<div class="muted">' + esc(l.goal) + '</div></div>' +
      '<div class="dl-tools">' +
        '<button class="btn primary" id="play-all">' + speakerIcon() + ' Listen to the dialogue</button>' +
        '<button class="btn" id="role" aria-pressed="' + U.role + '">' + (U.role ? 'Show all lines' : 'Play my part') + '</button>' +
        (state.settings.showH && l.lines.some(function (ln) { return fadeText(ln.ar); }) ? vowelBtn() : '') +
        '<label class="toggle"><input type="checkbox" id="tg-tr"' + (U.tr ? ' checked' : '') + '> Transliteration</label>' +
        '<label class="toggle"><input type="checkbox" id="tg-en"' + (U.en ? ' checked' : '') + '> English</label>' +
      '</div>' +
      (U.role ? '<div class="lv-tip">Your lines are hidden. Read the English, say it out loud in Arabic, then press “Show the answer” to check and hear it.</div>' : '') +
      '<section class="dialogue">' + lines + '</section>' +
      '<section class="panel"><h2>Good to know</h2><ul class="notes">' + l.notes.map(function (n) { return '<li>' + arMixed(n) + '</li>'; }).join('') + '</ul></section>' +
      '<section class="panel"><h2>New words in this lesson</h2>' +
        '<p class="muted small" style="margin:-6px 0 14px">Added to your flashcards and to their themes on the Words page. They come in before other new words, ' + state.settings.newPerDay + ' a day.</p>' +
        '<div class="wlist">' + words + '</div></section>' +
      '<div class="lesson-end">' +
        (state.lessons.done[l.id] ? '<span class="pill pill-done">Lesson done ✓</span>' : '<button class="btn primary big" id="mark-done">Mark lesson as done</button>') +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          (prev ? '<a class="btn" href="#/lesson?id=' + prev.id + '">← Lesson ' + prev.n + '</a>' : '') +
          (next ? '<a class="btn" href="#/lesson?id=' + next.id + '">Lesson ' + next.n + ' →</a>' : '') +
        '</div></div>' +
    '</div>';

    $('#play-all').addEventListener('click', function () { speakLines(l.lines.map(function (ln) { return { text: ln.ar, who: ln.who }; })); });
    $('#role').addEventListener('click', function () { U.role = !U.role; U.shown = {}; renderLesson(l); });
    $('#tg-tr').addEventListener('change', function (e) { U.tr = e.target.checked; renderLesson(l); });
    $('#tg-en').addEventListener('change', function (e) { U.en = e.target.checked; renderLesson(l); });
    $all('[data-speakline]').forEach(function (b) {
      b.addEventListener('click', function () { var ln = l.lines[+b.getAttribute('data-speakline')]; speakLines([{ text: ln.ar, who: ln.who }]); });
    });
    $all('[data-showline]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-showline');
        U.shown[i] = true; renderLesson(l);
        speakLines([{ text: l.lines[i].ar, who: 'A' }]);
      });
    });
    $all('[data-word]').forEach(function (b) { b.addEventListener('click', function () { openWord(BY_ID[b.getAttribute('data-word')]); }); });
    var md = $('#mark-done');
    if (md) md.addEventListener('click', function () {
      state.lessons.done[l.id] = Date.now(); save();
      toast('Lesson ' + l.n + ' done!');
      renderLesson(l);
    });
  }

  // ─────────────────────────── Levantine (spoken) ───────────────────────────
  // Sentence cards built on the core words. Stored in state.lv, so they never count toward the word count / city.
  // A new sentence is first shown Levantine → English (understand it); once passed, the "say it" card
  // (English → Levantine, out loud) joins the deck.
  var LV = window.LEVANTINE || [];
  var LV_BY_ID = {};
  LV.forEach(function (x) { LV_BY_ID[x.id] = x; });
  var LV_NEW_ORDER = NEW_ORDER.filter(function (w) { return LV_BY_ID[w.id]; }).map(function (w) { return LV_BY_ID[w.id]; });
  function lvTheme(x) { return BY_ID[x.id] ? BY_ID[x.id].theme : ''; }
  function lvCard(key) { return state.lv.cards[key]; }
  function lvStarted(x) { return !!(lvCard(x.id + ':ar') || lvCard(x.id + ':en')); }
  function lvStatus(x) {
    var a = lvCard(x.id + ':ar'), e = lvCard(x.id + ':en');
    if (!a && !e) return 'new';
    return a && e && a.interval >= LEARNED_DAYS && e.interval >= LEARNED_DAYS ? 'learned' : 'learning';
  }
  function lvIntroducedToday() { return state.lv.introduced[dayKey()] || 0; }
  function lvNewLeft() { return Math.min(Math.max(0, state.settings.lvNewPerDay - lvIntroducedToday()), LV.filter(function (x) { return !lvStarted(x); }).length); }
  function lvCountDue() {
    var end = startOfDay() + DAY, n = 0;
    Object.keys(state.lv.cards).forEach(function (k) { if (state.lv.cards[k].due < end) n++; });
    LV.forEach(function (x) { if (lvCard(x.id + ':ar') && !lvCard(x.id + ':en')) n++; });
    return n;
  }
  function lvBuildQueue(opts) {
    opts = opts || {};
    var now = Date.now(), due = [];
    var pool = opts.theme ? LV.filter(function (x) { return lvTheme(x) === opts.theme; }) : LV;
    pool.forEach(function (x) {
      ['ar', 'en'].forEach(function (d) {
        var key = x.id + ':' + d, c = lvCard(key);
        if (c && c.due <= now) due.push(key);
        if (!c && d === 'en' && lvCard(x.id + ':ar')) due.push(key); // "say it" opens once understood
      });
    });
    var newLimit = opts.extraNew != null ? opts.extraNew : Math.max(0, state.settings.lvNewPerDay - lvIntroducedToday());
    var order = opts.theme ? pool : LV_NEW_ORDER;
    var fresh = order.filter(function (x) { return !lvStarted(x); }).slice(0, newLimit).map(function (x) { return x.id + ':ar'; });
    var q = shuffle(due);
    fresh.forEach(function (k, i) { q.splice(Math.min(q.length, Math.floor(q.length / 2) + i * 2), 0, k); });
    return q;
  }

  // ── record yourself (speaking practice) ──
  var rec = { mr: null, chunks: [], url: null };
  function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
  function stopRecording() { if (rec.mr && rec.mr.state === 'recording') rec.mr.stop(); }
  function toggleRecording() {
    if (rec.mr && rec.mr.state === 'recording') { rec.mr.stop(); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mr = new MediaRecorder(stream);
      rec.mr = mr; rec.chunks = [];
      mr.ondataavailable = function (e) { if (e.data && e.data.size) rec.chunks.push(e.data); };
      mr.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (rec.url) URL.revokeObjectURL(rec.url);
        rec.url = URL.createObjectURL(new Blob(rec.chunks, { type: mr.mimeType || 'audio/webm' }));
        var btn = $('#rec-btn'), player = $('#rec-player');
        if (btn) { btn.classList.remove('recording'); btn.innerHTML = micIcon() + ' Record again'; }
        if (player) { player.src = rec.url; player.hidden = false; player.play().catch(function () {}); }
      };
      mr.start();
      var btn = $('#rec-btn');
      if (btn) { btn.classList.add('recording'); btn.innerHTML = '<i class="rec-dot" aria-hidden="true"></i> Stop'; }
    }).catch(function () { toast('Microphone not available. Allow it in your browser to record yourself.'); });
  }
  function micIcon() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
  }
  document.addEventListener('click', function (e) { if (e.target.closest('#rec-btn')) toggleRecording(); });

  function lvSpeakBtn(text, label) {
    return '<button class="btn icon-btn" data-speak="' + esc(text) + '" data-voice="lv" aria-label="' + esc(label) + '">' + speakerIcon() + ' ' + esc(label) + '</button>';
  }
  function lvDetailsHTML(x, withRecorder) {
    var msa = BY_ID[x.id];
    var rows = x.p.map(function (r) {
      return '<div class="bd-row"><span class="ar" lang="ar">' + ar(r[0]) + '</span>' +
        '<span class="tr">' + esc(r[1]) + '</span>' +
        '<span><strong>' + esc(r[2]) + '</strong>' + (r[3] ? '<span class="note">' + arMixed(r[3]) + '</span>' : '') + '</span></div>';
    }).join('');
    return '' +
      '<div class="head">' +
        '<div class="ar lv-sentence" lang="apc">' + ar(x.s.ar) + '</div>' +
        '<div class="translit">' + esc(x.s.tr) + '</div>' +
        '<div class="meaning lv-meaning">' + esc(x.s.en) + '</div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">' +
          lvSpeakBtn(x.s.ar, 'Listen') +
          (withRecorder && canRecord() ? '<button class="btn rec" id="rec-btn">' + micIcon() + ' Record yourself</button>' : '') +
        '</div>' +
        (withRecorder ? '<audio id="rec-player" controls hidden></audio>' : '') +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="lv-key">' +
        '<div class="lv-key-item"><span class="label">Key word</span><span class="ar" lang="apc">' + ar(x.w[0]) + '</span><span><em>' + esc(x.w[1]) + '</em> · ' + esc(x.w[2]) + '</span></div>' +
        (msa ? '<div class="lv-key-item"><span class="label">In standard Arabic</span><span class="ar" lang="ar">' + ar(msa.ar) + '</span><span><em>' + esc(msa.tr) + '</em> · ' + esc(msa.en) + '</span></div>' : '') +
      '</div>' +
      (x.tip ? '<div class="lv-tip">' + arMixed(x.tip) + '</div>' : '') +
      '<div class="stack" style="gap:10px">' +
        '<div class="label">Breakdown</div>' +
        '<div class="breakdown">' + rows + '</div>' +
      '</div>';
  }

  function lvDashboardHTML() {
    if (!LV.length) return '';
    var learned = LV.filter(function (x) { return lvStatus(x) === 'learned'; }).length;
    var due = lvCountDue(), fresh = lvNewLeft();
    return '<section class="panel lv-panel">' +
      '<div><h2 style="margin:0 0 4px">Levantine · speaking</h2>' +
      '<div class="muted small">' + learned + ' of ' + LV.length + ' sentences learned · ' + due + ' due' + (fresh ? ' · ' + fresh + ' new' : '') + ' · not counted in your city</div></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn primary" href="#/lvstudy">Practise speaking</a><a class="btn" href="#/levantine">All sentences</a></div>' +
    '</section>';
  }

  function viewLevantine() {
    var learned = LV.filter(function (x) { return lvStatus(x) === 'learned'; }).length;
    var started = LV.filter(lvStarted).length;
    var due = lvCountDue(), fresh = lvNewLeft();
    var startLabel = due + fresh === 0 ? 'Nothing due — practise anyway' : 'Start session · ' + due + ' due' + (fresh ? ' · ' + fresh + ' new' : '');
    if (!arVoice) pickVoice();
    var groups = THEMES.map(function (t) {
      var xs = LV.filter(function (x) { return lvTheme(x) === t.id; });
      if (!xs.length) return '';
      return '<section class="wgroup"><div class="wgroup-head"><h2>' + esc(t.label) + '</h2><a href="#/lvstudy?theme=' + t.id + '">Study</a></div><div class="lvlist">' + xs.map(function (x) {
        return '<button class="lvitem" data-lv="' + x.id + '"><i class="dot ' + lvStatus(x) + '" aria-hidden="true"></i>' +
          '<span class="lvitem-text"><span class="ar" lang="apc">' + ar(x.s.ar) + '</span><span class="small muted">' + esc(x.s.en) + '</span></span></button>';
      }).join('') + '</div></section>';
    }).join('');

    view.innerHTML = '<div class="stack" style="gap:28px">' +
      '<div class="hello"><div><div class="muted small">Spoken Arabic of Syria, Lebanon, Palestine and Jordan</div>' +
        '<h1 class="greet"><span>Levantine</span><span class="ar" lang="apc">' + ar('شَامِي') + '</span></h1>' +
        '<div class="muted small">The same 100 words, in everyday sentences to say out loud. Not counted in your city.</div></div>' +
        '<a class="btn primary big" href="#/lvstudy">' + esc(startLabel) + '</a></div>' +
      '<div class="tiles">' +
        tile('Sentences learned', learned + '<small> / ' + LV.length + '</small>', started + ' started') +
        tile('Due today', due, fresh + ' new sentences available') +
      '</div>' +
      '<div class="row">' +
        '<section class="panel grow"><h2>How Levantine differs from standard Arabic</h2><div class="cheat">' +
          cheat('ق', 'ʾ (glottal stop)', 'In cities ق is a glottal stop: قَهْوِة ʾahwe “coffee”.') +
          cheat('بْـ', 'b-', 'Before a present verb for everyday “I do”: بْحِبّ bḥebb “I love”.') +
          cheat('عَم', 'ʿam', 'Right now, “-ing”: عَم بِقْرَا ʿam beʾra “I’m reading”.') +
          cheat('رَح', 'raḥ', 'Future, “will”: رَح سَافِر raḥ sāfer “I will travel”.') +
          cheat('بِدِّي', 'beddi', '“I want”: بِدِّي شَاي beddi shāy.') +
          cheat('فِي', 'fī', '“There is / are”; مَا فِي ma fī “there isn’t”.') +
          cheat('مَا / مِش', 'ma / mesh', 'Not: مَا with verbs, مِش with everything else.') +
          cheat('شُو، وَين، كِيف', 'shu, wēn, kīf', 'What, where, how (MSA مَاذَا، أَيْنَ، كَيْفَ).') +
        '</div></section>' +
        '<section class="panel side"><h2>Settings</h2>' +
          '<div class="field"><label for="set-lvnew">New sentences per day</label><select id="set-lvnew">' +
            [3, 5, 10, 15].map(function (n) { return opt(String(n), String(n), String(state.settings.lvNewPerDay)); }).join('') +
          '</select></div>' +
          '<p class="muted small" style="margin:8px 0 0">' + (lvVoiceIsLocal
            ? 'Audio uses your device’s Levantine voice (' + esc(lvVoice.name) + ').'
            : 'Your device reads these with a standard Arabic voice. For a real Levantine accent, open the app in Microsoft Edge, which has Lebanese, Syrian and Jordanian voices.') + '</p>' +
        '</section>' +
      '</div>' +
      '<div class="legend"><span><i class="dot"></i> new</span><span><i class="dot learning"></i> learning</span><span><i class="dot learned"></i> learned</span></div>' +
      groups +
    '</div>';

    $('#set-lvnew').addEventListener('change', function (e) { state.settings.lvNewPerDay = parseInt(e.target.value, 10); save(); viewLevantine(); });
    $all('[data-lv]').forEach(function (b) {
      b.addEventListener('click', function () { openLv(LV_BY_ID[b.getAttribute('data-lv')]); });
    });
  }
  function cheat(arText, tr, note) {
    return '<div class="cheat-item"><span class="ar" lang="apc">' + ar(arText) + '</span><span class="cheat-tr">' + esc(tr) + '</span><span class="small muted">' + arMixed(note) + '</span></div>';
  }
  function openLv(x) {
    var d = document.createElement('dialog');
    d.innerHTML = '<div class="dialog-body"><button class="btn dialog-close" aria-label="Close">Close</button>' + lvDetailsHTML(x, true) + '</div>';
    document.body.appendChild(d);
    d.querySelector('.dialog-close').addEventListener('click', function () { d.close(); });
    d.addEventListener('close', function () { stopRecording(); d.remove(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.showModal();
  }

  var lvSession = null;
  function lvStartSession(opts) {
    lvSession = { opts: opts || {}, queue: lvBuildQueue(opts), done: 0, revealed: false, showTr: false, hint: false, stats: { n: 0, ok: 0 } };
    lvSession.total = lvSession.queue.length;
  }
  function viewLvStudy(params) {
    var theme = params.theme || null;
    if (!lvSession || lvSession.opts.theme !== theme || lvSession.finished) lvStartSession({ theme: theme });
    renderLvStudy();
  }
  function renderLvStudy() {
    if (!lvSession) lvStartSession({});
    var S = lvSession;
    var themeLabel = S.opts.theme ? (THEMES.find(function (t) { return t.id === S.opts.theme; }) || {}).label : 'All sentences';
    if (!S.queue.length) return renderLvSummary(themeLabel);
    var key = S.queue[0], id = key.split(':')[0], dir = key.split(':')[1], x = LV_BY_ID[id], card = lvCard(key);
    var pct = Math.round((S.done / (S.done + S.queue.length)) * 100);
    var dirLabel = dir === 'ar' ? 'Listen · what does it mean?' : 'Speak · say it in Levantine';
    var html = '<div class="narrow stack">' +
      '<div class="session-meta"><span>Levantine · ' + esc(themeLabel) + ' · ' + S.queue.length + ' left' + (!lvCard(id + ':ar') && !lvCard(id + ':en') ? ' · <strong>new</strong>' : '') + '</span><span>' + esc(dirLabel) + '</span></div>' +
      '<div class="progress" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><div style="width:' + pct + '%"></div></div>';
    if (!S.revealed) {
      if (dir === 'ar') {
        html += '<section class="card front">' +
          '<div class="ar lv-sentence big" lang="apc">' + ar(x.s.ar) + '</div>' +
          (S.showTr ? '<div class="translit">' + esc(x.s.tr) + '</div>' : '') +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">' + lvSpeakBtn(x.s.ar, 'Listen') +
            (S.showTr ? '' : '<button class="btn" id="show-tr" style="border-radius:999px">Show transliteration</button>') +
          '</div></section>';
      } else {
        html += '<section class="card front">' +
          '<div class="label">Say it in Levantine — out loud</div>' +
          '<div class="lv-front-en">' + esc(x.s.en) + '</div>' +
          (S.hint ? '<div class="hint">Key word: <span class="ar" lang="apc" style="font-size:30px">' + ar(x.w[0]) + '</span> <em>' + esc(x.w[1]) + '</em></div>'
                  : '<button class="btn" id="hint" style="border-radius:999px">Hint: key word</button>') +
          (canRecord() ? '<div class="small muted">Tip: record yourself on the next screen and compare.</div>' : '') +
          '</section>';
      }
      html += '<button class="btn primary big block" id="reveal">' + (dir === 'en' ? 'I said it — show the answer' : 'Show answer') + '</button>' +
        '<div class="keys">Space to reveal' + (dir === 'ar' ? ' · P to listen · T for transliteration' : '') + '</div>';
    } else {
      html += '<section class="card">' + lvDetailsHTML(x, true) + '</section>' +
        '<div class="stack" style="gap:10px"><div class="small muted" style="text-align:center">' + (dir === 'en' ? 'How close was what you said?' : 'How well did you understand it?') + '</div>' +
        '<div class="ratings">' + lvRateBtn(1, 'Again', card) + lvRateBtn(2, 'Hard', card) + lvRateBtn(3, 'Good', card) + lvRateBtn(4, 'Easy', card) + '</div>' +
        '<div class="keys">Keys 1 · 2 · 3 · 4 · P to listen' + (canRecord() ? ' · R to record' : '') + '</div></div>';
    }
    html += '</div>';
    view.innerHTML = html;
    var r = $('#reveal'); if (r) r.addEventListener('click', lvReveal);
    var t = $('#show-tr'); if (t) t.addEventListener('click', function () { S.showTr = true; renderLvStudy(); });
    var h = $('#hint'); if (h) h.addEventListener('click', function () { S.hint = true; renderLvStudy(); });
    $all('[data-lvrate]').forEach(function (b) { b.addEventListener('click', function () { lvRate(parseInt(b.getAttribute('data-lvrate'), 10)); }); });
  }
  function lvRateBtn(n, label, card) {
    return '<button class="rate' + (n === 3 ? ' good' : '') + '" data-lvrate="' + n + '"><b>' + label + '</b><span>' + intervalLabel(card, n) + '</span></button>';
  }
  function lvReveal() {
    lvSession.revealed = true;
    renderLvStudy();
    window.scrollTo({ top: 0 });
    var key = lvSession.queue[0];
    if (key.split(':')[1] === 'en') speak(LV_BY_ID[key.split(':')[0]].s.ar, 'lv'); // hear the answer after saying it
  }
  function lvRate(n) {
    stopRecording();
    var S = lvSession, key = S.queue.shift(), id = key.split(':')[0];
    var wasNew = !lvCard(id + ':ar') && !lvCard(id + ':en');
    var c = nextCard(lvCard(key), n);
    state.lv.cards[key] = c;
    if (wasNew) state.lv.introduced[dayKey()] = lvIntroducedToday() + 1;
    logReview(n > 1);
    S.stats.n++; if (n > 1) S.stats.ok++;
    if (c.interval === 0) S.queue.splice(Math.min(S.queue.length, 3), 0, key);
    else {
      S.done++;
      var speakKey = id + ':en';
      if (key.endsWith(':ar') && !lvCard(speakKey) && S.queue.indexOf(speakKey) === -1) S.queue.splice(Math.min(S.queue.length, 5), 0, speakKey);
    }
    save();
    S.revealed = false; S.showTr = false; S.hint = false;
    renderLvStudy();
  }
  function renderLvSummary(themeLabel) {
    var S = lvSession;
    S.finished = S.stats.n > 0 || S.total > 0;
    var remaining = LV.filter(function (x) { return !lvStarted(x) && (!S.opts.theme || lvTheme(x) === S.opts.theme); }).length;
    view.innerHTML = '<div class="narrow stack"><section class="card front">' +
      '<div class="label">Levantine · ' + esc(themeLabel) + '</div>' +
      '<div class="word-en" style="font-size:40px">' + (S.stats.n ? 'Session done' : 'Nothing due right now') + '</div>' +
      (S.stats.n ? '<div class="muted">' + S.stats.n + ' answers · ' + Math.round((S.stats.ok / S.stats.n) * 100) + '% not “Again”</div>' : '<div class="muted">You’re all caught up.</div>') +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:10px">' +
        (remaining ? '<button class="btn primary" id="lvmore">Learn 5 more sentences</button>' : '') +
        '<a class="btn" href="#/levantine">All sentences</a><a class="btn" href="#/dashboard">Dashboard</a>' +
      '</div></section></div>';
    var m = $('#lvmore');
    if (m) m.addEventListener('click', function () {
      var theme = S.opts.theme || null;
      lvStartSession({ theme: theme, extraNew: 5 });
      lvSession.opts = { theme: theme };
      renderLvStudy();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (route !== 'lvstudy' || !lvSession || e.target.matches('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!lvSession.queue.length) return;
    var key = lvSession.queue[0], x = LV_BY_ID[key.split(':')[0]], dir = key.split(':')[1];
    if (!lvSession.revealed && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); lvReveal(); }
    else if (lvSession.revealed && /^[1-4]$/.test(e.key)) { e.preventDefault(); lvRate(parseInt(e.key, 10)); }
    else if (e.key === 'p' || e.key === 'P') { if (lvSession.revealed || dir === 'ar') speak(x.s.ar, 'lv'); }
    else if ((e.key === 't' || e.key === 'T') && !lvSession.revealed && dir === 'ar') { lvSession.showTr = !lvSession.showTr; renderLvStudy(); }
    else if ((e.key === 'r' || e.key === 'R') && lvSession.revealed && canRecord()) { e.preventDefault(); toggleRecording(); }
  });

  // ─────────────────────────── Words: categories → word tiles → word page ───────────────────────────
  // Mastery 0–5: 0 never seen · 1 just seen · 2 a day or two · 3 learned (3+ days) · 4 solid (10+ days) · 5 mastered (30+ days).
  // Based on the weaker side of the card (Arabic → English and English → Arabic), following the card-direction setting.
  var LEVEL_NAMES = ['New', 'Seen', 'Learning', 'Learned', 'Solid', 'Mastered'];
  function wordLevel(w) {
    var lv = cardLevel(w);
    return lv === 0 && metWords()[w.id] ? 1 : lv;
  }
  function cardLevel(w) { // from the flashcards alone
    var a = state.cards[cw(w).id + ':ar'], e = state.cards[cw(w).id + ':en'];
    if (!a && !e) return 0;
    var dir = state.settings.direction;
    var need = dir === 'ar' ? [a] : dir === 'en' ? [e] : [a, e];
    var iv = Math.min.apply(null, need.map(function (c) { return c ? c.interval || 0 : 0; }));
    return iv >= 30 ? 5 : iv >= 10 ? 4 : iv >= LEARNED_DAYS ? 3 : iv >= 1 ? 2 : 1;
  }
  function levelLegend() {
    return '<div class="lv-legend" aria-label="Colour key">' + LEVEL_NAMES.map(function (n, i) {
      return '<span><i class="wt-swatch m' + i + '"></i>' + n + '</span>';
    }).join('') + '</div>';
  }
  function wordTile(w) {
    var lv = wordLevel(w);
    var len = strip(w.ar).length;
    return '<a class="wtile m' + lv + (isAvailable(w) ? '' : ' ahead') + (len > 10 ? ' xlong' : len > 7 || / /.test(w.ar) ? ' long' : '') + '" href="#/word?id=' + encodeURIComponent(w.id) + '" aria-label="' + esc(w.en) + ' (' + LEVEL_NAMES[lv] + ')">' +
      '<span class="ar" lang="ar">' + arW(w) + '</span></a>';
  }
  // The Words pages show every word, met or not; flashcards still only bring in words once you reach them.
  function themeWords(id) { return WORDS.filter(function (w) { return w.theme === id; }); }
  // where a word you haven't reached yet comes from
  function wordSource(w) {
    if (isAvailable(w)) return null;
    if (w.lesson) { var l = LESSONS.find(function (x) { return x.id === w.lesson; }); return l ? { txt: 'Dialogue lesson ' + l.n + ': ' + l.title, href: '#/lesson?id=' + l.id, how: 'open' } : null; }
    var id = w.streak || w.story || w.focus;
    if (!id) { var c = streakCover(); id = Object.keys(c).find(function (k) { return c[k].indexOf(w) > -1; }); }
    var sl = (window.STREAK || []).find(function (x) { return x.id === id; });
    if (sl) return { txt: 'Streak lesson ' + sl.n + ': ' + sl.lesson_title, href: '#/streak?id=' + sl.id, how: 'finish' };
    var st = (window.STORIES || []).find(function (x) { return x.id === id; });
    if (st) return { txt: 'Story: ' + st.title, href: '#/story?id=' + st.id, how: 'finish' };
    var fc = FOC_BY_ID[id];
    if (fc) return { txt: 'Focus circle ' + fc.n + ': ' + fc.title, href: '#/focus?id=' + fc.id, how: 'open' };
    return null;
  }

  var wordQuery = '';
  var wordsTheme = null;
  function viewWords(params) {
    wordsTheme = params && params.theme && THEMES.some(function (t) { return t.id === params.theme; }) ? params.theme : null;
    if (wordsTheme) {
      var t = THEMES.find(function (x) { return x.id === wordsTheme; });
      var ws = themeWords(t.id);
      var seen = ws.filter(isStarted).length;
      view.innerHTML = '<div class="stack">' +
        '<a class="back" href="#/words">← All categories</a>' +
        '<div class="cat-head"><div><h1>' + esc(t.label) + '</h1>' +
          '<div class="muted small">' + ws.length + ' words · ' + seen + ' encountered</div></div>' +
          '<a class="btn primary" href="#/study?theme=' + t.id + '">Flashcards</a></div>' +
        levelLegend() +
        '<div class="wgrid">' + ws.map(wordTile).join('') + '</div></div>';
      return;
    }
    view.innerHTML = '<div class="stack">' +
      '<input class="search" id="q" type="search" placeholder="Search in English, French, Spanish, Arabic or transliteration" aria-label="Search words" value="' + esc(wordQuery) + '">' +
      '<div id="wbody" class="stack"></div></div>';
    $('#q').addEventListener('input', function (e) { wordQuery = e.target.value; renderWords(); });
    renderWords();
  }
  function renderWords() {
    if (wordsTheme) { viewWords({ theme: wordsTheme }); return; }
    var body = $('#wbody'); if (!body) return;
    var q = wordQuery.trim().toLowerCase();
    if (q) {
      var qs = strip(q);
      var hits = WORDS.filter(function (w) {
        return w.en.toLowerCase().indexOf(q) > -1 || w.tr.toLowerCase().indexOf(q) > -1 || strip(w.ar).indexOf(qs) > -1 ||
          (w.cog || []).some(function (c) { return c[1].toLowerCase().indexOf(q) > -1; });
      });
      body.innerHTML = hits.length
        ? '<div class="muted small">' + hits.length + ' match' + (hits.length > 1 ? 'es' : '') + '</div><div class="wgrid">' + hits.map(wordTile).join('') + '</div>'
        : '<p class="muted">No word matches.</p>';
      return;
    }
    var all = availWords();
    var allSeen = all.filter(isStarted).length;
    // words still waiting in lessons and stories, so the total makes sense
    var ahead = WORDS.length - all.length;
    body.innerHTML = '<div class="muted small">' + WORDS.length + ' words in ' + THEMES.filter(function (t) { return themeWords(t.id).length; }).length +
      ' categories · ' + allSeen + ' encountered' + (ahead ? ' · ' + ahead + ' still ahead in your lessons (dashed tiles)' : '') + '</div>' +
      '<div class="catgrid">' + THEMES.map(function (t) {
        var ws = themeWords(t.id);
        if (!ws.length) return '';
        var counts = [0, 0, 0, 0, 0, 0];
        ws.forEach(function (w) { counts[wordLevel(w)]++; });
        var seen = ws.length - counts[0];
        var bar = counts.map(function (n, i) { return n && i ? '<i class="m' + i + '" style="flex:' + n + '"></i>' : ''; }).join('') +
          (counts[0] ? '<i class="m0" style="flex:' + counts[0] + '"></i>' : '');
        return '<a class="cattile' + (seen === ws.length ? ' all' : '') + '" href="#/words?theme=' + t.id + '">' +
          '<span class="cat-name">' + esc(t.label) + '</span>' +
          '<span class="cat-count"><b>' + seen + '</b> / ' + ws.length + ' <span class="muted">encountered</span></span>' +
          '<span class="cat-bar" aria-hidden="true">' + bar + '</span></a>';
      }).join('') + '</div>' + levelLegend();
  }
  function viewWord(params) {
    var w = BY_ID[params.id];
    if (!w) { location.hash = '#/words'; return; }
    var t = THEMES.find(function (x) { return x.id === w.theme; }) || { id: '', label: 'Words' };
    var ws = themeWords(w.theme), i = ws.indexOf(w);
    var prev = ws[i - 1], next = ws[i + 1];
    var lv = wordLevel(w);
    var a = state.cards[cw(w).id + ':ar'], e = state.cards[cw(w).id + ':en'];
    var dues = [a, e].filter(Boolean).map(function (c) { return c.due; });
    var dueTxt = cardLevel(w) === 0 && lv === 1 ? ' in a lesson · not in your flashcards yet' : '';
    if (dues.length) {
      var d = Math.round((startOfDay(Math.min.apply(null, dues)) - startOfDay()) / DAY);
      dueTxt = d <= 0 ? ' · review due today' : d === 1 ? ' · next review tomorrow' : ' · next review in ' + d + ' days';
    }
    view.innerHTML = '<div class="narrow stack">' +
      '<div class="word-nav">' +
        '<a class="back" href="#/words?theme=' + t.id + '">← ' + esc(t.label) + '</a>' +
        '<span class="word-pn">' +
          (prev ? '<a class="btn" href="#/word?id=' + encodeURIComponent(prev.id) + '" aria-label="Previous word">‹</a>' : '') +
          '<span class="muted small">' + (i + 1) + ' / ' + ws.length + '</span>' +
          (next ? '<a class="btn" href="#/word?id=' + encodeURIComponent(next.id) + '" aria-label="Next word">›</a>' : '') +
        '</span></div>' +
      '<div class="mastery"><i class="wt-swatch m' + lv + '"></i><span>' + LEVEL_NAMES[lv] + esc(dueTxt) + '</span></div>' +
      (function () {
        var src = wordSource(w);
        return src ? '<div class="ahead-note small">Not in your flashcards yet: it joins when you ' + src.how + ' <a href="' + src.href + '">' + esc(src.txt) + '</a>.</div>' : '';
      })() +
      '<section class="card">' + detailsHTML(w) + '</section>' +
    '</div>';
  }
  function openWord(w) {
    var d = document.createElement('dialog');
    d.innerHTML = '<div class="dialog-body"><button class="btn dialog-close" aria-label="Close">Close</button>' + detailsHTML(w) + '</div>';
    document.body.appendChild(d);
    d.querySelector('.dialog-close').addEventListener('click', function () { d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.showModal();
  }

  // ─────────────────────────── Router ───────────────────────────
  var view = $('#view');
  // tap a faded word or sentence to see its vowels (tap again to hide them)
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.fz');
    if (!el || el.closest('a, button')) return; // inside a tile or chip the tap opens the word instead
    setPeek(el, !el.classList.contains('peek'));
  }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-vowels]');
    if (!b) return;
    var on = b.getAttribute('aria-pressed') !== 'true';
    var scope = b.closest('.card, .mb-card') || view;
    $all('.fz', scope).forEach(function (el) { if (!el.closest('a, button')) setPeek(el, on); });
    b.setAttribute('aria-pressed', on);
    b.querySelector('.vlabel').textContent = on ? 'Hide vowels' : 'Show vowels';
  });
  // small section title shown at the top right (the home page has the greeting instead)
  var PAGE_TITLES = { study: ['Flashcards', 'بِطَاقَات'], words: ['Words', 'كَلِمَات'], lessons: ['Lessons', 'دُرُوس'],
    misbaha: ['Misbaha', 'مِسْبَحَة'], settings: ['Settings', 'إِعْدَادَات'] };
  var route = 'dashboard';
  function currentParams() {
    var hash = location.hash.replace(/^#\/?/, '');
    var qs = hash.split('?')[1] || '';
    var p = {};
    qs.split('&').forEach(function (kv) { if (!kv) return; var a = kv.split('='); p[decodeURIComponent(a[0])] = decodeURIComponent(a[1] || ''); });
    return p;
  }
  function rerender() {
    if (route === 'study') renderStudy();
    else if (route === 'words') renderWords();
    else if (route === 'word') viewWord(currentParams());
    else if (route === 'lessons') viewLessons(currentParams());
    else if (route === 'streak' || route === 'story' || route === 'grammar') { /* players keep their own state; don't redraw mid-way */ }
    else if (route === 'misbaha') viewMisbaha();
    else if (route === 'settings') viewSettings();
    else if (route === 'lesson') viewLesson(currentParams());
    else viewDashboard();
  }
  function onRoute() {
    var hash = location.hash.replace(/^#\/?/, '');
    var name = hash.split('?')[0] || 'dashboard';
    if (['dashboard', 'study', 'words', 'word', 'lessons', 'lesson', 'streak', 'story', 'grammar', 'focus', 'misbaha', 'settings'].indexOf(name) === -1) name = 'dashboard';
    if (route === 'lvstudy' && name !== 'lvstudy') stopRecording();
    route = name;
    var navName = name === 'word' ? 'words' : name === 'lesson' || name === 'streak' || name === 'story' || name === 'grammar' || name === 'focus' ? 'lessons' : name;
    $all('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-nav') === navName); });
    var pt = PAGE_TITLES[navName];
    $('#page-title').innerHTML = pt ? '<span>' + pt[0] + '</span><span class="ar" lang="ar" data-ar="' + pt[1] + '">' + ar(pt[1]) + '</span>' : '';
    document.body.classList.toggle('on-misbaha', name === 'misbaha');
    document.body.classList.toggle('in-player', name === 'streak' || name === 'story' || name === 'grammar' || (name === 'focus' && currentParams().mode === 'practice'));
    if (name === 'study') viewStudy(currentParams());
    else if (name === 'words') viewWords(currentParams());
    else if (name === 'word') viewWord(currentParams());
    else if (name === 'lessons') viewLessons(currentParams());
    else if (name === 'streak') viewStreakLesson(currentParams());
    else if (name === 'story') viewStory(currentParams());
    else if (name === 'grammar') viewGrammarLesson(currentParams());
    else if (name === 'focus') viewFocus(currentParams());
    else if (name === 'misbaha') viewMisbaha();
    else if (name === 'settings') viewSettings();
    else if (name === 'lesson') viewLesson(currentParams());
    else viewDashboard();
    window.scrollTo({ top: 0 });
  }
  window.addEventListener('hashchange', onRoute);

  // offline support + home-screen install (only when served from the web, not from a local file)
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    // Look for a new version on start and whenever the app comes back to the foreground;
    // when one takes over, reload once so the new files are used straight away.
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        reg.update().catch(function () {});
        document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
      }).catch(function () {});
    });
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; } // first install: nothing to refresh
      if (reloaded || route === 'study' || route === 'misbaha') return; // don't interrupt a session; next open picks it up
      reloaded = true; location.reload();
    });
  }
  if (isStandalone()) document.documentElement.classList.add('standalone');

  renderControls();
  onRoute();
})();
