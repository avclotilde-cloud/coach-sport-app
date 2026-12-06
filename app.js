'use strict';
(function(){
/* ---------- utilitaires ---------- */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(v,d=1)=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:d});
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayStr=()=>dstr(new Date());
const pd=s=>{const a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2]);};
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
const monday=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
const fdate=(s,o)=>pd(s).toLocaleDateString('fr-FR',o||{day:'numeric',month:'short'});
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const fmtT=s=>{s=Math.max(0,Math.ceil(s));return pad(Math.floor(s/60))+':'+pad(s%60);};
const KEY='atelier-coach-v1';
const ICONS={accueil:'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',programme:'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',suivi:'M4 19V5M4 19h16M7 15l4-4 3 3 5-6',nutrition:'M12 21c-4 0-7-3-7-8 0-4 3-6 5-6 1 0 1.5.5 2 .5s1-.5 2-.5c2 0 5 2 5 6 0 5-3 8-7 8zM12 7c0-2 1-4 3-4',reglages:'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4'};
const TABS=[['accueil','Aujourd\'hui'],['programme','Programme'],['suivi','Suivi'],['nutrition','Nutrition'],['reglages','Réglages']];

/* ---------- état ---------- */
const DEFAULTS=()=>({profile:{prenom:'',sexe:'F',age:34,taille:168,poids:68,cible:62,niveau:1,lieu:'salle',jours:4,minutes:75,style:'std',focus:'equilibre',zones:[],equip:Object.assign({},EQP.salle),start:todayStr()},logs:[],mesures:[],nut:{obj:'perte',job:'bureau',auto:true},settings:{auto:true},banned:[],ov:{},planOv:{},custom:{},days:{},setup:false,demo:false,_t:0});
function fill(t,d){Object.keys(d).forEach(k=>{if(t[k]===undefined)t[k]=d[k];else if(d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k])&&t[k]&&typeof t[k]==='object')fill(t[k],d[k]);});return t;}
function migrate(o){
  if(o.setup===undefined)o.setup=!o.demo&&Array.isArray(o.logs)&&o.logs.length>0;
  fill(o,DEFAULTS());const p=o.profile;
  if(!p.equip||typeof p.equip!=='object')p.equip=Object.assign({},EQP[p.lieu]||EQP.salle);
  EQUIP.forEach(e=>{if(p.equip[e[0]]===undefined)p.equip[e[0]]=EQP.salle[e[0]];});
  p.style={gelband:'tonus',holder:'force'}[p.style]||p.style;if(!STYLES[p.style])p.style='std';delete o.ai;delete o.chat;if(!Array.isArray(p.zones))p.zones=[];
  return o;
}
function sumEx(ex){let vol=0,n=0;ex.forEach(e=>e.sets.forEach(s=>{vol+=(s.kg||0)*s.reps;n++;}));return {vol:Math.round(vol),n};}
function seedDemo(S){
  const m0=monday(new Date()),today=new Date();today.setHours(0,0,0,0);
  for(let i=7;i>=0;i--){const d=new Date(m0);d.setDate(d.getDate()-7*i);const k=7-i;
    S.mesures.push({id:uid(),demo:1,date:dstr(d),poids:+(70.6-k*0.37).toFixed(1),taille:+(77-k*0.4).toFixed(1),hanches:+(99.5-k*0.2).toFixed(1),cuisse:+(57-k*0.2).toFixed(1)});}
  const plan=STYLES.std.plans[4];
  [3,2,1,0].forEach((wo,idx)=>{plan.forEach((en,di)=>{
    const d=new Date(m0);d.setDate(d.getDate()-7*wo+di);if(d>=today)return;if(wo===2&&di===2)return;
    const ds=dstr(d),ts=d.getTime()+64800000;
    if(en.k){const T=SESSIONS[en.k];
      const ex=T.rows.slice(0,5).map(r=>{const e=EX[r[0]],inc=e.inc||2,has=e.kg.some(Boolean),kg=has?Math.max(inc,Math.round(e.kg[1]*(0.8+0.06*idx)/inc)*inc):0;
        return {id:r[0],sets:Array.from({length:r[1]},(_,j)=>({kg,reps:Math.max(r[2][0],r[2][1]-(j>1?j-1:0)-(idx===0?1:0))}))};});
      const t=sumEx(ex);S.logs.push({id:uid(),k:'m',demo:1,date:ds,ts,key:en.k,nom:T.nom,dur:2900+idx*120+di*60,vol:t.vol,series:t.n,ex});}
    else if(en.c){const c=CARDIO[en.c],dur=en.c==='hiit'?25:45;S.logs.push({id:uid(),k:'c',demo:1,date:ds,ts,nom:c.nom,dur,kcal:Math.round(c.met*70*dur/60),c:en.c});}
  });});
}
function fresh(){const o=DEFAULTS(),st=monday(new Date());st.setDate(st.getDate()-14);o.profile.start=dstr(st);o.demo=true;seedDemo(o);return o;}
function load(){try{const r=localStorage.getItem(KEY);if(r){const o=JSON.parse(r);if(o&&o.profile)return migrate(o);}}catch(e){}return null;}
let S=load()||fresh();
/* sauvegarde: uniquement dans ce navigateur */
function save(){S._t=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
let tab='accueil';
const EF={q:'',g:'',eq:'all',open:''};
const SV={m:'poids',ex:''};
let W=null;     // séance guidée
let AC=null;
function beepInit(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();}catch(e){}}
function beep(f,ms){try{if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=.12;o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+ms/1000);if(navigator.vibrate)navigator.vibrate(120);}catch(e){}}

/* ---------- logique d'entraînement ---------- */
const sess=k=>SESSIONS[k]||(S.custom&&S.custom[k])||null;
const styleOf=()=>STYLES[S.profile.style]||STYLES.std;
function getPlan(){
  const base=styleOf().plans[S.profile.jours]||STYLES.std.plans[4];
  return base.map((e,i)=>{const o=S.planOv&&S.planOv[i];return o&&(!o.k||sess(o.k))?o:e;});
}
const planEntry=i=>getPlan()[i];
function phaseInfo(){
  const days=Math.round((monday(new Date())-monday(pd(S.profile.start||todayStr())))/864e5),wk=Math.max(0,Math.round(days/7)),n=wk%12,ph=styleOf().phases;
  return {week:wk+1,idx:Math.floor(n/4),deload:n%4===3,ph:ph[Math.floor(n/4)]};
}
function reqOf(id){
  const e=EX[id];if(e.req)return e.req;
  const t=norm(e.eq||'');if(/facultatif|ou poids du corps/.test(t))return [];
  const r=[];if(e.salle)r.push(/barre|rack/.test(t)?'barre':'mach');
  if(/halter/.test(t))r.push('halt');if(/elastique|mini-band|band/.test(t))r.push('band');
  if(/banc|chaise|canape|marche/.test(t))r.push('banc');if(/ballon|medecine/.test(t))r.push('ball');
  if(/\bbox\b/.test(t))r.push('box');if(/corde a sauter/.test(t))r.push('corde');
  return r.filter((x,i)=>r.indexOf(x)===i);
}
const zoneAvoid=()=>new Set((S.profile.zones||[]).reduce((a,z)=>a.concat(AVOID[z]||[]),[]));
function usable(id){
  const e=EX[id];if(!e)return false;if((S.banned||[]).indexOf(id)>-1)return false;if(zoneAvoid().has(id))return false;
  const q=S.profile.equip||{};return reqOf(id).every(t=>q[t]);
}
function resolve(id,used){
  if(usable(id))return id;
  const e=EX[id];let a=e.alt,g=0;
  while(a&&EX[a]&&g++<4){if(usable(a)&&!used.has(a))return a;a=EX[a].alt;}
  const ids=Object.keys(EX).filter(k=>usable(k)&&!used.has(k)&&EX[k].g===e.g),same=ids.filter(k=>!!EX[k].u===!!e.u);
  return (same.length?same:ids)[0]||id;
}
const focusGroups=()=>FOCUS_G[S.profile.focus]||[];
function repMod(style,idx,tag,lo,hi,rest,e){
  if(e.u||tag==='p')return [lo,hi,rest];
  if(style==='force'){
    if(idx===0)return [Math.min(lo+2,18),Math.min(hi+3,20),rest];
    if(idx===1&&tag==='h')return [5,8,Math.max(rest,150)];
    if(idx===2&&tag==='h')return [6,8,Math.max(rest,120)];
    return [lo,hi,rest];
  }
  if(style==='tonus')return [lo,hi,rest];
  if(style==='fessiers'){
    if(idx===0)return [Math.min(lo+2,20),Math.min(hi+3,30),rest];
    if(idx===2)return [lo,hi,Math.max(30,rest-15)];
    return [lo,hi,rest];
  }
  if(idx===0)return [Math.min(lo+2,18),Math.min(hi+3,20),rest];
  if(idx===2){const l=Math.max(6,lo-2);return [l,Math.max(l+2,hi-2),rest+15];}
  return [lo,hi,rest];
}
function plannedOn(d){const e=planEntry((d.getDay()+6)%7);return !!(e&&(e.k||e.c));}
function compliance(){
  const now=new Date();now.setHours(0,0,0,0);const start=pd(S.profile.start||todayStr());let planned=0,done=0;
  for(let k=1;k<=14;k++){const d=new Date(now);d.setDate(d.getDate()-k);if(d<start)continue;if(plannedOn(d)){planned++;if(logsOn(dstr(d)).length)done++;}}
  return {n:planned,done,rate:planned?done/planned:1};
}
function adaptFor(key){
  const out={d:0,notes:[]};if(!S.settings||S.settings.auto===false)return out;
  const L=S.logs.filter(l=>l.k==='m'&&l.key===key).sort((a,b)=>a.ts-b.ts),fb=L.slice(-2).map(l=>l.fb).filter(Boolean);
  if(fb.length&&L[L.length-1].fb==='dur'){out.d=-1;out.notes.push('Une série en moins par exercice: ta dernière séance était trop dure.');}
  else if(fb.length>=2&&fb.every(x=>x==='facile')){out.d=1;out.notes.push('Une série en plus sur les deux premiers exercices: tes deux dernières séances étaient trop faciles.');}
  const c=compliance();if(c.n>=3&&c.rate<.5){out.d=Math.min(out.d,-1);out.notes.push('Reprise douce: une série en moins, tu as fait '+c.done+' séances sur '+c.n+' prévues ces 14 derniers jours.');}
  return out;
}
function rowsEst(rows,T){return rows.reduce((a,r)=>a+r.sets*(40+r.rest),0)/60+13+(T&&T.cardio?25:0);}
function trimRows(rows,T,minutes){
  while(rowsEst(rows,T)>minutes&&rows.length>3)rows.pop();
  let g=0;while(rowsEst(rows,T)>minutes&&g++<30){const r=rows.slice().reverse().find(x=>x.sets>2);if(!r)break;r.sets--;}
  return rows;
}
function buildRows(key){
  const T=sess(key);if(!T)return [];
  const p=S.profile,ph=phaseInfo(),ad=adaptFor(key),used=new Set(),style=p.style||'std',ovs=(S.ov&&S.ov[key])||{},fg=focusGroups();
  let rows=T.rows.map((r,i)=>{
    const want=ovs[i]&&EX[ovs[i]]?ovs[i]:r[0],id=resolve(want,used);used.add(id);
    const e=EX[id],tag=r[4]||'';let sets=r[1];
    if(p.niveau===0)sets=Math.max(2,sets-1);else if(p.niveau===2&&i<2)sets+=1;
    if(ph.deload)sets=Math.max(2,sets-1);
    if(style==='force'&&tag==='p')sets=Math.max(2,Math.min(5,sets+(ph.idx===0?-1:ph.idx===2?1:0)));
    if(fg.indexOf(e.g)>-1)sets=Math.min(5,sets+1);
    const m=repMod(style,ph.idx,tag,r[2][0],r[2][1],r[3],e);
    return {id,sets,lo:m[0],hi:m[1],rest:m[2],tag,i,swapped:id!==want};
  });
  if(ad.d<0)rows.forEach(r=>{r.sets=Math.max(2,r.sets-1);});else if(ad.d>0)rows.slice(0,2).forEach(r=>{r.sets=Math.min(6,r.sets+1);});
  return trimRows(rows,T,p.minutes||75);
}
function planNotes(key){
  const T=sess(key);if(!T)return [];const rows=buildRows(key),n=adaptFor(key).notes.slice(),p=S.profile;
  const sw=rows.filter(r=>r.swapped).length;if(sw)n.push(sw+' exercice'+(sw>1?'s remplacés':' remplacé')+' selon ton matériel et tes zones sensibles.');
  const cut=T.rows.length-rows.length;if(cut>0)n.push(cut+' exercice'+(cut>1?'s retirés':' retiré')+' pour tenir en '+(p.minutes||75)+' min.');
  if(p.focus!=='equilibre'&&rows.some(r=>focusGroups().indexOf(EX[r.id].g)>-1))n.push('Priorité « '+(FOCUS.find(f=>f[0]===p.focus)||[0,''])[1].toLowerCase()+' »: une série de plus sur les exercices ciblés.');
  return n;
}
const unit=e=>e.u==='s'?' s':e.u==='pas'?' pas':'';
const per=e=>e.per?' /'+e.per:'';
const presc=r=>r.sets+' × '+r.lo+'–'+r.hi+unit(EX[r.id])+per(EX[r.id]);
function estMin(key){const T=sess(key);return Math.round(rowsEst(buildRows(key),T)/5)*5;}
function lastSets(id){
  const L=S.logs.filter(l=>l.k==='m').sort((a,b)=>a.ts-b.ts);
  for(let i=L.length-1;i>=0;i--){const e=L[i].ex.find(x=>x.id===id);if(e&&e.sets.length)return {date:L[i].date,sets:e.sets,fb:L[i].fb};}
  return null;
}
function suggest(id,lo,hi){
  const e=EX[id],p=S.profile,last=lastSets(id),bw=!e.kg.some(Boolean),inc=e.inc||2;
  if(bw){
    if(!last)return {kg:0,txt:'Poids du corps. Vise le haut de la fourchette avec une forme propre.'};
    return {kg:0,txt:'Dernière fois: '+last.sets.map(s=>s.reps+unit(e)).join(' / ')+'. Essaie d\'en faire un peu plus.'};
  }
  if(last){
    const w=Math.max.apply(null,last.sets.map(s=>s.kg)),top=last.sets.filter(s=>s.kg>=w),list=last.sets.map(s=>nf(s.kg)+' × '+s.reps).join(', ');
    if(top.length>=2&&top.every(s=>s.reps>=hi)&&last.fb!=='dur')return {kg:w+inc,txt:'Dernière fois: '+list+'. Tu as atteint '+hi+' répétitions partout: passe à '+nf(w+inc)+' kg.',up:1};
    return {kg:w,txt:'Dernière fois: '+list+'. Garde '+nf(w)+' kg et gagne des répétitions.'};
  }
  let kg=e.kg[p.niveau]*(p.sexe==='H'?1.5:1);kg=kg?Math.max(inc,Math.round(kg/inc)*inc):0;
  return {kg,txt:kg?'Charge de départ conseillée: elle doit laisser 2 répétitions en réserve. Ajuste dès la première série.':'Poids du corps. Ajoute une charge quand le haut de la fourchette devient facile.'};
}
function dayInfo(en){
  if(en.k&&sess(en.k)){const s=sess(en.k);return {kind:'m',key:en.k,lbl:/^[A-Z]$/.test(en.k)?en.k:en.k,title:s.nom,sub:s.focus+(s.cardio?' + HIIT 20 min':''),min:estMin(en.k)};}
  if(en.c&&CARDIO[en.c]){const c=CARDIO[en.c];return {kind:'c',c:en.c,lbl:en.c==='hiit'?'HIIT':'Z2',title:c.nom,sub:(en.easy?'Allure facile · ':'')+c.dur+' · '+c.fc};}
  return {kind:'r',lbl:'–',title:'Repos actif',sub:en.r||'Marche, mobilité, sommeil'};
}
const weekStart=()=>monday(new Date());
function logsOn(ds){return S.logs.filter(l=>l.date===ds);}
function weightTrend(){
  const pts=S.mesures.filter(m=>m.poids).map(m=>({t:pd(m.date).getTime()/864e5,y:m.poids})).sort((a,b)=>a.t-b.t);
  if(!pts.length)return null;const last=pts[pts.length-1].t,w=pts.filter(p=>p.t>=last-35);
  if(w.length<3||w[w.length-1].t-w[0].t<10)return null;
  const n=w.length,mt=w.reduce((a,p)=>a+p.t,0)/n,my=w.reduce((a,p)=>a+p.y,0)/n;let num=0,den=0;
  w.forEach(p=>{num+=(p.t-mt)*(p.y-my);den+=(p.t-mt)*(p.t-mt);});
  return den?{rate:num/den*7,n,span:Math.round(w[n-1].t-w[0].t)}:null;
}
function insights(){
  const out=[],ph=phaseInfo(),tr=weightTrend(),c=compliance(),n=nutCalc();
  if(ph.deload)out.push({t:'info',m:'Semaine de décharge: une série en moins par exercice, mêmes charges.'});
  if(tr)out.push({t:'info',m:'Tendance du poids: '+(tr.rate<=0?'−':'+')+nf(Math.abs(tr.rate),2)+' kg par semaine sur '+tr.span+' jours ('+tr.n+' pesées).'});
  else out.push({t:'info',m:'Pèse-toi une fois par semaine (onglet Suivi). Après 3 pesées, tes calories s\'ajustent toutes seules.'});
  if(n.adj)out.push({t:'warn',m:'Calories ajustées automatiquement de '+(n.adj>0?'+':'')+n.adj+' kcal selon ta tendance de poids.'});
  if(c.n>=3){if(c.rate<.5)out.push({t:'warn',m:c.done+' séance'+(c.done>1?'s':'')+' sur '+c.n+' prévues ces 14 derniers jours: les séances sont allégées jusqu\'à la reprise.'});else if(c.rate>=.85)out.push({t:'ok',m:'Très régulière: '+c.done+' séances sur '+c.n+' prévues ces 14 derniers jours.'});}
  const fb=S.logs.filter(l=>l.k==='m'&&l.fb).sort((a,b)=>b.ts-a.ts)[0];
  if(fb&&fb.fb==='dur')out.push({t:'warn',m:'Ta dernière séance « '+fb.nom+' » était trop dure: la prochaine est allégée.'});
  return out;
}

