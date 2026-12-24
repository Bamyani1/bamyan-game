/* BBoard: the storyboard drawing kit of the BAMYAN game plan.
   Plain browser JavaScript, no libraries. Sets window.BBoard (globalThis.BBoard in Node).

   READ THIS FIRST (three minutes)
   ===============================
   BBoard.panel(spec)  -> SVG string, one storyboard panel, viewBox 0 0 960 540.
   BBoard.figure(opts) -> SVG string, one standing person for a character card, viewBox 0 0 120 220.
   BBoard.kinds        -> every name the kit knows: { time, weather, ground, back, item, pose, fx }.
   BBoard.warnings     -> list of problems (unknown kinds, poses, colours). Nothing ever throws:
                          an unknown thing is left out and named here. Look at it after you draw.

   A panel is drawn back to front in this order:
     sky (from time + weather) > back[] > ground > shadows > items[] in your order > fx[] > weather
     > arrows[] > notes[] > hud[] > frame.

   spec = {
     time:    'dawn' | 'day' | 'dusk' | 'night'     day: plaster paper, soot ink. night: night blue, lamps in ochre.
     weather: 'clear' | 'dust' | 'snow' | 'rain' | 'storm'    clear gives cast shadows, the others do not.
     light:   'left' | 'right'                      the side the light comes from (each time has a default).
     ground:  a name, or { kind, horizon, ...options }        see GROUNDS
     back:    [ names or { kind, ...options } ]               see BACK
     items:   [ { kind, x, y, s, flip, tone, ...options } ]   see ITEMS. Drawn in order: far things first.
     fx:      [ { kind, x, y, ...options } ]                  see FX
     arrows:  [ { from:[x,y], to:[x,y], label, bend, tone, dash, labelAt:'below' } ]   motion arrows
     notes:   [ { x, y, text, to:[x,y] } ]          the artist's labels: a pale tag and a pointer
     hud:     [ { x, y, text, tone } ]              what the game shows on screen: dark chips
     alt:     'one sentence for screen readers'
   }

   PLACING THINGS
   x, y is where the thing touches the ground (feet, wheels, the foot of a wall).
   Leave y out and the thing stands on the ground's own line (on a hill: on the slope).
   Leave s out and the size follows y: low in the frame is near and big, near the horizon is far and small.
   Everything shares one scale, so a person with s 0.7 is the right size beside a truck with s 0.7.
   At s 1: a person is 120 high, a pickup 350 long, the painted truck 530 long and 270 high,
   a house 300 wide and 190 high, a poplar 620 high, a road pole 175 high.
   flip:true makes a thing face left (people and vehicles face right by default).
   A panel is shown about 420 px wide on the page: keep people at s 0.7 or more when their pose matters,
   keep notes to a few words, and use at most three hud chips.

   TONE: who it is. 'player' turquoise | 'friend' ochre | 'enemy' madder-dark with a pale edge, always |
   'town' muted wool and walnut | 'neutral' one plain dark shape.
   Any item also takes: sil:true (a black foreground shape), fade:0..1 (push it into the haze),
   seed:'name' (other random clothes), shadow:false, rot:degrees, lamplit:true (it stands in lamp light:
   use it at dusk and night for the people a lamp or a lit stall shines on).
   Colours can be '#rrggbb' or a name: red blue green turquoise ochre white black grey brown pale navy ...

   GROUNDS (option horizon: the y of the horizon. Raise it to 100..180 for a shot "from above".)
     valley    green and tan fields              street   bazaar street, side on (near:false: no near kerb)
     road      gravel road in dry land (paved:true; road:false for open land)
     snow      snowfield (road:true for a packed road with ruts)
     ice       frozen lake (shore:'far'|'left'|'right'|'near')       yard   packed earth (paved:true)
     roof      flat mud roof; its parapet is the horizon line, put the street and town in back[]
     hill      a slope: { from: y at the left edge, to: y at the right edge, bulge }. The far valley shows above it.
     tunnel    cross-section under ground: { surface, floor, height, from, to, pit: x, up: x, runway:[x0,x1], field:[x0,x1] }
               Items without y stand on the tunnel floor (give them s 0.6 to 0.85). Use y: surface for things above ground.
     interior  a room: { floor: y, window:{x,y,w,h}, rug:false }. The back[] shows through the window.

   BACK (all options are optional: x, y = base line, h = height, s = size, fade)
     cliff     the Bamyan cliff with its cave holes. niche:'both'|'big'|'small'|'none', nicheX:[0..1, 0..1], x0, x1, h
               big = Salsal: wide, three-lobed, in the west (left). small = Shahmama: tall and narrow, in the east.
     mountains far snowy range (snow:false)      hills   bare hills        plain   open plain
     pass      a mountain pass, the road in hairpin bends with snow poles (snow:true|false, poles:false)
     zohak     the ruined fort on its red rock   gholghola  the ruined hill city
     kabul     a city on slopes, lit windows, the TV mast with a red light on top (x = summit)
     cement    cement works: silos, tower, chimney (on:false for no smoke and no light)
     lake      a frozen lake held by a pale dam wall, cliffs beyond (x0, x1 = the wall)
     town      far flat roofs and poplars (lit, x0, x1, s)       poplars  a far row of poplars
     bazaar    a one-storey street front with awnings, side on: y, h, closed:true (all shutters down), lit, bunting, wires:false
     moon  sun  stars  clouds

   ITEMS
     person    pose: stand walk run crouch aim aimcrouch carry pole sit wall lean climb up out down kneel lie
                     hammer pull push photo photocrouch ride handsup point front back
               wall = seen from behind, hands flat on a wall.  up / out / down = arm signals, seen from the front.
               lean = the upper body only: put x, y on the window sill.  carry = a sack on the shoulder.
               pole = carries a coat on a pole (hold:'roadpole' for a road pole).  kneel = at a wheel.  lie = lie low.
               hold: rifle camera lamp sack coatpole roadpole hammer wrench book radio telephone rope none
               look (enemies): 'goggles' long coat and goggles | 'earcups' felt coat and ear cups | 'wrap' head wrap
               woman:true (headscarf and long dress), headwear: pakol turban cap flatcap scarf none,
               coat:true|colour, vest:true|colour, scarf:true|colour, beard:true, top / legs: colour,
               fire:true (muzzle flash on aim, aimcrouch and lean with a rifle), half:true (waist up), lampCol
     vehicles  pickup minibus truck paletruck gunpickup horntruck motorbike tractor tanker train bus
               view: 'side' (default) | 'front' | 'back' | 'q' (three-quarter: the front with the side running back).
                     front, back and q exist for truck, paletruck, pickup, gunpickup, minibus.
               lights:true (a beam at dusk and night), driver:true, load:'sacks'|'people', color,
               leaner:{ tone, hold, fire } (a person leaning out of the cab), sink:0..1 (axle-deep in ice or snow).
               truck: pale:true (smeared with clay), wash:0..1 (the paint comes back), windows:true (workshop truck).
               horntruck: aim: degrees (0 = ahead, 90 = at us, 180 = behind), crew:false.
               train: n, loco:true, types:['box','open','tank'].  bus: bars:true.  motorbike, tractor: rider:false.
     things    coatpole (lamp:true, pulled:true, sack:true = only the potato sack on the pole)
               lamp  sack (leak:true)  sacks (n)  roadpole  wedge  horn (aim)  telephone (ring:true)  radio  samovar
               tent (lit:true)  wall (w, h, door, ruin)  door (open:0..1, lit)  shutter (open:0..1, lit)  stall (lit)
               house (w, storeys, lit)  poplar (bare:true)  runwaylight (color)  mast (h)  table  anvil  crate  rock
               pit (lid, lit)  ladder (h, tilt)  drift  fire  barrier (open)  sign (text)  grid (cols, rows, crossed)
               shoulder, arm (glove): two big foreground shapes for over-the-shoulder and close shots
     rope      { kind:'rope', x, y, to:[x,y], sag, taut:true }: panel coordinates at both ends
     row       repeats an item: { kind:'row', of:{...item}, n, x, dx, y, dy, s, ds, each:[{...}, null, ...], poses:[...], skip:[i] }

   FX (panel coordinates)
     dust (x, y, dir:'left'|'right', s)   behind a vehicle        glow (x, y, r, color)   lamp light
     headlights (x, y, dir, len)          flash (x, y, dir)       sparks (x, y)     glint (x, y)   a lens that flashes
     ring (x, y, r, n, tone)   a sound ring on the ground. tone 'player' = heard, 'covered' = hidden in a noise, 'enemy'
     wedge (x, y, dir: degrees, len, spread, tone)   the ground a horn listens to (0 = right, 90 = towards us, 180 = left)
     snow (heavy:true = whiteout)   rain   lightning (x, to:[x,y])   steam, smoke (x, y, s, dir)   breath (x, y, dir)
     clock (x, y, text:'3:00', tone)      tracks (from, to, w)    tyre tracks
     lights (from:[x,y], to:[x,y], n, color, bend)   a far line of lamps or headlights
   Lamps, lit tents, lit houses, fires, runway lights and vehicles with lights:true make their own glow.

   BBoard.figure({ role:'hero'|'friend'|'villain'|'enemy', look:'free text about clothes', seed:'name',
                   coat, scarf, headwear, prop:'camera'|'rifle'|'rope'|'wrench'|'book'|'radio'|'telephone'|'lamp'|'none',
                   age, woman:true|false, bg:'none' })
     reads colours and clothes from look (coat, long coat, jacket, uniform, waistcoat, scarf, headscarf, turban, cap,
     flat cap, pakol, overalls, apron, gloves, goggles, ear cups, beard) and a prop if you give none
     (also tray, sign, paddle, horn, hammer, sack, tin). The seed picks the rest, so ten people look like ten people.
     Women wear a headscarf and a long dress or coat. Everybody is an adult.

   ONE FULL EXAMPLE
     BBoard.panel({
       time: 'night', weather: 'clear', light: 'right',
       ground: { kind: 'hill', from: 262, to: 520 },
       back: ['stars', { kind: 'mountains', h: 90 }, { kind: 'town', y: 402, x0: 590, lit: true }],
       items: [
         { kind: 'row', of: { kind: 'coatpole', lamp: true }, n: 4, x: 66, dx: 142, s: 0.95 },
         { kind: 'coatpole', pulled: true, lamp: true, x: 636, s: 1 },
         { kind: 'person', pose: 'pull', tone: 'enemy', look: 'goggles', x: 752, s: 1, flip: true, lamplit: true },
         { kind: 'person', pose: 'lie', tone: 'player', x: 236, y: 526, s: 1.05 }
       ],
       fx: [{ kind: 'lights', from: [600, 330], to: [940, 318], n: 8 }],
       arrows: [{ from: [730, 330], to: [812, 352], label: 'pulls', bend: -18 }],
       notes: [{ x: 330, y: 470, text: 'a sack of potatoes', to: [628, 372] }],
       hud: [{ x: 24, y: 22, text: 'They believe: 340', tone: 'enemy' }, { x: 24, y: 68, text: 'We are: 19', tone: 'player' }]
     });
*/
(function (root) {
'use strict';

var W = 960, H = 540, D2R = Math.PI / 180;
var FONT_T = "'Reem Kufi','Alegreya Sans',system-ui,sans-serif", FONT_B = "'Alegreya Sans',system-ui,sans-serif";
var C = {
  soot: '#1a1411', night: '#12223f', lapis: '#1f4480', plaster: '#eadfc9', wool: '#d9c9a8', ochre: '#dc9a35',
  madder: '#a83427', enemy: '#74211a', turquoise: '#3fa396', walnut: '#4a3021', rock: '#b9987a', field: '#54703f',
  poplar: '#3f5a2c', sky: '#6aa8db', snow: '#f4f0e8', ice: '#c3dcd9', dust: '#cdb594', earth: '#8f7a62',
  asphalt: '#6f655c', tin: '#b7b1a2', clay: '#d8ccb4', flame: '#ffd98a', skin: '#c79a76', red: '#e0523a'
};

/* ---------- small helpers ---------- */
function hex(c) { c = c.slice(1); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; var v = parseInt(c, 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
var MIX = {};
function mix(a, b, t) {
  if (!(t > 0)) return a; if (t >= 1) return b;
  var k = a + b + t; if (MIX[k]) return MIX[k];
  var A = hex(a), B = hex(b), out = '#';
  for (var i = 0; i < 3; i++) { var v = Math.round(A[i] + (B[i] - A[i]) * t); out += (v < 16 ? '0' : '') + v.toString(16); }
  return (MIX[k] = out);
}
function dark(c, t) { return mix(c, C.soot, t == null ? .25 : t); }
function lite(c, t) { return mix(c, C.plaster, t == null ? .3 : t); }
function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { var a = hash(seed) || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(r, list) { return list[Math.floor(r() * list.length) % list.length]; }
function n(v) { return Math.round(v * 10) / 10; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function def(v, d) { return v == null ? d : v; }
function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function pt(p) { return n(p[0]) + ' ' + n(p[1]); }
function poly(a) { return 'M' + a.map(pt).join('L') + 'Z'; }
function open(a) { return 'M' + a.map(pt).join('L'); }
function add(p, v, k) { return [p[0] + v[0] * k, p[1] + v[1] * k]; }
function dir(a) { return [Math.sin(a * D2R), Math.cos(a * D2R)]; }   // 0 = down, positive = forward

/* ---------- state of the panel being drawn, and colour through time of day ---------- */
var S = null, UID = 0, warnings = [];
function warn(m) { if (warnings.indexOf(m) < 0) warnings.push(m); }
function col(c, keep) {            // a local (daylight) colour as seen in this panel
  if (S.mono) return S.mono;
  var T = S.T, k = T.amt * (keep ? T.keep : 1), out = k ? mix(c, T.tint, k) : c;
  if (S.fade) out = mix(out, T.haze, S.fade);
  if (S.rim) out = mix(out, T.rim, T.rimAmt);
  return out;
}
function lit(c) { return S.mono || c; }   // a colour that gives light: never tinted

var TIMES = {
  day:   { sky: [mix(C.plaster, C.sky, .5), mix(C.plaster, C.sky, .2), C.plaster], tint: C.soot, amt: 0, keep: 1, haze: mix(C.plaster, C.sky, .12), rim: '#fff6e2', rimAmt: .5, sh: [.34, .16, .2], light: -1, lamp: false },
  dawn:  { sky: ['#9db0cd', '#e2c8c2', '#f4deb6'], tint: '#77869f', amt: .28, keep: .45, haze: '#ead4c0', rim: '#ffe9bf', rimAmt: .55, sh: [1.25, .17, .15], light: 1, lamp: true },
  dusk:  { sky: ['#283761', '#b06a52', '#ebb564'], tint: '#2f2238', amt: .5, keep: .4, haze: '#b98160', rim: '#f0b352', rimAmt: .62, sh: [1.45, .2, .3], light: -1, lamp: true },
  night: { sky: ['#0a1329', '#12223f', '#1f3a6b'], tint: '#0e1932', amt: .72, keep: .3, haze: '#1c3159', rim: '#93aedb', rimAmt: .46, sh: null, light: 1, lamp: true }
};
var WEATHER = { clear: null, dust: ['#d9c19c', .6, .14], snow: ['#e2e5e4', .8, .16], rain: ['#8b96a2', .62, .1], storm: ['#3d4759', .78, .12] };

/* ---------- shape emitters (they know about the outline pass) ---------- */
function shape(tag, attrs, fill, soft) {
  var sw = (soft || 0) + (S.grow ? S.grow * 2 : 0);
  return '<' + tag + ' ' + attrs + ' fill="' + fill + '"' + (sw ? ' stroke="' + fill + '" stroke-width="' + n(sw) + '" stroke-linejoin="round"' : '') + '/>';
}
function P(d, fill, soft) { return shape('path', 'd="' + d + '"', fill, soft); }
function El(cx, cy, rx, ry, fill) { return shape('ellipse', 'cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(rx) + '" ry="' + n(ry) + '"', fill); }
function Rc(x, y, w, h, fill, r) { return shape('rect', 'x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '"' + (r ? ' rx="' + n(r) + '"' : ''), fill); }
function K(d, stroke, w, more) { return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + n(w + (S.grow ? S.grow * 2 : 0)) + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>'; }
function Gr(inner, tf, more) { return inner ? '<g' + (tf ? ' transform="' + tf + '"' : '') + (more || '') + '>' + inner + '</g>' : ''; }
function Op(op, inner) { return inner ? '<g opacity="' + op + '">' + inner + '</g>' : ''; }
function world(lx, ly) { var c = S.cur; return c ? [c.x + lx * c.sx, c.y + ly * c.s] : [lx, ly]; }   // item-local to panel
function autoGlow(lx, ly, r, color) { if (S.pass !== 'draw' || !S.cur || S.mono || S.rim) return; var w = world(lx, ly); S.auto.push({ kind: 'glow', x: w[0], y: w[1], r: r * S.cur.s, color: color }); }

/* ======================================================================
   GROUNDS: each returns { hz, under, over, gy(x), sAt(y) }
   ====================================================================== */
var GROUND = {};
function persp(hz) { return function (y) { return clamp(.14 + .95 * (y - hz) / (H - hz), .1, 1.2); }; }
function flat(hz, s, gy) { return { hz: hz, under: '', over: s, gy: function () { return gy || hz + (H - hz) * .62; }, sAt: persp(hz) }; }

GROUND.valley = function (o) {
  var hz = o.horizon || 300, r = rng('valley' + S.seed), gh = H - hz, s = Rc(0, hz, W, gh, col(C.field));
  var cols = [mix(C.field, C.wool, .45), mix(C.wool, C.ochre, .25), mix(C.field, C.poplar, .5), mix(C.rock, C.wool, .45), mix(C.field, C.wool, .22)];
  var y = hz, row = 0;
  while (y < H) {
    var rh = 9 + row * 7 + row * row * 5, x = -60 - r() * 90;
    while (x < W) {
      var w = (80 + r() * 190) * (.55 + row * .4), sk = (r() - .5) * rh * 1.4;
      if (r() < .6) s += P(poly([[x + sk, y], [x + w + sk, y], [x + w - sk * .5, y + rh + .5], [x - sk * .5, y + rh + .5]]), col(pick(r, cols)));
      x += w + r() * 10;
    }
    y += rh; row++;
  }
  return flat(hz, s);
};

GROUND.street = function (o) {
  var hz = o.horizon || 330, gh = H - hz, walk = mix(C.wool, C.rock, .5), road = mix(C.asphalt, C.dust, .38);
  var y0 = hz + gh * .15, y1 = o.near === false ? H + 10 : hz + gh * .88, r = rng('street' + S.seed);
  var s = Rc(0, hz, W, gh, col(walk)) + Rc(0, y0, W, y1 - y0, col(road)) + Rc(0, y0 - 4, W, 5, col(lite(walk, .35)));
  for (var i = 0; i < 5; i++) { var yy = lerp(y0 + 14, y1 - 12, r()), x = r() * W * .8 - 60; s += Rc(x, yy, 160 + r() * 320, 3.2, col(lite(road, .16)), 1.6); }
  if (y1 < H) s += Rc(0, y1, W, 5, col(lite(walk, .3))) + Rc(0, y1 + 5, W, H - y1, col(dark(walk, .12)));
  return flat(hz, s, lerp(y0, y1, .55));
};

function openGround(o, snowy) {
  var hz = o.horizon || 300, gh = H - hz, r = rng('road' + S.seed + snowy), s = '';
  var base = snowy ? C.snow : mix(C.dust, C.rock, .4), far = snowy ? mix(C.snow, C.lapis, .1) : mix(C.dust, C.plaster, .25);
  s += Rc(0, hz, W, gh, col(base)) + Rc(0, hz, W, gh * .16, col(far));
  var i, x, y;
  for (i = 0; i < 7; i++) {         // long soft bands: drifts or dry washes
    y = hz + gh * (.2 + r() * .8); x = r() * W;
    s += El(x, y, 120 + r() * 220, 5 + (y - hz) / gh * 12, col(snowy ? mix(C.snow, C.lapis, .12 + r() * .08) : mix(base, r() < .5 ? C.rock : C.plaster, .22)));
  }
  var road = o.road != null ? o.road : !snowy;
  if (road) {
    var y0 = hz + gh * .42, y1 = hz + gh * .8, rc = o.paved ? mix(C.asphalt, C.soot, .15) : snowy ? mix(C.snow, C.asphalt, .2) : mix(C.dust, C.plaster, .5);
    s += Rc(0, y0, W, y1 - y0, col(rc)) + Rc(0, y0, W, 3, col(snowy ? mix(C.snow, C.lapis, .22) : dark(rc, .16))) + Rc(0, y1 - 3, W, 4, col(snowy ? C.snow : dark(rc, .2)));
    if (o.paved) for (x = 20; x < W; x += 110) s += Rc(x, lerp(y0, y1, .5) - 2, 56, 4, col(C.plaster));
    else for (i = 0; i < 2; i++) s += Rc(0, lerp(y0, y1, i ? .7 : .36), W, 4, col(snowy ? mix(C.snow, C.asphalt, .36) : dark(rc, .1)));
    for (i = 0; i < 26; i++) { x = r() * W; var top = r() < .5; s += El(x, top ? y0 - 3 - r() * 6 : y1 + 4 + r() * 12, 3 + r() * 5, 2 + r() * 2, col(snowy ? mix(C.snow, C.lapis, .3) : dark(base, .25))); }
  }
  var out = flat(hz, s, road ? hz + gh * .66 : hz + gh * .62); return out;
}
GROUND.road = function (o) { return openGround(o, !!o.snow || S.weather === 'snow'); };
GROUND.snow = function (o) { return openGround(o, true); };

GROUND.ice = function (o) {
  var hz = o.horizon || 285, gh = H - hz, r = rng('ice' + S.seed), s = Rc(0, hz, W, gh, col(C.ice)), i;
  for (i = 0; i < 9; i++) { var y = hz + gh * (.08 + r() * .9), t = (y - hz) / gh; s += El(r() * W, y, 90 + r() * 260, 3 + t * 9, col(r() < .6 ? mix(C.ice, C.snow, .65) : mix(C.ice, C.turquoise, .22))); }
  var crack = col(mix(C.ice, C.lapis, .42));
  for (i = 0; i < 5; i++) {
    var x = r() * W, yy = hz + gh * (.25 + r() * .7), p = [[x, yy]], k;
    for (k = 0; k < 4; k++) { x += (r() - .35) * 170; yy += (r() - .5) * 46; p.push([x, yy]); }
    s += K(open(p), crack, 2.2);
  }
  var sh = o.shore || 'far', sn = col(C.snow), sd = col(mix(C.snow, C.lapis, .2));
  if (sh === 'far') s += P('M0 ' + n(hz - 3) + 'H960V' + n(hz + 12) + 'Q700 ' + n(hz + 22) + ' 480 ' + n(hz + 13) + 'T0 ' + n(hz + 16) + 'Z', sn);
  if (sh === 'left') s += P('M0 ' + n(hz) + 'H330Q250 ' + n(hz + gh * .4) + ' 300 ' + n(hz + gh * .7) + 'T230 540H0Z', sn) + K('M330 ' + n(hz) + 'Q250 ' + n(hz + gh * .4) + ' 300 ' + n(hz + gh * .7) + 'T230 540', sd, 5);
  if (sh === 'right') s += P('M960 ' + n(hz) + 'H630Q710 ' + n(hz + gh * .4) + ' 660 ' + n(hz + gh * .7) + 'T730 540H960Z', sn) + K('M630 ' + n(hz) + 'Q710 ' + n(hz + gh * .4) + ' 660 ' + n(hz + gh * .7) + 'T730 540', sd, 5);
  if (sh === 'near') s += P('M0 ' + n(H - gh * .3) + 'Q240 ' + n(H - gh * .42) + ' 480 ' + n(H - gh * .3) + 'T960 ' + n(H - gh * .34) + 'V540H0Z', sn) + K('M0 ' + n(H - gh * .3) + 'Q240 ' + n(H - gh * .42) + ' 480 ' + n(H - gh * .3) + 'T960 ' + n(H - gh * .34), sd, 5);
  return flat(hz, s);
};

GROUND.yard = function (o) {
  var hz = o.horizon || 320, gh = H - hz, r = rng('yard' + S.seed), base = o.paved ? mix(C.asphalt, C.dust, .25) : mix(C.dust, C.earth, .4), s = Rc(0, hz, W, gh, col(base)), i;
  s += Rc(0, hz, W, gh * .12, col(lite(base, .14)));
  for (i = 0; i < 6; i++) { var y = hz + gh * (.2 + r() * .75); s += El(r() * W, y, 60 + r() * 150, 4 + (y - hz) / gh * 10, col(r() < .5 ? dark(base, .14) : lite(base, .12))); }
  if (o.paved) for (i = 0; i < 6; i++) s += P(poly([[150 * i + 40, hz + gh * .3], [150 * i + 52, hz + gh * .3], [150 * i + 10, hz + gh * .62], [150 * i - 6, hz + gh * .62]]), col(lite(base, .4)));
  return flat(hz, s);
};

GROUND.roof = function (o) {
  var hz = o.horizon || 330, gh = H - hz, base = mix(C.wool, C.rock, .4), s = '', r = rng('roof' + S.seed), i;
  s += Rc(0, hz, W, gh, col(base));
  for (i = 0; i < 5; i++) s += El(r() * W, hz + gh * (.25 + r() * .7), 90 + r() * 180, 6 + r() * 8, col(r() < .5 ? dark(base, .1) : lite(base, .14)));
  s += Rc(0, hz - 26, W, 32, col(dark(base, .3))) + Rc(0, hz - 30, W, 10, col(lite(base, .45)));   // parapet: lit top, dark face
  for (i = 0; i < 4; i++) s += Rc(120 + i * 250 + r() * 40, hz - 18, 4, 24, col(dark(base, .45)));
  s += Rc(0, hz + 6, W, 5, col(dark(base, .16)));
  return flat(hz, s, hz + gh * .55);
};

GROUND.hill = function (o) {
  var hz = o.horizon || 330, a = def(o.from, 250), b = def(o.to, 470), bulge = def(o.bulge, -26), r = rng('hill' + S.seed);
  var cy = (a + b) / 2 + bulge, base = mix(C.rock, C.wool, .25), s = '', i;
  function gy(x) { var t = clamp(x / W, 0, 1); return (1 - t) * (1 - t) * a + 2 * t * (1 - t) * cy + t * t * b; }
  s += P('M0 ' + n(a) + 'Q480 ' + n(cy) + ' 960 ' + n(b) + 'V540H0Z', col(base));
  s += K('M0 ' + n(a + 2) + 'Q480 ' + n(cy + 2) + ' 960 ' + n(b + 2), col(lite(base, .34)), 4);
  s += P('M0 ' + n(a + 70) + 'Q480 ' + n(cy + 90) + ' 960 ' + n(b + 60) + 'V540H0Z', col(dark(base, .12)));
  for (i = 0; i < 22; i++) {
    var x = r() * W, y = gy(x) + 14 + r() * (H - gy(x)), k = clamp((y - gy(x)) / 200, .3, 1);
    s += r() < .5 ? El(x, y, (5 + r() * 9) * k, (2 + r() * 3) * k, col(dark(base, .3)))
      : K(open([[x - 5 * k, y], [x - 7 * k, y - 9 * k]]) + open([[x, y], [x, y - 12 * k]]) + open([[x + 5 * k, y], [x + 8 * k, y - 8 * k]]), col(mix(base, C.poplar, .45)), 2);
  }
  var under = Rc(0, hz, W, H - hz, col(mix(C.field, C.rock, .45)));
  return { hz: hz, under: under, over: s, gy: gy, sAt: function () { return .66; } };
};

GROUND.tunnel = function (o) {
  var sf = def(o.surface, 170), fl = def(o.floor, 455), th = def(o.height, 104), x0 = def(o.from, 110), x1 = def(o.to, 850);
  var r = rng('tunnel' + S.seed), s = '', i, x;
  var soil = '#4d3826', earth = '#3a2a1e', deep = '#2c2018', voidc = '#130d0a', wood = '#7a5b39';
  s += Rc(0, sf, W, H - sf, earth) + Rc(0, sf, W, 16, soil) + Rc(0, fl + 26, W, H - fl - 26, deep);
  for (i = 0; i < 5; i++) { var yy = sf + 36 + i * 44 + r() * 14, p = [[0, yy]]; for (x = 120; x <= W; x += 120) p.push([x, yy + (r() - .5) * 16]); s += K(open(p), i % 2 ? deep : soil, 3); }
  for (i = 0; i < 40; i++) s += El(r() * W, sf + 24 + r() * (H - sf - 30), 3 + r() * 6, 2 + r() * 3, r() < .5 ? deep : '#5a4533');
  if (o.field) for (x = o.field[0]; x < o.field[1]; x += 22) s += El(x + 11, sf, 11, 5, col(mix(C.field, C.earth, .5)));
  if (o.runway) s += Rc(o.runway[0], sf - 7, o.runway[1] - o.runway[0], 12, col(mix(C.asphalt, C.soot, .1))) + Rc(o.runway[0], sf - 7, o.runway[1] - o.runway[0], 3, col(lite(C.asphalt, .3)));
  var roof = [[x0, fl - th + 8]], top = fl - th;
  for (x = x0 + 30; x < x1; x += 38 + r() * 30) roof.push([x, top + (r() - .5) * 10]);
  roof.push([x1, top + 8]);
  s += P(poly(roof.concat([[x1 + 6, fl], [x0 - 6, fl]])), voidc, 6);
  var pit = o.pit === false ? null : def(o.pit, x0 + 34), up = o.up === false || o.up == null ? null : o.up;
  if (pit != null) {
    s += Rc(pit - 26, sf - 2, 52, top - sf + 14, voidc) + P(poly([[pit - 46, sf], [pit - 28, sf - 13], [pit - 26, sf]]), soil) + P(poly([[pit + 46, sf], [pit + 28, sf - 13], [pit + 26, sf]]), soil);
    s += K(open([[pit - 10, sf - 22], [pit - 10, fl - 4]]) + open([[pit + 10, sf - 22], [pit + 10, fl - 4]]), wood, 3.6);
    for (yy = sf - 12; yy < fl - 6; yy += 20) s += K(open([[pit - 10, yy], [pit + 10, yy]]), wood, 3);
  }
  if (up != null) {
    var ut = def(o.upTo, sf + 20);
    s += Rc(up - 24, ut, 48, top - ut + 14, voidc) + Rc(up - 30, ut - 5, 60, 7, wood);
    s += K(open([[up - 9, ut + 12], [up - 9, fl - 4]]) + open([[up + 9, ut + 12], [up + 9, fl - 4]]), wood, 3.4);
    for (yy = ut + 22; yy < fl - 6; yy += 20) s += K(open([[up - 9, yy], [up + 9, yy]]), wood, 2.8);
  }
  for (x = x0 + 110; x < x1 - 60; x += 150) {       // timber frames
    if ((pit != null && Math.abs(x - pit) < 60) || (up != null && Math.abs(x - up) < 60)) continue;
    s += Rc(x - 4, top - 2, 8, th + 2, wood) + Rc(x - 30, top - 4, 60, 8, wood) + Rc(x - 4, top - 2, 3, th + 2, lite(wood, .25));
  }
  s += Rc(x0 - 6, fl, x1 - x0 + 12, 5, '#57412c');
  return { hz: sf, under: '', over: s, gy: function () { return fl; }, sAt: function () { return .62; }, under0: sf + 8, noShadow: true };
};

GROUND.interior = function (o) {
  var fy = def(o.floor, 400), hz = o.horizon || 300, wall = mix(C.plaster, C.wool, .6), floor = mix(C.walnut, C.rock, .42), s = '', w = o.window;
  var d = 'M0 0H960V' + n(fy) + 'H0Z';
  if (w) d += 'M' + n(w.x) + ' ' + n(w.y) + 'v' + n(w.h) + 'h' + n(w.w) + 'v' + n(-w.h) + 'Z';
  s += '<path d="' + d + '" fill="' + col(wall) + '" fill-rule="evenodd"/>';
  s += Rc(0, fy - 60, W, 60, col(dark(wall, .1))) + Rc(0, fy, W, H - fy, col(floor)) + Rc(0, fy - 5, W, 7, col(dark(floor, .3)));
  if (w) {
    s += K('M' + n(w.x) + ' ' + n(w.y) + 'h' + n(w.w) + 'v' + n(w.h) + 'h' + n(-w.w) + 'Z', col(C.walnut), 9);
    s += K(open([[w.x + w.w / 2, w.y], [w.x + w.w / 2, w.y + w.h]]) + open([[w.x, w.y + w.h * .45], [w.x + w.w, w.y + w.h * .45]]), col(C.walnut), 5);
  }
  if (o.rug !== false) {
    var ry = fy + (H - fy) * .3, rh = (H - fy) * .46, cols = [C.lapis, C.ochre, C.walnut, C.turquoise, C.plaster], i;
    s += P(poly([[150, ry], [810, ry], [880, ry + rh], [80, ry + rh]]), col(mix(C.madder, C.walnut, .45)));
    for (i = 0; i < 5; i++) { var t = .12 + i * .19, y = ry + rh * t, xa = lerp(150, 80, t), xb = lerp(810, 880, t); s += P(poly([[xa + 14, y], [xb - 14, y], [xb - 13, y + rh * .07], [xa + 13, y + rh * .07]]), col(cols[i])); }
  }
  return { hz: hz, under: '', over: s, gy: function () { return fy + (H - fy) * .45; }, sAt: function () { return .9; }, noShadow: true, inside: true };
};

/* ======================================================================
   BACK: far things. Each returns an SVG string. S.hz is the horizon.
   ====================================================================== */
var BACK = {};
function nichePath(kind, cx, by, h, w) {
  var x = function (v) { return n(cx + v * w); }, y = function (v) { return n(by - v * h); };
  if (kind === 'small') return 'M' + x(-.5) + ' ' + y(0) + 'V' + n(by - h + w / 2) + 'A' + n(w / 2) + ' ' + n(w / 2) + ' 0 0 1 ' + x(.5) + ' ' + n(by - h + w / 2) + 'V' + y(0) + 'Z';
  return 'M' + x(-.5) + ' ' + y(0) + 'V' + y(.6) + 'C' + x(-.5) + ' ' + y(.72) + ' ' + x(-.34) + ' ' + y(.74) + ' ' + x(-.3) + ' ' + y(.79) +
    'C' + x(-.34) + ' ' + y(.93) + ' ' + x(-.14) + ' ' + y(1) + ' ' + x(0) + ' ' + y(1) + 'C' + x(.14) + ' ' + y(1) + ' ' + x(.34) + ' ' + y(.93) + ' ' + x(.3) + ' ' + y(.79) +
    'C' + x(.34) + ' ' + y(.74) + ' ' + x(.5) + ' ' + y(.72) + ' ' + x(.5) + ' ' + y(.6) + 'V' + y(0) + 'Z';
}
BACK.cliff = function (o) {
  var y = def(o.y, S.hz + 6), h = o.h || 135, x0 = def(o.x0, -30), x1 = def(o.x1, W + 30), u = h / 135, wd = x1 - x0;
  var r = rng('cliff' + S.seed + (o.seed || '')), s = '', top = y - h, x, i;
  var pts = [[x0, y]], rim = [], yy = top + r() * 8 * u;
  for (x = x0; x < x1;) { var st = (36 + r() * 84) * u; pts.push([x, yy]); rim.push([x, yy + 9 * u]); x = Math.min(x + st, x1); pts.push([x, yy + (r() - .5) * 5 * u]); rim.push([x, yy + 9 * u]); yy = top + (r() - .3) * h * .13; }
  pts.push([x1, y]);
  var rock = C.rock, deep = mix(C.walnut, C.soot, .3);
  s += P(poly(pts), col(rock)) + K(open(rim), col(dark(rock, .16)), 7 * u);
  for (i = 0; i < wd / (11 * u); i++) {             // erosion flutes
    x = x0 + r() * wd; var w = (3 + r() * 6) * u, t0 = top + h * (.12 + r() * .1), len = h * (.22 + r() * .5), lightSide = r() < .3;
    s += P(poly([[x - w / 2, t0], [x + w / 2, t0], [x + w * .1, t0 + len]]), col(lightSide ? lite(rock, .22) : dark(rock, .1 + r() * .14)));
  }
  for (x = x0; x < x1; x += 46 * u) s += P(poly([[x - 60 * u, y], [x + (r() - .5) * 20 * u, y - h * (.2 + r() * .16)], [x + 60 * u, y]]), col(lite(rock, .2)));   // scree
  for (x = x0 + 20; x < x1; x += 38 * u) s += P(poly([[x - 44 * u, y], [x + (r() - .5) * 16 * u, y - h * (.08 + r() * .1)], [x + 44 * u, y]]), col(lite(rock, .36)));
  var which = o.niche || 'both', nx = o.nicheX || [.25, .76], by = y - h * .17, boxes = [];
  function niche(kind, fx) {
    var cx = x0 + wd * fx, nh = h * (kind === 'big' ? .62 : .5), nw = nh * (kind === 'big' ? .5 : .27), lf = S.light < 0;
    s += P(nichePath(kind, cx, by, nh, nw), col(deep));
    s += P(poly([[cx + (lf ? nw * .5 : -nw * .5), by], [cx + (lf ? nw * .5 : -nw * .5), by - nh * .58], [cx + (lf ? nw * .27 : -nw * .27), by - nh * .5], [cx + (lf ? nw * .27 : -nw * .27), by]]), col(mix(rock, C.soot, .36)));
    s += El(cx, by + 1, nw * .62, 3.4 * u, col(lite(rock, .36)));
    boxes.push([cx - nw * .8, cx + nw * .8]);
  }
  if (which === 'both' || which === 'big') niche('big', nx[0]);
  if (which === 'both' || which === 'small') niche('small', nx[1]);
  var holes = def(o.holes, Math.round(wd / (12 * u))), levels = [.22, .29, .37, .46, .55, .63];
  for (i = 0; i < holes; i++) {
    x = x0 + r() * wd; var lv = pick(r, levels) + (r() - .5) * .03, cw = (3.4 + r() * 3.6) * u, ch = cw * (1.1 + r() * .7), cy = y - h * lv;
    if (boxes.some(function (b) { return x > b[0] && x < b[1]; })) continue;
    s += P('M' + n(x - cw / 2) + ' ' + n(cy) + 'V' + n(cy - ch + cw / 2) + 'A' + n(cw / 2) + ' ' + n(cw / 2) + ' 0 0 1 ' + n(x + cw / 2) + ' ' + n(cy - ch + cw / 2) + 'V' + n(cy) + 'Z', col(deep));
  }
  return s;
};

BACK.mountains = function (o) {
  var y = def(o.y, S.hz + 2), h = o.h || 125, r = rng('mts' + S.seed + (o.seed || '')), s = '', lf = S.light < 0;
  var body = col(mix(C.lapis, C.plaster, .52)), shade = col(mix(C.lapis, C.plaster, .38)), snow = col(C.snow, 1), snowSh = col(mix(C.snow, C.lapis, .22), 1);
  var x = -90, peaks = [];
  while (x < W + 40) { var w = 150 + r() * 170; peaks.push([x, w, h * (.5 + r() * .5), r()]); x += w * (.42 + r() * .25); }
  peaks.forEach(function (p) {
    var L = p[0], w = p[1], ph = p[2], px = L + w * (.42 + p[3] * .16), R = L + w, tp = y - ph;
    var a = [L + w * .22, y - ph * .5], b = [px + (R - px) * .3, y - ph * .68];
    s += P(poly([[L, y], a, [px, tp], b, [R, y]]), body);
    s += lf ? P(poly([[px, tp], b, [R, y], [px + w * .08, y]]), shade) : P(poly([[px, tp], a, [L, y], [px - w * .08, y]]), shade);
    if (o.snow !== false) {
      var sl = [lerp(px, a[0], .8), lerp(tp, a[1], .8)], sr = [lerp(px, b[0], .9), lerp(tp, b[1], .9)], m = y - ph * .62;
      s += P(poly([sl, [px, tp], sr, [px + w * .09, m + ph * .08], [px + w * .04, m - ph * .06], [px - w * .02, m + ph * .1], [px - w * .08, m - ph * .03], [px - w * .13, m + ph * .07]]), snow);
      s += lf ? P(poly([[px, tp], sr, [px + w * .09, m + ph * .08], [px + w * .04, m - ph * .06]]), snowSh) : P(poly([[px, tp], sl, [px - w * .13, m + ph * .07], [px - w * .08, m - ph * .03]]), snowSh);
    }
  });
  return s;
};

BACK.hills = function (o) {
  var y = def(o.y, S.hz + 4), h = o.h || 70, r = rng('hills' + S.seed + (o.seed || '')), s = '', layer;
  var base = o.snow || S.snowy ? mix(C.snow, C.lapis, .12) : mix(C.rock, C.wool, .3);
  for (layer = 0; layer < 2; layer++) {
    var d = 'M-20 ' + n(y), x = -20, hh = h * (layer ? .62 : 1);
    while (x < W + 20) { var w = 170 + r() * 220, t = hh * (.5 + r() * .5); d += 'Q' + n(x + w / 2) + ' ' + n(y - t * 2) + ' ' + n(x + w) + ' ' + n(y - hh * r() * .2); x += w; }
    s += P(d + 'V' + n(y) + 'Z', col(layer ? lite(base, .12) : dark(base, .1)));
  }
  return s;
};

BACK.plain = function (o) {
  var y = def(o.y, S.hz + 2), r = rng('plain' + S.seed), s = '', i, base = S.snowy ? mix(C.snow, C.lapis, .14) : mix(C.dust, C.rock, .3);
  s += P('M-10 ' + n(y) + 'L120 ' + n(y - 12) + 'L300 ' + n(y - 14) + 'L360 ' + n(y - 6) + 'L610 ' + n(y - 5) + 'L700 ' + n(y - 16) + 'L880 ' + n(y - 17) + 'L970 ' + n(y - 8) + 'V' + n(y) + 'Z', col(base));
  for (i = 0; i < 4; i++) s += Rc(r() * 500, y + 6 + i * 9, 240 + r() * 300, 2.4, col(dark(base, .12)), 1.2);
  return s;
};

BACK.pass = function (o) {
  var y = def(o.y, S.hz + 6), h = o.h || 250, snowy = o.snow != null ? o.snow : S.snowy, s = '', k = h / 250, r = rng('pass' + S.seed), lf = S.light < 0;
  var rock = mix(C.rock, C.walnut, .35), body = snowy ? mix(C.snow, C.lapis, .1) : rock, shade = snowy ? mix(C.snow, C.lapis, .3) : dark(rock, .2);
  function pY(v) { return y - v * k; }
  var out = [[-20, pY(0)], [-20, pY(95)], [90, pY(150)], [200, pY(232)], [300, pY(205)], [420, pY(150)], [520, pY(128)], [610, pY(150)], [730, pY(238)], [810, pY(250)], [900, pY(190)], [980, pY(150)], [980, pY(0)]];
  s += P(poly(out), col(body));
  var facets = lf ? [[[200, 232], [300, 205], [420, 150], [470, 0], [280, 0]], [[810, 250], [900, 190], [980, 150], [980, 0], [860, 0]]] : [[[200, 232], [90, 150], [-20, 95], [-20, 0], [150, 0]], [[730, 238], [610, 150], [520, 128], [560, 0], [700, 0]]];
  facets.forEach(function (f) { s += P(poly(f.map(function (p) { return [p[0], pY(p[1])]; })), col(shade)); });
  var i;
  if (snowy) [[110, 148, 90, 26], [236, 204, 64, -20], [340, 172, 80, -20], [40, 96, 100, 20], [690, 196, 84, 30], [770, 226, 56, 6], [860, 204, 76, -28], [935, 152, 60, -18], [640, 146, 56, 30], [450, 126, 50, -10], [150, 60, 120, 6], [800, 90, 130, -5]].forEach(function (q) {
    var x = q[0], yy = pY(q[1]) + 18 * k, a = q[3] * D2R, dx = Math.cos(a) * q[2] / 2 * k, dy = -Math.sin(a) * q[2] / 2 * k;
    s += P(poly([[x - dx, yy - dy], [x + dx * .2, yy + dy * .2 - 5 * k], [x + dx, yy + dy], [x + dx * .3, yy + dy * .3 + 4 * k]]), col(mix(C.snow, C.lapis, .26)));
  });
  if (snowy) [[200, 232, 1], [810, 250, 1.2], [730, 238, .7]].forEach(function (q) { var x = q[0], yy = pY(q[1]), m = 13 * k * q[2]; s += P(poly([[x, yy], [x + m * 1.5, yy + m * 1.3], [x + m * .4, yy + m * .9], [x - m * .2, yy + m * 1.9], [x - m * 1.3, yy + m]]), col(mix(rock, C.lapis, .3))); });
  else { s += P(poly([[170, pY(205)], [200, pY(232)], [240, pY(218)], [215, pY(196)], [196, pY(206)]]), col(C.snow, 1)) + P(poly([[700, pY(214)], [730, pY(238)], [810, pY(250)], [850, pY(222)], [800, pY(226)], [770, pY(206)], [740, pY(220)]]), col(C.snow, 1)); }
  var road = [[250, 0], [640, 22], [330, 48], [610, 72], [400, 92], [575, 108], [455, 120], [520, 128]], rc = col(snowy ? mix(C.snow, C.asphalt, .34) : mix(C.dust, C.plaster, .45)), edge = col(snowy ? mix(C.lapis, C.snow, .45) : dark(rock, .3));
  for (i = 0; i < road.length - 1; i++) {
    var a = [road[i][0], pY(road[i][1])], b = [road[i + 1][0], pY(road[i + 1][1])], w = lerp(13, 3.5, i / 6) * k;
    s += K(open([[a[0], a[1] + w * .45], [b[0], b[1] + w * .45]]), edge, w) + K(open([a, b]), rc, w);
    if (o.poles !== false) for (var t = .12; t < 1; t += .2 + i * .04) { var px = lerp(a[0], b[0], t), py = lerp(a[1], b[1], t) - w * .5, ph = lerp(15, 5, i / 6) * k; s += K(open([[px, py], [px, py - ph]]), col(C.madder, 1), 2.6) + K(open([[px, py - ph * .35], [px, py - ph * .65]]), col(C.plaster, 1), 2.6); }
  }
  return s;
};

function ruinTower(x, y, w, h, c, r) {
  var s = P(poly([[x, y], [x + w * .05, y - h], [x + w * .28, y - h + 5], [x + w * .5, y - h - 4], [x + w * .74, y - h + 8], [x + w * .96, y - h * .8], [x + w, y]]), col(c));
  s += P(poly([[x + w * .66, y], [x + w * .74, y - h + 8], [x + w * .96, y - h * .8], [x + w, y]]), col(dark(c, .2)));
  if (h > 16) s += Rc(x + w * .3, y - h * .62, Math.max(2.4, w * .14), Math.max(3.5, h * .16), col(mix(C.walnut, C.soot, .3)));
  return s;
}
BACK.zohak = function (o) {
  var x = def(o.x, 640), y = def(o.y, S.hz + 6), k = o.s || 1, r = rng('zohak'), s = '';
  var red = mix(C.rock, C.madder, .3), mud = mix(C.rock, C.wool, .25);
  function q(a) { return a.map(function (p) { return [x + p[0] * k, y - p[1] * k]; }); }
  s += P(poly(q([[-250, 0], [-180, 58], [-128, 76], [-112, 138], [-44, 150], [-22, 172], [72, 168], [96, 128], [152, 110], [178, 60], [250, 0]])), col(red));
  s += P(poly(q([[72, 168], [96, 128], [152, 110], [178, 60], [250, 0], [120, 0], [70, 90]])), col(dark(red, .2)));
  s += P(poly(q([[-250, 0], [-180, 58], [-128, 76], [-90, 40], [10, 34], [120, 0]])), col(lite(red, .2)));
  for (var i = 0; i < 16; i++) { var fx = -110 + r() * 180, fy = 150 - r() * 30; s += P(poly(q([[fx - 3, fy], [fx + 3, fy], [fx, fy - 40 - r() * 50]])), col(dark(red, .16))); }
  [[-108, 138, 28, 44], [-60, 149, 44, 16], [-20, 172, 30, 56], [10, 170, 46, 20], [48, 168, 22, 38], [80, 140, 18, 24], [-150, 70, 22, 26]].forEach(function (t) { s += ruinTower(x + t[0] * k, y - t[1] * k, t[2] * k, t[3] * k, mud, r); });
  return s;
};
BACK.gholghola = function (o) {
  var x = def(o.x, 480), y = def(o.y, S.hz + 6), k = o.s || 1, r = rng('ghol'), s = '', hillc = mix(C.rock, C.wool, .42), mud = mix(C.rock, C.walnut, .18);
  function q(a) { return a.map(function (p) { return [x + p[0] * k, y - p[1] * k]; }); }
  s += P(poly(q([[-270, 0], [-190, 52], [-120, 92], [-70, 138], [-20, 160], [40, 158], [80, 126], [140, 84], [210, 40], [280, 0]])), col(hillc));
  s += P(poly(q([[40, 158], [80, 126], [140, 84], [210, 40], [280, 0], [90, 0], [50, 80]])), col(dark(hillc, .14)));
  [[-150, 70, 30, 16], [-112, 94, 36, 22], [-70, 136, 26, 30], [-40, 150, 22, 18], [-14, 160, 30, 38], [18, 158, 22, 22], [44, 150, 20, 14], [70, 124, 30, 20], [110, 96, 26, 14], [-190, 44, 34, 12], [150, 70, 32, 12], [-60, 96, 40, 12], [20, 108, 44, 14], [-110, 50, 44, 12], [60, 62, 50, 12]].forEach(function (t) { s += ruinTower(x + t[0] * k, y - t[1] * k, t[2] * k, t[3] * k, mud, r); });
  return s;
};

BACK.kabul = function (o) {
  var y = def(o.y, S.hz + 8), h = o.h || 235, px = def(o.x, 610), r = rng('kabul' + S.seed), s = '', i;
  var hillc = mix(C.rock, C.walnut, .5), on = o.lit != null ? o.lit : S.T.lamp;
  var out = [[-30, y - h * .28], [150, y - h * .5], [310, y - h * .46], [px - 120, y - h * .84], [px, y - h], [px + 100, y - h * .86], [W - 110, y - h * .46], [W + 30, y - h * .4]];
  function top(x) { for (var j = 0; j < out.length - 1; j++) if (x <= out[j + 1][0]) return lerp(out[j][1], out[j + 1][1], (x - out[j][0]) / (out[j + 1][0] - out[j][0])); return out[out.length - 1][1]; }
  s += P(poly([[-30, y]].concat(out, [[W + 30, y]])), col(hillc), 5);
  s += P(poly([[px, y - h], [px + 100, y - h * .86], [W - 110, y - h * .46], [W + 30, y - h * .4], [W + 30, y], [px + 60, y]]), col(dark(hillc, .16)));
  var hs = [];
  for (i = 0; i < def(o.houses, 190); i++) { var x = r() * W, t = Math.pow(r(), .55), ty = top(x) + 22, yy = lerp(ty, y - 4, t); if (yy > ty) hs.push([x, yy, r(), r(), r()]); }
  hs.sort(function (a, b) { return a[1] - b[1]; });
  var cols = [mix(C.wool, C.rock, .5), mix(C.plaster, C.rock, .35), mix(C.rock, C.walnut, .22)];
  hs.forEach(function (q) {
    var w = 13 + q[2] * 12, hh = 8 + q[3] * 6, c = cols[Math.floor(q[4] * 3) % 3];
    s += Rc(q[0], q[1] - hh, w, hh, col(c)) + Rc(q[0] + w * .7, q[1] - hh, w * .3, hh, col(dark(c, .2)));
    if (on && q[3] < .72) s += Rc(q[0] + 2.5, q[1] - hh + 2.4, 3.4, 3.6, lit(q[2] < .8 ? C.flame : C.ochre)) + (q[2] > .5 ? Rc(q[0] + 8, q[1] - hh + 2.4, 3, 3.6, lit(C.ochre)) : '');
  });
  if (o.mast !== false) {
    var my = y - h, mh = h * .36;
    s += K(open([[px - 9, my + 3], [px, my - mh], [px + 9, my + 3]]), col(dark(C.walnut, .2)), 2.6);
    for (i = 1; i < 5; i++) { var w2 = 9 * (1 - i / 5.4); s += K(open([[px - w2, my - mh * i / 5.4 + 3], [px + w2 * .8, my - mh * (i + .7) / 5.4 + 3]]), col(dark(C.walnut, .2)), 1.8); }
    s += K(open([[px, my - mh], [px, my - mh - 16]]), col(dark(C.walnut, .2)), 2) + El(px, my - mh - 18, 4, 4, lit(C.red));
    if (on && S.pass === 'draw') S.auto.push({ kind: 'glow', x: px, y: my - mh - 18, r: 20, color: C.red });
  }
  return s;
};

BACK.cement = function (o) {
  var x = def(o.x, 600), y = def(o.y, S.hz + 6), k = o.s || 1, s = '', i, cc = mix(C.wool, C.asphalt, .5), dk = dark(cc, .22), on = o.on !== false;
  function X(v) { return x + v * k; } function Y(v) { return y - v * k; }
  s += Rc(X(-260), Y(52), 96 * k, 52 * k, col(dk)) + P(poly([[X(-268), Y(52)], [X(-212), Y(78)], [X(-156), Y(52)]]), col(cc));
  s += K(open([[X(-190), Y(60)], [X(-120), Y(138)]]), col(dk), 6 * k);
  for (i = 0; i < 4; i++) { var sx = X(-150 + i * 38); s += Rc(sx, Y(130), 34 * k, 130 * k, col(cc)) + El(sx + 17 * k, Y(130), 17 * k, 7 * k, col(lite(cc, .25))) + Rc(sx + 24 * k, Y(128), 10 * k, 128 * k, col(dk)); }
  s += Rc(X(-156), Y(150), 160 * k, 10 * k, col(dk));
  s += Rc(X(24), Y(196), 54 * k, 196 * k, col(dark(cc, .08)));
  for (i = 1; i < 6; i++) s += Rc(X(20), Y(i * 33), 62 * k, 4 * k, col(dk));
  s += K(open([[X(24), Y(0)], [X(78), Y(33)], [X(24), Y(66)], [X(78), Y(99)], [X(24), Y(132)], [X(78), Y(165)]]), col(dk), 2.4 * k);
  s += K(open([[X(80), Y(34)], [X(250), Y(16)]]), col(cc), 15 * k) + K(open([[X(80), Y(28)], [X(250), Y(10)]]), col(dk), 4 * k);
  s += P(poly([[X(118), Y(0)], [X(122), Y(236)], [X(134), Y(236)], [X(140), Y(0)]]), col(cc)) + P(poly([[X(131), Y(0)], [X(130), Y(236)], [X(134), Y(236)], [X(140), Y(0)]]), col(dk)) + Rc(X(121.6), Y(226), 12.6 * k, 12 * k, col(C.madder, 1));
  if (on && S.T.lamp) for (i = 0; i < 7; i++) s += Rc(X(30 + (i % 2) * 26), Y(20 + i * 26), 7 * k, 6 * k, lit(C.flame));
  if (on) s += smokePuffs(X(128), Y(240), 1.5 * k, S.light < 0 ? 1 : -1, false, 'cem');
  return s;
};

BACK.lake = function (o) {
  var y = def(o.y, S.hz - 22), wall = def(o.wall, 34), x0 = def(o.x0, 150), x1 = def(o.x1, 810), r = rng('lake' + S.seed), s = '', frozen = o.frozen != null ? o.frozen : S.snowy, x;
  var cl = mix(C.rock, C.madder, .12), water = frozen ? mix(C.ice, C.snow, .35) : C.lapis, trav = mix(C.plaster, C.wool, .3);
  var top = [[-20, y - 70], [120, y - 84], [300, y - 78], [470, y - 92], [650, y - 80], [820, y - 90], [980, y - 74]];
  s += P(poly([[-20, y - 20]].concat(top, [[980, y - 20]])), col(cl));
  for (x = 0; x < W; x += 16 + r() * 22) s += P(poly([[x - 3, y - 74], [x + 4, y - 74], [x, y - 30 - r() * 20]]), col(dark(cl, .15)));
  if (S.snowy) s += K(open(top), col(C.snow, 1), 6);
  s += Rc(-20, y - 26, W + 40, 30, col(water)) + Rc(-20, y - 26, W + 40, 4, col(frozen ? C.snow : mix(C.lapis, C.sky, .4)));
  s += Rc(x0, y - 4, x1 - x0, wall + 4, col(trav), 5) + Rc(x0, y - 4, x1 - x0, 5, col(lite(trav, .5)), 2);
  for (x = x0 + 8; x < x1 - 6; x += 9 + r() * 14) s += Rc(x, y + 2, 3, (wall - 6) * (.4 + r() * .6), col(r() < .5 ? dark(trav, .14) : mix(trav, C.ice, .5)), 1.5);
  return s;
};

function farHouse(x, y, w, h, c, lightOn, r) {
  var s = Rc(x, y - h, w, h, col(c)) + Rc(S.light < 0 ? x + w * .72 : x, y - h, w * .28, h, col(dark(c, .2))) + Rc(x - 1, y - h - 1.5, w + 2, 2.6, col(lite(c, .3)));
  if (lightOn) { s += Rc(x + w * .2, y - h * .66, w * .13, h * .3, lit(C.flame)); if (r() < .5) s += Rc(x + w * .5, y - h * .66, w * .11, h * .3, lit(C.ochre)); }
  else if (r() < .7) s += Rc(x + w * .22, y - h * .64, w * .12, h * .3, col(mix(C.walnut, C.soot, .3)));
  return s;
}
function farPoplar(x, y, h, c) { var w = h * .15; return P('M' + n(x) + ' ' + n(y - h) + 'C' + n(x + w) + ' ' + n(y - h * .6) + ' ' + n(x + w * .8) + ' ' + n(y - h * .14) + ' ' + n(x) + ' ' + n(y - h * .1) + 'C' + n(x - w * .8) + ' ' + n(y - h * .14) + ' ' + n(x - w) + ' ' + n(y - h * .6) + ' ' + n(x) + ' ' + n(y - h) + 'Z', c) + Rc(x - .8, y - h * .12, 1.8, h * .12, c); }
BACK.town = function (o) {
  var y = def(o.y, S.hz + 8), x0 = def(o.x0, 0), x1 = def(o.x1, W), k = o.s || 1, r = rng('town' + S.seed + (o.seed || '')), s = '', i;
  var on = o.lit != null ? o.lit : S.T.lamp, cols = [mix(C.wool, C.rock, .45), mix(C.plaster, C.rock, .3), mix(C.rock, C.walnut, .15), C.wool], bare = S.snowy;
  var pc = col(bare ? mix(C.walnut, C.rock, .4) : C.poplar), nn = def(o.n, Math.round((x1 - x0) / 34));
  for (var row = 0; row < 2; row++) for (i = 0; i < nn; i++) {
    var x = x0 + r() * (x1 - x0), yy = y - (1 - row) * 12 * k + r() * 5;
    if (r() < .3) s += farPoplar(x, yy + 1, (34 + r() * 26) * k, pc);
    else s += farHouse(x, yy, (26 + r() * 34) * k, (13 + r() * 9) * k, pick(r, cols), on && r() < .62, r);
  }
  return s;
};
BACK.poplars = function (o) {
  var y = def(o.y, S.hz + 6), x0 = def(o.x0, 0), x1 = def(o.x1, W), h = o.h || 58, r = rng('pop' + S.seed + (o.seed || '')), s = '', nn = def(o.n, Math.round((x1 - x0) / 20));
  var c1 = col(S.snowy ? mix(C.walnut, C.rock, .4) : C.poplar), c2 = col(S.snowy ? mix(C.walnut, C.rock, .55) : mix(C.poplar, C.field, .6));
  for (var i = 0; i < nn; i++) s += farPoplar(x0 + (i + r() * .8) * (x1 - x0) / nn, y + r() * 4, h * (.7 + r() * .45), r() < .5 ? c1 : c2);
  return s;
};

BACK.bazaar = function (o) {
  var y = def(o.y, S.hz + 10), h = o.h || 150, x0 = def(o.x0, -20), x1 = def(o.x1, W + 20), bw = o.bay || h * .86, r = rng('bazaar' + S.seed + (o.seed || '')), s = '', i = 0, x;
  var on = o.lit != null ? o.lit : S.T.lamp, closed = !!o.closed, walls = [mix(C.plaster, C.wool, .5), mix(C.wool, C.rock, .4), C.wool, mix(C.plaster, C.rock, .25)];
  var aw = [C.turquoise, C.ochre, C.plaster, C.lapis, C.field, C.wool], inside = mix(C.walnut, C.soot, .35);
  for (x = x0; x < x1; x += bw, i++) {
    var wc = pick(r, walls), hh = h * (.9 + r() * .2), w = bw + 1, oh = hh * .56, ow = w * .68, ox = x + (w - ow) / 2, ac = aw[(i + Math.floor(r() * 2)) % aw.length];
    s += Rc(x, y - hh, w, hh, col(wc)) + Rc(x, y - hh - 3, w, 7, col(dark(wc, .22))) + Rc(x, y - hh - 4, w, 3, col(lite(wc, .4)));
    var shut = closed || r() < .25, glow = on && !shut && r() < .8;
    s += Rc(ox, y - oh, ow, oh, glow ? lit(mix(C.ochre, C.flame, .35)) : col(inside));
    if (shut) { s += Rc(ox, y - oh, ow, oh, col(mix(C.tin, pick(r, [C.turquoise, C.lapis, C.walnut]), .5))); for (var q = 1; q < 6; q++) s += Rc(ox, y - oh + q * oh / 6, ow, 2, col(mix(C.tin, C.soot, .5))); }
    else { s += Rc(ox + ow * .08, y - oh * .34, ow * .84, oh * .34, col(dark(wc, .3))) + El(ox + ow * .3, y - oh * .36, ow * .16, oh * .09, col(C.ochre, 1)) + El(ox + ow * .66, y - oh * .36, ow * .18, oh * .1, col(mix(C.madder, C.ochre, .5), 1)); }
    s += Rc(x + w * .14, y - hh * .9, w * .72, hh * .13, col(lite(wc, .5))) + Rc(x + w * .22, y - hh * .85, w * .5, 2.6, col(C.walnut));
    if (o.awnings !== false) {
      s += P(poly([[ox - 6, y - oh - 5], [ox + ow + 6, y - oh - 5], [ox + ow + 14, y - oh + hh * .13], [ox - 14, y - oh + hh * .13]]), col(ac, 1));
      s += P(poly([[ox - 14, y - oh + hh * .13], [ox + ow + 14, y - oh + hh * .13], [ox + ow + 14, y - oh + hh * .18], [ox - 14, y - oh + hh * .18]]), col(dark(ac, .25), 1));
      if (ac === C.plaster) for (q = 0; q < 4; q++) s += P(poly([[ox - 4 + q * ow / 4, y - oh - 5], [ox + ow / 8 + q * ow / 4, y - oh - 5], [ox + ow / 8 + q * ow / 4 + 2, y - oh + hh * .13], [ox - 6 + q * ow / 4, y - oh + hh * .13]]), col(C.madder, 1));
    }
  }
  if (o.wires !== false) {
    var py = y - h * 1.75;
    for (x = x0 + bw * .5; x < x1; x += bw * 3.1) s += Rc(x - 2.5, py, 5, h * 1.75, col(C.walnut)) + Rc(x - 16, py + 8, 32, 3.4, col(C.walnut));
    for (x = x0 + bw * .5; x < x1; x += bw * 3.1) s += K('M' + n(x) + ' ' + n(py + 9) + 'q' + n(bw * 1.55) + ' ' + n(h * .22) + ' ' + n(bw * 3.1) + ' 0', col(C.soot), 1.6) + K('M' + n(x - 14) + ' ' + n(py + 9) + 'q' + n(bw * 1.55) + ' ' + n(h * .3) + ' ' + n(bw * 3.1) + ' 0', col(C.soot), 1.4);
  }
  if (o.bunting) {
    var fc = [C.turquoise, C.ochre, C.plaster, C.lapis, C.madder];
    for (x = x0, i = 0; x < x1; x += 26, i++) { var t = ((x - x0) % 300) / 300, by = y - h * 1.5 + Math.sin(t * Math.PI) * 26; s += P(poly([[x, by], [x + 16, by + 1], [x + 8, by + 17]]), col(fc[i % 5], 1)); }
  }
  return s;
};

BACK.moon = function (o) {
  var x = def(o.x, 780), y = def(o.y, 80), rr = o.r || 26, c = S.T.lamp ? '#f2ead6' : '#ffffff';
  var s = El(x, y, rr, rr, c);
  if (o.phase !== 'full') s += El(x + rr * .42 * (o.flip ? -1 : 1), y - rr * .12, rr * .9, rr * .9, S.T.sky[0]);
  return s;
};
BACK.sun = function (o) {
  var x = def(o.x, 180), y = def(o.y, S.hz - 26), rr = o.r || 34;
  return Op(.35, El(x, y, rr * 1.8, rr * 1.8, '#fff3d0')) + El(x, y, rr, rr, S.time === 'day' ? '#fffaf0' : '#ffe6a8');
};
BACK.stars = function (o) {
  var r = rng('stars' + S.seed), s = '', nn = def(o.n, 70);
  for (var i = 0; i < nn; i++) { var q = r(); s += El(r() * W, r() * (S.hz - 30), q < .12 ? 2.2 : 1.3, q < .12 ? 2.2 : 1.3, q < .5 ? '#e9e2cf' : '#9fb4da'); }
  return s;
};
function cloud(x, y, k, c) { return P('M' + n(x - 60 * k) + ' ' + n(y) + 'c' + [-26, 0, -30, -26, -6, -30, 4, -26, 40, -34, 52, -14, 22, -16, 56, -6, 52, 16, 26, 0, 28, 28, 2, 28].map(function (v) { return n(v * k); }).join(' ') + 'Z', c); }
BACK.clouds = function (o) {
  var r = rng('clouds' + S.seed + (o.seed || '')), s = '', nn = def(o.n, 3), c = mix(S.T.sky[1], S.time === 'night' ? '#31466f' : '#ffffff', S.time === 'day' ? .7 : .28);
  for (var i = 0; i < nn; i++) s += cloud(80 + (i + r() * .7) * W / nn, def(o.y, 60) + r() * 70, .8 + r() * .8, c);
  return s;
};
function stormClouds() {
  var r = rng('storm' + S.seed), s = '', c1 = mix(S.T.sky[0], C.soot, .45), c2 = mix(S.T.sky[0], C.soot, .25), i;
  for (i = 0; i < 7; i++) s += cloud(i * 160 + r() * 60, 40 + r() * 30, 1.9 + r() * .8, c1);
  for (i = 0; i < 6; i++) s += cloud(80 + i * 170 + r() * 60, 86 + r() * 34, 1.3 + r() * .7, c2);
  return s;
}

/* ======================================================================
   PEOPLE: simple, well-proportioned silhouettes. At s 1 a person is 120 high.
   Angles: 0 = down, positive = forward. aF/aB = front/back arm [upper, elbow bend], lF/lB = legs [thigh, knee bend].
   In front and back views aF is the arm on the right of the picture and angles open outward.
   ====================================================================== */
var POSE = {
  stand:  { lean: 2, aF: [8, 10], aB: [-8, 8], lF: [5, 3], lB: [-6, 3] },
  walk:   { lean: 6, aF: [-26, 24], aB: [30, 16], lF: [27, 8], lB: [-25, 20] },
  run:    { lean: 20, aF: [-55, 85], aB: [60, 75], lF: [62, 62], lB: [-34, 80], hem: .8 },
  crouch: { lean: 42, aF: [38, 70], aB: [18, 80], lF: [80, 118], lB: [20, 122], hem: .3 },
  aim:    { lean: 9, aF: [88, 4], aB: [48, 100], lF: [18, 6], lB: [-18, 8], hold: 'rifle', aims: true },
  aimcrouch: { lean: 14, aF: [86, 6], aB: [46, 100], lF: [84, 96], lB: [6, 100], hem: .3, hold: 'rifle', aims: true },
  carry:  { lean: 24, aF: [150, 55], aB: [14, 30], lF: [20, 10], lB: [-18, 16], hold: 'sack' },
  pole:   { lean: 3, aF: [52, 62], aB: [36, 80], lF: [18, 6], lB: [-16, 12], hold: 'coatpole' },
  sit:    { lean: 12, aF: [64, 30], aB: [54, 32], lF: [125, 90], lB: [120, 88], hem: 0 },
  wall:   { view: 'back', aF: [66, 108], aB: [66, 108], lF: [10, 0], lB: [10, 0] },
  lean:   { lean: 38, aF: [78, 22], aB: [28, 70], lF: [0, 0], lB: [0, 0], half: true },
  climb:  { lean: 14, aF: [155, 16], aB: [105, 62], lF: [74, 92], lB: [-10, 12], hem: .5 },
  up:     { view: 'front', aF: [166, 8], aB: [166, 8], lF: [6, 0], lB: [6, 0] },
  out:    { view: 'front', aF: [90, 0], aB: [90, 0], lF: [6, 0], lB: [6, 0] },
  down:   { view: 'front', aF: [44, 0], aB: [44, 0], lF: [6, 0], lB: [6, 0] },
  kneel:  { lean: 32, aF: [72, 36], aB: [58, 46], lF: [86, 100], lB: [8, 104], hem: .3 },
  lie:    { lean: 82, tilt: 6, aF: [75, 20], aB: [68, 25], lF: [-84, 4], lB: [-80, -4], hem: 0 },
  hammer: { lean: 20, aF: [128, 62], aB: [42, 52], lF: [22, 10], lB: [-18, 8], hold: 'hammer' },
  pull:   { lean: -16, aF: [72, 10], aB: [62, 16], lF: [34, 8], lB: [-18, 30] },
  push:   { lean: 30, aF: [84, 8], aB: [74, 14], lF: [42, 34], lB: [-38, 8] },
  photo:  { lean: 3, aF: [62, 126], aB: [52, 132], lF: [6, 3], lB: [-8, 4], hold: 'camera' },
  photocrouch: { lean: 14, aF: [64, 120], aB: [54, 126], lF: [84, 96], lB: [6, 100], hem: .3, hold: 'camera' },
  ride:   { lean: 24, aF: [66, 26], aB: [60, 30], lF: [62, 78], lB: [58, 80], hem: .2 },
  handsup: { view: 'front', aF: [128, 48], aB: [128, 48], lF: [7, 0], lB: [7, 0] },
  point:  { lean: 3, aF: [88, 4], aB: [-6, 10], lF: [8, 3], lB: [-8, 4] },
  front:  { view: 'front', aF: [9, 6], aB: [9, 6], lF: [5, 0], lB: [5, 0] },
  back:   { view: 'back', aF: [9, 6], aB: [9, 6], lF: [5, 0], lB: [5, 0] }
};
var POSE_ALIAS = { 'signal-up': 'up', 'signal-out': 'out', 'signal-down': 'down', 'aim-crouch': 'aimcrouch', 'face-wall': 'wall', 'lean-out': 'lean', 'lie-low': 'lie', 'carry-sack': 'carry', 'carry-pole': 'pole', 'hands-up': 'handsup', 'kneel-wheel': 'kneel', 'arm-up': 'up', 'arm-out': 'out', 'arm-down': 'down' };
var SKINS = ['#c79a76', '#b88662', '#d3a985', '#a97857'];
var GUN = '#2b2522';

function outfit(o, r) {
  var tone = o.tone || 'town', woman = !!o.woman, F = { tone: tone, woman: woman, build: o.build || (woman ? .92 : 1), skin: pick(r, SKINS) };
  F.hair = pick(r, [C.soot, C.soot, mix(C.soot, C.walnut, .5), '#2a2019']);
  F.shoe = mix(C.soot, C.walnut, .3); F.keep = tone === 'player' || tone === 'friend' || tone === 'enemy';
  if (tone === 'neutral') { var g = '#5e5148'; F.top = F.legs = F.skin = F.hair = F.shoe = g; F.head = woman ? 'scarf' : 'none'; F.headCol = g; }
  else if (tone === 'enemy') {
    F.look = o.look || 'goggles'; F.top = C.enemy; F.legs = dark(C.enemy, .5); F.shoe = F.look === 'earcups' ? C.wool : C.soot;
    F.coat = C.enemy; F.coatLen = F.look === 'goggles' ? 42 : F.look === 'earcups' ? 30 : 10; F.belt = F.look !== 'wrap';
    F.head = F.look === 'wrap' ? 'wrap' : F.look === 'goggles' ? 'cap' : 'none'; F.headCol = dark(C.enemy, .35);
    F.goggles = F.look === 'goggles'; F.earcups = F.look === 'earcups'; if (F.earcups) F.build *= 1.1;
  }
  else if (tone === 'player') { F.top = C.turquoise; F.jacket = true; F.legs = '#372c27'; F.head = woman ? 'scarf' : 'none'; F.headCol = C.plaster; }
  else if (tone === 'friend') {
    if (woman) { F.top = mix(C.ochre, C.walnut, .1); F.head = 'scarf'; F.headCol = pick(r, [C.plaster, mix(C.turquoise, C.plaster, .5), C.wool]); F.legs = dark(C.walnut, .15); }
    else { F.top = pick(r, [C.wool, mix(C.plaster, C.rock, .3), mix(C.wool, C.rock, .4)]); F.vest = C.ochre; F.legs = F.top; F.head = pick(r, ['pakol', 'turban', 'cap', 'none']); F.headCol = pick(r, [C.walnut, mix(C.wool, C.rock, .5), C.plaster]); }
  }
  else {
    if (woman) { F.top = pick(r, [mix(C.lapis, C.wool, .4), mix(C.field, C.walnut, .3), '#6d5d7c', mix(C.walnut, C.rock, .35)]); F.head = 'scarf'; F.headCol = pick(r, [C.plaster, C.wool, mix(C.sky, C.plaster, .55)]); F.legs = dark(F.top, .3); }
    else {
      F.top = pick(r, [C.wool, mix(C.rock, C.wool, .5), '#9aa29b', mix(C.plaster, C.rock, .3), mix(C.field, C.wool, .65)]); F.legs = F.top;
      if (r() < .7) F.vest = pick(r, [C.walnut, dark(C.walnut, .3), mix(C.lapis, C.soot, .55), mix(C.field, C.soot, .5)]);
      F.head = pick(r, ['pakol', 'turban', 'cap', 'pakol', 'none']); F.headCol = pick(r, [mix(C.wool, C.rock, .6), C.walnut, C.plaster, mix(C.rock, C.walnut, .4)]);
    }
  }
  if (!woman && (tone === 'town' || tone === 'friend') && r() < .45) F.beard = F.hair;
  ['top', 'legs', 'skin', 'hair', 'shoe'].forEach(function (k) { if (o[k]) F[k] = o[k]; });
  if (o.top && !o.legs && !woman && !F.jacket && tone !== 'enemy') F.legs = o.top;
  if (o.headwear) F.head = o.headwear; if (o.headCol) F.headCol = o.headCol;
  if (o.vest != null) F.vest = o.vest === true ? C.walnut : o.vest || null;
  if (o.jacket != null) F.jacket = !!o.jacket;
  if (o.coat != null) { F.coat = o.coat === true ? (tone === 'enemy' ? C.enemy : F.vest || C.walnut) : o.coat || null; F.coatLen = o.coatLen || 38; }
  if (o.coatLen && F.coat) F.coatLen = o.coatLen;
  if (o.scarf != null || o.scarfCol) F.scarf = o.scarfCol || (o.scarf === true ? (tone === 'town' ? C.plaster : C.ochre) : o.scarf || null);
  if (o.beard != null) F.beard = o.beard === true ? F.hair : o.beard || null;
  if (o.goggles != null) F.goggles = o.goggles; if (o.earcups != null) F.earcups = o.earcups;
  if (o.apron) F.apron = o.apron === true ? C.plaster : o.apron;
  if (o.gloves) F.gloves = o.gloves === true ? C.plaster : o.gloves;
  if (o.belt != null) F.belt = o.belt;
  if (woman && (!F.head || F.head === 'none') && !o.headwear) F.head = 'scarf';
  F.headCol = F.headCol || C.walnut; F.dress = woman && !F.jacket && !o.overalls; F.overalls = o.overalls;
  return F;
}

/* small things people hold; x, y is the base of the thing, k its scale */
function lampShape(x, y, k, on, lc) {
  var metal = col(mix(C.tin, C.soot, .45)), s = '';
  s += K('M-8 -9Q-13 -33 0 -35Q13 -33 8 -9', metal, 1.8);
  s += Rc(-8, -11, 16, 11, metal, 3) + Rc(-5.5, -29, 11, 5, metal, 2);
  s += P('M-6 -11Q-9.5 -18 -5 -24H5Q9.5 -18 6 -11Z', on === false ? col(mix(C.tin, C.night, .3)) : lit(lc || C.flame));
  if (on !== false) s += El(0, -16, 2.6, 4.4, lit('#fff6dc'));
  return Gr(s, 'translate(' + n(x) + ' ' + n(y) + ') scale(' + n(k) + ')');
}
function rifleShape(a, d, len) {       // from the butt a along the unit vector d
  var b = add(a, d, len * .34), c = add(a, d, len), m = add(a, d, len * .44), nrm = [-d[1], d[0]];
  return K(open([a, b]), col(mix(C.walnut, C.soot, .25)), 5.4) + K(open([b, c]), col(GUN), 3) + K(open([m, add(add(m, nrm, 7), d, 2)]), col(GUN), 3.4);
}
function flashShape(p, d, k) {         // muzzle flash at p along d
  if (S.mono) return '';
  var nrm = [-d[1], d[0]], q = function (f, sd) { return add(add(p, d, f * k), nrm, sd * k); };
  return P(poly([q(0, -2), q(9, -9), q(8, -3), q(26, 0), q(8, 3), q(9, 9), q(0, 2)]), lit(C.flame)) + P(poly([q(0, -1.2), q(14, 0), q(0, 1.2)]), lit('#fffbe8'));
}
function roadpoleShape(x, y, k, tilt) {
  var s = K('M0 0V-175', col(C.madder, 1), 7.5);
  for (var i = 0; i < 3; i++) s += K('M0 ' + (-28 - i * 54) + 'v-25', col(C.plaster, 1), 7.5);
  s += K('M0 -175v-3', col(C.soot), 7.5);
  return Gr(s, 'translate(' + n(x) + ' ' + n(y) + ') rotate(' + n(tilt || 0) + ') scale(' + n(k) + ')');
}

function headSide(F, isBackHair) {      // local: centre of the head, +x = the way the person looks
  var s = '', skin = col(F.skin), hair = col(F.hair), hc = col(F.headCol, F.tone === 'enemy'), hd = col(dark(F.headCol, .22), F.tone === 'enemy');
  if (F.head === 'scarf') {
    s += P('M5.5 -8C2 -13.5 -10.5 -12.5 -10.5 -2C-10.5 6 -9 12 -12 20L7 20C5 14 3.5 10 4.8 7.6C1 7 -1.6 3 -1.2 -2C-.8 -5.6 3 -7.2 5.5 -8Z', hc, 1.5);
    s += P('M-1.2 -2C-.8 -5.6 3 -7.2 5.6 -7.6C8 -5 8 2 6.6 5.4C6 6.6 5.6 7.2 4.8 7.6C1 7 -1.6 3 -1.2 -2Z', skin);
    s += P('M-10.5 -2C-10.5 6 -9 12 -12 20L-4 20C-5 12 -6 4 -5 -4Z', hd);
    return s;
  }
  if (F.head === 'wrap') { s += El(0, 0, 7.6, 9, hc) + Rc(1.6, -3, 5.8, 2.6, skin, 1) + K('M-5 2Q-10 8 -8 17', hd, 4.4); return s; }
  s += El(0, 0, 6.7, 8.3, skin) + P('M6.2 -1.6L8.8 1.2L6 2.6Z', skin);
  if (F.beard) s += P('M-2.6 2.4L6.3 2.6C6.8 8.5 2 11 -2.6 8.2C-4.4 6.6 -4 4 -2.6 2.4Z', col(F.beard));
  s += P('M-6.8 2.5C-8.6 -8.5 2.5 -11 6.3 -4.8C3 -6 -.6 -5 -2.8 -1.2L-3.4 3.4Z', hair);
  if (F.head === 'pakol') s += P('M-8.4 -5.2C-8.6 -12.6 7.8 -12.6 8 -5.2Z', hc) + Rc(-8.8, -7.6, 17.6, 4.2, hd, 2.1);
  else if (F.head === 'turban') s += P('M-9 -2.6C-11.4 -13.6 8.4 -14.8 8.8 -4.8C4 -8 -2 -7 -9 -2.6Z', hc, 1) + K('M-7.6 -6.5Q0 -11 7 -7.4', hd, 1.6) + K('M-6.6 -2Q-9 6 -8 13', hc, 3.8);
  else if (F.head === 'cap') s += P('M-7.2 -4C-7.4 -12 6.8 -12 7 -4.4Z', hc);
  else if (F.head === 'flatcap') s += P('M-7.2 -4C-7.4 -11.4 6.8 -11.4 7 -4.4Z', hc) + K('M5 -5L11 -3.6', hd, 2.8);
  if (F.goggles) s += K('M-6.4 -1.8H5', col(C.soot), 2.4) + El(5.4, -1.6, 2.8, 3.2, lit(S.mono ? S.mono : mix(C.plaster, S.T.lamp ? C.flame : C.sky, .3)));
  if (F.earcups) s += K('M.2 -9.4V0', col(C.soot), 2.4) + El(.2, .6, 5.6, 6, col(C.wool, 1)) + El(.2, .6, 2.6, 2.8, col(mix(C.wool, C.soot, .45), 1));
  return s;
}
function headFront(F, back) {           // local: centre of the head
  var s = '', skin = col(F.skin), hair = col(F.hair), hc = col(F.headCol, F.tone === 'enemy'), hd = col(dark(F.headCol, .22), F.tone === 'enemy');
  if (F.head === 'scarf') {
    s += P('M0 -11.4C-11 -11.4 -11.6 2 -10 8C-12 14 -15.4 17 -16 21L16 21C15.4 17 12 14 10 8C11.6 2 11 -11.4 0 -11.4Z', hc, 1.5);
    if (!back) s += El(0, .4, 5.7, 7.3, skin);
    else s += P('M-10 8C-12 14 -15.4 17 -16 21L-6 21C-7 12 -6 0 -4 -8Z', hd);
    return s;
  }
  if (F.head === 'wrap') { s += El(0, 0, 7.8, 9.2, hc); if (!back) s += Rc(-4.8, -3, 9.6, 2.6, skin, 1); s += K('M6 4Q11 10 9 18', hd, 4.4); return s; }
  if (back) s += El(0, 0, 7.2, 8.7, hair) + P('M-5.4 4.6Q0 9.6 5.4 4.6L4.6 8.6Q0 11 -4.6 8.6Z', skin);
  else {
    s += El(0, 0, 7, 8.6, skin);
    if (F.beard) s += P('M-6.8 1C-6.6 11 6.6 11 6.8 1C4 4.4 -4 4.4 -6.8 1Z', col(F.beard));
    s += P('M-7.2 -1C-8.2 -11.4 8.2 -11.4 7.2 -1C5 -6.4 -5 -6.4 -7.2 -1Z', hair);
  }
  if (F.head === 'pakol') s += P('M-9 -5.4C-9.4 -13 9.4 -13 9 -5.4Z', hc) + Rc(-9.8, -8, 19.6, 4.4, hd, 2.2);
  else if (F.head === 'turban') s += P('M-9.8 -3C-12.4 -15.4 12.4 -15.4 9.8 -3C5 -8 -5 -8 -9.8 -3Z', hc, 1) + K('M-8 -8Q2 -13 8.6 -6.4', hd, 1.6) + K('M8 -3Q11.4 5 10 13', hc, 3.8);
  else if (F.head === 'cap') s += P('M-7.5 -4.2C-7.5 -12.6 7.5 -12.6 7.5 -4.2Z', hc);
  else if (F.head === 'flatcap') s += P('M-7.6 -4.6C-7.6 -12 7.6 -12 7.6 -4.6Z', hc) + El(0, -4.8, 8.8, 2.2, hd);
  if (F.goggles) s += Rc(-7.6, -3.6, 15.2, 3, col(C.soot)) + (back ? '' : El(-3.3, -2, 2.9, 2.7, lit(S.mono ? S.mono : mix(C.plaster, S.T.lamp ? C.flame : C.sky, .3))) + El(3.3, -2, 2.9, 2.7, lit(S.mono ? S.mono : mix(C.plaster, S.T.lamp ? C.flame : C.sky, .3))));
  if (F.earcups) s += K('M-8 -1C-8 -12.6 8 -12.6 8 -1', col(C.soot), 2.4) + El(-8.3, .8, 3.4, 5, col(C.wool, 1)) + El(8.3, .8, 3.4, 5, col(C.wool, 1));
  return s;
}

function personSide(pz, F, o) {
  var B = F.build, T = 36, lean = pz.lean || 0, s = '', keep = F.keep;
  var up = [Math.sin(lean * D2R), -Math.cos(lean * D2R)], fw = [-up[1], up[0]], hip = [0, 0], sh = add(hip, up, T);
  var ha = lean * .6 + (pz.tilt || 0), hu = [Math.sin(ha * D2R), -Math.cos(ha * D2R)], head = add(sh, hu, 14.5), hf = [-hu[1], hu[0]];
  function limb(p0, a, b, l1, l2, sg) { var j = add(p0, dir(a), l1); return [p0, j, add(j, dir(a + sg * b), l2)]; }
  var aF = pz.aF, aB = pz.aB, hold = o.hold || pz.hold || 'none';
  if (hold === 'lamp' && !pz.aims && !o.keepArms) aF = [52, 34];
  if (hold === 'rifle' && !pz.aims && !pz.half) { aF = [40, 52]; aB = [22, 70]; }
  if (hold === 'rifle' && pz.half) { aF = [86, 6]; aB = [50, 98]; }
  if (hold === 'telephone') aF = [30, 150];
  var LF = limb(add(hip, fw, 1.5), pz.lF[0], pz.lF[1], 29, 29, -1), LB = limb(add(hip, fw, -2), pz.lB[0], pz.lB[1], 29, 29, -1);
  var sj = add(sh, up, -4), AF = limb(add(sj, fw, 1), aF[0], aF[1], 20, 19, 1), AB = limb(add(sj, fw, -1), aB[0], aB[1], 20, 19, 1);
  var half = pz.half || o.half || o.anchor === 'hip';
  var base = half ? 0 : Math.max(LF[2][1], LB[2][1], LF[1][1] + 1, LB[1][1] + 1, hip[1] + 4.5, AF[1][1] - 1.5) + 4.6;
  var cTop = col(F.top, keep), cLeg = col(F.legs), cLegB = col(dark(F.legs, .2)), cSkin = col(F.skin), cShoe = col(F.shoe);
  var bodyC = F.coat || F.vest || F.top, cBody = col(bodyC, keep), armC = F.coat || F.top, cArm = col(armC, keep), cArmB = col(dark(armC, .2), keep);
  var cHand = F.gloves ? col(F.gloves, 1) : cSkin;
  function leg(L, c) {
    var d = [L[2][0] - L[1][0], L[2][1] - L[1][1]], m = Math.hypot(d[0], d[1]) || 1, fd = [d[1] / m, -d[0] / m], a = add(L[2], [0, 1], 1.4);
    return K(open([L[0], L[1]]), c, 11.5) + K(open([L[1], L[2]]), c, 9.4) + K(open([a, add(a, fd, 7.5)]), cShoe, 5.6);
  }
  function arm(A, c) { return K(open([A[0], A[1]]), c, 8.2) + K(open([A[1], A[2]]), c, 7) + El(A[2][0], A[2][1], 3.5, 3.5, cHand); }
  var hemK = def(pz.hem, 1), hemLen = (F.coat ? F.coatLen : F.jacket ? 7 : F.dress ? 34 : F.overalls ? 0 : 21) * (F.jacket && !F.coat ? 1 : hemK);
  s += arm(AB, cArmB);
  if (!pz.half && !o.half) s += leg(LB, cLegB) + leg(LF, cLeg);
  var A = add(add(sh, fw, 8 * B), up, -1), Bk = add(add(sh, fw, -9 * B), up, -1), Cb = add(hip, fw, -9 * B), Df = add(hip, fw, 8 * B);
  if (hemLen > 1 && !pz.half && !o.half) {
    var sf = Math.max(0, Math.sin(pz.lF[0] * D2R)) * hemLen * .55, sb = Math.min(0, Math.sin(pz.lB[0] * D2R)) * hemLen * .55;
    s += P(poly([Cb, Df, [Df[0] + 2 + sf, Df[1] + hemLen], [Cb[0] - 2 + sb, Cb[1] + hemLen]]), F.coat ? cBody : cTop, 2);
  }
  s += P('M' + pt(A) + 'Q' + pt(add(sh, up, 6)) + ' ' + pt(Bk) + 'L' + pt(Cb) + 'L' + pt(Df) + 'Z', F.overalls ? col(F.overalls, keep) : cBody, 2);
  if (F.belt) s += K(open([add(Cb, up, 4), add(Df, up, 4)]), col(C.soot), 2.6);
  s += K(open([add(sh, up, 1), head]), cSkin, 6.4);
  if (hold === 'sack') { var sp = add(add(sh, up, 8), fw, -5); s += Gr(El(0, 0, 18, 11.5, col(C.dust)) + P('M-16 3Q0 17 16 3Q0 11 -16 3Z', col(dark(C.dust, .18))) + K('M15 -3L21 -6', col(C.walnut), 3), 'translate(' + pt(sp) + ') rotate(' + n(lean - 14) + ')'); }
  s += Gr(headSide(F), 'translate(' + pt(head) + ') rotate(' + n(ha) + ')');
  if (F.scarf) s += El(add(sh, hu, 4)[0], add(sh, hu, 4)[1], 7.6, 4.6, col(F.scarf, 1)) + K(open([add(add(sh, hu, 3), fw, -5), add(add(sh, up, -17), fw, -9.5 * B)]), col(F.scarf, 1), 5);
  var muzzle = null, d, butt;
  if (hold === 'rifle') {
    if (pz.aims || pz.half) { butt = add(sj, fw, 3); d = [AF[2][0] - butt[0], AF[2][1] - butt[1]]; var m = Math.hypot(d[0], d[1]); d = [d[0] / m, d[1] / m]; s += rifleShape(add(butt, d, -3), d, 60); muzzle = add(butt, d, 58); }
    else { d = dir(72); butt = add(AB[2], d, -12); s += rifleShape(butt, d, 56); }
  }
  if (hold === 'camera') { var cp = add(add(head, hf, 9), hu, 1); s += Rc(cp[0] - 5, cp[1] - 4.5, 10, 8, col(C.soot), 1.5) + El(cp[0] + 6, cp[1] - .5, 2.6, 3.4, col(mix(C.soot, C.tin, .5))); }
  if (hold === 'telephone') s += K(open([add(head, hu, 5), add(head, hu, -6)]), col(C.soot), 4) + K('M' + pt(add(head, hu, -6)) + 'q-8 10 -3 24', col(C.soot), 1.6);
  s += arm(AF, cArm);
  if (F.tone === 'enemy' && F.look === 'goggles' && !S.mono) s += Rc(lerp(AF[0][0], AF[1][0], .45) - 3.4, lerp(AF[0][1], AF[1][1], .45) - 2.6, 6.8, 5.2, col(C.wool, 1), 1);
  var h = AF[2];
  if (hold === 'lamp') { s += lampShape(h[0], h[1] + 21, .6, o.lit, o.lampCol); if (o.lit !== false && o.glow !== false) autoGlow(h[0], h[1] + 10 - base, 62, o.lampCol); }
  if (hold === 'hammer') { var fd = dir(aF[0] + aF[1]); s += K(open([h, add(h, fd, 15)]), col(mix(C.walnut, C.rock, .3)), 3) + K(open([add(add(h, fd, 15), [-fd[1], fd[0]], 6), add(add(h, fd, 15), [-fd[1], fd[0]], -6)]), col(GUN), 6); }
  if (hold === 'coatpole') s += K(open([[h[0] + 1, base - 12], [h[0] + 1, h[1] - 6]]), col(mix(C.walnut, C.rock, .3)), 4) + Gr(coatpoleShape({ tone: o.poleTone || 'town', seed: o.seed, lamp: o.lamp }, rng('cp' + (o.seed || S.idx))), 'translate(' + n(h[0] + 1) + ' ' + n(base - 16) + ') scale(.86)');
  if (hold === 'roadpole') s += roadpoleShape(h[0] + 2, base - 4, .88, def(o.tilt, 9));
  if (hold === 'wrench') s += K(open([h, add(h, [.3, 1], 17)]), col(C.tin), 3.4) + El(h[0] + 6, h[1] + 20, 4, 4, col(C.tin));
  if (hold === 'book') s += Rc(h[0] - 4, h[1] - 9, 10, 13, col(C.madder, 1), 1) + Rc(h[0] - 2.6, h[1] - 9, 1.8, 13, col(C.plaster, 1));
  if (hold === 'radio') s += Rc(h[0] - 6, h[1], 13, 10, col(mix(C.field, C.soot, .5)), 2) + K(open([[h[0] + 4, h[1]], [h[0] + 8, h[1] - 22]]), col(C.soot), 1.6);
  if (hold === 'rope') s += '<ellipse cx="' + n(h[0]) + '" cy="' + n(h[1] + 9) + '" rx="6" ry="9" fill="none" stroke="' + col(mix(C.wool, C.walnut, .3)) + '" stroke-width="3.4"/>';
  if (muzzle && o.fire) { s += flashShape(muzzle, d, 1.25); autoGlow(muzzle[0] + d[0] * 6, muzzle[1] - base, 48); }
  return Gr(s, base ? 'translate(0 ' + n(-base) + ')' : '');
}

function personFront(pz, F, o, back) {
  var B = F.build, T = 36, s = '', keep = F.keep, half = pz.half || o.half, shw = 13.5 * B, hw = 10.5 * B;
  function limb(x0, y0, sg, a, b, l1, l2) { var d1 = dir(a), j = [x0 + sg * d1[0] * l1, y0 + d1[1] * l1], d2 = dir(a + b); return [[x0, y0], j, [j[0] + sg * d2[0] * l2, j[1] + d2[1] * l2]]; }
  var aR = o.armR || pz.aF, aL = o.armL || pz.aB;
  var LR = limb(5.6 * B, 0, 1, pz.lF[0], 0, 29, 29), LL = limb(-5.6 * B, 0, -1, pz.lB[0], 0, 29, 29);
  var AR = limb(shw - 2, -T + 3.5, 1, aR[0], aR[1], 20, 19), AL = limb(-shw + 2, -T + 3.5, -1, aL[0], aL[1], 20, 19);
  var base = half ? 0 : Math.max(LR[2][1], LL[2][1]) + 4.6;
  var cTop = col(F.top, keep), cLeg = col(F.legs), cSkin = col(F.skin), cShoe = col(F.shoe), bodyC = F.coat || F.top, cBody = col(bodyC, keep), cArm = col(F.coat || F.top, keep);
  var cHand = F.gloves ? col(F.gloves, 1) : cSkin, lx = S.cur ? S.light * (S.cur.sx < 0 ? -1 : 1) : -1, sd = -lx;
  function leg(L, sg) { return K(open([L[0], L[1]]), cLeg, 11.5) + K(open([L[1], L[2]]), cLeg, 9.6) + El(L[2][0] + sg * 1.6, L[2][1] + 2.2, 5.2, 3.2, cShoe); }
  function arm(A) { return K(open([A[0], A[1]]), cArm, 8.2) + K(open([A[1], A[2]]), cArm, 7) + El(A[2][0], A[2][1], 3.6, 3.6, cHand); }
  var hemLen = (F.coat ? F.coatLen : F.jacket ? 7 : F.dress ? 34 : F.overalls ? 0 : 21) * (F.jacket && !F.coat ? 1 : def(pz.hem, 1)), flare = F.dress || F.coat ? 4.5 : 2.5;
  if (!half) s += leg(LL, -1) + leg(LR, 1);
  var behind = '', frontArms = '';
  if (!half && hemLen > 1) s += P(poly([[-hw, -1], [hw, -1], [hw + flare * B, hemLen], [-hw - flare * B, hemLen]]), F.coat ? cBody : cTop, 2);
  s += P('M' + n(-shw) + ' ' + (-T + 3) + 'Q' + n(-shw) + ' ' + (-T - 3.6) + ' -6.5 ' + (-T - 4) + 'H6.5Q' + n(shw) + ' ' + (-T - 3.6) + ' ' + n(shw) + ' ' + (-T + 3) + 'L' + n(hw) + ' 0H' + n(-hw) + 'Z', F.overalls ? col(F.overalls, keep) : cBody, 2);
  if (F.overalls && !back) s += P(poly([[-shw, -T + 3], [-6, -T - 4], [-3, -T + 9], [3, -T + 9], [6, -T - 4], [shw, -T + 3], [shw - 1, -T + 12], [-shw + 1, -T + 12]]), cTop);
  if (F.vest && !F.coat) {
    var cv = col(F.vest, keep);
    if (back) s += P(poly([[-shw + 1, -T + 2], [-5, -T - 3.6], [5, -T - 3.6], [shw - 1, -T + 2], [hw, -3], [-hw, -3]]), cv, 1);
    else s += P(poly([[-shw + 1, -T + 2], [-5, -T - 3.6], [-2.2, -T + 13], [-3, -3], [-hw, -3]]), cv, 1) + P(poly([[shw - 1, -T + 2], [5, -T - 3.6], [2.2, -T + 13], [3, -3], [hw, -3]]), cv, 1);
  }
  if ((F.coat || F.jacket) && !back && !S.mono) {
    s += P(poly([[-4.2, -T - 3.8], [4.2, -T - 3.8], [0, -T + 9]]), F.coat ? cTop === cBody ? col(dark(bodyC, .3), keep) : cTop : col(C.plaster)) + K(open([[0, -T + 9], [0, F.coat ? hemLen - 1 : hemLen]]), col(dark(bodyC, .35), keep), 1.6);
  }
  if (F.apron && !back) s += P(poly([[-7.5 * B, -T + 9], [7.5 * B, -T + 9], [9.5 * B, 25], [-9.5 * B, 25]]), col(F.apron), 1) + K(open([[-7 * B, -T + 9], [-4, -T - 3]]) + open([[7 * B, -T + 9], [4, -T - 3]]), col(F.apron), 2);
  if (F.belt) s += Rc(-hw - .5, -5, hw * 2 + 1, 3, col(C.soot));
  if (!S.mono && !S.rim && F.tone !== 'neutral') s += Op(.17, P(poly([[sd * shw * .42, -T - 3], [sd * shw, -T + 3], [sd * hw, 0], [sd * (hw + flare * B), Math.max(hemLen, 0)], [sd * hw * .3, Math.max(hemLen, 0)]]), C.soot));
  s += arm(AL) + arm(AR);
  s += Rc(-3.3, -T - 8.5, 6.6, 6.5, cSkin);
  s += Gr(headFront(F, back), 'translate(0 ' + (-T - 14.5) + ')');
  if (F.scarf && F.head !== 'scarf') s += El(0, -T - 4, 8.4, 4.4, col(F.scarf, 1)) + (back ? '' : P(poly([[1, -T - 4], [7, -T - 4], [8, -T + 16], [3, -T + 17]]), col(F.scarf, 1), 1));
  s += propFront(o.prop || o.hold || 'none', AR, AL, T, F, o, base);
  return Gr(s, base ? 'translate(0 ' + n(-base) + ')' : '');
}

/* props for the front view: held in the hand on the right of the picture (AR) unless said otherwise */
function propFront(prop, AR, AL, T, F, o, base) {
  var h = AR[2], g = AL[2], s = '', metal = col(C.tin), darkc = col(GUN), wood = col(mix(C.walnut, C.rock, .3));
  if (prop === 'camera') s += K(open([[-6, -T - 3], [-1, -T + 15]]) + open([[6, -T - 3], [1, -T + 15]]), col(C.soot), 1.4) + Rc(-8.5, -T + 14, 17, 11.5, darkc, 2) + El(0, -T + 20, 4.2, 4.2, col(mix(C.soot, C.tin, .5))) + El(0, -T + 20, 1.8, 1.8, col(C.soot)) + Rc(3.6, -T + 11.6, 4, 3, darkc, 1);
  else if (prop === 'rifle') s += rifleShape([g[0] - 2, g[1] + 9], [.42, -.908], 66) + K(open([[g[0] + 4, g[1] - 4], [10, -T - 2]]), col(mix(C.walnut, C.soot, .3)), 1.8);
  else if (prop === 'rope') s += '<ellipse cx="' + n(h[0] - 1) + '" cy="' + n(h[1] + 10) + '" rx="7" ry="11" fill="none" stroke="' + col(mix(C.wool, C.walnut, .3)) + '" stroke-width="3.6"/>' + '<ellipse cx="' + n(h[0] - 1) + '" cy="' + n(h[1] + 10) + '" rx="3.4" ry="7.6" fill="none" stroke="' + col(mix(C.wool, C.walnut, .5)) + '" stroke-width="2"/>';
  else if (prop === 'wrench') s += K(open([[h[0], h[1] - 2], [h[0] + 2, h[1] + 21]]), metal, 3.6) + '<circle cx="' + n(h[0] + 2.4) + '" cy="' + n(h[1] + 25) + '" r="4" fill="none" stroke="' + metal + '" stroke-width="3.2" stroke-dasharray="19 6"/>';
  else if (prop === 'book') s += Rc(h[0] - 9, h[1] - 9, 13, 17, col(mix(C.madder, C.walnut, .3), 1), 1.5) + Rc(h[0] - 9, h[1] - 9, 2.6, 17, col(C.plaster, 1)) + Rc(h[0] - 4, h[1] - 5, 6, 1.6, col(C.ochre, 1));
  else if (prop === 'radio') s += Rc(h[0] - 7, h[1] + 2, 15, 12, col(mix(C.field, C.soot, .5)), 2) + El(h[0] - 2, h[1] + 8, 2.6, 2.6, col(C.wool)) + K(open([[h[0] + 5, h[1] + 2], [h[0] + 10, h[1] - 30]]), col(C.soot), 1.6) + K(open([[h[0] - 4, h[1] + 2], [h[0] + 3, h[1] + 2]]), col(C.soot), 2.2);
  else if (prop === 'telephone') s += K(open([[h[0] - 1, h[1] - 6], [h[0] - 2, h[1] + 7]]), darkc, 4.6) + K('M' + n(h[0] - 2) + ' ' + n(h[1] + 8) + 'q6 5 0 10t0 10t0 10', col(C.soot), 1.5) + Rc(g[0] - 8, g[1] + 1, 16, 9, darkc, 2) + El(g[0], g[1] + 5, 2.4, 2.4, col(C.wool));
  else if (prop === 'lamp') { s += lampShape(h[0], h[1] + 24, .68, true); if (!S.mono && !S.rim) s = Op(.4, El(h[0], h[1] + 13, 17, 17, lit(C.ochre))) + s; }
  else if (prop === 'tray') s += El((h[0] + g[0]) / 2, h[1] - 2, 17, 3.6, metal) + [-10, -4, 2, 8].map(function (dx) { return Rc((h[0] + g[0]) / 2 + dx - 1.5, h[1] - 9, 4, 6, col(mix(C.ochre, C.madder, .35), 1), 1); }).join('');
  else if (prop === 'sign') s += K(open([[h[0], h[1] + 6], [h[0], h[1] - 30]]), wood, 2.6) + El(h[0], h[1] - 38, 10, 10, col(C.madder, 1)) + Rc(h[0] - 6, h[1] - 39.6, 12, 3.4, col(C.plaster, 1));
  else if (prop === 'paddle') s += K(open([[h[0], h[1] + 26], [h[0], h[1] - 34]]), wood, 2.6) + Rc(h[0] - 7, h[1] - 54, 14, 22, wood, 5);
  else if (prop === 'horn') s += P(poly([[h[0] - 3, h[1] + 1], [h[0] + 3, h[1] + 1], [h[0] + 10, h[1] + 20], [h[0] - 10, h[1] + 20]]), metal, 1) + El(h[0], h[1] + 20, 10, 3, col(dark(C.tin, .4)));
  else if (prop === 'hammer') s += K(open([[h[0], h[1] - 2], [h[0] + 1, h[1] + 18]]), wood, 3) + Rc(h[0] - 6, h[1] + 16, 14, 7, darkc, 1.5);
  else if (prop === 'sack') s += Gr(sackShape(), 'translate(' + n(h[0] + 9) + ' ' + n(base) + ') scale(.62)');
  else if (prop === 'tin') s += Rc(h[0] - 6, h[1] + 2, 12, 10, metal, 1.5) + Rc(h[0] - 6, h[1] + 2, 12, 2.6, col(dark(C.tin, .3)));
  else if (prop === 'cloth') s += P(poly([[5, -T - 4], [shwOf(F), -T + 2], [shwOf(F) + 1, -T + 26], [7, -T + 22]]), col(C.soot), 2);
  return s;
}
function shwOf(F) { return 13.5 * F.build; }

var ITEM = {};
ITEM.person = function (o) {
  var name = POSE_ALIAS[o.pose] || o.pose || 'stand', pz = POSE[name];
  if (!pz) { warn('unknown pose: ' + o.pose); pz = POSE.stand; }
  var r = rng('p' + (o.seed != null ? o.seed : S.seed + ':' + S.idx + ':' + (S.sub || 0)));
  var F = outfit(o, r), view = o.view || pz.view || 'side', hgt = o.h || (F.woman ? .95 : 1) * (.97 + r() * .06);
  function body() { return view === 'side' ? personSide(pz, F, o) : personFront(pz, F, o, view === 'back'); }
  var s = '', sc = (S.cur ? S.cur.s : 1) * hgt, lx = S.cur ? S.light * (S.cur.sx < 0 ? -1 : 1) : -1;
  if (!S.mono) {
    if (F.tone === 'enemy') { S.mono = C.plaster; S.grow = 1.7 / sc; s += Op(.8, body()); S.mono = null; S.grow = 0; }
    else if (o.rim !== false && F.tone !== 'neutral') { var ro = S.pass === 'figure' ? 1.1 : 2.1; S.rim = true; s += Gr(body(), 'translate(' + n(lx * ro / sc) + ' ' + n(-.4 * ro / sc) + ')'); S.rim = false; }
  }
  s += body();
  return Gr(s, 'scale(' + Math.round(hgt * 1000) / 1000 + ')');
};

/* ======================================================================
   VEHICLES: side views face right, origin on the ground under the middle. 70 units = 1 metre at s 1.
   ====================================================================== */
function paint(o, r) {
  var tone = o.tone || 'town', pal = [C.plaster, C.wool, mix(C.lapis, C.wool, .45), mix(C.field, C.wool, .5), '#9a9f9c'];
  var body = o.color || (tone === 'player' ? C.turquoise : tone === 'friend' ? C.ochre : tone === 'enemy' ? C.enemy : tone === 'neutral' ? '#5e5148' : pick(r, pal));
  if (o.pale) body = mix(C.clay, body, def(o.wash, 0) * .8);
  var keep = tone !== 'town' && tone !== 'neutral';
  return { tone: tone, raw: body, keep: keep, body: col(body, keep), dk: col(dark(body, .24), keep), lt: col(lite(body, .5), keep), line: col(dark(body, .5), keep),
    glass: o.lit ? lit(mix(C.flame, C.ochre, .3)) : col(mix(C.night, C.sky, .22)), metal: col(mix(C.tin, C.soot, .35)), tyre: col(mix(C.soot, C.asphalt, .14)), hub: col(mix(C.tin, C.wool, .5)),
    head: o.lights ? lit(C.flame) : col(lite(C.tin, .3)), tail: o.lights ? lit(C.red) : col(C.madder, 1), inside: col(mix(C.soot, C.walnut, .4)) };
}
function wheel(cx, r, V) { return El(cx, -r, r, r, V.tyre) + El(cx, -r, r * .54, r * .54, V.hub) + El(cx, -r, r * .17, r * .17, V.tyre); }
function arch(cx, r, y0, V) { return P('M' + n(cx - r - 7) + ' ' + y0 + 'A' + n(r + 7) + ' ' + n(r + 7) + ' 0 0 1 ' + n(cx + r + 7) + ' ' + y0 + 'Z', V.tyre); }
function bust(x, y, c) { return El(x, y - 9, 6.6, 7.6, c) + P('M' + n(x - 12) + ' ' + n(y + 6) + 'Q' + n(x) + ' ' + n(y - 9) + ' ' + n(x + 12) + ' ' + n(y + 6) + 'Z', c); }
function chains(x0, x1, y, V) { var s = ''; for (var x = x0, i = 0; x <= x1; x += 13, i++) { var l = 8 + (i % 3) * 3.5; s += K('M' + n(x) + ' ' + y + 'v' + l, V.metal, 1.7) + El(x, y + l + 1.6, 2, 2, V.metal); } return s; }
function lump(x, y, w, h, c) {     // one lying sack: a fat shape with a shaded belly and a tied ear
  return El(x, y, w, h, col(c)) + P('M' + n(x - w * .92) + ' ' + n(y + h * .25) + 'Q' + n(x) + ' ' + n(y + h * 1.5) + ' ' + n(x + w * .92) + ' ' + n(y + h * .25) + 'Q' + n(x) + ' ' + n(y + h * .95) + ' ' + n(x - w * .92) + ' ' + n(y + h * .25) + 'Z', col(dark(c, .18))) + El(x + w * .96, y - h * .3, 3.2, 3.2, col(dark(c, .12)));
}
function sackLoad(x0, x1, y, r) {
  var s = '', c = C.dust;
  for (var x = x0 + 18; x < x1 - 8; x += 33) s += lump(x, y - 10, 18, 11, c);
  for (x = x0 + 34; x < x1 - 26; x += 35) s += lump(x, y - 27, 17, 10, lite(c, .18));
  return s;
}
function leanOut(o, x, y) { var q = o.leaner; if (!q) return ''; return Gr(ITEM.person({ pose: 'lean', tone: q.tone || 'player', hold: q.hold || 'none', fire: q.fire, woman: q.woman, seed: q.seed || 'leaner', look: q.look }), 'translate(' + x + ' ' + y + ')'); }

function pickupSide(o, V, r) {
  var s = '';
  if (o.gun) s += Gr(ITEM.person({ pose: 'aim', hold: 'none', tone: 'enemy', look: o.look || 'goggles', seed: 'gunner' }), 'translate(-126 -50)');
  if (o.load === 'people') for (var i = 0; i < 3; i++) s += bust(-140 + i * 44, -88, col(pick(r, [C.walnut, mix(C.wool, C.rock, .6), mix(C.lapis, C.soot, .5)])));
  if (o.load === 'sacks') s += sackLoad(-166, -14, -74, r);
  s += arch(-105, 27, -36, V) + arch(108, 27, -36, V);
  s += P('M-172 -36V-80H-14L-9 -119Q-8 -124 -2 -124H64Q71 -124 75 -119L100 -84L158 -78Q172 -76 173 -64L174 -36Z', V.body, 2);
  s += P('M-172 -54H174V-36H-172Z', V.dk) + K('M-170 -80H-16M-5 -123H66M103 -83L158 -77', V.lt, 3);
  s += P('M-2 -87V-116H62L86 -87Z', V.glass) + K('M30 -116V-87', V.body, 4.5) + K('M-13 -80V-40M92 -85V-40', V.line, 1.8);
  if (o.driver) s += bust(52, -94, V.inside);
  s += Rc(160, -50, 18, 10, V.metal, 3) + Rc(-178, -50, 10, 9, V.metal, 3) + El(169, -66, 5, 7, V.head) + Rc(-174, -72, 4.5, 11, V.tail, 1);
  s += wheel(-105, 27, V) + wheel(108, 27, V);
  if (o.chains) s += K('M-105 -54A27 27 0 0 1 -78 -27M108 -54A27 27 0 0 1 135 -27', V.metal, 3, ' stroke-dasharray="3 5"');
  if (o.gun) s += K('M-92 -80V-120', V.metal, 5) + K('M-116 -124L-34 -137', col(GUN), 6) + Rc(-100, -122, 22, 12, col(GUN), 2) + K('M-34 -137L-12 -140', col(GUN), 3.4);
  return s + leanOut(o, 58, -88);
}
function pickupFront(o, V, r, back) {
  var s = Rc(-63, -46, 25, 46, V.tyre, 6) + Rc(38, -46, 25, 46, V.tyre, 6) + Rc(-50, -44, 100, 20, V.tyre);
  if (o.gun) s += Gr(ITEM.person({ pose: 'front', tone: 'enemy', look: o.look || 'goggles', seed: 'gunner', half: true }), 'translate(0 -120)') + K('M0 -124V-148', V.metal, 5);
  s += P('M-56 -82L-46 -124H46L56 -82Z', V.body, 3) + Rc(-64, -86, 128, 46, V.body, 8) + Rc(-64, -56, 128, 16, V.dk, 5);
  if (back) s += Rc(-56, -80, 112, 30, V.dk, 3) + Rc(-62, -74, 8, 12, V.tail, 2) + Rc(54, -74, 8, 12, V.tail, 2) + P('M-47 -88L-40 -118H40L47 -88Z', V.glass);
  else s += P('M-49 -88L-41 -118H41L49 -88Z', V.glass) + Rc(-30, -78, 60, 18, V.tyre, 3) + El(-46, -69, 8, 6.5, V.head) + El(46, -69, 8, 6.5, V.head) + K('M-46 -123H46', V.lt, 3);
  if (o.driver && !back) s += bust(-20, -96, V.inside);
  s += Rc(-67, -50, 134, 10, V.metal, 3);
  if (o.gun) s += El(0, -150, 7, 7, col(GUN)) + Rc(-14, -146, 28, 12, col(GUN), 2);
  return s;
}

function minibusSide(o, V, r) {
  var s = arch(-100, 25, -34, V) + arch(108, 25, -34, V), acc = col(o.stripe || (V.tone === 'town' ? C.lapis : C.plaster), 1), i;
  if (o.load === 'sacks' || o.rack) s += sackLoad(-140, 96, -142, r) + K('M-146 -146H104M-140 -142v-10M98 -142v-10', V.metal, 2.6);
  s += P('M-168 -34V-128Q-168 -142 -152 -142H120Q136 -142 144 -130L166 -86Q170 -78 170 -66V-34Z', V.body, 2);
  s += P('M-168 -50H170V-34H-168Z', V.dk) + Rc(-168, -84, 337, 11, acc) + K('M-150 -141H120', V.lt, 3);
  for (i = 0; i < 4; i++) s += Rc(-152 + i * 54, -130, 47, 36, V.glass, 4);
  s += P('M68 -130H114L136 -94H68Z', V.glass) + K('M64 -132V-40', V.line, 1.8);
  if (o.driver) s += bust(98, -100, V.inside);
  if (o.load === 'people') for (i = 0; i < 4; i++) s += bust(-128 + i * 54, -100, V.inside);
  s += Rc(158, -48, 16, 10, V.metal, 3) + El(165, -70, 4.6, 7, V.head) + Rc(-171, -76, 4.5, 12, V.tail, 1);
  s += wheel(-100, 25, V) + wheel(108, 25, V);
  return s + leanOut(o, 104, -94);
}
function minibusFront(o, V, r, back) {
  var s = Rc(-62, -44, 24, 44, V.tyre, 6) + Rc(38, -44, 24, 44, V.tyre, 6), acc = col(o.stripe || (V.tone === 'town' ? C.lapis : C.plaster), 1);
  if (o.load === 'sacks' || o.rack) s += sackLoad(-56, 60, -142, r);
  s += Rc(-66, -144, 132, 112, V.body, 14) + Rc(-66, -52, 132, 20, V.dk, 6) + Rc(-66, -84, 132, 10, acc);
  s += Rc(-56, -134, 112, 44, V.glass, 6);
  if (back) s += Rc(-64, -74, 9, 14, V.tail, 2) + Rc(55, -74, 9, 14, V.tail, 2);
  else s += El(-46, -66, 9, 7, V.head) + El(46, -66, 9, 7, V.head) + Rc(-24, -72, 48, 12, V.tyre, 3) + (o.driver ? bust(-24, -100, V.inside) : '');
  return s + Rc(-69, -46, 138, 10, V.metal, 3);
}

function truckPaint(o, V) {
  var pale = !!o.pale, w = pale ? def(o.wash, 0) : 1;
  function c(p, k) { return pale ? col(mix(mix(C.clay, k < 0 ? C.plaster : C.soot, Math.abs(k)), p, w * .85)) : col(p, 1); }
  return { pale: pale, rail: c(C.ochre, .06), bgA: c(C.turquoise, -.25), bgB: c(C.lapis, .07), mA: c(C.ochre, .12), mB: c(C.plaster, -.5), post: c(C.walnut, .2), prow: c(C.ochre, .04), prowIn: c(C.lapis, .09) };
}
function cabNose(x0, V, o) {
  var s = P('M' + x0 + ' -58V-162Q' + x0 + ' -168 ' + (x0 + 6) + ' -168H' + (x0 + 86) + 'Q' + (x0 + 94) + ' -168 ' + (x0 + 97) + ' -160L' + (x0 + 110) + ' -120L' + (x0 + 172) + ' -114Q' + (x0 + 186) + ' -112 ' + (x0 + 188) + ' -98V-58Z', V.body, 2);
  s += P('M' + x0 + ' -80H' + (x0 + 188) + 'V-58H' + x0 + 'Z', V.dk);
  s += P('M' + (x0 + 16) + ' -122V-154H' + (x0 + 82) + 'L' + (x0 + 96) + ' -122Z', V.glass);
  s += K('M' + (x0 + 5) + ' -167H' + (x0 + 86) + 'M' + (x0 + 113) + ' -119L' + (x0 + 172) + ' -113', V.lt, 3);
  s += K('M' + (x0 + 10) + ' -116V-66H' + (x0 + 102) + 'V-116', V.line, 1.8) + K('M' + (x0 + 187) + ' -106V-74', V.line, 2.4);
  if (o.driver) s += bust(x0 + 58, -128, V.inside);
  s += Rc(x0 + 178, -68, 20, 13, V.metal, 3) + El(x0 + 181, -92, 6, 8.5, V.head);
  return s;
}
function truckSide(o, V, r) {
  var T = truckPaint(o, V), s = '', bx0 = -258, bx1 = 66, by = -62, bt = -218, i, x;
  s += Rc(-254, -60, 508, 14, V.tyre, 3) + arch(205, 36, -58, V);
  s += P(poly([[bx0, by], [bx0 - 5, bt], [bx1 + 5, bt], [bx1, by]]), T.post);
  var pw = (bx1 - bx0 - 10) / 5, cy = (bt + 24 + by - 16) / 2;
  for (i = 0; i < 5; i++) {
    x = bx0 + 5 + i * pw; var cx = x + pw / 2;
    s += Rc(x + 2, bt + 24, pw - 4, by - 16 - bt - 24, i % 2 ? T.bgB : T.bgA);
    if (o.windows && i > 0 && i < 4) {
      s += Rc(x + 7, cy - 38, pw - 14, 58, o.lit || S.T.lamp ? lit(mix(C.flame, C.ochre, .4)) : V.inside, 3) + bust(cx - 9, cy + 10, col(mix(C.walnut, C.soot, .3))) + (i !== 2 ? bust(cx + 12, cy + 12, col(mix(C.walnut, C.rock, .3))) : '');
      s += Rc(x + 7, cy + 14, pw - 14, 6, T.post);
    } else {
      s += P(poly([[cx, cy - 44], [cx + 21, cy], [cx, cy + 44], [cx - 21, cy]]), i % 2 ? T.mA : T.mB) + P(poly([[cx, cy - 20], [cx + 9.5, cy], [cx, cy + 20], [cx - 9.5, cy]]), i % 2 ? T.bgB : T.bgA);
    }
  }
  s += Rc(bx0 - 5, bt, bx1 - bx0 + 10, 22, T.rail);
  for (x = bx0; x < bx1 - 6; x += 18) s += P(poly([[x, bt + 22], [x + 9, bt + 8], [x + 18, bt + 22]]), T.bgB);
  s += Rc(bx0, by - 16, bx1 - bx0, 16, T.post);
  s += P('M56 -166L48 -270Q118 -286 174 -262L206 -226L190 -166Z', T.prow, 2) + P('M66 -176L60 -258Q118 -272 168 -252L192 -224L180 -176Z', T.prowIn);
  [[92, -217], [126, -220], [160, -214]].forEach(function (p, j) { s += P(poly([[p[0], p[1] - 26], [p[0] + 13, p[1]], [p[0], p[1] + 26], [p[0] - 13, p[1]]]), j % 2 ? T.mB : T.mA); });
  [[66, -271], [118, -281], [168, -264]].forEach(function (p) { s += P(poly([[p[0] - 5, p[1]], [p[0], p[1] - 19], [p[0] + 5, p[1]]]), T.bgA); });
  s += cabNose(70, V, o);
  s += K('M' + (bx0 - 4) + ' ' + (bt + 1.5) + 'H' + (bx1 + 4), T.pale ? col(lite(C.clay, .6)) : col(lite(C.ochre, .5), 1), 3);
  if (T.pale) {
    for (i = 0; i < 10; i++) { x = bx0 + 12 + r() * (bx1 - bx0 - 24); s += K('M' + n(x) + ' ' + n(bt + 30 + r() * 30) + 'l' + n((r() - .5) * 26) + ' ' + n(50 + r() * 50), col(r() < .5 ? mix(C.clay, C.soot, .1) : lite(C.clay, .5)), 5 + r() * 7); }
    if (V.tone === 'enemy') s += Rc(bx0 - 3, bt + 30, bx1 - bx0 + 6, 15, col(C.enemy, 1)) + K('M120 -280V-316', V.tyre, 2.6) + P(poly([[121, -316], [150, -306], [121, -296]]), col(C.enemy, 1));
  }
  s += wheel(-140, 36, V) + wheel(205, 36, V);
  if (o.chains !== false) s += chains(bx0 + 8, bx1 - 8, by, V) + chains(250, 264, -56, V);
  return s + leanOut(o, 146, -124);
}
function truckFront(o, V, r, back) {
  var T = truckPaint(o, V), s = '', i;
  s += Rc(-86, -64, 32, 64, V.tyre, 7) + Rc(54, -64, 32, 64, V.tyre, 7) + Rc(-60, -56, 120, 30, V.tyre);
  if (back) {
    s += Rc(-94, -224, 188, 166, T.post, 3) + Rc(-86, -200, 172, 132, T.bgA);
    s += P(poly([[0, -190], [52, -134], [0, -78], [-52, -134]]), T.mA) + P(poly([[0, -160], [24, -134], [0, -108], [-24, -134]]), T.bgB) + Rc(-94, -224, 188, 22, T.rail);
    s += Rc(-88, -74, 12, 12, V.tail, 2) + Rc(76, -74, 12, 12, V.tail, 2) + chains(-84, 84, -58, V);
    return s;
  }
  s += Rc(-94, -216, 188, 60, T.post, 3);
  s += P('M-78 -120L-72 -170H72L78 -120Z', V.body, 3) + P('M-66 -124L-61 -162H61L66 -124Z', V.glass) + K('M0 -162V-124', V.body, 4);
  if (o.driver) s += bust(-30, -132, V.inside);
  s += Rc(-66, -124, 132, 58, V.body, 8) + Rc(-66, -84, 132, 18, V.dk, 5) + Rc(-32, -118, 64, 42, V.tyre, 4);
  for (i = 0; i < 5; i++) s += Rc(-26 + i * 12, -114, 4, 34, V.metal, 1);
  s += El(-50, -98, 10, 10, V.head) + El(50, -98, 10, 10, V.head);
  s += P('M-94 -166L-104 -268Q0 -292 104 -268L94 -166Z', T.prow, 3) + P('M-84 -176L-92 -258Q0 -278 92 -258L84 -176Z', T.prowIn);
  for (i = -2; i <= 2; i++) s += P(poly([[i * 34, -246 + Math.abs(i) * 3], [i * 34 + 14, -218], [i * 34, -190], [i * 34 - 14, -218]]), i % 2 ? T.mB : T.mA);
  for (i = -2; i <= 2; i++) s += P(poly([[i * 44 - 5, -272 + Math.abs(i) * 4], [i * 44, -292 + Math.abs(i) * 4], [i * 44 + 5, -272 + Math.abs(i) * 4]]), T.bgA);
  if (T.pale && V.tone === 'enemy') s += Rc(-90, -190, 180, 13, col(C.enemy, 1));
  s += Rc(-96, -72, 192, 15, V.metal, 3) + Rc(-98, -152, 8, 16, V.tyre, 2) + Rc(90, -152, 8, 16, V.tyre, 2);
  if (o.chains !== false) s += chains(-88, 88, -58, V);
  return s;
}

function tankerSide(o, V, r) {
  var tk = o.tankCol || mix(C.tin, C.plaster, .45), s = Rc(-270, -60, 546, 14, V.tyre, 3) + arch(225, 36, -58, V);
  s += Rc(-274, -198, 356, 136, col(tk), 62) + Rc(-250, -112, 308, 40, col(dark(tk, .16)), 20) + K('M-230 -194H40', col(lite(tk, .6)), 3);
  [-196, -104, -12].forEach(function (x) { s += Rc(x, -198, 10, 136, V.body); });
  s += Rc(-150, -208, 42, 12, V.metal, 4) + Rc(-56, -208, 42, 12, V.metal, 4) + K('M-262 -80V-190M-248 -80V-196M-262 -110h14M-262 -140h14M-262 -170h14', V.metal, 2.4);
  s += cabNose(90, V, o) + wheel(-214, 36, V) + wheel(-138, 36, V) + wheel(225, 36, V);
  return s + leanOut(o, 166, -124);
}

function hornPair(px, py, aim, V, single) {
  var c = Math.cos(aim * D2R), sn = Math.abs(Math.sin(aim * D2R)), tinC = col(C.tin, 1), tinD = col(dark(C.tin, .28), 1), s = '';
  s += Rc(px - 28, py - 10, 56, 10, V.dk, 3) + K('M' + px + ' ' + (py - 8) + 'V' + (py - (single ? 110 : 200)), V.metal, 7);
  (single ? [[-104, 46]] : [[-152, 52], [-64, 38]]).forEach(function (hh) {
    var cy = py + hh[0], ry = hh[1], mx = px + 122 * c, rx = 9 + sn * ry * .9;
    s += P(poly([[px, cy - 7], [mx, cy - ry], [mx, cy + ry], [px, cy + 7]]), tinC, 2) + P(poly([[px, cy + 1], [mx, cy + ry * .2], [mx, cy + ry], [px, cy + 7]]), tinD);
    s += El(mx, cy, rx, ry, tinC) + El(mx, cy, rx * .74, ry * .86, col(mix(C.tin, C.soot, .66), 1));
    if (sn > .5) s += El(mx, cy, rx * .2, ry * .2, col(C.soot));
  });
  return s;
}
function horntruckSide(o, V, r) {
  var s = Rc(-232, -60, 432, 14, V.tyre, 3) + arch(165, 34, -58, V);
  if (o.crew !== false) s += Gr(ITEM.person({ pose: 'sit', tone: 'enemy', look: 'earcups', seed: 'crew' }), 'translate(-24 -84)');
  s += Rc(-238, -86, 270, 28, V.body, 3) + Rc(-238, -68, 270, 10, V.dk) + K('M-236 -85H30', V.lt, 3);
  s += cabNose(30, V, o) + wheel(-164, 34, V) + wheel(-90, 34, V) + wheel(165, 34, V);
  s += hornPair(-126, -86, def(o.aim, 180), V);
  return s;
}

function motorbikeSide(o, V, r) {
  var s = '';
  s += wheel(-50, 23, V) + wheel(52, 23, V);
  s += K('M-50 -23L-14 -52H24L52 -23M24 -52L34 -80M-14 -52L-6 -28L20 -30', V.metal, 5) + K('M-50 -23L-22 -30', V.metal, 4);
  s += P('M-12 -66Q8 -76 28 -62L22 -52H-10Z', V.body, 2) + Rc(-46, -62, 38, 8, V.tyre, 4) + K('M26 -84L40 -80', V.tyre, 4) + El(41, -70, 5, 6, V.head);
  s += K('M-10 -30H-56', V.metal, 4.6);
  if (o.rider !== false) s += Gr(ITEM.person({ pose: 'ride', tone: o.riderTone || o.tone || 'town', anchor: 'hip', seed: o.seed || 'rider', look: o.look, woman: o.woman }), 'translate(-22 -70)');
  if (o.load === 'sacks') s += El(-48, -72, 16, 10, col(C.dust));
  return s;
}
function tractorSide(o, V, r) {
  var s = '';
  if (o.rider !== false) s += Gr(ITEM.person({ pose: 'ride', tone: o.riderTone || 'town', anchor: 'hip', seed: o.seed || 'tractor' }), 'translate(-54 -112)');
  s += Rc(-30, -112, 138, 40, V.body, 6) + Rc(-30, -84, 138, 12, V.dk, 4) + Rc(-20, -74, 96, 34, V.tyre, 4) + K('M74 -112V-156', V.tyre, 5) + K('M-26 -111H104', V.lt, 3);
  s += P('M-100 -100Q-58 -128 -12 -100L-16 -86H-96Z', V.body, 2) + K('M-18 -112L-2 -136', V.tyre, 3) + El(0, -138, 9, 4, V.tyre) + El(106, -96, 4.6, 7, V.head);
  s += wheel(-56, 50, V) + wheel(86, 27, V);
  return s;
}
function trainSide(o, V, r) {
  var nn = def(o.n, 3), L = 420, gap = 18, total = nn * (L + gap) + (o.loco ? 380 + gap : 0), x0 = -total / 2, s = '', i, x, steel = col(mix(C.soot, C.tin, .25));
  var cols = [mix(C.walnut, C.rock, .3), mix(C.lapis, C.tin, .55), C.earth, mix(C.field, C.soot, .35)];
  s += Rc(x0 - 60, -3, total + 120, 5, steel);
  for (x = x0 - 50; x < x0 + total + 60; x += 34) s += Rc(x, 1, 16, 5, col(mix(C.walnut, C.soot, .3)));
  function bogies(cx, hw) { return [-hw + 40, -hw + 84, hw - 84, hw - 40].map(function (d) { return El(cx + d, -17, 17, 17, V.tyre) + El(cx + d, -17, 7, 7, V.hub); }).join('') + Rc(cx - hw, -48, hw * 2, 14, V.tyre, 2) + Rc(cx + hw, -44, gap, 6, V.tyre); }
  for (i = 0; i < nn; i++) {
    var cx = x0 + L / 2 + i * (L + gap), c = cols[(i + Math.floor(r() * 4)) % 4], type = o.types ? o.types[i % o.types.length] : (i % 3 === 1 ? 'open' : 'box');
    s += bogies(cx, L / 2);
    if (type === 'open') { s += P(poly([[cx - 190, -120], [cx - 120, -150], [cx - 20, -138], [cx + 80, -156], [cx + 190, -120]]), col(mix(C.soot, C.asphalt, .3))) + Rc(cx - 204, -126, 408, 80, col(c), 2) + Rc(cx - 204, -66, 408, 20, col(dark(c, .22))); for (x = -160; x < 200; x += 60) s += Rc(cx + x, -124, 6, 76, col(dark(c, .2))); }
    else if (type === 'tank') { s += Rc(cx - 196, -176, 392, 126, col(c), 62) + Rc(cx - 170, -96, 340, 34, col(dark(c, .18)), 17) + Rc(cx - 20, -188, 40, 14, V.metal, 4); }
    else { s += Rc(cx - 204, -198, 408, 152, col(c), 2) + Rc(cx - 208, -206, 416, 12, col(dark(c, .3)), 4) + Rc(cx - 204, -74, 408, 28, col(dark(c, .2))) + Rc(cx - 46, -188, 92, 136, col(dark(c, .12))) + K('M' + n(cx - 204) + ' -197H' + n(cx + 204), col(lite(c, .4)), 3); for (x = -160; x < 200; x += 80) if (Math.abs(x) > 50) s += Rc(cx + x, -196, 5, 150, col(dark(c, .16))); }
  }
  if (o.loco) {
    var lx = x0 + nn * (L + gap) + 190;
    s += bogies(lx, 190) + P('M' + n(lx - 190) + ' -48V-170H' + n(lx + 60) + 'V-206H' + n(lx + 150) + 'L' + n(lx + 190) + ' -150V-48Z', V.body, 3) + Rc(lx - 190, -84, 380, 16, col(C.plaster, 1)) + Rc(lx + 74, -196, 62, 40, V.glass, 3) + El(lx + 186, -120, 5, 8, V.head);
  }
  return s;
}
function busSide(o, V, r) {
  var s = arch(-200, 31, -36, V) + arch(214, 31, -36, V), acc = col(o.stripe || C.lapis, 1), i;
  if (o.rack !== false) s += sackLoad(-260, 160, -214, r) + K('M-270 -218H170', V.metal, 2.6);
  s += P('M-322 -36V-196Q-322 -214 -302 -214H288Q310 -214 316 -194L324 -60V-36Z', V.body, 3) + P('M-322 -58H324V-36H-322Z', V.dk);
  s += Rc(-322, -118, 644, 14, acc) + K('M-300 -213H288', V.lt, 3);
  for (i = 0; i < 8; i++) s += Rc(-306 + i * 66, -196, 58, 60, V.glass, 5);
  s += Rc(226, -196, 50, 150, V.glass, 5) + P('M286 -196H300L312 -130H286Z', V.glass);
  if (o.load === 'people') for (i = 0; i < 8; i++) if (i % 3 !== 1) s += bust(-280 + i * 66, -146, V.inside);
  if (o.bars) for (i = -300; i < 220; i += 11) s += Rc(i, -196, 2.4, 60, V.tyre);
  s += Rc(312, -52, 16, 10, V.metal, 3) + El(319, -76, 5, 8, V.head) + wheel(-200, 31, V) + wheel(214, 31, V);
  return s;
}

function quarterSide(name, o, V, r, v) {      // the side of a vehicle that comes towards us, as a slab that runs back to the left
  var fw = v[4], len = v[2], x0 = -fw / 2 + 4, x1 = x0 - len * .4, eye = -104, kf = .6, s = '', i;
  function q(t, z) { return [lerp(x0, x1, t), eye + (z - eye) * lerp(1, kf, t)]; }
  function band(t0, t1, z0, z1, c) { return P(poly([q(t0, z0), q(t1, z0), q(t1, z1), q(t0, z1)]), c); }
  function wh(t, rr) { var c = q(t, -rr), k = lerp(1, kf, t); return El(c[0], c[1], rr * .46 * k, rr * k, V.tyre) + El(c[0] + 1, c[1], rr * .24 * k, rr * .54 * k, V.hub); }
  if (name === 'truck' || name === 'paletruck') {
    var T = truckPaint(o, V);
    s += band(0, 1, -62, -44, V.tyre) + band(.16, 1, -218, -62, T.post);
    for (i = 0; i < 5; i++) s += band(.18 + i * .164, .18 + i * .164 + .145, -194, -80, i % 2 ? T.bgB : T.bgA);
    s += band(.16, 1, -218, -196, T.rail) + band(0, .16, -166, -62, V.dk);
    if (T.pale && V.tone === 'enemy') s += band(.16, 1, -190, -176, col(C.enemy, 1));
    s += wh(.8, 36);
  } else if (name === 'minibus') {
    s += band(0, 1, -142, -34, V.dk) + band(.05, .95, -130, -94, V.glass) + band(0, 1, -84, -73, col(o.stripe || (V.tone === 'town' ? C.lapis : C.plaster), 1)) + wh(.78, 25);
  } else {
    s += band(0, .36, -122, -36, V.dk) + band(.05, .32, -116, -88, V.glass) + band(.36, 1, -80, -36, V.dk) + band(.36, 1, -84, -78, V.lt) + wh(.8, 27);
  }
  return s;
}

/* name: [side, front, length, height, front width, lamp y, defaults] */
var VEH = {
  pickup: [pickupSide, pickupFront, 350, 124, 130, -66],
  gunpickup: [pickupSide, pickupFront, 350, 150, 130, -66, { gun: true, tone: 'enemy' }],
  minibus: [minibusSide, minibusFront, 340, 142, 132, -70],
  truck: [truckSide, truckFront, 530, 272, 190, -92],
  paletruck: [truckSide, truckFront, 530, 272, 190, -92, { pale: true }],
  horntruck: [horntruckSide, null, 470, 290, 0, -92, { tone: 'enemy' }],
  motorbike: [motorbikeSide, null, 150, 110, 0, -70],
  tractor: [tractorSide, null, 240, 156, 0, -96],
  tanker: [tankerSide, null, 560, 200, 0, -92],
  train: [trainSide, null, 1300, 206, 0, -120],
  bus: [busSide, null, 648, 214, 0, -76]
};
Object.keys(VEH).forEach(function (name) {
  var v = VEH[name];
  ITEM[name] = function (o0) {
    var o = {}, k, seed = 'v' + (o0.seed != null ? o0.seed : S.seed + ':' + S.idx + ':' + (S.sub || 0));
    for (k in v[6] || {}) o[k] = v[6][k];
    for (k in o0) o[k] = o0[k];
    var view = o.view || 'side', half = v[2] / 2, fw = v[4];
    if (view !== 'side' && !v[1]) { warn(name + ': only the side view is drawn'); view = 'side'; }
    function draw() {
      var r = rng(seed), V = paint(o, r);
      if (view === 'front' || view === 'back') return v[1](o, V, r, view === 'back');
      if (view === 'q') return quarterSide(name, o, V, r, v) + v[1](o, V, r, false);
      return v[0](o, V, r);
    }
    var s = '';
    if (!S.mono && o.tone === 'enemy') { S.mono = C.plaster; S.grow = 1.8 / (S.cur ? S.cur.s : 1); s += Op(.8, draw()); S.mono = null; S.grow = 0; }
    s += draw();
    if (o.lights && S.pass === 'draw' && S.cur && !S.mono) {
      if (view === 'side') { var w = world(half - 4, v[5]); S.auto.push({ kind: 'headlights', x: w[0], y: w[1], dir: S.cur.sx < 0 ? 'left' : 'right', len: 330 * S.cur.s, drop: -v[5] * S.cur.s }); }
      else if (view === 'front' || view === 'q') { autoGlow(-fw * .36, v[5] - 6, 44); autoGlow(fw * .36, v[5] - 6, 44); }
    }
    return s;
  };
});

/* ======================================================================
   THINGS
   ====================================================================== */
function sackShape(leak) {
  var c = C.dust, s = P('M-16 0Q-21 -14 -15 -30Q-12 -40 -6 -42L-9 -51L9 -51L6 -42Q13 -40 16 -30Q21 -14 16 0Z', col(c), 2);
  s += P('M3 -42Q13 -40 16 -30Q21 -14 16 0H5Q10 -20 3 -42Z', col(dark(c, .16))) + K('M-6.5 -42H6.5', col(C.walnut), 2.6);
  if (leak) s += P(poly([[-17, 0], [-9, -9], [-3, 0]]), col(mix(C.walnut, C.earth, .4))) + K('M-11 -22V-8', col(mix(C.walnut, C.earth, .4)), 2);
  return s;
}
function coatpoleShape(o, r) {
  var tone = o.tone || 'town', coat = o.coatCol || (tone === 'enemy' ? C.enemy : pick(r, [C.walnut, mix(C.rock, C.walnut, .55), mix(C.lapis, C.soot, .5), mix(C.field, C.soot, .45), mix(C.wool, C.rock, .75)]));
  var keep = tone === 'enemy', wood = col(mix(C.walnut, C.rock, .35)), s = '', cc = col(coat, keep), cd = col(dark(coat, .22), keep);
  s += K('M0 0V-104', wood, 4.4) + K('M-25 -100H25', wood, 4);
  if (o.sack || o.pulled) s += Gr(sackShape(), 'translate(0 -52) scale(.95)') + El(0, -113, 9.5, 11, col(C.dust));
  if (o.pulled) {
    var g = P('M-22 -104Q0 -110 22 -104L19 -40Q0 -34 -19 -40Z', cc, 2) + K('M-23 -101L-33 -64', cc, 10) + K('M23 -101L33 -64', cd, 10);
    s += Gr(g, 'translate(30 6) rotate(26 0 -104)');
    s += El(-22, -2, 4, 3, col(C.dust)) + El(14, -1, 4.4, 3, col(dark(C.dust, .12))) + El(-8, -1.5, 3.6, 2.8, col(C.dust));
    if (o.lamp) { s += K('M-24 -100V-84', wood, 1.8) + lampShape(-24, -52, .62, o.lit); if (o.lit !== false) autoGlow(-24, -66, o.glow || 54); }
    return s;
  }
  if (!o.sack) {
    s += K('M-23 -101L-32 -64', cd, 10) + K('M23 -101L32 -64', cc, 10);
    s += P('M-22 -104Q0 -110 22 -104L19 -40Q0 -34 -19 -40Z', cc, 2) + P('M5 -107Q14 -106 22 -104L19 -40Q12 -37 6 -36Z', cd) + K('M0 -104V-38', col(dark(coat, .4), keep), 1.6);
    s += El(0, -115, 9, 10.5, col(C.dust)) + Rc(-9, -121, 18, 5, col(dark(coat, .35), keep), 2);
    if (tone === 'friend') s += K('M-10 -105Q0 -100 10 -105', col(C.ochre, 1), 4.4);
  }
  if (o.lamp) { s += K('M24 -100V-84', wood, 1.8) + lampShape(24, -52, .62, o.lit, o.lampCol); if (o.lit !== false) autoGlow(24, -66, o.glow || 54, o.lampCol); }
  return s;
}
ITEM.coatpole = function (o) {
  var r = rng('cp' + (o.seed != null ? o.seed : S.seed + ':' + S.idx + ':' + (S.sub || 0))), lx = S.cur ? S.light * (S.cur.sx < 0 ? -1 : 1) : -1, sc = S.cur ? S.cur.s : 1, s = '';
  function body() { return coatpoleShape(o, rng('cp' + (o.seed != null ? o.seed : S.seed + ':' + S.idx + ':' + (S.sub || 0)))); }
  if (!S.mono) { if (o.tone === 'enemy') { S.mono = C.plaster; S.grow = 1.7 / sc; s += Op(.8, body()); S.mono = null; S.grow = 0; } else { S.rim = true; s += Gr(body(), 'translate(' + n(lx * 2 / sc) + ' ' + n(-.8 / sc) + ')'); S.rim = false; } }
  return s + body();
};
ITEM.lamp = function (o) { if (o.lit !== false && o.glow !== false) autoGlow(0, -17, o.glow === true || o.glow == null ? 70 : o.glow, o.lampCol); return lampShape(0, 0, 1, o.lit, o.lampCol); };
ITEM.sack = function (o) { return sackShape(o.leak); };
ITEM.sacks = function (o) {
  var nn = def(o.n, 6), s = '', i, c = C.dust, row = Math.ceil(nn * .6);
  for (i = 0; i < row; i++) s += lump((i - (row - 1) / 2) * 42, -12, 24, 12, c);
  for (i = 0; i < nn - row; i++) s += lump((i - (nn - row - 1) / 2) * 42, -33, 23, 11.5, lite(c, .16));
  if (o.upright !== false) s += Gr(sackShape(o.leak), 'translate(' + n(row * 20 + 16) + ' 0)');
  return s;
};
ITEM.roadpole = function (o) { var s = roadpoleShape(0, 0, 1, o.tilt || 0); if (S.snowy && o.mound !== false) s += El(0, 0, 16, 5, col(C.snow)); return s; };
ITEM.wedge = function (o) { return P(poly([[-17, 0], [15, 0], [15, -15]]), col(mix(C.walnut, C.rock, .35)), 1.5) + K('M-15 -1L14 -14.4', col(lite(C.rock, .2)), 1.6); };
ITEM.horn = function (o) {
  var V = { dk: col(dark(C.tin, .4)), metal: col(mix(C.tin, C.soot, .4)) }, s = K('M0 -10L-22 0M0 -10L22 0M0 -10V0', V.metal, 4);
  function body() { return hornPair(0, 0, def(o.aim, 0), V, true); }
  if (!S.mono && o.tone === 'enemy') { S.mono = C.plaster; S.grow = 1.7 / (S.cur ? S.cur.s : 1); s = Op(.8, body()) + s; S.mono = null; S.grow = 0; }
  return s + body();
};
function tableShape(w, h) { var wd = col(mix(C.walnut, C.rock, .25)); return K('M' + n(-w / 2 + 6) + ' 0V' + (-h) + 'M' + n(w / 2 - 6) + ' 0V' + (-h), col(dark(C.walnut, .1)), 4.4) + Rc(-w / 2, -h - 5, w, 7, wd, 2) + Rc(-w / 2, -h - 5, w, 2.4, col(lite(C.rock, .2)), 1); }
ITEM.table = function (o) { return tableShape(o.w || 80, o.h || 52); };
ITEM.telephone = function (o) {
  var s = o.table === false ? '' : tableShape(70, 50), y = o.table === false ? 0 : -55, bk = col(C.soot);
  s += P('M-15 ' + y + 'L-11 ' + (y - 13) + 'H11L15 ' + y + 'Z', bk, 2) + El(0, y - 6, 4.6, 3.6, col(C.wool, 1));
  s += K('M-15 ' + (y - 18) + 'Q0 ' + (y - 25) + ' 15 ' + (y - 18), bk, 5.4) + El(-15, y - 17, 4.4, 4.4, bk) + El(15, y - 17, 4.4, 4.4, bk);
  s += K('M-14 ' + (y - 3) + 'q-12 6 -6 14t-4 14', bk, 1.6);
  if (o.ring && !S.mono) s += K('M-26 ' + (y - 22) + 'q-7 -8 0 -16M26 ' + (y - 22) + 'q7 -8 0 -16M-36 ' + (y - 18) + 'q-10 -12 0 -24M36 ' + (y - 18) + 'q10 -12 0 -24', lit(C.ochre), 2.6);
  return s;
};
ITEM.radio = function (o) {
  var s = o.table === false ? '' : tableShape(84, 50), y = o.table === false ? 0 : -55, c = mix(C.field, C.soot, .5);
  s += Rc(-24, y - 36, 48, 36, col(c), 3) + Rc(-24, y - 36, 48, 4, col(lite(c, .3)), 2) + El(-9, y - 18, 8, 8, col(C.soot)) + El(11, y - 24, 4, 4, lit(S.T.lamp ? C.flame : C.wool)) + Rc(5, y - 13, 13, 3, col(C.wool));
  s += K('M18 ' + (y - 36) + 'L28 ' + (y - 96), col(C.soot), 1.8) + K('M-22 ' + (y - 4) + 'q-14 4 -12 14', col(C.soot), 1.6) + Rc(-40, y + 8, 10, 6, col(C.soot), 2);
  return s;
};
ITEM.samovar = function (o) {
  var b = mix(C.ochre, C.walnut, .25), s = Rc(-11, -6, 22, 6, col(b), 2) + P('M-13 -6Q-18 -28 -10 -44H10Q18 -28 13 -6Z', col(b), 2) + P('M2 -44H10Q18 -28 13 -6H5Q10 -26 2 -44Z', col(dark(b, .22)));
  s += Rc(-12, -48, 24, 5, col(lite(b, .25)), 2) + Rc(-4.5, -64, 9, 16, col(dark(b, .1)), 2) + K('M-13 -18H-21v6', col(dark(b, .2)), 2.6) + K('M-14 -34q-7 2 -5 8M14 -34q7 2 5 8', col(dark(b, .2)), 2.2);
  if (o.steam !== false && S.pass === 'draw' && S.cur && !S.mono) { var w = world(0, -66); S.auto.push({ kind: 'steam', x: w[0], y: w[1], s: .5 * S.cur.s }); }
  return s;
};
ITEM.tent = function (o) {
  var c = mix(C.wool, C.tin, .35), on = o.lit, lf = (S.cur ? S.light * (S.cur.sx < 0 ? -1 : 1) : -1) < 0, s = '';
  var side = on ? lit(mix(C.ochre, C.flame, .45)) : col(lf ? dark(c, .14) : lite(c, .2)), gable = on ? lit(mix(C.ochre, C.flame, .2)) : col(lf ? lite(c, .25) : dark(c, .2));
  s += P(poly([[-95, -150], [95, -150], [150, 0], [-40, 0]]), side, 2) + P(poly([[-150, 0], [-95, -150], [-40, 0]]), gable, 2);
  s += P(poly([[-103, 0], [-95, -92], [-87, 0]]), on ? lit('#fff3cf') : col(mix(C.soot, C.walnut, .4))) + K('M-95 -150H95', on ? lit('#fff1c4') : col(lite(c, .5)), 3);
  s += K('M-150 0L-170 8M150 0L172 8M30 -75L38 0M-95 -150V-164', col(mix(C.walnut, C.soot, .2)), 2);
  if (on) autoGlow(10, -70, 150);
  return s;
};
ITEM.wall = function (o) {
  var w = o.w || 300, h = o.h || 150, c = o.color || mix(C.wool, C.rock, .5), r = rng('wall' + S.seed + S.idx), s = '', i;
  if (o.ruin) { var p = [[-w / 2, 0], [-w / 2, -h * .7]]; for (i = 1; i < 8; i++) p.push([-w / 2 + w * i / 8, -h * (.55 + r() * .45)]); p.push([w / 2, -h * .5], [w / 2, 0]); s += P(poly(p), col(c), 2); }
  else s += Rc(-w / 2, -h, w, h, col(c)) + Rc(-w / 2 - 3, -h - 5, w + 6, 9, col(lite(c, .35)), 3);
  s += Rc(-w / 2, -h * .22, w, h * .22, col(dark(c, .14)));
  for (i = 0; i < w / 60; i++) s += Rc(-w / 2 + 8 + r() * (w - 60), -h * (.3 + r() * .55), 22 + r() * 30, 2.4, col(dark(c, .18)), 1.2);
  if (o.door) s += Rc(-24, -h * .78, 48, h * .78, col(mix(C.turquoise, C.walnut, .45))) + K('M0 ' + n(-h * .78) + 'V0', col(C.soot), 1.6);
  return s;
};
ITEM.door = function (o) {
  var c = o.color || mix(C.turquoise, C.wool, .25), op = o.open || 0, s = Rc(-42, -140, 84, 140, col(C.walnut), 2) + Rc(-35, -133, 70, 133, col(mix(C.soot, C.walnut, .35)));
  if (op < 1) s += Rc(-35, -133, 35 * (1 - op), 133, col(c)) + Rc(35 * op, -133, 35 * (1 - op), 133, col(dark(c, .14))) + (op === 0 ? El(-6, -66, 2.6, 2.6, col(C.soot)) + El(6, -66, 2.6, 2.6, col(C.soot)) : '');
  if (o.lit && op > 0) { s += Rc(-35 + 35 * (1 - op), -133, 70 * op, 133, lit(mix(C.ochre, C.flame, .4))); autoGlow(0, -60, 90); }
  return s;
};
ITEM.shutter = function (o) {
  var w = o.w || 120, h = o.h || 130, op = o.open || 0, c = o.color || mix(C.tin, C.turquoise, .35), s = Rc(-w / 2 - 5, -h - 5, w + 10, h + 5, col(mix(C.wool, C.rock, .5)), 2);
  s += Rc(-w / 2, -h, w, h, o.lit ? lit(mix(C.ochre, C.flame, .4)) : col(mix(C.soot, C.walnut, .35)));
  var sh = h * (1 - op);
  s += Rc(-w / 2, -h, w, sh, col(c));
  for (var y = -h + 8; y < -h + sh - 2; y += 10) s += Rc(-w / 2, y, w, 2.4, col(dark(c, .3)));
  if (o.lit && op > 0) autoGlow(0, -h * op / 2, 80);
  return s;
};
ITEM.stall = function (o) {
  var tone = o.tone || 'town', a = o.color || (tone === 'player' ? C.turquoise : tone === 'friend' ? C.ochre : pick(rng('st' + S.seed + S.idx), [C.turquoise, C.ochre, C.lapis, C.field])), wood = col(mix(C.walnut, C.rock, .25)), s = '', i;
  s += K('M-92 0V-150M92 0V-150', wood, 5) + Rc(-86, -128, 172, 76, o.lit ? lit(mix(C.ochre, C.flame, .3)) : col(mix(C.soot, C.walnut, .45)));
  s += Rc(-98, -56, 196, 56, wood, 2) + Rc(-98, -58, 196, 8, col(lite(C.rock, .15)), 2) + Rc(-98, -20, 196, 20, col(dark(C.walnut, .1)));
  [[-64, C.ochre], [-22, C.poplar], [22, mix(C.madder, C.ochre, .55)], [64, C.plaster]].forEach(function (g) { s += P('M' + (g[0] - 19) + ' -58Q' + g[0] + ' -86 ' + (g[0] + 19) + ' -58Z', col(g[1], 1)); });
  s += P(poly([[-106, -168], [106, -168], [120, -122], [-120, -122]]), col(a, 1), 2);
  for (i = 0; i < 4; i++) s += P(poly([[-80 + i * 56, -168], [-52 + i * 56, -168], [-50 + i * 60, -122], [-82 + i * 60, -122]]), col(C.plaster, 1));
  s += P(poly([[-120, -122], [120, -122], [120, -112], [-120, -112]]), col(dark(a, .25), 1));
  if (o.lit) autoGlow(0, -90, 110);
  return s;
};
ITEM.house = function (o) {
  var w = o.w || 300, st = o.storeys || 1, h = o.h || (st > 1 ? 330 : 190), c = o.color || pick(rng('h' + (o.seed || S.seed + ':' + S.idx + ':' + (S.sub || 0))), [mix(C.wool, C.rock, .5), mix(C.wool, C.rock, .3), mix(C.plaster, C.rock, .4)]);
  var lx = S.cur ? S.light * (S.cur.sx < 0 ? -1 : 1) : -1, sd = -lx, s = '', i, on = o.lit, hole = col(mix(C.soot, C.walnut, .35)), win = on ? lit(mix(C.flame, C.ochre, .3)) : hole;
  s += P(poly([[sd * w / 2, 0], [sd * w / 2, -h], [sd * (w / 2 + 46), -h - 22], [sd * (w / 2 + 46), -16]]), col(dark(c, .26)));
  s += P(poly([[-w / 2, -h], [w / 2, -h], [w / 2 + sd * 46 + (sd > 0 ? 0 : 46), -h - 22], [-w / 2 + sd * 46 + (sd > 0 ? -46 : 0), -h - 22]].map(function (p) { return p; })), col(lite(c, .3)));
  s += Rc(-w / 2, -h, w, h, col(c)) + Rc(-w / 2 - 5, -h - 4, w + 10, 10, col(lite(c, .42)), 3) + Rc(-w / 2, -h * .16, w, h * .16, col(dark(c, .12)));
  for (i = -w / 2 + 16; i < w / 2 - 8; i += 24) s += El(i, -h + 16, 3.6, 3.6, col(dark(C.walnut, .1)));
  for (var f = 0; f < st; f++) {
    var fy = -f * (h / st);
    if (f === 0 && o.door !== false) s += Rc(-w * .32 - 24, -134, 48, 134, col(o.doorCol || mix(C.turquoise, C.walnut, .4))) + Rc(-w * .32 - 28, -138, 56, 5, col(C.walnut), 2);
    s += Rc(w * .08, fy - 136, 44, 56, win, 2) + K('M' + n(w * .08 + 22) + ' ' + n(fy - 136) + 'v56', col(C.walnut), 2.4) + Rc(w * .08 - 4, fy - 80, 52, 5, col(lite(c, .3)), 2);
    if (w > 240) s += Rc(w * .3, fy - 136, 34, 56, win, 2) + Rc(w * .3 - 4, fy - 80, 42, 5, col(lite(c, .3)), 2);
    if (f > 0) s += Rc(-w * .36, fy - 136, 40, 56, win, 2);
  }
  if (on) autoGlow(w * .16, -108, 90);
  return s;
};
ITEM.poplar = function (o) {
  var h = o.h || 620, lx = S.cur ? S.light * (S.cur.sx < 0 ? -1 : 1) : -1, bare = o.bare != null ? o.bare : S.snowy, s = '', r = rng('pl' + S.seed + S.idx + (S.sub || 0)), i;
  var tr = col(mix(C.wool, C.tin, .5)), c1 = col(mix(C.poplar, C.field, .5)), c2 = col(mix(C.field, C.wool, .34)), w = h * .05 * (.9 + r() * .3);
  s += Rc(-4, -h * .26, 8, h * .26, tr, 3);
  if (bare) { s += K('M0 ' + n(-h * .18) + 'V' + n(-h), tr, 5); for (i = 0; i < 16; i++) { var y = -h * (.2 + i * .048), sg = i % 2 ? 1 : -1, l = h * (.16 - i * .006); s += K('M0 ' + n(y) + 'l' + n(sg * l * .32) + ' ' + n(-l), tr, 2.6); } return s; }
  function crown(k) { return 'M0 ' + n(-h) + 'C' + n(w * .7 * k) + ' ' + n(-h * .97) + ' ' + n(w * 1.05 * k) + ' ' + n(-h * .86) + ' ' + n(w * .8 * k) + ' ' + n(-h * .78) + 'C' + n(w * 1.5 * k) + ' ' + n(-h * .7) + ' ' + n(w * 1.3 * k) + ' ' + n(-h * .57) + ' ' + n(w * 1.02 * k) + ' ' + n(-h * .51) + 'C' + n(w * 1.6 * k) + ' ' + n(-h * .43) + ' ' + n(w * 1.4 * k) + ' ' + n(-h * .31) + ' ' + n(w * .7 * k) + ' ' + n(-h * .26) + 'L0 ' + n(-h * .24) + 'Z'; }
  s += P(crown(lx < 0 ? -1 : 1), c2, 2) + P(crown(lx < 0 ? 1 : -1), c1, 2);
  return s;
};
ITEM.runwaylight = function (o) {
  var c = o.color || C.flame; if (o.lit !== false) autoGlow(0, -26, 30, o.color);
  return K('M0 0V-22', col(mix(C.tin, C.soot, .4)), 3.4) + Rc(-6, -3, 12, 4, col(mix(C.tin, C.soot, .5)), 1.5) + El(0, -26, 6.5, 5.5, o.lit === false ? col(C.tin) : lit(c));
};
ITEM.mast = function (o) {
  var h = o.h || 620, s = '', c = col(mix(C.soot, C.tin, .3)), i, seg = 12;
  s += K('M-34 0L0 ' + (-h) + 'L34 0', c, 4);
  for (i = 0; i < seg; i++) { var a = i / seg, b = (i + 1) / seg, wa = 34 * (1 - a), wb = 34 * (1 - b); s += K('M' + n(-wa) + ' ' + n(-h * a) + 'L' + n(wb) + ' ' + n(-h * b) + 'M' + n(wa) + ' ' + n(-h * a) + 'L' + n(-wb) + ' ' + n(-h * b), c, 2.2); }
  if (o.wires !== false) s += K('M0 ' + n(-h * .7) + 'L-150 0M0 ' + n(-h * .7) + 'L150 0', c, 1.4);
  s += K('M0 ' + (-h) + 'v-34', c, 3) + K('M-16 ' + n(-h * .86) + 'h32M-12 ' + n(-h * .93) + 'h24', c, 3) + El(0, -h - 38, 6, 6, lit(C.red));
  if (o.lit !== false && S.T.lamp) autoGlow(0, -h - 38, 34, C.red);
  return s;
};
ITEM.anvil = function (o) { return Rc(-13, -24, 26, 24, col(mix(C.walnut, C.rock, .25)), 2) + P('M-22 -37H18L27 -33H12Q9 -27 13 -24H-13Q-9 -27 -11 -33H-22Z', col(GUN), 1.5) + K('M-21 -36.4H17', col(C.tin), 1.6) + (o.work === false ? '' : Rc(-8, -41, 26, 4, col(C.tin), 1)); };
ITEM.crate = function (o) { var c = mix(C.walnut, C.rock, .45); return Rc(-24, -38, 48, 38, col(c), 2) + Rc(-24, -38, 48, 5, col(lite(c, .25)), 2) + K('M-24 -19H24M-8 -38V0M8 -38V0', col(dark(c, .3)), 1.8); };
ITEM.rock = function (o) { var c = S.snowy ? mix(C.rock, C.lapis, .25) : dark(C.rock, .14), s = P(poly([[-46, 0], [-36, -34], [-8, -52], [26, -44], [46, -16], [50, 0]]), col(c), 3) + P(poly([[-8, -52], [26, -44], [46, -16], [50, 0], [14, 0], [4, -26]]), col(dark(c, .22))); if (S.snowy) s += P(poly([[-38, -30], [-8, -52], [26, -44], [34, -34], [6, -40], [-14, -32]]), col(C.snow, 1), 2); return s; };
ITEM.pit = function (o) {
  var e = mix(C.earth, C.walnut, .3), s = El(0, -2, 62, 15, col(lite(e, .2))) + El(0, -3, 40, 9.5, col(C.soot));
  s += K('M-12 -4L-16 -46M12 -4L8 -46M-14 -22H10M-15 -36H9', col(mix(C.walnut, C.rock, .35)), 3.4);
  if (o.lid) s += P(poly([[30, -6], [84, -12], [88, -4], [34, 3]]), col(mix(C.walnut, C.rock, .3)), 2);
  if (o.lit) autoGlow(0, -6, 46);
  return s;
};
ITEM.ladder = function (o) { var h = o.h || 170, s = K('M-11 0V' + (-h) + 'M11 0V' + (-h), col(mix(C.walnut, C.rock, .35)), 3.8); for (var y = -14; y > -h + 6; y -= 22) s += K('M-11 ' + y + 'H11', col(mix(C.walnut, C.rock, .35)), 3.2); return Gr(s, 'rotate(' + def(o.tilt, 12) + ')'); };
ITEM.drift = function (o) { return P('M-150 0Q-70 -54 0 -46Q84 -38 156 0Z', col(C.snow), 2) + P('M-20 -45Q84 -38 156 0H40Q30 -30 -20 -45Z', col(mix(C.snow, C.lapis, .2))); };
ITEM.fire = function (o) { autoGlow(0, -16, 90); return K('M-16 -3L14 -9M-14 -9L16 -3', col(C.walnut), 5) + P('M-11 -6Q-15 -22 -3 -32Q-5 -22 3 -26Q1 -38 9 -44Q8 -30 13 -20Q15 -10 9 -6Z', lit(C.ochre)) + P('M-5 -6Q-7 -16 1 -22Q4 -14 6 -6Z', lit(C.flame)); };
ITEM.barrier = function (o) {
  var s = Rc(-8, -62, 16, 62, col(mix(C.tin, C.soot, .5)), 2), up = o.open ? -52 : 0, g = '';
  for (var i = 0; i < 6; i++) g += Rc(i * 44, -5, 44, 10, col(i % 2 ? C.plaster : C.madder, 1));
  g += Rc(-34, -9, 34, 18, col(mix(C.tin, C.soot, .6)), 3);
  return s + Gr(g, 'translate(0 -58) rotate(' + up + ')');
};
ITEM.sign = function (o) {
  var w = o.w || Math.max(70, String(o.text || '').length * 13 + 24), s = K('M0 0V-70', col(mix(C.walnut, C.rock, .3)), 5) + Rc(-w / 2, -112, w, 46, col(C.plaster), 3) + Rc(-w / 2, -112, w, 46, 'none', 3).replace('fill="none"', 'fill="none" stroke="' + col(C.walnut) + '" stroke-width="3"');
  if (o.text && !S.mono) s += '<text x="0" y="-80" text-anchor="middle" font-family="' + FONT_T + '" font-size="24" fill="' + col(C.soot) + '">' + esc(o.text) + '</text>';
  return s;
};
ITEM.grid = function (o) {
  var cols = o.cols || 26, rows = o.rows || 12, crossed = o.crossed || 0, c = 9, g = 3, w = cols * (c + g) + g + 12, h = rows * (c + g) + g + 12, s = Rc(-w / 2, -h - 30, w, h, col(C.plaster), 3), i = 0;
  for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++, i++) s += Rc(-w / 2 + 6 + g + x * (c + g), -h - 30 + 6 + g + y * (c + g), c, c, i < crossed ? col(mix(C.plaster, C.tin, .5)) : col(C.enemy, 1), 1);
  return s;
};
ITEM.shoulder = function (o) {
  var tone = o.tone || 'player', c = o.color || (tone === 'player' ? dark(C.turquoise, .45) : tone === 'enemy' ? dark(C.enemy, .35) : tone === 'friend' ? dark(C.ochre, .5) : '#2a211c');
  var s = P('M-170 0C-170 -92 -116 -150 -34 -166C-12 -171 -8 -190 -10 -214C-44 -232 -58 -272 -52 -312C-46 -366 0 -396 50 -396C106 -396 140 -356 140 -306C140 -272 128 -242 104 -224C104 -196 110 -173 132 -166C204 -150 256 -92 262 0Z', col(c, 1), 3);
  s += P('M-52 -312C-46 -366 0 -396 50 -396C106 -396 140 -356 140 -306C128 -334 96 -352 60 -350C20 -348 -14 -330 -30 -296C-36 -280 -34 -262 -30 -248C-48 -262 -55 -288 -52 -312Z', col(C.soot));
  return s;
};
ITEM.arm = function (o) {
  var tone = o.tone || 'player', c = o.color || (tone === 'player' ? C.turquoise : tone === 'enemy' ? C.enemy : tone === 'friend' ? C.ochre : C.walnut), hand = o.glove ? (o.glove === true ? C.soot : o.glove) : C.skin;
  function body() { return K('M-240 60L0 0', col(dark(c, .15), 1), 58) + K('M-10 2L44 -10', col(hand), 44) + K('M40 -30L74 -34M44 -14L82 -14M42 2L76 6', col(hand), 15) + K('M10 -30L34 -52', col(hand), 15) + K('M-20 -24L-12 30', col(dark(c, .4), 1), 8); }
  var s = '';
  if (!S.mono && tone === 'enemy') { S.mono = C.plaster; S.grow = 2 / (S.cur ? S.cur.s : 1); s += Op(.8, body()); S.mono = null; S.grow = 0; }
  return s + body();
};

/* ======================================================================
   FX: light, sound, weather, motion. Panel coordinates.
   ====================================================================== */
var FX = {};
function vec(d, fallback) { if (d === 'left') return [-1, 0]; if (d === 'right') return [1, 0]; if (d === 'up') return [0, -1]; if (d === 'down') return [0, 1]; if (typeof d === 'number') return [Math.cos(d * D2R), Math.sin(d * D2R)]; return fallback || [1, 0]; }
function glowGrad(color) {
  if (!S.grads[color]) { var id = S.id + 'g' + Object.keys(S.grads).length; S.grads[color] = id; S.defs.push('<radialGradient id="' + id + '"><stop offset="0" stop-color="' + color + '" stop-opacity=".9"/><stop offset=".3" stop-color="' + color + '" stop-opacity=".44"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient>'); }
  return S.grads[color];
}
function puff(x, y, rx, ry, c, op) { return '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(rx) + '" ry="' + n(ry) + '" fill="' + c + '" fill-opacity="' + n(op * 100) / 100 + '"/>'; }
function smokePuffs(x, y, k, dx, pale, seed) {
  var r = rng('smoke' + seed + S.seed), s = '', c = pale ? (S.time === 'night' ? '#aebcd6' : '#fffdf6') : mix(S.T.sky[1], C.soot, .5);
  for (var i = 0; i < 7; i++) { var t = i / 6; s += puff(x + dx * (t * t * 90 + (r() - .5) * 12) * k, y - t * 112 * k, (11 + t * 32) * k, (9 + t * 22) * k, c, (pale ? .62 : .8) * (1 - t * .6)); }
  return s;
}
FX.steam = function (o) { return smokePuffs(def(o.x, 480), def(o.y, 300), o.s || 1, vec(o.dir, [.35, 0])[0], true, o.x + ':' + o.y); };
FX.smoke = function (o) { return smokePuffs(def(o.x, 480), def(o.y, 300), o.s || 1, vec(o.dir, [.5, 0])[0], !!o.pale, o.x + ':' + o.y); };
FX.dust = function (o) {
  var x = def(o.x, 480), y = def(o.y, 420), k = o.s || 1, d = vec(o.dir, [-1, 0])[0] || -1, r = rng('dust' + x + y), s = '', c = col(mix(C.dust, C.plaster, .3), 1), c2 = col(lite(C.dust, .6), 1);
  for (var i = 0; i < 8; i++) { var t = i / 7, px = x + d * (i * 38 + r() * 14) * k, py = y - (10 + i * 9 + r() * 8) * k; s += puff(px, py, (26 + i * 15) * k, (15 + i * 9) * k, c, .7 - t * .5) + puff(px - S.light * -6 * k, py - 7 * k, (17 + i * 10) * k, (8 + i * 5) * k, c2, .5 - t * .38); }
  return s;
};
FX.glow = function (o) { var r = o.r || 90, c = o.color || C.ochre; return '<circle cx="' + n(def(o.x, 480)) + '" cy="' + n(def(o.y, 300)) + '" r="' + n(r) + '" fill="url(#' + glowGrad(c) + ')"/>'; };
FX.headlights = function (o) {
  var x = def(o.x, 300), y = def(o.y, 380), d = vec(o.dir, [1, 0]), len = o.len || 300, drop = def(o.drop, 60), id = S.id + 'h' + S.defs.length, c = o.color || C.flame;
  var nx = -d[1], ny = d[0], ex = x + d[0] * len, ey = y + d[1] * len + drop * .55;
  S.defs.push('<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + n(x) + '" y1="' + n(y) + '" x2="' + n(ex) + '" y2="' + n(ey) + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".62"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient>');
  var sp = len * (o.spread || .2);
  return '<path d="' + poly([[x, y - 3], [ex + nx * sp, ey + ny * sp - sp * .5], [ex - nx * sp, ey - ny * sp + sp * .4], [x, y + 3]]) + '" fill="url(#' + id + ')"/>' + puff(x + d[0] * len * .6, y + drop, len * .42, Math.max(6, len * .05), c, .16) + '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(Math.max(9, len * .06)) + '" fill="url(#' + glowGrad(c) + ')"/>';
};
FX.flash = function (o) { var p = [def(o.x, 480), def(o.y, 300)]; return '<circle cx="' + n(p[0]) + '" cy="' + n(p[1]) + '" r="' + n(40 * (o.s || 1)) + '" fill="url(#' + glowGrad(C.flame) + ')"/>' + flashShape(p, vec(o.dir, [1, 0]), 1.3 * (o.s || 1)); };
var TONE_C = { player: C.turquoise, friend: C.ochre, enemy: '#c4402f', covered: C.wool, town: C.wool, neutral: C.wool };
FX.ring = function (o) {
  var x = def(o.x, 480), y = def(o.y, 440), r = o.r || 90, nn = o.n || 3, tone = o.tone || 'player', c = TONE_C[tone] || C.turquoise, s = '', k = def(o.flat, .34);
  for (var i = 1; i <= nn; i++) {
    var rx = r * i / nn, a = 'cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(rx) + '" ry="' + n(rx * k) + '" fill="none" stroke-linecap="round"', w = 4.6 - i * .5, op = 1 - (i - 1) * .22;
    if (tone === 'enemy') s += '<ellipse ' + a + ' stroke="' + C.plaster + '" stroke-width="' + n(w + 3) + '" opacity="' + n(op * .8) + '"/>';
    else s += '<ellipse ' + a + ' stroke="' + C.soot + '" stroke-width="' + n(w + 2.4) + '" opacity="' + n(op * .3) + '"/>';
    s += '<ellipse ' + a + ' stroke="' + c + '" stroke-width="' + n(w) + '" opacity="' + n(op) + '"' + (tone === 'covered' ? ' stroke-dasharray="5 11"' : '') + '/>';
  }
  return s;
};
FX.wedge = function (o) {
  var x = def(o.x, 480), y = def(o.y, 380), a0 = typeof o.dir === 'number' ? o.dir : ({ left: 180, right: 0, down: 90, up: -90 })[o.dir], len = o.len || 300, sp = o.spread || 34, tone = o.tone || 'enemy', c = TONE_C[tone] || TONE_C.enemy, k = def(o.flat, .36), s = '', i;
  if (a0 == null) a0 = 180;
  function pa(a, l) { return [x + Math.cos(a * D2R) * l, y + Math.sin(a * D2R) * l * k]; }
  var p = [[x, y]]; for (i = 0; i <= 10; i++) p.push(pa(a0 - sp / 2 + sp * i / 10, len));
  s += '<path d="' + poly(p) + '" fill="' + c + '" fill-opacity=".24"/>';
  [.36, .68].forEach(function (f) { var q = []; for (i = 0; i <= 8; i++) q.push(pa(a0 - sp / 2 + sp * i / 8, len * f)); s += '<path d="' + open(q) + '" fill="none" stroke="' + c + '" stroke-width="2.6" opacity=".75"/>'; });
  s += '<path d="' + open([pa(a0 - sp / 2, len), [x, y], pa(a0 + sp / 2, len)]) + '" fill="none" stroke="' + C.plaster + '" stroke-width="3" stroke-dasharray="12 9" stroke-linecap="round" opacity=".9"/>';
  return s;
};
FX.snow = function (o) {
  var heavy = !!o.heavy, r = rng('snowfall' + S.seed), s = '', nn = heavy ? 230 : 130, i;
  if (heavy) { s += '<rect width="960" height="540" fill="#f6f4ee" opacity=".4"/>'; for (i = 0; i < 9; i++) s += puff(r() * W, r() * H, 200 + r() * 260, 18 + r() * 30, '#fbfaf6', .34); }
  for (i = 0; i < nn; i++) { var q = r(), rad = q < .1 ? 4.2 : q < .4 ? 2.8 : 1.8; s += puff(r() * W, r() * H, rad * (heavy ? 1.6 : 1), rad, '#ffffff', .6 + r() * .4); }
  return s;
};
FX.rain = function (o) {
  var r = rng('rain' + S.seed), s = '', d = '';
  for (var i = 0; i < (o.n || 110); i++) { var x = r() * 1040 - 20, y = r() * H, l = 26 + r() * 34; d += 'M' + n(x) + ' ' + n(y) + 'l' + n(-l * .3) + ' ' + n(l); }
  return '<path d="' + d + '" fill="none" stroke="' + (S.time === 'night' ? '#a9bbd8' : '#f2f5f5') + '" stroke-width="2" stroke-linecap="round" opacity=".5"/>';
};
FX.lightning = function (o) {
  var x = def(o.x, 620), to = o.to || [x + 50, S.hz - 10], r = rng('bolt' + x), p = [[x, -4]], i;
  for (i = 1; i < 6; i++) p.push([lerp(x, to[0], i / 6) + (r() - .5) * 70, lerp(0, to[1], i / 6)]);
  p.push(to);
  var br = [p[3], [p[3][0] + 50 + r() * 40, p[3][1] + 50], [p[3][0] + 60 + r() * 50, p[3][1] + 110]];
  return '<circle cx="' + n(x) + '" cy="20" r="330" fill="url(#' + glowGrad('#dfe6ff') + ')"/>' + '<path d="' + open(p) + '" fill="none" stroke="#dfe6ff" stroke-width="13" stroke-linejoin="round" opacity=".3"/><path d="' + open(p) + open(br) + '" fill="none" stroke="#fffdf0" stroke-width="4.4" stroke-linejoin="round" stroke-linecap="round"/>';
};
FX.breath = function (o) { var x = def(o.x, 480), y = def(o.y, 300), d = vec(o.dir, [1, 0]), k = o.s || 1, c = S.time === 'night' ? '#b9c6dc' : '#ffffff'; return puff(x + d[0] * 9 * k, y - 2 * k, 6 * k, 4.4 * k, c, .7) + puff(x + d[0] * 22 * k, y - 6 * k, 9 * k, 6.5 * k, c, .5) + puff(x + d[0] * 38 * k, y - 12 * k, 12 * k, 8.5 * k, c, .3); };
FX.sparks = function (o) { var x = def(o.x, 480), y = def(o.y, 300), k = o.s || 1, r = rng('sp' + x + y), d = ''; for (var i = 0; i < 9; i++) { var a = r() * 360, l0 = 7 * k, l1 = (16 + r() * 16) * k; d += 'M' + n(x + Math.cos(a * D2R) * l0) + ' ' + n(y + Math.sin(a * D2R) * l0) + 'L' + n(x + Math.cos(a * D2R) * l1) + ' ' + n(y + Math.sin(a * D2R) * l1); } return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(34 * k) + '" fill="url(#' + glowGrad(C.flame) + ')"/><path d="' + d + '" fill="none" stroke="' + C.flame + '" stroke-width="2.6" stroke-linecap="round"/>'; };
FX.glint = function (o) { var x = def(o.x, 480), y = def(o.y, 300), k = (o.s || 1) * 22; return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(k * 2.2) + '" fill="url(#' + glowGrad('#fff6d8') + ')"/><path d="M' + n(x - k) + ' ' + n(y) + 'L' + n(x - k * .16) + ' ' + n(y - k * .16) + 'L' + n(x) + ' ' + n(y - k) + 'L' + n(x + k * .16) + ' ' + n(y - k * .16) + 'L' + n(x + k) + ' ' + n(y) + 'L' + n(x + k * .16) + ' ' + n(y + k * .16) + 'L' + n(x) + ' ' + n(y + k) + 'L' + n(x - k * .16) + ' ' + n(y + k * .16) + 'Z" fill="#fffdf2"/>'; };
FX.tracks = function (o) {
  var a = o.from || [100, 460], b = o.to || [860, 400], w = o.w || 26, dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, nx = -dy / m * w / 2 * .5, ny = dx / m * w / 2, c = S.snowy ? mix(C.snow, C.lapis, .4) : mix(C.dust, C.soot, .35), bend = o.bend || 0;
  function ln(sg) { return 'M' + n(a[0] + sg * nx) + ' ' + n(a[1] + sg * ny) + 'Q' + n((a[0] + b[0]) / 2 + sg * nx) + ' ' + n((a[1] + b[1]) / 2 + sg * ny + bend) + ' ' + n(b[0] + sg * nx) + ' ' + n(b[1] + sg * ny); }
  return '<path d="' + ln(1) + ln(-1) + '" fill="none" stroke="' + col(c, 1) + '" stroke-width="' + n(o.thick || 4.5) + '" stroke-linecap="round" stroke-dasharray="14 4"/>';
};
FX.lights = function (o) {
  var a = o.from || [100, 300], b = o.to || [860, 260], nn = o.n || 12, c = o.color || C.flame, bend = o.bend || 0, r = rng('lights' + a + b), s = '', rr = o.r || 3.4, g = glowGrad(c === C.flame ? C.ochre : c);
  for (var i = 0; i < nn; i++) {
    var t = nn > 1 ? i / (nn - 1) : 0, jt = o.jitter == null ? 5 : o.jitter, x = (1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * ((a[0] + b[0]) / 2) + t * t * b[0] + (r() - .5) * jt, y = (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * ((a[1] + b[1]) / 2 + bend) + t * t * b[1] + (r() - .5) * jt, k = lerp(def(o.s0, 1), def(o.s1, 1), t);
    s += '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(rr * 3.6 * k) + '" fill="url(#' + g + ')"/><circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(rr * k) + '" fill="' + c + '"/>';
  }
  return s;
};
function tagText(x, y, text, size, font, fill, tcol, anchor, bar) {     // x, y = top-left of the tag
  var t = String(text), w = t.length * size * (font === FONT_T ? .58 : .5) + size * 1.1 + (bar ? 8 : 0), h = size * 1.5, s = '';
  if (anchor === 'middle') x -= w / 2;
  x = clamp(x, 8, W - w - 8); y = clamp(y, 8, H - h - 8);
  s += '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + n(bar ? 6 : 4) + '" fill="' + fill + '" fill-opacity="' + (bar ? .88 : .94) + '"/>';
  if (bar) s += '<rect x="' + n(x) + '" y="' + n(y) + '" width="8" height="' + n(h) + '" rx="3" fill="' + bar + '"/>';
  s += '<text x="' + n(x + w / 2 + (bar ? 4 : 0)) + '" y="' + n(y + h * .7) + '" text-anchor="middle" font-family="' + font + '" font-size="' + size + '"' + (font === FONT_B ? ' font-weight="500"' : '') + ' fill="' + tcol + '">' + esc(t) + '</text>';
  return { svg: s, x: x, y: y, w: w, h: h };
}
FX.clock = function (o) {
  var size = o.size || 34, t = String(o.text || '3:00'), h = size * 1.5, w = h * .95 + t.length * size * .56 + size * .5, x = clamp(def(o.x, 440), 8, W - w - 8), y = clamp(def(o.y, 24), 8, H - h - 8);
  var c = TONE_C[o.tone || 'enemy'] || TONE_C.enemy, cx = x + h * .5, cy = y + h / 2, r = h * .3;
  return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + n(h / 2) + '" fill="' + C.soot + '" fill-opacity=".92"/><circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(r) + '" fill="none" stroke="' + c + '" stroke-width="4"/><path d="M' + n(cx) + ' ' + n(cy - r * .6) + 'V' + n(cy) + 'L' + n(cx + r * .45) + ' ' + n(cy + r * .22) + '" fill="none" stroke="' + C.plaster + '" stroke-width="3.2" stroke-linecap="round"/>' +
    '<text x="' + n(x + h * .95) + '" y="' + n(y + h * .71) + '" font-family="' + FONT_T + '" font-size="' + size + '" fill="' + C.plaster + '">' + esc(t) + '</text>';
};

function weatherLayer(spec) {
  var w = S.weather, has = function (k) { return (spec.fx || []).some(function (f) { return f && (f === k || f.kind === k); }); }, s = '';
  if (w === 'dust') { var r = rng('haze' + S.seed), c = S.time === 'night' ? '#4a4a55' : S.time === 'dusk' ? '#c8935f' : '#d8c29c'; s += '<rect width="960" height="540" fill="' + c + '" opacity=".16"/>'; for (var i = 0; i < 7; i++) s += puff(r() * W, S.hz - 30 + r() * 140, 220 + r() * 260, 14 + r() * 22, c, .3); }
  if (w === 'snow' && !has('snow')) s += FX.snow({});
  if (w === 'rain' && !has('rain')) s += FX.rain({});
  if (w === 'storm') s += '<rect width="960" height="540" fill="#0c1426" opacity=".16"/>' + (has('rain') ? '' : FX.rain({ n: 150 }));
  return s;
}

/* ---------- arrows, notes, hud ---------- */
function arrow(a) {
  var p = a.from || [100, 100], q = a.to || [200, 100], dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1, bend = def(a.bend, m * .12), nx = -dy / m, ny = dx / m;
  var c = [(p[0] + q[0]) / 2 + nx * bend, (p[1] + q[1]) / 2 + ny * bend], tx = q[0] - c[0], ty = q[1] - c[1], tm = Math.hypot(tx, ty) || 1; tx /= tm; ty /= tm;
  var fillc = a.tone ? (TONE_C[a.tone] || C.plaster) : C.plaster, hs = a.size || 22, e = [q[0] - tx * hs * .8, q[1] - ty * hs * .8];
  var d = 'M' + pt(p) + 'Q' + pt(c) + ' ' + pt(e), head = poly([q, [q[0] - tx * hs - ty * hs * .52, q[1] - ty * hs + tx * hs * .52], [q[0] - tx * hs + ty * hs * .52, q[1] - ty * hs - tx * hs * .52]]);
  var s = '<path d="' + d + '" fill="none" stroke="' + C.soot + '" stroke-width="11"' + (a.dash ? ' stroke-dasharray="20 12" stroke-dashoffset="1"' : ' stroke-linecap="round"') + '/><path d="' + head + '" fill="' + C.soot + '" stroke="' + C.soot + '" stroke-width="6" stroke-linejoin="round"/>';
  s += '<path d="' + d + '" fill="none" stroke="' + fillc + '" stroke-width="6"' + (a.dash ? ' stroke-dasharray="18 12"' : ' stroke-linecap="round"') + '/><path d="' + head + '" fill="' + fillc + '"/>';
  if (a.label) { var mx = (p[0] + 2 * c[0] + q[0]) / 4, my = (p[1] + 2 * c[1] + q[1]) / 4, size = a.labelSize || 25, off = (bend >= 0 ? 1 : -1) * (size * 1.25), lx = bend ? mx + nx * off : mx, ly = bend ? my + ny * off - size * .75 : my - size * 2.1; if (a.labelAt === 'below') ly = my + size * .7; s += tagText(lx, ly, a.label, size, FONT_B, C.plaster, C.soot, 'middle').svg; }
  return s;
}
function note(o) {
  var size = o.size || 25, t = tagText(def(o.x, 40), def(o.y, 480), o.text || '', size, FONT_B, C.plaster, C.soot, o.anchor), s = '';
  if (o.to) { var cx = clamp(o.to[0], t.x + 8, t.x + t.w - 8), cy = o.to[1] < t.y ? t.y : t.y + t.h; s += '<path d="M' + n(cx) + ' ' + n(cy) + 'L' + pt(o.to) + '" fill="none" stroke="' + C.soot + '" stroke-width="6" stroke-linecap="round" opacity=".55"/><path d="M' + n(cx) + ' ' + n(cy) + 'L' + pt(o.to) + '" fill="none" stroke="' + C.plaster + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="' + n(o.to[0]) + '" cy="' + n(o.to[1]) + '" r="5.5" fill="' + C.plaster + '" stroke="' + C.soot + '" stroke-width="2"/>'; }
  return s + t.svg;
}
function hudChip(o) { return tagText(def(o.x, 24), def(o.y, 24), o.text || '', o.size || 25, FONT_T, C.soot, C.plaster, o.anchor, TONE_C[o.tone] || C.ochre).svg; }

/* ---------- items in the panel: position, scale, shadow, rows ---------- */
var NOSHADOW = { shoulder: 1, arm: 1, drift: 1, pit: 1, fire: 1, grid: 1, rope: 1, lamp: 1 };
function rope(o) {
  var a = [def(o.x, 300), def(o.y, 400)], b = o.to || [a[0] + 200, a[1]], m = Math.hypot(b[0] - a[0], b[1] - a[1]), sag = def(o.sag, o.taut ? m * .02 : m * .14), c = col(mix(C.wool, C.walnut, .3), 1);
  var d = 'M' + pt(a) + 'Q' + n((a[0] + b[0]) / 2) + ' ' + n((a[1] + b[1]) / 2 + sag * 2) + ' ' + pt(b);
  return '<path d="' + d + '" fill="none" stroke="' + col(C.soot) + '" stroke-width="7" stroke-linecap="round" opacity=".55"/><path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="3.8" stroke-linecap="round"' + (o.dash === false ? '' : ' stroke-dasharray="9 3"') + '/>' + El(a[0], a[1], 5, 5, col(GUN)) + El(b[0], b[1], 5, 5, col(GUN));
}
function sinkPatch(it, x, y, s) {
  var v = VEH[it.kind], hw = (v ? (it.view === 'front' || it.view === 'back' ? v[4] : it.view === 'q' ? v[4] * 1.3 : v[2]) : 120) / 2 * s + 10 * s, d = it.sink * 40 * s, gk = S.G.kind, r = rng('sink' + x + y), o = '';
  var c = gk === 'ice' ? C.ice : S.snowy ? C.snow : mix(C.dust, C.rock, .4), i;
  if (gk === 'ice') o += El(x, y - d * .2, hw * 1.08, d * .9 + 5, col(mix(C.lapis, C.turquoise, .35)));
  o += El(x, y + d * .25, hw * 1.02, d * .75 + 4, col(c));
  for (i = 0; i < 9; i++) { var px = x - hw + (i + r() * .6) * hw * 2 / 9, w = (16 + r() * 22) * s * 1.4, h = d * (.5 + r() * .7); o += P(poly([[px - w / 2, y + 2], [px - w * .2, y - h], [px + w * .3, y - h * .8], [px + w / 2, y + 2]]), col(i % 2 ? lite(c, .5) : dark(c, .06))); }
  return o;
}
var COLKEYS = ['color', 'top', 'legs', 'coat', 'vest', 'scarf', 'scarfCol', 'headCol', 'stripe', 'doorCol', 'coatCol', 'tankCol', 'apron', 'gloves', 'glove', 'hair', 'skin', 'shoe', 'beard', 'overalls', 'lampCol'];
function hue(v) { if (typeof v !== 'string') return v; if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return v; var k = v.toLowerCase(); return COLW[k] || (C[k] && k !== 'enemy' ? C[k] : null); }
function cleanColours(it) {
  var out = it;
  COLKEYS.forEach(function (k) {
    if (typeof it[k] !== 'string') return;
    var h = hue(it[k]); if (h === it[k]) return;
    if (out === it) out = clone(it);
    if (h) out[k] = h; else { warn('unknown colour: ' + it[k]); delete out[k]; }
  });
  if (out.leaner && typeof out.leaner === 'object') { var l = cleanColours(out.leaner); if (l !== out.leaner) { if (out === it) out = clone(it); out.leaner = l; } }
  return out;
}
function drawItem(it, pass) {
  if (!it || typeof it !== 'object') return '';
  it = cleanColours(it);
  var kind = it.kind;
  if (kind === 'row') return drawRow(it, pass);
  if (kind === 'rope') return pass === 'shadow' ? '' : rope(it);
  var fn = ITEM[kind];
  if (!fn) { warn('unknown item kind: ' + kind); return ''; }
  var x = def(it.x, 480), y = it.y != null ? it.y : S.G.gy(x), s = it.s != null ? it.s : S.G.sAt(y), sx = it.flip ? -s : s, out = '', T0 = S.T;
  if (!(s > 0)) return '';
  S.cur = { x: x, y: y, s: s, sx: sx };
  if (S.G.under0 && y > S.G.under0 + 4) S.T = S.Twarm;
  else if (S.T.amt > .4 && (it.lamplit != null ? it.lamplit : (kind === 'coatpole' && it.lamp && it.lit !== false) || it.hold === 'lamp')) S.T = S.Tlamp;
  var tf = 'translate(' + n(x) + ' ' + n(y) + ')', sc = ' scale(' + n(sx * 1000) / 1000 + ' ' + n(s * 1000) / 1000 + ')' + (it.rot ? ' rotate(' + n(it.rot) + ')' : '');
  S.pass = pass;
  if (pass === 'shadow') {
    var sh = S.T.sh;
    if (sh && it.shadow !== false && !NOSHADOW[kind] && !it.sink) { S.mono = S.time === 'dusk' ? '#1b1322' : C.soot; out = '<g transform="' + tf + ' matrix(1 0 ' + n(S.light * sh[0]) + ' ' + n(-sh[1]) + ' 0 0)' + sc + '" opacity="' + sh[2] + '">' + fn(it) + '</g>'; S.mono = null; }
  } else {
    S.fade = it.fade != null ? it.fade : (S.G.inside || S.G.under0 ? 0 : clamp((.6 - s) * .55, 0, .3) + S.wfade * clamp(1.15 - s, 0, 1));
    if (it.sil) S.mono = S.time === 'night' ? '#060b17' : S.time === 'dusk' ? '#150f18' : mix(C.soot, C.walnut, .2);
    out = '<g transform="' + tf + sc + '">' + fn(it) + '</g>';
    S.mono = null; S.fade = 0;
    if (it.sink) out += sinkPatch(it, x, y, s);
  }
  S.T = T0; S.cur = null; S.pass = 'draw';
  return out;
}
function drawRow(it, pass) {
  if (!it.of || !it.of.kind) { warn('a row needs of: { kind: ... }'); return ''; }
  var of = it.of || {}, nn = def(it.n, 3), out = '', x0 = def(it.x, def(of.x, 100)), dx = def(it.dx, 60), dy = it.dy || 0, ds = it.ds || 0, by = def(it.y, of.y), bs = def(it.s, of.s), k, i;
  for (i = 0; i < nn; i++) {
    if (it.skip && it.skip.indexOf(i) >= 0) continue;
    var sub = {}; for (k in of) sub[k] = of[k];
    ['tone', 'flip', 'fade', 'sil', 'shadow'].forEach(function (key) { if (it[key] != null) sub[key] = it[key]; });
    sub.x = x0 + i * dx;
    if (by != null) sub.y = by + i * dy; else if (dy) sub.y = S.G.gy(x0) + i * dy; else delete sub.y;
    if (bs != null) sub.s = bs + i * ds; else if (ds) sub.s = S.G.sAt(sub.y != null ? sub.y : S.G.gy(sub.x)) + i * ds;
    if (it.poses) sub.pose = it.poses[i % it.poses.length];
    if (it.flips) sub.flip = !!it.flips[i % it.flips.length];
    if (it.each) { var e = it.each[i]; if (e) for (k in e) sub[k] = e[k]; }
    S.sub = it.vary === false ? 0 : i + 1;
    out += drawItem(sub, pass);
  }
  S.sub = 0;
  return out;
}

/* ======================================================================
   panel(spec)
   ====================================================================== */
var BACK_FADE = { mountains: .46, hills: .3, plain: .32, cliff: .14, pass: .1, zohak: .14, gholghola: .12, kabul: .08, cement: .12, lake: .1, town: .12, poplars: .16 };
function clone(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
function newState(time, weather, light, seed) {
  var T = clone(TIMES[time]), wm = WEATHER[weather];
  if (wm) {
    var target = time === 'night' ? mix(wm[0], C.night, .8) : time === 'dusk' ? mix(wm[0], '#3b2d3e', .5) : time === 'dawn' ? mix(wm[0], '#c6bfc9', .3) : wm[0];
    T.sky = T.sky.map(function (c) { return mix(c, target, wm[1]); }); T.haze = mix(T.haze, target, .7); T.sh = null;
  }
  return { T: T, time: time, weather: weather, wfade: wm ? wm[2] : 0, seed: seed, id: 'bb' + (++UID) + '-', defs: [], grads: {}, auto: [], mono: null, grow: 0, rim: false, fade: 0, light: light === 'left' ? -1 : light === 'right' ? 1 : T.light, snowy: weather === 'snow', pass: 'draw', cur: null, idx: 0, sub: 0, hz: 300,
    Twarm: { sky: T.sky, tint: '#1e130c', amt: .46, keep: .5, haze: '#2a1c12', rim: C.ochre, rimAmt: .62, sh: null, light: T.light, lamp: true },
    Tlamp: { sky: T.sky, tint: '#2c1b10', amt: T.amt * .55, keep: .5, haze: T.haze, rim: C.flame, rimAmt: .66, sh: T.sh, light: T.light, lamp: true } };
}
function panelInner(spec) {
  var time = spec.time || 'day', weather = spec.weather || 'clear';
  if (!TIMES[time]) { warn('unknown time: ' + time); time = 'day'; }
  if (!(weather in WEATHER)) { warn('unknown weather: ' + weather); weather = 'clear'; }
  var g = typeof spec.ground === 'string' ? { kind: spec.ground } : clone(spec.ground || { kind: 'valley' });
  if (!GROUND[g.kind]) { warn('unknown ground: ' + g.kind); g.kind = 'valley'; }
  if (spec.horizon && !g.horizon) g.horizon = spec.horizon;
  S = newState(time, weather, spec.light, spec.seed || [time, weather, g.kind, (spec.items || []).length].join('-'));
  if (g.kind === 'snow' || g.kind === 'ice' || g.snow) S.snowy = true;
  var G = GROUND[g.kind](g), out = '', i; G.kind = g.kind; S.G = G; S.hz = G.hz;
  var st = S.T.sky;
  S.defs.push('<linearGradient id="' + S.id + 'sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="' + n(Math.max(60, G.hz)) + '"><stop offset="0" stop-color="' + st[0] + '"/><stop offset=".62" stop-color="' + st[1] + '"/><stop offset="1" stop-color="' + st[2] + '"/></linearGradient>');
  out += '<rect width="960" height="540" fill="url(#' + S.id + 'sky)"/>';
  if (weather === 'storm') out += stormClouds();
  out += G.under || '';
  (spec.back || []).forEach(function (b) {
    var o = typeof b === 'string' ? { kind: b } : b || {}, fn = BACK[o.kind];
    if (!fn) { warn('unknown back kind: ' + o.kind); return; }
    S.fade = o.fade != null ? o.fade : clamp((BACK_FADE[o.kind] || 0) + (BACK_FADE[o.kind] != null ? S.wfade * 1.6 : 0), 0, .85);
    out += fn(o); S.fade = 0;
  });
  out += G.over || '';
  var items = spec.items || [];
  if (S.T.sh && !G.noShadow) for (i = 0; i < items.length; i++) { S.idx = i; out += drawItem(items[i], 'shadow'); }
  for (i = 0; i < items.length; i++) { S.idx = i; out += drawItem(items[i], 'draw'); }
  var lampTime = S.T.lamp || G.under0 || G.inside, fx = '';
  S.auto.forEach(function (f) { if ((f.kind === 'glow' && lampTime) || f.kind === 'steam' || (f.kind === 'headlights' && lampTime)) fx += FX[f.kind](f); });
  (spec.fx || []).forEach(function (f) {
    var o = typeof f === 'string' ? { kind: f } : f || {}, fn = FX[o.kind];
    if (!fn) { warn('unknown fx kind: ' + o.kind); return; }
    fx += fn(o);
  });
  out += fx + weatherLayer(spec);
  (spec.arrows || []).forEach(function (a) { if (a) out += arrow(a); });
  (spec.notes || []).forEach(function (a) { if (a) out += note(a); });
  (spec.hud || []).forEach(function (a) { if (a) out += hudChip(a); });
  out += '<rect x="2" y="2" width="956" height="536" fill="none" stroke="' + C.wool + '" stroke-width="4"/><rect x="5.5" y="5.5" width="949" height="529" fill="none" stroke="' + C.soot + '" stroke-width="1.6"/>';
  var label = spec.alt || spec.label || spec.title || ('Storyboard panel: ' + time + ', ' + weather + ', ' + g.kind);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" role="img" aria-label="' + esc(label) + '" class="bboard-panel" style="display:block;width:100%;height:auto" font-family="' + FONT_B + '"><defs>' + S.defs.join('') + '</defs>' + out + '</svg>';
}
function panel(spec) {
  try { return panelInner(spec || {}); }
  catch (e) {
    warn('panel failed: ' + (e && e.message));
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" role="img" aria-label="Storyboard panel (could not be drawn)" style="display:block;width:100%;height:auto"><rect width="960" height="540" fill="' + C.night + '"/><rect x="2" y="2" width="956" height="536" fill="none" stroke="' + C.wool + '" stroke-width="4"/></svg>';
  }
}

/* ======================================================================
   figure(opts): one standing person for a character card
   ====================================================================== */
var WOMEN = ['nilofar', 'sakina', 'marzia', 'sima', 'homa', 'laila', 'layla', 'leila', 'roya', 'bibi', 'operator', 'zahra', 'fatima', 'maryam', 'shirin', 'zainab', 'habiba', 'parwin', 'shukria', 'farida', 'latifa', 'nargis', 'soraya', 'mina', 'amina', 'hawa', 'shabnam', 'tahera', 'masuma', 'nadia', 'freshta', 'gul bibi', 'khala', 'madar', 'builder one'];
var COLW = { red: C.madder, madder: C.madder, crimson: C.madder, blue: C.lapis, lapis: C.lapis, navy: mix(C.lapis, C.soot, .4), green: C.field, olive: mix(C.field, C.walnut, .4), turquoise: C.turquoise, teal: C.turquoise, yellow: C.ochre, ochre: C.ochre, mustard: C.ochre, amber: C.ochre, orange: mix(C.ochre, C.madder, .4), white: '#f1ebdd', pale: C.plaster, cream: C.plaster, plaster: C.plaster, brown: C.walnut, walnut: C.walnut, black: '#241d1a', dark: '#2c2420', grey: '#8d8a84', gray: '#8d8a84', pink: '#c98f8f', purple: '#6d5d7c', violet: '#6d5d7c', khaki: mix(C.wool, C.field, .35), dust: C.dust, 'road-coloured': C.dust, wool: C.wool, felt: mix(C.wool, C.tin, .5), 'oil-stained': mix(C.lapis, C.soot, .5), clay: C.clay, police: mix(C.lapis, C.soot, .35), traffic: mix(C.lapis, C.soot, .35) };
var PROPW = { camera: 'camera', rifle: 'rifle', gun: 'rifle', rope: 'rope', hook: 'rope', wrench: 'wrench', spanner: 'wrench', book: 'book', ledger: 'book', radio: 'radio', microphone: 'radio', telephone: 'telephone', phone: 'telephone', handset: 'telephone', headset: 'telephone', lamp: 'lamp', lantern: 'lamp', tray: 'tray', sign: 'sign', paddle: 'paddle', horn: 'horn', hammer: 'hammer', sack: 'sack', tin: 'tin', cloth: 'cloth', flag: 'sign' };
var PROP_ARMS = { camera: [[22, -120], [22, -120]], rifle: [[22, -112], [16, -42]], book: [[18, -108], null], telephone: [[110, -210], [12, -50]], tray: [[12, -62], [12, -62]], sign: [[22, -44], null], paddle: [[22, -44], null] };
function isWoman(seed, look) { var t = (' ' + seed + ' ').toLowerCase(); return WOMEN.some(function (w) { return t.indexOf(w) >= 0; }) || /\b(she|her|woman|headscarf|dress|chador)\b/.test(look); }
function figure(opts) {
  opts = opts || {};
  try {
    S = newState('day', 'clear', 'left', 'figure'); S.pass = 'figure'; S.G = { kind: 'card', inside: true };
    var look = String(opts.look || '').toLowerCase(), seed = String(opts.seed || opts.name || look || 'someone'), r = rng('fig' + seed), role = opts.role || 'friend';
    var woman = opts.woman != null ? !!opts.woman : opts.gender ? /^[fw]/i.test(opts.gender) : isWoman(seed, look);
    var words = look.replace(/[.;:]/g, ',').split(/\s+/), i, o = { pose: 'front', woman: woman, seed: 'fig' + seed };
    function colourBefore(idx) { for (var j = idx - 1; j >= Math.max(0, idx - 3); j--) { var w = words[j].replace(/,/g, ''); if (COLW[w]) return COLW[w]; if (/,$/.test(words[j])) break; } return null; }
    function has(w) { return look.indexOf(w) >= 0; }
    var enemyRole = role === 'villain' || role === 'enemy';
    o.tone = role === 'hero' ? 'player' : role === 'enemy' ? 'enemy' : 'town';
    if (role === 'enemy') o.look = has('ear') || has('felt') ? 'earcups' : has('goggle') || has('coat') ? 'goggles' : 'wrap';
    if (role === 'friend') {      // one ochre thing, a different one from person to person
      var acc = Math.floor(r() * 3);
      if (woman) { if (acc === 0) o.top = mix(C.ochre, C.walnut, .1); else if (acc === 1) o.headCol = mix(C.ochre, C.plaster, .25); else o.scarfCol = C.ochre; }
      else { if (acc === 0) o.vest = C.ochre; else if (acc === 1) o.scarfCol = C.ochre; else { o.headwear = pick(r, ['pakol', 'turban', 'cap']); o.headCol = C.ochre; } }
    }
    if (role === 'villain') { o.coat = C.enemy; o.coatLen = 44; o.top = mix(C.wool, C.rock, .4); o.legs = dark(C.enemy, .5); if (woman) o.headCol = dark(C.enemy, .3); else o.headwear = 'none'; }
    for (i = 0; i < words.length; i++) {
      var w = words[i].replace(/[,']/g, ''), c = colourBefore(i), prev = (words[i - 1] || '').replace(/,/g, '');
      if (w === 'coat' || w === 'chapan' || w === 'overcoat') { o.coat = enemyRole ? C.enemy : c || o.coat || pick(r, [C.walnut, mix(C.lapis, C.soot, .5), mix(C.field, C.soot, .45)]); o.coatLen = prev === 'long' || has('long ') ? 46 : 38; }
      else if (w === 'jacket' || w === 'uniform') { o.jacket = true; o.top = enemyRole ? C.enemy : c || (role === 'hero' ? C.turquoise : mix(C.lapis, C.soot, .35)); if (role === 'villain') o.coat = null; if (w === 'uniform') o.belt = true; if (!o.legs) o.legs = '#372c27'; }
      else if (w === 'waistcoat' || w === 'vest') { o.vest = enemyRole ? C.enemy : c || o.vest || C.walnut; if (role === 'villain') o.coat = null; }
      else if (w === 'headscarf') { o.woman = woman = opts.woman === false ? false : true; if (c) o.headCol = c; }
      else if (w === 'scarf' || w === 'shawl' || w === 'patu') o.scarfCol = c || o.scarfCol || (role === 'hero' ? C.ochre : C.plaster);
      else if (w === 'turban') { o.headwear = 'turban'; o.headCol = c || o.headCol || C.plaster; }
      else if (w === 'cap' || w === 'hat') { o.headwear = prev === 'flat' ? 'flatcap' : 'cap'; o.headCol = c || o.headCol || C.walnut; }
      else if (w === 'pakol') { o.headwear = 'pakol'; o.headCol = c || o.headCol || mix(C.wool, C.rock, .6); }
      else if (w === 'dress' || w === 'shirt' || w === 'perahan') { if (c) o.top = c; }
      else if (w === 'overalls' || w === 'overall' || w === 'boilersuit') { o.overalls = c || mix(C.lapis, C.tin, .35); o.top = o.top || mix(C.wool, C.rock, .3); o.legs = o.overalls; }
      else if (w === 'apron') o.apron = c || C.plaster;
      else if (w === 'gloves') o.gloves = c || C.plaster;
      else if (w === 'trousers') { if (c) o.legs = c; }
      else if (w === 'goggles') o.goggles = true;
      else if (w === 'beard') o.beard = c || true;
      else if (w === 'cups' || w === 'earcups' || w === 'headphones') o.earcups = true;
      if (!opts.prop && !o.prop && PROPW[w]) o.prop = PROPW[w];
    }
    if (opts.coat) { o.coat = COLW[opts.coat] || (enemyRole ? C.enemy : typeof opts.coat === 'string' && opts.coat[0] === '#' ? opts.coat : C.walnut); o.coatLen = o.coatLen || 40; }
    if (opts.scarf) o.scarfCol = COLW[opts.scarf] || (typeof opts.scarf === 'string' && opts.scarf[0] === '#' ? opts.scarf : role === 'hero' ? C.ochre : C.plaster);
    if (opts.headwear) { o.headwear = opts.headwear; }
    if (opts.prop) o.prop = opts.prop;
    if (role === 'hero' && !o.scarfCol && r() < 2) o.scarfCol = o.scarfCol || null;
    var old = (opts.age && opts.age >= 55) || /\b(old man|old woman|elderly|grey hair|white hair|white beard|grey beard)\b/.test(look);
    if (old) { o.hair = '#b9b3aa'; if (!woman && o.beard !== false && (o.beard || r() < .7)) o.beard = '#c9c4ba'; }
    if (o.prop === 'none') o.prop = null;
    var pa = PROP_ARMS[o.prop]; if (pa) { o.armR = pa[0]; if (pa[1]) o.armL = pa[1]; }
    o.h = (woman ? .94 : 1) * (.95 + r() * .09); o.build = (woman ? .92 : 1) * (.92 + r() * .2);
    S.cur = { x: 60, y: 208, s: 1.62, sx: 1.62 };
    var body = ITEM.person(o), bg = '';
    if (opts.bg !== 'none' && opts.bg !== false) {
      var bc = typeof opts.bg === 'string' ? opts.bg : mix(C.plaster, C.wool, .45), acc2 = role === 'hero' ? C.turquoise : enemyRole ? C.enemy : C.ochre;
      bg = '<path d="M8 216V70C8 30 32 8 60 8C88 8 112 30 112 70V216Z" fill="' + bc + '"/><rect x="8" y="208" width="104" height="8" fill="' + acc2 + '"/><ellipse cx="62" cy="208" rx="30" ry="4.5" fill="' + C.soot + '" opacity=".22"/>';
    }
    var name = opts.name || opts.seed || 'person';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 220" role="img" aria-label="' + esc('Figure: ' + name + (opts.look ? ', ' + opts.look : '')) + '" class="bboard-figure" style="display:block;width:100%;height:auto"><defs>' + S.defs.join('') + '</defs>' + bg + '<g transform="translate(60 208) scale(1.62)">' + body + '</g></svg>';
  } catch (e) {
    warn('figure failed: ' + (e && e.message));
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 220" role="img" aria-label="Figure (could not be drawn)"><rect x="8" y="8" width="104" height="208" rx="52" fill="' + C.wool + '"/></svg>';
  }
}

root.BBoard = {
  panel: panel, figure: figure, warnings: warnings, colors: C,
  kinds: { time: Object.keys(TIMES), weather: Object.keys(WEATHER), ground: Object.keys(GROUND), back: Object.keys(BACK), item: Object.keys(ITEM).concat(['rope', 'row']), pose: Object.keys(POSE), fx: Object.keys(FX) }
};
})(typeof window !== 'undefined' ? window : globalThis);
