import { SNOWY, wears } from './jan';
import type { Hero } from './player';
import type { Rig } from './rig';
/** What the day does to what the new Jan wears: snow stays on him, in falling snow he pulls the scarf over his nose, and in a seat or at rest in a room his backpack is off. */
const MOST = 0.55;
/** In these he sits in the open and keeps his backpack on. */
const OPEN = /bike|zarang|cycle|cart/;
export class JanDay {
  private up = false;
  private pack = true;
  private rig: Rig | null = null;
  private t = 0;
  step(dt: number, p: Hero) {
    const r = p.rig;
    if (!r) return;
    const { sky, world, engine } = p.g,
      room = world.roomSound?.kind ?? '',
      B = p.board,
      /* he takes the backpack through the door with him */ seat = B?.t && p.reach.boardOn ? !OPEN.test(p.reach.boardOn.kind) && !B.outside : null,
      car = seat ?? ((!!p.vehicle && !OPEN.test(p.vehicle.kind)) || !!p.aboard?.bare),
      snow = room || car ? 0 : sky.snow;
    SNOWY.value = snow > 0.1 ? Math.min(MOST, SNOWY.value + (dt * snow) / 110) : Math.max(0, SNOWY.value - dt / (sky.season !== 'winter' ? 4 : room || car ? 24 : 240));
    this.t -= dt;
    if (this.t > 0 && r === this.rig && seat === null) return;
    this.t = 0.25;
    const pack = !car && !(room && (p.sitting || (p.posing && /home|teahouse/.test(room))));
    let up = !room && !car && !p.posing && sky.snow > (this.up ? 0.2 : 0.35);
    if (up !== this.up && !p.posing && !room && !car) {
      /* not before the eyes of the player */ const c = engine.camera.position;
      if ((c.x - p.position.x) * Math.sin(p.yaw) + (c.z - p.position.z) * Math.cos(p.yaw) > 0.1) up = this.up;
    }
    if (up === this.up && pack === this.pack && r === this.rig) return;
    this.up = up;
    this.pack = pack;
    this.rig = r;
    wears([...r.full, ...r.low], { up, pack });
  }
  get on() {
    return this.pack;
  }
}
