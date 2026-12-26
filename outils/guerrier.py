# Fabrique modeles/guerrier.glb : deux versions (proche, lointaine), trois matières, un squelette, la garde, la marche (gestes.py) et le combat (combat.py).
# python guerrier.py <dossier modeles>   (Blender en Python : bpy, numpy, scipy)
import bpy, sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import armure as A
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SORTIE = sys.argv[1]; uni = A.uni
# teinte linéaire, rugosité, métal, relief
M = dict(fer=((.052, .046, .043), .44, .72, .45), masque=((.125, .070, .050), .40, .35, .30), or_=((.86, .55, .17), .40, .72, .20), laquen=((.016, .013, .012), .36, 0, .20), soie=((.20, .032, .020), .82, 0, .35), ceinture=((.33, .27, .18), .93, 0, .7), tissu=((.058, .062, .086), .95, 0, .9), tabi=((.165, .150, .122), .95, 0, .9), paille=((.105, .078, .042), .95, 0, 1.), gant=((.055, .035, .024), .70, 0, .8), acier=((.72, .73, .75), .26, 1., .0), tresse=((.040, .052, .080), .85, 0, .8), ombre=((.0008, .0007, .0007), 1., 0, 0)); M['or'] = M.pop('or_')
PIECES = {}; GROUPE = {'laque': 0, 'mailles': 1}                      # le reste : matière « uni », teinte par sommet
def coins(V, F, U, W, C, angle=40):                      # normales adoucies sauf aux arêtes vives ; un sommet par coin différent
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); n = np.cross(V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]); a = np.linalg.norm(n, axis=1); k = a > 1e-10; T, n, a = T[k], n[k], a[k]; nu = n/a[:, None]
    _, sou = np.unique(np.round(V*2e4).astype(np.int64), axis=0, return_inverse=True); sou = sou.ravel(); c = sou[T].ravel(); f = np.repeat(np.arange(len(T)), 3); o = np.argsort(c, kind='stable'); c, f = c[o], f[o]; deb = np.searchsorted(c, np.arange(c.max()+1)); fin = np.append(deb[1:], len(c)); N = np.zeros((len(T), 3, 3)); cs = np.cos(np.radians(angle)); idx = sou[T]
    for q in range(len(T)):
        for j in range(3): g = f[deb[idx[q, j]]:fin[idx[q, j]]]; g = g[nu[g]@nu[q] > cs]; N[q, j] = n[g].sum(0)
    N = uni(N.reshape(-1, 3)); i = T.ravel(); cle = np.c_[i, np.round(N*60).astype(int)]; _, p, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); return V[i[p]], N[p], U[i[p]], W[i[p]], C[i[p]], inv.reshape(-1, 3)
def quatre(W): o = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, o, 1); w = w/w.sum(1, keepdims=True); q = np.round(w*255).astype(int); q[:, 0] += 255-q.sum(1); return np.where(q > 0, o, 0), q
def pose_verts(V, W, s, N=None): R = np.array([s.R[o] for o in A.OS]); t = np.array([s.p[o]-s.R[o]@A.ART[o] for o in A.OS]); P = np.einsum('vb,bij,vj->vi', W, R, V)+W@t; return P if N is None else (P, uni(np.einsum('vb,bij,vj->vi', W, R, N)))
def occlusion(P, N, T, n=40, portee=.38):                # part de ciel vue par chaque sommet, en garde, sol compris
    S = P.shape[0]; bv = BVHTree.FromPolygons([tuple(v) for v in P]+[(-3, -.013, -3), (3, -.013, -3), (3, -.013, 3), (-3, -.013, 3)], [tuple(t) for t in T.tolist()]+[(S, S+1, S+2), (S, S+2, S+3)]); i = np.arange(n)+.5; ph = np.pi*(1+5**.5)*i; z = np.sqrt(1-i/n); r = np.sqrt(i/n); D = np.stack([r*np.cos(ph), r*np.sin(ph), z], 1); cle = np.round(P*400).astype(int)*7+np.round(N*3).astype(int); _, p, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); out = np.zeros(len(p))
    for k, q in enumerate(p):
        nn = N[q]; u = uni(np.cross(nn, [.3, .9, .1] if abs(nn[1]) < .8 else [1, 0, 0])); v = np.cross(nn, u); d = D[:, :1]*u+D[:, 1:2]*v+D[:, 2:]*nn; o = P[q]+nn*.0025; s = 0
        for e in d: h = bv.ray_cast(Vector(o), Vector(e), portee)[3]; s += 1 if h is None else (h/portee)**.7*.75
        out[k] = s/n
    o = out[inv.ravel()]; _, j = np.unique(np.round(P*3e3).astype(int), axis=0, return_inverse=True); j = j.ravel(); from_, to = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]).T; m = j.max()+1; x = np.bincount(j, o, m)/np.bincount(j, minlength=m); a, b = j[from_], j[to]
    for _ in range(2): d = np.bincount(a, minlength=m)+np.bincount(b, minlength=m); y = (np.bincount(a, x[b], m)+np.bincount(b, x[a], m))/np.maximum(d, 1); x = np.where(d > 0, x*.5+y*.5, x)      # adouci entre voisins : pas de dents noires
    return np.maximum(o*.3+x[j]*.7, .16)
