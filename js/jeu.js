import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { decor } from './decor.js';
import { Brume, rayons, largeur } from './brume.js';
import { Sabre } from './sabre.js';
import { Eclairage, matieres, reflets, repere } from './lumiere.js';
import { JOUR, ciel, matieresDecor } from './matieres.js';
import { Nettete } from './nettete.js';
import { Guerrier } from './guerrier.js';
import { Duel } from './duel.js';
import { Son } from './son.js';
import { Progression } from './progression.js';
import { Bandes } from './bandes.js';
import { Equipement, pieces } from './equipement.js';
import { Sort } from './sort.js';
import { sol, MURS, FIN, DEBUT } from './terrain.js';
const $ = i => document.getElementById(i), TEST = window.__TEST, SOLEIL = new THREE.Vector3(-.52, .50, -.80).normalize();
const R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TEST }); document.body.prepend(R.domElement);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .04, 140); scene.add(cam, ciel(SOLEIL));
const J = { x: 0, z: DEBUT, cap: 0, v: 0, recul: 0, bloque: 0, marche: 0 }, E = { avance: 0, tourne: 0, touches: new Set() }, brume = new Brume(SOLEIL), sabre = new Sabre(), sTrace = new THREE.Scene(); scene.add(sabre.g); sTrace.add(sabre.trace);
const soleil = new THREE.DirectionalLight(JOUR.soleil, JOUR.force); soleil.position.copy(SOLEIL).multiplyScalar(60).add(new THREE.Vector3(0, 0, -28)); soleil.target.position.set(0, 0, -28); soleil.castShadow = true; Object.assign(soleil.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0010; soleil.shadow.normalBias = .08; soleil.shadow.radius = 1.2; scene.add(soleil, soleil.target, new THREE.HemisphereLight(JOUR.ciel, JOUR.terre, JOUR.ambiance));

// ---------- image ----------
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', PA = { tD: {value: null}, iP: {value: new THREE.Matrix4()}, P: {value: new THREE.Matrix4()}, R: {value: new THREE.Vector2()}, on: {value: true} };
// distance rangée en demi-précision : au-delà de 65 504 l'iPhone écrit « infini » et le ciel devient noir. Plafonnée ici et dans qMix, bien au-dessus du décor le plus lointain (6 000)
const LOIN = '20000.';
const qAO = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: PA, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D tD;uniform mat4 iP,P;uniform vec2 R;uniform bool on;vec3 vp(vec2 q){vec4 p=iP*vec4(vec3(q,texture2D(tD,q).r)*2.-1.,1.);return p.xyz/p.w;}float neuf(vec2 p){vec2 q=mod(floor(p),3.);float i=q.x+q.y*3.;return (mod(i*4.,9.)+.5)/9.;}
  void main(){float D=texture2D(tD,u).r,Z=min(1./(1.00001-D),${LOIN});if(!on||D>.99999){gl_FragColor=vec4(1.,Z,0.,1.);return;}vec3 p=vp(u);vec2 e=1./R;vec3 a=vp(u+vec2(e.x,0.))-p,b=p-vp(u-vec2(e.x,0.)),c=vp(u+vec2(0.,e.y))-p,d=p-vp(u-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float rad=clamp(-p.z*.12,.035,.6),s=0.,j=neuf(gl_FragCoord.xy)*6.283;vec2 k=vec2(P[0][0],P[1][1])*.5*rad/-p.z;for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,g=j+float(i)*2.39996;vec3 v=vp(u+vec2(cos(g),sin(g))*k*sqrt(f))-p;float q=dot(v,v);s+=max(dot(n,v)/sqrt(q+1e-7)-.12,0.)*max(1.-q/(rad*rad),0.);}gl_FragColor=vec4(pow(clamp(1.-s/14.*3.6,0.,1.),1.4),Z,0.,1.);}` }));
const VOISIN = 'float vo(float a,float z){float r=abs(a-z)/z*30.;return exp(-r)+.004/(1.+r*r);}';
// moyenne exacte du damier de 3 x 3, faite à mi-taille ; ne mélange que des points à la même distance. Sorties : brume, puis ombre de contact et distance
const qDoux = new FullScreenQuad(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { a: {value: null}, f: {value: null}, H: PA.R }, vertexShader: VS, fragmentShader: `varying vec2 u;layout(location=0) out vec4 oF;layout(location=1) out vec4 oA;uniform sampler2D a,f;uniform vec2 H;${VOISIN}
  void main(){vec2 A=texture2D(a,u).rg;float s=A.r,W=1.004;s*=W;vec4 F=texture2D(f,u)*W;for(int i=0;i<9;i++){if(i==4)continue;vec2 q=u+vec2(float(i%3)-1.,float(i/3)-1.)/H,B=texture2D(a,q).rg;float w=vo(B.g,A.g);s+=B.r*w;F+=texture2D(f,q)*w;W+=w;}oF=F/W;oA=vec4(s/W,A.g,0.,1.);}` }));
const qMix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { c: {value: null}, a: {value: null}, f: {value: null}, tD: PA.tD, H: PA.R }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D c,a,f,tD;uniform vec2 H;${VOISIN}
  float pr(float z){return smoothstep(42.5,32.5,z);}
  // bord de l'arme : la brume s'arrête en fondu sur un pixel et prend la profondeur du fond, sinon la silhouette crénelle
  void main(){vec3 o=texture2D(c,u).rgb;float z=min(1./(1.00001-texture2D(tD,u).r),${LOIN});vec2 g=u*H-.5,b=floor(g),t=g-b,e=1./H,q=(b+.5)*e;      // quatre points voisins calculés à mi-taille, choisis selon leur distance : pas de brume qui bave
    vec2 A[4];A[0]=texture2D(a,q).rg;A[1]=texture2D(a,q+vec2(e.x,0.)).rg;A[2]=texture2D(a,q+vec2(0.,e.y)).rg;A[3]=texture2D(a,q+e).rg;
    float pres=(pr(z)*2.+pr(A[0].g)+pr(A[1].g)+pr(A[2].g)+pr(A[3].g))/6.;if(pres>.01&&pres<.99)z=max(z,max(max(A[0].g,A[1].g),max(A[2].g,A[3].g)));
    vec4 w=vec4((1.-t.x)*(1.-t.y),t.x*(1.-t.y),(1.-t.x)*t.y,t.x*t.y)*vec4(vo(A[0].g,z),vo(A[1].g,z),vo(A[2].g,z),vo(A[3].g,z));w/=dot(w,vec4(1.));
    float s=dot(w,vec4(A[0].r,A[1].r,A[2].r,A[3].r));vec4 F=texture2D(f,q)*w.x+texture2D(f,q+vec2(e.x,0.))*w.y+texture2D(f,q+vec2(0.,e.y))*w.z+texture2D(f,q+e)*w.w;F=mix(F,vec4(0.,0.,0.,1.),pres);gl_FragColor=vec4(o*s*F.a+F.rgb,1.);}` }));
