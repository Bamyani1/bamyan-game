import * as THREE from 'three';
import { sack, type Spot } from '../kit';
import type { Life } from '../life';
import { Act, type Info } from '../life/act';
import { mats, mesh, planks, rod } from '../life/things';
import type { Ride } from './list';
import { modelOf } from './list';
import { count, FREIGHT, freight, put, take, type Post } from './market';
/** Moving bags one by one: W and S choose the sort, E and Q move one, and go on while they are held. */
export abstract class Bagging extends Act {
  protected sel = 0; private held = 0; protected ride: Ride | undefined; locks = false;
  protected get mk() { return this.L.market; }
  /** All his vehicles beside this place. */ private mine: Ride[] = [];
  begin() { this.held = 0; this.mine = this.L.wheels.driven ? [this.L.wheels.driven] : this.L.wheels.near(this.spot.x, this.spot.z); this.ride = this.mine[0]; this.g.player.setControl(false); }
  end() { this.g.player.setControl(true); }
  /** True on the press and again and again while the key is held. */
  private again(k: string, dt: number) { const i = this.g.input; if (i.pressed(k)) { this.held = -0.4; return true; } if (!i.down(k)) return false; this.held += dt; if (this.held < 0.09) return false; this.held = 0; return true; }
  tick(dt: number) {
    const i = this.g.input, n = FREIGHT.length, d = i.pressed('KeyS') || i.pressed('ArrowDown') ? 1 : i.pressed('KeyW') || i.pressed('ArrowUp') ? -1 : 0; if (d) { this.sel = (this.sel + d + n) % n; this.g.audio.play('ui_click', { vol: 0.35 }); } const f = FREIGHT[this.sel], s = i.pressed('KeyD') || i.pressed('ArrowRight') ? 1 : i.pressed('KeyA') || i.pressed('ArrowLeft') ? -1 : 0; if (s && this.mine.length > 1) { this.ride = this.mine[(this.mine.indexOf(this.ride!) + s + this.mine.length) % this.mine.length]; this.g.audio.play('ui_click', { vol: 0.35 }); }
    if (this.again('KeyE', dt)) this.into(f.id, i.pressed('KeyE')); else if (this.again('KeyQ', dt)) this.out(f.id, i.pressed('KeyQ')); this.panel();
  }
  /** Onto the vehicle, or off it. `first`: the key was just pressed, so a refusal may be said. */
  protected abstract into(id: string, first: boolean): void; protected abstract out(id: string, first: boolean): void; protected abstract panel(): void;
  protected changed(kind: 'load_up' | 'load_down') { this.L.wheels.stow(this.ride!); this.g.audio.play(kind, { vol: 0.6 }); }
  /** The key for another vehicle, when more than one stands here. */ protected get other(): [string, string][] { return this.mine.length > 1 ? [['A D', 'Another vehicle']] : []; }
  protected full(r: Ride) { return count(r.load) >= this.L.wheels.room(r); }
  protected loadText(r: Ride) { return `${modelOf(r.look).name}: ${count(r.load)} of ${this.L.wheels.room(r)} bags`; }
}
/** A trader who buys and sells by the bag. His prices follow the season, the place and the day. */
export class Trade extends Bagging {
  info: Info; r = 2.8; room: [number, number] = [3, 1.2]; sight = 90; within = 130; private made = 0; private best: ReturnType<Life['market']['tip']> = null;
  constructor(L: Life, private post: Post) { super(L); this.info = { id: post.id, title: post.title, dari: post.dari, icon: 'sack', note: `Potatoes, onions, flour, firewood and dried apricots by the bag, in ${post.place}. Buy where it is cheap, sell where it is dear.`, hours: [7, 18.5] }; }
  find(): Spot { return this.L.stand(this.post.id, ...this.post.at, true, 3); }
  label() { return 'Buy and sell by the bag'; }
  private get friend() { return this.L.friends[this.post.who] ?? 0; }
  async build(root: THREE.Group) {
    const M = mats(); this.person(this.post.id === 'trade_field' ? 'elder_man' : this.post.id === 'trade_east' ? 'man_c' : 'man_a', this.post.who, 0, 1.25); const deck = planks(2.6, 1); deck.position.set(0.1, 0, 2.3); root.add(deck);
    for (let i = 0; i < 9; i++) { const o = sack(), k = i % 3, l = Math.floor(i / 3); o.position.set(-0.85 + k * 0.52 + (l === 2 ? 0.26 : 0), 0.1 + (l === 2 ? 0.26 : 0), 2.1 + (l === 1 ? 0.42 : l === 2 ? 0.2 : 0)); o.rotation.y = 0.12 * Math.sin(i * 5); if (l === 2 && k === 2) continue; root.add(o); }
    const wood = new THREE.InstancedMesh(rod(0.045, 0.62, 7).rotateX(Math.PI / 2), M.wood, 21), q = new THREE.Object3D(); let n = 0; for (let l = 0; l < 6; l++) for (let k = 0; k < 6 - l; k++) { q.position.set(0.98 + k * 0.094 + l * 0.047, 0.15 + l * 0.08, 2.25 + 0.02 * Math.sin(n * 7)); q.rotation.set(0, 0.05 * Math.sin(n * 3), 0); q.updateMatrix(); wood.setMatrixAt(n++, q.matrix); } wood.castShadow = wood.receiveShadow = true; root.add(wood); this.solid(0.1, 0.35, 2.3, 1.35, 0.35, 0.5);
    // a beam balance on a post
    mesh(rod(0.03, 1.5), M.wood, -1.35, 0.75, 1.35, root); const beam = mesh(rod(0.014, 0.8), M.iron, -1.35, 1.46, 1.35, root); beam.rotation.z = Math.PI / 2 - 0.06; for (const s of [-1, 1]) { mesh(rod(0.004, 0.5, 5), M.iron, -1.35 + s * 0.38, 1.21 - s * 0.024, 1.35, root); mesh(rod(0.15, 0.02, 24), M.iron, -1.35 + s * 0.38, 0.96 - s * 0.024, 1.35, root); }
    await Promise.all([this.prop('sack_potatoes_open', 1.25, 0, 1.3, -0.3), this.prop('crate_onions', 0.75, 0, 1.45, 0.2)]);
  }
  begin() {
    super.begin(); this.made = 0; this.best = this.mk.tip(this.post); const b = this.best, r = this.ride; this.sel = Math.max(0, FREIGHT.findIndex((f) => (r?.load?.[f.id] ? true : false))); if (b && !count(r?.load)) this.sel = FREIGHT.findIndex((f) => f.id === b.id); if (!this.g.player.vehicle) this.look([[-3.1, 1.75, -0.9], [-2.6, 1.9, -1.5], [2.8, 1.9, -1.2], [0, 2.1, -1.6]], [0.75, 0.72, 1.35], 50);
    this.g.ui.hush(); void this.g.ui.say(this.post.who, !r ? 'And how do you carry it? In your sleeves? Bring a vehicle of your own.' : b && this.L.log[this.post.id] ? `They pay more for ${freight(b.id).name.toLowerCase()} in ${b.to.place}.` : this.post.hello, 'بفرمایین.', 4.5);
  }
  protected into(id: string, first: boolean) {
    const r = this.ride; if (!r) return; if (this.full(r)) { if (first) this.g.ui.toast('Full', this.loadText(r) + '.'); return; } const a = this.mk.ask(this.post, id, this.friend); if (!this.L.spend(a)) { if (first) { this.g.ui.hush(); void this.g.ui.say(this.post.who, 'Credit I give only to my brother, and I regret it.', 'خیر است، باز بیا.', 2.8); } return; }
    put((r.load ??= {}), id, 1, a); this.mk.moved(this.post, id, 1); this.changed('load_up'); this.L.store();
  }
  protected out(id: string, first: boolean) {
    const r = this.ride; if (!r?.load?.[id]) { if (first && r) this.g.ui.toast(freight(id).name, 'You have none with you.'); return; } const b = this.mk.bid(this.post, id, this.friend), c = take(r.load, id, 1); this.mk.moved(this.post, id, -1); this.made += b - c; this.sold++; this.L.save.money += b; this.g.audio.play('ui_pay', { vol: 0.5 }); this.changed('load_down'); this.L.store();
  }
  private sold = 0;
  protected panel() {
    const m = this.g.missions.money, r = this.ride, f = FREIGHT[this.sel], a = this.mk.ask(this.post, f.id, this.friend), b = this.mk.bid(this.post, f.id, this.friend), have = r?.load?.[f.id];
    this.L.ui.panel({ title: this.info.title, note: `You have ${m} afghani. ${r ? this.loadText(r) : 'No vehicle of yours here'}. Prices: he asks / he pays.`, rows: FREIGHT.map((q) => { const n = r?.load?.[q.id]?.[0]; return { t: q.name + (n ? ` × ${n}` : ''), fa: this.g.settings.dari ? q.dari : undefined, r: `${this.mk.ask(this.post, q.id, this.friend)} / ${this.mk.bid(this.post, q.id, this.friend)}`, off: !n && this.mk.ask(this.post, q.id, this.friend) > m }; }), sel: this.sel, main: !r ? undefined : ['E', this.full(r) ? 'No room for more' : a > m ? 'Not enough money' : `Buy a bag for ${a}`], keys: [['W S', 'Choose'], ...this.other, ...(have ? ([['Q', `Sell a bag for ${b}, you paid ${Math.round(have[1] / have[0])}`]] as [string, string][]) : []), ['X', 'Leave']] });
  }
  end() {
    super.end(); if (!this.sold) return; const o = (this.L.save.own ??= {}), n = this.made; this.L.done(this.info.id); this.L.friend(this.post.who, 1); this.g.ui.toast(n >= 0 ? `${n} afghani earned` : `${-n} afghani lost`, n >= 0 ? (n > (o.trip ?? 0) ? 'Your best trade so far.' : 'A day well spent.') : 'Next time, ask first what it is worth there.'); if (n > (o.trip ?? 0)) o.trip = n; this.sold = 0; this.L.store();
  }
}
