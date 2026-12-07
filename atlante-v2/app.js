const $=i=>document.getElementById(i);
const LIB='https://tiles.openfreemap.org/styles/liberty';
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let me,dest,start,route=store.get('route'),view='road',globe=false,traffic=false,key=store.get('tt')||'',nav=null,marker,pinM,watch,center=false;
const say=t=>$('msg').textContent=t;
function baseStyle(){const l=[{id:'bg',type:'background',paint:{'background-color':'#9fc6d4'}},{id:'land',type:'fill',source:'c',paint:{'fill-color':'#e9eed7'}},{id:'bord',type:'line',source:'c',paint:{'line-color':'#718a7c'}},{id:'dots',type:'circle',source:'p',paint:{'circle-radius':2.5,'circle-color':'#0d2530'},minzoom:3}];
if(navigator.onLine||navigator.serviceWorker?.controller)l.push({id:'names',type:'symbol',source:'p',minzoom:3,layout:{'text-field':['get','n'],'text-font':['Noto Sans Regular'],'text-size':12,'text-offset':[0,1]}});
return{version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',sources:{c:{type:'geojson',data:WORLD.c},p:{type:'geojson',data:WORLD.p}},layers:l}}
const satStyle={version:8,sources:{s:{type:'raster',tileSize:256,maxzoom:14,tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'],attribution:'Sentinel-2 cloudless 2020 by EOX (Copernicus), CC BY-NC-SA'}},layers:[{id:'s',type:'raster',source:'s'}]};
const map=new maplibregl.Map({container:'map',style:baseStyle(),center:[12.5,42],zoom:4,maxPitch:85});
async function setView(v){view=v;let s;
if(v=='sat'&&navigator.onLine)s=satStyle;else try{const r=await fetch(LIB);if(!r.ok)throw 0;s=await r.json()}catch{s=baseStyle()}
map.setStyle(s,{diff:false})}
map.on('style.load',()=>{map.setProjection({type:globe?'globe':'mercator'});
if(traffic&&key&&navigator.onLine){map.addSource('tr',{type:'raster',tileSize:256,tiles:[`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${key}`],attribution:'Traffico © TomTom'});map.addLayer({id:'tr',type:'raster',source:'tr'})}
map.addSource('rt',{type:'geojson',data:line()});
map.addLayer({id:'rt0',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':10}});
map.addLayer({id:'rt1',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#b3296f','line-width':6}})});
const line=()=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:route?route.coords:[]}});
const meters=(a,b)=>new maplibregl.LngLat(...a).distanceTo(new maplibregl.LngLat(...b));
function locate(follow){center=follow;
if(!isSecureContext||!navigator.geolocation)return say('La posizione richiede che l’app sia aperta da un indirizzo https.');
if(me&&center){map.flyTo({center:me,zoom:16});center=false}
if(watch!=null)return;say('Cerco la tua posizione…');
watch=navigator.geolocation.watchPosition(p=>{const first=!me;me=[p.coords.longitude,p.coords.latitude];
if(!marker){const e=document.createElement('div');e.className='me';marker=new maplibregl.Marker({element:e}).setLngLat(me).addTo(map)}else marker.setLngLat(me);
if(first)say(`Posizione trovata (precisione ${Math.round(p.coords.accuracy)} m)`);
if(center){map.flyTo({center:me,zoom:16});center=false}
if(nav){const st=nav.steps[nav.i];map.easeTo({center:me,zoom:17,pitch:65,bearing:p.coords.heading??map.getBearing()});if(st&&meters(me,st.p)<40){speak(st.t);nav.i++}}},
e=>{say(e.code==1?'Permesso negato: abilita la posizione nelle impostazioni del browser.':'Segnale GPS non disponibile. Riprova all’aperto.');navigator.geolocation.clearWatch(watch);watch=null},{enableHighAccuracy:true,maximumAge:2000,timeout:30000})}
function speak(t){say(t);if('speechSynthesis'in window){const u=new SpeechSynthesisUtterance(t);u.lang='it-IT';speechSynthesis.speak(u)}}
const norm=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
async function search(q){
if(navigator.onLine)try{const c=map.getCenter(),j=await(await fetch(`https://photon.komoot.io/api/?limit=6&q=${encodeURIComponent(q)}&lat=${c.lat}&lon=${c.lng}`)).json();
return j.features.map(f=>{const p=f.properties;return{n:[p.name||p.street,p.housenumber,p.city,p.country].filter(Boolean).join(', '),p:f.geometry.coordinates}})}catch{}
return WORLD.p.features.filter(f=>norm(f.properties.n).startsWith(norm(q))).slice(0,6).map(f=>({n:f.properties.n,p:f.geometry.coordinates}))}
let timer,seq=0;
for(const id of['from','to'])$(id).oninput=e=>{clearTimeout(timer);const q=e.target.value.trim(),n=++seq;if(id=='from')start=null;$('res').textContent='';if(q.length<3)return;
timer=setTimeout(async()=>{const r=await search(q);if(n!=seq)return;$('res').textContent='';
if(!r.length)say('Nessun risultato. Prova ad aggiungere la città.');
for(const h of r){const b=document.createElement('button');b.textContent=h.n;b.onclick=()=>{$('res').textContent='';$(id).value=h.n;if(id=='from')start=h.p;else setDest(h.p);if(id=='from'&&dest)calc()};$('res').append(b)}},450)};
function setDest(p){dest=p;pinM?.remove();pinM=new maplibregl.Marker({color:'#b3296f'}).setLngLat(p).addTo(map);map.flyTo({center:p,zoom:Math.max(map.getZoom(),13)});calc()}
map.on('click',e=>{if(view=='fp'||nav)return;$('to').value=e.lngLat.lat.toFixed(5)+', '+e.lngLat.lng.toFixed(5);setDest(e.lngLat.toArray())});
const turn={left:'a sinistra',right:'a destra','slight left':'leggermente a sinistra','slight right':'leggermente a destra','sharp left':'tutto a sinistra','sharp right':'tutto a destra',straight:'dritto',uturn:'indietro'};
function text(s){const m=s.maneuver,on=s.name?' in '+s.name:'';if(m.type=='arrive')return'Sei arrivato';if(m.type=='depart')return'Parti'+on;if(/roundabout|rotary/.test(m.type))return`Alla rotonda, uscita ${m.exit||''}${on}`;return`Vai ${turn[m.modifier]||'avanti'}${on}`}
async function calc(){const a=start||me;if(!dest)return;
if(!navigator.onLine)return say('Sei offline: non posso calcolare nuovi percorsi. L’ultimo salvato resta sulla mappa.');
if(!a){locate(false);return say('Attendo il GPS: poi scegli di nuovo la destinazione, oppure scrivi la partenza.')}
const mode=$('mode').value;say('Calcolo il percorso…');
try{let list;
if(key){const j=await(await fetch(`https://api.tomtom.com/routing/1/calculateRoute/${a[1]},${a[0]}:${dest[1]},${dest[0]}/json?key=${key}&traffic=true&maxAlternatives=2&instructionsType=text&language=it-IT&travelMode=${{car:'car',foot:'pedestrian',bike:'bicycle'}[mode]}`)).json();
list=j.routes.map(r=>({coords:r.legs.flatMap(l=>l.points.map(p=>[p.longitude,p.latitude])),dur:r.summary.travelTimeInSeconds,dist:r.summary.lengthInMeters,delay:r.summary.trafficDelayInSeconds,steps:(r.guidance?.instructions||[]).map(i=>({p:[i.point.longitude,i.point.latitude],t:i.message}))}))}
else{const j=await(await fetch(`https://routing.openstreetmap.de/routed-${mode}/route/v1/driving/${a};${dest}?overview=full&geometries=geojson&steps=true&alternatives=true`)).json();
list=j.routes.map(r=>({coords:r.geometry.coordinates,dur:r.duration,dist:r.distance,steps:r.legs[0].steps.map(s=>({p:s.maneuver.location,t:text(s)}))}))}
list.sort((x,y)=>x.dur-y.dur);$('routes').textContent='';
list.forEach((r,i)=>{const b=document.createElement('button');b.textContent=`${i?'Alternativa':'Più veloce'}: ${Math.round(r.dur/60)} min, ${(r.dist/1000).toFixed(1)} km${r.delay?`, ${Math.round(r.delay/60)} min di traffico`:''}`;b.onclick=()=>pick(r,b);$('routes').append(b);if(!i)pick(r,b)});
const go=document.createElement('button');go.textContent='Avvia navigazione';go.className='on';go.onclick=()=>{if(nav){nav=null;go.textContent='Avvia navigazione';return say('Navigazione terminata')}nav={steps:route.steps,i:0};go.textContent='Termina';locate(true);speak(route.steps[0]?.t||'Si parte')};$('routes').append(go);
say(key?'Percorsi con traffico in tempo reale.':'Percorsi senza dati sul traffico. Tocca Traffico per attivarli.')}
catch{say(key?'Percorso non trovato. Controlla la chiave TomTom.':'Percorso non trovato. Riprova tra poco.')}}
function pick(r,b){route=r;store.set('route',r);map.getSource('rt')?.setData(line());for(const x of $('routes').children)if(x.textContent!='Termina'&&x.textContent!='Avvia navigazione')x.classList.remove('on');b.classList.add('on');
const bb=r.coords.reduce((q,c)=>q.extend(c),new maplibregl.LngLatBounds(r.coords[0],r.coords[0]));map.fitBounds(bb,{padding:70})}

$('mode').onchange=calc;
$('loc').onclick=()=>locate(true);
function flat(){$('pad').hidden=true;globe=false;map.setProjection({type:'mercator'})}
$('road').onclick=()=>{flat();map.easeTo({pitch:0,bearing:0});setView('road')};
$('sat').onclick=()=>{if(!navigator.onLine)return say('Il satellite richiede internet.');flat();setView('sat')};
$('globe').onclick=async()=>{$('pad').hidden=true;globe=true;await setView(navigator.onLine?'sat':'road');map.flyTo({zoom:1.6,pitch:0,bearing:0})};
$('b3d').onclick=async()=>{flat();await setView('road');map.easeTo({pitch:62,zoom:Math.max(map.getZoom(),16),bearing:-20,duration:1500})};
$('fp').onclick=async()=>{flat();await setView('road');view='fp';$('pad').hidden=false;map.flyTo({center:me||dest||map.getCenter(),zoom:19,pitch:82});say('Muoviti con le frecce.')};
$('pad').onclick=e=>{const k=e.target.dataset.k;if(k=='f'||k=='b')map.panBy([0,k=='f'?-120:120]);else if(k)map.rotateTo(map.getBearing()+(k=='l'?-30:30))};
$('traffic').onclick=()=>{if(!key){key=(prompt('Incolla la tua chiave API gratuita da developer.tomtom.com')||'').trim();if(!key)return;store.set('tt',key)}traffic=!traffic;$('traffic').classList.toggle('on',traffic);setView(view=='sat'?'sat':'road')};
$('save').onclick=async()=>{if(!navigator.serviceWorker?.controller)return say('Per scaricare: apri l’app da https e ricaricala una volta.');
const b=map.getBounds(),X=(l,z)=>Math.floor((l+180)/360*2**z),Y=(a,z)=>{const r=a*Math.PI/180;return Math.floor((1-Math.asinh(Math.tan(r))/Math.PI)/2*2**z)},t=[];
for(let z=0;z<=14;z++)for(let x=X(b.getWest(),z);x<=X(b.getEast(),z);x++)for(let y=Y(b.getNorth(),z);y<=Y(b.getSouth(),z);y++){t.push([z,x,y]);if(t.length>900)return say('Zona troppo grande: ingrandisci e riprova.')}
try{await fetch(LIB);const url=(await(await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0],n=2**14;let bad=0;
for(let i=0;i<t.length;i+=6){await Promise.all(t.slice(i,i+6).map(([z,x,y])=>fetch(url.replace('{z}',z).replace('{x}',((x%2**z)+2**z)%2**z).replace('{y}',y)).then(r=>{if(!r.ok)bad++},()=>bad++)));say(`Scarico la zona: ${Math.min(i+6,t.length)} di ${t.length}`)}
say(bad?`Scaricata con ${bad} parti mancanti. Riprova.`:'Zona salvata per l’uso offline.')}catch{say('Download non riuscito. Controlla la connessione.')}};
function net(){say(navigator.onLine?'Online: percorsi, ricerca indirizzi e satellite disponibili.':'Offline: usa le zone scaricate, il GPS e l’ultimo percorso.');setView('road')}
addEventListener('online',net);addEventListener('offline',net);
if('serviceWorker'in navigator&&location.protocol!='file:')navigator.serviceWorker.register('sw.js');
map.once('load',()=>{globe=true;net()});
