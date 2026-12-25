# Fabrique modeles/arme.glb (katana, mains, manches) et ses textures.
# Repère (cm) : Y vers la pointe, tranchant vers +X, droite du porteur vers +Z. Origine : garde.
# Lancer : python manches.py (une fois), puis python arme.py <dossier modeles> [préfixe de rendus de contrôle]
import bpy, sys, os, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ici = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ici)
from bras import *
SORTIE = sys.argv[1]; rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
lisse = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
gauss = lambda x, s: np.exp(-(x/s)**2)

def objet(nom, V, F, angle=None, uv=None, couleur=None):
    m = bpy.data.meshes.new(nom); m.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F]); m.validate(); m.update()
    o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o); m.polygons.foreach_set("use_smooth", [True]*len(m.polygons))
    if angle: m.set_sharp_from_angle(angle=np.radians(angle))
    c = nom.split("_")[0]; mat = bpy.data.materials.get(c) or bpy.data.materials.new(c); m.materials.append(mat)
    if uv is not None: l = m.uv_layers.new(name="UVMap"); l.data.foreach_set("uv", np.asarray(uv(np.array([q.vertex_index for q in m.loops]), m), float).ravel())
    if couleur is not None: teinte(o, couleur)
    return o
def teinte(o, C):                                       # couleur linéaire + rugosité (alpha) par sommet
    a = o.data.color_attributes.get("Col") or o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.asarray(C, 'f4').ravel()); o.data.color_attributes.active_color = a
def sommets(o): a = np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get("co", a); return a.reshape(-1, 3)
def normales(o): a = np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get("normal", a); return a.reshape(-1, 3)
def bruit(P, f, s=0):                                   # bruit de valeur 3D
    q = P*f+s*17.31; i = np.floor(q).astype(np.int64); t = q-i; t = t*t*(3-2*t); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = ((i[..., 0]+a)*374761393+(i[..., 1]+b)*668265263+(i[..., 2]+c)*1442695041) & 0xffffffff; h = ((h^(h>>13))*1274126177) & 0xffffffff; h = ((h^(h>>16)) & 0xffffff)/0xffffff
                r = r+h*(t[..., 0] if a else 1-t[..., 0])*(t[..., 1] if b else 1-t[..., 1])*(t[..., 2] if c else 1-t[..., 2])
    return r

# ---------- lame ----------
L, SORI, BAS, KIS = 71.0, 1.7, 1.2, 4.3                 # longueur, courbure, départ, pointe
def lame():
    V, n = [], 150; ys = np.concatenate([np.linspace(0, L-KIS, n-30), np.linspace(L-KIS, L, 31)[1:]]); n = len(ys)-1
    for y in ys:
        t = y/L; w = 3.15-.95*t; e = .355-.11*t; c = SORI*4*t*(1-t); dos = c-w/2; q = max(0, (y-(L-KIS))/KIS)
        larg = w*(1-q**1.5); sh = min(w*.33, larg*.55); ep = e*(1-.93*q**1.6)          # la pointe s'affine vers le dos
        prof = [(0, 0), (.10, .60), (sh, 1.0), (sh+(larg-sh)*.34, .735), (sh+(larg-sh)*.70, .355), (larg, 0)]
        P = [(dos+a, y+BAS, b*ep) for a, b in prof]; V += P+[(a, b, -c) for a, b, c in P[-2:0:-1]]
    K = 10; F = [(i*K+k, (i+1)*K+k, (i+1)*K+(k+1)%K, i*K+(k+1)%K) for i in range(n) for k in range(K)]; F += [tuple(range(K-1, -1, -1))]
    pos = np.array([0, .10, .33, .33+.67*.34, .33+.67*.70, 1, .33+.67*.70, .33+.67*.34, .33, .10]); U = np.array([(y/L, 1-pos[k]) for y in ys for k in range(K)])
    o = objet("lame", V, F, uv=lambda ix, m: U[ix]); m = o.data
    a = m.attributes.new("sharp_edge", "BOOLEAN", "EDGE") if "sharp_edge" not in m.attributes else m.attributes["sharp_edge"]; E = np.empty(len(m.edges)*2, int); m.edges.foreach_get("vertices", E); E = E.reshape(-1, 2)
    a.data.foreach_set("value", (E[:, 0]%K == E[:, 1]%K) & np.isin(E[:, 0]%K, (0, 1, 2, 5, 8, 9))); return o
