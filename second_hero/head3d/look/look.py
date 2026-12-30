import sys; from PIL import Image
L=Image.LANCZOS; o='/tmp/w/h3/o/'; tag=sys.argv[1]; n=int(sys.argv[2]) if len(sys.argv)>2 else 500; w=sys.argv[3] if len(sys.argv)>3 else 'plait'
v=lambda k:Image.open(f'/tmp/w/views/{k}.png').convert('RGB'); s=lambda im:im.resize((n,n),L); d=lambda k:Image.open(o+f'{w}_{k}.jpg').convert('RGB')
r=[[s(v('clean_side')),s(v('clean_turn')),s(v('clean_back')),s(v('new_left34'))],[s(d(k)) for k in ('side','turn','back','left')],[s(d('game_'+k)) for k in 'sbra']]
W=Image.new('RGB',(4*n,3*n)); [W.paste(im,(i*n,j*n)) for j,q in enumerate(r) for i,im in enumerate(q)]; W.save(f'/tmp/w/eye/look_{tag}.jpg',quality=90)
# the face from the side at full size
K=2; a=v('clean_side').resize((2048,2048),L); b=d('side'); A=(280,340,1180,1460); P=Image.new('RGB',(1800,1120)); P.paste(a.crop(A),(0,0)); P.paste(b.crop(A),(900,0)); P.save(f'/tmp/w/eye/face_{tag}.jpg',quality=92)
