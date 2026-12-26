// Le duel : décisions du guerrier, parade, coups qui portent, vies. Tous les réglages sont dans donnees/ennemis.json et donnees/joueur.json.
// Parer = couper au moment où sa lame arrive, à l'encontre de sa course. La parade l'ouvre ; un coup dans cette ouverture le blesse. Hors de là, il bloque.
import * as THREE from 'three';
import { Effets } from './effets.js';
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), V = () => new THREE.Vector3();
export class Duel {
  constructor(j, e, sabre, J, cam) { Object.assign(this, { j, e, o: e.o, sabre, J, cam }); this.effets = new Effets(); this.hasard = Math.random; this.voile = this.secousse = 0; this.calmeVue = matchMedia('(prefers-reduced-motion:reduce)').matches; this.fente = this.fige = this.tangage = this.baisse = 0; this.journal = []; this.remet(); }
  remet() { this.vieJ = this.j.vie; this.vieE = this.o.vie; this.attente = 1.1; this.bloques = 0; this.c = null; this.juge = true; this.mort = -1; this.chute = -1; this.riposte = 0; this.coup = 0; this.ecailles = this.j.absorbe || 0; this.sur?.('debut', this); this.e.mini = this.o.distance.mini; }
  note(x) { this.sur?.(x, this); this.journal.push([+this.T.toFixed(2), x, this.vieJ, this.vieE]); if (this.journal.length > 400) this.journal.shift(); }
  get d() { return this.e.distance(this.J); }
  get vise() { const p = this.e.g.position, a = Math.atan2(this.J.x-p.x, this.J.z-p.z); return Math.abs(a-this.J.cap) < .55; }
  get la() { return this.chute < 0 && this.e.vu; }      // il est entré dans le duel
  // temps ralenti une fraction de seconde au contact : les deux lames s'arrêtent net
  temps(dt) { this.T = (this.T || 0)+dt; if (this.tard > 0 && (this.tard -= dt) <= 0) { this.fige = this.dernier ? .15 : .07; this.dernier = false; } if (this.fige > 0) { this.fige -= dt; return dt*.03; } return dt; }
  // le joueur lance un coup (direction du geste à l'écran)
  frappe(x, y) { const l = Math.hypot(x, y) || 1, e = this.e, d = this.d; this.c = { x: x/l, y: y/l, t: 0, bloque: false, frais: !this.c || this.c.t > this.j.parade.repos || this.c.heurte }; if (!this.la || !this.vise) return; const al = e.ouvert ? this.j.allonge || 0 : 0; this.but = d < this.j.portee+al+.5 ? borne(d-1.5, 0, this.j.fente+al) : 0;      // allonge gagnée : seulement sur un coup dans l'ouverture, la parade ne change pas
   
    if (d < this.o.distance.bloque && !e.calme && !e.attaque && !e.ouvert && (!e.geste || /^(avance|recule|pare)/.test(e.geste))) { this.c.bloque = true; e.joue(this.c.x < 0 ? 'pareG' : 'pareD', .06); } }
  // la lame du joueur passe devant
  touche() { const c = this.c, e = this.e; if (!c || !this.la) return; if (c.bloque && this.d < this.o.distance.bloque+.3) { this.choc(.8); this.note('bloque'); if (++this.bloques >= this.o.riposte.apres) this.riposte = this.o.riposte.attente; } else if (e.ouvert && this.vise && this.d <= this.j.portee+(this.j.allonge || 0)) this.blesse(c); }
  // les deux lames se rencontrent
  choc(force) { this.c.heurte = true; const [a, b] = this.e.suitLame(), p = this.sabre.choc(a, b); this.effets.gerbe(p, V().setFromMatrixColumn(this.cam.matrixWorld, 2).multiplyScalar(.35).add(V().setFromMatrixColumn(this.cam.matrixWorld, 0).multiplyScalar(-this.c.x*.4)), force); this.fige = .05+.035*force; this.J.recul = .7; this.baisse = .11; this.secousse = Math.min(1, this.secousse+.42*force); }
  // le corbeau de brume lui fait perdre sa garde : même ouverture qu'après une parade, son attaque en cours est perdue
  ouvre(cote) { const e = this.e; if (!this.la || this.mort >= 0 || e.geste === 'tombe') return false; this.juge = true; this.bloques = this.riposte = 0; e.joue(cote > 0 ? 'devieD' : 'devieG', .03); this.attente = .55; this.fige = .035; this.secousse = Math.min(1, this.secousse+.35); this.note('corbeau'); return true; }
  blesse(c) { const e = this.e, u = V().setFromMatrixColumn(this.cam.matrixWorld, 0), w = V().setFromMatrixColumn(this.cam.matrixWorld, 1), s = u.multiplyScalar(c.x).addScaledVector(w, c.y), p = e.torse.getWorldPosition(V()).lerp(this.cam.position, .16); p.y += .10; this.vieE = Math.max(0, this.vieE-(this.j.degats || 1)); this.vieJ = Math.min(this.j.vie, this.vieJ+this.j.soin); this.tard = .075; this.J.recul = 1;      // l'arrêt vient juste après, quand la manche a fini de passer devant l'image
   
    this.effets.entaille(p, s); this.effets.bouffee(p.clone().addScaledVector(s, .05), p.clone().addScaledVector(s, .42), 4, .11, .10, .8, 1, .40); this.attente = .7; this.bloques = 0; this.juge = true;
    if (this.vieE > 0) e.joue(c.x < 0 ? 'toucheG' : 'toucheD', .05); else { e.joue('tombe', .07); this.chute = 0; this.dernier = true; } this.note('touche'); }
  // l'armure prend le coup à la place du joueur : l'avant-bras se lève devant la lame, un reflet court sur les lattes, la brume en sort. Pas d'étincelles : elles disent la parade. Aucune vie perdue
  absorbe(a) { const S = this.sabre; S.heurt = 1; S.t = S.tc = -1; const A = V().setFromMatrixPosition(S.bras[0].matrixWorld), B = V().setFromMatrixPosition(S.hauts[0].matrixWorld), h = V().setFromMatrixColumn(this.cam.matrixWorld, 1).multiplyScalar(.12).addScaledVector(V().setFromMatrixColumn(this.cam.matrixWorld, 0), -.14); A.add(h); B.add(h); this.effets.eclat(B, A); this.effets.bouffee(A, B, 6, .10, .16, .7, 1, .5); this.secousse = .75; this.cote = a.sens[0]; this.fige = .07; this.J.recul = .8; this.baisse = .09; this.attente = this.o.souffle; this.note('absorbe'); }
  // appelé à chaque pas, après les mouvements ; dt : temps du duel, vrai : temps réel
  avance(dt, vrai) { const e = this.e, J = this.J, o = this.o, a = e.attaque; if (this.c) this.c.t += dt;
    if (a && !this.juge && this.mort < 0) { const c = this.c, d = this.d, bon = c && c.frais && c.t <= this.j.parade.avant && c.x*a.sens[0]+c.y*a.sens[1] < this.j.parade.angle && this.vise;
      if (e.t >= a.contact && d > o.distance.touche) { this.juge = true; e.rate = true; this.note('evite'); }
      else if (e.t >= a.contact && bon) { this.juge = true; this.choc(1.25); e.joue(a.sens[0] > 0 ? 'devieD' : 'devieG', .05); this.bloques = 0; this.attente = .55; this.note('pare'); }
      else if (e.t >= a.contact+this.j.parade.apres) { this.juge = true; if (this.ecailles > 0) { this.ecailles--; this.absorbe(a); } else { this.vieJ--; this.coup = 1; this.secousse = .9; this.cote = a.sens[0]; this.fige = .06; this.attente = o.souffle; this.note('blesse'); if (this.vieJ <= 0) { this.mort = 0; this.note('perdu'); } } } }
    e.suitLame(); if (a && !this.lui && e.t > a.armer-.24) { this.lui = true; this.effets.eclat(e.lame[0], e.lame[1]); } this.effets.lame(e.lame[0], e.lame[1], !!a && e.t > a.armer+.05 && e.t < a.contact+.13 && dt > vrai*.5);
    // trop de coups bloqués : il repousse la lame et contre-attaque aussitôt
    if (this.riposte > 0 && (this.riposte -= dt) <= 0 && this.la && this.mort < 0 && /^pare/.test(e.geste || '')) this.attaque();
    if (this.la && !e.calme && this.mort < 0 && !e.geste && !e.fondu && e.but === 'garde' && e.k === 0) this.decide(dt);
    // il tombe : la brume le reprend, puis il revient plus tard
    if (this.chute >= 0) { this.chute += dt; const k = borne((this.chute-1.5)/2.1, 0, 1); if (k > 0 && k < 1) { e.efface(k); if ((this.souffle = (this.souffle || 0)-dt) < 0) { this.souffle = .16; const p = e.g.position; this.effets.bouffee(V().set(p.x-.45, p.y+.02+k*.75, p.z+.28), V().set(p.x+.45, p.y+.16+k*.75, p.z+.05), 3, .50, .16, 1.5, .30, .34); } } else if (k >= 1) e.efface(1); if (k >= 1 && this.chute > 3.6+o.retour) { e.recommence(); this.remet(); } }
    // le joueur tombe : la brume se referme, il se relève devant le dernier mur
    if (this.mort >= 0) { this.mort += vrai; if (this.mort > 1.9) { J.x = J.cap = J.v = 0; J.z = -38.4; e.recommence(); this.remet(); this.releve = true; } }
    this.secousse = this.calmeVue ? 0 : Math.max(0, this.secousse-vrai*2.4); this.coup *= Math.exp(-vrai*3.2); const but = this.mort >= 0 ? 1.35 : Math.min(1, (1-this.vieJ/this.j.vie)*.60+this.coup*.45); this.voile += (but-this.voile)*(1-Math.exp(-vrai*(this.mort >= 0 ? 1.5 : but > this.voile ? 14 : 1.6)));
    this.baisse *= Math.exp(-vrai*2.8); this.tangage += ((this.chute >= 0 && this.chute < 3.8 && this.vise ? borne(Math.atan2(e.tete.getWorldPosition(V()).y-.15-this.cam.position.y, this.d), -.5, 0) : -this.baisse)-this.tangage)*(1-Math.exp(-vrai*(this.baisse > .05 ? 16 : 2.6)));      // le regard suit sa chute
    const f = this.c && this.c.t < .30 ? this.but || 0 : 0; this.fente += (f-this.fente)*(1-Math.exp(-vrai*(f > this.fente ? 17 : 4.5))); this.effets.avance(Math.max(dt, vrai*.35), this.cam); }
  attaque() { const autres = this.o.attaques.filter(x => x !== this.avant || this.hasard() < .35), L = autres.length ? autres : this.o.attaques, n = L[Math.floor(this.hasard()*L.length)], f = this.o.phases[Math.min(this.o.phases.length-1, this.o.vie-this.vieE)]; this.avant = n; this.e.vitesse = f.vitesse; this.e.joue(n, .10); this.juge = this.lui = false; this.bloques = 0; this.attente = this.hasard() < f.enchaine ? .05 : this.o.attente[0]+(this.o.attente[1]-this.o.attente[0])*this.hasard(); this.note(n); }
  decide(dt) { const e = this.e, [a0, a1] = this.o.distance.attaque, d = this.d; if (d > this.o.reprise) return; this.attente -= dt;
    if (this.attente <= 0) { if (d > a1) e.joue('avance', .08); else if (d < a0-.2) e.joue('recule', .08); else this.attaque(); }
    else if (d < 1.85) e.joue('recule', .08); }
}
