# Fabrique modeles/equipement.glb : lames et gardes des deux sabres, fourreaux, brassards d'armure, râtelier. Plus leurs textures.
# Repère des armes : celui d'arme.py (cm, Y vers la pointe, tranchant vers +X, droite du porteur vers +Z). Cotes et teintes : source/equipement.json.
# python equipement.py <dossier modeles>   (Blender en Python : bpy, numpy)
import bpy, sys, os, json, struct, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ici = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ici)
from bras import n, ECART_G
SORTIE = sys.argv[1]; Q = json.load(open(ici+'/source/equipement.json')); D = np.load(ici+'/source/main_cc0.npz'); rng = np.random.default_rng(11)
lisse = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1)); gauss = lambda x, s: np.exp(-(np.asarray(x, float)/s)**2); uni = lambda a: a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def bruit(P, f=1., s=0):
    q = np.asarray(P, float)*f+s*17.31; i = np.floor(q).astype(np.int64); t = q-i; t = t*t*(3-2*t); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = ((i[..., 0]+a)*374761393+(i[..., 1]+b)*668265263+(i[..., 2]+c)*1442695041) & 0xffffffff; h = ((h^(h>>13))*1274126177) & 0xffffffff; h = ((h^(h>>16)) & 0xffffff)/0xffffff
                r = r+h*(t[..., 0] if a else 1-t[..., 0])*(t[..., 1] if b else 1-t[..., 1])*(t[..., 2] if c else 1-t[..., 2])
    return r

# ---------- pièces : chaque lot devient un objet du fichier ; son nom commence par sa matière ----------
LOTS = {}
def pose(lot, V, F, UV=None, C=(1, 1, 1), ru=.5, att=(0, 0, 0), bras=0., angle=40, lie=None):      # F : quadrilatères ou triangles ; C : teinte linéaire ; att : métal, mailles, toile ; bras : 0 main, 1 avant-bras, 2 bras
    V = np.asarray(V, float).reshape(-1, 3); F = np.asarray(F, int); T = F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); k = len(V); plein = lambda x, m: np.broadcast_to(np.asarray(x, float).reshape(-1, m) if np.ndim(x) else np.full((1, m), x), (k, m)).copy()
    LOTS.setdefault(lot, []).append(dict(V=V, T=T, U=np.zeros((k, 2)) if UV is None else np.asarray(UV, float), A=np.c_[plein(C, 3), plein(ru, 1), plein(att, 3), plein(bras, 1)], angle=angle, lie=lie)); return LOTS[lot][-1]
def grille(P, ferme=False):
    P = np.asarray(P, float); m, k = P.shape[:2]; i, j = np.meshgrid(np.arange(m-1), np.arange(k if ferme else k-1), indexing='ij'); a = i*k+j; b = i*k+(j+1)%k
    U = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[m//2], axis=0), axis=1))]; H = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, k//2], axis=0), axis=1))]
    return P.reshape(-1, 3), np.stack([a, a+k, b+k, b], -1).reshape(-1, 4), np.stack(np.broadcast_arrays(U[None, :], H[:, None]), -1).reshape(-1, 2)
def sens(V, F, dehors):                                   # retourne les faces si elles ne regardent pas du côté voulu (dehors : point intérieur ou direction par face)
    q = V[F]; nn = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]); d = np.sum(nn*(q.mean(1)-dehors if np.ndim(dehors) == 1 else dehors), 1).sum(); return F if d > 0 else F[:, ::-1]
def cordon(P, r, seg=7, ferme=False, plat=1.0, N=None):   # cordon qui suit la courbe P
    P = np.asarray(P, float); T = uni(np.roll(P, -1, 0)-np.roll(P, 1, 0)) if ferme else uni(np.gradient(P, axis=0)); u = np.asarray(N, float) if N is not None else None
    if u is None: u = np.zeros_like(P); u[0] = uni(np.cross(T[0], [.31, .52, .79]));
    if N is None:
        for i in range(1, len(P)): u[i] = uni(u[i-1]-T[i]*(u[i-1]@T[i]))
    u = uni(u-T*np.sum(u*T, 1, keepdims=True)); v = np.cross(T, u); a = np.arange(seg)*2*np.pi/seg; r = np.broadcast_to(r, (len(P),)); G = P[:, None]+(u[:, None]*np.cos(a)[None, :, None]*plat+v[:, None]*np.sin(a)[None, :, None])*r[:, None, None]
    if ferme: G = np.concatenate([G, G[:1]])
    V, F, U = grille(G, True)
    if not ferme: b = len(V); V = np.concatenate([V, P[:1]-T[:1]*r[0]*.6, P[-1:]+T[-1:]*r[-1]*.6]); U = np.concatenate([U, [[0, 0], [0, 0]]]); k = len(P)-1; F = np.concatenate([F, [[b, (j+1)%seg, j, b] for j in range(seg)], [[b+1, k*seg+j, k*seg+(j+1)%seg, b+1] for j in range(seg)]])
    c = np.repeat(P if not ferme else np.concatenate([P, P[:1]]), seg, 0); q = V[F[:, :3]]; nn = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]); m = F[:, 0] < len(c); s = np.sum(nn[m]*(q[m].mean(1)-c[F[m, 0]])); return V, F if s > 0 else F[:, ::-1], U
def plaque(P, N, ep, arr=.07):                            # plaque rigide : dessus P, arêtes arrondies, chant ; le dessous n'est jamais vu
    P, N = np.asarray(P, float), uni(np.asarray(N, float)); m, k = P.shape[:2]; G = np.pad(P, ((2, 2), (2, 2), (0, 0)), 'edge'); M = np.pad(N, ((2, 2), (2, 2), (0, 0)), 'edge'); o = np.zeros_like(G)
    e0 = np.pad(uni(P[0]-P[1]), ((2, 2), (0, 0)), 'edge'); e1 = np.pad(uni(P[-1]-P[-2]), ((2, 2), (0, 0)), 'edge'); f0 = np.pad(uni(P[:, 0]-P[:, 1]), ((2, 2), (0, 0)), 'edge'); f1 = np.pad(uni(P[:, -1]-P[:, -2]), ((2, 2), (0, 0)), 'edge'); o[:2] += e0; o[-2:] += e1; o[:, :2] += f0[:, None]; o[:, -2:] += f1[:, None]; o = np.where(np.linalg.norm(o, axis=-1, keepdims=True) > 0, uni(o), 0)
    i, j = np.meshgrid(np.arange(m+4), np.arange(k+4), indexing='ij'); d = np.minimum(np.minimum(i, m+3-i), np.minimum(j, k+3-j)); G = G+o*arr*np.where(d == 1, .8, np.where(d == 0, 1., 0))[..., None]-M*ep*np.where(d == 1, .35, np.where(d == 0, 1.1, 0))[..., None]
    V, F, U = grille(G); return V, sens(V, F, M.reshape(-1, 3)[F].mean(1)), U, np.where(d <= 1, 1., np.where(d == 2, .55, 0)).ravel()

