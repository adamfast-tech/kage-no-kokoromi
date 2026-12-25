import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = i => document.getElementById(i), TEST = window.__TEST;
// id, terme anglais, nom, effet, coût GPU estimé
const T = [
 ['bruit','procedural noise','Bruit procédural','Usure, mousse, grain : plus aucune surface unie.','faible (calculé une fois)'],
 ['normal','normal mapping','Normal map','Joints, fissures, trame du tissu, sans géométrie en plus.','faible'],
 ['rugo','roughness map','Roughness map','Pierre mate, zones mouillées brillantes sur la même dalle.','faible'],
 ['ao','ambient occlusion','Occlusion ambiante','Assombrit les creux et pose les objets au sol.','moyen'],
 ['ombre','soft directional shadows','Ombres douces','Ombres du soleil aux bords adoucis.','moyen'],
 ['sss','subsurface scattering','Translucidité','Feuilles, herbe et papier traversés par la lumière.','faible (version simplifiée)'],
 ['reflet','planar reflection','Réflexion planaire','Bassin et flaques reflètent la scène.','élevé (scène rendue deux fois)'],
 ['caust','water caustics','Caustiques','Mailles de lumière au fond du bassin.','faible'],
 ['rim','fresnel rim light','Liseré de Fresnel','Détache la silhouette du décor.','très faible'],
 ['brume','volumetric fog','Brouillard volumétrique','Brume au sol et rayons coupés par les objets.','élevé'],
 ['bloom','emissive bloom','Bloom','Halo autour du soleil et des lanternes.','moyen'],
 ['aces','ACES filmic tone mapping','ACES','Contraste de cinéma, hautes lumières non brûlées.','très faible'],
 ['ibl','image-based lighting','Lumière du ciel (IBL)','Absent du post : le ciel éclaire et se reflète partout.','faible']];
const on = Object.fromEntries(T.map(t => [t[0], true]));

// ---------- textures : bruit calculé une seule fois ----------
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const H = new Float32Array(65536).map(() => rnd());
const h2 = (x, y, s) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n, mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function vn(x, y, px, py, s) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u*u*(3-2*u); v = v*v*(3-2*v);
  const a = mod(i,px), b = mod(i+1,px), c = mod(j,py), d = mod(j+1,py);
  return mix(mix(h2(a,c,s), h2(b,c,s), u), mix(h2(a,d,s), h2(b,d,s), u), v); }
function fbm(u, v, fx, fy, o, s) { let r = 0, a = .5; for (let k = 0; k < o; k++) { r += a * vn(u*fx, v*fy, fx, fy, s+k); fx *= 2; fy *= 2; a *= .5; } return r / (1 - Math.pow(.5, o)); }
function cell(u, v, n, s) { const x = u*n, y = v*n, i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
  for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const p = mod(i+a,n), q = mod(j+b,n);
    const d = Math.hypot(i+a+.15+.7*h2(p,q,s)-x, j+b+.15+.7*h2(p,q,s+5)-y);
    if (d < f1) { f2 = f1; f1 = d; id = h2(p,q,s+9); } else if (d < f2) f2 = d; } return [f1, f2, id]; }
// f(u,v) -> [hauteur, r, g, b, rugosité]
function tex(n, force, f) { const N = n*n, h = new Float32Array(N), c = new Uint8Array(N*4), r = new Uint8Array(N*4), m = new Uint8Array(N*4);
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) { const t = f(x/n, y/n), q = k*4; h[k] = t[0];
    c[q] = t[1]*255; c[q+1] = t[2]*255; c[q+2] = t[3]*255; c[q+3] = 255; r[q] = 255; r[q+1] = Math.min(1,t[4])*255; r[q+2] = 0; r[q+3] = 255; }
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) { const q = k*4;
    const dx = (h[y*n+(x+1)%n] - h[y*n+(x+n-1)%n]) * force * n/512, dy = (h[((y+1)%n)*n+x] - h[((y+n-1)%n)*n+x]) * force * n/512, l = 1/Math.hypot(dx,dy,1);
    m[q] = (-dx*l*.5+.5)*255; m[q+1] = (-dy*l*.5+.5)*255; m[q+2] = (l*.5+.5)*255; m[q+3] = 255; }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(c, 1), normalMap: mk(m), roughnessMap: mk(r) }; }

