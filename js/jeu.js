import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { decor } from './decor.js';
import { Brume, largeur } from './brume.js';
import { Sabre } from './sabre.js';
import { Eclairage, matieres, pourDecor, reflets, repere } from './lumiere.js';
import { sol, MURS, FIN, DEBUT } from './terrain.js';
const $ = i => document.getElementById(i), TEST = window.__TEST, SOLEIL = new THREE.Vector3(-.52, .50, -.80).normalize();
const R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TEST }); document.body.prepend(R.domElement);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, .04, 140); scene.background = new THREE.Color(.62, .635, .65); scene.add(cam);
const J = { x: 0, z: DEBUT, cap: 0, v: 0, vx: 0, recul: 0, bloque: 0, marche: 0 }, E = { avance: 0, tourne: 0, touches: new Set() }, brume = new Brume(SOLEIL), sabre = new Sabre(); scene.add(sabre.g);
const soleil = new THREE.DirectionalLight(0xffffff, 3.2); soleil.position.copy(SOLEIL).multiplyScalar(60).add(new THREE.Vector3(0, 0, -28)); soleil.target.position.set(0, 0, -28); soleil.castShadow = true; Object.assign(soleil.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0008; soleil.shadow.normalBias = .05; soleil.shadow.radius = 3; scene.add(soleil, soleil.target, new THREE.HemisphereLight(0xffffff, 0x6d6d6d, 1.15));

// ---------- image ----------
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', PA = { tD: {value: null}, iP: {value: new THREE.Matrix4()}, P: {value: new THREE.Matrix4()}, R: {value: new THREE.Vector2()} };
const qAO = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: PA, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D tD;uniform mat4 iP,P;uniform vec2 R;vec3 vp(vec2 q){vec4 p=iP*vec4(vec3(q,texture2D(tD,q).r)*2.-1.,1.);return p.xyz/p.w;}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){if(texture2D(tD,u).r>.99999){gl_FragColor=vec4(1.);return;}vec3 p=vp(u);vec2 e=1./R;vec3 a=vp(u+vec2(e.x,0.))-p,b=p-vp(u-vec2(e.x,0.)),c=vp(u+vec2(0.,e.y))-p,d=p-vp(u-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float rad=clamp(-p.z*.12,.035,.6),s=0.,j=ign(gl_FragCoord.xy)*6.283;vec2 k=vec2(P[0][0],P[1][1])*.5*rad/-p.z;for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,g=j+float(i)*2.39996;vec3 v=vp(u+vec2(cos(g),sin(g))*k*sqrt(f))-p;float q=dot(v,v);s+=max(dot(n,v)/sqrt(q+1e-7)-.12,0.)*max(1.-q/(rad*rad),0.);}gl_FragColor=vec4(vec3(pow(clamp(1.-s/14.*3.6,0.,1.),1.4)),1.);}` }));
const qMix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { c: {value: null}, a: {value: null}, f: {value: null}, tD: PA.tD, H: PA.R }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D c,a,f,tD;uniform vec2 H;
  float pr(float z){return smoothstep(42.5,32.5,z);}float zd(vec2 q){return 1./(1.00001-texture2D(tD,q).r);}
  // bord de l'arme : la brume s'arrête en fondu sur un pixel et prend la profondeur du fond, sinon la silhouette crénelle
  void main(){vec3 o=texture2D(c,u).rgb;float z=zd(u),Z[16],mx=z,pres=pr(z)*2.;for(int i=0;i<16;i++){int x=i&3,y=i>>2;float q=zd(u+(vec2(float(x),float(y))-1.5)/H);Z[i]=q;if((x==1||x==2)&&(y==1||y==2)){pres+=pr(q);mx=max(mx,q);}}pres/=6.;if(pres>.01&&pres<.99)z=mx;
    float s=0.,W=0.;vec4 F=vec4(0.);for(int i=0;i<16;i++){vec2 q=u+(vec2(float(i&3),float(i>>2))-1.5)/H;float w=exp(-abs(Z[i]-z)/z*30.)+1e-4;s+=texture2D(a,q).r*w;F+=texture2D(f,q)*w;W+=w;}s/=W;F/=W;F=mix(F,vec4(0.,0.,0.,1.),pres);if(W<.02)s=1.;gl_FragColor=vec4(o*s*F.a+F.rgb,1.);}` }));
