"""The eyes in several shapes on one sheet: shapesheet.py <folder of the pictures> <out.jpg> <name=label> ... (pictures of shapes.sh and states.sh)"""
import sys; from PIL import Image, ImageDraw, ImageFont
D, out = sys.argv[1:3]; L = Image.LANCZOS; o = lambda n: Image.open(f'{D}/{n}.jpg').convert('RGB'); G, A, B = 14, 800, 1328; f = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s); eh = int(B * 88 / 344); th = (B - 2 * G) // 3; H = eh + G + th; rows = [a.split('=') for a in sys.argv[3:]]
S = Image.new('RGB', (A + B + 3 * G, len(rows) * (H + 2 * G) + G), 'white'); d = ImageDraw.Draw(S)
def tag(x, y, t, s): b = d.textbbox((0, 0), t, font=f(s)); d.rectangle([x, y, x + b[2] + s * .8, y + b[3] + s * .5], fill='white'); d.text((x + s * .4, y + s * .2), t, font=f(s), fill='black')
cut = lambda im, x, y, w, h, W, Hh: im.crop([int(v * im.size[0]) for v in (x, y, x + w, y + h)]).resize((W, Hh), L)
for i, (n, label) in enumerate(rows):
    y = G + i * (H + 2 * G); now = n == 'plait'; fr = o(n + '_f'); fw = .80; S.paste(cut(fr, .10, .92 - fw * H / A, fw, fw * H / A, A, H), (G, y)); tag(G, y, label, 44); x = A + 2 * G
    S.paste(cut(fr, 186 / 724, (404 - 50) / 724, 344 / 724, 88 / 724, B, eh), (x, y)); y += eh + G
    for j, (p, q, t) in enumerate(((n + '_game_f', (.20, .24, .60), 'Light of the game'), (n + '_game_a', (.08, .24, .60), 'Light of the game'), (('shut' if now else n + 'shut') + '_f', (.26, .34, .48), 'Shut'))): S.paste(cut(o(p), *q, q[2], th, th), (x + j * (th + G), y)); tag(x + j * (th + G), y, t, 22)
S.save(out, quality=92); print(S.size)
