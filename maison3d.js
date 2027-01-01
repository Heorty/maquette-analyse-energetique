// La maison en 3D : maison d’exemple, pilotée par l'heure de la page.
import*as THREE from'three';
import{OrbitControls}from'three/addons/controls/OrbitControls.js';
import{GLTFLoader}from'three/addons/loaders/GLTFLoader.js';

const $=i=>document.getElementById(i),boite=window.scene3d,cv=boite.querySelector('canvas'),attente=boite.querySelector('#attente'),bulles=[...boite.querySelectorAll('.bulle')];
const V=(x,y,z)=>new THREE.Vector3(x,z,-y); // repère du modèle (z vers le haut) vers three.js
let D,parts=[],feu=[],poele,braise,lueur,need=false,vueFaite='';
const fus={};

async function go(){
 const R=new THREE.WebGLRenderer({canvas:cv,antialias:true});
 R.setPixelRatio(Math.min(devicePixelRatio,1.5));R.toneMapping=THREE.NeutralToneMapping;R.shadowMap.enabled=true;R.shadowMap.autoUpdate=false;
 const S=new THREE.Scene(),ciel=new THREE.Color('#cfe0ee');S.background=ciel;S.fog=new THREE.Fog(ciel,400,9000);
 const cam=new THREE.PerspectiveCamera(42,1,.3,20000),oc=new OrbitControls(cam,cv);oc.maxPolarAngle=1.45;oc.minDistance=10;oc.maxDistance=120;oc.enablePan=false;oc.enableZoom=false;
 const sun=new THREE.DirectionalLight('#fff1da',3),hem=new THREE.HemisphereLight('#dfe8f0','#a9a48c',2);S.add(sun,sun.target,hem);
 sun.target.position.copy(V(5,3,2));sun.castShadow=true;sun.shadow.mapSize.setScalar(2048);Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:300});sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;

 const lire=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r.arrayBuffer()};
 const[g,j,b]=await Promise.all([lire('maison.bin'),lire('maison.json'),lire('feuilles.bin')]);
 D=JSON.parse(new TextDecoder().decode(j));
 const G=await new GLTFLoader().parseAsync(g,'');G.scene.updateMatrixWorld(true);
 for(const o of[...G.scene.children]){const l=o.userData.calque,n=o.userData.name||o.name;if(l=='nap'||l=='don'||/en fleur/i.test(n))continue;const bb=new THREE.Box3().setFromObject(o);
  const gr=l=='ext'&&/^(Terrasse|Garde-corps|Appentis|Auvent)/.test(n)?'extx':l=='meu'&&bb.min.y>2.6&&!/^Linge/.test(n)?'meux':l;o.traverse(q=>{if(q.isMesh)q.material.side=2});parts.push({o,g:gr,l})}
 for(const gr of new Set(parts.map(q=>q.g)))fusion(S,gr);
 raccord(S);feuillage(S,new Int16Array(b));faitPoele(S);const sols=pieces(S),repere=faitRepere(S);
 attente.hidden=true;

 const VUES={ext:[[-11,-22,19],[5,4,2.5]],etage:[[2.2,-8,23],[4.3,4.6,2.8]]};
 const dessine=()=>{need=false;R.render(S,cam);placer()};
 const wake=()=>{if(!need){need=true;requestAnimationFrame(dessine)}};
 oc.addEventListener('change',wake);

 const NUIT=new THREE.Color('#1b2a44'),AUBE=new THREE.Color('#e9c9b4'),JOUR=new THREE.Color('#cfe0ee');
 let dernierSoleil='',saisonFaite=false;
 function soleil(heure){
  const[e,a]=soleilDe(saisonFaite?195:15,heure-(saisonFaite?2:1)),A=a*Math.PI/180,E=e*Math.PI/180;
  const leve=e>0&&e>D.horizon[Math.round(a)%360];          // au-dessus des crêtes ?
  const jour=Math.max(0,Math.min(1,(e+6)/14));
  if(jour<.5)ciel.copy(NUIT).lerp(AUBE,jour*2);else ciel.copy(AUBE).lerp(JOUR,jour*2-1);
  boite.style.background='#'+ciel.getHexString();
  const x=Math.cos(E)*(Math.sin(A)*.906+Math.cos(A)*.423),y=Math.cos(E)*(-Math.sin(A)*.423+Math.cos(A)*.906);
  sun.position.copy(V(5+x*100,3+y*100,2+Math.max(.08,Math.sin(E))*100));
  sun.intensity=leve?2.5:0;hem.intensity=1.6+.6*jour;
  const t=$('v-soleil');if(t)t.textContent=leve?'soleil sur la maison':e>0?'soleil derrière les crêtes':'nuit';
  R.shadowMap.needsUpdate=true;
 }
 // les bulles s'écartent de la maison, reliées à leur point par un trait, sans se recouvrir
 const NS='http://www.w3.org/2000/svg',traits=boite.querySelector('#traits');
 for(const t of bulles){t.trait=document.createElementNS(NS,'g');t.trait.innerHTML='<line/><circle r="4.5"/>';t.trait.style.setProperty('--c',t.style.getPropertyValue('--c'));traits.append(t.trait)}
 function placer(){
  const e=window.etat(),w=boite.clientWidth,h=boite.clientHeight,hautMin=e.app?(w<900?6:vueFaite==='ext'?142:84):8,basMax=h-(e.app?(w<900?60:e.marge+8):66),pris=[],p=new THREE.Vector3();
  p.copy(V(4,5,3)).project(cam);const cx=(p.x+1)/2*w,cy=(1-p.y)/2*h,ecart=e.vue==='ext'?Math.min(w,h)*.15:0,L=[];
  for(const t of bulles){const vis=t.dataset.v.split(' ').includes(e.vue)&&(!t.dataset.ou||t.dataset.ou==='hors-etage'&&!(e.app&&e.vue==='etage')||e.app&&(t.dataset.ou==='app'||t.dataset.ou==='avance'&&e.avance));
   p.copy(V(...t.dataset.p.split(',').map(Number))).project(cam);
   if(!vis||p.z>1){t.style.visibility='hidden';t.trait.style.display='none';continue}
   const ax=(p.x+1)/2*w,ay=(1-p.y)/2*h,n=Math.hypot(ax-cx,ay-cy)||1;
   L.push({t,ax,ay,x:ax+(ax-cx)/n*ecart*1.4,y:'bas'in t.dataset?ay+32:ay+(ay-cy)/n*ecart-(ecart?8:42),w:t.offsetWidth,h:t.offsetHeight})}
  for(const q of L)if('bas'in q.t.dataset)pris.push({x:q.ax-11,y:q.ay-11,w:22,h:22}); // le capteur reste visible
  for(const q of L.sort((a,b)=>('bas'in b.t.dataset)-('bas'in a.t.dataset)||a.y-b.y)){
   const x=Math.max(6,Math.min(w-q.w-6,q.x-q.w/2)),libre=y=>!pris.some(o=>x<o.x+o.w+5&&x+q.w+5>o.x&&y<o.y+o.h+5&&y+q.h+5>o.y),borne=y=>Math.max(hautMin,Math.min(basMax-q.h,y)),y0=borne(q.y-q.h/2);
   let y=null;for(let d=0;d<h;d+=6){const v=[borne(y0+d),borne(y0-d)].find(libre);if(v!==undefined){y=v;break}}
   // plus de place : mieux vaut une bulle de moins que deux l'une sur l'autre
   if(y===null||basMax-hautMin<q.h){q.t.style.visibility='hidden';q.t.trait.style.display='none';continue}
   pris.push({x,y,w:q.w,h:q.h});q.t.style.visibility='visible';q.t.style.transform=`translate(${x}px,${y}px)`;
   const[l,o]=q.t.trait.children;q.t.trait.style.display=q.t.dataset.f==='soleil'?'none':'';l.setAttribute('x1',x+q.w/2);l.setAttribute('y1',y+q.h/2);l.setAttribute('x2',q.ax);l.setAttribute('y2',q.ay);o.setAttribute('cx',q.ax);o.setAttribute('cy',q.ay)}
 }
 function voir(v){
  const[p,t]=VUES[v],ratio=boite.clientWidth/boite.clientHeight||1.5;oc.target.copy(V(...t));cam.position.copy(V(...p));
  cam.position.sub(oc.target).multiplyScalar((window.etat().app?(boite.clientWidth<900?(v==='ext'?.85:.9):v==='ext'?1.2:1.32):v==='ext'?1.05:.95)*(ratio<1.4?Math.min(1.7,1.4/ratio):1)).add(oc.target);oc.update();
  const nv=v==='ext'?2:1;sols.visible=nv===1;
  for(const gr in fus){const vis=!((gr==='toi'&&nv<2)||(gr.startsWith('meu')&&nv===2));for(const m of fus[gr])m.visible=vis}
  poele.visible=nv===1;repere.visible=nv===1;vueFaite=v;R.shadowMap.needsUpdate=true;
 }
 function maj(){
  const e=window.etat();
  if(e.vue!==vueFaite)voir(e.vue);
  cv.style.touchAction=e.app?'none':'pan-y'; // sur le site, le doigt doit pouvoir faire défiler la page
  if(!!e.ete!==saisonFaite){saisonFaite=!!e.ete;for(const[G,h,v]of SOLS)G.setAttribute('color',saisonFaite?v:h);bande.material.color.set(saisonFaite?'#6f8a4c':'#d3dade');for(const x of ETE)x.visible=saisonFaite;dernierSoleil=''}
  const k0=e.ete?6.4:0; // l'été, la même échelle de couleur, décalée : jaune à 24 °C, orange à 27
  if(e.heure!==dernierSoleil){dernierSoleil=e.heure;soleil(e.heure)}
  lueur.intensity=e.feu&&e.vue==='etage'?14:0;teinte(sols.userData.salon.material.color,e.salon-k0);
  for(const k of['chambre','bureau']){const c=sols.userData[k].material;c.opacity=e.avance?.72:.55;if(e.avance)teinte(c.color,e[k]-k0);else c.color.set('#8d979c')}
  cam.setViewOffset(boite.clientWidth,boite.clientHeight,0,e.marge?e.marge/2-38:0,boite.clientWidth,boite.clientHeight);
  braise.emissive.set(e.feu?'#ff7a1a':'#000000');braise.color.set(e.feu?'#3a1c0c':'#111111');
  wake();
 }
 new ResizeObserver(()=>{const w=boite.clientWidth,h=boite.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(vueFaite)voir(vueFaite);wake()}).observe(boite);
 // toucher le sol d'une pièce ouvre sa fiche
 const rayon=new THREE.Raycaster(),clic=new THREE.Vector2();let x0,y0;
 cv.addEventListener('pointerdown',e=>{x0=e.clientX;y0=e.clientY});
 cv.addEventListener('pointerup',e=>{if(!window.etat().app||vueFaite!=='etage'||Math.hypot(e.clientX-x0,e.clientY-y0)>6)return;const r=cv.getBoundingClientRect();clic.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);rayon.setFromCamera(clic,cam);const t=rayon.intersectObjects(sols.children)[0];const q=t?.object.userData.piece;window.ouvrirFiche(q==='bureau'&&!window.etat().avance?'autre':q)});
 addEventListener('maj',maj);
 R.setSize(boite.clientWidth,boite.clientHeight,false);cam.aspect=boite.clientWidth/boite.clientHeight;cam.updateProjectionMatrix();
 maj();
 // une seule entrée en scène : la caméra descend vers la maison
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const fin=cam.position.clone().sub(oc.target),axe=new THREE.Vector3(0,1,0),t0=performance.now();let stop=false;
  cv.addEventListener('pointerdown',()=>stop=true,{once:true});
  const pas=t=>{if(stop||vueFaite!=='ext')return;const q=Math.min(1,(t-t0)/2000),k=(1-q)**3;cam.position.copy(fin).multiplyScalar(1+.8*k).applyAxisAngle(axe,-.7*k).add(oc.target);oc.update();wake();if(q<1)requestAnimationFrame(pas)};
  requestAnimationFrame(pas);
 }
}

