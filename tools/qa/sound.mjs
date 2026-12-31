// Plays scenes through the game's own mixer and the listeners of src/audio, without the game, and measures what comes out: node tools/qa/sound.mjs <outdir> [scenes|all] [--v=new,old] [--mission=s01_night] [--place=street,valley,room] [--mp3]
//   v=old: his gun as those missions play it that do not know the new one yet
//   shot    his gun six times, then a burst of 12      foe    the same gun 10, 20, 30, 60 m away      men    a running soldier 5, 10, 20, 25 m away
//   kaka    the old rifle, its bolt, strip, draw      calls   shouts at 10 and 20 m      warn   the soldiers' warnings in a fight      hits   what he hits, last man      gaits   crouch, walk, run, sprint      hands   loading, draw, raise, rattle
//   body    vault, climb, land, kneel      things   radio, brakes, lamp      fight   20 s, four men, he runs and shoots      last   the last man falls, 6 s      deaf   dull ears for 4 s, a gun at 10 m all the time
//   --solo=gun_,own_ak or --mute=gun_,own_ak   only these sounds are heard, or all but these; everything else plays on in silence, so that two runs can be laid beside each other. --raw saves what comes before the limiter
//   --log=ears.json [--from=19 --to=85]   plays again what watch.mjs --ears wrote down of a mission, second by second, and saves it as log_street_<v>
// Loudness: K-weighted, the loudest tenth of a second (LUFS), without the bed; "over" is above the night bed of the same version. Nobody hears anything here: it says how loud and how different, never how good.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const args = process.argv.slice(2),
  opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d,
  [out = '/tmp/sound/bench', want = 'shot'] = args.filter((a) => !a.startsWith('--')),
  mp3 = args.includes('--mp3'),
  before = args.includes('--raw') ? 2 : 0;
const ALL = ['shot', 'kaka', 'foe', 'men', 'calls', 'warn', 'hits', 'gaits', 'hands', 'body', 'things', 'fight', 'last', 'deaf'],
  log = opt('log') && JSON.parse(fs.readFileSync(opt('log'), 'utf8')),
  names = log ? ['log'] : want === 'all' ? ALL : want.split(','),
  versions = opt('v', 'new').split(','),
  places = opt('place', 'street').split(','),
  mission = opt('mission', 's01_night');
fs.mkdirSync(out, { recursive: true });

