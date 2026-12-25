import type { Game, V3 } from '../core/types';
import { Glow, TONES } from '../game/sangar/glow';
import type { Gun, Landed } from './types';
/** Light, dust and holes. For now only lines and sparks of light; the finished ones come in this file with the same calls. */
export class Fx {
  private glow: Glow | null = null; private lines: { a: V3; b: V3; t: number }[] = []; private dots: { p: V3; r: number; t: number }[] = [];
  constructor(private g: Game) {}
  /** What it draws, once, while the game loads. */ warm(): Promise<import('three').Object3D[]> { return Promise.resolve([]); }
  /** Light and smoke at a barrel. `own`: the gun of the player, close to the camera. */
  flash(at: V3, _dir: V3, gun?: Partial<Gun>, own = false) { this.dots.push({ p: at.clone(), r: (own ? 0.1 : 0.16) * (1 + (gun?.kick?.push ?? 1) * 0.25), t: 0.045 }); }
  /** The line of light of a bullet, flying at `speed`. */
  trace(from: V3, to: V3, _speed = 800, _own = false) { this.lines.push({ a: from.clone(), b: to.clone(), t: 0.06 }); }
  /** Where it lands: dust, chips and a hole in that stuff; on a body a puff out of the cloth, never blood. */
  land(l: Landed, _dir: V3, _power = 1) { if (l.stuff) this.dots.push({ p: l.at.clone(), r: 0.12, t: 0.08 }); }
  /** An empty case out of the breech. */ shell(_at: V3, _vel: V3, _kind: Gun['kind']) {}
  burst(at: V3, radius: number) { this.dots.push({ p: at.clone(), r: radius * 0.5, t: 0.16 }); }
  update(dt: number) {
    for (const l of [this.lines, this.dots]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].t -= dt) <= 0) l.splice(i, 1); if (!this.lines.length && !this.dots.length) { if (this.glow) this.glow.mesh.visible = false; return; }
    if (!this.glow) { this.glow = new Glow(this.g); this.g.engine.adopt(this.glow.mesh); } if (!this.glow.mesh.parent) this.g.scene.add(this.glow.mesh); const l = this.glow; l.begin(); for (const t of this.lines) l.streak(t.a, t.b, 0.012, TONES.fire, t.t * 6); for (const d of this.dots) l.flash(d.p, d.r, TONES.fire, d.t * 10, 6, d.p.x * 7); l.end();
  }
}