lame()
def carte_lame():                                       # rouge : brillance (F0), vert : rugosité ; u le long, v du tranchant au dos
    W, H = 2048, 192; u, v = np.meshgrid((np.arange(W)+.5)/W, (np.arange(H)+.5)/H); y = u*L; P = np.stack([y, v*0, v*0], -1)
    ligne = .20+.085*(bruit(P, .30, 1)-.5)+.055*(bruit(P, .95, 2)-.5)+.034*(bruit(P, 2.6, 13)-.5)+.022*(bruit(P, 7.3, 3)-.5)
    q = lisse(L-KIS-.4, L-.2, y); ligne = ligne*(1-q)+(.20+.75*q**3)*q                                # retour de la trempe dans la pointe
    d = v-ligne; hamon = 1-lisse(-.035, .035, d+.018*(bruit(np.stack([y*9, v*30, v*0], -1), 1, 4)-.5)); nioi = gauss(d, .026); utsuri = gauss(d-.17, .07)*.35
    hada = bruit(np.stack([y*1.3+.8*bruit(np.stack([y*.8, v*4, v*0], -1), 1, 9), v*26, v*0], -1), 1, 5)-.5    # grain du bois, à peine visible
    dos = lisse(.655, .675, v); f0 = .50+.05*hada; f0 = f0*(1-hamon)+hamon*(.625+.05*bruit(np.stack([y*6, v*40, v*0], -1), 1, 6)); f0 = f0+nioi*.09+utsuri*.05; f0 = f0*(1-dos)+dos*.47
    ru = .20+.05*hada; ru = ru*(1-hamon)+hamon*.34; ru = ru+nioi*.07; ru = ru*(1-dos)+dos*.11; pt = lisse(L-KIS-.06, L-KIS+.06, y); ru = ru*(1-pt)+np.maximum(ru, .30)*pt; f0 = f0+pt*.05
    ray = (bruit(np.stack([y*.22, v*170, v*0], -1), 1, 8) > .86)*.05; ru = ru+ray                                # micro-rayures d'usage, dans le sens de la lame
    ru = ru+.10*lisse(.62, .9, bruit(np.stack([y*.5, v*3, v*0], -1), 1, 12))                                     # traces de doigts et d'humidité
    ecrire("lame", np.stack([f0, ru, np.ones_like(u)], -1))
def ecrire(nom, A):
    from PIL import Image; Image.fromarray((np.clip(A[::-1], 0, 1)*255+.5).astype('u1')).save(f"{SORTIE}/{nom}.webp", quality=92, method=6)

# ---------- montures ----------
def tube(prof, seg=64, ex=1.0, ez=1.0, p=2.0, lobes=0):
    def r(a): return (abs(np.cos(a))**p+abs(np.sin(a))**p)**(-1/p)*(1+lobes*np.cos(4*a))
    A = np.linspace(0, 2*np.pi, seg, endpoint=False); V = [(q*ex*r(a)*np.cos(a), y, q*ez*r(a)*np.sin(a)) for q, y in prof for a in A]
    return V, [(i*seg+k, (i+1)*seg+k, (i+1)*seg+(k+1)%seg, i*seg+(k+1)%seg) for i in range(len(prof)-1) for k in range(seg)]
objet("laiton_habaki", *tube([(0,.2),(1.05,.2),(1.08,.32),(1.0,2.75),(.95,2.86),(0,2.86)], 40, 1.80, .56, 3.2), angle=35)
for y in (-.37, .37): objet(f"laiton_seppa{y}", *tube([(0,y-.07),(1,y-.07),(1.02,y-.03),(1.02,y+.03),(1,y+.07),(0,y+.07)], 56, 2.25, 1.62, 2.2), angle=40)
def tsuba():                                            # garde en fer à quatre lobes, percée de traînées de brume (dessin original)
    c = bpy.data.curves.new("t", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude = .17; c.bevel_depth = .055; c.bevel_resolution = 2; c.resolution_u = 6
    def boucle(P):
        s = c.splines.new("POLY"); s.points.add(len(P)-1); s.use_cyclic_u = True
        for q, (a, b) in zip(s.points, P): q.co = (a, b, 0, 1)
    A = np.linspace(0, 2*np.pi, 120, endpoint=False); boucle([(3.88*(1+.035*np.cos(4*a))*np.cos(a), 3.66*(1+.035*np.cos(4*a))*np.sin(a)) for a in A])
    def pilule(x, z, l, r): return [(x+r*np.cos(a), z+(l/2 if np.sin(a) > 0 else -l/2)+r*np.sin(a)) for a in np.linspace(-np.pi/2, 1.5*np.pi, 28, endpoint=False)]
    for x, z, l in ((2.75, .15, 1.75), (3.18, -.55, .75), (-2.72, -.2, 1.9), (-3.15, .55, .7)): boucle(pilule(x, z, l, .145))
    for s in (1, -1): boucle([(b, a) for a, b in pilule(s*2.55, .25*s, 1.7, .14)][::-1]); boucle([(b, a) for a, b in pilule(s*3.0, -.5*s, .8, .13)][::-1])
    o = bpy.data.objects.new("t", c); bpy.context.scene.collection.objects.link(o); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); V = np.array([v.co[:] for v in m.vertices]); F = [tuple(p.vertices) for p in m.polygons]; bpy.data.objects.remove(o)
    V = V[:, [0, 2, 1]]; r = np.hypot(V[:, 0]/3.88, V[:, 2]/3.66); V[:, 1] *= 1+.28*lisse(.90, .97, r)          # bord épaissi, martelé
    V[:, 1] += (bruit(V, 2.3, 3)-.5)*.05*np.sign(V[:, 1]); o = objet("fer_tsuba", V, [f[::-1] for f in F], angle=50); return o
tsuba()
objet("fer_fuchi", *tube([(0,-1.72),(1.0,-1.72),(1.035,-1.66),(1.035,-1.56),(1.0,-1.50),(1.0,-.62),(1.03,-.57),(1.03,-.48),(1,-.44),(0,-.44)], 56, 1.98, 1.46), angle=35)
objet("fer_kashira", *tube([(0,-27.55),(.5,-27.5),(.82,-27.32),(.97,-26.95),(1.0,-26.5),(1.03,-26.05),(1.03,-25.9),(1.0,-25.82),(0,-25.82)], 56, 1.95, 1.45), angle=50)

