"""Who is built from what. Colours are sRGB 0-255."""
M15, M10, M09, M05, B02, B04 = 'Male_Adult_15', 'Male_Adult_10', 'Male_Adult_09', 'Male_Adult_05', 'Business_Male_02', 'Business_Male_04'
W01, M07, D01, P01, C01 = 'Wood_Male_01', 'Male_Adult_07', 'Delivery_Male_01', 'Police_Male_01', 'Male_Child_01'
F06, F10, F03, SF2 = 'Female_Adult_06', 'Female_Adult_10', 'Female_Adult_03', 'Sports_Female_02'
CAST = {
    'hero': dict(body=M15, cloth=(150, 141, 120), shoes=M05, shoe_tint=(.62, .55, .50), head=M10, skin=(186, 138, 106), vest=(62, 54, 47), cowl='check', tex=2048),
    'elder_man': dict(body=M15, cloth=(196, 189, 174), head=M05, face=(M09, .75, 1.0), skin=(172, 124, 95), vest=(84, 80, 76), hat='turban', hat_col=(196, 190, 176), beard=True),
    'man_a': dict(body=M15, cloth=(158, 166, 172), shoes=B04, head=B02, skin=(184, 136, 104), hat='pakol', hat_col=(128, 100, 74), shawl='patu', shawl_col=(126, 100, 74)),
    'man_b': dict(body=M15, cloth=(121, 96, 74), head=M15, face=(M09, .60, .80), skin=(176, 128, 97), vest=(40, 41, 46), hat='cap'),
    'man_c': dict(body=M15, cloth=(186, 180, 166), shoes=B04, head=M15, face=(M09, .60, .80), skin=(178, 131, 100), vest=(38, 37, 40), hat='pakol', hat_col=(92, 90, 88), shawl='patu', shawl_col=(112, 104, 92), grey=.8, ring=True),      # Dalal, the broker
    'woman_a': dict(body=F06, cloth=(92, 106, 112), head=F06, face=(SF2, .75, 1.0), skin=(202, 156, 126), scarf=(205, 190, 160), trouser=(70, 66, 62)),
    'woman_b': dict(body=F06, cloth=(140, 38, 52), head=F06, face=(SF2, .62, .9), skin=(192, 144, 113), scarf=(46, 110, 84), pattern='embroidery', trouser=(226, 216, 198)),
    'woman_c': dict(body=F10, cloth=(62, 78, 122), head=F10, face=(SF2, .55, .9), skin=(188, 140, 108), pattern='floral'),
    'boy': dict(body=M15, cloth=(170, 178, 182), shoes=B04, head=C01, face=(M10, .35, .55), skin=(192, 144, 112), vest=(74, 58, 46), hat='cap', scale=.80, head_scale=1.14, hair_dark=True),
    'looter_a': dict(body=M15, cloth=(112, 98, 80), shoes=D01, head=M10, skin=(170, 122, 90), vest=(78, 64, 48), hat='woolcap', hat_col=(104, 78, 54), mask='browncheck'),
    'looter_b': dict(body=M07, cloth=None, shoes=D01, dark=.62, head=D01, face=(M09, .5, .8), skin=(176, 128, 96), mask='black', head_ref=(196, 140, 108)),
    'police': dict(body=P01, cloth=None, head=P01, face=(M09, .55, .8), skin=(180, 132, 100)),
}


# --- the three kinds of the Dark Army one tells apart as black shapes at 25 m: clothes in public/assets/characters/enemy/, made from clothes the game has.
#   cast.py <folder with take.mjs dumps of ENEMY's sources, near and _lod1> <out> [names]; needs NODE_LIBS and numpy, scipy, PIL. Then give.mjs <base>.glb <out>/<name>.json <name>.glb, and the same with _lod1.
ENEMY = {  # file: base whose bones and body it takes, triangles of the near body, and what is done to it
    'c_coat_guard': dict(base='c_coat', body=11000, tail=.80, band=True),  # short coat with the armband, two clear legs, no shirt tail
    'c_plain_run': dict(base='c_plain', body=9700, tail=.80, trunk=.86, arm=.70, leg=.84, scarf=1.17, end=(.34, .15)),  # a tight shirt to the hip, thin arms, a thick scarf with a loose end on the back
    'c_chapan_long': dict(base='c_chapan', body=8700, hem=.35, flare=1.16, shawl=.34),  # a coat to the calf, a heavy shawl on the left shoulder
}
SIMPLER = """import{createRequire}from'module';import fs from'fs';const{MeshoptSimplifier:M}=await import(createRequire(process.env.NODE_LIBS+'/x.js').resolve('meshoptimizer'));await M.ready;const[f,n]=process.argv.slice(1),p=JSON.parse(fs.readFileSync(f)),c=p.pos.length/3,A=new Float32Array(c*5);for(let i=0;i<c;i++){for(let k=0;k<3;k++)A[i*5+k]=p.nor[i*3+k];A[i*5+3]=p.uv[i*2];A[i*5+4]=p.uv[i*2+1]}const[x]=M.simplifyWithAttributes(Uint32Array.from(p.ix),Float32Array.from(p.pos),3,A,5,[.3,.3,.3,1,1],null,n*3,.05);fs.writeFileSync(f,JSON.stringify([...x]))"""