const flaque = (u, v) => ss(.50, .60, fbm(u, v, 3, 3, 4, 40));
const TX = {
 dalle: () => tex(1024, 7, (u, v) => { const w = .012*(fbm(u,v,8,8,3,3)-.5), [a,b,id] = cell(u+w, v+w, 5, 1), j = ss(.03,.13,b-a), g = fbm(u,v,24,24,4,11), G = fbm(u,v,4,4,4,17), wet = flaque(u,v);
   const s = (.30+.16*id+.22*(g-.5)+.12*(G-.5)) * mix(1,.5,wet), mo = (1-j)*.9 + ss(.62,.75,G)*.5;
   return [j*(.75+.25*id)*(1-.55*wet)+g*.16*(1-wet), mix(s*1.06,.13,mo), mix(s,.17,mo), mix(s*.92,.06,mo), mix(mix(.62+.3*g,.95,mo), .24, wet*.95)]; }),
 terre: () => tex(512, 3.5, (u, v) => { const [a,b,id] = cell(u,v,22,2), g = fbm(u,v,12,12,5,5), G = fbm(u,v,3,3,3,8), p = ss(.05,.3,b-a), mo = ss(.4,.65,G);
   const s = .14+.12*id*p+.1*g; return [p*.35*(1-mo)+g*.7, mix(s*1.15,.10+.08*g,mo), mix(s,.15+.1*g,mo), mix(s*.8,.05,mo), .9]; }),
 laque: () => tex(512, 3, (u, v) => { const g = fbm(u,v,48,3,4,21), G = fbm(u,v,5,4,4,25), us = ss(.60,.72,G+.25*(g-.5)), f = ss(.72,.8,fbm(u,v,64,2,2,29));
   return [(1-us)*.35+g*.3-f*.25, mix(.62+.12*(g-.5),.20+.12*g,us)*(1-.5*f), mix(.115+.04*g,.14+.08*g,us)*(1-.5*f), mix(.05,.10+.05*g,us)*(1-.5*f), mix(.30+.25*g,.88,us)]; }),
 noir: () => tex(256, 2, (u, v) => { const g = fbm(u,v,32,4,4,31); return [g*.4, .05+.04*g, .045+.035*g, .05+.03*g, .35+.4*g]; }),
 granit: () => tex(512, 5, (u, v) => { const g = fbm(u,v,64,64,3,51), G = fbm(u,v,5,5,5,55), sp = h2(u*512|0, v*512|0, 3), mo = ss(.52,.68,G);
   const s = .30+.22*(g-.5)+.08*(sp-.5)+.2*(G-.5); return [g*.5+G*.6, mix(s,.17+.06*g,mo), mix(s*.98,.21+.07*g,mo), mix(s*.93,.08,mo), .8+.15*mo]; }),
 tissu: () => tex(512, 3.5, (u, v) => { const w = .5+.5*Math.sin(u*Math.PI*96)*Math.sin(v*Math.PI*96), G = fbm(u,v,4,4,5,61), us = ss(.5,.72,G), pli = fbm(u+.1*G,v,7,3,4,66);
   return [w*.10+G*.8+pli*3.2, .085+.07*us+.04*w, .105+.07*us+.04*w, .19+.05*us+.05*w, .86+.12*us]; }),
 paille: () => tex(512, 4, (u, v) => { const g = fbm(u,v,128,3,3,71), G = fbm(u,v,6,6,4,75), r = .5+.5*Math.sin(v*Math.PI*36); return [g*.7+r*.3, (.42+.25*g)*(.6+.5*G), (.31+.2*g)*(.6+.5*G), (.16+.1*g)*(.6+.5*G), .8]; }),
 corde: () => tex(256, 4, (u, v) => { const r = .5+.5*Math.sin((u*12+v*2)*Math.PI*2), g = fbm(u,v,48,8,3,81); return [r*.8+g*.3, .55*(.5+.5*r)+.1*g, .43*(.5+.5*r)+.08*g, .24*(.5+.5*r), .9]; }) };

// ---------- matériaux ----------
const sunDir = new THREE.Vector3(-.36, .235, -1).normalize(), SUN = new THREE.Color(1, .56, .27);
const G = { uSun: {value: new THREE.Vector3()}, uSunC: {value: SUN}, uT: {value: 0}, uSSS: {value: 1}, uRim: {value: 1}, uCau: {value: 1} };
const mats = [];
const WORLEY = `vec2 hh(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float net(vec2 p,float t){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y);vec2 o=.5+.42*sin(t+6.283*hh(i+g));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return exp(-9.*(b-a));}`;
function M(name, flat, o = {}) { const t = name ? TX[name]() : {}, m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, ...o.p });
  m.userData = { t, flat: new THREE.Color(flat), rough: o.rough ?? .8, ns: o.ns ?? 1 }; m.defines = { ...(o.sss && {SSS: o.sss}), ...(o.rim && {RIM: o.rim}), ...(o.cau && {CAU: 1}), ...(o.lampe && {LAMPE: 1}) };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, G);
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wp0=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wp0=instanceMatrix*wp0;
      #endif
      vWP=(modelMatrix*wp0).xyz;`);
    s.fragmentShader = 'varying vec3 vWP;uniform vec3 uSun,uSunC;uniform float uT,uSSS,uRim,uCau;\n' + WORLEY + '\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 V=normalize(vViewPosition); float back=pow(max(dot(-V,uSun),0.),3.); float nv=clamp(abs(dot(normal,V)),0.,1.);
      #ifdef SSS
        totalEmissiveRadiance+=diffuseColor.rgb*uSunC*uSSS*float(SSS)*(back*.95+.10);
      #endif
      #ifdef RIM
        totalEmissiveRadiance+=uSunC*uRim*float(RIM)*pow(1.-nv,3.5)*smoothstep(-.5,.5,dot(normal,uSun)+.25);
      #endif
      #ifdef LAMPE
        totalEmissiveRadiance*=mix(1.,.25+1.5*pow(nv,1.6),uSSS);
      #endif
      #ifdef CAU
        vec2 q=vWP.xz*2.6+vWP.y*1.4; q+=.18*sin(q.yx*2.3+uT*.7);
        totalEmissiveRadiance+=vec3(1.,.82,.6)*uCau*(net(q,uT*.9)*net(q*1.37+3.,uT*1.1)*1.7+.12*net(q*.8,uT*.6))*.55;
      #endif
      }`); };
  mats.push(m); return m; }

// ---------- géométrie ----------
const scene = new THREE.Scene(), solid = [];
const uv = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i)*a, u.getY(i)*b); return g; };
const add = (g, m, x=0, y=0, z=0, p=scene, cast=true) => { const o = new THREE.Mesh(g, m); o.position.set(x,y,z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
const cyl = (a, b, h, n=32, k=1) => uv(new THREE.CylinderGeometry(a, b, h, n, k), Math.max(1,Math.round(b*6)), h*.7);
function box(w, h, d, bend=0, seg=1) { const g = new THREE.BoxGeometry(w,h,d,seg,1,1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i)+bend*p.getX(i)**2);
  const n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)) > .5; u.setXY(i, (ax ? p.getZ(i) : p.getY(i)+p.getZ(i))*1.1, (ax ? p.getY(i) : p.getX(i))*.5); }
  g.computeVertexNormals(); return g; }