# ---------- poignée : galuchat, tresse de soie croisée ----------
PAS, QUART, HAUT, BASP = 1.9, 2.64, -1.6, -25.95        # espacement des losanges, quart de tour (cm), limites
def tresse(u, y, face):                                 # u : distance au milieu de la face ; renvoie hauteur, couverture, coordonnée en travers, sens
    t = np.clip(np.abs(u)/QUART, 0, 1); h = PAS/4*(1-(1-t)**2.0); w = .60+.40*lisse(.1, 1.75, np.abs(u)); y = y-(PAS/2 if face else 0); best = np.full(u.shape, -1.); tr = np.zeros(u.shape); fil = np.zeros(u.shape)
    n = np.round(y/PAS)
    for dn in (-1, 0, 1):
        for sg in (1, -1):
            k = n+dn; c = k*PAS+sg*np.sign(u)*h; d = (y-c)/(w/2); prof = np.clip(1-np.abs(d)**8, 0, 1)**.5
            dessus = ((k.astype(int)%2) == 0) == (sg > 0); z = (.105-.052*lisse(.7, 1.7, np.abs(u)))*prof+np.where(dessus, .085, 0)*gauss(u, .75)*prof+.05*gauss(d, .33)*gauss(u, .5)*dessus*(np.abs(d) < 1)
            z = np.where(np.abs(d) < 1, z, -1); m = z > best; best = np.where(m, z, best); tr = np.where(m, d*w/2, tr); fil = np.where(m, sg*np.sign(u), fil)
    return best, best > 0, tr, fil
def carte_tresse():
    W, H = 1024, 384; a = (np.arange(W)+.5)/W*4*QUART; y = -(np.arange(H)+.5)/H*2*PAS; A, Y = np.meshgrid(a, y)  # a = 0 au tranchant, faces à 1 et 3 quarts
    f = (A > 2*QUART); u = A-QUART-f*2*QUART; z0, c0, t0, s0 = tresse(u, Y, 0); z1, c1, t1, s1 = tresse(u, Y, 1); z = np.where(f, z1, z0); c = np.where(f, c1, c0); tr = np.where(f, t1, t0); s = np.where(f, s1, s0)
    gn, gm = 92, 33; ii, jj = np.meshgrid(np.arange(gn), np.arange(gm)); G = np.stack([((ii+.5*(jj%2)+.28*(rng.random(ii.shape)-.5))/gn*4*QUART).ravel(), (-(jj+.5+.28*(rng.random(ii.shape)-.5))/gm*2*PAS).ravel()], 1); r = .050+.014*rng.random(len(G))+.022*(rng.random(len(G)) > .9); g1 = np.full(A.shape, 9.)
    for (gx, gy), rr in zip(G, r):
        ix = np.arange(int(gx/(4*QUART)*W)-14, int(gx/(4*QUART)*W)+15)%W; iy = np.arange(int(-gy/(2*PAS)*H)-14, int(-gy/(2*PAS)*H)+15)%H; q = np.ix_(iy, ix)
        dx = np.abs(A[q]-gx); dx = np.minimum(dx, 4*QUART-dx); dy = np.abs(Y[q]-gy); dy = np.minimum(dy, 2*PAS-dy); g1[q] = np.minimum(g1[q], np.hypot(dx, dy)/rr)
    grain = np.sqrt(np.clip(1-(g1/1.15)**2, 0, 1)); fibre = np.sin(tr*2*np.pi/.085)*.5+.5; ch = np.sin((tr*s+u*.9)*2*np.pi/.11)*.5+.5
    hz = np.where(c, z+.006*fibre+.005*ch, .026*grain); plat = np.where(c, z, .015); P = np.stack([A*1.0, Y*1.0, A*0], -1)
    dx = 4*QUART/W; dy = 2*PAS/H; gx = (np.roll(hz, -1, 1)-np.roll(hz, 1, 1))/(2*dx); gy = (np.roll(hz, 1, 0)-np.roll(hz, -1, 0))/(2*dy); k = .85; Nn = np.stack([-gx*k, -gy*k, np.ones_like(gx)], -1); Nn /= np.linalg.norm(Nn, axis=-1, keepdims=True)
    flou = plat.copy()
    for _ in range(3): flou = sum(np.roll(np.roll(flou, i, 0), j, 1) for i in (-7, 0, 7) for j in (-7, 0, 7))/9
    creux = np.clip(1-(flou-plat)*7.0, .28, 1); usure = lisse(.13, .19, z)*c                                                            # la soie s'éclaircit sur les croisements
    soie = np.array([.044, .060, .092])*(.62+.62*fibre[..., None]*.7+.25*bruit(P, 1.4, 4)[..., None]); soie = soie*(1-usure[..., None]*.55)+np.array([.16, .17, .19])*usure[..., None]*.55
    peau = np.array([.60, .53, .40])*(.52+.48*grain[..., None])*(.8+.3*bruit(P, .9, 5)[..., None]); C = np.where(c[..., None], soie, peau)*creux[..., None]
    from PIL import Image; srgb = np.where(C <= .0031308, C*12.92, 1.055*np.clip(C, 1e-6, None)**(1/2.4)-.055)
    Image.fromarray((np.clip(srgb, 0, 1)*255+.5).astype('u1')).save(f"{SORTIE}/tresse.webp", quality=92, method=6); Image.fromarray(((Nn*.5+.5)*255+.5).astype('u1')).save(f"{SORTIE}/tresse_relief.webp", quality=95, method=6)
