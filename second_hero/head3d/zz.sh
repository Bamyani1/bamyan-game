cd /tmp/w/h3; python3 -c "
from PIL import Image
L=Image.LANCZOS
s=Image.open('o/plait_s.jpg').convert('RGB'); f=Image.open('o/plait_f.jpg').convert('RGB')
O=Image.new('RGB',(2000,1300))
O.paste(s.crop((0,900,1900,2900)).resize((1235,1300),L),(0,0)); O.paste(f.crop((450,1500,1050,2500)).resize((380,633),L),(1240,0)); O.paste(f.crop((2300,1500,2900,2500)).resize((380,633),L),(1622,0)); O.paste(f.crop((900,0,2500,1350)).resize((760,641),L),(1240,640))
O.save('/tmp/w/t4/z.jpg',quality=93)"
