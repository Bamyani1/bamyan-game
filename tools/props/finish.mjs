// node finish.mjs in.glb out.glb '{"tex":{"matName":{"col":"f","arm":"f","nor":"f"}},"max":1024,"q":82}' : attach textures, prune, dedup, weld, webp, meshopt
import {createRequire} from 'module';import {pathToFileURL} from 'url';import fs from 'fs';
const N=process.env.PROPS_W+'/tools_npm/';const rq=createRequire(N);const im=m=>import(pathToFileURL(rq.resolve(m)).href);
const {NodeIO}=await im('@gltf-transform/core');const {ALL_EXTENSIONS}=await im('@gltf-transform/extensions');
const F=await im('@gltf-transform/functions');const {MeshoptEncoder,MeshoptDecoder}=await im('meshoptimizer');const sharp=(await im('sharp')).default;
await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const [i,o,j]=process.argv.slice(2);const c=JSON.parse(j||'{}');const d=await io.read(i);const R=d.getRoot();const T={};
const tex=f=>{if(!T[f]){const p=f.startsWith('/')?f:process.env.PROPS_W+'/build/'+f;T[f]=d.createTexture(f.split('/').pop().replace(/\.\w+$/,'')).setImage(fs.readFileSync(p)).setMimeType(/png$/.test(p)?'image/png':/webp$/.test(p)?'image/webp':'image/jpeg');}return T[f];};
for(const m of R.listMaterials()){const n=m.getName();const t=(c.tex||{})[n]||((c.tex||{})['*']&&!(c.skip||[]).includes(n)&&!(c.skipEnd&&n.endsWith(c.skipEnd))?c.tex['*']:null);if(!t)continue;
 if(t.col){m.setBaseColorTexture(tex(t.col));}
 if(t.white)m.setBaseColorFactor([1,1,1,m.getBaseColorFactor()[3]]);
 if(t.arm){m.setOcclusionTexture(tex(t.arm)).setMetallicRoughnessTexture(tex(t.arm)).setMetallicFactor(1).setRoughnessFactor(1);}
 if(t.rough!==undefined)m.setRoughnessFactor(t.rough);if(t.metal!==undefined)m.setMetallicFactor(t.metal);
 if(t.nor){m.setNormalTexture(tex(t.nor));if(t.ns)m.setNormalScale(t.ns);}
 if(t.color)m.setBaseColorFactor(t.color);}
for(const m of R.listMaterials()){if((c.mask||[]).includes(m.getName())||((c.mask||[])[0]==='*'))m.setAlphaMode('MASK').setAlphaCutoff(c.cutoff||.4).setDoubleSided(true);
 if((c.single||[]).includes(m.getName()))m.setDoubleSided(false);
 if(m.getAlphaMode()==='OPAQUE'&&m.getBaseColorFactor()[3]<1){const f=m.getBaseColorFactor();m.setBaseColorFactor([f[0],f[1],f[2],1]);}}
for(const m of R.listMeshes())for(const p of m.listPrimitives())for(const s of p.listSemantics()){if(/^COLOR_/.test(s)&&!c.keepColor)p.setAttribute(s,null);}
for(const n of R.listNodes()){const e=n.getExtras();n.setExtras(Object.fromEntries(Object.entries(e).filter(([k,v])=>k==='use'||JSON.stringify(v).length<200)));} // notes of the build stay out
const st=[F.dedup({keepUniqueNames:true}),F.prune({keepLeaves:true,keepAttributes:!!c.keepUv}),F.weld()];if(c.resample)st.push(F.resample());
if(c.mod){const done=new Set();for(const m of R.listMaterials()){const x=m.getBaseColorTexture();if(!x||done.has(x)||(c.modOnly&&!c.modOnly.includes(m.getName())))continue;done.add(x);let q=sharp(x.getImage()).modulate({saturation:c.mod.saturation,brightness:c.mod.brightness,hue:c.mod.hue||0});if(c.mod.tint)q=q.linear(c.mod.tint,[0,0,0]);x.setImage(new Uint8Array(await q.png().toBuffer())).setMimeType('image/png');}}
// cut-out textures keep their colour under transparent pixels, otherwise mipmaps get dark leaf edges
for(const t of R.listTextures()){if(!/^cut_/.test(t.getName())&&!/cut_/.test(t.getURI()))continue;const m=await sharp(t.getImage()).metadata();if(!m.hasAlpha)continue;const n=c.cmax||c.max||1024;
 t.setImage(new Uint8Array(await sharp(t.getImage()).resize(Math.min(n,m.width),Math.min(n,m.height),{fit:'fill'}).webp({quality:c.q||82,alphaQuality:90,exact:true}).toBuffer())).setMimeType('image/webp').setName('cut_'+t.getName());t.setExtras({cut:1});}
for(const e of ALL_EXTENSIONS)if(e.EXTENSION_NAME==='EXT_texture_webp')d.createExtension(e).setRequired(true);
st.push(F.textureCompress({encoder:sharp,targetFormat:'webp',pattern:/^(?!cut_)/,resize:[c.max||1024,c.max||1024],quality:c.q||82,slots:/^(?!normal).*/}),F.textureCompress({encoder:sharp,targetFormat:'webp',pattern:/^(?!cut_)/,resize:[c.nmax||c.max||1024,c.nmax||c.max||1024],quality:c.nq||88,slots:/^normal/}));
st.push(F.reorder({encoder:MeshoptEncoder}));
await d.transform(...st);if(!c.raw){// positions stay float: quantizing them rewrites node transforms and would move the hubs
 await d.transform(F.reorder({encoder:MeshoptEncoder,target:'size'}),F.quantize({pattern:c.qpos?/.*/:/^(NORMAL|TANGENT|TEXCOORD|COLOR|JOINTS|WEIGHTS)/,quantizeNormal:10,quantizeTexcoord:12}));
 const X=ALL_EXTENSIONS.find(e=>e.EXTENSION_NAME==='EXT_meshopt_compression');d.createExtension(X).setRequired(true).setEncoderOptions({method:X.EncoderMethod.QUANTIZE});}
await io.write(o,d);let tri=0;for(const n of R.listNodes())for(const p of n.getMesh()?.listPrimitives()||[])tri+=(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3;
if(c.v!==0)console.log(o.split('/').pop(),'tri',tri,(fs.statSync(o).size/1e6).toFixed(2)+'MB','nodes',R.listNodes().map(n=>n.getName()).slice(0,14).join(),'| mats',R.listMaterials().map(m=>m.getName()).join());
