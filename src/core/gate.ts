import * as THREE from 'three';
import { SHADE } from './shade';
import { Spare } from './spare';
import { Press } from './press';
import { describe } from './kinds';
import { plain } from './plain';
type Program = { id: number; isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown; usedTimes: number };
type Drawn = THREE.Object3D & {
  material?: THREE.Material | THREE.Material[];
  geometry: THREE.BufferGeometry;
  customDepthMaterial?: THREE.Material;
  instanceColor?: unknown;
  morphTexture?: unknown;
  isInstancedMesh?: boolean;
  isBatchedMesh?: boolean;
  isSkinnedMesh?: boolean;
  _colorsTexture?: unknown;
  intersectsFrustum(f: THREE.Frustum | THREE.FrustumArray): boolean;
  /** the material it may be drawn with */ gateOk?: unknown;
  gateAsked?: boolean;
};
interface Item {
  o: Drawn;
  need: Program[] | null;
  tex: THREE.Texture[];
  t: number;
  /** pictures still being unpacked */ open: number;
}
/** a surface the graphics chip has not drawn yet */
interface Kind {
  o: Drawn;
  m: THREE.Material;
  shadow: boolean;
}
const list = (m: Drawn['material']) => (Array.isArray(m) ? m : m ? [m] : []),
  fresh: THREE.Object3D[] = [];
let noting = false;
const bare = (m: THREE.MeshDepthMaterial) => {
  if (m.alphaTest === 0) m.map = m.alphaMap = null;
};
/** The shader of each surface, by its number. Things with the same shader are drawn one after the other: every change of shader sends all lamps and the shared numbers again, and in the bazaar there were twice as many changes as shaders. */
const shaderOf: number[] = [];
const order = (a: THREE.RenderItem, b: THREE.RenderItem) =>
  a.groupOrder - b.groupOrder ||
  a.renderOrder - b.renderOrder ||
  (shaderOf[a.material.id] ?? 0) - (shaderOf[b.material.id] ?? 0) ||
  a.material.id - b.material.id ||
  a.materialVariant - b.materialVariant ||
  a.z - b.z ||
  a.id - b.id;
