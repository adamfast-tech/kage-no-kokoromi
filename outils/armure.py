# Fabrique les volumes du guerrier autour du corps MakeHuman (CC0). Mètres, Y vers le haut, face à +Z, gauche du personnage à +X.
# construire(fin) rend (pièces, os, articulations, parents) ; fin = 1 : version proche, 0 : version lointaine.
import json, os, numpy as np
from scipy.spatial import ConvexHull, cKDTree
ici = os.path.dirname(os.path.abspath(__file__)); C = json.load(open(ici+'/source/guerrier.json')); D = np.load(ici+'/source/corps_cc0.npz'); MAIN = np.load(ici+'/source/main_cc0.npz')
rad = np.radians; uni = lambda a: a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
lisse = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
def bruit(P, f, s=0):
    q = np.asarray(P, float)*f+s*17.31; i = np.floor(q).astype(np.int64); t = q-i; t = t*t*(3-2*t); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = ((i[..., 0]+a)*374761393+(i[..., 1]+b)*668265263+(i[..., 2]+c)*1442695041) & 0xffffffff; h = ((h^(h>>13))*1274126177) & 0xffffffff; h = ((h^(h>>16)) & 0xffffff)/0xffffff
                r = r+h*(t[..., 0] if a else 1-t[..., 0])*(t[..., 1] if b else 1-t[..., 1])*(t[..., 2] if c else 1-t[..., 2])
    return r-.5
OS = [str(n) for n in D['noms']]; ART = {n: D['art'][i].astype(float) for i, n in enumerate(OS)}
PAR = {'bassin': None, 'dos': 'bassin', 'torse': 'dos', 'cou': 'torse', 'tete': 'cou'}
for c in ('.l', '.r'): PAR |= {'clav'+c: 'torse', 'bras'+c: 'clav'+c, 'brasb'+c: 'bras'+c, 'avb'+c: 'brasb'+c, 'avbb'+c: 'avb'+c, 'main'+c: 'avbb'+c, 'cuisse'+c: 'bassin', 'tibia'+c: 'cuisse'+c, 'pied'+c: 'tibia'+c, 'orteil'+c: 'pied'+c}
B, W0 = D['v'].astype(float), D['w'].astype(float); COL = D['collant'].astype(int); CORPS = D['corps'].astype(int); ix = {n: i for i, n in enumerate(OS)}
ut = np.unique(COL); uc = np.unique(CORPS)
def ajoute_os(n, p, parent): OS.append(n) if n not in OS else None; ART[n] = np.array(p, float); PAR[n] = parent

class Lot(list):
    def piece(s, mat, V, F, UV, os_=None, W=None, nom=''):
        V = np.asarray(V, float); F = np.asarray(F, int); F = F if F.shape[1] == 4 else np.c_[F, F[:, 2]]
        s.append(dict(mat=mat, V=V, F=F, UV=np.asarray(UV, float), os=os_, W=W, nom=nom)); return s[-1]