// Position du soleil (élévation, azimut) pour le jour j de l'année, heure UTC, à la maison
function soleilDe(j,ut){const g=2*Math.PI/365*(j-1+(ut-12)/24),c=Math.cos,s=Math.sin,L=45.5*Math.PI/180,eq=229.18*(.000075+.001868*c(g)-.032077*s(g)-.014615*c(2*g)-.040849*s(2*g)),d=.006918-.399912*c(g)+.070257*s(g)-.006758*c(2*g)+.000907*s(2*g),H=((ut*60+eq+4*6)/4-180)*Math.PI/180;
 return[Math.asin(s(L)*s(d)+c(L)*c(d)*c(H))*180/Math.PI,(Math.atan2(-c(d)*s(H),s(d)*c(L)-c(d)*s(L)*c(H))*180/Math.PI+360)%360]}

const SOLS=[],ETE=[];let bande; // couleurs du sol selon la saison, feuilles d'été
const NEIGE=[.82,.87,.92]; // une journée de janvier : le sol est enneigé
// Réunit les objets d'un même calque pour alléger le dessin
function fusion(S,g){const M=new Map(),v=new THREE.Vector3(),nm=new THREE.Matrix3();fus[g]=[];
 for(const q of parts)if(q.g==g)q.o.traverse(o=>{if(!o.isMesh)return;const k=/^(Vitrage|Grillage)/.test(o.material.name)?'verre':'plein';if(!M.has(k))M.set(k,[]);M.get(k).push(o)});
 for(const[k,L]of M){let nv=0,ni=0;for(const o of L){nv+=o.geometry.attributes.position.count;ni+=o.geometry.index.count}
  const P=new Float32Array(nv*3),N=new Int8Array(nv*3),C=new Uint16Array(nv*3),E=new Uint16Array(nv*3),I=new Uint32Array(ni);let a=0,b=0;
  for(const o of L){const p=o.geometry.attributes.position,n=o.geometry.attributes.normal,c=o.geometry.attributes.color,x=o.geometry.index,k0=o.material.color.toArray(),uc=o.material.vertexColors&&c,ng=g=='ter'||g=='rel'?.78:0;nm.getNormalMatrix(o.matrixWorld);
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).toArray(P,(a+i)*3);v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();for(let j=0;j<3;j++){N[(a+i)*3+j]=Math.round(v.getComponent(j)*127);C[(a+i)*3+j]=Math.round(Math.min(1,(uc?c.getComponent(i,j):k0[j])*(1-ng)+NEIGE[j]*ng)*65535);E[(a+i)*3+j]=Math.round(Math.min(1,(uc?c.getComponent(i,j):1)*k0[j])*65535)}}
   for(let i=0;i<x.count;i++)I[b+i]=x.getX(i)+a;a+=p.count;b+=x.count}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3,true));G.setAttribute('color',new THREE.BufferAttribute(C,3,true));G.setIndex(new THREE.BufferAttribute(I,1));if(g=='ter'||g=='rel')SOLS.push([G,G.attributes.color,new THREE.BufferAttribute(E,3,true)]);
  const t=k=='verre',e=new THREE.Mesh(G,new THREE.MeshLambertMaterial({vertexColors:true,side:2,transparent:t,opacity:t?.32:1,depthWrite:!t}));e.castShadow=!t&&g!='ter'&&g!='rel';e.receiveShadow=g!='rel';S.add(e);fus[g].push(e)}}

