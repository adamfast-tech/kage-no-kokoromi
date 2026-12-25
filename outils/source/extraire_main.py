# Étape 1 : extrait la main droite et son squelette de MakeHuman (CC0). python extraire_main.py <dossier makehuman>
import json,re,numpy as np,os
import sys
R=sys.argv[1].rstrip('/')+'/makehuman/data/'   # dossier du dépôt makehumancommunity/makehuman
V=[];VT=[];F=[];FT=[];g=''
for l in open(R+'3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f ') and g=='body':
        q=[p.split('/') for p in l.split()[1:]]; F.append([int(a[0])-1 for a in q]); FT.append([int(a[1])-1 for a in q])
V=np.array(V);VT=np.array(VT);print(V.shape,len(F),set(map(len,F)))
def cible(n,k):
    p=R+'targets/'+n+'.target'
    for l in open(p):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); V[int(a[0])]+=k*np.array([float(x) for x in a[1:4]])
cible('macrodetails/asian-male-young',1); cible('macrodetails/universal-male-young-maxmuscle-averageweight',.55); cible('macrodetails/universal-male-young-averagemuscle-averageweight',.45)
s=json.load(open(R+'rigs/default.mhskel')); W=json.load(open(R+'rigs/default_weights.mhw'))['weights']
J={k:V[v].mean(0) for k,v in s['joints'].items()}
noms=[b for b in s['bones'] if re.search('finger|metacarp|wrist|lowerarm',b) and b.endswith('.R')]
w=np.zeros((len(V),len(noms)))
for i,b in enumerate(noms):
    for a,c in W[b]: w[a,i]=c
tot=w.sum(1); keep=[i for i,f in enumerate(F) if all(tot[a]>.5 for a in f)]
idx=sorted({a for i in keep for a in F[i]}); m={a:i for i,a in enumerate(idx)}
B={b:(J[s['bones'][b]['head']],J[s['bones'][b]['tail']],s['bones'][b]['parent']) for b in noms}
ti=sorted({a for i in keep for a in FT[i]}); mt={a:i for i,a in enumerate(ti)}
O=B['wrist.R'][0]
np.savez('main_repos.npz',v=(V[idx]-O)*10,f=np.array([[m[a] for a in F[i]] for i in keep]),vt=VT[ti],ft=np.array([[mt[a] for a in FT[i]] for i in keep]),w=w[idx]/tot[idx][:,None],noms=noms,tete=np.array([(B[b][0]-O)*10 for b in noms]),queue=np.array([(B[b][1]-O)*10 for b in noms]),parent=[str(B[b][2]) for b in noms])
print(len(idx),len(keep)); 
for b in noms: print(b,((B[b][0]-O)*10).round(2),((B[b][1]-O)*10).round(2),B[b][2])
uv=VT[ti];print(uv.min(0),uv.max(0))