def grille(P, ferme=False):                              # P : (rangs, colonnes, 3) ; faces vers l'extérieur si les colonnes tournent dans le sens direct vu du dessus
    m, n = P.shape[:2]; i, j = np.meshgrid(np.arange(m-1), np.arange(n if ferme else n-1), indexing='ij'); a = i*n+j; b = i*n+(j+1)%n
    U = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[m//2], axis=0), axis=1))]; H = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, n//2], axis=0), axis=1))]
    return P.reshape(-1, 3), np.stack([a, a+n, b+n, b], -1).reshape(-1, 4), np.stack(np.broadcast_arrays(U[None, :], H[:, None]), -1).reshape(-1, 2)
# une lame : bande qui suit la courbe K (n,3), normales N vers l'extérieur ; du haut vers le bas, le bas avance et se retourne (épaisseur visible)
def lame(K, N, haut, avance, fin, ventre=0.0, bas=None, bout=True, monte=None):
    e = C['epaisseur']; Y = np.array([0., 1, 0]); h = haut
    prof = [(0, 0), (.45*avance+ventre, -.5*h), (avance, -h+.0022), (avance-.0014, -h), (avance-e-.001, -h+.002), (avance-e-.002, -h+.016)] if fin else [(0, 0), (avance, -h), (avance-e-.001, -h+.004)]
    if bout: K = np.concatenate([K[:1]-N[:1]*e*1.6, K, K[-1:]-N[-1:]*e*1.6]); N = np.concatenate([N[:1], N, N[-1:]]); monte = None if monte is None else np.r_[monte[:1], monte, monte[-1:]]
    m = np.zeros(len(K)) if monte is None else monte
    V, F, U = grille(np.stack([K+N*o+Y*(y+(m[:, None] if y < -.5*h else 0)) for o, y in prof])); U[:, 1] = np.repeat(np.clip([-y/h for _, y in prof], 0, 1), len(K)); return V, F, U      # v : 0 en haut de la lame, 1 au bord bas

# ---------- mesures sur le corps ----------
tronc = W0[:, [ix['bassin'], ix['dos'], ix['torse']]].sum(1)
def points(F, w=None, k=3):                              # nuage dense sur la peau
    a, b, c, d = (B[F[:, i]] for i in range(4)); r = [a*(1-u)*(1-v)+b*u*(1-v)+c*u*v+d*(1-u)*v for u in np.linspace(0, 1, k) for v in np.linspace(0, 1, k)]
    q = None if w is None else [w[F].mean(1)]*len(r); return np.concatenate(r), None if q is None else np.concatenate(q)
PT, TT = points(COL, tronc); PT = PT[TT > .7]
def tour_corps(y):                                       # rayon du tronc à la hauteur y, lissé et symétrique : (centre z, coefficients)
    P = PT[np.abs(PT[:, 1]-y) < .014][:, [0, 2]]; P = np.r_[P, P*[-1, 1]]; H = P[ConvexHull(P).vertices]; z = (H[:, 1].max()+H[:, 1].min())/2; th = np.linspace(0, 2*np.pi, 90, endpoint=False); d = np.stack([np.sin(th), np.cos(th)], 1); r = []
    A = H-[0, z]; E = np.roll(A, -1, 0)-A
    for q in d: M = q[0]*E[:, 1]-q[1]*E[:, 0]; t = (A[:, 0]*E[:, 1]-A[:, 1]*E[:, 0])/np.where(np.abs(M) < 1e-9, 1e-9, M); u = (A[:, 0]*q[1]-A[:, 1]*q[0])/np.where(np.abs(M) < 1e-9, 1e-9, M); r.append(t[(u >= -1e-6) & (u <= 1+1e-6) & (t > 0)].max())
    X = np.stack([np.cos(k*th) for k in range(6)], 1); return z, np.linalg.lstsq(X, np.array(r), rcond=None)[0]
YS = np.linspace(.93, 1.44, 27); TC = [tour_corps(y) for y in YS]; TZ = np.array([t[0] for t in TC]); TK = np.array([t[1] for t in TC])
def tour(y, th, jeu):                                    # points et normales autour du tronc ; th : 0 devant, + vers sa gauche
    z = np.interp(y, YS, TZ); k = np.array([np.interp(y, YS, TK[:, i]) for i in range(6)]); r = sum(k[i]*np.cos(i*th) for i in range(6))+jeu; dr = sum(-i*k[i]*np.sin(i*th) for i in range(6))
    s, c = np.sin(th), np.cos(th); P = np.stack([r*s, np.full_like(th, y), z+r*c], -1); T = np.stack([dr*s+r*c, 0*th, dr*c-r*s], -1); return P, uni(np.stack([-T[:, 2], 0*th, T[:, 0]], -1))
def gaine(a, b, sel, avant):                             # rayon d'un membre autour de l'axe a-b : f(s, phi) ; phi = 0 vers `avant`
    Q = points(COL[np.isin(COL, np.where(sel)[0]).all(1)])[0]; ax = b-a; L = np.linalg.norm(ax); ax = ax/L; u = uni(avant-ax*(avant@ax)); v = np.cross(ax, u); q = Q-a; s = q@ax/L; x, y = q@u, q@v; ph = np.arctan2(y, x); r = np.hypot(x, y)
    T = cKDTree(np.stack([s*4, np.cos(ph), np.sin(ph)], 1))
    def f(S, PH):
        d, i = T.query(np.stack([S*4, np.cos(PH), np.sin(PH)], -1).reshape(-1, 3), k=24); w = np.exp(-(d/.16)**2)+1e-9; return ((r[i]*w).sum(1)/w.sum(1)).reshape(S.shape)
    pos = lambda S, PH, R: a+S[..., None]*ax*L+(np.cos(PH)*R)[..., None]*u+(np.sin(PH)*R)[..., None]*v
    return f, pos, L
miroir = lambda p: p*np.array([-1, 1, 1])
def tube(P, r, n=6, uvk=1.0):                            # cordon
    P = np.asarray(P, float); T = uni(np.gradient(P, axis=0)); u = uni(np.cross(T, [.13, .97, .2])); v = np.cross(T, u); a = np.linspace(0, 2*np.pi, n, endpoint=False); r = np.broadcast_to(r, len(P)); G = np.stack([P+(u*np.cos(q)+v*np.sin(q))*r[:, None] for q in a], 1); return grille(G[:, ::-1], True)

def construire(fin=1):
    L = Lot(); nn = lambda a, b: a if fin else b; c = C['plastron']; J = C['dessous']
    # ---------- plastron : lames sur le tronc ----------
    for k in range(c['rangs']-1, -1, -1):
        y = c['bas']+k*c['pas']; th = np.linspace(-np.pi, np.pi, nn(45, 25)); K, N = tour(y+c['haut'], th, J); K2, _ = tour(y, th, J); K = np.c_[K2[:, 0]*.5+K[:, 0]*.5, K[:, 1], K2[:, 2]*.5+K[:, 2]*.5]; L.piece('laque', *lame(K, N, c['haut'], C['avance'], fin, .0015, bout=False), 'torse' if k > 1 else 'dos', nom='plastron')
    for cote, q in ((0, 'devant'), (np.pi, 'dos')):
        for k, (a, j) in enumerate(c[q]):
            y = c['bas']+(c['rangs']+k)*c['pas']; th = cote+np.linspace(-rad(a), rad(a), nn(23, 9)); K, N = tour(y+c['haut'], th, J+j*.3); K[:, 1] += .010*np.cos(np.linspace(-1, 1, len(th))*np.pi/2)*0; L.piece('laque', *lame(K, N, c['haut'], C['avance'], fin, .001), 'torse', nom='plastron')
        y = c['bas']+(c['rangs']+len(c[q]))*c['pas']; a = rad(c[q][-1][0]-(6 if cote == 0 else 2)); t = np.linspace(-1, 1, nn(21, 9)); K, N = tour(y+c['plaque'], cote+t*a, J+.004); K[:, 1] -= .012*(1-np.abs(t)**3); L.piece('fer', *lame(K, N, c['plaque']+.004, .007, fin, .004, monte=.012*(1-np.abs(t)**3)), 'torse', nom='plaque')
        V, F, U = tube(K+N*.002, .0042, nn(6, 4)); L.piece('fer', V, F, U, 'torse', nom='plaque')
    # bretelles : bandes laquées par-dessus les épaules
    for s in (1, -1):
        x = .098; dessus = B[ut][(np.abs(B[ut][:, 0]-x) < .02) & (B[ut][:, 1] > 1.28)]; a = np.arctan2(dessus[:, 1]-1.33, dessus[:, 2]+.02); r = np.hypot(dessus[:, 1]-1.33, dessus[:, 2]+.02); t = np.linspace(rad(8), rad(166), nn(15, 7)); R = np.array([(r*np.exp(-((a-q)/.25)**2)).sum()/np.exp(-((a-q)/.25)**2).sum() for q in t])+.030
        M = np.stack([0*t, 1.33+R*np.sin(t), -.02+R*np.cos(t)], 1); N = uni(np.stack([0*t, np.sin(t), np.cos(t)], 1)); g = []
        for u, o in ((-1, -.004), (-1, 0), (-.8, .003), (.8, .003), (1, 0), (1, -.004)): q = M+N*o; q = q+np.array([1, 0, 0])*(x+u*(.030-.006*np.sin((t-t[0])/(t[-1]-t[0])*np.pi)))[:, None]; g.append(q*[s, 1, 1])
        G = np.stack(g); G = G if s < 0 else G[:, ::-1]; L.piece('laque', *grille(G), 'torse', nom='bretelle')
    # ceinture de tissu nouée sur la taille, deux tours de cordon
    th = np.linspace(-np.pi, np.pi, nn(49, 21)); y0 = c['bas']+.030; G = []
    for o, dy in ((.004, .024), (.012, .018), (.0145, .004), (.013, -.012), (.004, -.020)): K, N = tour(y0+.02, th, J+C['avance']+o); K[:, 1] = y0+dy+.004*np.sin(th*3+dy*90)+.0035*bruit(np.c_[th*4, np.full_like(th, dy*160), th*0], 1, 3); G.append(K)
    L.piece('ceinture', *grille(np.stack(G)), 'dos', nom='ceinture')
    K, N = tour(y0+.02, np.array([rad(16)]), J+.024); n0 = K[0]+[0, -.018, 0]
    for q, (dx, dy, dz, l) in enumerate(((.055, .012, .004, .5), (-.055, .016, .004, .5), (.026, -.125, .010, 1), (-.022, -.150, .012, 1))):
        t = np.linspace(0, 1, nn(12, 6)); P = n0+np.outer(t, [dx, dy, dz])+np.outer(np.sin(t*np.pi), [0, .020 if q < 2 else 0, .016]); l0 = .010+.012*np.sin(np.clip(t*1.15, 0, 1)*np.pi*.5)*(1 if q < 2 else .55); b = np.array([0, 1, 0]) if q < 2 else np.array([1, 0, 0]); G = np.stack([P+b*o*l0[:, None]+np.array([0, 0, 1])*(z+.003*np.sin(t*9+o*2))[:, None] for o, z in ((-1, 0*t), (-.4, .005+0*t), (.4, .003+0*t), (1, -.001+0*t))]); L.piece('ceinture', *grille(G if q >= 2 else G[::-1]), 'bassin' if q >= 2 else 'dos', nom='ceinture')
    a = np.linspace(0, 2*np.pi, nn(14, 8), endpoint=False); G = np.stack([n0+np.stack([.024*np.cos(a)*r, .021*np.sin(a)*r, np.full_like(a, z)], 1) for r, z in ((1, -.006), (1.02, .008), (.7, .019), (.05, .022))]); L.piece('ceinture', *grille(G[:, ::-1], True), 'dos', nom='ceinture')
    # ---------- jupe de plaques : sept pans, un os chacun ----------
    c = C['jupe']
    for i, a in enumerate(c['angles']):
        (T,), (N,) = tour(c['y'], np.array([rad(a)]), J+.010); b = np.cross([0, 1, 0], N); ajoute_os(f'jupe{i}', T, 'bassin'); p = rad(c['penche']); bas = -np.array([0, 1, 0])*np.cos(p)+N*np.sin(p); nor = N*np.cos(p)+np.array([0, 1, 0])*np.sin(p)
        for k in range(c['rangs']-1, -1, -1):
            u = np.linspace(-1, 1, nn(11, 5)); w = c['demi']*(1 if abs(a) < 120 else .96)+c['elargit']*k; R = .24; f = u*w/R; O = T+bas*(k*c['pas']-.006); V, F, U = lame(np.stack([np.sin(f)*R, 0*f, (np.cos(f)-1)*R], 1), np.stack([np.sin(f), 0*f, np.cos(f)], 1), c['haut'], C['avance'], fin, .001); V = O+V[:, :1]*b+V[:, 1:2]*-bas+V[:, 2:]*nor; L.piece('laque', V, F, U, f'jupe{i}', nom='jupe')
        for u in (-.55, 0, .55): f = u*c['demi']/.24; o = T+b*np.sin(f)*.24+nor*((np.cos(f)-1)*.24+.005); L.piece('soie', *tube([o+np.array([0, .030, 0])-N*.004, o+[0, .012, 0], o+bas*.012], .0036, nn(5, 3)), 'bassin', nom='attache')
    # ---------- plaques d'épaule ----------
    c = C['epaule']
    for s, cote in ((1, '.l'), (-1, '.r')):
        O = np.array([c['x'], c['y'], c['z']]); ajoute_os('epaule'+cote, O*[s, 1, 1], 'clav'+cote); R = c['rayon']; u = np.linspace(-1, 1, nn(15, 6)); f = u*c['large']/2/R; cadre = lambda V: (O+np.stack([V[:, 2], V[:, 1], -V[:, 0]], 1))*[s, 1, 1]; ret = (lambda F: F) if s > 0 else (lambda F: F[:, ::-1])
        for k in range(c['rangs']-1, -1, -1):
            V, F, U = lame(np.stack([np.sin(f)*R, 0*f-c['tete']+.012-k*c['pas'], (np.cos(f)-1)*R+.014*k/4], 1), np.stack([np.sin(f), 0*f, np.cos(f)], 1), c['haut'], C['avance'], fin, .001); L.piece('laque', cadre(V), ret(F), U, 'epaule'+cote, nom='epaule')
        G = np.stack([np.stack([np.sin(f)*R*l, np.full_like(f, y), (np.cos(f)-1)*R+z], 1) for l, y, z in ((.97, .006, -.034), (.985, .009, -.020), (1, .006, -.004), (1.01, -.004, .003), (1.01, -.022, .0045), (1.01, -c['tete'], .006), (1.0, -c['tete']-.002, .003))]); V, F, U = grille(G); L.piece('laquen', cadre(V), ret(F), U, 'epaule'+cote, nom='epaule')
        for u in (-.45, .45): P = O+np.array([[-.020, .006, 0], [-.045, .020, 0], [-.085, .022, 0], [-.118, .014, 0]])+[0, 0, -u*.10]; L.piece('soie', *tube(P*[s, 1, 1], .0042, nn(5, 3)), 'clav'+cote, nom='attache')
    # ---------- cuissards, jambières ----------
    for s, cote in ((1, '.l'), (-1, '.r')):
        g = lambda V: V*[s, 1, 1]; tour_f = (lambda F: F) if s > 0 else (lambda F: F[:, ::-1]); hanche, genou, chev = ART['cuisse.l'], ART['tibia.l'], ART['pied.l']; c = C['cuissard']; f, pos, l = gaine(hanche, genou, W0[:, ix['cuisse.l']] > .35, np.array([.18, 0, 1.]))
        S = np.linspace(c['bas'], c['haut'], nn(15, 7)); PH = np.linspace(rad(c['angle']), -rad(c['angle']*.72), nn(21, 9)); SS, PP = np.meshgrid(S, PH, indexing='ij'); R = f(SS, PP); R = R*.4+R.max(1, keepdims=True)*.6+c['jeu']+.012*SS; G = pos(SS, PP, R); G = np.concatenate([G, pos(SS[-1:], PP[-1:], R[-1:]-.004)]); V, F, U = grille(G); w = np.zeros((len(V), len(OS)+0)); q = lisse(.42, .16, np.repeat(np.r_[S, S[-1]], len(PH)))*.45; w[:, ix['cuisse'+cote]] = 1-q; w[:, ix['bassin']] = q
        L.piece('mailles', g(V), tour_f(F), U, W=w, nom='cuissard'); G2 = pos(SS[-1], PP[-1], R[-1]+.002); w2 = np.zeros((len(PH)*nn(6, 4), len(OS))); w2[:, ix['cuisse'+cote]] = 1; V, F, U = tube(G2, .0050, nn(6, 4)); L.piece('gant', g(V), tour_f(F), U, W=w2, nom='cuissard')
        c = C['jambiere']; f, pos, l = gaine(genou, chev, (W0[:, ix['tibia.l']] > .3), np.array([.10, 0, 1.])); n = nn(43, 15); PH = np.linspace(rad(c['angle']), -rad(c['angle']), n); S = np.linspace(c['haut'], c['bas'], nn(13, 5)); SS, PP = np.meshgrid(S, PH, indexing='ij'); t = np.linspace(0, 1, n); R = f(SS, PP); R = np.maximum(R, R.mean(1, keepdims=True)*.92)+c['jeu']
        lat = (np.abs(((t*c['lattes'])%1)-.5) < .33)*.0034 if fin else 0; milieu = (SS > .16) & (SS < .86); R1 = R+np.where(milieu, lat, .0022); G = pos(SS, PP, R1); G = np.concatenate([pos(SS[:1], PP[:1], R1[:1]-.005), G, pos(SS[-1:], PP[-1:], R1[-1:]-.005)]); V, F, U = grille(G); L.piece('fer', g(V), tour_f(F), U, 'tibia'+cote, nom='jambiere')
        for sv in (.22, .74):                               # liens de la jambière
            ph = np.linspace(0, 2*np.pi, nn(22, 9)); q = pos(np.full_like(ph, sv), ph, np.maximum(f(np.full_like(ph, sv), ph), .03)+c['jeu']*(1-lisse(rad(100), rad(130), np.abs(np.where(ph > np.pi, ph-2*np.pi, ph))))+.0065); V, F, U = tube(q, .0045, nn(5, 3)); L.piece('gant', g(V), tour_f(F), U, 'tibia'+cote, nom='lien')
        u = np.linspace(-1, 1, nn(15, 7)); Gk = []                                                            # genouillère
        for yv, w_, o in ((-.052, .86, -.008), (-.032, .97, .004), (0, 1, .018), (.024, .90, .014), (.044, .70, -.002), (.050, .60, -.012)): ph = u*rad(62)*w_; Rk = .070+o-.006*(u**2); Gk.append(genou+np.stack([np.sin(ph)*Rk*1.02+.012, np.full_like(ph, yv-.026), np.cos(ph)*Rk+.004], 1))
        V, F, U = grille(np.stack(Gk)[::-1]); w = np.zeros((len(V), len(OS))); q = lisse(genou[1]-.03, genou[1]+.03, V[:, 1])*.45; w[:, ix['cuisse'+cote]] = q; w[:, ix['tibia'+cote]] = 1-q; L.piece('laquen', g(V), tour_f(F), U, W=w, nom='genou')
    # ---------- bras : lattes de fer sur la manche, disque du coude, dos de main ----------
    for s, cote in ((1, '.l'), (-1, '.r')):
        g = lambda V: V*[s, 1, 1]; tf = (lambda F: F) if s > 0 else (lambda F: F[:, ::-1]); coude, poi, ep = ART['avb.l'], ART['main.l'], ART['bras.l']; f, pos, l = gaine(coude, poi, W0[:, [ix['avb.l'], ix['avbb.l']]].sum(1) > .5, np.array([.75, .55, -.25]))
        for k in range(nn(6, 4)):
            ph0 = rad(-78+k*156/nn(5, 3)); u = np.array([-1, -.8, 0, .8, 1]) if fin else np.array([-1, 0, 1]); S = np.linspace(.17, .90, nn(7, 3)); SS, U_ = np.meshgrid(S, u, indexing='ij'); r = f(SS, ph0+0*SS); Rm = r.mean(); PP = ph0-U_*.0088/Rm*nn(1, 1.4); R = r+.0125+np.where(np.abs(U_) > .95, -.004, .0015*(1-U_**2)); V, F, U = grille(pos(SS, PP, R)); w = np.zeros((len(V), len(OS))); q = lisse(.35, .75, SS.ravel()); w[:, ix['avb'+cote]] = 1-q; w[:, ix['avbb'+cote]] = q; L.piece('fer', g(V), tf(F), U, W=w, nom='latte')
        a = np.linspace(0, 2*np.pi, nn(16, 8), endpoint=False); ax = uni(coude-(ep+poi)/2); e1 = uni(np.cross(ax, [0, 1, .3])); e2 = np.cross(ax, e1); G = np.stack([coude+ax*(.047+z)+(np.outer(np.cos(a), e1)+np.outer(np.sin(a), e2))*r for r, z in ((.034, -.012), (.035, -.006), (.028, .001), (.014, .006), (.001, .008))]); V, F, U = grille(G[:, ::-1], True); L.piece('fer', g(V), tf(F), U, 'brasb'+cote, nom='coude')
        f, pos, l = gaine(ep, coude, W0[:, [ix['bras.l'], ix['brasb.l']]].sum(1) > .5, np.array([.7, .7, 0.]))
    casque(L, fin, nn); return L

def casque(L, fin, nn):
    c = C['casque']; O = np.array(c['centre'], float); rx, rz, h = c['rx'], c['rz'], c['h']; e = 'tete'
    # bol à côtes : chaque côte est un pli fin, plus haut vers l'arrière
    n = c['cotes']; th = np.linspace(0, 2*np.pi, n, endpoint=False); G = []; crete = np.zeros(n)
    if fin: q = 2*np.pi/n; th = (th[:, None]+np.array([-.13, 0, .13])*q).ravel(); crete = np.tile([0, 1, 0], n); n *= 3
    for t in np.linspace(0, 1, nn(9, 6)):
        a = t*np.pi/2*.965; r = np.cos(a)**.82; y = h*np.sin(a)**.95; rel = crete*.0032*(1-t**5); G.append(O+np.stack([(rx*r+rel)*np.sin(th), y+.008*np.cos(th+np.pi)*np.sin(a), (rz*r+rel)*np.cos(th)-.010*np.sin(a)], 1))
    L.piece('fer', *grille(np.stack(G)[::-1], True), e, nom='bol')
    a = np.linspace(0, 2*np.pi, nn(16, 8), endpoint=False); som = O+[0, h-.001, -.010]; L.piece('or', *grille(np.stack([som+np.stack([r*np.sin(a), 0*a+y, r*np.cos(a)], 1) for r, y in ((.004, .003), (.007, .011), (.011, .010), (.012, .005), (.019, .003), (.020, -.004))]), True), e, nom='sommet')
    th = np.linspace(0, 2*np.pi, nn(49, 25)); G = np.stack([O+np.stack([(rx+o)*np.sin(th), 0*th+y, (rz+o)*np.cos(th)], 1) for o, y in ((.001, .017), (.004, .015), (.0045, .002), (.003, -.004), (-.002, -.004))]); L.piece('fer', *grille(G), e, nom='bandeau')
    # visière
    u = np.linspace(-1, 1, nn(25, 9)); a = u*rad(72); V0 = c['visiere']; G = []
    for t, dz in ((0, 0), (.35, -.001), (.7, -.006), (1, -.017), (1.0, -.0195), (.9, -.0165)): r = V0*(1-.62*np.abs(u)**2.4)*t; G.append(O+np.stack([(rx+.002+r*.62)*np.sin(a), 0*a+dz-.004*np.abs(u)**2, (rz+.002+r)*np.cos(a)], 1))
    L.piece('fer', *grille(np.stack(G)), e, nom='visiere')
    # couvre-nuque : lames évasées, ouvertes devant ; les premières se retournent en ailes
    q = c['nuque']; ouv = rad(q['ouvre'])
    for k in range(q['rangs']-1, -1, -1):
        th = np.linspace(ouv+.05*k, 2*np.pi-ouv-.05*k, nn(33, 13)); o = .004+q['evase']*k+.006*(k > 2)*(k-2); K = O+np.stack([(rx+o)*np.sin(th), 0*th+.004-k*q['pas']+.010*np.cos(th)*(k/4), (rz+o)*np.cos(th)], 1); N = uni(np.stack([np.sin(th)/rx, 0*th, np.cos(th)/rz], 1)); L.piece('laque', *lame(K, N, q['haut'], .022, fin, .003), e, nom='nuque')
    for s in (1, -1):                                       # ailes retournées
        t = np.linspace(0, 1, nn(9, 5)); v = np.linspace(0, 1, nn(5, 3)); T, Vv = np.meshgrid(t, v, indexing='ij'); a0 = ouv+.02; base = O+np.array([(rx+.006)*np.sin(a0), .000, (rz+.006)*np.cos(a0)]); X = .020*np.sin(T*np.pi*.62)+.050*T**1.3; Z = .012*np.sin(T*np.pi)*1.6-.030*T**1.6; Y = .004-Vv*(.052-.010*T)+.012*T; P = base+np.stack([X, Y, Z], -1); ep = np.array([.002, 0, .003]); G = np.concatenate([P, (P-ep)[::-1]]); G = G*[s, 1, 1]; L.piece('fer', *grille(G if s < 0 else G[:, ::-1]), e, nom='aile')
        d = base+np.array([.052, -.018, .000]); a = np.linspace(0, 2*np.pi, nn(12, 6), endpoint=False); G = np.stack([(d+np.stack([r*np.cos(a), r*np.sin(a), 0*a+z+.0065-.25*r*np.cos(a)], 1))*[s, 1, 1] for r, z in ((.010, 0), (.0095, .003), (.004, .0045), (.0004, .005))]); L.piece('or', *grille(G if s < 0 else G[:, ::-1], True), e, nom='aile')
    # croissant : lame d'or mince, pointes effilées
    R, ep = c['croissant']; n = nn(41, 17); a = np.linspace(rad(-24), rad(204), n); t = np.linspace(-1, 1, n); l = ep*(1-np.abs(t)**2.2)**.8+.0012; cy = O+np.array([0, h*.50+R*.98, rz*.80+.018]); G = []
    for o, z in ((-1, 0), (-.86, .0022), (0, .0036), (.86, .0022), (1, 0), (.86, -.0018), (-.86, -.0018)): r = R-l/2+o*l/2; G.append(cy+np.stack([r*np.cos(-a), r*np.sin(-a), 0*a+z+.10*(r*np.sin(-a)/R+1)*0-.020*(1+np.sin(-a))], 1))
    L.piece('or', *grille(np.stack(G+G[:1])), e, nom='croissant'); P = np.array([[0, .020, rz+.004], [0, .045, rz*.955+.012], [0, .070, rz*.86+.018]])+O; L.piece('fer', *tube(P, .006, nn(6, 4)), e, nom='croissant')
    masque(L, fin, nn)

def masque(L, fin, nn):                                  # masque de fer : relief du visage libre, adouci, puis sourcils, rides et fentes
    Z0 = .046; P, _ = points(CORPS); P = P[(P[:, 1] > 1.49) & (P[:, 1] < 1.70) & (P[:, 2] > Z0-.03) & (np.abs(P[:, 0]) < .080)]; T = cKDTree(np.c_[np.arctan2(P[:, 0], P[:, 2]-Z0)*.10, P[:, 1]]); r = np.hypot(P[:, 0], P[:, 2]-Z0)
    m, n = nn(37, 15), nn(47, 17); th = np.linspace(-rad(97), rad(97), n); y = np.linspace(1.668, 1.518, m); TH, Y = np.meshgrid(th, y); d, i = T.query(np.stack([TH*.10, Y], -1).reshape(-1, 2), k=220); w = np.exp(-(d/.0085)**2)+1e-12; R = ((r[i]*w).sum(1)/w.sum(1)).reshape(Y.shape); a = np.abs(TH); X = np.sin(TH)*R; ax = np.abs(X)
    R = R+.0085; g = lambda x, c, s: np.exp(-((x-c)/s)**2)
    R += .0125*g(Y, 1.6530+.42*np.maximum(ax-.010, 0), .0050)*lisse(.003, .014, ax)*(1-lisse(.050, .066, ax))      # sourcils froncés
    R += .0070*g(ax, 0, .0085)*lisse(1.655, 1.615, Y)*lisse(1.585, 1.600, Y); R -= .0045*g(ax, .030, .012)*g(Y, 1.622, .008)                                           # arête du nez
    for k in range(3): R += .0058*g(Y, 1.619-.017*k-.75*np.maximum(ax-.024, 0), .0036)*lisse(.020, .030, ax)*(1-lisse(.058, .070, ax))  # rides des joues
    R += .0045*g(Y, 1.545+1.6*(ax-.0)**2*6, .0060)*(1-lisse(.024, .036, ax)); R -= .0040*g(Y, 1.532, .0055)*(1-lisse(.012, .030, ax)); R += .006*lisse(1.530, 1.518, Y)*(1-lisse(.02, .05, ax))
    R -= .0055*sum(np.exp(-(((np.sin(TH)*.105-sg*.0335)/.022)**2+((Y-1.6385-.34*(np.abs(np.sin(TH)*.105)-.0335))/.0095)**2)**1.5) for sg in (1, -1)); R = np.where(a > rad(80), R+.004*np.sin((a-rad(80))/rad(17)*np.pi), R); p = np.stack([np.sin(TH)*R, Y, Z0+np.cos(TH)*R], -1); V, F, U = grille(p); c = V[F].mean(1); cx = np.abs(c[:, 0])
    L.piece('fer', V, F, U, 'tete', nom='masque'); Rl = lambda x, y_: np.array([np.interp(np.arcsin(np.clip(a_/.105, -1, 1)), th, np.array([np.interp(-b_, -y, R[:, q]) for q in range(n)])) for a_, b_ in zip(x, y_)])
    def tache(mat, X_, Y_, o):                           # forme plate posée sur le relief du masque
        t_ = np.arcsin(np.clip(X_/.105, -1, 1)); c_ = [X_.mean(), Y_.mean()]; A_ = []
        for l in (1, .55, .02): xx, yy = c_[0]+(X_-c_[0])*l, c_[1]+(Y_-c_[1])*l; tt = np.arcsin(np.clip(xx/.105, -1, 1)); rr = Rl(xx, yy)+o; A_.append(np.stack([np.sin(tt)*rr, yy, Z0+np.cos(tt)*rr], -1))
        L.piece(mat, *grille(np.stack(A_), True), 'tete', nom='masque')
    a_ = np.linspace(0, 2*np.pi, nn(16, 8), endpoint=False)
    for sg in (1, -1): u_ = np.cos(a_); v_ = np.sin(a_); X_ = .0335+.0195*u_; Y_ = 1.6385+.34*(X_-.0335)+np.where(v_ > 0, .0050, .0062)*np.abs(v_)**.8*np.sign(v_)*(1-.25*u_); X_, Y_ = (X_, Y_) if sg > 0 else (-X_[::-1], Y_[::-1]); tache('ombre', X_[::-1], Y_[::-1], .0011)
    u_ = np.cos(a_); v_ = np.sin(a_); X_ = .031*u_; Y_ = 1.5655-13*X_**2+np.where(v_ > 0, .0052, .0045)*np.sign(v_)*np.abs(v_)**.7; tache('ombre', X_[::-1], Y_[::-1], .0011)
    for x_ in (-.0165, .0165): b_ = np.array([-.0028, .0028, .0006]); X_ = x_+b_; Y_ = 1.5655-13*x_**2+np.array([.0046, .0046, -.0042]); tache('or', X_, Y_, .0026)
    q = p[:, :, :].copy(); dir_ = uni(np.stack([np.sin(TH), 0*TH, np.cos(TH)], -1)); bord = np.stack([p[-1], p[-1]-dir_[-1]*.006+[0, .002, 0], p[-1]-dir_[-1]*.008+[0, .014, 0]]); L.piece('fer', *grille(bord), 'tete', nom='masque')
    # gorge : lames qui pendent sous le menton
    for k in (3, 2, 1, 0):
        t = np.linspace(-1, 1, nn(23, 9)); a = t*rad(84-3*k); rx, rz = .070+.012*k, .092+.013*k; K = np.stack([np.sin(a)*rx, 0*a+1.533-.027*k+.030*np.abs(t)**2.2, .040+np.cos(a)*rz-.004], 1); N = uni(np.stack([np.sin(a)/rx, 0*a, np.cos(a)/rz], 1)); L.piece('laque', *lame(K, N, .036, .008, fin, .001), 'cou' if k else 'tete', nom='gorge')
    for sg in (1, -1):                                   # cordon du casque
        P = np.array([[.103, 1.690, .075], [.098, 1.640, .092], [.080, 1.580, .118], [.045, 1.534, .150], [.012, 1.522, .168]])*[sg, 1, 1]; t = np.linspace(0, 4, nn(14, 6)); Q = np.stack([np.interp(t, range(5), P[:, j]) for j in range(3)], 1); Q[1:-1] = (Q[:-2]+2*Q[1:-1]+Q[2:])/4; L.piece('soie', *tube(Q, .0042, nn(6, 3)), 'tete', nom='cordon')
    a = np.linspace(0, 2*np.pi, nn(12, 6), endpoint=False); c0 = np.array([0, 1.520, .172]); L.piece('soie', *grille(np.stack([c0+np.stack([.013*q_*np.cos(a), .010*q_*np.sin(a), 0*a+z], 1) for q_, z in ((.4, -.008), (1, -.003), (1, .005), (.3, .011))])[:, ::-1], True), 'tete', nom='cordon')
    for sg in (1, -1): t = np.linspace(0, 1, nn(9, 4)); L.piece('soie', *tube(c0+np.stack([sg*(.006+.016*t), -.075*t, .004+.006*np.sin(t*3)], 1), .0040, nn(6, 3)), 'cou', nom='cordon')

def subdivise(V, F, A):                                  # une passe : chaque quadrilatère en quatre ; A : attributs portés par les sommets
    E = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1); u, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(F.shape); n = len(V); q = lambda X: np.concatenate([X, X[u].mean(1), X[F].mean(1)]); m = n+inv; c = (n+len(u)+np.arange(len(F)))
    return q(V), np.concatenate([np.stack([F[:, k], m[:, k], c, m[:, (k+3)%4]], 1) for k in range(4)]), q(A)
