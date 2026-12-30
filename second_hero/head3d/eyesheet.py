"""One sheet of the eyes: eyesheet.py <folder of the pictures> <out.jpg>. Both faces, both pairs of eyes at the same size, then turned, side, light of the game, blink."""
import sys; from PIL import Image, ImageDraw, ImageFont
D, out = sys.argv[1:3]; L = Image.LANCZOS; ph = Image.open('/tmp/w/v2/pH2.png').convert('RGB'); o = lambda n: Image.open(f'{D}/{n}.jpg').convert('RGB'); front = o('plait_f'); k = front.size[0] / 724
G = 16; W = 2400 + 3 * G; half = (W - 3 * G) // 2; F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 30); y = G; parts = []
def put(im, x, y, text): S.paste(im, (x, y)); d = ImageDraw.Draw(S); b = d.textbbox((0, 0), text, font=F); d.rectangle([x, y, x + b[2] + 24, y + b[3] + 16], fill='white'); d.text((x + 12, y + 6), text, font=F, fill='black')
fh = int(half * 614 / 600); eh = int(half * 100 / 344); third = (W - 5 * G) // 4; S = Image.new('RGB', (W, G * 7 + fh + eh * 2 + 60 + third * 2), 'white')
face = (212, 160, 812, 774); put(ph.crop(face).resize((half, fh), L), G, y, 'Photo'); put(front.crop([int((v - c) * k) for v, c in zip(face, (150, 50, 150, 50))]).resize((half, fh), L), 2 * G + half, y, '3D'); y += fh + G
eyes = (336, 385, 680, 505); eh = int((W - 2 * G) * 120 / 344)
S2 = Image.new('RGB', (W, y + 2 * (eh + G) + 2 * (third + G)), 'white'); S2.paste(S.crop((0, 0, W, y)), (0, 0)); S = S2
put(ph.crop(eyes).resize((W - 2 * G, eh), L), G, y, 'Photo'); y += eh + G; put(front.crop([int((v - c) * k) for v, c in zip(eyes, (150, 50, 150, 50))]).resize((W - 2 * G, eh), L), G, y, '3D'); y += eh + G
sq = lambda im, x, y, w: im.crop([int(v * im.size[0]) for v in (x, y, x + w, y + w)]).resize((third, third), L)
row = [[('plait_game_f', .22, .26, .56, 'Light of the game'), ('plait_game_a', .06, .26, .52, 'Light of the game'), ('plait_game_b', .22, .26, .52, 'Light of the game'), ('plait_s', .02, .30, .48, 'Side')], [('plait_q', .20, .30, .54, 'Turned'), ('plait_p', .26, .30, .54, 'Turned'), ('half_f', .28, .36, .44, 'Half shut'), ('shut_f', .28, .36, .44, 'Shut')]]
for r in row:
    for i, (n, a, b, w, t) in enumerate(r): put(sq(o(n), a, b, w), G + i * (third + G), y, t)
    y += third + G
S.save(out, quality=92); print(S.size)
