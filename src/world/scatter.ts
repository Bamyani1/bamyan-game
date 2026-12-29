import * as THREE from 'three';
/** The air over Bamyan, 2,550 m up: light that is thrown once on its way, worked out along the ray, and light that is thrown again and again, read from a small table.
 *  The table follows S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique" (2020, MIT). The same sums run in GLSL (sky table) and here (haze and light colours). */
export const RP = 6371e3;
const RA = 6471e3,
  ALT = 2550,
  KR = [5.8e-6, 13.56e-6, 33.1e-6],
  KO = [6.5e-7, 1.88e-6, 8.5e-8],
  KM = 4.2e-6,
  HR = 8e3,
  HM = 1.25e3,
  GM = 0.78,
  SUN = 20,
  /** what the ground throws back: bare earth */ BACK = [0.34, 0.27, 0.2],
  /** table: height of the sun x height above the sea */ MU = 32,
  MH = 16;
const v3 = (a: number[]) => `vec3(${a.map((k) => k.toExponential()).join(',')})`;
export const SCATTER = /* glsl */ `
uniform sampler2D tMany;
float sph(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r; float h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
float ozo(float h){ return max(0.,1.-abs(h-25e3)/15e3); }
vec3 many(float m, float h){ return texture2D(tMany,vec2((.5+.5*sign(m)*sqrt(abs(m)))*${MU - 1}./${MU}.+${0.5 / MU},sqrt(clamp(h/1e5,0.,1.))*${MH - 1}./${MH}.+${0.5 / MH})).rgb; }
vec3 scatter(vec3 d, vec3 s){
  vec3 o=vec3(0.,${RP + ALT}.,0.); d.y=max(d.y,-.02); d=normalize(d); float tm=sph(o,d,${RA}.); float ds=tm/20.; float dr=0.,dm=0.,dz=0.; vec3 R=vec3(0.),M=vec3(0.),N=vec3(0.);
  float mu=dot(d,s); float pr=.0596831*(1.+mu*mu); float g=${GM}; float pm=.1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(max(1.+g*g-2.*g*mu,1e-4),1.5));
  for(int i=0;i<20;i++){ vec3 p=o+d*ds*(float(i)+.5); float r=length(p), h=r-${RP}.; float a=exp(-h/${HR}.)*ds, b=exp(-h/${HM}.)*ds; dr+=a; dm+=b; dz+=ozo(h)*ds;
    float js=sph(p,s,${RA}.)/8.; float jr=0.,jm=0.,jz=0.; for(int j=0;j<8;j++){ vec3 q=p+s*js*(float(j)+.5); float hh=length(q)-${RP}.; if(hh<0.){jr=1e9;break;} jr+=exp(-hh/${HR}.)*js; jm+=exp(-hh/${HM}.)*js; jz+=ozo(hh)*js; }
    vec3 at=exp(-(${KM}*1.1*(dm+jm)+${v3(KR)}*(dr+jr)+${v3(KO)}*(dz+jz))); R+=a*at; M+=b*at;
    N+=many(dot(p,s)/r,h)*exp(-(${KM}*1.1*dm+${v3(KR)}*dr+${v3(KO)}*dz))*(${v3(KR)}*a+${KM}*b); }
  return ${SUN}.*(pr*${v3(KR)}*R + pm*${KM}*M + N);
}`;
const ozo = (h: number) => Math.max(0, 1 - Math.abs(h - 25e3) / 15e3);
const D3 = [0, 0, 0],
  T3 = [0, 0, 0],
  M3 = [0, 0, 0]; // kept, so nothing is made anew on every frame
