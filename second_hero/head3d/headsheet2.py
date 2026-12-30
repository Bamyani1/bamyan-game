"""One sheet before and after beside the photos: headsheet2.py <out.jpg>, after look/final.sh"""
import sys; from PIL import Image, ImageDraw, ImageFont
L = Image.LANCZOS; O = '/tmp/w/h3/o/'; o = lambda n: Image.open(f'{O}{n}.jpg').convert('RGB'); v = lambda n: Image.open(f'/tmp/w/views/{n}.png').convert('RGB'); G = 16; W = 2400; q = (W - 4 * G) // 3; F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 28)
def cut(im, x, y, w): n = im.size[0]; return im.crop([int(a * n) for a in (x, y, x + w, y + w)]).resize((q, q), L)
front = Image.open('/tmp/w/v2/pH2.png').convert('RGB').crop((150, 50, 874, 774))
R = [[(cut(p, *b), 'Photo'), (cut(o('old_' + k), *b), 'Before'), (cut(o('plait_' + k), *b), 'Now')] for p, k, b in ((front, 'f', (0, 0, 1)), (v('clean_side'), 'side', (.12, .04, .78)), (v('clean_side'), 'side', (.16, .30, .32)), (v('clean_turn'), 'turn', (.18, .04, .78)), (v('new_left34'), 'left', (.18, .04, .78)), (v('clean_back'), 'back', (.12, .04, .78)))]
R += [[(cut(o(n), .08, .06, .84), t + ', light of the game') for n, t in c] for c in ([('old_game_s', 'Before'), ('plait_game_s', 'Now'), ('plait_game_f', 'Now')], [('old_game_r', 'Before'), ('plait_game_r', 'Now'), ('plait_game_a', 'Now')])]
S = Image.new('RGB', (W, len(R) * (q + G) + G), 'white'); d = ImageDraw.Draw(S)
for r, row in enumerate(R):
    for c, (im, t) in enumerate(row): x, y = G + c * (q + G), G + r * (q + G); S.paste(im, (x, y)); b = d.textbbox((0, 0), t, font=F); d.rectangle([x, y, x + b[2] + 24, y + b[3] + 16], fill='white'); d.text((x + 12, y + 6), t, font=F, fill='black')
S.save(sys.argv[1], quality=92); print(S.size)
