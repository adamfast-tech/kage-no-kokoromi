# Réécrit un GLB en nombres courts (KHR_mesh_quantization, lu par Three.js sans décodeur) : environ deux fois plus léger.
import json, struct, numpy as np
def compacter(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20+n]); D = b[28+n:]; T = {5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; K = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def lire(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset',0)+a.get('byteOffset',0); k = K[a['type']]; q = np.frombuffer(D, T[a['componentType']], a['count']*k, o).astype('f8').reshape(-1,k); return q/{5121:255,5123:65535}.get(a['componentType'],1) if a.get('normalized') else q
    print('attributs', sorted({k for m in J['meshes'] for p in m['primitives'] for k in p['attributes']})); S, A, B = [], [], []; pos = 0
    def ecrire(q, t, typ, norm, cible, mn=None):
        nonlocal pos; pas = q.itemsize*q.shape[1]; r = q
        if cible == 34962 and pas%4: r = np.zeros((len(q), q.shape[1]+(4-pas%4)//q.itemsize), q.dtype); r[:, :q.shape[1]] = q
        d = r.tobytes(); d += b'\0'*(-len(d)%4); v = dict(buffer=0, byteOffset=pos, byteLength=len(d), target=cible)
        if cible == 34962: v['byteStride'] = r.itemsize*r.shape[1]
        B.append(v); S.append(d); pos += len(d); a = dict(bufferView=len(B)-1, componentType=t, count=len(q), type=typ)
        if norm: a['normalized'] = True
        if mn: a['min'], a['max'] = mn
        A.append(a); return len(A)-1
    for nd in J['nodes']:
        if 'mesh' not in nd: continue
        P = J['meshes'][nd['mesh']]['primitives']; p = [lire(q['attributes']['POSITION']) for q in P]; e = np.array(nd.get('scale', [1,1,1])); lo = np.min([q.min(0) for q in p], 0); hi = np.max([q.max(0) for q in p], 0); c = (lo+hi)/2; m = float((hi-lo).max()/2)
        nd['translation'] = (np.array(nd.get('translation',[0,0,0]))+c*e).tolist(); nd['scale'] = (e*m).tolist()
        for q, v in zip(P, p):
            at = q['attributes']; r = {}; w = np.round((v-c)/m*32767).astype('<i2'); r['POSITION'] = ecrire(w, 5122, 'VEC3', True, 34962, ((w.min(0)/32767).tolist(), (w.max(0)/32767).tolist())); r['NORMAL'] = ecrire(np.round(lire(at['NORMAL'])*127).astype('i1'), 5120, 'VEC3', True, 34962)
            if 'TEXCOORD_0' in at and J['materials'][q['material']]['name'] in ('lame','tresse','tissu'): r['TEXCOORD_0'] = ecrire(lire(at['TEXCOORD_0']).astype('<f4'), 5126, 'VEC2', False, 34962)
            if 'COLOR_0' in at: r['COLOR_0'] = ecrire(np.round(np.clip(lire(at['COLOR_0']),0,1)**.5*255).astype('u1'), 5121, 'VEC4', True, 34962)      # racine carrée : garde les tons sombres
            if '_BRAS' in at: r['_BRAS'] = ecrire(np.round(np.clip(lire(at['_BRAS']),0,1)*255).astype('u1'), 5121, 'SCALAR', True, 34962)
            i = lire(q['indices']).astype('<u4'); g = len(v) > 65535; q['indices'] = ecrire(i.astype('<u4' if g else '<u2'), 5125 if g else 5123, 'SCALAR', False, 34963); q['attributes'] = r
    J['bufferViews'], J['accessors'] = B, A; d = b''.join(S); J['buffers'] = [dict(byteLength=len(d))]
    for k in ('extensionsUsed', 'extensionsRequired'): J[k] = sorted(set(J.get(k, []))|{'KHR_mesh_quantization'})
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' '*(-len(j)%4); open(f, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28+len(j)+len(d), len(j), 0x4E4F534A)+j+struct.pack('<II', len(d), 0x004E4942)+d); print('GLB', len(b)//1024, 'ko ->', (28+len(j)+len(d))//1024, 'ko')
