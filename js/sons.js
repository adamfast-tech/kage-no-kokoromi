// Tous les bruits du jeu, fabriqués par calcul : aucun enregistrement. Chaque fonction rend des échantillons entre -1 et 1. Marche aussi hors du navigateur (outils/ecoute.mjs).
// Un choc = un grave pour le poids + un aigu court pour le contact.
export const SR = 44100;
const PI2 = Math.PI*2, exp = Math.exp, sin = Math.sin, min = Math.min, max = Math.max;
function des(s) { let g = (s*7919+13)%2147483647 || 1; return () => (g = g*16807%2147483647)/2147483647; }      // hasard rejouable
const vide = d => new Float32Array(Math.round(d*SR)), lisse = x => { x = min(1, max(0, x)); return x*x*(3-2*x); };
// enveloppe : montée en a secondes, descente de 60 dB en d secondes
const env = (t, a, d) => t < 0 ? 0 : (t < a ? lisse(t/a) : exp(-6.9*(t-a)/d));
// souffle filtré : f(t) = fréquence, q = finesse, v(t) = volume, sorte : 0 grave, 1 bande, 2 aigu
function souffle(o, r, f, q, v, sorte = 1) { let a = 0, b = 0; const k = 1/q; let g = 0, h = 1, w = 0, dw = 0; for (let i = 0; i < o.length; i++) { if (!(i&15)) { const t = i/SR; g = Math.tan(Math.PI*min(.45, f(t)/SR)); h = 1/(1+g*(g+k)); w = v(t); dw = (v(t+16/SR)-w)/16; } w += dw; const x = r()*2-1, d = (x-(k+g)*a-b)*h, u = g*d+a; a = g*d+u; const y = g*u+b; b = g*u+y; o[i] += w*(sorte === 1 ? u*k : sorte ? d : y); } return o; }
// résonances : [fréquence, force, durée (60 dB)], à partir de t0
function modes(o, L, t0 = 0, a = .0004) { const n0 = Math.round(t0*SR); for (const [f, g, d] of L) { if (f > SR*.45) continue; const w = PI2*f/SR, k = exp(-6.9/(d*SR)), c = 2*Math.cos(w)*k, k2 = k*k, n = min(o.length, n0+Math.round(d*1.25*SR)), m = a*SR; let y1 = 0, y2 = -sin(w)/k; for (let i = n0, j = 0; i < n; i++, j++) { const y = c*y1-k2*y2; o[i] += y1*g*(j < m ? j/m : 1); y2 = y1; y1 = y; } } return o; }
// poids : une note grave qui descend, avec ses harmoniques ; le haut-parleur d'un téléphone ne rend presque rien sous 250 Hz, le poids doit s'entendre au-dessus
function poids(o, f0, f1, d, g, t0 = 0) { let p = 0; for (let i = Math.round(t0*SR), t; i < o.length && (t = i/SR-t0) < d*1.3; i++) { p += PI2*(f1+(f0-f1)*exp(-t*14/d*.35))/SR; o[i] += g*(sin(p)*env(t, .003, d)+.62*sin(p*2.03+.4)*env(t, .002, d*.62)+.46*sin(p*3.4+1)*env(t, .002, d*.42)+.30*sin(p*5.1)*env(t, .0015, d*.26)); } return o; }
// petits heurts de plaques laquées
function plaques(o, r, n, t0, d, g, bas = 1000, haut = 3300) { const L = []; for (let i = 0; i < n; i++) { const t = t0+d*Math.pow(r(), 1.5), f = bas+(haut-bas)*r(), h = g*(.35+.65*r())*(1-.6*(t-t0)/d); modes(o, [[f, h, .022+.03*r()], [f*1.83, h*.5, .015], [f*.52, h*.6, .04]], t); } return o; }
// fin en fondu, volume remis à la crête voulue ; plein : arrondit la pointe du choc pour que le corps du son s'entende
function fini(o, crete, fin = .02, plein = 0) { let m = 0, s = 0; if (plein) { for (const x of o) m = max(m, Math.abs(x)); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i]/m*plein); m = 0; } for (const x of o) s += x; s /= o.length; for (let i = 0; i < o.length; i++) { o[i] -= s; m = max(m, Math.abs(o[i])); } const k = crete/(m || 1), n = Math.round(fin*SR); for (let i = 0; i < o.length; i++) o[i] *= k*(i > o.length-n ? (o.length-1-i)/n : 1); return o; }

