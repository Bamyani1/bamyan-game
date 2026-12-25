/** How long the graphics chip needs for a picture. The answer comes a few pictures later, so nothing waits for it. */
export class Chip {
  /** milliseconds, over the last eight pictures or so; 0 where the browser does not tell */ ms = 0; /** of the newest picture */ last = 0; /** so many in a row took longer than `limit` */ over = 0; limit = 42;
  private ext: { TIME_ELAPSED_EXT: number } | null; private free: WebGLQuery[] = []; private asked: WebGLQuery[] = []; private on = false;
  constructor(private gl: WebGL2RenderingContext) { this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Chip['ext']; }
  begin() {
    const gl = this.gl, a = this.asked; if (!this.ext) return;
    while (a.length && gl.getQueryParameter(a[0], gl.QUERY_RESULT_AVAILABLE)) { const q = a.shift()!, t = Math.min(100, (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6); this.free.push(q); if (t > 0) { this.ms += (t - this.ms) * (this.ms ? 0.12 : 1); this.last = t; this.over = t > this.limit ? this.over + 1 : 0; } }
    if (a.length > 7) return; const q = this.free.pop() ?? gl.createQuery(); if (!q) return; gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); a.push(q); this.on = true;
  }
  end() { if (this.on) this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.on = false; }
}