def voisins(F, n):
    from scipy.sparse import coo_matrix, diags
    a = np.concatenate([F.ravel(), np.roll(F, -1, 1).ravel()]); b = np.concatenate([np.roll(F, -1, 1).ravel(), F.ravel()]); M = coo_matrix((np.ones(len(a)), (a, b)), (n, n)).tocsr(); M.data[:] = 1; return diags(1/np.maximum(np.asarray(M.sum(1)).ravel(), 1))@M
def normales(V, F):
    N = np.zeros_like(V); d = np.cross(V[F[:, 2]]-V[F[:, 0]], V[F[:, 3]]-V[F[:, 1]])
    for k in range(4): np.add.at(N, F[:, k], d)
    return uni(N)
def compacte(V, F, *A): u, i = np.unique(F, return_inverse=True); return (V[u], i.reshape(F.shape), *[a[u] for a in A])
def libre(V, F): E = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1); u, c = np.unique(E, axis=0, return_counts=True); m = np.zeros(len(V), bool); m[u[c == 1].ravel()] = 1; return m
def alleger(V, F, UVc, W, cible):                        # réduction par Blender ; garde les coordonnées de texture et les poids
    import bpy, bmesh
    me = bpy.data.meshes.new('t'); me.from_pydata(V.tolist(), [], [tuple(dict.fromkeys(f)) for f in F.tolist()]); l = me.uv_layers.new(name='u'); li = [k for f in F.tolist() for k in range(len(dict.fromkeys(f)))]; fi = [i for i, f in enumerate(F.tolist()) for _ in dict.fromkeys(f)]; l.data.foreach_set('uv', UVc[fi, li].ravel()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
    t = sum(len(p.vertices)-2 for p in me.polygons); o.modifiers.new('t', 'TRIANGULATE'); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, cible/t); d.use_collapse_triangulate = True; e = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); V2 = np.array([v.co[:] for v in e.vertices]); F2 = np.array([list(p.vertices)+[p.vertices[2]] for p in e.polygons]); U2 = np.empty(len(e.loops)*2); e.uv_layers[0].data.foreach_get('uv', U2); U2 = U2.reshape(-1, 3, 2); U2 = np.concatenate([U2, U2[:, 2:]], 1); bpy.data.objects.remove(o)
    d_, i = cKDTree(V).query(V2, k=3); w = 1/(d_+1e-6); return V2, F2, U2, (W[i]*w[..., None]).sum(1)/w.sum(1)[:, None]
