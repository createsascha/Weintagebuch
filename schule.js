/* ===== Weintagebuch: Schulmodus (gemeinsame Verkostungen). Wird erst geladen, wenn „Schule“ geöffnet wird. =====
   Die normale App bleibt davon unberührt und funktioniert weiter komplett offline. */
(()=>{
'use strict';
const LSA='weintagebuch-schule',LSN='weintagebuch-schule-name',LSD='weintagebuch-schule-entwurf-';
/* Laufende Verkostung: pro Tab (nur in der Vorschau, dort teilen sich alle Tabs den Speicher), sonst pro Gerät */
const st_=k=>k===LSA&&window.WTBackend&&window.WTBackend.preview?sessionStorage:localStorage;
const jget=k=>{try{return JSON.parse(st_(k).getItem(k))}catch(e){return null}};
const jset=(k,v)=>{try{if(v==null)st_(k).removeItem(k);else st_(k).setItem(k,JSON.stringify(v))}catch(e){}};
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',AZ='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',WA='abcdefghijklmnopqrstuvwxyz0123456789';
function rnd(n,al){const out=[],buf=new Uint8Array(64),lim=256-256%al.length;let i=buf.length;while(out.length<n){if(i>=buf.length){crypto.getRandomValues(buf);i=0}const b=buf[i++];if(b<lim)out.push(al[b%al.length])}return out.join('')}
const loaded={};
const lib=src=>loaded[src]||(loaded[src]=new Promise((ok,no)=>{if(window.WT_INLINE&&window.WT_INLINE.indexOf(src)>=0){ok();return}const s=document.createElement('script');s.src=src;s.onload=()=>ok();s.onerror=()=>{delete loaded[src];no(new Error('Laden fehlgeschlagen: '+src))};document.head.append(s)}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const race=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Object.assign(new Error('timeout'),{code:'timeout'})),ms))]);

/* ---------- Verbindung ---------- */
let B=null,me=null,prep=null,conn=true,connOff=null,offT=null;
function prepare(){
if(B)return Promise.resolve(B);
return prep||(prep=(async()=>{
if(!window.WTBackend){
 let cfgErr=false;try{await lib('schule-config.js?t='+Date.now())}catch(e){cfgErr=true}
 const c=window.WT_FIREBASE;
 if(!c||!c.apiKey||!c.databaseURL){const k=cfgErr?'network':'noconfig',e=new Error(k);e.code=k;throw e}
 await lib('vendor/firebase-bundle.js')}
const r=await window.WTBackend.init(window.WT_FIREBASE||{});
B=window.WTBackend;me=r.uid;
if(!connOff)connOff=B.connected(c=>{clearTimeout(offT);if(c){if(!conn){conn=true;connChanged()}}else offT=setTimeout(()=>{if(conn){conn=false;connChanged()}},2500)});
return B})().catch(e=>{prep=null;throw e}))}
const errCode=e=>String((e&&(e.code||e.message))||'');
function errText(e){const c=errCode(e).toLowerCase();
if(c==='noconfig')return'noconfig';
if(c.includes('permission'))return'Dafür fehlt die Berechtigung.';
if(c.includes('timeout')||c.includes('network')||c.includes('offline')||c.includes('fetch')||c.includes('laden'))return'Keine Verbindung zum Internet. Bitte prüfe dein WLAN oder Mobilfunknetz und versuche es erneut.';
return'Das hat nicht geklappt. Bitte versuche es noch einmal.'}

/* ---------- Zustand ---------- */
let active=false,V={n:'start'},sid=null,role=null,offs=[],ttl_='',myName='';
let S=null;                         // Leiter: kompletter Stand der Verkostung
let MT=null,LV=null,MY=null,RT={},RTo={};   // Tester: meta, live, eigener Eintrag, eigene Bewertungen
let tab='einladung',sel=null,formWid=null,SUB={},kickedMsg='',timer=null,fresh=true,drafts={};
const stop=()=>{offs.forEach(f=>{try{f()}catch(e){}});offs=[];Object.values(RTo).forEach(f=>{try{f()}catch(e){}});RTo={}};
const reset=()=>{stop();sid=null;role=null;S=null;MT=null;LV=null;MY=null;RT={};tab='einladung';sel=null;formWid=null;SUB={};kickedMsg=''};
const setActive=o=>jset(LSA,o);

/* ---------- Kleine Helfer ---------- */
const info=i=>i||{};
const wsub=i=>esc([info(i).producer,info(i).lage,info(i).grape,info(i).vintage].filter(Boolean).join(', '));
const wname=(nr,i)=>{i=info(i);const t=i.name||[i.producer,[i.grape,i.vintage].filter(Boolean).join(' ')].filter(Boolean).join(' – ');return t?`Wein ${nr}: ${t}`:`Wein ${nr}`};
const dt=t=>t?new Date(t).toLocaleDateString('de-DE'):'';
const clean=(s,n)=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const btn=(id,t,c='')=>`<button type="button" class="btn ${c}" id="${id}">${t}</button>`;
const linkBase=()=>location.href.split('#')[0];
const inviteLink=s=>linkBase()+'#schule-b-'+s;
function setupCard(){return eh('🛠️','Schulmodus noch nicht eingerichtet','Für gemeinsame Verkostungen braucht die App einmalig ein kostenloses Firebase-Projekt. Die Schritte stehen in der Anleitung (Teil „Schulmodus einrichten“). Das normale Weintagebuch funktioniert weiter wie bisher.','<div class="stack"><a class="btn ghost" href="#einstellungen">Zurück zu den Einstellungen</a></div>')}
function offlineCard(e,retry){return eh('📡','Keine Verbindung',errText(e)==='noconfig'?'':errText(e),`<div class="stack">${btn('retry','Erneut versuchen')}<a class="btn ghost" href="#einstellungen">Zurück</a></div>`)}
function connChanged(){const b=$('#cb');if(b)b.hidden=conn}
const pvBox=()=>B&&B.preview?`<p class="warn"><b>Vorschau im Chat:</b> Die Verbindung funktioniert hier nur zwischen Tabs im selben Browser. Mit mehreren Handys klappt es erst in der installierten App mit eingerichtetem Firebase.</p>`:'';
const cbOnly=()=>`<p class="warn" id="cb"${conn?' hidden':''}>Keine Verbindung. Die App verbindet sich automatisch neu. Eingaben bleiben erhalten.</p>`;
const connBox=()=>cbOnly()+pvBox();

/* ---------- Rendering-Steuerung ---------- */
function paint(){if(!active)return;clearTimeout(timer);timer=setTimeout(()=>{if(!active)return;const v=V.n;if(role==='leader'&&v==='leader')paintL();else if(role==='tester'&&v==='tester')paintT()},60)}
function go(v){V=typeof v==='string'?{n:v}:v;({start:vStart,create:vCreate,join:vJoin,scan:vScan,leader:vLeader,tester:vTester})[V.n]();scrollTo(0,0)}

/* ---------- Startseite ---------- */
async function vStart(){
const act=jget(LSA);
app.innerHTML=`<h1>Schule</h1><p class="mu">Gemeinsame Weinverkostung im Unterricht: Alle bewerten dieselben Weine, der Leiter sieht die Ergebnisse live.</p>${cbOnly()}<div id="sbody"><p class="mu">Verbindung wird hergestellt …</p></div>`;
const body=$('#sbody');
try{await race(prepare(),25000)}catch(e){if(V.n!=='start')return;if(errText(e)==='noconfig'){app.innerHTML=`<h1>Schule</h1>${setupCard()}`;return}
 body.innerHTML=`<p class="warn">${esc(errText(e))}</p><div class="col">${btn('retry','Erneut versuchen')}</div>${act?'':''}`;$('#retry').onclick=vStart;return}
if(V.n!=='start'||!active)return;
body.innerHTML=`${pvBox()}${act?`<div class="card"><p class="mu">Laufende Verkostung</p><p><b>${esc(act.title||'Verkostung')}</b><br><span class="mu">${act.role==='leader'?'Du bist Leiter':'Du bist Tester'}</span></p><div class="col">${btn('sr','Zurück zur Verkostung')}${btn('sx','Verkostung hier beenden und verlassen','ghost')}</div></div>`:''}
<div class="col">${btn('s1','Verkostung als Leiter erstellen')}${btn('s2','QR-Code scannen','ghost')}</div>
<label for="sc">Oder Sitzungscode eingeben</label><input id="sc" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="z. B. K7M2QX" inputmode="text"><span class="err" id="e-sc"></span>
<div class="col">${btn('sj','Mit Code beitreten','ghost')}</div>
<p class="sf">Wer einen QR-Code scannt oder einen Code eingibt, nimmt automatisch als Tester teil. Leiter ist nur, wer selbst eine Verkostung erstellt. Gespeichert werden nur dein Name und eine zufällige Kennung.</p>
<div id="past"></div>
<div class="col">${btn('lv','Zurück zu den Einstellungen','ghost')}</div>`;
$('#s1').onclick=()=>go('create');$('#s2').onclick=()=>go('scan');
$('#lv').onclick=()=>{location.hash='einstellungen'};
const joinCode=()=>{const c=$('#sc').value.trim().toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==6){$('#e-sc').textContent='Der Code hat 6 Zeichen.';$('#sc').setAttribute('aria-invalid','true');return}$('#e-sc').textContent='';resolveCode(c)};
$('#sj').onclick=joinCode;$('#sc').onkeydown=e=>{if(e.key==='Enter')joinCode()};
if(act){$('#sr').onclick=()=>resume(act);$('#sx').onclick=()=>ask('Verkostung verlassen?',act.role==='leader'?'Die Verkostung bleibt in „Meine Verkostungen“ erhalten. Du kannst sie später wieder öffnen.':'Du kannst jederzeit mit dem QR-Code oder dem Sitzungscode wieder beitreten. Deine abgegebenen Bewertungen bleiben gespeichert.','Verlassen',()=>{reset();setActive(null);vStart()})}
loadPast()}
async function loadPast(){
const el=$('#past');if(!el)return;
try{const L=await race(B.get('leaders/'+me),15000);if(!$('#past')||V.n!=='start')return;
 const a=Object.entries(L||{}).map(([k,v])=>({k,...v})).sort((x,y)=>(y.created||0)-(x.created||0));
 el.innerHTML=a.length?`<h2 class="sg">Meine Verkostungen</h2><div class="list">${a.map(x=>`<a class="row" href="#schule" data-s="${esc(x.k)}"><span class="th">🍷</span><span class="rb"><span class="t">${esc(x.title||'Verkostung')}</span><span class="s">${dt(x.created)}</span></span><span class="tag">${x.status==='open'?'Offen':'Beendet'}</span></a>`).join('')}</div>`:'';
 el.querySelectorAll('[data-s]').forEach(a=>a.onclick=e=>{e.preventDefault();openLeader(a.dataset.s,'')})}catch(e){}}
