const $=s=>document.querySelector(s),app=$('#app'),KEY='weintagebuch-v1';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let wines=[],mem=false,tab='liste',tt;
const F={q:'',min:0,grape:'',sort:'b-'};
const SL={'b-':'Weinnote: beste zuerst','b+':'Weinnote: schlechteste zuerst','n+':'Wein: A–Z','n-':'Wein: Z–A','d-':'Verkostet: neueste zuerst','d+':'Verkostet: älteste zuerst'};
const cN=(a,b)=>ttl(a).localeCompare(ttl(b),'de'),cD=(a,b)=>b.date.localeCompare(a.date)||cN(a,b);
const S={'b-':(a,b)=>(a.rating==null)-(b.rating==null)||b.rating-a.rating||cD(a,b),'b+':(a,b)=>(a.rating==null)-(b.rating==null)||a.rating-b.rating||cD(a,b),'n+':cN,'n-':(a,b)=>cN(b,a),'d-':cD,'d+':(a,b)=>a.date.localeCompare(b.date)||cN(a,b)};
const GR=['Riesling','Spätburgunder','Grauburgunder','Weißburgunder','Müller-Thurgau','Silvaner','Chardonnay','Sauvignon Blanc','Merlot','Cabernet Sauvignon','Lemberger','Dornfelder','Tempranillo','Syrah'];
const DEMO=[
{producer:'Weingut Beispiel',grape:'Riesling',region:'Mosel',vintage:2022,date:'2026-11-02',s:[8.5,10,9,9.5,9,9],g:'Demo: Zitrus und Pfirsich.',notes:'Demo-Eintrag: lebendige Säure, langer Abgang.'},
{producer:'Weingut Muster',grape:'Spätburgunder',region:'Baden',vintage:2020,date:'2026-11-15',s:[8,10,8,9,8.5,8.5],g:'Demo: Kirsche und feine Würze.',notes:'Demo-Eintrag: seidige Tannine.'},
{producer:'Weingut Beispiel',grape:'Grauburgunder',region:'Pfalz',vintage:2023,date:'2026-12-01',s:[8,10,8,8.5,8.5,9],g:'Demo: Birne und Mandel.',notes:'Demo-Eintrag: cremig.'},
{producer:'Weingut Muster',grape:'Müller-Thurgau',region:'Franken',vintage:2024,date:'2026-12-10',s:[6.5,5,6.5,6.5,6.5,6],g:'Demo: leicht und fruchtig.',notes:'Demo-Eintrag: unkompliziert.'}];
const DBN='weintagebuch-fotos',DBV=2;let _db,useLS=false;
const idb=()=>_db||(_db=new Promise((ok,no)=>{try{const r=indexedDB.open(DBN,DBV);
r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('i'))d.createObjectStore('i');if(!d.objectStoreNames.contains('wines'))d.createObjectStore('wines',{keyPath:'id'});if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta')};
r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();_db=null};ok(d)};r.onerror=()=>no(r.error)}catch(x){no(x)}}));
const idbRun=(m,f,st='i')=>idb().then(db=>new Promise((ok,no)=>{const t=db.transaction(st,m),r=f(t.objectStore(st));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)}));
const imgPut=(k,v)=>idbRun('readwrite',s=>s.put(v,k)),imgGet=k=>idbRun('readonly',s=>s.get(k)),imgDel=k=>idbRun('readwrite',s=>s.delete(k));
const dbSave=(list,flag)=>idb().then(db=>new Promise((ok,no)=>{const t=db.transaction(flag?['wines','meta']:['wines'],'readwrite'),s=t.objectStore('wines');s.clear();list.forEach(w=>s.put(w));if(flag)t.objectStore('meta').put(true,'migrated');t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error)}));
function shrink(f){return new Promise((ok,no)=>{const fr=new FileReader();fr.onerror=no;fr.onload=()=>{const im=new Image();im.onerror=no;im.onload=()=>{const r=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.75))};im.src=fr.result};fr.readAsDataURL(f)})}
async function cam(){const md=navigator.mediaDevices;if(!md||!md.getUserMedia)return false;let st;try{st=await md.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})}catch(x){return false}
return new Promise(ok=>{const m=document.createElement('div');m.className='cw';m.innerHTML='<div role="dialog" aria-modal="true" aria-label="Kamera"><video playsinline muted autoplay></video><div class="act"><button type="button" class="btn ghost" id="cx">Abbrechen</button><button type="button" class="btn" id="cs">Aufnehmen</button></div></div>';document.body.append(m);const v=m.querySelector('video');v.srcObject=st;const pl=v.play();if(pl&&pl.catch)pl.catch(()=>{});const end=r=>{st.getTracks().forEach(t=>t.stop());m.remove();ok(r)};
m.querySelector('#cx').onclick=()=>end(null);
m.querySelector('#cs').onclick=()=>{if(!v.videoWidth)return;const r=Math.min(1,900/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=Math.round(v.videoWidth*r);c.height=Math.round(v.videoHeight*r);c.getContext('2d').drawImage(v,0,0,c.width,c.height);end(c.toDataURL('image/jpeg',.75))}})}
const TH=new Map();
function mkth(d){return new Promise(ok=>{const im=new Image();im.onerror=()=>ok(null);im.onload=()=>{const r=Math.min(1,160/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.7))};im.src=d})}
async function thumb(id){if(TH.has(id))return TH.get(id);let t=await imgGet('t'+id).catch(()=>null);if(!t){const f=await imgGet(id).catch(()=>null);t=f?await mkth(f):null;if(t)imgPut('t'+id,t).catch(()=>{})}TH.set(id,t);return t}
function thumbs(){document.querySelectorAll('.th[data-id]').forEach(el=>thumb(el.dataset.id).then(t=>{if(t&&el.isConnected)el.innerHTML=`<img src="${t}" alt="">`}))}
async function load(){
let ok=false;
try{
const rows=await Promise.race([idbRun('readonly',s=>s.getAll(),'wines'),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),6000))]);
const done=await idbRun('readonly',s=>s.get('migrated'),'meta');
if(!done){/* erster Start dieser Version: Weine aus der früheren Speicherung (localStorage) einmalig übernehmen, die alte Kopie bleibt unangetastet */
let old=[];try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(a))old=a.filter(w=>w&&typeof w==='object'&&w.id&&w.date)}catch(e){}
wines=rows.length?rows:old;await dbSave(wines,true)}else wines=rows;
ok=true}catch(e){useLS=true}
if(!ok){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(a))wines=a}catch(e){mem=true}}}
let saveQ=Promise.resolve();
function save(){
if(useLS){try{localStorage.setItem(KEY,JSON.stringify(wines))}catch(e){mem=true;toast('Speichern nicht möglich. Einträge gehen beim Schließen verloren.')}return Promise.resolve()}
const snap=JSON.parse(JSON.stringify(wines));
saveQ=saveQ.then(()=>dbSave(snap)).catch(()=>{mem=true;toast('Speichern nicht möglich. Einträge gehen beim Schließen verloren.')});return saveQ}
const uid=()=>Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4);
const fmt=r=>String(+(+r).toFixed(2)).replace('.',',');
const pd=d=>{const[y,m,x]=d.split('-').map(Number);return new Date(y,m-1,x)};
const fd=d=>pd(d).toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'}),fds=d=>pd(d).toLocaleDateString('de-DE');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const lab=r=>r>=9?'herausragend':r>=8?'sehr gut':r>=6.5?'gut':r>=5?'durchschnittlich':r>=3?'schwach':'mangelhaft';
const ttl=w=>w.name||[w.producer,[w.grape,w.vintage].filter(Boolean).join(' ')].filter(Boolean).join(' – ')||'Wein vom '+fds(w.date);
const sub=w=>esc((w.name?[w.producer,w.grape,w.vintage]:[w.region]).filter(Boolean).join(', '));
const CATS=[['farbe','Farbe'],['klarheit','Klarheit'],['geruch','Geruch'],['geschmack','Geschmack'],['harmonie','Harmonie'],['gesamt','Gesamtnote']];
const WT={'Weißwein':[['Blassgelb','#f3efb2'],['Grüngelb','#d9df8a'],['Zitronengelb','#f1e25a'],['Strohgelb','#e9d37a'],['Goldgelb','#e0b73f'],['Bernstein','#c98a2b']],'Roséwein':[['Blassrosa','#f7dfe0'],['Hellrosa','#f3c3cb'],['Lachsrosa','#f2a79a'],['Himbeerrosa','#dc6684'],['Altrosa','#b9788a']],'Rotwein':[['Purpurrot','#8a1c5a'],['Violettrot','#6e2a6b'],['Rubinrot','#b0122c'],['Kirschrot','#8f1230'],['Granatrot','#6e1220'],['Tiefes Dunkelrot','#3d0a14'],['Ziegelrot','#a8452f'],['Kupferrot','#b4612f'],['Bräunlich','#7b4a2e']]};
const kl=v=>v<3?'trüb':v<7.5?'leichte Trübung':'klar';
const hx=(t,c)=>((WT[t]||[]).find(x=>x[0]===c)||[])[1];
const cc=(t,c)=>t&&WT[t]?WT[t].map(([n,h])=>`<label class="chip"><input type="radio" name="col" value="${n}"${n===c?' checked':''}><span><i class="sw" style="background:${h}"></i>${n}</span></label>`).join(''):'<p class="mu">Wähle zuerst die Weinart.</p>';
const sum=s=>CATS.reduce((a,[k])=>a+s[k],0),pc=p=>fmt(+(p*100/60).toFixed(1));
const fill=v=>`<i style="width:${v*10}%;background-size:${1000/v}% 100%"></i>`;
const ring=p=>`<div class="ring" role="img" aria-label="Gesamtbewertung ${pc(p)} Prozent, ${fmt(p)} von 60 Punkten" style="background:conic-gradient(transparent ${p*6}deg,var(--ln) ${p*6}deg),conic-gradient(#d0453f,#e6b43a 50%,#4a9b55)"><div><b>${pc(p)} %</b><span>${fmt(p)} von 60 Punkten</span></div></div>`;
const total=p=>`${ring(p)}<p class="wn">Weinnote <b>${fmt(p/6)}</b> von 10 (${lab(p/6)})</p>`;
function radar(s){const cx=180,cy=150,R=88,Q=(i,r)=>[cx+r*Math.sin(i*Math.PI/3),cy-r*Math.cos(i*Math.PI/3)],pl=r=>CATS.map((_,i)=>Q(i,r).join(',')).join(' ');
return `<svg class="radar" viewBox="0 0 360 300" role="img" aria-label="Netzdiagramm der sechs Bewertungen">${[2,4,6,8,10].map(n=>`<polygon class="rg" points="${pl(R*n/10)}"/>`).join('')}${CATS.map((_,i)=>{const[x,y]=Q(i,R);return `<line class="rg" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`}).join('')}<polygon class="rp" points="${CATS.map(([k],i)=>Q(i,R*(s[k]==null?0:s[k])/10).join(',')).join(' ')}"/>${CATS.map(([k,n],i)=>{const[x,y]=Q(i,R+20),a=i%3===0?'middle':i<3?'start':'end';return `<text x="${x}" y="${i===0?y-10:y+2}" text-anchor="${a}">${n}<tspan x="${x}" dy="14">${s[k]==null?'–':fmt(s[k])}</tspan></text>`}).join('')}</svg>`}
const catList=w=>CATS.map(([k,n])=>{const v=(w.scores||{})[k],t=(w.cnotes||{})[k];return `<div class="dc"><div class="ch"><span>${n}${k==='klarheit'&&v!=null?', '+kl(v):''}</span><b>${v==null?'–':fmt(v)}</b>${v==null?'':'<span class="mu">/ 10</span>'}</div><div class="rbar">${v==null?'':fill(v)}</div>${t?`<p class="nt">${esc(t)}</p>`:''}</div>`}).join('');
const KL=[1,5,10],KI=v=>v<3?0:v<7.5?1:2;
function upd(vals){const cnt=CATS.filter(([k])=>vals[k]!=null).length,full=cnt===6,p=full?sum(vals):0,kd=$('#kd'),prog=`<div class="rbar"><i style="width:${cnt*100/6}%;background:var(--ac)"></i></div>`;
if(kd)kd.textContent=vals.klarheit==null?'':kl(vals.klarheit);
CATS.forEach(([k])=>{const v=vals[k];$('#v-'+k).textContent=v==null?'–':fmt(v);$('#b-'+k).innerHTML=v==null?'':fill(v);$('#c-'+k).classList.toggle('unset',v==null);$('#s-'+k).setAttribute('aria-valuetext',v==null?'noch nicht bewertet':(k==='klarheit'?kl(v)+', ':'')+fmt(v)+' von 10')});
$('#live').innerHTML=full?total(p)+radar(vals):`<p class="wn"><b>${cnt} von 6</b> Kategorien bewertet</p>${prog}<p class="mu">Die Weinnote erscheint, sobald alle sechs Kategorien Punkte haben. Bis dahin steht der Wein nicht im Ranking.</p>${cnt?radar(vals):''}`;
$('#mini').innerHTML=full?`<div class="mr"><span><b>${fmt(p)}</b> / 60 Punkte</span><span><b>${pc(p)} %</b></span><span>Weinnote <b>${fmt(p/6)}</b></span></div><div class="rbar">${fill(p/6)}</div>`:`<div class="mr"><span><b>${cnt}</b> von 6 Kategorien bewertet</span><span>Weinnote offen</span></div>${prog}`;
$('#rtg2').disabled=!cnt}
function ranked(){const l=wines.filter(w=>w.rating!=null).sort(S['b-']);return l.map(w=>({w,r:1+l.filter(x=>x.rating>w.rating).length}))}
function grapes(){const m=new Map();wines.forEach(w=>{const g=(w.grape||'').trim(),k=g.toLowerCase();if(g&&!m.has(k))m.set(k,g)});return[...m].sort((a,b)=>a[1].localeCompare(b[1],'de'))}
function filtered(){const q=F.q.trim().toLowerCase();return wines.filter(w=>(!q||[w.name,w.producer,w.region,w.grape,w.vintage].join(' ').toLowerCase().includes(q))&&w.rating>=F.min&&(!F.grape||(w.grape||'').trim().toLowerCase()===F.grape)).sort(S[F.sort])}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2600)}
function ask(t,p,ok,fn){const m=document.createElement('div');m.className='modal';m.innerHTML=`<div role="alertdialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">${t}</h2><p>${p}</p><div class="act"><button class="btn ghost" id="no">Abbrechen</button><button class="btn danger" id="yes">${ok}</button></div></div>`;document.body.append(m);const c=()=>m.remove();$('#no').onclick=c;$('#yes').onclick=()=>{c();fn()};m.onclick=e=>{if(e.target===m)c()};$('#no').focus()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=$('.modal');if(m)m.remove()}});
const eh=(ic,t,p,x='')=>`<div class="empty"><div class="ic" aria-hidden="true">${ic}</div><h2>${t}</h2><p class="mu">${p}</p>${x}</div>`;
const row=(w,rk)=>`<a class="row" href="#wein-${w.id}">${rk?`<span class="rk">${rk}.</span>`:''}<span class="th"${w.img?` data-id="${w.id}"`:''}></span><span class="rb"><span class="t">${esc(ttl(w))}${w.demo?'<span class="tag">Demo</span>':''}</span><span class="s">${sub(w)||'&nbsp;'}</span><span class="s">Verkostet am ${fds(w.date)}</span></span>${w.rating==null?`<span class="badge off"><small>${Object.keys(w.scores||{}).length?Object.keys(w.scores).length+' von 6<br>bewertet':'noch<br>offen'}</small></span>`:`<span class="badge"><b>${fmt(w.rating)}</b><small>/10</small></span>`}</a>`;
function rEmpty(ic,t,p){app.innerHTML=eh(ic,t,p,'<div class="stack"><a class="btn" href="#neu">Ersten Wein hinzufügen</a><button class="btn ghost" id="dm">Demo-Daten laden</button></div>');
$('#dm').onclick=()=>{wines=DEMO.map(({s,g,...d},n)=>{const sc=Object.fromEntries(CATS.map(([k],i)=>[k,s[i]]));return{...d,wtype:n===1?'Rotwein':'Weißwein',color:['Strohgelb','Rubinrot','Goldgelb','Grüngelb'][n],id:uid(),demo:true,scores:sc,rating:sum(sc)/6,cnotes:{geruch:g}}});save();toast('Demo-Daten geladen');route()}}
function rList(){
if(!wines.length)return rEmpty('🍷','Noch keine Weine','Trage deinen ersten Wein ein. Danach erscheinen hier Liste und Ranking.');
const gs=grapes();if(F.grape&&!gs.some(g=>g[0]===F.grape))F.grape='';
app.innerHTML=`<h1>Meine Weine</h1><p class="mu" id="cnt"></p>
<label for="q">Suche</label><input type="search" id="q" placeholder="Weingut, Rebsorte, Region …" value="${esc(F.q)}">
<div class="two"><label>Rebsorte<select id="fg"><option value="">Alle</option>${gs.map(([k,l])=>`<option value="${esc(k)}"${F.grape===k?' selected':''}>${esc(l)}</option>`).join('')}</select></label>
<label>Weinnote<select id="fm">${[0,5,6,7,8,9].map(n=>`<option value="${n}"${F.min===n?' selected':''}>${n?'ab Note '+n:'Alle'}</option>`).join('')}</select></label></div>
<label>Sortierung<select id="fs">${Object.entries(SL).map(([k,l])=>`<option value="${k}"${F.sort===k?' selected':''}>${l}</option>`).join('')}</select></label>
<div id="res"></div>`;
$('#q').oninput=e=>{F.q=e.target.value;paint()};$('#fg').onchange=e=>{F.grape=e.target.value;paint()};
$('#fm').onchange=e=>{F.min=+e.target.value;paint()};$('#fs').onchange=e=>{F.sort=e.target.value;paint()};paint()}
function paint(){const l=filtered();
$('#cnt').textContent=(l.length===wines.length?`${l.length} ${l.length===1?'Wein':'Weine'}`:`${l.length} von ${wines.length} Weinen`)+'. Weinnote: 1–10.';
$('#res').innerHTML=l.length?`<div class="list">${l.map(w=>row(w)).join('')}</div>`+(wines.some(w=>w.demo)?'<button class="btn ghost" id="rd">Demo-Daten entfernen</button>':''):eh('🔍','Keine Treffer','Mit diesen Filtern wurde kein Wein gefunden.','<button class="btn ghost" id="rf">Filter zurücksetzen</button>');
thumbs();const rf=$('#rf');if(rf)rf.onclick=()=>{Object.assign(F,{q:'',min:0,grape:''});rList()};
const rd=$('#rd');if(rd)rd.onclick=()=>ask('Demo-Daten entfernen?','Alle als Demo gekennzeichneten Einträge werden gelöscht. Deine eigenen Weine bleiben erhalten.','Entfernen',()=>{wines=wines.filter(w=>!w.demo);save();toast('Demo-Daten entfernt');route()})}
function rRank(){
if(!wines.length)return rEmpty('🏆','Noch kein Ranking','Sobald du Weine bewertest, erscheint hier dein Favorit.');
const R=ranked();if(!R.length)return app.innerHTML='<h1>Ranking</h1>'+seg('r')+eh('🏆','Noch kein bewerteter Wein','Sobald ein Wein Punkte bekommt, erscheint hier dein Favorit.','<a class="btn" href="#liste">Zu meinen Weinen</a>');
const top=R.filter(x=>x.r===1),rest=R.filter(x=>x.r>1);
app.innerHTML=`<h1>Ranking</h1>${seg('r')}<p class="mu">Sortiert nach der errechneten Weinnote (Punkte geteilt durch 6, Skala 1–10). Gleiche Weinnote ergibt gleichen Rang, dabei steht der zuletzt verkostete Wein zuerst.${wines.length>R.length?` ${wines.length-R.length} ${wines.length-R.length===1?'Wein ist noch nicht bewertet und steht':'Weine sind noch nicht bewertet und stehen'} nicht im Ranking.`:''}</p>
<section class="hero" aria-label="Favorit"><p>${top.length>1?'Deine Favoriten (Gleichstand)':'Dein Favorit'}</p>${top.map(({w})=>`<a class="hw" href="#wein-${w.id}"><span class="th"${w.img?` data-id="${w.id}"`:''}></span><span><b>${esc(ttl(w))}</b><small>${sub(w)}</small></span><span class="hb">${fmt(w.rating)}<small>/10</small></span></a>`).join('')}</section>
${rest.length?`<h2>Weitere Platzierungen</h2><div class="list">${rest.map(({w,r})=>row(w,r)).join('')}</div>`:''}`;thumbs()}
function rDetail(w){
const R=(ranked().find(x=>x.w.id===w.id)||{}).r,un=w.rating==null,cnt=Object.keys(w.scores||{}).length,P=un?null:w.scores?sum(w.scores):w.rating*6,dd=(k,v)=>`<dt>${k}</dt><dd>${v?esc(v):'<span class="mu">–</span>'}</dd>`;
const hasN=Object.keys(w.cnotes||{}).length,notesOnly=hasN?`<h2>Notizen zu den Kategorien</h2>${CATS.filter(([k])=>w.cnotes[k]).map(([k,n])=>`<p class="nt"><b>${n}:</b> ${esc(w.cnotes[k])}</p>`).join('')}`:'',det=cnt?`<h2>Einzelbewertungen</h2>${un?`<p class="mu">${cnt} von 6 Kategorien bewertet.</p>`:''}${radar(w.scores)}${catList(w)}`:un?notesOnly:`<p class="warn">Noch nicht in Kategorien bewertet. Die bisherige Gesamtnote ${fmt(w.rating)} bleibt erhalten. <a href="#bearbeiten-${w.id}">Jetzt detailliert bewerten</a></p>${notesOnly}`;
app.innerHTML=`<a class="back" href="#${tab}">‹ Zurück</a>
<article class="card"><h1>${esc(ttl(w))}${w.demo?'<span class="tag">Demo</span>':''}</h1>${w.name&&w.producer?`<p class="mu">${esc(w.producer)}</p>`:''}
<div id="pic"></div>${un?`<div class="warn"><b>${cnt?`Noch nicht fertig bewertet (${cnt} von 6 Kategorien).`:'Noch nicht bewertet.'}</b> ${cnt?'Die Weinnote erscheint, sobald alle sechs Kategorien Punkte haben. Bis dahin steht der Wein nicht im Ranking.':'Dieser Wein hat noch keine Punkte und steht nicht im Ranking.'}</div><div class="act"><a class="btn" href="#bearbeiten-${w.id}">${cnt?'Weiter bewerten':'Jetzt bewerten'}</a></div>`:total(P)}
${un?'':`<p class="wn"><strong>Platz ${R}</strong> von ${ranked().length} im Ranking</p>`}
${det}
<dl>${dd('Weinart',w.wtype)}<dt>Farbton</dt><dd>${w.color?`<i class="sw" style="background:${hx(w.wtype,w.color)}"></i>${esc(w.color)}`:'<span class="mu">–</span>'}</dd>${dd('Rebsorte',w.grape)}${dd('Herkunft',w.region)}${dd('Jahrgang',w.vintage)}${dd('Verkostet am',fd(w.date))}</dl>
<h2>Verkostungsnotizen</h2><p class="nt">${w.notes?esc(w.notes):'<span class="mu">Keine Notizen.</span>'}</p></article>
<div class="act"><a class="btn" href="#bearbeiten-${w.id}">Bearbeiten</a><button class="btn danger" id="dl">Löschen</button></div>`;
if(w.img)imgGet(w.id).then(d=>{const p=$('#pic');if(p&&d)p.innerHTML=`<img class="pic" src="${d}" alt="Foto der Flasche">`}).catch(()=>{});
$('#dl').onclick=()=>ask('Wein löschen?',`„${esc(ttl(w))}“ wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.`,'Löschen',()=>{if(w.img){imgDel(w.id).catch(()=>{});imgDel('t'+w.id).catch(()=>{});TH.delete(w.id)}wines=wines.filter(x=>x.id!==w.id);save();toast('Wein gelöscht');location.hash='liste'})}
function rForm(w){
const e=!!w,v=w||{name:'',producer:'',grape:'',region:'',vintage:'',date:today(),rating:7,notes:''};
const gl=[...new Set([...GR,...grapes().map(g=>g[1])])].sort((a,b)=>a.localeCompare(b,'de'));
const sc=w&&w.scores,cn=(w&&w.cnotes)||{},legacy=!!w&&w.rating!=null&&!sc,vals=Object.fromEntries(CATS.map(([k])=>[k,sc&&sc[k]!=null?sc[k]:legacy?Math.min(10,Math.max(1,Math.round(w.rating*2)/2)):null]));
const cpk=`<div class="cp"><p class="cl" id="wtl">Weinart</p><div role="radiogroup" aria-labelledby="wtl">${Object.keys(WT).map(t=>`<label class="chip"><input type="radio" name="wt" value="${t}"${w&&w.wtype===t?' checked':''}><span>${t}</span></label>`).join('')}</div><p class="cl">Farbton (optional)</p><div id="cc" role="radiogroup" aria-label="Farbton">${cc(w&&w.wtype,w&&w.color)}</div></div>`;
const bw=`<h2>Bewertung</h2><p class="mu">Sechs Kategorien mit je 1–10 Punkten in 0,5er-Schritten (Maximum 60 Punkte, Weinnote = Punkte geteilt durch 6). Bewege einen Regler, um die Kategorie zu bewerten. Solange nicht alle sechs Punkte haben, bleibt der Wein unbewertet.</p>${legacy?`<p class="warn">Bisherige Gesamtnote ${fmt(w.rating)} übernommen: Alle Regler starten bei diesem Wert. Ändere sie, um detailliert zu bewerten.</p>`:''}<div class="card" id="live"></div>${CATS.map(([k,n])=>`<section class="card cat" id="c-${k}"><div class="ch"><label for="s-${k}">${n}</label><b id="v-${k}"></b><span class="mu">/ 10</span></div><div class="rbar" id="b-${k}"></div>${k==='farbe'?cpk:''}${k==='klarheit'?'<p class="kd" id="kd"></p>':''}<p class="uh">Noch nicht bewertet. Bewege den Regler oder tippe darauf, um Punkte zu vergeben.</p><input type="range" id="s-${k}" ${k==='klarheit'?`min="0" max="2" step="1" value="${KI(vals[k]==null?5:vals[k])}"`:`min="1" max="10" step="0.5" value="${vals[k]==null?5.5:vals[k]}"`}>${k==='klarheit'?'<div class="tk" aria-hidden="true"><span>1 trüb</span><span>5 leichte Trübung</span><span>10 klar</span></div>':''}<textarea id="n-${k}" class="cn" placeholder="Notiz zu ${n} (optional)" aria-label="Notiz zu ${n}">${esc(cn[k]||'')}</textarea></section>`).join('')}<button type="button" class="btn ghost" id="rtg2">Alle Regler zurücksetzen</button><p class="mu">Die Notizen bleiben dabei erhalten.</p>`;
const T=(id,l,val,x='')=>`<label for="${id}">${l}</label><input id="${id}" value="${esc(val)}" autocomplete="off" aria-describedby="e-${id}" ${x}><span class="err" id="e-${id}"></span>`;
app.innerHTML=`<h1>${e?'Wein bearbeiten':'Wein hinzufügen'}</h1><p class="mu">Der Titel entsteht automatisch aus Weingut, Rebsorte und Jahrgang. * Pflichtfeld, alles andere ist optional.</p>
<form id="f" novalidate><h2>Foto der Flasche</h2><div id="pv"></div><div class="act"><button type="button" class="btn ghost" id="pcam">Foto aufnehmen</button><button type="button" class="btn ghost" id="pgal">Aus Galerie</button></div><input type="file" accept="image/*" capture="environment" id="fcam" class="fh"><input type="file" accept="image/*" id="fgal" class="fh"><span class="err" id="e-pic"></span>${T('producer','Weingut / Produzent',v.producer)}${T('grape','Rebsorte',v.grape,'list="gl"')}<datalist id="gl">${gl.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>
${T('region','Herkunft / Region',v.region)}${T('vintage','Jahrgang',v.vintage,'inputmode="numeric" maxlength="4" placeholder="z. B. 2021"')}${T('date','Verkostet am *',v.date,'type="date" max="'+today()+'"')}
${bw}
<label for="notes">Verkostungsnotizen</label><textarea id="notes" placeholder="Farbe, Duft, Geschmack, Abgang …">${esc(v.notes)}</textarea>
<div class="act"><a class="btn ghost" href="#${e?'wein-'+w.id:tab}">Abbrechen</a><button class="btn" type="submit">Speichern</button></div></form><div class="mini" id="mini"></div>`;
let pic,old;const pvr=()=>{const s=pic===undefined?old:pic;$('#pv').innerHTML=s?`<img class="pic" src="${s}" alt="Foto der Flasche"><button type="button" class="btn danger" id="prm">Foto entfernen</button>`:'<p class="mu">Noch kein Foto.</p>';const b=$('#prm');if(b)b.onclick=()=>{pic=null;pvr()}};
const take=async f=>{if(!f)return;$('#e-pic').textContent='';try{pic=await shrink(f);pvr()}catch(x){$('#e-pic').textContent='Das Bild konnte nicht gelesen werden.'}};
[['fcam','pcam'],['fgal','pgal']].forEach(([a,b])=>{$('#'+b).onclick=()=>$('#'+a).click();$('#'+a).onchange=e=>{take(e.target.files[0]);e.target.value=''}});
$('#pcam').onclick=async()=>{const r=await cam();if(r===false){$('#e-pic').textContent='Die Live-Kamera ist hier nicht freigegeben, deshalb öffnet sich die Dateiauswahl. Tipp: Die Seite direkt im Handy-Browser öffnen.';$('#fcam').click()}else if(r){pic=r;pvr()}};
pvr();if(w&&w.img)imgGet(w.id).then(d=>{old=d;pvr()}).catch(()=>{});
let dirty=false;
const setV=(k,el)=>{vals[k]=k==='klarheit'?KL[+el.value]:+el.value;dirty=true;upd(vals)};
$('#f').addEventListener('input',e=>{const t=e.target;if(t.type==='range')setV(t.id.slice(2),t)});
CATS.forEach(([k])=>{const el=$('#s-'+k);el.addEventListener('pointerup',()=>{if(vals[k]==null)setV(k,el)});el.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&vals[k]==null){e.preventDefault();setV(k,el)}})});
$('#rtg2').onclick=()=>{CATS.forEach(([k])=>{vals[k]=null;$('#s-'+k).value=k==='klarheit'?1:5.5});dirty=true;upd(vals)};
$('#f').addEventListener('change',e=>{if(e.target.name==='wt')$('#cc').innerHTML=cc(e.target.value,'')});upd(vals);
$('#f').onsubmit=async ev=>{ev.preventDefault();
const g=i=>$('#'+i).value.trim(),er={},vt=g('vintage'),dt=g('date');

if(vt&&(!/^\d{4}$/.test(vt)||+vt<1900||+vt>new Date().getFullYear()))er.vintage='Bitte einen vierstelligen Jahrgang zwischen 1900 und heute eingeben.';
if(!dt||dt>today())er.date='Bitte ein Datum bis heute wählen.';
['vintage','date'].forEach(i=>{$('#e-'+i).textContent=er[i]||'';$('#'+i).setAttribute('aria-invalid',!!er[i])});
const bad=Object.keys(er)[0];if(bad){$('#'+bad).focus();return}
const cn2={},ck=n=>($('input[name='+n+']:checked')||{}).value||'',wt=ck('wt'),cl=ck('col');CATS.forEach(([k])=>{const t=g('n-'+k);if(t)cn2[k]=t});
const full=CATS.every(([k])=>vals[k]!=null),keep=legacy&&!dirty,sc2=Object.fromEntries(CATS.filter(([k])=>vals[k]!=null).map(([k])=>[k,vals[k]]));
const o={id:e?w.id:uid(),name:e&&w.name?w.name:'',producer:g('producer'),grape:g('grape'),region:g('region'),vintage:vt?+vt:'',date:dt,rating:keep?w.rating:full?sum(vals)/6:null,notes:g('notes'),wtype:wt,color:cl,img:!!(e&&w.img),...(!keep&&Object.keys(sc2).length?{scores:sc2}:{}),...(Object.keys(cn2).length?{cnotes:cn2}:{})};
let fail=false;if(pic!==undefined){$('#f button[type=submit]').disabled=true;try{if(pic)await imgPut(o.id,pic);else await imgDel(o.id);TH.delete(o.id);imgDel('t'+o.id).catch(()=>{});o.img=!!pic}catch(x){fail=true;o.img=pic===null?false:!!(e&&w.img)}}
wines=e?wines.map(x=>x.id===o.id?o:x):[...wines,o];save();toast(fail?'Wein gespeichert, das Foto aber nicht.':'Wein gespeichert');location.hash='wein-'+o.id}}
/* ===== Erweiterungen der App-Version: Dashboard, Einstellungen, Sicherung, Installation ===== */
const VERSION='1.0.0',THEME_KEY='weintagebuch-theme';
const IOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let dip=null,ready=false;
const seg=a=>`<div class="act seg"><a class="btn${a==='r'?'':' ghost'}" href="#ranking"${a==='r'?' aria-current="page"':''}>Ranking</a><a class="btn${a==='d'?'':' ghost'}" href="#dashboard"${a==='d'?' aria-current="page"':''}>Dashboard</a></div>`;
const cnt=n=>`${n} ${n===1?'Wein':'Weine'}`;
const avgOf=a=>a.reduce((x,y)=>x+y,0)/a.length;
const sbar=(name,val,txt,sub,w)=>`<div class="st"><div class="sh"><span>${name}${sub?` <small>${sub}</small>`:''}</span><b>${txt}</b></div><div class="rbar">${w!=null?`<i style="width:${w}%;background:var(--ac)"></i>`:val==null?'':fill(val)}</div></div>`;
function groupBy(key){const m=new Map();wines.forEach(w=>{const g=String(w[key]||'').trim();if(!g)return;const k=g.toLowerCase();let o=m.get(k);if(!o){o={name:g,n:0,rs:[]};m.set(k,o)}o.n++;if(w.rating!=null)o.rs.push(w.rating)});return[...m.values()]}

