"""tex_prep.py WORK : neutralise paint in source atlases so the game can tint it; make truck ornament"""
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
W=sys.argv[1];B=W+"/build/"
def L(a): return a[...,0]*.3+a[...,1]*.59+a[...,2]*.11
def sv(a,n,q=None): Image.fromarray(a.clip(0,255).astype("u1")).save(B+n)
# truck
for i,n in((3,"truck_hull"),(2,"truck_bed")):
    a=np.array(Image.open(f"{W}/tex/e86a62f4/{i}_t.png").convert("RGB")).astype(float);l=L(a);green=(a[...,1]>=a[...,0]*.97);med=np.median(l[green])
    k=(l/med)[...,None];t=np.clip(k*.78,0,1);rust=np.clip((a[...,0]-a[...,1])/25,0,1)[...,None];sv(255*(t*(1-rust*.45)+rust*.45*np.clip(a/med*.8,0,1.0)),n+"_neutral.png")
a=np.array(Image.open(f"{W}/tex/e86a62f4/4_t.png").convert("RGB")).astype(float);l=L(a)[...,None];sv(l/np.median(l)*np.array([168,154,122]),"truck_tarp.png")
# rickshaw: red -> neutral, drop the stencilled number
a=np.array(Image.open(f"{W}/tex/22f4f16b/3_t.jpeg").convert("RGB")).astype(float)
red=(a[...,0]>110)&(a[...,1]<70)
m=Image.new("L",(1024,1024));d=ImageDraw.Draw(m);d.rectangle([235,28,335,130],fill=255);d.rectangle([250,305,335,400],fill=255);num=np.array(m)>0
base=np.where((red|num)[...,None],0,a);lum=np.where(red,a[...,0]/187.0,1);lum=np.where(num,1,lum)
sv(np.where((red|num)[...,None],(np.clip(lum,.6,1.05)*236)[...,None],a),"tuk_neutral.png");Image.fromarray(((red|num)*255).astype("u1")).save(B+"tuk_mask.png")
# motorbike: blue panels + white logos -> neutral, green plate -> plain
a=np.array(Image.open(f"{W}/tex/c8c2a4c0/0_t.jpeg").convert("RGB")).astype(float)
blue=(a[...,2]>a[...,0]*1.35)&(a[...,2]>70);near=np.array(Image.fromarray((blue*255).astype("u1")).filter(ImageFilter.MaxFilter(21)))>0;near=np.array(Image.fromarray((near*255).astype("u1")).filter(ImageFilter.MaxFilter(5)))>0
white=(a.min(2)>120)&near;p=blue|white
c=Image.fromarray((p*255).astype("u1")).filter(ImageFilter.MaxFilter(27)).filter(ImageFilter.MinFilter(27));c=np.array(c)>0;c[650:]=False;p=p|c
hd=np.zeros((1024,1024),bool);hd[770:828,0:48]=a[770:828,0:48].min(2)>120;Image.fromarray((hd*255).astype("u1")).save(B+"moto_head.png")
e=np.array(Image.open(f"{W}/tex/c8c2a4c0/2_t.jpeg").convert("RGB")).astype(int);Image.fromarray(((e[...,0]>120)*255).astype("u1")).filter(ImageFilter.MaxFilter(3)).save(B+"moto_tail.png")
green=(a[...,1]>a[...,0]*1.4)&(a[...,1]>90);gn=np.array(Image.fromarray((green*255).astype("u1")).filter(ImageFilter.MaxFilter(35)))>0
o=np.where(p[...,None],232,a);o=np.where(gn[...,None],np.array([190,188,178]),o);sv(o,"moto_neutral.png");Image.fromarray((p*255).astype("u1")).save(B+"moto_mask.png")
# ornament strip (truck art): own drawing
S=2;w,h=2048*S//2,512*S//2;im=Image.new("RGB",(w,h),(150,28,22));d=ImageDraw.Draw(im);import math
pal=[(233,178,38),(24,88,140),(28,112,66),(238,228,205),(196,60,24),(120,30,90)]
def star(x,y,r,n,c,k=.55):
    d.polygon([(x+math.cos(math.pi*i/n)*(r if i%2==0 else r*k),y+math.sin(math.pi*i/n)*(r if i%2==0 else r*k)) for i in range(2*n)],fill=c)
def flower(x,y,r,c,c2):
    for i in range(8):
        a_=i*math.pi/4;X,Y=x+math.cos(a_)*r*.6,y+math.sin(a_)*r*.6;d.ellipse([X-r*.3,Y-r*.3,X+r*.3,Y+r*.3],fill=c)
    d.ellipse([x-r*.32,y-r*.32,x+r*.32,y+r*.32],fill=c2)
b=h//9
for yy in(0,h-b):
    d.rectangle([0,yy,w,yy+b],fill=pal[1])
    for i in range(w//b+1): d.polygon([(i*b,yy+b),(i*b+b/2,yy),(i*b+b,yy+b)],fill=pal[i%2*3])
for yy in(b,h-b*3//2): d.rectangle([0,yy,w,yy+b//2],fill=pal[0]);[d.ellipse([i*b/2+b*.1,yy+b*.12,i*b/2+b*.38,yy+b*.38],fill=pal[4]) for i in range(2*w//b+1)]
n=8;cw=w/n
for i in range(n):
    x=cw*(i+.5);y=h/2;d.rounded_rectangle([x-cw*.46,b*1.75,x+cw*.46,h-b*1.75],b//2,fill=pal[1] if i%2 else pal[2],outline=pal[3],width=5)
    if i%2: star(x,y,cw*.36,8,pal[0]);star(x,y,cw*.27,8,pal[4]);flower(x,y,cw*.2,pal[3],pal[5])
    else:
        d.polygon([(x-cw*.36,y),(x,y-cw*.36),(x+cw*.36,y),(x,y+cw*.36)],fill=pal[4],outline=pal[0],width=6);flower(x,y,cw*.22,pal[0],pal[1])
    for sx in(-1,1):
        for sy in(-1,1): flower(x+sx*cw*.34,y+sy*h*.2,cw*.09,pal[3],pal[4])
g=np.random.default_rng(3).random((h//8,w//8));g=np.array(Image.fromarray((g*255).astype("u1")).resize((w,h),3))/255;a=np.array(im).astype(float)*(.72+.35*g)[...,None]
im=Image.fromarray(a.clip(0,255).astype("u1")).filter(ImageFilter.GaussianBlur(.8)).resize((1024,256),3);im.save(B+"ornament.png")

a=np.array(Image.open(f"{W}/tex/22f4f16b/12_t.png").convert("RGBA"));yel=(a[...,0]>200)&(a[...,2]<90);r0=np.where(yel.mean(1)>.5)[0].min();a[r0+20:,:,:3]=[214,205,180];a[:r0+20][yel[:r0+20]&(np.arange(r0+20)[:,None]>r0-60)]=[214,205,180,255];Image.fromarray(a).save(B+"tuk_lights.png")
