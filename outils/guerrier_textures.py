# Dessine les deux motifs du guerrier : lame laquée et lacée de soie, mailles et plaquettes du cuissard. python guerrier_textures.py <modeles/decor>
import sys, numpy as np
from PIL import Image
S = sys.argv[1]; rng = np.random.default_rng(3); lisse = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); g = lambda x, s: np.exp(-(x/s)**2)
def bruit(u, v, pu, pv, s):                              # bruit qui se répète, pu x pv cases
    T = np.random.default_rng(s).random((pv, pu)); x, y = u*pu, v*pv; i, j = np.floor(x).astype(int), np.floor(y).astype(int); a, b = x-i, y-j; a, b = a*a*(3-2*a), b*b*(3-2*b); q = lambda i_, j_: T[j_%pv, i_%pu]; return (q(i, j)*(1-a)+q(i+1, j)*a)*(1-b)+(q(i, j+1)*(1-a)+q(i+1, j+1)*a)*b
srgb = lambda C: np.where(C <= .0031308, C*12.92, 1.055*np.clip(C, 1e-9, None)**(1/2.4)-.055)
def ecrire(nom, C, h, ru, ech, k=1.0):                   # ech : pixels par cm
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/2*ech*k; gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))/2*ech*k; gy[[0, -1]] = 0; n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); R = np.stack([n[..., 0]*.5+.5, n[..., 1]*.5+.5, ru], -1)
    Image.fromarray((np.clip(srgb(C), 0, 1)*255+.5).astype('u1')[::-1]).save(f'{S}/{nom}.webp', quality=90, method=6); R = R[::-1]; R[..., 1] = 1-(1-R[..., 1]); Image.fromarray((np.clip(R, 0, 1)*255+.5).astype('u1')).save(f'{S}/{nom}_relief.webp', quality=92, method=6)
# lame : 8,8 cm de large (huit lacets), v = 0 en haut, 1 au bord bas ; hauteur de référence 6 cm
W, H = 512, 256; u, v = np.meshgrid((np.arange(W)+.5)/W, (np.arange(H)+.5)/H); x = u*8.8; y = v*6; N = 8; q = (u*N)%1-.5; i = np.floor(u*N).astype(int); dec = (np.random.default_rng(5).random(N)[i]-.5); q = q+.035*dec; l = .335+.02*dec
bas = .765+.012*dec; dans = lisse(.03, -.0, np.abs(q)-l)*lisse(bas+.012, bas-.012, v); prof = np.sqrt(np.clip(1-(q/l)**2, 0, 1))
tr = np.sin(2*np.pi*(y*3.1+np.abs(q)*3.2))*.5+.5; fil = np.sin(2*np.pi*(q*15))*.5+.5; soie = np.array([.235, .034, .020])*(.55+.45*tr[..., None]*.8+.25*fil[..., None])*(.72+.5*bruit(u, v, 16, 5, 1)[..., None]); soie = soie*(1-.45*lisse(.55, .85, bruit(u, v, 7, 3, 2))[..., None])+np.array([.20, .11, .07])*(.30*lisse(.55, .85, bruit(u, v, 7, 3, 2))[..., None])
ec = np.abs(((u*N*2)%1)-.5)*2; tete = lisse(.02, .10, v-.90-.030*ec**2)                     # dents arrondies du bord
use = lisse(.55, .9, bruit(u, v, 40, 14, 3)*.6+bruit(u, v, 90, 30, 4)*.4)*lisse(.90, .985, v); lq = np.array([.0125, .0095, .0085])*(.7+.7*bruit(u, v, 12, 6, 6)[..., None]); lq = lq*(1-use[..., None])+np.array([.070, .036, .018])*use[..., None]
omb = 1-.62*g(np.maximum(0, np.abs(q)-l), .07)*(1-dans)*lisse(bas+.05, bas-.02, v); trou = g(np.hypot(q*1.1, (v-bas-.005)*5.45), .085)*(1-dans)
C = lq*omb[..., None]*(1-.7*trou[..., None])*(1-dans[..., None])+soie*dans[..., None]*(.45+.55*prof[..., None]); h = dans*(.16*prof+.012*tr*prof)+(1-dans)*(.035*(1-tete)*0+.03*np.cos(2*np.pi*u*N*2)*.5)*lisse(.8, .9, v)-.03*trou; ru = (1-dans)*(.30+.22*bruit(u, v, 24, 10, 7)+.25*use)+dans*.86
ecrire('laque', C, h, ru, W/8.8, .62)
# cuissard : plaquettes de fer cousues sur la toile, mailles entre elles ; tuile de 6 x 8 cm
W, H = 384, 512; u, v = np.meshgrid((np.arange(W)+.5)/W, (np.arange(H)+.5)/H); x, y = u*6, v*8; r = np.floor(v*2).astype(int); a = (u*2+.5*(r%2))%1-.5; b = (v*2)%1-.5; dx, dy = np.abs(a)*3-1.02, np.abs(b)*4-1.42; d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0))+np.minimum(np.maximum(dx, dy), 0)-.18; pl = lisse(.02, -.03, d); bi = lisse(0, -.16, d)
m = .5; mx, my = (x/m)%1-.5, ((y/m)+.5*(np.floor(x/m)%2))%1-.5; an = np.hypot(mx, my*.95); an = g(an-.34, .10); C = np.array([.022, .022, .030])*(.6+.8*bruit(u, v, 48, 64, 8)[..., None]); C = C*(1-an[..., None])+np.array([.085, .078, .072])*an[..., None]*(.6+.6*bruit(u, v, 24, 32, 9)[..., None])
ro = lisse(.5, .8, bruit(u, v, 9, 12, 10)); fe = np.array([.050, .043, .040])*(.7+.6*bruit(u, v, 14, 18, 11)[..., None]); fe = fe*(1-ro[..., None])+np.array([.085, .040, .020])*ro[..., None]; C = C*(1-pl[..., None])*(1-.5*g(np.maximum(d, 0), .10)[..., None])+fe*pl[..., None]; ecrire('mailles', C, pl*bi*.11+(1-pl)*an*.035, (1-pl)*(.85-.35*an)+pl*(.42+.3*ro), W/6, .7)
