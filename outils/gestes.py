# Poses et mouvements du guerrier. Au repos, tous les os ont l'axe du monde : une pose = une rotation par os.
# Le sabre commande les mains, les mains commandent les bras ; les pieds commandent les jambes.
import numpy as np
from scipy.spatial.transform import Rotation as Ro
import armure as A
uni, lisse, rad = A.uni, A.lisse, np.radians; X, Y, Z = np.eye(3); rot = lambda ax, d: Ro.from_rotvec(np.asarray(ax, float)*rad(d)).as_matrix(); eul = lambda lacet, tangage, roulis: rot(Y, lacet)@rot(X, tangage)@rot(Z, roulis)
P0 = {k: v.copy() for k, v in A.ART.items()}; MIR = np.diag([-1., 1, 1]); MZ = np.diag([1., 1, -1])
def repere(d, n): d = uni(d); n = uni(n-d*(n@d)); return np.stack([d, n, np.cross(d, n)], 1)
def tourne(d0, n0, d, n): return repere(d, n)@repere(d0, n0).T
def swing(a, b): a, b = uni(a), uni(b); v = np.cross(a, b); c = a@b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c+1e-9)
def vrille(R, ax): q = Ro.from_matrix(R).as_quat(); ax = uni(ax); return 2*np.arctan2(q[:3]@ax, q[3])       # angle de torsion autour de ax
borne = lambda a: (a+np.pi)%(2*np.pi)-np.pi
def deux_os(a, c, l1, l2, pole):                         # position du coude ou du genou ; `pole` : côté vers lequel il plie
    v = c-a; d = np.linalg.norm(v); dm = min(d, (l1+l2)*.997); u = v/d; x = (l1*l1-l2*l2+dm*dm)/(2*dm); h = np.sqrt(max(l1*l1-x*x, 0)); p = uni(pole-u*(pole@u)); return a+u*x+p*h, u*dm+a, d/(l1+l2)
class Pose:
    def __init__(s): s.R, s.p, s.alerte, s.couts = {}, {}, {}, {}
    def fk(s, o, R): p = A.PAR[o]; s.p[o] = s.p[p]+s.R[p]@(P0[o]-P0[p]); s.R[o] = R