RX, RZ = 1.83, 1.35
def poignee():
    A, N = 48, 112; V = []; al = np.linspace(0, 2*np.pi, 2001); pt = np.stack([RX*np.cos(al), RZ*np.sin(al)], 1); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pt, axis=0), axis=1))]; s /= s[-1]; ang = np.interp(np.linspace(0, 1, A+1), s, al)
    ys = np.linspace(HAUT, BASP, N+1); a = np.linspace(0, 4*QUART, A+1); f = a > 2*QUART
    for y in ys:
        g = 1-.055*np.sin(np.pi*(y-HAUT)/(BASP-HAUT)); uu = a-QUART-f*2*QUART; z = np.where(f, tresse(uu, np.full(A+1, y-HAUT), 1)[0], tresse(uu, np.full(A+1, y-HAUT), 0)[0]); z = np.clip(z, 0, 1)*.5
        for k in range(A+1): c, d = np.cos(ang[k]), np.sin(ang[k]); nn = n((c/RX, 0, d/RZ)); V.append(np.array([RX*g*c, y, RZ*g*d])+nn*z[k])
    U = np.array([(k/A, 1-(HAUT-y)/(2*PAS)) for y in ys for k in range(A+1)]); F = [(i*(A+1)+k, i*(A+1)+k+1, (i+1)*(A+1)+k+1, (i+1)*(A+1)+k) for i in range(N) for k in range(A)]
    o = objet("tresse", V, F, uv=lambda ix, m: U[ix]); Vn = np.array([n((np.cos(ang[k])/RX, 0, np.sin(ang[k])/RZ)) for y in ys for k in range(A+1)]); o.data.normals_split_custom_set_from_vertices([tuple(q) for q in Vn]); return o
poignee()