async function resume(a){if(a.role==='leader')openLeader(a.sid,a.title);else enterTester(a.sid,false)}

/* ---------- Beitritt über Code oder Link ---------- */
async function resolveCode(c){
try{await prepare();const s=await race(B.get('codes/'+c),15000);if(!s){toast('Diesen Code gibt es nicht (mehr).');return}go({n:'join',sid:s})}catch(e){const t=errText(e);toast(t==='noconfig'?'Der Schulmodus ist nicht eingerichtet.':t)}}
async function vJoin(){
const s=V.sid;
app.innerHTML=`<a class="back" href="#schule" id="jb">‹ Zurück</a><h1>Verkostung beitreten</h1><p class="mu" id="jm">Verbindung wird hergestellt …</p><div id="jbody"></div>`;
$('#jb').onclick=e=>{e.preventDefault();go('start')};
let meta,mine;
try{await race(prepare(),25000);meta=await race(B.get('schulen/'+s+'/meta'),15000);mine=meta?await race(B.get('schulen/'+s+'/members/'+me),15000):null}
catch(e){if(V.n!=='join')return;const t=errText(e);if(t==='noconfig'){app.innerHTML=`<h1>Schule</h1>${setupCard()}`;return}$('#jm').textContent=t;$('#jbody').innerHTML=`<div class="col">${btn('retry','Erneut versuchen')}</div>`;$('#retry').onclick=vJoin;return}
if(V.n!=='join')return;
if(!meta){$('#jm').textContent='';$('#jbody').innerHTML=eh('🔍','Verkostung nicht gefunden','Der Link oder Code gehört zu keiner Verkostung. Bitte frage den Leiter nach einem neuen QR-Code.','<div class="stack"><a class="btn ghost" href="#schule" id="jx">Zur Startseite</a></div>');$('#jx').onclick=e=>{e.preventDefault();go('start')};return}
if(mine){enterTester(s,false,meta);return}
$('#jm').textContent='';
if(meta.status!=='open'){$('#jbody').innerHTML=eh('🔒','Verkostung beendet',`„${esc(meta.title)}“ ist bereits abgeschlossen.`,'<div class="stack"><a class="btn ghost" href="#schule" id="jx">Zur Startseite</a></div>');$('#jx').onclick=e=>{e.preventDefault();go('start')};return}
if(meta.joinOpen!==true){$('#jbody').innerHTML=eh('🔒','Beitritt geschlossen','Der Leiter hat die Verkostung für weitere Teilnehmer geschlossen. Bitte frage den Leiter, ob er sie wieder öffnet.','<div class="stack"><a class="btn ghost" href="#schule" id="jx">Zur Startseite</a></div>');$('#jx').onclick=e=>{e.preventDefault();go('start')};return}
const kicked=await B.get('schulen/'+s+'/kicked/'+me).catch(()=>null);
if(kicked){$('#jbody').innerHTML=eh('🚫','Nicht möglich','Der Leiter hat dich aus dieser Verkostung entfernt.','<div class="stack"><a class="btn ghost" href="#schule" id="jx">Zur Startseite</a></div>');$('#jx').onclick=e=>{e.preventDefault();go('start')};return}
$('#jbody').innerHTML=`<div class="card"><h2 style="margin-top:0">${esc(meta.title)}</h2><p class="mu">Leiter: ${esc(meta.leaderName)}</p></div>
<form id="jf" novalidate><label for="jn">Dein Name</label><input id="jn" maxlength="40" autocomplete="off" value="${esc(localStorage.getItem(LSN)||'')}" aria-describedby="e-jn"><span class="err" id="e-jn"></span>
<p class="sf">Ein Vorname oder Spitzname genügt. Du nimmst als Tester teil und siehst nur deine eigenen Bewertungen.</p>
<div class="col"><button class="btn" type="submit">Beitreten</button></div></form>`;
$('#jf').onsubmit=async ev=>{ev.preventDefault();const n=clean($('#jn').value,40);if(!n){$('#e-jn').textContent='Bitte gib deinen Namen ein.';$('#jn').setAttribute('aria-invalid','true');$('#jn').focus();return}
 $('#e-jn').textContent='';const b=$('#jf button');b.disabled=true;
 try{await race(B.set('schulen/'+s+'/members/'+me,{name:n,joined:B.TS,online:true,seen:B.TS}),15000);try{localStorage.setItem(LSN,n)}catch(e){}enterTester(s,true,meta)}
 catch(e){b.disabled=false;const c=errCode(e).toLowerCase();$('#e-jn').textContent=c.includes('permission')?'Beitritt nicht möglich. Vielleicht hat der Leiter die Verkostung gerade geschlossen.':errText(e)}}}

/* ---------- QR-Code scannen ---------- */
function parseInvite(t){t=String(t||'').trim();let m=t.match(/#schule-b-([A-Za-z0-9]{20})(?![A-Za-z0-9])/);if(m)return{sid:m[1]};m=t.toUpperCase().match(/^[A-Z0-9]{6}$/);return m?{code:m[0]}:null}
async function vScan(){
app.innerHTML=`<a class="back" href="#schule" id="xb">‹ Zurück</a><h1>QR-Code scannen</h1><p class="mu">Halte die Kamera auf den QR-Code des Leiters.</p>
<div class="card"><video id="sv" playsinline muted autoplay style="display:block;width:100%;max-height:60vh;border-radius:10px;background:#000"></video><p class="mu" id="sm">Kamera wird gestartet …</p></div>
<label for="sc">Kein Scan möglich? Sitzungscode eingeben</label><input id="sc" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="z. B. K7M2QX"><span class="err" id="e-sc"></span>
<div class="col">${btn('sj','Mit Code beitreten')}${btn('sf','Foto des QR-Codes auswählen','ghost')}</div><input type="file" id="sfi" accept="image/*" class="fh">`;
let st=null,run=true;const end=()=>{run=false;if(st)st.getTracks().forEach(t=>t.stop())};
scanStop=end;
$('#xb').onclick=e=>{e.preventDefault();end();go('start')};
const got=r=>{if(!r)return false;end();if(r.sid)go({n:'join',sid:r.sid});else resolveCode(r.code);return true};
$('#sj').onclick=()=>{const r=parseInvite($('#sc').value);if(!r||!r.code){$('#e-sc').textContent='Der Code hat 6 Zeichen.';return}got(r)};
$('#sf').onclick=()=>$('#sfi').click();
$('#sfi').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await lib('vendor/jsqr.js');const bm=await createImageBitmap(f),c=document.createElement('canvas'),k=Math.min(1,1200/Math.max(bm.width,bm.height));c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bm,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),q=jsQR(d.data,d.width,d.height);if(!got(parseInvite(q&&q.data)))toast('In diesem Foto wurde kein passender QR-Code gefunden.')}catch(x){toast('Das Foto konnte nicht gelesen werden.')}};
try{await lib('vendor/jsqr.js')}catch(e){$('#sm').textContent='Der Scanner konnte nicht geladen werden. Du kannst den Code unten eingeben.';return}
const md=navigator.mediaDevices;if(!md||!md.getUserMedia){$('#sm').textContent='Die Kamera ist hier nicht verfügbar. Gib den Sitzungscode ein oder öffne den Link aus dem QR-Code mit der Kamera-App deines Handys.';return}
try{st=await md.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})}catch(e){$('#sm').textContent='Die Kamera wurde nicht freigegeben. Erlaube den Zugriff oder gib den Sitzungscode ein.';return}
if(!run||V.n!=='scan'){st.getTracks().forEach(t=>t.stop());return}
const v=$('#sv');v.srcObject=st;const pl=v.play();if(pl&&pl.catch)pl.catch(()=>{});$('#sm').textContent='Suche nach einem QR-Code …';
const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
(async()=>{while(run&&V.n==='scan'){await wait(160);if(!v.videoWidth)continue;const k=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));cv.width=Math.round(v.videoWidth*k);cv.height=Math.round(v.videoHeight*k);cx.drawImage(v,0,0,cv.width,cv.height);const d=cx.getImageData(0,0,cv.width,cv.height),q=jsQR(d.data,d.width,d.height,{inversionAttempts:'dontInvert'});if(q&&q.data){const r=parseInvite(q.data);if(r){got(r);return}else $('#sm').textContent='Dieser QR-Code gehört nicht zu einer Verkostung.'}}})()}
let scanStop=null;