def coins(V, F, UVc, W):                                 # un sommet par couple (point, coordonnée de texture)
    k = np.c_[F.ravel(), np.round(UVc.reshape(-1, 2)*1e4).astype(np.int64)]; u, a, i = np.unique(k, axis=0, return_index=True, return_inverse=True); return V[u[:, 0]], i.reshape(F.shape), UVc.reshape(-1, 2)[a], W[u[:, 0]]
def cyl(V, F, a, b, avant, ray):                         # coordonnées de texture autour d'un axe, sans couture étirée
    ax = uni(b-a); u = uni(avant-ax*(avant@ax)); v = np.cross(ax, u); q = V-a; ph = np.arctan2(q@v, q@u)[F]; ph = np.where(ph-ph[:, :1] > np.pi, ph-2*np.pi, np.where(ph-ph[:, :1] < -np.pi, ph+2*np.pi, ph)); return np.stack([ph*ray, (q@ax)[F]], -1)

def vetements(L, fin):
    bras = [W0[:, [ix[a+c] for a in ('bras', 'brasb', 'avb', 'avbb')]].sum(1) for c in ('.l', '.r')]; jambe = [W0[:, [ix[a+c] for a in ('cuisse', 'tibia')]].sum(1) for c in ('.l', '.r')]; pied = [W0[:, [ix[a+c] for a in ('pied', 'orteil')]].sum(1) for c in ('.l', '.r')]
    f = COL; yc = B[f][:, :, 1]; cache = (tronc[f].min(1) > .55) & (yc.min(1) > 1.045) & (yc.max(1) < 1.27); f = f[~cache & (sum(pied)[f].mean(1) < .5)]
    V, F, W = compacte(B, f, W0)
    for _ in range(2 if fin else 1): V, F, W = subdivise(V, F, W)
    M = voisins(F, len(V)); bord = libre(V, F)
    for _ in range(10): V = np.where(bord[:, None], V, V*.4+(M@V)*.6)
    N = normales(V, F); s = np.sign(V[:, 0]); A = V*np.c_[s, s*0+1, s*0+1]; ep, co, po = ART['bras.l'], ART['avb.l'], ART['main.l']; ha, ge, ch = ART['cuisse.l'], ART['tibia.l'], ART['pied.l']; g = lambda x, c, l: np.exp(-((x-c)/l)**2)
    sb = np.where(((A-co)@uni(po-co)) > 0, 1+((A-co)@uni(po-co))/np.linalg.norm(po-co), ((A-ep)@uni(co-ep))/np.linalg.norm(co-ep)); wb = W[:, [ix[a+c] for a in ('bras', 'brasb', 'avb', 'avbb') for c in ('.l', '.r')]].sum(1); sj = np.where(A[:, 1] < ge[1], 1+(ge[1]-A[:, 1])/(ge[1]-ch[1]), (ha[1]-A[:, 1])/(ha[1]-ge[1])); wj = W[:, [ix[a+c] for a in ('cuisse', 'tibia') for c in ('.l', '.r')]].sum(1)
    vb = .010+.012*lisse(.05, .5, sb)*(1-lisse(1.0, 1.35, sb))+.007*g(sb, 1.02, .16)-.007*lisse(1.55, 1.9, sb); vj = .009+.005*g(sj, .55, .40)+.008*g(sj, .86, .13)-.012*lisse(.96, 1.10, sj)
    d = .012*(1-np.clip(wb+wj, 0, 1))+vb*wb+vj*wj
    pli = lambda s_, f1, amp, k: amp*(np.abs(np.sin(s_*f1+7*bruit(V, 7, k)+3*bruit(V, 17, k+1)))**1.6-.45)
    d = d+wb*pli(sb, 23, .0075, 1)*(g(sb, .98, .33)+.35)*(1-lisse(1.6, 1.85, sb))+wj*pli(sj, 15, .0085, 5)*(g(sj, .80, .28)+.35)*(1-lisse(.98, 1.10, sj))+.004*bruit(V, 14, 9); V = V+N*d[:, None]
    for _ in range(1): V = np.where(bord[:, None], V, V*.75+(M@V)*.25)
    c = V[F].mean(1); wf = lambda n: W[F][:, :, n].sum(2).mean(1); UVc = np.zeros((len(F), 4, 2)); reste = np.ones(len(F), bool)
    for sg, k in ((1, '.l'), (-1, '.r')):
        m_ = np.array([sg, 1, 1])
        for ids, a, b, av, ray in ((['avb', 'avbb'], co, po, [0, 1, 0], .05), (['bras', 'brasb'], ep, co, [0, 1, 0], .06), (['tibia'], ge, ch, [0, 0, 1], .065), (['cuisse'], ha, ge, [0, 0, 1], .09)): q = reste & (wf([ix[i+k] for i in ids]) > .5); UVc[q] = cyl(V, F[q], a*m_, b*m_, np.array(av, float), ray); reste &= ~q
    UVc[reste] = cyl(V, F[reste], np.array([0, 1.5, 0]), np.array([0, .9, 0]), np.array([0, 0, 1.]), .15)
    V, F, UVc, W = alleger(V, F, UVc, W, 6800 if fin else 1300); L.piece('tissu', *(lambda v, f_, u, w: (v, f_, u, None, w))(*coins(V, F, UVc, W)), nom='tissu')
    # chaussettes et sandales de paille
    for sg, k, p in ((1, '.l', pied[0]), (-1, '.r', pied[1])):
        f = COL[p[COL].mean(1) > .30]; V, F, W = compacte(B, f, W0)
        if fin: V, F, W = subdivise(V, F, W)
        M = voisins(F, len(V)); bord = libre(V, F)
        for _ in range(14 if fin else 4): V = np.where(bord[:, None], V, V*.5+(M@V)*.5)
        V = V+normales(V, F)*.0040; V[:, 1] = np.maximum(V[:, 1], .001); UVc = V[F][:, :, [0, 2]]
        if fin: V, F, UVc, W = alleger(V, F, UVc, W, 620)
        v, f_, u, w = coins(V, F, UVc, W); L.piece('tabi', v, f_, u, None, w, nom='pied'); H = V[V[:, 1] < .035][:, [0, 2]]; H = H[ConvexHull(H).vertices]; cc = H.mean(0); a = np.linspace(0, 2*np.pi, 26 if fin else 12, endpoint=False); dd = np.stack([np.sin(a), np.cos(a)], 1); r = np.array([((H-cc)@q).max() for q in dd]); T = cc+dd*(r*.87+.002)[:, None]
        T = np.stack([T[:, 0], T[:, 1]], 1); G = np.stack([np.c_[cc[0]+(T[:, 0]-cc[0])*l, np.full(len(T), y), cc[1]+(T[:, 1]-cc[1])*l] for l, y in ((.05, .004), (.96, .004), (1.02, .000), (1.02, -.009), (.97, -.012), (.05, -.012))]); V, F, U = grille(G, True); w = np.zeros((len(V), len(OS))); q = lisse(.085, .125, V[:, 2]); w[:, ix['orteil'+k]] = q; w[:, ix['pied'+k]] = 1-q; L.piece('paille', V, F, U, W=w, nom='semelle')
        x0 = ART['pied'+k][0]; c0 = np.array([x0, 0, 0]); t = np.linspace(0, 1, 11 if fin else 5)
        for z1, h1, z0, lar in ((.030, .098, .000, .047), (.052, .094, .055, .049), (.078, .078, .100, .050), (.112, .058, .128, .049)): a = np.pi*t; P = c0+np.stack([np.cos(a)*lar, .006+h1*np.sin(a)**.75, z0+(z1-z0)*np.sin(a)], 1); L.piece('paille', *tube(P, .0045, 5 if fin else 3), 'pied'+k, nom='lien')
        a = np.linspace(0, 2*np.pi, 17 if fin else 7); y = .098; L.piece('paille', *tube(np.stack([x0+np.sin(a)*.045, 0*a+y+.006*np.cos(a), .004+np.cos(a)*.054], 1), .005, 5 if fin else 3), 'tibia'+k, nom='lien')