const qBrume = new FullScreenQuad(brume.m), sortie = new OutputPass; sortie.renderToScreen = true;
const HF = { type: THREE.HalfFloatType, depthBuffer: false }, rtS = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), rtA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), rtF = new THREE.WebGLRenderTarget(4, 4, HF), rtC = new THREE.WebGLRenderTarget(4, 4, HF); rtS.depthTexture = new THREE.DepthTexture(4, 4);
const DMAX = Math.min(devicePixelRatio, 2); let DPR = TEST ? TEST.dpr : DMAX, FB = 2; const actif = { ao: true, brume: true };
function taille() { const w = innerWidth, h = innerHeight; R.setPixelRatio(DPR); R.setSize(w, h, false); const a = Math.max(2, w*DPR|0), b = Math.max(2, h*DPR|0); rtS.setSize(a, b); rtC.setSize(a, b); rtA.setSize(a>>1, b>>1); rtF.setSize(a/FB|0, b/FB|0); PA.R.value.set(a>>1, b>>1); cam.aspect = w/h; cam.fov = w < h ? 72 : 56; cam.updateProjectionMatrix(); }
function image() { cache(J.z); R.setRenderTarget(rtS); R.render(scene, cam); PA.tD.value = brume.u.tD.value = rtS.depthTexture; PA.P.value.copy(cam.projectionMatrix); PA.iP.value.copy(cam.projectionMatrixInverse); brume.u.iP.value.copy(cam.projectionMatrixInverse); brume.u.iV.value.copy(cam.matrixWorld); brume.u.C.value.setFromMatrixPosition(cam.matrixWorld);
  R.setRenderTarget(rtA); if (actif.ao) qAO.render(R); else { R.setClearColor(0xffffff, 1); R.clear(); } R.setRenderTarget(rtF); if (actif.brume) qBrume.render(R); else { R.setClearColor(0, 1); R.clear(); } const q = qMix.material.uniforms; q.c.value = rtS.texture; q.a.value = rtA.texture; q.f.value = rtF.texture; R.setRenderTarget(rtC); qMix.render(R); sortie.render(R, null, rtC, 0, false); }

// ---------- commandes : pouce gauche pour marcher, geste à droite pour couper ----------
const doigts = new Map(), manche = $('manche'); let aide = { g: 0, d: 0 }; const fini = () => { if (aide.g && aide.d) $('aide').classList.add('fini'); };
function coup(sx, sy) { if (!sabre.libre) return; sabre.frappe(sx, sy); aide.d = 1; fini(); }
addEventListener('pointerdown', e => { const g = e.pointerType !== 'mouse' && e.clientX < innerWidth*.42 && ![...doigts.values()].some(d => d.g); doigts.set(e.pointerId, { g, x: e.clientX, y: e.clientY, t: e.timeStamp, fait: false }); if (g) { manche.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; manche.firstElementChild.style.transform = ''; } $('tourne').style.opacity = 0; });
addEventListener('pointermove', e => { const d = doigts.get(e.pointerId); if (!d) return; let x = e.clientX-d.x, y = e.clientY-d.y; if (d.g) { const l = Math.hypot(x, y), k = l > 48 ? 48/l : 1; x *= k; y *= k; manche.firstElementChild.style.transform = `translate(${x}px,${y}px)`; E.avance = Math.abs(y) < 7 ? 0 : -y/48; E.tourne = Math.abs(x) < 10 ? 0 : x/48; aide.g = 1; fini(); }
  else if (!d.fait && Math.hypot(x, y) > Math.min(56, innerHeight*.13)) { d.fait = true; coup(x, -y); } else if (d.fait && Math.hypot(e.clientX-d.lx, e.clientY-d.ly) < 2) { d.x = e.clientX; d.y = e.clientY; d.fait = false; } d.lx = e.clientX; d.ly = e.clientY; });