# ---------- mains (base MakeHuman CC0, prise calculée) ----------
D = np.load(ici+'/source/main_cc0.npz'); NOMS = list(D['noms']); IX = {k: i for i, k in enumerate(NOMS)}
def pied(p, a, b): d = b-a; t = np.clip(((p-a)@d)/(d@d), 0, 1); return np.linalg.norm(p-(a+t[:, None]*d), axis=1), t
def main(cote):
    s = 1 if cote == 'droite' else -1; P = D['posee'].astype(float).copy(); a, b = RX+.09, RZ+.09; m = P[:, 1] < -1.0
    q = np.sqrt((P[:, 0]/a)**2+(P[:, 2]/b)**2); g = np.sqrt((P[:, 0]/a**2)**2+(P[:, 2]/b**2)**2)+1e-9; d = (q-1)*q/g; nr = np.stack([P[:, 0]/a**2, 0*q, P[:, 2]/b**2], 1)/g[:, None]
    P += nr*np.where(d < 0, -d+.012, 0)[:, None]                                                                     # la chair s'écrase sur la soie
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in P], [], [tuple(int(i) for i in f) for f in D['faces']]); o = bpy.data.objects.new("m", me); bpy.context.scene.collection.objects.link(o)
    bras = D['poids'][:, [IX['lowerarm01.R'], IX['lowerarm02.R']]].sum(1); at = me.attributes.new("repos", "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", D['repos'].ravel()); at = me.attributes.new("bras", "FLOAT", "POINT"); at.data.foreach_set("value", bras)
    seg = me.attributes.new("doigt", "FLOAT", "POINT"); seg.data.foreach_set("value", D['poids'][:, [i for i, k in enumerate(NOMS) if 'finger' in k]].sum(1))
    # normale au repos : distingue le dos de la main de la paume
    mr = bpy.data.meshes.new("r"); mr.from_pydata([tuple(map(float, v)) for v in D['repos']], [], [tuple(int(i) for i in f) for f in D['faces']]); mr.update(); nr = np.array([v.normal[:] for v in mr.vertices]); at = me.attributes.new("nr", "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", nr.astype('f4').ravel())
    sb = o.modifiers.new("s", "SUBSURF"); sb.levels = sb.render_levels = 2; e = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    k = len(e.vertices); lire = lambda nom, c, t: (lambda z: (e.attributes[nom].data.foreach_get(t, z), z.reshape(-1, c) if c > 1 else z)[1])(np.empty(k*c)); X = lire("repos", 3, "vector"); br = lire("bras", 1, "value"); do = lire("doigt", 1, "value"); nr = lire("nr", 3, "vector")
    V = np.array([v.co[:] for v in e.vertices]); N = np.array([v.normal[:] for v in e.vertices]); F = [tuple(p.vertices) for p in e.polygons]
    H, Q = D['tete'].astype(float), D['queue'].astype(float); J = lambda f, j: H[IX[f'finger{f}-{j}.R']]
    plan = n(np.cross(J(2, 1)-J(5, 1), J(3, 1))); plan = plan*np.sign(np.sum((nr@plan)*(X[:, 1] > J(3, 1)[1])*(1))+1e-9)
    # sens du dos : opposé au côté où se plient les doigts
    pli = n(np.cross(J(3, 1)-0, np.cross(J(3, 2)-J(3, 1), Q[IX['finger3-3.R']]-J(3, 2)))); 
    dosv = -n((Q[IX['finger3-3.R']]-J(3, 1))-n(J(3, 1))*((Q[IX['finger3-3.R']]-J(3, 1))@n(J(3, 1)))); dos = lisse(-.05, .45, nr@dosv)
    dz = np.zeros(k); rouge = np.zeros(k); creux = np.zeros(k)
    for f in (2, 3, 4, 5):                                                                                             # tendons, jointures
        a0 = J(f, 1)*.10+np.array([-.4, -.5, .8]); dd, t = pied(X, a0, J(f, 1)); dz += .085*gauss(dd-.0, .95)*0; ax = np.linalg.norm(np.cross(X-a0, n(J(f, 1)-a0)), axis=1); lat = np.abs((X-a0)@n(np.cross(n(J(f, 1)-a0), dosv)))
        dz += dos*(1-do)*(1-br)*.075*gauss(lat, .22)*lisse(.12, .4, t)*(1-lisse(.86, 1.0, t)); creux += dos*(1-do)*.35*gauss(lat-.62, .3)*lisse(.45, .9, t)
        r = np.linalg.norm(X-J(f, 1), axis=1); dz += dos*.10*gauss(r-.55, .75); rouge += dos*.75*gauss(r-.6, .8)
    for f in range(1, 6):
        for j in ((2, 3) if f > 1 else (2, 3)):
            c = J(f, j); ax = n(Q[IX[f'finger{f}-{j}.R']]-c); av = n(c-J(f, j-1)); ax = n(ax+av); r = X-c; l = r@ax; rr = np.linalg.norm(r, axis=1); z = gauss(rr-.6, .55)*(rr < 2)
            dz += dos*z*(.030*np.cos(l*2*np.pi/.27+f)*gauss(l, .42)+.05*gauss(l, .5)); creux += dos*z*.5*np.clip(-np.cos(l*2*np.pi/.27+f), 0, 1)*gauss(l, .42); rouge += z*(.55*dos+.15)*gauss(l, .5)
            dz -= (1-dos)*z*.05*gauss(l, .10); creux += (1-dos)*z*.7*gauss(l, .09)
        bout = Q[IX[f'finger{f}-3.R']]; r = np.linalg.norm(X-bout, axis=1); rouge += .7*gauss(r, .9)
    vn = np.abs(bruit(X*[1, 1, 1], .42, 3)-.5)+.35*np.abs(bruit(X, .95, 5)-.5); veine = gauss(vn, .045)*dos*(1-do)*lisse(-14, -8, X[:, 2]*0+1); dz += .045*veine; dz += .018*(bruit(X, 1.7, 6)-.5)+.010*(bruit(X, 4.5, 7)-.5)
    # ongles : facettes du modèle d'origine, repérées par leur orientation au bout du doigt
    ong = np.zeros(k)
    for f in range(1, 6):
        c, q = J(f, 3), Q[IX[f'finger{f}-3.R']]; ax = n(q-c); lo = (X-c)@ax/np.linalg.norm(q-c); prox = np.linalg.norm(np.cross(X-c, ax), axis=1) < 1.35; ax2 = ax; dl = n(dosv-ax2*(dosv@ax2))
        if f == 1: p1 = n(np.cross(J(1, 2)-J(1, 1), q-J(1, 2))); dl = n(np.cross(ax, p1)); dl = dl*(1 if dl@nr[np.argmin(np.linalg.norm(X-(c+q)/2-dl*.7, axis=1))] > 0 else -1); sens = nr[np.argmin(np.linalg.norm(X-((c+q)/2+dl*.7), axis=1))]@dl
        lat = np.abs((X-c)@n(np.cross(ax, dl))); ong = np.maximum(ong, prox*(1-lisse(.80, 1.05, (np.abs(lo-.79)/.29)**2.6+(lat/.47)**2.6))*lisse(.30, .55, nr@dl))
    dz = dz*(1-ong); V = V+N*(dz*(1-br*.4))[:, None]; tache = bruit(X, .8, 8); fin = bruit(X, 3.3, 9)
    gros = bruit(X, .33, 11); peau = np.array([.375, .222, .150])*(1+.30*(tache-.5)+.26*(fin-.5)+.25*(gros-.5))[:, None]; paume = np.array([.47, .285, .212])*(1+.16*(tache-.5)+.14*(fin-.5))[:, None]; C = peau*(.35+.65*dos)[:, None]+paume*(.65*(1-dos))[:, None]
    rg = np.clip(rouge, 0, 1)[:, None]; C = C*(1-rg*np.array([.0, .30, .27])); C = C*(1-.10*veine[:, None]*np.array([1.4, .7, .3])); C = C*(1-np.clip(creux, 0, 1)[:, None]*np.array([.28, .42, .46]))
    lun = np.array([.49, .315, .245]); C = C*(1-ong[:, None])+lun*ong[:, None]; ru = .56-.05*rouge+.05*(fin-.5)+.04*creux; ru = ru*(1-ong)+.30*ong
    g = [f for f in F if ((V[list(f)]-D['poignet'])@n(D['coude']-D['poignet'])).max() < 13]; u = np.unique(np.concatenate(g)); ren = np.full(len(V), -1); ren[u] = np.arange(len(u)); F = [tuple(ren[list(f)]) for f in g]; V, C, ru, br, ong, dos = V[u], C[u], ru[u], br[u], ong[u], dos[u]      # la manche cache le reste
    V[:, 2] *= s; V[:, 1] += 0 if s > 0 else ECART_G; F = F if s > 0 else [f[::-1] for f in F]; o = objet("peau_"+cote, V, F, couleur=np.c_[C, ru]); at = o.data.attributes.new("_bras", "FLOAT", "POINT"); at.data.foreach_set("value", lisse(.05, .95, br).astype('f4'))
    po, co = D['poignet']*[1, 1, s]+[0, 0 if s > 0 else ECART_G, 0], (D['coude']-D['poignet'])*[1, 1, s]; print(cote, 'poignet', (po/100).round(4).tolist(), 'repos', n(co).round(4).tolist(), 'ongles', int((ong > .5).sum()), 'dos', round(float(dos.mean()), 2)); return o
