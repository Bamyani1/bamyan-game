"""red channel of the gloss picture: how much sky a spot of the face sees: gloss.py <name> <size>"""
import os; WORK=os.environ['WORK']
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from cav import *
name,size=sys.argv[1],int(sys.argv[2]); W=WORK+'/ao/'; nm=Image.open(W+f'{name}_head_n.webp'); N=nm.size[0]; k=N/2048; g=size/1024; S=lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((size,size),Image.BOX))
h=height(nm); fine,deep=S(cavity(h,[(3*k,1),(8*k,.8)])),S(cavity(h,[(20*k,1)])); raw=np.load(W+f'{name}_head.npy'); hair=S(G((raw<.25).astype(np.float32),4*raw.shape[0]/1024)); a=S(G(raw,7*raw.shape[0]/1024)*.75+raw*.25)
occ=np.clip(a,0,1)**.8*np.clip(1-np.maximum(fine,0)*1.3,.5,1)*np.clip(1-np.maximum(G(deep,3*g),0)*.8,.7,1)  # broad folds of the cheeks and the jaw only hinted at, or the face looks painted
o=np.asarray(Image.open(W+f'{name}_head_orm.webp').convert('RGB').resize((size,size))).copy(); o[...,0]=np.clip(occ*255,0,255); Image.fromarray(o).save(W+f'{name}_orm.webp',quality=84,method=6); print(name,occ.mean())