ECH = 1.0                                                # la main vient du même corps libre ; échelle vérifiée ci-dessous
RW, TW = MAIN['Rm'][list(MAIN['noms']).index('wrist.R')].astype(float), MAIN['Tm'][list(MAIN['noms']).index('wrist.R')].astype(float)
sabre_vers_repos = lambda P: ART['main.r']+((np.asarray(P, float)-TW)@RW)/100*ECH      # repère du sabre (cm) -> pose de repos, main droite
ECART_G = -12.0
def mains(L, fin):
    P = MAIN['posee'].astype(float); F = MAIN['faces'].astype(int); w = MAIN['poids']; noms = list(MAIN['noms']); av = w[:, [noms.index('lowerarm01.R'), noms.index('lowerarm02.R')]].sum(1); f = F[av[F].mean(1) < .93]; V, f, av2, rep = compacte(P, f, av, MAIN['repos'].astype(float)); W1 = np.zeros((len(V), 1)); UVc = V[f][:, :, [1, 2]]/100
    N = normales(V, f); V = V+N*.12; meta = compacte(P, F[av[F].mean(1) < .93], w[:, [i for i, n in enumerate(noms) if 'metacarpal' in n or n == 'wrist.R']].sum(1))[2]; ray = uni(V*[1, 0, 1]); dos = (meta[f].min(1) > .55) & ((N*ray).sum(1)[f].mean(1) > .72) & (np.hypot(V[:, 0], V[:, 2])[f].mean(1) > 2.6); G, h, r_ = compacte(V, f[dos], N); G = G+r_*.45
    V2, f2, U2, _ = alleger(V, f, UVc, np.ones((len(V), 1)), 1150 if fin else 240); G2, h2, UG, _ = alleger(G, h, G[h][:, :, [1, 2]]/100, np.ones((len(G), 1)), 150 if fin else 40)
    for cote in ('.r', '.l'):
        for mat, v, ff, uu, nom in (('gant', V2, f2, U2, 'main'), ('fer', G2, h2, UG, 'dos de main')): v_, ff_, uu_, _ = coins(v, ff, uu, np.ones((len(v), 1))); q = sabre_vers_repos(v_); L.piece(mat, q if cote == '.r' else miroir(q), ff_ if cote == '.r' else ff_[:, ::-1], uu_, 'main'+cote, nom=nom)

