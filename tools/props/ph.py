"""ph.py WORK sheet OUT type name... : poly haven thumbnails;  ph.py WORK get type res maps name... : fetch files into dl/<name>/ (textures: res 2k.png fetches them without loss)"""
import sys,json,io,os,urllib.request,concurrent.futures as cf
from PIL import Image,ImageDraw
W=sys.argv[1];H={"User-Agent":"props-fetch/1.0"}
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=120).read()
def files(n):
    p=f"{W}/ph/f_{n}.json"
    if not os.path.exists(p): open(p,"wb").write(g("https://api.polyhaven.com/files/"+n))
    return json.load(open(p))
if __name__=="__main__":
    if sys.argv[2]=="sheet":
        out,typ,ns=sys.argv[3],sys.argv[4],sys.argv[5:];D=json.load(open(f"{W}/ph/{typ}.json"))
        def t(n):
            try: return Image.open(io.BytesIO(g(f"https://cdn.polyhaven.com/asset_img/thumbs/{n}.png?width=256&height=256"))).convert("RGBA")
            except Exception as e: return Image.new("RGBA",(256,256),"red")
        with cf.ThreadPoolExecutor(10) as e: I=list(e.map(t,ns))
        C=8;S=Image.new("RGB",(C*230,-(-len(ns)//C)*246),"white");d=ImageDraw.Draw(S)
        for i,(n,im) in enumerate(zip(ns,I)): im.thumbnail((228,228));S.paste(im,(i%C*230,i//C*246),im);d.text((i%C*230+2,i//C*246+230),f"{n} {(D[n].get('dimensions') or [0])[0]/1000:.1f}m",fill="black")
        S.save(out)
    else:
        typ,res,maps,ns=sys.argv[3],sys.argv[4],sys.argv[5].split(","),sys.argv[6:]
        def one(n):
            F=files(n);d=f"{W}/dl/{n}";os.makedirs(d,exist_ok=True)
            if typ=="models":
                x=F["gltf"][res]["gltf"];L=[(x["url"],n+".gltf")]+[(v["url"],k) for k,v in x["include"].items()]
            elif typ=="hdris": L=[(F["hdri"][res]["hdr"]["url"],n+".hdr")]
            else: r,_,x=res.partition(".");x=x or "jpg";L=[(F[m][r][x]["url"],m+"."+x) for m in maps if m in F and x in F[m][r]]
            for u,k in L:
                p=os.path.normpath(f"{d}/{k}");assert p.startswith(os.path.normpath(d))
                if os.path.exists(p): continue
                os.makedirs(os.path.dirname(p),exist_ok=True);open(p,"wb").write(g(u))
            return n,len(L)
        with cf.ThreadPoolExecutor(6) as e:
            for r in e.map(one,ns): print(*r,end="; ")
