"""Nine more guns for "Sangar": public/assets/guns/guns2.glb, made like guns.py out of downloaded models (docs/credits/sangar_guns2.json).
python guns2.py <folder with id/m.glb> <work folder> [part:<gun>,shape,low:<gun>,lows,pack,bake,paint,write,notes]   part:<gun> and low:<gun> can run side by side for all guns, shape and lows join them."""
import guns as g
from guns import *
g.NAME='guns2';g.fit=lambda A,G:fit(A,G,start=.60);BACK=np.diag([-1.,1,-1]);SHIFT=.15  # the long rifle: its rail is two short ones, all before it moves on
# file, how it lies, metres per unit, place of the right palm
SRC={'m4':('9bb8f18a',SIDE,.838/3.347,(-4.174,-.036,-4.172)),'m16':('9bb8f18a',SIDE,.838/3.347,(-4.174,-.036,-4.172)),'scar':('2de2a57a',SIDE,.27,None),'mp5':('dfed0a53',FWD,.50/4.469,(.0145,-.052,-.092)),
 'm249':('631d0a61',FWD,.95/2,(0,-.03,-.19)),'m24':('da99b3c4',SIDE,1.09/1.585,(7.4615,-5.613,-.205)),'m82':('ffed56f4',SIDE,1.45/3849.9,(0,-.093,-.222)),'pump':('eea11de7',BACK,1.02/9.743,(0,-.042,-.195)),'m1911':('80a0b8a6',BACK,1.,(0,.05,.150))}