/* ================= LEITER ================= */
async function vCreate(){
app.innerHTML=`<a class="back" href="#schule" id="cbk">‹ Zurück</a><h1>Verkostung erstellen</h1><p class="mu">Du bist Leiter dieser Verkostung. Teilnehmer treten per QR-Code oder Sitzungscode automatisch als Tester bei.</p><div id="cbody"><p class="mu">Verbindung wird hergestellt …</p></div>`;
$('#cbk').onclick=e=>{e.preventDefault();go('start')};
let needKey=false,unlocked=true;
try{await race(prepare(),25000);needKey=(await race(B.get('config/keyRequired'),15000))===true;if(needKey)unlocked=!!(await race(B.get('unlock/'+me),15000))}
catch(e){if(V.n!=='create')return;if(errText(e)==='noconfig'){app.innerHTML=`<h1>Schule</h1>${setupCard()}`;return}$('#cbody').innerHTML=`<p class="warn">${esc(errText(e))}</p><div class="col">${btn('retry','Erneut versuchen')}</div>`;$('#retry').onclick=vCreate;return}
if(V.n!=='create')return;
const nm=localStorage.getItem(LSN)||'';
$('#cbody').innerHTML=`<form id="cf" novalidate><label for="cn">Dein Name</label><input id="cn" maxlength="40" autocomplete="off" value="${esc(nm)}" aria-describedby="e-cn"><span class="err" id="e-cn"></span>
<label for="ct">Titel der Verkostung</label><input id="ct" maxlength="80" autocomplete="off" value="Verkostung vom ${fds(today())}" aria-describedby="e-ct"><span class="err" id="e-ct"></span>
${needKey&&!unlocked?`<label for="ck">Leiter-Passwort</label><input id="ck" type="password" autocomplete="off" aria-describedby="e-ck"><span class="err" id="e-ck"></span><p class="sf">Dieses Passwort hat der Betreiber der App festgelegt. Nur wer es kennt, kann Verkostungen leiten. Einmal eingegeben, merkt sich das Gerät die Freischaltung.</p>`:''}
<div class="col"><button class="btn" type="submit">Verkostung erstellen</button></div></form>`;
$('#cf').onsubmit=async ev=>{ev.preventDefault();
const n=clean($('#cn').value,40),t=clean($('#ct').value,80),k=needKey&&!unlocked?$('#ck').value:'';let bad=false;
const chk=(id,ok,msg)=>{$('#e-'+id.slice(1)).textContent=ok?'':msg;$(id).setAttribute('aria-invalid',!ok);if(!ok&&!bad){bad=true;$(id).focus()}};
chk('#cn',!!n,'Bitte gib deinen Namen ein.');chk('#ct',!!t,'Bitte gib einen Titel ein.');if(needKey&&!unlocked)chk('#ck',!!k,'Bitte gib das Leiter-Passwort ein.');if(bad)return;
const b=$('#cf button');b.disabled=true;b.textContent='Wird erstellt …';
try{
 if(needKey&&!unlocked){try{await race(B.set('unlock/'+me,k),15000)}catch(e){if(errCode(e).toLowerCase().includes('permission')){const x=new Error('wrongkey');x.code='wrongkey';throw x}throw e}}
 const s=await createSession(n,t);try{localStorage.setItem(LSN,n)}catch(e){}
 openLeader(s,t)}
catch(e){b.disabled=false;b.textContent='Verkostung erstellen';if(errCode(e)==='wrongkey'){$('#e-ck').textContent='Das Leiter-Passwort ist nicht richtig.';$('#ck').setAttribute('aria-invalid','true');$('#ck').focus()}else toast(errText(e))}}}
async function createSession(name,title){
let code=null,s=rnd(20,AZ);
for(let i=0;i<8&&!code;i++){const c=rnd(6,ABC);if(!(await race(B.get('codes/'+c),15000)))code=c}
if(!code)throw new Error('Kein freier Code');
await race(B.set('schulen/'+s+'/meta',{leader:me,leaderName:name,title,status:'open',joinOpen:true,created:B.TS,code}),15000);
for(let i=0;i<5;i++){try{await race(B.set('codes/'+code,s),15000);break}catch(e){if(i===4)throw e;code=rnd(6,ABC);await B.set('schulen/'+s+'/meta/code',code)}}
B.set('leaders/'+me+'/'+s,{title,created:Date.now(),status:'open'}).catch(()=>{});
return s}

function openLeader(s,t){reset();sid=s;role='leader';ttl_=t||'';tab='einladung';setActive({sid:s,role:'leader',title:t||'Verkostung'});go('leader')}
function vLeader(){
app.innerHTML=`<a class="back" id="lb" href="#schule">‹ Schule</a><h1 id="lt">${esc(ttl_||'Verkostung')}</h1><p class="mu" id="ls">Wird geladen …</p>${connBox()}<div class="act seg tabs" id="tabs" role="tablist" aria-label="Bereiche"></div><div id="tab"></div>`;
$('#lb').onclick=e=>{e.preventDefault();reset();go('start')};
if(!offs.length)prepare().then(()=>{offs.push(B.on('schulen/'+sid,v=>{S=v||null;if(!S){S=null}paint()},e=>{if(role!=='leader')return;toast(errCode(e).toLowerCase().includes('permission')?'Auf diese Verkostung hast du keinen Zugriff.':errText(e));reset();setActive(null);go('start')}))}).catch(e=>{toast(errText(e));go('start')});
paintL()}
const TABS=[['einladung','Einladung'],['weine','Weine'],['ergebnis','Ergebnis'],['gruppe','Gruppe']];
const members=()=>Object.entries(S.members||{}).map(([k,v])=>({uid:k,...v})).sort((a,b)=>(a.joined||0)-(b.joined||0)||a.name.localeCompare(b.name,'de'));
const wineList=()=>Object.entries(S.wines||{}).map(([k,v])=>({wid:k,...v})).sort((a,b)=>a.nr-b.nr);
/* gemeinsame Auswertung: nur vollständig abgegebene Bewertungen von Teilnehmern, gerundet wird erst bei der Anzeige */
function agg(wid,st){const SS=st||S,R=(SS.ratings||{})[wid]||{},M=SS.members||{},rows=[];
for(const u in R){const r=R[u];if(!M[u]||!r||!r.s||!CATS.every(([k])=>typeof r.s[k]==='number'&&isFinite(r.s[k])))continue;rows.push({uid:u,name:M[u].name||'?',s:r.s,note:r.note||'',own:sum(r.s)/6})}
rows.sort((a,b)=>a.name.localeCompare(b.name,'de'));
const n=rows.length,means=n?Object.fromEntries(CATS.map(([k])=>[k,avgOf(rows.map(x=>x.s[k]))])):null,P=n?sum(means):null;
return{rows,n,means,P,note:n?P/6:null,hi:n?rows.reduce((a,b)=>b.own>a.own?b:a):null,lo:n?rows.reduce((a,b)=>b.own<a.own?b:a):null}}
function rankW(st){const SS=st||S;const l=Object.entries(SS.wines||{}).map(([k,v])=>({wid:k,...v})).sort((a,b)=>a.nr-b.nr).map(w=>({w,a:agg(w.wid,SS)})).filter(x=>x.a.n>0);
return l.sort((x,y)=>y.a.P-x.a.P||x.w.nr-y.w.nr).map(x=>({...x,r:1+l.filter(z=>z.a.P>x.a.P).length}))}
const finished=()=>S&&S.meta&&S.meta.status==='finished';
function paintL(){
if(!$('#tabs'))return;
if(!S||!S.meta){$('#tab').innerHTML='<p class="mu">Wird geladen …</p>';return}
const m=S.meta,fin=finished();
$('#lt').textContent=m.title;$('#ls').innerHTML=`Leiter: ${esc(m.leaderName)} · ${fin?'<b>beendet</b>':'<b>läuft</b>'} · ${dt(m.created)}`;
$('#tabs').innerHTML=TABS.map(([k,l])=>`<button type="button" role="tab" aria-selected="${tab===k}" class="btn${tab===k?'':' ghost'}" data-t="${k}">${l}</button>`).join('');
$('#tabs').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;paintL();scrollTo(0,0)});
({einladung:tInvite,weine:tWines,ergebnis:tResults,gruppe:tGroup})[tab]()}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(x){}a.remove();return ok}}
function qrSvg(text){const q=qrcode(0,'M');q.addData(text,'Byte');q.make();const n=q.getModuleCount(),m=4;let d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+=`M${c+m},${r+m}h1v1h-1z`;
return `<svg class="qr" viewBox="0 0 ${n+2*m} ${n+2*m}" role="img" aria-label="QR-Code zum Beitritt" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`}