def sabre(L, fin):                                       # même katana que le joueur, en plus léger, tenu par la main droite
    LG, SO = 71.0, 1.7; ys = np.r_[np.linspace(0, LG-4.3, 13 if fin else 5), np.linspace(LG-4.3, LG, 6 if fin else 3)[1:]]; R = []
    for y in ys: t = y/LG; w = 3.15-.95*t; e = .355-.11*t; c = SO*4*t*(1-t); q = max(0, (y-(LG-4.3))/4.3); la = w*(1-q**1.5); sh = min(w*.33, la*.55); ep = e*(1-.93*q**1.6); p = [(0, 0), (.10, .6), (sh, 1.), (sh+(la-sh)*.5, .57), (la, 0)]; p = [(c-w/2+a, y+1.2, b*ep) for a, b in p]; R.append(p+[(a, b, -z) for a, b, z in p[-2:0:-1]])
    V, F, U = grille(np.array(R)[:, ::-1], True); U = np.c_[np.repeat(ys/LG, 8), np.tile(np.array([.10, .33, .665, 1, .665, .33, .10, 0]), len(ys))]; L.piece('acier', sabre_vers_repos(V), F, U, 'main.r', nom='lame')
    def tu(mat, prof, ex, ez, seg, lob=0, nom='monture'): a = np.linspace(0, 2*np.pi, seg, endpoint=False); l = 1+lob*np.cos(4*a); G = np.stack([np.stack([ex*r*l*np.cos(a), 0*a+y, ez*r*l*np.sin(a)], 1) for r, y in prof]); V, F, U = grille(G, True); L.piece(mat, sabre_vers_repos(V), F, U/100, 'main.r', nom=nom)
    tu('or', [(.98, 2.8), (1.08, .3)], 1.75, .56, 10 if fin else 5); tu('fer', [(.02, .30), (.93, .30), (1, .24), (1, -.24), (.93, -.30), (.02, -.30)] if fin else [(.02, .25), (1, .25), (1, -.25), (.02, -.25)], 3.88, 3.66, 28 if fin else 10, .035)
    tu('tresse', [(1, -.3), (.95, -10), (.945, -14), (.97, -20), (1, -26)], 2.0, 1.52, 16 if fin else 7); tu('fer', [(1.03, -25.8), (1.04, -26.6), (.85, -27.3), (.02, -27.6)], 2.0, 1.52, 14 if fin else 6)

