"""Nine more guns for "Sangar": public/assets/guns/guns2.glb, made like guns.py out of downloaded models (docs/credits/sangar_guns2.json).
python guns2.py <folder with id/m.glb> <work folder> [part:<gun>,shape,lows,pack,bake,paint,write,notes]   part:<gun> can run side by side for all guns, shape joins them."""
import guns as g
from guns import *
g.NAME='guns2';BACK=np.diag([-1.,1,-1]);SHIFT=.15  # the long rifle: its rail is two short ones, all before it moves on
# file, how it lies, metres per unit, place of the right palm
SRC={'m4':('9bb8f18a',SIDE,.838/3.347,(-4.174,-.036,-4.172)),'m16':('9bb8f18a',SIDE,.838/3.347,(-4.174,-.036,-4.172)),'scar':('2de2a57a',SIDE,.27,None),'mp5':('dfed0a53',FWD,.50/4.469,(.0145,-.052,-.092)),
 'm249':('631d0a61',FWD,.95/2,(0,-.03,-.19)),'m24':('da99b3c4',SIDE,1.09/1.585,(7.4615,-5.613,-.205)),'m82':('ffed56f4',SIDE,1.45/3849.9,(0,-.093,-.222)),'pump':('eea11de7',BACK,1.02/9.743,(0,-.042,-.195)),'m1911':('80a0b8a6',BACK,1.,(0,.05,.150))}
A=None;AR=[('bolt','steel',{4:[24]}),('charge_handle','alloy',{4:[15]}),('trigger','steel',{4:[33]}),('mag','alloy',{0:A}),('-','',{1:A}),('body','polymer',{2:A,4:[25]}),('body','steel',{4:[27,26,2,33,23,41,38,39,40,42,43,44,45,36,37]})]
# part, what it is made of, objects of the model with their loose pieces (all without a list); the first rule that fits wins, the rest is body
RULES={'m4':[('-','',{3:A}),*AR],'m16':[('-','',{2:A,4:[21]}),*AR],
 'scar':[('-','',{37:A,38:A,51:A,52:A,50:A}),('mag','tan',{1:A,46:A}),('trigger','steel',{2:A}),('bolt','alloy',{11:A}),('body','dark',{49:A}),('body','rubber',{6:A}),('body','tan',{0:A,7:A,9:A,16:A,29:A,39:A}),('body','steel',{4:A,14:A,15:A,19:A})],
 'mp5':[('mag','steel',{3:A}),('trigger','steel',{0:A}),('safety','steel',{1:A}),('bolt','steel',{22:A}),('charge_handle','steel',{18:A}),('body','polymer',{4:A,42:A,8:A}),('body','rubber',{9:A}),('body','steel',{7:A,14:A,24:A,27:A})],
 'm249':[('-','',{0:[30,31,34,101,36,43,109,111,73,102]}),('mag','cloth',{0:[2]}),('mag','polymer',{0:[4]}),('trigger','steel',{0:[97]}),('bolt','steel',{0:[3]}),('bipod','steel',{0:[0,99]}),('cover','alloy',{0:[1,21,22,28,41,42,45,47,*range(51,71),77,112]}),('body','polymer',{0:[25,39,23,*range(5,20),*range(84,94),*range(116,131),110]}),('body','steel',{0:[81,82,71,75,78,95,29,74]})],
 'm24':[('-','',{14:A,23:A}),('mag','alloy',{8:A}),('trigger','steel',{13:A}),('bolt','steel',{15:A,16:A,17:A}),('scope','glass',{21:A}),('scope','alloy',{19:A,20:A}),('bipod','alloy',{18:A}),('safety','steel',{9:A}),('body','polymer',{1:A,0:A}),('body','rubber',{5:A}),('body','steel',{A:A})],
 'm82':[('mag','alloy',{0:[30]}),('trigger','steel',{0:[47]}),('bolt','steel',{0:[4]}),('scope','alloy',{0:[8,9,17,18,20,21,22,23,25,26,50,52,53,54,55]}),('bipod','alloy',{0:[0,1,2,3,5,7,51,56,58,59,60,61]}),('body','polymer',{0:[36]}),('body','rubber',{0:[16,12]}),('body','steel',{0:[24,27,28,33,34,45,57]})],
 'pump':[('-','',{0:A,1:A}),('fore_end','polymer',{2:[2]}),('fore_end','steel',{2:[3,9]}),('bolt','steel',{2:[8]}),('trigger','steel',{2:[26]}),('body','polymer',{2:[1,16]}),('body','rubber',{2:[0]}),('body','steel',{A:A})],
 'm1911':[('-','',{k:A for k in range(24,49)}),('slide','steel',{k:A for k in(0,3,4,7,8,9,10,13)}),('hammer','steel',{12:A}),('trigger','steel',{6:A}),('safety','steel',{14:A}),('mag','steel',{18:A,23:A}),('body','wood',{16:A}),('body','steel',{A:A})]}
