import os; WORK=os.environ['WORK']
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from cav import *
name,size=sys.argv[1],int(sys.argv[2]); W=WORK+'/ao/'; nm=Image.open(W+f'{name}_head_n.webp'); N=nm.size[0]; k=N/2048
c=cavity(height(nm)*1.0,[(3*k,1),(8*k,1),(20*k,.8)]); ao=np.load(W+f'{name}_head.npy'); g=size/1024
hair=ao<0.25; soft=G(ao,5*g); ao=np.where(ao>0.02,ao,ao); a=np.asarray(Image.fromarray(np.clip(soft*.65+ao*.35,0,1)).resize((size,size))); cc=np.asarray(Image.fromarray(c).resize((size,size),Image.BOX))
occ=np.clip(a**1.25,0,1)*np.clip(1-np.maximum(cc,0)*2.2,0.25,1)*1.0; ridge=np.clip(-cc*2,0,1); o=np.asarray(Image.open(W+f'{name}_head_orm.webp').convert('RGB').resize((size,size))).copy()
o[...,0]=np.clip(occ*255,0,255); Image.fromarray(o).save(W+f'{name}_orm.webp',quality=82,method=6); print(name,o[...,1].min(),o[...,1].mean(),o[...,2].mean())