mains = [main('droite'), main('gauche')]

# ---------- manches : drapé simulé, ourlet, doublure ----------
M = np.load(ici+'/source/manches.npz'); NU, NV = int(M['NU']), int(M['NV'])
def manche(cote):
    G = M[cote].astype(float).reshape(NV+1, NU, 3); s = 1 if cote == 'droite' else -1; po = D['poignet']*[1, 1, s]+[0, 0 if s > 0 else ECART_G, 0]; ax = n((D['coude']-D['poignet'])*[1, 1, s]); G -= ax*(((G[0]-po)@ax).mean()-1.8)     # l'ourlet s'arrête juste après le poignet
    q = (G-po)@ax; G += ax*((1.8+(q-1.8)*(21.7/(q[-1].mean()-1.8)))-q)[..., None]                       # le coude tombe à 23,5 cm
    for _ in range(1): G = G*.6+.2*(np.roll(G, 1, 1)+np.roll(G, -1, 1))
    # grands plis obliques et cassures, que la simulation seule laisse trop mous
    c = G.mean(1, keepdims=True); jj, ii = np.meshgrid(np.arange(NV+1.), np.arange(NU)*2*np.pi/NU, indexing='ij'); lo = (G@ax-(po@ax))[...]; Q = np.stack([lo*.30+.9*np.sin(ii+.6)+(.7 if s > 0 else -.7)*np.sin(2*ii), np.cos(ii)*1.1, np.sin(ii)*1.1], -1); Q = Q+.55*np.stack([bruit(Q, .9, 21), bruit(Q, .9, 22), bruit(Q, .9, 23)], -1)
    pli = (1-np.abs(bruit(Q, 1.25, 24)-.5)*2)**3*.62+(1-np.abs(bruit(Q, 2.7, 25)-.5)*2)**4*.24; pli = (pli-pli.mean())*lisse(1.9, 6.5, lo); G = G+(G-c)/np.linalg.norm(G-c, axis=2, keepdims=True)*(pli*1.15)[..., None]
    c = G.mean(1, keepdims=True); G = c+(G-c)*(1+(6.9/np.linalg.norm(G-c, axis=2, keepdims=True)-1)*lisse(NV-8, NV, np.arange(NV+1.))[:, None, None]); print(cote, 'coude à', round(float((c[-1, 0]-po)@ax), 2), 'écart', round(float(np.linalg.norm((c[-1, 0]-po)-ax*((c[-1, 0]-po)@ax))), 2), 'rayon', round(float(np.linalg.norm(G[-1]-c[-1], axis=1).max()), 2)); dedans = G+(c-G)*.055; dedans[0] = G[0]+(c[0]-G[0])*.03; J = 14; n0 = n(G[0].mean(0)-G[4].mean(0))
    # ourlet : le bord se replie vers l'intérieur
    bord = [G[0]+n0*.10+(c[0]-G[0])*.008, G[0]+n0*.13+(c[0]-G[0])*.03]; T = np.concatenate([dedans[1:J][::-1], bord[::-1], G]); K = len(T); V = T.reshape(-1, 3)
    F = [(j*NU+i, j*NU+(i+1)%NU, (j+1)*NU+(i+1)%NU, (j+1)*NU+i) for j in range(K-1) for i in range(NU)]; ct = V.reshape(K, NU, 3)[-1].mean(0)
    f = np.array(V)[list(F[(K-3)*NU])]; nn = np.cross(f[1]-f[0], f[2]-f[0]); cen = T[K-3].mean(0); F = F if nn@(f[0]-cen) > 0 else [q[::-1] for q in F]
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(T, axis=0), axis=2).mean(1))]); X = np.array([(np.cos(2*np.pi*i/NU)*5, long[j], np.sin(2*np.pi*i/NU)*5) for j in range(K) for i in range(NU)]); ext = np.repeat(np.arange(K) >= J-3, NU); d = np.repeat(long-long[J+1], NU)
    use = np.clip(gauss(d, .35)+.35*lisse(.55, .8, bruit(X, .35, 2)), 0, 1); base = np.array([.020, .031, .062])*(1+.5*(bruit(X, .5, 4)-.5)+.35*(bruit(X, 2.4, 5)-.5))[:, None]; C = base*(1-use[:, None]*.6)+np.array([.085, .10, .135])*use[:, None]*.6
    couture = gauss(d-1.15, .10)*ext; C = C*(1-couture[:, None]*.55); C = np.where(ext[:, None], C, np.array([.40, .385, .35])*(.85+.3*bruit(X, 1.3, 6))[:, None])          # doublure écrue
    fin_ = objet('fin', V, F); Nf = normales(fin_).reshape(K, NU, 3)[:, ::2].reshape(-1, 3); bpy.data.objects.remove(fin_); garde = (np.arange(K*NU).reshape(K, NU)[:, ::2]).ravel(); V, C, ext = V[garde], C[garde], ext[garde]; NU2 = NU//2; F2 = [(j*NU2+i, j*NU2+(i+1)%NU2, (j+1)*NU2+(i+1)%NU2, (j+1)*NU2+i) for j in range(K-1) for i in range(NU2)]; F = F2 if F[0][1] == 1 else [q[::-1] for q in F2]
    U = np.array([(i/NU2, long[j]-long[J+1]) for j in range(K) for i in range(NU2)])        # v = 0 à l'ourlet, en cm
    def uv(ix, m):
        u = U[ix].copy(); q = u.reshape(-1, 4, 2); sp = q[:, :, 0].max(1)-q[:, :, 0].min(1) > .5; q[sp, :, 0] = np.where(q[sp, :, 0] < .5, q[sp, :, 0]+1, q[sp, :, 0]); return u*[24, 1/1.75]
    o = objet("tissu_"+cote, V, F, uv=uv, couleur=np.c_[C, np.where(ext, .86, .9)]); at = o.data.attributes.new("_bras", "FLOAT", "POINT"); at.data.foreach_set("value", lisse(12.5, 23.5, (V-po)@ax).astype('f4')); o.data.normals_split_custom_set_from_vertices([tuple(q) for q in Nf]); return o