const qBrume = new FullScreenQuad(brume.m);
// dernière passe : lisse les contours en escalier (brume claire contre tronc sombre), puis tons film
const qFin = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: {value: null}, e: {value: new THREE.Vector2()}, v: {value: 0}, k: {value: 0} }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 e;uniform float v,k;vec3 l(vec2 q){return texture2D(t,q).rgb;}float y(vec3 c){float g=dot(c,vec3(.3,.59,.11));return g/(g+.45);}
  void main(){vec3 m=l(u);float M=y(m),a=y(l(u+vec2(-.5,-.5)*e)),b=y(l(u+vec2(.5,-.5)*e)),c=y(l(u+vec2(-.5,.5)*e)),d=y(l(u+vec2(.5,.5)*e)),lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));
    if(hi-lo>max(.035,hi*.10)){vec2 k=vec2(c+d-a-b,a+c-b-d);float n=1./(min(abs(k.x),abs(k.y))+max((a+b+c+d)*.03,.008));k=clamp(k*n,-6.,6.)*e;vec3 A=.5*(l(u+k*(1./3.-.5))+l(u+k*(2./3.-.5))),B=A*.5+.25*(l(u-k*.5)+l(u+k*.5));float Y=y(B);m=Y<lo||Y>hi?A:B;}
    // blessé : la brume entre par les bords
    if(v>.004){vec2 p=(u-.5)*vec2(2.05,1.8);float r=length(p)+.10*sin(p.x*3.1+k*.7+sin(p.y*4.+k*.4))*cos(p.y*2.7-k*.5)+.05*sin(p.x*7.-p.y*6.+k);float b=smoothstep(1.42-1.55*v,2.05-1.35*v,r);m=mix(mix(m,vec3(dot(m,vec3(.3,.59,.11))),.55*v),vec3(.40,.44,.47)*(1.+.13*p.y+.07*sin(p.x*2.3+k*.5+sin(p.y*3.-k*.3))),b*min(1.,v*2.4));}
    gl_FragColor=vec4(m,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`, depthTest: false, depthWrite: false }));

const HF = { type: THREE.HalfFloatType, depthBuffer: false }, rtS = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), rtA = new THREE.WebGLRenderTarget(4, 4, HF), rtF = new THREE.WebGLRenderTarget(4, 4, HF), rtD = new THREE.WebGLRenderTarget(4, 4, { ...HF, count: 2 }), rtC = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); rtS.depthTexture = new THREE.DepthTexture(4, 4);
const DMAX = Math.min(devicePixelRatio, 2); let DPR = TEST ? TEST.dpr : DMAX, FB = 2; const actif = { ao: true, brume: true };
function taille() { const w = innerWidth, h = innerHeight; R.setPixelRatio(DPR); R.setSize(w, h, false); const a = Math.max(2, w*DPR|0), b = Math.max(2, h*DPR|0); rtS.setSize(a, b); rtC.setSize(a, b); rtA.setSize(a>>1, b>>1); rtD.setSize(a>>1, b>>1); rtF.setSize(a/FB|0, b/FB|0); PA.R.value.set(a>>1, b>>1); cam.aspect = w/h; cam.fov = w < h ? 72 : 56; cam.updateProjectionMatrix(); }
function image() { cache(J.z, cam); ennemi?.montre(cam, regard); equip?.montre(cam, regard); R.setRenderTarget(rtS); R.render(scene, cam); PA.tD.value = brume.u.tD.value = rtS.depthTexture; PA.P.value.copy(cam.projectionMatrix); PA.iP.value.copy(cam.projectionMatrixInverse); brume.u.iP.value.copy(cam.projectionMatrixInverse); brume.u.iV.value.copy(cam.matrixWorld); brume.u.C.value.setFromMatrixPosition(cam.matrixWorld);
  R.setRenderTarget(rtA); PA.on.value = actif.ao; qAO.render(R); R.setRenderTarget(rtF); if (actif.brume) qBrume.render(R); else { R.setClearColor(0, 1); R.clear(); } const v = qDoux.material.uniforms; v.a.value = rtA.texture; v.f.value = rtF.texture; R.setRenderTarget(rtD); qDoux.render(R); const q = qMix.material.uniforms; q.c.value = rtS.texture; q.f.value = rtD.textures[0]; q.a.value = rtD.textures[1]; R.setRenderTarget(rtC); qMix.render(R); if (sabre.trace.visible || duel?.effets.actif || bandes?.fondu.visible || sort?.visible || equip?.feuille?.visible) { sabre.trace.matrix.copy(sabre.g.matrixWorld); R.autoClear = false; R.render(sTrace, cam); R.autoClear = true; } const w = qFin.material.uniforms; w.t.value = rtC.texture; w.v.value = duel ? Math.max(0, duel.voile) : 0; w.k.value = temps; w.e.value.set(1/rtC.width, 1/rtC.height); brume.u.uI.value = (brume.u.uI.value+1)%64; R.setRenderTarget(null); qFin.render(R); }

// Répétition, cachée par l'écran de chargement : tout est dessiné une fois, même ce qui n'est pas encore apparu. Sinon le téléphone le prépare en plein jeu et perd une image à la première étincelle, au premier coup porté, au premier corbeau
function repetition() { const avant = []; for (const s of [scene, sTrace]) s.traverse(o => { const g = o.geometry; avant.push([o, o.visible, g, g?.drawRange.start, g?.drawRange.count, g?.instanceCount]); o.visible = true; if (g?.drawRange.count === 0) g.setDrawRange(0, 6); if (g?.instanceCount === 0) g.instanceCount = 1; });
  R.setRenderTarget(rtS); R.render(scene, cam); R.setRenderTarget(rtC); R.render(sTrace, cam); R.setRenderTarget(null); for (const [o, v, g, a, n, i] of avant.reverse()) { o.visible = v; if (g) { g.setDrawRange(a, n); if (i !== undefined) g.instanceCount = i; } } }

// ---------- commandes : pouce gauche pour marcher, geste à droite pour couper ----------
const doigts = new Map(), manche = $('manche'); let aide = { g: 0, d: 0 }; const fini = () => { if (aide.g && aide.d) $('aide').classList.add('fini'); };
let temps = 0, garde = null;      // geste fait un peu trop tôt : gardé un instant et joué dès que le sabre est libre
function coup(sx, sy, d) { if (duel?.mort >= 0 || equip?.c >= 0) return; if (!sabre.libre) { garde = { sx, sy, t: temps, d }; return; } garde = null; sort?.annule(); const papier = bandes?.prete && bandes.distance(J) < 3.4; son?.coup(sx/(Math.hypot(sx, sy) || 1)); sabre.frappe(sx, sy); duel?.frappe(sx, sy); aide.d = 1; fini();
  if (papier) { let i = d ? d.bande : -1; if (i < 0 && d) i = bandes.chemin(d.x, d.y, sx, -sy, cam); bandes.vise = bandes.choix = i < 0 ? bandes.vise : i; duel.but = borne(bandes.distance(J)-1.30, 0, 1); } }
addEventListener('pointerdown', e => { const piece = equip?.sous(e.clientX, e.clientY), bande = bandes?.prete ? bandes.sous(e.clientX, e.clientY, cam) : -1, g = bande < 0 && !piece && e.pointerType !== 'mouse' && e.clientX < innerWidth*.42 && ![...doigts.values()].some(d => d.g); const d = { g, bande, piece, x: e.clientX, y: e.clientY, t: e.timeStamp, fait: false }; doigts.set(e.pointerId, d); if (!g && !piece && bande < 0 && !bandes?.ouvert) { sort?.appuie(); d.appel = sort?.tenu >= 0; } if (g) { manche.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; manche.firstElementChild.style.transform = ''; } if (bande >= 0) bandes.vise = bande;      // le doigt s'y pose : elle prend la lumière avant la coupe
  $('tourne').style.opacity = 0; });
addEventListener('pointermove', e => { const d = doigts.get(e.pointerId); if (!d) return; let x = e.clientX-d.x, y = e.clientY-d.y; if (d.g) { const l = Math.hypot(x, y), k = l > 48 ? 48/l : 1; x *= k; y *= k; manche.firstElementChild.style.transform = `translate(${x}px,${y}px)`; E.avance = Math.abs(y) < 7 ? 0 : -y/48; E.tourne = Math.abs(x) < 10 ? 0 : x/48; aide.g = 1; fini(); }
  else if (d.appel && Math.hypot(x, y) > 16) { d.appel = false; sort.annule(); }      // le doigt part : c'est une coupe, pas un sort
  if (!d.g) if (!d.fait && Math.hypot(x, y) > Math.min(56, innerHeight*.13)) { d.fait = true; coup(x, -y, d); } else if (d.fait && Math.hypot(e.clientX-d.lx, e.clientY-d.ly) < 2) { d.x = e.clientX; d.y = e.clientY; d.fait = false; } d.lx = e.clientX; d.ly = e.clientY; });
const leve = e => { const d = doigts.get(e.pointerId); if (d?.g) { E.avance = E.tourne = 0; manche.style.display = 'none'; } if (d?.appel) e.type === 'pointerup' ? sort.relache() : sort.annule(); if (d?.piece && !d.fait && e.type === 'pointerup' && Math.hypot(e.clientX-d.x, e.clientY-d.y) < 24) equip.touche(d.piece); doigts.delete(e.pointerId); }; addEventListener('pointerup', leve); addEventListener('pointercancel', leve);
for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => { E.touches.add(e.code); if (e.code === 'Space' && !e.repeat) coup(-.7, -.7); if (e.code === 'KeyE' && !e.repeat && !bandes?.ouvert && sort?.pret) { sort.tenu = 9; sort.relache(); } if (/^(Arrow|Key[WASD])/.test(e.code)) { aide.g = 1; fini(); } }); addEventListener('keyup', e => E.touches.delete(e.code)); addEventListener('blur', () => E.touches.clear());

// ---------- partie ----------
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), dir = new THREE.Vector3, sW = new THREE.Vector3;
function pas(dt) { temps += dt; const k = c => E.touches.has(c) ? 1 : 0, av = borne(E.avance+k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown'), -1, 1), to = borne(E.tourne+k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft'), -1, 1);
  // devant les bandes : le regard va à celle que l'on vise ; tourner change de bande
  if (bandes?.ouvert && bandes.fin < 0) { if (to && bandes.choix < 0) bandes.regarde(J); else J.cap += (bandes.cap(J)-J.cap)*(1-Math.exp(-dt*(bandes.choix < 0 ? 3.5 : 15))); }
  // devant le râtelier : le regard s'y pose, tourner reprend la main
  if (equip?.pres && !to) J.cap += (equip.cap(J)-J.cap)*(1-Math.exp(-dt*2.2));
  // face au guerrier : le regard reste sur lui, les pas sont plus courts
  const face = duel?.la && duel.d < 6 && ennemi.g.position.z < J.z-.8, tombe = duel?.mort >= 0; if (tombe) J.v = 0; if (face && !to) { const p = ennemi.g.position; J.cap += (Math.atan2(J.x-p.x, J.z-p.z)-J.cap)*(1-Math.exp(-dt*3)); }
  J.cap = borne(J.cap-(tombe ? 0 : 1)*to*Math.abs(to)*1.5*dt, -1.15, 1.15); if (!to && !face && !bandes?.ouvert) J.cap *= Math.exp(-dt*.55*Math.abs(av)); J.v += (av*(tombe ? 0 : face && duel.d < 4.4 ? 2.5*duel.j.vitesse_duel : 2.5)-J.v)*(1-Math.exp(-dt*7));
  let z = J.z-Math.cos(J.cap)*J.v*dt, x = borne(J.x-Math.sin(J.cap)*J.v*dt, -1.15, 1.15); z = borne(z, FIN-6, DEBUT+1); if (ennemi?.la && z < J.z) z = Math.max(z, Math.min(J.z, ennemi.g.position.z+1.6));      // on ne traverse pas le guerrier
  if (bandes?.ouvert && z < J.z) z = Math.max(z, Math.min(J.z, bandes.devant));      // ni les bandes
  const mur = MURS.find(m => z < m+2.3 && z > m-.6 && J.z > m+.4 && !brume.passe(m)); J.bloque = mur !== undefined && av > .1 ? Math.min(1, J.bloque+dt*4) : Math.max(0, J.bloque-dt*3); if (mur !== undefined && z < J.z) { z = J.z; J.v *= Math.exp(-dt*12); }
  J.x = x; J.z = z; J.marche += Math.abs(J.v)*dt; J.recul *= Math.exp(-dt*9);
  const f = duel ? duel.fente : 0, b = duel ? duel.coup : 0, m = tombe ? doux(0, 1.1, duel.mort) : 0, zc = J.z-Math.cos(J.cap)*f+b*.10, q = duel ? duel.secousse**2*.012 : 0;
  cam.position.set(J.x-Math.sin(J.cap)*f+Math.sin(J.marche*2.1)*.012, sol(zc)+1.62-f*.10-m*.75+Math.abs(Math.sin(J.marche*2.1))*.022, zc); cam.rotation.set(-.015+J.recul*.022-b*.10-m*.22+(duel ? duel.tangage : 0)+q*(.6*Math.sin(temps*71)+.4*Math.sin(temps*113+2)), J.cap, J.recul*-.012*Math.sign(sabre.s?.x || 1)-b*.09*Math.sign(duel?.cote || 1)+m*.10+q*Math.sin(temps*83+1), 'YXZ'); cam.updateMatrixWorld();
  if (garde && sabre.libre) { if (temps-garde.t < .22) coup(garde.sx, garde.sy, garde.d); garde = null; }
  const dd = duel ? duel.temps(dt) : dt;
  if (sabre.avance(dd, Math.abs(J.v)/2.5, temps)) { son?.ouvre(); duel?.touche(); dir.set(0, .03, -1).transformDirection(cam.matrixWorld); sW.copy(sabre.s).transformDirection(cam.matrixWorld); brume.coupe(cam.position, dir, sW); J.recul = 1; if (bandes?.choix >= 0 && bandes.fin < 0) choisi(); }
  if (prog) suite(dt); if (equip?.prog) { equip.avance(dt, !bandes?.ouvert && !(bandes && prog.due)); invite(); }
  sabre.duel += ((face ? 1 : 0)-sabre.duel)*(1-Math.exp(-dt*3)); sabre.ecarte += ((bandes?.ouvert && bandes.fin < 0 ? 1 : equip?.pres ? .8 : 0)-sabre.ecarte)*(1-Math.exp(-dt*4));      // devant les bandes, le sabre s'écarte pour les laisser voir
  ennemi?.avance(dd, J); duel?.avance(dd, dt); if (duel?.releve) { duel.releve = false; brume.avance(99); } brume.avance(dt); brume.u.uT.value = temps; sabre.g.position.copy(cam.position); sabre.g.quaternion.copy(cam.quaternion); sabre.g.updateMatrixWorld(true); repere.value.copy(sabre.arme.matrixWorld).invert(); equip?.suit(); sort?.avance(dd, dt); if (lum) lum.suit(cam, dt, ...clarte()); if (son && duel) son.suis(dt, { J, e: ennemi, D: duel, coupes: brume.coupes }); }

// tant que l'on n'a jamais pris de pièce, un cercle montre où toucher
function invite() { const t = $('touche'), oui = equip.pres && !equip.e.touche && equip.vise && equip.c < 0; if (oui) { const [x, y] = equip.ecran(equip.vise.seg[0].clone().lerp(equip.vise.seg[1], .5), cam); t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } t.classList.toggle('vu', !!oui); }

// après une victoire : les bandes sortent de la brume, le guerrier ne revient qu'une fois le choix fait. Partie quittée avant le choix : il attend au début de l'allée
let gain = -1, debut = true;
function suite(dt) { bandes.avance(dt); if (!bandes.ouvert && prog.due && duel.mort < 0 && (debut ? temps > 1.2 : duel.chute >= prog.o.attente)) { bandes.ouvre(J, cam, eclaire, duel.effets); son?.joue('brume', { v: .35 }); }
  if (temps > 1.2) debut = false; if (prog.due || bandes.ouvert) duel.chute = Math.min(duel.chute, prog.o.attente);
  if (gain >= 0 && (gain += dt) > .62) { gain = -1; const M = sabre.arme.matrixWorld, a = new THREE.Vector3(0, .16, 0).applyMatrix4(M), b = new THREE.Vector3(0, .84, 0).applyMatrix4(M); duel.effets.eclat(a, b); son?.joue('reflet', { v: 1.4, proche: true }); } }
function choisi() { const a = bandes.tranche(sabre.s, duel.effets, cam), avant = duel.j.vie; prog.choisis(a.id); if (duel.j.vie !== avant) duel.vieJ = duel.j.vie; bandes.souffle(duel.effets, new THREE.Vector3(.16, -.12, -.62).applyMatrix4(cam.matrixWorld)); son?.joue('papier', { proche: true }); gain = 0; bandes.prepare(prog, a.id); }

let equip, cache = () => {}, regard, troncs = [], lum, ennemi, duel, son, prog, bandes, sort;
// ce qui arrive du soleil aux mains : un tronc passe devant, la clarté baisse ; un mur de brume fermé l'étouffe, la coupe la laisse entrer
const doux = (a, b, x) => { x = borne((x-a)/(b-a), 0, 1); return x*x*(3-2*x); };
function eclaire(p) { const h = Math.hypot(SOLEIL.x, SOLEIL.z), dx = SOLEIL.x/h, dz = SOLEIL.z/h; let v = 1; for (const [x, z, e] of troncs) { const a = x-p.x, b = z-p.z, t = a*dx+b*dz; if (t > 0 && t*SOLEIL.y/h < 22) v = Math.min(v, doux(.45*e, .95*e, Math.abs(a*dz-b*dx))); } return v; }
function clarte() { const p = cam.position, v = eclaire(p);
  let ferme = 0; for (const m of MURS) ferme = Math.max(ferme, 1-doux(1.5, 6, Math.abs(p.z-m-1.5))); const o = Math.max(0, ...brume.coupes.map(c => largeur(c.a)/1.48)); return [(.35+.65*v)*(1-.55*ferme*(1-o)), ferme*Math.max(0, ...brume.coupes.map(c => doux(0, .12, c.a)*(1-doux(.25, 1.6, c.a))))]; }
try { const M = await matieresDecor('modeles/decor', SOLEIL), lis = async n => (await fetch(`donnees/${n}.json`, { cache: 'no-cache' })).json(), [ennemis, joueur, sons, progression, sorts] = await Promise.all([lis('ennemis'), lis('joueur'), lis('sons'), lis('progression'), lis('sorts')]), garderobe = await lis('equipement'), g = new Guerrier(ennemis.guerrier).charge('modeles/guerrier.glb', M), rechange = pieces('modeles/equipement.glb'); ({ cache, regard, troncs } = decor(scene, M)); sabre.regard = regard; const mA = await matieres('modeles', reflets(R), Object.fromEntries(garderobe.sabres.filter(a => a.soie).map(a => [a.id, a]))), P = await rechange; await sabre.charge('modeles/arme.glb', mA, P); equip = new Equipement(garderobe, P, M, mA, sabre); scene.add(equip.g); lum = new Eclairage(scene, SOLEIL);
  // profondeur vue du soleil : les troncs coupent les rayons dans la brume
  const l = soleil.shadow.camera.clone(); l.position.copy(soleil.position); l.lookAt(soleil.target.position); l.updateMatrixWorld(); l.updateProjectionMatrix(); const rt = new THREE.WebGLRenderTarget(1536, 1536); rt.depthTexture = new THREE.DepthTexture(1536, 1536); sabre.g.visible = false; R.shadowMap.needsUpdate = true; R.setRenderTarget(rt); R.render(scene, l); sabre.g.visible = true; brume.u.tL.value = rayons(R, rt.depthTexture, new THREE.Matrix4().multiplyMatrices(l.projectionMatrix, l.matrixWorldInverse)); rt.dispose();
  // ombres du décor figées ici ; ensuite seule l'arme projette la sienne
  soleil.shadow.autoUpdate = false; scene.traverse(o => { if (o.isMesh) o.castShadow = false; }); ennemi = await g; scene.add(ennemi.g); duel = new Duel(joueur, ennemi, sabre, J, cam); sTrace.add(duel.effets.g); const sorte = /[?&]sort(?!s)/.test(location.search), vitrine = /[?&]equipement/.test(location.search); sort = new Sort(sorts.corbeau, { duel, brume, sabre, cam, J, soleil: SOLEIL, tD: PA.tD, eclaire }, sorte); sTrace.add(sort.g); if (!/[?&]mesure/.test(location.search)) { son = new Son(sons); son.ecoute(); son.fabrique();
    // ?neuf : repart de zéro ; ?choix : montre le choix tout de suite, sans rien garder
    if (/[?&]neuf/.test(location.search)) Progression.efface(); prog = new Progression(progression, joueur, brume, /[?&]choix/.test(location.search) || sorte || vitrine); if (sorte || vitrine) prog.victoires = 0; duel.vieJ = joueur.vie; bandes = new Bandes(R, progression, SOLEIL, PA.tD); scene.add(bandes.g); sTrace.add(bandes.fondu); bandes.prepare(prog); while (bandes.aFaire.length) bandes.dessin(); duel.sur = (x, D) => { son.duel(x, D); sort.evenement(x); if (x === 'touche' && D.vieE <= 0) prog.victoire(); };
    // la lame est pleine : le dessin montre le geste tant qu'il n'a pas été fait
    sort.son = son; sort.plein = () => $('appel').classList.add('vu'); sort.lache = () => { $('appel').classList.remove('vu'); sort.plein = null; }; if (sorte) sort.plein(); }
  // la mesure se fait avec l'armure et un autre sabre : le cas le plus lourd
  equip.relie({ R, prog: prog || { victoires: 9999, garde() {}, equip: { sabre: 'nuit', armure: true, vus: ['nuit', 'givre', 'ecaille'], touche: true } }, duel, sort, son, J, cam, soleil: SOLEIL, tD: PA.tD, eclaire }, vitrine); sTrace.add(equip.feuille);
  // ?equipement : devant le râtelier, tout est acquis, rien n'est gardé
  if (vitrine) { J.z = -53.3; J.x = .55; J.cap = -.80; }
  // ?sort : devant le guerrier, lame toujours chargée, rien n'est gardé
  if (sorte) { J.z = -47; ennemi.place(0, -50.6); ennemi.vu = true; } ennemi.efface(.5); R.setRenderTarget(rtS); R.compile(scene, cam); R.setRenderTarget(rtC); R.compile(sTrace, cam); R.setRenderTarget(null);      // préparé pour les images où chaque chose sera dessinée, sinon tout est recalculé à la première apparition
  ennemi.efface(0); sabre.g.traverse(o => { if (o.isMesh && o !== sabre.trace) o.castShadow = true; }); R.shadowMap.autoUpdate = true; taille(); cache(J.z, cam); for (const e of [.5, 0]) { ennemi.efface(e); repetition(); } image(); image(); $('msg').remove();
  if (TEST) Object.assign(window, { __J: J, __E: E, __pas: pas, __image: image, __coup: coup, __brume: brume, __sabre: sabre, __R: R, __zoom: (f, p) => { cam.fov = f; cam.rotation.x = p; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }, __lum: lum, __ennemi: ennemi, __duel: duel, __son: son, __prog: prog, __bandes: bandes, __sort: sort, __cam: cam, __scene: scene, __regard: regard, __cache: cache, __equip: equip, __pret: 1 });
  else if (/[?&]mesure/.test(location.search)) (await import('./mesure.js')).mesure({ J, ennemi, duel, sort, brume, sabre, scene, regard, pas, image, coup, actif, R, cadre: (d, fb = 2, ms = 4) => { DPR = d; FB = fb; if (rtS.samples !== ms) { rtS.samples = ms; rtS.dispose(); } taille(); } });
  else { addEventListener('resize', taille); setTimeout(() => $('tourne').style.opacity = 0, 5000);
    let av = performance.now(), n = 0, t0 = av; const debut = av, auto = new Nettete(DMAX);
    const boucle = t => { const dt = Math.min(.05, (t-av)/1000); av = t; pas(dt); image(); n++;
      if (t-t0 > 1000) { const f = n*1000/(t-t0); $('ips').textContent = `${Math.round(f)} i/s · ${Math.round(DPR*100)} %`; n = 0; t0 = t;
        if (t-debut > 3000 && !document.hidden) { const d = auto.seconde(f, t/1000); if (d !== DPR) { DPR = d; taille(); } } }
      requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); }
} catch (e) { const m = $('msg'); if (m) m.textContent = 'La 3D n’a pas pu démarrer : '+e.message; window.__err = e.stack || String(e); console.error(e); }