const PAGE = `<!doctype html><meta charset="utf-8"><title>sound</title><script type="module">
let red = null; const mk = AudioContext.prototype.createDynamicsCompressor; AudioContext.prototype.createDynamicsCompressor = function () { return (red = mk.call(this)); };
let seed = 7; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const THREE = await import('three'), { create } = await import('/src/audio/index.ts');
await (await import('/src/city/index.ts')).pick(new URLSearchParams());
const fresh = new URLSearchParams(location.search).get('v') !== 'old', W = 'class R extends AudioWorkletProcessor{constructor(){super();this.b=[]}process(i){const n=i[0],m=i[1],f=new Float32Array(512);for(let k=0;k<128;k++){f[k*4]=n[0]?.[k]??0;f[k*4+1]=n[1]?.[k]??n[0]?.[k]??0;f[k*4+2]=m[0]?.[k]??0;f[k*4+3]=m[1]?.[k]??m[0]?.[k]??0}this.b.push(f);if(this.b.length>=64){const o=new Float32Array(64*512);this.b.forEach((x,j)=>o.set(x,j*512));this.port.postMessage([currentTime,o],[o.buffer]);this.b=[]}return true}}registerProcessor("rec",R)';
const wait = (ms) => new Promise((f) => setTimeout(f, ms)), on = {}, V = (x, y, z) => new THREE.Vector3(x, y, z);
const g = window.g = { q: new URLSearchParams(location.search), assets: { base: '/assets/' }, settings: { master: 0.8, music: 0.6, action: 0.6, sfx: 0.9, voice: 0.9 }, time: 0, paused: false, started: true, sky: { time: 1, snow: 0, look: {} }, physics: null, missions: { active: new URLSearchParams(location.search).get('m') }, npcs: { list: [] },
  world: { heightAt: () => 0, surfaceAt: () => 'asphalt' }, camera: new THREE.PerspectiveCamera(), player: { position: V(0, 0, 0), velocity: V(0, 0, 0), health: 100, maxHealth: 100, stamina: 100, pack: 0.33, state: 'foot', vehicle: null },
  on(k, f) { (on[k] ??= new Set()).add(f); return () => on[k].delete(f); }, emit(k, e) { for (const f of on[k] ?? []) f(e); } };
g.camera.position.set(0, 1.62, 0); g.camera.updateMatrixWorld();
const sys = create(g), { m } = window.__audio; sys.init?.(); await m.ctx.resume(); await m.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([W], { type: 'text/javascript' })));
const r = new AudioWorkletNode(m.ctx, 'rec', { numberOfInputs: 2, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' }); m.meter.connect(r, 0, 0); m.out.connect(r, 0, 1); r.connect(m.ctx.destination);
let rec = [], take = false; r.port.onmessage = (e) => { if (take) rec.push(e.data); };
let last = performance.now(); setInterval(() => { const n = performance.now(), dt = Math.min(0.1, (n - last) / 1000); last = n; g.time += dt; sys.late?.(dt); }, 16);
/* a group alone */ { const q = new URLSearchParams(location.search), only = q.get('solo'), not = q.get('mute'), re = (t) => new RegExp('^(' + t.split(',').join('|') + ')'), src = m.source.bind(m), names = new Map(); if (only || not) m.source = (c, ...a) => { const s = src(c, ...a); if (!names.has(c)) for (const [n, k] of m.clips) names.set(k, n); const n = names.get(c) ?? ''; if (only ? re(only).test(n) : !re(not).test(n)) return s; const z = m.ctx.createGain(), to = s.connect.bind(s); z.gain.value = 0; to(z); s.connect = (d) => z.connect(d); return s; }; }
/* every voice is watched: played, refused, cut off by another */ const tell = { asked: {}, silent: {}, cut: {}, loud: {}, why: [] }, names = new Map(), lv = new Map(), inner = m.shot.bind(m), add = (o, n) => (o[n] = (o[n] ?? 0) + 1), pool = () => [...(m.all ?? m.ch), ...m.flat];
m.shot = (n, ...a) => { const now = m.ctx.currentTime, was = pool().map((c) => [c, c.src, c.end, c.gone]), old = m.heard.push; m.heard.push = function (e) { for (const c of pool()) if (c.src && !lv.has(c.src)) lv.set(c.src, [e[1], now, c.end]); return old.call(this, e); }; const ok = inner(n, ...a); m.heard.push = old; if (!n.endsWith('_tail') && !n.endsWith('_far')) add(tell.asked, n); if (!ok) { add(tell.silent, n); if (tell.why.length < 40) tell.why.push(n + '@' + now.toFixed(2)); } for (const [c, s, e, g] of was) if (s && !g && (c.src !== s || c.gone) && e > now + 0.05) { add(tell.cut, names.get(s) ?? '?'); const [l, f, z] = lv.get(s) ?? [0, 0, 1]; /* still well heard */ if (l * 10 ** ((-2.5 * (now - f)) / Math.max(0.05, z - f)) > 0.03) add(tell.loud, names.get(s) ?? '?'); } for (const c of pool()) if (c.src && !names.has(c.src)) names.set(c.src, n); return ok; };
const SPACE = { valley: [0, 0, 0, 0, 0, 0], street: [0, 0, 0, 0, 0, 0.8], room: [0, 0, 1, 0.6, 1, 0] }, NIGHT = [['wind', 0.5], ['crickets', 0.2], ['leaves', 0.12]], DAY = [['wind', 0.4], ['bazaar', 1]];
const P = (d, a = 0.78, y = 1.4) => V(Math.sin(a) * d, y, -Math.cos(a) * d), at = V(0.2, 1.45, -0.6), rnd = (a, b) => a + Math.random() * (b - a);
const K = { g, m, P, at, wait, V, rnd, play: (n, o) => g.audio.play(n, o), mark: null,
  me: () => (fresh ? K.play('own_ak', { pos: at }) : K.play('gun_auto', { pos: at })), tick: (last) => (fresh ? K.play(last ? 'own_hit_last' : 'own_hit') : K.play(last ? 'hit_down' : 'hit_tick', { vol: 0.5 })),
  man: (i, pos) => { while (g.npcs.list.length < i) K.man(g.npcs.list.length, P(200)); const n = (g.npcs.list[i] ??= { model: 'man', position: V(0, 0, 0), foe: true, down: false }); n.position.copy(pos).setY(0); return n; },
  step: (i, pos, run = true, surface = 'asphalt') => { const n = K.man(i, pos); if (Math.hypot(pos.x, pos.z) < 25.1) g.emit('footstep', { pos: n.position.clone(), surface, run, player: false }); },
  gait: (k, surface = 'asphalt') => g.emit('footstep', { pos: V(0, 0, 0), surface, run: k === 'run' || k === 'sprint', player: true, gait: k }),
  bed: (d) => (d ? DAY : NIGHT).map(([n, v]) => m.loop(n, { vol: v })) };
window.play = async (code, place, bed) => {
  g.emit('next:change', {}); m.space(...SPACE[place]); g.audio.music(null); g.audio.action?.(null); seed = 7; const beds = bed ? K.bed(bed === 'day') : []; await wait(bed ? 1600 : 700); m.space(...SPACE[place]);
  Object.assign(tell, { asked: {}, silent: {}, cut: {}, loud: {}, why: [] }); if (m.lost) m.lost.clear?.(); const marks = [], lim = [], t0 = m.ctx.currentTime; let top = 0; K.mark = (n) => marks.push([n, m.ctx.currentTime]); K.shut = async () => { for (const b of beds) b.stop(0.1); };
  const eye = setInterval(() => { lim.push([m.ctx.currentTime, red.reduction]); top = Math.max(top, (m.all ?? m.ch).filter((c) => c.src && c.end > m.ctx.currentTime).length); }, 10);
  rec = []; take = true; await new Function('K', 'const {g,m,P,at,wait,V,rnd,play,mark,me,tick,man,step,gait}=K;return (async()=>{' + code + '})()')(K); await wait(500); take = false; clearInterval(eye); for (const b of beds) b.stop(0.1); g.npcs.list.length = 0;
  const start = rec[0][0], n = rec.reduce((a, x) => a + x[1].length, 0), all = new Float32Array(n); let i = 0; for (const x of rec) { all.set(x[1], i); i += x[1].length; } const first = start - 64 * 128 / m.ctx.sampleRate, u = new Uint8Array(all.buffer), s = []; for (let k = 0; k < u.length; k += 32768) s.push(String.fromCharCode.apply(null, u.subarray(k, k + 32768)));
  return { b: btoa(s.join('')), marks: marks.map(([n, t]) => [n, t - first]), lim: lim.map(([t, v]) => [t - first, v]), tell, top, gaps: rec.slice(1).filter((x, k) => x[0] - rec[k][0] > 0.21).length, rate: m.ctx.sampleRate };
};
await g.audio.prepare('guns'); const { FIGHT } = await import('/src/audio/sounds.ts'); window.need = () => { const w = [...new Set(FIGHT)].filter((n) => m.has(n)), l = performance.getEntriesByType('resource').filter((e) => w.some((n) => e.name.endsWith('/audio/' + n + '.m4a'))); let b = 0; for (const n of w) { const c = m.clip(n); if (c) b += c.buf.length * c.buf.numberOfChannels * 4; } return l.length + ' of ' + w.length + ' files, ' + (l.reduce((a, e) => a + e.encodedBodySize, 0) / 1048576).toFixed(2) + ' MB, unpacked ' + (b / 1048576).toFixed(0) + ' MB'; }; g.emit('mission:start', { id: g.missions.active, title: '' }); await wait(1500); window.held = () => m.weight; window.fetched = () => performance.getEntriesByType('resource').filter((e) => /[.]m4a/.test(e.name)).map((e) => [e.name.split('/').pop(), e.encodedBodySize]); window.mix = m; document.title = 'ready';
</script>`;

