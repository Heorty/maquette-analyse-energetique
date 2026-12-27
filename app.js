// Pages, frise de la journée, commande. Tout fonctionne même si la 3D ne charge pas.
const $=i=>document.getElementById(i),tous=s=>document.querySelectorAll(s);
const scene=window.scene3d=$('t-scene').content.firstElementChild,$q=s=>scene.querySelector(s);
const APP=['maison','menu','reglages','conseils','suivi','chiffres','mon-boitier'];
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
const EXEMPLE={surface:77,toit:'inconnu',murs:'inconnu',vitres:'inconnu',energie:'granules',kw:15,prix:406,lever:8,fragile:false,c:20,d1:5,f1:8.5,d2:17,f2:22};
const PERTES={toit:{isole:.85,non:1.25},murs:{isole:.85,non:1.2},vitres:{double:.95,simple:1.1}};
const M={...EXEMPLE};try{const m=JSON.parse(localStorage.getItem('ma-maison')||'{}');for(const k in EXEMPLE)if(typeof m[k]===typeof EXEMPLE[k])M[k]=m[k];if(!ENERGIES[M.energie])M.energie='granules'}catch{}
const pertes=()=>['toit','murs','vitres'].reduce((x,k)=>x*(PERTES[k][M[k]]||1),130*M.surface/77),reserve=()=>130*55*M.surface/77;
const energie=()=>ENERGIES[M.energie],kwhPrix=()=>M.prix/energie().par/energie().utile;
const DEHORS=[-.8,-1.5,-1.9,-2,-1.9,-1.5,-.8,0,1,2,3,4,4.8,5.5,5.9,6,5.9,5.5,4.8,4,3,2,1,0,-.8];
const lire=(t,h)=>{const x=Math.min(24,Math.max(0,h))/24*(t.length-1),i=Math.min(t.length-2,x|0);return t[i]+(t[i+1]-t[i])*(x-i)};
const prog=()=>({c:M.c,d1:M.d1,f1:M.f1,d2:M.d2,f2:M.f2}),ACTUEL=prog(),R={...ACTUEL};           // consigne, matin (début, fin), soir (début, fin)
const allume=(r,h)=>(h>=r.d1&&h<r.f1)||(h>=r.d2&&h<r.f2);
function simuler(r){const H=pertes(),C=reserve(),dt=.25;let T=17,t=[];
 for(let j=0;j<12;j++){t=[T];for(let k=0;k<96;k++){const h=k*dt;T+=-H*(T-lire(DEHORS,h))*dt/C;if(allume(r,h))T=Math.max(T,Math.min(r.c,T+M.kw*1000*dt/C));t.push(T)}}
 return t}
const moyenne=t=>t.reduce((a,b)=>a+b,0)/t.length;
let AVANT=simuler(ACTUEL);let salon=AVANT;
const gain=r=>Math.round((moyenne(AVANT)-moyenne(simuler(r)))*pertes()*24*220/1000*kwhPrix()/5)*5; // euros par an, à 5 € près
// chaleur d'une semaine de janvier ; 0,85 : part des apports gratuits (soleil, cuisine, habitants), calée sur les 75 kg de l'exemple
const semaine=()=>(moyenne(AVANT)-moyenne(DEHORS))*pertes()*168/1000*.85;
const IDEES={c:{},d1:{}};
function chercher(){
 const c=ACTUEL.c-1,d1=ACTUEL.d1+1;
 IDEES.c={r:{c},t:`Et si vous chauffiez à ${c} °C ?`,ok:!M.fragile&&c>=19};
 IDEES.d1={r:{d1},t:`Et si vous allumiez à ${hm(d1)} ?`,ok:d1<=ACTUEL.f1-1&&lire(simuler({...ACTUEL,d1}),M.lever)>=ACTUEL.c-.3};
 for(const k in IDEES){const i=IDEES[k];i.g=gain({...ACTUEL,...i.r});i.ok=i.ok&&i.g>0;$('k-'+k).hidden=!i.ok;$('g-'+k).textContent='≈ '+i.g+' €/an'}
 $('k-rien').hidden=IDEES.c.ok||IDEES.d1.ok;
 $('t-c').textContent=`Baisser à ${c} °C`;$('x-c').textContent=`Votre réglage est à ${ACTUEL.c} °C. Gardez plus chaud pour une personne fragile ou un bébé.`;
 $('t-d1').textContent=`Allumer à ${hm(d1)} au lieu de ${hm(ACTUEL.d1)}`;$('x-d1').textContent=`Il ferait encore ${ACTUEL.c} °C à votre lever, à ${hm(M.lever)}.`;
}