// Lame d'acier : résonances d'une barre de 70 cm, f = c (n + 1/2)². Les mains étouffent les graves ; les aigus s'éteignent plus vite.
function lame(r, c, g, d, brillant) { const L = []; for (let n = 4; n < 27; n++) { const f = c*(n+.5)*(n+.5)*(1+.012*(r()-.5)); if (f < 380 || f > 13000) continue; L.push([f, (r() < .5 ? -g : g)*(.45+.55*r())*Math.pow(f/2600, f < 2600 ? .9 : -brillant), d*(.75+.5*r())*Math.pow(2600/f, f < 2600 ? -.7 : .55)]); } return L; }
// choc : grave, contact, frémissement des lames l'une contre l'autre, puis chant de l'acier
function choc(r, { grave, chant, duree, brillant, etouffe = 0 }) { const o = vide(max(.5, duree*1.5)); poids(o, 175, 82, .13, grave); modes(o, [[212, grave*.55, .10], [388, grave*.32, .07]]); const A = lame(r, 9.1, chant, duree, brillant), B = lame(r, 9.9, chant*.8, duree*.8, brillant);
  modes(o, A); modes(o, B, .0011); for (const [t, g] of [[.0085, .42], [.021, .24], [.037, .11]]) modes(o, A.map(([f, h, d]) => [f*1.004, h*g, d*.5]), t+.002*r()); souffle(o, r, () => 6200, .8, t => .5*env(t, .0006, .014+.01*etouffe)+.10*env(t-.008, .004, .07)); return o; }

