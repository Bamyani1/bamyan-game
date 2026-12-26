import * as THREE from 'three';

/** A batch writes the list of its visible parts anew for every shadow map and for the picture. A texture that was already read in the same picture can only be written again after the chip has put its half finished picture away, and it fetches it back afterwards (on Macs: `GetBlitCommandEncoderForResources` in ANGLE). So each list goes into the next of a few textures. */
export function ownLists(m: Pick<THREE.BatchedMesh, 'perObjectFrustumCulled' | 'sortObjects'>, n = 4) {
  const M = m as unknown as { _indirectTexture: THREE.DataTexture; _visibilityChanged: boolean; _updateDrawParameters(...a: unknown[]): void },
    write = M._updateDrawParameters,
    first = M._indirectTexture,
    ring = [first];
  let at = 0;
  for (let i = 1; i < n; i++) {
    const { data, width, height } = first.image as { data: Uint32Array<ArrayBuffer>; width: number; height: number },
      t = new THREE.DataTexture(data.slice(), width, height, THREE.RedIntegerFormat, THREE.UnsignedIntType);
    t.needsUpdate = true;
    ring.push(t);
  }
  M._updateDrawParameters = (...a) => {
    if (M._visibilityChanged || m.perObjectFrustumCulled || m.sortObjects) {
      at = (at + 1) % n;
      M._indirectTexture = ring[at];
    }
    write.apply(m, a);
  };
}
