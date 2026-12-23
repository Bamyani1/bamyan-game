import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
a=sys.argv[sys.argv.index("--")+1:]
f,names,mn=a[0],a[1].split(","),int(a[2]);reset();ms=imp(f)
for o in list(ms):
    if not any(n==o.name or (n.endswith("*") and o.name.startswith(n[:-1])) for n in names): continue
    nm=o.name;weld(o,float(a[3]) if len(a)>3 else 1e-4)
    for p in sorted(split(o),key=lambda p:-ntri(p)):
        if ntri(p)<mn: continue
        lo,hi=bb(p);print("P",nm,ntri(p),"X %.2f..%.2f Y %.2f..%.2f Z %.2f..%.2f"%(lo.x,hi.x,lo.y,hi.y,lo.z,hi.z))
