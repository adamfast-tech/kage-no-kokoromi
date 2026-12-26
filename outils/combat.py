# Gestes de combat du guerrier. Même calcul de pose que la garde et la marche (gestes.py) : le sabre commande les mains, les pieds commandent les jambes.
# Un geste = des poses clés par réglage. Positions en mètres dans le repère du départ ; « racine » = avancée du corps, portée par le jeu (js/guerrier.js).
import json, os, numpy as np
from scipy.interpolate import PchipInterpolator as Pc
from scipy.spatial.transform import Rotation as Ro
import gestes as G
uni = G.uni
BASE = G.garde(0)
def cadre(l, e): y = uni(np.array(l, float)); e = np.array(e, float); x = uni(e-y*(e@y)); return Ro.from_matrix(np.stack([x, y, np.cross(x, y)], 1)).as_quat()
CLES, COUDES = {}, {}
def pied(f): return [f['x'], f.get('y', 0), f['z'], f['lacet'], f.get('talon', 0), f.get('pointe', 0)]
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'source', 'combat.json'); ACCORD = json.load(open(F)) if os.path.exists(F) else {}      # sabre ajusté par accorde() : poignets naturels, lame hors du casque
DEPART = dict(b=BASE['bassin'], br=BASE['bassin_r'], dr=BASE['dos_r'], tr=BASE['tete_r'], g=BASE['garde'], s=(BASE['lame'], BASE['tranchant']), h=[BASE['hausse']], cr=BASE['coude.r'], cl=BASE['coude.l'], pr=pied(BASE['pied.r']), pl=pied(BASE['pied.l']), rac=[0.], la=[0.], ga=(.45, 1.05, .20))
AVANCE = dict(b=2, g=2, pr=2, pl=2, rac=0, ga=2)               # réglages décalés quand le corps a avancé (indice de la profondeur)
def geste(nom, dur, cles, avance=0., depart=None, **infos):
    cles = [(t, dict(c)) for t, c in cles]; CLES[nom] = [t for t, c in cles if 's' in c]
    for t, c in cles:
        q = ACCORD.get(nom, {}).get(f'{t:.2f}')
        if q and 's' in c: c['g'], c['s'] = q[0], (q[1], q[2])
    d0 = DEPART | (depart or {}); fin = {k: list(v) if k != 's' else v for k, v in DEPART.items()}
    for k, i in AVANCE.items(): fin[k][i] += avance
    C = {}
    for k in DEPART:
        T = [0.]+[t for t, c in cles if k in c]+([dur] if not cles or k not in cles[-1][1] or cles[-1][0] < dur else []); X = [d0[k]]+[c[k] for t, c in cles if k in c]; X += [fin[k]] if len(X) < len(T) else []
        if k == 's':
            Q = np.array([cadre(*x) for x in X])
            for j in range(1, len(Q)): Q[j] *= 1 if Q[j]@Q[j-1] >= 0 else -1
            C[k] = Pc(T, Q)
        else: C[k] = Pc(T, np.array(X, float))
    def f(u):
        t = u*dur; v = {k: c(t) for k, c in C.items()}; R = Ro.from_quat(v['s']/np.linalg.norm(v['s'])).as_matrix(); z = float(v['rac'][0]); dz = np.array([0, 0, z]); P = lambda p: dict(x=p[0], y=p[1], z=p[2]-z, lacet=p[3], talon=max(0, p[4]), pointe=max(0, p[5]))
        de = {c: float(np.interp(t, np.arange(len(x))/30, x)) for c, x in COUDES.get(nom, {}).items()}
        return de | {'bassin': v['b']-dz, 'bassin_r': v['br'], 'dos_r': v['dr'], 'tete_r': v['tr'], 'garde': v['g']-dz, 'lame': R[:, 1], 'tranchant': R[:, 0], 'hausse': float(v['h'][0]), 'coude.r': v['cr'], 'coude.l': v['cl'], 'lache': float(np.clip(v['la'][0], 0, 1)), 'gauche': v['ga']-dz, 'pied.r': P(v['pr']), 'pied.l': P(v['pl'])}
    f.nom = nom; f.racine = lambda t: float(C['rac'](t)[0]); n = round(dur*30); return f, dur, dict(racine=[round(float(C['rac'](i/30)[0]), 4) for i in range(n+1)], **infos)
PR, PL = pied(BASE['pied.r']), pied(BASE['pied.l'])
def dp(p, z=0., y=0., x=0., lacet=0., talon=None, pointe=0.): return [p[0]+x, p[1]+y, p[2]+z, p[3]+lacet, p[4] if talon is None else talon, pointe]