# ---------- lames ----------
BAS = 1.2
def lame(nom, q):
    L, S, K0, gorge = q['longueur'], q['courbure'], q['pointe'], q['gorge']; ys = np.concatenate([np.linspace(0, L-K0, 100), np.linspace(L-K0, L, 27)[1:]]); V, U, dur = [], [], []
    for y in ys:
        t = y/L; w = q['largeur'][0]+(q['largeur'][1]-q['largeur'][0])*t; e = q['epaisseur'][0]+(q['epaisseur'][1]-q['epaisseur'][0])*t; c = S*4*t*(1-t); dos = c-w/2; k = max(0, (y-(L-K0))/K0); larg = w*(1-k**1.5); sh = min(w*.33, larg*.55); ep = e*(1-.93*k**1.6)
        g = gorge*float(lisse(1.6, 3.2, y)*(1-lisse(L-K0-4.2, L-K0-3.0, y))); f = lambda x: .60+.40*(x-.10)/(sh-.10)      # gorge : deux arêtes et un fond, creusés entre le dos et l'arête
        prof = [(0, 0), (.10, .60), (.10+(sh-.10)*.22, f(.10+(sh-.10)*.22)), (.10+(sh-.10)*.40, f(.10+(sh-.10)*.40)*(1-g)), (.10+(sh-.10)*.66, f(.10+(sh-.10)*.66)*(1-g)), (.10+(sh-.10)*.86, f(.10+(sh-.10)*.86)), (sh, 1.0), (sh+(larg-sh)*.34, .735), (sh+(larg-sh)*.70, .355), (larg, 0)]
        P = [(dos+a, y+BAS, b*ep) for a, b in prof]; V += P+[(a, b, -c_) for a, b, c_ in P[-2:0:-1]]; ps = [0, .10, .15, .19, .25, .30, .33, .33+.67*.34, .33+.67*.70, 1]; U += [(y/L, 1-p) for p in ps+ps[-2:0:-1]]
    k = 18; m = len(ys)-1; F = [(i*k+j, (i+1)*k+j, (i+1)*k+(j+1)%k, i*k+(j+1)%k) for i in range(m) for j in range(k)]; V = np.array(V); F = np.array(F); pose('lame_'+nom, V, sens(V, F, V.mean(0)), U, angle=9)
def ecrire(nom, A, q=92):
    from PIL import Image; Image.fromarray((np.clip(A[::-1], 0, 1)*255+.5).astype('u1')).save(f"{SORTIE}/{nom}.webp", quality=q, method=6)
def carte_lame(nom, q):                                   # rouge : brillance, vert : rugosité ; u le long, v du tranchant au dos (voir arme.py)
    L, KIS = q['longueur'], q['pointe']; W, H = 2048, 192; u, v = np.meshgrid((np.arange(W)+.5)/W, (np.arange(H)+.5)/H); y = u*L; Z = v*0; P = np.stack([y, Z, Z], -1); b = lambda f, s: bruit(P, f, s)-.5
    if q['trempe'] == 'droite': ligne = .165+.030*b(.10, 1)+.020*b(.9, 2)+.016*b(5.5, 3)
    else: ligne = .245+.17*(np.abs((y*.215+.55*bruit(P, .21, 4))%1*2-1)-.5)*(.65+.8*bruit(P, .13, 5))+.065*b(1.35, 6)+.045*b(4.2, 7)
    r = lisse(L-KIS-.4, L-.2, y); ligne = ligne*(1-r)+(.20+.75*r**3)*r; d = v-ligne; hamon = 1-lisse(-.035, .035, d+.018*(bruit(np.stack([y*9, v*30, Z], -1), 1, 4)-.5)); nioi = gauss(d, q['ecume']); reflet = gauss(d-.17, .07)*q['ombre']
    hada = bruit(np.stack([y*1.3+.8*bruit(np.stack([y*.8, v*4, Z], -1), 1, 9), v*26, Z], -1), 1, 5)-.5; dos = lisse(.655, .675, v); f0 = q['corps']+q['grain']*hada; f0 = f0*(1-hamon)+hamon*(q['fil']+.05*bruit(np.stack([y*6, v*40, Z], -1), 1, 6)); f0 = f0+nioi*.09+reflet*.12; f0 = f0*(1-dos)+dos*q['dos']
    ru = q['poli']+.05*hada; ru = ru*(1-hamon)+hamon*(q['poli']+.14); ru = ru+nioi*.07; ru = ru*(1-dos)+dos*max(.11, q['poli']-.09); pt = lisse(L-KIS-.06, L-KIS+.06, y); ru = ru*(1-pt)+np.maximum(ru, .30)*pt; f0 = f0+pt*.05
    ru = ru+(bruit(np.stack([y*.22, v*170, Z], -1), 1, 8) > .86)*.05+.10*lisse(.62, .9, bruit(np.stack([y*.5, v*3, Z], -1), 1, 12)); ecrire('lame_'+nom, np.stack([f0, ru, np.ones_like(u)], -1))

# ---------- gardes ----------
def garde(nom, contour, trous, ep, bord, loin=False):
    if loin: contour, trous, nom = contour[::3], [t[::2] for t in trous], nom+'_loin'
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = ep; c.bevel_depth = 0 if loin else .05; c.bevel_resolution = 1
    for P in [contour]+trous:
        s = c.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u = True
        for q, (a, b) in zip(s.points, P): q.co = (a, b, 0, 1)
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.calc_loop_triangles(); V = np.array([v.co[:] for v in m.vertices])[:, [0, 2, 1]]; F = np.array([t.vertices[:] for t in m.loop_triangles])[:, ::-1]; bpy.data.objects.remove(o)
    r = np.hypot(V[:, 0], V[:, 2]); R = np.hypot(*np.array(contour).T); a = np.arctan2(V[:, 2], V[:, 0]); ac = np.arctan2(np.array(contour)[:, 1], np.array(contour)[:, 0]); i = np.argsort(ac); rc = np.interp(a, ac[i], R[i], period=2*np.pi); V[:, 1] *= 1+bord*lisse(.89, .97, r/rc); V[:, 1] += (bruit(V, 2.3, 3)-.5)*.05*np.sign(V[:, 1]); pose('fer_'+nom, V, F, angle=45)