def resoudre(q):
    s = Pose(); s.p['bassin'] = np.array(q['bassin'], float); s.R['bassin'] = eul(*q['bassin_r']); s.fk('dos', s.R['bassin']@eul(*(np.array(q['dos_r'])*.45))); s.fk('torse', s.R['dos']@eul(*(np.array(q['dos_r'])*.55)))
    tr = s.R['torse']; loc = lambda v: tr@np.asarray(v, float); tete = eul(*q['tete_r']); s.fk('cou', Ro.from_matrix(np.stack([tr, tete])).mean().as_matrix()); s.fk('tete', tete)
    # sabre : garde (position), lame (direction), tranchant (direction), dans le repère du torse ou du monde
    M = tr if q.get('sabre_torse') else np.eye(3); o = s.p['torse'] if q.get('sabre_torse') else 0; y = uni(M@np.array(q['lame'], float)); x = np.array(M@np.array(q['tranchant'], float)); x = uni(x-y*(x@y)); S = np.stack([x, y, np.cross(x, y)], 1); g = o+M@np.array(q['garde'], float); s.S, s.g = S, g
    for c, sg in (('.r', -1), ('.l', 1)):
        m = np.array([sg, 1, 1]); Rm = S@A.RW if sg < 0 else S@MZ@A.RW@MIR; w = g+S@((A.TW if sg < 0 else MZ@A.TW+[0, A.ECART_G, 0])/100)
        if sg > 0 and q.get('lache', 0) > .001: k = q['lache']; but = np.array(q['gauche'], float); Rl = swing(uni(P0['main'+c]-P0['avb'+c]), uni(but-(s.p['torse']+tr@(P0['bras'+c]-P0['torse']))+[0, -.10, .12])); w = w*(1-k)+but*k; Rm = Ro.from_matrix(Rm)*Ro.from_rotvec((Ro.from_matrix(Rm).inv()*Ro.from_matrix(Rl)).as_rotvec()*k); Rm = Rm.as_matrix()      # main gauche lâchée, projetée vers un point
        ep = s.p['torse']+tr@(P0['bras'+c]-P0['torse']); v = tr.T@(w-ep); lev = np.clip(v[1]/.45+.55, 0, 1)*q.get('hausse', 1); av = np.clip(v[2]/.45, 0, 1); s.fk('clav'+c, tr@rot(Z, sg*16*lev)@rot(Y, -sg*12*av)); s.fk('bras'+c, np.eye(3)); ep = s.p['bras'+c]
        l1 = np.linalg.norm(P0['avb'+c]-P0['bras'+c]); l2 = np.linalg.norm(P0['main'+c]-P0['avb'+c]); s.alerte['bras'+c] = np.linalg.norm(w-ep)/(l1+l2); po0 = loc(np.array(q.get('coude'+c, (.55, -1, -.15)))*m); axe = uni(w-ep); best = 1e9
        for de in np.arange(-70, 71, 2.):                # le coude tourne autour de l'axe épaule-poignet pour casser le poignet le moins possible
            c_, w_, k = deux_os(ep, w, l1, l2, rot(axe, de)@po0); pli = np.degrees(np.arccos(np.clip(uni(w_-c_)@(Rm@uni(P0['main'+c]-P0['avb'+c])), -1, 1))); dt = max(0, .20-np.linalg.norm((tr.T@(c_-s.p['torse']))[[0, 2]])); cout = max(0, pli-32)**2/90+de*de/700+dt*dt*4e4
            s.couts.setdefault(c, []).append(cout)
            if q.get('de'+c) is not None: cout = abs(de-q['de'+c])      # angle imposé : chemin continu calculé par combat.py
            if cout < best: best, co, w2 = cout, c_, w_
        u0, f0 = P0['avb'+c]-P0['bras'+c], P0['main'+c]-P0['avb'+c]; n0 = np.cross(u0, f0); n = np.cross(co-ep, w2-co); Ru = tourne(u0, n0, co-ep, n); Rf = tourne(f0, n0, w2-co, n); Rc = s.R['clav'+c]; Rs = swing(Rc@u0, co-ep)@Rc; tv = borne(vrille(Rs.T@Ru, u0)); s.alerte['torsion bras'+c] = abs(np.degrees(tv))
        s.R['bras'+c] = Rs@Ro.from_rotvec(uni(u0)*tv*.35).as_matrix(); s.fk('brasb'+c, Ru); s.fk('avb'+c, Rf); t = borne(vrille(Rf.T@Rm, f0)); s.alerte['torsion avant-bras'+c] = abs(np.degrees(t)); s.fk('avbb'+c, Rf@Ro.from_rotvec(uni(f0)*t*.6).as_matrix()); s.fk('main'+c, Rm); s.alerte['pli poignet'+c] = np.degrees(np.arccos(np.clip(uni(Rf@f0)@uni(Rm@f0), -1, 1))); s.alerte['main au but'+c] = np.linalg.norm(s.p['main'+c]-w)*100
    for c, sg in (('.r', -1), ('.l', 1)):
        f = q['pied'+c]; lac = rot(Y, f['lacet']); bal, che = P0['orteil'+c], P0['pied'+c]; sol = np.array([f['x'], f.get('y', 0), f['z']]); al = f.get('talon', 0); pt = f.get('pointe', 0)      # talon levé (tourne sur l'avant du pied), pointe levée (tourne sur le talon)
        base = np.array([che[0], 0, che[2]]); R = lac@rot(X, al); b = sol+lac@(bal-base); an = b+R@(che-bal)
        if pt: tal = np.array([che[0], 0, che[2]-.045]); R = lac@rot(X, -pt); an = sol+lac@(tal-base)+R@(che-tal)
        h = s.p['bassin']+s.R['bassin']@(P0['cuisse'+c]-P0['bassin']); l1 = np.linalg.norm(P0['tibia'+c]-P0['cuisse'+c]); l2 = np.linalg.norm(P0['pied'+c]-P0['tibia'+c]); av = uni(lac@Z*.7+s.R['bassin']@Z*.3+s.R['bassin']@X*sg*.12); ge, an2, k = deux_os(h, an, l1, l2, av); s.alerte['jambe'+c] = k; s.p['cuisse'+c] = h
        c0, t0 = P0['tibia'+c]-P0['cuisse'+c], P0['pied'+c]-P0['tibia'+c]; n = np.cross(av, uni(an2-h)); s.R['cuisse'+c] = tourne(c0, X, ge-h, n); s.fk('tibia'+c, tourne(t0, X, an2-ge, n)); s.fk('pied'+c, R); s.fk('orteil'+c, lac@rot(X, -pt) if pt else lac); s.genou = getattr(s, 'genou', {}) | {c: 180-np.degrees(np.arccos(np.clip(uni(h-ge)@uni(an2-ge), -1, 1)))}
    if q.get('leger'): return s                          # recherche de poses (combat.py) : les plaques n'y changent rien
    # plaques d'épaule et pans de jupe : ils pendent ; le tissu et les cuissards les repoussent, juste ce qu'il faut
    Rg = np.array([s.R[o] if o in s.R else np.eye(3) for o in A.OS]); tg = np.array([s.p[o]-s.R[o]@A.ART[o] if o in s.R else np.zeros(3) for o in A.OS]); monde = {k: np.einsum('vb,bij,vj->vi', W, Rg, V)+W@tg for k, (V, W) in CHAIR.items()}
    def angle(Q, o, B, large, dmin, long, jeu):           # B : colonnes = travers, bas, dehors ; angle depuis la verticale pour passer devant tous les points
        q = (Q-o)@B; k = (np.abs(q[:, 0]) < large) & (q[:, 1] > dmin) & (np.hypot(q[:, 1], q[:, 2]) < long) & (q[:, 2] > -.12); return np.degrees(np.arctan2(q[k, 2]+jeu, q[k, 1]).max()) if k.any() else -90
    for c, sg in (('.r', -1), ('.l', 1)):
        s.fk('epaule'+c, np.eye(3)); o = s.p['epaule'+c]; base = Ro.from_matrix(np.stack([tr, tr, rot(Y, np.degrees(np.arctan2(tr[0, 2], tr[2, 2])))])).mean().as_matrix(); d = uni(base.T@(s.p['avb'+c]-s.p['bras'+c])); av = np.clip(np.degrees(np.arctan2(d[2], max(-d[1], .25))), -20, 80)*.38; Rb = base@rot(X, -av)
        s.R['epaule'+c] = Rb@rot(Z, sg*np.clip(angle(monde['bras'], o, Rb@np.stack([Z, -Y, X*sg], 1), .125, .055, .27, .008), 4, 80))
    for i, an in enumerate(A.C['jupe']['angles']):
        n = f'jupe{i}'; s.fk(n, np.eye(3)); o = s.p[n]; Rb = s.R['bassin']; N = np.array([np.sin(rad(an)), 0, np.cos(rad(an))]); b = np.cross(Y, N); p = A.C['jupe']['penche']; th = max(angle(monde['jambes'], o, Rb@np.stack([b, -Y, N], 1), .090, .045, .290, .015), p-2, 9); s.R[n] = Rb@rot(b, -(min(th, 86)-p))
    return s
