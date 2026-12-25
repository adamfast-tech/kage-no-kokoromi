// Volumes du décor. Les matières viennent de matieres.js ; ici, chaque pièce reçoit les coordonnées qui les posent à la bonne taille.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sol, marches, FIN } from './terrain.js';
let g = 11; export const alea = () => (g = (g*16807) % 2147483647)/2147483647;
const h3 = (x, y, z) => { let n = (Math.imul(x, 374761393)+Math.imul(y, 668265263)+Math.imul(z, 1442695041)) | 0; n = Math.imul(n^(n>>>13), 1274126177); return ((n^(n>>>16))>>>0)/4294967296; };
const mix = (a, b, t) => a+(b-a)*t;
export function bruit(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t*t*(3-2*t), u = f(x-i), v = f(y-j), w = f(z-k), c = (a, b, d) => h3(i+a, j+b, k+d);
  return mix(mix(mix(c(0,0,0), c(1,0,0), u), mix(c(0,1,0), c(1,1,0), u), v), mix(mix(c(0,0,1), c(1,0,1), u), mix(c(0,1,1), c(1,1,1), u), v), w); }
const deforme = (geo, f) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, x, y, z); } geo.computeVertexNormals(); return geo; };
// pose une image à l'échelle réelle : chaque triangle prend le plan qu'il regarde (e : taille de l'image en mètres)
function uvCube(geo, e, a = 0, b = 0) { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, U = new Float32Array(p.count*2), A = new THREE.Vector3, B = new THREE.Vector3, C = new THREE.Vector3; for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i+1); C.fromBufferAttribute(p, i+2); const n = C.sub(A).cross(B.clone().sub(A)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z); for (let k = 0; k < 3; k++) { const X = p.getX(i+k), Y = p.getY(i+k), Z = p.getZ(i+k), [u, v] = y >= x && y >= z ? [X, Z] : x > z ? [Z, Y] : [X, Y]; U[(i+k)*2] = u/e+a; U[(i+k)*2+1] = v/e+b; } } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return g; }
// étire les coordonnées d'origine d'un cylindre ou d'une boîte ; tourne : le fil du bois suit la longueur
const uvTaille = (g, su, sv, tourne) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const a = u.getX(i)*su, b = u.getY(i)*sv; tourne ? u.setXY(i, b, a) : u.setXY(i, a, b); } return g; };
// bloc usé : arêtes arrondies et faces légèrement bosselées
function bloc(w, h, d, s = 0, r = .035) { const b = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.ceil(w/.16)), 3, Math.max(2, Math.ceil(d/.16)));
  const n = b.toNonIndexed(); n.deleteAttribute('uv'); return deforme(n, (x, y, z) => { const q = [w/2-r, h/2-r, d/2-r], c = [Math.max(-q[0], Math.min(q[0], x)), Math.max(-q[1], Math.min(q[1], y)), Math.max(-q[2], Math.min(q[2], z))], v = [x-c[0], y-c[1], z-c[2]], l = Math.hypot(...v) || 1, k = r/l, b2 = (bruit(x*5+s, y*5+9, z*5+s)-.5)*.018; return [c[0]+v[0]*Math.min(1,k), c[1]+v[1]*Math.min(1,k)+b2, c[2]+v[2]*Math.min(1,k)]; }); }
// teinte propre à chaque pierre, et distance au bord (0 au joint, 1 au coeur)
function pierre(b, w, d) { const p = b.attributes.position, K = new Float32Array(p.count*4), t = .78+.40*alea(), c = [t*(.97+.08*alea()), t, t*(.94+.10*alea())]; for (let i = 0; i < p.count; i++) K.set([...c, Math.min(1, Math.max(0, Math.min(w/2-Math.abs(p.getX(i)), d/2-Math.abs(p.getZ(i)))-.02)/.13)], i*4); b.setAttribute('color', new THREE.BufferAttribute(K, 4)); return uvCube(b, 1.5, alea()*7, alea()*7); }

