import sys; from PIL import Image
L=Image.LANCZOS; o='/tmp/w/h3/o/'; tag=sys.argv[1]
v=lambda k:Image.open(f'/tmp/w/views/{k}.png').convert('RGB'); d=lambda k:Image.open(o+f'plait_{k}.jpg').convert('RGB')
def pair(im,k,box,n=1000): a=im.crop([int(q*im.size[0]) for q in box]).resize((n,int(n*(box[3]-box[1])/(box[2]-box[0]))),L); b=d(k); b=b.crop([int(q*b.size[0]) for q in box]).resize(a.size,L); W=Image.new('RGB',(2*n,a.size[1])); W.paste(a,(0,0)); W.paste(b,(n,0)); return W
f=Image.open('/tmp/w/v2/pH2.png').convert('RGB').crop((150,50,874,774))
A=pair(v('clean_side'),'side',(.24,.06,.86,.68)); A.save(f'/tmp/w/eye/big_{tag}_side.jpg',quality=92)
pair(v('clean_back'),'back',(.26,.05,.78,.57)).save(f'/tmp/w/eye/big_{tag}_back.jpg',quality=92)
pair(f,'f',(.12,.0,.88,.76)).save(f'/tmp/w/eye/big_{tag}_front.jpg',quality=92)
pair(v('new_left34'),'left',(.25,.06,.85,.66)).save(f'/tmp/w/eye/big_{tag}_left.jpg',quality=92)
