import * as THREE from 'three';
import type { Person } from '../../../actors/person';
import type { Pair } from '../../../core/read';
import type { Game, Vehicle } from '../../../core/types';
import { combat } from '../../../combat';
import { soldier } from '../../../combat/soldier';
import { Lorry } from './train_lorry';
import { Climber } from './train_ladder';
import { BRAKE, FLOOR, HATCH, HOOK, type Kind, PLATFORM, roofY } from './train_look';
import { TrainSound } from './train_sound';
import { Train } from './train';
/** A train on an empty plain to try out all that the mission with the last carriage needs; `?qa&train` in the address opens it. `train=roof`, `inside`, `hook`, `truck`, `fight` begins there. */
const KINDS: Kind[] = ['engine', 'covered', 'covered', 'flat', 'covered', 'open', 'covered', 'flat', 'covered', 'last'], AT = { x: 0, y: 900, z: 0 }, FAST = 12.5, SLOW = 2.4;
const HELP: Record<string, [Pair, Pair]> = {
  start: [['On the train', 'سر ریل'], ['Walk, jump, climb the ladders with {E}. The gaps between the carriages can be jumped.', 'راه برو، خیز بزن، با {E} از زینه‌ها بالا شو. از میان واگون‌ها می‌توانی خیز بزنی.']],
  hook: [['The hook', 'چنگک'], ['It opens only when the carriages push together. That is when the train brakes a little.', 'چنگک تنها وقتی باز می‌شود که واگون‌ها به هم بخورند. وقتی ریل کمی برک می‌کند، به هم می‌خورند.']],
  brake: [['The carriage rolls alone', 'واگون تنها می‌رود'], ['Turn the wheel of the hand brake to stop it.', 'چرخ برک دستی را تاب بده تا ایستاد شود.']],
};
const PULL: Pair = ['Pull the hook', 'چنگک را بکش'], TIGHT: Pair = ['It does not move. Wait until the carriages push together.', 'شور نمی‌خورد. صبر کن تا واگون‌ها به هم بخورند.'], TURN: Pair = ['Turn the brake', 'برک را تاب بده'], LOOSE: Pair = ['Let go of the brake', 'برک را رها کن'], OPEN: Pair = ['The hook is open!', 'چنگک باز شد!'];