export function decor(scene, M) {
  const O = new THREE.Object3D(), I4 = new THREE.Matrix4();
  const pose = (geo, m, x = 0, y = 0, z = 0, ry = 0, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  // sol : talus de chaque côté de l'allée
  const t = new THREE.PlaneGeometry(70, 90, 140, 220).rotateX(-Math.PI/2).translate(0, 0, -34); deforme(t, (x, y, z) => { const a = Math.abs(x), b = Math.max(0, a-1.7); return [x, sol(z)-.07+Math.min(1.6, b*b*.035)+(bruit(x*.7, 0, z*.7)-.5)*.28*Math.min(1, b)+(bruit(x*3, 5, z*3)-.5)*.07*Math.min(1, b*2), z]; }); { const p = t.attributes.position, u = t.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i)/1.9, p.getZ(i)/1.9); } pose(t, M.sol).castShadow = false;
  // dalles
  const L = []; for (let z = 5; z > FIN-14; ) { const d = .55+.5*alea(); if (!marches.some(m => Math.abs(m.z-(z-d/2)) < (m.p+d)/2)) { let x = -1.35+.1*alea(); while (x < 1.2) { const w = Math.min(.5+.75*alea(), 1.42-x); if (w > .22) { const b = pierre(bloc(w-.045, .14, d-.045, z*3+x), w-.045, d-.045); b.rotateY((alea()-.5)*.03).rotateX((alea()-.5)*.025); b.translate(x+w/2, sol(z-d/2)-.055+(alea()-.5)*.03, z-d/2); L.push(b); } x += w; } } z -= d; }
  for (const m of marches) { let x = -1.5; while (x < 1.4) { const w = Math.min(.8+.7*alea(), 1.5-x); const b = pierre(bloc(w-.02, m.h+.1, m.p+.05, m.z*7+x, .045), w-.02, m.p+.05); b.translate(x+w/2, m.y-m.h/2-.05+(alea()-.5)*.018, m.z); L.push(b); x += w; } }
  pose(mergeGeometries(L), M.dalles);
  // cèdres géants
  // deux finesses : détaillée au bord de l'allée, légère derrière, où la brume efface le relief
  const troncs = [[40, 56], [18, 20]].map(([nx, ny]) => [0, 1, 2].map(k => { const c = new THREE.CylinderGeometry(1, 1, 1, nx, ny, true); return deforme(c, (x, y, z) => { const v = y+.5, a = Math.atan2(z, x), Y = Math.pow(v, 1.7)*26, q = Math.sin(a*(4+k)+k*2+1.1*Math.sin(a*2+k*1.7)), R0 = Math.pow(.5+.5*q, 1.4+k*.4)*(.55+.45*Math.sin(a+k*2.3)*Math.sin(a*2+k)+.35), r = (.60+.05*Math.sin(Y*.23+k*2)*Math.sin(a+k))*(1-.018*Y)+Math.exp(-Y*(2.6-k*.45))*(.06+[.95, .70, .55][k]*R0)+Math.exp(-Y*.50)*.16*R0, e = (bruit(Math.cos(a)*7+k*9, Y*.35, Math.sin(a)*7)-.5)*.13+(bruit(Math.cos(a)*18, Y*.8+k, Math.sin(a)*18)-.5)*.05; return [Math.cos(a)*(r+e)+.12*Math.sin(Y*.18+k), Y-.35, Math.sin(a)*(r+e)]; }); })); troncs.flat().forEach(c => { const p = c.attributes.position, u = c.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, u.getX(i)*4, p.getY(i)/2); });
  const place = []; for (let z = 3; z > -74; z -= 3.6+alea()*1.8) for (const s of [-1, 1]) { place.push([s*(3.5+alea()*.9), z+alea()*1.6, .9+.35*alea()]); place.push([s*(7.5+alea()*3), z-1+alea()*2, .8+.5*alea()]); if (alea() < .8) place.push([s*(13+alea()*9), z+alea()*3, .8+.5*alea()]); }
  // rangés du plus loin au plus près : ceux qui sont derrière la caméra sortent du compte (voir `cache`)
  const arbres = [0, 1, 2].flatMap(k => { const lots = [[], []]; place.filter((_, i) => i%3 === k).forEach(([x, z, e]) => { const b = Math.max(0, Math.abs(x)-1.7); O.position.set(x, sol(z)-.1+Math.min(1.6, b*b*.035), z); O.rotation.set((alea()-.5)*.03, alea()*6.3, (alea()-.5)*.03); O.scale.set(e, 1, e); O.updateMatrix(); lots[Math.abs(x) < 5 ? 0 : 1].push([z, O.matrix.clone()]); });
    return lots.map((l, f) => { l.sort((a, b) => a[0]-b[0]); const I = new THREE.InstancedMesh(troncs[f][k], M.ecorce, l.length); l.forEach(([, m], i) => I.setMatrixAt(i, m)); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; I.userData.z = l.map(q => q[0]); scene.add(I); return I; }); });
  // ramure : elle commence à neuf mètres, ferme le haut de l'image et découpe la lumière qui descend
  { const g = new THREE.PlaneGeometry(1, .5).translate(.5, -.04, 0), P = []; place.forEach(([x, z, e], i) => { const n = Math.abs(x) < 5 ? 9 : 7; for (let k = 0; k < n; k++) { const y = 8.6+k*1.75+alea()*1.2, a = i*2.1+k*2.39996+alea()*.5, l = (3.9-.13*k)*(.8+.4*alea()); for (const t of [0, 1]) { O.position.set(x+Math.cos(a)*.35*e, sol(z)+y, z-Math.sin(a)*.35*e); O.rotation.set(0, 0, 0); O.quaternion.setFromEuler(new THREE.Euler(t ? 1.25+alea()*.4 : -.15+alea()*.3, a, -.24-alea()*.22, 'YZX')); O.scale.set(l, l*1.05, 1); O.updateMatrix(); P.push(O.matrix.clone()); } } });
    for (const ombre of [0, 1]) { const Q = P.filter((_, i) => (i>>1)%3 === 0 === !!ombre), I = new THREE.InstancedMesh(g, M.ramure, Q.length); Q.forEach((m, i) => I.setMatrixAt(i, m)); I.castShadow = !!ombre; I.receiveShadow = false; I.frustumCulled = false; I.userData.ombre = !!ombre; scene.add(I); } O.quaternion.identity(); }
  // rochers moussus, enfoncés d'un tiers
  const R = []; for (let i = 0; i < 46; i++) { const s = alea() < .5 ? -1 : 1, x = s*(1.85+alea()*2.4), z = 3-alea()*66, e = .14+.38*alea()*alea(), r = new THREE.IcosahedronGeometry(e, 4), q = alea()*90; deforme(r, (a, b, c) => { const f = 1+(bruit(a/e*1.1+q, b/e*1.1, c/e*1.1)-.5)*.85+(bruit(a/e*2.3+q, b/e*2.3, c/e*2.3)-.5)*.24; return [a*f*1.3, b*f*(b > 0 ? .62 : .8), c*f]; }); r.rotateY(q); r.translate(x, sol(z)+e*.02+Math.min(1.6, Math.pow(Math.abs(x)-1.7, 2)*.035), z); R.push(uvCube(r, 1.6, q, q*.7)); } pose(mergeGeometries(R), M.roche);
  // torii
  const pou = (w, h, d, c = 0) => deforme(new THREE.BoxGeometry(w, h, d, 40, 1, 1), (x, y, z) => [x, y+c*x*x, z]);
  // chaque matière est réunie en une seule pièce : moins d'ordres de dessin
  const lots = { bois: [], noir: [], roche: [], lanterne: [] }, ajoute = (lot, g, G, x, y, z, rz = 0, ry = 0) => { O.position.set(x, y, z); O.rotation.set(0, ry, rz); O.scale.set(1, 1, 1); O.updateMatrix(); const n = g.index ? g.toNonIndexed() : g; n.applyMatrix4(I4.multiplyMatrices(G, O.matrix)); lots[lot].push(n); }, base = (x, y, z, e, ry) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(e, e, e)), B = .762;
  for (const [z, e] of [[-13.4, 1], [-29, 1.08], [-45.5, 1.25]]) { const G = base(0, sol(z), z, e, 0);
    for (const s of [-1, 1]) { ajoute('bois', uvTaille(new THREE.CylinderGeometry(.17, .205, 4.1, 40, 12), 2, 4.1/B, 1), G, s*1.86, 2.05, 0, s*.035); ajoute('roche', uvCube(deforme(new THREE.CylinderGeometry(.27, .32, .36, 40, 4), (x, y, z) => { const f = 1+(bruit(x*7+s, y*7, z*7)-.5)*.10; return [x*f, y, z*f]; }), 1.2, s, z), G, s*1.93, .16, 0); }
    const p = (w, h, d, c) => { const g = pou(w, h, d, c); return uvTaille(g, w/B, h/B*1.0, 0); };
    ajoute('bois', p(4.7, .27, .2), G, 0, 3.05, 0); ajoute('bois', uvTaille(new THREE.BoxGeometry(.34, .66, .16), .34/B, .66/B, 0), G, 0, 3.5, 0); ajoute('bois', p(5.4, .25, .33, .02), G, 0, 3.95, 0); ajoute('noir', p(6.0, .2, .48, .024), G, 0, 4.17, 0); }
  // lanternes
  const use = g => deforme(g, (x, y, z) => { const f = 1+(bruit(x*9, y*9, z*9)-.5)*.09; return [x*f, y+(bruit(x*8+4, y*8, z*8)-.5)*.012, z*f]; });
  [[-2.15, -5.2], [2.2, -6], [-2.2, -20.6], [2.15, -21.2], [-2.2, -36.6], [2.2, -37.4], [-2.5, -48], [2.5, -48]].forEach(([x, z], q) => { const G = base(x, sol(z), z, 1, x*.4+z), l = (g, y, X = 0, Z = 0, ry = 0) => ajoute('lanterne', uvCube(use(g.toNonIndexed ? g : g), 1.1, q*.37, q*.61), G, X, y, Z, 0, ry), c = (a, b, h, y, n = 6, k = 3) => l(new THREE.CylinderGeometry(a, b, h, n*(n < 10 ? 4 : 1), k), y);
    const hexa = (a, b, h, y) => { const g = new THREE.CylinderGeometry(a, b, h, 24, 3).toNonIndexed(); deforme(g, (X, Y, Z) => { const t = Math.atan2(X, Z), f = Math.cos(Math.PI/6)/Math.cos(((t+Math.PI*2)%(Math.PI/3))-Math.PI/6); return [X*f, Y, Z*f]; }); g.computeVertexNormals(); l(g, y); };
    hexa(.33, .4, .2, .1); c(.13, .175, .85, .62, 28, 6); hexa(.33, .19, .18, 1.13); for (let k = 0; k < 6; k++) l(new THREE.BoxGeometry(.06, .3, .06, 1, 3, 1), 1.37, Math.sin(k*1.047)*.22, Math.cos(k*1.047)*.22, k*1.047);
    l(new THREE.LatheGeometry([[0,-.01],[.22,-.01],[.45,0],[.45,.05],[.37,.07],[.23,.14],[.13,.23],[.07,.34],[0,.35]].map(q => new THREE.Vector2(...q)), 6), 1.53); l(new THREE.SphereGeometry(.085, 24, 16).scale(1, 1.3, 1), 1.94); });
  for (const n in lots) pose(mergeGeometries(lots[n]), M[n]);
  scene.add(guerrier(M, pose));
  // le regard ne se retourne jamais : au-delà de 7 m derrière la caméra, plus rien à dessiner
  return { troncs: place, cache: z => { for (const I of arbres) { const Z = I.userData.z; let n = Z.length; while (n && Z[n-1] > z+7) n--; I.count = n; } } };
}