const add = THREE.Object3D.prototype.add;
THREE.Object3D.prototype.add = function (...a) {
  add.apply(this, a);
  if (noting) for (const o of a) if (o) fresh.push(o);
  return this;
};
/** Dots of new pictures for the chip before one frame: one of 1024 x 1024, or four of half its size. */
const DOTS = 1e6;
/** Bytes of new shapes before one frame: a whole car at once, 24 million of them, was a halt of its own. */
const LOT = 5e6;
/** Something new is drawn as soon as its shaders and pictures are on the graphics chip. Made at the first draw they would halt the game for 20 to 60 ms each; here they are made beside the game, and the thing shows a few frames later. */
export class Gate {
  /** what may be forgotten once it is on the chip */ spare = new Spare();
  /** hands pictures to the chip, packed where it can */ press: Press;
  private q: Item[] = [];
  private known = new WeakMap<THREE.Material, Map<number, Program[]>>();
  private shade = new WeakMap<THREE.Material, THREE.Material>();
  private plain = new THREE.MeshDepthMaterial();
  private kept = new Set<Program>();
  /** nobody would see its shadow in this pass, see View.lost */ lost: (o: THREE.Object3D, f: THREE.Frustum) => boolean = () => false;
  private isOn = false;
  /** longest wait of anything so far, ms, and how many had to wait: for tests */ stats = { wait: 0, held: 0 };
  /** kinds of surface that first showed in play and were not prepared while loading: each one may halt the game on a computer that has not seen it. For tests; `kind`: see kinds.ts, null: it has to come from `warm()` of its system */ raw: {
    name: string;
    kind: string | null;
  }[] = [];
  constructor(
    private r: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private cam: THREE.Camera,
    private target: () => THREE.WebGLRenderTarget,
    private adopt: (m: THREE.Material) => void,
  ) {
    this.press = new Press(r);
    r.setOpaqueSort(order);
    const gate = this;
    for (const c of [THREE.Mesh, THREE.Points, THREE.Line, THREE.Sprite]) {
      const p = c.prototype as unknown as Drawn,
        sees = p.intersectsFrustum;
      p.intersectsFrustum = function (this: Drawn, f) {
        return gate.only ? gate.only.has(this) : (this.gateOk === this.material || gate.ask(this)) && sees.call(this, f) && !gate.lost(this, f as THREE.Frustum);
      };
    }
    // a shadow needs the picture of a thing only where it lets light through; without this, with and without picture would be two shaders
    // the colours of the things in a row are nothing to a shadow: without them all rows share one shader
    // people, rows of the same thing, batches and single things each keep their own shadow material: one for all of them would have its shader looked up again at every change from one to the next
    const own = new WeakMap<THREE.Material, THREE.MeshDepthMaterial[]>(),
      draw = r.renderBufferDirect;
    r.renderBufferDirect = function (c, s, g, m, o, k) {
      if (s === null && (m as THREE.MeshDepthMaterial).isMeshDepthMaterial && o.customDepthMaterial !== m) {
        const d = m as THREE.MeshDepthMaterial,
          q = o as unknown as Drawn,
          i = (q.isSkinnedMesh ? 1 : 0) | (q.isInstancedMesh ? 2 : 0) | (q.isBatchedMesh ? 4 : 0);
        bare(d);
        if (i) {
          let l = own.get(d);
          if (!l) own.set(d, (l = []));
          const e = (l[i] ??= d.clone());
          e.side = d.side;
          e.map = d.map;
          e.alphaMap = d.alphaMap;
          e.alphaTest = d.alphaTest;
          m = e;
        }
        const dye = q.instanceColor;
        if (dye) {
          q.instanceColor = null;
          draw.call(r, c, s, g, m, o, k);
          q.instanceColor = dye;
          return;
        }
      }
      draw.call(r, c, s, g, m, o, k);
    };
  }
  /** Something in view is still being prepared. */ get busy() {
    return this.isOn && (!!this.q.length || !!fresh.length);
  }
  get on() {
    return this.isOn;
  }
  set on(v: boolean) {
    this.isOn = noting = v;
    fresh.length = 0;
  }
  private props(o: object) {
    return (this.r as unknown as { properties: { get(o: object): Record<string, any> } }).properties.get(o);
  }
  /** Asked while drawing, about a thing whose material was not let through yet. */
  private ask(o: Drawn) {
    if (!this.isOn || !o.material) return true;
    if (o.gateAsked) return false;
    if (!this.lives(o))
      return true; /* not part of the game's picture: the little sky that lights the shadows, drawn anew when the hour changes, must never be missing */
    if (o.gateOk) {
      /* on screen already, only its material is new: better a late frame than a gap */ for (const m of list(o.material)) this.adopt(m);
      plain(o);
      o.gateOk = o.material;
      this.swapped.push(o);
      return true;
    }
    this.enter(o);
    return false;
  }
  /** For a thing that decides itself when it is seen: may it be drawn yet? */
  may(o: THREE.Object3D) {
    const d = o as Drawn;
    return this.only ? this.only.has(d) : d.gateOk === d.material || this.ask(d);
  }
  /** Is it drawn already? Only looks, asks for nothing. */
  has(o: THREE.Object3D) {
    const d = o as Drawn;
    return !this.isOn || d.gateOk === d.material;
  }
  private enter(o: Drawn) {
    if (o.gateAsked || !o.material || o.gateOk === o.material) return;
    for (const m of list(o.material)) this.adopt(m);
    plain(o);
    o.gateAsked = true;
    this.q.push({ o, need: null, tex: [], t: performance.now(), open: 0 });
    if (!o.frustumCulled && !Object.hasOwn(o, 'intersectsFrustum')) {
      o.frustumCulled = true;
      o.intersectsFrustum = () => this.may(o);
    } /* drawn wherever it is, but it waits like the rest */
  }
  private lives(o: THREE.Object3D | null) {
    while (o && o !== this.scene) o = o.parent;
    return !!o;
  }
  /** What else decides which shader a material gets, as one number. */
  private kind(o: Drawn) {
    const a = o.geometry.attributes,
      c = a.color as THREE.BufferAttribute | undefined,
      mo = o.geometry.morphAttributes;
    return (
      (o.isInstancedMesh ? 1 : 0) |
      (o.instanceColor ? 2 : 0) |
      (o.morphTexture ? 4 : 0) |
      (o.isBatchedMesh ? 8 : 0) |
      (o._colorsTexture ? 16 : 0) |
      (o.isSkinnedMesh ? 32 : 0) |
      (c?.itemSize === 4 ? 64 : 0) |
      (a.tangent ? 128 : 0) |
      (a.normal ? 256 : 0) |
      (o.castShadow ? 512 : 0) |
      (o.customDepthMaterial ? 1024 : 0) |
      ((mo.position?.length ?? 0) << 11) |
      (mo.normal ? 1 << 20 : 0)
    );
  }
  private make(o: Drawn, m: THREE.Material, scene: THREE.Scene) {
    const R = this.r,
      was = o.material,
      dye = o.instanceColor,
      dark = (m as THREE.MeshDepthMaterial).isMeshDepthMaterial && m !== o.customDepthMaterial;
    /* never Object.create(o): a thing that others inherit from is slow for the browser to read ever after, and all drawing gets slower */ o.material = m;
    if (dye && dark) o.instanceColor = null;
    try {
      R.compile({ traverse: (f: (o: Drawn) => void) => f(o), traverseVisible() {} } as unknown as THREE.Object3D, this.cam, scene);
    } finally {
      o.material = was;
      if (dye) o.instanceColor = dye;
    }
    const p = this.props(m).currentProgram as Program | undefined;
    if (p) shaderOf[m.id] = p.id;
    if (p && !this.kept.has(p)) {
      this.kept.add(p);
      p.usedTimes++;
    }
    /* else it is thrown away with the last thing that uses it, and made again for the next */ return p;
  }
  /** The same choice as three.js makes in WebGLShadowMap. */
  private depth(o: Drawn, m: THREE.Material) {
    const s = m as THREE.MeshStandardMaterial,
      cut = s.alphaTest > 0 && (s.map || s.alphaMap);
    let d = o.customDepthMaterial as THREE.MeshDepthMaterial | undefined;
    if (!d) {
      if (!cut) d = this.plain;
      else {
        d = this.shade.get(m) as THREE.MeshDepthMaterial | undefined;
        if (!d) this.shade.set(m, (d = this.plain.clone()));
      }
    }
    d.side = m.shadowSide ?? (m.side === THREE.DoubleSide ? THREE.DoubleSide : m.side === THREE.FrontSide ? THREE.BackSide : THREE.FrontSide);
    d.alphaTest = s.alphaTest;
    d.map = s.map ?? null;
    d.alphaMap = s.alphaMap ?? null;
    if (d !== o.customDepthMaterial) bare(d);
    return d;
  }
  /** Starts the shaders of one thing. */
  private compile(i: Item, unpack = true) {
    const o = i.o,
      k = this.kind(o),
      need: Program[] = [];
    const R = this.r;
    for (const m of list(o.material)) {
      let by = this.known.get(m);
      if (!by) this.known.set(m, (by = new Map()));
      const key = k * 64 + (m.version % 64);
      let ps = by.get(key);
      if (!ps) {
        const was = R.getRenderTarget(),
          fog = this.scene.fog;
        R.setRenderTarget(this.target());
        /* shaders differ between picture and screen */ ps = [];
        const p = this.make(o, m, this.scene);
        if (p) ps.push(p);
        if (o.castShadow && (o as unknown as THREE.Mesh).isMesh) {
          this.scene.fog = null;
          const q = this.make(o, this.depth(o, m), this.scene);
          this.scene.fog = fog;
          if (q) ps.push(q);
        }
        R.setRenderTarget(was);
        by.set(key, ps);
      }
      need.push(...ps);
      const cut = m.alphaTest > 0 || m.transparent;
      for (const v of Object.values(m)) this.picture(v, i.tex, cut);
      for (const u of Object.values(this.props(m).uniforms ?? {}) as THREE.IUniform[]) this.picture(u?.value, i.tex, cut);
    }
    i.need = need;
    if (unpack)
      for (const t of i.tex) {
        const d = (t.image as HTMLImageElement).decode;
        if (d) {
          i.open++;
          d.call(t.image)
            .catch(() => null)
            .finally(() => i.open--);
        }
      }
  }
  private picture(v: unknown, to: THREE.Texture[], cut: boolean) {
    const t = v as THREE.Texture & { isRenderTargetTexture?: boolean; isDepthTexture?: boolean };
    if (cut && t?.isTexture) this.press.whole.add(t.source);
    if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && t.version > 0 && t.image && !to.includes(t) && !this.props(t).__webglTexture)
      to.push(t);
  }
  private ahead: THREE.Texture[] = [];
  /** While the game loads: hands over the pictures of finished things whenever the page waits for a file or a helper anyway, so that the loading screen has less left to do at its end. */
  early(root: THREE.Object3D) {
    const l = this.ahead,
      was = l.length,
      seen = new Set<THREE.Material>();
    root.traverse((o) => {
      for (const m of list((o as Drawn).material))
        if (!seen.has(m)) {
          seen.add(m);
          for (const v of Object.values(m))
            if (!((v as THREE.Texture)?.image instanceof HTMLImageElement)) this.picture(v, l, m.alphaTest > 0 || m.transparent);
        }
    });
    const turn = (d: IdleDeadline) => {
      while (l.length && d.timeRemaining() > 5) {
        const t = l.pop()!;
        if (!this.props(t).__webglTexture)
          try {
            this.press.send(t);
            this.spare.note(t);
          } catch (e) {
            console.warn('texture', t.name, e);
          }
      }
      if (l.length) requestIdleCallback(turn);
    };
    if (!was && l.length) requestIdleCallback(turn);
  }
  /** After the title, for a thing that will soon come into view: its pictures, and its shaders too, one part in each idle moment. */
  soon(root: THREE.Object3D) {
    this.early(root);
    const l: Drawn[] = [];
    root.traverse((o) => (o as Drawn).material && l.push(o as Drawn));
    const turn = (d: IdleDeadline) => {
      if (d.timeRemaining() > 5) {
        const o = l.shift()!;
        for (const m of list(o.material)) this.adopt(m);
        plain(o);
        try {
          this.compile({ o, need: null, tex: [], t: 0, open: 0 }, false);
        } catch (e) {
          console.warn('gate', o.name, e);
        }
      }
      if (l.length) requestIdleCallback(turn);
    };
    if (l.length) requestIdleCallback(turn);
  }
  /** Before each picture. ms: how long this may take. */
  step(ms = 2.5) {
    if (!this.isOn) return;
    if (fresh.length) {
      for (const r of fresh) if (this.lives(r)) r.traverse((o) => this.enter(o as Drawn));
      fresh.length = 0;
    }
    if (this.swapped.length) {
      for (const o of this.swapped) this.note(o);
      this.swapped.length = 0;
    }
    const q = this.q;
    if (!q.length) {
      this.press.tidy();
      return;
    }
    const t0 = performance.now(),
      late = () => performance.now() - t0 > ms,
      most = ms > 10 ? DOTS * 6 : DOTS;
    let n = 0,
      /* the clock here knows nothing of the chip, which has to pack and shrink each picture: four faces at once halted it for 0.1 s */ dots = 0,
      bytes = 0;
    for (let k = 0; k < q.length; k++) {
      const i = q[k],
        o = i.o;
      if (!this.lives(o)) {
        o.gateAsked = false;
        continue;
      }
      let go = false;
      try {
        if (!i.need && !late()) this.compile(i);
        if (i.need && !i.open) {
          const all = i.need.every((p) => p.isReady()) || t0 - i.t > 6000;
          if (all) {
            for (const p of i.need) if (!late()) p.getAttributes();
            while (i.tex.length && !late() && dots < most) {
              const x = i.tex.pop()!;
              if (!this.props(x).__webglTexture) {
                const { width = 0, height = 0 } = x.image as ImageBitmap;
                dots += width * height;
                this.press.send(x);
              }
              this.spare.note(x);
            }
            go = !i.tex.length && !late() && dots < most; /* its shapes follow with the next picture */
          }
        }
      } catch (e) {
        console.warn('gate', o.name, e);
        go = true;
      }
      if (go && ms <= 10) {
        const b = this.weight(o.geometry);
        if (b && bytes && bytes + b > LOT) go = false;
        else bytes += b;
      }
      if (go) {
        for (const a of this.arrays(o.geometry)) this.sent.add(a);
        if (!this.loading) this.note(o);
        o.gateOk = o.material;
        o.gateAsked = false;
        const w = performance.now() - i.t;
        if (w > 5) this.stats.held++;
        if (w > this.stats.wait) this.stats.wait = w;
      } else q[n++] = i;
    }
    q.length = n;
  }
  private sent = new WeakSet<object>();
  private arrays(g: THREE.BufferGeometry | undefined) {
    return g?.attributes ? ([...Object.values(g.attributes), g.index].filter(Boolean) as THREE.BufferAttribute[]) : [];
  }
  /** Bytes of a shape that the chip does not have yet. */
  private weight(g: THREE.BufferGeometry) {
    let n = 0;
    for (const a of this.arrays(g)) if (!this.sent.has(a)) n += a.array?.byteLength ?? 0;
    return n;
  }
  private loading = false;
  /** nothing but these is drawn */ private only: Set<Drawn> | null = null;
  private shown = new Set<string>();
  /** the numbers of a corner, whose copy on this side is let go after the upload */ private form = new WeakMap<object, string>();
  /** Houses hold buffers of the chip itself (GLBufferAttribute): no array at all, only the type of its numbers. */
  private numbers(a: { array?: ArrayLike<number> & { BYTES_PER_ELEMENT: number }; type?: number; elementSize?: number }) {
    let f = this.form.get(a);
    if (f) return f;
    if (a.array) f = a.array.constructor.name[0] + a.array.BYTES_PER_ELEMENT;
    else if (a.type) f = (a.type === 5126 ? 'F' : a.type === 5120 || a.type === 5122 || a.type === 5124 ? 'I' : 'U') + a.elementSize;
    else return '?';
    this.form.set(a, f);
    return f;
  }
  /** How the corners of a shape lie in memory, as far as the shader reads them: a part of what the graphics chip prepares for. */
  private layout(g: THREE.BufferGeometry, p: Program) {
    let s = '';
    for (const k of Object.keys(p.getAttributes() as object)) {
      const v = g.attributes[k];
      if (!v) continue;
      const a = v as THREE.InterleavedBufferAttribute,
        d = a.isInterleavedBufferAttribute ? a.data : null,
        e = v as unknown as THREE.InstancedBufferAttribute;
      s += `${k}${this.numbers((d ?? a) as never)}${a.itemSize}${a.normalized ? 'n' : ''}${d ? `+${a.offset}/${d.stride}` : ''}${e.isInstancedBufferAttribute ? 'i' : ''} `;
    }
    return s;
  }
  /** The kinds of surface in a thing that the chip has not drawn yet. */
  private kinds(o: Drawn) {
    const r: Kind[] = [];
    for (const m of list(o.material)) {
      const [p = this.props(m).currentProgram as Program | undefined, q] = this.known.get(m)?.get(this.kind(o) * 64 + (m.version % 64)) ?? [];
      for (const [x, shadow] of [
        [p, false],
        [q, true],
      ] as const) {
        const k = x && `${x.id} ${shadow ? '' : m.blending + (m.transparent ? 't' : '')} ${this.layout(o.geometry, x)}`;
        if (k && !this.shown.has(k)) {
          this.shown.add(k);
          r.push({ o, m, shadow });
        }
      }
    }
    return r;
  }
  /** One odd thing must not end the warm-up of all others. */
  private fair(o: Drawn) {
    try {
      return this.kinds(o);
    } catch (e) {
      console.warn('warm-up', o.name || o.parent?.name, e);
      return [];
    }
  }
  private swapped: Drawn[] = [];
  private note(o: Drawn) {
    for (const { m, shadow } of this.fair(o))
      if (shadow || m !== SHADE)
        /* the camera never draws that one */ this.raw.push({
          name: `${shadow ? 'shadow of ' : ''}${o.name || o.parent?.name || o.parent?.parent?.name || o.type}: ${m.name || m.type}`,
          kind: describe(o, m),
        });
  }
  /** The browser makes the final program for the chip only when a kind of surface is drawn for the first time. On a computer that has not seen the game before, that halts it for 0.1 to 0.24 s each time. So one triangle of each kind is drawn under the loading screen, into the picture and into the shadow maps, by three.js itself: drawn by hand, a shape whose corners are not on the chip yet stays empty for good. */
  private async first(items: Item[], step: (k: number) => void) {
    const R = this.r,
      S = this.scene,
      gl = R.getContext() as WebGL2RenderingContext,
      /* `early`: seen close and all at once later, so its points have to be there too, not only its kind */ todo = [
        ...new Set(items.filter((i) => this.fair(i.o).length || i.o.userData.early).map((i) => i.o)),
      ],
      suns: THREE.DirectionalLight[] = [];
    S.traverse((o) => {
      if ((o as THREE.Light).isLight && o.castShadow) suns.push(o as THREE.DirectionalLight);
    });
    const again = () => {
      R.shadowMap.needsUpdate = true;
      for (const l of suns) l.shadow.needsUpdate = true;
    };
    const small = (o: Drawn) => {
      const g = o.geometry as THREE.InstancedBufferGeometry,
        i = o as unknown as THREE.InstancedMesh,
        { start, count } = g.drawRange,
        n = i.count,
        c = g.instanceCount,
        v = o.visible,
        undo: (() => void)[] = [
          () => {
            o.visible = v;
            g.setDrawRange(start, count);
            if (o.isInstancedMesh) i.count = n;
            if (g.isInstancedBufferGeometry) g.instanceCount = c;
          },
        ];
      o.visible = true;
      if (!Array.isArray(o.material)) g.setDrawRange(0, 3);
      if (o.isInstancedMesh) i.count = 1;
      if (g.isInstancedBufferGeometry) g.instanceCount = 1;
      // rows and batches choose what to draw just before: not now
      const b = o as unknown as { _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _indirectTexture: THREE.Texture },
        was = o.isBatchedMesh ? [b._multiDrawStarts[0], b._multiDrawCounts[0], b._multiDrawCount] : null,
        HOOKS = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'] as const,
        own = HOOKS.map((k) => Object.getOwnPropertyDescriptor(o, k));
      for (const k of HOOKS) o[k] = () => {};
      if (was) {
        o.onBeforeRender = o.onBeforeShadow = () => {
          b._multiDrawStarts[0] = 0;
          b._multiDrawCounts[0] = 3;
          b._multiDrawCount = 1;
          if (!b._indirectTexture.version) b._indirectTexture.needsUpdate = true;
        };
      }
      undo.push(() => {
        if (was) [b._multiDrawStarts[0], b._multiDrawCounts[0], b._multiDrawCount] = was;
        HOOKS.forEach((k, j) => {
          if (own[j]) Object.defineProperty(o, k, own[j]);
          else delete (o as Partial<Drawn>)[k];
        });
      });
      return () => {
        for (const f of undo) f();
      };
    };
    // they may hang in a hidden group or not in the scene at all: for one picture they are lent to a guest of the scene
    const guest = new THREE.Object3D(),
      old = R.getRenderTarget(),
      kids = S.children;
    guest.updateMatrixWorld = () => {};
    let at = 0,
      n = 4;
    while (at < todo.length) {
      const part = todo.slice(at, at + n);
      at += n;
      const undo = part.map(small);
      guest.children = part;
      S.children = [...kids, guest];
      this.only = new Set(part);
      again();
      R.setRenderTarget(this.target());
      try {
        R.render(S, this.cam);
      } catch (e) {
        console.warn(
          'first draw',
          part.map((o) => o.name),
          e,
        );
      } finally {
        this.only = null;
        S.children = kids;
        for (const f of undo.reverse()) f();
        R.setRenderTarget(old);
      }
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
        t = performance.now();
      gl.flush();
      while (f && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t < 5000) await new Promise((r) => setTimeout(r, 2));
      gl.deleteSync(f);
      const ms = performance.now() - t;
      n = ms < 25 ? Math.min(64, n * 2) : ms > 120 ? Math.max(1, n >> 1) : n;
      step(at / todo.length);
    }
    again();
  }
  /** Under the loading screen: everything in these groups at once. */
  async all(roots: THREE.Object3D[], step: (k: number) => void) {
    this.ahead.length = 0;
    this.loading = true;
    const on = this.isOn,
      lives = this.lives,
      mine = new Set(roots),
      nap = () => new Promise((r) => setTimeout(r, 0));
    this.isOn = true;
    this.lives = (o) => {
      while (o && !mine.has(o)) o = o.parent;
      return !!o;
    };
    for (const r of roots) r.traverse((o) => this.enter(o as Drawn));
    const q = this.q,
      all = [...q],
      slice = async () => {
        if (performance.now() - t > 30) {
          await nap();
          t = performance.now();
        }
      };
    let t = performance.now();
    for (let i = 0; i < q.length; i++) {
      try {
        this.compile(q[i], false);
      } catch (e) {
        console.warn('warm-up', q[i].o.name, e);
        q[i].need = [];
      }
      step((0.2 * i) / q.length);
      await slice();
    }
    // pictures are unpacked beside each other, a few ahead of the one being handed over
    const tex = [...new Set(q.flatMap((i) => i.tex))],
      open = tex.map(() => null as Promise<unknown> | null),
      look = (i: number) => (open[i] ??= Promise.resolve((tex[i].image as HTMLImageElement | null)?.decode?.()).catch(() => null));
    const left = new Map<THREE.Texture['source'], number>();
    for (const t of tex) left.set(t.source, (left.get(t.source) ?? 0) + 1);
    this.spare.rush(true, left);
    for (let i = 0; i < tex.length; i++) {
      for (let k = i; k < Math.min(tex.length, i + 12); k++) void look(k);
      await look(i);
      const s = tex[i].source,
        n = left.get(s)! - 1;
      try {
        this.press.send(tex[i]);
        if (n) left.set(s, n);
        else left.delete(s);
        this.spare.note(tex[i]);
      } catch (e) {
        console.warn('texture', tex[i].name, e);
      }
      step(0.2 + (0.5 * i) / tex.length);
      await slice();
    }
    for (const t0 = performance.now(); q.length && performance.now() - t0 < 15000; await nap()) this.step(30);
    try {
      await this.first(all, (k) => step(0.7 + 0.3 * k));
    } finally {
      this.lives = lives;
      this.isOn = on;
      this.stats = { wait: 0, held: 0 };
      this.loading = false;
      this.spare.rush(false);
    }
  }
}
