// A page to turn and zoom the new hero, drawn by the game's own programs in the light of its morning. turn.mjs builds it.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const $ = (id: string) => document.getElementById(id)!;
const FULL = 10.3e6;
let got = 0;
const count = () => { got = Math.min(got, FULL); $('num').textContent = `${(got / 1e6).toFixed(1)} of ${(FULL / 1e6).toFixed(1)} MB`; $('wait').style.setProperty('--p', `${(got / FULL) * 100}%`); };
const plain = window.fetch.bind(window);
/** The models come as text, because where the page lives model files are not handed out to everybody; what has come in is counted. */
window.fetch = async (what, how) => {
  const url = typeof what === 'string' ? what : what instanceof Request ? what.url : what.href;
  if (!/\.(glb|json)$/.test(url)) return plain(what, how);
  const q = await plain(url.endsWith('.glb') ? `${url}.txt` : url); if (!q.ok || !q.body) return q;
  const text = await new Response(q.body.pipeThrough(new TransformStream({ transform(part: Uint8Array, out) { got += part.byteLength; count(); out.enqueue(part); } }))).text();
  if (!url.endsWith('.glb')) return new Response(text);
  const raw = atob(text), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); return new Response(bytes);
};

async function start() {
  const { cam, g, ground, r, scene, sun } = await import('../../qa/morning');
  const { Rig, character } = await import('../../../src/actors/rig'), { scarfUp } = await import('../../../src/actors/jan');
  type Man = InstanceType<typeof Rig>;
  const day = { value: 1 }, toSun = { value: new THREE.Vector3() };
  /** The engine of the game hands its materials the hour of the day, and the hair its shade from a spot nearer to the sun; here it is always morning. */
  const lit = (o: THREE.Object3D) => o.traverse((m) => { for (const k of [(m as THREE.Mesh).material ?? []].flat()) if (!k.userData.day) { k.userData.day = true; const was = k.onBeforeCompile, key = k.customProgramCacheKey.call(k); k.onBeforeCompile = (s, x) => { was.call(k, s, x); s.uniforms.gDay = day; if (/_hair$/.test(k.name)) { s.uniforms.toSun = toSun; s.vertexShader = 'uniform vec3 toSun;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', 'worldPosition.xyz += toSun * 0.035;\n#include <shadowmap_vertex>'); } }; k.customProgramCacheKey = () => key; } });
  const enter = async (name: string) => { const { def, lib } = await character(g, name), o = new Rig(def, lib); if (!o.full.length) throw new Error(`no ${name}`); lit(o.root); scene.add(o.root); return o; };
  const jan = await enter('jan');
  let old: Man | null = null;

  r.domElement.tabIndex = 0; r.domElement.setAttribute('aria-label', 'The hero. Drag to turn, scroll or pinch to zoom.'); document.body.prepend(r.domElement);
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.012;
  const SKY = new THREE.Color(0.5, 0.5, 0.48), dome = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { low: { value: SKY } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec3 d; uniform vec3 low; void main() { float y = max( 0., normalize( d ).y ); gl_FragColor = vec4( mix( low, vec3( .10, .24, .46 ), pow( y, .55 ) ), 1. );\n#include <colorspace_fragment>\n}' }));
  scene.add(dome);
  { const c = document.createElement('canvas'), n = (c.width = c.height = 512), x = c.getContext('2d')!; x.fillStyle = '#b9a78c'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) { const s = 0.6 + Math.random() ** 6 * 7, v = 120 + Math.random() * 90; x.fillStyle = `rgba(${v + 14},${v},${v - 22},.35)`; x.beginPath(); x.ellipse(Math.random() * n, Math.random() * n, s, s * 0.7, Math.random() * 3, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(100); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = ground.material as THREE.MeshStandardMaterial; m.map = t; m.color.set(0xb0a491); m.envMapIntensity = 0.6;
    m.onBeforeCompile = (s) => { s.uniforms.low = { value: SKY }; s.vertexShader = 'varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = position;'); s.fragmentShader = 'varying vec3 vAt; uniform vec3 low;\n' + s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, low, smoothstep( 3., 42., length( vAt ) ) );\n#include <colorspace_fragment>'); }; }

  const o = new OrbitControls(cam, r.domElement); Object.assign(o, { enableDamping: true, dampingFactor: 0.09, enablePan: true, screenSpacePanning: true, minDistance: 0.32, maxDistance: 7, maxPolarAngle: 1.62, zoomSpeed: 0.8, rotateSpeed: 0.7 }); o.listenToKeyEvents(r.domElement);
  /** height of the middle, how much of him fits the picture in metres, and the way round him */
  const VIEWS = { Body: [0.9, 2.05, 0.42], Face: [1.605, 0.42, 0.3], Clothes: [1.13, 1.0, 0.35], Trousers: [0.72, 0.95, 0.25], Back: [0.9, 2.05, 2.75] } as const;
  const MOVES = { Standing: [0, 0], Walking: [1.45, 0], Running: [4.2, 0], Crouching: [0.9, 1] } as const;
  let view: keyof typeof VIEWS = 'Body', move: keyof typeof MOVES = 'Standing', up = false;
  const roomy = () => { const h = innerHeight, bar = $('bar').offsetHeight + 14; return { bar, free: Math.max(0.35, 1 - bar / h) }; };
  /** The strip of buttons and the chosen picture cover a part, so he is moved to the middle of the rest. */
  const frame = () => { const w = innerWidth, h = innerHeight, p = $('pick'), side = p.hidden || w < 621 ? 0 : p.offsetWidth / 2; r.setSize(w, h, false); cam.aspect = w / h; cam.setViewOffset(w, h, -side, roomy().bar / 2, w, h); cam.updateProjectionMatrix(); };
  const look = (v: keyof typeof VIEWS) => {
    const [mid, tall, turn] = VIEWS[v], wide = v === 'Body' || v === 'Back' ? (old ? 2.1 : 1.0) : tall * 0.75, half = Math.tan((cam.fov * Math.PI) / 360), far = Math.max(tall / (2 * half * roomy().free), wide / (2 * half * cam.aspect));
    const low = jan.crouch * 0.42 * (mid / 1.6); o.target.set(jan.root.position.x + (old ? 0.5 : 0) * +(wide > 1.5), mid - low, jan.root.position.z); cam.position.set(Math.sin(turn) * far, 0.06 * far, Math.cos(turn) * far).add(o.target); o.update();
  };
  const press = (box: string, names: readonly string[], is: (n: string) => boolean, go: (n: string) => void) => { const all = names.map((n) => { const b = document.createElement('button'); b.type = 'button'; b.id = n.toLowerCase().replaceAll(' ', '-'); b.textContent = n; b.addEventListener('click', () => { go(n); show(); }); $(box).append(b); return b; }), show = () => all.forEach((b, i) => b.setAttribute('aria-pressed', String(is(names[i])))); show(); return show; };
  const views = press('view', Object.keys(VIEWS), (n) => n === view, (n) => look((view = n as typeof view)));
  o.addEventListener('start', () => { view = '' as typeof view; views(); });
  press('move', Object.keys(MOVES), (n) => n === move, (n) => { move = n as typeof move; });
  press('more', ['Scarf up', 'Old hero', 'Chosen picture'], (n) => (n === 'Scarf up' ? up : n === 'Chosen picture' ? !$('pick').hidden : !!old?.root.visible), (n) => {
    if (n === 'Scarf up') scarfUp(jan.full, (up = !up));
    else if (n === 'Chosen picture') { const i = $('pick').querySelector('img')!; $('pick').hidden = !$('pick').hidden; i.addEventListener('load', frame, { once: true }); if (!i.src) i.src = './picked.jpg'; frame(); }
    else if (old) { scene.remove(old.root); old.dispose(); old = null; look((view = 'Body')); views(); }
    else { const b = $('old-hero'); b.textContent = 'Loading'; void enter('hero').then((m) => { old = m; b.setAttribute('aria-pressed', 'true'); look((view = 'Body')); views(); }).finally(() => { b.textContent = 'Old hero'; }); }
  });
  const slide = $('sun') as HTMLInputElement, shine = () => { const a = (+slide.value * Math.PI) / 180, p = jan.root.position; sun.position.set(p.x + Math.sin(a) * 6.4, 7, p.z + Math.cos(a) * 6.4); sun.target.position.set(p.x, 0.8, p.z); toSun.value.subVectors(sun.position, sun.target.position).normalize(); };
  let speed = 0, last = performance.now();
  const step = (dt: number) => {
    const [v, low] = MOVES[move], was = jan.root.position.z; speed += Math.max(-6 * dt, Math.min(4 * dt, v - speed)); jan.crouch += Math.max(-3 * dt, Math.min(3 * dt, low - jan.crouch));
    jan.speed = speed; jan.root.position.z += speed * dt; jan.update(dt); jan.root.updateMatrixWorld(true);
    if (old) { old.speed = speed; old.crouch = jan.crouch; old.root.position.set(1.0, 0, jan.root.position.z); old.phase = jan.phase; old.update(dt); old.root.updateMatrixWorld(true); }
    const by = jan.root.position.z - was; o.target.z += by; cam.position.z += by; ground.position.z = Math.round(jan.root.position.z / 2) * 2; dome.position.copy(jan.root.position); shine();
  };
  const draw = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); o.update(); r.render(scene, cam); requestAnimationFrame(draw); };
  for (let i = 0; i < 40; i++) step(1 / 30);
  $('bar').hidden = false; frame(); look('Body'); addEventListener('resize', frame);
  await r.compileAsync(scene, cam); r.render(scene, cam); $('wait').hidden = true;
  if (!location.hash.includes('still')) requestAnimationFrame((t) => { last = t; draw(t); });
  Object.assign(window, { __turn: { step, cam, o, r, scene, jan, draw: () => { o.update(); r.render(scene, cam); } } }); document.documentElement.dataset.ready = '1';
}
start().catch((e) => { console.error(e); $('say').textContent = 'The hero could not be loaded'; $('num').textContent = `Reload the page to try again. (${(e as Error).message})`; });
