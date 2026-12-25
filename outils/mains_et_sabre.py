# Fabrique modeles/arme.glb : katana et deux mains serrées sur la poignée.
# Repère (cm) : Y vers la pointe, tranchant vers +X, droite du porteur vers +Z. Origine : garde (tsuba).
# Lancer : python mains_et_sabre.py <sortie.glb>
import bpy, sys, numpy as np
from skimage.measure import marching_cubes
bpy.ops.wm.read_factory_settings(use_empty=True)

def objet(nom, V, F, lisse=True):
    m = bpy.data.meshes.new(nom); m.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); m.validate(); m.update()
    o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o)
    if lisse: m.polygons.foreach_set("use_smooth", [True]*len(m.polygons)); m.set_sharp_from_angle(angle=np.radians(32))
    mat = bpy.data.materials.get(nom.split("_")[0]) or bpy.data.materials.new(nom.split("_")[0]); m.materials.append(mat); return o

# ---------- katana ----------
L, SORI = 71.0, 1.7                                   # lame : longueur, courbure
def axe(y): return -SORI*4*(y/L)*(1-y/L)*-1            # le dos se creuse, le tranchant est bombé
def lame():
    V, F, n = [], [], 72
    for i in range(n+1):
        t = i/n; y = t*L; w = 3.15-.95*t; e = .36-.12*t
        pointe = max(0, (y-(L-4.2))/4.2)               # kissaki : le tranchant remonte vers le dos
        tr = w*(1-pointe**1.7); c = axe(y)-SORI*0
        dos = c-w/2; sh = dos+w*.36*(1-.75*pointe)
        V += [(dos,y,0),(dos+.12,y,e*.72*(1-pointe*.85)),(min(sh,dos+tr),y,e*(1-pointe*.9)),(dos+tr,y,0),(min(sh,dos+tr),y,-e*(1-pointe*.9)),(dos+.12,y,-e*.72*(1-pointe*.85))]
    for i in range(n):
        for k in range(6): a, b = i*6+k, i*6+(k+1)%6; F.append((a, b, b+6, a+6))
    F += [tuple(range(5,-1,-1)), tuple(range(n*6, n*6+6))]
    return np.array(V, float)+[0,1.2,0], F
def tube(prof, seg=64, ex=1.0, ez=1.0):               # prof : liste (rayon, y)
    V = [(r*ex*np.cos(a), y, r*ez*np.sin(a)) for r,y in prof for a in np.linspace(0, 2*np.pi, seg, endpoint=False)]
    F = [(i*seg+k, (i+1)*seg+k, (i+1)*seg+(k+1)%seg, i*seg+(k+1)%seg) for i in range(len(prof)-1) for k in range(seg)]; return V, F
objet("lame", *lame())
objet("laiton_habaki", *tube([(0,-.1),(1,-.1),(1.02,.1),(1,2.6),(.93,2.75),(0,2.75)], 32, 1.78, .52))
objet("fer_tsuba", *tube([(0,-.28),(3.6,-.28),(3.85,-.2),(3.92,0),(3.85,.2),(3.6,.28),(0,.28)], 72, 1.0, .94))
objet("fer_fuchi", *tube([(0,-1.6),(1,-1.6),(1.03,-1.5),(1.03,-.35),(1,-.25),(0,-.25)], 48, 2.0, 1.5))
objet("fer_kashira", *tube([(0,-27.4),(.55,-27.35),(.9,-27.1),(1.0,-26.6),(1.0,-25.6),(0,-25.6)], 48, 1.95, 1.45))
def poignee():                                        # tsuka : tresse en losanges, relief réel
    seg, n = 96, 260; V, F = [], []
    for i in range(n+1):
        y = -1.5-24.3*i/n; gal = 1-.07*np.sin(np.pi*i/n)
        for k in range(seg):
            a = 2*np.pi*k/seg; q = y*.62
            d1 = abs(((a/np.pi+q/2)%1)-.5)*2; d2 = abs(((a/np.pi-q/2)%1)-.5)*2
            r = 1+.075*max(np.clip((d1-.42)*5,0,1), np.clip((d2-.42)*5,0,1)); V.append((1.88*gal*r*np.cos(a), y, 1.40*gal*r*np.sin(a)))
    for i in range(n):
        for k in range(seg): F.append((i*seg+k, i*seg+(k+1)%seg, (i+1)*seg+(k+1)%seg, (i+1)*seg+k))
    return V, F
objet("tresse", *poignee())

# ---------- mains : volumes fondus puis surface unique ----------
def capsule(P, a, b, ra, rb):
    a, b = np.array(a,float), np.array(b,float); d = b-a; t = np.clip(((P-a)@d)/(d@d), 0, 1); return np.linalg.norm(P-(a+t[...,None]*d), axis=-1)-(ra+(rb-ra)*t)
