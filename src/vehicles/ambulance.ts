/** What makes an ambulance of a white HiAce: a red band and the word on both sides and the tailgate, two lamps on the roof. One mesh in the van's own axes, so the copies of parked.ts carry it too. No emblem. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
let geo: THREE.BufferGeometry | null = null,
  mat: THREE.Material | null = null;
/** Patches of the picture: u0, v0, u1, v1. */
const WORD = [0, 0.5, 1, 1],
  RED = [0.02, 0.05, 0.3, 0.4],
  BLUE = [0.36, 0.05, 0.64, 0.4],
  GREY = [0.7, 0.05, 0.98, 0.4];
const patch = (g: THREE.BufferGeometry, [a, b, c, d]: number[]) => {
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++)
    u.setXY(i, a + u.getX(i) * (c - a), b + u.getY(i) * (d - b));
  return g;
};
export const MEDIC = {
  white: 0xf2f1ec,
  g() {
    if (geo) return geo;
    const l: THREE.BufferGeometry[] = [];
    for (const e of [-1, 1]) {
      const side = (
        w: number,
        h: number,
        y: number,
        z: number,
        x: number,
        p: number[],
      ) =>
        l.push(
          patch(
            new THREE.PlaneGeometry(w, h)
              .rotateY((e * Math.PI) / 2)
              .translate(e * x, y, z),
            p,
          ),
        );
      side(3.1, 0.13, 1.06, -0.35, 0.862, RED);
      side(1.5, 0.19, 0.86, -0.7, 0.866, WORD);
      l.push(
        patch(
          new THREE.BoxGeometry(0.34, 0.13, 0.2).translate(e * 0.34, 2.06, 0.9),
          e > 0 ? RED : BLUE,
        ),
      );
    }
    l.push(
      patch(
        new THREE.BoxGeometry(1.16, 0.05, 0.16).translate(0, 2.0, 0.9),
        GREY,
      ),
    );
    return (geo = mergeGeometries(l));
  },
  mat() {
    if (mat) return mat;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const x = c.getContext("2d")!;
    x.fillStyle = "#f2f1ec";
    x.fillRect(0, 0, 512, 64);
    x.fillStyle = "#b3161a";
    x.font = "bold 58px sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText("AMBULANCE", 256, 35, 490);
    for (const [i, q] of ["#b3161a", "#1b3fa8", "#2b2c2e"].entries()) {
      x.fillStyle = q;
      x.fillRect(i * 171, 64, 171, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return (mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }));
  },
};
