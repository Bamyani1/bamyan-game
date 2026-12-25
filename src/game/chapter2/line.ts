/** A way through the valley, measured in metres from its start. For everything that asks how far somebody has come. */
export class Line {
  readonly x: number[] = [];
  readonly z: number[] = [];
  readonly s: number[] = [];
  readonly len: number;
  constructor(pts: [number, number][], step = 4) {
    const put = (x: number, z: number) => {
      const i = this.x.length - 1;
      this.x.push(x);
      this.z.push(z);
      this.s.push(i < 0 ? 0 : this.s[i] + Math.hypot(x - this.x[i], z - this.z[i]));
    };
    pts.forEach(([x, z], i) => {
      if (!i) return put(x, z);
      const [a, b] = pts[i - 1],
        n = Math.max(1, Math.round(Math.hypot(x - a, z - b) / step));
      for (let k = 1; k <= n; k++) put(a + ((x - a) * k) / n, b + ((z - b) * k) / n);
    });
    this.len = this.s[this.s.length - 1];
  }
  private i(s: number) {
    let a = 0,
      b = this.s.length - 2;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (this.s[m] <= s) a = m;
      else b = m - 1;
    }
    return a;
  }
  /** The place `s` metres along and `right` metres beside it, with the heading there. */
  at(s: number, right = 0) {
    const i = this.i(s),
      a = Math.max(0, i - 1),
      b = Math.min(this.x.length - 1, i + 2),
      d = this.s[i + 1] - this.s[i] || 1,
      t = (s - this.s[i]) / d,
      yaw = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]);
    return {
      x: this.x[i] + (this.x[i + 1] - this.x[i]) * t - Math.cos(yaw) * right,
      z: this.z[i] + (this.z[i + 1] - this.z[i]) * t + Math.sin(yaw) * right,
      yaw,
    };
  }
  /** How far along the nearest point is, looking `back` metres behind `from` and `on` metres ahead of it; `off` = distance to it. */
  near(x: number, z: number, from = 0, on = 1e9, back = on) {
    let s = from,
      off = 1e9;
    for (let i = this.i(from - back); i < this.x.length - 1 && this.s[i] <= from + on; i++) {
      const ax = this.x[i],
        az = this.z[i],
        dx = this.x[i + 1] - ax,
        dz = this.z[i + 1] - az,
        l = dx * dx + dz * dz || 1,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)),
        d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d < off) {
        off = d;
        s = this.s[i] + Math.sqrt(l) * t;
      }
    }
    return { s, off };
  }
}
