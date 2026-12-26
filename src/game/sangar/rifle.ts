import { combat, GUNS } from '../../combat';
import type { Struck } from '../../combat';
import type { Game } from '../../core/types';
/** Kaka's rifle, as a mission asks for it. How it aims, kicks, loads and sounds is in combat/. */
const KAKA = 'enfield',
  SPARE = 20,
  /* both are Kaka's until the new guns are in */ IDS = { kaka: KAKA, ak: KAKA } as const;
export class Rifle {
  shots = 0;
  hits = 0;
  private has = false;
  private slung = false;
  constructor(
    private g: Game,
    private onShot: () => void = () => {},
    private gun: 'kaka' | 'ak' = 'kaka',
  ) {}
  private get id() {
    return IDS[this.gun];
  }
  private get guns() {
    return combat(this.g).guns;
  }
  private get mine() {
    return this.guns.own.find((w) => w.gun.id === this.id) ?? null;
  }
  /** He has it from now on. */ get out() {
    return this.has;
  }
  /** `back`: it hangs on his back, he draws it himself. */
  take(o: { back?: boolean; rounds?: number; spare?: number } = {}) {
    if (this.has) return;
    this.has = true;
    void this.guns.give(this.id, { rounds: o.rounds, spare: o.spare ?? SPARE, draw: !o.back });
    this.guns.onShot = (s: Struck) => {
      this.shots++;
      if (s) this.hits++;
      this.onShot();
    };
  }
  drop() {
    if (!this.has) return;
    this.has = this.slung = false;
    this.guns.clear();
  }
  /** On his back while his hands are full. */ sling(on: boolean) {
    if (!this.has || on === this.slung) return;
    this.slung = on;
    this.guns.draw(on ? null : (this.guns.now ?? this.mine));
  }
  /** Rounds in the gun in his hands, and with him for it. */ get clip() {
    return (this.guns.now ?? this.mine)?.rounds ?? (this.has ? GUNS[this.id].mag : 0);
  }
  get spare() {
    return (this.guns.now ?? this.mine)?.spare ?? (this.has ? SPARE : 0);
  }
  /** 0..1 while he loads, else -1. */ get loading() {
    return this.guns.load;
  }
  /** Rounds of all his guns together. */ get left() {
    return this.guns.own.reduce((n, w) => n + w.rounds + w.spare, 0);
  }
  /** Two magazines for each gun, from a crate. */ fill() {
    for (const w of this.guns.own) w.spare = Math.max(w.spare, w.gun.mag * 2);
  }
  get low() {
    return this.guns.own.some((w) => w.spare < w.gun.mag * 2);
  }
  /** For whoever tests it. */ get ready() {
    return this.guns.load < 0 && !!this.guns.now && !this.guns.now.held.busy;
  }
  get on() {
    return this.guns.foe && !this.guns.blocked;
  }
}
