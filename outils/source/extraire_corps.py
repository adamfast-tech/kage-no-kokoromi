# Extrait de MakeHuman (CC0) un corps d'homme, sa tenue collante d'aide, ses articulations et ses poids regroupés sur nos os.
# python extraire_corps.py <dossier makehuman> <sortie.npz> ; mètres, Y vers le haut, face à +Z, gauche du personnage à +X
import sys, json, re, numpy as np
R = sys.argv[1].rstrip('/')+'/makehuman/data/'; V, F, G, g = [], [], [], ''
for l in open(R+'3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): F.append([int(p.split('/')[0])-1 for p in l.split()[1:]]); G.append(g)
V = np.array(V)
def cible(n, k):
    for l in open(R+'targets/'+n+'.target'):
        if l[0] != '#' and l.strip(): a = l.split(); V[int(a[0])] += k*np.array([float(x) for x in a[1:4]])
cible('macrodetails/asian-male-young', 1); cible('macrodetails/universal-male-young-maxmuscle-averageweight', .6); cible('macrodetails/universal-male-young-averagemuscle-averageweight', .4)
s = json.load(open(R+'rigs/default.mhskel')); W = json.load(open(R+'rigs/default_weights.mhw'))['weights']; J = {k: V[v].mean(0) for k, v in s['joints'].items()}
corps = np.unique([i for f, q in zip(F, G) if q == 'body' for i in f]); bas, haut = V[corps, 1].min(), V[corps, 1].max(); e = 1.76/(haut-bas)
def os_(n):                                              # os de MakeHuman -> notre os
    c = n[-2:] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if c else n; c = c.lower()
    for motif, r in ((r'^(root|pelvis|spine05)', 'bassin'), (r'^spine0[43]', 'dos'), (r'^(spine0[12]|breast)', 'torse'), (r'^neck', 'cou'), (r'^(clavicle|shoulder)', 'clav'), (r'^upperarm01', 'bras'), (r'^upperarm02', 'brasb'), (r'^lowerarm01', 'avb'), (r'^lowerarm02', 'avbb'), (r'^(wrist|metacarpal|finger)', 'main'), (r'^upperleg', 'cuisse'), (r'^lowerleg', 'tibia'), (r'^foot', 'pied'), (r'^toe', 'orteil')):
        if re.match(motif, b): return r+(c if r not in ('bassin', 'dos', 'torse', 'cou') else '')
    return 'tete'
centre = 'bassin dos torse cou tete'.split(); noms = centre+[a+c for c in ('.l', '.r') for a in 'clav bras brasb avb avbb main cuisse tibia pied orteil'.split()]
w = np.zeros((len(V), len(noms)))
for b, l in W.items():
    k = noms.index(os_(b))
    for i, x in l: w[i, k] += x
w /= np.maximum(w.sum(1, keepdims=True), 1e-9); P = lambda q: (q-[0, bas, 0])*e
j = lambda n: P(J[n+'____head']); q = lambda n: P(J[n+'____tail'])
A = dict(bassin=(j('upperleg01.L')+j('upperleg01.R'))/2+[0, .03, 0], dos=j('spine04'), torse=j('spine02'), cou=j('neck01'), tete=j('head'))
for c in 'LR': A |= {a+'.'+c.lower(): j(b+'.'+c) for a, b in dict(clav='clavicle', bras='upperarm01', brasb='upperarm02', avb='lowerarm01', avbb='lowerarm02', main='wrist', cuisse='upperleg01', tibia='lowerleg01', pied='foot').items()} | {'orteil.'+c.lower(): j('toe1-1.'+c)*[0, 1, 1]+[np.mean([j(f'toe{i}-1.{c}')[0] for i in (1, 2, 3, 4)]), 0, 0]}
quad = lambda nom: np.array([f if len(f) == 4 else f+[f[2]] for f, q in zip(F, G) if q == nom]); print({q: G.count(q) for q in set(G) if G.count(q) > 100})
np.savez_compressed(sys.argv[2], v=P(V).astype('f4'), corps=quad('body'), collant=quad('helper-tights'), w=w.astype('f4'), noms=noms, art=np.array([A[n] for n in noms]))
for n in noms: print(n, A[n].round(3))