def fourreau(L, fin):
    c = C['fourreau']; n = 15 if fin else 6; t = np.linspace(0, 1, n); A = np.array([.150, 1.022, .128]); d = uni(np.array([.36, -.30, -.93])); h = uni(np.array([0, 1, 0])-d*d[1]); b = np.cross(d, h); P = A+np.outer(t*c['long'], d)+np.outer(c['courbe']*4*t*(1-t), h); a = np.linspace(0, 2*np.pi, 12 if fin else 6, endpoint=False); r = np.where(t > .97, .75, 1.)
    G = np.stack([P[i]+np.outer(np.cos(a), h)*.0205*r[i]+np.outer(np.sin(a), b)*.0135*r[i] for i in range(n)]); G = np.concatenate([P[:1, None]+(G[:1]-P[:1, None])*.1, G, P[-1:, None]+(G[-1:]-P[-1:, None])*.1]); L.piece('laquen', *grille(G[:, ::-1], True), 'bassin', nom='fourreau')
    for s_ in (.12, .19): q = A+s_*c['long']*d+c['courbe']*4*s_*(1-s_)*h; aa = np.linspace(0, 2*np.pi, 12 if fin else 6); L.piece('soie', *tube(q+np.outer(np.cos(aa), h)*.024+np.outer(np.sin(aa), b)*.017, .0035, 5 if fin else 3), 'bassin', nom='cordon')
    t = np.linspace(0, 1, 14 if fin else 5); q = A+.15*c['long']*d; L.piece('soie', *tube(q+np.outer(t, d*.10+b*.01)+np.outer(np.sin(t*np.pi), [.012, -.10, 0]), .0035, 5 if fin else 3), 'bassin', nom='cordon')