A=None;LOWER=[('bolt','steel',{4:[24]}),('charge_handle','alloy',{4:[15]}),('trigger','steel',{4:[33]}),('mag','alloy',{0:A}),('-','',{1:A}),('body','polymer',{2:A,4:[25]}),('body','steel',{4:[27,26,2,33,23,41,38,39,40,42,43,44,45,36,37]})]
# part, what it is made of, objects of the model with their loose pieces (all without a list); the first rule that fits wins, the rest is body
RULES={'m4':[('-','',{3:A,4:[43,44]}),*LOWER],'m16':[('-','',{2:A,4:[21]}),*LOWER],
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
    if gun=='m24':  # its scope looked down a little
        c=np.array(palm)+[0,.0815,.15]
        for k in(19,20,21): o[k]['p']=turned(o[k]['p']-c,'x',-.0155)+c;o[k]['n']=turned(o[k]['n'],'x',-.0155)
    if gun=='mp5':
        for k in(7,8,9,14): o[k]['p']=o[k]['p']-[0,0,.13]  # stock drawn out
    if gun=='mp5':
        for k in(39,40): o[k]['p']=o[k]['p']-[0,.005,0]  # its rear sight stood higher than the front one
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
    if gun=='m249': c=np.array(palm);L=[(k,hole(m,c+(-.004,.1945,-.09),c+(.004,.21,-.05)) if k=='cover' else m) for k,m in L]  # a solid leaf in place of a rear sight
    L+=more(gun,o)
    if gun=='m1911': c=np.array(palm)+g.PIVOT[gun]['hammer'];L=[(k,{**m,'p':turned(m['p']-c,'x',.55)+c,'n':turned(m['n'],'x',.55)} if k=='hammer' else m) for k,m in L]  # it was cocked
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
        q,_,_=read(f'{RAW}/73e9323b/m.glb');q=q[3];p=q['p']@BACK.T*(.716/379.2)*.9;l=loose(dict(p=p,t=q['t']));X=p[q['t']];c=X.mean(1);k=X[l==11].reshape(-1,3);k=(k.min(0)+k.max(0))/2;n=unit(np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]));lens=np.isin(l,(7,11))&(abs(n[:,2])>.9)&(np.hypot(*(c-k)[:,:2].T)<.0098)
        m=keep({**q,'p':p},~np.isin(l,(8,12,13,14,15))&~lens);d=(m['p']-k)[:,:2];r=np.hypot(*d.T);h=(r<.0102)&(r>.004)&(m['p'][:,2]>k[2]-.008)&(m['p'][:,2]<k[2]+.066);m['p'][h,:2]+=(d*(.0102/np.maximum(r,1e-6)-1)[:,None])[h];to=np.array([-4.174,.0765-.0702+.004,-4.062-.0432]);m['p']=m['p']+to;m['n']=m['n']@BACK.T;m['src']=np.full(len(m['t']),MADE['alloy']);m['uv']=m['uv']%1.000001+[90,0];P,T=lathe([(.0098,-.0002),(.0098,.0575)],20,k+to);L+=[('body',m),('body',made(P,T[:,::-1],'rubber'))]
        x,y,z=-4.174,.111,-4.176;up=[box((x,.0955,z),(.013,.010,.005)),box((x-.0085,.0988,z),(.003,.020,.010)),box((x+.0085,.0988,z),(.003,.020,.010)),ring(.0021,.0062,-.0015,.0015,14,(x,y,z))];L.append(('body',made(*box((x,.087,z),(.024,.010,.016)),'alloy')));hinge=np.array([x,.0885,z]);L+=[('iron',made(turned(P-hinge,'x',math.pi/2)+hinge,T,'alloy')) for P,T in up]
    if gun in('m4','m16'): top=.111 if gun=='m4' else .1132;L.append(('body',made(*box((-4.174,(top+.106)/2,-4.172+(.381 if gun=='m4' else .531)),(.0017,top-.106,.0017)),'steel')))
    if gun=='m16':
        q,_,_=read(f'{RAW}/496afafd/m.glb');q=[*q];R=np.array([[-1.,0,0],[0,0,-1],[0,-1,0]]);s=1.006/12.147
        for k in(5,2):
            p=q[k]['p']@R.T*s;l=loose(dict(p=p,t=q[k]['t']));back=[i for i in range(l.max()+1) if p[q[k]['t'][l==i]].reshape(-1,3).max(0)[2]<-.15 and p[q[k]['t'][l==i]].reshape(-1,3).min(0)[2]<-.3]
            if back: m=keep(dict(p=p,n=p*0,uv=p[:,:2]*0,t=q[k]['t']),np.isin(l,back));L.append(('body',made(m['p']+STOCK,m['t'],'polymer' if k==5 else 'rubber',angle=40)))
    if gun=='scar':  # its window was only painted on
        a,b=port(o);x=o[50]['p'][:,0].mean();y=(a[1]+b[1])/2;P=np.array([(q,y_,z) for q in(x+.0002,x+.024) for y_ in(a[1]-.0015,b[1]) for z in(a[2],b[2])]);T=box((0,0,0),(1,1,1),True)[1];L+=[('body',made(P,T[np.isin(T,(0,1,2,3)).sum(1)<3],'dark')),('bolt',made(*lathe([(0,a[2]-.004),(.0098,a[2]-.004),(.0098,b[2]-.018),(.0075,b[2]-.018),(.0075,b[2]-.001),(0,b[2]-.001)],16,(x+.0125,y,0)),'steel'))]
    if gun=='mp5': L.append(('body',made(*box((.0145,.1351-.052,.2992-.092),(.002,.0102,.002)),'steel')))
    if gun=='m249': L+=[('body',made(*box((0,.1915-.03,.5475-.19),(.0018,.011,.0018)),'steel')),('+cover',made(*ring(.0028,.0060,-.002,.002,14,(0,.1983-.03,-.066-.19)),'steel')),('cover',made(*box((0,.1932-.03,-.0705-.19),(.0056,.003,.0255)),'steel'))]
    if gun=='m24': L.append(('bolt',made(*lathe([(0,-.135),(.0088,-.135),(.0088,-.018),(.0062,-.018),(0,-.018)],16,(7.4615,-5.584,0)),'steel')));L.append(('body',made(*lathe([(.0048,-.009),(.0048,0),(.0112,0)],14,(7.4612,-5.5907,.6075)),'steel')))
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
    G,palm=part(gun);g.TOP={gun:(palm+UP[gun][0],*UP[gun][1:])} if gun in UP else {};extras(gun,G,palm);names=[k for k in G if k[0]!='+']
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
# as in guns.py, but all from the palm
R556,R762,R9=(.0447,.0574,.0096,.0064),(.0512,.0711,.0119,.0078),(.0192,.0297,.0099,.009)
def onelow(gun):
    """the far mesh of one gun, in a folder of its own, so that all can be made side by side"""
    guns,S=pickle.load(open(WORK+'/shape.pkl','rb'));g.WORK=f'{WORK}/low_{gun}';os.makedirs(g.WORK,exist_ok=True);pickle.dump(({gun:guns[gun]},S),open(g.WORK+'/shape.pkl','wb'));g.lows()
