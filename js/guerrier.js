// Le guerrier : modèle, squelette, garde et marche. Il attend dans la brume, vient à la rencontre du joueur, puis se met en garde.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APPUIS } from './matieres.js';
import { sol } from './terrain.js';
const V = .80, FONDU = .38, SEMELLE = .012;              // vitesse de la marche (m/s, liée au mouvement), fondu entre deux mouvements (s), épaisseur de la sandale
const lisse = x => { x = Math.min(1, Math.max(0, x)); return x*x*(3-2*x); };
export class Guerrier {
  constructor(o) { this.o = { depart: -61, eveil: -40.5, arret: 3.7, reprise: 5.4, loin: 7.5, ...o }; this.g = new THREE.Group(); this.cap = 0; this.k = 0; this.but = 'garde'; this.v = new THREE.Vector3(); }
  async charge(f, M) { const t = await new GLTFLoader().loadAsync(f); this.g.add(t.scene); t.scene.traverse(o => { if (o.isMesh) { o.material = M[o.material.name]; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } this[o.name] ??= o; });
    this.mix = new THREE.AnimationMixer(t.scene); this.a = {}; for (const c of t.animations) { const a = this.a[c.name] = this.mix.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'garde' ? 1 : 0); } this.a.marche.timeScale = 0; this.duree = this.a.marche.getClip().duration; this.place(0, this.o.depart); this.avance(0, { x: 0, z: 99 }); return this; }
  place(x, z) { this.g.position.set(x, sol(z)+SEMELLE, z); }
  // la marche commence et finit talon droit au sol : cette pose est presque la garde, les pieds ne glissent pas pendant le fondu
  avance(dt, joueur) { const p = this.g.position, dx = joueur.x-p.x, dz = joueur.z-p.z, d = Math.hypot(dx, dz), m = this.a.marche, tour = m.time/this.duree;
    if (this.but === 'garde') { if (joueur.z < this.o.eveil && d > (this.vu ? this.o.reprise : this.o.arret+1.2) && this.k < .02) { this.but = 'marche'; m.time = 0; this.vu = true; } }
    else if (d < this.o.arret+.96 && this.k > .98 && (tour > .985 || tour < .03) && this.pas) this.but = 'garde';
    this.pas = tour > .3 || (this.pas && this.but === 'marche'); if (this.but === 'garde') this.pas = false;
    this.k = Math.min(1, Math.max(0, this.k+(this.but === 'marche' ? 1 : -1)*dt/FONDU)); const k = lisse(this.k); this.a.garde.setEffectiveWeight(1-k); m.setEffectiveWeight(k); m.timeScale = this.but === 'marche' ? k : 0;
    const cap = Math.max(-.6, Math.min(.6, Math.atan2(dx, dz))); this.cap += (cap-this.cap)*(1-Math.exp(-dt*1.6)); this.g.rotation.y = this.cap; const v = V*m.timeScale*k*dt; this.place(p.x+Math.sin(this.cap)*v, p.z+Math.cos(this.cap)*v); this.mix.update(dt); this.g.updateMatrixWorld(true); }
  // version selon la distance, et appuis pour l'ombre au sol
  montre(cam) { const d = cam.position.distanceTo(this.g.position), pres = d < this.o.loin; this.proche.visible = pres; this.loin.visible = !pres; this.g.visible = this.g.position.z < cam.position.z+1; const y = sol(this.g.position.z)+SEMELLE, A = APPUIS.value;
    ['r', 'l'].forEach((c, i) => { this['orteil_'+c].getWorldPosition(this.v); const x = this.v.x, z = this.v.z, h = this.v.y; this['pied_'+c].getWorldPosition(this.v); A[i].set(x*.55+this.v.x*.45, z*.55+this.v.z*.45, Math.max(0, h-y-.035)); }); this.bassin.getWorldPosition(this.v); A[2].set(this.v.x, this.v.z, this.v.y-y); }
}