def oriente(p):                                          # faces tournées vers l'extérieur : volume positif si la pièce est fermée, sinon à l'opposé du corps
    V, F = p['V'], p['F']; _, i = np.unique(np.round(V*2e4).astype(np.int64), axis=0, return_inverse=True); f = i.ravel()[F]; E = np.concatenate([np.stack([f[:, k], f[:, (k+1)%4]], 1) for k in range(4)]); E = E[E[:, 0] != E[:, 1]]; _, n = np.unique(np.sort(E, 1), axis=0, return_counts=True); nn = np.cross(V[F[:, 2]]-V[F[:, 0]], V[F[:, 3]]-V[F[:, 1]])/2; c = V[F].mean(1)
    if (n == 1).mean() < .04: s = (nn*(c-V.mean(0))).sum()
    else:
        o = OS[int(p['W'].sum(0).argmax())]; base = {'tete': ART['tete']+[0, .06, 0]}.get(o); b = np.zeros_like(c)
        for q in range(len(c)):
            if base is not None: b[q] = base
            elif o[:4] in ('bass', 'dos', 'tors', 'cou', 'jupe', 'epau', 'clav'): b[q] = [0, c[q, 1], -.02] if o[:4] != 'epau' else [np.sign(c[q, 0])*.12, c[q, 1], 0]
            else: s_ = o[-2:]; ch = ['bras', 'avb', 'main'] if o[:4] in ('bras', 'avb.', 'avbb', 'main') else ['cuisse', 'tibia', 'pied', 'orteil']; P = [ART[k+s_] for k in ch]; d = [(lambda t: P[k]+t*(P[k+1]-P[k]))(np.clip((c[q]-P[k])@(P[k+1]-P[k])/((P[k+1]-P[k])@(P[k+1]-P[k])), 0, 1)) for k in range(len(P)-1)]; b[q] = min(d, key=lambda e: np.linalg.norm(e-c[q]))
        s = (nn*(c-b)).sum()
    if s < 0: p['F'] = F[:, ::-1]
def tout(fin=1):
    import bpy; L = construire(fin); vetements(L, fin); mains(L, fin); sabre(L, fin); fourreau(L, fin); n = len(OS)
    for p in L:
        w = np.zeros((len(p['V']), n))
        if p['W'] is None: w[:, OS.index(p['os'])] = 1
        else: w[:, :p['W'].shape[1]] = p['W']
        p['W'] = w
        if p['nom'] not in ('tissu', 'pied', 'main'): oriente(p)
        g = p['V'][p['F']]; p['tri'] = int((np.linalg.norm(np.cross(g[:, 1]-g[:, 0], g[:, 2]-g[:, 0]), axis=1) > 1e-10).sum()+(np.linalg.norm(np.cross(g[:, 2]-g[:, 0], g[:, 3]-g[:, 0]), axis=1) > 1e-10).sum())
    return L