def gardes():
    A = np.linspace(0, 2*np.pi, 96, endpoint=False)
    # nuit : carré aux angles fondus, un croissant de lune le long de la soie
    p = 3.6; ca, sa = np.cos(A), np.sin(A); r = (np.abs(ca)**p+np.abs(sa)**p)**(-1/p); C = [(3.72*q*c, 3.50*q*s) for q, c, s in zip(r, ca, sa)]
    def lune(a0, demi, R, l): t = np.linspace(-1, 1, 22); g = a0+t*demi; ext = [(R*np.cos(x), R*np.sin(x)*.95) for x in g]; w = l*np.cos(t*np.pi/2)**.8+.03; return (ext+[((R-k)*np.cos(x), (R-k)*np.sin(x)*.95) for x, k in zip(g[::-1], w[::-1])])[::-1]
    for l in (0, 1): garde('nuit', C, [lune(.62, 1.05, 3.12, .78), lune(np.pi+.62, .34, 3.14, .40)], .20, .22, l)
    # givre : disque mince, rayons fins comme une fleur de gel
    C = [(3.70*(1+.012*np.cos(12*a))*np.cos(a), 3.58*(1+.012*np.cos(12*a))*np.sin(a)) for a in A]; T = []
    for k in range(12):
        a = (k+.5)*np.pi/6; e = lambda x: 1/np.hypot(np.cos(x)/2.58, np.sin(x)/2.02); d = .185 if k%2 else .205; t = np.linspace(-1, 1, 7); hors = [(3.24-.10*x*x*0+(.0 if k%2 else -.16)) for x in t]; g0 = [(h*np.cos(a+x*d), h*np.sin(a+x*d)) for x, h in zip(t, hors)]; g1 = [((e(a+x*d)+.12+.22*(1-x*x)*(k%2))*np.cos(a+x*d), (e(a+x*d)+.12+.22*(1-x*x)*(k%2))*np.sin(a+x*d)) for x in t[::-1]]; T.append((g0+g1)[::-1])
    for l in (0, 1): garde('givre', C, T, .135, .30, l)
    garde('aube', [(3.88*(1+.035*np.cos(4*a))*np.cos(a), 3.66*(1+.035*np.cos(4*a))*np.sin(a)) for a in A], [], .17, .28, True)
# poignée légère, pour le râtelier : mêmes dessins que celle d'arme.py, sans volume de tresse
def poignee():
    RX, RZ, QUART, PAS, HAUT, BASP = 1.88, 1.40, 2.64, 1.9, -1.6, -25.95; al = np.linspace(0, 2*np.pi, 801); pt = np.stack([RX*np.cos(al), RZ*np.sin(al)], 1); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pt, axis=0), axis=1))]; s /= s[-1]; ang = np.interp(np.linspace(0, 1, 21), s, al); ys = np.linspace(HAUT, BASP, 7)
    G = np.array([[(RX*(1-.055*np.sin(np.pi*(y-HAUT)/(BASP-HAUT)))*np.cos(a), y, RZ*(1-.055*np.sin(np.pi*(y-HAUT)/(BASP-HAUT)))*np.sin(a)) for a in ang] for y in ys]); V, F, _ = grille(G); U = np.array([(k/20, (HAUT-y)/(2*PAS)) for y in ys for k in range(21)]); pose('tresse_loin', V, sens(V, F, V.mean(0)), U, angle=80)
    for y0, y1, bout in ((-1.72, -.44, 0), (-27.5, -25.82, 1)): prof = [(.4, y0-.05), (.97, y0+.25 if bout else y0), (1.03, (y0+y1)/2), (1.0, y1), (.4, y1)]; a = np.linspace(0, 2*np.pi, 21)[:-1]; G = np.array([[(1.96*k*np.cos(x), y, 1.46*k*np.sin(x)) for x in a] for k, y in prof]); V, F, U = grille(G, True); pose('fer_loin', V, sens(V, F, V.mean(0)), U, angle=40)

# ---------- fourreaux : ils suivent la courbe de la lame ; la gueule en corne, le cordon noué au bouton ----------
def fourreau(nom, q, f):
    L, S = q['longueur'], q['courbure']; ys = np.r_[.50, .50, .75, BAS+1.6, BAS+1.75, np.linspace(5, L-3, 13), L+.4, L+1.6, L+2.3, L+2.6, L+2.6]; A = np.linspace(0, 2*np.pi, 20, endpoint=False); G = []
    for i, y in enumerate(ys):
        t = np.clip((y-BAS)/L, 0, 1.04); w = q['largeur'][0]+(q['largeur'][1]-q['largeur'][0])*t; rx, rz = w/2+.52, .92+.36*(1-t)+.10; c = S*4*t*(1-t); k = 1.
        if i < 4: k = 1.035
        k = [.45, .97, 1.035, 1.035, 1.0][i] if i < 5 else k
        if y > L+.2: k = np.sqrt(max(0, 1-((y-(L+.2))/2.45)**2.6))*.97+.03
        if i == len(ys)-1: k = .02
        G.append(np.stack([c+rx*k*np.sign(np.cos(A))*np.abs(np.cos(A))**.92, np.full(20, y), rz*k*np.sin(A)], 1))
    V, F, U = grille(np.array(G), True); y = V[:, 1]; corne = (y < BAS+1.65) | (y > L+.3); us = lisse(.62, .85, bruit(V, .55, 3))*.5+gauss(y-(BAS+2.2), .7)*.5; C = np.where(corne[:, None], np.array([.035, .030, .026]), np.array(f['laque'])*(1+.35*(bruit(V, .22, 4)-.5))[:, None]); C = C*(1-.35*us[:, None])+np.array(f['usure'])*.35*us[:, None]; ru = np.where(corne, .34, f['mat']+.12*us)
    c0 = np.repeat([(S*4*np.clip((v-BAS)/L, 0, 1)*(1-np.clip((v-BAS)/L, 0, 1)), v, 0) for v in ys], 20, 0); pose('laque_'+nom, V, F if np.sum(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])*(V[F].mean(1)-c0[F].mean(1))) > 0 else F[:, ::-1], U, C, ru, angle=35)
    # bouton (kurigata), sept tours de cordon, un nœud plat, deux brins qui pendent. Posé sur le râtelier, le bas est du côté du dos : -X
    de = len(LOTS['laque_'+nom]); yb = 15.5; tb = (yb-BAS)/L; cx = S*4*tb*(1-tb); w = q['largeur'][0]+(q['largeur'][1]-q['largeur'][0])*tb; rx, rz = w/2+.52, 1.02+.36*(1-tb); t = np.linspace(0, np.pi, 9); P = np.stack([np.full(9, cx+.2), yb+1.35*np.cos(t), rz-.12+.80*np.sin(t)], 1); V, F, U = cordon(P, .36, 8, plat=1.6, N=np.tile([1., 0, 0], (9, 1))); pose('laque_'+nom, V, F, U, (.035, .030, .026), .34, angle=60)
    so, sr = np.array(f['cordon']), .23; a = np.linspace(0, 2*np.pi*6, 72); y = yb+1.9+a/(2*np.pi)*.47; k = 1.0; P = np.stack([cx+(rx+sr*.8)*np.cos(a), y, (rz+sr*.8)*np.sin(a)], 1); V, F, U = cordon(P, sr, 4); c = so*(.75+.5*bruit(V, 2.2, 5))[:, None]; pose('laque_'+nom, V, F, U, c, .93, angle=80)
    for k, (l, dy, dz) in enumerate(((15.5, .6, .5), (12.8, 2.0, -.3))):
        t = np.linspace(0, 1, 13); P = np.stack([cx-rx*.2-(rx*.8+.3)*lisse(0, .2, t)-l*np.maximum(0, t-.12), yb+3.2+dy*np.sin(t*2.6+k)+.35*np.sin(t*9+k*2)*t, rz+.45+dz*t*.8-(.5+.5*k)*lisse(.12, .5, t)*rz*.7+.22*np.sin(t*7+k)*t], 1); V, F, U = cordon(P, sr*(1+.5*lisse(.90, .97, t)), 4); pose('laque_'+nom, V, F, U, so*(.75+.5*bruit(V, 2.2, 6))[:, None]*(1-.35*lisse(.93, .97, np.r_[np.repeat(t, 4), 0, 1]))[:, None], .93, angle=80)
    P = np.stack([cx+.1+1.05*np.cos(np.linspace(0, 2*np.pi, 17)[:-1]), yb+3.2+.62*np.sin(2*np.linspace(0, 2*np.pi, 17)[:-1]), np.full(16, rz+.52)], 1); V, F, U = cordon(P, sr*1.05, 4, True); pose('laque_'+nom, V, F, U, so*(.75+.5*bruit(V, 2.2, 7))[:, None], .93, angle=80)
    for x in LOTS['laque_'+nom][de:]: x['V'][:, 2] *= -1; x['T'] = x['T'][:, ::-1]                      # du côté que l'on voit, poignée à gauche