const EMPTY = {
  './ambience': 'export class Ambience{indoor=0;cave=0;snow=0;wet=0;info={};init(){}update(){}}',
  './radio': 'export class Radio{mine={state:"none",name:"",count:0,forget(){}};init(){}update(){}press(){}song(){}off(){}duck(){}choose(){}}',
  './vehicles': 'export class VehicleSounds{update(){}horn(){}hold(){}hasDoor(){return true}}',
};
const bare = {
  name: 'sound-bench',
  enforce: 'pre',
  resolveId(id, by) {
    if (by?.includes('/src/audio/') && EMPTY[id]) return '\0' + id;
  },
  load(id) {
    if (id[0] === '\0' && EMPTY[id.slice(1)]) return EMPTY[id.slice(1)];
  },
  configureServer(s) {
    s.middlewares.use(async (q, r, go) => {
      if (!q.url.startsWith('/sound-bench')) return go();
      r.setHeader('content-type', 'text/html');
      r.end(await s.transformIndexHtml('/sound-bench.html', PAGE));
    });
  },
};

const CRIES = [['seen'], ['flank'], ['near'], ['cover_me', 'covers'], ['close'], ['grenade'], ['run'], ['hold'], ['back'], ['loading', 'load'], ['loading', 'mag'], ['help'], ['down'], ['give_up', 'quit']].map(([c, f]) => [c, 'warn_' + (f ?? c)]);
/** The second kind of man, and the calm sounds of a search, at 12 m. */
const OTHERS = [['seen', 'seen_b'], ['close', 'close_b'], ['who', 'who'], ['search', 'search'], ['clear', 'clear']].map(([c, f]) => [c, 'warn_' + f]);
const SCENES = {
  log: `const [A,B]=${JSON.stringify([+opt('from', 0), +opt('to', 1e9)])},L=log.filter((c)=>c[0]<=B),vec=(o)=>o?.pos?{...o,pos:V(...o.pos)}:(o??{}),loops=new Map(),{action,close}=window.__audio,rank=m.rank;let about=null;
    m.occluded=()=>!!about?.wall;m.his=()=>!!about?.his;m.echo=()=>about?.echo||null;m.rank=(n,x,z,p)=>about&&about.rank!==4?about.rank:p;
    await Promise.all([...new Set(L.filter((c)=>/^(shot|play|own|part|loop)$/.test(c[1])).flatMap((c)=>{const n=c[1]==='loop'?c[2][1]:c[2][0];return [n,n+'_tail',n+'_work',n+'_far'];}))].filter((n)=>m.has(n)).map((n)=>m.load(n)));await m.load('blast_far');
    const see=([x,y,z,a,b,c])=>{g.camera.position.set(x,y,z);g.camera.lookAt(x+a,y+b,z+c);g.camera.updateMatrixWorld();g.player.position.set(x,y-1.6,z);},
      calm={listener:see,space:(a)=>m.space(...a),duck:(a)=>m.duck(...a),cabin:(a)=>m.cabin(...a),mood:([k])=>(mood=k),loop:([q,n,o])=>loops.set(q,{n,o:vec(o)}),set:([q,v])=>{const h=loops.get(q);if(!h)return;h.h?h.h.set(vec(v)):Object.assign(h.o,vec(v));},stop:([q,f])=>{loops.get(q)?.h?.stop(f);loops.delete(q);}};let mood=null;
    let i=0;for(;i<L.length&&L[i][0]<A;i++)calm[L[i][1]]?.(L[i][2]);const go=(l)=>(l.h=m.loop(l.n,l.o));loops.forEach(go);await wait(1500);
    const t0=m.ctx.currentTime;mark('log');for(;i<L.length;i++){const [t,k,a,w]=L[i],ms=(t0+t-A-m.ctx.currentTime)*1000;if(ms>4)await wait(ms);about=w??null;
      if(k==='shot')m.shot(...a);else if(k==='play')m.play(a[0],vec(a[1]));else if(k==='own')close.play(a[0],vec(a[1]));else if(k==='part')close.sound(a[0],a[1]);else if(k==='mood')g.audio.action?.(a[0]);else if(calm[k]){calm[k](a);if(k==='loop')go(loops.get(a[0]));}else m[k]?.(...a);about=null;}
    loops.forEach((l)=>l.h?.stop(.3));m.rank=rank;await wait(400);`,
  shot: `mark('one');for(let i=0;i<6;i++){if(i)mark('one');me();await wait(2600);}mark('burst');for(let i=0;i<12;i++){me();await wait(100);}mark('after');await wait(2200);`,
  kaka: `for(let i=0;i<6;i++){mark('one');play('own_kaka',{pos:at});await wait(2900);}for(const n of ['bolt','clip','dry','draw','away','raise'])for(let i=0;i<3;i++){mark(n);play('own_kaka_'+n);await wait(1300);}for(const n of ['bolt_back','bolt_fwd'])for(let i=0;i<3;i++){mark(n);play(n,{pos:at,vol:.9});await wait(900);}`,
  foe: `for(const d of [10,20,30,60])for(let i=0;i<4;i++){mark('gun '+d+' m');play('gun_auto',{pos:P(d)});await wait(1700);}`,
  men: `for(const d of [5,10,20,25]){for(let i=0;i<10;i++){mark('run '+d+' m');step(0,P(d,.78,0));await wait(330);}await wait(300);}for(const d of [5,10]){for(let i=0;i<8;i++){mark('walk '+d+' m');step(0,P(d,.78,0),false);await wait(500);}}`,
  /* one of his own beside him, against himself */ friend: `for(const d of [2,5,10]){for(let i=0;i<6;i++){const n=man(0,P(d,.78,0));n.foe=false;mark('run '+d+' m');step(0,P(d,.78,0));await wait(330);}await wait(300);}for(let i=0;i<6;i++){mark('himself');gait('run');await wait(330);}`,
  /* --mission=dust and the like: must stay as it was; a mission of part one: none before the fight */ music: `const id=g.missions.active;mark('start');g.emit('mission:start',{id,title:''});await wait(1500);mark('-');g.audio.music('tense');await wait(4000);mark('tense');await wait(4000);mark('-');g.audio.music(null);g.emit('combat:mood',{mood:'search',seen:false,men:2});await wait(3000);mark('search');await wait(3000);mark('-');const T=setInterval(()=>g.emit('combat:mood',{mood:'fight',seen:true,men:2}),300);await wait(4000);mark('fight');await wait(4000);clearInterval(T);mark('-');g.audio.music('quiet');await wait(5000);mark('quiet');await wait(1000);mark('pass');g.emit('mission:pass',{id,title:''});await wait(1200);`,
  calls: `for(const d of [10,20])for(const c of ['seen','flank','who','grenade']){const n=man(0,P(d));mark('call '+d+' m');g.time+=10;g.emit('combat:cry',{by:Object.assign({position:n.position,id:'e'+d},{person:n}),cry:c});await wait(1900);}`,
  hits: `for(let i=0;i<5;i++){mark('hit');tick(false);await wait(700);}for(let i=0;i<5;i++){mark('last');tick(true);await wait(1000);}`,
  gaits: `for(const s of ['asphalt','dirt','rock','wood'])for(const [k,t] of [['crouch',620],['walk',520],['run',330],['sprint',270]]){for(let i=0;i<9;i++){mark(k+' '+s);gait(k,s);await wait(t);}await wait(200);}`,
  hands: `for(const n of ['own_ak_dry','own_ak_out','own_ak_in','own_ak_bolt','own_ak_draw','own_ak_away','own_ak_raise','own_ak_rattle','own_ak_low'])for(let i=0;i<3;i++){mark(n.slice(7));play(n);await wait(1100);}`,
  body: `for(const k of ['vault','climb','land','kneel','slide'])for(const s of ['asphalt','dirt','wood'])for(let i=0;i<2;i++){mark(k+' '+s);g.emit('body:move',{kind:k,pos:V(0,0,0),surface:s,hard:.5});await wait(900);}`,
  things: `for(const [n,d] of [['radio_on',0],['radio_off',0],['car_brake',15],['car_handbrake',15],['lamp_switch',15]])for(let i=0;i<3;i++){mark(n);play(n,d?{pos:P(d)}:{});await wait(1300);}`,
  /* four men in a half circle fire bursts, two of them run, he runs, fires fours and hits */ fight: `let on=true;const E=4,me1=async()=>{while(on){for(let i=0;i<4&&on;i++){me();const d=rnd(12,25);setTimeout(()=>{play(Math.random()<.25?'bullet_body':'bullet_mudbrick',{pos:P(d,rnd(-1,1))});if(Math.random()<.25)tick(false);},d/.7);setTimeout(()=>play('shell',{pos:V(.6,.05,0),vol:.6}),550);await wait(100);}await wait(rnd(700,1200));}},
    foe=async(i,d,a)=>{const n=man(i,P(d,a));while(on){await wait(rnd(300,1500));const p=P(d,a);for(let k=0;k<3+Math.random()*3&&on;k++){play('gun_auto',{pos:p});play(Math.random()<.5?'bullet_mudbrick':'bullet_earth',{pos:P(rnd(1,5),rnd(-3.1,3.1),1)});if(Math.random()<.4)play('bullet_by',{pos:V(rnd(-1,1),1.6,rnd(-1,1))});await wait(100);}}},
    run=async(i,d,a)=>{await wait(rnd(0,330));while(on){step(4+i,P(d,a,0));await wait(rnd(300,360));}},own=async()=>{while(on){gait('run');await wait(rnd(320,340));}},cry=async()=>{while(on){await wait(rnd(1200,2400));const i=Math.floor(rnd(0,E)),n=g.npcs.list[i];g.emit('combat:cry',{by:{position:n.position,id:'e'+i,person:n},cry:['seen','flank','back','who'][Math.floor(rnd(0,4))]});}};
    mark('fight');me1();own();cry();for(let i=0;i<E;i++)foe(i,10+i*4,-1.2+i*.8);for(let i=0;i<4;i++)run(i,8+i*2,-1+i*.6);await wait(20000);on=false;mark('after');await wait(2000);`,
  /* the same fight, and into it every warning of the soldiers at 5, 12 and 25 m, one every 2.2 s. Once with --solo=warn_ and once with --mute=warn_: how far the voices stand above the fight */ warn: `let on=true;const E=4,me1=async()=>{while(on){for(let i=0;i<4&&on;i++){me();setTimeout(()=>play('bullet_mudbrick',{pos:P(rnd(12,25),rnd(-1,1))}),30);await wait(100);}await wait(rnd(700,1200));}},
    foe=async(i,d,a)=>{while(on){await wait(rnd(300,1500));const p=P(d,a);for(let k=0;k<3+Math.random()*3&&on;k++){play('gun_auto',{pos:p});play(Math.random()<.5?'bullet_mudbrick':'bullet_earth',{pos:P(rnd(1,5),rnd(-3.1,3.1),1)});await wait(100);}}};
    await Promise.all([...CRIES,...OTHERS].map(([,f])=>m.load(f)));me1();for(let i=0;i<E;i++)foe(i,10+i*4,-1.2+i*.8);await wait(800);
    for(const [d,L] of [[5,CRIES],[12,CRIES],[25,CRIES],[12,OTHERS]])for(const [c,f] of L){const n=man(0,P(d,.4));mark(f+' '+d+' m');g.emit('combat:call',{by:{position:n.position,id:'w'+d+f,side:'them',person:n},cry:c,text:'x',hot:true,sound:f});await wait(2200);}on=false;mark('after');await wait(800);`.replaceAll('CRIES', JSON.stringify(CRIES)).replaceAll('OTHERS', JSON.stringify(OTHERS)),
  last: `for(let i=0;i<4;i++){me();await wait(100);}tick(true);mark('last');play('quiet');for(let i=0;i<7;i++){if(i===5)mark('quiet');await wait(500);play('shell',{pos:V(1,0,0)});play('gun_auto_far',{pos:P(300)});}mark('later');await wait(1500);`,
  deaf: `const gun=async(n,k)=>{for(let i=0;i<k;i++){mark(n);play('gun_auto',{pos:P(10)});await wait(500);}};await gun('before',4);play('deaf',{vol:4});await gun('dull',5);await wait(1500);await gun('open again',4);`,
};

