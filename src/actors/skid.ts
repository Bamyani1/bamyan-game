import type { Library, Rig } from './rig';
import { get } from '../core/get';
/** Out of a sprint down onto one hip and on over the ground, feet first. The hero moves the body (player.ts); here are the pace, the clips and how low he is. */
const BODY = [
    'Pelvis',
    'Spine',
    'Spine1',
    'Spine2',
    'Neck',
    'Head',
    ...['L', 'R'].flatMap((s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map((b) => `${s}_${b}`)),
  ],
  PARTS = ['slide_in', 'slide_go', 'slide_out'],
  /** m/s: at most, and where it ends */ TOP = 7.4,
  END = 2.4,
  /** m/s² the ground takes */ GRIP = 5.2,
  LONGEST = 1.7,
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Puts the clips of a file of tools/characters/slide.py or swim.py into the library; `loops`: the numbers of those that go round. */
export async function clips(lib: Library, file: string, parts: string[], loops: number[]) {
  if (lib.clips.has(parts[0])) return;
  const r = await get(`${import.meta.env.BASE_URL}assets/characters/${file}`).catch(() => null);
  if (!r?.ok) return;
  const D = new Int16Array(await r.arrayBuffer()),
    m = D[1],
    B = lib.names.length,
    row = m * 4 + 3,
    idle = lib.get('idle').q.subarray(0, B * 4),
    to = BODY.map((k) => lib.names.findIndex((x) => x.replace(/^Bip01[_ ]/, '') === k));
  if (m !== BODY.length || to.includes(-1)) return;
  let at = 2 + parts.length;
  parts.forEach((name, i) => {
    const n = D[2 + i],
      q = new Float32Array(n * B * 4),
      p = new Float32Array(n * 3);
    for (let f = 0; f < n; f++, at += row) {
      q.set(idle, f * B * 4);
      to.forEach((b, j) => {
        for (let k = 0; k < 4; k++) q[(f * B + b) * 4 + k] = D[at + j * 4 + k] / 32767;
      });
      for (let k = 0; k < 3; k++) p[f * 3 + k] = D[at + m * 4 + k] / 1e4;
    }
    lib.clips.set(name, { name, dur: (n - 1) / 30, n, loop: loops.includes(i), q, p, speed: 0, cycles: 1, phase: 0 });
  });
}
/** The slide. */ export const slides = (lib: Library) => clips(lib, 'slide.bin', PARTS, [1]);

export class Skid {
  on = false;
  /** the way he slides, and how fast */ x = 0;
  z = 0;
  v = 0;
  /** 0..1 down on the ground, for the view */ low = 0;
  private t = 0;
  private loop = false;
  go(r: Rig, x: number, z: number, v: number) {
    this.on = true;
    this.loop = false;
    this.t = 0;
    this.x = x;
    this.z = z;
    this.v = Math.min(TOP, Math.max(v, 5) + 1);
    void r.play('slide_in', { from: 0.07, speed: 1.35, fade: 0.13, hold: true });
  }
  /** One step of the body: `slope` rises ahead, `real` is how fast he gets on. False: he has come to a stop, at a wall for example. */
  step(dt: number, slope: number, real: number) {
    this.t += dt;
    this.v -= Math.max(0.8, GRIP + 7 * clamp(slope, -0.6, 0.6)) * dt;
    return this.v > END && this.t < LONGEST && !(this.t > 0.2 && real < this.v * 0.4);
  }
  /** One picture. */
  show(dt: number, r: Rig) {
    this.low = clamp(this.low + (this.on ? dt / 0.24 : -dt / 0.3));
    if (this.on && !this.loop && this.t > 0.52) {
      this.loop = true;
      void r.play('slide_go', { loop: true, fade: 0.12 });
    }
  }
  /** `up`: onto his feet and on; false: he stays down behind whatever he has reached; null: something else moves him now. */
  end(r: Rig | null, up: boolean | null) {
    if (!this.on) return;
    this.on = false;
    if (up === null) return r?.stop(false, 0.2);
    /* staying low he gets his feet under him the same way, and no further */ void r?.play(
      'slide_out',
      up ? { speed: 1.25, fade: 0.08, fadeOut: 0.2 } : { speed: 1.1, fade: 0.1, to: 0.36, fadeOut: 0.24 },
    );
  }
}