/* ---- Tab: Einladung ---- */
async function tInvite(){
const el=$('#tab'),m=S.meta,fin=finished(),link=inviteLink(sid),ms=members(),on=ms.filter(x=>x.online).length;
let svg='';try{await lib('vendor/qrcode.js');svg=qrSvg(link)}catch(e){svg='<p class="warn">Der QR-Code konnte nicht erstellt werden. Nutze den Link oder den Sitzungscode.</p>'}
if(tab!=='einladung'||!$('#tab'))return;
el.innerHTML=`${fin?`<p class="warn"><b>Diese Verkostung ist beendet.</b> Es können keine Bewertungen mehr abgegeben werden. Du kannst sie wieder öffnen, um weiterzumachen.</p>`:''}
<div class="card" style="text-align:center"><p class="mu">Teilnehmer scannen diesen QR-Code in der App (Schule → QR-Code scannen) oder mit der Kamera ihres Handys.</p>${svg}
<p class="mu" style="margin-top:12px">Oder Sitzungscode eingeben:</p><div class="code" aria-label="Sitzungscode">${esc(m.code)}</div>
<div class="col">${btn('lk','Einladungslink kopieren','ghost')}${navigator.share?btn('lsh','Link teilen','ghost'):''}</div></div>
<div class="card"><div class="sh"><span>Teilnehmer</span><b>${ms.length}</b></div><p class="sf">${on} davon gerade verbunden</p>
<div class="sh" style="margin-top:12px"><span>Beitritt</span><b>${m.joinOpen?'offen':'geschlossen'}</b></div>
${fin?'':`<div class="col">${btn('lj',m.joinOpen?'Für weitere Teilnehmer schließen':'Für weitere Teilnehmer öffnen','ghost')}</div><p class="sf">Wer schon dabei ist, kann auch bei geschlossenem Beitritt jederzeit wieder einsteigen.</p>`}</div>
<div class="card"><h2 style="margin-top:0">Verkostung verwalten</h2><div class="col">${fin?btn('lo','Verkostung wieder öffnen'):btn('lf','Verkostung beenden','danger')}</div>
<p class="sf">Alle Bewertungen bleiben gespeichert, auch nach dem Beenden. Dieser Raum gehört diesem Gerät: Wenn du die Browserdaten löschst, kannst du ihn nicht mehr verwalten. Speichere die Ergebnisse darum als PDF/CSV (Tab „Ergebnis“) oder im Weintagebuch.</p></div>`;
$('#lk').onclick=async()=>toast(await copyText(link)?'Link kopiert':'Kopieren nicht möglich');
const sh=$('#lsh');if(sh)sh.onclick=()=>navigator.share({title:m.title,text:'Einladung zur Weinverkostung „'+m.title+'“',url:link}).catch(()=>{});
const lj=$('#lj');if(lj)lj.onclick=()=>act(B.set('schulen/'+sid+'/meta/joinOpen',!m.joinOpen),m.joinOpen?'Beitritt geschlossen':'Beitritt geöffnet');
const lf=$('#lf');if(lf)lf.onclick=()=>ask('Verkostung beenden?','Danach können keine Bewertungen mehr abgegeben werden und niemand kann mehr beitreten. Du kannst sie später wieder öffnen.','Beenden',finish);
const lo=$('#lo');if(lo)lo.onclick=reopen}
async function act(p,okMsg){try{await race(p,15000);if(okMsg)toast(okMsg);return true}catch(e){toast(errText(e));return false}}
async function finish(){
const up={'meta/status':'finished','meta/finished':B.TS,'meta/joinOpen':false};
wineList().forEach(w=>{if(w.state==='open'){up['wines/'+w.wid+'/state']='closed';up['live/'+w.wid+'/state']='closed'}});
if(await act(B.update('schulen/'+sid,up),'Verkostung beendet')){B.update('leaders/'+me+'/'+sid,{status:'finished'}).catch(()=>{});B.remove('codes/'+S.meta.code).catch(()=>{})}}
async function reopen(){
if(await act(B.update('schulen/'+sid,{'meta/status':'open','meta/finished':null}),'Verkostung wieder geöffnet')){B.update('leaders/'+me+'/'+sid,{status:'open'}).catch(()=>{});B.set('codes/'+S.meta.code,sid).catch(()=>{})}}

/* ---- Tab: Weine ---- */
const WK=[['name','Bezeichnung (optional)'],['producer','Weingut / Produzent'],['lage','Lage'],['grape','Rebsorte'],['region','Herkunft / Region'],['vintage','Jahrgang']];
function tWines(){
const el=$('#tab'),fin=finished();
if(!$('#wl')){el.innerHTML=`<div id="wl"></div><div id="wf"></div>`}
const ms=members(),L=wineList();
$('#wl').innerHTML=(L.length?L.map(w=>{const a=agg(w.wid),sub=Object.keys((S.ratings||{})[w.wid]||{}).filter(u=>(S.members||{})[u]).length,st=w.state==='draft'?'Entwurf':w.state==='open'?'Offen':'Beendet';
return `<section class="card" data-w="${esc(w.wid)}"><div class="sh"><span>${esc(wname(w.nr,w.info))}</span><span class="tag">${st}</span></div>
${w.info&&(w.info.producer||w.info.lage||w.info.grape||w.info.vintage||w.info.region)?`<p class="sf" style="margin:0 0 6px">${wsub(w.info)}${w.blind?' · blind':''}</p>`:w.blind?'<p class="sf" style="margin:0 0 6px">blind</p>':''}
${w.state==='draft'?'':`<p class="sf" style="margin:0 0 6px">${sub} von ${ms.length} ${ms.length===1?'Teilnehmer hat':'Teilnehmern haben'} abgegeben</p>`}
<div class="col">${w.state==='draft'?(fin?'':btn('r_'+w.wid,'Für Tester freigeben'))
:w.state==='open'?btn('c_'+w.wid,'Bewertung beenden','ghost'):(fin?'':btn('o_'+w.wid,'Bewertung wieder öffnen','ghost'))}
${a.n?btn('e_'+w.wid,'Ergebnis ansehen','ghost'):''}
<div class="act">${btn('b_'+w.wid,'Bearbeiten','ghost')}${w.state==='draft'?btn('d_'+w.wid,'Entfernen','danger'):''}</div></div></section>`}).join(''):eh('🍷','Noch keine Weine','Lege den ersten Wein an. Danach kannst du ihn für die Tester freigeben.'));
L.forEach(w=>{const g=p=>$('#'+p+'_'+w.wid);
if(g('r'))g('r').onclick=()=>release(w);if(g('c'))g('c').onclick=()=>setState(w,'closed');if(g('o'))g('o').onclick=()=>setState(w,'open');
if(g('e'))g('e').onclick=()=>{sel=w.wid;tab='ergebnis';paintL();scrollTo(0,0)};
if(g('b'))g('b').onclick=()=>wineForm(w);
if(g('d'))g('d').onclick=()=>ask('Wein entfernen?',`„${esc(wname(w.nr,w.info))}“ wird aus der Liste gelöscht.`,'Entfernen',()=>act(B.remove('schulen/'+sid+'/wines/'+w.wid),'Wein entfernt'))});
if(!$('#wf').firstChild)$('#wf').innerHTML=fin?'':`<div class="col">${btn('wa','Wein hinzufügen')}</div>`;
const wa=$('#wa');if(wa)wa.onclick=()=>wineForm(null)}
function wineForm(w){
const v=w?w.info||{}:{},ed=!!w;
$('#wf').innerHTML=`<form id="wfm" class="card" novalidate><h2 style="margin-top:0">${ed?'Wein bearbeiten':'Wein hinzufügen'}</h2>
${WK.map(([k,l])=>`<label for="w-${k}">${l}</label><input id="w-${k}" value="${esc(v[k]||'')}" autocomplete="off" ${k==='grape'?'list="gl"':''}${k==='vintage'?'inputmode="numeric" maxlength="4" placeholder="z. B. 2021"':''}><span class="err" id="e-w-${k}"></span>`).join('')}
<datalist id="gl">${GR.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>
<div class="cp"><p class="cl" id="wtl">Weinart</p><div role="radiogroup" aria-labelledby="wtl">${Object.keys(WT).map(t=>`<label class="chip"><input type="radio" name="wt" value="${t}"${v.wtype===t?' checked':''}><span>${t}</span></label>`).join('')}</div>
<p class="cl">Blindverkostung</p><label class="chip"><input type="checkbox" id="w-blind"${w&&w.blind?' checked':''}><span>Infos vor den Testern verbergen</span></label></div>
<div class="act"><button type="button" class="btn ghost" id="wx">Abbrechen</button><button class="btn" type="submit">${ed?'Speichern':'Hinzufügen'}</button></div></form>`;
$('#wx').onclick=()=>{$('#wf').innerHTML='';tWines()};
$('#wfm').onsubmit=async ev=>{ev.preventDefault();
const g=k=>clean($('#w-'+k).value,k==='grape'||k==='region'?100:200),vt=g('vintage');
if(vt&&(!/^\d{4}$/.test(vt)||+vt<1900||+vt>new Date().getFullYear())){$('#e-w-vintage').textContent='Bitte einen vierstelligen Jahrgang zwischen 1900 und heute eingeben.';$('#w-vintage').focus();return}
const wt=($('input[name=wt]:checked')||{}).value||'',i={name:clean($('#w-name').value,120),producer:g('producer'),lage:g('lage'),grape:g('grape'),region:g('region'),vintage:vt,wtype:wt},blind=$('#w-blind').checked;
const b=$('#wfm button[type=submit]');b.disabled=true;
let ok;
if(ed){const up={};up['wines/'+w.wid+'/info']=i;up['wines/'+w.wid+'/blind']=blind;if(w.state!=='draft'){up['live/'+w.wid+'/info']=blind?null:i;up['live/'+w.wid+'/blind']=blind}ok=await act(B.update('schulen/'+sid,up),'Wein gespeichert')}
else{const nr=Math.max(0,...wineList().map(x=>x.nr))+1;ok=await act(B.set('schulen/'+sid+'/wines/w'+rnd(6,WA),{nr,state:'draft',blind,at:B.TS,info:i}),'Wein hinzugefügt')}
if(ok){$('#wf').innerHTML='';tWines()}else if(b)b.disabled=false};
$('#wfm').scrollIntoView({block:'nearest'})}
function release(w){
const up={};up['wines/'+w.wid+'/state']='open';up['live/'+w.wid]={nr:w.nr,state:'open',blind:!!w.blind,...(w.blind?{}:{info:w.info})};
act(B.update('schulen/'+sid,up),'Wein für Tester freigegeben')}
function setState(w,st){const up={};up['wines/'+w.wid+'/state']=st;up['live/'+w.wid+'/state']=st;act(B.update('schulen/'+sid,up),st==='open'?'Bewertung wieder geöffnet':'Bewertung beendet')}