PLAINSRC={'mp5','m24'}  # their pictures hold nothing: colours are made here
WANT.clear();WANT.update(m4=13200,m16=13600,scar=13400,mp5=11500,m249=12600,m24=13000,m82=13200,pump=11000,m1911=8200)
LOW.clear();LOW.update(m4=1500,m16=1550,scar=1550,mp5=1300,m249=1700,m24=1450,m82=1600,pump=1250,m1911=800)
def objects(gun):
    f,M,s,palm=SRC[gun];o,j,_=read(f'{RAW}/{f}/m.glb')
    for q in o: q['p']=q['p']@M.T*s;q['n']=q['n']@M.T
    if gun=='scar':  # it was laid out aslant with its stock half folded
        P=o[4]['p']-o[4]['p'].mean(0);z=np.linalg.svd(P,full_matrices=False)[2][0];z=z*np.sign(z[2]);X=o[0]['p'][o[0]['t']];n=np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]);n=n-(n@z)[:,None]*z;n=n[np.linalg.norm(n,axis=1)>1e-12];w=np.linalg.norm(n,axis=1);x=np.linalg.eigh((n/w[:,None]).T@n)[1][:,2];x=unit(x*np.sign(x[0]));R=np.array([x,np.cross(z,x),z]);c=o[4]['p'].mean(0)
        for q in o: q['p']=(q['p']-c)@R.T;q['n']=q['n']@R.T
        S=[o[k] for k in(6,7,9,29,44)];ends=lambda k,i:(o[k]['p'][:,i].min(),o[k]['p'][:,i].max())
        for q in S: q['p']=turned(q['p'],'y',-math.pi/2);q['n']=turned(q['n'],'y',-math.pi/2)
        d=np.array([sum(ends(0,0))/2-sum(ends(29,0))/2,0,ends(16,2)[0]+FOLD-ends(9,2)[1]])
        for q in S: q['p']=q['p']+d
        t=o[39]['p'];a,b=o[2]['p'].min(0),o[2]['p'].max(0);SRC['scar']=(f,M,s,((a[0]+b[0])/2,b[1]-.053,(a[2]+b[2])/2-.05))
    if gun=='mp5':
        for k in(7,8,9,14): o[k]['p']=o[k]['p']-[0,0,.13]  # stock drawn out
    if gun=='m16':
        q=o[4];l=loose(q);far=lambda k:np.unique(q['t'][np.isin(l,k)]);v=far([27]);q['p']=q['p'].copy();more=keep(q,l==4);v=np.r_[v[q['p'][v,2]>-3.9],far([26,2,9,12])];q['p'][v]+=[0,0,SHIFT];more['p']=more['p']+[0,0,SHIFT];o[4]={**q,**join([q,more]),'l':np.r_[l,np.full(len(more['t']),4)]}
    return o,j
FOLD=.016
def part(gun):
    o,j=objects(gun);f,_,_,palm=SRC[gun];L=[];tex=lambda d:None if not d else j['textures'][d['index']].get('source',j['textures'][d['index']].get('extensions',{}).get('EXT_texture_webp',{}).get('source'))
    for i,q in enumerate(o):
        l=q['l'] if 'l' in q else loose(q);done=np.zeros(len(q['t']),bool);M=j['materials'][q['mat']];b=M.get('pbrMetallicRoughness',{});sg=M.get('extensions',{}).get('KHR_materials_pbrSpecularGlossiness',{})
        for k,what,where in [*RULES[gun],('body','alloy',{A:A})]:
            which=where.get(i,where.get(A,0) if A in where else 0)
            if which==0: continue
            h=~done if which is None else ~done&np.isin(l,which);done|=h
            if k=='-' or not h.any(): continue
            m=keep(q,h)
            if gun in PLAINSRC or what in('dark','glass'):
                if gun=='mp5': m=dress(m['p'],m['t'],angle=38)
                m['uv']=m['uv']%1.000001+[3*i,3*len(L)];m['src']=np.full(len(m['t']),MADE[what])
            else:
                key=(f,tex(b.get('baseColorTexture') or sg.get('diffuseTexture')),tex(b.get('metallicRoughnessTexture')),tex(M.get('normalTexture')),'all '+what)
                if key not in SETS: SETS.append(key)
                m['src']=np.full(len(m['t']),SETS.index(key))
            L.append((k,m))
    L+=more(gun,o)
    if gun in PORT: lo,hi=port(o);L=[(k,hole(m,lo,hi) if k=='body' else m) for k,m in L]
    return {k:join([m for q,m in L if q==k]) for k in dict.fromkeys(q for q,_ in L)},np.array(palm,float)
