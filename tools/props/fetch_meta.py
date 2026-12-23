"""Stream Objaverse metadata shards; keep only licence-clean rows, slimmed, in one jsonl."""
import gzip,json,sys,os,urllib.request,concurrent.futures as cf
out=sys.argv[1]; base="https://huggingface.co/datasets/allenai/objaverse/resolve/main/"
def get(u):
    for i in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"props-fetch/1.0"}),timeout=120).read()
        except Exception as e: err=e
    raise err
def shard(i):
    d=json.loads(gzip.decompress(get(f"{base}metadata/000-{i:03d}.json.gz")))
    r=[]
    for u,m in d.items():
        l=m.get("license") or ""
        if l not in("by","cc0"): continue
        th=sorted((m.get("thumbnails")or{}).get("images",[]),key=lambda t:t["width"])
        t=[x for x in th if x["width"]>=400]
        r.append(json.dumps(dict(u=u,n=m["name"],t=[x["name"] for x in m.get("tags",[])],l=l,f=m.get("faceCount"),v=m.get("viewCount"),k=m.get("likeCount"),a=m.get("animationCount"),d=(m.get("description")or"")[:300],by=(m.get("user")or{}).get("displayName") or (m.get("user")or{}).get("username"),url=m.get("viewerUrl"),th=(t or th[-1:] or [{"url":None}])[0]["url"],gs=((m.get("archives")or{}).get("glb")or{}).get("size"),tx=((m.get("archives")or{}).get("glb")or{}).get("textureMaxResolution"))))
    return r
n=0
with open(out+".part","w") as f, cf.ThreadPoolExecutor(12) as ex:
    for r in ex.map(shard,range(160)): n+=len(r); f.write("\n".join(r)+"\n")
os.rename(out+".part",out); print(n)
p=os.path.dirname(out)+"/object-paths.json.gz"
open(p,"wb").write(get(base+"object-paths.json.gz"))
