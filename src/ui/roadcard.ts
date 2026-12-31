/** Name and distance on the black screen while somebody is on the road. */
export class RoadCard {
  private e = document.createElement('div');
  constructor() {
    const c = this.e;
    c.className = 'b-trip';
    c.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;z-index:30;opacity:0;transition:opacity .5s;pointer-events:none;color:#f0e4c8;text-align:center;visibility:hidden';
    (document.getElementById('ui') ?? document.body).append(c);
  }
  write(to: string, fa: string, ...lines: string[]) {
    const c = this.e;
    c.textContent = '';
    const line = (t: string, css: string, cls = '') => {
      const e = document.createElement('div');
      e.textContent = t;
      e.className = cls;
      e.style.cssText = css;
      c.append(e);
    };
    line(to, 'font:500 2.6rem Kufi');
    if (fa) line(fa, 'font-size:1.7rem', 'fa');
    lines.forEach((t, i) => line(t, `font-size:1.25rem;color:#d9c79c${i ? '' : ';margin-top:.8rem'}`));
  }
  show() {
    this.e.style.visibility = 'visible';
    this.e.style.opacity = '1';
  }
  dim() {
    this.e.style.opacity = '0';
  }
  hide() {
    this.dim();
    this.e.style.visibility = 'hidden';
  }
}
