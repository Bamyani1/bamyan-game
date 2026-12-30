import sys; from PIL import Image
n=sys.argv[3:]; c=int(sys.argv[2]); W=Image.new('RGB',(c*480,-(-len(n)//c)*480))
for i,k in enumerate(n): W.paste(Image.open(f'{sys.argv[1]}/{k}.jpg').crop((90,20,410,340)).resize((480,480)),(i%c*480,i//c*480))
W.save('/tmp/w/t4/braid.jpg')
