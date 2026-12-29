import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type { Car } from "./car";
import { clamp } from "./specs";
/** The gauges before the driver: what is painted on them, and what moves on them. One picture and two draws for each car, whatever it has. */
type Read = "kmh" | "revs" | "fuel" | "heat" | "load" | "boost" | "oil";
/** Lengths in millimetres from the middle of the panel, angles in radians from straight up, clockwise. */
interface Dial {
  p?: number;
  x: number;
  y: number;
  r: number;
  from: number;
  to: number;
  top: number;
  of: Read;
  color?: number;
  /** width of the needle, 0: the needle starts this far from the middle */ w?: number;
  in?: number;
  cap?: number;
}
interface Face {
  /** width and height of every panel, in the order the model names them */ size: [
    number,
    number,
  ][];
  draw: (pens: Pen[], top: number) => void;
  dials: Dial[];
  /** numbers in digits */ counts?: {
    p?: number;
    x: number;
    y: number;
    h: number;
    of: "kmh" | "gear";
    color?: number;
  }[];
  /** the name of the way of driving that Q brought */ mode?: [
    number,
    number,
    number,
    number,
  ];
  arrows: [number, number, number, number];
  low: [number, number, number];
  /** how bright it shines by day: screens do, painted dials do not */ day: number;
}
const PX = 3,
  SIDE = 1100,
  SANS = 'Inter, system-ui, "Helvetica Neue", Arial, sans-serif';
