/** What of him is under water, seen through it. The lakes are drawn over whatever lies in the deep; this draws his body once more over the lake, as pale as the water above it lets him through. */
import * as THREE from 'three';
import { frames } from './frames';
import type { Rig } from './rig';
export class Sunk {
  private me: THREE.SkinnedMesh[] = [];
  private u = { level: { value: 0 }, k: { value: 0 } };
  /** the shader is asked for while the lakes load, not at the first dip */ private early = 90;
  constructor(readonly rig: Rig) {
    for (const o of rig.light) {
      const from = [o.material].flat()[0] as THREE.MeshStandardMaterial,
        m = new THREE.MeshLambertMaterial({ map: from.map, transparent: true, name: 'sunk' });
      m.onBeforeCompile = (s) => {
        s.uniforms.uLevel = this.u.level;
        s.uniforms.uK = this.u.k;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLevel,gTime; varying vec3 vSunk;').replace(
          '#include <project_vertex>',
          /* glsl */ `#include <project_vertex>
          { vSunk=(modelMatrix*vec4(transformed,1.)).xyz; float under=max(0.,uLevel-vSunk.y);
          /* waves bend what is below them */ mvPosition.xy+=.035*min(under,.8)*vec2(sin(vSunk.z*9.+gTime*3.1)+.6*sin(vSunk.x*17.-gTime*4.3),.6*sin(vSunk.x*11.+gTime*2.7));
          gl_Position=projectionMatrix*mvPosition; vec4 near=projectionMatrix*(mvPosition+vec4(0.,0.,.07,0.)); gl_Position.z=near.z/near.w*gl_Position.w; }`,
        );
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLevel,uK; varying vec3 vSunk;').replace(
          '#include <opaque_fragment>',
          /* glsl */ `{ float under=uLevel-vSunk.y; if(under<.004) discard; vec3 look=normalize(cameraPosition-vSunk); float way=under*(1.+.75/(.3+max(look.y,.05)));
          outgoingLight=outgoingLight*exp(-way*vec3(.9,.2,.18))+vec3(0.,.012,.018)*way; diffuseColor.a=uK*.8*exp(-way*1.05)*smoothstep(.02,.4,look.y)*smoothstep(.0,.03,under); }
          #include <opaque_fragment>`,
        );
      };
      const me = new THREE.SkinnedMesh(o.geometry, m);
      me.name = 'sunk';
      frames.bind(me, o.skeleton);
      me.matrixAutoUpdate = me.castShadow = me.receiveShadow = false;
      me.boundingSphere = o.boundingSphere;
      me.boundingBox = o.boundingBox;
      me.raycast = () => {};
      me.renderOrder = 5.5;
      rig.root.add(me);
      this.me.push(me);
    }
  }
  show(level: number, deep: number) {
    this.u.level.value = level;
    this.u.k.value = Math.min(1, Math.max(0, (deep - 0.5) / 0.6));
    const on = this.u.k.value > 0.01 || --this.early > 0;
    for (const m of this.me) m.visible = on;
  }
}