let heure=M.lever,joue=0,vue='ext',page='accueil';
window.etat=()=>({heure,vue,page,app:APP.includes(page),salon:lire(salon,heure),feu:allume(R,heure),marge:APP.includes(page)?$('bas').offsetHeight+16:0});
const signal=()=>dispatchEvent(new Event('maj'));

// ---- La frise : la courbe du salon, le poêle dessous. Tout ce qui a une poignée se déplace.
const G=14,D=14,haut=t=>8+(22.5-t)/9.5*78,X=h=>G+h/24*($('frise').clientWidth-G-D);
const POIGNEES={heure:{nom:'Heure affichée'},d1:{nom:'Allumage du matin'},f1:{nom:'Arrêt du matin'},d2:{nom:'Allumage du soir'},f2:{nom:'Arrêt du soir'}};
const bornes=k=>({heure:[0,24],d1:[2,R.f1-1],f1:[R.d1+1,R.d2-1],d2:[R.f1+1,R.f2-1],f2:[R.d2+1,24]})[k];
function poser(k,v){const[a,b]=bornes(k);v=Math.max(a,Math.min(b,v));if(k==='heure')heure=v;else{R[k]=v;recalculer()}maj()}
const heureA=e=>{const r=$('frise').getBoundingClientRect();return(e.clientX-r.left-G)/(r.width-G-D)*24};
for(const k in POIGNEES){const b=document.createElement('button');b.className='poignee '+(k==='heure'?'curseur':'bord');b.id='h-'+k;b.setAttribute('role','slider');b.setAttribute('aria-label',POIGNEES[k].nom);
 b.onpointerdown=e=>{stop();b.setPointerCapture(e.pointerId);e.stopPropagation()};
 b.onpointermove=e=>{if(b.hasPointerCapture(e.pointerId))poser(k,Math.round(heureA(e)*4)/4)};
 b.onkeydown=e=>{const s={ArrowLeft:-.25,ArrowDown:-.25,ArrowRight:.25,ArrowUp:.25}[e.key];if(s){e.preventDefault();stop();poser(k,(k==='heure'?heure:R[k])+s)}};
 $('frise').append(b)}
