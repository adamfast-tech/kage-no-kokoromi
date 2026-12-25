// Netteté automatique : baisse si l'image rame, remonte quand ça va mieux (attente doublée après chaque échec).
// Safari plafonne à 30 i/s quand le téléphone chauffe fort ou économise l'énergie : baisser la netteté n'y change rien, on vise alors 30.
export class Nettete {
  constructor(max, min = .8) { Object.assign(this, { max, min, d: max, cible: 60, repos: 15, libre: 0, bon: 0, essai: null }); }
  // une fois par seconde : f = images par seconde, t = temps en secondes ; rend la netteté à appliquer
  seconde(f, t) { if (f > 34) this.cible = 60; const e = this.essai; this.essai = null;
    if (e && f > 27 && f < 33 && f < e.f*1.08) { this.cible = 30; this.libre = t+10; this.bon = 0; return this.d = e.d; }
    this.bon = f > this.cible*.93 ? this.bon+1 : 0;
    if (f < this.cible*.9 && this.d > this.min) { this.essai = { f, d: this.d }; this.d = Math.max(this.min, this.d*.85); this.libre = t+this.repos; this.repos = Math.min(120, this.repos*2); }
    else if (this.bon >= 4 && t > this.libre && this.d < this.max) { this.d = Math.min(this.max, this.d/.85); this.bon = 0; }
    return this.d; }
}
