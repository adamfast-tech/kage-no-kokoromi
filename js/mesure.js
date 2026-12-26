// Mesure de fluidité sur l'appareil. Absente du jeu normal.
// ?mesure : 40 s, à 200 %, puis neuf secondes à 300 % pour voir ce que rapporte le tri (decor.js, Regard) ; ?mesure=long : 4 min de jeu automatique, pour voir l'effet de la chauffe ; ?mesure=details : coût de chaque élément (chauffe beaucoup)
import * as THREE from 'three';
import { Nettete } from './nettete.js';
const T0 = window.__MESURE || 3000, MODE = new URLSearchParams(location.search).get('mesure'), attends = ms => new Promise(r => setTimeout(r, ms));
export async function mesure({ J, ennemi, duel, sort, brume, sabre, scene, regard, pas, image, coup, actif, R, cadre }) {
  for (const id of ['aide', 'tourne']) document.getElementById(id).style.display = 'none';
  const etat = document.getElementById('ips'), arbres = scene.children.filter(o => o.isInstancedMesh), L = []; let durees = [], avant = 0, stop = false, marche = null, rien = false;
  const boucle = t => { if (avant) durees.push(t-avant); avant = t; if (marche) marche(t); if (!rien) image(); if (!stop) requestAnimationFrame(boucle); };
  const ips = async nom => { etat.textContent = `Mesure : ${nom}`; await attends(T0*.3); durees = []; await attends(T0*.7); while (durees.length < 3) await attends(50); const d = durees.slice().sort((a, b) => a-b), s = d.reduce((a, b) => a+b, 0); return { f: 1000*d.length/s, bas: 1000/d[Math.min(d.length-1, Math.floor(d.length*.98))] }; };
  const ligne = (nom, m) => L.push(`${nom} : ${m.f.toFixed(0)} i/s (creux ${m.bas.toFixed(0)})`);
  const max = Math.min(devicePixelRatio, 3), p2 = Math.min(2, max), S = []; J.z = -6.7; pas(.016); cadre(p2);
  // écran libre : rythme maximal que Safari accorde, sans rien dessiner. À 30, le téléphone se bride lui-même
  const libre = async quand => { rien = true; const m = await ips('écran libre'); rien = false; L.push(`Écran libre, ${quand} : ${m.f.toFixed(0)} i/s`); return m.f; };
  requestAnimationFrame(boucle); await attends(T0*.5); await libre('au début');
  if (MODE === 'long') { const auto = new Nettete(p2), D = 80*T0, debut = performance.now(); let av = 0, ts = 0, n = 0, tm = 0, nm = 0, bas = 99, z = 2.4, prochain = 0, i = 0, d = p2;
    await new Promise(fini => { marche = t => { ts ||= t; tm ||= t; const dt = Math.min(.05, av ? (t-av)/1000 : .016); av = t; n++; nm++; z -= 2.2*dt; if (z < -46) { z = 2.4; brume.avance(99); } J.x = J.cap = 0; J.z = z; if (t > prochain) { prochain = t+1900; coup(...[[-.7, -.7], [.8, -.5], [1, .1], [0, -1]][i++%4]); } pas(dt);
        if (t-ts > 1000) { const f = n*1000/(t-ts); bas = Math.min(bas, f); n = 0; ts = t; const q = auto.seconde(f, t/1000); if (q !== d) { d = q; cadre(d); } const s = Math.round((t-debut)/1000); etat.textContent = `Mesure longue : ${s} s sur ${D/1000}`; }
        if (t-tm > D/8) { const s = Math.round((t-debut)/1000); L.push(`${Math.floor(s/60)}:${String(s%60).padStart(2, '0')} : ${(nm*1000/(t-tm)).toFixed(0)} i/s (seconde la plus lente ${bas.toFixed(0)}), netteté ${Math.round(d*100)} %`); tm = t; nm = 0; bas = 99; }
        if (t-debut > D) { marche = null; fini(); } }; }); }
  else { if (MODE === 'details') { const paliers = [1, 1.5, 2, 3].filter(p => p <= max+.01);
  for (const p of paliers) { cadre(p); const m = await ips(`mur de brume, ${p*100} %`); S.push([p, m.f]); ligne(`Mur de brume, ${p*100} %`, m); }
  cadre(p2); }
  ligne(`Mur de brume, ${p2*100} %`, await ips('mur de brume'));
  for (const [x, y] of [[-.7, -.7], [.8, -.5], [1, .1], [0, -1]]) { coup(x, y); for (let i = 0; i < 48; i++) pas(1/60); } ligne(`Quatre coupes ouvertes, ${p2*100} %`, await ips('quatre coupes'));
  if (MODE === 'details') {
  // coût de chaque élément, là où la carte graphique est à la peine
  const [pc, fc] = S.find(q => q[1] < 54) || S[S.length-1]; cadre(pc); const ref = (await ips('référence')).f; L.push(`Gain si allégé, quatre coupes ouvertes, à ${pc*100} % (base ${ref.toFixed(0)}) :`);
  const G = [], essai = async (nom, on, off) => { on(); const m = await ips('sans '+nom); off(); G.push([nom, m.f]); };
  await essai('brume', () => actif.brume = false, () => actif.brume = true);
  await essai('brume plus grossière', () => cadre(pc, 3), () => cadre(pc));
  await essai('ombres de contact', () => actif.ao = false, () => actif.ao = true);
  await essai('lissage des bords réduit', () => cadre(pc, 2, 2), () => cadre(pc));
  await essai('arbres', () => arbres.forEach(a => a.layers.disableAll()), () => arbres.forEach(a => a.layers.enable(0)));
  const simple = new THREE.MeshBasicMaterial({ color: 0x3a4038 }), decor = []; scene.traverse(o => { let q = o, arme = false; while (q) { arme ||= q === sabre.g; q = q.parent; } if (o.isMesh && !arme) decor.push([o, o.material]); });
  await essai('matières du décor', () => decor.forEach(([o]) => o.material = simple), () => decor.forEach(([o, m]) => o.material = m));
  await essai('bras et sabre', () => sabre.g.visible = false, () => sabre.g.visible = true);
  await essai('ombre du sabre', () => R.shadowMap.autoUpdate = false, () => R.shadowMap.autoUpdate = true);
  // le téléphone chauffe pendant les essais : la référence est reprise à la fin, chaque gain est compté depuis la valeur attendue à cet instant
  const ref2 = (await ips('référence, à la fin')).f; G.forEach(([nom, f], i) => { const r = ref+(ref2-ref)*(i+1)/(G.length+1), g = Math.round(f-r); L.push(`  ${nom} : ${g >= 0 ? '+' : ''}${g}`); }); L.push(`  (base à la fin : ${ref2.toFixed(0)})`);
  }
  // toute l'allée en marchant, murs compris
  brume.avance(99); cadre(p2); { let t0 = 0; const T = T0*2.2; J.x = 0; J.cap = 0; marche = t => { t0 ||= t; J.z = 2.4-49*Math.min(1, (t-t0)/T); pas(.001); }; durees = []; etat.textContent = 'Mesure : traversée'; await attends(T); const d = durees.slice().sort((a, b) => a-b), s = d.reduce((a, b) => a+b, 0); ligne(`Traversée de l'allée, ${p2*100} %`, { f: 1000*d.length/s, bas: 1000/d[Math.min(d.length-1, Math.floor(d.length*.98))] }); marche = null; }
  // guerrier en garde à quatre mètres, version détaillée
  const place = d => { ennemi.recommence(); duel.remet(); J.x = J.cap = 0; J.z = -46; ennemi.place(0, -46-d); ennemi.vu = true; }; place(4); ennemi.calme = true; marche = () => pas(1/60); ligne(`Guerrier à 4 m, ${p2*100} %`, await ips('guerrier'));
  // duel automatique, de près : il attaque, on pare et on riposte
  place(2.4); ennemi.calme = false; { let q = null, der = 0; marche = () => { const a = ennemi.attaque; duel.vieJ = 3; if (duel.vieE < 2) duel.vieE = 3; if (a && q !== a && ennemi.t > a.contact-.16) { q = a; coup(-a.sens[0], a.sens[1] ? .3 : -.2); } else if (!a) q = null; if (ennemi.ouvert && ennemi.t-der > .3 && ennemi.t < .6) { der = ennemi.t; coup(.8, -.6); } else if (!ennemi.ouvert) der = 0; pas(1/60); }; } ligne(`Duel, ${p2*100} %`, await ips('duel')); ennemi.recommence(); duel.remet(); place(2.6); ennemi.calme = true; marche = () => { sort.charge = 2; if (sort.t < 0 && sort.niveau > .4) { sort.tenu = 9; sort.relache(); } pas(1/60); }; ligne(`Corbeau, ${p2*100} %`, await ips('corbeau')); sort.charge = 0; ennemi.calme = false; marche = null; ennemi.recommence(); duel.remet(); brume.avance(99); J.x = J.cap = 0; J.z = -6.7; pas(.016); for (const [x, y] of [[-.7, -.7], [.8, -.5], [1, .1], [0, -1]]) { coup(x, y); for (let i = 0; i < 48; i++) pas(1/60); }
  ligne(`Mur de brume, ${p2*100} %, à la fin`, await ips('même réglage qu’au début'));
  // au-delà de 200 % le téléphone n'est plus plafonné à 60 : le gain du tri s'y voit. Avec, sans, avec : la chauffe ne peut pas tromper
  if (max > p2) { cadre(max); const a = await ips('avec tri'); regard.tout = true; const b = await ips('sans tri'); regard.tout = false; const c = await ips('avec tri'); cadre(p2); L.push(`Tri, à ${max*100} % : avec ${a.f.toFixed(0)}, sans ${b.f.toFixed(0)}, avec ${c.f.toFixed(0)} i/s`); } }
  if (await libre('à la fin') < 45) L.push('Le téléphone s’est bridé à 30 : chauffe ou économie d’énergie.');
  const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); L.push(`Écran ${innerWidth}×${innerHeight}, densité ${devicePixelRatio}`, `GPU : ${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'inconnu'}`);
  const txt = L.join('\n'), b = document.createElement('div'); b.style.cssText = 'position:fixed;inset:0;display:flex;gap:16px;align-items:safe center;justify-content:safe center;flex-wrap:wrap;padding:12px max(12px,env(safe-area-inset-right)) 12px max(12px,env(safe-area-inset-left));background:#000b;font:13px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow:auto'; b.textContent = txt;
  const c = document.createElement('button'); c.textContent = 'Copier'; c.style.cssText = 'font:600 16px system-ui;min-height:48px;padding:0 26px;border:0;border-radius:10px;background:#fff;color:#111'; c.onclick = async () => { try { await navigator.clipboard.writeText(txt); c.textContent = 'Copié'; } catch { c.textContent = 'Fais une capture'; } }; // le jeu bloque les gestes de Safari : on les laisse passer sur ce panneau
  for (const n of ['touchstart', 'touchmove', 'pointerdown', 'contextmenu']) b.addEventListener(n, e => e.stopPropagation());
  b.append(c); document.body.append(b); etat.textContent = ''; stop = true; window.__fini = txt;
}
