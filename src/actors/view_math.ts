/** Movements of the view that come out the same whether a picture takes 8 or 33 ms: each is solved for the time that has passed, not stepped. */
/** Goes to `to` in about `time` seconds, softly at both ends; `s` keeps its speed. */
export function spring(x: number, s: { v: number }, to: number, time: number, dt: number) {
  const o = 2 / time,
    e = Math.exp(-o * dt),
    c = x - to,
    m = (s.v + o * c) * dt;
  s.v = (s.v - o * m) * e;
  return to + (c + m) * e;
}
/** Trails something that went evenly from a to b in this picture: at an even speed v it stays v / k behind. */
export function trail(x: number, a: number, b: number, k: number, dt: number) {
  if (dt <= 0) return x;
  const lag = (b - a) / dt / k;
  return b - lag + (x - a + lag) * Math.exp(-k * dt);
}
/** What trail() adds to damp() when the goal itself went on by `by` in this picture. */
export function going(by: number, k: number, dt: number) {
  if (dt <= 0) return 0;
  const e = Math.exp(-k * dt);
  return by * (e - (1 - e) / (k * dt));
}
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const soft = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
/** -PI to PI */ export const wrap = (a: number) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
const rad = Math.PI / 180;
/** Between two angles of view, even in the size of things. */
export const lens = (a: number, b: number, k: number) =>
  k <= 0 ? a : k >= 1 ? b : (2 * Math.atan(mix(Math.tan((a * rad) / 2), Math.tan((b * rad) / 2), k))) / rad;
/** A landing: down in 0.08 s, back in 0.25. */
export class Dip {
  x = 0;
  private t = 9;
  private a = 0;
  private b = 0;
  hit(depth: number) {
    this.a = this.x;
    this.b = Math.max(depth, this.x);
    this.t = 0;
  }
  step(dt: number) {
    const t = (this.t += dt);
    this.x = t < 0.08 ? mix(this.a, this.b, soft(t / 0.08)) : this.b * (1 - soft((t - 0.08) / 0.25));
  }
  still() {
    this.x = 0;
    this.t = 9;
    this.b = 0;
  }
}