# ---------- brassard : plaque du dos de la main, mailles sur le poignet, lattes laquées sur l'avant-bras, toile dessous ----------
B0 = Q['brassard']; NOMS = [str(x) for x in D['noms']]; IX = {k: i for i, k in enumerate(NOMS)}; os_ = lambda b, x: D['Rm'][IX[b]]@x+D['Tm'][IX[b]]; art = lambda f, j: os_(f'finger{f}-{j}.R', D['tete'][IX[f'finger{f}-{j}.R']].astype(float))
def lire(f, nom):                                         # un objet d'arme.glb, en cm
    b = open(f, 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20+k]); d = b[28+k:]; nd = next(x for x in J['nodes'] if x.get('name') == nom); p = J['meshes'][nd['mesh']]['primitives'][0]; ty = {5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4'}
    def acc(i, m): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = np.dtype(ty[a['componentType']]); s = v.get('byteStride') or t.itemsize*m; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); return np.stack([np.frombuffer(d, t, 1, o+q*s+c*t.itemsize)[0] for q in range(a['count']) for c in range(m)]).reshape(-1, m) if s != t.itemsize*m else np.frombuffer(d, t, a['count']*m, o).reshape(-1, m)
    return (acc(p['attributes']['POSITION'], 3)/32767*np.array(nd['scale'])+np.array(nd['translation']))*100, acc(p['indices'], 1).reshape(-1, 3).astype(int)
