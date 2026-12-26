// Matières du décor. Chaque matière suit la forme : mousse sur le dessus, humidité en bas, usure sur les arêtes et au milieu du chemin.
import * as THREE from 'three';
import { SOL_GLSL } from './terrain.js';
const P = THREE.ShaderChunk, change = (s, a, b) => { if (!s.includes(a)) throw new Error('Three.js a changé : '+a.slice(0, 50)); return s.replace(a, b); };
// couleurs du lieu : soleil bas doré, ombre bleue, brume entre les deux
export const JOUR = { soleil: new THREE.Color(1, .74, .46), force: 5.2, ciel: new THREE.Color(.46, .60, .78), terre: new THREE.Color(.20, .17, .11), ambiance: 1.4 };
// le décor ne reçoit que la première lumière, l'arme a les siennes (voir lumiere.js)
const LUM = change(P.lights_fragment_begin, 'for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ )', 'for ( int i = 0; i < 1; i ++ )');
const TETE = `varying vec3 vW;varying vec4 vT;uniform sampler2D taches,map2,relief2;uniform vec3 solD;${SOL_GLSL}
  vec3 deplie(vec4 r,float k){vec3 n=vec3((r.xy*2.-1.)*k,0.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));return n;}
  // ce que le sol mouillé renvoie : la brume claire en face, les troncs sombres ailleurs
  vec3 lieu(vec3 r){vec3 c=mix(vec3(.04,.045,.045),vec3(.40,.45,.48),smoothstep(-.02,.45,r.y));float t=texture2D(taches,vec2(atan(r.x,-r.z)*1.3,.4)).g;c*=mix(.45,1.10,smoothstep(.22,.78,t));float s=max(dot(r,solD),0.);return c*(.55+.45*smoothstep(.15,-.5,r.z))+vec3(1.,.74,.46)*(.55*pow(s,6.)+2.2*pow(s,60.));}`;
