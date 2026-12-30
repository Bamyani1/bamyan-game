"""One sheet of the whole head beside the photos: headsheet.py <out.jpg>, after eyes.sh all look, fix pictures (s, m, b) and ears"""
import sys; from PIL import Image, ImageDraw, ImageFont
L = Image.LANCZOS; o = lambda n: Image.open(f'/tmp/w/h3/o/{n}.jpg').convert('RGB'); ph = Image.open('/tmp/w/v2/pH2.png').convert('RGB'); front = o('plait_f'); k = front.size[0] / 724; G = 16; W = 2400; half = (W - 3 * G) // 2; q = (W - 5 * G) // 4; F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 30)
eh = int(half * 110 / 344); S = Image.new('RGB', (W, half + eh + 3 * q + 6 * G), 'white')
def put(im, x, y, t): S.paste(im, (x, y)); d = ImageDraw.Draw(S); b = d.textbbox((0, 0), t, font=F); d.rectangle([x, y, x + b[2] + 24, y + b[3] + 16], fill='white'); d.text((x + 12, y + 6), t, font=F, fill='black')
y = G; put(ph.crop((150, 50, 874, 774)).resize((half, half), L), G, y, 'Photo'); put(front.resize((half, half), L), 2 * G + half, y, '3D'); y += half + G
e = (336, 390, 680, 500); put(ph.crop(e).resize((half, eh), L), G, y, 'Photo'); put(front.crop([int((v - c) * k) for v, c in zip(e, (150, 50, 150, 50))]).resize((half, eh), L), 2 * G + half, y, '3D'); y += eh + G
def sq(im, x=0., y=0., w=1.): n = im.size[0]; return im.crop([int(v * n) for v in (x, y, x + w, y + w)]).resize((q, q), L)
v = lambda n: Image.open(f'/tmp/w/views/clean_{n}.png').convert('RGB')
rows = [[(sq(v('side'), .04, .04, .92), 'Photo'), (sq(o('plait_sh_s')), '3D'), (sq(v('turn'), .04, .04, .92), 'Photo'), (sq(o('plait_sh_m')), '3D')],
        [(sq(v('back'), .04, .04, .92), 'Photo'), (sq(o('plait_sh_b')), '3D'), (sq(o('plait_e0'), .05, .05, .9), 'Left ear'), (sq(o('plait_e1'), .05, .05, .9), 'Right ear')],
        [(sq(o('plait_game_f'), .08, .06, .84), 'Light of the game'), (sq(o('plait_game_a'), .08, .06, .84), 'Light of the game'), (sq(Image.open('/tmp/w/views/new_left34.png').convert('RGB')), 'Photo'), (sq(o('plait_sh_q')), '3D')]]
for r in rows:
    for i, (im, t) in enumerate(r): put(im, G + i * (q + G), y, t)
    y += q + G
S.save(sys.argv[1], quality=92); print(S.size)
