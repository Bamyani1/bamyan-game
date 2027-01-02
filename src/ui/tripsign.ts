/** The road signs on the drawn map: to the bus station and to the ski hill, and back to Bamyan from the places the minivans go to. They stand where a minivan waits. When that spot is outside the picture, it stays at its edge and points there. */
import type { World } from '../world/world';
import { AMIR, home, KABUL, NEARBY } from '../world/amir/rides';
import { busStop, lakeStop } from '../world/amir/stops';
import { badge } from './mapdraw';
import { TESTERS } from '../core/testers';
import { ONLY } from '../core/edition';
import { here } from '../city';
import { PLACES, type Place } from './places';
const INK = '#f2efe2',
  BLUE = '#1b4f9b';
/** How to get there, in both languages. The key itself stands beside the minivan. */
export const HOW: [string, string] = [
  'Stop beside the minivan. Drive there in your own car, or on foot ride in the minivan. Finish your mission or job first.',
  'پهلوی مینی‌بوس ایستاد شو. با موتر خودت می‌روی، پیاده در مینی‌بوس می‌نشینی. اول ماموریت یا کارت را تمام کن.',
];
/** The same for the bus station. */
export const LIST =
  'The minivans go to nine places. Stop at the big board and pick one: ride along on foot, or drive there in your own car. Finish your mission or job first.';
