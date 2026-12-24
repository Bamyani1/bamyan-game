/* maps.js: the two planning maps of the BAMYAN game plan, as inline SVG strings.
   Plain browser JavaScript, no libraries. Needs window.GEO from data/geo.js (made by tools/prep_geo.py).

   BMaps.country({highlight: 'A'|'B'|'C'|null, stops: [{place, km, label}]})   viewBox 0 0 1200 620
   BMaps.town({pins: [{n, name, label, kind}]})                                viewBox 0 0 900 930
   BMaps.places    place name -> {x, z} in the game's metres (x east, z south)
   More at the bottom of this file. Every line drawn here comes from data/geo.js. */
(function (root) {
  'use strict';

  var COL = {
    soot: '#1a1411', ground: '#221a15', deep: '#130e0b', night: '#12223f', lapis: '#1f4480', plaster: '#eadfc9', wool: '#d9c9a8',
    ochre: '#dc9a35', madder: '#a83427', madderLight: '#e2705c', turquoise: '#3fa396', walnut: '#4a3021',
    rock: '#b9987a', field: '#54703f', poplar: '#3f5a2c', sky: '#6aa8db', water: '#5d8fb8'
  };
  var STORY = {
    A: { col: COL.ochre, road: 'East road', to: 'Kabul' },
    B: { col: COL.turquoise, road: 'West road', to: 'Herat' },
    C: { col: COL.madderLight, road: 'North road', to: 'Mazar-e Sharif' }
  };
  var FT = "'Alegreya Sans', 'Segoe UI', system-ui, sans-serif";
  var FK = "'Reem Kufi', 'Alegreya Sans', system-ui, sans-serif";
  var CREDIT = "Roads and places \u00a9 OpenStreetMap contributors (ODbL). Town map from the game's own data.";
  var KM_PER_DEG = 111.195;
  var uid = 0, cache = {};

  // ------------------------------------------------------------------ small tools
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function n1(v) { return String(Math.round(v * 10) / 10); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/[^a-z0-9]+/g, ' ').replace(/^ | $/g, ''); }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }

  /** Width of a text in px, estimated a little wide so that labels never collide by surprise. */
  function tw(s, size, kufi, bold) {
    var w = 0, i, c;
    s = String(s);
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (" .,:;'!|ilj".indexOf(c) >= 0) w += 0.27;
      else if ('ftrI-()1'.indexOf(c) >= 0) w += 0.36;
      else if ('mwMW'.indexOf(c) >= 0) w += 0.82;
      else if (c >= 'A' && c <= 'Z') w += 0.62;
      else if (c >= '0' && c <= '9') w += 0.52;
      else w += 0.5;
    }
    return w * size * (kufi ? 1.1 : 1) * (bold ? 1.06 : 1);
  }

  function T(x, y, s, o) {
    o = o || {};
    return '<text x="' + n1(x) + '" y="' + n1(y) + '" font-family="' + (o.kufi ? FK : FT) + '" font-size="' + (o.size || 12) + '"' +
      (o.weight ? ' font-weight="' + o.weight + '"' : '') + (o.italic ? ' font-style="italic"' : '') +
      (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.spacing ? ' letter-spacing="' + o.spacing + '"' : '') +
      ' fill="' + (o.fill || COL.plaster) + '"' + (o.opacity != null ? ' opacity="' + o.opacity + '"' : '') +
      (o.halo === false ? '' : ' stroke="' + (o.haloCol || COL.soot) + '" stroke-width="' + (o.haloW || 3.2) + '" stroke-linejoin="round" paint-order="stroke"') +
      '>' + esc(s) + '</text>';
  }

  /** A block of one or more label lines beside a mark of radius r. pos is a compass side. Returns the SVG and its box. */
  function block(x, y, r, pos, lines, dx, dy) {
    var H = 0, W = 0, i, L, anchor = 'start', bx = x, top = y, d = r * 0.7071, x1, svg = '', yy;
    for (i = 0; i < lines.length; i++) {
      L = lines[i]; L.size = L.size || 12; L.w = tw(L.t, L.size, L.kufi, L.weight >= 600);
      L.h = L.size + 2.5; H += L.h; if (L.w > W) W = L.w;
    }
    switch (pos) {
      case 'E': bx = x + r + 5; top = y - H / 2; break;
      case 'W': anchor = 'end'; bx = x - r - 5; top = y - H / 2; break;
      case 'N': anchor = 'middle'; top = y - r - 4 - H; break;
      case 'S': anchor = 'middle'; top = y + r + 3; break;
      case 'NE': bx = x + d + 3; top = y - d - 2 - H; break;
      case 'NW': anchor = 'end'; bx = x - d - 3; top = y - d - 2 - H; break;
      case 'SE': bx = x + d + 3; top = y + d + 1; break;
      default: anchor = 'end'; bx = x - d - 3; top = y + d + 1;          // SW
    }
    bx += dx || 0; top += dy || 0;
    x1 = anchor === 'start' ? bx : anchor === 'end' ? bx - W : bx - W / 2;
    yy = top;
    for (i = 0; i < lines.length; i++) {
      L = lines[i];
      svg += T(bx, yy + L.size * 0.82, L.t, { size: L.size, kufi: L.kufi, weight: L.weight, italic: L.italic, fill: L.fill, opacity: L.opacity, anchor: anchor, spacing: L.spacing });
      yy += L.h;
    }
    return { svg: svg, box: [x1 - 2, top - 1, x1 + W + 2, top + H + 1] };
  }
  /** A block that may not leave its view: it is pushed back in sideways. */
  function blockIn(P, x, y, r, pos, lines, dx, dy) {
    var b = block(x, y, r, pos, lines, dx, dy), sh = 0;
    if (b.box[0] < P.x + 3) sh = P.x + 3 - b.box[0]; else if (b.box[2] > P.x + P.w - 3) sh = P.x + P.w - 3 - b.box[2];
    return sh ? block(x, y, r, pos, lines, (dx || 0) + sh, dy) : b;
  }
  /** A stop's label on at most two lines of a given width; what is left over ends in three dots. */
  function wrap2(t, maxW, size) {
    if (tw(t, size) <= maxW) return [t];
    var words = t.split(/\s+/), a = '', i = 0, b, sp;
    while (i < words.length && tw((a ? a + ' ' : '') + words[i], size) <= maxW) { a = (a ? a + ' ' : '') + words[i]; i++; }
    if (!a) { a = words[0]; i = 1; }
    b = words.slice(i).join(' ');
    if (!b) return [a];
    if (tw(b, size) > maxW) {
      while (b.length > 3 && tw(b + '\u2026', size) > maxW) { sp = b.lastIndexOf(' '); b = b.slice(0, sp > 0 ? sp : b.length - 1); }
      b = b.replace(/[ ,;:.]+$/, '') + '\u2026';
    }
    return [a, b];
  }
  function cut(t, n) {
    if (t.length <= n) return t;
    t = t.slice(0, n); var i = t.lastIndexOf(' ');
    return (i > n * 0.5 ? t.slice(0, i) : t).replace(/[ ,;:.]+$/, '') + '\u2026';
  }
  /** true when a line [[x, y]] passes through a box grown by pad. */
  function lineHits(line, b, pad) {
    var x1 = b[0] - pad, y1 = b[1] - pad, x2 = b[2] + pad, y2 = b[3] + pad, i, a, c, t0, t1, dx, dy, k, p, q, r, ok;
    for (i = 1; i < line.length; i++) {
      a = line[i - 1]; c = line[i];
      if (Math.max(a[0], c[0]) < x1 || Math.min(a[0], c[0]) > x2 || Math.max(a[1], c[1]) < y1 || Math.min(a[1], c[1]) > y2) continue;
      dx = c[0] - a[0]; dy = c[1] - a[1]; t0 = 0; t1 = 1; ok = true;
      p = [-dx, dx, -dy, dy]; q = [a[0] - x1, x2 - a[0], a[1] - y1, y2 - a[1]];
      for (k = 0; k < 4 && ok; k++) {
        if (p[k] === 0) { if (q[k] < 0) ok = false; }
        else { r = q[k] / p[k]; if (p[k] < 0) { if (r > t1) ok = false; else if (r > t0) t0 = r; } else { if (r < t0) ok = false; else if (r < t1) t1 = r; } }
      }
      if (ok) return true;
    }
    return false;
  }
  function hit(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  function hitsAny(box, boxes) { for (var i = 0; i < boxes.length; i++) if (hit(box, boxes[i])) return true; return false; }

  /** Douglas-Peucker on [[x, y]]; `must` is an index that is always kept. Returns the kept indices. */
  function dpKeep(pts, tol, must) {
    var n = pts.length, keep = [], stack = [[0, n - 1]], seg, a, b, i, worst, wi, dx, dy, L, t, d, out = [];
    if (n < 3) { for (i = 0; i < n; i++) out.push(i); return out; }
    keep[0] = keep[n - 1] = true;
    if (must > 0 && must < n - 1) { keep[must] = true; stack = [[0, must], [must, n - 1]]; }
    while (stack.length) {
      seg = stack.pop(); a = seg[0]; b = seg[1];
      if (b <= a + 1) continue;
      dx = pts[b][0] - pts[a][0]; dy = pts[b][1] - pts[a][1]; L = dx * dx + dy * dy; worst = -1; wi = -1;
      for (i = a + 1; i < b; i++) {
        t = L ? Math.max(0, Math.min(1, ((pts[i][0] - pts[a][0]) * dx + (pts[i][1] - pts[a][1]) * dy) / L)) : 0;
        d = hyp(pts[i][0] - pts[a][0] - t * dx, pts[i][1] - pts[a][1] - t * dy);
        if (d > worst) { worst = d; wi = i; }
      }
      if (worst > tol) { keep[wi] = true; stack.push([a, wi]); stack.push([wi, b]); }
    }
    for (i = 0; i < n; i++) if (keep[i]) out.push(i);
    return out;
  }

  function pathOf(pts) {
    var s = '', i;
    for (i = 0; i < pts.length; i++) s += (i ? 'L' : 'M') + n1(pts[i][0]) + ' ' + n1(pts[i][1]);
    return s;
  }

  /** Moves a line sideways. offAt(i) is the shift to the left of travel, in px, at point i. */
  function offsetLine(pts, offAt) {
    var n = pts.length, out = [], i, o, a, b, c, d1, d2, nx, ny, L, m;
    function unit(x, y) { var l = hyp(x, y) || 1; return [x / l, y / l]; }
    for (i = 0; i < n; i++) {
      o = offAt(i); c = pts[i];
      if (!o) { out.push(c); continue; }
      a = pts[Math.max(0, i - 1)]; b = pts[Math.min(n - 1, i + 1)];
      d1 = unit(c[0] - a[0], c[1] - a[1]); d2 = unit(b[0] - c[0], b[1] - c[1]);
      if (i === 0) d1 = d2; if (i === n - 1) d2 = d1;
      nx = d1[1] + d2[1]; ny = -(d1[0] + d2[0]); L = hyp(nx, ny);
      if (L < 1e-6) { nx = d1[1]; ny = -d1[0]; L = 1; }
      nx /= L; ny /= L;
      m = 1 / Math.max(0.55, nx * d1[1] - ny * d1[0]);
      out.push([c[0] + nx * o * m, c[1] + ny * o * m]);
    }
    return out;
  }

  function placeholder(w, h, msg) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="' + esc(msg) + '">' +
      '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (h - 1) + '" fill="' + COL.soot + '" stroke="' + COL.walnut + '"/>' +
      T(w / 2, h / 2, msg, { anchor: 'middle', fill: COL.wool, size: 13, halo: false }) + '</svg>';
  }

  // ================================================================== 1. THE COUNTRY MAP
  var CW = 1200, CH = 620, PANEL_H = 590;
  var MAIN = { x: 0, y: 0, w: CW, h: PANEL_H, lon0: 61.5, lat0: 37.25, k: 173.4, scale: 1 };
  // the first 50 km east of Bamyan, three times larger
  var DETAIL = { x: 380, y: 150, w: 380, h: 214, lon0: 67.52, lat0: 34.995, k: 173.4 * 3, scale: 3 };

  function proj(P, lon, lat, k35) { return [P.x + (lon - P.lon0) * k35 * P.k, P.y + (P.lat0 - lat) * P.k]; }
  function inside(P, pt, pad) { pad = pad || 0; return pt[0] >= P.x + pad && pt[0] <= P.x + P.w - pad && pt[1] >= P.y + pad && pt[1] <= P.y + P.h - pad; }

  function roads() {
    if (cache.roads) return cache.roads;
    var G = root.GEO.country, out = {}, k, p, n, i, r;
    for (k in G.roads) {
      p = G.roads[k].p; n = p.length / 3; r = { lon: [], lat: [], km: [], shared: G.roads[k].shared || 0, total: G.roads[k].km };
      for (i = 0; i < n; i++) { r.lon.push(p[3 * i] / 1e4); r.lat.push(p[3 * i + 1] / 1e4); r.km.push(p[3 * i + 2] / 10); }
      out[k] = r;
    }
    cache.roads = out;
    return out;
  }

  /** [lon, lat] at a distance along a road, read from the road line itself. */
  function atKm(r, km) {
    var lo = 0, hi = r.km.length - 1, mid, t;
    if (km <= r.km[0]) return [r.lon[0], r.lat[0]];
    if (km >= r.km[hi]) return [r.lon[hi], r.lat[hi]];
    while (hi - lo > 1) { mid = (lo + hi) >> 1; if (r.km[mid] <= km) lo = mid; else hi = mid; }
    t = (km - r.km[lo]) / ((r.km[hi] - r.km[lo]) || 1);
    return [r.lon[lo] + t * (r.lon[hi] - r.lon[lo]), r.lat[lo] + t * (r.lat[hi] - r.lat[lo])];
  }

  /** Nearest point of a road to a free point: {off (km), km, lon, lat}. For stops given with lat and lon. */
  function nearestOn(r, lon, lat, k35) {
    var best = { off: 1e9, km: 0, lon: lon, lat: lat }, i, ax, ay, dx, dy, L, t, d, px = lon * k35, py = lat;
    for (i = 0; i < r.lon.length - 1; i++) {
      ax = r.lon[i] * k35; ay = r.lat[i]; dx = r.lon[i + 1] * k35 - ax; dy = r.lat[i + 1] - ay; L = dx * dx + dy * dy;
      t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      d = hyp(px - ax - t * dx, py - ay - t * dy) * KM_PER_DEG;
      if (d < best.off) best = { off: d, km: r.km[i] + t * (r.km[i + 1] - r.km[i]), lon: (ax + t * dx) / k35, lat: ay + t * dy };
    }
    return best;
  }

  var ALIAS = {
    'Bamyan': ['bamyan', 'bamiyan', 'bamian'],
    'Shahr-e Zohak': ['shahr e zohak', 'shahr i zohak', 'zohak', 'zuhak', 'the red city'],
    'Charikar': ['charikar'], 'Kabul': ['kabul'], 'Maidan Shahr': ['maidan shahr', 'maidan shar', 'maidan'],
    'Band-e Amir': ['band e amir', 'band i amir', 'bande amir'], 'Yakawlang': ['yakawlang', 'yakaolang', 'yakawlang town'],
    'Chaghcharan': ['chaghcharan', 'chaghcheran', 'firozkoh', 'firuzkoh'], 'Herat': ['herat'],
    'Doshi': ['doshi', 'dushi'], 'Pul-e Khumri': ['pul e khumri', 'pul i khumri', 'puli khumri', 'pol e khomri'],
    'Aybak': ['aybak', 'aibak', 'samangan'], 'Mazar-e Sharif': ['mazar e sharif', 'mazar i sharif', 'mazar sharif', 'mazar'],
    'Shibar pass': ['shibar pass', 'shibar'], 'Hajigak pass': ['hajigak pass', 'hajigak'],
    'Salang tunnel': ['salang tunnel', 'salang pass', 'salang']
  };
  /** A town or pass of the country map by name; forgiving about spelling and extra words ("Kabul old city"). */
  function findTown(name) {
    var G = root.GEO && root.GEO.country, q = ' ' + norm(name) + ' ', best = null, bl = 0, k, i, a, t;
    if (!G || q === '  ') return null;
    for (k in ALIAS) for (i = 0; i < ALIAS[k].length; i++) {
      a = ALIAS[k][i];
      if (q.indexOf(' ' + a + ' ') >= 0 && a.length > bl) { best = k; bl = a.length; }
    }
    if (!best) return null;
    for (i = 0; i < G.towns.length; i++) { t = G.towns[i]; if (t.n === best) return t; }
    return null;
  }

  // Hand-placed labels. [side, dx, dy]. Main map and detail map each have their own.
  var LAB_MAIN = {
    'Bamyan': ['SW', -2, 4], 'Band-e Amir': ['N', -3, -4], 'Yakawlang': ['NW', 0, 0], 'Chaghcharan': ['S', 0, 0], 'Herat': ['N', 8, 0],
    'Charikar': ['E', 0, -2], 'Kabul': ['E', 0, 2], 'Maidan Shahr': ['S', 0, 0], 'Doshi': ['E', 0, 0], 'Pul-e Khumri': ['E', 0, 0],
    'Aybak': ['W', 0, 0], 'Mazar-e Sharif': ['N', 0, 0], 'Salang tunnel': ['E', 0, 0],
    'Ghorband valley': ['S', -24, 4], 'Shibar district': ['W', 0, -2]
  };
  var LAB_DETAIL = {
    'Bamyan': ['SW', 0, 2], 'Shahr-e Zohak': ['NW', 0, -3], 'Shibar pass': ['S', 0, 2], 'Hajigak pass': ['E', 2, 0]
  };

  function country(opts) {
    opts = opts || {};
    var G = root.GEO && root.GEO.country;
    if (!G) return placeholder(CW, CH, 'The road map needs data/geo.js');
    var R = roads(), K35 = G.k35, id = 'bmc' + (++uid);
    var hl = (opts.highlight === 'A' || opts.highlight === 'B' || opts.highlight === 'C') ? opts.highlight : null;
    var i, j, k, t, s = '', missing = [];

    // ---- stops: which town, which number, where on the story's road
    var stops = [], seen = {}, src = opts.stops || [], count = { A: 0, B: 0, C: 0 }, sRoad = hl;
    for (i = 0; i < src.length; i++) {
      t = findTown(src[i] && src[i].place);
      if (t) for (k in count) if (t.on[k] != null) count[k]++;
    }
    if (!sRoad && src.length) sRoad = count.A >= count.B && count.A >= count.C ? 'A' : (count.B >= count.C ? 'B' : 'C');
    for (i = 0; i < src.length; i++) {
      var sp = src[i] || {}, st = null;
      t = (typeof sp.lat === 'number' && typeof sp.lon === 'number') ? null : findTown(sp.place);
      if (t) st = { name: t.n, kind: t.k, h: t.h, lon: t.lon, lat: t.lat, km: sRoad && t.on[sRoad] != null ? t.on[sRoad] : null, town: t };
      else if (typeof sp.lat === 'number' && typeof sp.lon === 'number') {
        var nr = sRoad ? nearestOn(R[sRoad], sp.lon, sp.lat, K35) : { off: 1e9 };
        st = nr.off <= 5 ? { name: String(sp.place || ''), kind: 'town', lon: nr.lon, lat: nr.lat, km: nr.km } : { name: String(sp.place || ''), kind: 'town', lon: sp.lon, lat: sp.lat, km: null };
      }
      if (!st) { missing.push(String(sp.place)); continue; }
      st.label = sp.label && norm(sp.label) !== norm(st.name) ? cut(String(sp.label), 60) : '';
      st.num = String(stops.length + 1);
      if (seen[st.name]) { seen[st.name].num += ', ' + st.num; stops.push({ dup: true, km: st.km, name: st.name, lon: st.lon, lat: st.lat }); continue; }
      seen[st.name] = st; stops.push(st);
    }
    var sCol = sRoad ? STORY[sRoad].col : COL.plaster;

    // ---- one view of the roads (the main map, or the detail), clipped to its box
    function view(P, isDetail) {
      var o = '', boxes = [], marks = '', labels = '', kmLabels = '', key, r, pts, keepI, sh, line, w = {}, op = {}, state = {};
      var LAB = isDetail ? LAB_DETAIL : LAB_MAIN, taper = isDetail ? 26 : 12;
      function PX(lon, lat) { return proj(P, lon, lat, K35); }
      for (key in STORY) {
        state[key] = hl == null ? 'equal' : (hl === key ? 'strong' : 'faint');
        w[key] = (state[key] === 'strong' ? 4.4 : state[key] === 'equal' ? 3.2 : 2.1) * (isDetail ? 1.2 : 1);
        op[key] = state[key] === 'faint' ? 0.5 : 1;
      }
      // road lines on screen; the east and north roads run side by side on their shared part
      var lines = {};
      for (key in R) {
        r = R[key]; pts = [];
        for (i = 0; i < r.lon.length; i++) pts.push(PX(r.lon[i], r.lat[i]));
        keepI = dpKeep(pts, 0.3, r.shared); sh = 0; line = [];
        for (i = 0; i < keepI.length; i++) { line.push(pts[keepI[i]]); if (keepI[i] === r.shared) sh = i; }
        if (key === 'A' || key === 'C') {
          line = (function (line, sh, off) {
            var dist = [0], q;
            for (q = 1; q < line.length; q++) dist.push(dist[q - 1] + hyp(line[q][0] - line[q - 1][0], line[q][1] - line[q - 1][1]));
            return offsetLine(line, function (q) { return q <= sh ? off : off * Math.max(0, 1 - (dist[q] - dist[sh]) / taper); });
          })(line, sh, key === 'C' ? w.A / 2 + 0.35 : -(w.C / 2 + 0.35));
        }
        lines[key] = line;
      }
      // the south road: no story's road, drawn faint
      o += '<path d="' + pathOf(lines.S) + '" fill="none" stroke="' + COL.wool + '" stroke-width="' + (isDetail ? 1.6 : 1.3) + '" stroke-dasharray="1 4" stroke-linecap="round" opacity="0.6"/>';
      var order = ['B', 'A', 'C'].sort(function (a, b) { return (state[a] === 'faint' ? 0 : 1) - (state[b] === 'faint' ? 0 : 1); });
      for (i = 0; i < order.length; i++) if (state[order[i]] !== 'faint')
        o += '<path d="' + pathOf(lines[order[i]]) + '" fill="none" stroke="' + COL.soot + '" stroke-width="' + n1(w[order[i]] + 2.6) + '" stroke-linejoin="round" stroke-linecap="round"/>';
      for (i = 0; i < order.length; i++) {
        key = order[i];
        o += '<path d="' + pathOf(lines[key]) + '" fill="none" stroke="' + STORY[key].col + '" stroke-width="' + n1(w[key]) + '" stroke-linejoin="round" stroke-linecap="round"' + (op[key] < 1 ? ' opacity="' + op[key] + '"' : '') + ' data-story="' + key + '"/>';
      }

      // the detail says where each road goes on to, at the edge where it leaves
      if (isDetail) {
        var EXITS = { A: 'to Charikar', B: 'to Band-e Amir', C: 'to Doshi', S: 'to Maidan Shahr' }, ek, ln, ex, fa, ec, eb;
        for (ek in EXITS) {
          ln = lines[ek]; ex = null;
          for (i = ln.length - 1; i > 0; i--) if (inside(P, ln[i - 1]) && !inside(P, ln[i])) { ex = [ln[i - 1], ln[i]]; break; }
          if (!ex) continue;
          fa = ek === 'S' ? 0.75 : (hl && hl !== ek ? 0.7 : 1); ec = ek === 'S' ? COL.wool : STORY[ek].col;
          var eL = [{ t: EXITS[ek], size: 11.5, fill: ec, opacity: fa }], ey = Math.min(ex[0][1], ex[1][1]), exx = Math.max(ex[0][0], ex[1][0]);
          if (ek === 'A') eb = block(P.x + P.w - 6, ey - 5, 0, 'NW', eL, 3, 0);
          else if (ek === 'B') { eb = block(P.x + 6, ey - 5, 0, 'NE', eL, -3, 0); for (j = 0; j < 8 && lineHits(ln, eb.box, 1.5); j++) eb = block(P.x + 6, ey - 5, 0, 'NE', eL, -3, -4 * (j + 1)); }
          else if (ek === 'C') eb = block(exx + 6, P.y + 5, 0, 'SE', eL, 0, 0);
          else { eb = block(exx + 6, P.y + P.h - 5, 0, 'NE', eL, 0, 0); if (eb.box[2] > P.x + P.w - 3) eb = block(Math.min(ex[0][0], ex[1][0]) - 6, P.y + P.h - 5, 0, 'NW', eL, 0, 0); }
          labels += eb.svg; boxes.push(eb.box);
        }
      }

      // marks and their labels
      var dExt = [DETAIL.lon0, DETAIL.lon0 + DETAIL.w / (DETAIL.k * K35), DETAIL.lat0 - DETAIL.h / DETAIL.k, DETAIL.lat0];
      function inDetail(lon, lat) { return lon > dExt[0] && lon < dExt[1] && lat > dExt[2] && lat < dExt[3]; }
      function strong(tn) { if (!hl) return true; return tn.on && tn.on[hl] != null; }
      function tri(x, y, sz, fill, opac) {
        return '<path d="M' + n1(x) + ' ' + n1(y - sz * 0.62) + 'L' + n1(x + sz * 0.6) + ' ' + n1(y + sz * 0.42) + 'L' + n1(x - sz * 0.6) + ' ' + n1(y + sz * 0.42) + 'Z" fill="' + fill + '" stroke="' + COL.soot + '" stroke-width="1.2" stroke-linejoin="round"' + (opac < 1 ? ' opacity="' + opac + '"' : '') + '/>';
      }
      var items = [];
      for (i = 0; i < G.towns.length; i++) { t = G.towns[i]; items.push({ t: t, stop: seen[t.n] || null, name: t.n, kind: t.k, h: t.h, lon: t.lon, lat: t.lat }); }
      for (i = 0; i < stops.length; i++) if (!stops[i].dup && !stops[i].town) items.push({ t: { on: {} }, stop: stops[i], name: stops[i].name, kind: 'town', lon: stops[i].lon, lat: stops[i].lat });
      // stops first, so that their labels win a place
      items.sort(function (a, b) { return (b.stop ? 1 : 0) + (b.kind === 'start' ? 2 : 0) - (a.stop ? 1 : 0) - (a.kind === 'start' ? 2 : 0); });
      for (i = 0; i < items.length; i++) {
        var it = items[i], p = PX(it.lon, it.lat), isStart = it.kind === 'start', isPass = it.kind === 'pass' || it.kind === 'near';
        if (!inside(P, p, 3)) continue;
        var str = it.stop ? true : strong(it.t), fade = str ? 1 : 0.6, r0, m = '', numW;
        if (it.kind === 'near') fade = 0.62;
        if (it.stop) {
          numW = it.stop.num.length > 2 ? tw(it.stop.num, 11, true, true) + 9 : 0; r0 = 8.6;
          if (isStart) m += '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="12.2" fill="' + COL.soot + '" stroke="' + COL.plaster + '" stroke-width="1.4"/>';
          if (numW) m += '<rect x="' + n1(p[0] - numW / 2) + '" y="' + n1(p[1] - r0) + '" width="' + n1(numW) + '" height="' + n1(2 * r0) + '" rx="' + r0 + '" fill="' + sCol + '" stroke="' + COL.soot + '" stroke-width="1.5"/>';
          else m += '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="' + r0 + '" fill="' + sCol + '" stroke="' + COL.soot + '" stroke-width="1.5"/>';
          m += T(p[0], p[1] + 4, it.stop.num, { kufi: true, size: 11, weight: 700, fill: COL.soot, anchor: 'middle', halo: false });
          if (isStart) r0 = 12.2; else if (numW) r0 = Math.max(r0, numW / 2);
        } else if (isStart) {
          r0 = 8.2;
          m += '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="8.2" fill="' + COL.soot + '" stroke="' + COL.plaster + '" stroke-width="1.6"/><circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="4.2" fill="' + COL.plaster + '"/>';
        } else if (isPass) {
          r0 = 5.5; m += tri(p[0], p[1], isDetail ? 11 : 9, COL.wool, fade);
        } else {
          r0 = isDetail ? 4.4 : 3.6;
          m += '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="' + r0 + '" fill="' + (str ? COL.plaster : COL.wool) + '" stroke="' + COL.soot + '" stroke-width="1.4"' + (fade < 1 ? ' opacity="' + fade + '"' : '') + '/>';
        }
        marks += m;
        boxes.push([p[0] - r0 - 1, p[1] - r0 - 1, p[0] + r0 + 1, p[1] + r0 + 1]);
        // on the main map the crowded first 50 km carry no names: the detail names them
        if (!isDetail && !isStart && inDetail(it.lon, it.lat)) continue;
        var lab = LAB[it.name] || ['E', 0, 0], ls = [];
        if (isPass) {
          ls.push({ t: it.name, size: 11.5, italic: true, fill: COL.wool, opacity: it.stop ? 1 : Math.max(fade, 0.8) });
          if (it.h) ls.push({ t: it.h, size: 11, fill: COL.wool, opacity: it.stop ? 0.9 : 0.75 });
        } else {
          ls.push({ t: it.name, kufi: true, size: isStart ? 15 : 12.5, weight: isStart ? 700 : 500, fill: str ? COL.plaster : COL.wool, opacity: fade < 1 ? 0.75 : null });
        }
        if (it.stop && it.stop.label) { var wl = wrap2(it.stop.label, isDetail ? 112 : 90, 11.5); for (j = 0; j < wl.length; j++) ls.push({ t: wl[j], size: 11.5, fill: COL.wool }); }
        var b = blockIn(P, p[0], p[1], r0, lab[0], ls, lab[1], lab[2]);
        labels += b.svg; boxes.push(b.box);
      }

      // distances between stops, written beside the road
      if (sRoad && stops.length > 1) {
        var on = [], rr = R[sRoad], pxKm = P.k / KM_PER_DEG;
        for (i = 0; i < stops.length; i++) if (stops[i].km != null) on.push(stops[i]);
        for (i = 0; i < on.length - 1; i++) {
          var a = on[i], c = on[i + 1], d = Math.abs(c.km - a.km), pa = PX(a.lon, a.lat), pc = PX(c.lon, c.lat), both = inDetail(a.lon, a.lat) && inDetail(c.lon, c.lat);
          if (d < 0.5 || a.dup || c.dup || (isDetail ? !both : both) || hyp(pa[0] - pc[0], pa[1] - pc[1]) < 26) continue;
          var txt = Math.round(d) + ' km', wT = tw(txt, 11.5, false, true), done = false, fr = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75], sd = [1, -1], u, v, far, gaps = [10, 15, 21];
          for (far = 0; far < gaps.length && !done; far++) for (u = 0; u < fr.length && !done; u++) for (v = 0; v < 2 && !done; v++) {
            var km0 = a.km + (c.km - a.km) * fr[u], q0 = atKm(rr, km0 - 3 / pxKm), q1 = atKm(rr, km0 + 3 / pxKm), qm = atKm(rr, km0);
            var s0 = PX(q0[0], q0[1]), s1 = PX(q1[0], q1[1]), sm = PX(qm[0], qm[1]), tx = s1[0] - s0[0], ty = s1[1] - s0[1], tl = hyp(tx, ty) || 1;
            var nx = ty / tl, ny = -tx / tl; if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }       // first try: above the road
            nx *= sd[v]; ny *= sd[v];
            var off = gaps[far] + Math.abs(nx) * wT / 2 + Math.abs(ny) * 2, cx = sm[0] + nx * off, cy = sm[1] + ny * off;
            var bb = [cx - wT / 2 - 1, cy - 8, cx + wT / 2 + 1, cy + 6];
            if (!inside(P, [bb[0], bb[1]], 2) || !inside(P, [bb[2], bb[3]], 2) || hitsAny(bb, boxes) || lineHits(lines[sRoad], bb, 2.5)) continue;
            kmLabels += T(cx, cy + 3.6, txt, { size: 11.5, weight: 700, anchor: 'middle', fill: sCol });
            boxes.push(bb); done = true;
          }
        }
      }
      return { roads: o, marks: marks, labels: labels + kmLabels, lines: lines };
    }

    // ---- the frame, the land, the main view
    s += '<defs><clipPath id="' + id + 'm"><rect x="0" y="0" width="' + CW + '" height="' + PANEL_H + '"/></clipPath>' +
      '<clipPath id="' + id + 'd"><rect x="' + DETAIL.x + '" y="' + DETAIL.y + '" width="' + DETAIL.w + '" height="' + DETAIL.h + '"/></clipPath></defs>';
    s += '<rect x="0" y="0" width="' + CW + '" height="' + PANEL_H + '" fill="' + COL.deep + '"/>';
    var land = '', lp;
    for (i = 0; i < G.outline.length; i++) {
      lp = [];
      for (j = 0; j < G.outline[i].length; j += 2) lp.push(proj(MAIN, G.outline[i][j] / 1e3, G.outline[i][j + 1] / 1e3, K35));
      land += pathOf(lp) + 'Z';
    }
    var mainV = view(MAIN, false), detV = view(DETAIL, true);
    s += '<g clip-path="url(#' + id + 'm)">';
    if (land) s += '<path d="' + land + '" fill="' + COL.ground + '" stroke="' + COL.wool + '" stroke-opacity="0.45" stroke-width="1" stroke-linejoin="round"/>';
    s += mainV.roads;
    // the box that the detail enlarges
    var dTL = proj(MAIN, DETAIL.lon0, DETAIL.lat0, K35), dw = DETAIL.w / DETAIL.scale, dh = DETAIL.h / DETAIL.scale;
    var cx0 = dTL[0], cy0 = dTL[1], cx1 = dTL[0] + dw, cy1 = dTL[1] + dh, tk = 9;
    s += '<path d="M' + n1(cx0) + ' ' + n1(cy0 + tk) + 'v' + (-tk) + 'h' + tk + 'M' + n1(cx1 - tk) + ' ' + n1(cy0) + 'h' + tk + 'v' + tk + 'M' + n1(cx1) + ' ' + n1(cy1 - tk) + 'v' + tk + 'h' + (-tk) + '" fill="none" stroke="' + COL.wool + '" stroke-width="1.1" opacity="0.85"/>';
    s += '<path d="M' + n1(cx0) + ' ' + n1(cy0) + 'L' + (DETAIL.x + DETAIL.w) + ' ' + DETAIL.y + '" stroke="' + COL.wool + '" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.5" fill="none"/>';
    s += mainV.marks + mainV.labels + '</g>';

    // ---- the detail: the first 50 km, three times larger
    s += '<rect x="' + DETAIL.x + '" y="' + DETAIL.y + '" width="' + DETAIL.w + '" height="' + DETAIL.h + '" fill="' + COL.ground + '"/>';
    s += '<g clip-path="url(#' + id + 'd)">' + detV.roads;
    s += detV.marks + detV.labels + '</g>';
    s += '<rect x="' + (DETAIL.x + 0.5) + '" y="' + (DETAIL.y + 0.5) + '" width="' + (DETAIL.w - 1) + '" height="' + (DETAIL.h - 1) + '" fill="none" stroke="' + COL.wool + '" stroke-opacity="0.7" stroke-width="1"/>';
    s += T(DETAIL.x, DETAIL.y - 7, 'Detail: the first 50 km east of Bamyan, three times larger', { size: 12, fill: COL.wool });

    // ---- where in the country: the whole outline, small
    if (G.outline.length) {
      var LOC = { x: 22, y: 34, k: 11.2 }, lo = '', q, bb = [1e9, 1e9, -1e9, -1e9];
      for (i = 0; i < G.outline.length; i++) for (j = 0; j < G.outline[i].length; j += 2) {
        bb[0] = Math.min(bb[0], G.outline[i][j] / 1e3); bb[2] = Math.max(bb[2], G.outline[i][j] / 1e3);
        bb[1] = Math.min(bb[1], G.outline[i][j + 1] / 1e3); bb[3] = Math.max(bb[3], G.outline[i][j + 1] / 1e3);
      }
      var lproj = function (lon, lat) { return [LOC.x + (lon - bb[0]) * K35 * LOC.k, LOC.y + (bb[3] - lat) * LOC.k]; };
      for (i = 0; i < G.outline.length; i++) {
        lp = [];
        for (j = 0; j < G.outline[i].length; j += 2) lp.push(lproj(G.outline[i][j] / 1e3, G.outline[i][j + 1] / 1e3));
        k = dpKeep(lp, 0.5, 0); q = [];
        for (j = 0; j < k.length; j++) q.push(lp[k[j]]);
        lo += pathOf(q) + 'Z';
      }
      var f0 = lproj(MAIN.lon0, MAIN.lat0), f1 = lproj(MAIN.lon0 + CW / (MAIN.k * K35), MAIN.lat0 - PANEL_H / MAIN.k), bm = lproj(67.828, 34.825);
      var lw = (bb[2] - bb[0]) * K35 * LOC.k, lh = (bb[3] - bb[1]) * LOC.k;
      s += '<rect x="' + (LOC.x - 10) + '" y="' + (LOC.y - 22) + '" width="' + n1(lw + 20) + '" height="' + n1(lh + 32) + '" fill="' + COL.deep + '" stroke="' + COL.wool + '" stroke-opacity="0.35"/>';
      s += T(LOC.x - 2, LOC.y - 7, 'Afghanistan', { size: 11.5, fill: COL.wool, halo: false });
      s += '<path d="' + lo + '" fill="' + COL.ground + '" stroke="' + COL.wool + '" stroke-opacity="0.6" stroke-width="0.9" stroke-linejoin="round"/>';
      s += '<rect x="' + n1(f0[0]) + '" y="' + n1(f0[1]) + '" width="' + n1(f1[0] - f0[0]) + '" height="' + n1(f1[1] - f0[1]) + '" fill="' + COL.plaster + '" fill-opacity="0.07" stroke="' + COL.plaster + '" stroke-width="0.9"/>';
      s += '<circle cx="' + n1(bm[0]) + '" cy="' + n1(bm[1]) + '" r="2.4" fill="' + COL.plaster + '"/>';
      s += T(f0[0] + 3, f1[1] + 12, 'this map', { size: 11, fill: COL.wool, halo: false });
    }

    // ---- key, scale bar, north arrow
    var kx = 388, ky = 538, row = 17, pxKm = MAIN.k / KM_PER_DEG, key, kk = ['A', 'B', 'C'];
    for (i = 0; i < 3; i++) {
      key = kk[i]; var dim = hl && hl !== key;
      s += '<path d="M' + kx + ' ' + (ky + i * row) + 'h26" stroke="' + STORY[key].col + '" stroke-width="' + (dim ? 2.1 : 3.6) + '" stroke-linecap="round"' + (dim ? ' opacity="0.5"' : '') + '/>';
      s += T(kx + 34, ky + i * row + 4, key, { kufi: true, size: 12, weight: 700, fill: STORY[key].col, opacity: dim ? 0.7 : null, halo: false });
      s += T(kx + 48, ky + i * row + 4, STORY[key].road + ' to ' + STORY[key].to + ', ' + Math.round(R[key].total) + ' km', { size: 12, fill: dim ? COL.wool : COL.plaster, opacity: dim ? 0.7 : null, halo: false });
    }
    var k2 = kx + 262;
    s += '<path d="M' + k2 + ' ' + ky + 'h26" stroke="' + COL.wool + '" stroke-width="1.4" stroke-dasharray="1 4" stroke-linecap="round" opacity="0.7"/>';
    s += T(k2 + 34, ky + 4, 'South road by the Hajigak pass: no story goes there', { size: 12, fill: COL.wool, halo: false });
    s += '<path d="M' + (k2 + 13) + ' ' + (ky + row - 5.5) + 'l5.4 9.4h-10.8z" fill="' + COL.wool + '"/>';
    s += T(k2 + 34, ky + row + 4, 'Pass, with its height', { size: 12, fill: COL.wool, halo: false });
    if (stops.length) {
      s += '<circle cx="' + (k2 + 13) + '" cy="' + (ky + 2 * row) + '" r="7.4" fill="' + sCol + '"/>' + T(k2 + 13, ky + 2 * row + 3.8, '1', { kufi: true, size: 10.5, weight: 700, fill: COL.soot, anchor: 'middle', halo: false });
      s += T(k2 + 34, ky + 2 * row + 4, 'Stop, in the order of the story. Distances run along the road.', { size: 12, fill: COL.wool, halo: false });
    } else {
      s += '<circle cx="' + (k2 + 13) + '" cy="' + (ky + 2 * row) + '" r="6.4" fill="' + COL.soot + '" stroke="' + COL.plaster + '" stroke-width="1.4"/><circle cx="' + (k2 + 13) + '" cy="' + (ky + 2 * row) + '" r="3.2" fill="' + COL.plaster + '"/>';
      s += T(k2 + 34, ky + 2 * row + 4, 'Bamyan: every story starts here', { size: 12, fill: COL.wool, halo: false });
    }
    var sx = 24, sy = 566, km100 = 100 * pxKm;
    s += '<path d="M' + sx + ' ' + sy + 'h' + n1(2 * km100) + 'M' + sx + ' ' + (sy - 5) + 'v5M' + n1(sx + km100 / 2) + ' ' + (sy - 3) + 'v3M' + n1(sx + km100) + ' ' + (sy - 5) + 'v5M' + n1(sx + 2 * km100) + ' ' + (sy - 5) + 'v5" stroke="' + COL.plaster + '" stroke-width="1.3" fill="none"/>';
    s += T(sx, sy - 9, '0', { size: 11, anchor: 'middle', fill: COL.wool }) + T(sx + km100, sy - 9, '100', { size: 11, anchor: 'middle', fill: COL.wool }) + T(sx + 2 * km100, sy - 9, '200 km', { size: 11, anchor: 'middle', fill: COL.wool });
    var ax = 1170, ay = 62;
    s += '<path d="M' + ax + ' ' + ay + 'v-30" stroke="' + COL.plaster + '" stroke-width="1.3"/><path d="M' + ax + ' ' + (ay - 38) + 'l4.6 10h-9.2z" fill="' + COL.plaster + '"/>' + T(ax, ay + 14, 'N', { kufi: true, size: 12, anchor: 'middle', fill: COL.plaster, halo: false });

    s += '<rect x="0.5" y="0.5" width="' + (CW - 1) + '" height="' + (PANEL_H - 1) + '" fill="none" stroke="' + COL.walnut + '"/>';
    s += T(2, CH - 10, CREDIT, { size: 11.5, fill: COL.wool, halo: false, opacity: 0.85 });
    if (!G.outline.length) s += T(CW - 2, CH - 10, 'Country outline not drawn: no data.', { size: 11.5, fill: COL.wool, anchor: 'end', halo: false, opacity: 0.85 });

    var al = 'Road map of central and northern Afghanistan: the three story roads out of Bamyan. ' +
      'A, east road to Kabul, ' + Math.round(R.A.total) + ' km. B, west road to Herat, ' + Math.round(R.B.total) + ' km. C, north road to Mazar-e Sharif, ' + Math.round(R.C.total) + ' km. ' +
      'The east and north roads share the first ' + Math.round(G.split.northKm) + ' km.' + (hl ? ' Story ' + hl + ' is drawn strong.' : '');
    if (stops.length) {
      al += ' Stops:';
      for (i = 0; i < stops.length; i++) if (!stops[i].dup) al += ' ' + stops[i].num + ' ' + stops[i].name + (stops[i].km != null ? ' (km ' + Math.round(stops[i].km) + ')' : '') + (i < stops.length - 1 ? ',' : '.');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + CW + ' ' + CH + '" width="100%" class="bmap bmap-country" role="img" aria-label="' + esc(al) + '"' +
      (missing.length ? ' data-missing="' + esc(missing.join('|')) + '"' : '') + '>' + s + '</svg>';
  }

  /** Road distance in km between two towns along a story's road (A, B or C), read from the road line. null if one is not on it. */
  function roadKm(story, a, b) {
    var ta = findTown(a), tb = findTown(b);
    if (!ta || !tb || ta.on[story] == null || tb.on[story] == null) return null;
    return Math.round(Math.abs(tb.on[story] - ta.on[story]) * 10) / 10;
  }

  // ================================================================== 2. THE TOWN MAP
  var TW = 900, TH = 930, TM = 10, TS = 880;       // the map square: 880 px for 4,096 m
  var PLACE_ALIAS = {
    'salsal': 'Salsal, the great niche', 'the great niche': 'Salsal, the great niche', 'great niche': 'Salsal, the great niche',
    'shahmama': 'Shahmama, the smaller niche', 'the smaller niche': 'Shahmama, the smaller niche', 'smaller niche': 'Shahmama, the smaller niche',
    'painted caves': 'The painted caves', 'gholghola': 'Shahr-e Gholghola', 'bazaar': 'Bamyan bazaar', 'the bazaar': 'Bamyan bazaar',
    'tea house': 'The tea house', 'kaka qurban s tea house': "Kaka Qurban's tea house", 'kaka qurbans tea house': "Kaka Qurban's tea house",
    'university': 'Bamyan University', 'airport': 'Bamyan airport', 'runway': 'The runway', 'the airport': 'Bamyan airport',
    'zohak': 'Shahr-e Zohak', 'fuel': 'Fuel station', 'bakery': 'Farhad bakery', 'old hospital': 'Old Bamyan hospital', 'hospital': 'Mahdi hospital'
  };
  function placeIndex() {
    if (cache.pidx) return cache.pidx;
    var P = root.GEO && root.GEO.town && root.GEO.town.places, idx = {}, k;
    if (!P) return {};
    for (k in P) idx[norm(k)] = k;
    for (k in PLACE_ALIAS) if (!idx[k] && P[PLACE_ALIAS[k]]) idx[k] = PLACE_ALIAS[k];
    cache.pidx = idx;
    return idx;
  }
  /** A named place of the town: {name, x, z, edge}. null when the name has no data. */
  function place(name) {
    var P = root.GEO && root.GEO.town && root.GEO.town.places, k = placeIndex()[norm(name)];
    if (!P || !k) return null;
    return { name: k, x: P[k].x, z: P[k].z, edge: P[k].edge || null, ez: P[k].ez, px: P[k].px, pz: P[k].pz, km: P[k].km, kind: P[k].k };
  }
  function allPlaces() {
    if (cache.places) return cache.places;
    var P = root.GEO && root.GEO.town && root.GEO.town.places, out = {}, k;
    if (!P) return out;
    for (k in P) out[k] = P[k].edge ? { x: P[k].x, z: P[k].z, edge: P[k].edge } : { x: P[k].x, z: P[k].z };
    cache.places = out;
    return out;
  }

  /** Lines in metres as one path with short relative steps. lines = [[x, z, x, z, ...]]. */
  function relPath(lines, close) {
    var s = '', i, j, p, px, pz;
    for (i = 0; i < lines.length; i++) {
      p = lines[i]; if (p.length < 4) continue;
      s += 'M' + p[0] + ' ' + p[1] + 'l'; px = p[0]; pz = p[1];
      for (j = 2; j < p.length; j += 2) { s += (j > 2 ? ' ' : '') + (p[j] - px) + ' ' + (p[j + 1] - pz); px = p[j]; pz = p[j + 1]; }
      if (close) s += 'z';
    }
    return s;
  }

  // Landmarks named on the map when it carries no pins (and kept under pins where there is room). [name, text, side, dx, dy, kind]
  var LANDMARKS = [
    ['Salsal, the great niche', 'Salsal, the great niche', 'N', -6, -14, 'mark'],
    ['Shahmama, the smaller niche', 'Shahmama, the smaller niche', 'N', -8, -12, 'mark'],
    ['Bamyan bazaar', 'Bamyan bazaar', 'S', 0, 1, 'mark'],
    ['Shahr-e Gholghola', 'Shahr-e Gholghola', 'S', 6, 38, 'mark'],
    ['Bamyan airport', 'Bamyan airport', 'NE', 4, 0, 'mark'],
    ['The runway', 'The runway', 'S', -56, 30, 'text'],
    ['Bamyan University', 'Bamyan University', 'E', 6, 0, 'mark'],
    ['Old Bamyan hospital', 'Old Bamyan hospital', 'W', -6, -4, 'mark'],
    ['Mahdi hospital', 'Mahdi hospital', 'S', 4, 3, 'mark'],
    ['Kakrak caves', 'Kakrak caves', 'W', 0, 0, 'mark'],
    ['Yurt hill', 'Yurt hill', 'W', 0, 0, 'mark'],
    ['North bridge', 'North bridge', 'E', 3, 3, 'mark'],
    ['West bridge', 'West bridge', 'SE', 2, 5, 'mark'],
    ['Police station', 'Police station', 'W', 0, -2, 'mark'],
    ['Yakhsoz shrine', 'Yakhsoz shrine', 'S', 0, 0, 'mark']
  ];
  var VILLAGES = ['Dawudi', 'Tolwara', 'Sayedabad', 'Kakrak', 'Mir Hashem', 'Siah Lak', 'Gorwana', 'Jangalak', 'Qala-ye Taleb', 'Joy-e Shahr'];

  function townBase(G) {
    if (cache.town) return cache.town;
    var H = G.half, S = TS / (2 * H), s = '', i, a, st, p;
    function X(x) { return TM + (x + H) * S; } function Y(z) { return TM + (z + H) * S; }
    var g0 = '<g transform="translate(' + TM + ' ' + TM + ') scale(' + S.toFixed(5) + ') translate(' + H + ' ' + H + ')">';
    s += '<rect x="' + TM + '" y="' + TM + '" width="' + TS + '" height="' + TS + '" fill="' + COL.ground + '"/>';
    s += g0;
    // areas
    var AREA = {
      airport: ['#d9c9a8', 0.13, '#d9c9a8', 0.45], university: [COL.lapis, 0.55, COL.sky, 0.5], school: [COL.lapis, 0.55, COL.sky, 0.5],
      hospital: ['#eadfc9', 0.16, '#eadfc9', 0.55], cemetery: ['#d9c9a8', 0.07, '#d9c9a8', 0.5], park: [COL.poplar, 0.75, COL.field, 0.8], pitch: [COL.field, 0.5, COL.field, 0.9]
    };
    for (i = 0; i < G.areas.length; i++) {
      a = G.areas[i]; st = AREA[a.k]; if (!st) continue;
      s += '<path d="' + relPath([a.p], true) + '" fill="' + st[0] + '" fill-opacity="' + st[1] + '" stroke="' + st[2] + '" stroke-opacity="' + st[3] + '" stroke-width="4"' + (a.k === 'cemetery' ? ' stroke-dasharray="6 9"' : '') + '/>';
    }
    if (G.runway) s += '<path d="M' + G.runway[0] + ' ' + G.runway[1] + 'L' + G.runway[2] + ' ' + G.runway[3] + '" stroke="' + COL.plaster + '" stroke-opacity="0.7" stroke-width="5" stroke-dasharray="60 36" fill="none"/>';
    s += '</g>';
    // houses: one faint box each
    var hs = '', rows = G.houses.rows, c = G.houses.cell, r, j;
    for (i = 0; i < rows.length; i++) {
      r = rows[i]; hs += 'M' + r[1] + ' ' + r[0] + 'h1';
      for (j = 2; j < r.length; j++) hs += 'm' + (r[j] - 1) + ' 0h1';
    }
    var before = s;
    var houses = '<g transform="translate(' + TM + ' ' + n1(TM + c * S / 2) + ') scale(' + (S * c).toFixed(5) + ')"><path d="' + hs + '" stroke="' + COL.wool + '" stroke-opacity="0.3" stroke-width="1" fill="none"/></g>';
    s = g0;
    // the hill of Gholghola
    s += '<path d="' + relPath([G.hill], true) + '" fill="' + COL.rock + '" fill-opacity="0.3" stroke="' + COL.rock + '" stroke-opacity="0.9" stroke-width="5" stroke-linejoin="round"/>';
    // water
    var main = [], small = [];
    for (i = 0; i < G.rivers.length; i++) (G.rivers[i].w > 8 ? main : small).push(G.rivers[i].p);
    s += '<path d="' + relPath(small) + '" fill="none" stroke="' + COL.water + '" stroke-opacity="0.85" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
    s += '<path d="' + relPath(main) + '" fill="none" stroke="' + COL.water + '" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>';
    // roads, thin to strong
    s += '<path d="' + relPath(G.roads.path) + '" fill="none" stroke="' + COL.wool + '" stroke-opacity="0.4" stroke-width="3.5" stroke-dasharray="8 8"/>';
    s += '<path d="' + relPath(G.roads.minor) + '" fill="none" stroke="' + COL.wool + '" stroke-opacity="0.5" stroke-width="4.6" stroke-linejoin="round"/>';
    s += '<path d="' + relPath(G.roads.mid) + '" fill="none" stroke="' + COL.wool + '" stroke-opacity="0.85" stroke-width="7" stroke-linejoin="round"/>';
    s += '<path d="' + relPath(G.roads.secondary.concat(G.roads.primary)) + '" fill="none" stroke="' + COL.soot + '" stroke-width="24" stroke-linejoin="round" stroke-linecap="round"/>';
    s += '<path d="' + relPath(G.roads.secondary) + '" fill="none" stroke="' + COL.plaster + '" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>';
    s += '<path d="' + relPath(G.roads.primary) + '" fill="none" stroke="' + COL.plaster + '" stroke-width="15.5" stroke-linejoin="round" stroke-linecap="round"/>';
    // bridges: two short rails beside the road
    var br = '', b, hw, hl2;
    for (i = 0; i < G.bridges.length; i++) {
      b = G.bridges[i]; hw = Math.max(b[5], 6) / 2 + 9; hl2 = b[4] / 2 + 7;
      for (j = -1; j <= 1; j += 2)
        br += 'M' + n1(b[0] - b[2] * hl2 - b[3] * hw * j) + ' ' + n1(b[1] - b[3] * hl2 + b[2] * hw * j) + 'L' + n1(b[0] + b[2] * hl2 - b[3] * hw * j) + ' ' + n1(b[1] + b[3] * hl2 + b[2] * hw * j);
    }
    s += '<path d="' + br + '" fill="none" stroke="' + COL.plaster + '" stroke-width="5" stroke-linecap="square"/>';
    s += '</g>';
    // the cliff: a band of rock on its north side, with both niches
    var face = [], back = [], north = G.cliff.rockSide === 'north' ? 1 : -1, BAND = 15;
    for (i = 0; i < G.cliff.face.length; i += 2) face.push([X(G.cliff.face[i]), Y(G.cliff.face[i + 1])]);
    var dir = face[face.length - 1][0] > face[0][0] ? 1 : -1;         // offsetLine shifts to the left of travel: north when travelling east
    back = offsetLine(face, function () { return BAND * dir * north; });
    s += '<path d="' + pathOf(face) + pathOf(back.slice().reverse()).replace('M', 'L') + 'Z" fill="' + COL.rock + '" fill-opacity="0.42"/>';
    var ticks = '', acc = 0, step = 8, d, q, u, nx, ny;
    for (i = 1; i < face.length; i++) {
      d = hyp(face[i][0] - face[i - 1][0], face[i][1] - face[i - 1][1]); if (!d) continue;
      nx = (face[i][1] - face[i - 1][1]) / d * dir * north; ny = -(face[i][0] - face[i - 1][0]) / d * dir * north;
      for (q = step - acc; q <= d; q += step) {
        u = q / d; p = [face[i - 1][0] + u * (face[i][0] - face[i - 1][0]), face[i - 1][1] + u * (face[i][1] - face[i - 1][1])];
        ticks += 'M' + n1(p[0]) + ' ' + n1(p[1]) + 'l' + n1(nx * 6) + ' ' + n1(ny * 6);
      }
      acc = (acc + d) % step;
    }
    s += '<path d="' + ticks + '" stroke="' + COL.rock + '" stroke-width="1" stroke-opacity="0.9" fill="none"/>';
    s += '<path d="' + pathOf(face) + '" fill="none" stroke="' + COL.rock + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
    function niche(pt, wN, hN) {
      // the arch stands on the cliff line and opens to the valley; its top points into the rock
      var best = 1e9, bi = 1, k2, dd, x = X(pt[0]), y = Y(pt[1]), ang, hw2 = wN / 2;
      for (k2 = 1; k2 < face.length; k2++) { dd = hyp((face[k2][0] + face[k2 - 1][0]) / 2 - x, (face[k2][1] + face[k2 - 1][1]) / 2 - y); if (dd < best) { best = dd; bi = k2; } }
      ang = Math.atan2(face[bi][1] - face[bi - 1][1], face[bi][0] - face[bi - 1][0]) * 180 / Math.PI;
      if (dir * north < 0) ang += 180;
      return '<g transform="translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + n1(ang) + ')"><path d="M' + (-hw2) + ' 1.5V' + n1(-(hN - hw2)) + 'A' + hw2 + ' ' + hw2 + ' 0 0 1 ' + hw2 + ' ' + n1(-(hN - hw2)) + 'V1.5Z" fill="' + COL.deep + '" stroke="' + COL.plaster + '" stroke-width="1.5" stroke-linejoin="round"/></g>';
    }
    s += niche(G.cliff.big, 11, 16) + niche(G.cliff.small, 8.5, 12);
    cache.town = [before, houses, s];
    return cache.town;
  }

  function town(opts) {
    opts = opts || {};
    var G = root.GEO && root.GEO.town;
    if (!G) return placeholder(TW, TH, 'The town map needs data/geo.js');
    var H = G.half, S = TS / (2 * H), id = 'bmt' + (++uid), s = '', i, j, k, p, missing = [];
    function X(x) { return TM + (x + H) * S; } function Y(z) { return TM + (z + H) * S; }
    var col = opts.story && STORY[opts.story] ? STORY[opts.story].col : COL.ochre;
    var zo = place('Shahr-e Zohak'), zy = zo ? Y(zo.ez) : Y(0), zx = TM + TS - 15;
    var zpin = zo && zo.px != null ? [X(zo.px), Y(zo.pz)] : [zx - 24, zy - 8];

    // ---- pins: find the place, then fan out marks that would sit on each other
    var pins = [], src = opts.pins || [], PR = 10.5, MIN = 2 * PR + 2.5;
    for (i = 0; i < src.length; i++) {
      var sp = src[i] || {}, pl = place(sp.name);
      if (!pl) { missing.push(String(sp.name)); continue; }
      p = pl.edge ? zpin : [X(pl.x), Y(pl.z)];
      pins.push({ n: String(sp.n != null ? sp.n : i + 1), name: pl.name, label: sp.label ? String(sp.label) : pl.name, kind: sp.kind || '', ax: p[0], ay: p[1], hx: p[0], hy: p[1], x: p[0], y: p[1], edge: !!pl.edge });
    }
    var groups = {}, gk;
    for (i = 0; i < pins.length; i++) { gk = Math.round(pins[i].ax) + '_' + Math.round(pins[i].ay); (groups[gk] = groups[gk] || []).push(pins[i]); }
    for (gk in groups) {
      // pins at one place: a small fan above the spot, each with a line down to it
      var g = groups[gk], m = g.length, rad, step;
      if (m < 2) continue;
      step = Math.min(70, 160 / (m - 1)) * Math.PI / 180; rad = (MIN + 0.5) / (2 * Math.sin(step / 2));
      for (i = 0; i < m; i++) { var an = -Math.PI / 2 + (i - (m - 1) / 2) * step; g[i].x = g[i].hx = g[i].ax + Math.cos(an) * rad; g[i].y = g[i].hy = g[i].ay + Math.sin(an) * rad; }
    }
    function pushApart() {
      var moved = false, a, b, dx, dy, d, sh;
      for (var u = 0; u < pins.length; u++) for (var v = u + 1; v < pins.length; v++) {
        a = pins[u]; b = pins[v]; dx = b.x - a.x; dy = b.y - a.y; d = hyp(dx, dy);
        if (d >= MIN) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        sh = (MIN - d) / 2 + 0.05; a.x -= dx / d * sh; a.y -= dy / d * sh; b.x += dx / d * sh; b.y += dy / d * sh; moved = true;
      }
      for (u = 0; u < pins.length; u++) { a = pins[u]; a.x = Math.max(TM + PR + 2, Math.min(TM + TS - PR - 2, a.x)); a.y = Math.max(TM + PR + 2, Math.min(TM + TS - PR - 2, a.y)); }
      return moved;
    }
    for (k = 0; k < 80; k++) { for (i = 0; i < pins.length; i++) { pins[i].x += (pins[i].hx - pins[i].x) * 0.06; pins[i].y += (pins[i].hy - pins[i].y) * 0.06; } pushApart(); }
    for (k = 0; k < 40 && pushApart(); k++) { /* until nothing overlaps */ }

    // ---- labels: pins first, then landmarks and village names where there is room
    var boxes = [], marks = '', labels = '', under = '';
    var frame = [TM + 3, TM + 3, TM + TS - 3, TM + TS - 3];
    function fits(b) { return b[0] >= frame[0] && b[1] >= frame[1] && b[2] <= frame[2] && b[3] <= frame[3] && !hitsAny(b, boxes); }
    for (i = 0; i < pins.length; i++) { p = pins[i]; boxes.push([p.x - PR - 1, p.y - PR - 1, p.x + PR + 1, p.y + PR + 1]); if (hyp(p.x - p.ax, p.y - p.ay) > 4) boxes.push([p.ax - 3, p.ay - 3, p.ax + 3, p.ay + 3]); }
    // the east edge: the way to Shahr-e Zohak
    var zl = null;
    if (zo) {
      zl = block(TM + TS - 6, zy + 8, 0, 'SW', [{ t: 'to Shahr-e Zohak', size: 12, fill: COL.plaster }, { t: zo.km + ' km east', size: 11.5, fill: COL.wool }], 3, 0);
      boxes.push(zl.box); boxes.push([zx - 6, zy - 8, zx + 14, zy + 8]);
    }
    var sides = ['E', 'W', 'NE', 'SE', 'NW', 'SW', 'N', 'S'];
    for (i = 0; i < pins.length; i++) {
      p = pins[i];
      var dxp = p.x - p.ax, dyp = p.y - p.ay, pref = sides.slice(), done = false, b;
      if (hyp(dxp, dyp) > 4) pref = (Math.abs(dxp) > Math.abs(dyp) ? (dxp > 0 ? ['E', 'NE', 'SE', 'N', 'S', 'W', 'NW', 'SW'] : ['W', 'NW', 'SW', 'N', 'S', 'E', 'NE', 'SE']) : (dyp > 0 ? ['S', 'SE', 'SW', 'E', 'W', 'N', 'NE', 'NW'] : ['N', 'NE', 'NW', 'E', 'W', 'S', 'SE', 'SW']));
      else if (p.ax > TM + TS * 0.8) pref = ['W', 'NW', 'SW', 'N', 'S', 'E', 'NE', 'SE'];
      for (j = 0; j < pref.length && !done; j++) {
        b = block(p.x, p.y, PR, pref[j], [{ t: p.label, size: 12.5, weight: 700, fill: COL.plaster }], 0, 0);
        if (fits(b.box)) { labels += b.svg; boxes.push(b.box); done = true; }
      }
      if (hyp(dxp, dyp) > 4) under += '<path d="M' + n1(p.ax) + ' ' + n1(p.ay) + 'L' + n1(p.x) + ' ' + n1(p.y) + '" stroke="' + COL.plaster + '" stroke-width="1.2"/><circle cx="' + n1(p.ax) + '" cy="' + n1(p.ay) + '" r="2.6" fill="' + COL.plaster + '" stroke="' + COL.soot + '" stroke-width="1"/>';
      marks += '<g class="bm-pin" data-n="' + esc(p.n) + '" data-kind="' + esc(p.kind) + '"><title>' + esc(p.n + '. ' + p.label + (norm(p.label) !== norm(p.name) ? ' (' + p.name + ')' : '') + (p.kind ? ', ' + p.kind : '')) + '</title>' +
        '<circle cx="' + n1(p.x) + '" cy="' + n1(p.y) + '" r="' + PR + '" fill="' + col + '" stroke="' + COL.soot + '" stroke-width="2"/>' +
        '<circle cx="' + n1(p.x) + '" cy="' + n1(p.y) + '" r="' + (PR + 1.6) + '" fill="none" stroke="' + COL.plaster + '" stroke-width="0.9" stroke-opacity="0.9"/>' +
        T(p.x, p.y + 4.3, p.n, { kufi: true, size: p.n.length > 1 ? 11 : 12.5, weight: 700, fill: COL.soot, anchor: 'middle', halo: false }) + '</g>';
    }
    var pinned = {};
    for (i = 0; i < pins.length; i++) pinned[pins[i].name] = pins[i];
    var hasPins = pins.length > 0;
    for (i = 0; i < LANDMARKS.length; i++) {
      var L = LANDMARKS[i], lp = place(L[0]); if (!lp) continue;
      var lx = X(lp.x), ly = Y(lp.z), pn = pinned[L[0]], lb, ok = false, tries = [[L[2], L[3], L[4]]];
      if (pn && norm(pn.label) === norm(L[1])) continue;                       // the pin already carries this name
      var moved = pn && hyp(pn.x - pn.ax, pn.y - pn.ay) > 4, rr = pn && !moved ? PR : (L[5] === 'text' ? 0 : 3);
      if (pn && !moved) { lx = pn.x; ly = pn.y; tries = []; }
      for (j = 0; j < sides.length; j++) tries.push([sides[j], 0, 0]);
      for (j = 0; j < tries.length && !ok; j++) {
        lb = block(lx, ly, rr, tries[j][0], [{ t: L[1], size: 12, fill: pn ? COL.wool : COL.plaster, opacity: hasPins ? 0.85 : null }], tries[j][1], tries[j][2]);
        if (fits(lb.box)) ok = true;
        if (hasPins && !pn && j === 0 && !ok) break;                           // under pins a landmark keeps its own spot or is left out
      }
      if (!ok) continue;
      labels += lb.svg; boxes.push(lb.box);
      if (!pn && L[5] === 'mark' && L[0].indexOf('niche') < 0) { marks += '<circle cx="' + n1(lx) + '" cy="' + n1(ly) + '" r="2.8" fill="' + COL.soot + '" stroke="' + COL.plaster + '" stroke-width="1.5"' + (hasPins ? ' opacity="0.85"' : '') + '/>'; boxes.push([lx - 4, ly - 4, lx + 4, ly + 4]); }
    }
    for (i = 0; i < VILLAGES.length; i++) {
      var vp = place(VILLAGES[i]); if (!vp || pinned[VILLAGES[i]]) continue;
      var vb = block(X(vp.x), Y(vp.z), 0, 'N', [{ t: VILLAGES[i].toUpperCase(), kufi: true, size: 11, fill: COL.wool, opacity: 0.8, spacing: 1.2 }], 0, 12);
      vb.box[2] += VILLAGES[i].length * 1.2;
      if (fits(vb.box)) { under += vb.svg; boxes.push(vb.box); }
    }
    // the river's name, where the game puts it
    var rv = place('Bamyan river');
    if (rv) { var rb = block(X(rv.x) + 70, Y(rv.z) + 22, 0, 'E', [{ t: 'Bamyan river', size: 12, italic: true, fill: COL.sky }], 0, 0); if (fits(rb.box)) { under += rb.svg; boxes.push(rb.box); } }

    // ---- put it together
    s += '<defs><clipPath id="' + id + '"><rect x="' + TM + '" y="' + TM + '" width="' + TS + '" height="' + TS + '"/></clipPath></defs>';
    var base = townBase(G);
    s += '<g clip-path="url(#' + id + ')">' + base[0] + (opts.houses === false ? '' : base[1]) + base[2];
    if (zo) s += '<path d="M' + n1(zx + 13) + ' ' + n1(zy) + 'l-12 -7v14z" fill="' + COL.plaster + '" stroke="' + COL.soot + '" stroke-width="1.6" stroke-linejoin="round"/>';
    s += under + (zl ? zl.svg : '') + marks + labels + '</g>';
    s += '<rect x="' + (TM + 0.5) + '" y="' + (TM + 0.5) + '" width="' + (TS - 1) + '" height="' + (TS - 1) + '" fill="none" stroke="' + COL.walnut + '"/>';
    // scale bar, north arrow, credit
    var by = TM + TS + 19, bx = TW - TM - 64 - 500 * S, w5 = 500 * S;
    s += '<path d="M' + n1(bx) + ' ' + by + 'h' + n1(w5) + 'M' + n1(bx) + ' ' + (by - 5) + 'v5M' + n1(bx + w5 / 2) + ' ' + (by - 3) + 'v3M' + n1(bx + w5) + ' ' + (by - 5) + 'v5" stroke="' + COL.plaster + '" stroke-width="1.3" fill="none"/>';
    s += T(bx, by + 13, '0', { size: 11, anchor: 'middle', fill: COL.wool, halo: false }) + T(bx + w5, by + 13, '500 m', { size: 11, anchor: 'middle', fill: COL.wool, halo: false });
    var ax = TW - TM - 8, ay = TM + TS + 30;
    s += '<path d="M' + ax + ' ' + ay + 'v-16" stroke="' + COL.plaster + '" stroke-width="1.3"/><path d="M' + ax + ' ' + (ay - 22) + 'l4.2 9h-8.4z" fill="' + COL.plaster + '"/>' + T(ax - 9, ay, 'N', { kufi: true, size: 12, anchor: 'end', fill: COL.plaster, halo: false });
    s += T(TM, TM + TS + 17, 'Bamyan, the town of the game: 4 km by 4 km, north is up.', { size: 12, fill: COL.plaster, halo: false });
    s += T(TM, TM + TS + 33, CREDIT, { size: 11.5, fill: COL.wool, halo: false, opacity: 0.85 });

    var al = 'Map of the town of Bamyan, 4 km by 4 km, north up: the cliff with the two niches at the top, the bazaar road and the river in the middle, the airport at the bottom.';
    if (pins.length) { al += ' Mission places:'; for (i = 0; i < pins.length; i++) al += ' ' + pins[i].n + ' ' + pins[i].label + (norm(pins[i].label) !== norm(pins[i].name) ? ' at ' + pins[i].name : '') + (i < pins.length - 1 ? ',' : '.'); }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + TW + ' ' + TH + '" width="100%" class="bmap bmap-town" role="img" aria-label="' + esc(al) + '"' +
      (missing.length ? ' data-missing="' + esc(missing.join('|')) + '"' : '') + '>' + s + '</svg>';
  }

  // ================================================================== API
  var BMaps = {
    /** The roads out of Bamyan. opts.highlight: 'A' | 'B' | 'C' | null. opts.stops: [{place, km, label}] in story order. */
    country: country,
    /** The 4 x 4 km town. opts.pins: [{n, name, label, kind}]. opts.story ('A'|'B'|'C') colours the pins; opts.houses === false leaves the houses out. */
    town: town,
    /** {name, x, z} of a named place of the town, forgiving about case and small words; null when there is no data. */
    place: place,
    /** km along a story's road between two towns, from the road line: BMaps.roadKm('A', 'Bamyan', 'Kabul'). */
    roadKm: roadKm,
    credit: CREDIT,
    colors: { A: STORY.A.col, B: STORY.B.col, C: STORY.C.col }
  };
  /** Place name -> {x, z} in the game's metres (x east, z south). "Shahr-e Zohak" lies outside the square and has edge: 'E'. */
  Object.defineProperty(BMaps, 'places', { enumerable: true, get: allPlaces });
  /** The towns and passes of the country map: [{n, k, lon, lat, on: {A: km, ...}}]. */
  Object.defineProperty(BMaps, 'towns', { enumerable: true, get: function () { return root.GEO && root.GEO.country ? root.GEO.country.towns : []; } });
  root.BMaps = BMaps;
})(typeof window !== 'undefined' ? window : this);
