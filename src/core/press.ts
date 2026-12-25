import * as THREE from 'three';
/** Colour pictures lie on the graphics chip at a quarter of their size: each 4 x 4 dots as two colours and sixteen steps between them (BC7, mode 6). The chip packs them itself as soon as they arrive, about a thousand squares in a microsecond; the files stay as they are.
 *  Pictures of roughness and metal are packed the same way, as plain numbers. Reliefs keep two of their three numbers, each with eight steps of its own (BC5); the shader works out the third.
 *  It saves about 1100 MB, and the chip reads them faster. Drawn boards and leaves stay whole: there the steps would be seen.
 *  A small known picture goes through first. Where the format is missing or that one comes back wrong, all pictures stay whole. */
/** colours, plain numbers or a relief */ type Sort = 'colour' | 'plain' | 'relief';
type Bench = { sort: Sort; whole: WebGLTexture; packed: WebGLTexture; frame: WebGLFramebuffer; /** for each smaller copy: place among the squares, squares, dots */ at: [x: number, y: number, bw: number, bh: number, w: number, h: number][] };
const FORM = { colour: 0x8e8d /* COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT */, plain: 0x8e8c /* the same for plain numbers */, relief: 0x8dbd /* COMPRESSED_RED_GREEN_RGTC2_EXT */ }, LEAST = 512, IDLE = 5000;
const VERT = '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }', HEAD = '#version 300 es\nprecision highp float; precision highp int; uniform highp sampler2D tex; vec3 coded(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); }\n';
const PACK = `${HEAD}uniform ivec3 part; /* place of this copy among the squares, and which copy */ out uvec4 bits;
  vec4 P[16];
  /* the two ends as seven bits each and one bit that all four numbers of an end share */
  uvec4 seven(vec4 e, bool full, out uint low, out vec4 is){ vec4 a=clamp(floor(e*.5+.5),0.,127.), b=clamp(floor((e-1.)*.5+.5),0.,127.), da=a*2.-e, db=b*2.+1.-e; bool odd=full||dot(db,db)<dot(da,da); low=odd?1u:0u; vec4 q=odd?b:a; if(full) q.a=127.; is=q*2.+(odd?1.:0.); return uvec4(q); }
  float step16(vec4 p, vec4 a, vec4 d, float dd){ return dd<.25?0.:clamp(floor(dot(p-a,d)/dd*15.+.5),0.,15.); }
  void main(){
    ivec2 last=textureSize(tex,part.z)-1, at=(ivec2(gl_FragCoord.xy)-part.xy)*4; vec4 mid=vec4(0.); float least=255.;
    for(int i=0;i<16;i++){ vec4 c=texelFetch(tex,min(at+ivec2(i&3,i>>2),last),part.z); P[i]=vec4(coded(c.rgb),c.a)*255.; mid+=P[i]; least=min(least,P[i].a); } mid/=16.; bool full=least>254.5;
    /* the line through the sixteen colours that lies closest to all of them */
    mat4 C=mat4(0.); for(int i=0;i<16;i++){ vec4 d=P[i]-mid; C+=outerProduct(d,d); } vec4 way=C[0]; float most=C[0][0]; for(int k=1;k<4;k++) if(C[k][k]>most){ most=C[k][k]; way=C[k]; }
    for(int k=0;k<6;k++){ way=C*way; vec4 w=abs(way); way/=max(max(max(w.x,w.y),max(w.z,w.w)),1e-6); } way/=max(length(way),1e-6);
    float lo=0., hi=0.; for(int i=0;i<16;i++){ float t=dot(P[i]-mid,way); lo=min(lo,t); hi=max(hi,t); } vec4 a=clamp(mid+way*lo,0.,255.), b=clamp(mid+way*hi,0.,255.);
    /* twice: which step each dot takes, then the ends that fit these steps best */
    for(int k=0;k<2;k++){ vec4 d=b-a, X=vec4(0.), Y=vec4(0.); float dd=dot(d,d), A=0., B=0., D=0.; for(int i=0;i<16;i++){ float w=step16(P[i],a,d,dd)/15., v=1.-w; A+=v*v; B+=v*w; D+=w*w; X+=v*P[i]; Y+=w*P[i]; } float det=A*D-B*B; if(det>.01){ a=clamp((D*X-B*Y)/det,0.,255.); b=clamp((A*Y-B*X)/det,0.,255.); } }
    uint la, lb; vec4 va, vb; uvec4 a7=seven(a,full,la,va), b7=seven(b,full,lb,vb); vec4 d=vb-va; float dd=dot(d,d); uint n[16]; for(int i=0;i<16;i++) n[i]=uint(step16(P[i],va,d,dd));
    if(n[0]>7u){ uvec4 t=a7; a7=b7; b7=t; uint l=la; la=lb; lb=l; for(int i=0;i<16;i++) n[i]=15u-n[i]; } /* the first step has only three bits */
    bits=uvec4(64u|a7.r<<7|b7.r<<14|a7.g<<21|b7.g<<28, b7.g>>4|a7.b<<3|b7.b<<10|a7.a<<17|b7.a<<24|la<<31, lb|n[0]<<1, n[8]); for(int i=1;i<8;i++){ bits.z|=n[i]<<(4*i); bits.w|=n[i+8]<<(4*i); }
  }`;
