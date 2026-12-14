# Design sonore v2 de l'intro Adark Prime : 48 kHz stéréo, calé sur l'animation.
import numpy as np, wave, sys
SR = 48000; DUR = 6.08
N = int(SR * DUR); t = np.arange(N) / SR
rng = np.random.default_rng(11)
L = np.zeros(N); R = np.zeros(N)

def at(x): return int(x * SR)
def adsr(start, a, d, s_lvl, s_len, r):
    e = np.zeros(N); i = at(start)
    seg = np.concatenate([np.linspace(0, 1, max(at(a), 1)), np.linspace(1, s_lvl, max(at(d), 1)),
                          np.full(max(at(s_len), 1), s_lvl), np.linspace(s_lvl, 0, max(at(r), 1)) ** 2])
    n = min(len(seg), N - i); e[i:i + n] = seg[:n]; return e
def fft_filter(x, fn):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * fn(f), len(x))
def lp(x, fc, order=2): return fft_filter(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order)))
def hp(x, fc, order=2): return fft_filter(x, lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1)) ** (2 * order)))
def bp(x, fc, q=1.0): return fft_filter(x, lambda f: np.exp(-(np.log2(np.maximum(f, 1) / fc)) ** 2 / (2 * q ** 2)))
def osc_saw(freq_arr, phase0=0.0):
    ph = phase0 + np.cumsum(freq_arr) / SR; return 2 * (ph % 1) - 1
def pan(x, p):  # p de -1 (gauche) à 1 (droite)
    global L, R
    L += x * np.sqrt((1 - p) / 2); R += x * np.sqrt((1 + p) / 2)

IMPACT, MOTIF, DIVE0, DIVE1 = 1.27, 1.47, 3.0, 4.0

# 1. Souffle d'entrée : bruit filtré qui monte, effet « cymbale inversée »
n = rng.standard_normal(N)
sw = np.clip((t - 0.05) / (IMPACT - 0.05), 0, 1)
swell = (hp(n, 2500) * 0.5 + bp(n, 6000, 0.6)) * sw ** 3 * (t < IMPACT)
pan(swell * 0.18, -0.25); pan(hp(rng.standard_normal(N), 3000) * sw ** 3 * (t < IMPACT) * 0.09, 0.3)

# 1b. Le texte arrive très vite de la droite : whoosh court
tw0 = np.clip((t - 0.98) / (IMPACT - 0.98), 0, 1); wwin = (t >= 0.98) & (t < IMPACT + 0.05)
sweep = bp(rng.standard_normal(N), 1200, 1.0) * np.sin(np.pi * tw0) ** 2 * wwin
pan(sweep * 0.30 * 0.8, 0.6); pan(sweep * 0.22, -0.2)

# 2. Impact : sub-basse descendante + corps de grosse caisse + souffle grave
ti = np.maximum(t - IMPACT, 0); on = t >= IMPACT
sub = np.sin(2 * np.pi * np.cumsum(32 + 26 * np.exp(-ti / 0.35)) / SR) * np.exp(-ti / 0.7) * on
kick = np.sin(2 * np.pi * np.cumsum(45 + 140 * np.exp(-ti / 0.025)) / SR) * np.exp(-ti / 0.18) * on
thump = lp(rng.standard_normal(N), 300) * np.exp(-ti / 0.08) * on
air = hp(rng.standard_normal(N), 4000) * np.exp(-ti / 0.35) * on
pan(0.5 * sub + 0.8 * kick + 1.2 * thump, 0)
# « braam » : accord grave de cuivres synthétiques dont le filtre s'ouvre puis se referme
braam = np.zeros(N)
for f in (36.71, 73.42, 110.0, 146.83):
    braam += osc_saw(np.full(N, f), rng.random()) + osc_saw(np.full(N, f * 1.006), rng.random())
