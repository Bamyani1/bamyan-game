import * as THREE from 'three';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { V } from '../hands';
import { Meet } from './meet';
/** What he tells, one story for a visit. Facts: Encyclopaedia Iranica, "Kakrak (site)" (a standing Buddha of about six metres, paintings of one cave taken down in 1930 and brought to Kabul and Paris, painted from the end of the seventh to the middle of the eighth century, the figure destroyed in 2001). */
const TALES: string[][] = [
  ['Up there, in the hollow, one stood like the two big ones in the town. Only smaller. Four men on each other\'s shoulders, if the men are patient.', 'He looked over our fields for thirteen hundred years. In 2001 they broke him.', 'Now the hollow stands there alone. But look how everybody still looks up. A chair is also a chair when nobody sits on it.'],
  ['You came back. Good. Then you get the second half. One cave up there was painted, the whole ceiling, circles inside circles.', 'In 1930 people came from France and took the paintings down, piece by piece. Some went to Kabul, some to Paris.', 'So a part of Kakrak lives in Paris. I hope they give it tea.'],
  ['You know everything now, so today you only sit. That is the third story.', 'Do you hear the water? It was here before them, and before us. It never asked who we are.'],
];
/** The old man opposite the empty niche of Kakrak: sit down beside him and look where he looks. */
export class Niche extends Meet {
  info: Info = { id: 'niche', title: 'The man opposite the niche', dari: '', icon: 'view', note: 'An old man in Kakrak looks at an empty niche.', hours: [7, 18.5] };
  r = 2.4; room: [number, number] = [2, 0.4]; i = 0; private t = 0; private to = V(2035, 0, 650); private place: Spot | null = null; private end_ = false;
  find(): Spot { const w = this.g.world, x = 1938, z = 692; if (this.place) return this.place; const s = this.L.clearing('niche_man', x, z); this.to.y = w.heightAt(this.to.x, this.to.z) + 4; return (this.place = { ...s, yaw: Math.atan2(this.to.x - s.x, this.to.z - s.z) }); }
  label() { return this.mem.n ? 'Sit down with him again' : 'Sit down beside the old man'; }
  build() { const m = this.person('elder_man', 'The old man of Kakrak', 1.15, 0.05, 0, 'sit_ground', 105); m.brain = () => { m.ts = 0; }; void this.prop('carpet_flat', 0.55, 0.014, 0.05, 1.57, 0.95); }
  private get tale() { return TALES[Math.min(this.mem.n, TALES.length - 1)]; }
  begin() { this.i = 0; this.end_ = false; this.at = { x: 0, z: 0, yaw: 0 }; void this.g.player.play('sit_ground', { loop: true }); this.g.audio.music(null); this.tell(); }
  private tell() {
    const s = this.tale[this.i]; this.t = Math.max(4, s.length * 0.062); this.g.ui.hush(); void this.g.ui.say('The old man of Kakrak', s, undefined, this.t - 0.4); const q = this.to, e = this.w(0.5, 1.9, -2.6);
    if (this.i === 0) this.L.view(e, this.w(0.5, 1.3, 6), 46, 1.6); else if (this.i === 1) { const d = _v.subVectors(q, e), l = d.length(); this.L.view(e.clone().addScaledVector(d, Math.min(0.55, 55 / l)).setY(e.y + 3.4), q.clone(), 34, this.t - 0.6); } else this.L.view(this.w(-1.9, 1.35, 2.2), this.w(0.55, 0.75, 0), 40, 1.8);
  }
  tick(dt: number) { this.t -= dt; this.L.rest(dt * 0.5); this.g.player.heal(dt * 2); if (this.t < 0 || (this.g.input.pressed('KeyE') && this.t < 100)) { if (++this.i >= this.tale.length) { this.finish(); return; } this.tell(); } this.L.ui.panel({ title: this.info.title, note: `Energy ${Math.round(this.L.energy)} of 100`, main: ['E', this.i + 1 < this.tale.length ? 'Go on' : 'Thank him'], keys: [['X', 'Get up']] }); }
  private finish() { this.end_ = true; this.remember(); this.L.friend('The old man of Kakrak', 1); this.L.stop(); }
  end() { this.g.audio.music('explore'); if (this.end_) void this.g.ui.say('The old man of Kakrak', this.mem.n < TALES.length ? 'Come back another day. I do not tell everything at once, then you would not come back.' : 'Go with God. The place beside me stays free.', 'خدا نگهدار.', 4); }
}
const _v = new THREE.Vector3();