def enemy(src, out, names=()):
    import os, subprocess, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'friends'))
    from mesh import Body, Part, join, np, sm, unit, write
    os.makedirs(out, exist_ok=True)

    def turned(p, was):  # the bend of the new shape on top of the old normals
        a = p.copy().smooth().nor
        p.nor = unit(p.nor + a - was)
        return p

    def even(p, times):
        """small folds were stretched into teeth: each point goes to the middle of its neighbours"""
        w = p.weld()
        f = w[p.ix]
        a, b = np.r_[f[:, 0], f[:, 1], f[:, 2]], np.r_[f[:, 1], f[:, 2], f[:, 0]]
        q = np.zeros((w.max() + 1, 3))
        q[w] = p.pos
        for _ in range(times):
            s, c = np.zeros_like(q), np.zeros(len(q))
            for i, j in ((a, b), (b, a)):
                np.add.at(s, i, q[j])
                np.add.at(c, i, 1)
            q += .5 * (s / np.maximum(1, c)[:, None] - q) * (c > 0)[:, None]
        p.pos = q[w]

    def simpler(p, n):
        f = f'{out}/tmp_{os.getpid()}.json'
        import json
        json.dump(p.out(), open(f, 'w'))
        subprocess.run(['node', '--input-type=module', '-e', SIMPLER, f, str(n)], check=True)
        p.ix = np.array(json.load(open(f))).reshape(-1, 3)
        os.remove(f)
        return p.keep(np.ones(len(p.ix), bool))

    def weights(p, J, rule):
        """bones of new cloth: rule gives {bone: weight per point}"""
        names, w = zip(*rule.items())
        w = np.stack([np.broadcast_to(x, len(p.pos)) for x in w], 1)
        k = np.argsort(-w, 1)[:, :4]
        p.si = np.array([J.index('Bip01_' + n) for n in names])[k]
        p.sw = np.take_along_axis(w, k, 1)
        p.sw = p.sw / p.sw.sum(1, keepdims=True)
        if p.si.shape[1] < 4:
            z = np.zeros((len(p.pos), 4 - p.si.shape[1]), int)
            p.si, p.sw = np.hstack([p.si, z]), np.hstack([p.sw, z])
        return p

    def slab(path, across, wide, thick, uv, cells=(10, 4)):
        """a strip of cloth with two sides along `path`"""
        n, m = cells
        t, s = np.linspace(0, 1, n + 1), np.linspace(-1, 1, m + 1)
        mid = np.stack([np.interp(t, np.linspace(0, 1, len(path)), np.array(path)[:, k]) for k in range(3)], 1)
        go = unit(np.gradient(mid, axis=0))
        side = unit(np.array(across, float))
        up = unit(np.cross(go, side))
        w = np.interp(t, np.linspace(0, 1, len(wide)), wide)
        pos, tex = [], []
        for f in (1, -1):
            fold = .012 * np.sin(s * 5 + t[:, None] * 3) * t[:, None]
            pos.append(mid[:, None] + side * (s * w[:, None] / 2)[..., None] + up[:, None] * (f * thick * (1 - .8 * abs(s)) / 2 + fold)[..., None])
            tex.append(np.stack(np.broadcast_arrays(uv[0] + (uv[2] - uv[0]) * (s + 1) / 2, (uv[1] + (uv[3] - uv[1]) * t)[:, None]), -1))
        q = np.arange((n + 1) * (m + 1)).reshape(n + 1, m + 1)
        a, b, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel()
        top = np.r_[np.c_[a, c, b], np.c_[b, c, d]]
        v = np.concatenate(pos).reshape(-1, 3)
        N = len(v)
        p = Part('x', v, v, np.concatenate(tex).reshape(-1, 2), np.zeros((N, 4)), np.zeros((N, 4)), np.r_[top, top[:, ::-1] + N // 2])
        n1 = np.cross(p.pos[p.ix[0, 1]] - p.pos[p.ix[0, 0]], p.pos[p.ix[0, 2]] - p.pos[p.ix[0, 0]])
        if n1 @ up[0] < 0:
            p.ix = p.ix[:, ::-1]
        p.nor = np.zeros_like(p.pos)
        f = np.cross(p.pos[p.ix[:, 1]] - p.pos[p.ix[:, 0]], p.pos[p.ix[:, 2]] - p.pos[p.ix[:, 0]])
        for k in range(3):
            np.add.at(p.nor, p.ix[:, k], f)
        p.nor = unit(p.nor)
        return p

    def limb(p, at, a, b, k, part):
        """points of `part` nearer to the line between two joints"""
        a, b = at['Bip01_' + a], at['Bip01_' + b]
        t = np.clip(((p.pos - a) @ (b - a)) / ((b - a) @ (b - a)), -.2, 1.2)[:, None]
        mid = a + (b - a) * t
        p.pos = p.pos + (mid - p.pos) * ((1 - k) * part)[:, None]

    for name in names or ENEMY:
        R = ENEMY[name]
        for far in ('', '_lod1'):
            pic = lambda f, k: f'{src}/{f}{far}_{k}_{"cl" if far else "c"}.webp'
            B = Body(f'{src}/{R["base"]}{far}.json')
            J, body = B.joints, B.parts['body']
            lab = body.charts()
            hand, leg = B.share(body, ['Hand', 'Finger']), B.share(body, ['Thigh', 'Calf', 'Foot', 'Toe'])
            chart = lambda v: (np.bincount(lab, v, len(lab)) / np.maximum(1, np.bincount(lab, minlength=len(lab))))[lab]
            shirt = (chart(hand) <= .55) & (chart(leg) <= .75)
            legs = (chart(leg) > .75) & (chart(B.share(body, ['Foot', 'Toe'])) <= .45)
            if far and legs.sum() < 9:
                legs = (leg > .5) & (body.pos[:, 1] < .80) & (body.pos[:, 1] > .12)
            was = body.copy().smooth().nor
            if 'trunk' in R:
                y = body.pos[:, 1]
                k = 1 - (1 - R['trunk']) * sm(.70, .90, y) * (1 - sm(1.36, 1.44, y)) * (1 - np.clip(B.share(body, ['UpperArm', 'Forearm', 'Hand', 'Finger']) * 2, 0, 1))
                body.pos[:, 0] *= k
                body.pos[:, 2] *= k
                for s in 'LR':
                    on = np.sign(body.pos[:, 0]) == (1 if s == 'L' else -1)
                    up, fore = B.share(body, [s + '_UpperArm']), B.share(body, [s + '_Forearm'])
                    limb(body, B.at, s + '_UpperArm', s + '_Forearm', R['arm'], on * np.clip(up, 0, 1) * (hand < .3))
                    limb(body, B.at, s + '_Forearm', s + '_Hand', R['arm'], on * np.clip(fore, 0, 1) * (1 - sm(.0, .4, hand)))
                    limb(body, B.at, s + '_Thigh', s + '_Calf', R['leg'], on * legs * B.share(body, [s + '_Thigh']) * (1 - sm(.62, .80, y)))
                    limb(body, B.at, s + '_Calf', s + '_Foot', R['leg'] - .14, on * legs * B.share(body, [s + '_Calf']) * sm(.10, .2, y))
                turned(body, was)
            if 'tail' in R:  # what `~` hides is not there at all
                body = body.keep(~(shirt[body.ix].all(1) & (body.pos[body.ix][..., 1].max(1) < R['tail'])))
            if not far:
                body = simpler(body, R['body'])
            body.more = dict(like=body.name)
            body.name = name + '_body'
            parts = [body]
            if 'coat' in B.parts:
                coat = B.parts['coat']
                if 'hem' in R:
                    y, was, w0 = coat.pos[:, 1].copy(), coat.copy().smooth().nor, coat.pos[:, 1].min()
                    top = w0 + .25
                    low = sm(top, w0, y)
                    trunk = B.share(coat, ['Forearm', 'Hand', 'UpperArm']) < .3
                    coat.pos[:, 1] = np.where((y < top) & trunk, top - (top - y) * (top - R['hem']) / (top - w0), y)
                    k = 1 + (R['flare'] - 1) * sm(1.0, R['hem'], coat.pos[:, 1]) * trunk
                    coat.pos[:, 0] *= k
                    coat.pos[:, 2] *= k
                    turned(coat, was)
                    for s in 'LR':  # below the knee the back goes a little with the calf
                        t, c = J.index(f'Bip01_{s}_Thigh'), J.index(f'Bip01_{s}_Calf')
                        k = .35 * sm(.55, .38, coat.pos[:, 1]) * sm(.0, -.08, coat.pos[:, 2])
                        for i in np.where(k > .01)[0]:
                            a, free = np.where(coat.si[i] == t)[0], np.where((coat.sw[i] < .01) | (coat.si[i] == c))[0]
                            if len(a) and len(free):
                                q = coat.sw[i, a[0]] * k[i]
                                coat.sw[i, a[0]] -= q
                                coat.si[i, free[0]], coat.sw[i, free[0]] = c, q
                coat.more = dict(like=coat.name)
                coat.name = name + '_coat'
                parts.append(coat)
                if R.get('band'):  # a ring takes the colour of the scarf, a hat of a clothes file would be left out
                    band = Body(f'{src}/b_coat.json').parts['hat']
                    band.more = dict(like=coat.more['like'], plain=True, c=pic(R['base'], 'coat'))
                    band.uv = band.uv * .02 + .5
                    band.name = name + '_ring'
                    parts.append(band)
            if 'scarf' in R:
                p = Body(f'{src}/looter_a{far}.json').parts['mask']
                y, was = p.pos[:, 1], p.copy().smooth().nor
                low, mid = sm(1.55, 1.47, y), np.array([0, 0, -.005])
                k = 1 + (R['scarf'] - 1) * low
                p.pos[:, [0, 2]] = mid[[0, 2]] + (p.pos[:, [0, 2]] - mid[[0, 2]]) * k[:, None]
                p.pos[:, 1] += (.012 + .45 * (y - 1.46)) * low  # thicker, not only wider
                p.pos += p.nor * (.004 + .010 * (1 - low) * sm(1.63, 1.58, y))[:, None]
                turned(p, was)
                long, wide = R['end']
                a = np.array([.045, 1.47, -.165])
                end = slab([a + [0, .03, .03], a + [0, 0, -.03], a + [.012, -long * .5, -.035], a + [.03, -long, -.06]], (1, 0, .1), [wide * .7, wide * .85, wide, wide * 1.05], .03, (.1, .1, .45, .8), (4, 2) if far else (10, 4))
                h = sm(1.47, 1.2, end.pos[:, 1])
                weights(end, J, {'Spine2': 1 - .35 * h, 'Spine1': .35 * h})
                q = join(name + '_mask', [p, end])
                q.more = dict(like=body.more['like'], c=pic('looter_a', 'mask'), **(dict(plain=True) if far else dict(n=f'{src}/looter_a_mask_n.webp')))
                parts.append(q)
            if 'shawl' in R:
                p = Body(f'{src}/man_a{far}.json').parts['shawl']
                x, was = p.pos[:, 0].copy(), p.copy().smooth().nor
                t = np.clip((x - .03) / .18, 0, 1)
                out_x = .03 + t * (R['shawl'] - .03)
                fall = .115 * t ** 2.2 * sm(1.25, 1.45, p.pos[:, 1])
                p.pos = np.c_[out_x, p.pos[:, 1] + .025 + .04 * (1 - t) * sm(1.3, 1.5, p.pos[:, 1]) - fall, p.pos[:, 2] * (1.36 + .10 * t) - .012]
                even(p, 1 if far else 6)
                turned(p, was)
                arm = .40 * sm(.45, 1.0, t) * sm(1.0, 1.3, p.pos[:, 1])
                h = sm(1.42, 1.0, p.pos[:, 1])
                weights(p, J, {'Spine2': (1 - h) * (1 - arm), 'Spine1': h * (1 - arm), 'L_UpperArm': arm})
                p.more = dict(like=B.parts['coat'].more['like'], c=pic('man_a', 'shawl'), plain=True)
                p.name = name + '_shawl'
                parts.append(p)
            if far:
                for p in parts:
                    p.name += '.001'
            write(f'{out}/{name}{far}.json', parts)
            print(name + far, [(p.name, len(p.ix)) for p in parts])


if __name__ == '__main__':
    import sys
    enemy(sys.argv[1], sys.argv[2], sys.argv[3:])
