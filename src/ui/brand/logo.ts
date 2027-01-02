import svg from './logo.svg?raw';
/* written into the code, so that the name is there with the first picture of the page */
const [, , W, H] = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number),
  parts = [...svg.matchAll(/<path[^>]*>/g)].map(([p]) => ({ fill: / fill="([^"]+)"/.exec(p)?.[1] ?? '#fff', d: / d="([^"]+)"/.exec(p)![1] }));
/** Height of the logo for a width of 1. */
export const TALL = H / W;
/** Draws the logo `w` wide with its upper left corner at x, y. */
export function logo(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const k = w / W;
  /* one soft shadow under all of it, then the clean shapes */ for (const soft of [true, false]) {
    c.save();
    if (soft) {
      c.shadowColor = 'rgba(6,9,15,.55)';
      c.shadowBlur = w * 0.05;
      c.shadowOffsetY = w * 0.012;
    }
    c.translate(x, y);
    c.scale(k, k);
    for (const p of parts) {
      c.fillStyle = p.fill;
      c.fill(new Path2D(p.d), 'evenodd');
    }
    c.restore();
  }
}