$('frise').onpointerdown=e=>{stop();$('frise').setPointerCapture(e.pointerId);poser('heure',Math.round(heureA(e)*4)/4)};
$('frise').onpointermove=e=>{if($('frise').hasPointerCapture(e.pointerId))poser('heure',Math.round(heureA(e)*4)/4)};
// même échelle de couleur que le sol du séjour en 3D : bleu à 15 °C, jaune à 17,7, orange à 21
const ECH=[[15,[91,159,196]],[17.7,[241,207,122]],[21,[223,107,58]]];
const couleur=t=>{const[a,b]=t<17.7?ECH:ECH.slice(1),q=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return`rgb(${a[1].map((v,i)=>Math.round(v+(b[1][i]-v)*q))})`};
function graphe(){
 const W=$('frise').clientWidth;if(!W)return;
 const ligne=t=>t.map((v,i)=>(i?'L':'M')+X(i/4).toFixed(1)+' '+haut(v).toFixed(1)).join('');
 const pas=Array.from({length:25},(_,h)=>`<stop offset="${h/24}" stop-color="${couleur(lire(salon,h))}"/>`).join('');
 let s=`<defs><linearGradient id="chaud" gradientUnits="userSpaceOnUse" x1="${X(0)}" x2="${X(24)}" y1="0" y2="0">${pas}</linearGradient></defs>`;
 s+=`<path d="${ligne(salon)}L${X(24)} 88L${X(0)} 88Z" fill="url(#chaud)"/>`;
 if(modifie())s+=`<path d="${ligne(AVANT)}" fill="none" stroke="var(--encre)" stroke-width="1.500" stroke-dasharray="3 4"/>`;
 s+=`<rect x="${X(0)}" y="94" width="${X(24)-X(0)}" height="20" rx="6" fill="var(--fond)"/>`;
 for(const[a,b]of[[R.d1,R.f1],[R.d2,R.f2]])s+=`<rect x="${X(a)}" y="94" width="${X(b)-X(a)}" height="20" rx="6" fill="var(--volet)"/>`+(X(b)-X(a)>energie().court.length*8+34?`<text x="${(X(a)+X(b))/2}" y="108.500" text-anchor="middle" class="sur">${energie().court}</text>`:'');
 for(const h of[0,6,12,18,24])s+=`<text x="${X(h)}" y="130" text-anchor="${h===0?'start':h===24?'end':'middle'}">${h} h</text>`;
 s+=`<line x1="${X(heure)}" x2="${X(heure)}" y1="4" y2="116" stroke="var(--encre)" stroke-width="2"/>`;
 $('graphe').innerHTML=s;
 for(const k in POIGNEES){const b=$('h-'+k),v=k==='heure'?heure:R[k],[a,z]=bornes(k);b.style.left=X(v)+'px';b.style.top=(k==='heure'?haut(lire(salon,heure)):104)+'px';b.setAttribute('aria-valuemin',a);b.setAttribute('aria-valuemax',z);b.setAttribute('aria-valuenow',v);b.setAttribute('aria-valuetext',hm(v))}
}
const modifie=()=>Object.keys(ACTUEL).some(k=>R[k]!==ACTUEL[k]);
let retenu='',idee=null;
function recalculer(){salon=modifie()?simuler(R):AVANT;retenu=''}
const resume=()=>`${R.c} °C, de ${hm(R.d1)} à ${hm(R.f1)} et de ${hm(R.d2)} à ${hm(R.f2)}`;
// une seule phrase à la fois : une idée, ou le résultat de ce qu'on vient de changer
function conseiller(){
 const t=$('i-texte'),oui=$('i-oui'),non=$('i-non');$('o-c').textContent=R.c+'°';
 if(!modifie()){idee=Object.values(IDEES).find(i=>i.ok);const max=Math.max(...AVANT);if(max<ACTUEL.c-.3){idee=null;t.innerHTML=`<b>Le salon ne dépasse pas ${fr(max)} °C.</b> Vérifiez la puissance du chauffage dans le Menu, ou chauffez plus longtemps.`;oui.hidden=non.hidden=true;return}if(!idee){t.innerHTML='<b>Vos réglages sont déjà bons.</b> Déplacez la frise pour essayer autre chose.';oui.hidden=non.hidden=true;return}t.innerHTML=`${idee.t} <b class="moins">≈ ${idee.g} € de moins par an</b>`;oui.hidden=false;oui.textContent='Voir l’effet';non.hidden=true;return}
 non.hidden=false;idee=null;
 if(retenu){t.innerHTML=`<b>Noté pour cette semaine.</b> Reportez-le sur votre chauffage : ${retenu}.`;oui.hidden=true;return}
 const g=gain(R),lever=lire(salon,M.lever),max=Math.max(...salon);
 let a=g>0?`<b class="moins">≈ ${g} € de moins par an.</b>`:g<0?`<b class="alerte">≈ ${-g} € de plus par an.</b>`:'<b>Aucune différence sur la facture.</b>';
 if(R.c<(M.fragile?19:18))a+=` ${R.c} °C, c’est trop peu pour une personne âgée, fragile ou un bébé.`;else if(max<R.c-.3)a+=` Mais votre chauffage ne dépasse pas ${fr(max)} °C ce jour-là.`;else if(lever<R.c-.6)a+=` Mais seulement ${fr(lever)} °C à votre lever, à ${hm(M.lever)}.`;else a+=` Et il fait bon à votre lever, à ${hm(M.lever)}.`;
 t.innerHTML=a;oui.hidden=false;oui.textContent='Essayer cette semaine'}
