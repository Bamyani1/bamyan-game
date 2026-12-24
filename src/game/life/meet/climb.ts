import type { Spot } from '../../kit';
import type { Info } from '../act';
import type { Life } from '../index';
import { Meet } from './meet';
type P3 = [number, number, number];
/** The four stops: anchor, what he says there, and two camera moves (from, to; metres left, up and ahead of him). Order of the works: Baker and Allchin 1991, see world/heritage/zohak.plan.ts. Founded in the sixth or seventh century, fortified again from the tenth to the thirteenth (UNESCO 208rev); the siege of 1221: visit-bamyan.com. */
export const STOPS: { id: string; label: string; say: [string, string]; eye: [P3, P3]; to: [P3, P3]; /** the second look goes over the walls to this point of the map */ out?: [number, number] }[] = [
  { id: 'tower', label: 'Look at the bricks', say: ['There is a pattern in the bricks. Bands, and diamonds.', 'Enemies on the road, and somebody says: wait, first we make it beautiful.'], eye: [[1.2, 1.7, -2.4], [-2, 1.2, -1]], to: [[0, 4.5, 14], [0, 6, 14]] },
  { id: 'door', label: 'Look into the gate', say: ['The way in goes through the rock itself.', 'One man in a bad mood could stop an army here.'], eye: [[0.8, 1.8, -2.6], [-0.5, 1.6, 1.5]], to: [[0, 1.9, 9], [0, 2.2, 12]] },
  { id: 'rooms', label: 'Look along the rooms', say: ['Round rooms, one beside the other. Some still have a piece of their roof, curved like an egg.', 'Fourteen hundred years, and you still know at once: here somebody slept, and there somebody snored.'], eye: [[1.6, 1.9, -2.6], [-2.4, 2.6, -1.4]], to: [[0, 3, 14], [0, 3.4, 18]] },
  { id: 'top', label: 'Look over both valleys', say: ['In 1221 the Mongols came up here. After them nobody lived in it again. Only the view stayed.', 'And that is the view. The Bamyan and the Kalu meet down there. Whoever sat here saw every guest a day before he came.'], eye: [[1.5, 2, -3], [0, 16, -4]], to: [[0, 0.5, 40], [0, 0, 0]], out: [14480, -600] },
];
/** One of the stops on the old path up to Shahr-e Zuhak. Nothing marks them; whoever climbs and looks around finds all four. */
export class Climb extends Meet {
  info: Info; r = 2.8; room: [number, number] = [0.5, 0]; within = 90; private t = 0; private k = -1;
  constructor(L: Life, private n: number) { super(L); this.info = { id: 'climb_' + STOPS[n].id, title: 'The old path', dari: '', icon: 'fort', note: 'On the way up to Shahr-e Zuhak.' }; }
  /** The path is there only when the fortress has been built. */
  get absent() { const a = this.g.world.anchors.get('zohak_' + STOPS[this.n].id); if (a && this.spot && !this.root && a.x !== this.spot.x) this.spot = this.find(); return !a; }
  find(): Spot { return this.g.world.anchors.get('zohak_' + STOPS[this.n].id) ?? { x: 14060, z: -380, y: 0, yaw: 0 }; }
  label() { return STOPS[this.n].label; }
  can() { return true; }
  build() {}
  private get seen() { return STOPS.filter((s) => this.L.save.met?.['climb_' + s.id]).length; }
  begin() { this.k = -1; this.t = 0; this.at = null; this.step(); }
  private step() { const S = STOPS[this.n]; if (++this.k > 1) { this.done(); return; } this.t = 1.6 + S.say[this.k].length * 0.058; this.L.view(this.w(...S.eye[this.k]), this.k && S.out ? this.w(0, 0, 0).set(S.out[0], this.g.world.heightAt(...S.out), S.out[1]) : this.w(...S.to[this.k]), 52 - this.k * 6, this.k ? this.t : 1.4); void this.g.ui.say('Jan Mohsen', S.say[this.k], undefined, this.t - 0.3); }
  tick(dt: number) { this.t -= dt; this.L.rest(dt * 0.8); if (this.t < 0) this.step(); if (this.on) this.L.ui.panel({ title: this.info.title, note: `${Math.max(1, this.seen + (this.mem.n ? 0 : 1))} of ${STOPS.length} places on the path`, keys: [['X', 'Go on']] }); }
  private done() { const first = !this.mem.n; this.remember(); this.closed = false; if (first && this.seen === STOPS.length) { this.L.pay(120, 'The whole old path, drawn into your guide book. The hotel buys a copy.'); } this.L.stop(); }
}
