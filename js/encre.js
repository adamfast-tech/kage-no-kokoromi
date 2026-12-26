// Papier et encre des bandes, dessinés au pinceau par calcul. Le rouge montre toujours ce que l'on gagne.
export const L = 384, H = 960;                                        // taille du dessin ; la bande a les mêmes proportions
const NOIR = [24, 19, 15], ROUGE = [158, 34, 22], PI2 = Math.PI*2;
const hasard = s => { let g = (s*7919+13)%2147483647; return () => (g = g*16807%2147483647)/2147483647; };
const courbe = (P, n) => { const o = [], q = i => P[Math.min(P.length-1, Math.max(0, i))]; for (let k = 0; k <= n; k++) { const u = k/n*(P.length-1), i = Math.min(P.length-2, u|0), t = u-i, [a, b, c, d] = [q(i-1), q(i), q(i+1), q(i+2)]; o.push([0, 1].map(j => .5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t))); } return o; };
// un trait : chaque poil du pinceau pose sa ligne. Chargé au départ, il sèche en route et laisse voir le papier entre les poils. l : largeur, p(t) : appui, sec : 0 à 1
const appui = t => Math.pow(Math.min(1, t*7+.10), .7)*(1-.55*Math.pow(t, 3));
function trait(c, r, P, l, { teinte = NOIR, p = appui, sec = .5, dense = 1 } = {}) { const n = 72, C = courbe(P, n), N = C.map((q, i) => { const a = C[Math.max(0, i-1)], b = C[Math.min(n, i+1)], x = b[0]-a[0], y = b[1]-a[1], m = Math.hypot(x, y) || 1; return [-y/m, x/m]; }), k = Math.max(12, Math.round(l*1.15)); c.lineCap = 'butt'; c.lineJoin = 'round';
  const lit = (t, o) => { const i = Math.min(n, Math.max(0, t*n)), a = i|0, b = Math.min(n, a+1), f = i-a, q = [0, 1].map(j => C[a][j]+(C[b][j]-C[a][j])*f+(N[a][j]+(N[b][j]-N[a][j])*f)*o*l*.5*p(t)); return q; };
  // l'eau de l'encre file un peu dans les fibres, surtout au départ
  for (const w of [1.20, 1.08]) for (let i = 1; i <= n; i++) { c.strokeStyle = `rgba(${teinte},${(.075*(1-.8*i/n)).toFixed(3)})`; c.lineWidth = l*w*p(i/n)+2; c.beginPath(); c.moveTo(...C[i-1]); c.lineTo(...C[i]); c.stroke(); }
  // cœur du trait : plein tant que le pinceau est chargé
  const plein = 1-.75*sec; for (let i = 1; i < n*plein; i++) { c.strokeStyle = `rgba(${teinte},${(.80*dense*(1-lissee(i/n/plein, .55, 1))).toFixed(3)})`; c.lineWidth = l*.90*p(i/n); c.beginPath(); c.moveTo(...C[i-1]); c.lineTo(...C[Math.min(n, i+1)]); c.stroke(); }
  // poils : départs décalés, manques de plus en plus longs, fin effilochée
  for (let b = 0; b < k; b++) { const o = (b+.5)/k*2-1+(r()-.5)*1.4/k, bord = Math.abs(o), debut = .035*bord*bord+.02*r(), fin = 1-.24*sec*r()-.05*bord, manque = sec*(.35+.9*r()); c.strokeStyle = `rgba(${teinte},${(dense*(.62+.34*r())).toFixed(2)})`; c.lineWidth = l/k*(.8+1.1*r()); let t = debut; c.beginPath();
    while (t < fin) { const vide = Math.pow(t, 1.6)*manque, long = (.05+.30*r())*(1-.75*vide), e = Math.min(fin, t+long); c.moveTo(...lit(t, o)); for (let q = t+.02; q < e; q += .02) c.lineTo(...lit(q, o)); c.lineTo(...lit(e, o)); t = e+.16*vide*(.3+r()); } c.stroke(); } }