$('i-oui').onclick=()=>{if(idee){appliquer(idee.r)}else{retenu=resume();$('essai-cours').textContent=retenu+'.';conseiller()}};
$('i-non').onclick=()=>{Object.assign(R,ACTUEL);recalculer();maj()};
function appliquer(r){stop();Object.assign(R,r);recalculer();heure=M.lever;maj()}
tous('#consigne button').forEach(b=>b.onclick=()=>{R.c=Math.max(16,Math.min(23,R.c+ +b.dataset.pas));recalculer();maj()});
tous('[data-idee]').forEach(b=>b.onclick=()=>{appliquer(IDEES[b.dataset.idee].r);location.hash='maison'});

// ---- Ma maison et mon chauffage : chaque réponse refait le calcul
$('m-energie').innerHTML=Object.entries(ENERGIES).map(([k,e])=>`<option value="${k}">${e.nom}</option>`).join('');
const CHAMPS=Object.keys(EXEMPLE);
function remplir(){for(const k of CHAMPS){const e=$('m-'+k);if(e.type==='checkbox')e.checked=M[k];else if(document.activeElement!==e||e.tagName==='SELECT')e.value=M[k]}}
function refaire(){
 AVANT=simuler(ACTUEL);recalculer();chercher();
 const e=energie(),q=semaine()/e.utile,cout=semaine()*kwhPrix(),d=e.d??0,qte=`${fr(e.d?q:Math.round(q/5)*5,d)} ${e.u}`;
 $('l-prix').textContent=e.l;$('n-h').textContent=Math.round(pertes())+' W/°C';$('n-tau').textContent=Math.round(reserve()/pertes())+' h';
 $('n-nom').textContent='Semaine de janvier';$('n-sem').textContent=qte;$('n-s').textContent=`≈ ${M.surface} m²`;$('n-app').textContent=e.nom;$('n-kw').textContent=fr(M.kw,M.kw%1?1:0)+' kW';
 $('bilan').innerHTML=`<b>≈ ${fr(cout,0)} € par semaine en janvier</b><span>${qte}, la maison perd ${Math.round(pertes())} W par degré</span>`;
 $('calcul').textContent=`Votre maison perd ${Math.round(pertes())} W par degré d’écart avec dehors. On simule la journée avec vos réglages, puis on compte la température moyenne en moins sur 220 jours de chauffe, à ${fr(kwhPrix()*100)} centimes le kWh de chaleur. Calcul simplifié, à ±20 % sur la maison d’exemple. Il est plus incertain sur une maison décrite sans mesure.`;
 $q('[data-f=poele] b').textContent=e.court==='poêle'?'Poêle':'Chauffage';
 $q('[data-f=toit] small').textContent={inconnu:'isolation à vérifier',isole:'isolé',non:'pas isolé'}[M.toit];
 try{localStorage.setItem('ma-maison',JSON.stringify(M))}catch{}
}
function repondre(k){
 const e=$('m-'+k),x=EXEMPLE[k];let v=typeof x==='boolean'?e.checked:typeof x==='number'?parseFloat(e.value):e.value;
 if(typeof x==='number'){if(!isFinite(v)||e.min!==''&&e.min!==undefined&&v<+e.min||e.max&&v>+e.max||k==='prix'&&!v)return}
 M[k]=v;if(k==='energie')M.prix=ENERGIES[v].prix;
 if(k in ACTUEL){ // les heures restent dans l'ordre : une heure de chauffe au moins, une heure d'arrêt au moins
  M.f1=Math.max(M.f1,M.d1+1);M.d2=Math.max(M.d2,M.f1+1);M.f2=Math.max(M.f2,M.d2+1);
  Object.assign(ACTUEL,prog());Object.assign(R,ACTUEL)}
 remplir();refaire();if(k==='lever')heure=v;maj()}
