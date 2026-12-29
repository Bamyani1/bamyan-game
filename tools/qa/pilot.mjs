/** In the page: the keys for somebody who drives a fast car along a line (`game/chapter2/line.ts`) as quickly as its bends allow. He brakes far ahead of them, and steers by how fast the car turns. `off`: metres beside the line, to pass somebody. */
export const pilot = () => {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let old = 0;
  window.__pilot = (L, on, car, top, off = 0, grip = 8.2) => {
    const p = car.position, s = Math.max(0, car.speed), at = (d) => L.at(Math.max(0, Math.min(L.len, on + d))), a = L.at(Math.min(L.len, on + 5 + s * 0.4), off), w = car.body.angvel().y;
    let v = top;
    for (let d = 2; d < 20 + (s * s) / 13; d += 6) { const bend = Math.abs(wrap(at(d + 6).yaw - at(d - 6).yaw)) / 12; v = Math.min(v, Math.sqrt(grip / Math.max(bend, 1e-3) + 13 * Math.max(0, d - 8))); }
    const turn = (2 * Math.sin(wrap(Math.atan2(a.x - p.x, a.z - p.z) - car.yaw)) * Math.max(3, s)) / Math.hypot(a.x - p.x, a.z - p.z) - w - Math.max(-0.4, Math.min(0.4, (w - old) * 1.4));
    old = w;
    return [turn > 0.025 ? 'KeyA' : turn < -0.025 ? 'KeyD' : '', s < v - 0.3 ? 'KeyW' : s > v + 1.5 ? 'KeyS' : ''].filter(Boolean);
  };
};
