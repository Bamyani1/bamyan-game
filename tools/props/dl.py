"""dl.py WORK uidprefix... : download Objaverse GLBs to raw/<8>.glb and record metadata in used.json"""
import sys,json,gzip,os,urllib.request,concurrent.futures as cf
W=sys.argv[1]; want=sys.argv[2:]; idx=f"{W}/meta/paths.json"
paths=json.load(gzip.open(f"{W}/meta/object-paths.json.gz"))
up=f"{W}/meta/used.json"; used=json.load(open(up)) if os.path.exists(up) else {}
need=[w for w in want if w not in used]
if need:
    for l in open(f"{W}/meta/meta.jsonl"):
        if l[7:15] in need: used[l[7:15]]=json.loads(l)
    json.dump(used,open(up,"w"))
def go(w):
    f=f"{W}/raw/{w}.glb"
    if os.path.exists(f): return w,"have"
    u=used[w]["u"]; r=urllib.request.Request("https://huggingface.co/datasets/allenai/objaverse/resolve/main/"+paths[u],headers={"User-Agent":"props-fetch/1.0"})
    for i in range(3):
        try: d=urllib.request.urlopen(r,timeout=300).read(); open(f,"wb").write(d); return w,len(d)//1000
        except Exception as e: er=str(e)
    return w,er
with cf.ThreadPoolExecutor(8) as e:
    for r in e.map(go,want): print(*r,used[r[0]]["n"])
