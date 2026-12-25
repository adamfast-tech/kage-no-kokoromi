// Mesure de fluidité sur l'appareil : ouvrir la page avec ?mesure. Absente du jeu normal.
import * as THREE from 'three';
const T0 = window.__MESURE || 3000, attends = ms => new Promise(r => setTimeout(r, ms));
export async function mesure({ J, brume, sabre, scene, pas, image, coup, actif, R, cadre }) {
  for (const id of ['aide', 'tourne']) document.getElementById(id).style.display = 'none';
  const etat = document.getElementById('ips'), arbres = scene.children.filter(o => o.isInstancedMesh), L = []; let durees = [], avant = 0, stop = false, marche = null;
  const boucle = t => { if (avant) durees.push(t-avant); avant = t; if (marche) marche(t); image(); if (!stop) requestAnimationFrame(boucle); };
  const ips = async nom => { etat.textContent = `Mesure : ${nom}`; await attends(T0*.3); durees = []; await attends(T0*.7); while (durees.length < 3) await attends(50); const d = durees.slice().sort((a, b) => a-b), s = d.reduce((a, b) => a+b, 0); return { f: 1000*d.length/s, bas: 1000/d[Math.min(d.length-1, Math.floor(d.length*.98))] }; };
  const ligne = (nom, m) => L.push(`${nom} : ${m.f.toFixed(0)} i/s (creux ${m.bas.toFixed(0)})`);
  J.z = -6.7; pas(.016); cadre(1); requestAnimationFrame(boucle); await attends(T0*.5);
  const max = Math.min(devicePixelRatio, 3), paliers = [1, 1.5, 2, 3].filter(p => p <= max+.01), S = [];
  for (const p of paliers) { cadre(p); const m = await ips(`mur de brume, ${p*100} %`); S.push([p, m.f]); ligne(`Mur de brume, ${p*100} %`, m); }
  const p2 = Math.min(2, max); cadre(p2);
  for (const [x, y] of [[-.7, -.7], [.8, -.5], [1, .1], [0, -1]]) { coup(x, y); for (let i = 0; i < 48; i++) pas(1/60); } ligne(`Quatre coupes ouvertes, ${p2*100} %`, await ips('quatre coupes'));
  // coût de chaque élément, là où la carte graphique est à la peine
  const [pc, fc] = S.find(q => q[1] < 54) || S[S.length-1]; cadre(pc); const ref = (await ips('référence')).f; L.push(`Gain si allégé, quatre coupes ouvertes, à ${pc*100} % (base ${ref.toFixed(0)}) :`);
  const G = [], essai = async (nom, on, off) => { on(); const m = await ips('sans '+nom); off(); G.push([nom, m.f]); };
  await essai('brume', () => actif.brume = false, () => actif.brume = true);
  await essai('brume plus grossière', () => cadre(pc, 3), () => cadre(pc));
  await essai('ombres de contact', () => actif.ao = false, () => actif.ao = true);
  await essai('lissage des bords réduit', () => cadre(pc, 2, 2), () => cadre(pc));
  await essai('arbres', () => arbres.forEach(a => a.visible = false), () => arbres.forEach(a => a.visible = true));
  const simple = new THREE.MeshBasicMaterial({ color: 0x3a4038 }), decor = []; scene.traverse(o => { let q = o, arme = false; while (q) { arme ||= q === sabre.g; q = q.parent; } if (o.isMesh && !arme) decor.push([o, o.material]); });
  await essai('matières du décor', () => decor.forEach(([o]) => o.material = simple), () => decor.forEach(([o, m]) => o.material = m));
  await essai('bras et sabre', () => sabre.g.visible = false, () => sabre.g.visible = true);
  await essai('ombre du sabre', () => R.shadowMap.autoUpdate = false, () => R.shadowMap.autoUpdate = true);
  // le téléphone chauffe pendant les essais : la référence est reprise à la fin, chaque gain est compté depuis la valeur attendue à cet instant
  const ref2 = (await ips('référence, à la fin')).f; G.forEach(([nom, f], i) => { const r = ref+(ref2-ref)*(i+1)/(G.length+1), g = Math.round(f-r); L.push(`  ${nom} : ${g >= 0 ? '+' : ''}${g}`); }); L.push(`  (base à la fin : ${ref2.toFixed(0)})`);
  // toute l'allée en marchant, murs compris
  brume.avance(99); cadre(p2); { let t0 = 0; const T = T0*2.2; J.x = 0; J.cap = 0; marche = t => { t0 ||= t; J.z = 2.4-49*Math.min(1, (t-t0)/T); pas(.001); }; durees = []; etat.textContent = 'Mesure : traversée'; await attends(T); const d = durees.slice().sort((a, b) => a-b), s = d.reduce((a, b) => a+b, 0); ligne(`Traversée de l'allée, ${p2*100} %`, { f: 1000*d.length/s, bas: 1000/d[Math.min(d.length-1, Math.floor(d.length*.98))] }); marche = null; J.z = -6.7; pas(.016); }
  // même réglage qu'au début : un écart trahit la chauffe du téléphone
  const fin = await ips('même réglage qu’au début'); ligne(`Mur de brume, ${p2*100} %, à la fin`, fin);
  const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); L.push(`Écran ${innerWidth}×${innerHeight}, densité ${devicePixelRatio}`, `GPU : ${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'inconnu'}`);
  const txt = L.join('\n'), b = document.createElement('div'); b.style.cssText = 'position:fixed;inset:0;display:flex;gap:16px;align-items:safe center;justify-content:safe center;flex-wrap:wrap;padding:12px max(12px,env(safe-area-inset-right)) 12px max(12px,env(safe-area-inset-left));background:#000b;font:13px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow:auto'; b.textContent = txt;
  const c = document.createElement('button'); c.textContent = 'Copier'; c.style.cssText = 'font:600 16px system-ui;min-height:48px;padding:0 26px;border:0;border-radius:10px;background:#fff;color:#111'; c.onclick = async () => { try { await navigator.clipboard.writeText(txt); c.textContent = 'Copié'; } catch { c.textContent = 'Fais une capture'; } }; // le jeu bloque les gestes de Safari : on les laisse passer sur ce panneau
  for (const n of ['touchstart', 'touchmove', 'pointerdown', 'contextmenu']) b.addEventListener(n, e => e.stopPropagation());
  b.append(c); document.body.append(b); etat.textContent = ''; stop = true; window.__fini = txt;
}