def dome(m,what='steel',n=8):
    """a round head on the side of a gun in place of one of thousands of triangles"""
    p=m['p'];a,b=p.min(0),p.max(0);c=(a+b)/2;r=max(b[1]-a[1],b[2]-a[2])/2;h=b[0]-a[0];s=1 if c[0]>0 else -1;P,T=lathe([(0,0),(r,0),(r*.92,h*.55),(r*.55,h*.9),(0,h)],n);P=np.c_[P[:,2]*s,P[:,1],P[:,0]*(-s)];return made(P+[a[0] if s>0 else b[0],c[1],c[2]],T,what)
def ring(r0,r1,z0,z1,n,at): return lathe([(r0,z0),(r1,z0),(r1,z1),(r0,z1),(r0,z0)],n,at)
def more(gun,o):
    """what the models lack"""
    L=[]
    if gun=='m4':  # a small sight with a red dot from another model, and a rear sight that stands up behind it
        q,_,_=read(f'{RAW}/73e9323b/m.glb');q=q[3];p=q['p']@BACK.T*(.716/379.2)*.9;l=loose(dict(p=p,t=q['t']));m=keep({**q,'p':p},~np.isin(l,(8,12,13,14,15)));m['p']=m['p']+[-4.174,.0765-.0702,-4.062-.0432];m['n']=m['n']@BACK.T;key=('73e9323b','dot');m['src']=np.full(len(m['t']),MADE['alloy']);m['uv']=m['uv']%1.000001+[90,0];L.append(('body',m))
        x,y,z=-4.174,.1122,-4.176;L+=[('body',made(*q,'alloy')) for q in(box((x,.087,z),(.024,.010,.016)),box((x,.0965,z),(.013,.010,.005)),box((x-.0085,.100,z),(.003,.020,.010)),box((x+.0085,.100,z),(.003,.020,.010)),ring(.0021,.0062,-.0015,.0015,14,(x,y,z)))]
    if gun=='m16':
        q,_,_=read(f'{RAW}/496afafd/m.glb');q=[*q];R=np.array([[-1.,0,0],[0,0,-1],[0,-1,0]]);s=1.006/12.147
        for k in(5,2):
            p=q[k]['p']@R.T*s;l=loose(dict(p=p,t=q[k]['t']));back=[i for i in range(l.max()+1) if p[q[k]['t'][l==i]].reshape(-1,3).max(0)[2]<-.15 and p[q[k]['t'][l==i]].reshape(-1,3).min(0)[2]<-.3]
            if back: m=keep(dict(p=p,n=p*0,uv=p[:,:2]*0,t=q[k]['t']),np.isin(l,back));L.append(('body',made(m['p']+STOCK,m['t'],'polymer' if k==5 else 'rubber',angle=40)))
    if gun=='scar':  # its window was only painted on
        a,b=port(o);x=o[50]['p'][:,0].mean();y=(a[1]+b[1])/2;P=np.array([(q,y_,z) for q in(x+.003,x+.024) for y_ in(a[1],b[1]) for z in(a[2],b[2])]);T=box((0,0,0),(1,1,1),True)[1];L+=[('body',made(P,T[np.isin(T,(0,1,2,3)).sum(1)<3],'dark')),('bolt',made(*lathe([(0,a[2]-.004),(.0098,a[2]-.004),(.0098,b[2]-.018),(.0075,b[2]-.018),(.0075,b[2]-.001),(0,b[2]-.001)],16,(x+.0125,y,0)),'steel'))]
    if gun=='m24': L.append(('bolt',made(*lathe([(0,-.135),(.0088,-.135),(.0088,-.018),(.0062,-.018),(0,-.018)],16,(7.4615,-5.584,0)),'steel')))
    if gun=='m249':
        q=o[0];l=loose(q);L+=[('cover' if k==111 else 'body',dome(keep(q,l==k))) for k in(109,111,73,102)]+[('cover' if k==36 else 'body',dome(keep(q,l==k))) for k in(36,43)]
        w=[(.012,.060),(.030,.062),(.0455,.0705),(.0505,.0835),(.0480,.0965),(.0385,.1055),(.0260,.1085),(.0132,.1090)];R=[]
        for i,(x,y) in enumerate(w):
            c=cartridge(.0447,.0574,.0096,.0064,8);b=w[min(i+1,7)];a=w[max(i-1,0)];t=math.atan2(b[1]-a[1],b[0]-a[0]);R.append({**c,'p':c['p']+[x,y,-.066]});P,T=box((0,0,0),(.0128,.0102,.012));R.append(made(turned(P,'z',t)+[x,y,-.040],T,'steel'))
        L.append(('belt',join(R)))
    return L