/* ---- Tab: Gruppe ---- */
function tGroup(){
const el=$('#tab'),ms=members(),open=wineList().filter(w=>w.state!=='draft'),fin=finished();
if(!ms.length){el.innerHTML=eh('👥','Noch niemand dabei','Sobald Teilnehmer den QR-Code scannen oder den Sitzungscode eingeben, erscheinen sie hier.');return}
const done=u=>open.filter(w=>((S.ratings||{})[w.wid]||{})[u]).length;
el.innerHTML=`<p class="mu">${ms.length} ${ms.length===1?'Teilnehmer':'Teilnehmer'}, ${ms.filter(x=>x.online).length} gerade verbunden.</p><div class="list">${ms.map(x=>`<div class="row grp"><span class="rb"><span class="t"><i class="dot${x.online?' on':''}" aria-hidden="true"></i>${esc(x.name)}</span><span class="s">${x.online?'verbunden':'nicht verbunden'}${open.length?` · ${done(x.uid)} von ${open.length} ${open.length===1?'Wein':'Weinen'} bewertet`:''}</span></span><button type="button" class="btn danger" data-u="${esc(x.uid)}" style="min-height:40px;padding:0 14px">Entfernen</button></div>`).join('')}</div>
<p class="sf">Entfernte Teilnehmer können nicht erneut beitreten. Ihre Bewertungen werden gelöscht.</p>`;
el.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{const x=ms.find(m=>m.uid===b.dataset.u);if(x)ask('Teilnehmer entfernen?',`„${esc(x.name)}“ wird aus der Verkostung entfernt. Die Bewertungen von ${esc(x.name)} werden gelöscht.`,'Entfernen',()=>removeMember(x.uid))})}
async function removeMember(u){const up={};up['members/'+u]=null;up['kicked/'+u]=true;Object.keys(S.ratings||{}).forEach(w=>{if((S.ratings[w]||{})[u])up['ratings/'+w+'/'+u]=null});await act(B.update('schulen/'+sid,up),'Teilnehmer entfernt')}

/* ---- Tab: Ergebnis ---- */
function wineRow(w,a,r){return `<a class="row" href="#schule" data-wr="${esc(w.wid)}">${r?`<span class="rk">${r}.</span>`:''}<span class="th">🍷</span><span class="rb"><span class="t">${esc(wname(w.nr,w.info))}</span><span class="s">${a.n} ${a.n===1?'Bewertung':'Bewertungen'}</span></span><span class="badge"><b>${fmt(a.note)}</b><small>/10</small></span></a>`}
function tResults(){
const el=$('#tab'),R=rankW(),L=wineList();
if(sel&&!(S.wines||{})[sel])sel=null;
if(sel)return resultDetail(sel);
if(!L.length){el.innerHTML=eh('📊','Noch keine Ergebnisse','Lege zuerst Weine an und gib sie für die Tester frei.');return}
const top=R.filter(x=>x.r===1),rest=R.filter(x=>x.r>1),none=L.filter(w=>!R.some(x=>x.w.wid===w.wid));
el.innerHTML=`<p class="mu">Gemeinsame Weinnote aller vollständig abgegebenen Bewertungen (Skala 1–10). Die Seite aktualisiert sich automatisch, sobald jemand abgibt.</p>
${R.length?`<section class="hero" aria-label="Spitzenreiter"><p>${top.length>1?'Spitzenreiter (Gleichstand)':'Spitzenreiter'}</p>${top.map(({w,a})=>`<a class="hw" href="#schule" data-wr="${esc(w.wid)}"><span class="th">🍷</span><span><b>${esc(wname(w.nr,w.info))}</b><small>${a.n} ${a.n===1?'Bewertung':'Bewertungen'}</small></span><span class="hb">${fmt(a.note)}<small>/10</small></span></a>`).join('')}</section>
${rest.length?`<h2>Weitere Platzierungen</h2><div class="list">${rest.map(({w,a,r})=>wineRow(w,a,r)).join('')}</div>`:''}`:eh('⏳','Noch keine Bewertungen','Sobald die ersten Tester abgeben, erscheint hier das Ranking.')}
${none.length&&R.length?`<h2 class="sg">Noch ohne Bewertung</h2><div class="list">${none.map(w=>`<div class="row"><span class="th">🍷</span><span class="rb"><span class="t">${esc(wname(w.nr,w.info))}</span><span class="s">${w.state==='draft'?'Entwurf':w.state==='open'?'Offen':'Beendet'}</span></span></div>`).join('')}</div>`:''}
${R.length?`<h2 class="sg">Exportieren und speichern</h2><div class="card"><div class="col">${btn('xp','Ergebnisse als PDF')}${btn('xc','Ergebnisse als CSV','ghost')}${btn('xd','Alle Weine im Weintagebuch speichern','ghost')}</div><p class="sf">Das PDF enthält Teilnehmer, Einzelbewertungen, Notizen und die gemeinsamen Ergebnisse. Die CSV-Tabelle öffnest du in Excel.</p></div>`:''}`;
el.querySelectorAll('[data-wr]').forEach(a=>a.onclick=e=>{e.preventDefault();sel=a.dataset.wr;paintL();scrollTo(0,0)});
const xp=$('#xp');if(xp){xp.onclick=exportPdf;$('#xc').onclick=exportCsv;$('#xd').onclick=()=>saveDiary(R.map(x=>x.w.wid))}}
function resultDetail(wid){
const el=$('#tab'),w=S.wines[wid],a=agg(wid),ms=members(),R=rankW(),rk=(R.find(x=>x.w.wid===wid)||{}).r;
const title=wname(w.nr,w.info),subm=ms.filter(m=>((S.ratings||{})[wid]||{})[m.uid]).length;
el.innerHTML=`<a class="back" href="#schule" id="rb2">‹ Alle Weine</a><article class="card"><h2 style="margin-top:0">${esc(title)}</h2>${w.info&&wsub(w.info)?`<p class="mu">${wsub(w.info)}</p>`:''}
<p class="mu">${subm} von ${ms.length} ${ms.length===1?'Teilnehmer hat':'Teilnehmern haben'} abgegeben · ${w.state==='open'?'Bewertung läuft':w.state==='closed'?'Bewertung beendet':'noch nicht freigegeben'}</p>
${a.n?`${total(a.P)}${rk?`<p class="wn"><strong>Platz ${rk}</strong> von ${R.length} im Ranking</p>`:''}${radar(a.means)}
<h2>Durchschnitt je Kategorie</h2>${CATS.map(([k,n])=>`<div class="dc"><div class="ch"><span>${n}</span><b>${fmt(a.means[k])}</b><span class="mu">/ 10</span></div><div class="rbar">${fill(a.means[k])}</div></div>`).join('')}
<h2>Höchste und niedrigste Einzelnote</h2>${sbar('Höchste Einzelnote',a.hi.own,fmt(a.hi.own),esc(a.hi.name))}${sbar('Niedrigste Einzelnote',a.lo.own,fmt(a.lo.own),esc(a.lo.name))}
<h2>Alle Einzelbewertungen</h2><div class="tbl"><table><thead><tr><th>Name</th>${CATS.map(([k,n])=>`<th>${n.slice(0,5)}${n.length>5?'.':''}</th>`).join('')}<th>Note</th></tr></thead><tbody>${ms.map(m=>{const r=((S.ratings||{})[wid]||{})[m.uid],ok=r&&r.s&&CATS.every(([k])=>typeof r.s[k]==='number');return ok?`<tr><td>${esc(m.name)}</td>${CATS.map(([k])=>`<td>${fmt(r.s[k])}</td>`).join('')}<td><b>${fmt(sum(r.s)/6)}</b></td></tr>`:`<tr><td>${esc(m.name)}</td><td colspan="7" class="mu">noch nicht abgegeben</td></tr>`}).join('')}<tr class="tot"><td>Gruppe Ø</td>${CATS.map(([k])=>`<td>${fmt(a.means[k])}</td>`).join('')}<td>${fmt(a.note)}</td></tr></tbody></table></div><p class="sf">Tabelle seitlich wischen, um alle Spalten zu sehen.</p>
${a.rows.some(r=>r.note)?`<h2>Notizen der Teilnehmer</h2>${a.rows.filter(r=>r.note).map(r=>`<p class="nt"><b>${esc(r.name)}:</b> ${esc(r.note)}</p>`).join('')}`:''}`:`<p class="mu">Noch keine vollständige Bewertung abgegeben.</p>`}</article>
${a.n?`<div class="col">${btn('xs','Im Weintagebuch speichern')}</div>`:''}`;
$('#rb2').onclick=e=>{e.preventDefault();sel=null;paintL()};
const xs=$('#xs');if(xs)xs.onclick=()=>saveDiary([wid])}