benv = np.exp(-ti / 0.9) * np.minimum(ti / 0.015, 1) * on
blocks = []
B = 2400
for i0 in range(0, N, B):
    tc = max(i0 / SR - IMPACT, 0)
    fc = 250 + 2200 * np.exp(-tc / 0.25) if i0 / SR >= IMPACT else 200
    seg = braam[max(0, i0 - B):i0 + 2 * B]
    y = lp(seg, fc, 2); off = i0 - max(0, i0 - B); blocks.append(y[off:off + B][:len(braam[i0:i0 + B])])
braam = np.concatenate(blocks) * benv
pan(braam * 0.075, -0.15); pan(np.roll(braam, 300) * 0.075, 0.15); pan(air * 0.05, -0.5); pan(hp(rng.standard_normal(N), 4000) * np.exp(-ti / 0.35) * on * 0.05, 0.5)

# 3. Nappe chaude (ré majeur 9) qui s'ouvre après l'impact : scies désaccordées filtrées
pad_env = adsr(IMPACT, 0.25, 0.6, 0.55, 1.9, 0.9)
chord = [73.42, 110.0, 146.83, 185.0, 220.0, 329.63]
padL = np.zeros(N); padR = np.zeros(N)
for k, f in enumerate(chord):
    for det, side in ((-0.09, 'L'), (0.07, 'R'), (0.0, 'C')):
        v = osc_saw(np.full(N, f * (1 + det / 100 * 8)), rng.random()) / (1 + k * 0.35)
        if side == 'L': padL += v
        elif side == 'R': padR += v
        else: padL += v * 0.5; padR += v * 0.5
cut = lambda x: lp(x, 900, 3)
L += cut(padL) * pad_env * 0.055; R += cut(padR) * pad_env * 0.055

# 4. Signature sonore feutrée : deux notes chaudes (ré puis la), attaque douce, sans timbre métallique
def warm_note(start, f, dur, gain, p, attack=0.045):
    tb = np.maximum(t - start, 0); on = t >= start
    e = np.minimum(tb / attack, 1) ** 2 * np.exp(-tb / dur) * on
    x = np.sin(2 * np.pi * f * tb) + 0.45 * np.sin(2 * np.pi * f / 2 * tb)
    x += 0.18 * lp(osc_saw(np.full(N, f * 1.003), rng.random()) + osc_saw(np.full(N, f * 0.997), rng.random()), 1100, 3)
    x += 0.10 * np.sin(2 * np.pi * f * 2 * tb) * np.exp(-tb / (dur * 0.35))
    pan(x * e * gain, p)
warm_note(MOTIF, 293.66, 0.9, 0.085, -0.15)          # ré
warm_note(MOTIF + 0.23, 440.00, 1.6, 0.095, 0.15)    # la
warm_note(MOTIF + 0.23, 220.00, 1.6, 0.05, 0.0)      # la grave en doublure
# « PRIME » : souffle aérien très discret au lieu d'un scintillement
tb = np.maximum(t - 2.46, 0); on = t >= 2.46
airy = bp(rng.standard_normal(N), 7000, 0.7) * np.minimum(tb / 0.12, 1) * np.exp(-tb / 0.5) * on
pan(airy * 0.05, -0.3); pan(np.roll(airy, 400) * 0.05, 0.3)

# 4b. « VIDEO » se dévoile (2.70-3.15 s) : souffle doux qui balaie vers la droite + note chaude discrète (ré grave)
tv = np.clip((t - 2.70) / 0.45, 0, 1); vwin = (t >= 2.66) & (t < 3.4)
vsw = bp(rng.standard_normal(N), 2500, 0.8) * np.sin(np.pi * np.clip(tv * 0.9, 0, 1)) ** 2 * vwin
pan(vsw * 0.05, -0.4 + 0.0); pan(np.roll(vsw, 300) * 0.06, 0.45)
warm_note(2.78, 146.83, 1.0, 0.05, 0.2, attack=0.12)
warm_note(2.78, 587.33, 0.8, 0.018, 0.35, attack=0.15)

