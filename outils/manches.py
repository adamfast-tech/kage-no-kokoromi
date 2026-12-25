# Drape les manches par simulation de tissu autour des avant-bras, dans la position de garde.
# Lancer : python manches.py   -> source/manches.npz
import bpy, os, sys, numpy as np
ici = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ici)
from bras import *
D = np.load(ici+'/source/main_cc0.npz'); ECH = .1                        # 1 unité Blender = 10 cm
R = base(GARDE_AXE, GARDE_TR); p = GARDE_P+GARDE_AXE*.15; sortie = {}
for k, cote in enumerate(('droite', 'gauche')):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    S = np.array([1, 1, 1 if k == 0 else -1.]); dec = np.array([0, 0 if k == 0 else ECART_G, 0]); V = D['posee']*S+dec; po = D['poignet']*S+dec; re = n((D['coude']-D['poignet'])*S)
    Q, ang = avant_bras(po, re, COUDES[k], R, p); grav = Q.T@R.T@np.array([0, -1., 0]); print(cote, 'pli du poignet', round(ang), 'gravité', grav.round(2))
    m = bpy.data.meshes.new('b'); F = D['faces'] if k == 0 else D['faces'][:, ::-1]; m.from_pydata([tuple(map(float, a)) for a in (V-po)*ECH], [], [tuple(map(int, f)) for f in F]); b = bpy.data.objects.new('b', m); sc.collection.objects.link(b)
    b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = .012; b.collision.cloth_friction = 12
    # tube : u autour, v le long, plus long que l'avant-bras pour former des plis
    x = n(np.cross(re, [0, 1, 0.01])); y = np.cross(re, x); NU, NV, L = 88, 84, 30.0; P = []
    c0 = (V[(D['poids'][:, [list(D['noms']).index(q) for q in ('lowerarm01.R', 'lowerarm02.R')]].sum(1) > .9)]-po)@np.stack([x, y], 1)   # l'avant-bras n'est pas centré
    for j in range(NV+1):
        t = j/NV; s = -1.6+L*t; r = 6.3+1.6*t
        for i in range(NU): a = 2*np.pi*i/NU; r_ = r; r = r_*(1+.10*np.sin(3*a+s*.22+k)+.05*np.sin(5*a-s*.31)); P.append(re*(s+.5*np.sin(2*a+k)*(1-t))+x*(r*1.06*np.cos(a)+c0[:, 0].mean()*.6)+y*(r*.94*np.sin(a)+c0[:, 1].mean()*.6)); r = r_
    P = np.array(P); Fm = [(j*NU+i, j*NU+(i+1)%NU, (j+1)*NU+(i+1)%NU, (j+1)*NU+i) for j in range(NV) for i in range(NU)]
    m = bpy.data.meshes.new('t'); m.from_pydata([tuple(map(float, a)) for a in P*ECH], [], Fm); t = bpy.data.objects.new('t', m); sc.collection.objects.link(t)
    g = t.vertex_groups.new(name='tenu'); g.add([NV*NU+i for i in range(NU)], 1, 'REPLACE'); g.add([(NV-1)*NU+i for i in range(NU)], .6, 'REPLACE')
    # le coude pousse la manche vers le poignet et la tord un peu : plis naturels
    t.shape_key_add(name='a'); sk = t.shape_key_add(name='b'); sk.value = 0
    for j in range(NV+1):
        w = max(0, (j/NV-.0)); 
        for i in range(NU):
            q = P[j*NU+i]; s = q@re; rad = q-re*s; th = .55*w; rad = rad*np.cos(th)+np.cross(re, rad)*np.sin(th); sk.data[j*NU+i].co = tuple((re*(s-5.0*w)+rad*(1-.10*w))*ECH)
    sk.value = 0; sk.keyframe_insert('value', frame=1); sk.value = 1; sk.keyframe_insert('value', frame=36)
    c = t.modifiers.new('tissu', 'CLOTH'); st = c.settings; st.quality = 8; st.mass = .45; st.tension_stiffness = 25; st.compression_stiffness = 25; st.shear_stiffness = 10; st.bending_stiffness = 6.; st.tension_damping = st.compression_damping = 8; st.air_damping = 1.5; st.vertex_group_mass = 'tenu'
    c.collision_settings.collision_quality = 4; c.collision_settings.distance_min = .012; c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .014
    sc.gravity = tuple(grav*9.81); FIN = 78; sc.frame_end = FIN; c.point_cache.frame_end = FIN
    for f in range(1, FIN+1): sc.frame_set(f)
    e = t.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; o = np.array([v.co[:] for v in e.vertices])/ECH+po; sortie[cote] = o.astype('f4'); print(cote, 'étendue', (o.max(0)-o.min(0)).round(1), 'nan', np.isnan(o).any())
np.savez_compressed(ici+'/source/manches.npz', NU=NU, NV=NV, **sortie)