/* ---- ins Weintagebuch übernehmen ---- */
async function saveDiary(wids){
const st=S,title=st.meta.title,out=[];
wids.forEach(wid=>{const w=st.wines[wid],a=agg(wid,st);if(!w||!a.n)return;const i=w.info||{},sc={};CATS.forEach(([k])=>{sc[k]=Math.min(10,Math.max(1,a.means[k]))});
 const vt=+i.vintage;
 out.push({id:('sch'+sid.slice(0,10)+wid).replace(/[^A-Za-z0-9]/g,'').slice(0,40),name:i.name||'',producer:i.producer||'',lage:i.lage||'',grape:i.grape||'',region:i.region||'',vintage:Number.isInteger(vt)&&vt>=1900&&vt<=2100?vt:'',date:ymd(st.meta.created),rating:sum(sc)/6,notes:`Schulverkostung „${title}“, Wein ${w.nr}. Gemeinsame Bewertung von ${a.n} ${a.n===1?'Teilnehmer':'Teilnehmern'}: Weinnote ${fmt(a.note)} von 10 (${pc(a.P)} %).`,wtype:WT[i.wtype]?i.wtype:'',color:'',img:false,scores:sc})});
if(!out.length)return toast('Es gibt noch keine vollständigen Bewertungen.');
const have=out.filter(o=>wines.some(x=>x.id===o.id)).length;
const doit=()=>{const ids=new Set(out.map(o=>o.id));wines=[...wines.filter(x=>!ids.has(x.id)),...out];save();toast(out.length===1?'Im Weintagebuch gespeichert':`${out.length} Weine im Weintagebuch gespeichert`)};
if(have)choose('Bereits gespeichert',`<p>${have===out.length?'Dieses Ergebnis ist':'Ein Teil davon ist'} schon im Weintagebuch. Soll es mit dem aktuellen Stand aktualisiert werden?</p>`,[{label:'Aktualisieren',fn:doit},{label:'Abbrechen',cls:'ghost'}]);else doit()}
function ymd(t){const d=t?new Date(t):new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

/* ================= TESTER ================= */
let LD={meta:false,my:false,live:false},gone=false;
async function enterTester(s,isNew,meta){
reset();sid=s;role='tester';MT=meta||null;LD={meta:!!meta,my:false,live:false};gone=false;V={n:'tester'};
app.innerHTML=`<h1>Schule</h1><p class="mu">Verbindung wird hergestellt …</p>`;
try{await race(prepare(),25000)}catch(e){role=null;if(errText(e)==='noconfig'){app.innerHTML=`<h1>Schule</h1>${setupCard()}`;return}app.innerHTML=`<h1>Schule</h1>${offlineCard(e)}`;$('#retry').onclick=()=>enterTester(s,isNew,meta);return}
setActive({sid:s,role:'tester',title:(meta&&meta.title)||'Verkostung'});
const bad=e=>{if(role!=='tester')return;if(!errCode(e).toLowerCase().includes('permission'))return;/* kein Zugriff: nicht (mehr) Teilnehmer */};
offs.push(B.on('schulen/'+s+'/meta',v=>{MT=v;LD.meta=true;paint()},bad));
let attached=false;
offs.push(B.on('schulen/'+s+'/members/'+me,async v=>{MY=v;LD.my=true;
 if(!v){if(!gone){gone=true;let k=null;try{k=await B.get('schulen/'+s+'/kicked/'+me)}catch(e){}kickedMsg=k?'kicked':'none';paint()}return}
 if(gone){gone=false;kickedMsg=''}
 if(!attached){attached=true;
  offs.push(B.on('schulen/'+s+'/live',l=>{LV=l||{};LD.live=true;syncRatings();paint()},bad));
  offs.push(B.presence('schulen/'+s+'/members/'+me,{online:true,seen:B.TS},{online:false,seen:B.TS}))}
 paint()},bad));
go('tester')}
function syncRatings(){Object.keys(LV||{}).forEach(w=>{if(!RTo[w])RTo[w]=B.on('schulen/'+sid+'/ratings/'+w+'/'+me,v=>{RT[w]=v;paint()},()=>{})})}
function vTester(){
app.innerHTML=`<a class="back" id="tb" href="#schule">‹ Schule</a><h1 id="tt">${esc((MT&&MT.title)||'Verkostung')}</h1><p class="mu" id="tm"></p>${connBox()}<div id="tw"><div id="tf"></div><div id="th"></div></div>`;
$('#tb').onclick=e=>{e.preventDefault();reset();go('start')};
formWid=null;paintT()}
const nrOf=w=>(LV[w]||{}).nr||0;
function paintT(){
if(!$('#tw'))return;
const tf=$('#tf'),th=$('#th');
if(!(LD.meta&&LD.my&&MT!==undefined)){tf.innerHTML='<p class="mu">Wird geladen …</p>';return}
if(!MT){tf.innerHTML=eh('🔍','Verkostung nicht gefunden','Diese Verkostung gibt es nicht (mehr).','<div class="stack"><a class="btn ghost" href="#schule" id="gx">Zur Startseite</a></div>');th.innerHTML='';const g=$('#gx');if(g)g.onclick=e=>{e.preventDefault();setActive(null);reset();go('start')};return}
$('#tt').textContent=MT.title;
$('#tm').innerHTML=`Leiter: ${esc(MT.leaderName)}${MY?` · Du: ${esc(MY.name)}`:''}`;
if(gone&&!MY){formWid=null;th.innerHTML='';
 tf.innerHTML=kickedMsg==='kicked'?eh('🚫','Du wurdest entfernt','Der Leiter hat dich aus dieser Verkostung entfernt.','<div class="stack"><a class="btn ghost" href="#schule" id="gx">Zur Startseite</a></div>'):
  kickedMsg==='none'?eh('👋','Du bist hier nicht angemeldet','Tritt der Verkostung mit dem QR-Code oder dem Sitzungscode bei.',`<div class="stack">${btn('gj','Beitreten')}<a class="btn ghost" href="#schule" id="gx">Zur Startseite</a></div>`):'<p class="mu">Wird geladen …</p>';
 const g=$('#gx');if(g)g.onclick=e=>{e.preventDefault();setActive(null);reset();go('start')};const j=$('#gj');if(j)j.onclick=()=>go({n:'join',sid});return}
if(!LD.live){tf.innerHTML='<p class="mu">Wird geladen …</p>';return}
const fin=MT.status==='finished',L=Object.entries(LV||{}).map(([w,v])=>({wid:w,...v})).sort((a,b)=>a.nr-b.nr);
const submitted=w=>SUB[w]!=='sending'&&(!!RT[w]||SUB[w]==='done');
const open=L.filter(x=>x.state==='open'&&!submitted(x.wid)).sort((a,b)=>b.nr-a.nr);
if(!fin&&(!formWid||!LV[formWid]||submitted(formWid))){formWid=null;const cur=V.cur&&open.find(x=>x.wid===V.cur)?V.cur:open[0]&&open[0].wid;if(cur){formWid=cur;V.cur=cur;renderForm(cur)}}
if(fin){formWid=null;tf.innerHTML=`<div class="card"><p><b>Die Verkostung ist beendet.</b></p><p class="mu">Danke fürs Mitmachen! Hier siehst du deine abgegebenen Bewertungen.</p></div>`}
else if(!formWid){tf.innerHTML=eh('⏳',L.length?'Warte auf den nächsten Wein':'Warte auf den ersten Wein','Der Leiter gibt gleich einen Wein frei. Dieser Bildschirm aktualisiert sich automatisch, du musst nichts tun.')}
else{updateFormState(formWid);const oth=open.filter(x=>x.wid!==formWid);const ch=$('#tch');if(ch)ch.innerHTML=oth.length?`<p class="mu">Weitere Weine zum Bewerten:</p><div class="act">${oth.map(x=>`<button type="button" class="btn ghost" data-sw="${esc(x.wid)}">Wein ${x.nr}</button>`).join('')}</div>`:'';
 if(ch)ch.querySelectorAll('[data-sw]').forEach(b=>b.onclick=()=>{V.cur=b.dataset.sw;formWid=null;paintT()})}
/* bisherige Bewertungen */
const mine=L.filter(x=>submitted(x.wid)&&RT[x.wid]);
th.innerHTML=mine.length?`<h2 class="sg">Deine Bewertungen</h2>${mine.map(x=>{const r=RT[x.wid],P=sum(r.s);return `<details><summary>${esc(wname(x.nr,x.info))} · Weinnote ${fmt(P/6)} ✓</summary>${total(P)}${radar(r.s)}${catList({scores:r.s})}${r.note?`<p class="nt"><b>Deine Notiz:</b> ${esc(r.note)}</p>`:''}</details>`}).join('')}`:'';
}
/* Formular, Aufbau wie bei „Wein hinzufügen“ */
function renderForm(wid){
const l=LV[wid],dr=jget(LSD+sid+'-'+wid)||{},vals=Object.fromEntries(CATS.map(([k])=>[k,typeof (dr.vals||{})[k]==='number'?dr.vals[k]:null]));
drafts[wid]={vals,note:dr.note||''};
$('#tf').innerHTML=`<div id="tch"></div><h2>${esc(wname(l.nr,l.info))}</h2>${l.info&&wsub(l.info)?`<p class="mu">${wsub(l.info)}</p>`:l.blind?'<p class="mu">Blindverkostung: Infos zum Wein gibt es später.</p>':''}
<p class="warn" id="tcl" hidden>Der Leiter hat die Bewertung für diesen Wein beendet. Du kannst nicht mehr abgeben.</p><p class="warn" id="terr" hidden></p>
<div id="f"><div class="card" id="live"></div>${CATS.map(([k,n])=>`<section class="card cat" id="c-${k}"><div class="ch"><label for="s-${k}">${n}</label><b id="v-${k}"></b><span class="mu">/ 10</span></div><div class="rbar" id="b-${k}"></div>${k==='klarheit'?'<p class="kd" id="kd"></p>':''}<p class="uh">Noch nicht bewertet. Bewege den Regler oder tippe darauf, um Punkte zu vergeben.</p><input type="range" id="s-${k}" ${k==='klarheit'?`min="0" max="2" step="1" value="${KI(vals[k]==null?5:vals[k])}"`:`min="1" max="10" step="0.5" value="${vals[k]==null?5.5:vals[k]}"`}>${k==='klarheit'?'<div class="tk" aria-hidden="true"><span>1 trüb</span><span>5 leichte Trübung</span><span>10 klar</span></div>':''}</section>`).join('')}
<label for="tn">Deine Notizen (optional)</label><textarea id="tn" maxlength="1000" placeholder="Farbe, Duft, Geschmack, Abgang …">${esc(drafts[wid].note)}</textarea>
<div class="act">${btn('sub','Bewertung abgeben')}</div><button type="button" class="btn ghost" id="trs" style="width:100%;margin-top:10px">Alle Regler zurücksetzen</button></div><div class="mini" id="mini"></div>`;
const upd2=()=>{const v=vals;updS(v);jset(LSD+sid+'-'+wid,{vals:v,note:drafts[wid].note})};
const setV=(k,el)=>{vals[k]=k==='klarheit'?KL[+el.value]:+el.value;upd2()};
$('#f').addEventListener('input',e=>{const t=e.target;if(t.type==='range')setV(t.id.slice(2),t);else if(t.id==='tn'){drafts[wid].note=t.value;upd2()}});
CATS.forEach(([k])=>{const el=$('#s-'+k);el.addEventListener('pointerup',()=>{if(vals[k]==null)setV(k,el)});el.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&vals[k]==null){e.preventDefault();setV(k,el)}})});
$('#trs').onclick=()=>{CATS.forEach(([k])=>{vals[k]=null;$('#s-'+k).value=k==='klarheit'?1:5.5});upd2()};
$('#sub').onclick=()=>{if(!CATS.every(([k])=>vals[k]!=null))return;choose('Bewertung abgeben?',`<p>Du gibst deine Bewertung für ${esc(wname(l.nr,l.info))} ab. Danach kannst du sie nicht mehr ändern.</p>`,[{label:'Jetzt abgeben',fn:()=>submit(wid)},{label:'Zurück',cls:'ghost'}])};
updS(vals)}
function updS(vals){
const cnt=CATS.filter(([k])=>vals[k]!=null).length,full=cnt===6,p=full?sum(vals):0,kd=$('#kd'),prog=`<div class="rbar"><i style="width:${cnt*100/6}%;background:var(--ac)"></i></div>`;
if(kd)kd.textContent=vals.klarheit==null?'':kl(vals.klarheit);
CATS.forEach(([k])=>{const v=vals[k];$('#v-'+k).textContent=v==null?'–':fmt(v);$('#b-'+k).innerHTML=v==null?'':fill(v);$('#c-'+k).classList.toggle('unset',v==null);$('#s-'+k).setAttribute('aria-valuetext',v==null?'noch nicht bewertet':(k==='klarheit'?kl(v)+', ':'')+fmt(v)+' von 10')});
$('#live').innerHTML=full?total(p)+radar(vals):`<p class="wn"><b>${cnt} von 6</b> Kategorien bewertet</p>${prog}<p class="mu">Bewerte alle sechs Kategorien, dann kannst du deine Bewertung abgeben.</p>${cnt?radar(vals):''}`;
$('#mini').innerHTML=full?`<div class="mr"><span><b>${fmt(p)}</b> / 60 Punkte</span><span><b>${pc(p)} %</b></span><span>Weinnote <b>${fmt(p/6)}</b></span></div><div class="rbar">${fill(p/6)}</div>`:`<div class="mr"><span><b>${cnt}</b> von 6 Kategorien bewertet</span><span>noch nicht abgegeben</span></div>${prog}`;
updateFormState(formWid)}
function updateFormState(wid){
const sub=$('#sub');if(!sub||!wid)return;const vals=(drafts[wid]||{}).vals||{},full=CATS.every(([k])=>vals[k]!=null),l=LV[wid],closed=!l||l.state!=='open'||(MT&&MT.status!=='open'),sending=SUB[wid]==='sending';
sub.disabled=!full||closed||sending;sub.textContent=sending?'Wird gesendet …':'Bewertung abgeben';
const c=$('#tcl');if(c)c.hidden=!closed}
async function submit(wid){
const d=drafts[wid];if(!d||!CATS.every(([k])=>d.vals[k]!=null))return;
const s0=sid,here=()=>sid===s0&&role==='tester';
SUB[wid]='sending';updateFormState(wid);const er=$('#terr');if(er)er.hidden=true;
/* Kein Abbruch nach Zeitablauf: Firebase sendet die Bewertung automatisch, sobald wieder Verbindung besteht. Bis zur Bestätigung gilt sie NICHT als abgegeben. */
const slow=setTimeout(()=>{if(here()&&SUB[wid]==='sending'&&formWid===wid){const e=$('#terr');if(e){e.textContent='Noch keine Bestätigung vom Server. Deine Bewertung wird automatisch gesendet, sobald die Verbindung wieder da ist. Lass diese Seite bitte geöffnet. Wenn es zu lange dauert, lade die Seite neu: Deine Eingaben bleiben erhalten.';e.hidden=false}}},8000);
const done=()=>{clearTimeout(slow);jset(LSD+s0+'-'+wid,null);if(!here())return;SUB[wid]='done';delete drafts[wid];formWid=null;toast('Bewertung abgegeben');paintT()};
try{await B.set('schulen/'+s0+'/ratings/'+wid+'/'+me,{s:{...d.vals},note:String(d.note||'').trim().slice(0,1000),at:B.TS});done()}
catch(e){clearTimeout(slow);if(!here())return;SUB[wid]=null;
 const c=errCode(e).toLowerCase();
 if(c.includes('permission')){let ex=null;try{ex=await B.get('schulen/'+s0+'/ratings/'+wid+'/'+me)}catch(x){}
  if(ex){RT[wid]=ex;done();return}
  updateFormState(wid);const l=LV[wid];if(er){er.textContent=(!l||l.state!=='open')?'Der Leiter hat die Bewertung für diesen Wein beendet. Es wurde nichts gesendet.':'Das Senden wurde abgelehnt. Eventuell wurdest du aus der Verkostung entfernt.';er.hidden=false}}
 else{updateFormState(wid);if(er){er.textContent='Die Bewertung ist noch nicht bestätigt. Prüfe deine Verbindung und tippe noch einmal auf „Bewertung abgeben“. Deine Eingaben bleiben erhalten.';er.hidden=false}}}}