# ---------- déplacements en garde : les pieds rasent le sol, l'avant puis l'arrière ----------
def glisse(nom, D, dur):
    a, r, pa, pr_ = ('pr', 'pl', PR, PL) if D > 0 else ('pl', 'pr', PL, PR); s = 1 if D > 0 else -1
    return geste(nom, dur, [(.04, {a: dp(pa)}), (.22, {a: dp(pa, D*.55, .022, talon=6 if D > 0 else 16), 'b': (.004, .856, .062+D*.40), 'g': (.010, 1.050, .545+D*.32)}), (.38, {a: dp(pa, D), 'b': (.016, .838, .062+D*.60), 'rac': [D*.62], r: dp(pr_, 0, talon=22 if D > 0 else 4), 'g': (.014, 1.048, .545+D*.62)}), (.54, {r: dp(pr_, D*.6, .018, talon=20 if D > 0 else 6)}), (dur-.06, {r: dp(pr_, D), a: dp(pa, D)})], D)

# ---------- attaques : armé lisible, puis coupe rapide avec un grand pas du pied droit ----------
D, ARME, T = .75, .56, .76                                # avancée (m), fin de l'armé (s), instant où la lame arrive (s)
def attaque(nom, arme, tenue, passe, contact, apres, lacet, sens):   # poses du sabre : (position de la garde, lame, tranchant) ; lacet : vrille du buste à l'armé ; sens : direction vue par le joueur
    S = lambda p: dict(g=p[0], s=(p[1], p[2])); k = np.sign(lacet)
    return geste(nom, 1.72, [
        (.10, {'b': (.010, .880, .050), 'h': [.9]}),
        (.36, {**S(arme), 'cr': (1, -.45, -.15), 'cl': (1, -.45, -.10), 'br': (-13+lacet*.45, 3, 0), 'dr': (7+lacet*.65, -3, -k*3), 'tr': (2-lacet*.10, 8, 0), 'b': (-.012*k, .872, .000), 'h': [1.25]}),
        (ARME, {**S(tenue), 'br': (-13+lacet*.55, 2, 0), 'cr': (1, -.35, -.15), 'cl': (1, -.35, -.10), 'dr': (7+lacet*.85, -6, -k*4), 'tr': (2-lacet*.10, 9, 0), 'b': (-.016*k, .858, -.012), 'h': [1.3], 'pr': dp(PR), 'pl': dp(PL, talon=16), 'rac': [0.]}),
        (.61, S([(np.array(a)+b)/2 for a, b in zip(tenue, passe)])),
        (.66, {**S(passe), 'pr': dp(PR, D*.66, .075, talon=0, pointe=14), 'b': (0, .862, .30)}),
        (T, {**S(contact), 'pr': dp(PR, D, 0, pointe=0), 'pl': dp(PL, .42, .012, talon=44), 'br': (-8-lacet*.15, 12, 0), 'dr': (4-lacet*.25, 13, 0), 'tr': (0, 7, 0), 'b': (0, .812, .590), 'h': [.95], 'rac': [D]}),
        (.86, {**S(apres), 'br': (-8-lacet*.30, 12, 0), 'dr': (4-lacet*.55, 15, k*3), 'b': (.008*k, .806, .690), 'h': [.75]}),
        (1.08, {**S((np.add(apres[0], (0, .015, 0)), apres[1], apres[2])), 'pr': dp(PR, D), 'pl': dp(PL, D-.10, .008, talon=26), 'dr': (4-lacet*.50, 13, k*3), 'b': (.010, .822, .740)}),
        (1.24, {'pl': dp(PL, D), 'tr': (0, 7, 0)})], D, contact=T, armer=ARME, sens=sens)