let sun, hemi, refl, mask, scarf, pluie;
const POND = [1.25, 3.55, -1.4, 2.6];   // x0 x1 z0 z1
function build() {
  const dalle = M('dalle', 0x77736c), terre = M('terre', 0x55603a), laque = M('laque', 0xb0321c, {rough:.5}), noir = M('noir', 0x1c1a1c, {rough:.5}), granit = M('granit', 0x85837c), tissu = M('tissu', 0x2a3150, {rim:1.5, p:{side:THREE.DoubleSide}}),
    paille = M('paille', 0xa98a4e, {rim:1.1, p:{side:THREE.DoubleSide}}), corde = M('corde', 0xb59a62), fond = M('granit', 0x4f6f68, {cau:1}), papier = M(null, 0xf3ead8, {sss:.5, p:{side:THREE.DoubleSide}}),
    feuille = M(null, 0xa8280f, {sss:1.15, p:{side:THREE.DoubleSide}}), herbe = M(null, 0x55692a, {sss:.7, p:{side:THREE.DoubleSide}}), ecorce = M('noir', 0x3a2c25, {ns:2}), rouge = M(null, 0xa01c14, {rim:1, sss:.5, p:{side:THREE.DoubleSide}}),
    lampe = M(null, 0xf0c890, {lampe:1, p:{emissive:0xff8a35, emissiveIntensity:3.2}}), coeur = M(null, 0xffc070, {p:{emissive:0xff8a30, emissiveIntensity:9}});
  fond.color.set(0x7fb0a4); ecorce.color.set(0xffd0b0);
  // sol, percé par le bassin
  const sol = (x0,x1,z0,z1,m,s) => { const g = new THREE.PlaneGeometry(x1-x0, z1-z0).rotateX(-Math.PI/2).translate((x0+x1)/2, 0, (z0+z1)/2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, p.getX(i)/s, -p.getZ(i)/s); add(g, m, 0, 0, 0, scene, false); };
  const [a,b,c,d] = POND; sol(-1.25,1.25,-30,9,dalle,3.2); sol(-30,-1.25,-30,9,terre,2); sol(b,30,-30,9,terre,2); sol(a,b,-30,c,terre,2); sol(a,b,d,9,terre,2);
  const pw = b-a, pd = d-c, cx = (a+b)/2, cz = (c+d)/2, B = new THREE.BoxGeometry(pw, .55, pd); B.scale(-1,1,1); { const i = B.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k+1]; i[k+1] = t; } }
  { const p = B.attributes.position; const idx = Array.from(B.index.array), out = []; for (let k = 0; k < idx.length; k += 3) { const s = [0,1,2].map(q => p.getY(idx[k+q])); if (!s.every(y => y > .2)) out.push(idx[k], idx[k+1], idx[k+2]); } B.setIndex(out); B.computeVertexNormals(); uv(B, 2, 2); fond.side = THREE.DoubleSide; }
  add(B, fond, cx, -.275, cz, scene, false);
  for (const [w,dd,x,z] of [[pw+.5,.26,cx,c-.12],[pw+.5,.26,cx,d+.12],[.26,pd,a-.12,cz],[.26,pd,b+.12,cz]]) add(box(w,.2,dd), granit, x, .05, z);
  for (let k = 0; k < 9; k++) { const s = .07+rnd()*.13, g = new THREE.IcosahedronGeometry(s, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1+.25*(vn(p.getX(i)*9+20,p.getY(i)*9+20,64,64,k)-.5)*2; p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*.6,p.getZ(i)*f); } g.computeVertexNormals(); add(g, k%2?fond:granit, a+.2+rnd()*(pw-.4), -.5, c+.2+rnd()*(pd-.4)); }
  // torii
  const to = new THREE.Group(); to.position.z = -7.5; scene.add(to);
  for (const s of [-1,1]) { const p = add(cyl(.17,.2,3.9), laque, s*1.75, 1.95, 0, to); p.rotation.z = s*.03; add(cyl(.27,.3,.34), noir, s*1.82, .17, 0, to); }
  add(box(4.5,.26,.2), laque, 0, 2.95, 0, to); add(box(.34,.62,.16), noir, 0, 3.38, 0, to);
  add(box(5.1,.24,.32,.022,24), laque, 0, 3.8, 0, to); add(box(5.6,.2,.46,.026,24), noir, 0, 4.0, 0, to);
  class Co extends THREE.Curve { getPoint(t) { const x = (t-.5)*3.4; return new THREE.Vector3(x, 2.55+.12*x*x*.9, .12); } }
  add(uv(new THREE.TubeGeometry(new Co, 60, .065, 12), 4, 1), corde, 0, 0, 0, to);
  for (const x of [-1.05,-.35,.35,1.05]) { const s = new THREE.Shape([[0,0],[.13,0],[.13,-.15],[.2,-.15],[.2,-.3],[.27,-.3],[.27,-.47],[.14,-.44],[.14,-.27],[.07,-.27],[.07,-.13],[0,-.13]].map(q => new THREE.Vector2(...q))); add(new THREE.ShapeGeometry(s), papier, x-.12, 2.54+.1*x*x, .16, to); }
  for (const s of [-1,1]) { const pts = []; for (let i = 0; i <= 48; i++) { const t = i/48, r = Math.sin(Math.PI*(.12+.76*t))*.2+.008*Math.sin(t*Math.PI*22); pts.push(new THREE.Vector2(r, (t-.5)*.5)); } add(new THREE.LatheGeometry(pts, 40), lampe, s*1.25, 2.42, .05, to); for (const y of [-.27,.27]) add(cyl(.09,.09,.05), noir, s*1.25, 2.42+y, .05, to); }
  // lanternes de pierre
  for (const [x,z] of [[-2.1,-3.6],[2.2,-3.9]]) { const g = new THREE.Group(); g.position.set(x,0,z); g.rotation.y = .3*x; scene.add(g);
    add(cyl(.3,.36,.18,6), granit,0,.09,0,g); add(cyl(.12,.16,.75,24,6), granit,0,.55,0,g); add(cyl(.3,.17,.16,6), granit,0,1.0,0,g); add(cyl(.15,.15,.26,24), coeur,0,1.21,0,g,false);
    for (let k = 0; k < 6; k++) { const q = k*Math.PI/3; add(box(.055,.28,.055), granit, Math.sin(q)*.2,1.22,Math.cos(q)*.2,g); }
    const r = [[.0,.3],[.06,.29],[.1,.2],[.2,.12],[.33,.06],[.4,.05],[.4,.0],[.2,-.01],[0,-.01]].reverse().map(q => new THREE.Vector2(...q)); add(uv(new THREE.LatheGeometry(r,6),3,1), granit,0,1.37,0,g); add(new THREE.SphereGeometry(.075,24,16).scale(1,1.3,1), granit,0,1.72,0,g);
    const l = new THREE.PointLight(0xff8a3a, 3.2, 6, 2); l.position.set(0,1.22,.42); g.add(l); }
  // rônin de dos : chapeau et cape cachent l'anatomie
  const ro = new THREE.Group(); ro.position.set(-.15,0,-1.9); ro.rotation.y = .12; scene.add(ro);
  const drap = (y0, y1, prof, n, amp, sx, sz, vent=0) => { const g = new THREE.PlaneGeometry(1,1,128,40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = .5-p.getY(i), q = (p.getX(i)+1)*Math.PI*2; const f = Math.sin(q*n+3*Math.sin(q*2)+t*.8)*.5+Math.sin(q*(n*2+1)+t*2.5+Math.sin(q*3)*2)*.3+.35*(vn(q*4+9,t*5,64,64,95)-.5); const r = prof(t)*(1+amp*t*f);
      p.setXYZ(i, Math.sin(q)*r*sx + vent*t*t, mix(y0,y1,t)+.02*t*f, Math.cos(q)*r*sz+vent*.4*t*t); } g.computeVertexNormals(); return uv(g, 4, 3); };
  add(drap(1.5,.52,t => .1+.21*Math.pow(ss(0,.22,t),.7)+.15*t, 7, .2, 1.08, .8, .13), tissu,0,0,0,ro);
  for (const s of [-1,1]) { add(drap(.9,.1,t => .12+.07*t, 6, .22, 1, 1.15), noir, s*.13,0,s*.06,ro); add(box(.11,.05,.27), paille, s*.13,.03,s*.06-.03,ro); }
  add(uv(new THREE.LatheGeometry([[.4,0],[.385,.012],[.27,.085],[.15,.155],[.05,.2],[.001,.215]].map(q => new THREE.Vector2(...q)),64),3,1), paille,0,1.585,0,ro).rotation.set(.07,0,.03);
  add(new THREE.SphereGeometry(.105,32,24).scale(.95,1.15,1), noir,0,1.6,0,ro); add(cyl(.06,.075,.16), noir,0,1.47,0,ro);
  class Ka extends THREE.Curve { getPoint(t) { return new THREE.Vector3(-.22-.34*t, 1.0-.3*t+.06*Math.sin(t*Math.PI), -.12+.72*t); } }
  add(new THREE.TubeGeometry(new Ka,40,.02,12), noir,0,0,0,ro);
  scarf = add(new THREE.PlaneGeometry(1,1,40,4), rouge,0,0,0,ro); scarf.frustumCulled = false; add(new THREE.TorusGeometry(.105,.04,12,32).rotateX(Math.PI/2), rouge,0,1.49,0,ro); wind(0);
  // érable
  const pts = [[-3.3,0,-3.2],[-3.2,.9,-3.1],[-2.9,1.8,-3.3],[-2.5,2.7,-3.0],[-1.7,3.3,-2.6]], br = [[pts,.17],[[[-2.95,1.7,-3.3],[-3.5,2.6,-3.7],[-4.2,3.3,-3.8]],.09],[[[-2.6,2.5,-3.05],[-2.7,3.3,-3.4],[-2.4,4,-3.9]],.08],[[[-2.5,2.7,-3],[-1.6,2.95,-3.4],[-.8,3.25,-3.7]],.06],[[[-1.7,3.3,-2.6],[-1.1,3.45,-2.2],[-.5,3.3,-1.9]],.04]], ends = [];
  for (const [p,r] of br) { const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(c,32,r,12), P = g.attributes.position; for (let i = 0; i <= 32; i++) { const o = c.getPointAt(i/32), k = 1-.75*i/32; for (let j = 0; j <= 12; j++) { const q = i*13+j; P.setXYZ(q, o.x+(P.getX(q)-o.x)*k, o.y+(P.getY(q)-o.y)*k, o.z+(P.getZ(q)-o.z)*k); } if (i > 11) ends.push([o,i/32]); } g.computeVertexNormals(); add(uv(g,5,1), ecorce); }
  const lob = [[180,.16],[140,.42],[118,.24],[92,.74],[70,.30],[47,.92],[24,.34],[0,1.05],[-24,.34],[-47,.92],[-70,.30],[-92,.74],[-118,.24],[-140,.42]], sh = lob.map(([d,q]) => new THREE.Vector2(Math.sin(d*Math.PI/180)*q, Math.cos(d*Math.PI/180)*q)), leaf = new THREE.ShapeGeometry(new THREE.Shape(sh)).scale(.05,.05,.05);
  const NL = 6500, L = new THREE.InstancedMesh(leaf, feuille, NL), O = new THREE.Object3D(), C = new THREE.Color(); L.castShadow = true; L.receiveShadow = true;
  for (let i = 0; i < NL; i++) { const [o,t] = ends[rnd()*ends.length|0], r = .25+.45*t; O.position.set(o.x+(rnd()+rnd()-1)*r*1.3, o.y+(rnd()+rnd()-1)*r*.55+.05, o.z+(rnd()+rnd()-1)*r*1.3); O.rotation.set(-1.2+rnd()*1.6, rnd()*6.3, rnd()*6.3); O.scale.setScalar(.7+rnd()*.7); O.updateMatrix(); L.setMatrixAt(i,O.matrix); L.setColorAt(i, C.setHSL(.005+.05*rnd(), .88, .30+.20*rnd())); } scene.add(L); feuille.userData.varie = 1;
  const nS = 420, S = new THREE.InstancedMesh(leaf, feuille, nS); S.receiveShadow = true; for (let i = 0; i < nS; i++) { let x, z; do { x = -2.6+(rnd()+rnd()-1)*3.4; z = -2.8+(rnd()+rnd()-1)*5; } while (x > a-.3); O.position.set(x,.012+rnd()*.01,z); O.rotation.set(-Math.PI/2+(rnd()-.5)*.5,(rnd()-.5)*.5,rnd()*6.3); O.scale.setScalar(.8+rnd()*.6); O.updateMatrix(); S.setMatrixAt(i,O.matrix); S.setColorAt(i, C.setHSL(.01+.06*rnd(),.75,.3+.18*rnd())); } scene.add(S);
  pluie = new THREE.InstancedMesh(leaf, feuille, 26); pluie.frustumCulled = false; for (let i = 0; i < 26; i++) pluie.setColorAt(i, C.setHSL(.03,.85,.5)); scene.add(pluie);
  // herbe
  const bl = new THREE.PlaneGeometry(.010,1,1,4).translate(0,.5,0), bp = bl.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setXYZ(i, bp.getX(i)*(1-y*.92), y, .22*y*y); } bl.computeVertexNormals();
  const NG = 16000, gr = new THREE.InstancedMesh(bl, herbe, NG); gr.receiveShadow = true; for (let i = 0; i < NG; i++) { let x, z, d; do { x = (rnd()-.5)*13; z = 3-rnd()*13; d = vn(x*.9+30,z*.9+30,64,64,90); } while ((x > -1.36 && x < 1.36) || (x > a-.3 && x < b+.3 && z > c-.3 && z < d+.3 && z < POND[3]+.3) || d < .38); O.position.set(x,0,z); O.rotation.set((rnd()-.5)*.5,rnd()*6.3,(rnd()-.5)*.5); O.scale.set(1,(.05+.26*rnd()*d),1).multiplyScalar(1); O.updateMatrix(); gr.setMatrixAt(i,O.matrix); gr.setColorAt(i, C.setHSL(.19+.09*rnd(),.42,.10+.13*rnd())); } scene.add(gr); herbe.userData.varie = 1;
  // cèdres dans la brume
  const ced = []; for (let k = 0; k < 9; k++) { const c = new THREE.ConeGeometry(1.25*(1-k*.095), 1.7, 14, 1, true).toNonIndexed(), p = c.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const q = Math.atan2(p.getX(i),p.getZ(i)), f = 1+.6*(h2(Math.round(q*7),k,4)-.5)*2; p.setXYZ(i,p.getX(i)*f,p.getY(i)-.35*h2(Math.round(q*7),k,6),p.getZ(i)*f); } c.translate(0,2.2+k*.95,0); ced.push(c); } ced.push(new THREE.CylinderGeometry(.13,.2,2.6,10).toNonIndexed().translate(0,1.3,0));
  const cg = mergeGeometries(ced); cg.computeVertexNormals(); const NC = 46, ce = new THREE.InstancedMesh(cg, M(null,0x1f2b22,{rough:1,p:{side:THREE.DoubleSide}}), NC); for (let i = 0; i < NC; i++) { const s = i%2?1:-1; O.position.set(s*(4.5+rnd()*17), 0, -18-rnd()*20); O.rotation.set(0,rnd()*6,0); O.scale.setScalar(.7+.6*rnd()); O.updateMatrix(); ce.setMatrixAt(i,O.matrix); } scene.add(ce);
  // lumières
  sun = new THREE.DirectionalLight(SUN, 5); sun.position.copy(sunDir).multiplyScalar(20).add(new THREE.Vector3(0,0,-3)); sun.target.position.set(0,0,-3); sun.castShadow = true; const q = sun.shadow.camera; q.left = -8; q.right = 8; q.top = 7; q.bottom = -5; q.near = 1; q.far = 42; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 4; scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight(0xb9a6c8, 0x4a3a30, .9); scene.add(hemi);
  // masque d'eau : flaques + bassin, un seul plan de réflexion
  const n = 512, D = new Uint8Array(n*n*4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = -1.25+4.8*(x+.5)/n, Z = -10+12.6*(1-(y+.5)/n), k = (y*n+x)*4; let v = 0; if (X < 1.25) { const w = flaque(mod(X/3.2,1), mod(-Z/3.2,1)); v = w*ss(1.25,1.0,Math.abs(X)); } else if (Z > c) v = 1; D[k] = v*255; D[k+1] = X > 1.25 ? 255 : 0; D[k+3] = 255; }
  mask = new THREE.DataTexture(D,n,n); mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
  refl = new Reflector(new THREE.PlaneGeometry(4.8,12.6), { textureWidth: 768, textureHeight: 768, clipBias: .003, multisample: 0, shader: { name:'Eau', uniforms: { color:{value:null}, tDiffuse:{value:null}, textureMatrix:{value:null}, uMask:{value:null}, uT:{value:0} },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vU;varying vec2 vM;varying vec3 vW;void main(){vM=uv;vU=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse,uMask;uniform float uT;varying vec4 vU;varying vec2 vM;varying vec3 vW;void main(){vec4 m=texture2D(uMask,vM);if(m.r<.02)discard;vec2 p=vW.xz;
      vec2 r=vec2(sin(p.x*9.+p.y*5.+uT*1.3)+sin(p.y*17.-uT*1.9+p.x*4.),sin(p.y*11.-p.x*6.+uT*1.1)+sin(p.x*19.+uT*1.7))*.5; r*=mix(.0025,.012,m.g);
      vec3 V=normalize(cameraPosition-vW);float f=.04+.96*pow(1.-max(V.y,0.),4.);vec4 u=vU;u.xy+=r*u.w;vec3 c=min(texture2DProj(tDiffuse,u).rgb,vec3(1.6));gl_FragColor=vec4(c*mix(1.,.92,m.g),m.r*clamp(f*1.35,0.,.96));}` } });
  refl.material.transparent = true; refl.material.depthWrite = false; refl.material.uniforms.uMask.value = mask; refl.rotation.x = -Math.PI/2; refl.position.set(1.15,.006,-3.7); scene.add(refl);
}
function wind(t) { const p = scarf.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = (i%41)/40, b = Math.floor(i/41)/4-.5; p.setXYZ(i, .07+a*.72, 1.48+b*.13*(1-.35*a)-.16*a*a+.05*a*Math.sin(a*7-t*3.1), .1+.22*a+.08*a*Math.sin(a*6-t*2.6+b)); } p.needsUpdate = true; scarf.geometry.computeVertexNormals(); }
const fO = new THREE.Object3D(); function fall(t) { for (let i = 0; i < 26; i++) { const a = H[i*7], b = H[i*7+1], c = H[i*7+2], k = (t*(.045+.04*a)+b)%1; fO.position.set(-3+5*c+k*1.4+.25*Math.sin(t*1.3+i), 3.3*(1-k), -4.5+5.5*a+.2*Math.cos(t+i)); fO.rotation.set(t*1.4+i,t+i*2,i); fO.scale.setScalar(.9); fO.updateMatrix(); pluie.setMatrixAt(i,fO.matrix); } pluie.instanceMatrix.needsUpdate = true; }

// ---------- ciel ----------
const N3 = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.03)*.25+n3(p*4.1)*.125+n3(p*8.3)*.0625;}`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(80,48,32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { S: {value: sunDir} }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 S;${N3} void main(){vec3 D=normalize(d);float y=max(D.y,0.),s=max(dot(D,S),0.);
   vec3 c=mix(vec3(.95,.40,.17),vec3(.42,.24,.33),smoothstep(0.,.28,y));c=mix(c,vec3(.10,.12,.24),smoothstep(.2,.85,y));
   float cl=smoothstep(.42,.72,f3(vec3(D.xz/(y+.12)*vec2(.9,2.2),1.)));c=mix(c,mix(vec3(.30,.17,.24),vec3(1.5,.62,.25),pow(s,5.)),cl*.75*smoothstep(.02,.15,y));
   c+=vec3(1.,.45,.16)*(pow(s,6.)*.55+pow(s,60.)*1.2)+vec3(1.,.75,.45)*smoothstep(.9991,.9995,s)*9.;
   float a=atan(D.x,-D.z);for(int i=0;i<3;i++){float k=float(i);float r=.155-.045*k+.09*(f3(vec3(a*(3.+2.*k)+k*7.,k,2.))-.45)+.012*n3(vec3(a*60.,k,1.));vec3 m=mix(vec3(.60,.29,.21),vec3(.16,.10,.13),k/2.)+vec3(.5,.2,.06)*pow(s,8.)*(1.-k*.35);c=mix(c,m,smoothstep(.004,-.004,D.y-r));}
   gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -1;

// ---------- post-traitement ----------
const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', PP = { tD: {value: null}, tL: {value: null}, iP: {value: new THREE.Matrix4()}, iV: {value: new THREE.Matrix4()}, P: {value: new THREE.Matrix4()}, LM: {value: new THREE.Matrix4()}, C: {value: new THREE.Vector3()}, S: {value: sunDir}, R: {value: new THREE.Vector2()}, uT: {value: 0}, uSh: {value: 1} };
const POS = 'uniform sampler2D tD;uniform mat4 iP;vec3 vp(vec2 q){vec4 p=iP*vec4(vec3(q,texture2D(tD,q).r)*2.-1.,1.);return p.xyz/p.w;}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
const qAO = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: PP, vertexShader: V, fragmentShader: `varying vec2 u;uniform mat4 P;uniform vec2 R;${POS}
  void main(){if(texture2D(tD,u).r>.99999){gl_FragColor=vec4(1.);return;}vec3 p=vp(u);vec2 e=1./R;vec3 x1=vp(u+vec2(e.x,0.))-p,x2=p-vp(u-vec2(e.x,0.)),y1=vp(u+vec2(0.,e.y))-p,y2=p-vp(u-vec2(0.,e.y));
  vec3 n=normalize(cross(abs(x1.z)<abs(x2.z)?x1:x2,abs(y1.z)<abs(y2.z)?y1:y2));float rad=.42,s=0.,j=ign(gl_FragCoord.xy)*6.283;vec2 k=vec2(P[0][0],P[1][1])*.5*rad/-p.z;
  for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=j+float(i)*2.39996;vec3 v=vp(u+vec2(cos(a),sin(a))*k*sqrt(f))-p;float d=dot(v,v);s+=max(dot(n,v)/sqrt(d+1e-5)-.12,0.)*max(1.-d/(rad*rad),0.);}
  gl_FragColor=vec4(vec3(pow(clamp(1.-s/14.*4.2,0.,1.),1.5)),1.);}` }));
const qFog = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: PP, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D tL;uniform mat4 iV,LM;uniform vec3 C,S;uniform float uT,uSh;${POS}${N3}
  void main(){vec3 w=(iV*vec4(vp(u),1.)).xyz,d=w-C;float L=min(length(d),45.);d=normalize(d);float st=L/24.,t=st*ign(gl_FragCoord.xy),g=.76,c=dot(d,S),ph=(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.028+.035;vec3 a=vec3(0.);float T=1.;
  for(int i=0;i<24;i++){vec3 p=C+d*t;float n=n3(p*vec3(.55,1.1,.55)+vec3(uT*.12,0.,uT*.05));float r=(.007+.10*exp(-max(p.y,0.)*1.7)*(.25+1.5*n))*smoothstep(.5,5.,t);vec4 q=LM*vec4(p,1.);vec3 l=q.xyz*.5+.5;float v=1.;if(all(greaterThan(l,vec3(0.)))&&all(lessThan(l,vec3(1.))))v=step(l.z-.004,texture2D(tL,l.xy).r);v=mix(1.,v,uSh);
   vec3 s=vec3(1.,.50,.22)*ph*2.3*v+vec3(.16,.11,.15)*.55;float e=exp(-r*st);a+=T*(1.-e)*s;T*=e;t+=st;}gl_FragColor=vec4(a,T);}` }));
const qMix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { c:{value:null}, a:{value:null}, f:{value:null}, tD: PP.tD, H:{value:new THREE.Vector2()}, k:{value:new THREE.Vector2(1,1)} }, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D c,a,f,tD;uniform vec2 H,k;
  void main(){vec3 o=texture2D(c,u).rgb;float z=1./(1.0001-texture2D(tD,u).r),s=0.,W=0.;vec4 F=vec4(0.);for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=u+(vec2(x,y)+.5)/H;float w=exp(-abs(1./(1.0001-texture2D(tD,q).r)-z)/z*40.)+1e-4;s+=texture2D(a,q).r*w;F+=texture2D(f,q)*w;W+=w;}
  s/=W;F/=W;float l=dot(o,vec3(.3,.6,.1));o*=mix(1.,mix(s,1.,smoothstep(1.5,5.,l)),k.x);o=mix(o,o*F.a+F.rgb,k.y);gl_FragColor=vec4(o,1.);}` }));

let R, cam, rtS, rtA, rtF, rtC, bloom, out, env, lcam, rtL, DPR = 1, W = 0, Hh = 0;
const yaw = { v: 0, t: 0 }, hf = { type: THREE.HalfFloatType, depthBuffer: false };
function init() {
  R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TEST }); $('vue').prepend(R.domElement); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMappingExposure = .95;
  cam = new THREE.PerspectiveCamera(42, 1, .1, 200); build();
  const es = new THREE.Scene(); es.add(sky); env = new THREE.PMREMGenerator(R).fromScene(es, .02).texture; scene.add(sky);
  // profondeur vue du soleil, pour couper les rayons dans la brume
  lcam = sun.shadow.camera.clone(); lcam.position.copy(sun.position); lcam.lookAt(sun.target.position); lcam.updateMatrixWorld(); lcam.updateProjectionMatrix(); rtL = new THREE.WebGLRenderTarget(1024,1024); rtL.depthTexture = new THREE.DepthTexture(1024,1024); const v = [refl.visible, sky.visible, pluie.visible]; refl.visible = sky.visible = pluie.visible = false; R.setRenderTarget(rtL); R.render(scene,lcam); R.setRenderTarget(null); [refl.visible, sky.visible, pluie.visible] = v; PP.tL.value = rtL.depthTexture; PP.LM.value.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse);
  rtS = new THREE.WebGLRenderTarget(4,4,{ type: THREE.HalfFloatType, samples: 4 }); rtS.depthTexture = new THREE.DepthTexture(4,4); rtA = new THREE.WebGLRenderTarget(4,4,{ depthBuffer:false }); rtF = new THREE.WebGLRenderTarget(4,4,hf); rtC = new THREE.WebGLRenderTarget(4,4,hf);
  bloom = new UnrealBloomPass(new THREE.Vector2(4,4), .10, .6, 1.6); out = new OutputPass; out.renderToScreen = true; apply(); size(); }
