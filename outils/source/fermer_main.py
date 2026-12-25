# Étape 2 : ferme la main sur la poignée ; angles des doigts trouvés par calcul (contact sans traverser). Demande scipy. Sortie à ranger dans main_cc0.npz.
import numpy as np, sys
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro
D=np.load('main_repos.npz',allow_pickle=True); v=D['v'];W=D['w'];noms=list(D['noms']);H=D['tete'];Q=D['queue'];par=list(D['parent']); ix={n:i for i,n in enumerate(noms)}
A,B=1.93,1.44                               # demi-axes de la poignée tressée (cm)
Y0=-3.55
def dist(p):                                 # distance signée approchée à la poignée
    q=np.sqrt((p[:,0]/A)**2+(p[:,2]/B)**2); g=np.sqrt((p[:,0]/A**2)**2+(p[:,2]/B**2)**2)+1e-9; return (q-1)*q/g
def tour(phi,y,r): f=np.radians(phi); n=np.array([np.cos(f)/A,0,np.sin(f)/B]); n/=np.linalg.norm(n); return np.array([A*np.cos(f),y,B*np.sin(f)])+n*r
fing={k:[ix[f'finger{k}-{j}.R'] for j in (1,2,3)] for k in range(1,6)}
def axes(k):
    a,b,c=[H[i] for i in fing[k]]; d=Q[fing[k][2]]
    n=np.cross(b-a,d-b); n/=np.linalg.norm(n); u=(b-a)/np.linalg.norm(b-a); return n,np.cross(n,u),u     # flexion, écart, axe
AX={k:axes(k) for k in fing}
# repos -> cible : poignet et têtes des métacarpes
src=np.array([H[ix['wrist.R']]]+[H[fing[k][0]] for k in (2,3,4,5)])
cib=np.array([[-5.6,Y0-7.6,4.4],tour(112,Y0+.35,1.25),tour(104,Y0-1.75,1.3),tour(100,Y0-3.75,1.25),tour(98,Y0-5.6,1.15)])
R0,_=Ro.align_vectors(cib-cib.mean(0),src-src.mean(0),weights=[2,1,1,1,1]); t0=cib.mean(0)-R0.apply(src.mean(0)); print('ecart depart',np.linalg.norm(R0.apply(src)+t0-cib,axis=1).round(2))
DEB={1:[.0,.15,.1,.1,.0],2:[.75,.0,.0,.65,.35],3:[.75,.0,.0,.65,.35],4:[.75,.0,.0,.65,.35],5:[.75,.0,.0,.6,.35]}
x0=np.concatenate([np.zeros(6)]+[DEB[k] for k in (1,2,3,4,5)]+[np.zeros(4)])          # +4 : métacarpes (creux de la paume)
seg=W.argmax(1)
def fk(x):
    G=Ro.from_rotvec(x[:3])*R0; t=t0+x[3:6]; T=[None]*len(noms); mc=x[31:35]
    def pose(i,Rl,p):
        P=T[p] if p is not None else (np.eye(3),np.zeros(3)); c=H[i]; Rm=P[0]@Rl; T[i]=(Rm,P[0]@c+P[1]-Rm@c)
    for n in ('lowerarm01.R','lowerarm02.R','wrist.R'): pose(ix[n],np.eye(3),None)
    nn=np.cross(H[fing[2][0]]-H[fing[5][0]],H[fing[3][0]]); nn/=np.linalg.norm(nn)
    for j,n in enumerate(('metacarpal1.R','metacarpal2.R','metacarpal3.R','metacarpal4.R')):
        i=ix[n]; u=H[fing[3][0]]/np.linalg.norm(H[fing[3][0]]); f=np.cross(nn,u); s=np.sign(np.dot(np.cross(f,Q[i]-H[i]),AX[3][1])) or 1
        pose(i,Ro.from_rotvec(AX[3][0]*mc[j]).as_matrix(),ix['wrist.R'])
    for k in fing:
        a=x[6+(k-1)*5:6+k*5]; n,e,u=AX[k]; i1,i2,i3=fing[k]
        pose(i1,(Ro.from_rotvec(e*a[1])*Ro.from_rotvec(n*a[0])*Ro.from_rotvec(u*a[2])).as_matrix(),ix[par[i1]]); pose(i2,Ro.from_rotvec(n*a[3]).as_matrix(),i1); pose(i3,Ro.from_rotvec(n*a[4]).as_matrix(),i2)
    M=G.as_matrix(); return [(M@r,M@c+t) for r,c in T]
def peau(x,sel=slice(None)):
    T=fk(x); o=np.zeros((len(v[sel]),3)); w=W[sel]
    for i,(r,c) in enumerate(T):
        m=w[:,i]>0
        if m.any(): o[m]+=w[m,i:i+1]*(v[sel][m]@r.T+c)
    return o,T
