// L'équipement : trois sabres et une armure de bras, rangés sur un râtelier au bout de l'allée. On touche une pièce : la bande de papier dit ce qu'elle fait ; on la touche encore : on la prend.
// Réglages et noms : donnees/equipement.json. Modèles : outils/equipement.py. Dessins de la bande : encre.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sol } from './terrain.js';
import { dessine, L, H } from './encre.js';
import { papier, LARGE } from './bandes.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), borne = (x, a, b) => Math.min(b, Math.max(a, x)), lisse = x => { x = borne(x, 0, 1); return x*x*(3-2*x); };
const ETAGES = [1.52, 1.29, 1.06], TABLETTE = .80, HAUT = LARGE*H/L, TAILLE = .86, BANDE = V(.68, 1.70, -.02);      // mesures du râtelier (outils/source/equipement.json), place de la bande
const PENCHE = .019, BAISSE = .34, REMONTE = .52;           // la lame repose sur ses deux appuis ; durées de l'échange (s)
export async function pieces(url) { const t = await new GLTFLoader().loadAsync(url), o = {}; t.scene.traverse(m => { if (m.isMesh) o[m.name] = m; }); return o; }
export class Equipement {
  // P : pièces chargées, M : matières du décor, mats : matières de l'arme
  constructor(o, P, M, mats, sabre) { this.o = o; this.sabre = sabre; this.g = new THREE.Group(); this.c = -1; this.vise = null; this.pres = false; this.soulevement = {}; const r = o.ratelier, g = this.g; this.f = V(Math.sin(r.cap), 0, Math.cos(r.cap)); g.position.set(r.x, sol(r.z)-.02, r.z); g.rotation.y = r.cap; g.updateMatrixWorld(true); this.boule = new THREE.Sphere(g.position.clone().add(V(0, 1, 0)), 1.6);
    for (const [n, m] of [['vieux_ratelier', M.vieux], ['bois_toit', M.bois]]) { const q = P[n]; q.material = m; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); }
    // chaque sabre a sa place : le fourreau y reste, la poignée n'y est que si le sabre n'est pas en main. Tranchant en haut, poignée à gauche
    this.items = [...o.sabres.map((a, i) => ({ ...a, sorte: 'sabre', i })), ...o.armures.map((a, i) => ({ ...a, sorte: 'armure', i }))]; const fixe = q => { q.castShadow = q.receiveShadow = false; q.frustumCulled = false; return q; };
    for (const a of this.items) { const s = a.g = new THREE.Group(); g.add(s); s.matrixAutoUpdate = false;
      if (a.sorte === 'sabre') { const m = mats.sabres[a.id] || mats, y = ETAGES[a.i]; a.base = new THREE.Matrix4().makeBasis(V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)).premultiply(new THREE.Matrix4().makeRotationZ(-PENCHE)).setPosition(-.31, y+.012, .035); const p = P['laque_'+a.id]; p.material = mats.laque; s.add(fixe(p)); a.poignee = new THREE.Group(); s.add(a.poignee);
        for (const [k, n] of [['tresse_loin', 'tresse'], ['fer_loin', 'fer'], [`fer_${a.id}_loin`, 'fer']]) { const q = P[k], x = fixe(new THREE.Mesh(q.geometry, m[n])); x.position.copy(q.position); x.quaternion.copy(q.quaternion); x.scale.copy(q.scale); a.poignee.add(x); } a.repere = m.repere; a.seg = [V(-.55, y, .05), V(.42, y, .05)]; }
      else { a.base = new THREE.Matrix4(); a.poignee = new THREE.Group(); s.add(a.poignee); ['droite', 'gauche'].forEach((c, k) => { const q = P['koteloin_'+c], x = fixe(new THREE.Mesh(q.geometry, mats.kote)), e = k ? -1 : 1, G = new THREE.Group(); x.position.copy(q.position); x.quaternion.copy(q.quaternion); x.scale.copy(q.scale);
          // couché sur la tablette, le dos de la main en haut : axe de l'avant-bras et dos relevés dans outils/equipement.py
          const ax = V(-.8862, -.4424, .1379*e).normalize(), d = V(.179, -.008, .984*e); d.addScaledVector(ax, -d.dot(ax)).normalize(); const lat = V().crossVectors(d, ax), sx = k ? 1 : -1, B = new THREE.Matrix4().makeBasis(ax, d, lat).transpose(), pl = new THREE.Matrix4().makeRotationZ(.13*sx).multiply(new THREE.Matrix4().makeBasis(V(sx, 0, 0), V(0, 1, 0), V(0, 0, sx))), w = V(-.0712, k ? -.2345 : -.1145, .0498*e); G.matrixAutoUpdate = false; G.matrix.makeTranslation(.115*sx, TABLETTE+.050, .035+.02*k).multiply(pl).multiply(B).multiply(new THREE.Matrix4().makeTranslation(-w.x, -w.y, -w.z)); G.add(x); a.poignee.add(G); }); a.seg = [V(-.34, TABLETTE+.06, .06), V(.34, TABLETTE+.06, .06)]; }
      a.l = 0; } }
  // suite, une fois le duel et la progression prêts ; bande : dessinée après la brume, elle se fond comme celles d'après la victoire
  relie({ R, prog, duel, sort, son, J, cam, soleil, tD, eclaire }, essai) { Object.assign(this, { R, prog, duel, sort, son, J, cam, essai, eclaire }); this.charge0 = sort.o.charge; this.e = prog.equip; if (essai) for (const a of this.items) a.victoires = 0;
    for (const a of this.items) { const t = document.createElement('canvas'); t.width = L; t.height = H; dessine(t.getContext('2d'), a, 0, 3, 40+a.nom.length*7); a.map = new THREE.CanvasTexture(t); a.map.colorSpace = THREE.SRGBColorSpace; a.map.anisotropy = 8; R.initTexture(a.map); }
    this.u = { map: { value: this.items[0].map }, S: { value: soleil }, tD, tps: { value: 0 }, ph: { value: 1.7 }, jour: { value: .8 }, clair: { value: 1 }, mou: { value: .8 }, pli: { value: 0 }, e: { value: 1 }, coupe: { value: new THREE.Vector4(0, 1, 0, 0) } }; this.feuille = new THREE.Mesh(new THREE.PlaneGeometry(LARGE, HAUT, 10, 26).translate(0, -HAUT/2, 0), papier(this.u, true)); const f = this.feuille; f.frustumCulled = false; f.visible = false; f.renderOrder = -1; f.matrixAutoUpdate = false; f.matrix.copy(this.g.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(BANDE.x, BANDE.y, BANDE.z).scale(V(TAILLE, TAILLE, TAILLE))); f.matrixWorldNeedsUpdate = true; this.u.jour.value = eclaire(BANDE.clone().applyMatrix4(this.g.matrixWorld));
    if (!this.acquis(this.un(this.e.sabre)) || this.un(this.e.sabre)?.sorte !== 'sabre') this.e.sabre = 'aube'; if (!this.acquis(this.items.find(a => a.sorte === 'armure'))) this.e.armure = false; this.applique(); }
  un(id) { return this.items.find(a => a.id === id); }
  acquis(a) { return !!a && this.prog.victoires >= a.victoires; }
  porte(a) { return a.sorte === 'sabre' ? this.e.sabre === a.id : this.e.armure; }
  applique() { const a = this.un(this.e.sabre), j = this.duel.j; j.degats = a.degats; j.soin = a.soin; j.absorbe = this.e.armure ? this.o.armures[0].absorbe : 0; this.sort.o.charge = a.charge; this.sort.depart = !!a.pret; this.sort.charge = this.essai || a.pret ? a.charge : Math.min(this.sort.charge, a.charge); this.duel.ecailles = j.absorbe; this.sabre.prend(a.id); this.sabre.brassards(this.e.armure); }
  // regard, à chaque image : le râtelier n'existe que s'il est dans l'image et assez près pour percer la brume
  montre(cam, regard) { const d = cam.position.z-this.g.position.z; this.g.visible = d < 27 && regard.boule(this.boule); if (!this.g.visible) return; for (const a of this.items) { const ici = this.acquis(a); a.g.visible = ici && d < 14; a.poignee.visible = !this.porte(a); a.g.matrix.copy(a.base).premultiply(M4.makeTranslation(0, .014*a.l, .09*a.l)); a.g.updateMatrixWorld(true); if (a.repere && !this.porte(a)) a.repere.value.copy(a.g.matrixWorld).invert(); } }
  // le repère du sabre en main suit la main
  cap(J) { const p = this.g.position; return borne(Math.atan2(J.x-p.x-.16, J.z-p.z-.1), -1.15, 1.15); }
  suit() { (this.sabre.mats.sabres[this.sabre.id] || this.sabre.mats).repere.value.copy(this.sabre.arme.matrixWorld).invert(); }
  ecran(p, cam) { const q = p.clone().applyMatrix4(this.g.matrixWorld).project(cam); return [(q.x*.5+.5)*innerWidth, (.5-q.y*.5)*innerHeight, q.z]; }
  // pièce sous le doigt : la plus proche de son dessin à l'écran
  sous(x, y) { if (!this.pres || this.c >= 0) return null; let m = 34, r = null; for (const a of this.items) { if (!this.acquis(a)) continue; const [ax, ay, az] = this.ecran(a.seg[0], this.cam), [bx, by, bz] = this.ecran(a.seg[1], this.cam); if (az > 1 || bz > 1) continue; const dx = bx-ax, dy = by-ay, t = borne(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy || 1), 0, 1), d = Math.hypot(x-ax-dx*t, y-ay-dy*t); if (d < m) { m = d; r = a; } } return r; }
  touche(a) { if (this.c >= 0 || !this.pres) return; if (this.vise !== a) { this.regarde(a); return; } if (this.u.e.value > .5 || (a.sorte === 'sabre' && this.porte(a))) return; this.c = 0; this.but = a; this.son?.joue(a.sorte === 'sabre' ? 'fourreau' : 'attache', { proche: true }); this.e.touche = true; }
  regarde(a) { this.vise = a; if (a && !this.e.vus.includes(a.id)) { this.e.vus.push(a.id); this.prog.garde(); } }
  place(a) { const P = a.seg.map(p => p.clone().applyMatrix4(this.g.matrixWorld)); return P; }
  avance(dt, libre) { const { J, duel } = this, dx = this.g.position.x-J.x, dz = this.g.position.z-J.z, d = Math.hypot(dx, dz), a = Math.atan2(-dx, -dz)-J.cap; this.pres = libre && !duel.la && duel.mort < 0 && d < this.o.ratelier.portee && Math.abs(a) < .62 && this.items.filter(q => this.acquis(q)).length > 1;
    // rien ne presse devant le râtelier : le guerrier attend que l'on s'en éloigne
    if (d < this.o.ratelier.portee+.6 && duel.chute >= 0) duel.chute = Math.min(duel.chute, 2.4+duel.o.retour);
    duel.e.patiente = d < this.o.ratelier.portee+.6 && !duel.e.vu;
    if (this.pres && !this.vise) this.regarde(this.items.find(q => this.acquis(q) && !this.e.vus.includes(q.id) && !this.porte(q)) || this.items.find(q => this.acquis(q) && !this.porte(q)));
    if (!this.pres && this.c < 0) this.vise = null;
    // une pièce vient d'arriver : la brume la dépose
    const neuf = libre && d < 13 && this.items.find(q => this.acquis(q) && q.victoires > 0 && !this.e.vus.includes(q.id) && !q.annonce); if (neuf) { neuf.annonce = true; const [A, B] = this.place(neuf); duel.effets.bouffee(A, B, 7, .22, .12, 1.7, 1, .5); duel.effets.eclat(A, B); this.son?.joue('reflet', { d: 2, v: 1.5, cote: borne(-a, -1, 1)*.6 }); }
    for (const q of this.items) q.l += ((this.vise === q && !this.porte(q) && this.c < 0 ? 1 : 0)-q.l)*(1-Math.exp(-dt*9));
    // un reflet court sur la pièce visée : c'est elle que l'on touche
    if (this.vise && this.pres && !this.porte(this.vise) && this.c < 0) { if ((this.luit = (this.luit ?? .5)-dt) < 0) { this.luit = 2.3; const [A, B] = this.place(this.vise); duel.effets.eclat(A, B); } } else this.luit = .5;
    // la bande : elle s'efface, change de dessin, revient
    const u = this.u, meme = this.vise && u.map.value === this.vise.map; u.tps.value += dt; u.e.value = borne(u.e.value+(meme ? -dt/.42 : dt/.22), 0, 1); if (!meme && u.e.value >= 1 && this.vise) u.map.value = this.vise.map; this.feuille.visible = u.e.value < 1;
    // l'échange : les mains descendent, la pièce change hors de l'image, elles remontent
    if (this.c >= 0) { const t0 = this.c; this.c += dt; const t = this.c, T = BAISSE+REMONTE; this.sabre.range = t < BAISSE ? lisse(t/BAISSE) : 1-lisse((t-BAISSE-.06)/(REMONTE-.06)); if (t0 < BAISSE && t >= BAISSE) { const b = this.but; if (b.sorte === 'sabre') this.e.sabre = b.id; else this.e.armure = !this.e.armure; this.applique(); this.prog.garde(); }
      if (t >= T) { this.c = -1; this.sabre.range = 0; if (this.but.sorte === 'sabre') { const M = this.sabre.arme.matrixWorld; duel.effets.eclat(V(0, .10, 0).applyMatrix4(M), V(0, .84, 0).applyMatrix4(M)); this.son?.joue('reflet', { v: 1.4, proche: true }); } } } }
}
const M4 = new THREE.Matrix4();
