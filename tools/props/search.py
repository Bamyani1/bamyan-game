"""search.py META OUTDIR label 'regex' [maxfaces] [N] [exclude-regex] -> thumbnail contact sheet"""
import sys,json,re,os,io,urllib.request,concurrent.futures as cf
from PIL import Image,ImageDraw
meta,out,label,rx=sys.argv[1:5]; mf=int(sys.argv[5]) if len(sys.argv)>5 else 400000; N=int(sys.argv[6]) if len(sys.argv)>6 else 30
ex=re.compile(sys.argv[7],re.I) if len(sys.argv)>7 and sys.argv[7] else None; R=re.compile(rx,re.I)
rows=[]
for l in open(meta):
    if not R.search(l): continue
    m=json.loads(l); s=m["n"]+" "+" ".join(m["t"]); hn=bool(R.search(m["n"])); ht=bool(R.search(s))
    if not ht or (ex and ex.search(s)) or not m["f"] or m["f"]>mf: continue
    if (m["gs"] or 0)>250e6: continue
    m["s"]=(m["k"] or 0)*(3 if hn else 1)+(5 if hn else 0); rows.append(m)
rows.sort(key=lambda m:-m["s"]); rows=rows[:N]
def th(m):
    try: return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(m["th"],headers={"User-Agent":"props-fetch/1.0"}),timeout=30).read())).convert("RGB")
    except Exception: return Image.new("RGB",(320,180))
with cf.ThreadPoolExecutor(12) as e: ims=list(e.map(th,rows))
C=6;w,h=300,190; S=Image.new("RGB",(C*w,-(-len(rows)//C)*h or 1),"white"); D=ImageDraw.Draw(S)
for i,(m,im) in enumerate(zip(rows,ims)):
    im.thumbnail((w-4,h-22)); x,y=i%C*w,i//C*h; S.paste(im,(x,y)); D.text((x+2,y+h-20),f"{i} {m['n'][:28]} {m['f']//1000 if m['f']>999 else m['f']/1000}k",fill="black")
os.makedirs(out,exist_ok=True); S.save(f"{out}/{label}.jpg",quality=80)
json.dump(rows,open(f"{out}/{label}.json","w"))
for i,m in enumerate(rows): print(i,m["u"][:8],m["n"][:45],"|",m["f"],m["l"],"k",m["k"],"a",m["a"],"tx",m["tx"],f"{(m['gs'] or 0)/1e6:.0f}MB")