const leve = e => { const d = doigts.get(e.pointerId); if (d?.g) { E.avance = E.tourne = 0; manche.style.display = 'none'; } doigts.delete(e.pointerId); }; addEventListener('pointerup', leve); addEventListener('pointercancel', leve);
for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => { E.touches.add(e.code); if (e.code === 'Space' && !e.repeat) coup(-.7, -.7); if (/^(Arrow|Key[WASD])/.test(e.code)) { aide.g = 1; fini(); } }); addEventListener('keyup', e => E.touches.delete(e.code)); addEventListener('blur', () => E.touches.clear());

// ---------- partie ----------
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), dir = new THREE.Vector3, sW = new THREE.Vector3; let temps = 0;
function pas(dt) { temps += dt; const k = c => E.touches.has(c) ? 1 : 0, av = borne(E.avance+k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown'), -1, 1), to = borne(E.tourne+k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft'), -1, 1);
  J.cap = borne(J.cap-to*Math.abs(to)*1.5*dt, -1.15, 1.15); if (!to) J.cap *= Math.exp(-dt*.55*Math.abs(av)); J.v += (av*2.5-J.v)*(1-Math.exp(-dt*7));
  let z = J.z-Math.cos(J.cap)*J.v*dt, x = borne(J.x-Math.sin(J.cap)*J.v*dt, -1.15, 1.15); z = borne(z, FIN+3.2, DEBUT+1); const mur = MURS.find(m => z < m+2.3 && z > m-.6 && J.z > m+.4 && !brume.passe(m)); J.bloque = mur !== undefined && av > .1 ? Math.min(1, J.bloque+dt*4) : Math.max(0, J.bloque-dt*3); if (mur !== undefined && z < J.z) { z = J.z; J.v *= Math.exp(-dt*12); }
  J.x = x; J.z = z; J.marche += Math.abs(J.v)*dt; J.recul *= Math.exp(-dt*9);
  cam.position.set(J.x+Math.sin(J.marche*2.1)*.012, sol(J.z)+1.62+Math.abs(Math.sin(J.marche*2.1))*.022, J.z); cam.rotation.set(-.015+J.recul*.022, J.cap, J.recul*-.012*Math.sign(sabre.s?.x || 1), 'YXZ'); cam.updateMatrixWorld();
  if (sabre.avance(dt, Math.abs(J.v)/2.5, temps)) { dir.set(0, .03, -1).transformDirection(cam.matrixWorld); sW.copy(sabre.s).transformDirection(cam.matrixWorld); brume.coupe(cam.position, dir, sW); J.recul = 1; }
  brume.avance(dt); brume.u.uT.value = temps; sabre.g.position.copy(cam.position); sabre.g.quaternion.copy(cam.quaternion); sabre.g.updateMatrixWorld(true); repere.value.copy(sabre.arme.matrixWorld).invert(); if (lum) lum.suit(cam, dt, ...clarte()); }

let cache = () => {}, troncs = [], lum;
// ce qui arrive du soleil aux mains : un tronc passe devant, la clarté baisse ; un mur de brume fermé l'étouffe, la coupe la laisse entrer
const doux = (a, b, x) => { x = borne((x-a)/(b-a), 0, 1); return x*x*(3-2*x); };
function clarte() { const p = cam.position, h = Math.hypot(SOLEIL.x, SOLEIL.z), dx = SOLEIL.x/h, dz = SOLEIL.z/h; let v = 1; for (const [x, z, e] of troncs) { const a = x-p.x, b = z-p.z, t = a*dx+b*dz; if (t > 0 && t*SOLEIL.y/h < 22) v = Math.min(v, doux(.45*e, .95*e, Math.abs(a*dz-b*dx))); }
  let ferme = 0; for (const m of MURS) ferme = Math.max(ferme, 1-doux(1.5, 6, Math.abs(p.z-m-1.5))); const o = Math.max(0, ...brume.coupes.map(c => largeur(c.a)/1.48)); return [(.35+.65*v)*(1-.55*ferme*(1-o)), ferme*Math.max(0, ...brume.coupes.map(c => doux(0, .12, c.a)*(1-doux(.25, 1.6, c.a))))]; }