/* ---------- Dashboard ---------- */
function rDash(){
if(!wines.length)return rEmpty('📊','Noch keine Daten','Trage deine ersten Weine ein. Danach erscheinen hier deine Statistiken.');
const R=ranked(),n=wines.length,nr=R.length,avg=nr?avgOf(R.map(x=>x.w.rating)):0,top=R.filter(x=>x.r===1);
const last=[...wines].sort(S['d-']).slice(0,5);
const freq=[...groupBy('grape')].sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name,'de')).slice(0,6),fm=freq.length?freq[0].n:1;
const byAvg=o=>o.filter(x=>x.rs.length).map(x=>({...x,a:avgOf(x.rs)})).sort((a,b)=>b.a-a.a||a.name.localeCompare(b.name,'de')).slice(0,8);
const ag=byAvg(groupBy('grape')),ar=byAvg(groupBy('region'));
const FS=wines.filter(w=>w.scores&&CATS.every(([k])=>w.scores[k]!=null)),ca=FS.length?Object.fromEntries(CATS.map(([k])=>[k,avgOf(FS.map(w=>w.scores[k]))])):null;
const ord=ca?CATS.map(([k,l])=>[k,l,ca[k]]).sort((a,b)=>b[2]-a[2]):[];
const BK=[['herausragend','ab 9'],['sehr gut','8 bis unter 9'],['gut','6,5 bis unter 8'],['durchschnittlich','5 bis unter 6,5'],['schwach','3 bis unter 5'],['mangelhaft','unter 3']];
const bc=BK.map(([l])=>R.filter(x=>lab(x.w.rating)===l).length),bm=Math.max(1,...bc);
const types=Object.keys(WT).map(t=>{const ws=wines.filter(w=>w.wtype===t);if(!ws.length)return'';const rs=ws.filter(w=>w.rating!=null).map(w=>w.rating);return sbar(t,rs.length?avgOf(rs):null,rs.length?fmt(avgOf(rs)):'–',cnt(ws.length))}).join('');
const hw=w=>`<a class="hw" href="#wein-${w.id}"><span class="th"${w.img?` data-id="${w.id}"`:''}></span><span><b>${esc(ttl(w))}</b><small>${sub(w)}</small></span><span class="hb">${fmt(w.rating)}<small>/10</small></span></a>`;
const grp=(items,empty)=>items.length?items.join(''):`<p class="mu">${empty}</p>`;
app.innerHTML=`<h1>Dashboard</h1>${seg('d')}
<div class="two"><div class="card"><p class="mu">Verkostete Weine</p><div class="big"><b>${n}</b></div><p class="sf">${nr} bewertet${n>nr?`, ${n-nr} noch offen`:''}</p></div>
<div class="card"><p class="mu">Ø Weinnote</p><div class="big"><b>${nr?fmt(avg):'–'}</b>${nr?'<span class="mu" style="white-space:nowrap">/10</span>':''}</div><div class="rbar" style="margin-top:8px">${nr?fill(avg):''}</div><p class="sf">${nr?lab(avg):'noch keine Bewertung'}</p></div></div>
${nr?`<section class="hero" aria-label="Bestbewerteter Wein"><p>${top.length>1?'Bisher bestbewertete Weine (Gleichstand)':'Bisher bestbewerteter Wein'}</p>${top.map(({w})=>hw(w)).join('')}</section>`:`<h2 class="sg">Bisher bestbewerteter Wein</h2><div class="card"><p class="mu">Sobald ein Wein alle sechs Kategorien hat, erscheint er hier.</p></div>`}
<h2>Zuletzt verkostet</h2><div class="list">${last.map(w=>row(w)).join('')}</div>
<h2 class="sg">Häufigste Rebsorten</h2><div class="card">${grp(freq.map(o=>sbar(esc(o.name),null,o.n+'×',null,o.n*100/fm)),'Noch keine Rebsorte angegeben.')}</div>
<h2 class="sg">Ø Weinnote nach Rebsorte</h2><div class="card">${grp(ag.map(o=>sbar(esc(o.name),o.a,fmt(o.a),cnt(o.rs.length))),'Sobald Weine mit Rebsorte bewertet sind, erscheint hier der Durchschnitt.')}</div>
<h2 class="sg">Ø Weinnote nach Weinregion</h2><div class="card">${grp(ar.map(o=>sbar(esc(o.name),o.a,fmt(o.a),cnt(o.rs.length))),'Sobald Weine mit Region bewertet sind, erscheint hier der Durchschnitt.')}</div>
<h2 class="sg">Persönliche Bewertungsstatistik</h2>
<div class="card"><h2 style="margin-top:0">Ø je Kategorie</h2>${ca?`${radar(ca)}${CATS.map(([k,l])=>sbar(l,ca[k],fmt(ca[k]))).join('')}<p class="sf">Grundlage: ${cnt(FS.length)} mit allen sechs Einzelbewertungen. ${ord.length>1&&ord[0][2]!==ord[ord.length-1][2]?`Am höchsten bewertest du ${ord[0][1]} (${fmt(ord[0][2])}), am kritischsten ${ord[ord.length-1][1]} (${fmt(ord[ord.length-1][2])}).`:''}</p>`:'<p class="mu">Sobald ein Wein in allen sechs Kategorien bewertet ist, erscheint hier dein Durchschnitt.</p>'}</div>
<div class="card"><h2 style="margin-top:0">Verteilung der Weinnoten</h2>${nr?BK.map(([l,r],i)=>sbar(l,null,String(bc[i]),r,bc[i]*100/bm)).join(''):'<p class="mu">Noch keine bewerteten Weine.</p>'}</div>
${nr?`<div class="card"><h2 style="margin-top:0">Höchste und niedrigste Note</h2>${[['Höchste Weinnote',R[0].w],['Niedrigste Weinnote',R[R.length-1].w]].map(([l,w])=>`<div class="st"><div class="sh"><span>${l}</span><b>${fmt(w.rating)}</b></div><p class="sf"><a href="#wein-${w.id}">${esc(ttl(w))}</a></p></div>`).join('')}</div>`:''}
${types?`<div class="card"><h2 style="margin-top:0">Nach Weinart</h2>${types}</div>`:''}`;
thumbs()}

