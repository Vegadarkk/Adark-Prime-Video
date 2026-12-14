# Ajoute « VIDEO » (dégradé du logo) juste après « PRIME » sur l'intro Seevio.
import numpy as np, glob, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FR = '/tmp/seevio/full/'; OUT = '/tmp/seevio/out/'
import os; os.makedirs(OUT, exist_ok=True)
FPS = 24
SS = 4
font_path = '/usr/share/fonts/opentype/inter/Inter-Medium.otf'

# --- Calage typographique sur « PRIME » mesuré dans la vidéo ---
PRIME_L, PRIME_R, CAP_TOP, BASE = 971, 1123, 663, 696
cap_h = BASE - CAP_TOP + 1
size = round(cap_h / 0.727)
font = ImageFont.truetype(font_path, size * SS)
def ink_width(word, track):
    xs = 0; minx = None; maxx = 0
    for i, ch in enumerate(word):
        bb = font.getbbox(ch)
        if minx is None: minx = xs + bb[0]
        maxx = xs + bb[2]
        xs += font.getlength(ch) + track
    return (maxx - minx) / SS
w0 = ink_width('PRIME', 0)
track = (PRIME_R - PRIME_L + 1 - w0) / 4 * SS
gap = font.getlength(' ') + track

def render_word(word):
    W = int(ink_width(word, track) * SS + 40 * SS); H = int(size * 1.4 * SS)
    m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
    x = 20 * SS - font.getbbox(word[0])[0]
    asc = font.getmetrics()[0]
    for ch in word:
        d.text((x, 0), ch, font=font, fill=255)
        x += font.getlength(ch) + track
    # ligne de base du texte = asc
    return m, asc
mask_ss, asc = render_word('VIDEO')
# coordonnées écran : origine du masque
x_origin = PRIME_R + 1 + 6 + (gap - font.getbbox("E")[2] + font.getlength("E")) / SS - 20  # après l'encre de PRIME
y_origin = BASE + 1 - asc / SS
mask = mask_ss.resize((mask_ss.width // SS, mask_ss.height // SS), Image.LANCZOS)
mw, mh = mask.size
# dégradé horizontal du logo (rose poudré -> rose -> rouge)
gx = np.linspace(0, 1, mw)[None, :, None]
stops = np.array([[222, 160, 200], [228, 85, 121], [232, 32, 63]], float)
grad = np.where(gx < 0.5, stops[0] + (stops[1] - stops[0]) * (gx / 0.5), stops[1] + (stops[2] - stops[1]) * ((gx - 0.5) / 0.5))
grad = np.broadcast_to(grad, (mh, mw, 3))
m_arr = np.array(mask).astype(float) / 255

def smooth(p): p = min(max(p, 0), 1); return p * p * (3 - 2 * p)
def seg(t, a, b): return min(max((t - a) / (b - a), 0), 1)

# --- Suivi du zoom du logo avant l'explosion (mesuré sur ADARK) ---
def logo_transform(img_gray):
    reg = img_gray[300:660, 500:1600] > 230
    ys, xs = np.nonzero(reg)
    l, r, top = 500 + xs.min(), 500 + xs.max(), 300 + ys.min()
    s = (r - l) / (1435 - 659)
    return s, l - s * 659, top - s * 444

frames = sorted(glob.glob(FR + '*.png'))
REVEAL0, REVEAL1 = 2.70, 3.15
ZOOM0, FADE0, FADE1 = 3.62, 3.86, 3.96
for i, fp in enumerate(frames):
    t = i / FPS
    im = Image.open(fp).convert('RGB')
    if t < REVEAL0 or t > FADE1:
        im.save(OUT + os.path.basename(fp)); continue
    rp = smooth(seg(t, REVEAL0, REVEAL1))
    # balayage de gauche à droite avec bord doux + léger glissement depuis PRIME
    cols = np.linspace(0, 1, mw)
    wipe = np.clip((rp * 1.25 - cols) / 0.25, 0, 1)[None, :]
    a = m_arr * wipe * (1 - smooth(seg(t, FADE0, FADE1)))
    slide = (1 - rp) * -10
    # lueur : pic à la fin du balayage puis halo discret
    glow_amt = 0.30 + 0.55 * np.exp(-max(t - REVEAL1, 0) / 0.35) * rp + 0.6 * smooth(seg(t, ZOOM0, FADE0))
    s, tx, ty = 1.0, 0.0, 0.0
    if t >= ZOOM0:
        s, tx, ty = logo_transform(np.array(im.convert('L')).astype(int))
    layer = np.zeros((mh, mw, 4))
    layer[..., :3] = grad; layer[..., 3] = a * 255
    L = Image.fromarray(layer.astype(np.uint8), 'RGBA')
    glow = Image.fromarray((a * 255 * glow_amt).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))
    G = Image.new('RGBA', (mw, mh), (232, 60, 100, 0)); G.putalpha(glow)
    if s != 1.0:
        nw, nh = max(1, round(mw * s)), max(1, round(mh * s))
        L = L.resize((nw, nh), Image.LANCZOS); G = G.resize((nw, nh), Image.LANCZOS)
    x = s * (x_origin + slide) + tx; y = s * y_origin + ty
    base = im.convert('RGBA')
    base.alpha_composite(G, (int(round(x)), int(round(y))))
    base.alpha_composite(L, (int(round(x)), int(round(y))))
    base.convert('RGB').save(OUT + os.path.basename(fp))
print('size', size, 'track', track / SS, 'x', x_origin, 'y', y_origin)