try { ({ cache, troncs } = decor(scene)); scene.traverse(o => o.isMesh && o !== sabre.trace && pourDecor(o.material)); await sabre.charge('modeles/arme.glb', await matieres('modeles', reflets(R))); lum = new Eclairage(scene, SOLEIL);
  // profondeur vue du soleil : les troncs coupent les rayons dans la brume
  const l = soleil.shadow.camera.clone(); l.position.copy(soleil.position); l.lookAt(soleil.target.position); l.updateMatrixWorld(); l.updateProjectionMatrix(); const rt = new THREE.WebGLRenderTarget(1536, 1536); rt.depthTexture = new THREE.DepthTexture(1536, 1536); sabre.g.visible = false; R.shadowMap.needsUpdate = true; R.setRenderTarget(rt); R.render(scene, l); sabre.g.visible = true; brume.u.tL.value = rt.depthTexture; brume.u.LM.value.multiplyMatrices(l.projectionMatrix, l.matrixWorldInverse); 
  // ombres du décor figées ici ; ensuite seule l'arme projette la sienne
  soleil.shadow.autoUpdate = false; scene.traverse(o => { if (o.isMesh) o.castShadow = false; }); sabre.g.traverse(o => { if (o.isMesh && o !== sabre.trace) o.castShadow = true; }); R.shadowMap.autoUpdate = true; taille(); $('msg').remove();
  if (TEST) Object.assign(window, { __J: J, __E: E, __pas: pas, __image: image, __coup: coup, __brume: brume, __sabre: sabre, __R: R, __zoom: (f, p) => { cam.fov = f; cam.rotation.x = p; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }, __lum: lum, __scene: scene, __pret: 1 });
  else if (/[?&]mesure/.test(location.search)) (await import('./mesure.js')).mesure({ J, brume, sabre, scene, pas, image, coup, actif, R, cadre: (d, fb = 2, ms = 4) => { DPR = d; FB = fb; if (rtS.samples !== ms) { rtS.samples = ms; rtS.dispose(); } taille(); } });
  else { addEventListener('resize', taille); setTimeout(() => $('tourne').style.opacity = 0, 5000);
    // netteté automatique : baisse si l'image rame, remonte quand ça va mieux (attente doublée après chaque échec)
    let av = performance.now(), n = 0, t0 = av, bon = 0, repos = 15, libre = 0; const debut = av;
    const boucle = t => { const dt = Math.min(.05, (t-av)/1000); av = t; pas(dt); image(); n++;
      if (t-t0 > 1000) { const f = n*1000/(t-t0); $('ips').textContent = `${Math.round(f)} i/s · ${Math.round(DPR*100)} %`; n = 0; t0 = t;
        if (t-debut > 3000 && !document.hidden) { bon = f > 56 ? bon+1 : 0;
          if (f < 54 && DPR > .8) { DPR = Math.max(.8, DPR*.85); taille(); libre = t+repos*1000; repos = Math.min(120, repos*2); } else if (bon >= 4 && t > libre && DPR < DMAX) { DPR = Math.min(DMAX, DPR/.85); taille(); bon = 0; } } }
      requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); }
} catch (e) { const m = $('msg'); if (m) m.textContent = 'La 3D n’a pas pu démarrer : '+e.message; window.__err = e.stack || String(e); console.error(e); }