def brassard(cote, fin=True):
    s = 1 if cote == 'droite' else -1; mir = lambda V: np.asarray(V)*[1, 1, s]+[0, 0 if s > 0 else ECART_G, 0]; lot = ('kote_' if fin else 'koteloin_')+cote; net = fin; dv = lambda n_, m_: n_ if net else m_
    def met(V, F, U, C, ru, att=(0, 0, 0), bras=0., angle=40): F = np.asarray(F); pose(lot, mir(V), F if s > 0 else F[:, ::-1], U, C, ru, att, bras, angle)
    Vp, Fp = lire(f'{SORTIE}/arme.glb', 'peau_droite'); peau = BVHTree.FromPolygons([tuple(v) for v in Vp], [tuple(int(x) for x in f) for f in Fp]); W = D['poignet'].astype(float); ax = n(D['coude']-D['poignet']); K = {f: art(f, 1) for f in (2, 3, 4, 5)}
    dos = n(np.cross(K[2]-K[5], K[3]-W)); dos = dos*np.sign(dos[2]); laq, ecl, lac, toi = (np.array(B0[k]) for k in ('laque', 'eclat', 'lacet', 'toile'))
    teinte = lambda V, bord, g=0: laq*(1+.5*(bruit(V, .7, 21)-.5))[:, None]*(1-(u := np.clip(bord*lisse(.36, .74, bruit(V, 1.9, 22)+.18*bruit(V, 6, 23)), 0, 1))[:, None])+ecl*u[:, None]
    # --- dos de la main : une seule tôle bombée, moulée sur les tendons, bord roulé, trois traînées de brume repoussées
    mi = (K[2]+K[5])/2; lon = n(mi-W-dos*((mi-W)@dos)); lat = n(np.cross(dos, lon)); a2, a5 = (K[2]-W)@lat, (K[5]-W)@lat; sg = np.sign(a2-a5); m, k = dv(33, 9), dv(19, 9); uu, vv = np.meshgrid(np.linspace(-1, 1, k), np.linspace(0, 1, m)); ctr = (a2+a5)/2; L1 = lambda u: np.interp(u*sg, [-1, -.4, .3, 1], [(K[f]-W)@lon for f in (5, 4, 3, 2)])
    demi = abs(a2-a5)/2; larg = demi*(.80+.34*lisse(0, .75, vv))+.55; x = ctr+uu*larg; fin = L1(uu)+.05+.16*np.cos(uu*3*np.pi)-1.05*np.abs(uu)**4; deb = 2.15+.55*np.abs(uu)**2.2; y = deb+(fin-deb)*vv; coin = (np.abs(uu)**6)*((1-vv)**5*1.1-vv**6*.6); y = y+coin
    base = W+lon*y[..., None]+lat*x[..., None]; h = np.full(x.shape, np.nan)
    for i in np.ndindex(x.shape):
        q = peau.ray_cast(Vector(base[i]+dos*9), Vector(-dos), 14)
        if q[0] is not None: h[i] = 9-q[3]
    ok = ~np.isnan(h); ho = h.copy(); vi, vj = np.nonzero(ok)
    for i, j in zip(*np.nonzero(~ok)): q = np.hypot(x[vi, vj]-x[i, j], y[vi, vj]-y[i, j]); z = q.argmin(); ho[i, j] = h[vi[z], vj[z]]-.45*q[z]      # dans le vide, la tôle suit le bord de la main au lieu de se dresser
    X = lambda a, b: np.stack([np.ones_like(a), a, b, a*a, a*b, b*b, a**3, a*a*b, a*b*b, b**3], -1); a, b = x/4, (y-5)/4; co = np.linalg.lstsq(X(a.ravel(), b.ravel()), ho.ravel(), rcond=None)[0]; H = X(a, b)@co; jeu = np.nanmax(np.where(np.isnan(h), -9, h)-H); H = H+jeu*.72+.26; H = np.maximum(H, np.where(np.isnan(h), -9, h)+.20)
    for _ in range(3): c = np.pad(H, 1, 'edge'); H = np.maximum(H*.5+.125*(c[2:, 1:-1]+c[:-2, 1:-1]+c[1:-1, 2:]+c[1:-1, :-2]), np.where(np.isnan(h), -9, h)+.18)
    print(cote, 'plaque : jeu', round(float(jeu), 2), 'écart peau min', round(float(np.nanmin(H-h)), 2), 'max', round(float(np.nanmax(H-h)), 2), 'sans peau', int((~ok).sum()))
    rel = sum(.20*gauss((vv-c0-.07*np.sin(uu*2.6+f))*(L1(0)-2.2), .30)*lisse(-l, -l+.35, uu*sg-d)*lisse(l, l-.45, uu*sg-d) for c0, f, l, d in ((.40, .3, .62, -.08), (.58, 1.7, .52, .16), (.74, .9, .40, -.20))); r = np.minimum(1-np.abs(uu), np.minimum(vv, 1-vv)*1.5); H = H+rel+.13*lisse(.14, .07, r)
    G = W+lon*y[..., None]+lat*x[..., None]+dos*H[..., None]; Ng = uni(np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1))); Ng = Ng*np.sign((Ng@dos).mean()); V, F, U, bo = plaque(G, Ng, .17); rl = np.pad(rel, 2, 'edge').ravel(); met(V, F, U, teinte(V, np.clip(bo+rl*4+.25*np.pad(lisse(.13, .02, r), 2, 'edge').ravel(), 0, 1)), .26+.16*bruit(V, 1.3, 24)+.12*bo)
    # rivets à tête ronde et lacets qui tiennent la plaque sur la toile
    def rivet(p, nn, r=.19): t = np.linspace(0, np.pi/2, 3); an = np.arange(7)*2*np.pi/6; u = uni(np.cross(nn, [.3, .5, .8])); w = np.cross(nn, u); g = np.array([[p+(u*np.cos(q)+w*np.sin(q))*r*np.cos(z)+nn*r*.62*np.sin(z) for q in an] for z in t]); V, F, U = grille(g); return V, sens(V, F, p-nn*.4), U
    for i, j in ((3, 3), (3, -4), (-4, 3), (-4, -4)): V, F, U = rivet(G[i, j]+Ng[i, j]*.01, Ng[i, j]); met(V, F, U, (.20, .125, .050), .42, (1, 0, 0), 0)
    # --- mailles : du bord de la plaque à la manchette, elles suivent le poignet
    def surface(p, d, e, defaut):                          # point posé sur la peau, vu de l'extérieur
        q = peau.ray_cast(Vector(p+d*8), Vector(-d), 12); return (np.array(q[0]) if q[0] is not None else p+d*defaut)+d*e
    e1 = np.cross(dos-ax*(dos@ax), ax); e1 = n(e1); d1 = n(dos-ax*(dos@ax)); rang = dv(9, 4); col = dv(13, 6); M = np.zeros((rang, col, 3))
    for i in range(rang):
        t = i/(rang-1); si = 3.4*(1-t)-2.6*t                   # +3,4 cm côté main, -2,6 cm côté avant-bras
        for j in range(col):
            th = (j/(col-1)*2-1)*(1.12+.10*t); w0 = lisse(1.4, -1.2, si); av = lon*(1-w0)-ax*w0; dd = n((dos*(1-w0)+d1*w0)*np.cos(th)+(lat*(1-w0)+e1*np.sign(e1@lat)*w0)*np.sin(th)); M[i, j] = surface(W+(lon*max(si, 0)+ax*max(-si, 0)), dd, .16, 2.6)
    for _ in range(2): c = np.pad(M, ((1, 1), (1, 1), (0, 0)), 'edge'); M = M*.6+.1*(c[2:, 1:-1]+c[:-2, 1:-1]+c[1:-1, 2:]+c[1:-1, :-2])
    V, F, U = grille(M); c = M.mean((0, 1))-dos*3; met(V, sens(V, F, c), U, (.115, .108, .104), .46, (1, 1, 0), np.repeat(lisse(3.0, -2.2, 3.4*(1-np.linspace(0, 1, rang))-2.6*np.linspace(0, 1, rang)), col), 80)
    # --- avant-bras : profil mesuré sur la peau, puis toile serrée, mailles, lattes
    A = np.linspace(0, 2*np.pi, 48, endpoint=False); Sg = np.linspace(-.4, 24.4, 40); Pb = BVHTree.FromPolygons([tuple(map(float, v)) for v in D['posee']], [tuple(map(int, f)) for f in D['faces']]); R = np.full((len(Sg), 48), np.nan); rad = lambda th: d1*np.cos(th)+e1*np.sin(th)
    for i, q in enumerate(Sg):
        for j, th in enumerate(A): z = Pb.ray_cast(Vector(W+ax*q+rad(th)*14), Vector(-rad(th)), 14); R[i, j] = 14-z[3] if z[0] is not None else np.nan
    for i in range(len(Sg)): g = np.isnan(R[i]); R[i] = np.interp(A, A[~g], R[i][~g], period=2*np.pi) if (~g).sum() > 6 else np.nan
    for j in range(48): g = np.isnan(R[:, j]); R[:, j] = np.interp(Sg, Sg[~g], R[~g, j])
    for _ in range(4): R = R*.4+.15*(np.roll(R, 1, 1)+np.roll(R, -1, 1))+.15*(np.pad(R, ((1, 0), (0, 0)), 'edge')[:-1]+np.pad(R, ((0, 1), (0, 0)), 'edge')[1:])
    def r_(q, th): i = np.clip(np.interp(q, Sg, np.arange(len(Sg))), 0, len(Sg)-1.001); j = (np.asarray(th)/(2*np.pi)*48) % 48; i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int) % 48; a, b = i-i0, j-np.floor(j); return (R[i0, j0]*(1-b)+R[i0, (j0+1) % 48]*b)*(1-a)+(R[i0+1, j0]*(1-b)+R[i0+1, (j0+1) % 48]*b)*a
    pt = lambda q, th, e: W+ax*np.asarray(q)[..., None]+(d1*np.cos(th)[..., None]+e1*np.sin(th)[..., None])*np.asarray(r_(q, th)+e)[..., None]; mg = B0['marge']
    q = np.r_[-.15, -.35, -.30, 0, .35, .8, np.linspace(1.9, 19.4, dv(10, 4)), 21, 22.4, 23.7]; NT = dv(32, 14); th = np.linspace(0, 2*np.pi, NT+1)[:-1]; qq, tt = np.meshgrid(q, th, indexing='ij'); bouffe = lisse(18.8, 23.2, qq); pl = np.sin(tt*9+1.3*np.sin(tt*2)+qq*.4); e = mg+.10*(bruit(np.stack([np.cos(tt)*2, np.sin(tt)*2, qq*.9], -1), 1, 31)-.5)*2*lisse(1, 3, qq)+.16*gauss(qq-.35, .45)-.14*gauss(qq-1.4, .4); G = pt(qq, tt, e); c = W+ax*qq[..., None]; rr = np.linalg.norm(G-c, axis=-1, keepdims=True); but = 6.95+.30*pl*bouffe; G = c+(G-c)/rr*(rr*(1-bouffe[..., None])+(but if net else 5.2+.25*pl)[..., None]*bouffe[..., None]); G[0] = c[0]+(G[0]-c[0])*.95
    V, F, U = grille(G, True); cb = np.repeat(W+ax*q[:, None], NT, 0); f_ = V[F]; nn = np.cross(f_[:, 1]-f_[:, 0], f_[:, 2]-f_[:, 0]); F = F if np.sum(nn*(f_.mean(1)-cb[F].mean(1))) > 0 else F[:, ::-1]; hem = gauss(qq-.35, .5).ravel(); C = toi*(1+.55*(bruit(V, .8, 32)-.5)+.3*(bruit(V, 3.1, 33)-.5))[:, None]*(1-.35*hem[:, None])+np.array([.012, .011, .011])*hem[:, None]; met(V, F, U, C, .92, (0, 0, 1), 1+lisse(16.5, 23.5, qq.ravel()), 80)
    # mailles entre les lattes, tout autour
    q2, t2 = np.meshgrid(np.linspace(1.5, 18.6, dv(9, 3)), np.linspace(0, 2*np.pi, dv(29, 13)), indexing='ij'); G = pt(q2, t2, mg+.10+0*q2); V, F, U = grille(G); f_ = V[F]; nn = np.cross(f_[:, 1]-f_[:, 0], f_[:, 2]-f_[:, 0]); cb = (W+ax*q2[..., None]).reshape(-1, 3); F = F if np.sum(nn*(f_.mean(1)-cb[F].mean(1))) > 0 else F[:, ::-1]; met(V, F, U, (.115, .108, .104), .46, (1, 1, 0), 1+lisse(16.5, 23.5, q2.ravel()), 80)
    # lattes tout autour du bras (tsutsu-gote) : en garde, l'œil voit le dessous du bras. Fer laqué, bouts arrondis, légère nervure ; les lacets passent par-dessus
    NL = B0['lattes']; pas = 2*np.pi/NL; trous = []
    for i in range(NL):
        t0 = i*pas; ec = (.5-.5*np.cos(t0))**2; a0, a1 = B0['latte'][0]-.2+.25*(i%2), B0['latte'][1]-2.4*ec; g, w = np.meshgrid(dv(np.r_[0, .06, .28, .5, .72, .94, 1], np.r_[0, .5, 1]), np.linspace(-1, 1, dv(5, 3)), indexing='ij'); bout = .55*w**2*(1-2*g)*(np.abs(g-.5) > .47); q3 = a0+(a1-a0)*g+bout; lw = B0['demi'][0]+(B0['demi'][1]-B0['demi'][0])*g; mid = r_(q3, np.full(q3.shape, t0)); ang = t0+w*lw/(mid+mg)
        e3 = mg+.30+.10*(1-w**2)+.05*gauss(w, .22); base_ = pt(q3, np.full(q3.shape, t0), e3-.0); tg = -d1*np.sin(t0)+e1*np.cos(t0); nr = rad(t0); G = base_+tg*(w*lw)[..., None]-nr*(w**2*.16)[..., None]; Ng = uni(nr+tg*(w*.32)[..., None]); V, F, U, bo = plaque(G, Ng, B0['epaisseur'], .05); met(V, F, U, teinte(V+i*7, bo), .25+.17*bruit(V, 1.1, 25)+.14*bo, bras=1)
        for z in (a0+1.25, a1-1.6): c0 = pt(np.array(z), np.array(t0), np.array(mg+.42)); trous.append((i, z, c0, tg, nr))
        for z in (a0+.5, a1-.5) if net else (): c0 = pt(np.array(z), np.array(t0), np.array(mg+.40)); V, F, U = rivet(c0, nr, .12); met(V, F, U, (.20, .125, .050), .42, (1, 0, 0), 1)
    # lacets : une croix à chaque attache, un cordon qui court d'une latte à l'autre
    for z in range(2):
        L_ = trous[z::2]
        for (_, _, c0, tg, nr) in L_:
            for sg_ in (1, -1): t = np.linspace(-1, 1, dv(5, 3)); P = c0+(tg*.42+ax*.36*sg_)*t[:, None]+nr*(.10*(1-t**2)+(.05 if sg_ > 0 else 0))[:, None]; V, F, U = cordon(P, .115, dv(4, 3), plat=.8, N=np.tile(nr, (len(t), 1))); met(V, F, U, lac*(.7+.6*bruit(V, 3, 26))[:, None], .90, bras=1, angle=80)
        for a, b in zip(L_, L_[1:]+L_[:1]) if net else (): t = np.linspace(0, 1, 4)[:, None]; P = a[2]+a[3]*.42*(1-0*t)*(1-t)+(b[2]-a[2]-b[3]*.42)*t+(a[4]+b[4])/2*(-.20*np.sin(np.pi*t)); V, F, U = cordon(P, .10, 4); met(V, F, U, lac*(.7+.6*bruit(V, 3, 27))[:, None], .90, bras=1, angle=80)
    # manchette nouée au poignet, et passant du majeur
    t = np.linspace(0, 2*np.pi, dv(29, 13))[:-1]
    for z in (1.15, 1.55): P = pt(np.full(len(t), z), t, np.full(len(t), mg+.12)+.02*np.sin(t*5)); V, F, U = cordon(P, .15, dv(5, 3), True); met(V, F, U, lac*(.7+.6*bruit(V, 3, 28))[:, None], .90, bras=1, angle=80)
    b1, b2 = art(3, 1), art(3, 2); d = n(b2-b1); c0 = b1+(b2-b1)*.40; u = n(np.cross(d, [0, 1, 0])); w = np.cross(d, u); P = []
    for a in t: v = u*np.cos(a)+w*np.sin(a); z = peau.ray_cast(Vector(c0+v*3), Vector(-v), 3); P.append(c0+v*(3-z[3]+.05 if z[0] is not None and z[3] > 1.2 else .98))
    P = np.array(P); P = (P+np.roll(P, 1, 0)+np.roll(P, -1, 0))/3; V, F, U = cordon(P, .13, dv(6, 3), True, plat=1.2); met(V, F, U, lac*(.7+.6*bruit(V, 3, 29))[:, None], .90, angle=80); j = int(np.argmin(np.linalg.norm(G_dos := (W+lon*y[..., None]+lat*x[..., None]+dos*H[..., None])[-1]-c0, axis=1))); a = (W+lon*y[..., None]+lat*x[..., None]+dos*H[..., None])[-2, j]; p1 = P[np.argmax((P-c0)@dos)]; t = np.linspace(0, 1, 6)[:, None]
    for o in (-.28, .28): Z = a+lat*o+dos*.06+(p1-a-lat*o*.4)*t+dos*(.12*np.sin(np.pi*t)); V, F, U = cordon(Z, .11, 5); met(V, F, U, lac*(.7+.6*bruit(V, 3, 30))[:, None], .90, angle=80)
