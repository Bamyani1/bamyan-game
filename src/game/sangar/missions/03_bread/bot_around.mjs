/** The robot on the bare top. */
export function bots() {
  const go = (t) => { const q = t.B.goal(); return q ? void t.walk(q, 'way', true, 1.6) : t.hold(); };
  Object.assign((window.__ch2 ??= {}), { 's03_bread/around': go });
}
/** Runs by name, no group plays them. */
export const later = {};
