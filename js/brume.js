// La brume : volume calculé par l'image, que chaque coup de sabre ouvre selon son plan.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { MURS, SOL_GLSL } from './terrain.js';
export const NC = 4, DUREE = 6.5, FERME = 2.5;                    // coupes simultanées, tenue, fermeture (s)
const lisse = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
export const largeur = a => a < 0 ? 0 : (.03+1.45*(1-Math.pow(1-Math.min(1, Math.max(0, a-.05)/1.15), 3)))*(1-lisse(DUREE, DUREE+FERME, a));
// bruit rangé une fois pour toutes dans un cube de 64³ qui se répète : une lecture au lieu de seize calculs
function cube() { const n = 64, d = new Uint8Array(n*n*n), h = (x, y, z, s) => { let q = (Math.imul(x, 374761393)+Math.imul(y, 668265263)+Math.imul(z, 1442695041)+s*7919) | 0; q = Math.imul(q^(q>>>13), 1274126177); return ((q^(q>>>16))>>>0)/4294967296; }, f = t => t*t*(3-2*t);
  const v = (x, y, z, p, s) => { x *= p/n; y *= p/n; z *= p/n; const i = x|0, j = y|0, k = z|0, a = f(x-i), b = f(y-j), c = f(z-k), i1 = (i+1)%p, j1 = (j+1)%p, k1 = (k+1)%p, m = (u, w, t) => u+(w-u)*t; return m(m(m(h(i,j,k,s), h(i1,j,k,s), a), m(h(i,j1,k,s), h(i1,j1,k,s), a), b), m(m(h(i,j,k1,s), h(i1,j,k1,s), a), m(h(i,j1,k1,s), h(i1,j1,k1,s), a), b), c); };
  for (let z = 0, q = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, q++) d[q] = 255*(.66*v(x,y,z,8,1)+.24*v(x,y,z,16,2)+.10*v(x,y,z,32,3));
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
// lumière du soleil dans l'air, calculée une fois au chargement et rangée dans un volume (cases de 25 cm) : les rayons sont doux et ne coûtent qu'une lecture
const VT = [128, 72, 288], VOL = 'const vec3 VO=vec3(-16.,0.,-64.),VT=vec3(32.,18.,72.);';
export function rayons(R, profondeur, LM) { const rt = new THREE.WebGL3DRenderTarget(...VT, { format: THREE.RedFormat, depthBuffer: false }); rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; const u = { d: { value: profondeur }, M: { value: LM }, c: { value: 0 } };
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec2 u;uniform highp sampler2D d;uniform mat4 M;uniform float c;${VOL}void main(){float s=0.;for(int i=0;i<48;i++){float k=float(i)+.5,r=.17*sqrt(k/48.),a=k*2.39996;vec3 l=(M*vec4(VO+VT*vec3(u,c),1.)).xyz*.5+.5;l.xy+=vec2(cos(a),sin(a))*r/68.;s+=any(lessThan(l,vec3(0.)))||any(greaterThan(l,vec3(1.)))?1.:step(l.z-.002-.004*(fract(k*.618)-.5),texture2D(d,l.xy).r);}gl_FragColor=vec4(s/48.);}` }));
  for (let i = 0; i < VT[2]; i++) { u.c.value = (i+.5)/VT[2]; R.setRenderTarget(rt, i); q.render(R); } R.setRenderTarget(null); q.material.dispose(); q.dispose(); return rt.texture; }
export class Brume {
  constructor(soleil) { this.tenue = 1; const v = n => Array.from({ length: NC }, () => new THREE.Vector4(0, 0, 0, n)); this.coupes = []; 
    this.u = { tN: {value: cube()}, tD: {value: null}, tL: {value: null}, iP: {value: new THREE.Matrix4()}, iV: {value: new THREE.Matrix4()}, C: {value: new THREE.Vector3()}, S: {value: soleil}, uT: {value: 0}, uI: {value: 0}, nC: {value: 0}, cO: {value: v(0)}, cN: {value: v(0)}, cF: {value: v(0)}, cS: {value: v(0)} };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tD;uniform highp sampler3D tN,tL;uniform mat4 iP,iV;${VOL}uniform vec3 C,S;uniform float uT,uI;uniform int nC;uniform vec4 cO[${NC}],cN[${NC}],cF[${NC}],cS[${NC}];${SOL_GLSL}
      // décalage en damier de 3 x 3 : le mélange final (jeu.js) en fait la moyenne exacte, il ne reste aucune trame
      float neuf(vec2 p){vec2 q=mod(floor(p),3.);float i=q.x+q.y*3.;return (mod(i*4.,9.)+.5)/9.;}
      // cO : origine + âge ; cN : normale + largeur ; cF : direction de frappe ; cS : sens du geste
      float ouvre(vec3 p,float n,out float bord){float o=1.;bord=0.;for(int i=0;i<${NC};i++){if(i>=nC)break;if(cN[i].w<=0.)continue;vec3 q=p-cO[i].xyz;float z=dot(q,cF[i].xyz);if(z<.2||z>30.*min(1.,cO[i].w*2.6)+.5)continue;
        float d=abs(dot(q,cN[i].xyz)+(n-.5)*.55*min(1.,cO[i].w)),w=cN[i].w*(.12+.88*smoothstep(0.,7.,z));if(d>w+.95)continue;float l=abs(dot(q,cS[i].xyz))/(z+1.2);if(l>1.35)continue;float k=(1.-smoothstep(w*.55,w+.12,d))*(1.-smoothstep(.85,1.35,l))*(1.-smoothstep(15.,30.,z));
        o*=1.-k*.985;float e=(d-w-.18)/.34;bord+=exp(-e*e)*min(1.,w*1.4)*(1.-smoothstep(.85,1.35,l))*(1.-smoothstep(10.,22.,z));}return o;}
      // mur le plus proche : les autres sont trop loin pour compter, inutile de les calculer
      float mur(float z){float m=${MURS[0].toFixed(1)};${MURS.slice(1).map((z, i) => `if(z<${((z+MURS[i])/2).toFixed(1)})m=${z.toFixed(1)};`).join('')}return z-m;}
      float dens(vec3 p,out float n){float y=max(p.y-sol(p.z),0.),d=mur(p.z);n=texture(tN,p*vec3(.055,.082,.055)+vec3(uT*.0075,-uT*.0025,uT*.0125)).r;
        float r=.010+.055*exp(-y*1.1)*(.3+1.4*n);if(abs(d)<4.6){d/=1.15+.5*n;r+=2.6*exp(-d*d-max(0.,y-4.5)*.35)*smoothstep(.16,.62,n+.22*exp(-y*.5));}return r;}
      void main(){vec4 v=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);vec3 w=(iV*vec4(v.xyz/v.w,1.)).xyz,d=w-C;float L=min(length(d),50.);d=normalize(d);float j=fract(neuf(gl_FragCoord.xy)+uI*.0687),c=dot(d,S),g=.62,ph=.10+(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.085;vec3 a=vec3(0.);float T=1.,t0=0.,om=.97,mu=0.;
        // pas réguliers dans le monde, fins dans les murs et larges ailleurs : rien de ce qui est caché derrière ne laisse de trace
        for(int i=0;i<40;i++){if(t0>=L)break;float wz=abs(mur(C.z+d.z*t0)),st=.42+.10*t0;float fin=.36+.022*t0;st=wz<3.3?min(st,fin):min(st,max(fin,(wz-3.3)/max(abs(d.z),.15)+.05));st=min(st,L-t0);float t=t0+st*j;t0+=st;if(t<.35)continue;vec3 p=C+d*t;float n,n2,b,b2;float r=dens(p,n)+.014*smoothstep(18.,46.,t);float o=ouvre(p,n,b);r=r*o*(1.+.9*b*o);if(r*st<.0006)continue;
          // ombre de la brume sur elle-même : un pas sur deux, elle varie lentement
          vec3 P=p+S*.9+vec3(0.,.25,0.);if(abs(mur(P.z))>=4.6){om=.97;mu=0.;}else if((mu=1.-mu)>.5){float q=dens(P,n2);if(q>.12)q*=ouvre(p+S*.9,n2,b2);om=exp(-q*.75);}float vis=texture(tL,(p-VO)/VT).r;
          vec3 s=vec3(1.24,.93,.60)*(ph*3.1*vis*om)+vec3(.245,.312,.372)*(.55+.45*om)+vec3(.50,.35,.20)*b*.25;s*=.52+.96*n;float e=exp(-r*st);if(T*e<.03){a+=T*s;T=0.;break;}a+=T*(1.-e)*s;T*=e;}
        gl_FragColor=vec4(a,T);}` }); }
  coupe(o, f, s) { const n = new THREE.Vector3().crossVectors(f, s).normalize(); if (this.coupes.length >= NC) this.coupes.shift(); this.coupes.push({ o: o.clone(), f: f.clone(), s: s.clone(), n, a: 0 }); }
  // tenue : une amélioration du joueur ralentit le temps tant que la coupe est ouverte, elle ne change ni l'ouverture ni la fermeture
  avance(dt) { for (const c of this.coupes) c.a += dt < 1 && c.a > 1.2 && c.a < DUREE ? dt/this.tenue : dt; this.coupes = this.coupes.filter(c => c.a < DUREE+FERME); this.u.nC.value = this.coupes.length; for (let i = 0; i < NC; i++) { const c = this.coupes[i], w = c ? largeur(c.a) : 0; this.u.cN.value[i].w = w; if (!c) continue; this.u.cO.value[i].set(c.o.x, c.o.y, c.o.z, c.a); this.u.cN.value[i].set(c.n.x, c.n.y, c.n.z, w); this.u.cF.value[i].set(c.f.x, c.f.y, c.f.z, 0); this.u.cS.value[i].set(c.s.x, c.s.y, c.s.z, 0); } }
  // peut-on franchir le mur situé en z ? Oui si une coupe assez ouverte l'a touché de près
  passe(z) { return this.coupes.some(c => largeur(c.a) > .75 && c.o.z > z-.5 && c.o.z-z < 7 && c.f.z < -.45); }
}
