// Pages, frise de la journée, commande. Tout fonctionne même si la 3D ne charge pas.
const $=i=>document.getElementById(i),tous=s=>document.querySelectorAll(s);
const scene=window.scene3d=$('t-scene').content.firstElementChild,$q=s=>scene.querySelector(s);
const APP=['maison','menu','habitudes','reglages','conseils','suivi','pieces','historique','chiffres','mon-boitier','semaine','bilan','vacances','entretien','proche'];
// Les deux abonnements : changer un prix ou un nombre de capteurs ici suffit, tout le site suit.
const OFFRES={essentiel:{nom:'Essentiel',prix:5,capteurs:1},avance:{nom:'Avancé',prix:10,capteurs:3}},CAUTION=50; // euros par mois ; caution par capteur
const AVANCEES=['pieces','historique','chiffres','vacances','entretien','proche'];
// Ce qui donne une raison de rester abonné. Mettre false pour retirer une idée de tout le tableau de bord.
const FIDELITE={semaine:true,bilan:true,vacances:true,entretien:true,proche:true};
const HIVERNALES=['suivi','historique','chiffres','vacances','entretien']; // pages qui n'ont de sens que l'hiver
let ete=false;let avance=false;
const calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fr=(x,d=1)=>x.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});
const hm=h=>{const m=Math.round(h*60)%60;return Math.floor(h)+'\u00a0h'+(m?'\u00a0'+String(m).padStart(2,'0'):'')};

// ---- Les réponses du client. L'exemple perd 130 W/°C, garde la chaleur 55 h ; les autres maisons en sont déduites.
// prix : décembre 2026. utile : kWh de chaleur rendus par unité achetée, rendement compris.
const ENERGIES={
 granules:{nom:'Poêle à granulés',court:'poêle',prix:406,l:'Prix, € la tonne',par:1000,utile:4.23,u:'kg'},
 buches:{nom:'Poêle à bûches',court:'poêle',prix:130,l:'Prix, € le stère',par:1,utile:1600,u:'stère',d:2},
 gaz:{nom:'Chaudière au gaz',court:'chaudière',prix:.169,l:'Prix, € le kWh',par:1,utile:.9,u:'kWh'},
 fioul:{nom:'Chaudière au fioul',court:'chaudière',prix:1.54,l:'Prix, € le litre',par:1,utile:9,u:'L'},
 elec:{nom:'Radiateurs électriques',court:'radiateurs',prix:.2,l:'Prix, € le kWh',par:1,utile:1,u:'kWh'},
 pac:{nom:'Pompe à chaleur',court:'pompe à chaleur',prix:.2,l:'Prix, € le kWh',par:1,utile:2.8,u:'kWh'}};
// s_ : du lundi au vendredi, w_ : le week-end. Présence (lever, départ, retour, coucher), puis horaires actuels du chauffage.
const EXEMPLE={surface:77,toit:'inconnu',murs:'inconnu',vitres:'inconnu',energie:'granules',kw:15,prix:406,fragile:false,clim:false,c:20,ta:16,tn:16,ce:26,
 s_lever:7.5,s_vide:true,s_dep:9,s_ret:18.5,s_cou:22.5,s_d1:5,s_f1:8.5,s_d2:17,s_f2:22,
 w_lever:8.5,w_vide:false,w_dep:10,w_ret:17,w_cou:23,w_d1:6,w_f1:10,w_d2:17,w_f2:22.5};
const HEURES=['d1','f1','d2','f2'];
const PERTES={toit:{isole:.85,non:1.25},murs:{isole:.85,non:1.2},vitres:{double:.95,simple:1.1}};
const M={...EXEMPLE};try{const m=JSON.parse(localStorage.getItem('ma-maison')||'{}');for(const k in EXEMPLE)if(typeof m[k]===typeof EXEMPLE[k])M[k]=m[k];if(!ENERGIES[M.energie])M.energie='granules'}catch{}
const pertes=()=>['toit','murs','vitres'].reduce((x,k)=>x*(PERTES[k][M[k]]||1),130*M.surface/77),reserve=()=>130*55*M.surface/77;
// kWh contenus dans une unité achetée, et kg de CO2 par kWh : arrêté du diagnostic de performance énergétique, annexes 3 et 4
const CARBONE={granules:[4.6,.030],buches:[1680,.030],gaz:[1,.227],fioul:[9.97,.324],elec:[1,.079],pac:[1,.079]};
// eu : des euros économisés sur le chauffage
function eco(eu,k=M.energie,prix){const e=ENERGIES[k],n=eu/((prix??M.prix)/e.par),kwh=n*CARBONE[k][0],rond=x=>x>=100?Math.round(x/10)*10:Math.round(x);
 return{kwh:rond(kwh),co2:rond(kwh*CARBONE[k][1]),quoi:k==='granules'?`${fr(Math.round(n/1.5)/10,n<150&&Math.round(n/1.5)%10?1:0)} ${n<30?'sac':'sacs'} de granulés de 15 kg`:k==='buches'?`${fr(n,2)} stère de bois`:k==='fioul'?`${fr(n,0)} litres de fioul`:`${fr(rond(n),0)} kWh ${k==='gaz'?'de gaz':'d’électricité'}`}}
const energie=()=>ENERGIES[M.energie],kwhPrix=()=>M.prix/energie().par/energie().utile;
const DEHORS=[-.8,-1.5,-1.9,-2,-1.9,-1.5,-.8,0,1,2,3,4,4.8,5.5,5.9,6,5.9,5.5,4.8,4,3,2,1,0,-.8];
const lire=(t,h)=>{const x=Math.min(24,Math.max(0,h))/24*(t.length-1),i=Math.min(t.length-2,x|0);return t[i]+(t[i+1]-t[i])*(x-i)};
const REGLAGES=['c','ta','tn',...['s_','w_'].flatMap(t=>HEURES.map(k=>t+k))];
const prog=()=>Object.fromEntries(REGLAGES.map(k=>[k,M[k]])),ACTUEL=prog(),R={...ACTUEL}; // R : les réglages essayés
// L'historique : les sept derniers jours de la démonstration. e : écart de température dehors avec une journée moyenne de janvier.
const JOURS=[['jeudi 7',-1],['vendredi 8',0],['samedi 9',1.5],['dimanche 10',2],['lundi 11',-.5],['mardi 12',-2],['mercredi 13',0]].map(([nom,e],i)=>({nom,e,t:i===2||i===3?'w_':'s_',court:nom.slice(0,3)+' '+nom.split(' ')[1]}));
const dehors=(j,h)=>lire(DEHORS,h)+JOURS[j].e;
const allume=(r,h,t)=>(h>=r[t+'d1']&&h<r[t+'f1'])||(h>=r[t+'d2']&&h<r[t+'f2']);
const presence=t=>M[t+'vide']?[[M[t+'lever'],M[t+'dep']],[M[t+'ret'],M[t+'cou']]]:[[M[t+'lever'],M[t+'cou']]];
const moment=(t,h)=>presence(t).some(([a,b])=>h>=a&&h<b)?'la':h<M[t+'lever']||h>=M[t+'cou']?'nuit':'vide';
const APPORTS=.85; // part de la chaleur fournie par le chauffage ; le reste vient du soleil, de la cuisine et des habitants
// Une semaine, quart d'heure par quart d'heure : T, température du salon ; Q, chaleur fournie en kWh
function simuler(r){const H=pertes(),C=reserve(),dt=.25;let T=17,S;
 for(let s=0;s<3;s++)S=JOURS.map((J,j)=>{const t=[T],Q=[];for(let k=0;k<96;k++){const h=k*dt,froid=T-H*(T-dehors(j,h))*dt/C,but=allume(r,h,J.t)?r.c:moment(J.t,h)==='vide'?r.ta:r.tn;
  T=Math.max(froid,Math.min(but,froid+M.kw*1000*dt/C));Q.push((T-froid)*C/1000*APPORTS);t.push(T)}return{T:t,Q}});
 return S}
const somme=t=>t.reduce((a,b)=>a+b,0),chaleur=S=>somme(S.map(d=>somme(d.Q)));
let AVANT=simuler(ACTUEL),ESSAI=AVANT,jour=JOURS.length-1;
const gain=r=>Math.round((chaleur(AVANT)-chaleur(simuler(r)))/7*220*kwhPrix()/5)*5; // euros par an sur 220 jours de chauffe, à 5 € près
const semaine=()=>chaleur(AVANT);
const quantite=k=>k/energie().utile,qte=(k,d)=>fr(quantite(k),d??energie().d??(quantite(k)<10?1:0))+' '+energie().u;
// déjà chaud, et personne pour en profiter : quarts d'heure de chauffe à température atteinte, hors présence
const inutile=(S,j,r)=>{const L=[],t=JOURS[j].t;for(let k=0;k<96;k++){const h=k/4;if(allume(r,h,t)&&moment(t,h)!=='la'&&S[j].T[k]>=r.c-.15){const d=L.at(-1);if(d&&d[1]===h)d[1]=h+.25;else L.push([h,h+.25])}}return L};
const heuresInutiles=()=>somme(JOURS.flatMap((_,j)=>inutile(AVANT,j,ACTUEL).map(([a,b])=>b-a)));

