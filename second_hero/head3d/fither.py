"""fit.py of the tools for Laila: fither.py <in: folder with body.npz, face.npz> <out> <rounds> [views as name=file:yaw ...]"""
import linesher, lines, sys, re
src=open('/tmp/w/janpy/fit.py').read()
src=src.replace('(("tied", 1.2), ("t34", 0.8))','[(n, 1.0) for n in lines.NOSE]').replace('base.main(data, hero, f"{out}/body.npz"','likeness.base.main(data, hero, f"{out}/body.npz"')
import types, likeness
fit=types.ModuleType('fit'); fit.__file__='/tmp/w/janpy/fit.py'; fit.likeness=likeness; exec(compile(src,'fit.py','exec'),fit.__dict__)
V={'f3':('/tmp/w/h3/pics/f3.png',None,0)}
for a in sys.argv[4:]: n,f=a.split('='); f,y=f.split(':'); V[n]=(f,None,float(y))
fit.views=lambda folder,f3:V
fit.SAY.update(left34=.45,right34=.45); fit.LINE.update(f3=.5,left34=.5,right34=.5)
I,O=sys.argv[1:3]
fit.main(likeness.D,'/mnt/project-files/sangar/part1/sewing/scratch/pose_stand.npz',f'{I}/body.npz',f'{I}/face.npz','/tmp/w/models/face_landmarker.task','/tmp/w/h3/arman_face_col.jpg','','',O,int(sys.argv[3]),'/tmp/w/models/normal-model-vitl16_384.onnx')