def port(o): q=o[50]['p'];return q.min(0)+[-.004,.0012,.001],q.max(0)+[.0015,-.0012,-.001]
PORT={'scar'}
def hole(m,lo,hi):
    """cuts a window with straight edges: triangles that cross its rim are divided first"""
    m={k:v for k,v in m.items()}
    for ax in(1,2):
        for v in(lo[ax],hi[ax]):
            X=m['p'][m['t']];near=((X.max(1)>lo)&(X.min(1)<hi)).all(1);d=X[...,ax]-v;f=near&(d.min(1)<-1e-6)&(d.max(1)>1e-6)
            if not f.any(): continue
            P=[];T=[];S=[];n=len(m['p'])
            for t,e,s in zip(m['t'][f],d[f],m['src'][f]):
                k=int(np.argmax(np.sign(e)*-np.sign(e.sum() if (np.sign(e)==0).any() else np.sign(e).sum())));a,b,c=t[k],t[(k+1)%3],t[(k+2)%3];ea,eb,ec=e[k],e[(k+1)%3],e[(k+2)%3];w1=ea/(ea-eb);w2=ea/(ea-ec);i=n+len(P)
                P+=[(a,b,w1),(a,c,w2)];T+=[(a,i,i+1),(i,b,c),(i,c,i+1)];S+=[s]*3
            new={q:np.array([m[q][a]*(1-w)+m[q][b]*w for a,b,w in P]) for q in('p','n','uv')};m={**{q:np.r_[m[q],new[q]] for q in new},'t':np.r_[m['t'][~f],np.array(T)],'src':np.r_[m['src'][~f],np.array(S)]}
    c=m['p'][m['t']].mean(1);return keep(m,~((c>lo)&(c<hi)).all(1))
STOCK=np.array([-4.174+.0225,-.0025,-4.018])
def cut_shell():
    """shotgun shell, 70 mm, its base at the back: brass foot and red hull with a folded end"""
    r=.0101;P=join([made(*lathe([(0,0),(.0032,0),(.0032,-.0002),(.0111,0),(.0111,.0018),(r+.0002,.0022),(r+.0002,.0165),(r-.0002,.0167)],14),'brass'),made(*lathe([(r-.0002,.016),(r-.0002,.064),(r-.0012,.0655),(.0062,.0655),(.0045,.0632),(0,.0632)],14),'red')]);P['p']=P['p']-[0,0,.0327];return P
def onegun(gun):
    g.SETS.clear();LATE={}
    if gun=='shell12': m=cut_shell();m['own']=np.zeros(len(m['t']),int);pickle.dump((['body'],m,[]),open(f'{WORK}/part_{gun}.pkl','wb'));return
    G,palm=part(gun);extras(gun,G,palm);names=[k for k in G if k[0]!='+']
    for k in G: G[k]={**G[k],'p':G[k]['p']-palm,'own':np.full(len(G[k]['t']),names.index(k.strip('+')))}
    M=join([G[k] for k in names]);late=[G[k] for k in G if k[0]=='+'];n=len(M['t']);os.makedirs(f'{WORK}/{gun}',exist_ok=True);M=eyes(M,1);e=len(M['t']);room=WANT[gun]-sum(len(q['t']) for q in late)
    if e>room: M=slim([(gun,M,room,.12,.25,['Regularize'])],f'{WORK}/{gun}')[0]
    m=join([eyes(M,-1),*late]);print(gun,n,'seen',e,'now',len(m['t']))
    for i,k in enumerate(names): p=m['p'][m['t'][m['own']==i]].reshape(-1,3);print('  ',k,len(p)//3,p.min(0).round(4),p.max(0).round(4))
    pickle.dump((names,m,list(g.SETS)),open(f'{WORK}/part_{gun}.pkl','wb'))
def shape():
    guns={};S=[]
    for gun in [*SRC,'shell12']:
        names,m,sets=pickle.load(open(f'{WORK}/part_{gun}.pkl','rb'));to=[]
        for k in sets:
            if k not in S: S.append(k)
            to.append(S.index(k))
        if to: m['src']=np.where(m['src']>=0,np.array(to)[np.maximum(m['src'],0)],m['src'])
        guns[gun]=(names,m)
    pickle.dump((guns,S),open(WORK+'/shape.pkl','wb'))
g.WELL,g.BORE,g.TOP={},{},{}
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for s in STEPS:
        if s.startswith('part:'): onegun(s[5:])
        else: globals()[s]()
