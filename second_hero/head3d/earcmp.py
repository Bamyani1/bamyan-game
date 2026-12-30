from PIL import Image
ph=Image.open('/tmp/w/v2/pH2.png').convert('RGB').crop((150,50,874,774)); f=Image.open('/tmp/w/h3/o/fix_f.jpg').convert('RGB'); m=Image.open('/tmp/w/h3/o/fix_m.jpg'); s=Image.open('/tmp/w/h3/o/fix_s.jpg'); k=f.size[0]/724
W=Image.new('RGB',(2000,1900)); b=(110,340,230,580); d=(500,340,620,580)
for i,(im,z,c) in enumerate(((ph,1,b),(f,k,b),(ph,1,d),(f,k,d))): W.paste(im.crop(tuple(int(v*z) for v in c)).resize((500,1000),Image.LANCZOS),(i*500,0))
W.paste(s.crop((0,350,900,1250)).resize((900,900)),(0,1000)); W.paste(m.crop((250,500,1250,1500)).resize((900,900)),(1000,1000)); W.save('/tmp/w/t4/earcmp.jpg')
