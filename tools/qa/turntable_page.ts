// One gun in the light of a fire, on nothing: for the website, where it is turned by hand.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { Press } from '../../src/core/press';
import { shadePass } from '../../src/core/shade';

const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.setClearColor(0, 0);
shadePass(r);
document.body.append(r.domElement);
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(16, 1, 0.1, 50),
  lamp = (c: number, k: number, x: number, y: number, z: number, shade = false) => {
    const l = new THREE.DirectionalLight(c, k);
    l.position.set(x, y, z);
    if (shade) {
      l.castShadow = true;
      l.shadow.mapSize.set(2048, 2048);
      Object.assign(l.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.1, far: 20 });
      l.shadow.normalBias = 0.002;
      l.shadow.bias = -0.0004;
    }
    scene.add(l, l.target);
  };
lamp(0xffe6cc, 6.5, -2.5, 5, 5, true);
lamp(0xff9a50, 4.5, 4, 2, -4);
lamp(0x9db8e6, 2.2, -4, 2.5, -4);
{
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!,
    g = x.createLinearGradient(0, 0, 0, 256);
  for (const [a, b] of [
    [0, '#4a5a78'],
    [0.4, '#7f8798'],
    [0.5, '#c79a6c'],
    [0.56, '#5b4028'],
    [1, '#2a1f16'],
  ] as const)
    g.addColorStop(a, b);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 256);
  /* long bright windows that run along the metal as it turns */
  x.fillStyle = '#fff3df';
  for (const [u, w] of [
    [60, 26],
    [230, 14],
    [380, 34],
  ])
    x.fillRect(u, 30, w, 80);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  scene.environment = new THREE.PMREMGenerator(r).fromEquirectangular(t).texture;
  scene.environmentIntensity = 1.3;
}
const assets = new Assets(),
  press = new Press(r),
  all = new THREE.Group(),
  hold = new THREE.Group();
scene.add(hold);
for (const f of ['guns', 'guns2']) {
  const file = (await assets.model(`guns/${f}.glb`))!;
  press.send(((file.scene.getObjectByProperty('isMesh', true) as THREE.Mesh).material as THREE.MeshStandardMaterial).map!);
  all.add(...file.scene.children.map((o) => o.clone()));
}
let far = 1;
Object.assign(window, {
  __names: () => all.children.map((o) => o.name),
  /** wide: metres the picture shows across */
  __set(name: string, wide: number, w: number, h: number) {
    hold.clear();
    const o = all.getObjectByName(name)!.clone(true),
      b = new THREE.Box3().setFromObject(o),
      m = b.getCenter(new THREE.Vector3());
    o.position.sub(m);
    o.traverse((q) => (q.castShadow = q.receiveShadow = true));
    hold.add(o);
    r.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    far = wide / 2 / Math.tan((cam.fov * Math.PI) / 360) / cam.aspect;
    return b.getSize(new THREE.Vector3()).toArray();
  },
  __pic(a: number, up = 0.14, light = 1) {
    hold.rotation.y = a;
    cam.position.set(0, Math.sin(up) * far, Math.cos(up) * far);
    cam.lookAt(0, 0, 0);
    r.toneMappingExposure = light;
    r.render(scene, cam);
    return r.domElement.toDataURL('image/png');
  },
});
document.title = 'ready';
