// Le parcours : relief, murs de brume, points de passage. Tout le reste s'y accroche.
export const MURS = [-9, -25, -41], FIN = -50, DEBUT = 2.5;
const MARCHES = [[-16, 8], [-31, 10]], H = .16, P = .42;      // début, nombre ; hauteur et profondeur d'une marche
export const marches = MARCHES.flatMap(([z, n], k) => Array.from({ length: n }, (_, i) => ({ z: z-(i+.5)*P, y: (k ? MARCHES[0][1]*H : 0)+(i+1)*H, h: H, p: P })));
// hauteur du sol, en pente douce sous les marches (confort de la marche)
export function sol(z) { let y = 0; for (const [z0, n] of MARCHES) y += Math.min(1, Math.max(0, (z0-z)/(n*P)))*n*H; return y; }
export const SOL_GLSL = `float sol(float z){return ${MARCHES.map(([z, n]) => `clamp((${z.toFixed(1)}-z)/${(n*P).toFixed(2)},0.,1.)*${(n*H).toFixed(2)}`).join('+')};}`;