for(const k of CHAMPS){const e=$('m-'+k);e.addEventListener(e.type==='number'?'input':'change',()=>repondre(k));if(e.type==='number')e.addEventListener('blur',()=>{e.value=M[k]})}
$('f-maison').onsubmit=e=>e.preventDefault();
$('m-zero').onclick=()=>{Object.assign(M,EXEMPLE);Object.assign(ACTUEL,prog());Object.assign(R,ACTUEL);remplir();refaire();heure=M.lever;maj()};
remplir();refaire();

function maj(){
 const T=lire(salon,heure);$('p-salon').textContent=fr(T)+' °C au salon';$('p-reste').textContent=`à ${hm(heure)}, ${fr(Math.round(lire(DEHORS,heure)),0)} °C dehors`;
 $q('[data-f=salon] small').textContent=fr(T)+' °C';const app=APP.includes(page);
 $q('[data-f=poele] small').textContent=app?(allume(R,heure)?'allumé':'éteint'):`≈ ${$('n-sem').textContent} par semaine`;$q('[data-f=chambre] small').textContent=app?'pas mesurée':'sans soleil l’hiver';
 graphe();conseiller();signal();
}
const LIRE='<path d="M6 3.500 16 10 6 16.500Z"/>';
function stop(){cancelAnimationFrame(joue);joue=0;$('jouer').firstElementChild.innerHTML=LIRE;$('jouer').setAttribute('aria-label','Rejouer la journée')}
$('jouer').onclick=()=>{if(joue)return stop();$('jouer').firstElementChild.innerHTML='<path d="M5 4h3.500v12H5zM11.500 4H15v12h-3.500z"/>';$('jouer').setAttribute('aria-label','Arrêter');const h0=heure>=24?0:heure;let t0;const pas=t=>{t0??=t;const h=h0+(t-t0)/600;heure=Math.min(24,Math.round(h*8)/8);maj();if(h<24)joue=requestAnimationFrame(pas);else stop()};joue=requestAnimationFrame(pas)};

// ---- Toucher la maison : une pièce, le poêle, le toit
const enApp=()=>APP.includes(page),modifier=()=>enApp()?'<div class="boutons"><a class="bt" href="#reglages">Modifier</a></div>':'';
// une année en douze barres, avec la valeur la plus haute et la plus basse
const mois=(titre,v,u,c)=>{const max=Math.max(...v),dit=[v.indexOf(max),v.indexOf(Math.min(...v))];
 return`<h4>${titre} (${u})</h4><div class="mois" role="img" aria-label="${titre}, de janvier à décembre : ${v.map(x=>fr(x,x%1?1:0)).join(', ')} ${u}">${v.map((x,i)=>`<span title="${fr(x,x%1?1:0)} ${u}"><i style="height:${x/max*62}px;background:${c}">${dit.includes(i)?`<b>${fr(x,x%1?1:0)}</b>`:''}</i>${'JFMAMJJASOND'[i]}</span>`).join('')}</div>`};