/* ---------- vues ---------- */
/* ---------- navigation ---------- */
const SUB={programme:'semaine',suivi:'agenda'};
const OPEN=new Set();
function seg(k,opts){return `<div class="seg" role="tablist">${opts.map(o=>`<button role="tab" data-a="sub" data-k="${k}" data-v="${o[0]}" aria-selected="${SUB[k]===o[0]}">${o[1]}</button>`).join('')}</div>`;}
const VIEWS={accueil:vAccueil,programme:vProgramme,suivi:vSuivi,nutrition:vNutrition,reglages:vReglages};
function acc(k,title,body,forceOpen){return `<details class="acc" data-k="${k}" ${(forceOpen||OPEN.has(k))?'open':''}><summary>${title}</summary><div class="in">${body}</div></details>`;}
function demoBanner(){return '';}
/* ---------- aujourd'hui ---------- */
function vAccueil(){
  if(!S.setup)return setupView();
  const p=S.profile,ph=phaseInfo(),now=new Date(),di=(now.getDay()+6)%7,t=todayStr(),en=planEntry(di),d=dayInfo(en),lg=logsOn(t),wk=dstr(weekStart()),w=weekStats(wk);
  const mes=S.mesures.slice().sort((a,b)=>a.date.localeCompare(b.date)).filter(m=>m.poids),cur=mes.length?mes[mes.length-1].poids:p.poids,first=mes.length?mes[0].poids:p.poids;
  let main;
  if(lg.length){
    const l=lg[lg.length-1];
    main=`<div class="tcard ok"><div class="eyebrow">Aujourd'hui</div><div class="big-ok" aria-hidden="true">✓</div><h1>Séance faite</h1><p class="meta">${lg.map(x=>esc(x.nom)).join(' · ')}</p><div class="row"><button class="btn big" data-a="jr-open" data-f="m" data-d="${t}">+ Ajouter une séance</button></div></div>`;
  }else if(d.kind==='m'){
    const n=buildRows(d.key).length,run=W&&W.key===d.key;
    main=`<div class="tcard"><div class="eyebrow">Aujourd'hui · ${esc(JOURS[di])}</div><h1>${esc(d.title)}</h1><p class="meta">≈ ${d.min} min · ${n} exercices</p><button class="btn primary big" data-a="wk-start" data-k="${d.key}">${run?'Reprendre la séance':'Démarrer la séance'}</button><button class="lnk" data-a="jr-open" data-f="m" data-k="${d.key}" data-d="${t}">Saisir à la main</button></div>`;
  }else if(d.kind==='c'){
    main=`<div class="tcard"><div class="eyebrow">Aujourd'hui · ${esc(JOURS[di])}</div><h1>${esc(d.title)}</h1><p class="meta">${esc(CARDIO[d.c].dur)}</p><button class="btn teal big" data-a="jr-open" data-f="c" data-d="${t}">Enregistrer mon cardio</button></div>`;
  }else{
    main=`<div class="tcard"><div class="eyebrow">Aujourd'hui · ${esc(JOURS[di])}</div><h1>Jour de repos</h1><p class="meta">Marche, étirements, sommeil</p><button class="btn big" data-a="jr-open" data-f="d" data-d="${t}">Bilan du jour</button></div>`;
  }
  const strip=w.days.map(x=>{const st=x.done?'done':(x.planned&&x.ds<t?'miss':x.planned?'plan':'');return `<button class="wd ${x.ds===t?'now':''} ${st}" data-a="day-open" data-d="${x.ds}" aria-label="${esc(longDate(x.ds))}${x.done?', fait':x.planned?', prévu':''}"><small>${JOURS[x.i].slice(0,1)}</small><i></i></button>`;}).join('');
  const warn=insights().filter(i=>i.t==='warn')[0];
  return `<div class="ptop"><div><div class="eyebrow">${p.prenom?'Bonjour '+esc(p.prenom):'Bonjour'}</div><div class="sub2">Semaine ${ph.week} · ${esc(ph.ph.n)}</div></div></div>
  ${main}
  <div class="wstrip" role="group" aria-label="Ma semaine">${strip}</div>
  <div class="stats3"><div class="st"><b>${nf(cur)}</b><span>kg${first!==cur?' · '+(cur-first>0?'+':'')+nf(cur-first):''}</span></div><div class="st"><b>${w.doneDue}/${w.planned}</b><span>séances</span></div><div class="st"><b>${w.minC}</b><span>min cardio</span></div></div>
  ${warn?`<div class="ins warn">${esc(warn.m)}</div>`:''}
  <div class="qa"><button class="btn" data-a="jr-open" data-f="m" data-d="${t}">+ Séance</button><button class="btn" data-a="jr-open" data-f="c" data-d="${t}">+ Cardio</button><button class="btn" data-a="jr-open" data-f="d" data-d="${t}">Bilan du jour</button></div>`;
}
/* ---------- programme ---------- */
function vProgramme(){
  return `<h1 class="ptitle">Programme</h1>${seg('programme',[['semaine','Semaine'],['exercices','Exercices'],['cardio','Cardio']])}${SUB.programme==='exercices'?vExercices():SUB.programme==='cardio'?vCardio():vSemaine()}`;
}
function vSemaine(){
  const p=S.profile,ph=phaseInfo(),di=(new Date().getDay()+6)%7,st=styleOf(),t=todayStr();
  const days=getPlan().map((en,i)=>{const d=dayInfo(en),ds=addDays(dstr(weekStart()),i),done=logsOn(ds).length>0;let body='';
    if(d.kind==='m'){const rows=buildRows(d.key),nt=planNotes(d.key);body=`<div>${rows.map(exRowHTML).join('')}</div>${nt.map(m=>`<div class="ins warn">${esc(m)}</div>`).join('')}${sess(d.key).finisher?`<p class="note">${esc(sess(d.key).finisher)}</p>`:''}<div class="row" style="margin-top:12px"><button class="btn primary" data-a="wk-start" data-k="${d.key}">Démarrer</button><button class="btn" data-a="jr-open" data-f="m" data-k="${d.key}" data-d="${ds}">Saisir à la main</button></div>`;}
    else if(d.kind==='c'){const c=CARDIO[d.c];body=`<p class="sm">${c.txt}</p><ul class="sm" style="margin:8px 0;padding-left:18px">${c.how.map(h=>`<li>${h}</li>`).join('')}</ul><button class="btn teal" data-a="jr-open" data-f="c" data-d="${ds}">Saisir ce cardio</button>`;}
    else body=`<p class="sm">${esc(d.sub)}</p>`;
    body+=`<label class="field" style="max-width:340px;margin-top:12px">Changer ce jour<select data-f="po.${i}">${dayOptions(i)}</select></label>`;
    return `<details class="acc day-acc" ${ds===t?'open':''}><summary><span class="dn ${ds===t?'now':''}">${JOURS[i].slice(0,3)}</span><span class="dt">${esc(d.title)}${d.min?`<small>≈ ${d.min} min</small>`:''}</span>${done?'<span class="ok-dot" aria-label="fait">✓</span>':''}</summary><div class="in">${body}</div></details>`;}).join('');
  const phases=st.phases.map((x,i)=>`<div style="padding:8px 0;border-top:${i?'1px solid var(--line)':'0'}"><b>${esc(x.n)}</b> <span class="xs mute">${x.w}${i===ph.idx?' · en cours':''}</span><p class="sm mute">${esc(x.txt)}</p></div>`).join('');
  return `<div class="infoline"><span>Semaine ${ph.week} · ${esc(ph.ph.n)}</span><button class="lnk" data-a="goto" data-t="reglages">${esc(st.nom)} ›</button></div>
  <div class="card tight">${days}</div>
  ${acc('phases','Les 3 phases du cycle',phases)}
  ${acc('warm','Échauffement et retour au calme',`<b class="sm">Échauffement (8 min)</b><ul class="sm" style="margin:6px 0 12px;padding-left:18px">${WARM.map(w=>`<li>${w}</li>`).join('')}</ul><b class="sm">Retour au calme (5 min)</b><ul class="sm" style="margin:6px 0 0;padding-left:18px">${COOL.map(w=>`<li>${w}</li>`).join('')}</ul>`)}
  ${GUIDE.length?acc('guide','Conseils du coach',GUIDE.map(g=>`<p class="sm"><b>${g[0]}</b><br>${g[1]}</p>`).join('')):''}`;
}
/* ---------- suivi ---------- */
function vSuivi(){
  const sub=SUB.suivi;let body='';
  if(sub==='agenda')body=calCard()+dayCard();
  else if(sub==='bilan')body=weekCard();
  else if(sub==='mesures'){
    const mes=S.mesures.slice().sort((a,b)=>a.date.localeCompare(b.date));
    body=`<div class="card"><div class="sec-h"><h2>Évolution</h2><div class="row">${MESURES.map(m=>`<button class="chip" data-a="sv-m" data-v="${m[0]}" aria-pressed="${SV.m===m[0]}">${m[1]}</button>`).join('')}</div></div><div class="chart" id="ch-mes"></div></div>
  <div class="card"><div class="sec-h"><h2>Nouvelle mesure</h2></div>
   <div class="formgrid"><label class="field">Date<input id="m-date" type="date" value="${todayStr()}"></label><label class="field">Poids (kg)<input id="m-poids" type="number" inputmode="decimal" step="0.1" placeholder="${nf(S.profile.poids)}"></label><label class="field">Taille (cm)<input id="m-taille" type="number" inputmode="decimal" step="0.1"></label><label class="field">Hanches (cm)<input id="m-hanches" type="number" inputmode="decimal" step="0.1"></label><label class="field">Cuisse (cm)<input id="m-cuisse" type="number" inputmode="decimal" step="0.1"></label></div>
   <div class="row" style="margin-top:14px"><button class="btn primary" data-a="add-mes">Enregistrer</button><span class="xs" style="color:var(--ac)" id="m-msg"></span></div></div>
  ${acc('mhist','Historique ('+mes.length+')',`<div class="scroll-x"><table class="tbl"><thead><tr><th>Date</th><th class="r">Poids</th><th class="r">Taille</th><th class="r">Hanches</th><th class="r">Cuisse</th><th></th></tr></thead><tbody>${mes.slice().reverse().map(m=>`<tr><td>${fdate(m.date,{day:'numeric',month:'short',year:'2-digit'})}</td><td class="r">${m.poids?nf(m.poids):'–'}</td><td class="r">${m.taille?nf(m.taille):'–'}</td><td class="r">${m.hanches?nf(m.hanches):'–'}</td><td class="r">${m.cuisse?nf(m.cuisse):'–'}</td><td class="r"><button class="btn sm ghost danger" data-a="del-mes" data-id="${m.id}" aria-label="Supprimer la mesure du ${m.date}">×</button></td></tr>`).join('')}</tbody></table></div>`)}`;
  }else{
    const ids=loggedExercises();if(!SV.ex||!ids.includes(SV.ex))SV.ex=ids[0]||'';
    const m0=monday(new Date());const wkc=[];for(let i=7;i>=0;i--){const a=new Date(m0);a.setDate(a.getDate()-7*i);const b=new Date(a);b.setDate(b.getDate()+7);wkc.push({lbl:fdate(dstr(a)),n:S.logs.filter(l=>l.date>=dstr(a)&&l.date<dstr(b)).length});}
    const mxc=Math.max(1,...wkc.map(w=>w.n)),hist=S.logs.slice().sort((a,b)=>b.ts-a.ts).slice(0,12);
    body=`<div class="card"><div class="sec-h"><h2>Charges</h2>${ids.length?`<select class="inp" style="width:auto;max-width:100%" data-f="sv.ex" aria-label="Exercice">${ids.map(i=>`<option value="${i}" ${SV.ex===i?'selected':''}>${esc(EX[i].n)}</option>`).join('')}</select>`:''}</div>${ids.length?`<div class="chart" id="ch-ex"></div>`:'<p class="mute sm">Termine une séance pour voir la progression de tes charges.</p>'}</div>
  <div class="card"><div class="sec-h"><h2>Séances par semaine</h2></div><div class="cols">${wkc.map(w=>`<div><span class="num">${w.n}</span><i style="height:${Math.round(w.n/mxc*80)}px"></i><small>${w.lbl}</small></div>`).join('')}</div></div>
  <div class="card"><div class="sec-h"><h2>Dernières séances</h2></div>${hist.length?hist.map(l=>`<div class="xrow" style="grid-template-columns:minmax(0,1fr) auto"><div><b>${esc(l.nom)}</b><div class="xs mute">${fdate(l.date,{weekday:'short',day:'numeric',month:'short'})} · ${l.k==='c'?l.dur+' min':Math.round(l.dur/60)+' min · '+l.series+' séries'}</div></div><button class="btn sm ghost danger" data-a="del-log" data-id="${l.id}" aria-label="Supprimer la séance">×</button></div>`).join(''):'<p class="mute sm">Aucune séance pour l\'instant.</p>'}</div>`;
  }
  return `<h1 class="ptitle">Suivi</h1>${seg('suivi',[['agenda','Agenda'],['bilan','Bilan'],['mesures','Mesures'],['charges','Charges']])}${body}`;
}
/* ---------- nutrition ---------- */
function vNutrition(){
  const p=S.profile,n=S.nut,c=nutCalc(),tot=c.prot*4+c.fat*9+c.carb*4,wks=c.rate>0.05&&p.poids>p.cible?Math.ceil((p.poids-p.cible)/c.rate):0;
  const meals=[['Petit-déjeuner','Skyr ou fromage blanc, flocons d\'avoine, fruits rouges, amandes'],['Déjeuner','Poulet, poisson ou tofu, riz ou lentilles, grand bol de légumes'],['Collation','Œufs durs ou shake de protéines, un fruit'],['Dîner','Poisson ou viande maigre, patate douce ou quinoa, légumes verts']];
  const sn=styleOf().nut,obj={perte:'Perte de poids',douce:'Perte douce',maint:'Maintien'}[n.obj];
  return `<h1 class="ptitle">Nutrition</h1>
  <div class="tcard"><div class="eyebrow">Cible du jour</div><div class="bignum">${nf(c.kcal,0)}<small> kcal</small></div>
   <div class="macros3"><div><b>${nf(c.prot,0)} g</b><span>Protéines</span></div><div><b>${nf(c.carb,0)} g</b><span>Glucides</span></div><div><b>${nf(c.fat,0)} g</b><span>Lipides</span></div></div>
   <div class="macro" role="img" aria-label="Protéines ${Math.round(c.prot*4/tot*100)} %, glucides ${Math.round(c.carb*4/tot*100)} %, lipides ${Math.round(c.fat*9/tot*100)} %"><i style="width:${c.prot*4/tot*100}%;background:var(--ac)"></i><i style="width:${c.carb*4/tot*100}%;background:var(--tl)"></i><i style="width:${c.fat*9/tot*100}%;background:var(--mute)"></i></div></div>
  <div class="infoline"><span>${obj}${c.rate>0.05?' · ≈ '+nf(c.rate,2)+' kg par semaine'+(wks?' · ≈ '+wks+' semaines':''):''}</span><button class="lnk" data-a="goto" data-t="reglages">Modifier ›</button></div>
  ${c.adj?`<div class="ins warn">Calories ajustées de ${c.adj>0?'+':''}${c.adj} kcal d'après l'évolution de ton poids.</div>`:''}${c.warn?`<div class="ins warn">${c.warn}</div>`:''}
  ${acc('meals','Journée type',meals.map(m=>`<p class="sm"><b>${m[0]}</b><br><span class="mute">${m[1]}</span></p>`).join('')+'<p class="xs mute">Environ 30 à 40 g de protéines par repas.</p>')}
  ${acc('hab','Eau, pas, sommeil',`<p class="sm"><b>${nf(c.water)} L</b> d'eau par jour, plus si tu transpires.</p><p class="sm"><b>8 000 à 10 000 pas</b> par jour.</p><p class="sm"><b>7 à 9 h</b> de sommeil.</p>`)}
  ${sn?acc('mnut','Conseil de ta méthode',`<p class="sm">${esc(sn)}</p>`):''}
  ${acc('nauto','Réglage automatique',`<label class="chk2"><input type="checkbox" data-f="n.auto" ${n.auto!==false?'checked':''}><span>Ajuster mes calories d'après l'évolution de mon poids</span></label><p class="xs mute" style="margin-top:10px">Métabolisme de base ${nf(c.bmr,0)} kcal · dépense totale ≈ ${nf(c.tdee,0)} kcal. Estimation (Mifflin-St Jeor), à ajuster après 2 à 3 semaines. Pas un avis médical.</p>`)}`;
}
/* ---------- réglages ---------- */
function vReglages(){
  return `<h1 class="ptitle">Réglages</h1>${profileCard()}${saveBar()}
  <div class="card tight" style="margin-top:14px">
   <button class="lrow" data-a="goto" data-t="exercices"><span>Bibliothèque d'exercices</span><i>›</i></button>
   <button class="lrow" data-a="goto" data-t="cardio"><span>Protocoles cardio</span><i>›</i></button></div>
  ${acc('bk','Sauvegarde de mes données',`<p class="sm mute">Tes données restent dans ce navigateur. Copie-les pour les garder ou les transférer.</p>
   <textarea class="inp" id="bk" rows="3" readonly aria-label="Données exportées"></textarea><div class="row" style="margin:10px 0"><button class="btn" data-a="copy-data">Copier mes données</button></div>
   <textarea class="inp" id="bk-in" rows="3" placeholder="Colle ici des données copiées pour les importer" aria-label="Importer des données"></textarea><div class="row" style="margin-top:10px"><button class="btn" data-a="import-data">Importer</button><span class="xs" id="bk-msg"></span></div>`)}
  <div class="row" style="margin-top:16px"><button class="btn ghost danger" data-a="reset-ask">Tout réinitialiser</button></div>`;
}
function sel(f,cur,opts,aria){return `<select data-f="${f}" ${aria?`aria-label="${aria}"`:''}>${opts.map(o=>`<option value="${o[0]}" ${String(cur)===String(o[0])?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;}
/* ---------- profil: brouillon à valider ---------- */
let PD=null;
const clone=o=>JSON.parse(JSON.stringify(o));
function P(){if(!PD){PD=clone(S.profile);PD._nobj=S.nut.obj;PD._njob=S.nut.job;if(!S.setup)PD.start=todayStr();}return PD;}
const pkey=p=>JSON.stringify(Object.keys(p).sort().map(k=>[k,k==='zones'?p[k].slice().sort():k==='equip'?Object.keys(p[k]).sort().map(e=>[e,!!p[k][e]]):p[k]]));
function isDirty(){const a=clone(S.profile);a._nobj=S.nut.obj;a._njob=S.nut.job;return pkey(P())!==pkey(a);}
function saveBar(){
  const first=!S.setup,d=isDirty();
  return `<div class="savebar" id="savebar" ${(first||d)?'':'hidden'}><span class="sm" id="sb-t">${first?'Rien n\'est appliqué tant que tu n\'as pas validé.':'Modifications non validées.'}</span><button class="btn primary" data-a="profile-validate">${first?'Valider et générer mon programme':'Valider mes modifications'}</button></div>`;
}
function updateSaveBar(){const b=$('#savebar');if(b)b.hidden=!(!S.setup||isDirty());}
function validateProfile(){
  const p=clone(P()),bad=[];
  if(!(p.age>=14&&p.age<=90))bad.push('âge');if(!(p.taille>=120&&p.taille<=220))bad.push('taille');
  if(!(p.poids>=35&&p.poids<=200))bad.push('poids');if(!(p.cible>=35&&p.cible<=200))bad.push('objectif de poids');
  if(bad.length){modal('<h3>Vérifie tes informations</h3><p class="sm">Valeur invalide ou vide: '+bad.join(', ')+'.</p><button class="btn primary" data-a="modal-close">Corriger</button>');return;}
  const first=!S.setup,styleChanged=p.style!==S.profile.style,nobj=p._nobj,njob=p._njob;delete p._nobj;delete p._njob;
  S.profile=p;S.nut.obj=nobj;S.nut.job=njob;
  if(first){S.logs=S.logs.filter(l=>!l.demo);S.mesures=S.mesures.filter(m=>!m.demo);S.demo=false;S.planOv={};S.ov={};S.days={};S.profile.start=todayStr();}
  else if(styleChanged)S.planOv={};
  const today=todayStr(),lm=S.mesures.filter(m=>m.poids).sort((a,b)=>a.date.localeCompare(b.date)).pop();
  if(!lm||Math.abs(lm.poids-p.poids)>=0.05){const m=S.mesures.find(x=>x.date===today);if(m)m.poids=p.poids;else S.mesures.push({id:uid(),date:today,poids:p.poids});}
  S.setup=true;PD=null;save();
  const n=nutCalc(),ph=phaseInfo(),st=styleOf();
  tab='accueil';render();window.scrollTo(0,0);
  modal(`<div class="eyebrow">Programme prêt</div><h2>${p.prenom?esc(p.prenom)+', ton':'Ton'} programme est généré</h2>
   <div class="grid3"><div class="kpi"><b class="num">${p.jours}</b><span>séances de muscu par semaine + 2 cardio</span></div><div class="kpi"><b class="num">${p.minutes}</b><span>minutes maximum par séance</span></div><div class="kpi"><b class="num">${nf(n.kcal,0)}</b><span>kcal par jour, dont ${nf(n.prot,0)} g de protéines</span></div></div>
   <p class="sm" style="margin:12px 0">Méthode <b>${esc(st.nom)}</b> · semaine ${ph.week}: ${esc(ph.ph.n)}. ${first?'Les données d\'exemple ont été effacées et le cycle de 12 semaines démarre aujourd\'hui.':'Les séances et les calories ont été recalculées.'}</p>
   <div class="row"><button class="btn primary" data-a="goto" data-t="programme">Voir mon programme</button><button class="btn" data-a="modal-close">Fermer</button></div>`);
}
function setupView(){
  return `<div class="card" style="border:2px solid var(--ac)"><div class="eyebrow">Bienvenue</div><h1 style="margin:6px 0 8px">Crée ton programme</h1>
   <p class="sm mute">1. Renseigne tes informations ci-dessous. 2. Touche <b>Valider et générer mon programme</b>, en bas de l'écran. Tes séances, tes charges de départ et tes calories sont alors calculées, et les données d'exemple sont effacées. Tu pourras tout modifier ensuite.</p></div>${profileCard()}${saveBar()}`;
}
function profileCard(){
  const p=P(),force=!S.setup,A=(k,t,b)=>acc('p_'+k,t,b,force);
  return `<div class="card tight">
  ${A('moi','Moi',`<div class="formgrid">
    <label class="field">Prénom<input data-f="p.prenom" value="${esc(p.prenom)}" placeholder="Facultatif" autocomplete="off"></label>
    <label class="field">Sexe${sel('p.sexe',p.sexe,[['F','Femme'],['H','Homme']])}</label>
    <label class="field">Âge<input type="number" inputmode="numeric" min="14" max="90" data-f="p.age" value="${p.age}"></label>
    <label class="field">Taille (cm)<input type="number" inputmode="numeric" min="120" max="220" data-f="p.taille" value="${p.taille}"></label>
    <label class="field">Poids (kg)<input type="number" inputmode="decimal" step="0.1" min="35" max="200" data-f="p.poids" value="${p.poids}"></label>
    <label class="field">Objectif (kg)<input type="number" inputmode="decimal" step="0.1" min="35" max="200" data-f="p.cible" value="${p.cible}"></label>
    <label class="field">Objectif nutrition${sel('p._nobj',p._nobj,[['perte','Perte de poids (−20 %)'],['douce','Perte douce (−10 %)'],['maint','Maintien']])}</label>
    <label class="field">Activité hors sport${sel('p._njob',p._njob,[['bureau','Plutôt assise'],['actif','Plutôt debout / active']])}</label></div>${p.age>=45?'<p class="xs mute" style="margin-top:10px">À partir de 45 ans, un avis médical avant de reprendre est recommandé.</p>':''}`)}
  ${A('ent','Mon entraînement',`<div class="formgrid">
    <label class="field">Méthode${sel('p.style',p.style,Object.keys(STYLES).map(k=>[k,STYLES[k].nom]))}</label>
    <label class="field">Niveau${sel('p.niveau',p.niveau,NIV.map((n,i)=>[i,n]))}</label>
    <label class="field">Séances de muscu / semaine${sel('p.jours',p.jours,[3,4,5].map(j=>[j,j+' + 2 cardio']))}</label>
    <label class="field">Durée max d'une séance${sel('p.minutes',p.minutes,[30,45,60,75,90,120].map(m=>[m,m+' min']))}</label>
    <label class="field">Priorité${sel('p.focus',p.focus,FOCUS)}</label>
    <label class="field">Début du programme<input type="date" data-f="p.start" value="${p.start}"></label></div>
    <p class="xs mute" id="style-desc" style="margin-top:10px">${esc(STYLES[p.style]?STYLES[p.style].desc:'')}</p>`)}
  ${A('mat','Matériel',`<div class="row" style="margin-bottom:10px">${[['salle','Salle complète'],['maison','Maison: haltères et élastique'],['corps','Poids du corps seul']].map(x=>`<button class="chip" data-a="preset-eq" data-v="${x[0]}" aria-pressed="${p.lieu===x[0]}">${x[1]}</button>`).join('')}${p.lieu==='perso'?'<span class="badge">Personnalisé</span>':''}</div>
    <div class="checks">${EQUIP.map(e=>`<label class="chk2"><input type="checkbox" data-f="eq.${e[0]}" ${p.equip[e[0]]?'checked':''}><span>${e[1]}</span></label>`).join('')}</div>`)}
  ${A('zones','Zones à ménager',`<div class="row">${ZONES.map(z=>`<button class="chip" data-a="zone-toggle" data-v="${z[0]}" aria-pressed="${p.zones.indexOf(z[0])>-1}">${z[1]}</button>`).join('')}</div>
    <p class="xs mute" style="margin-top:8px">Les exercices qui sollicitent ces zones sont remplacés. Ce n'est pas un avis médical: en cas de douleur, consulte.</p>
    ${S.banned.length?`<h3 class="sub">Exercices exclus</h3><div class="row">${S.banned.filter(id=>EX[id]).map(id=>`<button class="chip" data-a="ban-toggle" data-id="${id}" aria-label="Autoriser de nouveau ${esc(EX[id].n)}">${esc(EX[id].n)} ✕</button>`).join('')}</div>`:''}`)}
  ${A('auto','Adaptation automatique',`<label class="chk2"><input type="checkbox" data-f="s.auto" ${S.settings.auto!==false?'checked':''}><span>Ajuster le volume selon ma régularité et mon ressenti après chaque séance</span></label>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-a="clear-ov">Réinitialiser les variantes d'exercices</button><button class="btn sm" data-a="reset-plan">Réinitialiser les jours modifiés</button><button class="btn sm" data-a="restart-ask">Recommencer à la semaine 1</button></div>`)}
  </div>`;
}
function exRowHTML(r,i){
  const e=EX[r.id],s=suggest(r.id,r.lo,r.hi);
  return `<div class="xrow"><span class="ix">${i+1}</span><div><b>${esc(e.n)}</b>${r.swapped?' <span class="badge sans">adapté</span>':''}<div class="xs mute">${presc(r)} · repos ${r.rest} s${e.tempo?' · tempo '+e.tempo:''}</div></div><div class="pr">${s.kg?nf(s.kg)+' kg':'PC'}</div></div>`;
}
function dayOptions(i){
  const o=S.planOv&&S.planOv[i],cur=!o?'def':o.k?'k:'+o.k:o.c?'c:'+o.c:'r';
  const op=(v,l)=>`<option value="${v}" ${cur===v?'selected':''}>${esc(l)}</option>`;
  const grp=(l,re)=>{const ks=Object.keys(SESSIONS).filter(k=>re.test(k));return `<optgroup label="${l}">${ks.map(k=>op('k:'+k,SESSIONS[k].nom)).join('')}</optgroup>`;};
  const cu=Object.keys(S.custom||{});
  return op('def','Par défaut ('+styleOf().nom+')')+grp('Atelier',/^[A-F]$/)+grp('Fessiers ciblés',/^L\d$/)+grp('Tonus et contrôle',/^G\d$/)+grp('Force et puissance',/^H\d$/)+(cu.length?`<optgroup label="Mes séances">${cu.map(k=>op('k:'+k,S.custom[k].nom)).join('')}</optgroup>`:'')+`<optgroup label="Autres">${op('c:liss','Cardio doux (zone 2)')}${op('c:hiit','HIIT')}${op('r','Repos actif')}</optgroup>`;
}
function exCard(id){
  const e=EX[id],p=S.profile,ref=e.kg[p.niveau]*(p.sexe==='H'?1.5:1),inc=e.inc||2,ban=S.banned.indexOf(id)>-1;
  const alt=e.alt&&EX[e.alt]?`<button class="chip" data-a="ex-open" data-id="${e.alt}">Sans machine: ${esc(EX[e.alt].n)}</button>`:'';
  const back=Object.keys(EX).filter(k=>EX[k].alt===id);
  const bk=back.length?`<button class="chip" data-a="ex-open" data-id="${back[0]}">Version machine: ${esc(EX[back[0]].n)}</button>`:'';
  return `<details class="acc" id="ex-${id}" ${EF.open===id?'open':''}><summary><span style="flex:1;min-width:0">${esc(e.n)}</span>${ban?'<span class="badge">exclu</span>':''}<span class="badge ${e.salle?'salle':'sans'}">${e.salle?'Machine / salle':'Sans machine'}</span></summary><div class="in">
   <div class="row"><span class="badge">${e.g}</span>${e.per?`<span class="badge">par ${e.per}</span>`:''}${e.tempo?`<span class="badge">tempo ${e.tempo}</span>`:''}${!usable(id)&&!ban?'<span class="badge">hors matériel ou zones</span>':''}</div>
   <p class="sm"><b>Exécution.</b> ${e.how}</p><p class="sm"><b>À retenir.</b> ${e.tip}</p>
   <div class="grid2 sm"><div><span class="mute">Muscles secondaires</span><br>${esc(e.sec)}</div><div><span class="mute">Matériel</span><br>${esc(e.eq)}</div>
   <div><span class="mute">Charge repère (${NIV[p.niveau].toLowerCase()})</span><br>${ref?nf(Math.max(inc,Math.round(ref/inc)*inc))+' '+(e.kn||'kg'):'Poids du corps'}</div></div>
   <div class="row">${alt}${bk}<button class="chip" data-a="ban-toggle" data-id="${id}">${ban?'Autoriser de nouveau':'Ne plus me le proposer'}</button></div></div></details>`;
}
function exList(){
  const q=norm(EF.q.trim());
  const ids=Object.keys(EX).filter(id=>{const e=EX[id];
    if(EF.g&&e.g!==EF.g)return false;if(EF.eq==='salle'&&!e.salle)return false;if(EF.eq==='sans'&&e.salle)return false;
    if(q&&!norm(e.n+' '+e.g+' '+e.sec+' '+e.eq).includes(q))return false;return true;});
  if(!ids.length)return '<p class="mute">Aucun exercice ne correspond à ces filtres.</p>';
  return GROUPES.filter(g=>ids.some(id=>EX[id].g===g)).map(g=>`<div><h3 style="margin:14px 0 8px">${g}</h3>${ids.filter(id=>EX[id].g===g).map(exCard).join('')}</div>`).join('');
}
function vExercices(){
  return `<div class="card"><div class="row" style="margin-bottom:12px"><input class="inp" style="flex:1;min-width:200px" type="search" id="exq" data-f="ef.q" placeholder="Chercher: fessiers, squat, haltère…" value="${esc(EF.q)}" aria-label="Rechercher un exercice">
   ${[['all','Tous'],['salle','Avec machine'],['sans','Sans machine']].map(x=>`<button class="chip" data-a="ef-eq" data-v="${x[0]}" aria-pressed="${EF.eq===x[0]}">${x[1]}</button>`).join('')}</div>
   <div class="row"><button class="chip" data-a="ef-g" data-v="" aria-pressed="${EF.g===''}">Tous les muscles</button>${GROUPES.map(g=>`<button class="chip" data-a="ef-g" data-v="${g}" aria-pressed="${EF.g===g}">${g}</button>`).join('')}</div></div>
  <div id="exlist">${exList()}</div>`;
}

/* ---------- cardio ---------- */
function fcZones(){const mx=Math.round(208-0.7*S.profile.age);return {mx,z:[['Z1','50–60 %','Récupération, échauffement',.5,.6],['Z2','60–70 %','Brûle-graisses, conversation facile',.6,.7],['Z3','70–80 %','Endurance soutenue',.7,.8],['Z4','80–90 %','Efforts HIIT',.8,.9],['Z5','90–100 %','Sprints (20 à 30 s max)',.9,1]].map(r=>[r[0],r[1],r[2],Math.round(mx*r[3]),Math.round(mx*r[4])])};}
function vCardio(){
  const p=S.profile,wk=dstr(weekStart()),cl=S.logs.filter(l=>l.k==='c'&&l.date>=wk),mins=cl.reduce((a,l)=>a+l.dur,0),pct=Math.min(100,Math.round(mins/150*100)),z=fcZones();
  const cards=Object.keys(CARDIO).map(k=>{const c=CARDIO[k];return `<div class="card"><div class="eyebrow tl">${c.tag}</div><h3 style="margin:6px 0">${c.nom}</h3><p class="sm mute">${c.txt}</p>
   <div class="row" style="margin:10px 0"><span class="badge">${c.dur}</span><span class="badge">${c.fc}</span></div><p class="xs mute">${c.rpe}</p><ul class="sm" style="padding-left:18px;margin:8px 0 0;display:grid;gap:4px">${c.how.map(h=>`<li>${h}</li>`).join('')}</ul></div>`;}).join('');
  return `
  <div class="card"><div class="sec-h"><h2>Cette semaine</h2><span class="sm mute">${cl.length} séance${cl.length>1?'s':''} · ${mins} min sur 150 min visées</span></div><div class="bar" style="border-radius:3px;overflow:hidden"><i style="width:${pct}%;background:var(--tl)"></i></div></div>
  <div class="grid2">
   <div class="card"><h3 style="margin-bottom:6px">Zones de fréquence cardiaque</h3><p class="xs mute" style="margin-bottom:10px">FC max estimée: <b>${z.mx} bpm</b> (208 − 0,7 × ${p.age} ans). Estimation, ±10 bpm.</p>
    <div class="scroll-x"><table class="tbl"><thead><tr><th>Zone</th><th>Usage</th><th class="r">bpm</th></tr></thead><tbody>${z.z.map(r=>`<tr><td><b>${r[0]}</b> <span class="xs mute">${r[1]}</span></td><td>${r[2]}</td><td class="r">${r[3]}–${r[4]}</td></tr>`).join('')}</tbody></table></div></div>
   <div class="card"><h3 style="margin-bottom:6px">Calories dépensées</h3><p class="xs mute" style="margin-bottom:10px">Estimation à partir de ton poids (${nf(p.poids)} kg).</p>
    <label class="field">Activité<select id="cc-act">${ACT.map((a,i)=>`<option value="${i}">${a[0]}</option>`).join('')}</select></label>
    <label class="field" style="margin-top:10px">Durée (min)<input id="cc-min" type="number" inputmode="numeric" min="1" max="300" value="30"></label>
    <div style="margin:14px 0"><b class="num" style="font-family:var(--disp);font-size:2.4rem" id="cc-out">0</b> <span class="mute">kcal environ (±20 %)</span></div>
    <button class="btn teal" data-a="jr-open" data-f="c">Enregistrer dans mon journal</button></div></div>
  <h2>Protocoles</h2><div class="grid2">${cards}</div>`;
}
function ccUpdate(){const a=$('#cc-act'),m=$('#cc-min');if(!a||!m)return 0;const k=Math.round(ACT[+a.value][1]*S.profile.poids*(Math.max(0,+m.value)/60));$('#cc-out').textContent=nf(k,0);return k;}
function logCardio(nom,dur,kcal,c,date){date=date||todayStr();S.logs.push({id:uid(),k:'c',date,ts:date===todayStr()?Date.now():dayTs(date),nom,dur:Math.round(dur),kcal:Math.round(kcal),c:c||''});save();}

/* ---------- journal ---------- */
const JR={m:todayStr().slice(0,7),d:todayStr(),form:null,mf:null,cf:null,df:null,scroll:false};
const dowOf=ds=>(pd(ds).getDay()+6)%7;
const longDate=ds=>pd(ds).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const addDays=(ds,n)=>{const d=pd(ds);d.setDate(d.getDate()+n);return dstr(d);};
const dayTs=ds=>pd(ds).getTime()+12*36e5;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function planFor(ds){return dayInfo(planEntry(dowOf(ds)));}
function selectDay(ds){JR.d=ds;JR.m=ds.slice(0,7);JR.form=null;}
function calCard(){
  const y=+JR.m.slice(0,4),mo=+JR.m.slice(5,7)-1,first=new Date(y,mo,1),off=(first.getDay()+6)%7,nd=new Date(y,mo+1,0).getDate(),t=todayStr(),st=S.profile.start||'0000';
  const head=['L','M','M','J','V','S','D'].map(x=>`<span class="cal-h">${x}</span>`).join('');
  let cells='';for(let i=0;i<off;i++)cells+='<span></span>';
  for(let n=1;n<=nd;n++){
    const ds=y+'-'+pad(mo+1)+'-'+pad(n),lg=logsOn(ds),m=lg.some(l=>l.k==='m'),c=lg.some(l=>l.k==='c'),info=planFor(ds),pl=info.kind!=='r'&&ds>=st&&!lg.length;
    cells+=`<button class="cal-d ${ds===t?'today':''} ${ds===JR.d?'sel':''}" data-a="jr-day" data-d="${ds}" aria-label="${esc(longDate(ds))}${m?', musculation':''}${c?', cardio':''}${pl?', séance prévue':''}" ${ds===JR.d?'aria-current="date"':''}><b>${n}</b><i>${m?'<u class="dot m"></u>':''}${c?'<u class="dot c"></u>':''}${pl?'<u class="dot p"></u>':''}</i></button>`;
  }
  const lbl=first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
  return `<div class="card"><div class="sec-h"><h2 style="text-transform:capitalize">${lbl}</h2><div class="row"><button class="btn sm" data-a="jr-month" data-v="-1" aria-label="Mois précédent">‹</button><button class="btn sm" data-a="jr-today">Aujourd'hui</button><button class="btn sm" data-a="jr-month" data-v="1" aria-label="Mois suivant">›</button></div></div>
   <div class="cal">${head}${cells}</div>
   <div class="row xs mute" style="margin-top:10px;gap:14px"><span><u class="dot m"></u> Muscu faite</span><span><u class="dot c"></u> Cardio fait</span><span><u class="dot p"></u> Séance prévue</span></div></div>`;
}
function logLine(l){
  const det=l.k==='m'&&l.ex&&l.ex.length?`<details class="acc" style="margin-top:6px"><summary class="xs">Détail</summary><div class="in sm">${l.ex.map(e=>EX[e.id]?`<div><b>${esc(EX[e.id].n)}</b> · ${e.sets.map(s=>(s.kg?nf(s.kg)+' kg × ':'')+s.reps+(EX[e.id].u==='s'?' s':'')).join(' / ')}</div>`:'').join('')}</div></details>`:'';
  return `<div class="logl"><div style="flex:1;min-width:0"><b>${esc(l.nom)}</b> <span class="badge ${l.k==='c'?'sans':'salle'}">${l.k==='c'?'Cardio':'Muscu'}</span>${l.manual?' <span class="badge">saisie</span>':''}<div class="xs mute">${l.k==='c'?l.dur+' min · ≈ '+l.kcal+' kcal':Math.round(l.dur/60)+' min · '+l.series+' séries · '+nf(l.vol,0)+' kg'}${l.fb?' · ressenti: '+({facile:'facile',bien:'bien dosé',dur:'très dur'}[l.fb]||''):''}</div>${det}</div><button class="btn sm ghost danger" data-a="del-log" data-id="${l.id}" aria-label="Supprimer">×</button></div>`;
}
function dayCard(){
  const ds=JR.d,info=planFor(ds),lg=logsOn(ds),dd=S.days[ds],t=todayStr(),st=S.profile.start||'0000';
  let plan='';
  if(info.kind==='m'&&ds>=st){plan=`<div class="ins"><b>Prévu: ${esc(info.title)}</b> · ≈ ${info.min} min<div class="row" style="margin-top:8px">${ds===t&&!lg.length?`<button class="btn sm primary" data-a="wk-start" data-k="${info.key}">Démarrer la séance</button>`:''}${lg.some(l=>l.k==='m')?'':`<button class="btn sm" data-a="jr-form" data-f="m" data-k="${info.key}">Saisir cette séance</button>`}</div></div>`;}
  else if(info.kind==='c'&&ds>=st){plan=`<div class="ins"><b>Prévu: ${esc(info.title)}</b><div class="row" style="margin-top:8px">${lg.some(l=>l.k==='c')?'':`<button class="btn sm" data-a="jr-form" data-f="c">Saisir mon cardio</button>`}</div></div>`;}
  else plan=`<div class="ins"><b>Jour de repos actif</b> · marche, mobilité, sommeil.</div>`;
  const dsum=dd?`<div class="ins ok"><b>Bilan du jour</b><div class="xs">${[dd.pas?nf(dd.pas,0)+' pas':'',dd.sommeil?nf(dd.sommeil)+' h de sommeil':'',dd.eau?nf(dd.eau)+' L d\'eau':'',dd.energie?'énergie '+dd.energie+'/5':''].filter(Boolean).join(' · ')}</div>${dd.note?`<div class="xs mute">${esc(dd.note)}</div>`:''}</div>`:'';
  return `<div class="card" id="jr-day"><div class="sec-h"><h2 style="text-transform:capitalize">${esc(longDate(ds))}</h2>${ds>t?'<span class="badge">à venir</span>':ds===t?'<span class="badge salle">aujourd\'hui</span>':''}</div>
   ${plan}${lg.map(logLine).join('')}${dsum}
   <div class="row" style="margin-top:12px"><button class="btn sm primary" data-a="jr-form" data-f="m">+ Musculation</button><button class="btn sm teal" data-a="jr-form" data-f="c">+ Cardio</button><button class="btn sm" data-a="jr-form" data-f="d">Bilan du jour</button></div></div>
   ${JR.form==='m'&&JR.mf?mfCard():''}${JR.form==='c'&&JR.cf?cfCard():''}${JR.form==='d'&&JR.df?dfCard():''}`;
}
/* --- saisie musculation --- */
function openForm(f,ds,k){
  tab='suivi';SUB.suivi='agenda';JR.d=ds;JR.m=ds.slice(0,7);JR.form=f;
  if(f==='m')openMF(ds,k||'');else if(f==='c')openCF(ds);else openDF(ds);
  JR.scroll='jr-form';render();
}
function openMF(ds,key){
  const mf={date:ds,key:key||'',nom:'',dur:60,fb:'',ex:[]};
  if(key&&sess(key))loadTpl(mf,key);
  JR.mf=mf;
}
function loadTpl(mf,key){
  const T=sess(key);if(!T)return;mf.key=key;mf.nom=T.nom;mf.dur=estMin(key);
  mf.ex=buildRows(key).map(r=>{const e=EX[r.id],s=suggest(r.id,r.lo,r.hi),sets=[];for(let j=0;j<r.sets;j++)sets.push({kg:s.kg||0,reps:e.u==='s'?r.lo:r.hi});return {id:r.id,sets};});
}
function allSessOpts(cur){
  const ks=Object.keys(SESSIONS).concat(Object.keys(S.custom));
  return `<option value="">Séance libre (vide)</option>`+ks.map(k=>`<option value="${k}" ${cur===k?'selected':''}>${esc(sess(k).nom)}</option>`).join('');
}
function mfCard(){
  const f=JR.mf;
  const exs=f.ex.map((x,i)=>{const e=EX[x.id],showKg=e.kg.some(Boolean);
    return `<div class="mfx"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>${esc(e.n)}</b><button class="btn sm ghost danger" data-a="mf-rx" data-i="${i}" aria-label="Retirer ${esc(e.n)}">Retirer</button></div>
    <div class="shead ${showKg?'':'nokg'}"><span>Série</span>${showKg?'<span>kg</span>':''}<span>${e.u==='s'?'Secondes':'Rép.'}</span><span></span></div>
    ${x.sets.map((s,j)=>`<div class="srow ${showKg?'':'nokg'}"><span class="n">${j+1}</span>${showKg?`<input type="number" inputmode="decimal" step="0.5" min="0" value="${s.kg}" data-mfs="kg" data-i="${i}" data-j="${j}" aria-label="Charge série ${j+1}">`:''}<input type="number" inputmode="numeric" min="0" value="${s.reps}" data-mfs="reps" data-i="${i}" data-j="${j}" aria-label="Répétitions série ${j+1}"><button class="btn sm ghost" data-a="mf-rs" data-i="${i}" data-j="${j}" aria-label="Retirer la série ${j+1}">×</button></div>`).join('')}
    <button class="btn sm" data-a="mf-as" data-i="${i}">+ Série</button></div>`;}).join('');
  const opts=GROUPES.map(g=>{const ids=Object.keys(EX).filter(id=>EX[id].g===g);return ids.length?`<optgroup label="${g}">${ids.map(id=>`<option value="${id}">${esc(EX[id].n)}</option>`).join('')}</optgroup>`:'';}).join('');
  return `<div class="card" id="jr-form"><div class="sec-h"><h2>Saisir une séance</h2><span class="xs mute" style="text-transform:capitalize">${esc(longDate(f.date))}</span></div>
   <div class="formgrid"><label class="field">Pré-remplir avec<select data-f="mf.tpl">${allSessOpts(f.key)}</select></label>
   <label class="field">Nom<input data-mf="nom" value="${esc(f.nom)}" placeholder="Ex.: Fessiers à la maison" autocomplete="off"></label>
   <label class="field">Durée (min)<input type="number" inputmode="numeric" min="0" max="300" data-mf="dur" value="${f.dur}"></label>
   <label class="field">Date<input type="date" data-f="mf.date" value="${f.date}"></label></div>
   <p class="xs mute" style="margin:10px 0">Les exercices sont facultatifs: indique seulement le nom et la durée pour un enregistrement rapide. Avec le détail, tes charges progressent.</p>
   ${exs}
   <div class="row" style="margin:12px 0"><select class="inp" id="mf-add" style="flex:1;min-width:180px" aria-label="Exercice à ajouter">${opts}</select><button class="btn sm" data-a="mf-ax">+ Exercice</button></div>
   <div class="row" style="margin-bottom:12px"><span class="xs mute">Ressenti:</span>${[['facile','Facile'],['bien','Bien dosée'],['dur','Très dure']].map(x=>`<button class="chip" data-a="mf-fb" data-v="${x[0]}" aria-pressed="${f.fb===x[0]}">${x[1]}</button>`).join('')}</div>
   <div class="row"><button class="btn primary" data-a="mf-save">Enregistrer la séance</button><button class="btn" data-a="jr-cancel">Annuler</button><span class="xs" style="color:var(--ac)" id="jr-msg"></span></div></div>`;
}
/* --- saisie cardio --- */
function estKcal(i,m){return Math.round(ACT[i][1]*S.profile.poids*(Math.max(0,+m||0)/60));}
function openCF(ds){const pl=planFor(ds),i=pl.kind==='c'&&pl.c==='hiit'?10:2;JR.cf={date:ds,act:i,dur:30,kcal:estKcal(i,30),touched:false};}
function cfCard(){
  const f=JR.cf;
  return `<div class="card" id="jr-form"><div class="sec-h"><h2>Saisir du cardio</h2><span class="xs mute" style="text-transform:capitalize">${esc(longDate(f.date))}</span></div>
   <div class="formgrid"><label class="field">Activité<select data-f="cf.act">${ACT.map((a,i)=>`<option value="${i}" ${f.act===i?'selected':''}>${esc(a[0])}</option>`).join('')}</select></label>
   <label class="field">Durée (min)<input type="number" inputmode="numeric" min="1" max="400" data-cf="dur" value="${f.dur}"></label>
   <label class="field">Calories (estimées, modifiables)<input type="number" inputmode="numeric" min="0" max="3000" id="cf-kcal" data-cf="kcal" value="${f.kcal}"></label>
   <label class="field">Date<input type="date" data-f="cf.date" value="${f.date}"></label></div>
   <p class="xs mute" style="margin:8px 0 12px">Estimation à partir de ton poids (±20 %). Remplace-la par la valeur de ta montre ou de la machine si tu l'as.</p>
   <div class="row"><button class="btn teal" data-a="cf-save">Enregistrer le cardio</button><button class="btn" data-a="jr-cancel">Annuler</button><span class="xs" style="color:var(--ac)" id="jr-msg"></span></div></div>`;
}
/* --- bilan du jour --- */
function openDF(ds){const d=S.days[ds]||{},m=S.mesures.find(x=>x.date===ds&&x.poids);JR.df=Object.assign({date:ds,pas:'',sommeil:'',eau:'',energie:0,note:'',poids:m?m.poids:''},d,{date:ds});}
function dfCard(){
  const f=JR.df;
  return `<div class="card" id="jr-form"><div class="sec-h"><h2>Bilan du jour</h2><span class="xs mute" style="text-transform:capitalize">${esc(longDate(f.date))}</span></div>
   <div class="formgrid"><label class="field">Pas<input type="number" inputmode="numeric" min="0" max="80000" data-df="pas" value="${f.pas}" placeholder="8000"></label>
   <label class="field">Sommeil (h)<input type="number" inputmode="decimal" step="0.25" min="0" max="16" data-df="sommeil" value="${f.sommeil}" placeholder="7,5"></label>
   <label class="field">Eau (L)<input type="number" inputmode="decimal" step="0.25" min="0" max="10" data-df="eau" value="${f.eau}" placeholder="2"></label>
   <label class="field">Poids (kg)<input type="number" inputmode="decimal" step="0.1" min="30" max="250" data-df="poids" value="${f.poids}" placeholder="${nf(S.profile.poids)}"></label></div>
   <div class="row" style="margin:12px 0"><span class="xs mute">Énergie:</span>${[1,2,3,4,5].map(n=>`<button class="chip" data-a="df-en" data-v="${n}" aria-pressed="${+f.energie===n}" aria-label="Énergie ${n} sur 5">${n}</button>`).join('')}<span class="xs mute">1 = épuisée, 5 = en pleine forme</span></div>
   <label class="field">Note<textarea class="inp" rows="2" data-df="note" placeholder="Courbatures, humeur, repas, douleurs…">${esc(f.note)}</textarea></label>
   <div class="row" style="margin-top:12px"><button class="btn primary" data-a="df-save">Enregistrer</button><button class="btn" data-a="jr-cancel">Annuler</button></div></div>`;
}
/* --- bilan hebdomadaire --- */
function weekStats(ms){
  const t=todayStr(),st=S.profile.start||'0000',plan=getPlan(),dates=[0,1,2,3,4,5,6].map(i=>addDays(ms,i));
  const days=dates.map((ds,i)=>{const info=dayInfo(plan[i]),lg=logsOn(ds);return {ds,i,info,lg,planned:info.kind!=='r'&&ds>=st,done:lg.length>0,past:ds<=t};});
  const ml=[],cl=[];days.forEach(d=>d.lg.forEach(l=>(l.k==='c'?cl:ml).push(l)));
  const due=days.filter(d=>d.planned&&d.past),doneDue=due.filter(d=>d.done).length,end=dates[6];
  const mw=S.mesures.filter(m=>m.poids&&m.date>=ms&&m.date<=end).sort((a,b)=>a.date.localeCompare(b.date)),prev=S.mesures.filter(m=>m.poids&&m.date<ms).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const dv=k=>dates.map(d=>S.days[d]&&+S.days[d][k]).filter(v=>v>0);
  const fbs=ml.map(l=>l.fb).filter(Boolean);
  return {ms,end,days,nM:ml.length,nC:cl.length,minM:Math.round(ml.reduce((a,l)=>a+l.dur,0)/60),minC:cl.reduce((a,l)=>a+l.dur,0),kcal:cl.reduce((a,l)=>a+(l.kcal||0),0),vol:ml.reduce((a,l)=>a+(l.vol||0),0),series:ml.reduce((a,l)=>a+(l.series||0),0),
    due:due.length,doneDue,planned:days.filter(d=>d.planned).length,
    poids:mw.length?mw[mw.length-1].poids:null,dPoids:mw.length&&prev?mw[mw.length-1].poids-prev.poids:null,
    pas:avg(dv('pas')),sommeil:avg(dv('sommeil')),energie:avg(dv('energie')),eau:avg(dv('eau')),nd:dv('pas').length+dv('sommeil').length,
    dur:fbs.filter(x=>x==='dur').length,facile:fbs.filter(x=>x==='facile').length};
}
function weekVerdict(w){
  const o=[],now=todayStr()<=w.end&&todayStr()>=w.ms;
  if(w.due){const r=w.doneDue/w.due;o.push({t:r>=.85?'ok':r>=.5?'info':'warn',m:'Régularité: '+w.doneDue+' séance'+(w.doneDue>1?'s':'')+' sur '+w.due+' prévues'+(now?' jusqu\'à aujourd\'hui':'')+'.'+(r<.5?' Si la semaine a été compliquée, pas de rattrapage forcé: la suivante est allégée automatiquement.':'')});}
  else if(!w.planned)o.push({t:'info',m:'Aucune séance prévue cette semaine.'});
  if(w.minC||w.nC)o.push({t:w.minC>=150?'ok':'info',m:'Cardio: '+w.minC+' min sur 150 visées par semaine'+(w.kcal?' (≈ '+nf(w.kcal,0)+' kcal).':'.')});else if(!now||w.due)o.push({t:'warn',m:'Aucun cardio enregistré: 2 séances de cardio doux suffisent à relancer la dépense.'});
  if(w.dPoids!=null)o.push({t:'info',m:'Poids: '+nf(w.poids)+' kg, '+(w.dPoids<0?'−':'+')+nf(Math.abs(w.dPoids))+' kg depuis la pesée précédente.'+(w.dPoids<-1?' Perte rapide: vérifie que tu manges assez de protéines.':'')});
  else if(w.poids)o.push({t:'info',m:'Poids: '+nf(w.poids)+' kg.'});else o.push({t:'info',m:'Pas de pesée cette semaine: une fois par semaine suffit.'});
  if(w.sommeil!=null)o.push({t:w.sommeil<7?'warn':'ok',m:'Sommeil moyen: '+nf(w.sommeil)+' h'+(w.sommeil<7?'. En dessous de 7 h, la récupération et la faim en pâtissent.':'.')});
  if(w.pas!=null)o.push({t:w.pas>=8000?'ok':'info',m:'Pas par jour (moyenne): '+nf(w.pas,0)+(w.pas<8000?'. Objectif 8 000 à 10 000.':'.')});
  if(w.energie!=null&&w.energie<3)o.push({t:'warn',m:'Énergie moyenne basse ('+nf(w.energie)+'/5): sommeil, repas et jours de repos à surveiller.'});
  if(w.dur>=2)o.push({t:'warn',m:w.dur+' séances jugées très dures: le volume de la prochaine semaine est réduit.'});
  else if(w.facile>=2)o.push({t:'info',m:w.facile+' séances jugées faciles: une série en plus est ajoutée sur les premiers exercices.'});
  return o;
}
function weekCard(){
  const ms=dstr(monday(pd(JR.d))),w=weekStats(ms),t=todayStr(),v=weekVerdict(w);
  const lbl=fdate(ms)+' au '+fdate(w.end);
  const strip=w.days.map(d=>`<button class="day ${d.ds===t?'today':''} ${d.done?'done':''} ${!d.done&&d.planned&&d.past&&d.ds<t?'miss':''} ${d.info.kind==='c'?'c':''}" data-a="day-open" data-d="${d.ds}" aria-label="${esc(longDate(d.ds))}"><small>${JOURS[d.i].slice(0,3)}</small><b>${esc(d.info.lbl)}</b></button>`).join('');
  return `<div class="card"><div class="sec-h"><h2>Bilan de la semaine</h2><div class="row"><button class="btn sm" data-a="jr-wk" data-v="-7" aria-label="Semaine précédente">‹</button><span class="sm" style="font-weight:700">${lbl}</span><button class="btn sm" data-a="jr-wk" data-v="7" aria-label="Semaine suivante">›</button></div></div>
   <div class="week" style="margin-bottom:14px">${strip}</div>
   <div class="kpis"><div class="kpi"><b class="num">${w.doneDue}<small style="font-size:1rem"> / ${w.due}</small></b><span>Séances faites / prévues</span></div><div class="kpi"><b class="num">${w.nM}</b><span>Muscu · ${w.minM} min · ${nf(w.vol,0)} kg · ${w.series} séries</span></div><div class="kpi"><b class="num">${w.minC}<small style="font-size:1rem"> min</small></b><span>Cardio · ${w.nC} séance${w.nC>1?'s':''}</span></div><div class="kpi"><b class="num">${w.dPoids!=null?(w.dPoids<0?'−':'+')+nf(Math.abs(w.dPoids)):w.poids?nf(w.poids):'–'}<small style="font-size:1rem"> kg</small></b><span>${w.dPoids!=null?'Variation du poids':'Poids'}</span></div></div>
   ${v.map(x=>`<div class="ins ${x.t==='info'?'':x.t}">${esc(x.m)}</div>`).join('')}
   </div>`;
}
function journalTop(){return `<div class="sec-h"><div><div class="eyebrow">Calendrier, séances, bilan</div><h1>Journal</h1></div><button class="btn primary" data-a="jr-form" data-f="m" data-d="${todayStr()}">+ Saisir une séance</button></div>${calCard()}${dayCard()}${weekCard()}<div class="sec-h" style="margin-top:22px"><div><div class="eyebrow">Mesures, charges, régularité</div><h2>Suivi</h2></div></div>`;}

/* ---------- suivi ---------- */
const MESURES=[['poids','Poids','kg'],['taille','Tour de taille','cm'],['hanches','Hanches','cm'],['cuisse','Cuisse','cm']];
function lineChart(host,pts,o){
  o=o||{};const Wd=420,H=250,L=42,R=24,T=26,B=32;
  if(!pts.length){host.innerHTML='<p class="mute sm">Pas encore de données.</p>';return;}
  let ys=pts.map(p=>p.y);if(o.target!=null)ys=ys.concat(o.target);
  let mn=Math.min(...ys),mx=Math.max(...ys);if(mn===mx){mn-=1;mx+=1;}const pd2=(mx-mn)*.14;mn-=pd2;mx+=pd2;
  const xs=pts.map(p=>p.x),x0=Math.min(...xs),x1=Math.max(...xs);
  const X=v=>x1===x0?L+(Wd-L-R)/2:L+(v-x0)/(x1-x0)*(Wd-L-R),Y=v=>T+(1-(v-mn)/(mx-mn))*(H-T-B);
  const dec=(mx-mn)<6?1:0;let g='';
  for(let i=0;i<4;i++){const v=mn+(mx-mn)*i/3;g+=`<line class="gl" x1="${L}" x2="${Wd-R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${nf(v,dec)}</text>`;}
  const line=pts.map((p,i)=>(i?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.y).toFixed(1)).join(' ');
  const area=pts.length>1?line+` L${X(pts[pts.length-1].x).toFixed(1)} ${H-B} L${X(pts[0].x).toFixed(1)} ${H-B} Z`:'';
  const last=pts[pts.length-1],first=pts[0];
  const tg=o.target!=null?`<line class="tg" x1="${L}" x2="${Wd-R}" y1="${Y(o.target)}" y2="${Y(o.target)}"/><text class="tgt" x="${L+6}" y="${Y(o.target)-6}" style="fill:var(--tl);font-weight:700;font-size:13px">Objectif ${nf(o.target)} ${o.unit||''}</text>`:'';
  const dots=pts.length<=14?pts.slice(0,-1).map(p=>`<circle class="pt" r="4" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}"/>`).join(''):'';
  host.innerHTML=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(o.label||'Évolution')}: de ${nf(first.y)} à ${nf(last.y)} ${o.unit||''}">${g}${tg}${area?`<path class="ar" d="${area}"/>`:''}<path class="ln" d="${line}"/>${dots}
   <circle class="pt" r="6.5" cx="${X(last.x).toFixed(1)}" cy="${Y(last.y).toFixed(1)}"/><text class="lv" x="${Math.min(Wd-R-4,X(last.x))}" y="${Y(last.y)-13}" text-anchor="end">${nf(last.y)} ${o.unit||''}</text>
   <text x="${L}" y="${H-8}" text-anchor="start">${esc(first.lbl)}</text><text x="${Wd-R}" y="${H-8}" text-anchor="end">${esc(last.lbl)}</text>
   <line class="cx" id="cx" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/><circle id="cp" class="pt" r="6" style="display:none"/></svg><div class="tip" id="tip" style="display:none"></div>`;
  const svg=$('svg',host),tip=$('#tip',host),cx=$('#cx',host),cp=$('#cp',host);
  const mv=ev=>{const r=svg.getBoundingClientRect(),px=(ev.clientX-r.left)/r.width*Wd;let b=pts[0];pts.forEach(p=>{if(Math.abs(X(p.x)-px)<Math.abs(X(b.x)-px))b=p;});
    cx.setAttribute('x1',X(b.x));cx.setAttribute('x2',X(b.x));cx.style.display='';cp.setAttribute('cx',X(b.x));cp.setAttribute('cy',Y(b.y));cp.style.display='';
    tip.style.display='';tip.textContent=b.lbl+': '+nf(b.y)+' '+(o.unit||'')+(b.extra?' · '+b.extra:'');tip.style.left=(X(b.x)/Wd*r.width)+'px';tip.style.top=(Y(b.y)/H*r.height)+'px';};
  svg.addEventListener('pointermove',mv);svg.addEventListener('pointerdown',mv);
  svg.addEventListener('pointerleave',()=>{tip.style.display='none';cx.style.display='none';cp.style.display='none';});
}
function loggedExercises(){const s=new Set();S.logs.forEach(l=>{if(l.k==='m')l.ex.forEach(e=>s.add(e.id));});return [...s].filter(id=>EX[id]);}
function exSeries(id){
  const out=[];S.logs.filter(l=>l.k==='m').sort((a,b)=>a.ts-b.ts).forEach(l=>{const e=l.ex.find(x=>x.id===id);if(!e||!e.sets.length)return;
    const bw=!EX[id].kg.some(Boolean);let b=e.sets[0];e.sets.forEach(s=>{if(bw?s.reps>b.reps:(s.kg>b.kg||(s.kg===b.kg&&s.reps>b.reps)))b=s;});
    out.push({x:pd(l.date).getTime(),y:bw?b.reps:b.kg,lbl:fdate(l.date),extra:bw?'':b.reps+' répétitions'});});
  return out;
}
function afterSuivi(){
  const key=SV.m,m=MESURES.find(x=>x[0]===key),pts=S.mesures.filter(x=>x[key]).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({x:pd(x.date).getTime(),y:x[key],lbl:fdate(x.date)}));
  const h=$('#ch-mes');if(h)lineChart(h,pts,{unit:m[2],label:m[1],target:key==='poids'?S.profile.cible:null});
  const he=$('#ch-ex');if(he&&SV.ex)lineChart(he,exSeries(SV.ex),{unit:EX[SV.ex].kg.some(Boolean)?'kg':'rép.',label:EX[SV.ex].n});
  const bk=$('#bk');if(bk)bk.value=JSON.stringify(S);
}

/* ---------- nutrition ---------- */
function nutCalc(){
  const p=S.profile,n=S.nut,bmr=10*p.poids+6.25*p.taille-5*p.age+(p.sexe==='H'?5:-161),act=1.3+0.04*(p.jours+2)+(n.job==='actif'?0.1:0),tdee=bmr*act;
  const minor=p.age<18;let pct=minor?0:{perte:.2,douce:.1,maint:0}[n.obj];if(pct===undefined)pct=.2;
  const tr=weightTrend(),target=minor?0:({perte:.005,douce:.0025,maint:0}[n.obj]||0)*p.poids;
  let adj=0;if(n.auto!==false&&tr){adj=-Math.round(((target-(-tr.rate))*1100)/50)*50;adj=Math.max(-250,Math.min(250,adj));if(Math.abs(adj)<100)adj=0;}
  let kcal=tdee*(1-pct)+adj,warn='';const floor=Math.max(bmr,p.sexe==='H'?1600:1300);
  if(!minor&&kcal<floor){kcal=floor;warn='Le déficit a été limité: descendre plus bas fatigue, fait fondre le muscle et ralentit le métabolisme.';}
  if(minor)warn='Avant 18 ans, pas de déficit calorique: parle de ton objectif à un médecin ou à un diététicien.';
  const prot=(n.obj==='maint'||minor?1.8:2)*p.poids,fat=0.9*p.poids,carb=Math.max(80,(kcal-prot*4-fat*9)/4);
  return {bmr,tdee,kcal,prot,fat,carb,adj,tr,rate:(tdee-kcal)*7/7700,warn,water:p.poids*0.033};
}
/* ---------- méthode ---------- */
const ci=(v,a,b)=>{const n=Math.round(Number(v));if(isNaN(n))throw new Error('nombre invalide');return Math.max(a,Math.min(b,n));};
function setStyle(v){
  if(!STYLES[v]||S.profile.style===v)return;const had=Object.keys(S.planOv||{}).length;
  S.profile.style=v;S.planOv={};PD=null;save();render();toast('Méthode « '+STYLES[v].nom+' » appliquée'+(had?' (jours modifiés réinitialisés)':''));
}
function scrollChat(){}
/* ---------- séance guidée ---------- */
function modal(html){closeModal();const m=document.createElement('div');m.className='modal';m.id='modal';m.innerHTML='<div class="box" role="dialog" aria-modal="true">'+html+'</div>';document.body.appendChild(m);const b=$('button',m);if(b)b.focus();}
function closeModal(){const m=$('#modal');if(m)m.remove();}
function toast(msg){const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2600);}
function initSets(i){const r=W.rows[i],id=W.ids[i],e=EX[id],s=suggest(id,r.lo,r.hi),a=[];for(let j=0;j<r.sets;j++)a.push({kg:s.kg,reps:e.u==='s'?r.lo:r.hi,done:false});return a;}
function swapTarget(i){
  const orig=(sess(W.key).rows[W.rows[i].i]||[W.ids[i]])[0],cur=W.ids[i];
  if(cur!==orig)return {to:orig,label:'Version prévue: '+EX[orig].n};
  if(EX[orig].salle&&EX[orig].alt)return {to:EX[orig].alt,label:'Sans machine: '+EX[EX[orig].alt].n};
  return null;
}
function wkStart(key,force){
  if(W&&W.key===key){W.hidden=false;wkRender();return;}
  if(W&&!force){modal('<h3>Une séance est déjà en cours</h3><p class="sm">Veux-tu l\'abandonner pour commencer « '+esc(sess(key).nom)+' » ?</p><div class="row"><button class="btn primary" data-a="wk-force" data-k="'+key+'">Abandonner et commencer</button><button class="btn" data-a="modal-close">Garder la séance en cours</button></div>');return;}
  wkClear();
  const rows=buildRows(key);
  W={key,nom:sess(key).nom,rows,ids:rows.map(r=>r.id),sets:[],start:Date.now(),rest:null,hidden:false};
  rows.forEach((r,i)=>{W.sets[i]=initSets(i);});
  W.iv=setInterval(wkTick,250);beepInit();wkRender();
}
function wkClear(){if(W&&W.iv)clearInterval(W.iv);W=null;const el=$('#wk');if(el)el.remove();document.body.style.overflow='';updateResume();}
function wkProgress(){const all=W.sets.flat();return {done:all.filter(s=>s.done).length,total:all.length};}
function xcHTML(i){
  const r=W.rows[i],id=W.ids[i],e=EX[id],s=suggest(id,r.lo,r.hi),showKg=e.kg.some(Boolean),sw=swapTarget(i);
  const rowsH=W.sets[i].map((x,j)=>`<div class="srow ${showKg?'':'nokg'} ${x.done?'done':''}"><span class="n">${j+1}</span>${showKg?`<input type="number" inputmode="decimal" step="0.5" min="0" value="${x.kg}" data-wf="kg" data-i="${i}" data-j="${j}" aria-label="Charge série ${j+1}">`:''}<input type="number" inputmode="numeric" min="0" value="${x.reps}" data-wf="reps" data-i="${i}" data-j="${j}" aria-label="${e.u==='s'?'Secondes':'Répétitions'} série ${j+1}"><button class="chk" data-a="wk-set" data-i="${i}" data-j="${j}" aria-pressed="${x.done}" aria-label="Valider la série ${j+1}">✓</button></div>`).join('');
  return `<section class="xc" id="xc-${i}"><div class="xc-h"><span class="ix">${i+1}</span><div style="flex:1;min-width:0"><h3>${esc(e.n)}</h3><div class="row" style="margin-top:6px"><span class="badge ${e.salle?'salle':'sans'}">${e.salle?'Machine / salle':'Sans machine'}</span><span class="badge">${e.g}</span></div></div></div>
   <div class="presc"><span>${presc(r)}</span><span>repos ${r.rest} s</span>${e.tempo?`<span>tempo ${e.tempo}</span>`:''}</div><p class="sug">${esc(s.txt)}</p>
   <div class="shead ${showKg?'':'nokg'}"><span>Série</span>${showKg?'<span>kg</span>':''}<span>${e.u==='s'?'Secondes':'Rép.'}</span><span></span></div>${rowsH}
   <div class="row" style="margin-top:8px"><button class="btn sm" data-a="wk-add" data-i="${i}">+ Série</button><button class="btn sm ghost" data-a="wk-rem" data-i="${i}">− Série</button>${sw?`<button class="btn sm ghost" data-a="wk-swap" data-i="${i}" data-to="${sw.to}">${esc(sw.label)}</button>`:''}</div>
   <details class="acc" style="margin-top:10px"><summary>Technique</summary><div class="in"><p class="sm">${e.how}</p><p class="sm"><b>À retenir.</b> ${e.tip}</p></div></details></section>`;
}
function wkRender(){
  if(!W)return;
  let el=$('#wk');
  if(!el){el=document.createElement('div');el.id='wk';el.className='wk';el.setAttribute('role','dialog');el.setAttribute('aria-label','Séance en cours');document.body.appendChild(el);}
  const st=el.scrollTop,pr=wkProgress(),T=sess(W.key),ph=phaseInfo();
  el.hidden=!!W.hidden;document.body.style.overflow=W.hidden?'':'hidden';
  el.innerHTML=`<header class="wk-h"><div class="wk-hi"><button class="btn sm ghost" data-a="wk-hide">Réduire</button><div class="t"><b>${esc(W.nom)}</b><span class="xs mute">${esc(ph.ph.n)}${ph.deload?' · décharge':''} · ${S.profile.equip.mach?'salle':'sans machine'}</span></div><div class="el" id="wk-el">00:00</div></div><div class="bar"><i id="wk-bar" style="width:${pr.total?pr.done/pr.total*100:0}%"></i></div></header>
   <div class="wk-b">
    <details class="acc"><summary>Échauffement (8 min)</summary><div class="in"><ul class="sm" style="margin:0;padding-left:18px;display:grid;gap:6px">${WARM.map(w=>`<li>${w}</li>`).join('')}</ul></div></details>
    ${T.cardio?`<div class="card flat"><b>Bloc cardio: HIIT 20 min</b><p class="sm mute" style="margin:4px 0 10px">Fais-le avant ou après les abdos, puis enregistre-le dans le Journal (bouton Cardio).</p></div>`:''}
    ${W.rows.map((r,i)=>xcHTML(i)).join('')}
    ${T.finisher?`<p class="note">${T.finisher}</p>`:''}
    <details class="acc"><summary>Retour au calme (5 min)</summary><div class="in"><ul class="sm" style="margin:0;padding-left:18px;display:grid;gap:6px">${COOL.map(w=>`<li>${w}</li>`).join('')}</ul></div></details>
   </div>
   <div class="dock"><div class="in"><button class="btn primary big" data-a="wk-finish">Terminer la séance</button></div></div>
   <div class="restbar" id="rest" ${W.rest?'':'hidden'}><div class="in"><span class="xs">Repos</span><span class="tm" id="rest-t">00:00</span><span style="flex:1"></span><button class="btn sm" data-a="wk-rest" data-d="-15">−15 s</button><button class="btn sm" data-a="wk-rest" data-d="15">+15 s</button><button class="btn sm" data-a="wk-skip">Passer</button></div></div>`;
  el.classList.toggle('resting',!!W.rest);el.scrollTop=st;wkTick();updateResume();
}
function wkTick(){
  if(!W)return;
  const el=$('#wk-el');if(el)el.textContent=fmtT((Date.now()-W.start)/1000);
  if(W.rest){const rem=(W.rest.end-Date.now())/1000,t=$('#rest-t');
    if(rem<=0){W.rest=null;const b=$('#rest');if(b)b.hidden=true;const w=$('#wk');if(w)w.classList.remove('resting');beep(880,300);}else if(t)t.textContent=fmtT(rem);}
}
function updateResume(){const b=$('#resume');if(b)b.hidden=!(W&&W.hidden);}
function e1(id,s){return EX[id].kg.some(Boolean)?s.kg*(1+s.reps/30):s.reps;}
function bestE1(id){let b=0;S.logs.forEach(l=>{if(l.k!=='m')return;l.ex.forEach(e=>{if(e.id===id)e.sets.forEach(s=>{b=Math.max(b,e1(id,s));});});});return b;}
function wkFinish(){
  const ex=[];
  W.rows.forEach((r,i)=>{const sets=W.sets[i].filter(s=>s.done&&+s.reps>0).map(s=>({kg:+s.kg||0,reps:+s.reps}));if(sets.length)ex.push({id:W.ids[i],sets});});
  const dur=Math.round((Date.now()-W.start)/1000),t=sumEx(ex),prs=[];
  ex.forEach(e=>{const prev=bestE1(e.id),cur=Math.max(...e.sets.map(s=>e1(e.id,s)));if(prev>0&&cur>prev+0.01)prs.push(EX[e.id].n);});
  const lid=uid();S.logs.push({id:lid,k:'m',date:todayStr(),ts:Date.now(),key:W.key,nom:W.nom,dur,vol:t.vol,series:t.n,ex});
  const nom=W.nom;wkClear();save();render();
  modal(`<div class="eyebrow">Séance enregistrée</div><h2>${esc(nom)}</h2><div class="grid3"><div class="kpi"><b class="num">${Math.max(1,Math.round(dur/60))}</b><span>minutes</span></div><div class="kpi"><b class="num">${t.n}</b><span>séries</span></div><div class="kpi"><b class="num">${nf(t.vol,0)}</b><span>kg soulevés</span></div></div>
   ${prs.length?`<div class="banner" style="background:var(--acS);border-color:transparent"><span><b>Nouveau record</b> sur: ${prs.map(esc).join(', ')}.</span></div>`:''}
   <p class="sm mute">Étire-toi 5 minutes, bois de l'eau et mange des protéines dans l'heure qui suit. Prochaine séance: tes charges sont déjà ajustées dans l'app.</p><h3 class="sub">Comment était la séance ?</h3><div class="row">${[['facile','Facile'],['bien','Bien dosée'],['dur','Très dure']].map(f=>`<button class="chip" data-a="fb" data-id="${lid}" data-v="${f[0]}">${f[1]}</button>`).join('')}</div><p class="xs mute" style="margin-top:8px">Ta réponse règle le volume des prochaines séances.</p><button class="btn" style="margin-top:12px" data-a="modal-close">Fermer</button>`);
}

/* ---------- actions ---------- */
const ACT_={
 'goto':t=>{const m={cardio:['programme','cardio'],exercices:['programme','exercices'],journal:['suivi','agenda']}[t.dataset.t];if(m){tab=m[0];SUB[m[0]]=m[1];}else tab=t.dataset.t;render();window.scrollTo(0,0);},
 'sub':t=>{SUB[t.dataset.k]=t.dataset.v;render();window.scrollTo(0,0);},
 'day-open':t=>{selectDay(t.dataset.d);tab='suivi';SUB.suivi='agenda';JR.scroll='jr-day';render();},
 'ex-open':t=>{EF.q='';EF.g='';EF.eq='all';EF.open=t.dataset.id;tab='programme';SUB.programme='exercices';render();},
 'ef-eq':t=>{EF.eq=t.dataset.v;render();},'ef-g':t=>{EF.g=t.dataset.v;render();},
 'sv-m':t=>{SV.m=t.dataset.v;render();},
 'add-mes':()=>{
  const g=id=>{const v=parseFloat(String($('#m-'+id).value).replace(',','.'));return isNaN(v)?null:v;};
  const m={id:uid(),date:$('#m-date').value||todayStr()};['poids','taille','hanches','cuisse'].forEach(k=>{const v=g(k);if(v!=null&&v>0)m[k]=v;});
  if(!m.poids&&!m.taille&&!m.hanches&&!m.cuisse){$('#m-msg').textContent='Renseigne au moins une mesure.';return;}
  S.mesures.push(m);const lp=S.mesures.filter(x=>x.poids).sort((a,b)=>a.date.localeCompare(b.date)).pop();if(lp)S.profile.poids=lp.poids;
  save();render();toast('Mesure enregistrée');},
 'del-mes':t=>{S.mesures=S.mesures.filter(m=>m.id!==t.dataset.id);save();render();},
 'del-log':t=>{S.logs=S.logs.filter(l=>l.id!==t.dataset.id);save();render();},
 'clear-demo':()=>{S.logs=S.logs.filter(l=>!l.demo);S.mesures=S.mesures.filter(m=>!m.demo);S.demo=false;S.profile.start=dstr(monday(new Date()));PD=null;save();render();toast('Données d\'exemple effacées');},
 'copy-data':()=>{const txt=JSON.stringify(S),ta=$('#bk');const fb=()=>{ta.value=txt;ta.select();$('#bk-msg').textContent='Texte sélectionné: copie-le avec Ctrl+C.';};
  try{navigator.clipboard.writeText(txt).then(()=>toast('Données copiées'),fb);}catch(e){fb();}},
 'import-data':()=>{try{const o=JSON.parse($('#bk-in').value);if(!o||!o.profile||!Array.isArray(o.logs)||!Array.isArray(o.mesures))throw 0;S=migrate(o);PD=null;save();render();toast('Données importées');}catch(e){$('#bk-msg').textContent='Ces données ne sont pas valides.';}},
 'reset-ask':()=>modal('<h3>Tout réinitialiser ?</h3><p class="sm">Ton profil, tes mesures et ton carnet de charges seront effacés de ce navigateur.</p><div class="row"><button class="btn primary" data-a="reset-yes">Tout effacer</button><button class="btn" data-a="modal-close">Annuler</button></div>'),
 'reset-yes':()=>{try{localStorage.removeItem(KEY);}catch(e){}wkClear();S=fresh();PD=null;save();closeModal();tab='accueil';render();},

 'fb':t=>{const l=S.logs.find(x=>x.id===t.dataset.id);if(l){l.fb=t.dataset.v;save();render();}closeModal();toast('Merci, le programme s\'ajuste');},
 'preset-eq':t=>{const k=t.dataset.v;if(EQP[k]){const p=P();p.lieu=k;p.equip=Object.assign({},EQP[k]);render();}},
 'zone-toggle':t=>{const z=t.dataset.v,a=P().zones,i=a.indexOf(z);if(i>-1)a.splice(i,1);else a.push(z);render();},
 'profile-validate':validateProfile,
 'restart-ask':()=>modal('<h3>Recommencer le cycle ?</h3><p class="sm">Le programme repart de la semaine 1 aujourd\'hui. Ton historique de séances et de mesures est conservé.</p><div class="row"><button class="btn primary" data-a="restart-yes">Recommencer</button><button class="btn" data-a="modal-close">Annuler</button></div>'),
 'restart-yes':()=>{S.profile.start=todayStr();PD=null;save();closeModal();render();toast('Cycle relancé à la semaine 1');},
 'ban-toggle':t=>{const id=t.dataset.id,i=S.banned.indexOf(id);if(i>-1)S.banned.splice(i,1);else S.banned.push(id);save();render();},
 'clear-ov':()=>{S.ov={};save();render();toast('Variantes réinitialisées');},
 'reset-plan':()=>{S.planOv={};save();render();toast('Jours réinitialisés');},
 'style-pick':t=>setStyle(t.dataset.v),
 'del-custom':t=>{const k=t.dataset.k;delete S.custom[k];Object.keys(S.planOv).forEach(d=>{if(S.planOv[d]&&S.planOv[d].k===k)delete S.planOv[d];});save();render();toast('Séance supprimée');},
 'jr-day':t=>{selectDay(t.dataset.d);JR.scroll='jr-day';render();},
 'jr-month':t=>{const d=new Date(+JR.m.slice(0,4),+JR.m.slice(5,7)-1+(+t.dataset.v),1),m=dstr(d).slice(0,7);JR.m=m;JR.d=m===todayStr().slice(0,7)?todayStr():m+'-01';JR.form=null;render();},
 'jr-today':()=>{selectDay(todayStr());render();},
 'jr-wk':t=>{selectDay(addDays(JR.d,+t.dataset.v));render();},
 'jr-form':t=>openForm(t.dataset.f,t.dataset.d||JR.d,t.dataset.k),
 'jr-open':t=>{tab='suivi';openForm(t.dataset.f,t.dataset.d||todayStr(),t.dataset.k);},
 'jr-cancel':()=>{JR.form=null;render();},
 'mf-rx':t=>{JR.mf.ex.splice(+t.dataset.i,1);render();},
 'mf-rs':t=>{const x=JR.mf.ex[+t.dataset.i];x.sets.splice(+t.dataset.j,1);if(!x.sets.length)JR.mf.ex.splice(+t.dataset.i,1);render();},
 'mf-as':t=>{const a=JR.mf.ex[+t.dataset.i].sets,l=a[a.length-1]||{kg:0,reps:10};a.push({kg:l.kg,reps:l.reps});render();},
 'mf-ax':()=>{const id=$('#mf-add').value,e=EX[id];if(!e)return;const sg=suggest(id,8,12),sets=[];for(let j=0;j<3;j++)sets.push({kg:sg.kg||0,reps:e.u==='s'?30:12});JR.mf.ex.push({id,sets});render();},
 'mf-fb':t=>{JR.mf.fb=JR.mf.fb===t.dataset.v?'':t.dataset.v;render();},
 'mf-save':()=>{
  const f=JR.mf,ex=f.ex.map(e=>({id:e.id,sets:e.sets.filter(s=>+s.reps>0).map(s=>({kg:+s.kg||0,reps:+s.reps}))})).filter(e=>e.sets.length),dm=Math.max(0,+f.dur||0);
  if(!ex.length&&!(dm>0)){$('#jr-msg').textContent='Indique une durée ou au moins un exercice.';return;}
  const tt=sumEx(ex),T=f.key&&sess(f.key);
  S.logs.push({id:uid(),k:'m',date:f.date,ts:f.date===todayStr()?Date.now():dayTs(f.date),key:f.key||'',nom:(f.nom.trim()||(T?T.nom:'Séance de musculation')).slice(0,60),dur:Math.round(dm*60),vol:tt.vol,series:tt.n,ex,fb:f.fb||undefined,manual:true});
  selectDay(f.date);save();render();toast('Séance enregistrée');},
 'cf-save':()=>{const f=JR.cf;if(!(+f.dur>0)){$('#jr-msg').textContent='Indique une durée.';return;}
  logCardio(ACT[f.act][0],+f.dur,+f.kcal||estKcal(f.act,f.dur),'',f.date);selectDay(f.date);render();toast('Cardio enregistré');},
 'df-en':t=>{JR.df.energie=+JR.df.energie===+t.dataset.v?0:+t.dataset.v;render();},
 'df-save':()=>{
  const f=JR.df,e={},num=v=>{const n=parseFloat(String(v).replace(',','.'));return isNaN(n)||n<=0?null:n;};
  const pas=num(f.pas),som=num(f.sommeil),eau=num(f.eau),po=num(f.poids);
  if(pas)e.pas=Math.round(pas);if(som)e.sommeil=Math.min(16,som);if(eau)e.eau=Math.min(10,eau);if(+f.energie)e.energie=+f.energie;if(String(f.note).trim())e.note=String(f.note).trim().slice(0,300);
  if(Object.keys(e).length)S.days[f.date]=e;else delete S.days[f.date];
  if(po&&po>=30&&po<=250){const m=S.mesures.find(x=>x.date===f.date);if(m)m.poids=po;else S.mesures.push({id:uid(),date:f.date,poids:po});const lp=S.mesures.filter(x=>x.poids).sort((a,b)=>a.date.localeCompare(b.date)).pop();if(lp)S.profile.poids=lp.poids;}
  selectDay(f.date);save();render();toast('Bilan du jour enregistré');},
 'modal-close':closeModal,
 'wk-start':t=>wkStart(t.dataset.k),'wk-force':t=>{closeModal();wkStart(t.dataset.k,true);},
 'wk-hide':()=>{W.hidden=true;wkRender();},'wk-resume':()=>{W.hidden=false;wkRender();},
 'wk-quit':()=>modal('<h3>Abandonner la séance ?</h3><p class="sm">Les séries validées ne seront pas enregistrées.</p><div class="row"><button class="btn primary" data-a="wk-quit-yes">Abandonner</button><button class="btn" data-a="modal-close">Continuer</button></div>'),
 'wk-quit-yes':()=>{closeModal();wkClear();render();},
 'wk-finish':()=>{const p=wkProgress();if(!p.done){modal('<h3>Aucune série validée</h3><p class="sm">Valide tes séries avec la case ✓ pour qu\'elles comptent dans ton suivi.</p><div class="row"><button class="btn" data-a="modal-close">Retour à la séance</button><button class="btn ghost danger" data-a="wk-quit-yes">Quitter sans enregistrer</button></div>');return;}
  if(p.done<p.total){modal('<h3>Terminer maintenant ?</h3><p class="sm">'+p.done+' séries validées sur '+p.total+'. Les autres seront ignorées.</p><div class="row"><button class="btn primary" data-a="wk-finish-yes">Terminer</button><button class="btn" data-a="modal-close">Continuer</button></div>');return;}
  wkFinish();},
 'wk-finish-yes':()=>{closeModal();wkFinish();},
 'wk-set':t=>{const i=+t.dataset.i,j=+t.dataset.j,s=W.sets[i][j];s.done=!s.done;beepInit();
  t.setAttribute('aria-pressed',s.done);t.closest('.srow').classList.toggle('done',s.done);
  const pr=wkProgress();$('#wk-bar').style.width=(pr.done/pr.total*100)+'%';
  if(s.done){const r=W.rows[i];W.rest={end:Date.now()+r.rest*1000,total:r.rest};$('#rest').hidden=false;$('#wk').classList.add('resting');wkTick();}},
 'wk-add':t=>{const i=+t.dataset.i,a=W.sets[i],l=a[a.length-1];a.push({kg:l.kg,reps:l.reps,done:false});wkRender();},
 'wk-rem':t=>{const a=W.sets[+t.dataset.i];if(a.length>1)a.pop();wkRender();},
 'wk-swap':t=>{const i=+t.dataset.i;W.ids[i]=t.dataset.to;W.sets[i]=initSets(i);wkRender();},
 'wk-rest':t=>{if(W.rest){W.rest.end+=(+t.dataset.d)*1000;wkTick();}},
 'wk-skip':()=>{W.rest=null;$('#rest').hidden=true;$('#wk').classList.remove('resting');}
};
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-a]');if(!t)return;const fn=ACT_[t.dataset.a];if(fn){ev.preventDefault();fn(t,ev);}});
document.addEventListener('change',ev=>{
  const t=ev.target,f=t.dataset&&t.dataset.f;if(!f)return;const ns=f.split('.')[0],k=f.split('.').slice(1).join('.');
  if(ns==='p'){let v=t.value;
    if(['age','taille','niveau','jours','minutes'].indexOf(k)>-1)v=parseInt(v,10);else if(k==='poids'||k==='cible')v=parseFloat(String(v).replace(',','.'));
    if(typeof v==='number'&&isNaN(v)){v='';}
    if(k==='start'&&!v)v=todayStr();
    P()[k]=v;if(k==='style'){const e=$('#style-desc');if(e&&STYLES[v])e.textContent=STYLES[v].desc;}updateSaveBar();}
  else if(ns==='eq'){const p=P();p.equip[k]=t.checked;p.lieu='perso';updateSaveBar();}
  else if(ns==='s'){S.settings[k]=t.checked;save();render();}
  else if(ns==='n'){if(k==='auto')S.nut.auto=t.checked;else S.nut[k]=t.value;save();render();}
  else if(ns==='po'){const d=+k,v=t.value;if(v==='def')delete S.planOv[d];else if(v==='r')S.planOv[d]={r:'Repos actif'};else if(v.indexOf('c:')===0)S.planOv[d]={c:v.slice(2)};else S.planOv[d]={k:v.slice(2)};save();render();}
  else if(ns==='mf'){if(k==='tpl'){if(t.value)loadTpl(JR.mf,t.value);else JR.mf.key='';}else if(k==='date'&&t.value)JR.mf.date=t.value;render();}
  else if(ns==='cf'){if(k==='act'){JR.cf.act=+t.value;if(!JR.cf.touched)JR.cf.kcal=estKcal(JR.cf.act,JR.cf.dur);}else if(k==='date'&&t.value)JR.cf.date=t.value;render();}
  else if(ns==='sv'){SV.ex=t.value;render();}
});
document.addEventListener('input',ev=>{
  const t=ev.target;
  const d=t.dataset||{};
  if(d.mf&&JR.mf){JR.mf[d.mf]=t.value;return;}
  if(d.mfs&&JR.mf){JR.mf.ex[+d.i].sets[+d.j][d.mfs]=parseFloat(String(t.value).replace(',','.'))||0;return;}
  if(d.df&&JR.df){JR.df[d.df]=t.value;return;}
  if(d.cf&&JR.cf){const v=parseFloat(t.value)||0;JR.cf[d.cf]=v;if(d.cf==='kcal')JR.cf.touched=true;else if(d.cf==='dur'&&!JR.cf.touched){JR.cf.kcal=estKcal(JR.cf.act,v);const k=$('#cf-kcal');if(k)k.value=JR.cf.kcal;}return;}
  if(t.dataset&&t.dataset.f==='ef.q'){EF.q=t.value;const l=$('#exlist');if(l)l.innerHTML=exList();return;}
  if(t.dataset&&t.dataset.wf&&W){const s=W.sets[+t.dataset.i][+t.dataset.j];s[t.dataset.wf]=parseFloat(String(t.value).replace(',','.'))||0;return;}
  if(t.id==='cc-act'||t.id==='cc-min')ccUpdate();
});
document.addEventListener('toggle',ev=>{const d=ev.target;if(d&&d.dataset&&d.dataset.k){if(d.open)OPEN.add(d.dataset.k);else OPEN.delete(d.dataset.k);}},true);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')closeModal();});

/* ---------- rendu ---------- */
let lastTab='';
function render(){
  const y=window.scrollY,same=lastTab===tab;lastTab=tab;
  $('#tabs').innerHTML=TABS.map(t=>`<button class="tab" data-a="goto" data-t="${t[0]}" ${tab===t[0]?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[t[0]]}"/></svg><span>${t[1]}</span></button>`).join('');
  $('#view').innerHTML=VIEWS[tab]();
  if(tab==='suivi')afterSuivi();
  if(tab==='programme'&&SUB.programme==='cardio')ccUpdate();
  if(tab==='reglages'){const bk=$('#bk');if(bk)bk.value=JSON.stringify(S);}
  if(tab==='suivi'&&JR.scroll){const e=$('#'+JR.scroll);JR.scroll=false;if(e)e.scrollIntoView({block:'start'});}else if(same)window.scrollTo(0,y);
  if(tab==='programme'&&SUB.programme==='exercices'&&EF.open){const el=$('#ex-'+EF.open);if(el)el.scrollIntoView({block:'center'});EF.open='';}
  updateResume();
}
render();
if(W)wkRender();
})();
