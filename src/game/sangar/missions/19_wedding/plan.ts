import type { Pair } from "../../../../core/read";
import type { Game } from "../../../../core/types";
import type { MapArt } from "../../../../ui/mapdraw";
import {
  BAY,
  CARS,
  CRATES,
  GATE,
  HUT,
  LAND,
  OWN,
  RUG,
  START,
  type P2,
} from "./place";
import { PLAN, type Way } from "./words";
/** Her sheet over the picture: the hall and its car park drawn from the real map, the gate, the five cars, the drivers, and the three ways in with what each gives and costs. */
const CSS = `
.m19-plan{position:absolute;right:2.2rem;top:4rem;width:27rem;padding:.8rem 1.2rem .9rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m19-plan h3{margin:0 0 .3rem;font-weight:500;font-size:1.3rem;line-height:1.35}.m19-plan .map{position:relative;width:100%;aspect-ratio:1.5;overflow:hidden;border:.1rem solid rgba(59,42,24,.45)}
.m19-plan canvas,.m19-plan svg{position:absolute;left:0;top:0;width:100%;height:100%}.m19-plan svg text{font-size:4.6px;font-weight:700;fill:#241810;paint-order:stroke;stroke:#f3e8cc;stroke-width:1.3px}
.m19-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.32rem;margin-top:.36rem}.m19-plan h4{margin:0;font-weight:500;font-size:1.14rem;line-height:1.3}.m19-plan p{margin:0;font-size:1rem;line-height:1.32}
.m19-plan b{font-weight:500}.m19-plan .bad b{color:#a4321c}.m19-plan .good b{color:#1d6a4d}`;
/** Metres that the sheet shows, round this middle. */
const MID: P2 = [1097, -1570],
  WIDE = 120,
  HIGH = 80,
  X = (x: number) => (x - MID[0] + WIDE / 2).toFixed(1),
  Z = (z: number) => (z - MID[1] + HIGH / 2).toFixed(1),
  line = (p: P2[]) =>
    p.map(([x, z], i) => `${i ? "L" : "M"}${X(x)} ${Z(z)}`).join(""),
  WAYS: Record<Way, P2[]> = {
    staff: [[START.staff.x, START.staff.z], [1124, -1570], GATE, HUT],
    guest: [[OWN.x, OWN.z], [1127, -1568], GATE, [BAY.x, BAY.z]],
    wall: [[START.wall.x, START.wall.z], [1104, -1555], CRATES, LAND],
  };
/** Where each way's number stands. */
const NUM: Record<Way, P2> = {
  staff: [1121.5, -1559],
  guest: [1129.5, -1549],
  wall: [1104, -1555],
};
const row = (tag: string, cls: string, w: Pair, lead?: Pair) =>
  `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ""}${w[0]}</${tag}>`;
export function sheet(g: Game) {
  const e = document.createElement("div");
  e.className = "m19-plan";
  const dot = (p: P2, t: string, c: string, dx = 3.4, dy = 1.8) =>
      `<circle cx="${X(p[0])}" cy="${Z(p[1])}" r="2" fill="${c}" stroke="#f3e8cc" stroke-width=".6"/><text x="${+X(p[0]) + dx}" y="${+Z(p[1]) + dy}">${t}</text>`,
    way = (k: Way, n: number) => {
      const p = WAYS[k],
        [x, z] = NUM[k];
      return `<path d="${line(p)}" fill="none" stroke="#1d6a4d" stroke-width="1.2" stroke-dasharray="3.4 2.2"/><circle cx="${X(x)}" cy="${Z(z)}" r="3.6" fill="#e9dcbd" stroke="#1d6a4d" stroke-width=".9"/><text x="${X(x)}" y="${+Z(z) + 1.7}" text-anchor="middle">${n}</text>`;
    };
  const M = PLAN.marks,
    cars = CARS.map(
      ([x, z]) =>
        `<rect x="${+X(x) - 2.4}" y="${+Z(z) - 1}" width="4.8" height="2" rx=".5" fill="#241810"/>`,
    ).join(""),
    svg =
      `<svg viewBox="0 0 ${WIDE} ${HIGH}">${cars}${way("staff", 1)}${way("guest", 2)}${way("wall", 3)}` +
      dot(RUG, M.tea, "#a4321c", -9, -3.4) +
      dot(GATE, M.gate, "#a4321c", 3.4, 1.8) +
      `<text x="${X(CARS[3][0])}" y="${+Z(CARS[3][1]) + 6.2}" text-anchor="middle">${M.cars}</text><text x="${X(1046)}" y="${Z(-1588)}" text-anchor="middle">${M.hall}</text><text x="${X(1078)}" y="${+Z(-1556) - 3}" text-anchor="middle">${M.wall}</text></svg>`;
  e.innerHTML =
    `<style>${CSS}</style>${row("h3", "", PLAN.title)}<div class="map"><canvas></canvas>${svg}</div><section>${row("h4", "", PLAN.ask)}</section>` +
    (Object.keys(PLAN.ways) as Way[])
      .map((k, i) => {
        const p = PLAN.ways[k];
        return `<section>${row("h4", "", [`${i + 1}. ${p.name[0]}`])}${row("p", "good", p.good, PLAN.good)}${row("p", "bad", p.bad, PLAN.bad)}</section>`;
      })
      .join("");
  const c = e.querySelector("canvas")!,
    s = 6;
  c.width = WIDE * s;
  c.height = HIGH * s;
  try {
    const x = c.getContext("2d")!;
    (g.ui as unknown as { art: MapArt }).art.draw(x, {
      cx: MID[0],
      cz: MID[1],
      s,
      w: c.width,
      h: c.height,
      d: 2,
    });
    x.restore();
  } catch (err) {
    console.error("[plan] map", err);
  }
  /* the whole sheet stays on the screen, whatever its height */ const fit =
    () => {
      const room =
        (e.parentElement?.clientHeight ?? innerHeight) - e.offsetTop - 14;
      if (e.offsetHeight > room && room > 0)
        e.style.transform = `scale(${(room / e.offsetHeight).toFixed(3)})`;
    };
  setTimeout(fit, 0);
  setTimeout(fit, 400);
  return e;
}