const FICHES={
 salon:()=>['Séjour et cuisine',`<p>Le boîtier est ici. Humidité 52 %, tout va bien.</p><p class="n">Entre ${fr(Math.min(...salon))} et ${fr(Math.max(...salon))} °C sur la journée.</p>`],
 poele:()=>[energie().nom,enApp()?`<p>${resume()}.</p><p class="n">Déplacez les bords des barres rouges sur la frise pour essayer d’autres horaires.</p>${modifier()}`:`<table><tr><td>Semaine de janvier</td><td>≈ ${$('n-sem').textContent}</td></tr><tr><td>Soit</td><td>≈ ${fr(semaine()*kwhPrix(),0)} €</td></tr></table><p class="n">Estimation. Le boîtier dit ensuite quels horaires et quelle température suffisent.</p>`],
 chambre:()=>['Chambre',`<p>Aucun soleil direct de novembre à janvier : c’est sans doute la pièce la plus froide.</p>${mois('Soleil direct par jour',[0,1.3,2.2,1.2,1.1,.8,1.3,1.3,.9,1.1,0,0],'h','#c0700c')}<p class="n">Seule une mesure dirait sa vraie température.</p>${enApp()?'<div class="boutons"><a class="bt" href="#produit">Ajouter un boîtier</a></div>':''}`],
 autre:()=>['Pièce non mesurée','<p>Le boîtier est dans le séjour. Un deuxième dirait si cette pièce est plus froide.</p>'],
 soleil:()=>['Soleil et climat',`<table><tr><td>Soleil, montagnes déduites</td><td>≈ 1 600 h par an</td></tr><tr><td>Température moyenne</td><td>≈ 10 °C</td></tr><tr><td>Pluie</td><td>≈ 1 000 mm par an</td></tr></table>${mois('Heures de soleil par mois',[70,85,135,150,175,205,230,205,155,105,65,55],'h','#c0700c')}`],
 solaire:()=>['Panneaux solaires',`<p>Ce pan du toit, à l’ouest, est le meilleur.</p><table><tr><td>3 kWc, environ 14 m²</td><td>≈ 2 900 kWh/an</td></tr><tr><td>6 kWc, environ 28 m²</td><td>≈ 5 900 kWh/an</td></tr></table>${mois('Soleil direct sur ce pan, par jour',[6.4,7.2,8.1,8.9,9.6,9.7,9.6,9,8.3,7.2,6.4,5.5],'h','#c0700c')}`],
 toit:()=>['Toit',`<p>${{inconnu:'Son isolation est inconnue. Sans isolation, il laisserait partir plus du tiers de la chaleur : c’est le premier poste à regarder, avec un conseiller France Rénov’.',isole:'Vous l’avez noté isolé.',non:'Vous l’avez noté pas isolé. Il laisse sans doute partir plus du tiers de la chaleur : c’est le premier poste à regarder, avec un conseiller France Rénov’.'}[M.toit]}</p><p class="n">Toit d’avant 1997 : faire chercher l’amiante avant d’y toucher.</p>${modifier()}`],
 eau:()=>['Eau de pluie',`<table><tr><td>Eau récupérable</td><td>≈ 50 m³ par an</td></tr><tr><td>En moyenne</td><td>≈ 130 L par jour</td></tr><tr><td>Cuve de 1 000 L pleine en</td><td>≈ 7 jours</td></tr></table>${mois('Eau récupérable par mois',[4,3,4,3.5,5,4,4,4.5,4,4.5,5,4],'m³','#2a6f97')}<p class="n">Avec un seul pan du toit relié. Si le toit contient de l’amiante, cette eau ne doit pas servir dans la maison.</p>`],
 fenetres:()=>['Fenêtres au soleil',`<p>Volets ouverts le jour, fermés la nuit : d’octobre à avril, ces fenêtres apportent environ 900 kWh de chaleur gratuite.</p>${mois('Soleil direct par jour',[6.7,7.8,7.8,7.8,6.8,5.5,6.6,7.8,7.8,7.3,6.7,5.8],'h','#c0700c')}`]};