def carte_mailles():                                      # anneaux de fer reliés par des ovales, tuile de 2,4 cm : relief (rouge, vert) et hauteur (bleu)
    N = 256; g = (np.arange(N)+.5)/N*4; x, y = np.meshgrid(g, g); h = np.zeros((N, N))
    for dx, dy in ((0, 0), (.5, .5)): a, b = (x+dx) % 1-.5, (y+dy) % 1-.5; h = np.maximum(h, np.sqrt(np.clip(1-((np.hypot(a, b)-.315)/.085)**2, 0, 1))*(.72 if dx else .60)+.10*(dx > 0)*(np.abs(np.hypot(a, b)-.315) < .085))
    k = 9.; gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k/2; gy = (np.roll(h, 1, 0)-np.roll(h, -1, 0))*k/2; M = np.stack([-gx, -gy, np.ones_like(h)], -1); M /= np.linalg.norm(M, axis=-1, keepdims=True); ecrire('kusari', np.dstack([M[..., :2]*.5+.5, h]), 90)

# ---------- râtelier : deux poteaux, trois étages d'appuis courbes, une tablette, un petit toit de planches ----------
def bloc(lot, c, t, R=None, arr=.35, sub=(1, 1, 1), f=None):   # poutre aux arêtes abattues ; c : centre, t : tailles, cm
    V, F, U, dec = [], [], [], 0
    for a in range(3):
        for s in (1, -1):
            b, d = [q for q in range(3) if q != a]; nb, nd = sub[b]+2, sub[d]+2; pb = np.r_[-1, np.linspace(-1+2*arr/t[b], 1-2*arr/t[b], nb-1), 1]; pd = np.r_[-1, np.linspace(-1+2*arr/t[d], 1-2*arr/t[d], nd-1), 1]; g = np.zeros((len(pb), len(pd), 3)); g[..., b] = pb[:, None]*t[b]/2; g[..., d] = pd[None]*t[d]/2; e = (np.abs(pb)[:, None] > .9999) | (np.abs(pd)[None] > .9999); g[..., a] = s*(t[a]/2-arr*.42*e); v, q, _ = grille(g); q = sens(v, q, np.zeros(3)); V.append(v); F.append(q+dec); dec += len(v); lg = int(np.argmax(t)); o = [x for x in range(3) if x != a]; ul, uw = (o if o[0] == lg else o[::-1]); U.append(np.stack([v[:, uw]/76.2+.37*a+c[0]*.013, v[:, ul]/76.2+c[1]*.011], 1))
    V = np.concatenate(V); V = V if f is None else f(V); V = V if R is None else V@np.asarray(R).T; pose(lot, V+np.array(c), np.concatenate(F), np.concatenate(U), angle=28)
