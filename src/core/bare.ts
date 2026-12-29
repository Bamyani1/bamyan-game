/** Lists for a lot of numbers that leave next to nothing for the browser to clear away: ordinary lists and Maps of a whole car are 150 million bytes, and clearing them makes the game uneven seconds later. */
type Numbers = Float64Array | Uint32Array | Uint8Array;
/** A list that grows. */
export class Row<T extends Numbers> {
  n: number;
  constructor(
    public a: T,
    n = a.length,
  ) {
    this.n = n;
  }
  push(v: number) {
    if (this.n === this.a.length) {
      const b = new (this.a.constructor as new (n: number) => T)(Math.ceil(this.n * 1.4) + 64);
      b.set(this.a);
      this.a = b;
    }
    this.a[this.n++] = v;
  }
  done() {
    return this.a.slice(0, this.n) as T;
  }
}
/** Which number belongs to a key: whole numbers of up to 53 bits, also below zero. -1: none yet. */
export class Ids {
  private keys: Float64Array;
  private vals: Int32Array;
  private last: number;
  /** `most`: so many keys at the most. */
  constructor(most: number) {
    const n = 2 ** Math.ceil(Math.log2(most * 1.6 + 16));
    this.keys = new Float64Array(n);
    this.vals = new Int32Array(n).fill(-1);
    this.last = n - 1;
  }
  private spot(k: number) {
    const top = Math.floor(k / 4294967296);
    let h = Math.imul((k - top * 4294967296) ^ Math.imul(top, 0x85ebca6b), 0x9e3779b1);
    h = (h ^ (h >>> 15)) & this.last;
    while (this.vals[h] !== -1 && this.keys[h] !== k) h = (h + 1) & this.last;
    return h;
  }
  get(k: number) {
    return this.vals[this.spot(k)];
  }
  set(k: number, v: number) {
    const h = this.spot(k);
    this.keys[h] = k;
    this.vals[h] = v;
  }
}
