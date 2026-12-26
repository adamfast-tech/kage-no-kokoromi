// Le guerrier : modèle, squelette, mouvements. Il attend dans la brume, vient à la rencontre du joueur, puis se met en garde. Ses décisions en combat : duel.js ; ses réglages : donnees/ennemis.json.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APPUIS, EFFACE } from './matieres.js';
import { sol } from './terrain.js';
const LAME = [[-.003, -.0452, .1366], [.1296, .1601, .8139]];      // garde et pointe du sabre, dans le repère de la main droite (outils/gestes.py)
const V = .80, FONDU = .38, SEMELLE = .012;              // vitesse de la marche (m/s, liée au mouvement), fondu entre garde et marche (s), épaisseur de la sandale
const lisse = x => { x = Math.min(1, Math.max(0, x)); return x*x*(3-2*x); }, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const CORPS = new THREE.Sphere(new THREE.Vector3(), 3.2);      // il tient dedans, sabre tendu et pas en avant compris
export class Guerrier {
  constructor(o) { this.o = o; this.g = new THREE.Group(); this.v = new THREE.Vector3(); this.cap = 0; this.mini = 0; this.la = true; this.calme = false; this.vitesse = 1; this.lame = [new THREE.Vector3(), new THREE.Vector3()]; }
  async charge(f, M) { const t = await new GLTFLoader().loadAsync(f); this.g.add(t.scene); this.M = M; this.pieces = []; t.scene.traverse(o => { if (o.isMesh) { this.pieces.push([o, o.material.name]); o.material = M[o.material.name]; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } this[o.name] ??= o; });
    this.mix = new THREE.AnimationMixer(t.scene); this.a = {}; for (const c of t.animations) { const a = this.a[c.name] = this.mix.clipAction(c); a.play(); a.setEffectiveWeight(0); a.timeScale = 0; if (c.userData.racine) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.recommence(); return this; }
  recommence() { this.but = 'garde'; this.k = 0; this.geste = null; this.vu = false; this.pas = false; this.cap = 0; this.poids = new Map([[this.a.garde, 1]]); this.fondu = null; this.efface(0); this.g.visible = true; for (const a of Object.values(this.a)) { a.setEffectiveWeight(0); a.time = 0; } this.place(0, this.o.depart); this.avance(0, { x: 0, z: 99 }); }
  place(x, z) { this.g.position.set(x, sol(z)+SEMELLE, z); }
  // il se défait dans la brume : 0 = entier, 1 = disparu
  efface(e) { const v = e > 0; EFFACE.value.set(e, this.g.position.y); if (v !== this.fond) { this.fond = v; for (const [o, n] of this.pieces) o.material = this.M[v ? n+'_efface' : n]; } }
  // lance un mouvement ; le corps avance de lui-même (« racine »), les pieds restent collés au sol
  joue(nom, fondu = .10) { const a = this.a[nom]; if (this.k > 0) { const k = lisse(this.k); for (const [b, w] of this.poids) this.poids.set(b, w*(1-k)); this.poids.set(this.a.marche, k); this.k = 0; } this.fondu = { de: [...this.poids].filter(([b]) => b !== a), t: 0, d: fondu, a }; if (!this.poids.has(a) || fondu === 0) this.poids.set(a, 0); a.time = 0; a.paused = false; a.enabled = true; this.geste = nom === 'garde' ? null : nom; this.t = 0; this.rate = false; this.info = a.getClip().userData; this.but = 'garde'; }
  racine(t) { const r = this.info.racine, k = Math.min(r.length-1, t*30), i = Math.floor(k); return r[i]+((r[i+1] ?? r[i])-r[i])*(k-i); }
  get ouvert() { const o = this.rate ? [this.info.contact+.06, this.info.contact+.55] : this.info?.ouvert; return !!this.geste && !!o && this.t >= o[0] && this.t <= o[1]; }
  get attaque() { return this.geste && this.info.contact && this.info.sens ? this.info : null; }
  distance(j) { return Math.hypot(j.x-this.g.position.x, j.z-this.g.position.z); }
  avance(dt, joueur) { const p = this.g.position, dx = joueur.x-p.x, dz = joueur.z-p.z, d = Math.hypot(dx, dz), m = this.a.marche, dm = m.getClip().duration; let v = 0;
    if (this.geste) { const t0 = this.t, a = this.a[this.geste]; this.t = Math.min(a.getClip().duration, t0+dt*(this.info.sens ? this.vitesse : 1)); a.time = this.t; v = this.racine(this.t)-this.racine(t0); if (v > 0) v = Math.min(v, Math.max(0, d-this.mini)); if (this.t >= a.getClip().duration-1e-4 && this.geste !== 'tombe') this.joue('garde', .12); }
    else { const tour = m.time/dm;      // la marche commence et finit talon droit au sol : cette pose est presque la garde, les pieds ne glissent pas pendant le fondu
      if (this.but === 'garde') { if (!this.calme && !this.patiente && joueur.z < this.o.eveil && d > (this.vu ? this.o.reprise : this.o.arret+1.2) && this.k < .02 && !this.fondu) { this.but = 'marche'; m.time = 0; this.vu = true; } }
      else if (d < this.o.arret+.96 && this.k > .98 && (tour > .985 || tour < .03) && this.pas) this.but = 'garde';
      this.pas = tour > .3 || (this.pas && this.but === 'marche'); if (this.but === 'garde') this.pas = false;
      this.k = borne(this.k+(this.but === 'marche' ? 1 : -1)*dt/FONDU, 0, 1); const k = lisse(this.k), s = this.but === 'marche' ? k : 0; m.time = (m.time+dt*s)%dm; v = V*s*k*dt; const g = this.a.garde; g.time = (g.time+dt)%g.getClip().duration; }
    if (this.fondu) { const f = this.fondu; f.t += dt; const k = f.d ? lisse(f.t/f.d) : 1; for (const [a, w] of f.de) this.poids.set(a, w*(1-k)); this.poids.set(f.a, 1-f.de.reduce((s, [, w]) => s+w*(1-k), 0)); if (k >= 1) { for (const [a] of f.de) { this.poids.delete(a); a.setEffectiveWeight(0); } this.fondu = null; } }
    const k = this.geste || this.fondu ? 0 : lisse(this.k); for (const [a, w] of this.poids) a.setEffectiveWeight(w*(1-k)); if (!this.poids.has(m)) m.setEffectiveWeight(k);
    const vise = this.geste === 'tombe' ? 0 : this.attaque && this.t > this.info.armer ? .4 : 1, cap = borne(Math.atan2(dx, dz), -.6, .6); this.cap += (cap-this.cap)*(1-Math.exp(-dt*vise*(this.but === 'marche' ? 1.6 : 3.2))); this.g.rotation.y = this.cap; this.place(borne(p.x+Math.sin(this.cap)*v, -1, 1), Math.max(this.o.depart-1, p.z+Math.cos(this.cap)*v)); this.mix.update(0); this.g.updateMatrixWorld(true); }
  // lame dans le monde : de la garde à la pointe
  suitLame() { this.main_r.updateWorldMatrix(true, false); this.lame[0].fromArray(LAME[0]).applyMatrix4(this.main_r.matrixWorld); this.lame[1].fromArray(LAME[1]).applyMatrix4(this.main_r.matrixWorld); return this.lame; }
  // version selon la distance, et appuis pour l'ombre au sol
  montre(cam, regard) { const d = cam.position.distanceTo(this.g.position), pres = d < this.o.loin; this.proche.visible = pres; this.loin.visible = !pres; CORPS.center.copy(this.g.position).y += 1; this.la = EFFACE.value.x < 1 && this.g.position.z < cam.position.z+1; this.g.visible = this.la && regard.boule(CORPS); const y = sol(this.g.position.z)+SEMELLE, A = APPUIS.value;
    if (!this.g.visible) { for (const a of A) a.z = 9; return; }
    ['r', 'l'].forEach((c, i) => { this['orteil_'+c].getWorldPosition(this.v); const x = this.v.x, z = this.v.z, h = this.v.y; this['pied_'+c].getWorldPosition(this.v); A[i].set(x*.55+this.v.x*.45, z*.55+this.v.z*.45, Math.max(0, h-y-.035)); }); this.bassin.getWorldPosition(this.v); A[2].set(this.v.x, this.v.z, this.v.y-y); }
}