d = np.add
tailleD = attaque('tailleD', ((-.200, 1.640, .200), (-.74, .62, -.26), (.10, .45, .90)), ((-.215, 1.690, .160), (-.80, .52, -.30), (.10, .55, .83)), ((-.060, 1.560, .640), (-.20, .93, .30), (.22, -.25, .94)), ((-.040, 1.360, 1.230), (-.34, .46, .82), (.50, -.85, .25)), ((.170, .900, 1.130), (.42, -.36, .83), (.70, -.60, -.35)), -30, [.71, -.71])
tailleG = attaque('tailleG', ((.190, 1.640, .200), (.74, .62, -.26), (-.10, .45, .90)), ((.205, 1.690, .160), (.80, .52, -.30), (-.10, .55, .83)), ((.060, 1.560, .640), (.20, .93, .30), (-.22, -.25, .94)), ((.050, 1.360, 1.230), (.34, .46, .82), (-.50, -.85, .25)), ((-.150, .900, 1.130), (-.42, -.36, .83), (-.70, -.60, -.35)), 34, [-.71, -.71])
revers = attaque('revers', ((-.260, 1.060, .140), (-.52, .10, -.85), (-.85, -.05, .50)), ((-.270, 1.030, .080), (-.44, -.02, -.90), (-.90, -.10, .42)), ((-.210, 1.060, .560), (-.92, .16, .36), (.36, -.05, .93)), ((-.050, 1.250, 1.230), (-.46, .26, .85), (.98, -.12, .05)), ((.130, 1.080, 1.140), (.46, .02, .89), (.70, -.55, -.35)), -38, [1, 0])

# ---------- parade du joueur : la lame rebondit, le buste s'ouvre ; c'est là qu'il faut frapper ----------
def contact(nom): f, dur, _ = {'tailleD': tailleD, 'tailleG': tailleG}[nom]; q = f(T/dur); return dict(b=q['bassin'], br=q['bassin_r'], dr=q['dos_r'], tr=q['tete_r'], g=q['garde'], s=(q['lame'], q['tranchant']), h=[q['hausse']], pr=pied(q['pied.r']), pl=pied(q['pied.l']))
def devie(nom, k): return geste(nom, 1.50, [             # k = -1 : lame rejetée à sa droite, en bas ; la main gauche lâche la poignée
    (.10, {'g': (.24*k, 1.220, .400), 's': ((.86*k, .34, .30), (-.2*k, -.6, .7)), 'dr': (4+24*k, -4, -6*k), 'br': (-8+9*k, 4, 0), 'tr': (12*k, 2, 5*k), 'b': (.015*k, .842, -.120), 'h': [.9], 'la': [.55], 'ga': (.42 if k < 0 else .40, 1.30, .28 if k < 0 else .05), 'pl': dp(PL, -.30, .004, talon=34)}),
    (.26, {'g': (.36*k, .960, .270), 's': ((.80*k, -.46, .36), (-.2*k, -.8, -.3)), 'dr': (4+34*k, 6, -10*k), 'br': (-8+14*k, 5, 0), 'tr': (20*k, 14, 8*k), 'b': (.032*k, .836, -.100), 'h': [.6], 'la': [1.], 'ga': (.50 if k < 0 else .44, 1.20, .20 if k < 0 else -.12), 'pl': dp(PL, -.26, 0, talon=22)}),
    (.80, {'g': (.36*k, .930, .280), 's': ((.76*k, -.48, .42), (-.2*k, -.8, -.3)), 'dr': (4+30*k, 13, -8*k), 'br': (-9+11*k, 7, 0), 'tr': (14*k, 20, 6*k), 'b': (.030*k, .828, -.070), 'la': [1.], 'ga': (.46 if k < 0 else .42, 1.08, .22 if k < 0 else -.02), 'pl': dp(PL, -.24, 0, talon=18)}),
    (1.10, {'la': [.25], 'g': (.16*k, 1.000, .450), 's': ((.52*k, .45, .72), (.05, -.9, .4)), 'dr': (6+12*k, 9, -3*k), 'tr': (5*k, 12, 2*k)}),
    (1.24, {'la': [0.], 'pl': dp(PL, 0, .006, talon=16)})], 0, contact('tailleD' if k < 0 else 'tailleG'), ouvert=[.10, 1.05])

# ---------- il bloque un coup du joueur ----------
def pare(nom, k): return geste(nom, .62, [                          # k = 1 : coup qui arrive à sa gauche
    (.11, {'g': (.150*k, 1.230, .500), 's': ((-.34*k, .92, .20), (.86*k, -.10, .50)), 'dr': (7+9*k, 4, -2*k), 'b': (.020*k, .868, .045), 'h': [.95]}),
    (.18, {'g': (.105*k, 1.215, .430), 's': ((-.44*k, .88, .10), (.86*k, -.10, .50)), 'dr': (7+4*k, 0, 1*k), 'b': (.010*k, .862, .015)}),
    (.30, {'g': (.110*k, 1.210, .440), 's': ((-.42*k, .88, .14), (.86*k, -.10, .50)), 'b': (.010*k, .864, .020)})], 0, contact=.11)

