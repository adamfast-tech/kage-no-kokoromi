# Dessine un rameau de cèdre du Japon (silhouette avec transparence) : brindilles tombantes, aiguilles courtes. Dessin original.
# Lancer : python feuillage.py <modeles/decor>
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
r = np.random.default_rng(5); K = 3; N = 512*K; H = N//2; im = Image.new('RGBA', (N, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
def aiguilles(p, q, l, t):
    n = max(3, int(np.hypot(*(q-p))/(2.0*K))); u = (q-p)/np.hypot(*(q-p)); v = np.array([-u[1], u[0]])
    for i in range(n):
        a = p+(q-p)*i/n
        for s in (-1, 1):
            e = a+(u*.75+v*s*.65)*l*(.7+.6*r.random()); g = t*(.65+.7*r.random()); d.line([tuple(a), tuple(e)], fill=(int(46*g), int(66*g), int(30*g), 255), width=int(1.5*K))
def branche(p, a, l, niv):
    pts = [np.array(p, float)]; n = 12
    for i in range(n): a += r.normal(0, .05)+(.035 if niv else .012); pts.append(pts[-1]+np.array([np.cos(a), np.sin(a)])*l/n)
    if niv < 2: 
        for i in range(n): d.line([tuple(pts[i]), tuple(pts[i+1])], fill=(58, 42, 30, 255), width=int(max(2, (5-niv*2.4)*K*(1-i/n*.7))))
    if niv == 2 or niv == 1:
        t = .7+.7*r.random()
        for i in range(n): aiguilles(pts[i], pts[i+1], (5.5 if niv == 2 else 4)*K, t)
    if niv < 2:
        m = 20 if niv == 0 else 8
        for j in range(m):
            f = .10+.90*j/m; q = pts[int(f*n)] if int(f*n) <= n else pts[-1]; s = 1 if j%2 else -1; L = l*(.46 if niv == 0 else .55)*(.45+.9*f if f<.35 else 1-.62*(f-.35))*(.62+.5*r.random())*.8; branche(q, a*.3+s*(.42+.30*r.random())+.10, L, niv+1)
branche((0, H*.46), 0.0, N*.72, 0)
im = im.resize((512, 256), Image.LANCZOS); A = np.asarray(im).astype('f4'); al = A[..., 3:]/255; C = A[..., :3]/np.maximum(al, .02)*1.; C = np.where(al > .05, np.clip(C, 0, 255), [36, 50, 26])
al = np.clip(al*1.1, 0, 1); o = np.dstack([C, al*255]).clip(0, 255).astype('u1'); Image.fromarray(o, 'RGBA').save(sys.argv[1]+'/feuillage.webp', quality=86, method=6, exact=True); print('couverture', al.mean().round(2))