// Silhouette au bout de l'allée : casque, masque, armure. Pas de visage.
function guerrier(M, pose) { const m = M.etoffe, T = .12; const G = new THREE.Group(); G.position.set(0, sol(FIN-3), FIN-3); const V = a => a.map(q => new THREE.Vector2(...q)), tour = (pts, y, sx = 1, sz = 1, seg = 48, mat = M.armure) => { const h = pts.reduce((a, p, i) => i ? a+Math.hypot(p[0]-pts[i-1][0], p[1]-pts[i-1][1]) : 0, 0), t = Math.max(...pts.map(p => p[0]))*2*Math.PI*sx, o = pose(uvTaille(new THREE.LatheGeometry(V(pts), seg), Math.round(t/T), h/T, 0), mat, 0, y, 0, 0, G); o.scale.set(sx, 1, sz); return o; };
  for (const s of [-1, 1]) { const j = pose(new THREE.LatheGeometry(V([[.055,0],[.075,.05],[.088,.28],[.07,.44],[.095,.50],[.125,.60],[.135,.80],[.12,1.0]]), 28), m, s*.155, 0, s*.05, 0, G); j.scale.z = 1.1; j.rotation.z = s*.05; pose(uvCube(bloc(.12, .08, .29, s), T), M.etoffe, s*.155, .04, s*.05+.07, s*.25, G); }
  for (let k = 0; k < 8; k++) { const a = k*Math.PI/4+.39, p = pose(uvCube(bloc(.2, .44, .03, k), T, k*.37), M.armure, Math.sin(a)*.27, .84, Math.cos(a)*.23, a, G); p.rotation.order = 'YXZ'; p.rotation.x = -.22; }
  tour([[.19,0],[.235,.08],[.25,.3],[.235,.44],[.15,.53],[.09,.56]], .98, .86, .72);
  for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) { const p = pose(uvCube(bloc(.30, .088, .035, k+s), T, k*.21), M.armure, s*(.275+.017*k), 1.45-k*.074, .05, s*.72, G); p.rotation.order = 'YXZ'; p.rotation.x = -.2; }
    const b = pose(new THREE.CapsuleGeometry(.065, .27, 8, 20), M.etoffe, s*.27, 1.24, 0, 0, G); b.rotation.z = s*.14; const a = pose(new THREE.CapsuleGeometry(.056, .25, 8, 20), M.fer, s*.285, 1.0, .11, 0, G); a.rotation.x = -.8; }
  tour([[.0,.0],[.075,.0],[.085,.1],[.07,.16]], 1.5, 1, 1, 24, M.etoffe); // cou
  tour([[.0,.0],[.06,.0],[.092,.05],[.105,.13],[.1,.2]], 1.56, .95, 1.08, 40, M.fer); // masque
  const nez = pose(new THREE.ConeGeometry(.02, .07, 12), M.fer, 0, 1.665, .115, 0, G); nez.rotation.x = .35;
  tour([[.158,0],[.156,.05],[.135,.115],[.085,.165],[.025,.185],[.022,.2],[0,.2]], 1.72, 1, 1.12, 56, M.fer); // bol du casque
  for (let k = 0; k < 4; k++) { const c = pose(uvTaille(new THREE.CylinderGeometry(.165+.024*k, .195+.027*k, .05, 48, 1, true, .62, Math.PI*2-1.24), 9, .42, 0), M.armure, 0, 1.715-k*.042, 0, 0, G); c.scale.z = 1.05; } // couvre-nuque
  const v = pose(new THREE.CylinderGeometry(.162, .215, .025, 40, 1, true, -.75, 1.5), M.fer, 0, 1.722, .015, 0, G); v.scale.z = 1.15;
  const cr = new THREE.Shape(), cp = []; for (let i = 0; i <= 40; i++) { const a = Math.PI*(1.0+i/40); cp.push(new THREE.Vector2(Math.cos(a)*.235, Math.sin(a)*.235)); } for (let i = 40; i >= 0; i--) { const a = Math.PI*(1.0+i/40); cp.push(new THREE.Vector2(Math.cos(a)*.215, .062+Math.sin(a)*.215)); } cr.setFromPoints(cp); pose(new THREE.ExtrudeGeometry(cr, { depth: .008, bevelEnabled: false, curveSegments: 40 }), M.or, 0, 2.09, .175, 0, G); // croissant
  const lame = pose(uvCube(bloc(.03, .76, .012, 3, .004), .5), M.fer, .30, .60, .52, 0, G); lame.rotation.x = -2.2; return G; }