function size() { const e = $('vue'); W = e.clientWidth; Hh = e.clientHeight; R.setPixelRatio(DPR); R.setSize(W,Hh,false); const w = Math.max(2,W*DPR|0), h = Math.max(2,Hh*DPR|0), a = w>>1, b = h>>1; rtS.setSize(w,h); rtC.setSize(w,h); rtA.setSize(a,b); rtF.setSize(a,b); bloom.setSize(a,b); PP.R.value.set(a,b); qMix.material.uniforms.H.value.set(a,b); cam.aspect = W/Hh; cam.fov = cam.aspect < 1 ? 50 : 38; cam.updateProjectionMatrix(); }
function apply() { for (const m of mats) { const d = m.userData, t = d.t; d.c0 ??= m.color.clone(); const tx = on.bruit && t.map; m.map = tx ? t.map : null; m.color.copy(tx ? d.c0 : d.varie && on.bruit ? new THREE.Color(1,1,1) : d.flat); m.normalMap = on.normal && t.normalMap || null; m.normalScale.setScalar(d.ns); m.roughnessMap = on.rugo && t.roughnessMap || null; m.roughness = m.roughnessMap ? 1 : d.rough; m.needsUpdate = true; }
  sun.castShadow = on.ombre; R.shadowMap.needsUpdate = true; G.uSSS.value = +on.sss; G.uRim.value = +on.rim; G.uCau.value = +on.caust; refl.visible = on.reflet; PP.uSh.value = +on.ombre; scene.environment = on.ibl ? env : null; scene.environmentIntensity = 1.0; hemi.intensity = on.ibl ? .12 : 1.5; qMix.material.uniforms.k.value.set(+on.ao, +on.brume); R.toneMapping = on.aces ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; }
