// His arms and the AK as he sees them, without the game: node tools/qa/gunview.mjs <outdir> [name,...] [ak|kaka]
// Sheets of each clip (clips), poses at night and at noon (poses, noon; two: hip and sights, large), the sights in pixels (sights), standing still (drift), the bolt over the sights (work), the blow picture by picture (blow), how it swings when he turns, lands, sets off, shoots (weight), how far the gun moves while he works the bolt from the hip (rise), one shot (kick), flash (flash), a wall at half a metre (wall).
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/gunview', want = 'poses,clips', gun = 'ak'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5400 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (!/ReadPixels|GPU stall|vite|Automatic fallback/.test(m.text())) console.log(m.text().slice(0, 900));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/gunview.html?qa&try=post&v=new&gun=${gun}`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 120000 });
  const save = (n, d) => {
    fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', n);
  };
  /** list of [title, code that sets the moment, angle of view] */
  const sheet = async (name, list, cols = 4, w = 480) =>
    save(
      name,
      await p.evaluate(
        async ({ list, cols, w }) => {
          const h = (w * 9) / 16,
            c = document.createElement('canvas');
          c.width = w * Math.min(cols, list.length);
          c.height = h * Math.ceil(list.length / cols);
          const x = c.getContext('2d');
          for (const [i, [t, code, fov]] of list.entries()) {
            await (0, eval)(`(async()=>{${code}})()`);
            x.drawImage(await __draw(fov ?? 60, i ? 1 : 3), (i % cols) * w, Math.floor(i / cols) * h, w, h);
            x.fillStyle = '#fff';
            x.font = '14px sans-serif';
            x.fillText(t, (i % cols) * w + 8, Math.floor(i / cols) * h + 18);
          }
          return c.toDataURL('image/jpeg', 0.92);
        },
        { list, cols, w },
      ),
    );
  const run = 'const go=(s)=>{for(let i=0;i<Math.round(s*60);i++)__step(1/60)};',
    calm = `${run} arms.still(); arms.drop=0; Object.assign(arms.wish,{sights:false,sprint:false,crouch:0,wall:0}); link.cam.pace=0; link.cam.phase=0; link.cam.side=0; link.cam.turn.yaw=0; __wall(-1);`;
  const HANDS = ['L_palm_015', 'R_palm_039'],
    clip = (c, a, z, n) =>
      Array.from({ length: n }, (_, i) => {
        const t = a + ((z - a) * i) / (n - 1);
        return [`${c} ${t.toFixed(2)}`, `${calm} go(.5); arms.play('${c}',.1); for(let i=0;i<400&&arms.take.t<${t}-1e-3&&!arms.take.over;i++)__step(1/60);`];
      });
  const POSES = [
    ['hip', calm + 'go(.2)'],
    ['sights', calm + 'arms.wish.sights=true; go(1)', 48],
    ['half way up', calm + 'arms.wish.sights=true; go(.12)', 54],
    ['crouch', calm + 'arms.wish.crouch=1; go(1)'],
    ['sprint', calm + 'arms.wish.sprint=true; link.cam.pace=6; link.cam.phase=.25; go(.5)'],
    ['sprint, other foot', calm + 'arms.wish.sprint=true; link.cam.pace=6; link.cam.phase=.75; go(.5)'],
    ['wall at 0.5 m', calm + '__wall(.5); arms.wish.wall=1; go(1)'],
    ['looks down', calm + '__look(0,-.9); go(.2); '],
  ];
  for (const q of want.split(',')) {
    await p.evaluate(() => {
      __set(true);
      __look(0, 0);
    });
    if (q === 'poses') {
      await sheet('poses_night', POSES);
      await p.evaluate(() => {
        __look(0, 0);
      });
    } else if (q === 'two') {
      for (const n of [true, false]) {
        await p.evaluate((n) => __set(n), n);
        await sheet(n ? 'two_night' : 'two_noon', [POSES[0], POSES[1]], 2, 960);
      }
    } else if (q === 'noon') {
      await p.evaluate(() => __set(false));
      await sheet('poses_noon', POSES);
    } else if (q === 'draw') {
      await p.evaluate(() => __set(false));
      await sheet(
        'draw_fine',
        Array.from({ length: 16 }, (_, i) => [
          `${(0.15 + i * 0.05).toFixed(2)} s`,
          i
            ? `for(let i=0;i<3;i++){__step(1/60); if(arms.take.clip==='draw'&&arms.take.over)arms.play('rest',.24);}`
            : `${calm} go(.5); arms.play('draw',0); go(.15);`,
        ]),
      );
    } else if (q === 'clips') {
      await p.evaluate(() => __set(false));
      const cut = await p.evaluate('arms.view.cut');
      for (const c of ['load', 'empty', 'draw', 'bolt']) if (cut[c]) await sheet('clip_' + c, clip(c, cut[c][0] + 0.02, cut[c][1], 12));
      await sheet('clip_away_blow', [...clip('away', ...cut.away.slice(0, 2), 4), ...clip('blow', ...cut.blow.slice(0, 2), 8)]);
    } else if (q === 'work') {
      await p.evaluate(() => __set(false));
      await sheet(
        'work',
        clip('bolt', 0.42, 1.34, 12).map(([t, c]) => [t, c.replace('go(.5)', 'arms.wish.sights=true; go(1)'), 48]),
      );
    } else if (q === 'rise') {
      const r = await p.evaluate(
        `(()=>{${calm} go(1); const a=[]; const z=['rear','muzzle'].map(k=>arms.pixel(k,810)); arms.play('bolt',.05); for(let i=0;i<60&&!arms.take.over;i++){__step(1/60); if(i%5===4) a.push(arms.take.t.toFixed(2)+': '+['rear','muzzle'].map((k,j)=>arms.pixel(k,810).map((x,n)=>(x-z[j][n]).toFixed(0)).join('/')).join(' '));} return a; })()`,
      );
      console.log('the bolt from the hip: rear sight and muzzle away from rest, px right/down\n' + r.join('\n'));
    } else if (q === 'weight') {
      const r =
        await p.evaluate(`(()=>{const out=[], see=()=>arms.pose.slice(), show=(n,z,l)=>{const w=[0,1,2,3,4].map(i=>{let m=0,at=0; l.forEach((v,k)=>{const d=v[i]-z[i]; if(Math.abs(d)>Math.abs(m)){m=d;at=k;}}); return (m*(i<3?100:1)).toFixed(1)+(i<3?' cm':'°')+' at '+((at+1)/60).toFixed(2);}); out.push(n+': right '+w[0]+', up '+w[1]+', ahead '+w[2]+', muzzle up '+w[3]+', left '+w[4]);}; const go2=(n,f)=>{const l=[]; for(let i=0;i<n;i++){f&&f(i); __step(1/60); l.push(see());} return l;};
      for (const on of [false,true]) { const t=on?'sights, ':'hip, ', begin=()=>{${calm} Object.assign(arms.wish,{ahead:0,right:0,sights:on}); link.cam.land=0; go(1.5); return see();}; let z=begin(); show(t+'turns left 325 deg/s for 0.5 s',z,go2(30,()=>{link.cam.turn.yaw=5.67;})); link.cam.turn.yaw=0; show(t+'... after it stops',z,go2(50).slice(12)); z=begin(); show(t+'lands from a jump',z,go2(40,(i)=>{link.cam.land=.4*Math.exp(-i/8);})); link.cam.land=0; z=begin(); show(t+'sets off at 4.2 m/s',z,go2(40,()=>{arms.wish.ahead=4.2;})); z=begin(); arms.shot(0); const l=go2(60); show(t+'one shot',z,l); out.push('   muzzle up each 0.05 s: '+l.filter((_,i)=>i%3===2).slice(0,14).map(v=>(v[3]-z[3]).toFixed(1)).join(' ')); }
      return out; })()`);
      console.log(r.join('\n'));
    } else if (q === 'blow') {
      await p.evaluate(() => __set(false));
      const a = await p.evaluate('arms.view.cut.blow');
      await sheet('blow', clip('blow', a[0] + 0.02, a[0] + 0.7, 12));
    } else if (q === 'sights') {
      const r = await p.evaluate(
        `(()=>{${calm} arms.wish.sights=true; go(1); const a=[]; for(let i=0;i<240;i++){__step(1/60); a.push([...arms.pixel('rear',810),...arms.pixel('front',810)]);} const w=[0,1,2,3].map(k=>Math.max(...a.map(v=>Math.abs(v[k])))); return w.map(x=>+x.toFixed(2)); })()`,
      );
      console.log('sights, worst of 4 s, px of 1440 x 810 from the middle: rear right/down, front right/down', r);
      await sheet(
        'sights',
        [
          ['sights night', calm + '__set(true); arms.wish.sights=true; go(1)', 48],
          ['sights noon', calm + '__set(false); arms.wish.sights=true; go(1)', 48],
        ],
        2,
        1440,
      );
    } else if (q === 'drift') {
      for (const [n, on] of [
        ['hip', false],
        ['sights', true],
      ]) {
        const r = await p.evaluate(
          `(()=>{${calm} arms.wish.sights=${on}; go(1.5); const a=[]; let least=9; for(let i=0;i<240;i++){__step(1/60); a.push(arms.pixel('muzzle',810));} const at=a.map(v=>v.slice()); for(let i=30;i<240;i++) least=Math.min(least,Math.max(...at.slice(i-30,i).map(v=>Math.hypot(v[0]-at[i][0],v[1]-at[i][1])))); const s=k=>Math.max(...a.map(v=>v[k]))-Math.min(...a.map(v=>v[k])); return [s(0),s(1),least].map(x=>+x.toFixed(2)); })()`,
        );
        console.log(`standing 4 s, ${n}: muzzle wanders right/down px, least way within any half second`, r);
      }
    } else if (q === 'kick') {
      for (const [n, on] of [
        ['hip', false],
        ['sights', true],
      ]) {
        const r = await p.evaluate(
          `(()=>{${calm} arms.wish.sights=${on}; go(1.5); const z=['rear','front','muzzle'].map(k=>arms.pixel(k,810)); __shoot(0); const a=[]; for(let i=0;i<30;i++){__step(1/60); a.push(['rear','front','muzzle'].map((k,j)=>{const v=arms.pixel(k,810); return [v[0]-z[j][0],v[1]-z[j][1]].map(x=>+x.toFixed(0)).join('/');}).join(' '));} return a; })()`,
        );
        console.log(`one shot, ${n}, each 1/60 s: rear front muzzle, px right/down\n` + r.map((x, i) => `${((i + 1) / 60).toFixed(3)} ${x}`).join('\n'));
      }
    } else if (q === 'flow') {
      for (const c of ['load', 'empty', 'draw', 'up', 'away', 'blow']) {
        const r = await p.evaluate(
          `(()=>{${calm} go(1); const T=arms.take, hands=${JSON.stringify(HANDS)}.map(n=>arms.rig.getObjectByName(n)), v=new THREE.Vector3(), at=()=>{arms.hang(true); const m=arms.pixel('muzzle',810), f=405/Math.tan(27.5*Math.PI/180); return [m[0],m[1],...hands.flatMap(h=>{v.setFromMatrixPosition(h.matrixWorld).applyMatrix4(arms.own); return [v.x/-v.z*f,v.y/v.z*f];})];}; arms.play('${c}',.1); let a=at(),n=0,still=0,worst=0,when=0,big=0; for(;n<400&&!T.over;n++){__step(1/60); const b=at(), d=Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),Math.hypot(b[2]-a[2],b[3]-a[3]),Math.hypot(b[4]-a[4],b[5]-a[5])); big=Math.max(big,Math.hypot(b[0]-a[0],b[1]-a[1])); still=d<0.5?still+1:0; if(still>worst){worst=still;when=T.t;} a=b;} return {seconds:+(n/60).toFixed(2), 'longest time gun and both hands stand, s':+(worst/60).toFixed(2), 'which ends at (recording)':+when.toFixed(2), 'largest step of the muzzle in one picture, px':+big.toFixed(0)}; })()`,
        );
        console.log(c, JSON.stringify(r));
      }
    } else if (q === 'flash') {
      for (const [n, on, f] of [
        ['flash_sights', true, 48],
        ['flash_hip', false, 60],
      ])
        await sheet(
          n,
          Array.from({ length: 9 }, (_, i) => [
            `shot ${Math.floor(i / 3) + 1}, picture ${(i % 3) + 1}`,
            (i ? '' : calm + `arms.wish.sights=${on}; go(1.5);`) + (i % 3 ? '__step(1/60)' : `${i ? 'for(let i=0;i<30;i++)__step(1/60);' : ''}__shoot(0)`),
            f,
          ]),
          3,
          640,
        );
    } else if (q.startsWith('one:')) {
      const [, n, code, fov] = q.split(':');
      await sheet(n, [[n, calm + decodeURIComponent(code), +(fov ?? 60)]], 1, 1440);
    }
  }
} finally {
  await b.close();
  await srv.close();
}