/* ---------- Dateien speichern (Download oder Teilen-Menü) ---------- */
async function saveFile(blob,name){
if(IOS&&navigator.canShare){try{const f=new File([blob],name,{type:blob.type});if(navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return true}}catch(e){if(e&&e.name==='AbortError')return false}}
const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return true}

/* ---------- Sicherung (JSON inklusive Fotos) ---------- */
const getMeta=async k=>{if(useLS)return localStorage.getItem('weintagebuch-meta-'+k);try{return await idbRun('readonly',s=>s.get(k),'meta')}catch(e){return null}};
const setMeta=async(k,v)=>{if(useLS){try{localStorage.setItem('weintagebuch-meta-'+k,v)}catch(e){}return}try{await idbRun('readwrite',s=>s.put(v,k),'meta')}catch(e){}};
function bkInfo(){const el=$('#bk');if(!el)return;getMeta('lastBackup').then(t=>{const e=$('#bk');if(e)e.textContent=t?'Letzte Sicherung: '+new Date(+t).toLocaleDateString('de-DE'):'Noch keine Sicherung erstellt.'})}
async function doBackup(){const b=$('#bj');if(b)b.disabled=true;
try{const photos={};for(const w of wines){if(w.img){const d=await imgGet(w.id).catch(()=>null);if(d)photos[w.id]=d}}
const blob=new Blob([JSON.stringify({app:'Weintagebuch',format:1,version:VERSION,exportedAt:new Date().toISOString(),wines,photos})],{type:'application/json'});
if(await saveFile(blob,`Weintagebuch-Sicherung-${today()}.json`)){await setMeta('lastBackup',Date.now());toast('Sicherung erstellt');bkInfo()}}
catch(e){toast('Die Sicherung konnte nicht erstellt werden.')}
if(b)b.disabled=false}