let made: { station: Place; lakes: Place; home: Place[] } | null = null;
/** The signs of the land the player is in: the bus station and the ski hill, and the minivan home where that is nearer than the station. */
export function tripSigns(w: World, me: { x: number; z: number }): Place[] {
  const far = (p: { x: number; z: number }) => Math.hypot(p.x - me.x, p.z - me.z),
    away = (p: Place): Place => ({ ...p, km: far(p) > 950 ? Math.round(far(p) / 1000) : Math.max(0.1, Math.round(far(p) / 100) / 10) }),
    hill = w.valley?.runs?.length && !w.atLakes && PLACES.find((p) => p.k === 'ski'),
    ski = hill ? [away(hill)] : [];
  const put = (id: string, en: string, fa: string, v: { x: number; z: number }, km: number): Place => ({
    id,
    en,
    fa,
    x: v.x,
    z: v.z,
    k: 'bus',
    imp: 3,
    r: 0,
    km,
  });
  if (here.id === 'kabul') return ONLY ? [] : [put('trip', ...home(KABUL), KABUL.stop(w).van, KABUL.km)];
  if (!w.amir || TESTERS) return ski;
  made ??= {
    station: put('station', 'Bus station', 'ترمینل', busStop(w).van, 0),
    lakes: put('trip', ...home(AMIR), lakeStop(w).van, AMIR.km),
    home: NEARBY.filter((r) => r.km > 3).map((r) => put('trip', ...home(r), r.stop(w).van, r.km)),
  };
  if (w.atLakes) return [made.lakes];
  const back = [...made.home].sort((a, b) => far(a) - far(b))[0];
  return [away(made.station), ...(far(back) < far(made.station) ? [back] : []), ...ski];
}
export type Box = [number, number, number, number];
export interface Board {
  p: Place;
  /** the board */ box: Box;
  /** the spot, or null when it is outside the picture */ foot: [number, number] | null;
  /** the way to the spot, seen from the board */ turn: number;
}
/** Finds room for the sign: x,y is its spot in the picture, room the part of the picture nothing else covers, R the size of a letter. busy: marks it should not cover if there is another way. */
function board(x: CanvasRenderingContext2D, p: Place, X: number, Y: number, room: Box, R: number, busy: Box[] = []): Board {
  x.save();
  x.font = `600 ${1.12 * R}px Kufi`;
  const w = Math.max(x.measureText(p.en).width + 5.2 * R, 11 * R),
    h = 3.5 * R;
  x.restore();
  const seen = X > room[0] && X < room[2] && Y > room[1] && Y < room[3],
    keep = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
    cx = keep(X, room[0] + w / 2 + 1.4 * R, room[2] - w / 2 - 1.4 * R),
    high = (y: number) => keep(y, room[1] + h / 2 + 1.4 * R, room[3] - h / 2 - 1.4 * R),
    up = Y - 2.2 * R - h / 2,
    down = Y + 2.2 * R + h / 2,
    over = (y: number) => busy.filter((b) => b[2] > cx - w / 2 && b[0] < cx + w / 2 && b[3] > y - h / 2 && b[1] < y + h / 2).length,
    under = Y - h - 2.6 * R < room[1] || (Y + h + 2.6 * R < room[3] && over(down) < over(up)),
    cy = high(!seen ? Y : under ? down : up);
  return { p, box: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], foot: seen ? [X, Y] : null, turn: Math.atan2(Y - cy, X - cx) };
}
/** All signs of the picture. Two at the same edge stand side by side. */
export function allBoards(x: CanvasRenderingContext2D, l: Place[], at: (p: Place) => [number, number], room: Box, R: number, busy: Box[]) {
  const out: Board[] = [];
  for (const p of l) {
    const [X, Y] = at(p),
      b = board(x, p, X, Y, room, R, busy);
    for (const { box: o } of b.foot ? [] : out) {
      const q = b.box,
        w = q[2] - q[0];
      if (q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3]) continue;
      q[0] = o[2] + w + 2 * R < room[2] ? o[2] + R : o[0] - w - R;
      q[2] = q[0] + w;
      b.turn = Math.atan2(Y - (q[1] + q[3]) / 2, X - (q[0] + q[2]) / 2);
    }
    out.push(b);
  }
  return out;
}
export function drawBoard(x: CanvasRenderingContext2D, b: Board, R: number, dari: boolean) {
  const [x0, y0, x1, y1] = b.box,
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  x.save();
  x.lineJoin = 'round';
  if (b.foot) {
    x.strokeStyle = '#4b3a2a';
    x.lineWidth = 0.28 * R;
    x.beginPath();
    x.moveTo(Math.max(x0 + R, Math.min(x1 - R, b.foot[0])), cy);
    x.lineTo(b.foot[0], b.foot[1]);
    x.stroke();
    x.save();
    x.translate(b.foot[0], b.foot[1]);
    badge(x, b.p.k, 0.8 * R, false, BLUE);
    x.restore();
  } else {
    /* an arrow on the edge of the board, towards the spot */ const c = Math.cos(b.turn),
      s = Math.sin(b.turn),
      k = Math.min((x1 - x0) / 2 / Math.max(Math.abs(c), 1e-3), (y1 - y0) / 2 / Math.max(Math.abs(s), 1e-3));
    x.save();
    x.translate(cx + c * k, cy + s * k);
    x.rotate(b.turn);
    x.beginPath();
    x.moveTo(1.25 * R, 0);
    x.lineTo(-0.2 * R, -0.95 * R);
    x.lineTo(-0.2 * R, 0.95 * R);
    x.closePath();
    x.fillStyle = BLUE;
    x.strokeStyle = INK;
    x.lineWidth = 0.14 * R;
    x.fill();
    x.stroke();
    x.restore();
  }
  x.shadowColor = 'rgba(18,12,6,.45)';
  x.shadowBlur = 0.6 * R;
  x.shadowOffsetY = 0.2 * R;
  x.fillStyle = BLUE;
  x.beginPath();
  x.roundRect(x0, y0, x1 - x0, y1 - y0, 0.25 * R);
  x.fill();
  x.shadowColor = 'transparent';
  x.strokeStyle = INK;
  x.lineWidth = 0.12 * R;
  x.beginPath();
  x.roundRect(x0 + 0.18 * R, y0 + 0.18 * R, x1 - x0 - 0.36 * R, y1 - y0 - 0.36 * R, 0.16 * R);
  x.stroke();
  x.fillStyle = INK;
  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';
  x.font = `600 ${1.12 * R}px Kufi`;
  x.fillText(b.p.en, x0 + 0.7 * R, cy + (dari ? -0.12 : 0.36) * R);
  if (dari && b.p.fa) {
    x.font = `600 ${1.08 * R}px Vazirmatn`;
    x.fillText(b.p.fa, x0 + 0.7 * R, cy + 1.22 * R);
  }
  x.textAlign = 'right';
  x.font = `700 ${1.12 * R}px 'Alegreya Sans'`;
  x.fillText(`${b.p.km} km`, x1 - 0.7 * R, cy + 0.36 * R);
  x.restore();
}
