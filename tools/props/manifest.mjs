// node manifest.mjs : writes public/assets/manifest_props.json and docs/credits/props.json from the delivered files
import {createRequire} from 'module';import {pathToFileURL} from 'url';import fs from 'fs';import path from 'path';
const W=process.env.PROPS_W||path.resolve(import.meta.dirname,'../../work/props'),rq=createRequire(W+'/tools_npm/');const im=m=>import(pathToFileURL(rq.resolve(m)).href);
const {NodeIO,getBounds}=await im('@gltf-transform/core');const {ALL_EXTENSIONS}=await im('@gltf-transform/extensions');const {MeshoptDecoder}=await im('meshoptimizer');await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const ROOT=path.resolve(import.meta.dirname,'../..'),A=ROOT+'/public/assets',r=x=>+x.toFixed(3),J=f=>JSON.parse(fs.readFileSync(f));
const used=J(W+'/meta/used.json'),ph={...J(W+'/ph/models.json'),...J(W+'/ph/tex.json'),...J(W+'/ph/hdris.json')},NOTE=J(ROOT+'/tools/props/notes.json');
const M={units:'metres, +Y up, front +Z, ground at y=0',loader:'GLBs need MeshoptDecoder (EXT_meshopt_compression) and webp',vehicles:{},animals:{},nature:{},props:{},textures:{},hdri:{}};
const C=[];const seen=new Set();
const cite=(src,use)=>{let c;if(src.startsWith('acg:')){const id=src.slice(4);c={name:id,author:'ambientCG (Lennart Demes)',licence:'CC0 1.0',url:'https://ambientcg.com/view?id='+id};}
 else if(src==='own')c={name:'Modelled in Blender for this project',author:'project',licence:'own work',url:''};
 else if(used[src]){const u=used[src];c={name:u.n,author:u.by,licence:u.l==='cc0'?'CC0 1.0':'CC BY 4.0',url:u.url,via:'Objaverse',changes:'cleaned, reduced, rescaled, recompressed'};}
 else if(ph[src])c={name:ph[src].name||src,author:Object.keys(ph[src].authors||{}).join(', ')||'Poly Haven',licence:'CC0 1.0',url:'https://polyhaven.com/a/'+src};
 else throw Error('no source '+src);
 let e=C.find(x=>x.url===c.url&&x.name===c.name);if(!e){e={...c,used_in:[]};C.push(e);}if(!e.used_in.includes(use))e.used_in.push(use);};
for(const k of ['vehicles','animals','nature','props'])for(const f of fs.readdirSync(`${A}/${k}`).filter(f=>f.endsWith('.glb')).sort()){
 const d=await io.read(`${A}/${k}/${f}`),R=d.getRoot(),n=f.slice(0,-4),b=getBounds(R.listScenes()[0]);let t=0;for(const x of R.listNodes())for(const p of x.getMesh()?.listPrimitives()||[])t+=(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3;
 const o=NOTE[k][n]||NOTE[k][n.replace(/_lod\d$/,'')];if(!o){console.log('NO NOTE',k,n);continue;}
 const e={path:`assets/${k}/${f}`,triangles:t,size:[0,1,2].map(i=>r(b.max[i]-b.min[i])),min:b.min.map(r),max:b.max.map(r),mb:r(fs.statSync(`${A}/${k}/${f}`).size/1e6),origin:o.origin||'ground centre',clips:R.listAnimations().map(a=>a.getName())};
 if(o.size)e.size=o.size;const nd=R.listNodes().filter(x=>x.getMesh()).map(x=>x.getName());if(nd.length>1&&nd.length<14)e.nodes=nd;e.materials=R.listMaterials().map(m=>m.getName());if(o.note)e.note=o.note;M[k][n]=e;for(const s of o.src)cite(s,`${k}/${f}`);}
for(const [n,t] of Object.entries(NOTE.textures)){const F=['col','nor','arm'].map(x=>`assets/textures/${n}_${x}.${fs.existsSync(`${A}/textures/${n}_${x}.avif`)?'avif':'webp'}`);for(const f of F)if(!fs.existsSync(`${ROOT}/public/${f}`))console.log('MISSING',f);M.textures[n]={col:F[0],nor:F[1],arm:F[2],tile_m:t.tile_m,...(t.note?{note:t.note}:{})};for(const s of t.sources)cite(s,'textures/'+n);}
for(const [n,h] of Object.entries(NOTE.hdri)){M.hdri[n]={path:`assets/hdri/${n}.hdr`,note:h.note};cite(h.src,`hdri/${n}.hdr`);}
C.push(...(NOTE.own||[])); // made by our own scripts
fs.writeFileSync(A+'/manifest_props.json',JSON.stringify(M,null,1));fs.writeFileSync(ROOT+'/docs/credits/props.json',JSON.stringify({note:'CC BY 4.0 entries must be credited in the game. Changes were made to every model.',sources:C},null,1));
for(const k of ['vehicles','animals','nature','props','textures'])console.log(k,Object.keys(M[k]).length);console.log('sources',C.length);
