import os; WORK=os.environ['WORK']
import json, numpy as np
def load(f):
    o={}; D=json.load(open(f)); mp=np.array(D['mp']).reshape(-1,3); o['J']={n:mp[i] for i,n in enumerate(D['names'])}; o['names']=D['names']
    for m in D['out']:
        pos=np.array(m['pos']).reshape(-1,3); bm=np.array(m['bm']).reshape(-1,4,4).transpose(0,2,1); si=np.array(m['si']).astype(int).reshape(-1,4); sw=np.array(m['sw']).reshape(-1,4); sw=sw/np.maximum(1e-9,sw.sum(1,keepdims=True)); bind=np.array(m['bind']).reshape(4,4).T; inv=np.array(m['inv']).reshape(4,4).T; W=np.array(m['world']).reshape(4,4).T
        S=np.einsum('ij,vjk,kl->vil',W@inv,(bm[si]*sw[...,None,None]).sum(1),bind); p=np.einsum('vij,vj->vi',S[:,:3,:3],pos)+S[:,:3,3]; o[m['n']]=dict(pos=pos,S=S,p=p,uv=np.array(m['uv']).reshape(-1,2),bd=np.array(m['bd']).reshape(-1,4),ix=np.array(m['ix']).reshape(-1,3),si=si,sw=sw)
    return o