def lows():
    guns,S=pickle.load(open(WORK+'/shape.pkl','rb'))
    for gun in SRC: k=gun+'_low';guns[k]=pickle.load(open(f'{WORK}/low_{gun}/shape.pkl','rb'))[0][k]
    pickle.dump((guns,S),open(WORK+'/shape.pkl','wb'))
g.WELL={'m4':(.0115,(.045,.0865,.153),(.079,.0865,.153)),'scar':(.0135,(.045,.094,.182),(.068,.094,.182))};g.WELL['m16']=g.WELL['m4'];
g.BORE={k:('body',[v]) for k,v in dict(m4=(0,.0924,.52,.0074,1),m16=(0,.0924,.67,.0074,1),scar=(0,.106,.703,.0058,1),mp5=(-.0001,.0902,.331,.0046,1),m249=(0,.139,.6652,.0052,1),m24=(-.0003,.0223,.8135,.005,1),m82=(0,.1016,1.121,.0052,1),pump=(0,.1061,.704,.0098,1),m1911=(0,.0648,.166,.0059,1)).items()}
UP={'m4':((0,.0705,.0945),0,*R556),'m16':((0,.0705,.0945),0,*R556),'scar':((0,.0565,.1025),0,*R762),'mp5':((0,.0775,.1035),.1,*R9),'m24':((0,-.001,.1225),0,.0475,.0640,.0112,.0074),'m82':((0,.067,.1135),0,.099,.138,.0204,.0130),'m1911':((0,.0590,.0115),.12,.0228,.032,.012,.0115)}
g.CLEAN={('9bb8f18a',12):[(160,915,240,990),(400,915,482,990),(855,0,885,285),(893,0,918,170),(930,268,952,320),(8,935,26,985),(55,908,72,945),(55,985,70,1003),(738,895,760,1020),(560,358,645,378)],('9bb8f18a',9):[(305,20,350,75),(305,150,350,200)],
 '2de2a57a':[(25,482,74,580),(48,320,72,360),(115,122,150,145),(172,120,246,145),(130,184,148,232),(983,634,1010,668),(166,812,184,940),(272,812,290,940)],'ffed56f4':[(646,40,666,120),(548,374,562,432),(34,548,48,600)],'eea11de7':[(564,352,584,442),(604,468,622,584),(136,526,156,676),(136,426,156,484),(920,480,950,570)],
 ('80a0b8a6',0):[(506,300,535,516),(506,570,535,698),(584,262,612,358),(850,705,900,752)],('80a0b8a6',3):[(328,296,380,392)]}
