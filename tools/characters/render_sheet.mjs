// Contact sheet of the shipped GLBs, rendered by the project's own three.js.
// node render_sheet.mjs <out.png> [clips.png] [name,name]   clips.png: every clip on the hero
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { launch } from '../qa/browser.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const [,, out, clipsOut, only] = process.argv;
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><body><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), A = '/public/assets/characters/'; const W = 220, H = 340;
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true;
const S = new THREE.Scene(); S.background = new THREE.Color(0xb9c6d2); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.set(-2, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; S.add(sun);
const G = new THREE.Mesh(new THREE.CircleGeometry(30, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa89a86, roughness: 1 })); G.receiveShadow = true; S.add(G); const cam = new THREE.PerspectiveCamera(26, W / H, .05, 60);
window.make = async (names, clipSheet) => {
  const anims = (await L.loadAsync(A + 'anims.glb')).animations, clip = n => anims.find(a => a.name === n);
  const tiles = clipSheet ? anims.map(a => [a.name, a.name, .45, 35]) : [['front', 'idle', 0, 0], ['side', 'idle', 0, 90], ['back', 'idle', 0, 180], ['walk', 'walk', .25, 40], ['run', 'run', .22, 60], ['drive', 'drive', 0, 50], ['sit', 'sit_ground', 0, 25], ['face', 'idle', 0, 20, 'face'], ['back of head', 'idle', 0, 205, 'face'], ['LOD1', 'walk', .25, 40, 'lod']];
  const cols = clipSheet ? 8 : tiles.length, rows = clipSheet ? Math.ceil(tiles.length / cols) : names.length; const C = document.createElement('canvas'); C.width = cols * W; C.height = rows * H; const x = C.getContext('2d'); x.font = '13px sans-serif';
  for (let r = 0; r < names.length; r++) {
    const g = {}; for (const k of clipSheet ? ['full'] : ['full', 'lod']) { const o = (await L.loadAsync(A + names[r] + (k === 'lod' ? '_lod1' : '') + '.glb')).scene; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); g[k] = [o, new THREE.AnimationMixer(o)]; }
    tiles.forEach(([lab, c, f, yaw, kind], i) => {
      const [o, mx] = g[kind === 'lod' ? 'lod' : 'full']; S.add(o); mx.stopAllAction(); const a = mx.clipAction(clip(c)); a.play(); mx.setTime(clip(c).duration * f); o.updateMatrixWorld(true);
      const y = yaw * Math.PI / 180, h = o.getObjectByName('Bip01_Head').getWorldPosition(new THREE.Vector3()), t = kind === 'face' ? h.add(new THREE.Vector3(0, .05, 0)) : new THREE.Vector3(0, .88, 0), d = kind === 'face' ? 1.05 : 4.6; cam.position.set(t.x + Math.sin(y) * d, t.y + (kind === 'face' ? .04 : .25), t.z + Math.cos(y) * d); cam.lookAt(t); R.render(S, cam);
      const cx = clipSheet ? i % cols : i, cy = clipSheet ? Math.floor(i / cols) : r; x.drawImage(R.domElement, cx * W, cy * H); x.fillStyle = '#000'; x.fillText(clipSheet ? lab : names[r] + ' ' + lab, cx * W + 7, cy * H + 17); S.remove(o);
    });
  }
  return C.toDataURL('image/png');
}; window.ready = true;
</script>`;
const types = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { s.setHeader('content-type', 'text/html'); return s.end(page); } const f = path.join(root, u); if (!f.startsWith(root + '/') || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s); }).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r)); const b = await launch(); const p = await b.newPage(); p.on('console', m => console.log(m.type(), m.text())); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); p.setDefaultTimeout(300000);
const names = only ? only.split(',') : 'hero elder_man man_a man_b man_c woman_a woman_b woman_c boy looter_a looter_b police'.split(' ');
const save = (f, d) => { fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log('wrote', f); };
save(out, await p.evaluate(n => window.make(n, false), names)); if (clipsOut && clipsOut !== '-') save(clipsOut, await p.evaluate(() => window.make(['hero'], true)));
await b.close(); srv.close(); process.exit(0);