export const RECETTES = {
  // la lame fend l'air : souffle qui monte et retombe, fin sifflement
  coupe: s => { const r = des(s), o = vide(.40), p = .062+.012*r(), v = t => { const x = (t-p)/(t < p ? .040 : .075); return exp(-x*x); }; let m = 0; souffle(o, r, t => 380+2100*v(t), 1.1, v); souffle(o, r, t => 950+2500*v(t), 11, t => .75*v(t)**2*(1+.35*sin(t*310+s))); return fini(o, .8); },
  // la brume s'ouvre : poussée d'air grave, puis un souffle clair
  brume: s => { const r = des(s+40), o = vide(1.5); souffle(o, r, t => 90+190*exp(-t*3), .9, t => 2.6*env(t, .045, 1.1), 0); souffle(o, r, t => 1900+2600*lisse(t/.5), .7, t => .22*env(t, .16, .95)*(1+.3*sin(t*21+s))); return fini(o, .8, .2); },
  parade_lourde: s => fini(choc(des(s+80), { grave: 1.7, chant: .42, duree: .95, brillant: .85 }), .95, .08, 2.6),
  parade_claire: s => fini(choc(des(s+90), { grave: 1.0, chant: .46, duree: 1.7, brillant: .45 }), .95, .12, 2.2),
  parade_seche: s => fini(choc(des(s+100), { grave: 1.7, chant: .46, duree: .40, brillant: .7 }), .95, .05, 2.6),
  bloc: s => { const r = des(s+110), o = choc(r, { grave: 1.5, chant: .27, duree: .19, brillant: 1.2, etouffe: 1 }); modes(o, [[455, .5, .06], [730, .3, .045]]); return fini(o, .9, .04, 2.2); },
  // le coup porte : poids du corps, plaques qui cèdent, soie qui se fend
  touche: s => { const r = des(s+120), o = vide(.60); poids(o, 118, 46, .24, 1.5); modes(o, [[335, 1.5, .10], [545, 1.1, .07], [810, .6, .045]]); plaques(o, r, 9, .002, .085, .34, 800, 2500); souffle(o, r, t => 5200-3100*lisse(t/.11), 1.3, t => .85*env(t-.004, .006, .13)*(.55+.45*sin(t*1180+sin(t*300)*2))); return fini(o, .95, .05, 2.4); },
  recu: s => { const r = des(s+130), o = vide(.75); poids(o, 92, 36, .42, 1.6); modes(o, [[262, 1.5, .15], [430, 1.2, .10], [690, .6, .06]]); souffle(o, r, () => 420, .8, t => 1.4*env(t, .003, .10), 0); souffle(o, r, () => 2300, 1, t => .45*env(t-.006, .008, .12)); return fini(o, .95, .08, 2.2); },
  // sandale de paille sur la pierre : talon, puis avant du pied
  pas: s => { const r = des(s+140), o = vide(.26), e = .070+.02*r(); poids(o, 96, 62, .06, .75); modes(o, [[330, .55, .035], [560, .35, .025]]); poids(o, 120, 80, .04, .3, e); modes(o, [[390, .35, .03]], e); for (const [t0, g] of [[0, .55], [e, .75]]) souffle(o, r, () => 1300+900*r(), .9, t => g*env(t-t0, .004, .050)*(.4+.6*Math.abs(sin(t*900+s*3)))); return fini(o, .7, .03, 1.8); },
  pas_guerrier: s => { const r = des(s+150), o = vide(.48); poids(o, 82, 44, .17, 1.3); modes(o, [[305, 1.2, .07], [480, .8, .05], [760, .4, .03]]); souffle(o, r, () => 1000, .8, t => .6*env(t, .004, .055)); plaques(o, r, 13, .012, .17, .26); return fini(o, .85, .05, 2); },
  // tissu et plaques quand il arme ou s'élance
  armure: s => { const r = des(s+160), o = vide(.52); plaques(o, r, 17, .01, .30, .22, 900, 2900); souffle(o, r, t => 700+900*lisse(t/.2), .8, t => .30*env(t, .07, .30)); return fini(o, .7, .06); },
  lame_guerrier: s => { const r = des(s+170), o = vide(.52), p = .105, v = t => { const x = (t-p)/(t < p ? .058 : .10); return exp(-x*x); }; souffle(o, r, t => 190+1150*v(t), 1.1, v); souffle(o, r, t => 520+1500*v(t), 8, t => .7*v(t)**2*(1+.35*sin(t*230+s))); return fini(o, .9); },
  // l'acier accroche la lumière : à peine un chant
  reflet: s => { const r = des(s+180), o = vide(.75); modes(o, [[3120, .5, .55], [4710, .32, .42], [6930, .16, .28], [2230, .22, .40]].map(([f, g, d]) => [f*(1+.01*(r()-.5)), g, d]), 0, .055); return fini(o, .5, .08); },
  // il tombe à genoux, la pointe touche la pierre
  chute: s => { const r = des(s+190), o = vide(1.25); poids(o, 74, 34, .38, 1.5); poids(o, 88, 40, .26, .9, .30); modes(o, [[290, 1.4, .12], [460, 1, .08]]); modes(o, [[330, .9, .09], [520, .5, .06]], .30); plaques(o, r, 26, .01, .55, .20); souffle(o, r, () => 900, .8, t => .5*env(t, .004, .08)+.35*env(t-.30, .004, .07)); modes(o, lame(r, 9.6, .13, .22, 1), .46); return fini(o, .9, .1, 2); },
  // la brume le reprend : long souffle qui tourne
  dissout: s => { const r = des(s+200), o = vide(3.6), v = t => lisse(t/.9)*(1-lisse((t-1.7)/1.8)); souffle(o, r, t => 330+240*sin(t*1.7)+420*lisse(t/2.5), 1.6, t => 1.5*v(t)*(1+.35*sin(t*7.3))); souffle(o, r, t => 2600+1500*sin(t*1.1+1), 1.2, t => .30*v(t)*(1+.4*sin(t*11.1+2))); return fini(o, .7, .3); },
  coeur: () => { const o = vide(.55); poids(o, 82, 54, .16, 1); modes(o, [[190, .6, .07], [285, .35, .05]]); poids(o, 74, 50, .15, .62, .19); modes(o, [[175, .4, .07], [262, .22, .05]], .19); return fini(o, .8, .05); },
  // la lame fend le papier : un claquement sec, puis les deux moitiés qui frémissent
  // la lame rentre au fourreau : glissement de l'acier dans le bois, puis la garde qui bute
  fourreau: s => { const r = des(s+300), o = vide(.80), v = t => lisse(t/.05)*(1-lisse((t-.24)/.10)); souffle(o, r, t => 1500+2600*lisse(t/.30), 2.4, t => .55*v(t)*(.7+.3*sin(t*160+s))); souffle(o, r, t => 5200+1800*lisse(t/.3), 1.2, t => .16*v(t)); modes(o, [[2870, .16, .30], [4390, .10, .22]], .10, .05); modes(o, [[310, .9, .07], [690, .7, .045], [1480, .45, .030], [2650, .22, .05]], .335); poids(o, 190, 120, .06, .5, .335); return fini(o, .7, .08, 1.3); },
  // brassards : les lattes s'entrechoquent, le lacet se serre
  attache: s => { const r = des(s+320), o = vide(.95); plaques(o, r, 26, .02, .42, .26, 800, 2700); souffle(o, r, t => 900+1500*lisse((t-.45)/.2), 1.6, t => .42*env(t-.44, .05, .26)*(.6+.4*Math.abs(sin(t*90)))); modes(o, [[420, .6, .05], [980, .4, .03]], .74); return fini(o, .7, .10); },
  papier: s => { const r = des(s+240), o = vide(.62); modes(o, [[640, .5, .030], [1130, .35, .020]]); souffle(o, r, t => 6400-3300*lisse(t/.07), 1.1, t => 1.1*env(t, .0015, .085)*(.45+.55*Math.abs(sin(t*2100+3*sin(t*410))))); souffle(o, r, t => 2300-900*lisse(t/.4), .9, t => .20*env(t-.05, .03, .42)*Math.pow(Math.abs(sin(t*47+s)), 2)); return fini(o, .8, .08, 1.6); },
  // un battement d'aile : l'air poussé, puis les plumes qui frottent
  aile: s => { const r = des(s+250), o = vide(.30); souffle(o, r, t => 230+420*lisse(t/.06)-260*lisse((t-.06)/.14), 1.0, t => 1.5*env(t, .048, .17)); souffle(o, r, t => 2100+500*sin(t*40+s), .9, t => .26*env(t-.02, .03, .15)*(.5+.5*Math.abs(sin(t*330+s)))); return fini(o, .8, .05); },
  // cri rauque : des impulsions serrées qui résonnent dans la gorge
  cri: s => { const r = des(s+260), o = vide(.62), d = .40; let t = .012, n = 0; while (t < d) { const x = t/d, f = (196-46*x+18*sin(x*3.1))*(1+.09*(r()-.5)), g = lisse(t/.035)*(1-lisse((t-.27)/.13))*(n++&1 ? .62 : 1)*(.8+.4*r()); modes(o, [[790+60*sin(x*3), .9*g, .016], [1290-90*x, 1.0*g, .013], [2080, .52*g, .009], [3150, .24*g, .006]], t, .0002); t += 1/f; } souffle(o, r, () => 1500, .9, t => .30*env(t, .03, .34)); return fini(o, .85, .08, 1.7); },
  // la lame est chargée : un souffle monte, plein d'ailes
  charge: s => { const r = des(s+270), o = vide(1.15), v = t => lisse(t/.55)*(1-lisse((t-.62)/.45)); souffle(o, r, t => 360+900*lisse(t/.7), 2.2, t => 1.2*v(t)*(.45+.55*Math.pow(Math.abs(sin(t*38)), 1.5))); souffle(o, r, t => 2600+900*sin(t*5), 1, t => .20*v(t)*Math.abs(sin(t*61))); return fini(o, .6, .15); },
  // il frappe : une bourrasque de plumes, avec un poids dessous
  nuee: s => { const r = des(s+280), o = vide(.85); poids(o, 105, 48, .20, 1.0); modes(o, [[310, .9, .08], [520, .6, .05]]); souffle(o, r, t => 1500+900*sin(t*31), .9, t => 1.0*env(t, .006, .55)*(.30+.70*Math.pow(Math.abs(sin(t*74+s)), 1.6))); souffle(o, r, t => 520-240*lisse(t/.4), .8, t => .9*env(t, .01, .40)); return fini(o, .92, .12, 1.8); },
  goutte: s => { const r = des(s+220), o = vide(.30), f = 780+520*r(); let p = 0; for (let i = 0; i < o.length; i++) { const t = i/SR; p += PI2*f*(1+.9*lisse(t/.045))/SR; o[i] = sin(p)*env(t, .003, .11)+.35*sin(p*.5)*env(t-.03, .004, .10); } return fini(o, .5, .03); },
  bois: s => { const r = des(s+230), o = vide(1.1); let t = .02; while (t < .85) { const g = .35+.65*sin(Math.PI*t/.87); modes(o, [[235+30*r(), g*.5, .06], [410+40*r(), g*.4, .045], [905+90*r(), g*.18, .025]], t); t += .016+.030*r()+.02*Math.abs(t-.4); } return fini(o, .5, .1); }
};
export const VARIANTES = { coupe: 4, brume: 2, parade_lourde: 3, parade_claire: 3, parade_seche: 3, bloc: 3, touche: 3, recu: 2, pas: 6, pas_guerrier: 5, armure: 3, lame_guerrier: 3, reflet: 2, chute: 1, dissout: 1, coeur: 1, papier: 3, fourreau: 2, attache: 2, aile: 4, cri: 2, charge: 1, nuee: 2, goutte: 4, bois: 3 };