g.PLAIN,g.DENSE,g.WOOD['m1911']={'m4':[(0,.0924,.408,.543,.0088,6)],'m16':[(0,.0924,.558,.693,.0088,6)],'scar':[(0,.106,.45,.723,.0112,6)]},{'m1911':1.35,'m82':.85,'m249':.9,'shell12':.8},C(.31,.185,.125)
AR=dict(fore=(0,.066,.27),butt=(0,.046,-.292),eject=(-.013,.0935,.117),magwell=(0,.016,.122),charge=(.012,.114,-.016),sling_a=(0,.067,.376),sling_b=(0,-.024,-.25))
g.SPOTS={'m4':{**AR,'muzzle':(0,.0924,.543),'sight':(0,.1495,.079),'front':(0,.1495,.141)},'m16':{**AR,'muzzle':(0,.0924,.693),'fore':(0,.066,.33),'butt':(0,.044,-.286),'sight':(0,.1492,.016),'front':(0,.1492,.531),'sling_a':(0,.067,.526),'sling_b':(0,-.017,-.25)},
 'scar':dict(muzzle=(0,.106,.723),fore=(0,.075,.29),butt=(0,.037,-.308),eject=(-.018,.098,.135),sight=(0,.2027,-.04),front=(0,.202,.422),magwell=(0,.012,.138),charge=(.048,.137,.246),sling_a=(.03,.1,.395),sling_b=(0,.12,-.105)),
 'mp5':dict(muzzle=(0,.0902,.338),fore=(0,.052,.22),butt=(0,.066,-.292),eject=(-.016,.11,.101),sight=(0,.1408,-.004),front=(0,.1402,.2992),magwell=(0,.034,.13),charge=(.021,.123,.233),sling_a=(.028,.084,.3),sling_b=(0,.06,-.066)),
 'm249':dict(muzzle=(0,.139,.665),fore=(0,.066,.33),butt=(0,.085,-.285),eject=(-.022,.10,.09),sight=(0,.1983,-.066),front=(0,.197,.5475),magwell=(0,.09,.16),charge=(-.036,.126,.057),sling_a=(.016,.09,.42),sling_b=(0,.012,-.23)),
 'm24':dict(muzzle=(0,.0223,.818),fore=(0,-.012,.33),butt=(0,-.03,-.272),eject=(-.014,.04,.16),sight=(-.0006,.0816,-.005),front=(-.0006,.0816,.299),scope_eye=(-.0006,.0816,-.005),magwell=(0,.035,.155),charge=(-.033,-.008,.066),sling_a=(0,-.026,.40),sling_b=(0,-.08,-.17)),
 'm82':dict(muzzle=(0,.1016,1.1247),fore=(0,.076,.40),butt=(0,.06,-.325),eject=(-.03,.105,.24),sight=(0,.1835,-.011),front=(0,.1835,.3975),scope_eye=(0,.1835,-.011),magwell=(0,.0,.18),charge=(-.058,.112,.271),sling_a=(0,.04,.355),sling_b=(0,.0,-.25)),
 'pump':dict(muzzle=(0,.106,.714),fore=(0,.052,.42),butt=(0,-.005,-.306),eject=(-.017,.105,.19),sight=(0,.1225,.08),front=(0,.1248,.69),magwell=(0,.062,.175),charge=(-.013,.105,.16),sling_a=(0,.05,.63),sling_b=(0,-.058,-.25)),
 'm1911':dict(muzzle=(0,.0648,.1735),fore=(.018,-.008,.012),butt=(0,-.045,-.02),eject=(-.01,.072,.075),sight=(0,.0815,.003),front=(0,.0799,.163),magwell=(0,-.045,.008),charge=(-.012,.066,.005))}
g.PIVOT={'m4':dict(mag=(0,.0165,.122),bolt=(-.011,.0935,.117),charge_handle=(0,.114,-.016),trigger=(0,.062,.056),iron=(0,.1245,-.004)),'m16':dict(mag=(0,.0165,.122),bolt=(-.011,.0935,.117),charge_handle=(0,.114,-.016),trigger=(0,.062,.056)),
 'scar':dict(mag=(0,.02,.138),bolt=(0,.106,.16),trigger=(0,.053,.05)),'mp5':dict(mag=(0,.08,.118),bolt=(-.011,.11,.101),charge_handle=(.012,.123,.233),trigger=(0,.044,.048),safety=(0,.063,.03)),
 'm249':dict(mag=(0,.086,.16),belt=(.03,.11,.153),bolt=(-.036,.126,.027),trigger=(0,.06,.07),cover=(0,.150,.205),bipod=(0,.10,.499)),'m24':dict(mag=(0,.0056,.155),bolt=(0,.029,.10),trigger=(0,.0,.071),safety=(0,.03,.066),scope=(-.0006,.0816,.147),bipod=(0,-.044,.445)),
 'm82':dict(mag=(0,.0695,.182),bolt=(-.02,.108,.165),trigger=(0,.04,.072),scope=(0,.1835,.19),bipod=(0,.055,.524)),'pump':dict(fore_end=(0,.075,.42),bolt=(0,.105,.182),trigger=(0,.065,.06)),'m1911':dict(slide=(0,.0648,0),mag=(0,-.045,.008),hammer=(0,.0465,-.006),trigger=(0,.035,.05),safety=(.012,.045,.0))}