/* ================= EXPORT (CSV / PDF) ================= */
const fname=s=>String(s||'Verkostung').replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'Verkostung';
function exportCsv(){
const st=S,m=st.meta,q=v=>{let s=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[";\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const n=v=>v==null?'':fmt(v);
const H=['Verkostung','Datum','Wein Nr','Wein','Weingut','Lage','Rebsorte','Region','Jahrgang','Weinart','Teilnehmer',...CATS.map(([,l])=>l),'Weinnote (1-10)','Prozent','Notiz'];
const rows=[],ms=Object.entries(st.members||{}).map(([k,v])=>({uid:k,...v})).sort((a,b)=>a.name.localeCompare(b.name,'de'));
Object.entries(st.wines||{}).map(([k,v])=>({wid:k,...v})).sort((a,b)=>a.nr-b.nr).forEach(w=>{const a=agg(w.wid,st);if(!a.n&&w.state==='draft')return;const i=w.info||{},head=[q(m.title),dt(m.created),w.nr,q(i.name||''),q(i.producer),q(i.lage),q(i.grape),q(i.region),i.vintage||'',q(i.wtype)];
 ms.forEach(p=>{const r=a.rows.find(x=>x.uid===p.uid);rows.push([...head,q(p.name),...CATS.map(([k])=>r?n(r.s[k]):''),r?n(r.own):'',r?pc(sum(r.s)):'',q(r?r.note:'nicht abgegeben')].join(';'))});
 if(a.n)rows.push([...head,q('Gruppe (Durchschnitt aus '+a.n+')'),...CATS.map(([k])=>n(a.means[k])),n(a.note),pc(a.P),''].join(';'))});
const blob=new Blob(['\uFEFF'+[H.join(';'),...rows].join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
saveFile(blob,`Schulverkostung-${fname(m.title)}-${today()}.csv`).then(ok=>{if(ok)toast('Tabelle exportiert')})}

const pt=s=>String(s==null?'':s).replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D\u201E]/g,'"').replace(/\u2026/g,'...').replace(/[^\x20-\x7e\u00a0-\u00ff]/g,'?');
async function exportPdf(){
const b=$('#xp');if(b)b.disabled=true;
try{await lib('vendor/jspdf.js')}catch(e){toast('Der PDF-Export konnte nicht geladen werden.');if(b)b.disabled=false;return}
try{
const st=S,m=st.meta,{jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'}),W=210,L=15,Rr=W-15,AC=[122,22,49];
let y=0;const ms=Object.entries(st.members||{}).map(([k,v])=>({uid:k,...v})).sort((a,b)=>a.name.localeCompare(b.name,'de'));
const T=(s,x,yy,o={})=>{doc.setFont('helvetica',o.b?'bold':'normal');doc.setFontSize(o.s||10);doc.setTextColor(...(o.c||[31,20,32]));doc.text(pt(s),x,yy,o.a?{align:o.a}:undefined)};
const page=()=>{doc.addPage();y=18;foot()};
const foot=()=>{T(`Weintagebuch · Schulverkostung „${m.title}“`,L,290,{s:8,c:[110,110,110]});T('Seite '+doc.getNumberOfPages(),Rr,290,{s:8,c:[110,110,110],a:'right'})};
const need=h=>{if(y+h>284)page()};
const wrap=(s,w,o)=>{const lines=doc.splitTextToSize(pt(s),w);lines.forEach(l=>{need(5);T(l,o&&o.x||L,y,o);y+=(o&&o.lh)||4.6})};
foot();y=22;
T('Weinverkostung',L,y,{b:1,s:11,c:AC});y+=9;T(m.title,L,y,{b:1,s:20});y+=8;
T(`Leiter: ${m.leaderName}   ·   Datum: ${dt(m.created)}   ·   ${ms.length} ${ms.length===1?'Teilnehmer':'Teilnehmer'}`,L,y,{s:10,c:[90,90,90]});y+=7;
wrap('Teilnehmer: '+(ms.map(x=>x.name).join(', ')||'-'),Rr-L,{s:9,c:[90,90,90]});y+=3;
const R=rankW(st);
T('Ranking der gemeinsam verkosteten Weine',L,y,{b:1,s:13});y+=7;
if(!R.length){T('Noch keine vollständigen Bewertungen.',L,y,{s:10});y+=6}
else{T('Rang',L,y,{b:1,s:9,c:[90,90,90]});T('Wein',L+14,y,{b:1,s:9,c:[90,90,90]});T('Bewertungen',L+112,y,{b:1,s:9,c:[90,90,90]});T('Weinnote',L+142,y,{b:1,s:9,c:[90,90,90]});T('Prozent',Rr,y,{b:1,s:9,c:[90,90,90],a:'right'});y+=2;doc.setDrawColor(200);doc.line(L,y,Rr,y);y+=5;
 R.forEach(({w,a,r})=>{need(8);T(r+'.',L,y,{b:1,s:10,c:AC});const nm=doc.splitTextToSize(pt(wname(w.nr,w.info)),92)[0];T(nm,L+14,y,{s:10});T(String(a.n),L+112,y,{s:10});T(fmt(a.note)+' / 10',L+142,y,{b:1,s:10});T(pc(a.P)+' %',Rr,y,{s:10,a:'right'});y+=6.5})}
/* je Wein eine Seite */
Object.entries(st.wines||{}).map(([k,v])=>({wid:k,...v})).sort((a,b)=>a.nr-b.nr).forEach(w=>{const a=agg(w.wid,st);if(!a.n)return;
 page();const i=w.info||{};
 T(wname(w.nr,w.info),L,y+2,{b:1,s:16});y+=9;
 const sb=[i.producer,i.lage,i.grape,i.region,i.vintage,i.wtype].filter(Boolean).join(' · ');if(sb){wrap(sb,Rr-L,{s:10,c:[90,90,90]})}
 y+=2;
 T('Gemeinsame Weinnote',L,y,{s:9,c:[90,90,90]});y+=9;T(fmt(a.note),L,y,{b:1,s:30,c:AC});T('von 10  ·  '+pc(a.P)+' %  ·  '+a.n+' '+(a.n===1?'Bewertung':'Bewertungen'),L+30,y,{s:11});y+=4;
 doc.setFillColor(230,230,225);doc.rect(L,y,Rr-L,3,'F');doc.setFillColor(...AC);doc.rect(L,y,(Rr-L)*a.P/60,3,'F');y+=10;
 /* Kategorien links, Netzdiagramm rechts */
 const y0=y;T('Durchschnitt je Kategorie',L,y,{b:1,s:11});y+=6;
 CATS.forEach(([k,l])=>{T(l,L,y,{s:10});T(fmt(a.means[k]),L+40,y,{b:1,s:10,a:'right'});doc.setFillColor(230,230,225);doc.rect(L+44,y-3,48,3,'F');doc.setFillColor(...AC);doc.rect(L+44,y-3,48*a.means[k]/10,3,'F');y+=7});
 y+=1;T('Höchste Einzelnote: '+fmt(a.hi.own)+' ('+a.hi.name+')',L,y,{s:9,c:[90,90,90]});y+=5;T('Niedrigste Einzelnote: '+fmt(a.lo.own)+' ('+a.lo.name+')',L,y,{s:9,c:[90,90,90]});
 const cx=150,cy=y0+27,RR=22,P=(i2,r)=>[cx+r*Math.sin(i2*Math.PI/3),cy-r*Math.cos(i2*Math.PI/3)];
 doc.setDrawColor(200);doc.setLineWidth(.2);[.2,.4,.6,.8,1].forEach(f=>{const pts=CATS.map((_,i2)=>P(i2,RR*f));pts.forEach((p,i2)=>{const q=pts[(i2+1)%6];doc.line(p[0],p[1],q[0],q[1])})});
 CATS.forEach(([k,l],i2)=>{const p=P(i2,RR);doc.line(cx,cy,p[0],p[1]);const t=P(i2,RR+6);T(l,t[0],t[1]+(i2===0?-1:i2===3?3:1),{s:8,a:i2%3===0?'center':i2<3?'left':'right'})});
 const pts=CATS.map(([k],i2)=>P(i2,RR*a.means[k]/10));doc.setDrawColor(...AC);doc.setLineWidth(.6);doc.setFillColor(238,205,214);
 doc.lines(pts.slice(1).map((p,i2)=>[p[0]-pts[i2][0],p[1]-pts[i2][1]]).concat([[pts[0][0]-pts[5][0],pts[0][1]-pts[5][1]]]),pts[0][0],pts[0][1],[1,1],'FD',true);doc.setLineWidth(.2);
 y=Math.max(y,y0+60)+8;
 /* Tabelle der Einzelbewertungen */
 T('Einzelbewertungen',L,y,{b:1,s:11});y+=6;
 const cols=[L,L+46,...CATS.map((_,i2)=>L+60+i2*17),Rr];
 const hdr=()=>{T('Name',cols[0],y,{b:1,s:8.5,c:[90,90,90]});CATS.forEach(([k,l],i2)=>T(l.slice(0,7),cols[2+i2]+14,y,{b:1,s:8.5,c:[90,90,90],a:'right'}));T('Note',Rr,y,{b:1,s:8.5,c:[90,90,90],a:'right'});y+=1.5;doc.setDrawColor(200);doc.line(L,y,Rr,y);y+=4.5};
 hdr();
 ms.forEach(p=>{need(7);if(y>278){page();hdr()}const r=a.rows.find(x=>x.uid===p.uid);T(doc.splitTextToSize(pt(p.name),44)[0],L,y,{s:9});
  if(r){CATS.forEach(([k],i2)=>T(fmt(r.s[k]),cols[2+i2]+14,y,{s:9,a:'right'}));T(fmt(r.own),Rr,y,{b:1,s:9,a:'right'})}else T('nicht abgegeben',cols[2],y,{s:9,c:[130,130,130]});y+=5.5});
 doc.setDrawColor(200);doc.line(L,y-3.5,Rr,y-3.5);y+=.5;T('Gruppe Ø',L,y,{b:1,s:9});CATS.forEach(([k],i2)=>T(fmt(a.means[k]),cols[2+i2]+14,y,{b:1,s:9,a:'right'}));T(fmt(a.note),Rr,y,{b:1,s:9,a:'right',c:AC});y+=9;
 const notes=a.rows.filter(r=>r.note);if(notes.length){need(14);T('Notizen der Teilnehmer',L,y,{b:1,s:11});y+=6;notes.forEach(r=>{wrap(r.name+': '+r.note.replace(/\s*\n\s*/g,' '),Rr-L,{s:9})})}});
doc.setProperties({title:'Schulverkostung '+m.title,author:m.leaderName,creator:'Weintagebuch'});
const blob=doc.output('blob');
if(await saveFile(blob,`Schulverkostung-${fname(m.title)}-${today()}.pdf`))toast('PDF erstellt')}
catch(e){console.error(e);toast('Das PDF konnte nicht erstellt werden.')}
if($('#xp'))$('#xp').disabled=false}

/* ================= Einstieg ================= */
window.WTSchule={
render(sub){active=true;
 const m=/^b-([A-Za-z0-9]{20})$/.exec(sub||'');
 if(m){try{history.replaceState(null,'','#schule')}catch(e){}go({n:'join',sid:m[1]});fresh=false;return}
 if(role&&(V.n==='leader'||V.n==='tester')){go(V);return}
 const a=jget(LSA);
 if(fresh&&a&&a.sid){fresh=false;resume(a);return}
 fresh=false;go('start')},
leave(){active=false;if(scanStop){scanStop();scanStop=null}},
_t:{agg,rankW,rnd,parseInvite,qrSvg}};
})();
