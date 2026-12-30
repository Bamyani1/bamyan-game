import sys; from PIL import Image
L=Image.LANCZOS; a=Image.open('/tmp/w/v2/pH2.png').convert('RGB').crop((150,50,874,774)).resize((2400,2400),L); b=Image.open('o/plait_f.jpg').convert('RGB').resize((2400,2400),L); W=Image.new('RGB',(2000,1500))
for r,(x,y,w,h) in enumerate(((400,650,560,840),(1500,650,560,840))):
    for c,i in enumerate((a,b)): W.paste(i.crop((x,y,x+w,y+h)).resize((500,750),L),((r*2+c)*500,0))
for c,i in enumerate((a,b)): W.paste(i.crop((850,1550,1550,2250)).resize((750,750),L),(c*750,750))
q=Image.open('o/plait_q.jpg').convert('RGB'); W.paste(q.crop((1500,900,2300,2100)).resize((500,750),L),(1500,750)); W.save(sys.argv[1],quality=92)