function frame(t) { yaw.v += (yaw.t-yaw.v)*.1; const pr = cam.aspect < 1, a = yaw.v+.02*Math.sin(t*.25)+(pr?.16:.2), r = pr ? 5.6 : 5.9, c = new THREE.Vector3(pr?.25:.35,0,-2.2); cam.position.set(c.x+Math.sin(a)*r, 1.42+.03*Math.sin(t*.4), c.z+Math.cos(a)*r); cam.lookAt(pr?.15:.35, pr?1.5:1.38, -3.4); cam.updateMatrixWorld();
  wind(t); fall(t); G.uT.value = PP.uT.value = refl.material.uniforms.uT.value = t; G.uSun.value.copy(sunDir).transformDirection(cam.matrixWorldInverse);
  PP.P.value.copy(cam.projectionMatrix); PP.iP.value.copy(cam.projectionMatrixInverse); PP.iV.value.copy(cam.matrixWorld); PP.C.value.copy(cam.position);
  R.setRenderTarget(rtS); R.render(scene,cam); PP.tD.value = rtS.depthTexture;
  if (on.ao) { R.setRenderTarget(rtA); qAO.render(R); } if (on.brume) { R.setRenderTarget(rtF); qFog.render(R); }
  const q = qMix.material.uniforms; q.c.value = rtS.texture; q.a.value = rtA.texture; q.f.value = rtF.texture; R.setRenderTarget(rtC); qMix.render(R);
  if (on.bloom) bloom.render(R, null, rtC, 0, false); out.render(R, null, rtC, 0, false); }

