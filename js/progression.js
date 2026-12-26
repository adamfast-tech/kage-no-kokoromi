// La progression : une victoire = une amélioration à choisir. Réglages : donnees/progression.json. Gardée sur l'appareil, rien n'est envoyé.
const CLE = 'kage-progression', entier = (x, max) => Number.isInteger(x) && x > 0 ? Math.min(x, max) : 0;
export class Progression {
  // essai : le choix s'ouvre tout de suite et rien n'est gardé (?choix)
  constructor(o, joueur, brume, essai = false) { this.o = o; this.j = joueur; this.brume = brume; this.essai = essai; this.vie = joueur.vie; this.n = {}; this.victoires = essai ? 1 : 0; this.equip = { sabre: 'aube', armure: false, vus: [], touche: false }; for (const a of o.ameliorations) this.n[a.id] = 0; if (!essai) this.lis(); this.applique(); }
  // une sauvegarde abîmée ou modifiée ne doit jamais empêcher de jouer
  lis() { try { const s = JSON.parse(localStorage.getItem(CLE)); if (!s) return; for (const a of this.o.ameliorations) this.n[a.id] = entier(s.niveaux?.[a.id], a.max); this.victoires = Math.max(this.total, entier(s.victoires, 9999)); const e = s.equipement; if (e && typeof e === 'object') Object.assign(this.equip, { sabre: String(e.sabre || 'aube'), armure: e.armure === true, vus: Array.isArray(e.vus) ? e.vus.map(String).slice(0, 20) : [], touche: e.touche === true }); } catch {} }
  garde() { if (this.essai) return; try { localStorage.setItem(CLE, JSON.stringify({ victoires: this.victoires, niveaux: this.n, equipement: this.equip })); } catch {} }
  static efface() { try { localStorage.removeItem(CLE); } catch {} }
  get total() { return Object.values(this.n).reduce((a, b) => a+b, 0); }
  get libres() { return this.o.ameliorations.filter(a => this.n[a.id] < a.max); }
  get due() { return this.victoires > this.total && this.libres.length > 0; }      // une victoire n'a pas encore été échangée
  applique() { const g = id => { const a = this.o.ameliorations.find(a => a.id === id); return a ? a.gain*this.n[id] : 0; }; this.j.vie = this.vie+g('vie'); this.j.allonge = g('portee'); this.brume.tenue = 1+g('brume'); }
  victoire() { this.victoires++; this.garde(); if (!this.essai) navigator.storage?.persist?.().catch(() => {}); }
  choisis(id) { const a = this.o.ameliorations.find(a => a.id === id); if (!a || !this.due || this.n[id] >= a.max) return false; this.n[id]++; this.applique(); this.garde(); return true; }
}