const RELIEF = `${HEAD}uniform ivec3 part; out uvec4 bits;
  uvec2 eight(float v[16]){ float lo=v[0], hi=v[0]; for(int i=1;i<16;i++){ lo=min(lo,v[i]); hi=max(hi,v[i]); } uvec2 r=uvec2(uint(hi)|uint(lo)<<8,0u); if(hi>lo) for(int i=0;i<16;i++){ uint k=uint((hi-v[i])/(hi-lo)*7.+.5), c=k==0u?0u:k==7u?1u:k+1u; int s=16+3*i; if(s<32) r.x|=c<<s; if(s==31) r.y|=c>>1; if(s>31) r.y|=c<<(s-32); } return r; }
  void main(){ ivec2 last=textureSize(tex,part.z)-1, at=(ivec2(gl_FragCoord.xy)-part.xy)*4; float x[16], y[16]; for(int i=0;i<16;i++){ vec2 c=floor(texelFetch(tex,min(at+ivec2(i&3,i>>2),last),part.z).rg*255.+.5); x[i]=c.x; y[i]=c.y; } bits=uvec4(eight(x),eight(y)); }`;
const LOOK = `${HEAD}uniform ivec3 part; out vec4 col; void main(){ vec4 c=texelFetch(tex,ivec2(gl_FragCoord.xy),part.z); col=vec4(coded(c.rgb),c.a); }`;
const number = (s: string) => s.replace(/vec3 coded\(vec3 c\)\{.*\}/, 'vec3 coded(vec3 c){ return c; }'), SHADER = { colour: PACK, plain: number(PACK), relief: RELIEF };
/* The third number of a relief is worked out for all of them, packed or not: two ways would be two shaders for each surface. */
THREE.ShaderChunk.normal_fragment_maps = THREE.ShaderChunk.normal_fragment_maps.replace(/#if defined\( USE_PACKED_NORMALMAP \)([^#]*)#endif/, '$1');
interface Program { p: WebGLProgram; part: WebGLUniformLocation | null }
export class Press {
  private gl: WebGL2RenderingContext; private packs: Partial<Record<Sort, Program>> = {}; private none: WebGLVertexArrayObject | null = null; private buf: WebGLBuffer | null = null; private benches = new Map<string, Bench>(); private last = 0; /** pictures with holes cut by their fourth number (leaves, loose hair, glass): their edges would fray */ whole = new WeakSet<THREE.Texture['source']>(); /** pictures of roughness, metal and shade */ rough = new WeakSet<THREE.Texture['source']>(); /** reliefs of surfaces that three.js lights itself */ relief = new WeakSet<THREE.Texture['source']>(); private port = new THREE.Vector4();
  /** what the chip can do; empty: not tried yet */ private good: Partial<Record<Sort, boolean>> = {}; /** a picture on its way that is to be packed */ private now: { bench: Bench | null; sort: Sort } | null = null; /** for tests: pictures packed, megabytes they would take whole, ms */ stats = { n: 0, mb: 0, ms: 0 };
  constructor(private r: THREE.WebGLRenderer) {
    const gl = (this.gl = r.getContext() as WebGL2RenderingContext); const seven = !!gl.getExtension('EXT_texture_compression_bptc'), five = !!gl.getExtension('EXT_texture_compression_rgtc'); if (!seven) this.good.colour = this.good.plain = false; if (!five) this.good.relief = false; if (!seven && !five) return; this.none = gl.createVertexArray(); this.buf = gl.createBuffer();
    // three.js makes the place for a picture, sends the picture and asks for its smaller copies. For one that is to be packed the place is a packed one, and picture and copies go to the bench
    const S = r.state as unknown as { texStorage2D(...a: number[]): void; texSubImage2D(...a: unknown[]): void }, place = S.texStorage2D, send = S.texSubImage2D;
    S.texStorage2D = (t, n, f, w, h) => { if (this.now) { const to = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture; this.now.bench = this.bench(w, h, this.now.sort); f = FORM[this.now.sort]; r.state.bindTexture(gl.TEXTURE_2D, to); } place(t, n, f, w, h); };
    S.texSubImage2D = (...a) => { const b = this.now?.bench; if (b) r.state.bindTexture(gl.TEXTURE_2D, b.whole); send(...a); };
  }
  /** Hands a picture to the chip. */
  send(t: THREE.Texture) { const s = this.sort(t); if (!s || !this.fits(t, s)) { this.r.initTexture(t); return; } const t0 = performance.now(), i = t.image as ImageBitmap; if (!this.put(t, s)) return; this.stats.n++; this.stats.mb += (i.width * i.height * 4) / 786432; this.stats.ms += performance.now() - t0; }
  /** The bench is cleared away some seconds after the last picture. */
  tidy() { if (!this.benches.size || performance.now() - this.last < IDLE) return; const gl = this.gl; for (const b of this.benches.values()) { gl.deleteFramebuffer(b.frame); gl.deleteTexture(b.whole); gl.deleteTexture(b.packed); } this.benches.clear(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.DYNAMIC_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
  private sort(t: THREE.Texture): Sort | null { return this.whole.has(t.source) ? null : t.colorSpace === THREE.SRGBColorSpace ? 'colour' : t.colorSpace !== THREE.NoColorSpace ? null : this.relief.has(t.source) ? 'relief' : this.rough.has(t.source) ? 'plain' : null; }
  private fits(t: THREE.Texture, s: Sort) {
    if (this.good[s] === false) return false; const i = t.source.data as unknown, two = THREE.MathUtils.isPowerOfTwo;
    if (!(typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap) || t.format !== THREE.RGBAFormat || t.type !== THREE.UnsignedByteType || t.internalFormat || !t.generateMipmaps || t.minFilter === THREE.LinearFilter || t.minFilter === THREE.NearestFilter || t.mipmaps?.length || !two(i.width) || !two(i.height) || Math.min(i.width, i.height) < LEAST) return false;
    if (this.good[s] === undefined) { try { this.good[s] = this.proof(s); } catch (e) { console.warn('pictures stay whole', s, e); this.good[s] = false; } } return this.good[s]!;
  }
  /** false: it was there already. */
  private put(t: THREE.Texture, sort: Sort) { const now = (this.now = { bench: null as Bench | null, sort }); try { this.r.initTexture(t); } finally { this.now = null; } if (now.bench) this.press(now.bench, this.place(t)); return !!now.bench; }
  private place(t: THREE.Texture) { return (this.r as unknown as { properties: { get(o: object): { __webglTexture: WebGLTexture } } }).properties.get(t).__webglTexture; }
  private program(frag: string): Program { const gl = this.gl, p = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const x = gl.createShader(k)!; gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); gl.deleteShader(x); } gl.linkProgram(p); return { p, part: null }; }
  private frame(t: WebGLTexture) { const gl = this.gl, f = gl.createFramebuffer()!; this.r.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }
  private room(f: number, levels: number, w: number, h: number) { const gl = this.gl, t = gl.createTexture()!; this.r.state.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; }
  private bench(w: number, h: number, sort: Sort) {
    const k = `${w}x${h} ${sort}`, had = this.benches.get(k); if (had) return had; const gl = this.gl, was = this.r.getRenderTarget(), at: Bench['at'] = [], bw = Math.ceil(w / 4), n = Math.log2(Math.max(w, h)) + 1; let y = 0, high = 0;
    for (let i = 0; i < n; i++) { const a = Math.max(1, w >> i), b = Math.max(1, h >> i), p = Math.ceil(a / 4), q = Math.ceil(b / 4); at.push([i ? bw : 0, y, p, q, a, b]); high = Math.max(high, y + q); if (i) y += q; }
    const packed = this.room(gl.RGBA32UI, 1, bw + Math.max(1, bw >> 1), high), b = { sort, packed, whole: this.room(sort === 'colour' ? gl.SRGB8_ALPHA8 : gl.RGBA8, n, w, h), frame: this.frame(packed), at }; this.r.setRenderTarget(was); this.benches.set(k, b); return b;
  }
  /** Draws with one of the programs here into f. What three.js believes about the chip stays true. */
  private draw(q: Program, f: WebGLFramebuffer, t: WebGLTexture, parts: [x: number, y: number, w: number, h: number, level: number][]) {
    const gl = this.gl, S = this.r.state, vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null; S.setBlending(THREE.NoBlending); S.buffers.depth.setTest(false); S.buffers.stencil.setTest(false); S.buffers.color.setMask(true); S.setCullFace(THREE.CullFaceNone); S.setScissorTest(false); S.bindFramebuffer(gl.FRAMEBUFFER, f); S.useProgram(q.p); S.activeTexture(gl.TEXTURE0); S.bindTexture(gl.TEXTURE_2D, t); gl.bindVertexArray(this.none);
    q.part ??= gl.getUniformLocation(q.p, 'part'); for (const [x, y, w, h, l] of parts) { S.viewport(this.port.set(x, y, w, h)); gl.uniform3i(q.part, x, y, l); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.bindVertexArray(vao);
  }
  /** Packs what lies on the bench, all its smaller copies too, and puts it into its place. */
  private press(b: Bench, to: WebGLTexture) {
    const gl = this.gl, S = this.r.state, was = this.r.getRenderTarget(); this.last = performance.now(); let size = 0; const from = b.at.map(([, , p, q]) => { const o = size; size += Math.ceil((p * q) / 16) * 256; return o; });
    this.draw((this.packs[b.sort] ??= this.program(SHADER[b.sort])), b.frame, b.whole, b.at.map(([x, y, p, q], i) => [x, y, p, q, i]));
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.DYNAMIC_COPY); b.at.forEach(([x, y, p, q], i) => gl.readPixels(x, y, p, q, gl.RGBA_INTEGER, gl.UNSIGNED_INT, from[i])); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    S.bindTexture(gl.TEXTURE_2D, to); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, this.buf); b.at.forEach(([, , p, q, w, h], i) => gl.compressedTexSubImage2D(gl.TEXTURE_2D, i, 0, 0, w, h, FORM[b.sort], p * q * 16, from[i])); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); S.unbindTexture(); this.r.setRenderTarget(was);
  }
  /** Sends a small known picture through and looks at what comes back, in full size and half as large. */
  private proof(sort: Sort) {
    const gl = this.gl, was = this.r.getRenderTarget(), N = 16, d = new Uint8Array(N * N * 4), at = (x: number, y: number) => [40 + 6 * (x + y), 210 - 5 * (x + y), 60 + 4 * (x + y), y < 8 ? 255 : 15 + 7 * (x + y)]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d.set(at(x, y), (y * N + x) * 4);
    const t = new THREE.DataTexture(d, N, N); t.colorSpace = sort === 'colour' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; if (!this.put(t, sort)) return false;
    const see = this.program(sort === 'colour' ? LOOK : number(LOOK)), numbers = sort === 'relief' ? 2 : 4, to = this.room(gl.RGBA8, 1, N, N), f = this.frame(to); let off = 0; for (const l of [0, 1]) { const n = N >> l, got = new Uint8Array(n * n * 4); this.draw(see, f, this.place(t), [[0, 0, n, n, l]]); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, got); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) at(x, y).slice(0, numbers).forEach((v, k) => { const w = l ? (at(x * 2, y * 2)[k] + at(x * 2 + 1, y * 2 + 1)[k]) / 2 : v; off = Math.max(off, Math.abs(got[(y * n + x) * 4 + k] - w)); }); }
    gl.deleteFramebuffer(f); gl.deleteTexture(to); gl.deleteProgram(see.p); t.dispose(); this.r.state.unbindTexture(); this.r.setRenderTarget(was); if (off > 8) console.warn('pictures stay whole:', sort, 'came back', off, 'steps off'); return off <= 8;
  }
}
