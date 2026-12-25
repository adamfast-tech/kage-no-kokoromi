// Bras, mains et katana : garde, geste de coupe, traînée de la lame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bruit } from './decor.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), AVANT = V(0, .10, -1).normalize(), doux = x => x*x*(3-2*x), sort = x => 1-Math.pow(1-x, 3);
const ARME = .10, FRAPPE = .15, TENUE = .07, RETOUR = .42, TOTAL = ARME+FRAPPE+TENUE+RETOUR, DE = -1.15, A = 1.25;   // durées (s), angles (rad)
const POIGNETS = [V(-.066, -.128, .057), V(-.066, -.248, -.057)], COUDES = [V(.34, -.52, -.02), V(-.20, -.60, -.02)];
function base(axe, tranchant) { const y = axe.clone().normalize(), x = tranchant.clone().addScaledVector(y, -tranchant.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); }

export class Sabre {
  constructor() { this.g = new THREE.Group(); this.arme = new THREE.Group(); this.g.add(this.arme); this.t = -1; this.touche = false; this.qG = base(V(-.17, .70, -.69), V(-.52, -.62, -.52)); this.pG = this.prise(V(.215, -.225, -.41), V(-.17, .70, -.69)); this.pas = 0; this.arme.quaternion.copy(this.qG); this.arme.position.copy(this.pG);
    const manche = new THREE.CylinderGeometry(1, 1, 1, 64, 40, true), p = manche.attributes.position; for (let i = 0; i < p.count; i++) { const t = .5-p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), pli = (bruit(Math.cos(a)*2.4+9, t*3.2, Math.sin(a)*2.4)-.5)*.022+(bruit(Math.cos(a)*5, t*9, Math.sin(a)*5)-.5)*.009, r = .047+.05*Math.pow(t, .8)+pli+(t < .03 ? -.006 : 0); p.setXYZ(i, Math.cos(a)*r, Math.sin(a)*r, t); } manche.computeVertexNormals();
    const m = v => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: .8, side: THREE.DoubleSide }); this.mats = { lame: m(.62), laiton: m(.42), fer: m(.14), tresse: m(.18), peau: m(.46) }; this.mats.lame.roughness = .35;
    this.manches = [0, 1].map(() => { const o = new THREE.Mesh(manche, m(.24)); o.frustumCulled = false; this.g.add(o); return o; });
    const N = 9; this.N = N; this.hist = []; const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*6), 3)); tg.setAttribute('force', new THREE.BufferAttribute(new Float32Array(N*2), 1)); const ix = []; for (let i = 0; i < N-1; i++) ix.push(i*2, i*2+1, i*2+2, i*2+1, i*2+3, i*2+2); tg.setIndex(ix);
    this.trace = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float force;varying float f;void main(){f=force;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float f;void main(){gl_FragColor=vec4(vec3(1.),f*f*.55);}' })); this.trace.frustumCulled = false; this.g.add(this.trace); }
  async charge(url) { const s = (await new GLTFLoader().loadAsync(url)).scene; s.traverse(o => { if (o.isMesh) { o.material = this.mats[o.name.split('_')[0]] || this.mats.fer; o.frustumCulled = false; } }); this.arme.add(s); }
  get libre() { return this.t < 0 || this.t > ARME+FRAPPE+TENUE*.5; }
  frappe(sx, sy) { const l = Math.hypot(sx, sy) || 1; this.s = V(sx/l, sy/l, 0); this.q0 = this.arme.quaternion.clone(); this.p0 = this.arme.position.clone(); this.t = 0; this.touche = false; }
  // position de la garde pour que le milieu de la poignée tombe au point voulu
  prise(p, axe) { return p.clone().addScaledVector(axe.clone().normalize(), .15); }
  pose(phi) { const f = AVANT, s = this.s, axe = f.clone().multiplyScalar(Math.cos(phi)).addScaledVector(s, Math.sin(phi)), tr = f.clone().multiplyScalar(-Math.sin(phi)).addScaledVector(s, Math.cos(phi)); return [base(axe, tr), this.prise(V(.03, -.25, -.36).addScaledVector(s, .15*Math.sin(phi)).addScaledVector(f, .12*Math.cos(phi)), axe)]; }
  // renvoie true à l'instant où la lame passe devant : la brume s'ouvre juste après
  avance(dt, vitesse, temps) { let coup = false; this.pas += dt*vitesse*3.1; const b = Math.min(1, vitesse), bob = V(Math.sin(this.pas)*.008*b, Math.abs(Math.cos(this.pas))*-.010*b+Math.sin(temps*1.4)*.0035, 0), qG = this.qG, pG = this.pG.clone().add(bob);
    if (this.t >= 0) { this.t += dt; const t = this.t; if (t < ARME) { const [q, p] = this.pose(DE), k = doux(t/ARME); this.arme.quaternion.slerpQuaternions(this.q0, q, k); this.arme.position.lerpVectors(this.p0, p, k); }
      else if (t < ARME+FRAPPE+TENUE) { const k = sort(Math.min(1, (t-ARME)/FRAPPE)), [q, p] = this.pose(DE+(A-DE)*k); this.arme.quaternion.copy(q); this.arme.position.copy(p); if (!this.touche && k > .5) { this.touche = true; coup = true; } }
      else if (t < TOTAL) { const [q, p] = this.pose(A), k = doux((t-ARME-FRAPPE-TENUE)/RETOUR); this.arme.quaternion.slerpQuaternions(q, qG, k); this.arme.position.lerpVectors(p, pG, k); } else this.t = -1; }
    if (this.t < 0) { const k = 1-Math.exp(-dt*14); this.arme.quaternion.slerp(qG, k); this.arme.position.lerp(pG, k); }
    this.arme.updateMatrix(); this.manches.forEach((m, i) => { const w = POIGNETS[i].clone().applyMatrix4(this.arme.matrix), c = COUDES[i].clone().add(bob); m.position.copy(w).addScaledVector(w.clone().sub(c).normalize(), .018); m.up.set(0, 1, 0); m.lookAt(this.g.localToWorld(c.clone())); m.scale.set(1, 1, w.distanceTo(c)*1.15); });
    const pt = y => V(0, y, 0).applyMatrix4(this.arme.matrix); this.hist.unshift([pt(.30), pt(.72), this.t >= ARME && this.t < ARME+FRAPPE+.02 ? 1 : 0]); this.hist.length = Math.min(this.hist.length, this.N); const P = this.trace.geometry.attributes.position, F = this.trace.geometry.attributes.force; for (let i = 0; i < this.N; i++) { const h = this.hist[Math.min(i, this.hist.length-1)]; P.setXYZ(i*2, h[0].x, h[0].y, h[0].z); P.setXYZ(i*2+1, h[1].x, h[1].y, h[1].z); const f = h[2]*(1-i/this.N); F.setX(i*2, f*.15); F.setX(i*2+1, f); } P.needsUpdate = F.needsUpdate = true; return coup; }
}