/** Optical depths (air, dust, ozone) from height r along elevation sine sy; null when the ground is in the way. */
function depth(o: number, sy: number, n: number) {
  const b = o * sy,
    ds = (-b + Math.sqrt(b * b - o * o + RA * RA)) / n;
  let r = 0,
    m = 0,
    z = 0;
  for (let i = 0; i < n; i++) {
    const t = ds * (i + 0.5),
      h = Math.sqrt(o * o + t * t + 2 * o * t * sy) - RP;
    if (h < 0) return null;
    r += Math.exp(-h / HR) * ds;
    m += Math.exp(-h / HM) * ds;
    z += ozo(h) * ds;
  }
  D3[0] = r;
  D3[1] = m;
  D3[2] = z;
  return D3;
}
/** sunlight colour after the atmosphere, for elevation sine sy */
export function trans(sy: number) {
  const d = depth(RP + ALT, sy, 40);
  for (let i = 0; i < 3; i++) T3[i] = d ? Math.exp(-(KR[i] * d[0] + KM * 1.1 * d[1] + KO[i] * d[2])) : 0;
  return T3;
}
let table: Float32Array | null = null;
/** Light of all later throws at one height, for a sun of strength 1: sums over 48 ways from there. */
function make() {
  const t = new Float32Array(MU * MH * 4),
    ways: number[][] = [];
  for (let a = 0; a < 6; a++)
    for (let b = 0; b < 8; b++) {
      const y = 1 - (2 * (a + 0.5)) / 6,
        q = Math.sqrt(1 - y * y),
        f = ((b + 0.5) / 8) * 2 * Math.PI;
      ways.push([Math.cos(f) * q, y, Math.sin(f) * q]);
    }
  for (let k = 0; k < MH; k++)
    for (let i = 0; i < MU; i++) {
      const u = (i / (MU - 1)) * 2 - 1,
        m = Math.sign(u) * u * u,
        o = RP + Math.max(50, (k / (MH - 1)) ** 2 * 1e5 - 50),
        sx = Math.sqrt(1 - m * m),
        first = [0, 0, 0],
        again = [0, 0, 0];
      for (const [x, y, z] of ways) {
        const b = o * y,
          g = b * b - o * o + RP * RP,
          hit = y < 0 && g > 0,
          len = hit ? -b - Math.sqrt(g) : -b + Math.sqrt(b * b - o * o + RA * RA),
          n = 14,
          ds = len / n;
        let dr = 0,
          dm = 0,
          dz = 0;
        for (let j = 0; j < n; j++) {
          const s = ds * (j + 0.5),
            py = o + y * s,
            r = Math.hypot(x * s, py, z * s),
            h = r - RP,
            a = Math.exp(-h / HR) * ds,
            e = Math.exp(-h / HM) * ds;
          dr += a;
          dm += e;
          dz += ozo(h) * ds;
          const sun = depth(r, (x * s * sx + py * m) / r, 6);
          for (let c = 0; c < 3; c++) {
            const w = Math.exp(-(KR[c] * dr + KM * 1.1 * dm + KO[c] * dz)) * (KR[c] * a + KM * e);
            again[c] += w;
            if (sun) first[c] += (w * Math.exp(-(KR[c] * sun[0] + KM * 1.1 * sun[1] + KO[c] * sun[2]))) / (4 * Math.PI);
          }
        }
        if (!hit) continue;
        const py = o + y * len,
          up = (x * len * sx + py * m) / RP,
          sun = up > 0 ? depth(RP + 1, up, 6) : null;
        if (sun)
          for (let c = 0; c < 3; c++)
            first[c] += (Math.exp(-(KR[c] * (dr + sun[0]) + KM * 1.1 * (dm + sun[1]) + KO[c] * (dz + sun[2]))) * up * BACK[c]) / Math.PI;
      }
      for (let c = 0; c < 3; c++) t[(k * MU + i) * 4 + c] = first[c] / ways.length / (1 - again[c] / ways.length);
      t[(k * MU + i) * 4 + 3] = 1;
    }
  return t;
}
/** The table as a picture for the shader. */
export function manyPicture() {
  const x = new THREE.DataTexture((table ??= make()) as Float32Array<ArrayBuffer>, MU, MH, THREE.RGBAFormat, THREE.FloatType);
  x.minFilter = x.magFilter = THREE.LinearFilter;
  x.needsUpdate = true;
  return x;
}
function many(m: number, h: number) {
  const t = (table ??= make()),
    x = (0.5 + 0.5 * Math.sign(m) * Math.sqrt(Math.abs(m))) * (MU - 1),
    y = Math.sqrt(Math.min(1, Math.max(0, h / 1e5))) * (MH - 1),
    i = Math.min(MU - 2, x | 0),
    k = Math.min(MH - 2, y | 0),
    u = x - i,
    v = y - k,
    o = (k * MU + i) * 4,
    p = o + MU * 4;
  for (let c = 0; c < 3; c++) M3[c] = (t[o + c] * (1 - u) + t[o + 4 + c] * u) * (1 - v) + (t[p + c] * (1 - u) + t[p + 4 + c] * u) * v;
  return M3;
}
/** JS twin of scatter(), so the few colours the lights need never wait for the GPU. */
export function scatter(d: THREE.Vector3, s: THREE.Vector3) {
  const o = RP + ALT,
    b = o * d.y,
    ds = (-b + Math.sqrt(b * b - o * o + RA * RA)) / 20,
    mu = d.dot(s),
    g = GM,
    pr = 0.0596831 * (1 + mu * mu),
    pm = (0.1193662 * (1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.max(1 + g * g - 2 * g * mu, 1e-4) ** 1.5);
  let dr = 0,
    dm = 0,
    dz = 0;
  const c = [0, 0, 0];
  for (let i = 0; i < 20; i++) {
    const t = ds * (i + 0.5),
      x = d.x * t,
      y = o + d.y * t,
      z = d.z * t,
      r = Math.hypot(x, y, z),
      h = r - RP,
      a = Math.exp(-h / HR) * ds,
      m = Math.exp(-h / HM) * ds,
      sy = (x * s.x + y * s.y + z * s.z) / r;
    dr += a;
    dm += m;
    dz += ozo(h) * ds;
    const n = many(sy, h);
    for (let k = 0; k < 3; k++) c[k] += n[k] * Math.exp(-(KM * 1.1 * dm + KR[k] * dr + KO[k] * dz)) * (KR[k] * a + KM * m);
    const j = depth(r, sy, 8);
    if (j) for (let k = 0; k < 3; k++) c[k] += (pr * KR[k] * a + pm * KM * m) * Math.exp(-(KM * 1.1 * (dm + j[1]) + KR[k] * (dr + j[0]) + KO[k] * (dz + j[2])));
  }
  return new THREE.Color(c[0] * SUN, c[1] * SUN, c[2] * SUN);
}
