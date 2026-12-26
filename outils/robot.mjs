// Un joueur simulé affronte le guerrier, sans image : victoires, blessures, durée, défauts chiffrés. À relancer après chaque réglage du combat.
// node outils/robot.mjs [duels] ['{"vie":2,"portee":1}'] ['{"sabre":"nuit","armure":true}']   le second donne des améliorations déjà acquises, le troisième l'équipement (demande playwright-core et Chrome)
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const root=new URL('..', import.meta.url).pathname, N=+(process.argv[2]||12), mt={'.js':'text/javascript','.html':'text/html','.glb':'model/gltf-binary','.json':'application/json'};
const srv=http.createServer((q,s)=>{const p=new URL(q.url,'http://x').pathname,f=path.join(root,p.endsWith('/')?p+'index.html':p);if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':mt[path.extname(f)]||'text/plain'});fs.createReadStream(f).pipe(s);}).listen(0);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:320,height:150}}); p.on('pageerror',e=>console.log('PAGE',e.message)); p.on('console',m=>m.type()==='error'&&!/Failed to load/.test(m.text())&&console.log(m.text().slice(0,600)));
await p.addInitScript(()=>{window.__TEST={dpr:.3};}); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(()=>window.__pret||window.__err,null,{timeout:180000}); const er=await p.evaluate(()=>window.__err); if(er)console.log(er);
const r=await p.evaluate(([N,niveaux,equip])=>{ Object.assign(__prog.n,niveaux); __prog.applique(); Object.assign(__equip.e,equip); __equip.applique(); let g=7; const al=()=>{g=(g*16807)%2147483647;return g/2147483647;}, no=(m,s)=>m+s*Math.sqrt(-2*Math.log(al()+1e-9))*Math.cos(6.283*al()); __duel.hasard=al; const S={};
  const profils={ debutant:{r:.42,s:.17,faux:.30,rep:.50}, moyen:{r:.34,s:.10,faux:.12,rep:.38}, moyen_sort:{r:.34,s:.10,faux:.12,rep:.38,sort:1}, bon:{r:.28,s:.055,faux:.03,rep:.30}, bon_sort:{r:.28,s:.055,faux:.03,rep:.30,sort:1}, martele:{m:.32}, martele_varie:{m:.32,v:1}, immobile:{} , recule:{fuite:1,r:.34,s:.1,faux:.12,rep:.4} };
  const tete=new __cam.position.constructor(), pr={}, ec=[], vit=[]; let glisse=0, prevP=null, prevG=null;
  for(const [n,o] of Object.entries(profils)){ const R=S[n]={gagne:0,perdu:0,nul:0,duree:0,pare:0,blesse:0,touche:0,bloque:0,evite:0,corbeau:0,absorbe:0,vie:0};
    for(let d=0;d<N;d++){ __J.x=0;__J.cap=0;__J.v=0;__J.z=-45.5;__E.avance=0;__ennemi.recommence();__ennemi.vu=false;__duel.remet();__duel.journal.length=0;__duel.voile=0; __sort.charge=__sort.depart?__sort.o.charge:0; __sort.t=-1; let t=0,plan=null,vu=null,proch=1,fin=null;
      while(t<90&&!fin){ const e=__ennemi,D=__duel,a=e.attaque; __E.avance=0;
        if(o.fuite&&a&&e.t<a.contact&&al()<1) __E.avance=-1; else if(D.la&&D.d>2.9&&!a) __E.avance=.5;
        if(o.m){ if(t>proch&&D.la&&D.d<3){ proch=t+o.m; const w=o.v?[[-1,-.2],[1,-.2],[-.7,-.7],[.7,-.7],[0,-1]][Math.floor(al()*5)]:[-.7,-.7]; __coup(...w);} }
        else if(o.r){ if(a&&vu!==a&&!D.juge){ vu=a; const T=(a.contact-e.t); const q=Math.max(o.r,no(T-.17,o.s)); const s=a.sens; let c=[-s[0]*.9,s[1]?.35:-.2]; if(al()<o.faux)c=[s[0],s[1]||.1]; plan={t:t+q,c}; }
          if(!a) vu=null; if(o.sort&&__sort.pret&&!a&&!e.ouvert&&D.la&&D.d<2.7){ __sort.tenu=9; __sort.relache(); } if(e.ouvert&&!plan&&D.d<2.4&&!D.att){ D.att=1; plan={t:t+Math.max(.2,no(o.rep,.06)),c:[al()<.5?-.8:.8,-.6]}; } if(!e.ouvert) D.att=0;
          if(plan&&t>=plan.t){ __coup(...plan.c); plan=null; } }
        __pas(1/60); t+=1/60;
        // contrôles : tête adverse trop près de l'œil, valeurs folles, distance, écart des lames
        __ennemi.tete.getWorldPosition(tete); const dt=tete.distanceTo(__cam.position); if(dt<(pr.d??9)) { pr.d=dt; pr.g=e.geste; pr.t=e.t; } if(!isFinite(__cam.position.z)||!isFinite(e.g.position.z)) return 'NaN '+n+' '+t;
        if(D.vieJ<=0) fin='perdu'; else if(D.vieE<=0) fin='gagne'; }
      R[fin||'nul']++; R.duree+=t; R.vie+=fin==='gagne'?__duel.vieJ:0; for(const [,x] of __duel.journal) if(x in R&&x!=='perdu') R[x]++; if(__sabre.ecart!==undefined) ec.push(__sabre.ecart); __duel.mort=-1; __duel.chute=-1; }
    R.duree=+(R.duree/N).toFixed(1); }
  ec.sort((a,b)=>a-b); return { S, tete_la_plus_proche:pr, ecart_lames:[ec[ec.length>>1],ec[ec.length-1]] }; },[N,JSON.parse(process.argv[3]||'{}'),JSON.parse(process.argv[4]||'{}')]);
if(r.S){ console.table(r.S); delete r.S; } console.log(JSON.stringify(r)); await b.close(); srv.close();
