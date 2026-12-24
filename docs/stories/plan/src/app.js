/* BAMYAN story plan: the page.
   Reads window.PLANS (dist/data.js, written by build.mjs) and draws four views by hash:
   #compare (the start view), #a, #b, #c. One view is in the page at a time.

   Other modules are optional. When one is missing its place shows a quiet box of the same proportions:
     BFlow  (flow.js)            the mission flow
     BMaps  (maps.js + geo.js)   the country map and the town map
     BBoard (board.js), BOARDS (boards/A.js ...)   storyboard panels and people figures

   To change content: edit data/plan_X.json (or sample_X.json) and run `node build.mjs`.
   To change the order of the parts of a story view: see the list PARTS near the end of this file.
   Fixed words of the page (headings, hints) are in this file; the look is in style.css. */
(function () {
  'use strict';

  var PLANS = window.PLANS && typeof window.PLANS === 'object' ? window.PLANS : {};
  var META = window.PLAN_META && typeof window.PLAN_META === 'object' ? window.PLAN_META : {};
  var IDS = ['A', 'B', 'C'].filter(function (k) { return PLANS[k] && typeof PLANS[k] === 'object'; });
  var ROAD = { A: 'east', B: 'west', C: 'north' };
  var BEATS = ['The start', 'The enemy shows its power', 'The new idea', 'Bamyan is freed', 'A later city', 'The last battle'];
  var SIZE = { small: 1, medium: 2, large: 3 };
  var MAP_CREDIT = 'Roads and places \u00a9 OpenStreetMap contributors (ODbL). Town map from the game\'s own data.';
  var app = document.getElementById('app');
  if (!app) return;

  /* ------------------------------------------------------------ small tools */
  function esc(v) {
    return String(v == null ? '' : v).replace(/\s*\u2014\s*/g, ', ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function arr(v) { return Array.isArray(v) ? v.filter(function (x) { return x != null && x !== ''; }) : []; }
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function has(v) { return v != null && String(v).trim() !== ''; }
  function low(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function cap(s) { s = String(s == null ? '' : s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function title(id) { return has(PLANS[id] && PLANS[id].title) ? String(PLANS[id].title) : 'Story ' + id; }

  /** Calls another module and returns its SVG string, or '' when the module is missing or fails. */
  function svgFrom(fn) {
    try { var s = fn(); return typeof s === 'string' && s.indexOf('<svg') >= 0 ? s : ''; } catch (e) { return ''; }
  }
  function placeholder(ratio, text) {
    return '<div class="ph" style="aspect-ratio:' + ratio + '"><p>' + esc(text) + '</p></div>';
  }
  function safe(fn) {
    try { return fn(); } catch (e) { return '<p class="quiet">This part could not be drawn from the data.</p>'; }
  }
  function sec(id, heading, lead, body) {
    return '<section class="sec" id="' + id + '"><header class="sec-h"><h3>' + esc(heading) + '</h3>' + (lead ? '<p class="sec-lead">' + lead + '</p>' : '') + '</header>' + body + '</section>';
  }
  function fact(label, html) { return html ? '<div><dt>' + esc(label) + '</dt><dd>' + html + '</dd></div>' : ''; }
  function badge(id) { return '<span class="badge" aria-hidden="true">' + esc(id) + '</span>'; }
  function kindIcon(kind) { return window.BFlow && typeof window.BFlow.icon === 'function' ? window.BFlow.icon(kind, 17) : ''; }
  function timeIcon(time) { return window.BFlow && typeof window.BFlow.time === 'function' ? window.BFlow.time(time, 15) : ''; }

  function roadLine(plan) {
    var r = arr(plan.route).filter(function (s) { return has(s.place); }), last = r[r.length - 1];
    if (!r.length) return '';
    return r.map(function (s) { return esc(s.place); }).join(', ') + (last && typeof last.km === 'number' && last.km > 0 ? '. ' + last.km + ' km.' : '.');
  }

  /* ------------------------------------------------------------ new work: the shared base and what a story adds */
  var BASE = [
    { key: 'guns', label: 'Guns: aim, rifle, cover', re: /\b(guns?|rifles?|shooting|aim(ing)?)\b/i },
    { key: 'enemies', label: 'Enemies who shoot back', re: /\benem(y|ies)\b/i },
    { key: 'friends', label: 'Friends who fight beside you', re: /\b(friends?|squads?)\b/i },
    { key: 'orders', label: 'Orders to your people', re: /\borders?\b/i },
    { key: 'city', label: 'One more city, loaded on its own', re: /\b(city|cities|towns?)\b/i }
  ];
  var BASE_CHECK = ['orders', 'enemies', 'friends', 'city', 'guns'];   // the order in which the words are tried

  /** Splits plan.newWork: the first five entries are tried against the five shared jobs. The rest is the story's own. */
  function splitWork(plan) {
    var items = arr(plan.newWork).filter(function (w) { return w && has(w.what); }), base = {}, own = [], hits = 0, i, j, k, b;
    for (i = 0; i < items.length; i++) {
      k = null;
      if (i < 5) for (j = 0; j < BASE_CHECK.length && !k; j++) {
        b = BASE.filter(function (x) { return x.key === BASE_CHECK[j]; })[0];
        if (!base[b.key] && b.re.test(items[i].what)) k = b.key;
      }
      if (k) { base[k] = items[i]; hits++; } else own.push(items[i]);
    }
    if (hits < 3) {   // free wording: trust the order the data asks for
      base = {}; own = [];
      items.forEach(function (w, n) { if (n < 5 && items.length > 5) base[BASE[n].key] = w; else own.push(w); });
    }
    return { base: base, own: own };
  }
  function units(list) { return list.reduce(function (s, w) { return s + (SIZE[low(w.size)] || 0); }, 0); }
  function baseList(sp) { return BASE.map(function (b) { return sp.base[b.key]; }).filter(Boolean); }
  function sizeBar(size, own) {
    var n = SIZE[low(size)] || 0;
    return '<span class="sz' + (own ? ' sz-own' : '') + '" data-n="' + n + '"><i' + (n >= 1 ? ' class="on"' : '') + '></i><i' + (n >= 2 ? ' class="on"' : '') + '></i><i' + (n >= 3 ? ' class="on"' : '') + '></i></span><span class="sz-w">' + esc(low(size) || 'not set') + '</span>';
  }
  function workRow(w, own) { return '<li class="work-row"><span class="work-what">' + esc(w.what) + '</span>' + sizeBar(w.size, own) + '</li>'; }

  /* ------------------------------------------------------------ missions in reading order */
  /** Bands of missions by city. An optional mission is listed after the mission it hangs from. */
  function missionBands(plan) {
    var all = Array.isArray(plan.missions) ? plan.missions : [], kids = {}, bands = [], cur = null, i, a;
    function isM(m) { return m && typeof m === 'object'; }
    for (i = 0; i < all.length; i++) if (isM(all[i]) && all[i].optional) {
      a = null;
      if (window.BFlow && typeof window.BFlow.anchorOf === 'function') { try { a = window.BFlow.anchorOf(all, i); } catch (e) { a = null; } }
      if (a == null) for (a = i - 1; a >= 0 && !(isM(all[a]) && !all[a].optional); a--) { /* the mission before it */ }
      if (a < 0) a = null;
      if (a != null) (kids[a] = kids[a] || []).push(i);
    }
    for (i = 0; i < all.length; i++) if (isM(all[i]) && !all[i].optional) {
      if (!cur || low(cur.city) !== low(all[i].city)) { cur = { city: has(all[i].city) ? String(all[i].city).trim() : 'On the road', items: [], first: all[i].n, last: all[i].n }; bands.push(cur); }
      cur.items.push({ m: all[i], i: i, optional: false }); cur.last = all[i].n;
      (kids[i] || []).forEach(function (k) { cur.items.push({ m: all[k], i: k, optional: true }); });
    }
    return bands;
  }
  function costChip(cost) {
    var c = low(cost);
    return c ? '<span class="chip cost-' + esc(c.replace(/[^a-z]/g, '')) + '">' + esc(c) + '</span>' : '';
  }

  /* ------------------------------------------------------------ figures of people */
  function hash(s) { var h = 7, i; s = String(s); for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; }
  /** A plain standing figure, used when board.js is not there. viewBox 0 0 120 220, like BBoard.figure. */
  function silhouette(role, seed) {
    var foe = role === 'villain' || role === 'enemy', h = hash(seed || role);
    var fill = role === 'hero' ? '#dc9a35' : foe ? '#7f2519' : '#3fa396', line = foe ? '#eadfc9' : 'none';
    var sh = 25 + (h % 7), top = 50 + (h % 9), hem = 24 + ((h >> 3) % 8);
    var body = 'M' + (60 - sh) + ' ' + (top + 16) + 'Q' + (60 - sh) + ' ' + top + ' ' + (60 - sh + 14) + ' ' + top + 'H' + (60 + sh - 14) + 'Q' + (60 + sh) + ' ' + top + ' ' + (60 + sh) + ' ' + (top + 16) +
      'L' + (60 + hem + 6) + ' 172H' + (60 + 15) + 'V206H' + (60 + 3) + 'V172H' + (60 - 3) + 'V206H' + (60 - 15) + 'V172H' + (60 - hem - 6) + 'Z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 220" aria-hidden="true" focusable="false">' +
      '<ellipse cx="60" cy="208" rx="38" ry="5" fill="#000" opacity="0.35"/>' +
      '<path d="' + body + '" fill="' + fill + '" stroke="' + line + '" stroke-width="' + (foe ? 2 : 0) + '" stroke-linejoin="round" opacity="0.92"/>' +
      '<circle cx="60" cy="' + (top - 19) + '" r="15" fill="' + fill + '" stroke="' + line + '" stroke-width="' + (foe ? 2 : 0) + '" opacity="0.92"/></svg>';
  }
  function figure(role, look, name) {
    var s = '';
    if (window.BBoard && typeof window.BBoard.figure === 'function') s = svgFrom(function () { return window.BBoard.figure({ role: role, look: String(look || ''), seed: String(name || role) }); });
    return '<div class="p-fig' + (s ? '' : ' p-fig-plain') + '">' + (s || silhouette(role, name)) + '</div>';
  }

  /* ------------------------------------------------------------ maps */
  /** Names that the map could not place. maps.js lists them in data-missing on its <svg>. */
  function mapMissing(svg) {
    var m = svg ? /data-missing="([^"]+)"/.exec(svg.slice(0, svg.indexOf('>') + 1)) : null;
    return m ? m[1].split('|').map(function (x) { return x.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }) : [];
  }
  function mapFigure(svg, ratio, missingText, caption, cls) {
    var miss = mapMissing(svg);
    // the map carries its own credit line; it is repeated here only when the map itself is missing
    return '<figure class="fig ' + cls + '">' + (svg ? '<p class="swipe">This map is wider than your screen. Swipe it sideways.</p>' : '') +
      '<div class="fig-box scroll-x" tabindex="0" role="group" aria-label="' + esc(caption) + '" data-start="' + (cls.indexOf('town-fig') >= 0 ? '0.5' : '1') + '">' + (svg || placeholder(ratio, missingText)) + '</div>' +
      '<figcaption>' + esc(caption) + (miss.length ? ' <span class="quiet">Not on the map yet: ' + esc(miss.join(', ')) + '.</span>' : '') + (svg && svg.indexOf('OpenStreetMap') >= 0 ? '' : ' <span class="credit">' + esc(MAP_CREDIT) + '</span>') + '</figcaption></figure>';
  }
  function countryMap(id, stops) {
    return svgFrom(function () { return window.BMaps.country({ highlight: id, stops: stops }); });
  }

  /* ============================================================ COMPARE VIEW */
  /** The story in plain words: p.plain is a list of paragraphs, told to a player. */
  function told(p) { return arr(p.plain).map(function (t) { return '<p class="told-p">' + esc(t) + '</p>'; }).join(''); }
  function roadWords(id) {
    var r = arr(PLANS[id].route), last = r[r.length - 1];
    return 'The road ' + ROAD[id] + (last && has(last.place) ? ' to ' + esc(last.place) : '') + (last && last.km > 0 ? ', ' + esc(last.km) + ' km' : '');
  }
  function cmpTold() {
    return '<div class="told-list">' + IDS.map(function (id) {
      var p = PLANS[id], specs = window.BOARDS && Array.isArray(window.BOARDS[id]) ? window.BOARDS[id] : [], shot = arr(p.storyboard)[2], svg = '', h = '';
      if (window.BBoard && typeof window.BBoard.panel === 'function' && specs[2]) svg = svgFrom(function () { return window.BBoard.panel(specs[2]); });
      h += '<article class="told" data-story="' + id + '">';
      if (svg) h += '<figure class="told-fig"><div class="told-pic">' + svg + '</div>' + (shot && has(shot.title) ? '<figcaption class="told-cap">A picture from the story: ' + esc(shot.title) + '.</figcaption>' : '') + '</figure>';
      h += '<div class="told-txt"><header class="told-h">' + badge(id) + '<h4>' + esc(title(id)) + '</h4></header>';
      h += '<p class="told-road">' + roadWords(id) + '.</p>';
      h += told(p) || '<p class="told-p">' + esc(p.pitch) + '</p>';
      h += '<p class="told-go"><a class="btn" href="#' + id.toLowerCase() + '">Open story ' + id + ': its pictures, missions and map</a></p>';
      return h + '</div></article>';
    }).join('') + '</div>';
  }
  function cmpIntro() {
    var roads = IDS.map(function (id) {
      var r = arr(PLANS[id].route), last = r[r.length - 1];
      return '<li data-story="' + id + '">' + badge(id) + '<span><a href="#' + id.toLowerCase() + '">' + esc(title(id)) + '</a> goes ' + ROAD[id] + (last && has(last.place) ? ' to ' + esc(last.place) : '') + (last && last.km > 0 ? ', ' + esc(last.km) + ' km' : '') + '.</span></li>';
    }).join('');
    var svg = countryMap(null, []);
    return mapFigure(svg, '1200 / 620', 'The country map is not drawn yet.', 'The three real roads out of Bamyan, one for each story.', 'map-fig') +
      '<div class="cmp-side"><div><h4>One road for each story</h4><ul class="roadlist">' + roads + '</ul></div>' +
      '<div><h4>The same in all three</h4><ul class="plain cols2">' +
      '<li>Jan Mohsen is 22 and comes home from abroad. Bamyan teaches him. He does not save it alone.</li>' +
      '<li>Friends share the mission, and each one changes what the player can do.</li>' +
      '<li>The enemy is invented: its own name, its own look, its own strange rule. No real group.</li>' +
      '<li>It starts in Bamyan. After Bamyan an army grows and moves to the next city.</li>' +
      '<li>Every place is real. The niches and the ruins are never damaged and never a place of fighting.</li>' +
      '<li>No child is near any fight.</li></ul></div></div>';
  }
  function cmpCards() {
    return '<div class="cards3">' + IDS.map(function (id) {
      var p = PLANS[id], e = obj(p.enemy), v = obj(p.villain), h = '';
      h += '<article class="card story-card" data-story="' + id + '">';
      h += '<header class="card-h">' + badge(id) + '<h4>' + esc(title(id)) + '</h4></header>';
      h += '<p class="tagline">' + esc(p.tagline) + '</p>';
      h += '<dl class="facts">';
      h += '<div><dt>How it feels</dt><dd>' + esc(p.feeling) + '</dd></div>';
      h += '<div><dt>What you do</dt><dd>' + esc(p.handsDo) + '</dd></div>';
      h += '<div><dt>Enemy</dt><dd><b>' + esc(e.name) + (has(v.name) ? ', led by ' + esc(v.name) : '') + '.</b> ' + esc(e.rule) + '</dd></div>';
      h += '<div><dt>The road ' + ROAD[id] + '</dt><dd>' + roadLine(p) + '</dd></div>';
      h += '<div><dt>Season</dt><dd>' + esc(p.season) + '</dd></div>';
      h += '<div><dt>A first small piece to build and try</dt><dd>' + esc(p.firstPiece) + '</dd></div>';
      h += '</dl>';
      h += '<p class="card-go"><a class="btn" href="#' + id.toLowerCase() + '">Open story ' + id + '</a></p>';
      return h + '</article>';
    }).join('') + '</div>';
  }
  function cmpWork() {
    var sp = {}, h = '', max = 1;
    IDS.forEach(function (id) { sp[id] = splitWork(PLANS[id]); max = Math.max(max, units(baseList(sp[id])) + units(sp[id].own)); });
    h += '<div class="work-cmp">';
    h += '<div class="scroll-x" tabindex="0" role="group" aria-label="Table: what all three stories need"><table class="tbl work-tbl"><caption>What all three need: the shared base</caption><thead><tr><th scope="col">New work</th>' +
      IDS.map(function (id) { return '<th scope="col" data-story="' + id + '">' + badge(id) + ' ' + esc(title(id)) + '</th>'; }).join('') + '</tr></thead><tbody>';
    BASE.forEach(function (b) {
      h += '<tr><th scope="row">' + esc(b.label) + '</th>' + IDS.map(function (id) {
        var w = sp[id].base[b.key];
        return '<td>' + (w ? '<span class="work-cell" title="' + esc(w.what) + '">' + sizeBar(w.size, false) + '</span>' : '<span class="quiet">not listed</span>') + '</td>';
      }).join('') + '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<h4 class="sub">What each story adds on top</h4><div class="cards3 own3">' + IDS.map(function (id) {
      return '<div class="own-col" data-story="' + id + '"><p class="own-h">' + badge(id) + ' Only ' + esc(title(id)) + '</p><ul class="work-list">' +
        (sp[id].own.length ? sp[id].own.map(function (w) { return workRow(w, true); }).join('') : '<li class="quiet">Nothing listed.</li>') + '</ul></div>';
    }).join('') + '</div>';
    h += '<h4 class="sub">All new work, roughly</h4><div class="totals" role="img" aria-label="' + esc('Rough size of all new work. ' + IDS.map(function (id) { return title(id) + ': shared base ' + units(baseList(sp[id])) + ', own ' + units(sp[id].own); }).join('. ') + '.') + '">' + IDS.map(function (id) {
      var ub = units(baseList(sp[id])), uo = units(sp[id].own);
      return '<div class="total-row" data-story="' + id + '"><span class="total-name">' + badge(id) + ' ' + esc(title(id)) + '</span>' +
        '<span class="total-bar"><i class="t-base" style="width:' + (ub / max * 100).toFixed(1) + '%"></i><i class="t-own" style="width:' + (uo / max * 100).toFixed(1) + '%"></i></span>' +
        '<span class="total-n">' + ub + ' + ' + uo + '</span></div>';
    }).join('') + '</div>';
    h += '<p class="note"><span class="key-swatch k-base"></span> shared base <span class="key-swatch k-own"></span> only this story. Counted as small 1, medium 2, large 3. It is a rough guide to compare the stories, not a schedule.</p>';
    return h + '</div>';
  }
  function cmpPick() {
    var pk = obj(PLANS.pick), id = String(pk.pick || '').toUpperCase();
    if (!has(pk.pick) && !has(pk.why)) return '<p class="quiet">The team has not written its pick yet.</p>';
    return '<div class="pick"' + (PLANS[id] ? ' data-story="' + id + '"' : '') + '><p class="pick-h">' + (PLANS[id] ? badge(id) + ' <a href="#' + id.toLowerCase() + '">' + esc(title(id)) + '</a>' : esc(pk.pick)) + '</p>' +
      (has(pk.why) ? '<p class="pick-why">' + esc(pk.why) + '</p>' : '') +
      (has(pk.first) ? '<p class="pick-first"><span class="lab">First step</span> ' + esc(pk.first) + '</p>' : '') + '</div>';
  }
  function questions(id) {
    var qs = arr(PLANS[id].askOwner);
    if (!qs.length) return '<p class="quiet">No questions yet.</p>';
    return '<ol class="qs">' + qs.map(function (q, i) { return '<li><span class="q-n">' + id + (i + 1) + '</span><span>' + esc(q) + '</span></li>'; }).join('') + '</ol>';
  }
  function cmpHelp() {
    return '<p class="help-how">Some things only somebody from Bamyan can know. Each question has a number. <b>Answer in the chat with the number</b>, for example: <span class="say">A2</span> and then your answer. Short answers are fine, and so is: I do not know.</p>' +
      '<div class="cards3">' + IDS.map(function (id) {
        return '<div class="q-col" data-story="' + id + '"><p class="own-h">' + badge(id) + ' ' + esc(title(id)) + '</p>' + questions(id) + '</div>';
      }).join('') + '</div>';
  }
  function viewCompare() {
    var h = '<article class="view compare">';
    h += '<header class="view-head"><h2>Compare the three stories</h2>' +
      '<p class="lead">Three action stories for the same game. All three start in Bamyan with the same hero, and each takes a different real road out of the valley. Read the three stories below first. Then open one to see its pictures, its missions and its map.</p></header>';
    if (!IDS.length) return h + '<p class="quiet">No story data was found. Run node build.mjs again.</p></article>';
    h += sec('cmp-told', 'The three stories, told simply', 'Each story is told here the way a player lives it.', safe(cmpTold));
    h += sec('cmp-pick', 'The team\'s pick', '', safe(cmpPick));
    h += sec('cmp-map', 'Three roads out of Bamyan', '', safe(cmpIntro));
    h += sec('cmp-cards', 'Short facts, side by side', 'The same six facts for each story, so that you can read across.', '<details class="fold"><summary>Show the short facts</summary>' + safe(cmpCards) + '</details>');
    h += sec('cmp-work', 'New work: what all three need, and what each adds', 'Whichever story you choose, the game needs the same base first. Only the last part is different.', safe(cmpWork));
    h += sec('cmp-help', 'How you can help', '', safe(cmpHelp));
    return h + '</article>';
  }

  /* ============================================================ STORY VIEW */
  function sHead(id, p, jump) {
    var h = '<header class="view-head story-head">';
    h += '<p class="eyebrow">' + badge(id) + ' Story ' + id + ', the road ' + ROAD[id] + (META.sources && META.sources[id] === 'sample' ? ' <span class="chip draft">filled from the first draft</span>' : '') + '</p>';
    h += '<h2>' + esc(title(id)) + '</h2>';
    h += '<p class="tagline big">' + esc(p.tagline) + '</p>';
    h += '<div class="story-told"><h3>The story, as you play it</h3>' + (told(p) || '<p class="told-p">' + esc(p.pitch) + '</p>') + '</div>';
    h += '<details class="fold"><summary>Show the short facts of this story</summary><div class="head-grid"><div class="pitch">' + (has(p.special) ? '<p class="special"><span class="lab">What makes it special</span> ' + esc(p.special) + '</p>' : '') + '</div>';
    h += '<dl class="facts four">' + fact('How it feels', esc(p.feeling)) + fact('What you do', esc(p.handsDo)) + fact('Season', esc(p.season)) + fact('The road ' + ROAD[id], roadLine(p)) + '</dl></div></details>';
    h += '<nav class="jump" aria-label="Parts of this story"><span class="jump-l">On this page</span>' + jump.map(function (j) { return '<button type="button" data-jump="' + j[0] + '">' + esc(j[1]) + '</button>'; }).join('') + '</nav>';
    return h + '</header>';
  }

  function sBoard(id, p) {
    var shots = arr(p.storyboard), specs = window.BOARDS && Array.isArray(window.BOARDS[id]) ? window.BOARDS[id] : [], ms = {};
    arr(p.missions).forEach(function (m) { if (m && m.n != null) ms[m.n] = m; });
    if (!shots.length) return '<p class="quiet">No storyboard in the data yet.</p>';
    return '<ol class="board">' + shots.map(function (s, i) {
      var svg = '', m = ms[s.mission], h = '';
      if (window.BBoard && typeof window.BBoard.panel === 'function' && specs[i]) svg = svgFrom(function () { return window.BBoard.panel(specs[i]); });
      h += '<li class="shot"><div class="shot-pic">' + (svg || '<div class="ph ph-shot" style="aspect-ratio:16 / 9"><p><span class="lab">In the picture</span> ' + esc(s.sees || 'Not drawn yet.') + '</p></div>') + '</div>';
      h += '<div class="shot-txt"><p class="shot-h"><span class="num">' + esc(s.n != null ? s.n : i + 1) + '</span><span><span class="shot-beat">' + esc(shots.length === 6 ? BEATS[i] : 'Picture ' + (i + 1)) + '</span><b>' + esc(s.title) + '</b></span></p>';
      h += '<p class="shot-where">' + (s.mission != null ? 'Mission ' + esc(s.mission) + (m && has(m.title) ? ', ' + esc(m.title) : '') + '. ' : '') + esc(s.place) + (has(s.time) ? ' <span class="tm">' + timeIcon(s.time) + ' ' + esc(low(s.time)) + '</span>' : '') + (has(s.weather) && low(s.weather) !== 'clear' ? ', ' + esc(low(s.weather)) : '') + '</p>';
      h += '<p class="shot-cap">' + esc(s.caption) + '</p>';
      if (has(s.screen)) h += '<p class="shot-screen"><span class="lab">Words on screen</span> ' + esc(s.screen) + '</p>';
      if (has(s.moves)) h += '<p class="shot-moves"><span class="lab">What moves</span> ' + esc(s.moves) + '</p>';
      return h + '</div></li>';
    }).join('') + '</ol>';
  }

  function sRoad(id, p) {
    var route = arr(p.route).filter(function (s) { return s && has(s.place); });
    var svg = countryMap(id, route.map(function (s) { var o = { place: s.place, km: s.km }; if (typeof s.lat === 'number' && typeof s.lon === 'number') { o.lat = s.lat; o.lon = s.lon; } return o; }));
    var h = mapFigure(svg, '1200 / 620', 'The road map is not drawn yet.', 'The road of ' + title(id) + ' with its stops in order. The other two roads are faint.', 'map-fig');
    if (!route.length) return h + '<p class="quiet">No stops in the data yet.</p>';
    h += '<table class="tbl stack route-tbl"><caption>The stops, in the order of the story</caption><thead><tr><th scope="col">Stop</th><th scope="col">What is really there</th><th scope="col">Why the story goes there</th><th scope="col">What changes in play</th></tr></thead><tbody>';
    var miss = mapMissing(svg), k = 0;   // the map numbers only the stops it can place, so the table does the same
    route.forEach(function (s) {
      var off = miss.indexOf(String(s.place)) >= 0;
      h += '<tr><th scope="row"><span class="stop">' + (off ? '<span class="num num-opt" title="Not on the map yet">\u00b7</span>' : '<span class="num">' + (++k) + '</span>') + '<span class="stop-n"><b>' + esc(s.place) + '</b><span class="km">' + (typeof s.km === 'number' ? (s.km === 0 ? 'start' : esc(s.km) + ' km') : '') + (off ? ', not on the map yet' : '') + '</span></span></span></th>' +
        '<td data-l="What is really there">' + esc(s.real) + '</td><td data-l="Why the story goes there">' + esc(s.why) + '</td><td data-l="What changes in play">' + esc(s.newRule) + '</td></tr>';
    });
    return h + '</tbody></table>';
  }

  function sMissions(id, p) {
    var bands = missionBands(p), h = '', flow = '', n = 0, hasOpt = false;
    bands.forEach(function (b) { b.items.forEach(function (it) { if (it.optional) hasOpt = true; else n++; }); });
    if (window.BFlow && typeof window.BFlow.draw === 'function') flow = svgFrom(function () { return window.BFlow.draw(p); });
    h += '<figure class="fig flow-fig">' + (flow ? '<p class="swipe">This drawing is wider than your screen. Swipe it sideways, or read the list below.</p>' : '') +
      '<div class="fig-box flow-box scroll-x" tabindex="0" role="group" aria-label="Mission flow. On a small screen it scrolls sideways.">' + (flow || placeholder('1200 / 640', 'The mission flow is not drawn yet. The list below has every mission.')) + '</div>';
    h += '<p class="flow-tip" aria-live="polite">Point at a mission, or tap it, to read here what the player does. The list below has all of it.</p>';
    if (flow && typeof window.BFlow.legend === 'function') h += window.BFlow.legend(id);
    h += '<figcaption>' + n + ' missions in order, in bands by city. Each mission adds one new thing for the player\'s hands.</figcaption></figure>';
    if (!bands.length) return h + '<p class="quiet">No missions in the data yet.</p>';
    h += '<table class="tbl stack m-tbl"><caption>The same missions as a list</caption><thead><tr><th scope="col">No.</th><th scope="col">Mission</th><th scope="col">What the player does</th><th scope="col">New for the hands</th><th scope="col">After</th><th scope="col">Cost</th></tr></thead>';
    bands.forEach(function (b) {
      h += '<tbody><tr class="m-band"><th colspan="6" scope="colgroup">' + esc(b.city) + ' <span>' + (String(b.first) === String(b.last) ? 'mission ' + esc(b.first) : 'missions ' + esc(b.first) + ' to ' + esc(b.last)) + '</span></th></tr>';
      b.items.forEach(function (it) {
        var m = it.m, k = low(m.kind), t = low(m.time);
        h += '<tr class="m-row' + (it.optional ? ' m-opt' : '') + '" data-i="' + it.i + '">';
        h += '<td class="m-n"><span class="num' + (it.optional ? ' num-opt' : '') + '">' + (it.optional ? '+' : esc(m.n)) + '</span></td>';
        h += '<th scope="row" class="m-t"><b>' + esc(m.title) + '</b>' + (it.optional ? ' <span class="chip opt">optional</span>' : '') + '<span class="m-place">' + esc(m.place) + '</span>' +
          '<span class="m-tags">' + (k ? '<span class="tm">' + kindIcon(k) + ' ' + esc(k) + '</span>' : '') + (t ? '<span class="tm">' + timeIcon(t) + ' ' + esc(t) + '</span>' : '') + '</span></th>';
        h += '<td data-l="What the player does">' + esc(m.does) + '</td><td data-l="New for the hands">' + esc(m.newThing) + '</td><td data-l="After">' + esc(m.after) + '</td><td data-l="Cost" class="m-c">' + costChip(m.cost) + '</td></tr>';
      });
      h += '</tbody>';
    });
    h += '</table>';
    h += '<p class="note"><span class="chip cost-reuse">reuse</span> built mostly from what the game already has. <span class="chip cost-medium">medium</span> some new work. <span class="chip cost-expensive">expensive</span> much new work.' + (hasOpt ? ' <span class="chip opt">optional</span> the story works without it.' : '') + '</p>';
    return h;
  }

  function sTown(id, p) {
    var pinned = [], seenI = {};
    missionBands(p).forEach(function (b) { b.items.forEach(function (it) { if (has(it.m.pin) && !seenI[it.i]) { seenI[it.i] = 1; pinned.push(it); } }); });
    var svg = svgFrom(function () {
      return window.BMaps.town({ story: id, pins: pinned.map(function (it) { return { n: it.optional ? '+' : it.m.n, name: it.m.pin, label: it.m.title, kind: it.m.kind }; }) });
    });
    var h = '<div class="town-grid">' + mapFigure(svg, '900 / 930', 'The town map is not drawn yet.', 'Bamyan town, 4 by 4 km, with the missions of ' + title(id) + ' at their real places.', 'map-fig town-fig');
    h += '<div class="town-side"><h4>Missions in the town</h4>';
    if (!pinned.length) h += '<p class="quiet">No mission of this story is placed in the town yet.</p>';
    else h += '<ul class="pinlist">' + pinned.map(function (it) {
      return '<li><span class="num' + (it.optional ? ' num-opt' : '') + '">' + (it.optional ? '+' : esc(it.m.n)) + '</span><span><b>' + esc(it.m.title) + '</b><span class="pin-at">' + esc(it.m.pin) + '</span></span></li>';
    }).join('') + '</ul>';
    h += '<p class="note">The other missions happen on the road. No fight is placed at a niche, a shrine or inside a ruin.</p></div></div>';
    return h;
  }

  function sPeople(id, p) {
    var hero = obj(p.hero), v = obj(p.villain), e = obj(p.enemy), h = '';
    h += '<h4 class="sub">The player\'s side</h4><div class="people">';
    h += '<article class="person hero">' + figure('hero', hero.look, 'Jan Mohsen') + '<div class="p-txt"><p class="p-role">The hero</p><h5>Jan Mohsen, 22</h5><dl class="mini">' +
      fact('Abroad', esc(hero.abroad)) + fact('Gift', esc(hero.gift)) + fact('Weakness', esc(hero.weakness)) + fact('Look', esc(hero.look)) + '</dl></div></article>';
    arr(p.friends).forEach(function (f) {
      f = obj(f);
      h += '<article class="person friend">' + figure('friend', f.look, f.name) + '<div class="p-txt"><p class="p-role">' + esc(f.role) + '</p><h5>' + esc(f.name) + (has(f.age) && f.age > 0 ? ', ' + esc(f.age) : '') + '</h5><dl class="mini">' +
        fact('From', esc(f.from)) + fact('Wants', esc(f.wants)) + fact('In play', esc(f.inPlay)) + fact('Look', esc(f.look)) + '</dl></div></article>';
    });
    h += '</div><h4 class="sub">The other side</h4><div class="people foes">';
    h += '<article class="person villain">' + figure('villain', v.look, v.name) + '<div class="p-txt"><p class="p-role">The face of the enemy</p><h5>' + esc(v.name) + '</h5>' +
      (has(v.line) ? '<p class="p-line">\u201c' + esc(v.line) + '\u201d</p>' : '') + '<dl class="mini">' +
      fact('Was', esc(v.was)) + fact('Idea', esc(v.idea)) + fact('Speaks', esc(v.speaks)) + fact('Look', esc(v.look)) + '</dl>' +
      (arr(v.moves).length ? '<p class="lab">Moves against the player</p><ol class="moves">' + arr(v.moves).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ol>' : '') + '</div></article>';
    h += '<article class="person enemy">' + figure('enemy', e.look, e.name) + '<div class="p-txt"><p class="p-role">The enemy</p><h5>' + esc(e.name) + '</h5><dl class="mini">' +
      fact('Its rule', esc(e.rule)) + fact('Wants', esc(e.wants)) + fact('Holds a town by', esc(e.holdsBy)) + fact('In minute ten', esc(e.menace)) + fact('Look', esc(e.look)) + '</dl></div></article>';
    return h + '</div>';
  }

  function sPlay(id, p) {
    var loop = obj(p.loop), army = obj(p.army), h = '';
    h += '<ol class="loop"><li><span class="loop-t">30 seconds</span><p>' + esc(loop.s30) + '</p></li><li><span class="loop-t">10 minutes</span><p>' + esc(loop.m10) + '</p></li><li><span class="loop-t">An evening</span><p>' + esc(loop.evening) + '</p></li></ol>';
    h += '<div class="play-grid"><div class="screenbox"><h4>On the screen</h4><ul>' + arr(p.screen).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="orders"><h4>Orders and their keys</h4><ul>' + arr(p.orders).map(function (o) {
      o = obj(o);
      return '<li><span class="key-cell"><kbd class="key">' + esc(o.key) + '</kbd></span><span><b>' + esc(o.name) + '</b> ' + esc(o.does) + '</span></li>';
    }).join('') + '</ul></div></div>';
    h += '<div class="army"><h4>The army</h4><dl class="facts three">' + fact('What it is', esc(army.is)) + fact('How it grows', esc(army.grows)) + fact('What you can lose', esc(army.canLose)) + '</dl>';
    h += '<div class="hours"><div><span class="loop-t">Hour one</span><p>' + esc(army.hourOne) + '</p></div><div><span class="loop-t">Hour ten</span><p>' + esc(army.hourTen) + '</p></div></div></div>';
    return h;
  }

  function sEnd(id, p) {
    return '<div class="two"><div class="quote"><h4>The moment people tell a friend about</h4><p>' + esc(p.moment) + '</p></div><div class="quote"><h4>The ending</h4><p>' + esc(p.ending) + '</p></div></div>';
  }

  function sWork(id, p) {
    var sp = splitWork(p), base = baseList(sp), h = '<div class="work-grid"><div>';
    h += '<h4>Already in the game</h4><ul class="chips">' + arr(p.reuse).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>';
    h += '<h4 class="sub">First playable piece</h4><p class="first">' + esc(p.firstPiece) + '</p>';
    h += '<h4 class="sub">Risks</h4><ul class="plain risks">' + arr(p.risks).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></div>';
    h += '<div><h4>New work, by size</h4>';
    if (base.length) h += '<p class="own-h">Shared base: needed for any of the three stories</p><ul class="work-list">' + base.map(function (w) { return workRow(w, false); }).join('') + '</ul>';
    h += '<p class="own-h own-h2">' + (base.length ? 'Only this story' : 'New work') + '</p><ul class="work-list">' + (sp.own.length ? sp.own.map(function (w) { return workRow(w, true); }).join('') : '<li class="quiet">Nothing listed.</li>') + '</ul>';
    h += '<p class="note"><span class="key-swatch k-base"></span> shared base <span class="key-swatch k-own"></span> only this story. One step is small, two medium, three large. <a href="#compare">Compare the three stories</a> to see what is common.</p></div></div>';
    return h;
  }

  function sHelp(id) {
    return '<p class="help-how">Only somebody from Bamyan can answer these. <b>Answer in the chat with the number</b>, for example: <span class="say">' + id + '1</span> and then your answer. Short answers are fine, and so is: I do not know.</p>' + questions(id);
  }

  /* The parts of a story view, in order: [id suffix, short name for the jump row, heading, lead, function]. */
  var PARTS = [
    ['board', 'Storyboard', 'The story in six pictures', 'Six pictures in order, from the first ten minutes to the last battle.', sBoard],
    ['road', 'The road', 'The road', '', sRoad],
    ['missions', 'Missions', 'Missions', '', sMissions],
    ['town', 'Town map', 'Bamyan mission map', '', sTown],
    ['people', 'People', 'People', '', sPeople],
    ['play', 'How it plays', 'How it plays', 'What the player does in 30 seconds, in 10 minutes, and in one evening.', sPlay],
    ['end', 'Moment and ending', 'The moment and the ending', '', sEnd],
    ['work', 'Work', 'Work', 'What the game already has, what is new, and where to start.', sWork],
    ['help', 'Help', 'Where you can help', '', sHelp]
  ];
  function viewStory(id) {
    var p = PLANS[id], pre = 's' + id.toLowerCase() + '-';
    var h = '<article class="view story" data-story="' + id + '">';
    h += safe(function () { return sHead(id, p, PARTS.map(function (x) { return [pre + x[0], x[1]]; })); });
    PARTS.forEach(function (x) { h += sec(pre + x[0], x[2], x[3], safe(function () { return x[4](id, p); })); });
    return h + '</article>';
  }

  /* ============================================================ ROUTES */
  var ROUTES = { compare: null, a: 'A', b: 'B', c: 'C' }, cache = {}, current = null;

  function wire() {
    // a map that is wider than the screen starts where Bamyan is (data-start: 0 left, 1 right)
    app.querySelectorAll('.fig-box[data-start]').forEach(function (box) {
      var max = box.scrollWidth - box.clientWidth;
      if (max > 0) box.scrollLeft = max * Number(box.getAttribute('data-start'));
    });
    // jump row
    app.querySelectorAll('[data-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = document.getElementById(btn.getAttribute('data-jump'));
        if (!t) return;
        var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        t.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      });
    });
    // mission flow: point or tap to read a mission under the drawing
    app.querySelectorAll('.flow-fig').forEach(function (fig) {
      var box = fig.querySelector('.flow-box'), tip = fig.querySelector('.flow-tip'), view = fig.closest('[data-story]');
      var plan = view ? PLANS[view.getAttribute('data-story')] : null, pinned = null;
      if (!box || !tip || !plan) return;
      function showNode(g, pin) {
        var m = Array.isArray(plan.missions) ? plan.missions[Number(g.getAttribute('data-i'))] : null, on;
        if (!m) return;
        if (pin) { pinned = pinned === g ? null : g; }
        on = box.querySelectorAll('.bf-node.on');
        Array.prototype.forEach.call(on, function (x) { x.classList.remove('on'); });
        (pinned || g).classList.add('on');
        if (pinned && pinned !== g) return;
        tip.innerHTML = '<b>' + (m.optional ? 'Optional: ' : esc(m.n) + '. ') + esc(m.title) + '</b> <span class="lab">The player</span> ' + esc(m.does) + ' <span class="lab">After</span> ' + esc(m.after);
      }
      box.addEventListener('mouseover', function (ev) { var g = ev.target && ev.target.closest ? ev.target.closest('.bf-node') : null; if (g) showNode(g, false); });
      box.addEventListener('click', function (ev) { var g = ev.target && ev.target.closest ? ev.target.closest('.bf-node') : null; if (g) showNode(g, true); });
    });
  }

  function show(name) {
    var first = current == null, id = ROUTES[name];
    if (!cache[name]) cache[name] = id ? viewStory(id) : viewCompare();
    app.innerHTML = cache[name];
    app.setAttribute('data-view', name);
    document.querySelectorAll('.tabs a[data-view]').forEach(function (a) {
      if (a.getAttribute('data-view') === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    wire();
    if (!first && current !== name) window.scrollTo(0, 0);
    current = name;
  }
  function route() {
    var name = String(location.hash || '').replace(/^#/, '').toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(ROUTES, name) || (ROUTES[name] && !PLANS[ROUTES[name]])) name = 'compare';
    if (name === current) return;
    show(name);
  }
  window.addEventListener('hashchange', route);
  route();
})();
