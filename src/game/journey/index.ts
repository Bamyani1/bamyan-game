/** The road between Bamyan and Kabul: a minivan or his own car pulls out, the page loads the other city, and there it rolls in. The list of the bus station (world/amir/rides.ts) begins it; the stop at Kote Sangi brings him back. */
import * as THREE from 'three';
import { here, type By, type CityId, type Trip } from '../../city';
import type { Pair } from '../../core/read';
import type { CameraShot, Game, Vehicle } from '../../core/types';
import type { Car } from '../../vehicles/car';
import { BASE } from '../../vehicles/specs';
import { RoadCard } from '../../ui/roadcard';
import { heldBack } from '../../world/amir/trip';
import { called, home, KABUL } from '../../world/amir/rides';
import { signs } from '../../world/amir/signs';
import { busStop, kabulIn, REDCITY, type Stop } from '../../world/amir/stops';
import type { Ride } from '../own/list';
import type { Wheels } from '../own/wheels';
import { line, Roll } from './roll';
const BUS = 'trip-bus',
  CAR = 'trip-car',
  /** nobody comes at night: who starts later arrives the next day */ LATEST = 17,
  NOON = 13;
/** the sliding door of a HiAce: right side, metres from its middle */ const DOOR = { out: 1.35, z: 0.2, i: 3 };
type V = [number, number, number];
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** What the journey asks of the missions. */
export interface Host {
  wheels: Wheels;
  /** until what stands round him is there */ stands(): Promise<unknown>;
  go(to: CityId, hour: number, by: By | null): void;
}
export class Journey {
  busy = false;
  private card = new RoadCard();
  private roll: Roll | null = null;
  /** the minivan after it has let him out */ private left: Roll | null = null;
  private look: (() => void) | null = null;
  private waits: { f: () => boolean; ok: () => void }[] = [];
  /** his car as it came to this city */ private came: By | null = null;
  private signed = false;
  constructor(
    private g: Game,
    private host: Host,
  ) {}
  init() {
    const g = this.g;
    if (here.id !== 'kabul') return;
    const at = new THREE.Vector3(),
      q = KABUL.stop(g.world),
      drop = kabulIn(g.world);
    g.vehicles.keepClear(drop.x, drop.z, 7);
    /* the lane alone: the minivan waits beside it */ g.vehicles.keepClear(q.x, q.z, 1);
    const why = () =>
      heldBack(g) ??
      (Math.abs(g.player.vehicle?.speed ?? 0) > 3 ? ([['slow down'], ['Drive slower to start the trip.']] as [Pair, Pair]) : null);
    g.interact.add({
      id: 'trip-home',
      r: 14,
      get priority() {
        return why() ? -1 : 1;
      },
      pos: () => at.set(q.x, g.player.position.y, q.z),
      get label(): Pair {
        const no = why(),
          to = called(home(KABUL)[0]);
        return no ? [`${to}, ${KABUL.km} km: ${no[0][0]}`] : [g.player.vehicle ? `Drive to ${to}, ${KABUL.km} km` : `Ride to ${to} in a minivan, ${KABUL.km} km`];
      },
      enabled: () => !this.busy && !g.missions.active && !g.player.vehicle?.dead,
      run: () => {
        const no = why();
        if (no) g.ui.toast(['The trip has to wait'], no[1]);
        else void this.leave('bamyan');
      },
    });
    /* the hospital of free play is in Bamyan */ g.on('player:dead', () => void this.hurt());
  }
  private async hurt() {
    const g = this.g;
    g.ui.banner('You were hurt', ['People carried you to the minivan stop.'], 'fail');
    await this.rest(2.6);
    await g.ui.fade(1, 0.6);
    if (g.player.vehicle) g.vehicles.exit();
    const s = KABUL.stop(g.world).foot;
    g.player.respawn(s.x, s.z, s.yaw);
    g.vehicles.clearHeat();
    await g.ui.fade(0, 0.8);
  }
  /** where one leaves this city */ private get stop() {
    return here.id === 'kabul' ? KABUL.stop(this.g.world) : this.station();
  }
  /** In Bamyan behind the minibus that waits there, or it would hide him. */
  private station(): Stop {
    const w = this.g.world,
      s = busStop(w),
      l = line(w, s, 40, 20),
      o = [0, 0, 0, 0, 0, 0];
    l.path.at(l.at - 11.5, o);
    const yaw = Math.atan2(o[2], o[3]);
    return { ...s, x: o[0], z: o[1], yaw, foot: { x: o[0] - Math.cos(yaw) * 2.6, z: o[1] + Math.sin(yaw) * 2.6, yaw } };
  }
  /** Off to the other city, from its stop. */
  async leave(to: CityId) {
    if (this.busy) return;
    this.busy = true;
    const g = this.g,
      P = g.player,
      own = P.vehicle as Car | null;
    let bus: Car | null = null;
    try {
      const S = this.stop,
        by = own ? this.note(own) : null;
      P.setControl(false);
      if (g.town) g.town.travelling = true;
      await g.ui.fade(1, 0.5);
      this.stage(true);
      this.sweep(S);
      const L = line(g.world, S, 14, 190);
      const car = own ?? (bus = await this.minivan(S));
      const R = (this.roll = new Roll(car, L.path, L.at));
      if (bus) await this.board(bus, S);
      await this.pullOut(R, S, !bus);
      await g.ui.fade(1, 0.8);
      /* back at the stop before the save is written: that is where his car waits if he comes home without it */ this.halt();
      if (own) {
        own.place(S.x, S.z, S.yaw);
        if (here.id === 'bamyan') this.host.wheels.update(0, true);
      }
      const h = g.sky.time + KABUL.hours,
        late = h > LATEST || g.sky.time < 4,
        [name, fa] = to === 'kabul' ? [KABUL.en, KABUL.fa] : home(KABUL);
      this.card.write(name, fa, KABUL.card, ...(late ? ['You arrive the next day.'] : []));
      this.card.show();
      await this.rest(2.6);
      this.host.go(to, late ? NOON : h, by);
    } catch (e) {
      console.error('journey', e);
      this.halt();
      bus?.remove();
      this.card.hide();
      this.over();
      P.setControl(true);
      await g.ui.fade(0, 0.6);
      g.ui.toast(['The road is closed'], ['Something could not be loaded. Try again later.']);
    }
  }
  /** The end of a journey, with the page just loaded: he rolls in and gets out. */
  async arrive(t: Trip) {
    if (this.busy) return;
    this.busy = true;
    const g = this.g,
      P = g.player,
      S = here.id === 'kabul' ? kabulIn(g.world) : this.station();
    let bus: Car | null = null,
      own: Car | null = null;
    try {
      P.setControl(false);
      void g.ui.fade(1, 0.01);
      this.stage(true);
      P.teleport(S.foot.x, S.foot.z, S.yaw);
      P.camera.yaw = S.yaw;
      if (!t.by) P.root.visible = false;
      await this.host.stands();
      const L = line(g.world, S, 110, 150);
      if (t.by) g.vehicles.enter((own = await this.bring(t.by, S)));
      else bus = await this.minivan(S);
      this.sweep(S);
      const R = (this.roll = new Roll((own ?? bus)!, L.path, Math.max(4, L.at - 90), L.at));
      this.film(this.beyond(S), () => R.car.position, 40, 1.2);
      await this.ready(S);
      void g.ui.fade(0, 0.8);
      R.top = R.v = 11;
      if (!(await this.until(() => R.done, 20)) && !this.cut) console.warn('journey: the car did not reach the stop');
      if (this.cut) await g.ui.fade(1, 0.25);
      R.s = R.end;
      if (bus) await this.alight(bus, S);
      else await this.rest(0.5);
    } catch (e) {
      console.error('journey', e);
      bus?.remove();
      bus = null;
    }
    /* whatever went wrong on the way, he stands there and can go */ const R = this.roll;
    this.halt();
    P.root.visible = true;
    if (bus && R) {
      this.left = new Roll(bus, R.path, R.s, R.path.len - 6);
      this.left.top = 12;
    }
    this.over();
    P.camera.yaw = S.yaw;
    P.setControl(true);
    await g.ui.fade(0, 0.6);
    this.tell(!!own);
  }
  private tell(car: boolean) {
    if (here.id === 'kabul')
      this.g.ui.toast(
        ['Kabul', 'کابل'],
        [`This is the road into Kote Sangi, in the west of the city. ${car ? 'To drive back to Bamyan, stop beside the minivan that waits on the other side.' : 'The minivan to Bamyan waits on the other side of the road.'}`],
      );
    else this.g.ui.toast(['Bamyan', 'بامیان'], ['Back at the bus station.']);
  }
  /** He walks the last steps to its open door. */
  private async board(bus: Car, S: Stop) {
    const g = this.g,
      P = g.player as Game['player'] & { guide: unknown },
      from = this.beside(bus, DOOR.out + 0.75, -4.2),
      to = this.beside(bus, DOOR.out, DOOR.z);
    P.teleport(from.x, from.z, S.yaw);
    bus.door[DOOR.i] = 1;
    this.film(this.door(S), () => P.position, 46, 1.1);
    await g.ui.fade(0, 0.6);
    P.setControl(true); /* the view of a scene still keeps the keys from him */
    P.guide = { ...to, yaw: turn(S.yaw + Math.PI / 2), hand: null, side: 0 };
    await this.until(() => Math.hypot(P.position.x - to.x, P.position.z - to.z) < 0.2, 5);
    await this.rest(0.25);
    P.guide = null;
    P.setControl(false);
    P.root.visible = false;
    bus.door[DOOR.i] = 0;
  }
  private async alight(bus: Car, S: Stop) {
    const g = this.g,
      P = g.player as Game['player'] & { guide: unknown },
      from = this.beside(bus, DOOR.out, DOOR.z),
      to = this.beside(bus, DOOR.out + 1.5, here.id === 'kabul' ? 1.6 : -2.6);
    this.cut = false;
    P.teleport(from.x, from.z, turn(S.yaw - Math.PI / 2));
    bus.door[DOOR.i] = 1;
    this.film(this.door(S), () => P.position, 42, 1.1);
    if (g.ui.black) void g.ui.fade(0, 0.4);
    await this.rest(0.55);
    P.root.visible = true;
    P.setControl(true);
    P.guide = { ...to, yaw: S.yaw, hand: null, side: 0 };
    await this.until(() => Math.hypot(P.position.x - to.x, P.position.z - to.z) < 0.2 && Math.abs(turn(P.yaw - S.yaw)) < 0.3, 4);
    P.guide = null;
    bus.door[DOOR.i] = 0;
    await this.rest(0.7);
  }
  /** It pulls out, seen from behind; his own car drives past the view. */
  private async pullOut(R: Roll, S: Stop, own: boolean) {
    const g = this.g;
    this.film(own ? this.beyond(S) : this.spot(S, -10, here.id === 'kabul' ? 3.4 : -3.2, 2), () => R.car.position, own ? 44 : 38, 0.9);
    if (own) await g.ui.fade(0, 0.6);
    R.top = 13;
    await this.until(() => false, own ? 6 : 6.5);
  }
  /** From the edge of the road past the stop, back at the road he comes along: in Kabul between the two roads, in Bamyan on the bank of the canal. */
  private beyond(S: Stop) {
    return here.id === 'kabul' ? this.spot(S, 13, 4.6, 1.75) : this.spot(S, 12, -4.3, 1.6);
  }
  /** On the side of the sliding door; in Bamyan out of the gap between two yards. */
  private door(S: Stop) {
    return here.id === 'kabul' ? this.spot(S, 4.9, 5, 1.6) : this.spot(S, 1, 6.4, 1.6);
  }
  /** Until the ground and the houses in the picture are there. */
  private async ready(S: Stop) {
    const g = this.g,
      w = g.world,
      town = () => g.scene.getObjectByName('town')?.children.some((c) => c.name === 'town0' && g.engine.gate.has(c));
    g.engine.rush = true;
    for (let t = 0, calm = 0; t < 200 && calm < 8; t++) {
      await this.rest(0.1);
      const all = [10, -40, -120].every((d) => w.known(S.x + Math.sin(S.yaw) * d, S.z + Math.cos(S.yaw) * d)) && town() && w.housed?.(300) !== false;
      /* passing cars keep the graphics chip busy long after the houses */ calm = all && (t > 120 || !g.engine.gate.busy) ? calm + 1 : 0;
    }
    g.engine.rush = false;
  }
  private spot(S: Stop, on: number, side: number, up: number): V {
    const s = Math.sin(S.yaw),
      c = Math.cos(S.yaw),
      x = S.x + s * on - c * side,
      z = S.z + c * on + s * side;
    return [x, this.g.world.heightAt(x, z) + up, z];
  }
  private beside(car: Car, right: number, on: number) {
    const s = Math.sin(car.yaw),
      c = Math.cos(car.yaw);
    return { x: car.position.x + s * on - c * right, z: car.position.z + c * on + s * right };
  }
  /** A view that stands still and looks after somebody. */
  private film(from: V, at: () => THREE.Vector3, fov: number, up: number) {
    const shot: CameraShot = { from, look: [0, 0, 0], fov, dur: 60 },
      eye = at().clone();
    this.look = () => {
      eye.lerp(at(), 0.16);
      shot.look[0] = eye.x;
      shot.look[1] = eye.y + up;
      shot.look[2] = eye.z;
    };
    this.look();
    void this.g.player.camera.cinematic([shot], { hold: true, cut: true });
  }
  private async minivan(S: Stop) {
    const g = this.g;
    await Promise.race([g.vehicles.soon('hiace'), this.rest(20)]);
    const c = g.vehicles.spawn('van', { id: BUS, look: 'hiace', x: S.x, z: S.z, yaw: S.yaw, locked: true, story: true, color: 0xe9e4d6 }) as Car;
    c.driver = 'ai';
    c.who = 1;
    c.pass = 0b01101;
    c.dust = 0.4;
    return c;
  }
  private note(c: Car): By {
    const r = this.host.wheels.rides.find((q) => q.id === c.id),
      a = (c.vis as unknown as { a: THREE.InstancedBufferAttribute }).a;
    return {
      look: c.look,
      color: r?.color ?? this.color.setRGB(a.getX(0), a.getY(0), a.getZ(0)).getHex(),
      hp: c.health / c.maxHealth,
      fuel: c.fuel,
      dust: Math.min(0.6, c.dust + 0.25),
      mud: c.mud,
      dents: c.dents.length ? [...c.dents] : undefined,
      own: r?.id ?? (c.id === CAR ? this.came?.own : undefined),
    };
  }
  private color = new THREE.Color();
  /** The car he drove here: at home his own is the one that stands in the save. */
  private async bring(b: By, S: Stop) {
    const g = this.g,
      W = this.host.wheels,
      r = here.id === 'bamyan' && b.own ? W.rides.find((q: Ride) => q.id === b.own) : undefined;
    this.came = b;
    await Promise.race([g.vehicles.soon(b.look), this.rest(20)]);
    let c: Car | undefined;
    if (r) {
      Object.assign(r, { hp: Math.max(0.01, b.hp), dust: b.dust, mud: b.mud, dents: b.dents });
      W.bring(r, { x: S.x, y: g.world.heightAt(S.x, S.z), z: S.z, yaw: S.yaw });
      c = W.car(r) as unknown as Car | undefined;
    }
    if (!c) {
      c = g.vehicles.spawn(BASE[b.look], { id: CAR, look: b.look, color: b.color, x: S.x, z: S.z, yaw: S.yaw, story: true }) as Car;
      if (b.dents?.length) c.dented(b.dents);
      c.health = Math.max(1, b.hp * c.maxHealth);
      c.dust = b.dust;
      c.mud = b.mud;
    }
    c.fuel = b.fuel;
    return c;
  }
  /** On the black screen: nothing stands or drives in the way. */
  private sweep(S: Stop) {
    const g = this.g;
    for (const v of [...g.vehicles.list] as (Vehicle & { traffic?: boolean })[])
      if (!v.story && v !== g.player.vehicle && (v.driver === 'ai' || v.traffic) && Math.hypot(v.position.x - S.x, v.position.z - S.z) < 130) v.remove();
  }
  private stage(on: boolean) {
    this.g.ui.hud(!on);
    this.g.ui.letterbox(on);
  }
  private halt() {
    this.roll?.off();
    this.roll = null;
    this.look = null;
  }
  private over() {
    this.stage(false);
    this.g.player.camera.release({ cut: true });
    if (this.g.town) this.g.town.travelling = false;
    this.busy = false;
  }
  /** Enter or Space: on to the end of this picture */ private cut = false;
  /** By the clock of the game. False when the time was up or he went on. */
  private until(f: () => boolean, most: number) {
    const g = this.g,
      t = g.time + most;
    let met = false;
    this.cut = false;
    return new Promise<boolean>((r) =>
      this.waits.push({ f: () => (met = f()) || g.time >= t || (this.cut ||= g.input.pressed('Enter') || g.input.pressed('Space')), ok: () => r(met) }),
    );
  }
  private rest(secs: number) {
    const t = this.g.time + secs;
    return new Promise<void>((ok) => this.waits.push({ f: () => this.g.time >= t, ok }));
  }
  fixed(dt: number) {
    this.roll?.fixed(dt);
    const l = this.left;
    if (!l) return;
    const p = this.g.player.position,
      c = l.car,
      x = p.x - c.position.x,
      z = p.z - c.position.z,
      on = x * c.fwd.x + z * c.fwd.z;
    /* not over his feet */ l.top = on > 0 && on < 9 && Math.abs(x * c.left.x + z * c.left.z) < 1.7 ? 0 : 12;
    if (!c.gone) l.fixed(dt);
    if (c.gone || l.done || Math.hypot(x, z) > 110) {
      if (!c.gone) c.remove();
      this.left = null;
    }
  }
  update() {
    this.look?.();
    if (this.waits.length) {
      const due = this.waits.filter((w) => w.f());
      this.waits = this.waits.filter((w) => !due.includes(w));
      for (const w of due) w.ok();
    }
    if (here.id !== 'kabul' || this.signed || !REDCITY) return;
    const q = KABUL.stop(this.g.world);
    if (![-15, 15].every((d) => this.g.world.known(q.x + d, q.z + d) && this.g.world.known(q.x + d, q.z - d))) return;
    this.signed = true;
    const o = signs(this.g, KABUL);
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    this.g.engine.still(o);
  }
}