# ---------- coup reçu : le buste encaisse et tourne, deux pas en arrière ----------
def touche(nom, k): R = -.55; return geste(nom, 1.18, [             # k = 1 : coup reçu à sa gauche
    (.09, {'dr': (7-24*k, 17, 9*k), 'tr': (2-13*k, 17, 7*k), 'br': (-13-6*k, 9, 2*k), 'b': (-.035*k, .858, .000), 'g': (-.08*k, 1.010, .400), 's': ((.30-.5*k, .62, .70), (.1, -.8, .6)), 'h': [.6]}),
    (.24, {'dr': (7-29*k, 24, 11*k), 'tr': (2-16*k, 23, 9*k), 'b': (-.050*k, .815, -.120), 'pl': dp(PL, R*.7, .04, talon=20), 'g': (-.10*k, .960, .270), 's': ((.30-.6*k, .50, .74), (.1, -.8, .6))}),
    (.36, {'pl': dp(PL, R, 0, talon=10), 'pr': dp(PR), 'b': (-.040*k, .782, -.260), 'rac': [R*.45]}),
    (.52, {'dr': (7-20*k, 25, 8*k), 'tr': (2-9*k, 19, 6*k), 'pr': dp(PR, R*.55, .035, talon=14), 'g': (-.08*k, .950, .060), 's': ((.28-.4*k, .55, .76), (.1, -.8, .6))}),
    (.66, {'pr': dp(PR, R), 'b': (-.020*k, .836, -.470), 'rac': [R]}),
    (.86, {'dr': (7-7*k, 13, 3*k), 'pl': dp(PL, R)})], R)

# ---------- défaite : le sabre baisse, un genou puis l'autre ; la brume le reprend ----------
tombe = geste('tombe', 2.60, [
    (.10, {'dr': (-14, 18, 8), 'tr': (-8, 20, 6), 'b': (-.030, .860, .010), 'g': (-.02, 1.000, .430), 's': ((.10, .45, .88), (.1, -.9, .4)), 'h': [.5]}),
    (.45, {'dr': (-8, 27, 5), 'tr': (-2, 26, 4), 'b': (-.020, .760, .000), 'g': (.00, .840, .400), 's': ((.12, -.05, .99), (.1, -1, 0)), 'pl': dp(PL, 0, talon=40), 'pr': dp(PR)}),
    (.95, {'dr': (-3, 20, 3), 'tr': (0, 22, 3), 'b': (-.010, .490, -.010), 'br': (-9, 4, 0), 'g': (.02, .640, .420), 's': ((.14, -.42, .90), (.1, -.9, -.4)), 'pl': dp(PL, 0, talon=62)}),
    (1.12, {'b': (-.008, .470, -.012), 'g': (.02, .610, .420)}),
    (1.70, {'dr': (0, 30, 2), 'tr': (3, 34, 2), 'b': (-.006, .476, -.020), 'g': (.02, .560, .420)}),
    (2.60, {'dr': (2, 34, 2), 'tr': (4, 40, 2), 'b': (-.006, .470, -.024), 'br': (-9, 6, 0), 'g': (.02, .540, .420), 's': ((.14, -.46, .88), (.1, -.9, -.4)), 'h': [.4], 'pl': dp(PL, 0, talon=62), 'pr': dp(PR), 'cr': (.75, -1, -.25), 'cl': (.65, -1, -.10), 'rac': [0.]})])
CLIPS = dict(avance=glisse('avance', .50, .72), recule=glisse('recule', -.45, .72), tailleD=tailleD, tailleG=tailleG, revers=revers, devieD=devie('devieD', -1), devieG=devie('devieG', 1), pareD=pare('pareD', -1), pareG=pare('pareG', 1), toucheD=touche('toucheD', -1), toucheG=touche('toucheG', 1), tombe=tombe)

# coudes : à chaque image plusieurs angles se valent ; on garde le chemin le plus régulier, sinon le bras saute d'une solution à l'autre
def coudes(noms=None):
    D = np.arange(-70, 71, 2.); P = .020*(D[:, None]-D)**2
    for nom in noms or CLIPS:
        COUDES.pop(nom, None); f, dur, _ = CLIPS[nom]; n = round(dur*30); S = [G.resoudre(f(i/n) | {'leger': 1}).couts for i in range(n+1)]; COUDES[nom] = {}
        for c in ('.r', '.l'):
            X = np.array([s[c] for s in S]); A = X[0]; R = []
            for x in X[1:]: T_ = A[None]+P; k = T_.argmin(1); R.append(k); A = T_[np.arange(len(D)), k]+x
            k = [int(A.argmin())]
            for r in R[::-1]: k.append(int(r[k[-1]]))
            COUDES[nom]['de'+c] = D[k[::-1]]
