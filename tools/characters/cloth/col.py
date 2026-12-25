"""the shade between the folds goes into the colour of the cloth; what was painted there for another shirt fades"""
import os; WORK=os.environ['WORK']
import sys,numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
name,extra,cfile,size,out=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),sys.argv[5]; W=WORK+'/sew/'; c=np.asarray(Image.open(cfile).convert('RGB').resize((size,size))).astype(np.float32)/255; m=np.asarray(Image.fromarray(np.load(W+f'{name}_mask.npy').astype(np.uint8)*255).resize((size,size)))/255.
R=lambda a: np.asarray(Image.fromarray(a).resize((size,size),Image.BICUBIC)); a=np.clip(G(R(np.load(W+f'{name}_occ_{extra}.npy')),size/2048*1.5),0,1)
import json; b=np.asarray(Image.open(W+f'{name}_body_n.png')).astype(np.float32)/127.5-1
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from cav import height,cavity; h=height(Image.open(W+f'{name}_body_n.png').resize((1024,1024))); cv=R(np.clip(cavity(h,[(3,1),(7,1),(16,1)]),-1,1).astype(np.float32))
mm=np.maximum(G(m,size/256),1e-3); s=size/2048*26; low=np.dstack([G(c[...,k]*m,s)/np.maximum(G(m,s),1e-3) for k in range(3)]); flat=c*.45+low*.55; k=(m>.5)[...,None]
fa=R(np.load(W+f'{name}_fade.npy')); a=np.clip(np.clip(a,0,1)*fa+(1-fa)*np.maximum(a,.8),0,1); cv=cv*fa; sh=(.50+.50*a**.8)*np.clip(1-.32*np.maximum(cv,0)+.10*np.maximum(-cv,0),.8,1.05); o=flat*np.dstack([sh**.92,sh,sh**1.06]); Image.fromarray((np.clip(np.where(k,o,c),0,1)*255+.5).astype(np.uint8)).save(out,quality=88,method=6); print('shade',sh[m>.5].mean())