/* ---------- CSV-Export ---------- */
function doCsv(){
const H=['Titel','Weingut','Rebsorte','Region','Jahrgang','Verkostet am','Weinart','Farbton','Farbe','Klarheit','Geruch','Geschmack','Harmonie','Gesamtnote','Punkte (von 60)','Prozent','Weinnote (1-10)','Notizen','Notiz Farbe','Notiz Klarheit','Notiz Geruch','Notiz Geschmack','Notiz Harmonie','Notiz Gesamtnote','Foto'];
const q=v=>{let s=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[";\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const n=v=>v==null?'':fmt(v);
const rows=[...wines].sort(S['d-']).map(w=>{const s=w.scores||{},c=w.cnotes||{},p=w.rating==null?null:w.rating*6;
return[q(ttl(w)),q(w.producer),q(w.grape),q(w.region),w.vintage||'',w.date.split('-').reverse().join('.'),q(w.wtype),q(w.color),...CATS.map(([k])=>n(s[k])),p==null?'':fmt(p),p==null?'':pc(p),n(w.rating),q(w.notes),...CATS.map(([k])=>q(c[k])),w.img?'ja':'nein'].join(';')});
const blob=new Blob(['\uFEFF'+[H.join(';'),...rows].join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
saveFile(blob,`Weintagebuch-Tabelle-${today()}.csv`).then(ok=>{if(ok)toast('Tabelle exportiert')})}

/* ---------- Wiederherstellung (alles wird geprüft, nichts wird blind übernommen) ---------- */
const lim=(v,lo,hi)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi?v:null;
const txt=(v,m)=>typeof v==='string'?v.slice(0,m):'';
const PHOTO=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
function cleanWine(x){
if(!x||typeof x!=='object')return null;
const date=typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&!isNaN(new Date(x.date))?x.date:null;if(!date)return null;
const w={id:'',name:txt(x.name,200),producer:txt(x.producer,200),grape:txt(x.grape,100),region:txt(x.region,100),vintage:Number.isInteger(x.vintage)&&x.vintage>=1900&&x.vintage<=2100?x.vintage:'',date,notes:txt(x.notes,5000),wtype:WT[x.wtype]?x.wtype:'',color:'',rating:lim(x.rating,1,10),img:false};
if(w.wtype&&typeof x.color==='string'&&hx(w.wtype,x.color))w.color=x.color;
if(x.scores&&typeof x.scores==='object'){const s={};CATS.forEach(([k])=>{const v=lim(x.scores[k],1,10);if(v!=null)s[k]=v});if(Object.keys(s).length)w.scores=s}
if(x.cnotes&&typeof x.cnotes==='object'){const c={};CATS.forEach(([k])=>{const t=txt(x.cnotes[k],2000);if(t)c[k]=t});if(Object.keys(c).length)w.cnotes=c}
if(w.scores)w.rating=Object.keys(w.scores).length===6?sum(w.scores)/6:null;
if(x.demo===true)w.demo=true;
return w}
function parseBackup(d){
if(!d||typeof d!=='object'||d.app!=='Weintagebuch'||!Array.isArray(d.wines))return null;
const P=d.photos&&typeof d.photos==='object'&&!Array.isArray(d.photos)?d.photos:{},used=new Set(),list=[],photos={};let skipped=0;
for(const x of d.wines){const w=cleanWine(x);if(!w){skipped++;continue}
const oid=typeof x.id==='string'?x.id:'';w.id=/^[A-Za-z0-9]{1,40}$/.test(oid)&&!used.has(oid)?oid:uid();used.add(w.id);
if(oid&&Object.prototype.hasOwnProperty.call(P,oid)){const p=P[oid];if(typeof p==='string'&&p.length<4*1024*1024&&PHOTO.test(p)){photos[w.id]=p;w.img=true}}
list.push(w)}
return{wines:list,photos,skipped}}
function choose(title,html,buttons){
const m=document.createElement('div');m.className='modal';m.innerHTML=`<div role="alertdialog" aria-modal="true" aria-label="${title}"><h2>${title}</h2>${html}<div class="col" id="mb"></div></div>`;document.body.append(m);
const box=m.querySelector('#mb'),c=()=>m.remove();
buttons.forEach(b=>{const e=document.createElement('button');e.type='button';e.className='btn '+(b.cls||'');e.textContent=b.label;e.onclick=()=>{c();if(b.fn)b.fn()};box.append(e)});
m.onclick=ev=>{if(ev.target===m)c()};box.lastChild.focus()}
async function restoreFile(f){
let d;try{d=JSON.parse(await f.text())}catch(e){return toast('Diese Datei ist keine gültige Sicherung.')}
const r=parseBackup(d);if(!r)return toast('Das ist keine Weintagebuch-Sicherung.');if(!r.wines.length)return toast('In dieser Datei wurden keine Weine gefunden.');
const ph=Object.keys(r.photos).length;
choose('Sicherung wiederherstellen',`<p>Die Datei enthält ${cnt(r.wines.length)} und ${ph} ${ph===1?'Foto':'Fotos'}.${r.skipped?` ${r.skipped} ungültige ${r.skipped===1?'Eintrag wird':'Einträge werden'} übersprungen.`:''}</p><p class="mu">Zusammenführen behält deine vorhandenen Weine und ergänzt oder aktualisiert sie mit der Sicherung. Ersetzen löscht zuerst alle Weine auf diesem Gerät.</p>`,
[{label:'Zusammenführen',fn:()=>applyRestore(r,'merge')},{label:'Alles ersetzen',cls:'danger',fn:()=>applyRestore(r,'replace')},{label:'Abbrechen',cls:'ghost'}])}
async function applyRestore(r,mode){
try{if(mode==='replace'){for(const w of wines){if(w.img){await imgDel(w.id).catch(()=>{});await imgDel('t'+w.id).catch(()=>{})}}wines=[];TH.clear()}
const by=new Map(wines.map(w=>[w.id,w]));
for(const w of r.wines){const old=by.get(w.id);
if(r.photos[w.id]){await imgPut(w.id,r.photos[w.id]);await imgDel('t'+w.id).catch(()=>{});TH.delete(w.id);w.img=true}else if(old&&old.img)w.img=true;
by.set(w.id,w)}
wines=[...by.values()];await save();toast(`${cnt(r.wines.length)} wiederhergestellt`);route()}
catch(e){toast('Die Wiederherstellung ist fehlgeschlagen.')}}

/* ---------- Alle Daten löschen ---------- */
function wipe(){ask('Alle Daten löschen?','Alle Weine, Bewertungen, Notizen und Fotos werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen. Erstelle vorher eine Sicherung.','Alles löschen',async()=>{
try{await idbRun('readwrite',s=>s.clear(),'i')}catch(e){}
try{localStorage.removeItem(KEY)}catch(e){}
wines=[];TH.clear();Object.assign(F,{q:'',min:0,grape:''});await save();toast('Alle Daten gelöscht');location.hash='liste'})}

/* ---------- Farbmodus ---------- */
function applyTheme(t){const r=document.documentElement;if(t==='light'||t==='dark')r.setAttribute('data-theme',t);else r.removeAttribute('data-theme');
document.querySelectorAll('meta[name=theme-color]').forEach(m=>m.remove());
const add=(c,media)=>{const m=document.createElement('meta');m.name='theme-color';m.content=c;if(media)m.media=media;document.head.append(m)};
if(t==='light')add('#eef1e8');else if(t==='dark')add('#1b0f14');else{add('#eef1e8','(prefers-color-scheme: light)');add('#1b0f14','(prefers-color-scheme: dark)')}}
function setTheme(t){try{if(t==='light'||t==='dark')localStorage.setItem(THEME_KEY,t);else localStorage.removeItem(THEME_KEY)}catch(e){}applyTheme(t)}

/* ---------- Einstellungen ---------- */
function instUI(){const el=$('#inst');if(!el)return;const done=isApp();
el.innerHTML=(done?'<p><b>Die App ist installiert.</b> Du nutzt sie gerade als eigenständige App.</p>':`<p>Installiere das Weintagebuch auf deinem Startbildschirm. Dann öffnet es sich wie eine normale App ohne Browserleiste und funktioniert auch ohne Internet.</p>${dip?'<div class="col"><button type="button" class="btn" id="bi">Auf Startbildschirm installieren</button></div>':''}`)+
`<details${IOS&&!done?' open':''}><summary>iPhone und iPad (Safari)</summary><ol><li>Öffne die Adresse der App in <b>Safari</b>.</li><li>Tippe auf das Teilen-Symbol (Quadrat mit Pfeil nach oben). Auf dem iPhone ist es unten, auf dem iPad oben rechts.</li><li>Scrolle in der Liste und tippe auf <b>Zum Home-Bildschirm</b>.</li><li>Lass den Namen „Weintagebuch“ stehen und tippe auf <b>Hinzufügen</b>.</li><li>Öffne die App ab jetzt über das neue Symbol auf dem Home-Bildschirm.</li></ol><p class="sf">Wichtig: Die installierte App hat einen eigenen Speicher, getrennt von Safari. Trage Weine deshalb erst in der installierten App ein oder stelle dort deine Sicherung wieder her.</p></details>`+
`<details${!IOS&&!done?' open':''}><summary>Android (Chrome)</summary><ol><li>Öffne die Adresse der App in <b>Chrome</b>.</li><li>Tippe oben rechts auf das Menü (drei Punkte).</li><li>Tippe auf <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b>.</li><li>Bestätige mit <b>Installieren</b>.</li><li>Öffne die App ab jetzt über das neue Symbol auf dem Startbildschirm.</li></ol></details>`;
const b=$('#bi');if(b)b.onclick=async()=>{try{dip.prompt();await dip.userChoice}catch(e){}dip=null;instUI()}}
async function stoUI(){const el=$('#sto');if(!el)return;
const est=navigator.storage&&navigator.storage.estimate?await navigator.storage.estimate().catch(()=>null):null;
const per=navigator.storage&&navigator.storage.persisted?await navigator.storage.persisted().catch(()=>null):null;
const ph=wines.filter(w=>w.img).length,sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);
if(!el.isConnected)return;
el.innerHTML=`<dl><dt>Weine</dt><dd>${wines.length}</dd><dt>Fotos</dt><dd>${ph}</dd>${est&&est.usage!=null?`<dt>Belegt</dt><dd>${fmt(est.usage/1048576)} MB</dd>`:''}<dt>Speicher</dt><dd>${per===true?'dauerhaft geschützt':per===false?'nicht geschützt':'unbekannt'}</dd><dt>Offline</dt><dd>${sw?'bereit':'noch nicht eingerichtet'}</dd></dl>${sw?'':'<p class="sf">Der Offline-Betrieb wird eingerichtet, sobald die App einmal mit Internet von ihrer Webadresse geöffnet wurde.</p>'}${per===false?'<p class="sf">Ohne Schutz kann das Gerät den Speicher bei Platzmangel leeren. Eine Sicherung bleibt trotzdem wichtig.</p><div class="col"><button type="button" class="btn ghost" id="bp">Dauerhaften Speicher anfordern</button></div>':''}`;
const b=$('#bp');if(b)b.onclick=async()=>{const ok=await navigator.storage.persist().catch(()=>false);toast(ok?'Speicher ist jetzt dauerhaft geschützt.':'Der Browser hat das nicht erlaubt.');stoUI()}}
function rSet(){
let th='auto';try{th=localStorage.getItem(THEME_KEY)||'auto'}catch(e){}
app.innerHTML=`<h1>Einstellungen</h1>
<h2>Datensicherung</h2><div class="card"><p class="warn"><b>Wichtig:</b> Alle Weine, Bewertungen, Notizen und Fotos liegen nur auf diesem Gerät. Wenn du Browser- oder App-Daten löschst, die App entfernst oder das Gerät wechselst, gehen sie verloren. Erstelle darum regelmäßig eine Sicherung.</p>
<p class="mu" id="bk">Letzte Sicherung: …</p>
<div class="col"><button type="button" class="btn" id="bj">Sicherung erstellen (JSON mit Fotos)</button><button type="button" class="btn ghost" id="br">Aus Sicherung wiederherstellen</button><button type="button" class="btn ghost" id="bc">Tabelle exportieren (CSV)</button></div>
<input type="file" id="bf" class="fh" accept=".json,application/json" aria-label="Sicherungsdatei auswählen">
<p class="sf">Weine aus einer früheren Version übernimmst du so: Erstelle in der alten Version unter Einstellungen eine Sicherung und wähle hier „Aus Sicherung wiederherstellen“.</p></div>
<h2 class="sg">App installieren</h2><div class="card" id="inst"></div>
<h2 class="sg">Darstellung</h2><div class="card"><label for="th" style="margin-top:0">Farbmodus</label><select id="th"><option value="auto">Automatisch (wie das Gerät)</option><option value="light">Hell</option><option value="dark">Dunkel</option></select></div>
<h2 class="sg">Speicher und Offline-Betrieb</h2><div class="card" id="sto"><p class="mu">Wird geladen …</p></div>
<h2 class="sg">Alle Daten löschen</h2><div class="card"><p>Entfernt alle Weine, Bewertungen, Notizen und Fotos von diesem Gerät.</p><div class="col"><button type="button" class="btn danger" id="bd">Alle Daten löschen</button></div></div>
<h2 class="sg">Über die App</h2><div class="card"><p>Weintagebuch, Version ${VERSION}.</p><p class="sf">Kein Konto nötig. Alle Daten bleiben auf deinem Gerät und werden nicht ins Internet gesendet.</p></div>`;
$('#th').value=th;$('#th').onchange=e=>setTheme(e.target.value);
$('#bj').onclick=doBackup;$('#bc').onclick=doCsv;$('#br').onclick=()=>$('#bf').click();
$('#bf').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)restoreFile(f)};
$('#bd').onclick=wipe;bkInfo();instUI();stoUI()}

function route(){
if(!ready)return;
const h=location.hash.slice(1),i=h.indexOf('-'),k=i<0?h:h.slice(0,i),w=wines.find(x=>x.id===h.slice(i+1));
const v=k==='ranking'||k==='neu'||k==='dashboard'||k==='einstellungen'?k:(k==='wein'||k==='bearbeiten')&&w?k:'liste';
if(v==='liste'||v==='ranking'||v==='dashboard')tab=v;
const cur=v==='ranking'||v==='dashboard'?'ranking':v==='neu'||v==='einstellungen'?v:'liste';
document.querySelectorAll('nav a').forEach(a=>a.dataset.v===cur?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
({liste:rList,ranking:rRank,dashboard:rDash,einstellungen:rSet,neu:()=>rForm(),wein:()=>rDetail(w),bearbeiten:()=>rForm(w)})[v]();
if(mem)app.insertAdjacentHTML('afterbegin','<p class="warn">Hinweis: Der Browser erlaubt hier kein dauerhaftes Speichern. Einträge gehen beim Schließen verloren.</p>');
scrollTo(0,0)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;instUI()});
addEventListener('appinstalled',()=>{dip=null;toast('App installiert');instUI()});
addEventListener('hashchange',route);
(async()=>{
try{const t=localStorage.getItem(THEME_KEY);if(t==='light'||t==='dark')applyTheme(t)}catch(e){}
await load();ready=true;route();
const sp=$('#splash');if(sp){sp.classList.add('off');setTimeout(()=>sp.remove(),300)}
try{if(isApp()&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}
try{if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').then(()=>{if(location.hash==='#einstellungen')stoUI()},()=>{})}catch(e){}
})();