// Les conseils : on essaie chaque réglage, on garde ceux qui font gagner sans perdre en confort quand quelqu'un est là
let IDEES=[];
function chercher(){
 const A=ACTUEL,mer=JOURS.length-1,m=k=>M['s_'+k],bon=(r,h,e)=>lire(simuler(r)[mer].T,h)>=Math.min(A.c,lire(AVANT[mer].T,h))-e;
 const L=[
  {k:'c',r:{c:A.c-1},t:`Et si vous chauffiez à ${A.c-1} °C ?`,n:`Baisser à ${A.c-1} °C`,x:`Votre réglage est à ${A.c} °C. Gardez plus chaud pour une personne fragile ou un bébé.`,ok:!M.fragile&&A.c>19},
  {k:'d1',r:{s_d1:A.s_d1+1},t:`Et si vous allumiez à ${hm(A.s_d1+1)} ?`,n:`Allumer à ${hm(A.s_d1+1)} au lieu de ${hm(A.s_d1)}`,x:`En semaine. Il ferait encore bon à votre lever, à ${hm(m('lever'))}.`,ok:A.s_d1<=A.s_f1-2&&bon({...A,s_d1:A.s_d1+1},m('lever'),.3)},
  {k:'f1',r:{s_f1:A.s_f1-1},t:`Et si vous arrêtiez à ${hm(A.s_f1-1)} le matin ?`,n:`Arrêter à ${hm(A.s_f1-1)} le matin`,x:`En semaine. La maison garde sa chaleur jusqu’à votre départ, à ${hm(m('dep'))}.`,ok:M.s_vide&&A.s_f1-1>=A.s_d1+1&&bon({...A,s_f1:A.s_f1-1},m('dep'),.6)},
  {k:'f2',r:{s_f2:A.s_f2-1},t:`Et si vous arrêtiez à ${hm(A.s_f2-1)} le soir ?`,n:`Arrêter à ${hm(A.s_f2-1)} le soir`,x:`En semaine. La maison garde sa chaleur jusqu’à votre coucher, à ${hm(m('cou'))}.`,ok:A.s_f2-1>=A.s_d2+1&&bon({...A,s_f2:A.s_f2-1},m('cou'),.6)},
  {k:'tn',r:{tn:A.tn-1},t:`Et si vous visiez ${A.tn-1} °C la nuit ?`,n:`Viser ${A.tn-1} °C la nuit`,x:`Votre minimum de nuit est à ${A.tn} °C.`,ok:!M.fragile&&A.tn>16},
  {k:'ta',r:{ta:A.ta-1},t:`Et si vous visiez ${A.ta-1} °C en votre absence ?`,n:`Viser ${A.ta-1} °C quand la maison est vide`,x:`Votre minimum en absence est à ${A.ta} °C.`,ok:A.ta>15}];
 IDEES=L.filter(i=>i.ok).map(i=>({...i,S:simuler({...A,...i.r}),g:gain({...A,...i.r})})).filter(i=>i.g>0).sort((x,y)=>y.g-x.g).slice(0,3);
 const vus=avance?IDEES:IDEES.slice(0,1);
 $('k-titre').textContent=avance?'Mes conseils':'Mon conseil';
 $('k-liste').innerHTML=vus.map(i=>`<div class="conseil"><div class="haut"><h3>${i.n}</h3><span class="gain">≈ ${i.g} €/an</span></div><p>${i.x}</p><div class="boutons"><button data-idee="${i.k}">Voir l’effet</button></div></div>`).join('')||'<div class="conseil"><h3>Rien à changer sur vos réglages</h3><p>Avec vos réponses, on ne trouve pas d’économie sans perdre en confort.</p></div>';
 tous('#k-liste [data-idee]').forEach(b=>b.onclick=()=>{appliquer(IDEES.find(i=>i.k===b.dataset.idee).r);location.hash='maison'});
 $('k-rapport').innerHTML=IDEES.map(i=>`<tr><td>${i.n}</td><td>${qte(chaleur(AVANT)-chaleur(i.S),1)} par semaine</td><td>≈ ${i.g} €/an</td></tr>`).join('')||'<tr><td>Aucun réglage à changer</td></tr>';
}

// ---- Les pièces : le salon et deux autres, qui suivent le salon et perdent un peu plus vers dehors (exemple)
const PIECES=[{k:'salon',nom:'Salon',c:'#c2561f',dash:''},{k:'chambre',nom:'Chambre',c:'#2a6f97',dash:'7 4',b:.15},{k:'bureau',nom:'Bureau',c:'#6f5aa8',dash:'2 4',b:.06}];
const vapeur=t=>6.112*Math.exp(17.62*t/(243.12+t));
function pieces(S,dh=dehors){return PIECES.map(P=>{if(!P.b)return S.map(d=>d.T);let T=16,o;for(let s=0;s<2;s++)o=S.map((d,j)=>d.T.map((v,k)=>k?(T+=((v-T)-P.b*(T-dh(j,k/4)))*.25/4):T));return o})}
let PI=pieces(AVANT);
const moy=t=>somme(t)/t.length,humide=t=>Math.round(52*vapeur(moy(salon()))/vapeur(t));

let heure=M.s_lever,joue=0,vue='ext',page='accueil',plage='jour';
// ---- L'été : mêmes murs, même calcul. La fraîcheur entre la nuit, les volets la gardent le jour.
const JETE=[['jeudi 8',-1],['vendredi 9',0],['samedi 10',1],['dimanche 11',2],['lundi 12',1.5],['mardi 13',.5],['mercredi 14',1]].map(([nom,e],i)=>({nom,e,t:JOURS[i].t,court:nom.slice(0,3)+' '+nom.split(' ')[1]}));
// température dehors sur 24 h, entre un minimum à 5 h et un maximum à 16 h
const courbeEte=(min,max,h)=>{const q=h>=5&&h<=16?(1-Math.cos((h-5)/11*Math.PI))/2:(1+Math.cos(((h+24-16)%24)/13*Math.PI))/2;return min+(max-min)*q};
const dehorsEte=(j,h)=>courbeEte(17+JETE[j].e,31+JETE[j].e,h);
// sage : volets et fenêtres fermés dès qu'il fait plus chaud dehors, tout ouvert la nuit. Sinon : volets ouverts, on aère le soir.
function simulerEte(sage,J=JETE,dh=dehorsEte){const H=pertes(),C=reserve()*1.3,dt=.25;let T=25,S,ferme=false;
 for(let s=0;s<3;s++)S=J.map((D,j)=>{const t=[T],Q=[],F=[],O=[];for(let k=0;k<96;k++){const h=k*dt,ext=dh(j,h);
  if(ext>T-.5)ferme=true;else if(ext<T-1)ferme=false;
  const jourLeve=h>=6.5&&h<21.5,volets=sage&&ferme&&jourLeve,air=sage?!ferme&&!jourLeve||!ferme&&(h<9||h>19):h>=20&&h<23.5||h>=6.5&&h<8;
  const soleil=Math.max(0,Math.sin((h-6)/15.5*Math.PI))*1500*M.surface/77*(volets?.35:1);
  T+=(H*(ext-T)+soleil+250+(air?(sage?230:300)*(ext-T):0))*dt/C;let q=0;if(M.clim&&moment(D.t,h)==='la'&&T>M.ce){q=(T-M.ce)*C/1000/3;T=M.ce}
  Q.push(q);F.push(volets);O.push(air);t.push(T)}return{T:t,Q,F,O}});return S}
// la chambre, côté nord, reste un peu plus fraîche ; le bureau, sous les toits, un peu plus chaud
const piecesEte=()=>[0,-.9,.7].map(e=>ES().map(d=>d.T.map(t=>t+e)));
const plages=(L)=>{const P=[];L.forEach((v,k)=>{if(!v)return;const d=P.at(-1);if(d&&d[1]===k/4)d[1]+=.25;else P.push([k/4,k/4+.25])});return P};
let ETE_AV=simulerEte(false),ETE_ES=simulerEte(true),essaiEte=false,PIE;
const maxi=S=>Math.max(...S.flatMap(d=>d.T)),climKwh=S=>somme(S.flatMap(d=>d.Q));
const JJ=()=>ete?JETE:JOURS,AV=()=>ete?ETE_AV:AVANT,ES=()=>ete?(essaiEte?ETE_ES:ETE_AV):ESSAI,PP=()=>ete?PIE:PI,ext=(j,h)=>ete?dehorsEte(j,h):dehors(j,h),teinte=t=>couleur(ete?t-6.4:t),mois_=()=>ete?'juillet':'janvier',essayer=()=>ete?essaiEte:modifie();
const salon=()=>ES()[jour].T,type=()=>JJ()[jour].t,lever=()=>M[type()+'lever'];
window.etat=()=>({heure,vue,page,avance,ete:ete&&APP.includes(page),app:APP.includes(page),salon:lire(salon(),heure),chambre:lire(PP()[1][jour],heure),bureau:lire(PP()[2][jour],heure),feu:!ete&&allume(R,heure,type()),marge:APP.includes(page)&&!petit.matches?$('bas').offsetHeight+16:0});
const signal=()=>dispatchEvent(new Event('maj'));

// ---- L'historique : en haut la température mesurée, en bas la consommation estimée. En Avancé, tout ce qui a une poignée se déplace.
const G=46,D=12,HT=26,X=h=>G+h/24*($('frise').clientWidth-G-D);
const POIGNEES={heure:{nom:'Heure affichée'},d1:{nom:'Allumage du matin'},f1:{nom:'Arrêt du matin'},d2:{nom:'Allumage du soir'},f2:{nom:'Arrêt du soir'}};
const val=k=>k==='heure'?heure:R[type()+k];
const bornes=k=>({heure:[0,24],d1:[2,val('f1')-1],f1:[val('d1')+1,val('d2')-1],d2:[val('f1')+1,val('f2')-1],f2:[val('d2')+1,24]})[k];
function poser(k,v){const[a,b]=bornes(k);v=Math.max(a,Math.min(b,v));if(k==='heure')heure=v;else{R[type()+k]=v;recalculer()}maj()}
const heureA=e=>{const r=$('frise').getBoundingClientRect();return(e.clientX-r.left-G)/(r.width-G-D)*24};
for(const k in POIGNEES){const b=document.createElement('button');b.className='poignee '+(k==='heure'?'curseur':'bord');b.id='h-'+k;b.setAttribute('role','slider');b.setAttribute('aria-label',POIGNEES[k].nom);
 b.onpointerdown=e=>{stop();b.setPointerCapture(e.pointerId);e.stopPropagation()};
 b.onpointermove=e=>{if(b.hasPointerCapture(e.pointerId))poser(k,Math.round(heureA(e)*4)/4)};
 b.onkeydown=e=>{const s={ArrowLeft:-.25,ArrowDown:-.25,ArrowRight:.25,ArrowUp:.25}[e.key];if(s){e.preventDefault();stop();poser(k,val(k)+s)}};
 $('frise').append(b)}
