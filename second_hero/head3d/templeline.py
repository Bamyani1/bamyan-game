import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import numpy as np,mass,skin,hair2 as S
H=skin.Head('fit8/body.npz','fit8/face3.npz',512); P=H.P[H.on]; N=H.N[H.on]; V=mass.VIEWS['side']; k=P[:,0]>0; p,n=P[k],N[k]; d=V['eye']-p; d/=np.linalg.norm(d,axis=1,keepdims=True); f=(d*n).sum(1)>.05; p=p[f]; q=mass.cam(p,V); A,E=[np.degrees(v) for v in S.polar(p)]
for c in [(230,190),(280,200),(310,215),(330,270),(345,330),(390,385),(430,420),(455,480),(465,540),(500,600),(530,612),(560,590),(600,568),(660,545),(705,515)]:
    t=np.array([189.5+.46*c[0],191+.46*c[1]]); mv=V['move'][int(t[1])+4,int(t[0])+4]; r=((q+mv-t)**2).sum(1); k=np.argsort(r)[:6]; a,e=A[k].mean(),E[k].mean(); print(c,'off',np.sqrt(r[k[0]]).round(1),'A %.1f E %.1f'%(a,e),'line now %.1f'%np.interp(abs(a),S.LINE[:,0],S.LINE[:,1]),(p[k].mean(0)*1000).round(0))
import cv2; ph=cv2.imread('/tmp/w/v2/pH2.png'); new=np.array([[0,21.5],[10,22.5],[18,21.5],[26,20.3],[30,18.5],[33,14],[36,8.5],[40,4],[44,0.5],[47,-6],[49,-12],[52,-17.5],[55,-18.5],[59,-16.5],[64,-14.5],[70,-13]])
a_all=np.degrees(np.c_[S.polar(P)[0],S.polar(P)[1]]); W=ph.copy()
for sg in (1,-1):
    for L,c in ((new,(0,255,0)),(S.LINE[S.LINE[:,0]<75],(0,0,255))):
        g=np.linspace(0,min(70,L[-1,0]),60); e=np.interp(g,L[:,0],L[:,1]); pts=[]
        for A_,E_ in zip(g,e): pts.append(P[np.argmin((a_all[:,0]-sg*A_)**2+(a_all[:,1]-E_)**2)])
        xy=mass.cam(np.array(pts),mass.Z)/1.85
        for u,v in xy: cv2.circle(W,(int(round(u)),int(round(v))),2,c,-1)
cv2.imwrite('/tmp/w/t4/line.jpg',np.hstack([cv2.resize(W[60:600,150:500],(1050,1620)),cv2.resize(W[60:600,500:850],(1050,1620))]))