def ratelier():                                           # repère : X vers la droite de celui qui regarde, Y en haut, Z vers lui ; cm, sol à 0 ; les sabres ont la poignée à gauche
    q = Q['ratelier']; x0, x1 = q['appuis']; mi = (x0+x1)/2; rx = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); lot = 'vieux_ratelier'
    for x in (x0, x1):
        sx = 1 if x > mi else -1; bloc(lot, (x-mi, q['poteau']/2-9, -6), (6.2, q['poteau']+18, 5.4), sub=(1, 8, 1), f=lambda V: V+np.stack([0*V[:, 0], 0*V[:, 0], .9*np.cos(V[:, 1]/q['poteau']*np.pi)], 1)); bloc(lot, (x-mi, 3.5, -4), (7.4, 9, 46), arr=.6, sub=(1, 1, 5), f=lambda V: V*np.stack([1+0*V[:, 0], 1-.35*lisse(8, 23, np.abs(V[:, 2])), 1+0*V[:, 0]], 1))
        for h in q['hauteurs']:                           # appui : une console qui remonte en crochet
            t = np.linspace(0, 1, 11); k = 4; z = -4+15.*t; y = h-3.0+np.where(t < .5, 0, 0)+4.6*lisse(.70, 1.0, t)+2.2*lisse(.26, .0, t); e = 3.4-1.1*t+.9*lisse(.35, .0, t); G = np.array([[[sx*0+a*1.5, y_+b*e_/2-(e_/2-1.7), z_] for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))] for y_, z_, e_ in zip(y, z, e)]); V = []; F = []
            for j in range(4): v, f, _ = grille(np.stack([G[:, j], G[:, (j+1) % 4]], 1)); F.append(f+len(V)*22); V.append(v)
            v = np.concatenate(V); f = np.concatenate(F); v = np.concatenate([v, G[-1]]); f = np.concatenate([f, [[88, 89, 90, 91]]]); m = np.repeat(G.mean(1), 2, 0); cb = np.concatenate([np.tile(m, (4, 1)), np.tile(G[-1].mean(0)-[0, 0, 1], (4, 1))]); a_ = v[f]; nn = np.cross(a_[:, 1]-a_[:, 0], a_[:, 2]-a_[:, 0]); s_ = np.sum(nn*(a_.mean(1)-cb[f].mean(1)), 1) > 0; f = np.where(s_[:, None], f, f[:, ::-1]); pose(lot, v+[x-mi, 0, 0], f, np.stack([v[:, 1]/76, v[:, 2]/76+x*.01], 1), angle=50)
    lg = x1-x0; bloc(lot, (0, q['poteau']-9, -6), (lg+30, 7.5, 4.0), sub=(6, 1, 1)); bloc(lot, (62, q['poteau']-9, -6), (54, 6.4, 3.4), sub=(3, 1, 1)); bloc(lot, (0, 22, -6), (lg+14, 6, 3.6), sub=(4, 1, 1)); bloc(lot, (0, q['tablette']-1.4, 3), (lg+26, 2.8, 25), sub=(5, 1, 3)); [bloc(lot, (s*(lg/2), q['tablette']-6.6, 2), (4.2, 7.4, 21), sub=(1, 1, 2)) for s in (1, -1)]
    # toit : deux pans de planches qui se recouvrent, un faîtage
    a = .50; h = q['poteau']+6
    for s in (1, -1):
        for k in range(3): z = 7+k*12.5; c = np.array([9, h+9.5-np.sin(a)*z+(2-k)*-.9+1.4, -6+s*np.cos(a)*z]); bloc('bois_toit', c, (lg+100+(k%2)*1.5, 1.7, 15.5), rx(s*a+s*.05), .25, (8, 1, 1), f=lambda V, k=k: V+np.stack([0*V[:, 0], .5*(bruit(np.c_[V[:, 0]*.05, V[:, :1]*0+k*3+s, V[:, 2:]*.1], 1, 41)-.5), 0*V[:, 0]], 1))
    bloc('bois_toit', (9, h+11.6, -6), (lg+106, 5, 7), arr=.8, sub=(8, 1, 1)); [bloc(lot, (s*lg/2, h+2.5, -6), (4.4, 12, 46), sub=(1, 1, 3), f=lambda V: V*np.stack([1+0*V[:, 0], 1-.55*lisse(5, 23, np.abs(V[:, 2])), 1+0*V[:, 0]], 1)) for s in (1, -1)]

