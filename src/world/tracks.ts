import * as THREE from 'three';
import type { Game, System } from '../core/types';
/** Footprints and tyre tracks in the snow: a picture of the ground round the player, 6 cm to a pixel, that wraps round as the player walks. The ground reads it only while snow lies (see SNOW in engine.ts). */
const SIDE = 64,
  PX = 1024,
  MAX = 400;
/** a print from a to b (metres), half as wide as w; deep 0..1 */
type Print = [ax: number, az: number, bx: number, bz: number, w: number, deep: number];
const queue: Print[] = [];
/** Presses a line into the snow. Cheap when there is none: the list is emptied unread. */
export function press(ax: number, az: number, bx: number, bz: number, w: number, deep = 1) {
  if (queue.length < MAX) queue.push([ax, az, bx, bz, w, deep]);
}
class Tracks implements System {
  name = 'tracks';
  private rt: THREE.WebGLRenderTarget | null = null;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, SIDE, SIDE, 0, -1, 1);
  private at = new THREE.Vector2(1e9, 1e9);
  private foot = 1;
  private fill = 0;
  private quads!: THREE.InstancedMesh;
  private wipe!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private q!: THREE.InstancedBufferAttribute;
  private p!: THREE.InstancedBufferAttribute;
  constructor(private g: Game) {
    g.on('footstep', ({ pos, player, surface }) => {
      if (g.sky.lie < 0.1 || surface === 'water') return;
      const y = player ? g.player.yaw : 0,
        s = (this.foot = -this.foot),
        sx = Math.cos(y) * 0.1 * s,
        sz = -Math.sin(y) * 0.1 * s,
        fx = Math.sin(y),
        fz = Math.cos(y);
      if (player) press(pos.x + sx - fx * 0.09, pos.z + sz - fz * 0.09, pos.x + sx + fx * 0.1, pos.z + sz + fz * 0.1, 0.13);
      else press(pos.x - 0.04, pos.z, pos.x + 0.04, pos.z, 0.15);
    });
  }
  private make() {
    this.rt = new THREE.WebGLRenderTarget(PX, PX, {
      format: THREE.RedFormat,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
    });
    this.rt.texture.anisotropy = 4;
    const g = new THREE.PlaneGeometry(1, 1);
    this.q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 9 * 4), 4);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 9 * 2), 2);
    g.setAttribute('q', this.q);
    g.setAttribute('p', this.p);
    const m = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      vertexShader:
        'attribute vec4 q; attribute vec2 p; varying vec2 v; varying float l,d; void main(){ vec2 a=q.xy,b=q.zw,t=b-a; l=length(t); t/=max(l,1e-4); float r=p.x*.5+.06; vec2 s=vec2((position.x)*(l+2.*r),position.y*2.*r); v=vec2(s.x,s.y)/r; l=l*.5/r; d=p.y; gl_Position=projectionMatrix*vec4((a+b)*.5+t*s.x+vec2(-t.y,t.x)*s.y,0.,1.); }',
      fragmentShader:
        'varying vec2 v; varying float l,d; void main(){ vec2 c=vec2(max(abs(v.x)-l,0.),v.y); gl_FragColor=vec4(d*smoothstep(1.,.45,length(c))); }',
    });
    this.quads = new THREE.InstancedMesh(g, m, MAX * 9);
    this.quads.frustumCulled = false;
    this.wipe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0, depthTest: false, transparent: true }));
    this.wipe.frustumCulled = false;
    this.scene.add(this.wipe, this.quads);
    this.g.engine.uniforms.tTrack.value = this.rt.texture;
  }
  private draw(f: () => void) {
    const r = this.g.engine.renderer,
      old = r.getRenderTarget(),
      ac = r.autoClear,
      sa = r.shadowMap.autoUpdate;
    r.autoClear = false;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    f();
    r.setRenderTarget(old);
    r.autoClear = ac;
    r.shadowMap.autoUpdate = sa;
  }
  private rect(x0: number, y0: number, x1: number, y1: number, a: number) {
    this.wipe.visible = true;
    this.quads.visible = false;
    this.wipe.material.opacity = a;
    this.wipe.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    this.wipe.scale.set(x1 - x0, y1 - y0, 1);
    this.g.engine.renderer.render(this.scene, this.cam);
  }
  /** Clears what the player is about to walk into: the picture there still shows the far side. */
  private strip(axis: 0 | 1, from: number, to: number) {
    const m = (v: number) => ((v % SIDE) + SIDE) % SIDE;
    let a = Math.min(from, to),
      n = Math.min(SIDE, Math.abs(to - from));
    while (n > 1e-4) {
      const s = m(a),
        l = Math.min(n, SIDE - s);
      if (axis) this.rect(0, s, SIDE, s + l, 1);
      else this.rect(s, 0, s + l, SIDE, 1);
      a += l;
      n -= l;
      if (l < 1e-4) break;
    }
  }
  /** Its shaders are made under the loading screen. */
  warm() {
    if (!this.rt) this.make();
    this.draw(() => {
      this.rect(0, 0, SIDE, SIDE, 1);
      this.quads.count = 1;
      this.wipe.visible = false;
      this.quads.visible = true;
      this.g.engine.renderer.render(this.scene, this.cam);
      this.rect(0, 0, SIDE, SIDE, 1);
    });
    return [];
  }
  update(dt: number) {
    const g = this.g,
      U = g.engine.uniforms,
      T = U.gTrack.value as THREE.Vector4,
      lie = g.sky.lie;
    if (lie < 0.1) {
      queue.length = 0;
      T.w = 0;
      return;
    }
    if (!this.rt) this.make();
    const P = g.player?.position ?? g.camera.position,
      x = Math.round(P.x),
      z = Math.round(P.z),
      jump = Math.abs(x - this.at.x) > 30 || Math.abs(z - this.at.y) > 30 || T.w === 0,
      moved = x !== this.at.x || z !== this.at.y;
    this.fill += dt * g.sky.snow * 0.012;
    const fill = this.fill > 0.02;
    if (!jump && !moved && !fill && !queue.length) return;
    this.draw(() => {
      if (jump) this.rect(0, 0, SIDE, SIDE, 1);
      else if (moved) {
        const h = SIDE / 2;
        if (x !== this.at.x) {
          const s = Math.sign(x - this.at.x) * h;
          this.strip(0, this.at.x + s, x + s);
        }
        if (z !== this.at.y) {
          const s = Math.sign(z - this.at.y) * h;
          this.strip(1, this.at.y + s, z + s);
        }
      }
      if (fill) {
        this.rect(0, 0, SIDE, SIDE, this.fill);
        this.fill = 0;
      }
      if (queue.length) {
        let n = 0;
        for (const [ax, az, bx, bz, w, d] of queue) {
          if (Math.abs(ax - x) > 30 || Math.abs(az - z) > 30) continue;
          const ox = Math.floor(ax / SIDE) * SIDE,
            oz = Math.floor(az / SIDE) * SIDE,
            X = ax - ox,
            Z = az - oz;
          for (const i of [0, X < 4 ? 1 : X > SIDE - 4 ? -1 : 0])
            for (const k of [0, Z < 4 ? 1 : Z > SIDE - 4 ? -1 : 0]) {
              this.q.setXYZW(n, X + i * SIDE, Z + k * SIDE, bx - ox + i * SIDE, bz - oz + k * SIDE);
              this.p.setXY(n++, w, d);
            }
        }
        queue.length = 0;
        if (n) {
          this.quads.count = n;
          this.q.needsUpdate = this.p.needsUpdate = true;
          this.wipe.visible = false;
          this.quads.visible = true;
          this.g.engine.renderer.render(this.scene, this.cam);
        }
      }
    });
    this.at.set(x, z);
    T.set(x, z, 1 / SIDE, 1);
  }
}
export function create(g: Game): System {
  return new Tracks(g);
}