// ---------- interface ----------
function ui() { for (const [id] of T) $('p-'+id).setAttribute('aria-pressed', on[id]); const n = T.filter(t => on[t[0]]).length; $('b-avant').setAttribute('aria-pressed', n === 0); $('b-apres').setAttribute('aria-pressed', n === T.length); }
$('puces').innerHTML = T.map(t => `<button id="p-${t[0]}" aria-pressed="true">${t[2]}<small>${t[1]}</small></button>`).join('');
$('puces').onclick = e => { const b = e.target.closest('button'); if (!b || !R) return; const t = T.find(t => 'p-'+t[0] === b.id); on[t[0]] = !on[t[0]]; $('info').innerHTML = `<b>${t[2]} ${on[t[0]] ? 'activé' : 'coupé'}.</b> ${t[3]} Coût GPU estimé : ${t[4]}.`; apply(); ui(); };
const tout = v => { if (!R) return; for (const t of T) on[t[0]] = v; $('info').innerHTML = v ? '<b>Tout activé.</b> Même géométrie que « Avant » : seul le rendu change.' : '<b>Tout coupé.</b> Couleurs unies, aucune ombre, aucun post-traitement.'; apply(); ui(); };
$('b-avant').onclick = () => tout(false); $('b-apres').onclick = () => tout(true);
let px = null; $('vue').onpointerdown = e => px = e.clientX; addEventListener('pointerup', () => px = null); addEventListener('pointercancel', () => px = null); addEventListener('pointermove', e => { if (px === null) return; yaw.t = Math.max(-.55, Math.min(.5, yaw.t-(e.clientX-px)*.004)); px = e.clientX; });