export class TrainRoom {
  climber!: Climber; private sound: TrainSound; private off: (() => void)[] = []; private men: Person[] = []; /** all other vehicles are sent away */ cars = new Set<Vehicle>(); private wait = 0; private next = 9; /** the driver brakes for a moment now and then, so that the hook can be tried */ signs = true; private back: THREE.Vector3 | null = null; private saved = 0; private fell = 0;
  private constructor(readonly g: Game, readonly train: Train) { this.sound = new TrainSound(g, train); }
  static async open(g: Game, where = '') {
    const w = g.world, h0 = w.heightAt.bind(w), s0 = w.surfaceAt.bind(w), X = AT.x, Y = AT.y; w.heightAt = () => Y; w.surfaceAt = (x: number) => (Math.abs(x - X) < 2.7 ? 'gravel' : 'dirt'); const wet = w.wetAt.bind(w); w.wetAt = () => 0;
    const train = await Train.make(g, KINDS, X, Y, AT.z, { speed: FAST, at: 1000 }), room = new TrainRoom(g, train); const hid = g.scene.children.filter((o) => o.visible && /^(terrain|far|ground|nature|trees|town|heritage|valley|valleys|water|river|amir|birds)/.test(o.name)); for (const o of hid) o.visible = false;
    room.off.push(() => { w.heightAt = h0; w.surfaceAt = s0; w.wetAt = wet; for (const o of hid) o.visible = true; g.npcs.setAmbient(0.8); g.vehicles.setTraffic(0.6); }); g.npcs.setAmbient(0); g.vehicles.setTraffic(0); for (const n of [...g.npcs.list]) n.remove(); g.ui.reset(); g.ui.chart(false); g.ui.way(false); room.start(where); return room;
  }
  private start(where: string) {
    const g = this.g, T = this.train, W = combat(g), last = T.last, c = (this.climber = new Climber(g, T)); let had: typeof W.guns.now = null; c.stow = (on) => { if (on) { had = W.guns.now; if (had) W.guns.draw(null); } else if (had) { W.guns.draw(had); had = null; } };
    const put = (x: number, y: number, z: number, yaw = 0) => { const p = last.out(x, y, z); T.hold(last); g.player.teleport(p.x, p.z, yaw, p.y); (g.player.camera as unknown as { reset(y: number): void }).reset(yaw); this.back = null; };
    if (where === 'inside') put(-0.6, FLOOR, 2.6); else if (where === 'hook') put(-0.2, FLOOR, PLATFORM - 0.35); else put(0, roofY(0), -3); if (where === 'truck') this.truck();
    const step = (dt: number) => this.update(dt); W.also.add(step); this.off.push(() => W.also.delete(step)); this.hook(); this.brake(); void W.guns.give('ak').then(() => { for (const q of W.guns.own) q.spare = 600; }); g.ui.toast(...HELP.start); if (where === 'fight') void this.fight();
    T.news.fell = () => { this.fell = 0.01; g.audio.play?.('body_fall', { pos: g.player.position }); }; this.off.push(g.on('player:damage', () => { const P = T.hero(); if (P.health > 18 || P.state === 'dead') return; P.health = 18; if (!this.busy) void this.again(); }));
  }
  lorry: Lorry | null = null;
  /** On the bed of a truck, the train at walking speed; when he has jumped over, it takes up speed again. */
  truck() { const T = this.train, w = T.wagons[T.wagons.length - 2], l = w.ladders.find((q) => q.id === 'left')!, o = (this.lorry = Lorry.start(this.g, T, this.climber, w, l)); this.cars.add(o.car as unknown as Vehicle); this.signs = false; for (const q of T.wagons) q.v = SLOW; T.want = SLOW; T.hold(w); o.car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.ride(); o.jumped = (ok) => { if (ok) { T.want = FAST; this.signs = true; this.wait = -12; } }; }
  /** Men with guns on the roofs, behind the load and in the open wagon. */
  async fight(spots: [number, number, number][] = [[7, 0, -3.6], [7, -0.9, 0.7], [5, -0.6, -3.2], [5, 0.7, 2.3], [6, 0, 2]]) {
    const g = this.g, T = this.train; await Promise.all(spots.map(async ([i, x, z], k) => { const w = T.wagons[i], y = w.kind === 'covered' ? roofY(x) : FLOOR, p = w.out(x, y, z), n = (await g.npcs.spawn({ model: k % 2 ? 'looter_b' : 'looter_a', id: 'train' + k, x: p.x, z: p.z, y: p.y, yaw: Math.PI, story: true })) as unknown as Person; n.position.copy(p); T.crew.add(n); this.men.push(n); const near = 5.6; soldier(g, n, { side: 'them', gun: k % 3 ? 'ak' : 'mp5', post: { x: p.x, z: p.z, r: near } } as never); }));
  }
  private hook() {
    const g = this.g, T = this.train, items: string[] = []; for (const w of T.wagons.slice(2)) { const id = 'hook' + w.i, p = new THREE.Vector3(); items.push(id); g.interact.add({ id, pos: () => w.out(HOOK.x, 1.95, HOOK.z, p), r: 1.05, label: PULL, priority: 3, enabled: () => w.held && !this.climber.on && T.faces({ x: T.x + HOOK.x, z: w.z + HOOK.z + 0.4 }), run: () => { const before = T.wagons[w.i - 1]; if (T.unhook(before)) { g.audio.play?.('train_hook', { pos: p }); g.ui.toast(OPEN, HELP.brake[1]); T.want = Math.max(T.want, FAST); this.signs = false; } else { g.audio.play?.('train_tight', { pos: p }); g.ui.remark('Jan Mohsen', TIGHT); } } }); } this.off.push(() => items.forEach((i) => g.interact.remove(i)));
  }
  private brake() {
    const g = this.g, T = this.train, items: string[] = []; for (const w of T.wagons.slice(2)) for (const on of [true, false]) { const id = `brake${w.i}${on}`, p = new THREE.Vector3(); items.push(id); g.interact.add({ id, pos: () => w.out(BRAKE.x, BRAKE.y - 0.2, BRAKE.z, p), r: 1.05, label: on ? TURN : LOOSE, priority: 1, enabled: () => !this.climber.on && T.faces({ x: T.x + BRAKE.x, z: w.z + BRAKE.z }) && (on ? w.hand < 0.99 : w.hand >= 0.99), run: () => { w.hand = on ? Math.min(1, w.hand + 0.25) : 0; g.audio.play?.('train_ratchet', { pos: p }); } }); } this.off.push(() => items.forEach((i) => g.interact.remove(i)));
  }
  private update(dt: number) {
    const g = this.g, T = this.train, P = T.hero(); this.climber.update(dt); this.sound.update(dt); this.lorry?.update(dt); for (const v of [...g.vehicles.list]) if (!this.cars.has(v)) v.remove();
    if (this.signs && (this.wait += dt) > this.next) { this.wait = 0; this.next = 16; T.dab(); }
    /* where he stood last on the train: he is brought back there after a fall */ if (T.frame && P.ground && !P.aboard && P.state === 'foot' && (this.saved += dt) > 0.5) { const w = T.wagonAt(P.p); if (w) { this.saved = 0; this.back = P.p.clone().sub(w.out(0, 0, 0)); this.at = w; } }
    if (this.fell > 0 || (!T.frame && P.state === 'foot' && T.left > 2.5)) { this.fell += dt; if (this.fell > 2.6 && !this.busy) void this.again(); }
  }
  private at: { out(x: number, y: number, z: number): THREE.Vector3; z: number } | null = null; private busy = false;
  private async again() {
    const g = this.g, T = this.train, P = T.hero(); this.busy = true; await g.ui.fade(1, 0.35); const w = (this.at as Train['wagons'][number] | null) ?? T.last, b = this.back ?? new THREE.Vector3(0, roofY(0), 0), p = w.out(b.x, b.y + 0.05, b.z); T.hold(w); P.health = P.maxHealth; P.teleport(p.x, p.z, P.yaw, p.y); this.fell = 0; T.left = 0; await g.ui.fade(0, 0.5); this.busy = false;
  }
  end() { combat(this.g).clear(); for (const n of this.men) n.remove(); this.lorry?.end(); this.climber.end(); this.sound.end(); this.train.end(); for (const f of this.off) f(); }
}
export const open = (g: Game, where: string) => TrainRoom.open(g, where).then((r) => ((window as unknown as { __train: TrainRoom }).__train = r)); void HATCH;
