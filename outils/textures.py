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

# armure : lamelles de fer laqué noir, lacées serré de cordons rouge sombre usés (dessin original) ; une répétition = 12 cm x 12 cm, 2 rangs
def armure():
    n = 512; u, v = np.meshgrid((np.arange(n)+.5)/n, (np.arange(n)+.5)/n); T = 12.; x, y = u*T, v*T; rang = np.floor(y/6); yy = y%6; x2 = x+rang*.5
    nb = 24; c = (x*nb/T)%1; cord = np.abs(c-.5)*2; ch = np.sqrt(np.clip(1-(cord/.86)**2, 0, 1)); tors = .5+.5*np.sin((yy*2.6+(c-.5)*1.5)*2*np.pi)
    lac = (yy < 4.35); plaque = ~lac; h = np.where(lac, .55+.40*ch*(.8+.2*tors), .30); e = np.abs(yy-4.35); lame = (x2*8/T)%1; rainure = np.exp(-((np.abs(lame-.5)-.5)/.05)**2); h = np.where(plaque, .34-.10*rainure+.10*np.clip((yy-5.5)/.5, 0, 1), h)
    d = 1.0/n; k = .055; gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*d)*k/1.; gy = (np.roll(h, 1, 0)-np.roll(h, -1, 0))/(2*d)*k; N = np.dstack([-gx, -gy, np.ones_like(h)]); N /= np.linalg.norm(N, axis=2, keepdims=True)
    t = nm(f(3, 3, 60)); t = np.asarray(Image.fromarray(t).resize((n, n))); s = nm(f(40, 5, 70)); s = np.asarray(Image.fromarray(s).resize((n, n)))
    cor = np.array([.155, .020, .014])*(.55+.75*ch*(.7+.3*tors))[..., None]*(.7+.6*s)[..., None]; fane = np.clip((t+.25*(s-.5)-.45)/.3, 0, 1)[..., None]*.55; cor = cor*(1-fane)+np.array([.085, .045, .032])*(.6+.5*ch)[..., None]*fane
    laq = np.array([.014, .013, .013])*(1+1.2*(s > .8))[..., None]; bord = np.clip((yy-5.75)/.2, 0, 1)*plaque; laq = laq*(1-bord[..., None]*.6)+np.array([.11, .085, .06])*bord[..., None]*.6; ombre = np.where(lac, np.clip(yy/.55, .25, 1), 1)*np.where(plaque, np.clip((yy-4.35)/.35+.35, 0, 1), 1)
    C = np.where(lac[..., None], cor, laq)*ombre[..., None]; R = np.where(lac, .82, .26+.25*s); ecrire('armure', srgb(C), 84); ecrire('armure_relief', np.dstack([N[..., 0]*.5+.5, N[..., 1]*.5+.5, R]), 90)
armure()