CHAIR = {}
def prepare(L):                                          # points de tissu et de cuissard qui repoussent les plaques
    if not L[0]['W'].shape[1] == len(A.OS): raise ValueError('os')
    V = np.concatenate([p['V'] for p in L if p['nom'] in ('tissu', 'cuissard')]); W = np.concatenate([p['W'] for p in L if p['nom'] in ('tissu', 'cuissard')]); k = lambda *n: W[:, [A.OS.index(a+c) for a in n for c in ('.l', '.r')]].sum(1); j = k('cuisse', 'tibia') > .5; b = k('bras', 'brasb', 'avb') > .5; CHAIR.update(jambes=(V[j], W[j]), bras=(V[b], W[b]))

# ---------- garde : sabre au milieu, pointe vers les yeux ----------
# les pieds sont là où la marche les pose au début de son cycle : on passe de l'une à l'autre sans glisser
def garde(t):                                            # t de 0 à 1, boucle ; souffle, poids qui passe d'un pied à l'autre
    a = 2*np.pi*t; s, c = np.sin(a), np.cos(a); s2 = np.sin(a-.7)
    return dict(bassin=(.012+.006*s, .884+.004*np.cos(2*a), .062+.012*c), bassin_r=(-13+1.2*s, 5, -.6*s), dos_r=(7-1.0*s, 5.5+1.1*s2, .4*s), tete_r=(2+.8*s2, 7+.6*s, 0), garde=(.012+.004*s2, 1.060+.007*s2, .545+.010*c), lame=(.23+.018*s2, .85+.022*np.sin(a-1.2), .75), tranchant=(.12, -1, .6), hausse=.75+.10*s2,
                **{'coude.r': (.75, -1, -.25), 'coude.l': (.65, -1, -.10), 'pied.r': dict(x=-.100, z=.285, lacet=-6), 'pied.l': dict(x=.112, z=-.203, lacet=20, talon=13+1.0*c)})