def version(fin):
    L = A.tout(fin); PIECES[fin] = L; G = {0: [], 1: [], 2: []}
    for p in L:
        mat = 'masque' if p['nom'] == 'masque' and p['mat'] == 'fer' else p['mat']; g = GROUPE.get(p['mat'], 2); c = M.get(mat, ((1, 1, 1), 1, 0, 1)); C = np.tile(np.r_[c[0], c[1:]], (len(p['V']), 1)); U = p['UV'].copy()
        if g == 0: U[:, 0] /= .088
        elif g == 1: U = U/[.06, .08]
        G[g].append((*coins(p['V'], p['F'], U, p['W'], C), p['nom']))
    R = []
    for g in (0, 1, 2): n = 0; I = []; X = [[] for _ in range(5)]; [(I.append(q[5]+sum(len(a) for a in X[0])), [X[k].append(q[k]) for k in range(5)]) for q in G[g]]; R.append([np.concatenate(x) for x in X]+[np.concatenate(I)])
    return R
if __name__ == '__main__':
    versions = [version(1), version(0)]; import gestes as G, combat; G.prepare(PIECES[1]); combat.coudes(); garde = G.resoudre(G.garde(0)); B, vues, acc, pos = [], [], [], 0
    def ecrire(q, t, typ, cible=34962, norm=False, mn=None):
        global pos; q = np.asarray(q); d = q.tobytes(); d += b'\0'*(-len(d)%4); v = dict(buffer=0, byteOffset=pos, byteLength=len(d))
        if cible: v['target'] = cible
        if cible == 34962: v['byteStride'] = q.itemsize*(q.shape[1] if q.ndim > 1 else 1)
        vues.append(v); B.append(d); pos += len(d); a = dict(bufferView=len(vues)-1, componentType=t, count=len(q), type=typ)
        if norm: a['normalized'] = True
        if mn: a['min'], a['max'] = mn
        acc.append(a); return len(acc)-1
    pad = lambda q, k: np.concatenate([q, np.zeros((len(q), k), q.dtype)], 1); tout_ = np.concatenate([p[0] for v in versions for p in v]); c = (tout_.min(0)+tout_.max(0))/2; m = float((tout_.max(0)-tout_.min(0)).max()/2); meshes = []
    for iv, v in enumerate(versions):
        dec = np.cumsum([0]+[len(p[0]) for p in v]); V = np.concatenate([p[0] for p in v]); N = np.concatenate([p[1] for p in v]); W = np.concatenate([p[3] for p in v]); T = np.concatenate([p[5]+d for p, d in zip(v, dec)]); P, Np = pose_verts(V, W, garde, N); AO = occlusion(P, Np, T, 40 if iv == 0 else 28); prim = []; print('version', iv, 'triangles', len(T), 'sommets', len(V), [len(p[5]) for p in v], 'occlusion', AO.min().round(2), AO.mean().round(2))
        for g, p in enumerate(v):
            x = np.round((p[0]-c)/m*32767).astype('<i2'); jo, we = quatre(p[3]); ao = AO[dec[g]:dec[g+1]]; col = np.c_[np.sqrt(np.clip(p[4][:, :3], 0, 1)), ao]; at = p[4][:, 3:]
            attr = dict(POSITION=ecrire(pad(x, 1), 5122, 'VEC3', norm=True, mn=((x.min(0)/32767).tolist(), (x.max(0)/32767).tolist())), NORMAL=ecrire(pad(np.round(p[1]*127).astype('i1'), 1), 5120, 'VEC3', norm=True), TEXCOORD_0=ecrire(p[2].astype('<f4'), 5126, 'VEC2'), JOINTS_0=ecrire(jo.astype('u1'), 5121, 'VEC4'), WEIGHTS_0=ecrire(we.astype('u1'), 5121, 'VEC4', norm=True), COLOR_0=ecrire(np.round(col*255).astype('u1'), 5121, 'VEC4', norm=True))
            if g == 2: attr['_ATT'] = ecrire(pad(np.round(np.clip(at, 0, 1)*255).astype('u1'), 1), 5121, 'VEC4', norm=True)
            prim.append(dict(attributes=attr, indices=ecrire(p[5].ravel().astype('<u2' if len(p[0]) < 65536 else '<u4'), 5123 if len(p[0]) < 65536 else 5125, 'SCALAR', 34963), material=g))
        meshes.append(dict(name='proche' if iv == 0 else 'loin', primitives=prim))
    n = len(A.OS); ibm = np.zeros((n, 4, 4), '<f4')
    for i, o in enumerate(A.OS): ibm[i] = np.array([[m, 0, 0, c[0]-A.ART[o][0]], [0, m, 0, c[1]-A.ART[o][1]], [0, 0, m, c[2]-A.ART[o][2]], [0, 0, 0, 1]]).T
    ib = ecrire(ibm.reshape(n, 16), 5126, 'MAT4', None); nodes = []
    for i, o in enumerate(A.OS): p = A.PAR[o]; nodes.append(dict(name=o.replace('.', '_'), translation=(A.ART[o]-(A.ART[p] if p else 0)).tolist())); e = [j for j, q in enumerate(A.OS) if A.PAR[q] == o]; nodes[-1] |= {'children': e} if e else {}
    nodes += [dict(name=q['name'], mesh=k, skin=0) for k, q in enumerate(meshes)]; anims = []
    for nom, (f, dur, *infos) in (G.CLIPS | combat.CLIPS).items():
        k = round(dur*30); S = [G.resoudre(f(i/k)) for i in range(k+1)]; ts = ecrire((np.arange(k+1)/30).astype('<f4'), 5126, 'SCALAR', None, mn=([0.], [k/30])); ch, sa = [], []
        from scipy.spatial.transform import Rotation as Ro
        for i, o in enumerate(A.OS):
            p = A.PAR[o]; q = Ro.from_matrix(np.array([(s.R[p].T@s.R[o] if p else s.R[o]) for s in S])).as_quat()
            for j in range(1, len(q)):
                if q[j]@q[j-1] < 0: q[j] *= -1
            if np.abs(q-q[0]).max() < 2e-5: q = q[:1]; t0 = ecrire(np.array([0], '<f4'), 5126, 'SCALAR', None, mn=([0.], [0.])) if 'z' not in globals() else z; globals()['z'] = t0
            sa.append(dict(input=ts if len(q) > 1 else z, output=ecrire(np.round(q*32767).astype('<i2'), 5122, 'VEC4', None, norm=True), interpolation='LINEAR')); ch.append(dict(sampler=len(sa)-1, target=dict(node=i, path='rotation')))
        sa.append(dict(input=ts, output=ecrire(np.array([s.p['bassin'] for s in S], '<f4'), 5126, 'VEC3', None), interpolation='LINEAR')); ch.append(dict(sampler=len(sa)-1, target=dict(node=0, path='translation'))); anims.append(dict(name=nom, samplers=sa, channels=ch, extras=infos[0] if infos else {})); del globals()['z']
    J = dict(asset=dict(version='2.0', generator='outils/guerrier.py ; corps : MakeHuman CC0'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[0, n, n+1])], nodes=nodes, meshes=meshes, skins=[dict(joints=list(range(n)), inverseBindMatrices=ib, skeleton=0)], animations=anims, materials=[dict(name=q, doubleSided=True) for q in ('laque', 'mailles', 'uni')], accessors=acc, bufferViews=vues, buffers=[dict(byteLength=pos)])
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' '*(-len(j)%4); d = b''.join(B); open(SORTIE+'/guerrier.glb', 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28+len(j)+len(d), len(j), 0x4E4F534A)+j+struct.pack('<II', len(d), 0x004E4942)+d); print('os', n, 'GLB', (28+len(j)+len(d))//1024, 'ko')