window.ouvrirFiche=fiche;
function fiche(id){const f=FICHES[id]?.();scene.classList.toggle('ouverte',!!f);$q('#fiche').hidden=!f;if(f)$q('#corps').innerHTML=`<h3>${f[0]}</h3>${f[1]}`;scene.querySelectorAll('.bulle').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===id))}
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
const gratuit=()=>$('o-gratuit').checked;
tous('[data-offre]').forEach(l=>l.addEventListener('click',()=>{$('o-'+l.dataset.offre).checked=true;etape=0;montrer()}));
function montrer(){tous('[data-etape]').forEach(f=>f.hidden=+f.dataset.etape!==etape);tous('.avance i').forEach((b,i)=>b.classList.toggle('fait',i<=etape));$('retour').hidden=!etape;$('suite').textContent=etape===2&&!combien()?'Passer cette étape':etape<3?'Continuer':gratuit()?'Voir ma maison':'Confirmer l’abonnement';
 if(etape===3){$('r-fichiers').textContent=resumeFichiers();$('r-offre').textContent=document.querySelector('[name=offre]:checked').value;$('r-adresse').textContent=$('adresse').value;$('r-lieu').textContent=gratuit()?'Maison':'Livraison';$('r-paie').hidden=$('r-caution').hidden=$('r-mes').hidden=gratuit()}}
$('retour').onclick=()=>{etape--;montrer()};
$('f-commande').onsubmit=e=>{e.preventDefault();const champ=etape===1?$('adresse'):etape===3?$('accord'):null;if(champ&&!champ.reportValidity())return;if(etape<3){etape++;montrer();return}const g=gratuit();$('m-pose').hidden=g;$('m-texte').textContent=g?'Dans le vrai service, vous recevriez un lien vers la maquette de votre maison.':'Dans le vrai service, vous recevriez un message de confirmation et le boîtier partirait sous quelques jours.';e.target.reset();for(const k in DEPOT)DEPOT[k]=[];lister();etape=0;montrer();location.hash='merci'};
montrer();

// plan de l'étage, mêmes cotes que la maquette 3D
const py=y=>11.25-y,poly=p=>`<polygon points="${p.map(([x,y])=>x+','+py(y)).join(' ')}"/>`,nom=(t,x,y)=>`<text x="${x}" y="${py(y)}" text-anchor="middle">${t}</text>`;
const plan=[['Pièce',.3,7.37,2.58,10.95],['Pièce',.3,4.14,2.58,7.27],['Couloir',2.68,5.07,4.58,10.95],['Chambre',4.68,8.18,7.8,10.95],['Pièce',4.68,6.48,7.8,8.08],['',4.68,5.16,5.2,6.38],['Escalier',5.3,5.16,7.8,6.38]].map(([n,a,b,c,d])=>poly([[a,b],[c,b],[c,d],[a,d]])+nom(n,(a+c)/2,(b+d)/2)).join('')+poly([[.3,.3],[7.8,.3],[7.8,5.07],[2.68,5.07],[2.68,4.04],[.3,4.04]])+nom('Séjour et cuisine',3.6,2)+`<circle cx="2.9" cy="${py(4.3)}" r=".27" fill="var(--pre)"/>${nom('boîtier',4,4.2)}<rect x="7.1" y="${py(2.85)}" width=".55" height=".55" fill="var(--volet)"/>${nom('poêle',7.2,3.1)}`;
tous('[data-plan]').forEach(g=>{g.setAttribute('viewBox','0 0 8.1 11.25');g.innerHTML=plan});

