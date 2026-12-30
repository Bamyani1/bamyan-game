"""Laila's first likeness: MakeHuman's young woman, half F2 and half F5, pulled to her front picture. likeness.py <rounds> <pictures...>"""
import sys; sys.path[:0]=['/tmp/w/janpy']
import base, face, os
D='/tmp/w/mpfb/x/mpfb2-master/src/mpfb/data'; L=S=.35
RACE=dict(asian=.30,caucasian=.70)
def shape(p,data):
    for r,k in RACE.items(): base.add(p,data,f"macrodetails/{r}-female-young",k)
    for build,a in (("averageweight",1-L),("minweight",L)):
        for m,b in (("averagemuscle",1-S),("maxmuscle",S)):
            base.add(p,data,f"macrodetails/universal-female-young-{m}-{build}",a*b); base.add(p,data,f"macrodetails/proportions/female-young-{m}-{build}-idealproportions",a*b*.6)
base.shape=shape; face.CHEEK={}; face.TRIM=[]
_under=face.Studio.under
def under(self,pixel):
    c=self.size/2
    for t in (0,.01,.02,.03,.05,.08,.12): # marks on the edge of the face may lie just beside it
        h=_under(self,[pixel[0]+(c-pixel[0])*t,pixel[1]+(c-pixel[1])*t])
        if h: return h
face.Studio.under=under
if __name__=='__main__': face.main(D,'/tmp/w/models/face_landmarker.task','/tmp/w/h3/work','/tmp/w/h3/face.npz',*sys.argv[1:])