MAIN=np.where(W[:,[ix['lowerarm01.R'],ix['lowerarm02.R']]].sum(1)<.3)[0]; segm=seg[MAIN]
grp={i:np.where(segm==i)[0] for i in range(len(noms))}
KP=1.; PENTE=.42; AB=np.array([-.74,-.64,.2]); AB/=np.linalg.norm(AB)
def cout(x):
    p,T=peau(x,MAIN); d=dist(p); r=[]
    r.append(np.minimum(d+.10,0)*2.2*KP)                                                   # ne pas traverser
    for k in fing:                                                                       # chaque phalange touche
        for j,i in enumerate(fing[k]):
            if k==1 and j==0: continue
            m=np.sort(d[grp[i]])[:4].mean(); r.append([ (m+.05)*1.6 ])
    for i in (ix['metacarpal2.R'],ix['metacarpal3.R'],ix['metacarpal4.R']): r.append([(np.sort(d[grp[i]])[:4].mean()-.0)*.5])
    pts={k:[T[i][0]@H[i]+T[i][1] for i in fing[k]]+[T[fing[k][2]][0]@Q[fing[k][2]]+T[fing[k][2]][1]] for k in fing}
    for k,yk in zip((2,3,4,5),(0,-2.05,-4.05,-5.95)):                                     # étagement des doigts
        for j in range(4): r.append([(pts[k][j][1]-(Y0+yk-.55+PENTE*j))*.55])
        for j,(ph,po) in enumerate(((38,.5),(-22,.6),(-84,1.0)),1):
            q=pts[k][j]; f=np.degrees(np.arctan2(q[2]/B,q[0]/A)); r.append([((150-f)%360-(150-ph))/60*po])
    for k in (2,3,4):                                                                     # doigts voisins : épaisseur
        for j in (1,2,3): e=np.linalg.norm(pts[k][j]-pts[k+1][j]); r.append([min(e-(1.72 if k<4 else 1.6),0)*3])
    q=pts[1][3]; r.append((q-tour(268,Y0-.6,.75))*.6); q=pts[1][2]; r.append((q-tour(218,Y0+.35,.95))*.45)   # pouce sur le flanc gauche
    r.append(np.maximum(p[:,1]+1.9,0)*2)
    w=T[ix['wrist.R']]; c=T[ix['lowerarm01.R']]; q=(c[0]@H[ix['lowerarm01.R']]+c[1])-(w[0]@H[ix['wrist.R']]+w[1]); r.append((q/np.linalg.norm(q)-AB)*3.)
    a=x[6:31].reshape(5,5); r.append((a[1:,1]*.8)); r.append(a[1:,2]*1.2); r.append(a[0,1:3]*.4); r.append((a[1:,4]-.55*a[1:,3])*.35); r.append(x[31:35]*2)
    r.append(np.minimum(a[:,3:],-.05).ravel()*3); r.append(np.maximum(a[:,0]-1.35,0)*3); r.append(np.maximum(a[:,3]-1.6,0)*3); r.append(np.maximum(a[:,4]-1.05,0)*3); r.append(x[:3]*.25)
    return np.concatenate([np.ravel(q) for q in r])
lo=np.r_[np.full(3,-.9),np.full(3,-5.),[-.7,-.8,-.8,-.25,-.2],np.tile([-.15,-.28,-.14,.1,.05],4),np.full(4,-.18)]; hi=np.r_[np.full(3,.9),np.full(3,5.),[.7,.8,.8,.9,1.2],np.tile([1.5,.28,.14,1.8,1.2],4),np.full(4,.28)]
best=None; xs=np.r_[np.full(3,.3),np.full(3,1.),np.full(29,.5)]
for m1 in (.15,.45):
  for m2 in (.5,.9):
    y=np.clip(x0,lo+.01,hi-.01)
    for k in (2,3,4,5): y[6+(k-1)*5:6+k*5]=[m1,0,0,m2,m2*.6]
    for KP in (.02,.15,.5,1.): S=least_squares(cout,y,method='trf',bounds=(lo,hi),max_nfev=40,x_scale=xs); y=np.clip(S.x,lo+1e-4,hi-1e-4)
    print(m1,m2,round(S.cost,2),flush=True)
    if best is None or S.cost<best.cost: best=S
S=best; x=S.x
print('cout',S.cost,'nfev',S.nfev); a=np.degrees(x[6:31]).reshape(5,5).round(); print(a); q=(T0:=fk(x))[ix['lowerarm01.R']]; e=q[0]@H[ix['lowerarm01.R']]+q[1]-(T0[ix['wrist.R']][0]@H[ix['wrist.R']]+T0[ix['wrist.R']][1]); print('avant-bras',(e/np.linalg.norm(e)).round(2)); print('poignet',x[:6].round(2),'mc',np.degrees(x[31:35]).round(1))
p,T=peau(x); d=dist(p); print('penetration max',d[MAIN].min().round(2),'cm ; sommets dedans',(d[MAIN]<-.05).sum())
for k in fing: print(k,[round(float(np.sort(dist(p[MAIN[grp[i]]]))[:4].mean()),2) for i in fing[k]])
np.savez('main_posee.npz',p=p,x=x,poignet=T[ix['wrist.R']][0]@H[ix['wrist.R']]+T[ix['wrist.R']][1],coude=T[ix['lowerarm01.R']][0]@H[ix['lowerarm01.R']]+T[ix['lowerarm01.R']][1],Rm=np.array([t[0] for t in T]),Tm=np.array([t[1] for t in T]))