# ---------- ombre des creux, calculée d'avance ----------
def ombres(portee=6.):
    for l, P in LOTS.items():
        if l.split('_')[0] in ('lame', 'vieux', 'bois'): continue
        T, S, d = [], [], 0; extra = [lire(f'{SORTIE}/arme.glb', 'peau_'+l.split('_')[1]), lire(f'{SORTIE}/arme.glb', 'tresse')] if l.startswith('kote_') else []
        for V, F in [(p['V'], p['T']) for p in P]+extra: S += [tuple(v) for v in V]; T += [tuple(int(x)+d for x in f) for f in F]; d += len(V)
        b = BVHTree.FromPolygons(S, T); k = 26 if l.startswith('kote') else 16; i = np.arange(k)+.5; ph = i*2.39996; r = np.sqrt(i/k); ray = np.stack([r*np.cos(ph), r*np.sin(ph), np.sqrt(1-i/k)], 1)
        for p in P:
            a, q, c = (p['V'][p['T'][:, j]] for j in range(3)); nn = np.cross(q-a, c-a); N = np.zeros_like(p['V']); [np.add.at(N, p['T'][:, j], nn) for j in range(3)]; N = uni(N); o = np.ones(len(N))
            for v in range(len(N)):
                m = Vector(N[v]); t = m.orthogonal().normalized(); w = m.cross(t); z = Vector(p['V'][v])+m*.045; s = 0
                for x, y, h in ray: g = b.ray_cast(z, t*x+w*y+m*h, portee); s += 0 if g[0] is None else 1-g[3]/portee
                o[v] = 1-s/k
            p['A'][:, :3] *= (np.clip(o, 0, 1)**1.3)[:, None]

# ---------- fichier : entiers courts, comme compacter.py ; normales vives au-delà de l'angle donné ----------
def coins(V, T, U, A, angle):
    nn = np.cross(V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]); ar = np.linalg.norm(nn, axis=1); k = ar > 1e-9; T, nn, ar = T[k], nn[k], ar[k]; nu = nn/ar[:, None]; _, sou = np.unique(np.round(V*200).astype(np.int64), axis=0, return_inverse=True); sou = sou.ravel(); c = sou[T].ravel(); f = np.repeat(np.arange(len(T)), 3); o = np.argsort(c, kind='stable'); c, f = c[o], f[o]; deb = np.searchsorted(c, np.arange(c.max()+1)); fin = np.append(deb[1:], len(c)); N = np.zeros((len(T), 3, 3)); cs = np.cos(np.radians(angle)); ix = sou[T]
    for q in range(len(T)):
        for j in range(3): g = f[deb[ix[q, j]]:fin[ix[q, j]]]; g = g[nu[g]@nu[q] > cs]; N[q, j] = nn[g].sum(0)
    N = uni(N.reshape(-1, 3)); i = T.ravel(); _, p, inv = np.unique(np.c_[i, np.round(N*60).astype(int)], axis=0, return_index=True, return_inverse=True); return V[i[p]], N[p], U[i[p]], A[i[p]], inv.reshape(-1, 3)
def exporter(f):
    acc, vues, B, pos, noeuds, mail, mats = [], [], [], 0, [], [], []
    def met(q, t, typ, cible=34962, norm=False, mn=None):
        nonlocal pos; q = np.asarray(q); d = q.tobytes(); d += b'\0'*(-len(d) % 4); v = dict(buffer=0, byteOffset=pos, byteLength=len(d), target=cible)
        if cible == 34962: v['byteStride'] = q.itemsize*q.shape[1]
        vues.append(v); B.append(d); pos += len(d); a = dict(bufferView=len(vues)-1, componentType=t, count=len(q), type=typ)
        if norm: a['normalized'] = True
        if mn: a['min'], a['max'] = mn
        acc.append(a); return len(acc)-1
    pad = lambda q, k: np.concatenate([q, np.zeros((len(q), k), q.dtype)], 1); u1 = lambda x: np.round(np.clip(x, 0, 1)*255).astype('u1')
    for nom, P in LOTS.items():
        X = [coins(p['V'], p['T'], p['U'], p['A'], p['angle']) for p in P]; d = np.cumsum([0]+[len(x[0]) for x in X]); V, N, U, A = (np.concatenate([x[i] for x in X]) for i in range(4)); T = np.concatenate([x[4]+k for x, k in zip(X, d)]); c = (V.min(0)+V.max(0))/2; m = float((V.max(0)-V.min(0)).max()/2); x = np.round((V-c)/m*32767).astype('<i2'); mat = nom.split('_')[0]
        at = dict(POSITION=met(pad(x, 1), 5122, 'VEC3', norm=True, mn=((x.min(0)/32767).tolist(), (x.max(0)/32767).tolist())), NORMAL=met(pad(np.round(N*127).astype('i1'), 1), 5120, 'VEC3', norm=True), TEXCOORD_0=met(U.astype('<f4'), 5126, 'VEC2'))
        if mat not in ('vieux', 'bois', 'lame'): at['COLOR_0'] = met(np.c_[u1(np.sqrt(np.clip(A[:, :3], 0, 1))), u1(np.sqrt(np.clip(A[:, 3], 0, 1)))], 5121, 'VEC4', norm=True)
        if mat[:4] == 'kote': at['_ATT'] = met(np.c_[u1(A[:, 4:7]), u1(A[:, 7]/2)], 5121, 'VEC4', norm=True)
        if mat not in mats: mats.append(mat)
        big = len(V) > 65535; mail.append(dict(name=nom, primitives=[dict(attributes=at, indices=met(T.ravel().astype('<u4' if big else '<u2')[:, None], 5125 if big else 5123, 'SCALAR', 34963), material=mats.index(mat))])); noeuds.append(dict(name=nom, mesh=len(mail)-1, translation=(c/100).tolist(), scale=[m/100]*3)); print(f'{nom:18s} {len(T):6d} triangles {len(V):6d} sommets')
    J = dict(asset=dict(version='2.0', generator='outils/equipement.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(noeuds))))], nodes=noeuds, meshes=mail, materials=[dict(name=q) for q in mats], accessors=acc, bufferViews=vues, buffers=[dict(byteLength=pos)])
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); d = b''.join(B); open(f, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28+len(j)+len(d), len(j), 0x4E4F534A)+j+struct.pack('<II', len(d), 0x004E4942)+d); print('GLB', (28+len(j)+len(d))//1024, 'ko')
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for nom, q in Q['sabres'].items():
        fourreau(nom, q, q['fourreau'])
        if nom != 'aube': lame(nom, q); carte_lame(nom, q)
    gardes(); poignee(); carte_mailles(); [brassard(c, f) for f in (True, False) for c in ('droite', 'gauche')]; ratelier(); ombres(); exporter(SORTIE+'/equipement.glb')
