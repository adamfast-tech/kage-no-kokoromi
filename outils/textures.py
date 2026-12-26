# Prépare les matières du décor : photos libres de Poly Haven (CC0) recadrées, teintées et rangées en deux images par matière.
# Lancer : python textures.py <dossier des photos> <modeles/decor>   (liste des photos dans CREDITS.md ; noms <id>_diff_1k.jpg renommés p_<id>.jpg)
import sys, os, numpy as np
from PIL import Image
S, D = sys.argv[1], sys.argv[2]; os.makedirs(D, exist_ok=True)
lire = lambda f: np.asarray(Image.open(f"{S}/{f}.jpg").convert('RGB')).astype('f4')/255
lin = lambda c: np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4); srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.clip(c, 1e-7, None)**(1/2.4)-.055)
def ecrire(nom, a, q): Image.fromarray((np.clip(a, 0, 1)*255+.5).astype('u1')).save(f"{D}/{nom}.webp", quality=q, method=6); print(nom, a.shape, os.path.getsize(f"{D}/{nom}.webp")//1024, 'ko')
def matiere(nom, ident, retouche=None, taille=None, ao=.8):                 # couleur ; relief = normale (rouge, vert) + rugosité (bleu)
    c, n, r, o = lin(lire('p_'+ident)), lire(ident+'_nor_gl'), lire(ident+'_rough')[..., :1], lire(ident+'_ao')[..., :1]
    if retouche: c, r = retouche(c, r)
    c = c*(1-ao+ao*o); rel = np.dstack([n[..., :2], r]); c = srgb(c)
    if taille: f = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1)*255+.5).astype('u1')).resize(taille, Image.LANCZOS)).astype('f4')/255; c, rel = f(c), f(rel)
    ecrire(nom, c, 82); ecrire(nom+'_relief', rel, 80); print('   teinte moyenne', lin(c).mean((0, 1)).round(3), 'rugosité', rel[..., 2].mean().round(2))
def eclat(c, k): m = c.mean((0, 1), keepdims=True); return np.clip(m+(c-m)*k, 0, 1)
matiere('ecorce', 'japanese_cedar_bark', lambda c, r: (eclat(c, 1.35)*[1.25, 1.22, 1.24], r))
matiere('aiguilles', 'forrest_ground_03', lambda c, r: (eclat(c, 1.25)*[.62, .56, .52], r))
matiere('mousse', 'forrest_ground_01', lambda c, r: (eclat(c, 1.2)*[.46, .56, .42], r))
matiere('pierre', 'rock_01', lambda c, r: (eclat(c, 1.5)*[.98, 1.03, 1.08], r))
matiere('roche', 'mossy_rock', lambda c, r: (eclat(c, 1.1)*[.80, .86, .74], r))
def vermillon(c, r):                                    # la peinture bleue devient vermillon, le bois nu reste
    bleu = np.clip((c[..., 2]-c[..., 0]*.72)/.012, 0, 1)[..., None]; l = c.mean(-1, keepdims=True); l = l/l[bleu[..., 0] > .5].mean(); p = np.array([.40, .062, .026])*np.clip(.35+.65*l, .2, 1.9); bois = c*[.85, .80, .74]; return p*bleu+bois*(1-bleu), np.clip(r*(1-.12*bleu), 0, 1)
matiere('bois', 'wood_peeling_paint_weathered', vermillon)

# bruit raccordable : rouge = grandes taches, vert = taches moyennes, bleu = coulures verticales
def bruit(n, fx, fy, g):
    r = np.random.default_rng(g).random((fy, fx)); x = (np.arange(n)+.5)/n*fx; y = (np.arange(n)+.5)/n*fy; i, j = np.floor(x).astype(int), np.floor(y).astype(int); a, b = x-i, y-j; a, b = a*a*(3-2*a), (b*b*(3-2*b))[:, None]; g_ = lambda dj, di: r[np.ix_((j+dj)%fy, (i+di)%fx)]
    return (g_(0, 0)*(1-a)+g_(0, 1)*a)*(1-b)+(g_(1, 0)*(1-a)+g_(1, 1)*a)*b
f = lambda fx, fy, g: sum(bruit(256, fx*2**k, fy*2**k, g+k)*.5**k for k in range(5)); nm = lambda a: (a-a.min())/(a.max()-a.min())
ecrire('taches', np.dstack([nm(f(4, 4, 1)), nm(f(11, 11, 20)), nm(f(24, 3, 40))]), 90)

