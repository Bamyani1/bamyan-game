import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hero } from '../../../../actors/player';
import type { V3 } from '../../../../core/types';
import { mesh, once, std } from '../../../life/things';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
import { kept, type P2 } from './common';
import { spread } from './props';
import { say } from './say';
import { SEARCH } from './track_words';
import { runs, work } from './work';
/** Nets laid out for Gorgak across the way, each on a cord with small bells between two pegs. */
const /** half of the whole width, and of the net, metres */ HALF = 3.1,
  NET = 1.35,
  /** he touches the cord, or the net */ CORD = 0.32,
  /** at a walk he sees it from here */ SEES = 3.4,
  /** the bells reach so far, and it rings no more than once in so many seconds */ RINGS = 70,
  AGAIN = 7,
  /** his foot hangs in it, seconds */ TANGLED = 2.4,
  CUTS = 2.5,
  HIGH = 0.3;
const cordMat = once(() => std(0x8d8468, 1)),
  wood = once(() => std(0x6d5339, 0.95)),
  brass = once(() => new THREE.MeshStandardMaterial({ color: 0xb98a3c, roughness: 0.38, metalness: 0.85 }));
const bell = once(
  () =>
    mergeGeometries([
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.014, -0.002],
          [0.024, -0.014],
          [0.028, -0.036],
          [0.037, -0.052],
          [0.033, -0.052],
          [0.024, -0.034],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        14,
      ),
      new THREE.SphereGeometry(0.009, 8, 6).translate(0, -0.053, 0),
      new THREE.TorusGeometry(0.008, 0.0025, 5, 10).translate(0, 0.007, 0),
    ])!,
);
interface Snare {
  at: P2 & { yaw: number };
  o: THREE.Group;
  cords: THREE.Object3D;
  net: THREE.Object3D;
  bells: THREE.Object3D[];
  cut: boolean;
  seen: boolean;
  rung: number;
}
export class Snares {
  list: Snare[] = [];
  /** no mark over them just now */ quiet = false;
  /** when one rang last */ last = -99;
  private met = false;
  private marked: Snare | null = null;
  constructor(
    private m: Run,
    places: (P2 & { yaw: number })[],
    /** a bell has rung here */ private onRing: (at: V3, far: number) => void,
  ) {
    places.forEach((p, i) => this.lay(p, i));
    m.each((dt) => this.update(dt));
  }
  private lay(at: P2 & { yaw: number }, i: number) {
    const m = this.m,
      g = m.g,
      W = g.world,
      y0 = W.heightAt(at.x, at.z),
      s = Math.sin(at.yaw),
      c = Math.cos(at.yaw),
      /* x across the way, y above the ground there */ P = (x: number, y: number, z = 0) => V(x, W.heightAt(at.x + c * x + s * z, at.z - s * x + c * z) - y0 + y, z),
      o = new THREE.Group(),
      net = spread(NET),
      cords = new THREE.Group(),
      bells: THREE.Object3D[] = [];
    o.position.set(at.x, y0, at.z);
    o.rotation.y = at.yaw;
    /* it lies on the slope as it is */ const q = net.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < q.count; k++) q.setY(k, q.getY(k) + P(q.getX(k), 0.02, q.getZ(k)).y);
    q.needsUpdate = true;
    net.geometry.computeVertexNormals();
    o.add(net, cords);
    for (const side of [-1, 1]) {
      const peg = mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.5, 7), wood(), 0, 0, 0, o);
      peg.position.copy(P(side * HALF, 0.17));
      peg.rotation.z = -side * 0.12;
      const way = new THREE.CatmullRomCurve3([P(side * HALF, HIGH + 0.05), P(side * 2.55, HIGH - 0.05), P(side * 1.95, HIGH - 0.1), P(side * NET, 0.03)]);
      mesh(new THREE.TubeGeometry(way, 22, 0.007, 5), cordMat(), 0, 0, 0, cords);
      for (const k of [0.25, 0.55]) {
        const b = mesh(bell(), brass(), 0, 0, 0, cords);
        b.position.copy(way.getPoint(k)).y -= 0.012;
        bells.push(b);
      }
    }
    g.scene.add(o);
    g.engine.adopt(o);
    m.after(() => o.removeFromParent());
    const S: Snare = { at, o, cords, net, bells, cut: false, seen: false, rung: -99 };
    this.list.push(S);
    /* his hands go to the cord on the side where he stands */ let hand = V();
    const cord = () => {
      const x = this.local(S).x,
        k = Math.sign(x || 1) * Math.min(2.6, Math.max(1.75, Math.abs(x)));
      if (!m.data.kneels) hand = o.localToWorld(P(k, HIGH - 0.1));
      return hand;
    };
    let snip = 0;
    void work(m, {
      id: 'net' + i,
      at: cord,
      r: 1.5,
      label: SEARCH.cut,
      name: SEARCH.net,
      secs: CUTS,
      off: 0.7,
      when: () => S.seen && !S.cut && g.time - S.rung > 1,
      hands: (r, k, t, p) => {
        for (const j of [0, 1]) {
          const h = r.palms[j],
            a = j ? -1 : 1;
          h.p.set(p.x + a * 0.09, p.y + 0.02 + (j ? 0.025 * Math.sin(t * 9) : 0), p.z - 0.05 + (j ? 0.03 * Math.sin(t * 9 + 1) : 0));
          h.f.set(-a * 0.55, -0.35, 0.75).normalize();
          h.n.set(-a * 0.5, -0.8, -0.2).normalize();
          h.grip = 0.92;
        }
        if (t - snip > 0.8) {
          snip = t;
          g.audio.play('net_cut', { pos: hand, vol: 0.5 + 0.3 * k });
        }
      },
    })
      .then(() => this.cut(S))
      .catch(() => {});
  }
  /** Where he stands, seen from the net. */
  private local(s: Snare) {
    const p = this.m.g.player.position,
      x = p.x - s.at.x,
      z = p.z - s.at.z,
      a = Math.sin(s.at.yaw),
      b = Math.cos(s.at.yaw);
    return { x: x * b - z * a, z: x * a + z * b };
  }
  private cut(s: Snare) {
    s.cut = true;
    s.cords.visible = false;
    /* what is left of it lies in a heap */ s.net.scale.set(0.42, 1, 0.55);
    s.net.position.set(0.5, 0.03, 0.2);
    this.m.g.audio.play('cloth', { pos: s.o.position, vol: 0.5 });
    const k = kept(this.m);
    k.cut++;
    if (k.cut === 1) say(this.m, 'm3-58');
  }
  private ring(s: Snare) {
    const g = this.m.g,
      P = g.player as unknown as Hero;
    /* his foot is in the meshes */ P.limit = 0.7;
    const loose = () => (P.limit = 1e9);
    void this.m.wait(TANGLED).then(loose, loose);
    s.rung = this.last = g.time;
    void (async () => {
      for (const vol of [1, 0.8, 0.5]) {
        g.audio.play('bell_net', { pos: s.o.position, vol });
        await this.m.wait(0.55);
      }
    })().catch(() => {});
    this.onRing(s.o.position, RINGS);
  }
  private update(dt: number) {
    const m = this.m,
      g = m.g,
      P = g.player;
    let mark: Snare | null = null;
    for (const s of this.list) {
      const since = g.time - s.rung;
      s.bells.forEach((b, i) => (b.rotation.x = since < 3 ? 0.8 * Math.exp(-since * 1.4) * Math.sin(since * 23 + i * 2) : 0.05 * Math.sin(g.time * 1.3 + i)));
      if (s.cut || !dt || P.state !== 'foot') continue;
      const { x, z } = this.local(s),
        d = flat(P.position, s.at);
      if (since > AGAIN && !m.data.kneels && ((Math.abs(x) < HALF && Math.abs(z) < CORD) || d < NET)) this.ring(s);
      /* whoever runs sees it only when it rings */ if (Math.abs(z) < SEES && Math.abs(x) < HALF + 1.5 && !runs(m)) {
        if (!this.met) say(m, 'm3-57', { now: true });
        this.met = s.seen = true;
      }
      if (s.seen && d < 9 && !this.quiet) mark = s;
    }
    if (mark === this.marked) return;
    this.marked = mark;
    if (mark) m.mark('net', V().copy(mark.o.position), 'enemy', SEARCH.net, 'small');
    else g.ui.unmark('net');
  }
}