# ---------- marche : sabre dressé à droite du casque ----------
V, T, APPUI = .80, 1.20, .62                             # vitesse (m/s), durée des deux pas (s), part du temps au sol
def pas_pied(f, cote):                                   # f : phase, 0 = le talon touche
    f = f%1; x = -.100 if cote == '.r' else .100; lac = -7 if cote == '.r' else 7; z0 = V*T*APPUI/2-.015
    if f < APPUI: z = z0-V*T*f; return dict(x=x, z=z, lacet=lac, pointe=13*(1-lisse(0, .10, f)), talon=34*lisse(APPUI*.62, APPUI, f)**1.4)
    u = (f-APPUI)/(1-APPUI); e = u*u*(3-2*u); z1 = z0-V*T*APPUI; k = lisse(.55, 1, u); return dict(x=x*(1-.12*np.sin(np.pi*u)), z=z1+(z0-z1)*(e*.85+u*.15), y=.062*np.sin(np.pi*min(1, u*1.02))**1.2, lacet=lac, talon=34*(1-lisse(0, .60, u)) if k <= 0 else 0, pointe=13*k)
def marche(t):
    a = 2*np.pi*t; s, c = np.sin(a), np.cos(a); b = np.cos(2*(a-.95)); lat = np.sin(a+.55)                                   # t = 0 : talon droit au sol ; le corps passe sur l'appui droit vers t = .3
    return dict(bassin=(-.024*np.sin(a-.25), .899-.014*b, .008+.006*np.cos(2*a)), bassin_r=(6*c, 7, 2.2*np.sin(a-.2)), dos_r=(-15-9*np.cos(a-.35), 5+1.0*np.cos(2*a-.9), -2.6*np.sin(a-.45)), tete_r=(1.0*np.cos(a-.5), 6+.5*np.cos(2*a-1.2), 0), sabre_torse=1, hausse=.8,
                garde=(-.120, .165+.007*np.cos(2*a-1.6), .285), lame=(-.10, .95, -.16+.02*np.cos(2*a-1.9)), tranchant=(-.62, .1, 1), **{'coude.r': (1, -.75, -.25), 'coude.l': (.35, -1, .15), 'pied.r': pas_pied(t, '.r'), 'pied.l': pas_pied(t+.5, '.l')})
CLIPS = {'garde': (garde, 3.2), 'marche': (marche, T)}