// Bande verte qui ferme le jour entre le terrain détaillé et le relief
function raccord(S){const q=parts.find(q=>q.l=='rel'),rr=new THREE.Raycaster(),P=[],I=[],L=[];
 const terre=(x,y)=>{const a=Math.max(0,Math.min(98.99,(x+17)*2)),b=Math.max(0,Math.min(98.99,(y+24)*2)),i=a|0,j=b|0,u=a-i,v=b-j,s=D.sol;return(s[j][i]*(1-u)+s[j][i+1]*u)*(1-v)+(s[j+1][i]*(1-u)+s[j+1][i+1]*u)*v};
 for(let x=-17;x<33;x+=1)L.push([x,-24,0,-1]);for(let y=-24;y<26;y+=1)L.push([33,y,1,0]);for(let x=33;x>-17;x-=1)L.push([x,26,0,1]);for(let y=26;y>=-24;y-=1)L.push([-17,y,-1,0]);
 let z0=0;for(const[x,y,a,b]of L){let z=null;for(const d of[.1,.5,1.2,2.5]){rr.set(V(x+a*d,y+b*d,300),new THREE.Vector3(0,-1,0));const t=rr.intersectObject(q.o,true)[0];if(t){z=t.point.y;break}}z0=z??z0;const t=terre(x,y);P.push(...V(x+a*.04,y+b*.04,Math.min(t,z0)-1.5),...V(x+a*.04,y+b*.04,Math.max(t,z0)+.02))}
 for(let i=0;i<L.length-1;i++)I.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();S.add(bande=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:'#d3dade',side:2})))}

