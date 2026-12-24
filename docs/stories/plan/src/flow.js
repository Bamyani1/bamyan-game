/* BAMYAN story plan: the mission flow.
   window.BFlow.draw(plan) returns one SVG string: the missions of a story as nodes in order,
   in bands by city, wrapped into rows of at most five. Optional missions hang on a side branch.
   Works alone: it needs no other file. Sizes are in drawn pixels at a viewBox 1200 wide.

   To change the look: colours in C and STORY, sizes in the "layout" block, icons in ICONS and TIMES. */
(function () {
  'use strict';

  var C = {
    soot: '#1a1411', plaster: '#eadfc9', wool: '#d9c9a8', dim: '#b3a488',
    ochre: '#dc9a35', dusk: '#e0714f', node: '#16203a', nodeLine: '#3a4a74', rule: '#2a385c'
  };
  var STORY = { A: '#dc9a35', B: '#3fa396', C: '#e2705c' };
  var FB = "'Alegreya Sans','Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif";
  var FD = "'Reem Kufi','Trebuchet MS','Segoe UI',system-ui,sans-serif";

  /* layout */
  var W = 1200;        // viewBox width
  var LANE = 30;       // free lane left and right, for the arrow that goes to the next row
  var NW = 190;        // node width
  var GAP = 26;        // arrow length between two nodes
  var BPAD = 8;        // band padding left and right
  var BHEAD = 40;      // band label height above the nodes
  var BFOOT = 10;      // band padding below the nodes
  var ROWGAP = 54;     // space between two rows
  var SIDEGAP = 38;    // length of the dashed arrow down to an optional mission
  var PAD = 10;        // text padding inside a node
  var TOP = 12;        // space above the first row (room for nothing but air)

  var KINDS = ['drive', 'sneak', 'gunfight', 'show', 'defend', 'chase', 'climb', 'choice', 'rescue'];
  var TIMES = ['dawn', 'day', 'dusk', 'night'];

  /* Line icons in a 24 x 24 box. Stroke only, so they take any colour. */
  var ICONS = {
    // steering wheel
    drive: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 14.2v6.3M9.9 11.3l-6-2.1M14.1 11.3l6-2.1"/>',
    // an eye with a line through it: not seen
    sneak: '<path d="M2.5 12c2.6-4 5.8-6 9.5-6s6.9 2 9.5 6c-2.6 4-5.8 6-9.5 6s-6.9-2-9.5-6z"/><circle cx="12" cy="12" r="2.6"/><path d="M4.5 20.5l15-17"/>',
    // sights
    gunfight: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5.5M12 16.5V22M2 12h5.5M16.5 12H22"/><path d="M12 11.6v.8"/>',
    // a lit lantern: something staged to be seen
    show: '<path d="M9 9h6l1.4 8.5H7.6z"/><path d="M10 9V6.8h4V9M12 6.8V4.2M7.5 20.3h9M12 12v3"/><path d="M3 10.5l2.4 1M3 16l2.4-1M21 10.5l-2.4 1M21 16l-2.4-1"/>',
    // shield
    defend: '<path d="M12 2.8l7.5 2.9v5.6c0 4.5-2.9 8.1-7.5 9.9-4.6-1.8-7.5-5.4-7.5-9.9V5.7z"/><path d="M12 7v10"/>',
    // two chevrons with speed lines
    chase: '<path d="M10.5 6l6 6-6 6M15.5 6l6 6-6 6"/><path d="M2.5 9h4.5M2.5 12h7M2.5 15h4.5"/>',
    // ladder
    climb: '<path d="M8 2.5v19M16 2.5v19M8 7h8M8 12h8M8 17h8"/>',
    // a road that forks
    choice: '<path d="M12 21.5v-8.5M12 13L5.5 5.5M12 13l6.5-7.5"/><path d="M5.2 10V5.2H10M18.8 10V5.2H14"/>',
    // an open lock
    rescue: '<rect x="5" y="11" width="14" height="10" rx="1.6"/><path d="M8.5 11V7.2a3.6 3.6 0 0 1 7.2-.4"/><path d="M12 15v2.4"/>'
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/\s*\u2014\s*/g, ', ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function norm(v, list, fallback) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    return list.indexOf(v) >= 0 ? v : fallback;
  }

  /* Rough text width, so that lines can be wrapped inside the SVG. Tuned a little wide, for the fallback font. */
  function cw(ch) {
    if (ch === ' ') return 0.26;
    if ('ilj.,:;\'!|'.indexOf(ch) >= 0) return 0.27;
    if ('ftrI-()/'.indexOf(ch) >= 0) return 0.36;
    if (ch === 'm' || ch === 'w') return 0.8;
    if (ch === 'M' || ch === 'W') return 0.88;
    if (ch >= 'A' && ch <= 'Z') return 0.63;
    if (ch >= '0' && ch <= '9') return 0.54;
    return 0.52;
  }
  function tw(s, size, bold) {
    var w = 0, i;
    s = String(s);
    for (i = 0; i < s.length; i++) w += cw(s.charAt(i));
    return w * size * (bold ? 1.05 : 1);
  }
  function wrap(text, size, bold, maxW, maxLines) {
    var words = String(text == null ? '' : text).replace(/\s*\u2014\s*/g, ', ').trim().split(/\s+/), lines = [], cur = '', i, t;
    for (i = 0; i < words.length; i++) {
      if (!words[i]) continue;
      t = cur ? cur + ' ' + words[i] : words[i];
      if (cur && tw(t, size, bold) > maxW) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s.,:;]+$/, '') + ' ...';
    }
    return lines;
  }

  function icon(kind, x, y, size, color) {
    var k = norm(kind, KINDS, '');
    if (!k) return '<circle cx="' + (x + size / 2) + '" cy="' + (y + size / 2) + '" r="' + (size / 6) + '" fill="' + color + '"/>';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (size / 24) + ')" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[k] + '</g>';
  }

  /* Time of day in a 16 x 16 box: rising sun, full sun, setting sun, moon. */
  function timeMark(time, x, y, size) {
    var t = norm(time, TIMES, ''), g = '<g transform="translate(' + x + ' ' + y + ') scale(' + (size / 16) + ')" stroke-linecap="round" stroke-linejoin="round">';
    if (t === 'day') {
      g += '<circle cx="8" cy="8" r="3.2" fill="' + C.ochre + '"/><path d="M8 1.2v2M8 12.8v2M1.2 8h2M12.8 8h2M3.2 3.2l1.4 1.4M11.4 11.4l1.4 1.4M12.8 3.2l-1.4 1.4M4.6 11.4l-1.4 1.4" stroke="' + C.ochre + '" stroke-width="1.4" fill="none"/>';
    } else if (t === 'dawn') {
      g += '<path d="M4.2 11.5a3.8 3.8 0 0 1 7.6 0" fill="none" stroke="' + C.ochre + '" stroke-width="1.5"/><path d="M8 3.6v2.2M3 6.4l1.5 1.5M13 6.4l-1.5 1.5" stroke="' + C.ochre + '" stroke-width="1.4" fill="none"/><path d="M1.5 11.5h13" stroke="' + C.wool + '" stroke-width="1.4"/>';
    } else if (t === 'dusk') {
      g += '<path d="M4.2 11.5a3.8 3.8 0 0 1 7.6 0z" fill="' + C.dusk + '"/><path d="M1.5 11.5h13M4 14h8" stroke="' + C.wool + '" stroke-width="1.4"/>';
    } else if (t === 'night') {
      g += '<path d="M12.6 10.4A5.6 5.6 0 0 1 5.9 2.6a5.7 5.7 0 1 0 6.7 7.8z" fill="' + C.plaster + '"/>';
    } else {
      g += '<circle cx="8" cy="8" r="2" fill="' + C.dim + '"/>';
    }
    return g + '</g>';
  }

  /* Which mission does an optional mission hang from? The one before it in the list if that is in the same city,
     else the last mission of its city before its number, else the one before it in the list. */
  function anchorOf(all, idx) {
    var o = all[idx], i, prev = null, same = null, city = cityKey(o.city);
    for (i = idx - 1; i >= 0; i--) if (all[i] && !all[i].optional) { prev = i; break; }
    if (prev == null) for (i = 0; i < all.length; i++) if (all[i] && !all[i].optional) { prev = i; break; }
    if (prev != null && cityKey(all[prev].city) === city) return prev;
    for (i = 0; i < all.length; i++) {
      if (!all[i] || all[i].optional || cityKey(all[i].city) !== city) continue;
      if (same == null || !(Number(all[i].n) > Number(o.n))) same = i;
    }
    return same != null ? same : prev;
  }
  function cityKey(c) { return String(c == null ? '' : c).trim().toLowerCase(); }

  function prep(m, idx, optional) {
    var title = wrap(m.title || 'Mission ' + (m.n == null ? '' : m.n), 14, true, NW - 2 * PAD, 3);
    var neu = m.newThing ? wrap('New: ' + m.newThing, 12.5, false, NW - 2 * PAD, 4) : [];
    return { m: m, idx: idx, optional: optional, title: title, neu: neu, h: 40 + title.length * 17 + (neu.length ? 5 + neu.length * 15.5 : 0) + 9, kids: [] };
  }

  function drawNode(nd, col, H) {
    var m = nd.m, x = nd.x, y = nd.y, s, i, ty, exp = norm(m.cost, ['expensive'], '') === 'expensive';
    var kind = norm(m.kind, KINDS, ''), time = norm(m.time, TIMES, '');
    var tip = (nd.optional ? 'Optional. ' : (m.n != null ? m.n + '. ' : '')) + (m.title || '') + '.' + (m.does ? ' The player: ' + m.does : '') + (m.after ? ' After: ' + m.after : '');
    s = '<g class="bf-node' + (nd.optional ? ' bf-opt' : '') + (exp ? ' bf-exp' : '') + '" data-i="' + nd.idx + '">';
    s += '<title>' + esc(tip) + '</title>';
    s += '<rect class="bf-card" x="' + x + '" y="' + y + '" width="' + NW + '" height="' + H + '" rx="7" fill="' + C.node + '" stroke="' + (exp ? C.plaster : nd.optional ? C.dim : C.nodeLine) + '" stroke-width="' + (exp ? 2 : 1.2) + '"' + (nd.optional ? ' stroke-dasharray="5 4"' : '') + '/>';
    // number
    if (nd.optional) {
      s += '<circle cx="' + (x + 22) + '" cy="' + (y + 21) + '" r="12" fill="none" stroke="' + col + '" stroke-width="1.5" stroke-dasharray="3 3"/>';
      s += '<path d="M' + (x + 17) + ' ' + (y + 21) + 'h10M' + (x + 22) + ' ' + (y + 16) + 'v10" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round"/>';
    } else {
      s += '<circle cx="' + (x + 22) + '" cy="' + (y + 21) + '" r="12.5" fill="' + col + '"/>';
      s += '<text x="' + (x + 22) + '" y="' + (y + 26) + '" text-anchor="middle" font-family="' + FD + '" font-size="14" font-weight="600" fill="' + C.soot + '">' + esc(m.n == null ? '' : m.n) + '</text>';
    }
    // kind
    s += icon(kind, x + 41, y + 12, 18, C.plaster);
    s += '<text x="' + (x + 63) + '" y="' + (y + 25.5) + '" font-size="12.5" fill="' + C.wool + '">' + esc(kind || m.kind || '') + '</text>';
    // time of day
    s += timeMark(time, x + NW - 60, y + 13, 16);
    s += '<text x="' + (x + NW - 41) + '" y="' + (y + 25.5) + '" font-size="12.5" fill="' + C.wool + '">' + esc(time || m.time || '') + '</text>';
    s += '<path d="M' + (x + PAD) + ' ' + (y + 39.5) + 'h' + (NW - 2 * PAD) + '" stroke="' + C.rule + '" stroke-width="1"/>';
    // title
    ty = y + 57;
    for (i = 0; i < nd.title.length; i++) { s += '<text x="' + (x + PAD) + '" y="' + ty + '" font-size="14" font-weight="700" fill="' + C.plaster + '">' + esc(nd.title[i]) + '</text>'; ty += 17; }
    // the one new thing
    ty += 3;
    for (i = 0; i < nd.neu.length; i++) {
      s += '<text x="' + (x + PAD) + '" y="' + ty + '" font-size="12.5" fill="' + C.wool + '">' + (i === 0 ? '<tspan fill="' + col + '" font-weight="700">New:</tspan>' + esc(nd.neu[i].slice(4)) : esc(nd.neu[i])) + '</text>';
      ty += 15.5;
    }
    // expensive tag, on the top edge
    if (exp) {
      s += '<rect x="' + (x + NW - 80) + '" y="' + (y - 10) + '" width="72" height="19" rx="3" fill="' + C.plaster + '"/>';
      s += '<text x="' + (x + NW - 44) + '" y="' + (y + 3.5) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + C.soot + '">expensive</text>';
    }
    return s + '</g>';
  }

  function draw(plan) {
    plan = plan && typeof plan === 'object' ? plan : {};
    var id = String(plan.id || 'A').toUpperCase(), col = STORY[id] || C.ochre, mk = 'bf-arrow-' + id.replace(/[^A-Z0-9]/g, '');
    var all = Array.isArray(plan.missions) ? plan.missions : [], main = [], byIdx = {}, i, j, a;

    for (i = 0; i < all.length; i++) if (all[i] && typeof all[i] === 'object' && !all[i].optional) { a = prep(all[i], i, false); main.push(a); byIdx[i] = a; }
    for (i = 0; i < all.length; i++) if (all[i] && typeof all[i] === 'object' && all[i].optional) {
      a = anchorOf(all, i);
      if (a != null && byIdx[a]) byIdx[a].kids.push(prep(all[i], i, true));
    }
    if (!main.length) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' 120" role="img" aria-label="Mission flow: no missions in the data yet"><rect x="1" y="1" width="' + (W - 2) + '" height="118" rx="8" fill="none" stroke="' + C.nodeLine + '" stroke-dasharray="6 6"/><text x="' + (W / 2) + '" y="66" text-anchor="middle" font-family="' + FB + '" font-size="14" fill="' + C.dim + '">No missions in the data yet.</text></svg>';
    }

    // one height for all nodes, so that rows line up
    var H = 0, HO = 0;
    main.forEach(function (n) { H = Math.max(H, n.h); n.kids.forEach(function (k) { HO = Math.max(HO, k.h); }); });
    H = Math.ceil(H); HO = Math.ceil(HO);

    // bands: runs of missions in the same city
    var bands = [], b = null;
    main.forEach(function (n) {
      var key = cityKey(n.m.city);
      if (!b || b.key !== key) { b = { key: key, name: String(n.m.city || '').trim() || 'On the road', nodes: [] }; bands.push(b); }
      b.nodes.push(n);
    });

    // rows: whole bands where they fit, at most `per` nodes in a row
    var maxW = W - 2 * LANE, per = Math.max(1, Math.floor((maxW - 2 * BPAD + GAP) / (NW + GAP)));
    function bandW(k) { return k * NW + (k - 1) * GAP + 2 * BPAD; }
    var rows = [], row = { segs: [], w: 0 };
    bands.forEach(function (bd) {
      var rest = bd.nodes.slice(), first = true, take, need;
      while (rest.length) {
        need = (row.segs.length ? GAP : 0) + bandW(Math.min(rest.length, per));
        if (row.segs.length && row.w + need > maxW) { rows.push(row); row = { segs: [], w: 0 }; }
        take = rest.splice(0, per);
        row.segs.push({ band: bd, nodes: take, cont: !first, more: rest.length > 0 });
        row.w += (row.segs.length > 1 ? GAP : 0) + bandW(take.length);
        first = false;
      }
    });
    if (row.segs.length) rows.push(row);

    // positions
    var y = TOP, out = '', bandsSvg = '', nodesSvg = '', arrows = '', order = [];
    rows.forEach(function (r) {
      var x = LANE, rowH = 0;
      r.segs.forEach(function (sg) {
        var kidsH = 0;
        sg.x = x; sg.y = y; sg.w = bandW(sg.nodes.length);
        sg.nodes.forEach(function (n, k) {
          var ky;
          n.x = x + BPAD + k * (NW + GAP); n.y = y + BHEAD; n.row = r;
          order.push(n);
          ky = n.y + H + SIDEGAP;
          n.kids.forEach(function (kid) { kid.x = n.x; kid.y = ky; ky += HO + 16; });
          if (n.kids.length) kidsH = Math.max(kidsH, ky - 16 - (n.y + H));
        });
        sg.h = BHEAD + H + kidsH + BFOOT;
        rowH = Math.max(rowH, sg.h);
        x += sg.w + GAP;
      });
      r.y = y; r.h = rowH;
      y += rowH + ROWGAP;
    });
    var total = y - ROWGAP + 10;

    // bands
    rows.forEach(function (r) {
      r.segs.forEach(function (sg) {
        var ns = sg.band.nodes, n0 = ns[0].m.n, n1 = ns[ns.length - 1].m.n, label = esc(sg.band.name) + (sg.cont ? ' (goes on)' : '');
        var range = ns.length > 1 ? 'missions ' + n0 + ' to ' + n1 : (n0 == null ? '' : 'mission ' + n0);
        var lw = tw(sg.band.name + (sg.cont ? ' (goes on)' : ''), 14, true) * 1.08 + 4;
        bandsSvg += '<rect x="' + sg.x + '" y="' + sg.y + '" width="' + sg.w + '" height="' + sg.h + '" rx="9" fill="' + col + '" fill-opacity="0.07" stroke="' + col + '" stroke-opacity="0.45" stroke-width="1"/>';
        bandsSvg += '<text x="' + (sg.x + 11) + '" y="' + (sg.y + 21) + '" font-family="' + FD + '" font-size="14" font-weight="600" word-spacing="2" fill="' + col + '">' + label + '</text>';
        if (!sg.cont && lw + 22 + tw(range, 11.5) < sg.w) {
          bandsSvg += '<text x="' + (sg.x + 11 + lw + 10) + '" y="' + (sg.y + 21) + '" font-size="11.5" fill="' + C.dim + '">' + esc(range) + '</text>';
        }
      });
    });

    // arrows between missions
    for (i = 0; i < order.length - 1; i++) {
      var p = order[i], q = order[i + 1], cy = p.y + H / 2, gy, d;
      if (p.row === q.row) {
        arrows += '<path d="M' + (p.x + NW + 2) + ' ' + cy + 'H' + (q.x - 4) + '" marker-end="url(#' + mk + ')"/>';
      } else {
        gy = p.row.y + p.row.h + ROWGAP / 2;
        var xr = Math.min(W - LANE / 2, p.x + NW + LANE), xl = LANE / 2, qy = q.y + H / 2;
        d = 'M' + (p.x + NW + 2) + ' ' + cy + 'H' + (xr - 6) + 'Q' + xr + ' ' + cy + ' ' + xr + ' ' + (cy + 6) + 'V' + (gy - 6) + 'Q' + xr + ' ' + gy + ' ' + (xr - 6) + ' ' + gy +
          'H' + (xl + 6) + 'Q' + xl + ' ' + gy + ' ' + xl + ' ' + (gy + 6) + 'V' + (qy - 6) + 'Q' + xl + ' ' + qy + ' ' + (xl + 6) + ' ' + qy + 'H' + (q.x - 4);
        arrows += '<path d="' + d + '" marker-end="url(#' + mk + ')"/>';
        var lab = cityKey(p.m.city) === cityKey(q.m.city) ? 'goes on' : 'then on to ' + String(q.m.city || '').trim();
        arrows += '<text x="' + (LANE + 14) + '" y="' + (gy - 7) + '" font-size="11.5" fill="' + C.dim + '" stroke="none">' + esc(lab) + '</text>';
      }
    }
    // dashed arrows to optional missions
    order.forEach(function (n) {
      n.kids.forEach(function (kid, k) {
        var x0 = n.x + NW / 2, y0 = k === 0 ? n.y + H + 2 : n.kids[k - 1].y + HO + 2, y1 = kid.y - 4;
        arrows += '<path d="M' + x0 + ' ' + y0 + 'V' + y1 + '" stroke-dasharray="5 4" marker-end="url(#' + mk + ')"/>';
        if (k === 0) arrows += '<text x="' + (x0 + 9) + '" y="' + ((y0 + y1) / 2 + 3) + '" font-size="11.5" fill="' + C.dim + '" stroke="none">optional</text>';
      });
    });

    order.forEach(function (n) {
      nodesSvg += drawNode(n, col, H);
      n.kids.forEach(function (kid) { nodesSvg += drawNode(kid, col, HO); });
    });

    var first = order[0].m, last = order[order.length - 1].m;
    var label = 'Mission flow of ' + (plan.title || 'story ' + id) + ': ' + order.length + ' missions in order, from ' + (first.city || 'the start') + ' to ' + (last.city || 'the end') + ', grouped by city.';
    out = '<svg xmlns="http://www.w3.org/2000/svg" class="bf" viewBox="0 0 ' + W + ' ' + Math.ceil(total) + '" role="img" aria-label="' + esc(label) + '" font-family="' + FB + '">';
    out += '<defs><marker id="' + mk + '" viewBox="0 0 9 9" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0.5 0.8L8.5 4.5L0.5 8.2z" fill="' + C.wool + '"/></marker></defs>';
    out += bandsSvg;
    out += '<g fill="none" stroke="' + C.wool + '" stroke-width="1.5" stroke-linejoin="round">' + arrows + '</g>';
    out += nodesSvg + '</svg>';
    return out;
  }

  /* Small pictures for the legend and for lists outside the SVG. */
  function iconSvg(kind, size, color) {
    size = size || 18;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' + icon(kind, 0, 0, 24, color || C.plaster) + '</svg>';
  }
  function timeSvg(time, size) {
    size = size || 16;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' + timeMark(time, 0, 0, 16) + '</svg>';
  }

  /* The legend as HTML, so that it wraps on a phone. */
  function legend(id) {
    var col = STORY[String(id || 'A').toUpperCase()] || C.ochre, s = '<div class="bf-legend">';
    function arrowSvg(dash) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 12" width="40" height="12" aria-hidden="true" focusable="false"><path d="M1 6H31" fill="none" stroke="' + C.wool + '" stroke-width="1.5"' + (dash ? ' stroke-dasharray="5 4"' : '') + '/><path d="M30 2.2L38.5 6L30 9.8z" fill="' + C.wool + '"/></svg>';
    }
    s += '<p class="bf-lg"><span class="bf-lt">Lines</span>';
    s += '<span class="bf-li">' + arrowSvg(false) + ' next mission</span>';
    s += '<span class="bf-li">' + arrowSvg(true) + ' optional mission, on a side branch</span>';
    s += '<span class="bf-li"><span class="bf-exp-tag">expensive</span> needs much new work to build</span>';
    s += '<span class="bf-li"><b style="color:' + col + '">New:</b> the one new thing for the player\'s hands</span></p>';
    s += '<p class="bf-lg"><span class="bf-lt">Time</span>';
    TIMES.forEach(function (t) { s += '<span class="bf-li">' + timeSvg(t, 16) + ' ' + t + '</span>'; });
    s += '</p><p class="bf-lg"><span class="bf-lt">Kind</span>';
    KINDS.forEach(function (k) { s += '<span class="bf-li">' + iconSvg(k, 18) + ' ' + k + (k === 'show' ? ' (a trick staged for the enemy)' : '') + '</span>'; });
    return s + '</p></div>';
  }

  window.BFlow = { draw: draw, legend: legend, icon: iconSvg, time: timeSvg, anchorOf: anchorOf, KINDS: KINDS, TIMES: TIMES };
})();