# 5. Plongée : montée tonale + bruit qui s'ouvre, puis traversée (whoosh) et queue scintillante
pr = np.clip((t - DIVE0) / (DIVE1 - DIVE0), 0, 1); win = (t >= DIVE0) & (t < DIVE1 + 0.02)
riser_tone = np.zeros(N)
for f in (146.83, 220.0, 293.66):
    riser_tone += osc_saw(f * (1 + 1.0 * pr ** 2))
riser_tone = lp(riser_tone * pr ** 3.0 * win, 2500, 2)
riser_noise = (bp(rng.standard_normal(N), 1500, 1.2) * pr ** 4 + hp(rng.standard_normal(N), 6000) * pr ** 5) * win
pan(riser_tone * 0.05, -0.3); pan(riser_tone * 0.05, 0.3); pan(riser_noise * 0.16, 0)
tw = np.maximum(t - DIVE1, 0); onw = t >= DIVE1
whoosh = (bp(rng.standard_normal(N), 900, 1.5) * np.exp(-tw / 0.55) + hp(rng.standard_normal(N), 5000) * 0.6 * np.exp(-tw / 0.9)) * np.minimum(tw / 0.02, 1) * onw
pan(whoosh * 0.18, -0.6 + 0.0); pan(np.roll(whoosh, 240) * 0.18, 0.6)
pan(np.sin(2 * np.pi * np.cumsum(30 + 18 * np.exp(-tw / 0.3)) / SR) * np.exp(-tw / 0.6) * onw * 0.6, 0)
pan(np.sin(2 * np.pi * np.cumsum(50 + 120 * np.exp(-tw / 0.03)) / SR) * np.exp(-tw / 0.25) * onw * 0.6, 0)
for i, f in enumerate([146.83, 220.0, 293.66, 369.99]):
    pan(lp(osc_saw(np.full(N, f), rng.random()), 1400, 2) * np.exp(-tw / 0.9) * np.minimum(tw / 0.01, 1) * onw * 0.03, [-0.5, 0.5, -0.2, 0.2][i])
for i, f in enumerate([1174.66, 1760, 2349.3, 2959.96]):
    tb = np.maximum(t - DIVE1 - i * 0.04, 0); on = t >= DIVE1 + i * 0.04
    pan(np.sin(2 * np.pi * f * tb) * np.minimum(tb / 0.08, 1) * np.exp(-tb / 1.0) * on * 0.018, [-0.7, 0.7, -0.3, 0.3][i])

# 6. Réverbération stéréo (deux réponses impulsionnelles décorrélées)
def reverb(x, seed, decay=0.9, length=2.8, predelay=0.02):
    g = np.random.default_rng(seed); n = at(length); tt = np.arange(n) / SR
    ir = g.standard_normal(n) * np.exp(-tt / (decay / 6.9 * 3)) ; ir[:at(predelay)] = 0
    ir = lp(np.pad(ir, (0, 0)), 6000) if False else ir
    m = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]
    return lp(y, 5500) / np.sqrt(np.sum(ir ** 2))
wetL, wetR = reverb(L, 1), reverb(R, 2)
L = L + 0.32 * wetL; R = R + 0.32 * wetR

# 7. Mastering : coupe-bas, compression douce, fondu final, normalisation à -1 dBFS
L, R = hp(L, 25), hp(R, 25)
fade = np.clip((DUR - t) / 0.6, 0, 1); L *= fade; R *= fade
i0, i1 = int(1.2 * SR), int(1.7 * SR)  # niveau calé sur l'impact principal
peak = max(np.abs(L[i0:i1]).max(), np.abs(R[i0:i1]).max())
L, R = L / peak * 1.6, R / peak * 1.6
L, R = np.tanh(L) / np.tanh(1.6), np.tanh(R) / np.tanh(1.6)
L, R = L * 0.89, R * 0.89
pcm = (np.stack([L, R], 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok')
