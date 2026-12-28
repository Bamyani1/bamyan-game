import * as THREE from 'three';
import { twoFaced } from '../../../../core/plain';
import type { Hero } from '../../../../actors/player';
import type { V3 } from '../../../../core/types';
import { el } from '../../../../ui/index';
import { canvasTex } from '../../../life/things';
import type { Run } from '../../../run';
import type { Squad } from '../../guards';
import { V } from '../../noise';
import { blank, canvas } from '../../pieces/paper_look';
import { cries, says } from './act';
import { on, say } from './night';
import { line, type No } from './script';
import { face, shine, upright } from './shots';
import { LIST, SAY } from './patrol_words';
/** Whoever sneaks past them all finds it here, before the lane. */
const DROPPED = { x: -65.5, z: -183.8 };
/** What he says while he reads. */
const READS: No[] = ['6.10', '6.11', '6.12'];
const W = 480,
  H = 692;
/** The ink of the pen that crossed out his name. */
export const PEN = '#2b3f9a';
/** Printed names, a tick behind those they have been to; and at the very bottom his own, crossed out by hand in another ink. */
export function paint(x: CanvasRenderingContext2D, w = W) {
  const f = w / W;
  x.save();
  x.scale(f, f);
  blank(x, W, H, 'yellow', false, 11);
  x.fillStyle = 'rgba(30,22,16,.92)';
  x.font = "800 34px 'Alegreya Sans',sans-serif";
  x.fillText(LIST.head, 40, 66, 400);
  x.fillRect(40, 82, 400, 4);
  const top = 136,
    gap = 62;
  LIST.rows.forEach(([who, been], i) => {
    const last = i === LIST.rows.length - 1,
      y = top + i * gap + (last ? 26 : 0);
    x.fillStyle = 'rgba(30,22,16,.92)';
    x.font = `${last ? 800 : 700} ${last ? 40 : 30}px 'Alegreya Sans',sans-serif`;
    x.fillText(`${i + 1}. ${who}`, 40, y, 350);
    x.strokeStyle = PEN;
    x.lineCap = x.lineJoin = 'round';
    if (been) {
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(402, y - 12);
      x.lineTo(412, y);
      x.lineTo(434, y - 28);
      x.stroke();
    }
    if (!last) return;
    /* one stroke of a pen, and half of one back */ x.lineWidth = 4.5;
    x.beginPath();
    x.moveTo(30, y - 6);
    x.bezierCurveTo(130, y - 20, 240, y - 4, 384, y - 20);
    x.lineTo(250, y - 9);
    x.stroke();
  });
  x.restore();
}
/** What one of them reads from. It falls when he does, and otherwise lies before the lane: nobody gets past it. */
export class List {
  read = false;
  private o: THREE.Mesh;
  private at: V3 | null = null;
  constructor(
    private m: Run,
    private S: Squad,
  ) {
    const g = m.g,
      reader = S.men[1],
      map = canvasTex(240, 346, (x) => paint(x, 240));
    map.userData.own = true;
    this.o = new THREE.Mesh(
      twoFaced(new THREE.PlaneGeometry(0.21, 0.3).rotateX(-Math.PI / 2)),
      new THREE.MeshStandardMaterial({ map, roughness: 0.92, emissive: 0xffe9b0, emissiveMap: map, emissiveIntensity: 0.25 }),
    );
    this.o.visible = false;
    g.scene.add(this.o);
    g.engine.adopt(this.o);
    m.after(() => this.o.removeFromParent());
    let told = false;
    m.each(() => {
      const k = S.men.find((q) => q.n.caught);
      if (k && !told) {
        told = true;
        g.ui.hush();
        m.data.begs = k.n;
        cries(m, '6.8');
        says(m, '6.9');
      }
      if (!this.at && reader.down) this.lies({ x: reader.pos.x + 0.7, z: reader.pos.z + 0.4 });
    }, true);
    g.interact.add({
      id: 'list',
      pos: () => this.at ?? g.player.position,
      r: 3.4,
      label: LIST.take,
      priority: 7,
      enabled: () => !!this.at && !this.read && !S.angry && g.player.state === 'foot',
      run: () => void this.show().catch(() => {}),
    });
    m.after(() => g.interact.remove('list'), true);
  }
  private lies(p: { x: number; z: number }) {
    this.at = on(this.m, p, 0.03);
    this.o.position.copy(this.at);
    this.o.rotation.y = 0.7;
    this.o.visible = true;
  }
  /** Before he goes on he has read it. */
  async find() {
    if (this.read) return;
    const { m } = this,
      g = m.g;
    g.interact.remove('list');
    this.lies(DROPPED);
    const [what, how] = SAY.list;
    await m.use(what, how, () => this.at!, LIST.take, 2.2);
    await this.show();
  }
  private async show() {
    const { m } = this,
      g = m.g,
      e = el('div', '', document.getElementById('ui') ?? document.body);
    this.read = true;
    this.o.visible = false;
    e.style.cssText =
      'position:absolute;right:7%;top:14%;width:41vh;filter:drop-shadow(0 1.2rem 1.6rem rgba(8,5,2,.7));transition:opacity .5s;transform:rotate(1.5deg)';
    const c = canvas(W, H, paint);
    c.style.cssText = 'width:100%;display:block';
    e.append(c);
    const off = () => e.remove();
    m.after(off);
    g.audio.play('paper', { pos: V().copy(g.player.position) });
    g.ui.hush();
    /* who picks it up on the run stands still first, or he runs into the camera */ const him = g.player as unknown as Hero,
      free = () => (him.limit = 1e9);
    him.limit = 0;
    m.after(free, true);
    await m.wait(1.2);
    /* nobody comes while he reads */ const men = this.S.men.filter((k) => !k.down && !k.s.resting);
    for (const k of men) k.s.rest(true);
    try {
      await m.scene(
        READS.map((k, i) =>
          say(line(k), {
            cam: () => face(m, him.crouching ? him : upright(him), { d: 1.35 - i * 0.15, fov: 38 }),
            do: () => !i && shine(m, () => him, 0.4, 0.6),
          }),
        ),
        { stand: 0 },
      );
    } finally {
      free();
      for (const k of men) if (!k.down) k.s.rest(false);
    }
    e.style.opacity = '0';
    void m.wait(0.6).then(off, off);
  }
}