setTimeout(() => { try { DPR = TEST ? TEST.dpr : Math.min(devicePixelRatio, 1.5); const t0 = performance.now(); init(); $('msg').remove(); window.__ms = performance.now()-t0; } catch (e) { $('msg').textContent = 'La 3D n’a pas pu démarrer sur cet appareil : '+e.message; window.__err = e.stack; return; }
  window.__f = frame; window.__tout = tout; window.__on = on; window.__apply = () => { apply(); ui(); }; window.__R = () => R; if (TEST) { window.__ok = 1; return; }
  new ResizeObserver(() => { size(); }).observe($('vue')); $('etat').hidden = false; let n = 0, last = performance.now(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // résolution adaptative : baisse si moins de 40 i/s (suspendue pendant le test)
  const loop = now => { frame(calm ? 0 : now/1000); n++; if (now-last > 1000) { const f = n*1000/(now-last); $('etat').textContent = `${Math.round(f)} i/s · ${Math.round(DPR*100)} %`; if (!banc && f < 40 && DPR > .7) { DPR = Math.max(.7, DPR*.85); size(); } n = 0; last = now; } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }, 60);

// ---------- test de l'appareil : i/s selon la résolution, puis coût de chaque effet ----------
let banc = false;
const DUREE = window.__BANC || 3000, pause = ms => new Promise(r => setTimeout(r, ms));
async function mesure() { await pause(DUREE*.25); const d = []; let a = 0; await new Promise(fin => { const t0 = performance.now(); const pas = t => { if (a) d.push(t-a); a = t; performance.now()-t0 < DUREE*.75 || d.length < 2 ? requestAnimationFrame(pas) : fin(); }; requestAnimationFrame(pas); }); return 1000*d.length/d.reduce((x,y) => x+y, 0); }
$('test').onclick = async () => { if (!R || banc) return; banc = true; const b = $('test'), garde = {...on}, dpr0 = DPR, L = []; b.disabled = true; $('res').hidden = true;
  const regle = (v, sauf) => { for (const t of T) on[t[0]] = v; if (sauf) on[sauf] = false; apply(); ui(); }, res = p => { DPR = p; size(); }, max = Math.min(devicePixelRatio, 3), f1 = x => x.toFixed(0);
  try { const paliers = [1, 1.5, 2, 3].filter(p => p <= max+.01), S = [];
    b.textContent = 'Test : sans effet'; regle(false); res(paliers[0]); const plafond = await mesure(); L.push(`Sans effet, 100 % : ${f1(plafond)} i/s`); regle(true);
    for (const p of paliers) { b.textContent = `Test : tout, ${p*100} %`; res(p); const f = await mesure(); S.push([p,f]); L.push(`Tout, ${p*100} % : ${f1(f)} i/s`); if (f < plafond*.3) break; }
    // on mesure le coût des effets à la première résolution qui sature la carte graphique
    const c = S.find(x => x[1] < plafond*.85);
    if (c) { res(c[0]); L.push(`Gain si coupé, à ${c[0]*100} % :`); for (const k of ['brume','reflet','ombre','ao','bloom']) { const nom = T.find(t => t[0] === k)[2]; b.textContent = 'Test : sans '+nom.toLowerCase(); regle(true, k); L.push(`  ${nom} : +${f1(Math.max(0, await mesure()-c[1]))} i/s`); } } else L.push('Carte graphique jamais saturée.');
    if (plafond > 24 && plafond < 35) L.push('Plafond proche de 30 : mode économie d’énergie actif ? Coupe-le et recommence.');
    const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); L.push(`Écran ${innerWidth}×${innerHeight}, densité ${devicePixelRatio}`, `GPU : ${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'inconnu'}`, `WebGPU : ${navigator.gpu ? 'oui' : 'non'}`);
  } catch (e) { L.push('Test interrompu : '+e.message); }
  Object.assign(on, garde); DPR = dpr0; apply(); ui(); size(); $('txt').textContent = L.join('\n'); $('res').hidden = false; b.disabled = false; b.textContent = 'Refaire le test'; banc = false; };
$('copie').onclick = async e => { try { await navigator.clipboard.writeText($('txt').textContent); e.target.textContent = 'Copié'; } catch { e.target.textContent = 'Copie refusée : fais une capture'; } };