def fondu(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b*(1-h)+a*h-k*h*(1-h)
A, B = 1.98, 1.50                                     # demi-axes de la poignée tressée
def autour(phi, y, r, ec=0): f = np.radians(phi); return ((A+r+ec)*np.cos(f), y, (B+r+ec)*np.sin(f))
def main(y0):                                         # main droite, index à y0, wrist vers le bas
    doigts = [(0,1.0,.92,.80,.70),(-2.05,1.06,.95,.82,.71),(-4.05,1.0,.90,.78,.68),(-5.85,.86,.78,.68,.58)]
    poignet = np.array([-5.0, y0-6.6, 4.3]); G = None
    x = np.arange(-9.5, 5.2, .13); y = np.arange(y0-13.5, y0+4.6, .13); z = np.arange(-4.6, 9.6, .13); P = np.stack(np.meshgrid(x,y,z,indexing="ij"),-1).astype(np.float32)
    paume, jeu = None, None
    for i,(dy,r0,r1,r2,r3) in enumerate(doigts):
        yk = y0+dy; k = [autour(98-4*i, yk-.1*i, r0, .75), autour(28, yk-.15, r1, .10), autour(-52, yk-.35, r2, .02), autour(-128+6*i, yk-.45, r3, -.02)]
        f = np.minimum.reduce([capsule(P,k[0],k[1],r0,r1)]); f = fondu(f, capsule(P,k[1],k[2],r1,r2), .22); f = fondu(f, capsule(P,k[2],k[3],r2,r3), .18)
        jeu = f if jeu is None else fondu(jeu, f, .10)
        w = poignet+np.array([.25*(1.5-i), .55*(1.5-i), -.35*(1.5-i)]); m = capsule(P, k[0], w, r0*1.08, 1.55); paume = m if paume is None else fondu(paume, m, .9)
    paume = fondu(paume, capsule(P, autour(140,y0-1.6,1.1,.2), autour(158,y0-5.2,1.25,.3), 1.15, 1.35), 1.0)     # base de la paume contre le dos du sabre
    c0, c1, c2, c3 = autour(158,y0-4.2,1.2,.7), autour(186,y0-.6,1.0,.35), autour(222,y0+1.35,.86,.08), autour(262,y0+2.0,.74,.02)
    pouce = fondu(capsule(P,c0,c1,1.45,1.08), capsule(P,c1,c2,1.05,.90), .35); pouce = fondu(pouce, capsule(P,c2,c3,.90,.70), .2)
    G = fondu(paume, jeu, .45); G = fondu(G, pouce, .55)
    G = fondu(G, capsule(P, poignet, poignet+np.array([-1.5,-2.8,1.5]), 2.35, 2.5), 1.6)                          # poignet
    e = np.sqrt((P[...,0]/(A-.12))**2+(P[...,2]/(B-.12))**2); G = np.maximum(G, (1-e)*1.4)                       # creux de la poignée
    v, f, _, _ = marching_cubes(G, 0, spacing=(.13,.13,.13)); return v+[x[0],y[0],z[0]], f, poignet
for nom, y0, s in (("peau_droite",-3.6,1),("peau_gauche",-15.6,-1)):
    v, f, p = main(y0); v = v*[1,1,s]; f = f[:, ::-1] if s > 0 else f
    o = objet(nom, v, f); bpy.context.view_layer.objects.active = o; m = o.modifiers.new("l","SMOOTH"); m.iterations = 4; m.factor = .5
    d = o.modifiers.new("d","DECIMATE"); d.ratio = 9000/len(f); print(nom, "poignet", (p*[1,1,s]).round(2).tolist(), "faces", len(f))
for o in bpy.data.objects: o.scale = (.01,)*3
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_apply=True, export_yup=False, export_normals=True, export_texcoords=False)
dg = bpy.context.evaluated_depsgraph_get(); print("TRIANGLES", sum(sum(len(p.vertices)-2 for p in o.evaluated_get(dg).data.polygons) for o in bpy.data.objects))
# rendu de contrôle
if len(sys.argv) > 2:
    from mathutils import Vector
    sc = bpy.context.scene; w = bpy.data.worlds.new("w"); sc.world = w; w.node_tree.nodes["Background"].inputs[1].default_value = .5
    l = bpy.data.lights.new("s","SUN"); l.energy = 3; lo = bpy.data.objects.new("s",l); lo.rotation_euler = (.9,.3,.4); sc.collection.objects.link(lo)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; cam.data.clip_start = .01
    sc.render.engine = "CYCLES"; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 520
    for i,(d,c,r) in enumerate([((-1,-.5,.35),(0,-.11,0),.62),((.2,-.3,1),(0,-.11,0),.62),((1,-.2,-.35),(0,-.11,0),.62),((0,-.1,1),(0,.2,0),1.9)]):
        c = Vector(c); d = Vector(d).normalized(); cam.location = c+d*r; cam.rotation_euler = (-d).to_track_quat("-Z","Y").to_euler(); sc.render.filepath = f"{sys.argv[2]}-{i}.png"; bpy.ops.render.render(write_still=True)