const R = 44100;
/** K-weighting for 44.1 kHz, then power per sample of both ears. */
function weigh(x, ch, o) {
  const biq = (d, [b0, b1, b2, a1, a2]) => {
    const y = new Float64Array(d.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < d.length; i++) {
      const v = b0 * d[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = d[i];
      y2 = y1;
      y1 = v;
      y[i] = v;
    }
    return y;
  };
  const s1 = (() => {
      const f = 1681.974450955533,
        G = 3.999843853973347,
        Q = 0.7071752369554196,
        K = Math.tan((Math.PI * f) / R),
        Vh = 10 ** (G / 20),
        Vb = Vh ** 0.4996667741545416,
        a = 1 + K / Q + K * K;
      return [(Vh + (Vb * K) / Q + K * K) / a, (2 * (K * K - Vh)) / a, (Vh - (Vb * K) / Q + K * K) / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a];
    })(),
    s2 = (() => {
      const f = 38.13547087602444,
        Q = 0.5003270373238773,
        K = Math.tan((Math.PI * f) / R),
        a = 1 + K / Q + K * K;
      return [1, -2, 1, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a];
    })();
  const p = new Float64Array(x.length / ch + 1);
  for (const c of [o, o + 1]) {
    const d = new Float64Array(x.length / ch);
    for (let i = 0; i < d.length; i++) d[i] = x[i * ch + c];
    const y = biq(biq(d, s1), s2);
    for (let i = 0; i < d.length; i++) p[i + 1] += y[i] * y[i];
  }
  for (let i = 1; i < p.length; i++) p[i] += p[i - 1];
  return p;
}
const dB = (v) => 10 * Math.log10(v + 1e-12),
  lufs = (v) => -0.691 + dB(v),
  mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length),
  one = (v) => (v === null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
/** Loudest tenth of a second between two moments. */ const peak = (p, a, b, w = Math.round(R * 0.1)) => {
    let m = 0;
    for (let i = Math.max(0, Math.round(a * R)); i + w < Math.min(p.length, Math.round(b * R)); i += 44) m = Math.max(m, p[i + w] - p[i]);
    return lufs(m / w);
  },
  flat = (p, a, b) => {
    const i = Math.round(a * R),
      k = Math.min(p.length - 1, Math.round(b * R));
    return lufs((p[k] - p[i]) / (k - i));
  };
/** Shares of the power per band, and how alike left and right are. */
function colour(x, ch, a, b) {
  const s = Math.round(a * R),
    n = Math.min(Math.round((b - a) * R), x.length / ch - s);
  let N = 1;
  while (N < n) N *= 2;
  N = Math.max(N, 16384);
  const re = new Float64Array(N),
    im = new Float64Array(N);
  let lr = 0,
    ll = 0,
    rr = 0;
  for (let i = 0; i < n; i++) {
    const l = x[(s + i) * ch],
      r = x[(s + i) * ch + 1];
    re[i] = (l + r) / 2;
    lr += l * r;
    ll += l * l;
    rr += r * r;
  }
  for (let i = 1, j = 0; i < N; i++) {
    let k = N >> 1;
    for (; j & k; k >>= 1) j ^= k;
    j ^= k;
    if (i < j) {
      const t = re[i];
      re[i] = re[j];
      re[j] = t;
    }
  }
  for (let L = 2; L <= N; L *= 2) {
    const w = (-2 * Math.PI) / L,
      h = L / 2;
    for (let k = 0; k < h; k++) {
      const c = Math.cos(w * k),
        d = Math.sin(w * k);
      for (let i = k; i < N; i += L) {
        const q = i + h,
          tr = re[q] * c - im[q] * d,
          ti = re[q] * d + im[q] * c;
        re[q] = re[i] - tr;
        im[q] = im[i] - ti;
        re[i] += tr;
        im[i] += ti;
      }
    }
  }
  let all = 0,
    low = 0,
    mid = 0,
    top = 0;
  for (let i = 1; i < N / 2; i++) {
    const f = (i * R) / N,
      p = re[i] * re[i] + im[i] * im[i];
    if (f < 20) continue;
    all += p;
    if (f < 200) low += p;
    if (f >= 120 && f < 250) mid += p;
    if (f > 2000) top += p;
  }
  return { low: (100 * low) / (all || 1), mid: (100 * mid) / (all || 1), top: (100 * top) / (all || 1), like: (100 * lr) / Math.sqrt(ll * rr || 1) };
}

const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  plugins: [bare],
  server: { port: 5500 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch(),
  table = [];
try {
  for (const v of versions) {
    const p = await b.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    p.on('console', (m) => {
      if (['error', 'warning'].includes(m.type()) && !/404/.test(m.text())) console.log(v, m.text().slice(0, 200));
    });
    await p.goto(`${srv.resolvedUrls.local[0]}sound-bench?qa&m=${mission}&v=${v}${['solo', 'mute'].map((k) => (opt(k) ? `&${k}=${encodeURIComponent(opt(k))}` : '')).join('')}`);
    await p.waitForFunction('document.title==="ready"', null, { timeout: 90000 });
    if (log) await p.evaluate((l) => (window.log = l), log);
    const files = await p.evaluate('fetched()');
    console.log(
      `${v}: ${files.length} files loaded so far, ${(files.reduce((a, f) => a + f[1], 0) / 1048576).toFixed(2)} MB; a fight needs ${await p.evaluate('need()')}; unpacked ${(await p.evaluate('held()')).toFixed(0)} MB`,
    );
    if (args.includes('--files')) console.log(files.map((f) => f[0].replace('.m4a', '') + ' ' + Math.round(f[1] / 1024)).join(', '));
    const run = async (name, place, bed) => {
      const t0 = Date.now(),
        r = await p.evaluate(([c, pl, bd]) => play(c, pl, bd), [SCENES[name] ?? `mark('bed');await wait(5000);`, place, bed]),
        x = new Float32Array(new Uint8Array(Buffer.from(r.b, 'base64')).buffer);
      return { ...r, b: null, x, secs: (Date.now() - t0) / 1000 };
    };
    const bedRun = await run('bed', 'street', 'night'),
      day = await run('bed', 'street', 'day'),
      floor = {};
    for (const [k, q] of [
      ['night', bedRun],
      ['day', day],
    ])
      floor[k] = flat(weigh(q.x, 4, 0), q.marks[0][1], q.marks[0][1] + 4.5);
    console.log(`${v}: night bed ${one(floor.night)} LUFS, day bed ${one(floor.day)}`);
    for (const place of places)
      for (const name of names) {
        const loud = ['fight', 'last', 'deaf', 'warn'].includes(name),
          r = await run(name, place, loud ? 'night' : null),
          k = weigh(r.x, 4, 0),
          pre = weigh(r.x, 4, 2),
          end = r.x.length / 4 / R,
          G = new Map(),
          low = (a, z) => r.lim.filter(([t]) => t >= a && t < z).map((q) => -q[1]),
          file = `${out}/${name}_${place}_${v}`;
        if (log) console.log(`the first second lies at ${r.marks[0][1].toFixed(3)} s in the file`);
        r.marks.forEach(([n, t], i) => {
          if (!G.has(n)) G.set(n, []);
          G.get(n).push([t, r.marks[i + 1]?.[1] ?? end]);
        });
        for (const [n, l] of G) {
          const L = l.map(([a, z]) => peak(k, a, z)),
            c = l.map(([a, z]) => colour(r.x, 4, a, Math.min(z, a + 1.5))),
            q = low(l[0][0], l.at(-1)[1]).sort((a, b) => a - b),
            clip = (() => {
              let m = 0;
              for (const [a, z] of l)
                for (let i = Math.round(a * R) * 4; i < Math.min(r.x.length, Math.round(z * R) * 4); i += 4)
                  m = Math.max(m, Math.abs(r.x[i]), Math.abs(r.x[i + 1]));
              return 20 * Math.log10(m + 1e-9);
            })();
          const row = {
            v,
            place,
            scene: name,
            what: n,
            n: l.length,
            lufs: one(mean(L)),
            spread: one(Math.max(...L) - Math.min(...L)),
            night: one(mean(L) - floor.night),
            day: one(mean(L) - floor.day),
            low: one(mean(c.map((q) => q.low))),
            mid: one(mean(c.map((q) => q.mid))),
            top: one(mean(c.map((q) => q.top))),
            like: one(mean(c.map((q) => q.like))),
            lim: one(q[Math.floor(q.length / 2)] ?? 0),
            limTop: one(q.at(-1) ?? 0),
            peak: one(clip),
          };
          if (n === 'one')
            row.later = Object.fromEntries(
              [0.2, 0.3, 0.5, 0.8, 1, 1.2, 1.6].map((t) => [t, one(mean(l.map(([a]) => flat(k, a + t, a + t + 0.1))) - floor.night)]),
            );
          table.push(row);
        }
        if (name === 'fight') {
          const sum = (o, f = () => true) =>
              Object.entries(o)
                .filter(([n]) => f(n))
                .reduce((a, [, n]) => a + n, 0),
            S = (n) => /^(step_|run_|foe_step|foe_run)/.test(n),
            Q = (n) => /^(gun_auto|own_ak|foe_ak)$/.test(n);
          table.push({
            v,
            place,
            scene: 'voices',
            asked: sum(r.tell.asked),
            shots: sum(r.tell.asked, Q),
            silentShots: sum(r.tell.silent, Q),
            steps: sum(r.tell.asked, S),
            silentSteps: sum(r.tell.silent, S),
            silent: r.tell.silent,
            cut: r.tell.cut,
            cutWhileLoud: r.tell.loud,
            top: r.top,
            gaps: r.gaps,
          });
        }
        const raw = Buffer.alloc((r.x.length / 4) * 8);
        for (let i = 0; i < r.x.length / 4; i++) {
          raw.writeFloatLE(r.x[i * 4 + before], i * 8);
          raw.writeFloatLE(r.x[i * 4 + before + 1], i * 8 + 4);
        }
        execFileSync(
          'ffmpeg',
          ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(R), '-ac', '2', '-i', '-', ...(mp3 ? ['-b:a', '192k', file + '.mp3'] : [file + '.wav'])],
          { input: raw },
        );
        if (r.gaps) console.log(`${name} ${place} ${v}: ${r.gaps} holes in the recording, this computer was too busy`);
        console.log(`${name} ${place} ${v}: ${r.secs.toFixed(0)} s`);
      }
    await p.close();
  }
} finally {
  await b.close();
  await srv.close();
}
const cols = ['v', 'place', 'what', 'n', 'lufs', 'spread', 'night', 'day', 'low', 'mid', 'top', 'like', 'lim', 'limTop', 'peak'],
  head = ['ver', 'place', 'what', 'n', 'LUFS', 'takes', 'over night', 'over day', '<200 %', '120-250 %', '>2k %', 'L=R %', 'limiter', 'most', 'peak dB'];
const lines = [head, ...table.filter((r) => r.what).map((r) => cols.map((c) => String(r[c] ?? '')))],
  wide = head.map((_, i) => Math.max(...lines.map((l) => l[i].length)));
console.log(lines.map((l) => l.map((c, i) => c.padEnd(wide[i])).join('  ')).join('\n'));
for (const r of table) if (r.later) console.log(`${r.v} ${r.place}: seconds after the shot, dB over the night bed`, JSON.stringify(r.later));
for (const r of table)
  if (r.scene === 'voices') console.log(`${r.v} ${r.place} fight:`, JSON.stringify({ ...r, v: undefined, place: undefined, scene: undefined }));
fs.writeFileSync(`${out}/table.json`, JSON.stringify(table, null, 1));
