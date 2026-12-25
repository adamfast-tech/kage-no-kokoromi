# Géométrie commune aux scripts : poses du jeu, direction des avant-bras. Unités : cm, repère du sabre.
import numpy as np
n = lambda a: np.array(a, float)/np.linalg.norm(a)
COUDES = [np.array([.42, -.36, .0]), np.array([-.10, -.50, .0])]          # repère caméra (m), droite puis gauche ; mêmes valeurs dans js/sabre.js
GARDE_AXE, GARDE_TR, GARDE_P = n((-.17, .70, -.69)), n((-.52, -.62, -.52)), np.array([.215, -.225, -.41])
ECART_G, PLI_MAX = -12.0, 48                                              # décalage de la main gauche le long de la poignée ; pli maximal du poignet (degrés)
def base(ax, tr): y = n(ax); x = n(np.array(tr)-y*np.dot(y, tr)); return np.stack([x, y, np.cross(x, y)], 1)
def rot(a, b):                                                            # rotation la plus courte de a vers b
    v = np.cross(a, b); c = a@b; K = np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def avant_bras(poignet, repos, coude, R, p):                              # rotation (repère du sabre) de l'avant-bras vers le coude, pli borné
    d = n(R.T@(coude-(R@(poignet/100)+p))); a = np.degrees(np.arccos(np.clip(d@repos, -1, 1)))
    if a > PLI_MAX: k = np.radians(PLI_MAX); t = n(d-repos*(d@repos)); d = repos*np.cos(k)+t*np.sin(k)
    return rot(repos, d), a
