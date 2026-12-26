// Le son en jeu : la brume étouffe, la coupe ouvre, un silence précède chaque attaque. Bruits : sons.js ; réglages : donnees/sons.json.
// Un bruit part toujours une image après le contact, jamais avant.
import { RECETTES, VARIANTES, SR, foret, echo } from './sons.js';
import { EFFACE } from './matieres.js';
import { largeur } from './brume.js';
import { MURS } from './terrain.js';
const IMAGE = 1/60, borne = (x, a, b) => Math.min(b, Math.max(a, x)), doux = (a, b, x) => { x = borne((x-a)/(b-a), 0, 1); return x*x*(3-2*x); };
// l'écho doit avoir la cadence exacte de l'appareil (48 000 sur iPhone), sinon Safari refuse tout le son
const cadence = (b, sr) => { if (b.sampleRate === sr) return b; const k = b.sampleRate/sr, n = Math.floor(b.length/k)-1, r = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: sr }); for (let c = 0; c < b.numberOfChannels; c++) { const e = b.getChannelData(c), o = r.getChannelData(c), g = Math.sqrt(k); for (let i = 0; i < n; i++) { const x = i*k, j = x|0; o[i] = (e[j]+(e[j+1]-e[j])*(x-j))*g; } } return r; };
const tampon = C => { const b = new AudioBuffer({ length: C[0].length, numberOfChannels: C.length, sampleRate: SR }); C.forEach((c, i) => b.copyToChannel(c, i)); return b; };
export class Son {
  constructor(r) { this.r = r; this.B = {}; this.dernier = {}; this.hasard = Math.random; this.oublie(); }
  oublie() { this.pasJ = null; this.geste = null; this.et = 0; this.leve = {}; this.chute = -1; this.bat = 0; this.goutte = 4; this.bois = 14; this.pose = 0; this.clair = .45; this.calme = 1; }
  // calcul des bruits, un par un, pour ne jamais bloquer l'image longtemps
  async fabrique() { for (const n in RECETTES) { this.B[n] = []; for (let v = 1; v <= VARIANTES[n]; v++) this.B[n].push(tampon([RECETTES[n](v)])); await new Promise(f => setTimeout(f)); } this.foret = tampon(foret()); await new Promise(f => setTimeout(f)); this.echo = tampon(echo()); this.pret = true; if (this.ctx) this.branche(); return this; }
  // iPhone : le son ne démarre que sur un geste, et peut être coupé par un appel ou un changement d'app
  reveille() { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} this.ctx = new C({ latencyHint: 'interactive' }); if (this.pret) this.branche(); } if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  ecoute() { for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => this.reveille(), { passive: true, capture: true }); document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume().catch(() => {}); }); }
  t() { return this.ctx.currentTime; }
  get actif() { return !!this.maitre && (this.horsLigne || this.ctx.state === 'running'); }
  branche() { const c = this.ctx, V = this.r.volumes, gain = (v, vers) => { const g = c.createGain(); g.gain.value = v; g.connect(vers); return g; }, grave = (f, q, vers) => { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = Math.min(f, c.sampleRate*.45); b.Q.value = q; b.connect(vers); return b; };
    const l = c.createDynamicsCompressor(); l.threshold.value = -8; l.knee.value = 6; l.ratio.value = 14; l.attack.value = .002; l.release.value = .14; l.connect(c.destination); this.maitre = gain(this.r.volume, l); this.voile = grave(20000, .5, this.maitre);
    this.f2 = grave(6000, .54, this.voile); this.f1 = grave(6000, 1.3, this.f2); this.fP = grave(16000, .6, this.voile);      // monde : pente raide ; bruits du joueur : filtre plus ouvert, ils sont de ce côté de la brume
    const k = c.createConvolver(); k.normalize = false; k.buffer = cadence(this.echo, c.sampleRate); k.connect(gain(V.echo, this.f1)); this.monde = gain(1, this.f1); this.monde.connect(gain(.8, k)); this.proche = gain(1, this.fP); this.proche.connect(gain(.32, k));
    this.air = gain(0, this.f1); const s = c.createBufferSource(); s.buffer = this.foret; s.loop = true; s.connect(this.air); s.start(); this.air.gain.setTargetAtTime(V.foret, this.t(), 1.2); }
  // n : bruit ; de : attaque parée, qui choisit le son de la parade ; v : force ; cote : -1 à 1 (coteFin s'il traverse) ; d : distance (m) ; delai (s)
  joue(n, { de, v = 1, cote = 0, coteFin, d = 0, delai = 0, taux = 1, proche = false } = {}) { if (!this.actif) return; const nom = n === 'parade' ? 'parade_'+(this.r.parade[de] || 'lourde') : n, L = this.B[nom]; if (!L) return; let i = Math.floor(this.hasard()*L.length); if (L.length > 1 && i === this.dernier[nom]) i = (i+1)%L.length; this.dernier[nom] = i;
    const c = this.ctx, t = this.t()+IMAGE+delai, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = L[i]; s.playbackRate.value = taux*(.965+.07*this.hasard()); g.gain.value = (this.r.volumes[n] ?? .5)*v/(1+Math.pow(d/4.5, 1.6)); p.pan.setValueAtTime(borne(cote, -1, 1), t); if (coteFin !== undefined) p.pan.linearRampToValueAtTime(borne(coteFin, -1, 1), t+s.buffer.duration*.6);
    let q = s; if (d > 2.5) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = 900+13000*Math.exp(-d/6.5); s.connect(f); q = f; } q.connect(g); g.connect(p); p.connect(proche ? this.proche : this.monde); s.start(t); s.onended = () => p.disconnect(); this.trace?.push([+t.toFixed(4), nom, +g.gain.value.toFixed(3)]); }
  // coupe tout un instant : le vrai silence d'un grand moment
  tait(delai, duree) { const g = this.maitre.gain, t = this.t()+delai; g.setTargetAtTime(0, t, .007); g.setTargetAtTime(this.r.volume, t+duree, .012); this.trace?.push([+t.toFixed(4), 'silence', duree]); }
  // geste du joueur : le souffle suit la lame, d'un côté à l'autre
  coup(x) { this.joue('coupe', { cote: -x*.55, coteFin: x*.55, delai: .062, proche: true }); }
  ouvre() { this.joue('brume', { v: .55+.45*this.ferme }); }
  // ce que le duel annonce au moment où il le décide
  duel(x, D) { if (!this.actif) return; const e = D.e, d = D.d, c = D.c?.x || 0; if (x === 'pare') { this.joue('parade', { de: D.avant, cote: -c*.15, proche: true }); this.joue('armure', { d, delai: .10, v: .9 }); } else if (x === 'bloque') this.joue('bloc', { cote: c*.12, proche: true });
    else if (x === 'touche') { this.joue('touche', { cote: c*.12, proche: true }); if (D.vieE > 0) this.joue('armure', { d, delai: .09 }); else this.tait(.10, this.r.silence.coup_final); } else if (x === 'absorbe') { this.joue('bloc', { cote: -Math.sign(D.cote || 0)*.2, proche: true }); this.joue('attache', { v: .8, delai: .06, proche: true }); } else if (x === 'blesse') this.joue('recu', { cote: -Math.sign(D.cote || 0)*.2, proche: true }); }
  // appelé à chaque pas du jeu
  suis(dt, { J, e, D, coupes }) { if (!this.actif) return; const R = this.r, c = Math.cos(J.cap), s = Math.sin(J.cap), cote = p => { const x = p.x-J.x, z = p.z-J.z; return borne((x*c-z*s)/Math.max(1.2, Math.hypot(x, z)), -1, 1)*.8; };
    // joueur : un pas à chaque creux du balancement de la vue
    const k = Math.floor(J.marche*2.1/Math.PI); if (this.pasJ !== null && k !== this.pasJ && Math.abs(J.v) > .2) this.joue('pas', { v: .55+.45*Math.min(1, Math.abs(J.v)/2.5), cote: k%2 ? .12 : -.12, proche: true }); this.pasJ = k;
    // guerrier : pas, armure, lame
    const la = e.la && EFFACE.value.x < .3 && (e.vu || e.but === 'marche'), d = e.distance(J), g = e.g.position; if (la) for (const q of ['r', 'l']) { const y = e['orteil_'+q].matrixWorld.elements[13]-g.y; if (y > .047) this.leve[q] = true; else if (y < .038 && this.leve[q]) { this.leve[q] = false; this.joue('pas_guerrier', { d, cote: cote(g)+(q === 'r' ? -.05 : .05), v: e.attaque ? 1.15 : e.but === 'marche' ? 1 : .6 }); } }
    const neuf = e.geste !== this.geste || (e.geste && e.t < this.et-1e-6), et = neuf ? 0 : this.et, passe = x => e.t >= x && et < x, a = e.attaque; if (neuf && a) this.joue('armure', { d, cote: cote(g) }); if (a) { if (passe(a.armer-.24)) this.joue('reflet', { d, cote: -a.sens[0]*.5 }); if (passe(a.armer+.045)) this.joue('lame_guerrier', { cote: -a.sens[0]*.75, coteFin: a.sens[0]*.5, taux: e.vitesse }); } if (e.geste === 'tombe' && passe(.92)) this.joue('chute', { d, cote: cote(g) }); this.geste = e.geste; this.et = e.geste ? e.t : 0;
    if (D.chute >= 1.5 && this.chute < 1.5) this.joue('dissout', { d, cote: cote(g) }); this.chute = D.chute;
    // une seule vie : le cœur
    if (D.vieJ === 1 && D.mort < 0) { if ((this.bat -= dt) <= 0) { this.bat = 1.02; this.joue('coeur', { proche: true }); } } else this.bat = .5;
    // forêt : gouttes, bois qui travaille
    const calme = !a && !e.geste; if (calme && (this.goutte -= dt) < 0) { this.goutte = R.gouttes[0]+(R.gouttes[1]-R.gouttes[0])*this.hasard(); this.joue('goutte', { cote: this.hasard()*1.6-.8, d: 3+6*this.hasard() }); } if (calme && (this.bois -= dt) < 0) { this.bois = R.bois[0]+(R.bois[1]-R.bois[0])*this.hasard(); this.joue('bois', { cote: this.hasard()*1.8-.9, d: 8+8*this.hasard() }); }
    // la brume étouffe, la coupe ouvre ; le vent se tait quand il approche, et presque tout à fait avant sa frappe
    let f = 0; for (const m of MURS) f = Math.max(f, 1-doux(1.5, 6, Math.abs(J.z-m-1.5))); const o = Math.max(0, ...coupes.map(q => largeur(q.a)/1.48)); this.ferme = f*(1-o); const clair = borne((R.brume.repos+(1-R.brume.repos)*o)*(1-.92*this.ferme), 0, 1), air = a && e.t < a.contact ? R.silence.attaque : D.mort >= 0 ? .15 : e.but === 'marche' && !D.journal.length ? R.silence.approche : 1;
    if ((this.pose -= dt) > 0) return; this.pose = .05; const t = this.t(), max = this.ctx.sampleRate*.45, ouvert = (x, F) => Math.min(max, R.brume.ferme*F*Math.pow(R.brume.ouverte/(R.brume.ferme*F), x)), vite = clair > this.clair ? .07 : .40; this.clair = clair; this.f1.frequency.setTargetAtTime(ouvert(clair, 1), t, vite); this.f2.frequency.setTargetAtTime(ouvert(clair, 1.4), t, vite); this.fP.frequency.setTargetAtTime(ouvert(Math.min(1, .35+.65*clair), 3), t, vite);
    this.voile.frequency.setTargetAtTime(Math.min(max, 20000*Math.pow(.012, borne(D.voile*.95, 0, 1))), t, D.mort >= 0 ? .25 : .06); this.air.gain.setTargetAtTime(R.volumes.foret*air, t, air < .2 ? .09 : .7); }
}