// Forêt dans la brume : vent grave qui respire, feuillage au loin. Boucle sans raccord, deux côtés différents.
export function foret(d = 16, fondu = 2) { return [1, 2].map(c => { const r = des(c*977), o = vide(d+fondu), h = (t, k) => .5+.5*sin(PI2*t/d*k+c*1.3); souffle(o, r, t => 130+190*h(t, 2), .7, t => 1.5*(.45+.55*h(t, 3)*h(t, 2)), 0); souffle(o, r, t => 430+260*h(t, 3), 1.5, t => .34*h(t, 1)*h(t, 5)); souffle(o, r, t => 3600+900*h(t, 2), .8, t => .075*(.25+.75*h(t, 2)*h(t, 3)));
  const n = Math.round(d*SR), m = Math.round(fondu*SR), p = o.slice(0, n); for (let i = 0; i < m; i++) { const k = i/m; p[i] = o[i]*Math.sqrt(k)+o[n+i]*Math.sqrt(1-k); } let s = 0; for (const x of p) s += x; s /= n; for (let i = 0; i < n; i++) p[i] = (p[i]-s)*.55; return p; }); }
// Écho de la forêt : quelques troncs qui renvoient le son, puis une traîne courte dont les aigus meurent d'abord
export function echo(d = 1.5) { return [1, 2].map(c => { const r = des(c*3301), o = vide(d); souffle(o, r, t => 3400*exp(-t*2.6)+300, .7, t => t < .018 ? 0 : .5*exp(-t*5.2)*lisse((t-.018)/.03), 0); for (let i = 0; i < 16; i++) { const t = .022+.16*Math.pow(r(), 1.2), n = Math.round(t*SR), g = .55*exp(-t*9)*(r() < .5 ? -1 : 1); for (let k = 0; k < 26; k++) o[n+k] += g*exp(-k*.16); } let e = 0; for (const x of o) e += x*x; const k = 1/Math.sqrt(e); for (let i = 0; i < o.length; i++) o[i] *= k*(i > o.length-900 ? (o.length-i)/900 : 1); return o; }); }