manches = [manche('droite'), manche('gauche')]
def carte_tissu():                                      # armure toile, fils irréguliers ; une répétition = 1 cm
    n_ = 256; f = 14; x, y = np.meshgrid((np.arange(n_)+.5)/n_, (np.arange(n_)+.5)/n_); per = lambda q, g, s: np.interp(q*g%g, np.arange(g+1), np.r_[(r := np.random.default_rng(s).random(g)), r[0]])
    X = x*f+.18*(per(y, 9, 1)-.5); Y = y*f+.18*(per(x, 9, 2)-.5); a = np.floor(X)%2 == np.floor(Y)%2; px, py = np.abs((X%1)-.5)*2, np.abs((Y%1)-.5)*2; ch = np.sqrt(np.clip(1-px**2, 0, 1))*(.55+.45*np.cos(py*np.pi/2)); tr = np.sqrt(np.clip(1-py**2, 0, 1))*(.55+.45*np.cos(px*np.pi/2)); h = np.where(a, ch, tr)*(.75+.5*per(np.where(a, x, y), f*2, 3)); k = .55
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*n_/2/f/6; gy = (np.roll(h, 1, 0)-np.roll(h, -1, 0))*n_/2/f/6; N = np.stack([-gx*k, -gy*k, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    from PIL import Image; Image.fromarray(((np.dstack([N[..., :2]*.5+.5, .45+.55*h/h.max()]))*255+.5).astype('u1')).save(f"{SORTIE}/tissu.webp", quality=90, method=6)

# ---------- ombre propre calculée d'avance (doigts, garde, plis) ----------
def ombre():
    tous = [o for o in bpy.data.objects if o.type == 'MESH']
    ombre_de([o for o in tous if not o.name.startswith('tissu')], [o for o in tous if not o.name.startswith('tissu')], True)
    for c in ('droite', 'gauche'): ombre_de([bpy.data.objects['tissu_'+c]], [bpy.data.objects['tissu_'+c], bpy.data.objects['peau_'+c]], False)
def ombre_de(obs, faiseurs, sans_bras):
    T, Fa, dec = [], [], 0
    for o in faiseurs:
        v = sommets(o); T += [tuple(q) for q in v]; w = np.zeros(len(v)); o.name.startswith('peau') and o.data.attributes['_bras'].data.foreach_get('value', w); Fa += [tuple(i+dec for i in p.vertices) for p in o.data.polygons if not (sans_bras and w[p.vertices[0]] > .5)]; dec += len(v)
    B = BVHTree.FromPolygons(T, Fa); i = np.arange(40)+.5; ph = i*2.39996; z = np.sqrt(1-i/40); ray = np.stack([np.sqrt(i/40)*np.cos(ph), np.sqrt(i/40)*np.sin(ph), z], 1)
    for o in obs:
        c = o.name.split('_')[0]
        if c == 'lame': continue
        v, nn = sommets(o), normales(o); R = 5.5 if c != 'tissu' else 7.; out = np.ones(len(v))
        for q in range(len(v)):
            N = Vector(nn[q]); t = N.orthogonal().normalized(); b = N.cross(t); p = Vector(v[q])+N*.05; s = 0
            for x, y, zz in ray[::1 if c == 'peau' else 2]:
                h = B.ray_cast(p, t*x+b*y+N*zz, R); s += 0 if h[0] is None else (1-h[3]/R)
            out[q] = 1-s/(40 if c == 'peau' else 20)
        a = o.data.color_attributes.get("Col"); C = np.ones((len(v), 4))
        if a: z_ = np.empty(len(v)*4, 'f4'); a.data.foreach_get("color", z_); C = z_.reshape(-1, 4).copy()
        else: C[:, 3] = 1
        oc = np.clip(out, 0, 1)**1.35
        if c == 'peau': w = np.zeros(len(v)); o.data.attributes['_bras'].data.foreach_get('value', w); po = D['poignet']*[1, 1, 1 if 'droite' in o.name else -1]+[0, 0 if 'droite' in o.name else ECART_G, 0]; ax = n((D['coude']-D['poignet'])*[1, 1, 1 if 'droite' in o.name else -1]); nuit = 1-.90*lisse(2.0, 9.0, (v-po)@ax)        # l'avant-bras s'assombrit en entrant dans la manche
        C[:, :3] *= np.stack([oc**.72, oc**1.12, oc**1.2], 1)*nuit[:, None] if c == 'peau' else oc[:, None]; teinte(o, C); print(o.name, 'ombre moyenne', out.mean().round(2), 'min', out.min().round(2))
carte_lame(); carte_tresse(); carte_tissu(); ombre()

# ---------- allègement : un triangle doit couvrir plusieurs pixels, sinon la carte graphique calcule tout trois ou quatre fois ----------
def alleger(o, ratio):                                  # moins de triangles ; couleurs, normales et poids repris sur le modèle fin
    v, nn = sommets(o), normales(o); F = [tuple(p.vertices) for p in o.data.polygons]; B = BVHTree.FromPolygons([tuple(q) for q in v], F); C = np.empty(len(v)*4, 'f4'); o.data.color_attributes['Col'].data.foreach_get('color', C); C = C.reshape(-1, 4); w = np.zeros(len(v), 'f4'); at = o.data.attributes.get('_bras'); at and at.data.foreach_get('value', w)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); P = np.array([q.co[:] for q in m.vertices]); G = [tuple(p.vertices) for p in m.polygons]; nom = o.name; bpy.data.objects.remove(o); N, K, W = [], [], []
    for p in P:
        q, _, f, _ = B.find_nearest(p); i = list(F[f]); r = 1/(np.linalg.norm(v[i]-np.array(q), axis=1)+1e-4)**2; r /= r.sum(); N.append(n(r@nn[i])); K.append(r@C[i]); W.append(r@w[i])
    e = objet(nom, P, G, couleur=np.array(K)); e.data.normals_split_custom_set_from_vertices([tuple(q) for q in N])
    if at is not None: a = e.data.attributes.new('_bras', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.array(W, 'f4'))
for c in ('droite', 'gauche'): alleger(bpy.data.objects['peau_'+c], .27)
alleger(bpy.data.objects['fer_tsuba'], .45)
for o in bpy.data.objects: o.scale = (.01,)*3
bpy.ops.export_scene.gltf(filepath=f"{SORTIE}/arme.glb", export_apply=True, export_yup=False, export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_attributes=True, export_materials='EXPORT')
from compacter import compacter; compacter(f"{SORTIE}/arme.glb")
dg = bpy.context.evaluated_depsgraph_get(); print("TRIANGLES", {o.name: sum(len(p.vertices)-2 for p in o.evaluated_get(dg).data.polygons) for o in bpy.data.objects})
if len(sys.argv) > 2:
    sc = bpy.context.scene; w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = .9; w.node_tree.nodes["Background"].inputs[0].default_value = (.5, .55, .62, 1)
    for mt in bpy.data.materials:
        mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; a = mt.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        if mt.name in ('peau', 'tissu'): mt.node_tree.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .55 if mt.name == 'peau' else .9
        elif mt.name == 'tresse':
            t = mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f"{SORTIE}/tresse.webp"); mt.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); t = mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f"{SORTIE}/tresse_relief.webp"); t.image.colorspace_settings.name = 'Non-Color'; nm = mt.node_tree.nodes.new('ShaderNodeNormalMap'); mt.node_tree.links.new(t.outputs[0], nm.inputs[1]); mt.node_tree.links.new(nm.outputs[0], b.inputs['Normal'])
        else: b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .35; b.inputs['Base Color'].default_value = {'lame': (.6,.6,.62,1), 'laiton': (.55,.36,.14,1), 'fer': (.10,.09,.085,1)}[mt.name]
    l = bpy.data.lights.new("s", "SUN"); l.energy = 4; l.color = (1, .82, .62); l.angle = .05; lo = bpy.data.objects.new("s", l); lo.rotation_euler = Vector((-.5, .6, .6)).to_track_quat("Z", "Y").to_euler(); sc.collection.objects.link(lo)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 70; cam.data.clip_start = .01; sc.render.engine = "CYCLES"; sc.cycles.samples = 14; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 640
    for i, (d, c, r) in enumerate([((-1, .7, .5), (0, -.07, 0), .50), ((.3, .1, 1), (-.02, -.08, 0), .55), ((1, .1, -.35), (0, -.10, 0), .55), ((-.6, .15, -1), (0, -.10, 0), .60), ((-.9, .5, .9), (-.08, -.14, 0), 1.1)]):
        c, d = Vector(c), Vector(d).normalized(); x = Vector((0, 1, 0)).cross(d).normalized(); cam.location = c+d*r; cam.rotation_euler = Matrix((x, d.cross(x), d)).transposed().to_euler(); sc.render.filepath = f"{sys.argv[2]}-{i}.png"; bpy.ops.render.render(write_still=True)