# ---------- réglage du sabre : pour chaque pose clé, la position la plus proche de celle voulue où les poignets restent naturels ----------
def accorde(noms=None, essais=420):
    import armure as A
    L = A.tout(0); P = [(p['V'], A.OS[int(p['W'].sum(0).argmax())]) for p in L if p['nom'] in ('bol', 'aile', 'nuque', 'croissant', 'visiere', 'sommet', 'masque')]; P = [(V[::max(1, len(V)//60)], o) for V, o in P]; T = np.concatenate([p['V'] for p in L if p['nom'] == 'plastron'] or [np.array([[0, 1.25, .14], [0, 1.1, .15]])])[::12]; rng = np.random.default_rng(3); R = dict(ACCORD)
    def cout(q, g, r, dv, fort):
        M = Ro.from_quat(r).as_matrix(); q = q | {'garde': g, 'lame': M[:, 1], 'tranchant': M[:, 0], 'leger': 1}; s = G.resoudre(q); al = s.alerte; e = lambda v, s0, s1: max(0, (v-s0)/s1)**2; c = 0
        for k in ('.r', '.l') if q.get('lache', 0) < .5 else ('.r',): c += e(al['pli poignet'+k], 38, 12)+e(al['torsion avant-bras'+k], 55, 18)+e(al['torsion bras'+k], 60, 22)+e(al['bras'+k], .95, .02)+e(al['main au but'+k], .6, .3)
        y = s.S[:, 1]; a, b = s.g+y*.02, s.g+y*.72; dist = lambda X: np.linalg.norm(X-a-np.clip(((X-a)@(b-a))/((b-a)@(b-a)), 0, 1)[:, None]*(b-a), axis=1).min(); m = min(dist((V-A.ART[o])@s.R[o].T+s.p[o]) for V, o in P); c += e(-m*100, -8, 2)+e(-dist((T-A.ART['torse'])@s.R['torse'].T+s.p['torse'])*100, -7, 2); return c+dv, al, m
    for nom in noms or CLES:
        f, dur, _ = CLIPS[nom]; R[nom] = {}
        for t in CLES[nom]:
            q = f(t/dur); r0 = Ro.from_matrix(np.stack([q['tranchant'], q['lame'], np.cross(q['tranchant'], q['lame'])], 1)); g0 = q['garde']; best = None; et = (np.zeros(3), np.zeros(3))
            for i in range(essais):
                s = .85*(1-i/essais)+.10; dg, dr = et[0]+rng.normal(0, .045*s, 3), et[1]+rng.normal(0, 1, 3)*np.array([.18, .75, .18])*s      # tourner autour de la lame coûte peu, la dévier coûte plus
                if i == 0: dg, dr = np.zeros(3), np.zeros(3)
                dv = (np.linalg.norm(dg)/.06)**2+(np.hypot(dr[0], dr[2])/.22)**2+(dr[1]/.9)**2; c, al, m = cout(q, g0+dg, (r0*Ro.from_rotvec(dr)).as_quat(), dv, 0)
                if best is None or c < best[0]: best = (c, dg, dr, al, m); et = (dg, dr)
            c, dg, dr, al, m = best; M = (r0*Ro.from_rotvec(dr)).as_matrix(); z = f.racine(t); R[nom][f'{t:.2f}'] = [np.round(g0+dg+[0, 0, z], 3).tolist(), np.round(M[:, 1], 3).tolist(), np.round(M[:, 0], 3).tolist()]; print(nom, t, 'coût', round(c, 1), 'décalé cm', round(np.linalg.norm(dg)*100, 1), 'lame °', round(np.degrees(np.hypot(dr[0], dr[2]))), 'vrille °', round(np.degrees(dr[1])), 'poignets', [round(al['pli poignet'+k]) for k in ('.r', '.l')], 'avant-bras', [round(al['torsion avant-bras'+k]) for k in ('.r', '.l')], 'casque cm', round(m*100), flush=True)
    return R
if __name__ == '__main__':
    import sys; from multiprocessing import get_context; noms = sys.argv[1:] or list(CLES)
    with get_context('spawn').Pool(2) as p: X = p.map(accorde, [[n] for n in noms], chunksize=1)
    for n, x in zip(noms, X): ACCORD[n] = x[n]
    json.dump(ACCORD, open(F, 'w'), separators=(',', ':'))
