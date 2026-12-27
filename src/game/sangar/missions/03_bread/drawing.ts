import * as THREE from 'three';
import { twoFaced } from '../../../../core/plain';
import { el } from '../../../../ui/index';
import { canvasTex } from '../../../life/things';
import type { Run } from '../../../run';
import { blank, canvas } from '../../pieces/paper_look';
import { PEN } from '../01_night/list';
/** The paper that the men show him: a wolf, drawn by hand with the same blue pen that crossed out his name. */
type X = CanvasRenderingContext2D;
type P = [x: number, y: number];
const W = 640,
  H = 520;
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** back, tail, hind leg, belly, forelegs, throat, head: once round him, he looks to the left */ const BODY: P[][] = [
    /* ears and back */ [[178, 128], [190, 96], [204, 74], [214, 100], [220, 128]],
    [[214, 100], [228, 80], [240, 104], [246, 140]],
    [[246, 140], [276, 160], [306, 164], [350, 172], [400, 172], [440, 178], [470, 198], [488, 222]],
    /* tail */ [[486, 218], [516, 240], [536, 280], [540, 326], [528, 362], [516, 336], [502, 300], [486, 276]],
    /* hind legs */ [[486, 276], [482, 306], [496, 340], [492, 376], [484, 418], [462, 420], [456, 412], [466, 402], [468, 372], [456, 344], [430, 318], [414, 292]],
    [[446, 330], [438, 356], [446, 380], [436, 414], [414, 416], [410, 408], [420, 400], [420, 376], [406, 344], [398, 296]],
    /* belly */ [[414, 292], [380, 294], [340, 300], [306, 304]],
    /* forelegs */ [[316, 300], [312, 340], [314, 380], [308, 416], [284, 420], [278, 412], [292, 402], [290, 366], [282, 320], [270, 282]],
    [[282, 322], [270, 350], [268, 384], [262, 408], [240, 412], [234, 404], [248, 394], [248, 356], [246, 316], [238, 280]],
    /* chest and throat */ [[240, 290], [222, 262], [214, 232], [206, 208]],
    /* jaw, nose, brow */ [[206, 208], [180, 206], [152, 200], [130, 194], [118, 184]],
    [[118, 184], [110, 174], [116, 164], [134, 160], [152, 152], [164, 136], [178, 128]],
  ],
  /** strokes of fur: from, to, how many, how long, which way */ FUR: [P, P, number, number, number][] = [
    [[250, 160], [480, 204], 46, 24, 0.5],
    [[262, 188], [470, 232], 44, 26, 0.62],
    [[300, 292], [410, 286], 20, 18, 0.35],
    [[222, 176], [250, 272], 26, 26, 1.15],
    [[250, 196], [276, 282], 24, 26, 1.1],
    [[420, 224], [476, 300], 26, 24, 1.05],
    [[506, 246], [530, 350], 28, 22, 1.35],
    [[470, 314], [484, 400], 12, 12, 1.4],
    [[292, 314], [300, 398], 12, 11, 1.4],
    [[196, 150], [226, 196], 14, 16, 0.9],
  ];
function curve(x: X, l: P[], off: () => number) {
  const q = l.map(([a, b]): P => [a + off(), b + off()]);
  x.beginPath();
  x.moveTo(...q[0]);
  for (let i = 0; i < q.length - 1; i++) {
    const a = q[Math.max(0, i - 1)],
      b = q[i],
      c = q[i + 1],
      d = q[Math.min(q.length - 1, i + 2)];
    x.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c);
  }
  x.stroke();
}
export function wolf(x: X, w = W) {
  const f = w / W,
    r = dice(4711),
    o = (k: number) => () => (r() - 0.5) * k;
  x.save();
  x.scale(f, f);
  blank(x, W, H, 'yellow', false, 23);
  x.strokeStyle = x.fillStyle = PEN;
  x.lineCap = x.lineJoin = 'round';
  /* gone over twice, as one does with a pen that won't write */ for (const [wide, k] of [
    [4.2, 1.5],
    [2, 7],
  ]) {
    x.lineWidth = wide;
    for (const l of BODY) curve(x, l, o(k));
  }
  for (const [a, b, n, len, way] of FUR)
    for (let i = 0; i < n; i++) {
      const t = (i + r()) / n,
        u = a[0] + (b[0] - a[0]) * t + o(16)(),
        v = a[1] + (b[1] - a[1]) * t + o(16)(),
        y = way + o(0.4)(),
        l = len * (0.6 + 0.6 * r());
      x.lineWidth = 1.3 + 1.1 * r();
      curve(
        x,
        [
          [u, v],
          [u + Math.cos(y) * l * 0.5, v + Math.sin(y) * l * 0.5 - 2],
          [u + Math.cos(y) * l, v + Math.sin(y) * l],
        ],
        () => 0,
      );
    }
  /* nose, mouth, eye */ x.beginPath();
  x.ellipse(116, 172, 9, 8, -0.3, 0, 7);
  x.fill();
  x.lineWidth = 3;
  curve(x, [[120, 188], [142, 190], [164, 186], [176, 178]], o(1));
  x.beginPath();
  x.ellipse(172, 150, 7, 4.6, 0.5, 0, 7);
  x.fill();
  x.restore();
}
/** Big before him for as long as `until` takes; the lantern lights it from above. */
export async function shown(m: Run, until: Promise<unknown>) {
  const g = m.g,
    e = el('div', '', document.getElementById('ui') ?? document.body),
    c = canvas(W * 2, H * 2, (x) => wolf(x, W * 2)),
    l = el('div', '', e);
  e.style.cssText =
    'position:absolute;right:5%;top:12%;width:min(62vh,46vw);opacity:0;filter:drop-shadow(0 1.2rem 1.6rem rgba(8,5,2,.7));transition:opacity .35s;transform:rotate(-2deg)';
  c.style.cssText = 'width:100%;display:block';
  l.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 30% 12%,rgba(255,206,120,.34),rgba(60,34,10,.05) 48%,rgba(24,14,6,.42));mix-blend-mode:multiply';
  e.prepend(c);
  const off = () => e.remove();
  m.after(off);
  g.audio.play('paper', { pos: g.player.position });
  requestAnimationFrame(() => (e.style.opacity = '1'));
  await until;
  e.style.opacity = '0';
  void m.wait(0.5).then(off, off);
}
/** The same paper as a thing, to hold in a hand. Its picture looks along +z, its upper edge is up. */
export function sheet() {
  const map = canvasTex(320, 260, (x) => wolf(x, 320));
  map.userData.own = true;
  return new THREE.Mesh(
    twoFaced(new THREE.PlaneGeometry(0.3, 0.244)),
    new THREE.MeshStandardMaterial({ map, roughness: 0.92, emissive: 0xffe9b0, emissiveMap: map, emissiveIntensity: 0.22 }),
  );
}