# how the parts move from where they rest: for the table in guns2.md
RANGE={'m4':dict(mag='down, 0.10',bolt='z -0.06',charge_handle='z -0.07',trigger='x 0.22 rad',iron='x -1.571 rad stands it up (now folded down before the red dot)'),'m16':dict(mag='down, 0.10',bolt='z -0.06',charge_handle='z -0.07',trigger='x 0.22 rad'),'scar':dict(mag='down, 0.10',bolt='z -0.08, handle and bolt together',trigger='x 0.22 rad'),
 'mp5':dict(mag='down, 0.10, x -0.12 rad on the way',bolt='z -0.05',charge_handle='z -0.07, only when pulled by hand',trigger='x 0.22 rad',safety='x 0 to 0.9 rad'),'m249':dict(mag='down, 0.14',belt='hide while loading',bolt='z -0.10, the handle; stays in front while firing',trigger='x 0.22 rad',cover='x 0 to 1.1 rad, open (its hinge is in front)',bipod='x 0 to -1.5 rad, folded forward'),
 'm24':dict(mag='down, 0.09 (the gun is loaded from above)',bolt='z turn 0 to -1.05 rad, then z -0.10',trigger='x 0.22 rad',safety='x 0 to 0.4 rad',scope='fixed; hide it when the eye is at it',bipod='x 0 to 1.571 rad, down (now folded forward)'),'m82':dict(mag='down, 0.12, x -0.1 rad on the way',bolt='z -0.12',trigger='x 0.22 rad',scope='fixed; hide it when the eye is at it',bipod='x 0 to -1.4 rad, folded forward (now down)'),
 'pump':dict(fore_end='z -0.09',bolt='z -0.08, with the fore end',trigger='x 0.22 rad'),'m1911':dict(slide='z -0.035',mag='down, 0.07',hammer='x 0 (down) to -0.55 rad (cocked)',trigger='z -0.003',safety='x 0 to 0.3 rad')}
def notes():
    guns,_=pickle.load(open(WORK+'/shape.pkl','rb'));at=lambda v:' '.join(f'{x:.4g}' for x in v);L=['# guns2.glb','','Nine guns and a shotgun shell (`shell12`), made by `tools/props/guns2.py`. Metres from the middle of the right palm: +z muzzle, +y up, +x left. Turns are in radians about the pivot of the part; a positive turn about x lowers the front end. `body` never moves. Each gun has a plain `<name>_low` for the distance. All share one material.','']
    for k in SRC:
        names,m=guns[k];L+=[f"## {k}",'',f"{len(m['t'])} triangles, far version {len(guns[k+'_low'][1]['t'])}.",'','| part | pivot | movement |','|---|---|---|',*[f"| {n} | {at(g.PIVOT[k][n])} | {RANGE[k][n]} |" for n in names if n!='body'],'','| place | x y z |','|---|---|',*[f'| {n} | {at(v)} |' for n,v in g.SPOTS[k].items()],'']
    open(HERE+'/guns2.md','w').write('\n'.join(L))
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for s in STEPS:
        if s.startswith('part:'): onegun(s[5:])
        elif s.startswith('low:'): onelow(s[4:])
        else: globals()[s]()