$('frise').onpointerdown=e=>{stop();if(plage==='semaine'){const j=Math.floor(heureA(e)/24*7);if(j>=0&&j<7){jour=j;plage='jour';heure=lever();maj()}return}$('frise').setPointerCapture(e.pointerId);poser('heure',Math.round(heureA(e)*4)/4)};
$('frise').onpointermove=e=>{if(plage==='jour'&&$('frise').hasPointerCapture(e.pointerId))poser('heure',Math.round(heureA(e)*4)/4)};
// même échelle de couleur que le sol du séjour en 3D : bleu à 15 °C, jaune à 17,7, orange à 21
const ECH=[[15,[91,159,196]],[17.7,[241,207,122]],[21,[223,107,58]]];
const couleur=t=>{const[a,b]=t<17.7?ECH:ECH.slice(1),q=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return`rgb(${a[1].map((v,i)=>Math.round(v+(b[1][i]-v)*q))})`};
const HACHURES='<pattern id="ID" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.6" height="6" fill="COUL"/></pattern>';
const MOTS={la:'Vous êtes là',nuit:'Nuit',vide:'Absents'};
// les moments de la journée, de 0 à 24 h
const moments=t=>{const P=presence(t),L=[];let x=0;P.forEach(([a,b],i)=>{if(a>x)L.push([i?'vide':'nuit',x,a]);L.push(['la',a,b]);x=b});if(x<24)L.push(['nuit',x,24]);return L};
// sur téléphone le graphique est plus bas, pour laisser voir la maison
let BT=100,HC=114,BC=148;
function graphe(){
 [BT,HC,BC]=matchMedia('(max-width:900px)').matches?[72,82,112]:[100,114,148];
 const W=$('frise').clientWidth;if(!W)return;
 const jours=plage==='jour'?[jour]:JJ().map((_,j)=>j),n=jours.length,px=(j,h)=>X((jours.indexOf(j)+h/24)*24/n),tous_=jours.flatMap(j=>[...ES()[j].T,...AV()[j].T,...(ete?[ext(j,5),ext(j,16)]:[])]);
 const bas=Math.min(15,Math.floor(Math.min(...tous_))),haut=Math.max(21.5,Math.ceil(Math.max(...tous_))+.5),y=t=>BT-(t-bas)/(haut-bas)*(BT-HT),mod=essayer(),vise=ete?M.ce:R.c;
 const ligne=S=>jours.map(j=>S[j].T.map((v,i)=>(i||j!==jours[0]?'L':'M')+px(j,i/4).toFixed(1)+' '+y(v).toFixed(1)).join('')).join('');
 const stops=jours.flatMap(j=>Array.from({length:n>1?7:25},(_,i)=>{const q=i/(n>1?6:24);return`<stop offset="${(jours.indexOf(j)+q)/n}" stop-color="${teinte(lire(ES()[j].T,q*24))}"/>`})).join('');
 let s=`<defs><linearGradient id="chaud" gradientUnits="userSpaceOnUse" x1="${X(0)}" x2="${X(24)}" y1="0" y2="0">${stops}</linearGradient>${HACHURES.replace('ID','rien').replace('COUL','#1c2a31')}</defs>`;
 // 1. quand on veut avoir chaud
 for(const j of jours)for(const[q,a,b]of moments(JJ()[j].t)){const x=px(j,a),w=px(j,b)-x;
  if(q==='la')s+=`<rect x="${x}" y="2" width="${w}" height="${BC-2}" fill="var(--la)"/>`;
  if(n===1){const long=q==='la'?ete?`${MOTS.la}, ${vise}° au plus`:`${MOTS.la}, ${vise}° voulus`:MOTS[q],mot=w>long.length*7.2?long:w>MOTS[q].length*7?MOTS[q]:q==='la'&&w>20?'Là':'';s+=`<text x="${x+w/2}" y="17" text-anchor="middle" class="${q==='la'?'la':''}">${mot}</text>`}}
 // 2. la température
 const trop=j=>ete?plages(Array.from({length:96},(_,k)=>moment(JJ()[j].t,k/4)==='la'&&ES()[j].T[k]>vise+.1)):inutile(ES(),j,R);
 s+=`<path d="${ligne(ES())}L${X(24)} ${BT}L${X(0)} ${BT}Z" fill="url(#chaud)" opacity=".5"/><path d="${ligne(ES())}" fill="none" stroke="#c9501f" stroke-width="3" stroke-linejoin="round"/>`;
 for(const j of jours)for(const[a,b]of trop(j))s+=`<path d="M${px(j,a)} ${BT}${ES()[j].T.slice(a*4,b*4+1).map((v,i)=>`L${px(j,a+i/4)} ${y(v)}`).join('')}L${px(j,b)} ${BT}Z" fill="url(#rien)"/>`;
 for(const t of ete?[20,25,30]:[16,18,20])s+=`<line x1="${X(0)}" x2="${X(24)}" y1="${y(t)}" y2="${y(t)}" stroke="var(--encre)" opacity=".16"/><text x="${G-6}" y="${y(t)+4}" text-anchor="end">${t} °C</text>`;
 for(const j of jours)for(const[q,a,b]of moments(JJ()[j].t))if(q==='la')s+=`<line x1="${px(j,a)}" x2="${px(j,b)}" y1="${y(vise)}" y2="${y(vise)}" stroke="var(--pre)" stroke-width="3"/>`;
 if(ete)s+=`<path d="${jours.map(j=>Array.from({length:49},(_,i)=>(i||j!==jours[0]?'L':'M')+px(j,i/2).toFixed(1)+' '+y(ext(j,i/2)).toFixed(1)).join('')).join('')}" fill="none" stroke="var(--froid)" stroke-width="2"/>`;
 if(mod)s+=`<path d="${ligne(AV())}" fill="none" stroke="var(--encre)" stroke-width="2" stroke-dasharray="3 4"/>`;
 // 3. la consommation
 if(!ete){
 const barres=S=>n===1?Array.from({length:24},(_,h)=>[h,h+1,quantite(somme(S[jour].Q.slice(h*4,h*4+4)))]):jours.map(j=>[j*24/7+.35,(j+1)*24/7-.35,quantite(somme(S[j].Q))]);
 const B=barres(ES()),B0=barres(AV()),max=Math.max(...B.map(b=>b[2]),...B0.map(b=>b[2]))*(n>1?1.5:1.1)||1,hb=v=>v/max*(BC-HC);
 s+=`<line x1="${X(0)}" x2="${X(24)}" y1="${BC}" y2="${BC}" stroke="var(--doux)"/><text x="${G-6}" y="${(HC+BC)/2+4}" text-anchor="end">${energie().u}</text>`;
 B.forEach(([a,b,v],i)=>{if(v>.001)s+=`<rect x="${X(a)+1}" y="${BC-hb(v)}" width="${X(b)-X(a)-2}" height="${hb(v)}" rx="2" fill="var(--volet)"/>`;
  if(mod&&B0[i][2]>.001)s+=`<rect x="${X(a)+1}" y="${BC-hb(B0[i][2])}" width="${X(b)-X(a)-2}" height="${hb(B0[i][2])}" rx="2" fill="none" stroke="var(--encre)" stroke-dasharray="3 3"/>`;
  if(n>1)s+=`<text x="${(X(a)+X(b))/2}" y="${BC-Math.max(hb(v),hb(B0[i][2]))-4}" text-anchor="middle" class="fort">${fr(v,energie().d??(v<10?1:0))}</text><text x="${(X(a)+X(b))/2}" y="${BC+18}" text-anchor="middle">${W<500?JJ()[i].court.replace(/ .*/,''):JJ()[i].court}</text>`});
 }else{ // l'été : ce qu'on fait des volets et des fenêtres, et la climatisation s'il y en a une
  const larg=(P,j,yy,coul,mot)=>{for(const[a,b]of P){const x=px(j,a),w=px(j,b)-x;s+=`<rect x="${x}" y="${yy}" width="${w}" height="14" rx="4" fill="${coul}"/>`;if(w>mot.length*7.5)s+=`<text x="${x+w/2}" y="${yy+11}" text-anchor="middle" class="sur">${mot}</text>`}};
  for(const j of jours){larg(plages(ES()[j].F),j,HC,'var(--volet)','volets fermés');larg(plages(ES()[j].O),j,HC+17,'var(--froid)','fenêtres ouvertes');
   if(n>1)s+=`<text x="${px(j,12)}" y="${BC+18}" text-anchor="middle">${W<500?JJ()[j].court.replace(/ .*/,''):JJ()[j].court}</text>`}
  s+=`<line x1="${X(0)}" x2="${X(24)}" y1="${BC}" y2="${BC}" stroke="var(--doux)"/>`}
 if(n===1)for(let t=0;t<=24;t+=W<500?6:3)s+=`<line x1="${X(t)}" x2="${X(t)}" y1="${BC}" y2="${BC+4}" stroke="var(--doux)"/><text x="${X(t)}" y="${BC+18}" text-anchor="${t===24?'end':'middle'}">${t} h</text>`;
 else for(let j=1;j<7;j++)s+=`<line x1="${X(j*24/7)}" x2="${X(j*24/7)}" y1="${HT}" y2="${BC}" stroke="var(--carte)" stroke-width="2"/>`;
 if(n===1)s+=`<line x1="${X(heure)}" x2="${X(heure)}" y1="${HT-4}" y2="${BC}" stroke="var(--encre)" stroke-width="2"/>`;
 $('graphe').innerHTML=s;
 for(const k in POIGNEES){const b=$('h-'+k);b.hidden=n>1||k!=='heure'&&(!avance||ete);if(b.hidden)continue;const v=val(k),[a,z]=bornes(k);b.style.left=X(v)+'px';b.style.top=(k==='heure'?y(lire(salon(),heure)):(HC+BC)/2)+'px';b.setAttribute('aria-valuemin',a);b.setAttribute('aria-valuemax',z);b.setAttribute('aria-valuenow',v);b.setAttribute('aria-valuetext',hm(v))}
 // ce qu'on regarde : du passé mesuré, ou une simulation
 const nom=jour===JJ().length-1?`hier, ${JJ()[jour].nom} ${mois_()}`:`${JJ()[jour].nom} ${mois_()}`;
 $('j-genre').textContent=mod?'Simulation':'Historique';$('j-genre').classList.toggle('simu',mod);
 $('j-nom').textContent=n>1?ete?'du 8 au 14 juillet':'du 7 au 13 janvier':nom;$('j-prec').disabled=n>1||!jour;$('j-suiv').disabled=n>1||jour===JJ().length-1;
 const q=somme(jours.map(j=>somme(ES()[j].Q))),pic=S=>fr(Math.max(...jours.flatMap(j=>S[j].T)));$('j-total').textContent=ete?`jusqu’à ${pic(ES())} °C`+(mod?` au lieu de ${pic(AV())}`:'')+(M.clim?`, clim ≈ ${fr(q,1)} kWh, ${fr(q*.2,2)} €`:''):`≈ ${qte(q)}, ${fr(q*kwhPrix(),q*kwhPrix()<20?1:0)} €`+(mod?` au lieu de ${qte(somme(jours.map(j=>somme(AV()[j].Q))))}`:'');
 tous('#j-vue button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.plage===plage));
 if(ete)$('cles').innerHTML=`<li><i style="background:linear-gradient(90deg,#f1cf7a,#df6b3a)"></i>${mod?'Salon, simulé':'Salon, mesuré'}</li><li><i class="k-dehors"></i>Dehors, météo</li><li><i class="k-la"></i>Vous voulez ${vise}° au plus</li>${jours.some(j=>trop(j).length)?'<li><i class="k-rien"></i>Trop chaud</li>':''}${mod?'<li><i class="k-avant"></i>Ce qui a été mesuré</li>':''}`;
 else $('cles').innerHTML=`<li><i style="background:linear-gradient(90deg,#f1cf7a,#df6b3a)"></i>${mod?'Température simulée':'Température mesurée'}</li><li><i style="background:var(--volet)"></i>${({granules:'Granulés brûlés',buches:'Bois brûlé'})[M.energie]||'Consommation'} (estimation)</li><li><i class="k-la"></i>Vous voulez avoir chaud</li>${jours.some(j=>inutile(ES(),j,R).length)?'<li><i class="k-rien"></i>Chauffé pour rien</li>':''}${mod?'<li><i class="k-avant"></i>Ce qui a été mesuré</li>':''}`;
}
$('j-prec').onclick=()=>{stop();jour--;maj()};$('j-suiv').onclick=()=>{stop();jour++;maj()};
tous('#j-vue button').forEach(b=>b.onclick=()=>{stop();plage=b.dataset.plage;maj()});
const modifie=()=>Object.keys(ACTUEL).some(k=>R[k]!==ACTUEL[k]);
let retenu='',idee=null;
function recalculer(){ESSAI=modifie()?simuler(R):AVANT;PI=pieces(ESSAI);retenu=''}
const resume=(t=type())=>`${R.c} °C, de ${hm(R[t+'d1'])} à ${hm(R[t+'f1'])} et de ${hm(R[t+'d2'])} à ${hm(R[t+'f2'])} ${t==='s_'?'en semaine':'le week-end'}`;
// une seule phrase à la fois : une idée, ou le résultat de ce qu'on vient de changer
function conseiller(){
 const t=$('i-texte'),oui=$('i-oui'),non=$('i-non');$('o-c').textContent=R.c+'°';
 if(ete){idee=null;const G=ETE_ES[jour],F=plages(G.F),gain_=maxi(ETE_AV)-maxi(ETE_ES),kw=climKwh(ETE_AV)-climKwh(ETE_ES),f=F[0]?.[0],o=plages(G.O).find(x=>x[0]>12)?.[0]??21.5;oui.hidden=essaiEte;non.hidden=!essaiEte;oui.textContent='Voir l’effet';
  const clim=M.clim&&kw>.05?` Climatisation : ≈ ${fr(kw,1)} kWh de moins sur 7 jours.`:'';
  t.innerHTML=essaiEte?`<b class="moins">${gain_>.2?`≈ ${fr(gain_)} °C de moins au plus chaud.`:'Moins de climatisation pour la même fraîcheur.'}</b>${clim} Un store ou un ventilateur aide encore.`:`Et si vous fermiez les volets à ${hm(f??9)} et ouvriez à ${hm(o)} ? <b class="moins">${gain_>.2?`≈ ${fr(gain_)} °C de moins`:'Moins de clim'}</b>`;return}
 const T=salon(),max=Math.max(...T),atteint=S=>Math.max(...S.flatMap(d=>d.T));
 if(!modifie()){idee=IDEES[0]||null;non.hidden=true;oui.hidden=!idee;
  if(atteint(AVANT)<ACTUEL.c-.3){idee=null;oui.hidden=true;t.innerHTML=`<b>Le salon ne dépasse pas ${fr(atteint(AVANT))} °C.</b> Vérifiez la puissance du chauffage dans le Menu, ou chauffez plus longtemps.`}
  else if(!idee)t.innerHTML=`<b>Vos réglages sont déjà bons.</b>${avance?' Déplacez les poignées pour essayer autre chose.':''}`;
  else{t.innerHTML=`${idee.t} <b class="moins">≈ ${idee.g} € de moins par an</b>`;oui.textContent='Voir l’effet'}return}
 non.hidden=false;idee=null;
 if(retenu){t.innerHTML=`<b>Noté pour cette semaine.</b> Reportez-le sur votre chauffage : ${retenu}.`;oui.hidden=true;return}
 const g=gain(R),l=lever(),TL=lire(T,l);
 let a=g>0?`<b class="moins">≈ ${g} € de moins par an.</b>`:g<0?`<b class="alerte">≈ ${-g} € de plus par an.</b>`:'<b>Aucune différence sur la facture.</b>';
 if(R.c<(M.fragile?19:18))a+=` ${R.c} °C, c’est trop peu pour une personne âgée, fragile ou un bébé.`;else if(max<R.c-.3)a+=` Mais votre chauffage ne dépasse pas ${fr(max)} °C ce jour-là.`;else if(TL<R.c-.6)a+=` Mais seulement ${fr(TL)} °C à votre lever, à ${hm(l)}.`;else a+=` Et il fait bon à votre lever, à ${hm(l)}.`;
 t.innerHTML=a;oui.hidden=false;oui.textContent='Essayer cette semaine'}
$('i-oui').onclick=()=>{if(ete){stop();essaiEte=true;PIE=piecesEte();plage='jour';maj();return}if(idee){appliquer(idee.r)}else{retenu=resume();$('essai-cours').textContent=retenu+'.';conseiller()}};
$('i-non').onclick=()=>{if(ete){essaiEte=false;PIE=piecesEte();maj();return}Object.assign(R,ACTUEL);recalculer();maj()};
function appliquer(r){stop();Object.assign(R,r);recalculer();plage='jour';jour=JOURS.length-1;heure=lever();maj()}
tous('#consigne button').forEach(b=>b.onclick=()=>{R.c=Math.max(16,Math.min(23,R.c+ +b.dataset.pas));recalculer();maj()});

// ---- Ma maison et mon chauffage : chaque réponse refait le calcul
$('m-energie').innerHTML=Object.entries(ENERGIES).map(([k,e])=>`<option value="${k}">${e.nom}</option>`).join('');
const CHAMPS=['surface','toit','murs','vitres','energie','kw','prix','fragile','clim'];
function remplir(){for(const k of CHAMPS){const e=$('m-'+k);if(e.type==='checkbox')e.checked=M[k];else if(document.activeElement!==e||e.tagName==='SELECT')e.value=M[k]}habitudes()}
function refaire(){
 AVANT=simuler(ACTUEL);recalculer();chercher();ETE_AV=simulerEte(false);ETE_ES=simulerEte(true);PIE=piecesEte();
 const e=energie(),q=qte(semaine()),cout=semaine()*kwhPrix(),rien=heuresInutiles();
 $('l-prix').textContent=e.l;$('n-h').textContent=Math.round(pertes())+' W/°C';$('n-tau').textContent=Math.round(reserve()/pertes())+' h';
 $('n-nom').textContent='7 derniers jours';$('n-sem').textContent=q;$('n-s').textContent=`≈ ${M.surface} m²`;$('n-app').textContent=e.nom;$('n-kw').textContent=fr(M.kw,M.kw%1?1:0)+' kW';
 $('n-monte').textContent=fr(Math.max(0,(M.kw*1000-pertes()*17)/reserve()))+' °C par heure';$('n-rien').textContent=rien?hm(rien)+' par semaine':'aucune';
 $('n-dit').innerHTML=[rien>1?`Vous chauffez ${hm(rien)} par semaine alors qu’il fait déjà chaud et que personne n’en profite.`:'Vos horaires de chauffe suivent bien votre présence.',
  `Chauffage coupé, la maison perd environ ${fr(pertes()*18/reserve()*3)} °C en trois heures : on peut arrêter avant de partir ou de dormir.`,
  `Chaque degré de moins sur la journée vaut environ ${fr(Math.round(pertes()*24*220/1000*APPORTS*kwhPrix()/5)*5,0)} € par an.`].map(x=>`<li>${x}</li>`).join('');
 $('bilan').innerHTML=`<b>≈ ${fr(cout,0)} € sur les 7 derniers jours</b><span>${q}, la maison perd ${Math.round(pertes())} W par degré</span>`;
 $('h-bilan').innerHTML=rien?`<b>${hm(rien)} par semaine chauffées pour rien</b><span>Il fait déjà chaud et vous dormez, ou la maison est vide.</span>`:'<b>Le chauffage suit bien votre présence</b><span>Il ne chauffe pas pour rien.</span>';
 $('calcul').textContent=`Votre maison perd ${Math.round(pertes())} W par degré d’écart avec dehors. On simule la semaine avec vos horaires, vos présences et vos températures, puis on compare la chaleur fournie, ramenée à 220 jours de chauffe, à ${fr(kwhPrix()*100)} centimes le kWh de chaleur. Calcul simplifié, à ±20 % sur la maison d’exemple. Il est plus incertain sur une maison décrite sans mesure.`;
 if(!saisie)$('s-conso').value=fr(quantite(semaine()),e.d??0).replace(/\s/g,'').replace(',','.');$('l-conso').textContent=`Consommation relevée sur 7 jours, en ${e.u}`;
 detailler();fidele();
 $q('[data-f=poele] b').textContent=e.court==='poêle'?'Poêle':'Chauffage';
 $q('[data-f=toit] small').textContent={inconnu:'isolation à vérifier',isole:'isolé',non:'pas isolé'}[M.toit];
 try{localStorage.setItem('ma-maison',JSON.stringify(M))}catch{}
}
function repondre(k){
 const e=$('m-'+k),x=EXEMPLE[k];let v=typeof x==='boolean'?e.checked:typeof x==='number'?parseFloat(e.value):e.value;
 if(typeof x==='number'){if(!isFinite(v)||e.min!==''&&e.min!==undefined&&v<+e.min||e.max&&v>+e.max||k==='prix'&&!v)return}
 M[k]=v;if(k==='energie'){M.prix=ENERGIES[v].prix;saisie=false}
 remplir();refaire();maj()}
for(const k of CHAMPS){const e=$('m-'+k);e.addEventListener(e.type==='number'?'input':'change',()=>repondre(k));if(e.type==='number')e.addEventListener('blur',()=>{e.value=M[k]})}
tous('#f-maison,#f-habitudes').forEach(f=>f.onsubmit=e=>e.preventDefault());
tous('.zero').forEach(b=>b.onclick=()=>{Object.assign(M,EXEMPLE);saisie=false;suivre()});

// ---- Mes habitudes : présence et températures visées, la semaine et le week-end à part
let quand='s_';
const PLAGES={lever:[4,11],dep:[5,14],ret:[11,22.5],cou:[19,24],d1:[2,11],f1:[3,15],d2:[12,22],f2:[14,24]};
for(const k in PLAGES){const[a,b]=PLAGES[k],e=$('b-'+k);for(let h=a;h<=b;h+=.5)e.add(new Option(hm(h),h));e.onchange=()=>{M[quand+k]=+e.value;ranger();suivre()}}
$('b-vide').onchange=e=>{M[quand+'vide']=e.target.checked;ranger();suivre()};
// les heures restent dans l'ordre
function ranger(){const t=quand,min=(k,v)=>M[t+k]=Math.max(M[t+k],v);min('dep',M[t+'lever']+.5);min('ret',M[t+'dep']+1);min('cou',M[t+'ret']+.5);min('f1',M[t+'d1']+1);min('d2',M[t+'f1']+1);min('f2',M[t+'d2']+1)}
function suivre(){Object.assign(ACTUEL,prog());Object.assign(R,ACTUEL);remplir();refaire();heure=ete?17:lever();maj()}
tous('[data-quand]').forEach(b=>b.onclick=()=>{quand=b.dataset.quand;habitudes()});
const DEGRES={c:[16,23],ta:[12,21],tn:[12,21],ce:[23,30]};
tous('[data-degre]').forEach(b=>b.onclick=()=>{const k=b.dataset.degre,[a,z]=DEGRES[k];M[k]=Math.max(a,Math.min(z,M[k]+ +b.dataset.pas));if(k==='c'){M.ta=Math.min(M.ta,M.c);M.tn=Math.min(M.tn,M.c)}else if(k!=='ce')M[k]=Math.min(M[k],M.c);suivre()});
function habitudes(){
 tous('[data-quand]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.quand===quand));
 for(const k in PLAGES)$('b-'+k).value=M[quand+k];$('b-vide').checked=M[quand+'vide'];$('b-sorties').hidden=!M[quand+'vide'];
 for(const k in DEGRES)$('v-'+k).textContent=M[k]+' °C';
 $('b-bande').innerHTML=moments(quand).map(([q,a,b])=>`<div class="${q}" style="flex:${b-a}">${b-a>=3?({la:'Là',nuit:'Nuit',vide:'Absents'})[q]:''}<small>${b-a>=2?({la:M.c,nuit:M.tn,vide:M.ta})[q]+'°':''}</small></div>`).join('')}

// ---- Avancé : les pièces comparées, l'historique heure par heure, le détail des coûts
let saisie=false;
$('s-conso').oninput=()=>{saisie=true;detailler()};
function detailler(){
 // coûts de la semaine, selon le moment où la chaleur est fournie
 const P={la:0,nuit:0,vide:0};JOURS.forEach((J,j)=>AVANT[j].Q.forEach((q,k)=>P[moment(J.t,k/4)]+=q));const tot=P.la+P.nuit+P.vide||1;
 $('d-couts').innerHTML=[['la','Quand vous êtes là'],['nuit','La nuit et avant le lever'],['vide','Maison vide, avant le retour']].map(([k,n])=>`<tr><td>${n}</td><td><i style="width:${P[k]/tot*100}%"></i></td><td>${fr(P[k]*kwhPrix(),1)} €</td></tr>`).join('');
 $('d-jours').innerHTML='<tr><th>Jour</th><th>Dehors</th><th>Salon</th><th>Conso.</th><th>Coût</th></tr>'+JOURS.map((J,j)=>{const q=somme(AVANT[j].Q);return`<tr><td>${J.court}</td><td>${fr(moy(DEHORS)+J.e,0).replace('-0','0')}°</td><td>${fr(moy(AVANT[j].T))}°</td><td>${qte(q)}</td><td>${fr(q*kwhPrix(),1)} €</td></tr>`}).join('');
 // une case par heure, même couleur que le sol du salon
 let s='';JOURS.forEach((J,j)=>{for(let h=0;h<24;h++)s+=`<rect x="${34+h*12}" y="${j*20}" width="11" height="18" fill="${couleur(lire(AVANT[j].T,h+.5))}"><title>${J.nom}, ${h} h : ${fr(lire(AVANT[j].T,h+.5))} °C</title></rect>`;for(const[a,b]of presence(J.t))s+=`<rect x="${34+a*12-.5}" y="${j*20+16}" width="${(b-a)*12}" height="3" fill="var(--pre)"/>`;s+=`<text x="0" y="${j*20+13}">${J.court}</text>`});
 for(const h of[0,6,12,18,24])s+=`<text x="${34+h*12}" y="154" text-anchor="${h===24?'end':h?'middle':'start'}">${h} h</text>`;$('d-carte').innerHTML=s;
 const v=parseFloat($('s-conso').value),est=quantite(semaine());
 $('d-conso').innerHTML=v>0?`Avec ce relevé, la maison perd environ <b>${Math.round(pertes()*v/est)} W par degré</b>. Notre estimation : ${Math.round(pertes())}.`:'Notez ce que vous avez vraiment consommé : sacs versés, ou compteur.';
}
function comparer(){
 const W=352,H=170,x=h=>30+h/24*(W-100),y=t=>12+((ete?32:21)-t)/(ete?12:7)*(H-40),j=jour,L=PP().map(p=>p[j]);let s='';
 for(const[a,b]of presence(type()))s+=`<rect x="${x(a)}" y="0" width="${x(b)-x(a)}" height="${H-22}" fill="var(--la)"/>`;
 for(const t of ete?[21,24,27,30]:[15,17,19,21])s+=`<line x1="30" x2="${W-70}" y1="${y(t)}" y2="${y(t)}" stroke="var(--trait)"/><text x="24" y="${y(t)+4}" text-anchor="end">${t}°</text>`;
 for(const h of[0,6,12,18,24])s+=`<text x="${x(h)}" y="${H-4}" text-anchor="middle">${h} h</text>`;
 let pris=-99;PIECES.map((P,i)=>[P,L[i]]).sort((p,q)=>q[1].at(-1)-p[1].at(-1)).forEach(([P,t])=>{s+=`<path d="${t.map((v,i)=>(i?'L':'M')+x(i/4).toFixed(1)+' '+y(v).toFixed(1)).join('')}" fill="none" stroke="${P.c}" stroke-width="2.500" stroke-dasharray="${P.dash}"/>`;pris=Math.max(pris+15,y(t.at(-1))+4);s+=`<text x="${W-64}" y="${pris}" class="fort">${P.nom}</text>`});
 $('d-pieces').innerHTML=s;$('d-pjour').textContent=JJ()[j].nom+' '+mois_();
 $('d-ptable').innerHTML=`<tr><th>Pièce</th><th>Moyenne</th><th>${ete?'Au plus haut':'Au plus bas'}</th><th>Humidité</th></tr>`+PIECES.map((P,i)=>`<tr><td>${P.nom}</td><td>${fr(moy(L[i]))}°</td><td>${fr(ete?Math.max(...L[i]):Math.min(...L[i]))}°</td><td>${humide(moy(L[i]))} %</td></tr>`).join('');
 const e=moy(L[0])-moy(L[1]),h=humide(moy(L[1]));
 $('d-pdit').innerHTML=ete?`<li>La chambre reste ${fr(e)} °C plus fraîche que le salon : c’est la pièce où se reposer par forte chaleur.</li><li>Ouvrez les pièces en face l’une de l’autre la nuit : l’air traverse et rafraîchit les murs.</li>`:[`La chambre est ${fr(e)} °C plus froide que le salon. Porte ouverte le soir, elle profiterait mieux du chauffage.`,`Des trois pièces mesurées, c’est elle qui garde le moins la chaleur : la première à montrer à un conseiller.`,h>=70?`${h} % d’humidité dans la chambre : aérez, la moisissure s’installe au-dessus de 70 %.`:`${h} % d’humidité dans la chambre : c’est correct, à surveiller au-dessus de 70 %.`].map(x=>`<li>${x}</li>`).join('');
}
// ---- Ce qui sert toute l'année : la consigne météo, les alertes, le bilan, et en Avancé les réserves, les vacances, l'entretien, un proche
// prévisions inventées pour la démonstration : [jour, minimum, maximum, ciel, type de jour]
const PREVU={hiver:[['jeudi 14',-1,6,'nuage','s_'],['vendredi 15',-9,-2,'froid','s_'],['samedi 16',-7,0,'froid','w_'],['dimanche 17',-3,5,'soleil','w_'],['lundi 18',0,8,'soleil','s_']],
 ete:[['jeudi 15',19,33,'soleil','s_'],['vendredi 16',21,36,'soleil','s_'],['samedi 17',20,34,'soleil','w_'],['dimanche 18',17,28,'nuage','w_'],['lundi 19',15,26,'pluie','s_']]};
const CIEL={soleil:'<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2"/>',nuage:'<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.500 4.300 4.300 0 0 0 7 18z"/>',pluie:'<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 5.500 4.300 4.300 0 0 0 7 14zM8 17l-1 4M13 17l-1 4M18 17l-1 4"/>',froid:'<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 3l3 3 3-3M9 21l3-3 3 3"/>'};
const majus=t=>t[0].toUpperCase()+t.slice(1),jourSeul=n=>n.split(' ')[0];
// l'allumage le plus tardif qui donne la température voulue au lever, si la maison est à T0 à l'arrêt du soir
function allumage([, min,max,,t]){const H=pertes(),C=reserve(),dt=.25,e=(min+max)/2-moy(DEHORS),l=M[t+'lever'];
 for(let d=l-.5;d>=2;d-=.5){let T=M.c;for(let h=M.s_f2-24;h<l;h+=dt){T+=-H*(T-lire(DEHORS,(h+24)%24)-e)*dt/C;T=h>=d?Math.min(M.c,T+M.kw*1000*dt/C):Math.max(T,M.tn)}if(T>=M.c-.3)return d}return null}
function fraicheur([,min,max]){const ci=25,L=Array.from({length:48},(_,k)=>courbeEte(min,max,k/2)),f=L.findIndex((t,k)=>k>=13&&t>ci-1),o=L.findIndex((t,k)=>k>32&&t<ci-1);return max<=ci+1?null:[f<0?null:f/2,o<0?22:o/2]}
let absent=7;
function fidele(){
 // la consigne de la semaine
 const P=PREVU[ete?'ete':'hiver'],A=P.map(p=>ete?fraicheur(p):allumage(p)),pire=P.reduce((x,p,i)=>(ete?p[2]>P[x][2]:p[1]<P[x][1])?i:x,0);
 const phrase=ete?`${majus(jourSeul(P[pire][0]))}, ${P[pire][2]} °C : fermez tout à ${hm(A[pire][0]??9)}, ouvrez à ${hm(A[pire][1])}`:A[pire]===null?`${majus(jourSeul(P[pire][0]))}, grand froid : laissez chauffer la nuit`:`${majus(jourSeul(P[pire][0]))}, grand froid : allumez à ${hm(A[pire])}`;
 $('p-consigne').textContent=ete?`${majus(jourSeul(P[pire][0]))}, ${P[pire][2]} °C : fermez dès ${hm(A[pire][0]??9)}`:phrase;$('w-titre').textContent=phrase+'.';$('b-consigne').textContent=$('p-consigne').textContent;
 $('w-jours').innerHTML=P.map((p,i)=>`<tr class="${i===pire?'fort':''}"><td><svg viewBox="0 0 24 24" aria-hidden="true">${CIEL[p[3]]}</svg></td><td>${majus(p[0])}<small>${p[1]}° à ${p[2]}°</small></td><td>${ete?(A[i]?`fermer à ${hm(A[i][0]??9)}<small>ouvrir à ${hm(A[i][1])}</small>`:'rien à faire<small>il fait bon</small>'):A[i]===null?'toute la nuit':`allumer à ${hm(A[i])}<small>pour ${M.c}° à ${hm(M[p[4]+'lever'])}</small>`}</td></tr>`).join('');
 $('w-note').textContent=ete?'Fermer : volets et fenêtres, côté soleil d’abord. Ouvrir : dès qu’il fait plus frais dehors. Prévisions inventées pour la démonstration.':'L’heure la plus tardive qui suffit, d’après l’inertie de votre maison. Prévisions inventées pour la démonstration.';
 // les alertes : tout va bien, et ce qu'on surveille
 $('w-veille').innerHTML=(ete?[['Salon au-dessus de 30 °C',maxi(ETE_AV)>30],['Air trop humide',false],['Boîtier sans nouvelles',false]]:[['Maison qui refroidit trop vite',false],['Chauffage qui ne s’allume pas',false],['Risque de gel en votre absence',false],['Air trop humide',false]]).map(([n,v])=>`<li class="${v?'alerte':''}"><b>${v?'!':'✓'}</b>${n}<small>${v?'message envoyé':'rien à signaler'}</small></li>`).join('');
 // le bilan du mois
 if(ete){const S=ETE_AV,B=ETE_ES,ch=X=>somme(X.flatMap((d,j)=>d.T.slice(0,96).map((t,k)=>moment(JETE[j].t,k/4)==='la'&&t>M.ce+.1?.25:0)));
  $('n-mois').textContent='Bilan de juillet';$('n-gros').textContent=`${fr(maxi(B))} °C au plus chaud`;$('n-sous').textContent=`au lieu de ${fr(maxi(S))} °C, si vous suivez les consignes`;
  $('n-lignes').innerHTML=[['Heures trop chaudes, par semaine',`${Math.round(ch(B))} h au lieu de ${Math.round(ch(S))}`],...(M.clim?[['Électricité non consommée',`≈ ${fr((climKwh(S)-climKwh(B))/7*31,0)} kWh`],['Climatisation, par mois',`≈ ${fr(climKwh(B)/7*31*.2,0)} € au lieu de ${fr(climKwh(S)/7*31*.2,0)}`]]:[])].map(l=>`<tr><td>${l[0]}</td><td>${l[1]}</td></tr>`).join('');$('n-eco').textContent='';$('n-prix').textContent='L’été, on compte en degrés. On ne promet pas d’euros sans climatisation.'}
 else{const g=IDEES[0],parMois=g?g.g/220*31:0,eu=semaine()/7*31*kwhPrix(),abo=OFFRES[avance?'avance':'essentiel'].prix*2;
  $('n-mois').textContent='Bilan de décembre';$('n-gros').textContent=g?`≈ ${fr(parMois,0)} € économisés`:'Rien à gagner ce mois-ci';$('n-sous').textContent=g?`en suivant le conseil : ${g.n[0].toLowerCase()+g.n.slice(1)}`:'vos réglages sont déjà bons';
  $('n-lignes').innerHTML=[['Chauffage du mois',`≈ ${qte(semaine()/7*31)}, ${fr(eu-parMois,0)} €`],['Depuis novembre',`≈ ${fr(parMois*2,0)} € économisés`],...(g?[['Énergie non consommée ce mois',`≈ ${eco(parMois).kwh} kWh`],['CO₂ évité',`≈ ${eco(parMois).co2} kg`],['Cela représente',eco(parMois).quoi]]:[]),['Abonnement, même période',`${abo} €`]].map(l=>`<tr><td>${l[0]}</td><td>${l[1]}</td></tr>`).join('');
  $('n-eco').textContent=!g?'':['granules','buches'].includes(M.energie)?'Avec le bois, l’effet sur le CO₂ est faible. Brûler moins, c’est surtout moins de fumées et de particules.':'Estimations, calculées avec les facteurs officiels du diagnostic de performance énergétique.';
  $('n-prix').textContent=parMois*2>=abo?'L’abonnement est remboursé.':'Les économies ne couvrent pas encore l’abonnement : on vous le dit aussi.'}
 // les réserves
 const E=energie(),stock=!['gaz','elec','pac'].includes(M.energie);$('r-bloc').hidden=!stock;
 if(stock){const parJour=quantite(semaine())/7;if(!$('r-stock').value)$('r-stock').value=E.d?1:M.energie==='fioul'?600:180;$('l-stock').textContent=`Il me reste, en ${E.u}`;const s=parseFloat($('r-stock').value),j=Math.floor(s/parJour),d=n=>new Date(2027,0,14+n).toLocaleDateString('fr-FR',{day:'numeric',month:'long'});
  $('r-dit').innerHTML=s>=0?(j>250?'<b>De quoi finir l’hiver.</b>':`<b>Environ ${j} jours</b>, jusqu’au ${d(j)}, au rythme de janvier. ${j>10?`Commandez avant le ${d(j-10)}.`:'Commandez maintenant.'}`):'Notez ce qu’il vous reste.'}
 tous('[data-ramonage]').forEach(e=>e.hidden=['elec','pac'].includes(M.energie));
 $('r-monte').textContent=$('n-monte').textContent;
 // les vacances : on laisse descendre, on tient un minimum hors gel, on réchauffe avant le retour
 const H=pertes(),C=reserve(),mini=12,text=moy(DEHORS);let T=M.c,Q=0;for(let k=0;k<absent*96;k++){T-=H*(T-text)*.25/C;if(T<mini){Q+=(mini-T)*C/1000;T=mini}}
 const net=M.kw*1000-H*(M.c-text),duree=net>0?(M.c-T)*C/net:99;Q=(Q+(M.c-T)*C/1000)*APPORTS;const g=Math.max(0,(semaine()/7*absent-Q)*kwhPrix());
 $('a-jours').textContent=absent+(absent>1?' jours':' jour');$('a-dit').innerHTML=[`Au départ, réglez sur <b>${mini} °C</b> : les tuyaux ne gèlent pas.`,`La maison descendra à ${fr(T,0)} °C environ.`,duree<48?`Rallumez <b>${hm(Math.ceil(duree*2)/2)} avant votre retour</b> pour retrouver ${M.c} °C.`:'Votre chauffage est trop juste pour réchauffer vite : gardez 16 °C.',`Vous économisez environ <b>${fr(g,0)} €</b> par rapport à une absence sans rien changer.`].map(x=>`<li>${x}</li>`).join('');
 for(const k in FIDELITE)if(!FIDELITE[k])tous(`[data-idee-${k}]`).forEach(e=>e.style.display='none');
}
$('r-stock').oninput=()=>fidele();
tous('[data-absent]').forEach(b=>b.onclick=()=>{absent=Math.max(1,Math.min(60,absent+ +b.dataset.absent));fidele()});
let seuil=17;tous('[data-seuil]').forEach(b=>b.onclick=()=>{seuil=Math.max(14,Math.min(20,seuil+ +b.dataset.seuil));proche()});
function proche(){$('x-seuil').textContent=seuil+' °C';$('x-etat').innerHTML=18.6<seuil?`<b class="alerte">Il fait trop froid chez vos parents.</b> 18,6 °C au salon, sous les ${seuil} °C choisis. Appelez-les.`:`<b>Tout va bien.</b> 18,6 °C au salon, dernier envoi à 7 h 40.`}
proche();
$('w-exemple').onclick=()=>{$('alerte').hidden=false;$('alerte-t').innerHTML=ete?'<b>Il fait 30 °C au salon.</b> Fermez les volets, buvez de l’eau et reposez-vous dans la pièce la plus fraîche.':'<b>Le chauffage ne s’est pas allumé ce matin.</b> 16,2 °C au salon à 8 h. Vérifiez le réservoir de granulés.';location.hash='maison'};
$('alerte-x').onclick=()=>{$('alerte').hidden=true};
// passer de l'hiver à l'été dans la démonstration
function saison(v){stop();ete=v;essaiEte=false;$('alerte').hidden=true;if(modifie()){Object.assign(R,ACTUEL);recalculer()}PIE=piecesEte();document.body.classList.toggle('ete',ete);tous('[data-saison]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.saison==='ete')===ete));jour=JOURS.length-1;plage='jour';heure=ete?17:lever();$('k-saison').innerHTML=conseilsEte();fidele()}
const conseilsEte=()=>[['Fermer avant la chaleur','Volets et fenêtres côté soleil, dès qu’il fait plus chaud dehors que dedans.'],['Ouvrir en grand la nuit','Deux fenêtres en face l’une de l’autre : l’air refroidit les murs.'],['Climatiser moins','Si vous en avez une : 26 °C, portes fermées, après avoir fermé les volets.']].slice(0,avance?3:1).map(([n,x])=>`<div class="conseil"><h3>${n}</h3><p>${x}</p></div>`).join('')+'<div class="boutons" style="margin-top:14px"><a class="bt" href="#maison">Voir l’effet sur la maison</a></div>';
tous('[data-saison]').forEach(b=>b.onclick=()=>{saison(b.dataset.saison==='ete');if(ete&&HIVERNALES.includes(page))location.hash='menu';fiche(null);maj()});
// passer d'un abonnement à l'autre dans la démonstration
function changer(v){avance=v;document.body.classList.toggle('plus',avance);tous('[data-formule]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.formule==='avance')===avance));if(!avance&&modifie()){Object.assign(R,ACTUEL);recalculer()}chercher();if($('k-saison')){$('k-saison').innerHTML=conseilsEte();fidele()}}
tous('[data-formule]').forEach(b=>b.onclick=()=>{changer(b.dataset.formule==='avance');if(!avance&&AVANCEES.includes(page))location.hash='menu';fiche(null);maj()});
tous('[data-prix]').forEach(e=>e.textContent=OFFRES[e.dataset.prix].prix+' €');tous('[data-capteurs]').forEach(e=>e.textContent=OFFRES[e.dataset.capteurs].capteurs);tous('[data-caution]').forEach(e=>e.textContent=OFFRES[e.dataset.caution].capteurs*CAUTION+' €');
for(const k in OFFRES)$('o-'+k).value=`${OFFRES[k].nom}, ${OFFRES[k].prix} € par mois`;
remplir();refaire();

function maj(){
 const T=lire(salon(),heure);$('p-salon').textContent=fr(T)+' °C au salon';$('p-reste').textContent=`${JJ()[jour].nom} à ${hm(heure)}, ${fr(Math.round(ext(jour,heure)),0).replace('-0','0')} °C dehors`;
 $q('[data-f=salon] small').textContent=fr(T)+' °C';const app=APP.includes(page);
 $q('[data-f=poele] small').textContent=app?(!ete&&allume(R,heure,type())?'allumé':ete?'à l’arrêt':'éteint'):`≈ ${$('n-sem').textContent} par semaine`;const deg=i=>fr(lire(PP()[i][jour],heure))+' °C';$q('[data-f=fenetres] small').textContent=app&&ete?'à fermer le jour':'6 h de soleil en hiver';$q('[data-f=chambre] small').textContent=app?(avance?deg(1):'pas mesurée'):'sans soleil l’hiver';$q('[data-f=bureau] small').textContent=deg(2);
 graphe();comparer();conseiller();signal();
}
const LIRE='<path d="M6 3.500 16 10 6 16.500Z"/>';
function stop(){cancelAnimationFrame(joue);joue=0;$('jouer').firstElementChild.innerHTML=LIRE;$('jouer').setAttribute('aria-label','Rejouer la journée')}
$('jouer').onclick=()=>{if(joue)return stop();plage='jour';$('jouer').firstElementChild.innerHTML='<path d="M5 4h3.500v12H5zM11.500 4H15v12h-3.500z"/>';$('jouer').setAttribute('aria-label','Arrêter');const h0=heure>=24?0:heure;let t0;const pas=t=>{t0??=t;const h=h0+(t-t0)/600;heure=Math.min(24,Math.round(h*8)/8);maj();if(h<24)joue=requestAnimationFrame(pas);else stop()};joue=requestAnimationFrame(pas)};

// ---- Toucher la maison : une pièce, le poêle, le toit
const enApp=()=>APP.includes(page),modifier=(ou='reglages')=>enApp()?`<div class="boutons"><a class="bt" href="#${ou}">Modifier</a></div>`:'';
// une année en douze barres, avec la valeur la plus haute et la plus basse
const mois=(titre,v,u,c)=>{const max=Math.max(...v),dit=[v.indexOf(max),v.indexOf(Math.min(...v))];
 return`<h4>${titre} (${u})</h4><div class="mois" role="img" aria-label="${titre}, de janvier à décembre : ${v.map(x=>fr(x,x%1?1:0)).join(', ')} ${u}">${v.map((x,i)=>`<span title="${fr(x,x%1?1:0)} ${u}"><i style="height:${x/max*62}px;background:${c}">${dit.includes(i)?`<b>${fr(x,x%1?1:0)}</b>`:''}</i>${'JFMAMJJASOND'[i]}</span>`).join('')}</div>`};
const FICHES={
 salon:()=>['Séjour et cuisine',`<p>Le boîtier est ici. Humidité 52 %, tout va bien.</p><p class="n">Entre ${fr(Math.min(...salon()))} et ${fr(Math.max(...salon()))} °C sur la journée.</p>`],
 poele:()=>[energie().nom,enApp()?`<p>${ete?'À l’arrêt pour l’été. C’est le bon moment pour le ramonage.':resume()+'.'}</p>${avance&&!ete?'<p class="n">Déplacez les poignées rouges du graphique pour essayer d’autres horaires.</p>':''}${modifier('habitudes')}`:`<table><tr><td>Semaine de janvier</td><td>≈ ${$('n-sem').textContent}</td></tr><tr><td>Soit</td><td>≈ ${fr(semaine()*kwhPrix(),0)} €</td></tr></table><p class="n">Estimation. Le boîtier dit ensuite quels horaires et quelle température suffisent.</p>`],
 bureau:()=>['Bureau',`<p>${fr(lire(PP()[2][jour],heure))} °C, humidité ${humide(moy(PP()[2][jour]))} %.</p><div class="boutons"><a class="bt" href="#pieces">Comparer les pièces</a></div>`],
 chambre:()=>enApp()&&avance?['Chambre',`<p>${fr(lire(PP()[1][jour],heure))} °C, humidité ${humide(moy(PP()[1][jour]))} %.</p><p class="n">Aucun soleil direct de novembre à janvier.</p><div class="boutons"><a class="bt" href="#pieces">Comparer les pièces</a></div>`]:['Chambre',`<p>Aucun soleil direct de novembre à janvier : c’est sans doute la pièce la plus froide.</p>${mois('Soleil direct par jour',[0,1.3,2.2,1.2,1.1,.8,1.3,1.3,.9,1.1,0,0],'h','#c0700c')}<p class="n">Seule une mesure dirait sa vraie température.</p>${enApp()?'<div class="boutons"><a class="bt" href="#tarifs">Mesurer aussi la chambre</a></div>':''}`],
 autre:()=>['Pièce non mesurée','<p>Aucun boîtier ici. Avec l’abonnement Avancé, vous choisissez les pièces à mesurer.</p>'],
 soleil:()=>['Soleil et climat',`<table><tr><td>Soleil, montagnes déduites</td><td>≈ 1 600 h par an</td></tr><tr><td>Température moyenne</td><td>≈ 10 °C</td></tr><tr><td>Pluie</td><td>≈ 1 000 mm par an</td></tr></table>${mois('Heures de soleil par mois',[70,85,135,150,175,205,230,205,155,105,65,55],'h','#c0700c')}`],
 solaire:()=>['Panneaux solaires',`<p>Ce pan du toit, à l’ouest, est le meilleur.</p><table><tr><td>3 kWc, environ 14 m²</td><td>≈ 2 900 kWh/an</td></tr><tr><td>6 kWc, environ 28 m²</td><td>≈ 5 900 kWh/an</td></tr></table>${mois('Soleil direct sur ce pan, par jour',[6.4,7.2,8.1,8.9,9.6,9.7,9.6,9,8.3,7.2,6.4,5.5],'h','#c0700c')}`],
 toit:()=>['Toit',`<p>${{inconnu:'Son isolation est inconnue. Sans isolation, il laisserait partir plus du tiers de la chaleur : c’est le premier poste à regarder, avec un conseiller France Rénov’.',isole:'Vous l’avez noté isolé.',non:'Vous l’avez noté pas isolé. Il laisse sans doute partir plus du tiers de la chaleur : c’est le premier poste à regarder, avec un conseiller France Rénov’.'}[M.toit]}</p><p class="n">Toit d’avant 1997 : faire chercher l’amiante avant d’y toucher.</p>${modifier()}`],
 eau:()=>['Eau de pluie',`<table><tr><td>Eau récupérable</td><td>≈ 50 m³ par an</td></tr><tr><td>En moyenne</td><td>≈ 130 L par jour</td></tr><tr><td>Cuve de 1 000 L pleine en</td><td>≈ 7 jours</td></tr></table>${mois('Eau récupérable par mois',[4,3,4,3.5,5,4,4,4.5,4,4.5,5,4],'m³','#2a6f97')}<p class="n">Avec un seul pan du toit relié. Si le toit contient de l’amiante, cette eau ne doit pas servir dans la maison.</p>`],
 fenetres:()=>['Fenêtres au soleil',`<p>${enApp()&&ete?'L’été, volets fermés dès le matin de ce côté, ouverts la nuit. ':''}Volets ouverts le jour, fermés la nuit : d’octobre à avril, ces fenêtres apportent environ 900 kWh de chaleur gratuite.</p>${mois('Soleil direct par jour',[6.7,7.8,7.8,7.8,6.8,5.5,6.6,7.8,7.8,7.3,6.7,5.8],'h','#c0700c')}`]};
window.ouvrirFiche=fiche;
function fiche(id){const f=FICHES[id]?.();scene.classList.toggle('ouverte',!!f);$('app').classList.toggle('avec-fiche',!!f);$q('#fiche').hidden=!f;if(f)$q('#corps').innerHTML=`<h3>${f[0]}</h3>${f[1]}`;scene.querySelectorAll('.bulle').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===id))}
scene.querySelectorAll('.bulle').forEach(b=>b.onclick=()=>fiche(b.getAttribute('aria-pressed')==='true'?null:b.dataset.f));
$q('#fermer').onclick=()=>fiche(null);
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$q('#fiche').hidden)fiche(null);else if(APP.includes(page)&&page!=='maison')location.hash='maison'});
function voir(v){vue=v;scene.querySelectorAll('[data-vue]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.vue===v));fiche(null);signal()}
scene.querySelectorAll('[data-vue]').forEach(b=>b.onclick=()=>voir(b.dataset.vue));

// ---- Suivi, boîtier
[78,80,76,79,75,76,73,74].forEach((v,i)=>{const d=document.createElement('div');if(i>3)d.className='apres';d.innerHTML=`${v}<i style="height:${v/80*120}px"></i>S${i+1}`;$('barres').append(d)});
tous('[data-bascule]').forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true'));
let sur=false;$('suppr').onclick=()=>{if(!sur){sur=true;$('suppr').textContent='Confirmer la suppression';$('suppr').className='plein';return}sur=false;$('suppr').className='';$('suppr').textContent='Tout supprimer';$('suppr-ok').textContent='Démonstration : dans le vrai service, vos données seraient effacées.'};
tous('[data-dire]').forEach(b=>b.onclick=()=>b.nextElementSibling.textContent=b.dataset.dire);

// commande en trois étapes
let etape=0;
// photos et plans : montrés depuis la mémoire de la page, jamais envoyés ni enregistrés
const DEPOT={photos:[],plans:[]},combien=()=>DEPOT.photos.length+DEPOT.plans.length;let apercus=[];
const resumeFichiers=()=>[['photos','photo'],['plans','plan']].filter(([k])=>DEPOT[k].length).map(([k,n])=>`${DEPOT[k].length} ${n}${DEPOT[k].length>1?'s':''}`).join(', ')||'Aucun pour l’instant';
function lister(){apercus.forEach(URL.revokeObjectURL);apercus=[];
 for(const k in DEPOT)$('l-'+k).replaceChildren(...DEPOT[k].map((f,i)=>{const li=document.createElement('li'),nom=document.createElement('span'),x=document.createElement('button');
  if(f.type.startsWith('image/')){const im=new Image();im.alt='';im.onerror=()=>im.remove();im.src=URL.createObjectURL(f);apercus.push(im.src);li.append(im)}
  nom.textContent=f.name;x.type='button';x.textContent='✕';x.setAttribute('aria-label','Retirer '+f.name);x.onclick=()=>{DEPOT[k].splice(i,1);lister();montrer()};li.append(nom,x);return li}))}
for(const k in DEPOT)$('d-'+k).onchange=e=>{DEPOT[k].push(...[...e.target.files].filter(f=>/^image\/|pdf$/.test(f.type)));e.target.value='';lister();montrer()};
tous('[data-voir]').forEach(l=>l.addEventListener('click',()=>changer(l.dataset.voir==='avance')));
const gratuit=()=>$('o-gratuit').checked;
tous('[data-offre]').forEach(l=>l.addEventListener('click',()=>{$('o-'+l.dataset.offre).checked=true;etape=0;montrer()}));
function montrer(){tous('[data-etape]').forEach(f=>f.hidden=+f.dataset.etape!==etape);tous('.avance i').forEach((b,i)=>b.classList.toggle('fait',i<=etape));$('retour').hidden=!etape;$('suite').textContent=etape===2&&!combien()?'Passer cette étape':etape<3?'Continuer':gratuit()?'Voir ma maison':'Confirmer l’abonnement';
 if(etape===3){$('r-fichiers').textContent=resumeFichiers();$('r-offre').textContent=document.querySelector('[name=offre]:checked').value;$('r-adresse').textContent=$('adresse').value;$('r-lieu').textContent=gratuit()?'Maison':'Livraison';const o=$('o-avance').checked?'avance':'essentiel';$('r-somme').textContent=OFFRES[o].capteurs*CAUTION+' €'+(o==='avance'?` pour ${OFFRES[o].capteurs} boîtiers, ${CAUTION} € par boîtier en plus`:'');$('r-paie').hidden=$('r-caution').hidden=$('r-mes').hidden=gratuit()}}
$('retour').onclick=()=>{etape--;montrer()};
$('f-commande').onsubmit=e=>{e.preventDefault();const champ=etape===1?$('adresse'):etape===3?$('accord'):null;if(champ&&!champ.reportValidity())return;if(etape<3){etape++;montrer();return}const g=gratuit();$('m-pose').hidden=g;$('m-texte').textContent=g?'Dans le vrai service, vous recevriez un lien vers la maquette de votre maison.':$('o-avance').checked?`Dans le vrai service, vous recevriez un message de confirmation et vos boîtiers partiraient sous quelques jours.`:'Dans le vrai service, vous recevriez un message de confirmation et le boîtier partirait sous quelques jours.';e.target.reset();for(const k in DEPOT)DEPOT[k]=[];lister();etape=0;montrer();location.hash='merci'};
montrer();

// plan de l'étage, mêmes cotes que la maquette 3D
const py=y=>11.25-y,poly=p=>`<polygon points="${p.map(([x,y])=>x+','+py(y)).join(' ')}"/>`,nom=(t,x,y)=>`<text x="${x}" y="${py(y)}" text-anchor="middle">${t}</text>`;
const plan=[['Pièce',.3,7.37,2.58,10.95],['Pièce',.3,4.14,2.58,7.27],['Couloir',2.68,5.07,4.58,10.95],['Chambre',4.68,8.18,7.8,10.95],['Pièce',4.68,6.48,7.8,8.08],['',4.68,5.16,5.2,6.38],['Escalier',5.3,5.16,7.8,6.38]].map(([n,a,b,c,d])=>poly([[a,b],[c,b],[c,d],[a,d]])+nom(n,(a+c)/2,(b+d)/2)).join('')+poly([[.3,.3],[7.8,.3],[7.8,5.07],[2.68,5.07],[2.68,4.04],[.3,4.04]])+nom('Séjour et cuisine',3.6,2)+`<circle cx="2.9" cy="${py(4.3)}" r=".27" fill="var(--pre)"/>${nom('boîtier',4,4.2)}<rect x="7.1" y="${py(2.85)}" width=".55" height=".55" fill="var(--volet)"/>${nom('poêle',7.2,3.1)}`;
tous('[data-plan]').forEach(g=>{g.setAttribute('viewBox','0 0 8.1 11.25');g.innerHTML=plan});

// ---- Accueil : la journée de la maison d'exemple, avant et après deux réglages
const UNE=(()=>{const garde={...M};Object.assign(M,EXEMPLE);const j=JOURS.length-1,av=prog(),ap={...av,c:19,s_d1:6},A=simuler(av),B=simuler(ap),g=S=>Math.round((chaleur(A)-chaleur(S))/7*220*kwhPrix()/5)*5,
 u={A:A[j].T,B:B[j].T,av,ap,rien:inutile(A,j,av),mo:moments('s_'),lever:M.s_lever,g:g(B),c:g(simuler({...av,c:19}))};Object.assign(M,garde);return u})();
$('s-c').textContent=`≈ ${UNE.c} €`;
{const x=eco(UNE.c,'granules',EXEMPLE.prix);$('s-co2').textContent=`, soit ${x.quoi} et ${x.co2} kg de CO₂ en moins`}
$('legende').textContent=`La maison d’exemple, un mercredi de janvier. Avant : ${UNE.av.c} °C, allumage à ${hm(UNE.av.s_d1)}. Après : ${UNE.ap.c} °C, allumage à ${hm(UNE.ap.s_d1)}. Il fait encore ${fr(lire(UNE.B,UNE.lever))}\u00a0°C au lever, et la facture baisse d’environ ${UNE.g} € par an.`;
$('courbe').setAttribute('aria-label',$('legende').textContent);
function courbe(){
 const s=$('courbe'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
 const large=W>700,h0=large?0:4,g=large?64:54,d=large?14:8,x=h=>g+(h-h0)/(24-h0)*(W-g-d),haut=62,bas=H-54,y=t=>bas-(t-16)/4.5*(bas-haut),L=t=>t.map((v,i)=>[i/4,v]).filter(p=>p[0]>=h0).map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(1)+' '+y(p[1]).toFixed(1)).join('');
 const mot=(X,Y,t,k='',c='middle')=>`<text x="${X}" y="${Y}" text-anchor="${c}" class="${k}">${t}</text>`;
 let o=`<defs>${HACHURES.replace('ID','une-rien').replace('COUL','#fff')}</defs>`;
 // quand on veut avoir chaud
 for(const[q,a,b]of UNE.mo){const w=x(b)-x(Math.max(a,h0)),m=x((Math.max(a,h0)+b)/2);
  if(q==='la')o+=`<rect x="${x(a)}" y="0" width="${w}" height="${bas}" fill="#9cc877" opacity=".2"/>`;
  const t=q==='la'?(w>110?'Vous êtes là':'Là'):q==='vide'?(w>130?'Maison vide':'Absents'):(w>110?'Vous dormez':w>40?'Nuit':'');o+=mot(m,22,t,q==='la'?'':'pale');if(q==='la'&&w>100)o+=mot(m,43,'on veut 19 °C','vert')}
 // l'échelle, en degrés à gauche et en heures en bas
 for(let t=16;t<=20;t++)o+=`<line x1="${g}" x2="${W-d}" y1="${y(t)}" y2="${y(t)}" stroke="#fff" opacity="${t===16?.7:.2}"/>`+mot(g-10,y(t)+5,t+' °C','','end');
 for(const h of large?[0,3,6,9,12,15,18,21,24]:[6,10,14,18,22])o+=`<line x1="${x(h)}" x2="${x(h)}" y1="${bas}" y2="${bas+6}" stroke="#fff" opacity=".7"/>`+mot(x(h),H-8,h+' h','',h===24?'end':'middle');
 for(const[a,b]of UNE.rien)o+=`<path d="M${x(a)} ${y(lire(UNE.B,a))}L${x(a)} ${y(lire(UNE.A,a))}L${x(b)} ${y(lire(UNE.A,b))}L${x(b)} ${y(lire(UNE.B,b))}Z" fill="url(#une-rien)" opacity=".7"/>`;
 // les deux courbes, nommées sur place
 o+=`<path d="${L(UNE.A)}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="7 6"/><path d="${L(UNE.B)}" fill="none" stroke="#f0925a" stroke-width="5" stroke-linejoin="round"/>`;
 const v=(h,S,k,t,dy,c)=>mot(x(h),y(lire(S,h))+dy,t,k,c),deg=(S,h)=>fr(lire(S,h),0)+' °C';
 o+=v(large?12.6:12,UNE.A,'',large?'Avant, réglé sur 20 °C':'Avant',-10,'start')+v(large?14.5:14.5,UNE.B,'apres',large?'Après, réglé sur 19 °C':'Après',26,'end');
 o+=v(20.5,UNE.A,'',deg(UNE.A,20.5),-10)+v(20.5,UNE.B,'apres',deg(UNE.B,20.5),26);
 const X=x(UNE.lever),Y=y(lire(UNE.B,UNE.lever));o+=`<circle cx="${X}" cy="${Y}" r="7" fill="#fff" stroke="#18262d" stroke-width="3"/>`+(!large?'':mot(X+13,Y+30,fr(lire(UNE.B,UNE.lever))+' °C','apres','start')+mot(X+13,Y+50,'au lever','pale','start'));
 for(const[a,b]of[[UNE.ap.s_d1,UNE.ap.s_f1],[UNE.ap.s_d2,UNE.ap.s_f2]])o+=`<rect x="${x(a)}" y="${bas+10}" width="${x(b)-x(a)}" height="8" rx="4" fill="#e0686a"/>`;
 s.innerHTML=o}

// ---- Accueils à comparer : l'exemple chiffré (B) et l'estimation selon la dépense (C)
tous('[data-une]').forEach(e=>e.textContent=`${UNE[e.dataset.une]} €`);
function estimer(){
 const k=$('c-energie').value,f=+$('c-facture').value,cinq=x=>Math.round(x/5)*5,bas=cinq(f*.07),haut=cinq(f*.15),abo=OFFRES.essentiel.prix*12,
 A=eco(bas,k,ENERGIES[k].prix),B=eco(haut,k,ENERGIES[k].prix);
 $('c-somme').textContent=`${f} €`;$('c-gain').textContent=`${bas} à ${haut} € par an`;
 $('c-quoi').textContent=`Soit ${A.co2} à ${B.co2} kg de CO₂ en moins.`;
 $('c-avis').textContent=bas>=abo?`Le suivi Essentiel coûte ${abo} € par an.`:haut>abo?`Le suivi Essentiel coûte ${abo} € par an : selon votre maison, il peut ne pas être rentable.`:`Le suivi Essentiel coûte ${abo} € par an, plus que ce gain. Commencez par la maison en 3D, gratuite.`}
$('c-energie').innerHTML=Object.entries(ENERGIES).map(([k,e])=>`<option value="${k}">${e.nom}</option>`).join('');
$('c-energie').onchange=$('c-facture').oninput=estimer;estimer();

// ---- Sur téléphone, le panneau du bas se glisse au doigt : réduit (une ligne), moyen (le graphique), haut (tout)
const petit=matchMedia('(max-width:900px)'),ETATS=['reduit','moyen','haut'];
let feuille=innerHeight<700&&innerHeight>innerWidth?'reduit':'moyen';
function poserFeuille(e){feuille=e;$('app').dataset.feuille=e;$('b-plus').textContent=e==='reduit'?'Afficher le graphique':'Plus de détails';$('b-plus').hidden=e==='haut';$('b-moins').hidden=e==='reduit';
 $('b-consigne').textContent=FIDELITE.semaine&&$('p-consigne')?$('p-consigne').textContent:'Voir le graphique de la journée';maj()}
const cran=s=>poserFeuille(ETATS[Math.max(0,Math.min(2,ETATS.indexOf(feuille)+s))]);
$('b-plus').onclick=()=>cran(1);$('b-moins').onclick=()=>poserFeuille('reduit');
// glisser vers le haut ou le bas : on suit le doigt, puis on se cale sur un cran
function glisser(zone,cible,fin){let y0=null,dy=0;
 zone.addEventListener('pointerdown',e=>{if(!petit.matches||e.target.closest('button,a'))return;y0=e.clientY;dy=0;zone.setPointerCapture(e.pointerId)});
 zone.addEventListener('pointermove',e=>{if(y0===null)return;dy=e.clientY-y0;cible.style.transform=`translateY(${Math.max(-24,dy)}px)`});
 const lacher=()=>{if(y0===null)return;y0=null;cible.style.transform='';if(Math.abs(dy)>30)fin(dy<0?1:-1,Math.abs(dy))};
 zone.addEventListener('pointerup',lacher);zone.addEventListener('pointercancel',lacher)}
glisser($('prise'),$('bas'),(s,d)=>s<0&&d>170?poserFeuille('reduit'):cran(s));
glisser($('titre'),$('bas'),cran);
glisser($('poignee-page'),$('panneau'),s=>{if(s<0)location.hash='maison';else $('panneau').classList.add('plein')});
// ---- Pages
function aller(){
 const h=location.hash.slice(1),avant=APP.includes(page);page=document.querySelector(`[data-page="${CSS.escape(h)}"]`)||h==='maison'?h:'accueil';
 const app=APP.includes(page);
 document.body.classList.toggle('app',app);$('app').hidden=!app;
 tous('[data-page]').forEach(p=>p.hidden=p.dataset.page!==page);
 tous('header nav a').forEach(a=>a.getAttribute('href')==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('panneau').hidden=page==='maison';$('panneau').scrollTop=0;$('panneau').classList.remove('plein');
 if(app)$('slot-app').append(scene);else if(page==='accueil')$('slot-accueil').append(scene);else if(page==='accueil-c')$('slot-c').append(scene);
 if(AVANCEES.includes(page)&&!avance)changer(true);if(HIVERNALES.includes(page)&&ete)saison(false);
 if(!app){stop();plage='jour';jour=JOURS.length-1;heure=14;vue='ext'}else if(!avant){heure=ete?17:lever();vue='etage'}
 voir(vue);maj();if(!app)scrollTo(0,0);if(page==='accueil')courbe();
}
changer(false);saison(false);poserFeuille(feuille);addEventListener('hashchange',aller);addEventListener('resize',()=>{maj();if(page==='accueil')courbe()});aller();