// ---- Accueil : la journée de la maison d'exemple, avant et après deux réglages
const UNE=(()=>{const garde={...M};Object.assign(M,EXEMPLE);const av={c:20,d1:5,f1:8.5,d2:17,f2:22},ap={...av,c:19,d1:6},A=simuler(av),B=simuler(ap),g=t=>Math.round((moyenne(A)-moyenne(t))*pertes()*24*220/1000*kwhPrix()/5)*5,u={A,B,av,ap,g:g(B),c:g(simuler({...av,c:19}))};Object.assign(M,garde);return u})();
$('s-c').textContent=`≈ ${UNE.c} €`;
$('legende').textContent=`Une journée de janvier dans la maison d’exemple : 19 °C au lieu de 20, allumage à 6 h au lieu de 5. Environ ${UNE.g} € de moins par an, et encore ${fr(lire(UNE.B,8))}\u00a0°C au lever.`;
$('courbe').setAttribute('aria-label',$('legende').textContent);
function courbe(){
 const s=$('courbe'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
 const x=h=>h/24*W,bas=H-46,y=t=>28+(20.3-t)/3.6*(bas-70),L=t=>t.map((v,i)=>(i?'L':'M')+x(i/4).toFixed(1)+' '+y(v).toFixed(1)).join(''),large=W>700;
 const arrets=Array.from({length:25},(_,h)=>`<stop offset="${h/24}" stop-color="${couleur(lire(UNE.B,h)+.6)}"/>`).join('');
 let o=`<defs><linearGradient id="une-g">${arrets}</linearGradient></defs><path d="${L(UNE.A)}L${W} ${bas}L0 ${bas}Z" fill="#fff" opacity=".13"/><path d="${L(UNE.B)}L${W} ${bas}L0 ${bas}Z" fill="url(#une-g)"/><path d="${L(UNE.A)}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>`;
 const mot=(h,t,s,k='',a='middle')=>`<text x="${x(h)}" y="${t}" text-anchor="${a}" class="${k}">${s}</text>`;
 o+=mot(large?19.5:19.4,y(20)-11,'Avant, 20\u00a0°C')+mot(large?19.5:19.4,y(19)+24,large?'Après, 19\u00a0°C':'19\u00a0°C','noir');
 const yl=y(lire(UNE.B,8));o+=`<line x1="${x(8)}" x2="${x(8)}" y1="${yl}" y2="${bas}" stroke="#18262d" stroke-width="2"/><circle cx="${x(8)}" cy="${yl}" r="7" fill="#fff" stroke="#18262d" stroke-width="3"/>`+mot(8.25,bas-16,'Lever, '+fr(lire(UNE.B,8))+'\u00a0°C','noir','start');
 o+=`<rect x="0" y="${bas}" width="${W}" height="46" fill="#18262d"/>`;
 for(const[a,b]of[[UNE.ap.d1,UNE.ap.f1],[UNE.ap.d2,UNE.ap.f2]])o+=`<rect x="${x(a)}" y="${bas+4}" width="${x(b)-x(a)}" height="8" rx="4" fill="#e0686a"/>`;
 o+=mot((UNE.ap.d2+UNE.ap.f2)/2,bas+34,'poêle allumé');for(const h of large?[3,6,12,15]:[6,12])o+=mot(h,bas+34,h+' h');
 s.innerHTML=o}

// ---- Pages
function aller(){
 const h=location.hash.slice(1),avant=APP.includes(page);page=document.querySelector(`[data-page="${CSS.escape(h)}"]`)||h==='maison'?h:'accueil';
 const app=APP.includes(page);
 document.body.classList.toggle('app',app);$('app').hidden=!app;
 tous('[data-page]').forEach(p=>p.hidden=p.dataset.page!==page);
 tous('header nav a').forEach(a=>a.getAttribute('href')==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('panneau').hidden=page==='maison';$('panneau').scrollTop=0;
 if(app)$('slot-app').append(scene);else if(page==='accueil')$('slot-accueil').append(scene);
 if(!app){stop();heure=14;vue='ext'}else if(!avant){heure=M.lever;vue='etage'}
 voir(vue);maj();if(!app)scrollTo(0,0);if(page==='accueil')courbe();
}
addEventListener('hashchange',aller);addEventListener('resize',()=>{maj();if(page==='accueil')courbe()});aller();