// Feuilles des arbres (en janvier, seules les persistantes restent)
function feuillage(S,A){const o=new THREE.Object3D(),c=new THREE.Color(),a=new THREE.Color(),b=new THREE.Color();o.rotation.order='ZYX';let s=7;const al=()=>(s=(s*16807)%2147483647)/2147483647;
 for(const f of D.feuilles){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(f.tri,3));g.computeVertexNormals();
  const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({side:2}),Math.ceil(f.n*.35));a.setRGB(...f.a);b.setRGB(...f.b);
  for(let i=0;i<m.count;i++){const k=(f.debut+i)*7;o.position.set(A[k]/100,A[k+1]/100,A[k+2]/100);o.rotation.set(A[k+3]/1e4,A[k+4]/1e4,A[k+5]/1e4,'ZYX');o.scale.setScalar(A[k+6]/1000*f.k*1.55);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.copy(a).lerp(b,al()).multiplyScalar(1.15))}
  m.rotation.x=-Math.PI/2;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;S.add(m);feu.push(m);if(!f.persistant){m.visible=false;ETE.push(m)}}}

// Sol de chaque pièce : le séjour prend la couleur de sa température, les autres restent grises (pas de mesure)
const ECHELLE=[[15,'#5b9fc4'],[17.7,'#f1cf7a'],[21,'#df6b3a']].map(([t,c])=>[t,new THREE.Color(c)]);
function teinte(c,t){const[a,b]=t<ECHELLE[1][0]?ECHELLE:ECHELLE.slice(1);c.copy(a[1]).lerp(b[1],Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))))}
function pieces(S){const g=new THREE.Group();for(const[c,n,,p]of D.pieces){if(c!=='ple'||/Placard|Escalier/.test(n))continue;const s=new THREE.Shape(p.map(([x,y])=>new THREE.Vector2(x,y))),salon=/Séjour/.test(n);
  const m=new THREE.Mesh(new THREE.ShapeGeometry(s),new THREE.MeshBasicMaterial({color:'#8d979c',transparent:true,opacity:salon?.72:.55,side:2,depthWrite:false,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.y=2.825;m.userData.piece=salon?'salon':n==='Chambre'?'chambre':n==='Pièce 1'?'bureau':'autre';g.userData[m.userData.piece]=m;g.add(m)}
 S.add(g);return g}

// Le poêle est dans le modèle : on ajoute la lueur du feu derrière sa vitre
function faitPoele(S){poele=new THREE.Group();braise=new THREE.MeshLambertMaterial({color:'#111111'});const q=new THREE.Mesh(new THREE.PlaneGeometry(.32,.36),braise);q.position.copy(V(6.96,3.65,3.45));q.rotation.y=Math.PI;q.material.side=2;poele.add(q);lueur=new THREE.PointLight('#ff8a3a',0,6,1.6);lueur.position.copy(V(6.96,3.2,3.6));poele.add(lueur);S.add(poele)}

// Le capteur ne fait que 7 cm : un anneau vert, toujours visible à l'étage, le fait repérer
function faitRepere(S){const a=new THREE.Mesh(new THREE.RingGeometry(.3,.42,40),new THREE.MeshBasicMaterial({color:'#2f8f4e',side:2,depthTest:false,transparent:true,toneMapped:false}));a.position.copy(V(4.29,4.56,3.46));a.renderOrder=9;a.onBeforeRender=(r,s,c)=>{a.quaternion.copy(c.quaternion);a.updateMatrixWorld()};S.add(a);return a}

go().catch(e=>{console.error(e);const t=attente.querySelector('b');t.textContent='La maison en 3D ne s’affiche pas sur cet appareil. Le reste de la page fonctionne.'});