// clarté du fond, selon la direction : dorée vers le soleil, bleutée ailleurs. Le lointain s'y fond avant que le sol ne s'arrête.
const FOND = `vec3 fondCiel(vec3 d,vec3 s){float k=max(dot(d,s),0.);return vec3(.47,.535,.585)*mix(1.,.80,smoothstep(.05,.7,d.y))+vec3(.40,.30,.17)*pow(k,3.);}`;
export function ciel(soleil) { const o = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { s: { value: soleil } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform vec3 s;${FOND}void main(){gl_FragColor=vec4(fondCiel(normalize(d),s),1.);}` })); o.frustumCulled = false; o.renderOrder = -1; return o; }
// ombre douce sous le guerrier : pied droit, pied gauche (z = hauteur), corps ; suivie à chaque image par guerrier.js
export const APPUIS = { value: [new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, 9)] };
const SOUS = `{ float oc = 1.; for ( int i = 0; i < 2; i ++ ) { vec2 q = vW.xz - appuis[ i ].xy; float r2 = dot( q, q ); oc *= 1. - ( .62 * exp( - r2 / .0075 ) + .34 * exp( - r2 / .034 ) ) * smoothstep( .16, .0, appuis[ i ].z ); } vec2 q = vW.xz - appuis[ 2 ].xy; oc *= 1. - .50 * exp( - dot( q, q ) / .16 ) * smoothstep( 2., 1., appuis[ 2 ].z ); outgoingLight *= oc; }`;
function matiere(nom, T, o, f) {                         // o : map, relief ; f : morceaux de calcul propres à la matière
  const m = new THREE.MeshStandardMaterial({ map: T[o.map], normalMap: o.sansRelief ? T.pierre_relief : T[o.map+'_relief'], alphaTest: o.coupe || 0, alphaToCoverage: !!o.coupe, roughness: 1, metalness: o.metal || 0, side: o.side ?? THREE.FrontSide, vertexColors: !!o.teinte }); m.shadowSide = THREE.DoubleSide; m.name = nom; m.customProgramCacheKey = () => 'decor-'+nom;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { taches: { value: T.taches }, map2: { value: T[o.map2 || o.map] }, relief2: { value: T[(o.map2 || o.map)+'_relief'] || T.pierre_relief }, solD: T.solD, appuis: APPUIS });
    let v = s.vertexShader, g = s.fragmentShader;
    v = change(v, '#include <common>', `#include <common>\nvarying vec3 vW;varying vec4 vT;${o.att ? 'attribute vec4 _att;varying vec4 vAtt;' : ''}`); v = change(v, '#include <worldpos_vertex>', `#include <worldpos_vertex>\nvW = worldPosition.xyz;${o.att ? 'vAtt = _att;' : ''}${o.instance && !o.fixe ? 'vec3 og = ( modelMatrix * instanceMatrix[ 3 ] ).xyz; vT = vec4( og, fract( og.x * 1.37 + og.z * .73 ) ); vMapUv += vec2( vT.w, og.z * .31 ); vNormalMapUv = vMapUv;' : 'vT = vec4( 0. );'}`);
    g = change(g, '#include <common>', '#include <common>\n'+(o.att ? 'varying vec4 vAtt;' : '')+(o.sous ? 'uniform vec3 appuis[ 3 ];' : '')+FOND+TETE); if (o.att) g = change(g, '#include <metalnessmap_fragment>', 'float metalnessFactor = met;');
    g = change(g, '#include <map_fragment>', `vec3 nG = inverseTransformDirection( normalize( vNormal ) * ( gl_FrontFacing ? 1. : -1. ), viewMatrix ); vec2 uv = vMapUv; float haut = vW.y - sol( vW.z ), mouille = 0.; vec3 alb = texture2D( map, uv ).rgb; vec4 rel = texture2D( normalMap, uv ); float ru = rel.b, plat = ${o.relief || '1.'};\n${f}\ndiffuseColor.rgb = alb;`);
    g = change(g, '#include <color_fragment>', ''); g = change(g, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( ru, .06, 1. );'); g = change(g, '#include <normal_fragment_maps>', o.sansRelief ? '' : 'normal = normalize( tbn * deplie( rel, plat ) );');
    g = change(g, '#include <lights_fragment_begin>', LUM);
    if (o.occ) g = change(g, '#include <opaque_fragment>', 'outgoingLight *= mix( 1., vColor.a, .92 );\n#include <opaque_fragment>');      // creux entre les plaques, calculés d'avance
    if (o.lisere) g = change(g, '#include <opaque_fragment>', `outgoingLight += vec3( .62, .60, .56 ) * pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ) * ( .35 + .65 * saturate( nG.y + .4 ) ) * ( gl_FrontFacing ? vColor.a : .08 ) * ${o.lisere};\n#include <opaque_fragment>`);      // brume claire derrière lui : son contour s'allume
    if (o.reflet) g = change(g, '#include <opaque_fragment>', `{ vec3 vv = normalize( vViewPosition ); float nv = saturate( dot( normal, vv ) ), lisse = 1. - roughnessFactor; vec3 rr = inverseTransformDirection( reflect( - vv, normal ), viewMatrix ); outgoingLight += lieu( rr ) * mix( ${o.att ? 'mix( vec3( .035 ), diffuseColor.rgb, met )' : o.metal ? 'diffuseColor.rgb' : 'vec3( .035 )'}, vec3( 1. ), pow( 1. - nv, 5. ) * lisse ) * lisse * lisse * ${o.reflet}${o.side ? ' * ( gl_FrontFacing ? 1. : .15 )' : ''}; }\n#include <opaque_fragment>`);
    if (o.sous) g = change(g, '#include <opaque_fragment>', SOUS+'\n#include <opaque_fragment>');
    g = change(g, '#include <opaque_fragment>', `outgoingLight = mix( outgoingLight, fondCiel( normalize( vW - cameraPosition ), solD ), .93 * smoothstep( 17., 44., length( vViewPosition ) ) );\n#include <opaque_fragment>`);
    s.vertexShader = v; s.fragmentShader = g; };
  return m; }
const MOUSSE = (m, k = 1) => `{ float mo = saturate( ${m} ); vec3 vert = vec3( .062, .082, .022 ) * ( .35 + 1.5 * dot( alb, vec3( .3, .6, .1 ) ) / ${k.toFixed(3)} ) * ( .75 + .6 * tc.g ); alb = mix( alb, vert, mo ); ru = mix( ru, .96, mo ); plat *= 1. + .35 * mo; }`;
export async function matieresDecor(dossier, soleil, aniso = 4) {
  const L = new THREE.TextureLoader(), T = { solD: { value: soleil } }, lit = async n => { const t = await L.loadAsync(`${dossier}/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = /relief|taches/.test(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; T[n] = t; };
  await Promise.all(['taches', 'feuillage', ...['ecorce', 'aiguilles', 'mousse', 'pierre', 'roche', 'bois', 'laque', 'mailles'].flatMap(n => [n, n+'_relief'])].map(lit));
  return {
    // cèdre : pied moussu et mouillé, plus vert côté nord, coulures sombres, reflets gris plus haut
    ecorce: matiere('ecorce', T, { map: 'ecorce', instance: true, relief: '1.35' }, `vec4 tc = texture2D( taches, uv * vec2( .5, .11 ) + vT.w ); float nord = saturate( .5 - .5 * dot( nG, solD ) ), pied = smoothstep( 2.6, 0., haut );
      alb *= mix( .62, 1.5, tc.r ) * ( .85 + .3 * vT.w ); alb = mix( alb, vec3( dot( alb, vec3( .33 ) ) ) * vec3( 1.10, 1.04, .98 ), .45 * tc.g ); alb *= 1. - .5 * smoothstep( .55, .85, tc.b ); alb *= 1. - .35 * pied; alb *= mix( .7, 1.25, smoothstep( .015, .10, dot( alb, vec3( .33 ) ) ) );
      ${MOUSSE('smoothstep( .38, .80, tc.g * .95 + pied * .30 + ( nord - .5 ) * .55 + nG.y * .45 - .22 ) * smoothstep( 4.5, .6, haut + tc.r * 2. ) * .92', .045)}`),
    // ramure : presque une silhouette ; le soleil la traverse un peu
    ramure: matiere('ramure', T, { map: 'feuillage', sansRelief: true, instance: true, fixe: true, side: THREE.DoubleSide, coupe: .5 }, `diffuseColor.a = texture2D( map, uv ).a; ru = .95; alb = alb * vec3( .55, .60, .50 ) + vec3( .010, .014, .004 );`),
    // sol : aiguilles tombées, mousse par plaques, plus nu près des dalles
    sol: matiere('sol', T, { map: 'aiguilles', map2: 'mousse', relief: '.9', sous: true }, `vec4 tc = texture2D( taches, vW.xz * .085 ), tf = texture2D( taches, vW.zx * .43 ); float bord = smoothstep( 1.3, 3.1, abs( vW.x ) ); vec2 uvb = uv * .83 + .37; vec3 b = texture2D( map2, uvb ).rgb; vec4 rb = texture2D( relief2, uvb );
      float k = smoothstep( .40, .62, tc.r * .75 + tf.g * .35 - .10 + bord * .12 + ( dot( b, vec3( .33 ) ) - .06 ) * 1.2 ); alb = mix( alb, b, k ); rel = mix( rel, rb, k ); ru = rel.b; alb *= mix( .62, 1.25, tf.r ) * mix( .60, 1., smoothstep( 1.35, 2.3, abs( vW.x ) ) );`),
    // dalles et marches : milieu poli par les pas, joints et bords moussus, creux humides ; couleur de sommet = teinte de la pierre, alpha = distance au bord
    dalles: matiere('dalles', T, { map: 'pierre', map2: 'roche', relief: '1.1', teinte: true, reflet: '.85', sous: true }, `vec4 tc = texture2D( taches, vW.xz * .21 ), tf = texture2D( taches, vW.zx * .9 ); float pas = smoothstep( 1.15, .25, abs( vW.x + ( tc.g - .5 ) * .5 ) ), coeur = vColor.a, dessus = smoothstep( .5, .9, nG.y ); vec3 b = texture2D( map2, uv * .55 + .2 ).rgb;
      alb *= vColor.rgb * mix( .62, 1.12, tc.r ); alb = mix( alb, b * 1.1, .55 * smoothstep( .45, .75, tf.r + .25 - pas * .35 ) ); alb *= 1. + .28 * pas * dessus; ru = mix( ru + .18, ru - .10, pas );
      float grain = dot( texture2D( map, uv ).rgb, vec3( .33 ) ); mouille = smoothstep( .42, .80, tc.g * .7 + tf.r * .3 + ( .14 - grain ) * 1.1 ) * dessus * ( .45 + .55 * coeur ); alb *= 1. - .50 * mouille; ru = mix( ru, .20, mouille ); plat *= 1. - .55 * mouille;
      ${MOUSSE('smoothstep( .30, .85, ( 1. - coeur ) * .70 + tf.g * .80 + tc.g * .55 - .62 - pas * .40 - ( 1. - dessus ) * .10 )', .12)} mouille *= .5;`),
    // rochers et lanternes : mousse épaisse sur le dessus, pierre nue sur les flancs, pied humide
    roche: matiere('roche', T, { map: 'roche', map2: 'pierre', relief: '1.2', reflet: '.6' }, `vec4 tc = texture2D( taches, vW.xz * .37 + vW.y * .21 ); vec3 b = texture2D( map2, uv * 1.7 ).rgb; alb = mix( alb, b * .85, .45 * tc.b ); alb *= mix( .7, 1.15, tc.r ) * mix( .55, 1., smoothstep( 0., .5, haut ) );
      ${MOUSSE('smoothstep( .42, .92, nG.y * .85 + tc.g * .62 - .18 )', .11)}`),
    lanterne: matiere('lanterne', T, { map: 'pierre', map2: 'roche', relief: '1.2', reflet: '.5' }, `vec4 tc = texture2D( taches, vW.xz * .45 + vW.y * .33 ); vec3 b = texture2D( map2, uv * .7 + .4 ).rgb; alb = mix( alb, b, smoothstep( .35, .7, tc.g ) * .75 ); alb *= mix( .62, 1.1, tc.r ) * mix( .55, 1., smoothstep( 0., .45, haut ) ) * ( 1. - .35 * smoothstep( .6, .85, tc.b ) );
      ${MOUSSE('smoothstep( .55, 1.02, nG.y * .85 + tc.g * .60 - .12 + smoothstep( .5, 0., haut ) * .25 )', .12)}`),
    // torii : vermillon écaillé, pied noirci par l'eau, dessus verdi
    bois: matiere('bois', T, { map: 'bois', relief: '1.2', reflet: '.35' }, `vec4 tc = texture2D( taches, vec2( vW.x + vW.z, vW.y ) * .31 ); alb *= mix( .75, 1.35, tc.r ); alb = mix( alb, vec3( dot( alb, vec3( .4, .4, .2 ) ) ) * vec3( .95, .88, .80 ), .05 + .25 * tc.g ); alb *= 1. - .45 * smoothstep( .55, .8, tc.b ); alb *= mix( .16, 1., smoothstep( .42 + .1 * tc.g, .62, haut ) ); ru = mix( ru, .5, .3 );
      ${MOUSSE('smoothstep( .75, 1.1, nG.y * .8 + tc.g * .55 ) * .8', .09)}`),
    noir: matiere('noir', T, { map: 'bois', relief: '1.', reflet: '.5' }, `vec4 tc = texture2D( taches, vec2( vW.x + vW.z, vW.y ) * .31 ); alb = vec3( .030, .027, .024 ) * ( .5 + 4. * dot( alb, vec3( .33 ) ) ); ru = .55; ${MOUSSE('smoothstep( .62, 1.05, nG.y * .8 + tc.g * .55 )', .03)}`),
    // guerrier : lames laquées et lacées ; mailles du cuissard ; tout le reste, dont la teinte, la rugosité et le métal sont portés par le modèle
    laque: matiere('laque', T, { map: 'laque', relief: '1.', reflet: '1.5', lisere: '.30', teinte: true, occ: true, side: THREE.DoubleSide }, `vec4 tc = texture2D( taches, vec2( uv.x * .031 + vW.y * .8, uv.x * .017 - vW.y * .5 ) ); alb *= mix( .70, 1.45, tc.r ); ru = clamp( ru + ( tc.g - .5 ) * .20, .1, 1. );`),
    mailles: matiere('mailles', T, { map: 'mailles', relief: '1.', reflet: '1.1', lisere: '.34', teinte: true, occ: true, side: THREE.DoubleSide }, `vec4 tc = texture2D( taches, uv * .043 ); alb *= mix( .75, 1.35, tc.r );`),
    uni: matiere('uni', T, { map: 'pierre', reflet: '( 1.6 + 1.9 * step( .9, met ) )', lisere: '.50', teinte: true, att: true, occ: true, side: THREE.DoubleSide }, `vec4 tc = texture2D( taches, uv * 1.9 + .13 ), tf = texture2D( taches, uv.yx * 11. ); float met = vAtt.y; alb = vColor.rgb * vColor.rgb; ru = vAtt.x; plat = vAtt.z; rel = texture2D( normalMap, uv * 4.5 );
      alb *= mix( .68, 1.36, tc.r ) * mix( .84, 1.16, tf.g ); alb = mix( alb, vec3( .080, .034, .016 ), .55 * smoothstep( .56, .80, tc.g ) * step( .4, met ) * step( met, .9 ) ); ru = clamp( ru + ( tc.g - .5 ) * .26 + ( tf.r - .5 ) * .12, .10, 1. );
      float boue = smoothstep( .36, .02, haut + ( tc.r - .5 ) * .20 ); alb = mix( alb, vec3( .046, .040, .026 ) * mix( .7, 1.3, tf.b ), boue * .62 ); ru = mix( ru, .88, boue * .6 ); met *= 1. - boue * .7;`),
  }; }