const lissee = (x, a, b) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
const panse = t => .06+Math.pow(Math.sin(Math.PI*Math.min(1, .02+t*.86)), 1.15);
// une flamme en deux coups de pinceau, plus son cœur ; h : hauteur
function flamme(c, r, x, y, h, teinte) { const p = (a, b) => [x+a*h, y+b*h], q = h > 200 ? 1 : .75; trait(c, r, [p(.10, -.52), p(-.07, -.24), p(-.24, .09), p(-.13, .39), p(.03, .46)], h*.185, { teinte, p: panse, sec: .42*q }); trait(c, r, [p(.09, -.48), p(.10, -.18), p(.25, .09), p(.19, .35), p(.01, .47)], h*.150, { teinte, p: panse, sec: .75*q }); trait(c, r, [p(.02, .04), p(-.045, .19), p(.006, .32)], h*.066, { teinte, p: panse, sec: .4 }); }
const DESSINS = {
  // des flammes : les vies que l'on a, et celle de plus
  vie(c, r, { vies }) { const x = L/2; flamme(c, r, x, 292, 316, ROUGE); const e = vies > 3 ? 78 : 98; for (let i = 0; i < vies; i++) flamme(c, r, x+(i-(vies-1)/2)*e, 578, vies > 3 ? 118 : 136, NOIR); },
  // des bancs de brume écartés : le soleil passe
  brume(c, r) { const x = L/2, y = 372; trait(c, r, [[x-20, y-26], [x+16, y-34], [x+34, y-2], [x+14, y+30], [x-22, y+24], [x-32, y-6], [x-8, y-18], [x+8, y+4]], 46, { teinte: ROUGE, p: t => Math.min(1, t*6+.4), sec: .30 }); trait(c, r, [[x-44, y-16], [x-22, y-46], [x+24, y-48], [x+50, y-10], [x+38, y+38], [x-6, y+52], [x-44, y+26], [x-50, y-10]], 13, { teinte: ROUGE, p: () => 1, sec: .55 });
    const G = [[152, 30, 30], [226, 58, 46], [300, 92, 80], [372, 104, 104], [444, 88, 96], [518, 52, 62], [592, 26, 24]]; for (const [y, g, d] of G) { const a = x-g, b = x+d, o = (r()-.5)*14; trait(c, r, [[34+o, y+9], [34+(a-34)*.35, y-9], [34+(a-34)*.7, y-1], [a, y+7], [a+7, y-8], [a-8, y-15]], 22, { sec: .72 }); trait(c, r, [[L-32+o*.5, y+20], [L-32-(L-32-b)*.4, y+37], [b+6, y+34], [b-3, y+20], [b+12, y+13]], 22, { sec: .80 }); } },
  // le sabre, et la longueur qu'il gagne
  portee(c, r) { const x = L/2-8; trait(c, r, [[x+8, 560], [x+10, 612], [x+15, 676]], 25, { p: t => .92, sec: .25 }); c.strokeStyle = 'rgba(214,202,176,.85)'; c.lineWidth = 4; for (let i = 0; i < 5; i++) { const y = 580+i*19; c.beginPath(); c.moveTo(x-1, y); c.lineTo(x+22, y+11); c.stroke(); }
    trait(c, r, [[x-34, 549], [x+6, 543], [x+50, 548]], 15, { p: t => .75+.25*Math.sin(Math.PI*t), sec: .2 }); trait(c, r, [[x+6, 532], [x-3, 468], [x-5, 394], [x+3, 322], [x+14, 278]], 25, { p: t => t < .78 ? .94 : Math.max(.04, .94-(t-.78)*4.1), sec: .45 });
    for (const [a, b, l] of [[262, 214, 21], [196, 160, 17], [144, 118, 13]]) trait(c, r, [[x+17+(262-a)*.20, a], [x+17+(262-b)*.23, b]], l, { teinte: ROUGE, sec: .7 }); },
  // Aube : une coupe, une vie rendue
  aube(c, r) { trait(c, r, [[74, 250], [170, 372], [312, 566]], 40, { sec: .62 }); flamme(c, r, 268, 268, 178, ROUGE); },
  // Nuit : la lune, et deux coupes pour une
  nuit(c, r) { const x = L/2+4, y = 388; trait(c, r, [[x+60, y-146], [x-38, y-146], [x-112, y-60], [x-117, y+42], [x-48, y+130], [x+56, y+142]], 66, { p: t => .05+Math.pow(Math.sin(Math.PI*(.02+t*.96)), 1.25)*.95, sec: .45 }); for (const d of [0, 76]) trait(c, r, [[156+d, 262+d*.12], [214+d, 384+d*.12], [284+d*.72, 556+d*.12]], 27, { teinte: ROUGE, sec: .55 }); },
  // Givre : la lame est chargée d'avance, l'oiseau s'envole aussitôt
  givre(c, r) { const k = L/2; for (const s of [-1, 1]) { const X = x => k+s*x; for (const [a, b, m, n] of [[150, 336, 163, 440], [122, 314, 130, 446], [92, 306, 95, 438], [62, 318, 61, 420], [36, 340, 34, 402]]) trait(c, r, [[X(a), b], [X(a*.6+m*.4+3), b*.6+n*.4], [X(m), n]], 27, { p: t => .95-.62*t, sec: .6 }); trait(c, r, [[X(6), 372], [X(48), 318], [X(98), 296], [X(146), 312], [X(168), 352]], 36, { p: t => .95-.45*t, sec: .3 }); }
    trait(c, r, [[k, 322], [k-2, 384], [k, 448], [k+2, 488]], 54, { p: t => .55+.45*Math.sin(Math.PI*Math.min(1, .1+t*.8)), sec: .15 }); for (const d of [-30, -10, 11, 31]) trait(c, r, [[k+d*.25, 470], [k+d*.7, 510], [k+d, 548]], 20, { p: t => .7+.3*t, sec: .55 }); trait(c, r, [[k+6, 316], [k-10, 296], [k-42, 304]], 30, { p: t => 1-.9*t, sec: .1 });
    const x = 86, y = 596; for (const [a, l] of [[-1.35, 52], [-.35, 40], [.55, 46], [1.6, 38], [2.6, 44], [3.7, 36]]) trait(c, r, [[x+Math.cos(a)*10, y+Math.sin(a)*10], [x+Math.cos(a)*l, y+Math.sin(a)*l]], 13, { teinte: ROUGE, sec: .5 }); },
  // Écaille : trois rangs de plaques, la lame s'arrête dessus
  ecaille(c, r) { for (let j = 0; j < 3; j++) for (let i = 0; i < 4-(j%2); i++) { const x = 84+i*72+(j%2)*36, y = 392+j*66; trait(c, r, [[x-31, y-24], [x-26, y+16], [x, y+34], [x+26, y+16], [x+31, y-24]], 17, { p: t => .85, sec: .45 }); } trait(c, r, [[330, 176], [258, 268], [196, 346]], 30, { teinte: ROUGE, p: t => t < .8 ? .94 : .94-(t-.8)*3.6, sec: .4 }); for (const a of [-2.9, -2.35, -.35, .1]) trait(c, r, [[190+Math.cos(a)*22, 350+Math.sin(a)*22], [190+Math.cos(a)*66, 350+Math.sin(a)*50]], 10, { teinte: ROUGE, sec: .6 }); }
};
function papier(c, r) { c.clearRect(0, 0, L, H); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgb(232,221,196)'; c.fillRect(0, 0, L, H);
  for (let i = 0; i < 26; i++) { const x = r()*L, y = r()*H, d = 60+150*r(), g = c.createRadialGradient(x, y, 0, x, y, d), s = r() < .5; g.addColorStop(0, s ? 'rgba(150,126,88,.10)' : 'rgba(250,244,226,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, L, H); }
  c.lineCap = 'round'; for (let i = 0; i < 300; i++) { let x = r()*L, y = r()*H, a = r()*PI2; c.strokeStyle = r() < .5 ? `rgba(255,250,236,${.10+.16*r()})` : `rgba(122,98,62,${.07+.13*r()})`; c.lineWidth = .7+1.3*r(); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (r()-.5)*.8; x += Math.cos(a)*(8+12*r()); y += Math.sin(a)*(8+12*r()); c.lineTo(x, y); } c.stroke(); }
  // plis de la feuille, humidité qui remonte par le bas, renfort autour du trou
  for (const y of [250+130*r(), 590+110*r()]) { const g = c.createLinearGradient(0, y-7, 0, y+9); g.addColorStop(0, 'rgba(90,70,42,0)'); g.addColorStop(.46, 'rgba(90,70,42,.17)'); g.addColorStop(.54, 'rgba(255,250,235,.26)'); g.addColorStop(1, 'rgba(255,250,235,0)'); c.fillStyle = g; c.fillRect(0, y-8, L, 18); }
  const b = c.createLinearGradient(0, H*.80, 0, H); b.addColorStop(0, 'rgba(92,74,48,0)'); b.addColorStop(1, 'rgba(92,74,48,.42)'); c.fillStyle = b; const f0 = r()*6; for (let x = 0; x < L; x += 2) { const h = 26*Math.sin(x*.021+f0)+14*Math.sin(x*.057+f0*2); c.fillRect(x, H*.84+h, 2, H); }
  c.save(); c.translate(L/2, 56); c.rotate((r()-.5)*.16); const w = 70+26*r(), h = 66+22*r(); c.fillStyle = 'rgba(243,235,214,.62)'; c.fillRect(-w/2, -h/2, w, h); c.strokeStyle = 'rgba(110,88,56,.26)'; c.lineWidth = 1.5; c.strokeRect(-w/2, -h/2, w, h); c.restore(); }
// bord barbé et trou : retirés du papier à la fin
function bords(c, r) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; const f = r()*9, d = q => 3+1.6*Math.sin(q*.019+f)+1.1*Math.sin(q*.071+f*2)+.8*Math.sin(q*.23+f*5)+2.2*r()*r(); for (let y = 0; y < H; y += 3) { c.fillRect(0, y, d(y), 3); const e = d(y+500); c.fillRect(L-e, y, e, 3); } for (let x = 0; x < L; x += 3) { c.fillRect(x, 0, 3, d(x*1.3)); const e = d(x*1.7+90)*1.7; c.fillRect(x, H-e, 3, e); } c.beginPath(); c.arc(L/2, 56, 9, 0, PI2); c.fill(); c.globalCompositeOperation = 'source-over'; }
// a : amélioration ; niveau : déjà acquis ; vies : vies actuelles
export function dessine(c, a, niveau, vies, graine) { const r = hasard(graine+1); papier(c, r); DESSINS[a.id]?.(c, r, { vies });
  let t = 66; const police = t => `600 ${t}px "Hiragino Mincho ProN", "Yu Mincho", Georgia, serif`; c.font = police(t); while (c.measureText(a.nom).width > L-64 && t > 20) c.font = police(t -= 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = `rgba(${NOIR},.92)`; c.fillText(a.nom, L/2, 752);
  // un sceau rouge par niveau déjà acquis
  for (let i = 0; i < niveau; i++) { const x = L/2+(i-(niveau-1)/2)*62-22, y = 822; { c.fillStyle = `rgba(${ROUGE},.88)`; c.fillRect(x, y, 44, 44); c.fillStyle = 'rgba(222,211,186,.8)'; for (let k = 0; k < 16; k++) c.fillRect(x+44*r(), y+44*r(), 1+4*r(), 1+3*r()); } }
  bords(c, r); }