/** Draws on one panel, in its millimetres, y up. */
class Pen {
  constructor(
    private c: CanvasRenderingContext2D,
    private ox: number,
    private oy: number,
  ) {}
  private X = (x: number) => this.ox + x * PX;
  private Y = (y: number) => this.oy - y * PX;
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string | CanvasGradient,
    line = 0,
  ) {
    const c = this.c;
    c.beginPath();
    c.roundRect(this.X(x - w / 2), this.Y(y + h / 2), w * PX, h * PX, r * PX);
    if (line) {
      c.lineWidth = line * PX;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  /** from the middle outwards */
  glow(x: number, y: number, r: number, a: string, b: string) {
    const g = this.c.createRadialGradient(
      this.X(x),
      this.Y(y),
      0,
      this.X(x),
      this.Y(y),
      r * PX,
    );
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  arc(
    x: number,
    y: number,
    r: number,
    w: number,
    color: string,
    a = 0,
    b = Math.PI * 2,
  ) {
    const c = this.c;
    c.beginPath();
    c.arc(this.X(x), this.Y(y), r * PX, a - Math.PI / 2, b - Math.PI / 2);
    c.lineWidth = w * PX;
    c.strokeStyle = color;
    c.stroke();
  }
  disc(x: number, y: number, r: number, color: string | CanvasGradient) {
    this.c.beginPath();
    this.c.arc(this.X(x), this.Y(y), r * PX, 0, Math.PI * 2);
    this.c.fillStyle = color;
    this.c.fill();
  }
  line(color: string, w: number, ...p: [number, number][]) {
    const c = this.c;
    c.beginPath();
    p.forEach(([x, y], i) =>
      i ? c.lineTo(this.X(x), this.Y(y)) : c.moveTo(this.X(x), this.Y(y)),
    );
    c.lineWidth = w * PX;
    c.strokeStyle = color;
    c.stroke();
  }
  text(
    t: string,
    x: number,
    y: number,
    h: number,
    color: string,
    weight = 500,
    align: CanvasTextAlign = "center",
  ) {
    const c = this.c;
    c.font = `${weight} ${h * 1.38 * PX}px ${SANS}`; /* h: height of a capital */
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    c.fillText(t, this.X(x), this.Y(y - h / 2));
  }
  /** A scale: n steps with their numbers and `sub` parts in each. */
  scale(
    d: Dial,
    n: number,
    sub: number,
    o: {
      ink: string;
      say: (i: number) => string | null;
      num?: number;
      at?: number;
      long?: number;
      red?: number;
      bold?: number;
    },
  ) {
    const L = o.long ?? 0.13;
    for (let i = 0; i <= n * sub; i++) {
      const a = d.from + ((d.to - d.from) * i) / (n * sub),
        s = Math.sin(a),
        k = Math.cos(a),
        big = i % sub === 0,
        ink =
          o.red !== undefined && i / sub >= o.red - 1e-6 ? "#e5281c" : o.ink,
        in_ = d.r * (1 - (big ? L : L * 0.55));
      this.line(
        ink,
        d.r * (big ? 0.026 : 0.012) * (o.bold ?? 1),
        [d.x + s * d.r, d.y + k * d.r],
        [d.x + s * in_, d.y + k * in_],
      );
      const t = big ? o.say(i / sub) : null;
      if (t)
        this.text(
          t,
          d.x + s * d.r * (o.at ?? 0.7),
          d.y + k * d.r * (o.at ?? 0.7),
          d.r * (o.num ?? 0.12),
          ink,
          600,
        );
    }
  }
}
const ROUND = { from: -2.25, to: 2.25 };
/** The plain panel every other vehicle has. */
const PLAIN: Face = {
  size: [[227, 96]],
  day: 0.02,
  dials: [
    {
      x: -38,
      y: -3,
      r: 42,
      from: -2.2,
      to: 2.2,
      top: 0,
      of: "kmh",
      w: 2.4,
      cap: 6,
    },
    {
      x: 65,
      y: -16,
      r: 29,
      from: -0.95,
      to: 0.95,
      top: 1,
      of: "fuel",
      w: 2,
      cap: 5,
    },
  ],
  arrows: [0, 54, 37, 9],
  low: [0, 89, -34],
  draw([k], top) {
    const [s, f] = this.dials,
      step = top <= 60 ? 10 : top <= 180 ? 20 : 40,
      ink = "#e9e3cf";
    k.box(0, 0, 227, 96, 3, "#0a0a0b");
    k.scale(s, top / step, 4, {
      ink,
      say: (i) => String(i * step),
      num: 0.15,
      at: 0.68,
    });
    k.text("km/h", s.x, -29, 4.4, "#b9b29c");
    k.scale(f, 2, 2, {
      ink,
      say: (i) => ["E", null, "F"][i],
      num: 0.22,
      at: 0.66,
    });
    pump(k, f.x, -29, 8, ink);
  },
};
function pump(k: Pen, x: number, y: number, h: number, ink: string) {
  const u = h / 10;
  k.box(x, y + u, 5 * u, 7.4 * u, 0.6 * u, ink);
  k.box(x, y + 2.8 * u, 3.2 * u, 2.2 * u, 0.2 * u, "#0a0a0b");
  k.box(x, y - 3.6 * u, 7 * u, 1.2 * u, 0, ink);
  k.line(
    ink,
    0.8 * u,
    [x + 2.5 * u, y - 1.5 * u],
    [x + 4 * u, y - 1.5 * u],
    [x + 4 * u, y + 2.6 * u],
    [x + 2.9 * u, y + 4 * u],
  );
}
const KNOB: [number, number] = [35, 35];
/** Bugatti: one big speedometer up to 500 in the middle, a round screen on each side, four knobs with a face on the blade below. */
const BUGATTI: Face = {
  size: [[312, 104], KNOB, KNOB, KNOB, KNOB],
  day: 0.3,
  dials: [
    {
      x: 0,
      y: 0,
      r: 49,
      ...ROUND,
      top: 500,
      of: "kmh",
      color: 0xff3a1c,
      w: 1.7,
      in: 11,
    },
    {
      x: -103,
      y: 0,
      r: 30,
      ...ROUND,
      top: 8,
      of: "revs",
      color: 0xffffff,
      w: 1.3,
      in: 17,
    },
    {
      x: 103,
      y: 4,
      r: 28,
      from: -1.9,
      to: 1.9,
      top: 1,
      of: "load",
      color: 0x59c4ff,
      w: 1.3,
      in: 15,
    },
  ],
  counts: [
    { x: 0, y: -23, h: 8, of: "kmh" },
    { x: -103, y: 0, h: 14, of: "gear" },
  ],
  mode: [0, 103, -25, 4.4],
  arrows: [0, 0, 38, 62],
  low: [0, 103, -17],
  draw([k, ...knobs]) {
    const [s, r, p] = this.dials,
      ink = "#f1f1ee",
      dim = "#8d959c";
    k.box(0, 0, 312, 104, 44, "#050506");
    for (const x of [-103, 103])
      k.box(x, 0, 84, 70, 15, k.glow(x, 0, 52, "#10202c", "#040608"));
    k.disc(0, 0, 53.5, k.glow(0, 0, 53, "#1b1c1e", "#08090a"));
    k.scale(s, 10, 5, {
      ink,
      say: (i) => String(i * 50),
      num: 0.105,
      at: 0.715,
      long: 0.12,
    });
    k.disc(0, 0, 11, k.glow(0, 0, 11, "#0a0a0b", "#6d7174"));
    k.disc(0, 0, 9.4, "#0b0b0c");
    k.text("km/h", 0, -33, 3, dim);
    k.arc(r.x, r.y, 31.4, 0.7, "#2f6f96", r.from, r.to);
    k.scale(r, 8, 2, {
      ink,
      say: (i) => String(i),
      num: 0.13,
      at: 0.75,
      red: 6.5,
    });
    k.text("x1000 rpm", r.x, -24, 2.6, dim);
    k.arc(p.x, p.y, 29.4, 0.7, "#2f6f96", p.from, p.to);
    k.scale(p, 4, 4, { ink, say: (i) => String(i * 400), num: 0.125, at: 0.7 });
    k.text("PS", p.x, p.y, 5, ink, 600);
    (["21°", "3", "AUTO", "1.6"] as const).forEach((t, i) => {
      const q = knobs[i];
      if (!q) return;
      q.disc(0, 0, 16.5, q.glow(0, 0, 16.5, "#122230", "#030405"));
      q.arc(0, 0, 13.6, 1.3, "#26333d", -2.2, 2.2);
      q.arc(
        0,
        0,
        13.6,
        1.3,
        ["#ff7a3a", "#59c4ff", "#e8ecef", "#ffd24a"][i],
        -2.2,
        [0.4, -0.6, 2.2, 1.1][i],
      );
      q.text(t, 0, 0.5, t.length > 3 ? 4.6 : 7, ink, 600);
      q.text(["TEMP", "FAN", "AIR", "BAR"][i], 0, -9, 2.4, dim);
    });
  },
};
/** Lamborghini: everything on screens, the revs as an arc with the speed inside it. */
const URUS: Face = {
  size: [
    [308, 116],
    [286, 116],
    [286, 116],
  ],
  day: 0.55,
  dials: [
    {
      x: 0,
      y: -10,
      r: 52,
      from: -1.9,
      to: 1.9,
      top: 8,
      of: "revs",
      color: 0xffe14a,
      w: 2.2,
      in: 33,
    },
    {
      x: -122,
      y: -8,
      r: 24,
      from: -2.2,
      to: -0.5,
      top: 1,
      of: "heat",
      color: 0xffffff,
      w: 1.4,
      in: 14,
    },
    {
      x: 122,
      y: -8,
      r: 24,
      from: 2.2,
      to: 0.5,
      top: 1,
      of: "fuel",
      color: 0xffffff,
      w: 1.4,
      in: 14,
    },
  ],
  counts: [
    { x: 0, y: -4, h: 17, of: "kmh" },
    { x: 68, y: -34, h: 13, of: "gear", color: 0xffe14a },
  ],
  mode: [0, -72, -34, 5.4],
  arrows: [0, 0, 47, 96],
  low: [0, 122, -8],
  draw([k, up, low]) {
    const [r, h, f] = this.dials,
      ink = "#f4f4f2",
      dim = "#8b8f98",
      hot = "#ffcf1f";
    const back = (q: Pen, [w, l]: [number, number]) => {
      q.box(0, 0, w, l, 5, "#06070a");
      for (let i = -5; i <= 5; i++)
        for (const y of [-l / 2 + 14, l / 2 - 14])
          hex(q, i * 26, y, 13, "#0d1016");
    };
    back(k, this.size[0]);
    k.disc(r.x, r.y, 60, k.glow(r.x, r.y, 60, "#20242e", "#080a0e"));
    k.arc(r.x, r.y, 57, 3.4, "#2b2f3a", r.from, r.to);
    k.arc(r.x, r.y, 57, 3.4, hot, r.from, r.from + 3.8 * 0.55);
    k.arc(r.x, r.y, 57, 3.4, "#e5281c", r.from + (3.8 * 6.8) / 8, r.to);
    k.scale(r, 8, 5, {
      ink,
      say: (i) => String(i),
      num: 0.12,
      at: 0.76,
      red: 6.8,
      long: 0.11,
    });
    k.text("km/h", 0, -21, 3.6, dim);
    k.text("rpm x1000", 0, -46, 2.8, dim);
    for (const [d, a, b, t] of [
      [h, "C", "H", "WATER"],
      [f, "E", "F", "FUEL"],
    ] as const) {
      const s = Math.sign(d.x);
      k.arc(
        d.x,
        d.y,
        24,
        2.6,
        "#343946",
        Math.min(d.from, d.to),
        Math.max(d.from, d.to),
      );
      k.arc(
        d.x,
        d.y,
        24,
        2.6,
        s < 0 ? "#e5281c" : "#e5281c",
        s < 0 ? -0.75 : 1.95,
        s < 0 ? -0.5 : 2.2,
      );
      k.text(a, d.x + s * 13, d.y - 21, 4, dim, 600);
      k.text(b, d.x + s * 6, d.y + 25, 4, dim, 600);
      k.text(t, d.x - s * 3, d.y - 14, 2.8, dim);
    }
    if (up) {
      /* the car from above, with the air in its tyres */ back(
        up,
        this.size[1],
      );
      up.box(0, 0, 46, 92, 15, "#c9ccd4", 1);
      up.box(0, 11, 35, 17, 6, "#59606e", 0.8);
      up.box(0, -22, 35, 34, 6, "#59606e", 0.8);
      for (const x of [-1, 1])
        for (const y of [28, -28]) {
          up.box(x * 25, y, 7, 19, 2, hot);
          up.text("2.6", x * 58, y + 2, 9, ink, 600);
          up.text("bar", x * 58, y - 8, 3.4, dim);
          up.line("#3b404c", 0.5, [x * 31, y], [x * 46, y]);
        }
      up.text("TYRES", -118, 45, 4, dim, 600, "left");
    }
    if (low) {
      back(low, this.size[2]);
      for (const x of [-1, 1]) {
        low.text(x < 0 ? "21.5°" : "22.0°", x * 92, 12, 14, ink, 500);
        low.arc(x * 92, 10, 30, 1.6, "#2b2f3a", -2.2, 2.2);
        low.arc(
          x * 92,
          10,
          30,
          1.6,
          x < 0 ? "#59c4ff" : "#ff8a3a",
          -2.2,
          x < 0 ? 0.1 : 0.4,
        );
      }
      for (let i = 0; i < 3; i++)
        low.arc(
          0,
          14,
          13,
          6,
          i ? "#39404e" : "#59c4ff",
          i * 2.09,
          i * 2.09 + 1.25,
        );
      for (let i = 0; i < 7; i++)
        low.box(
          -18 + i * 6,
          -9,
          4,
          4 + i * 1.3,
          0.8,
          i < 3 ? "#59c4ff" : "#2b2f3a",
        );
      ["AUTO", "A/C", "FRONT", "REAR", "SYNC"].forEach((t, i) => {
        low.box(-108 + i * 54, -40, 48, 17, 3, i < 2 ? "#253043" : "#12151c");
        low.text(t, -108 + i * 54, -40, 4.6, i < 2 ? "#8fd2ff" : dim, 600);
      });
    }
  },
};
function hex(k: Pen, x: number, y: number, r: number, color: string) {
  k.line(
    color,
    0.8,
    ...Array.from({ length: 7 }, (_, i): [number, number] => [
      x + r * Math.cos((i * Math.PI) / 3),
      y + r * Math.sin((i * Math.PI) / 3),
    ]),
  );
}
/** Pagani: silver faces with dark figures, like a watch; four small ones in the middle of the dashboard. */
const UTOPIA: Face = {
  size: [
    [244, 110],
    [262, 58],
  ],
  day: 0.02,
  dials: [
    {
      x: -69,
      y: 0,
      r: 50,
      ...ROUND,
      top: 400,
      of: "kmh",
      color: 0xb3121c,
      w: 1.8,
      cap: 7,
    },
    {
      x: 69,
      y: 0,
      r: 50,
      ...ROUND,
      top: 9,
      of: "revs",
      color: 0xb3121c,
      w: 1.8,
      cap: 7,
    },
    ...(["fuel", "heat", "oil", "boost"] as const).map((of, i): Dial => ({
      p: 1,
      x: -100.5 + i * 67,
      y: 0,
      r: 24,
      from: -2.1,
      to: 2.1,
      top: 1,
      of,
      color: 0xb3121c,
      w: 1.3,
      cap: 4,
    })),
  ],
  counts: [{ x: 0, y: 6, h: 13, of: "gear", color: 0xffd9a0 }],
  mode: [0, 0, -13, 3.2],
  arrows: [0, 0, 33, 9],
  low: [1, -100.5, -13],
  draw([k, small]) {
    const [s, r, ...four] = this.dials,
      ink = "#14161a";
    const plate = (q: Pen, d: Dial, R: number) => {
      q.disc(d.x, d.y, R, q.glow(d.x, d.y, R, "#d9d6cd", "#b3b0a7"));
      for (let i = 1; i < 9; i++)
        q.arc(d.x, d.y, (d.r * 0.5 * i) / 9, 0.12, "rgba(60,58,52,.35)");
      q.arc(d.x, d.y, d.r * 0.54, 0.5, "#7d7a72");
      q.arc(d.x, d.y, R - 0.6, 1.1, "#4a4a4a");
    };
    k.box(0, 0, 27, 43, 4, "#0a0a0c");
    for (const d of [s, r]) plate(k, d, 53.4);
    k.scale(s, 8, 5, { ink, say: (i) => String(i * 50), num: 0.12, at: 0.72 });
    k.scale(r, 9, 5, {
      ink,
      say: (i) => String(i),
      num: 0.155,
      at: 0.73,
      red: 7,
    });
    k.text("km/h", s.x, -17, 3.6, ink, 600);
    k.text("rpm x1000", r.x, -17, 3, ink, 600);
    if (!small) return;
    four.forEach((d, i) => {
      plate(small, d, 26.4);
      small.scale(d, 2, 4, {
        ink,
        say: (j) =>
          [
            ["E", "½", "F"],
            ["50", "90", "130"],
            ["0", "5", "10"],
            ["0", "1", "2"],
          ][i][j],
        num: 0.19,
        at: 0.68,
        red: i === 1 ? 1.76 : undefined,
        long: 0.17,
        bold: 1.3,
      });
      small.text(["FUEL", "WATER", "OIL", "BOOST"][i], d.x, -9.5, 3, ink, 600);
    });
  },
};
/** Patrol: plain round dials, as in any car of its age. */
const PATROL: Face = {
  size: [
    [364, 114],
    [192, 58],
  ],
  day: 0.02,
  dials: [
    { x: -50.5, y: 2, r: 42, ...ROUND, top: 7, of: "revs", w: 2.2, cap: 6.5 },
    { x: 50.5, y: 2, r: 42, ...ROUND, top: 220, of: "kmh", w: 2.2, cap: 6.5 },
    {
      x: -138.5,
      y: -10,
      r: 26,
      from: -1,
      to: 1,
      top: 1,
      of: "heat",
      w: 1.8,
      cap: 5,
    },
    {
      x: 138.5,
      y: -10,
      r: 26,
      from: -1,
      to: 1,
      top: 1,
      of: "fuel",
      w: 1.8,
      cap: 5,
    },
  ],
  arrows: [0, 0, 50, 9],
  low: [0, 138.5, -31],
  draw([k, radio]) {
    const [r, s, h, f] = this.dials,
      ink = "#ebe7dc",
      dim = "#a9a597";
    k.box(0, 0, 364, 114, 14, "#0b0b0c");
    for (const d of this.dials)
      k.disc(
        d.x,
        d.y,
        d.r + 3.2,
        k.glow(d.x, d.y, d.r + 3, "#161617", "#060607"),
      );
    k.scale(r, 7, 5, {
      ink,
      say: (i) => String(i),
      num: 0.155,
      at: 0.7,
      red: 5,
    });
    k.scale(s, 11, 4, {
      ink,
      say: (i) => (i % 2 ? null : String(i * 20)),
      num: 0.14,
      at: 0.67,
    });
    k.text("x1000 r/min", r.x, -22, 3, dim);
    k.text("km/h", s.x, -22, 3.8, dim);
    k.scale(h, 2, 2, {
      ink,
      say: (i) => ["C", null, "H"][i],
      num: 0.21,
      at: 0.62,
      red: 1.7,
      bold: 1.2,
    });
    k.scale(f, 2, 2, {
      ink,
      say: (i) => ["E", null, "F"][i],
      num: 0.21,
      at: 0.62,
      bold: 1.2,
    });
    k.text("TEMP", h.x, -31, 3.4, dim);
    pump(k, f.x, -31, 7, ink);
    k.text("4WD", 0, -42, 4, "#4fce62", 700);
    if (!radio) return;
    radio.box(0, 0, 192, 58, 3, "#0d0d0e");
    radio.box(0, 9, 118, 26, 2, "#10241d");
    radio.text("FM 87.5", 0, 9, 11, "#7dffcf", 500);
    for (const x of [-1, 1]) {
      radio.disc(x * 78, 6, 13, "#232325");
      radio.disc(x * 78, 6, 10.5, "#38383b");
      radio.line("#e8e4d8", 1, [x * 78, 9], [x * 78, 15]);
    }
    for (let i = 0; i < 6; i++) {
      radio.box(-50 + i * 20, -17, 17, 8.5, 1, "#2a2a2d");
      radio.text(String(i + 1), -50 + i * 20, -17, 4, dim);
    }
  },
};
const FACES: Record<string, Face> = {
  bugatti: BUGATTI,
  urus: URUS,
  utopia: UTOPIA,
  patrol: PATROL,
};
/** Real engines turn faster than the one the sound was made for; here the needle shows what such an engine would. */
const REDLINE: Record<string, number> = {
  bugatti: 6.7,
  urus: 6.8,
  utopia: 6.9,
  patrol: 5.2,
};
type Cell = [number, number, number, number];
interface Sheet {
  tex: THREE.CanvasTexture;
  panels: Cell[];
  marks: Map<string, { uv: Cell; wide: number }>;
}
/** The painted panels of one car on one sheet, and beside them all that is laid over them: digits, needle, cap, arrow, lamp. */
function paint(f: Face, top: number, words: string[]): Sheet {
  const spots: Cell[] = [],
    marks = [..."0123456789PNR", ...words, "needle", "disc", "arrow", "pump"];
  let x = 0,
    y = 0,
    row = 0;
  const put = (w: number, h: number) => {
    if (x + w > SIDE) {
      x = 0;
      y += row + 6;
      row = 0;
    }
    spots.push([x, y, w, h]);
    x += w + 6;
    row = Math.max(row, h);
  };
  const cv = document.createElement("canvas"),
    c = cv.getContext("2d")!,
    wide = (m: string) => {
      c.font = `600 64px ${SANS}`;
      return m.length === 1
        ? 46
        : words.includes(m)
          ? Math.ceil(c.measureText(m).width) + 8
          : m === "needle"
            ? 12
            : 64;
    };
  for (const [w, h] of f.size) put(w * PX, h * PX);
  for (const m of marks) put(wide(m), 64);
  cv.width = SIDE;
  cv.height = Math.ceil((y + row + 4) / 4) * 4;
  f.draw(
    f.size.map(
      (_, i) =>
        new Pen(
          c,
          spots[i][0] + spots[i][2] / 2,
          spots[i][1] + spots[i][3] / 2,
        ),
    ),
    top,
  );
  const out: Sheet["marks"] = new Map(),
    uv = ([a, b, w, h]: Cell): Cell => [
      a / cv.width,
      1 - (b + h) / cv.height,
      (a + w) / cv.width,
      1 - b / cv.height,
    ];
  marks.forEach((m, i) => {
    const s = spots[f.size.length + i],
      [a, b, w, h] = s;
    const k = new Pen(c, a + w / 2, b + h / 2);
    c.fillStyle = "#fff";
    if (m === "needle") {
      const g = c.createLinearGradient(a, 0, a + w, 0);
      [0, 0.22, 0.78, 1].forEach((t, j) =>
        g.addColorStop(t, j % 3 ? "#fff" : "rgba(255,255,255,0)"),
      );
      c.fillStyle = g;
      c.fillRect(a, b, w, h);
    } else if (m === "disc") k.disc(0, 0, 10, "#fff");
    else if (m === "pump") pump(k, 0, 0, 18, "#fff");
    else if (m === "arrow") {
      c.beginPath();
      c.moveTo(a + 4, b + 32);
      c.lineTo(a + 34, b + 6);
      c.lineTo(a + 34, b + 20);
      c.lineTo(a + 60, b + 20);
      c.lineTo(a + 60, b + 44);
      c.lineTo(a + 34, b + 44);
      c.lineTo(a + 34, b + 58);
      c.fill();
    } else k.text(m, 0, 0, 46 / PX, "#fff", 600);
    out.set(m, { uv: uv(s), wide: w / 46 });
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, panels: spots.slice(0, f.size.length).map(uv), marks: out };
}
const e = new THREE.Vector3(),
  p = new THREE.Vector3(),
  q = new THREE.Vector3(),
  n = new THREE.Vector3(),
  col = new THREE.Color(),
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  NEED = 0xff5a1e,
  MOST = 40;
/** Where a panel lies in the car: its middle, to the driver's right, up, and towards him. */
interface Place {
  at: THREE.Vector3;
  x: THREE.Vector3;
  y: THREE.Vector3;
  z: THREE.Vector3;
}
/** The gauges of the vehicle the player drives. They move from car to car. */
export class Dash {
  root = new THREE.Group();
  private box: THREE.Mesh;
  private face: THREE.Mesh;
  private live: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  private over: THREE.MeshBasicMaterial;
  private sheets = new Map<string, Sheet>();
  private spots = new Map<string, Place[] | null>();
  private car: Car | null = null;
  private f = PLAIN;
  private sheet!: Sheet;
  private at: Place[] = [];
  private k = 1;
  private top = 100;
  private now: Record<Read, number> = {
    kmh: 0,
    revs: 0,
    fuel: 0,
    heat: 0,
    load: 0,
    boost: 0,
    oil: 0,
  };
  private i = 0;
  constructor(adopt: (m: THREE.Material) => void) {
    this.root.name = "veh_dash";
    const dark = new THREE.MeshStandardMaterial({
      color: 0x0e0d0c,
      roughness: 0.85,
    });
    adopt(dark);
    const hood = new THREE.BoxGeometry(0.29, 0.012, 0.075).translate(
        0,
        0.068,
        0.012,
      ),
      back = new THREE.BoxGeometry(0.285, 0.13, 0.05).translate(0, 0, -0.028);
    this.box = new THREE.Mesh(mergeGeometries([hood, back]), dark);
    this.mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.4,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      alphaTest: 0.5,
    });
    adopt(this.mat);
    this.over = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const quads = (many: number, attrs: [string, number][]) => {
      const g = new THREE.BufferGeometry(),
        ix: number[] = [];
      for (const [name, size] of attrs)
        g.setAttribute(
          name,
          new THREE.BufferAttribute(new Float32Array(many * 4 * size), size),
        );
      for (let i = 0; i < many; i++)
        ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      g.setIndex(ix);
      return g;
    };
    this.face = new THREE.Mesh(
      quads(6, [
        ["position", 3],
        ["normal", 3],
        ["uv", 2],
      ]),
      this.mat,
    );
    this.live = new THREE.Mesh(
      quads(MOST, [
        ["position", 3],
        ["color", 3],
        ["uv", 2],
      ]),
      this.over,
    );
    this.live.renderOrder = 1;
    this.face.frustumCulled = this.live.frustumCulled = false;
    this.root.add(this.box, this.face, this.live);
    this.root.visible = false;
  }
  /** As it looks in a car, to be prepared while the game loads; `put` takes it away again. */
  early() {
    this.load(
      "",
      PLAIN,
      180,
      [],
      [
        {
          at: p.set(0, 0, 0).clone(),
          x: X.clone(),
          y: Y.clone(),
          z: new THREE.Vector3(0, 0, 1),
        },
      ],
      0.86,
    );
    this.draw(null);
    this.root.visible = true;
    return this.root;
  }
  put() {
    this.root.removeFromParent();
    this.root.visible = false;
  }
  private load(
    key: string,
    f: Face,
    top: number,
    words: string[],
    at: Place[],
    k: number,
  ) {
    let s = this.sheets.get(key + top);
    if (!s) this.sheets.set(key + top, (s = paint(f, top, words)));
    this.f = f;
    this.sheet = s;
    this.at = at;
    this.k = k / 1000;
    this.top = top;
    this.mat.map = this.mat.emissiveMap = this.over.map = s.tex;
    this.mat.needsUpdate = this.over.needsUpdate = true;
    const g = this.face.geometry,
      P = g.attributes.position as THREE.BufferAttribute,
      N = g.attributes.normal as THREE.BufferAttribute,
      U = g.attributes.uv as THREE.BufferAttribute;
    const many = Math.min(at.length, f.size.length);
    for (let i = 0; i < many; i++) {
      const [w, h] = f.size[i],
        u = s.panels[i],
        o = at[i];
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].forEach(([a, b], j) => {
        p.copy(o.at)
          .addScaledVector(o.x, ((a * w) / 2) * this.k)
          .addScaledVector(o.y, ((b * h) / 2) * this.k);
        P.setXYZ(i * 4 + j, p.x, p.y, p.z);
        N.setXYZ(i * 4 + j, o.z.x, o.z.y, o.z.z);
        U.setXY(i * 4 + j, u[a < 0 ? 0 : 2], u[b < 0 ? 1 : 3]);
      });
    }
    g.setDrawRange(0, many * 6);
    P.needsUpdate = N.needsUpdate = U.needsUpdate = true;
    this.box.visible = f === PLAIN;
    if (f === PLAIN) {
      this.box.position.copy(at[0].at);
      this.box.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(at[0].x, at[0].y, at[0].z),
      );
      this.box.scale.setScalar(k);
    }
  }
  /** Lays a mark on a panel: its middle, its size, how far it is turned. */
  private mark(
    name: string,
    panel: number,
    x: number,
    y: number,
    w: number,
    h: number,
    turn = 0,
    color = 0xffffff,
    dim = 1,
  ) {
    const o = this.at[panel],
      m = this.sheet.marks.get(name);
    if (!o || !m || this.i >= MOST) return;
    const g = this.live.geometry,
      P = g.attributes.position as THREE.BufferAttribute,
      C = g.attributes.color as THREE.BufferAttribute,
      U = g.attributes.uv as THREE.BufferAttribute;
    const s = Math.sin(turn),
      c = Math.cos(turn),
      i = this.i++ * 4;
    col.setHex(color).multiplyScalar(dim);
    for (let j = 0; j < 4; j++) {
      const a = (j === 0 || j === 3 ? -w : w) / 2,
        b = (j < 2 ? -h : h) / 2;
      p.copy(o.at)
        .addScaledVector(o.x, (x + a * c + b * s) * this.k)
        .addScaledVector(o.y, (y - a * s + b * c) * this.k)
        .addScaledVector(o.z, 0.0022);
      P.setXYZ(i + j, p.x, p.y, p.z);
      C.setXYZ(i + j, col.r, col.g, col.b);
      U.setXY(i + j, m.uv[a < 0 ? 0 : 2], m.uv[b < 0 ? 1 : 3]);
    }
  }
  private word(
    t: string,
    panel: number,
    x: number,
    y: number,
    h: number,
    color: number,
    dim: number,
  ) {
    const w = h * 0.86;
    if (this.sheet.marks.has(t))
      this.mark(
        t,
        panel,
        x,
        y,
        h * this.sheet.marks.get(t)!.wide,
        (h * 64) / 46,
        0,
        color,
        dim,
      );
    else
      [...t].forEach((l, i) =>
        this.mark(
          l,
          panel,
          x + (i - (t.length - 1) / 2) * w,
          y,
          h,
          (h * 64) / 46,
          0,
          color,
          dim,
        ),
      );
  }
  private draw(c: Car | null, night = 0) {
    const f = this.f,
      lit = c?.lights ? 1 : 0.35 + 0.65 * (1 - night),
      bright = Math.max(lit, f.day > 0.2 ? 1 : 0);
    this.i = 0;
    for (const d of f.dials) {
      const a =
          d.from +
          (d.to - d.from) *
            clamp(this.now[d.of] / (d.top || this.top), 0, 1.03),
        near = d.in ?? -d.r * 0.2,
        far = d.r * 0.93;
      this.mark(
        "needle",
        d.p ?? 0,
        d.x + (Math.sin(a) * (near + far)) / 2,
        d.y + (Math.cos(a) * (near + far)) / 2,
        d.w ?? 2,
        far - near,
        a,
        d.color ?? NEED,
        bright,
      );
      if (d.cap)
        this.mark(
          "disc",
          d.p ?? 0,
          d.x,
          d.y,
          d.cap * 2.1,
          d.cap * 2.1,
          0,
          0x101011,
        );
    }
    for (const t of f.counts ?? [])
      this.word(
        t.of === "kmh"
          ? String(Math.round(this.now.kmh))
          : c && c.speed < -0.3
            ? "R"
            : String(c?.gear ?? 1),
        t.p ?? 0,
        t.x,
        t.y,
        t.h,
        t.color ?? 0xffffff,
        f.day > 0.2 ? 1 : lit * 0.9,
      );
    const way = c?.special?.now;
    if (f.mode && way)
      this.word(
        way.name.toUpperCase(),
        f.mode[0],
        f.mode[1],
        f.mode[2],
        f.mode[3],
        0xffcf6a,
        bright,
      );
    const b = c?.blinking ?? 6,
      [ap, ax, ay, off] = f.arrows;
    if (b & 2) this.mark("arrow", ap, ax - off, ay, 8, 8, 0, 0x27d04a);
    if (b & 4) this.mark("arrow", ap, ax + off, ay, 8, 8, Math.PI, 0x27d04a);
    if (!c || (!c.dead && c.fuel < 0.12))
      this.mark("pump", f.low[0], f.low[1], f.low[2], 8, 8, 0, 0xffa21a);
    const g = this.live.geometry;
    g.setDrawRange(0, this.i * 6);
    for (const k of ["position", "color", "uv"])
      g.attributes[k].needsUpdate = true;
  }
  /** Where the panels lie: the model of a car with an inside of its own says it, in the others one is put on the dashboard, seen from the seat through the upper half of the wheel. */
  private spot(c: Car): Place[] | null {
    let s = this.spots.get(c.look);
    if (s !== undefined) return s;
    s = null;
    const w = c.model.wheel;
    if (w?.panels && FACES[c.look]) {
      s = [];
      for (let i = 0; i + 4 < w.panels.length; i += 5) {
        const [x, y, z, a, b] = w.panels.slice(i, i + 5),
          o: Place = {
            at: new THREE.Vector3(x, y, z),
            x: new THREE.Vector3(-Math.cos(b), 0, -Math.sin(b)),
            z: new THREE.Vector3(
              Math.sin(b) * Math.cos(a),
              Math.sin(a),
              -Math.cos(a) * Math.cos(b),
            ),
            y: new THREE.Vector3(),
          };
        o.y.crossVectors(o.z, o.x);
        s.push(o);
      }
    } else if (w && !c.spec.bike && c.kind !== "zarang") {
      e.set(...c.spec.seat);
      e.y += c.spec.mass > 6000 ? 0.82 : 0.67;
      e.z += 0.06;
      q.copy(w.pos)
        .addScaledVector(w.up, w.r * 0.6)
        .sub(e);
      const reach = q.length();
      q.normalize();
      let d = reach + 0.2;
      const m2 = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      /* in front of whatever is there, all of it */ for (const [a, k] of [
        [0, 0],
        [0, -0.055],
        [-0.13, -0.055],
        [0.13, -0.055],
        [-0.13, 0.05],
        [0.13, 0.05],
      ]) {
        const to = e
          .clone()
          .addScaledVector(q, reach + 0.1)
          .addScaledVector(X, a);
        to.y += k;
        const v = to.sub(e).normalize(),
          ray = new THREE.Raycaster(e.clone(), v, reach + 0.02, reach + 0.5);
        for (const b of c.model.body)
          if (!b.glass)
            for (const h of ray.intersectObject(
              new THREE.Mesh(b.geo[0], m2),
              false,
            ))
              d = Math.min(d, h.distance * v.dot(q) - 0.012);
      }
      /* but always behind the rim */ for (const a of [-0.055, 0.055])
        d = Math.max(
          d,
          -(p.copy(e).sub(w.pos).addScaledVector(Y, a).dot(w.axis) + 0.03) /
            q.dot(w.axis),
        );
      n.copy(q).negate();
      const x = new THREE.Vector3().crossVectors(Y, n).normalize();
      s = [
        {
          at: e.clone().addScaledVector(q, d),
          x,
          y: new THREE.Vector3().crossVectors(n, x),
          z: n.clone(),
        },
      ];
    }
    this.spots.set(c.look, s);
    return s;
  }
  update(dt: number, c: Car | null, night: number, inside: boolean) {
    if (c !== this.car) {
      this.root.removeFromParent();
      this.car = c;
      const s = c && this.spot(c);
      if (s) {
        const own = c!.model.wheel?.panels && FACES[c!.look];
        const most = c!.spec.top * 3.0;
        c!.root.add(this.root);
        this.load(
          own ? c!.look : "",
          own || PLAIN,
          [60, 100, 140, 180, 360].find((t) => t >= most) ?? 180,
          own
            ? (c!.spec.skills?.modes ?? []).map((m) => m.name.toUpperCase())
            : [],
          s,
          own ? 1 : 0.86,
        );
        for (const k in this.now) this.now[k as Read] = 0;
      }
    }
    if (!c || !this.root.parent) return;
    /* gauges of its own can be seen through the side window too */ const near =
      inside || (this.f !== PLAIN && c.camD < 5);
    this.root.visible = near;
    if (!near) return;
    const on = !c.dead,
      N = this.now,
      go = (k: Read, to: number, rate: number) =>
        (N[k] += ((on ? to : 0) - N[k]) * Math.min(1, dt * rate)),
      turns = clamp((c.rpm - 850) / 4950, 0, 1.05);
    go("kmh", Math.abs(c.speed) * 3.6, 9);
    go(
      "revs",
      c.rpm > 60 ? 0.85 + turns * ((REDLINE[c.look] ?? 6) - 0.85) : 0,
      16,
    );
    go("fuel", c.fuel, 1.6); /* a float in a tank is slow */
    go("heat", c.rpm > 60 ? 0.48 + turns * 0.05 : 0.1, 0.25);
    go("load", c.throttle * (0.12 + 0.88 * turns), 7);
    go("boost", c.throttle * (0.05 + 0.8 * turns), 3);
    go("oil", c.rpm > 60 ? 0.28 + turns * 0.42 : 0, 4);
    this.mat.emissiveIntensity = Math.max(this.f.day, c.lights ? 0.75 : 0.02);
    this.draw(c, night);
  }
}
