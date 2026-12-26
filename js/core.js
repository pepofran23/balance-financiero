/* Balance financiero · núcleo: utilidades, iconos, estado, categorías, cuentas cifradas y copias.
   Scripts clásicos que comparten el ámbito global; el orden de carga está en index.html. */
'use strict';

/* ---------- utilidades ---------- */
var MESES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
var MESES_L=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
var DIAS=['lun','mar','mié','jue','vie','sáb','dom'];
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ym(s){var p=String(s).split('-');return (+p[0])*12+(+p[1])-1}
function idxToYm(i){return Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0')}
function lab(i){return MESES[i%12]+' '+String(Math.floor(i/12)).slice(2)}
function labL(i){return MESES_L[i%12]+' '+Math.floor(i/12)}
function labC(i){return MESES_L[i%12].charAt(0).toUpperCase()+MESES_L[i%12].slice(1)+' '+Math.floor(i/12)}
var nf=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0});
var nf2=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',minimumFractionDigits:2,maximumFractionDigits:2});
function money(n){return nf.format(Math.round(n||0))}
function money2(n){return nf2.format(Math.round((n||0)*100)/100)}
function signed(n){return (n>0?'+':'')+money(n)}
function compact(n){var a=Math.abs(n),s=n<0?'-':'';if(a>=1e6)return s+(a/1e6).toFixed(a>=1e7?0:1).replace('.',',')+' M';if(a>=1e3)return s+Math.round(a/1e3)+' mil';return s+Math.round(a)}
function fmtIn(n){return String(Math.round(n*100)/100).replace('.',',')}
function pctTxt(p){return Math.round(p*100)+'%'}
function parseAmount(v){
  if(typeof v==='number')return v;
  var s=String(v==null?'':v).replace(/[^\d.,\-]/g,'');
  if(!s||s==='-')return NaN;
  var hasC=s.indexOf(',')>-1,hasP=s.indexOf('.')>-1;
  if(hasC&&hasP){s=s.replace(/\./g,'').replace(',','.')}
  else if(hasC){s=s.replace(',','.')}
  else if(hasP&&/^-?\d{1,3}(\.\d{3})+$/.test(s)){s=s.replace(/\./g,'')}
  return parseFloat(s);
}
function uid(){return 'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
var TODAY=new Date(), NOW=TODAY.getFullYear()*12+TODAY.getMonth();
function today0(){var d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function dim(idx){return new Date(Math.floor(idx/12),idx%12+1,0).getDate()}
function normTxt(s){return String(s||'').trim().toLowerCase().replace(/\s+/g,' ')}

/* ---------- iconos (SVG en línea, sin dependencias) ---------- */
var ICONS={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r=".8"/><circle cx="3.5" cy="12" r=".8"/><circle cx="3.5" cy="18" r=".8"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/>',
  calendar:'<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/>',
  scale:'<path d="M12 3v18M6 21h12M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/>',
  trend:'<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>',
  coins:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  pie:'<path d="M21 12a9 9 0 1 1-9-9"/><path d="M12 3a9 9 0 0 1 9 9h-9z"/>',
  sliders:'<path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert:'<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18h.01"/>',
  up:'<path d="M7 17L17 7M9 7h8v8"/>',
  down:'<path d="M7 7l10 10M17 9v8H9"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  upload:'<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  logout:'<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  repeat:'<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',
  chev:'<path d="M9 6l6 6-6 6"/>',
  wallet:'<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H19v4"/><path d="M3 7.5V18a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5.5A2.5 2.5 0 0 1 3 7.5z"/><circle cx="16.5" cy="14.5" r="1.1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  left:'<path d="M15 6l-6 6 6 6"/>',
  right:'<path d="M9 6l6 6-6 6"/>',
  more:'<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>'
};
function ic(n,cls){return '<svg class="ic'+(cls?' '+cls:'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[n]||'')+'</svg>'}

/* ---------- estado ---------- */
/* v4 agrega (todos opcionales, nada se borra ni se renombra):
   - item.dia, item.pago, item.tarjeta      día de vencimiento, medio de pago y tarjeta
   - S.presup {global,cats}                 presupuesto mensual y límites por categoría
   - meta.acum, meta.mensual, meta.cat, meta.aportes   seguimiento de metas */
var STATE_V=4;
function emptyState(){
  var d=new Date(),ini=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  return {v:STATE_V,config:{inicio:ini,ahorro:0,uso:0,meses:12,sobrante:true},items:[],cats:{ingreso:[],egreso:[]},view:null,conf:{},metas:[],presup:{global:0,cats:{}},retiros:[]};
}
var S=emptyState();
function ensureState(){
  if(!S.config)S.config=emptyState().config;
  if(!S.items)S.items=[];
  if(!S.cats)S.cats={ingreso:[],egreso:[]};
  if(!S.conf)S.conf={};
  if(!S.metas)S.metas=[];
  if(!S.presup)S.presup={global:0,cats:{}};
  if(!S.presup.cats)S.presup.cats={};
  delete S.cardMap; // se usó un día para recordar categorías por comercio; ya no hace falta
  if(!(S.presup.global>=0))S.presup.global=0;
  if(S.config.sobrante===undefined)S.config.sobrante=true;
  S.items=S.items.filter(function(i){return i&&i.id&&i.inicio&&(i.tipo==='ingreso'||i.tipo==='egreso')});
  S.items.forEach(function(i){i.monto=+i.monto||0;i.cuotas=parseInt(i.cuotas,10)||0;if(!i.cat)i.cat='Sin categoría';if(i.ef!==undefined){i.ef=+i.ef;if(!(i.ef>0))delete i.ef}});
  ['ingreso','egreso'].forEach(function(t){
    if(!S.cats[t])S.cats[t]=[];
    S.cats[t]=S.cats[t].map(function(c){return typeof c==='string'?{name:c,fija:false}:c});
    S.items.forEach(function(i){if(i.tipo===t&&!S.cats[t].some(function(c){return c.name===i.cat}))S.cats[t].push({name:i.cat,fija:false})});
  });
  S.cats.egreso.forEach(function(c){c.ahorro=!!c.ahorro;if(c.ini!==undefined)c.ini=+c.ini||0});
  /* Retiros de ahorro: {id, cat, mes:'YYYY-MM', monto, desc}. Bajan el saldo de ese ahorro; no cuentan como gasto del mes. */
  if(!Array.isArray(S.retiros))S.retiros=[];
  S.retiros=S.retiros.filter(function(t){return t&&/^\d{4}-\d{2}$/.test(t.mes||'')&&t.cat&&+t.monto>0});
  S.retiros.forEach(function(t){if(!t.id)t.id=uid();t.monto=+t.monto;t.desc=String(t.desc||'')});
  S.colchon=colchonNorm(S.colchon);
  S.metas.forEach(function(m){
    if(!m.id)m.id=uid();
    m.acum=+m.acum||0;m.mensual=+m.mensual||0;m.cat=m.cat||'';
    if(!Array.isArray(m.aportes))m.aportes=[];
  });
  S.v=STATE_V;
  invalidate();
}
function catList(t){return S.cats[t]}
function allCats(t){return S.cats[t].map(function(c){return c.name})}
function isFija(t,name){var c=S.cats[t].filter(function(x){return x.name===name})[0];return !!(c&&c.fija)}
function isAh(name){var c=S.cats.egreso.filter(function(x){return x.name===name})[0];return !!(c&&c.ahorro)}
function canonCat(t,name){var n=String(name).trim().toLowerCase(),c=S.cats[t].filter(function(x){return x.name.toLowerCase()===n})[0];return c?c.name:String(name).trim()}
var SUGERIDAS={
  ingreso:[{name:'Sueldo',fija:true},{name:'Horas extras',fija:false},{name:'SAC',fija:false},{name:'Extras',fija:false}],
  egreso:[{name:'Alquiler',fija:true,ahorro:false},{name:'Servicios',fija:true,ahorro:false},{name:'Seguro',fija:true,ahorro:false},{name:'Suscripciones',fija:true,ahorro:false},{name:'Telefonía',fija:true,ahorro:false},{name:'Hogar',fija:true,ahorro:false},{name:'Macro',fija:false,ahorro:false},{name:'Bancor',fija:false,ahorro:false},{name:'Mercado Pago',fija:false,ahorro:false},{name:'Préstamos',fija:false,ahorro:false},{name:'Otros gastos fijos',fija:true,ahorro:false},{name:'Ahorro',fija:true,ahorro:true}]
};
var PAGOS=['Efectivo','Débito','Tarjeta de crédito','Transferencia','Débito automático','Otro'];

/* ---------- avisos ---------- */
var toastTimer=null;
function setStatus(t){var el=$('#status');if(el)el.textContent=t}
function toast(msg,kind){
  var el=$('#toast');if(!el)return;
  el.className='toast'+(kind?' '+kind:'');el.textContent=msg;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.hidden=true},4200);
}

/* ---------- almacenamiento y cifrado ---------- */
/* Cada cuenta vive solo en este navegador. La clave nunca se guarda: se usa para
   derivar una llave (PBKDF2) que cifra los datos con AES-GCM. Las claves de
   almacenamiento NO cambiaron respecto de la versión anterior. */
var USERS_KEY='bf-users-v1',DATA_PREFIX='bf-data-v1-',memStore={},memOnly=false;
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return memStore[k]||null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){memStore[k]=v;memOnly=true}}
function lsDel(k){try{localStorage.removeItem(k)}catch(e){}delete memStore[k]}
function getUsers(){try{return JSON.parse(lsGet(USERS_KEY)||'{}')||{}}catch(e){return {}}}
function putUsers(u){lsSet(USERS_KEY,JSON.stringify(u))}
var enc=new TextEncoder(),dec=new TextDecoder();
function b64(buf){var s='',b=new Uint8Array(buf);for(var i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s)}
function unb64(s){var bin=atob(s),b=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return b}
function deriveKey(pass,salt){
  return crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']).then(function(km){
    return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:250000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  });
}
function encryptRaw(key,text){
  var iv=crypto.getRandomValues(new Uint8Array(12));
  return crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,enc.encode(text)).then(function(ct){return {iv:b64(iv),ct:b64(ct)}});
}
function decryptJson(key,pack){
  return crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(pack.iv)},key,unb64(pack.ct)).then(function(buf){return JSON.parse(dec.decode(buf))});
}
var session=null,saveTimer=null,chain=Promise.resolve();
function persist(){
  invalidate();
  if(!session)return;
  if(typeof syTouch==='function')syTouch();
  setStatus('Guardando…');
  clearTimeout(saveTimer);
  saveTimer=setTimeout(saveNow,400);
}
function saveNow(){
  clearTimeout(saveTimer);
  if(!session)return chain;
  var sess=session,snap=JSON.stringify(S);
  chain=chain.then(function(){return encryptRaw(sess.key,snap)}).then(function(pack){
    lsSet(DATA_PREFIX+sess.user,JSON.stringify(pack));
    setStatus(memOnly?'Este navegador no permite guardar: los datos se pierden al cerrar':'Guardado y cifrado en este navegador');
  }).catch(function(){setStatus('No se pudo guardar')});
  return chain;
}
function downloadFile(name,text,type){
  var blob=new Blob([text],{type:type||'text/plain'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
}
function stamp(){var d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')}

/* ---------- pantalla de acceso ---------- */
var authMode='login';
function normUser(u){return String(u||'').trim().toLowerCase()}
function authMsg(t,ok){var m=$('#au-msg');if(!m)return;m.hidden=!t;m.textContent=t||'';m.className='wide alert'+(ok?' ok':'')}
function renderAuth(msg,ok,user){
  var el=$('#auth'),users=getUsers(),has=Object.keys(users).length>0;
  var create=authMode==='create',cloud=authMode==='sync',h='';
  h+='<div class="authwrap"><div class="auth-brand"><span class="logo">'+ic('scale')+'</span><div><b>Balance financiero</b><small>Planificá, confirmá y controlá tu plata</small></div></div>';
  h+='<div class="card auth"><h1>'+(create?'Crear tu cuenta':(cloud?'Traer mis datos de la nube':'Ingresar'))+'</h1><p class="note" style="margin:4px 0 16px">Planificá ingresos, egresos, cuotas y ahorros, y compará tu plan con lo que realmente pasó.</p>';
  h+='<div class="seg" role="group" aria-label="Acceso"><button type="button" data-auth="login" aria-pressed="'+(!create&&!cloud)+'">Ingresar</button><button type="button" data-auth="create" aria-pressed="'+create+'">Crear cuenta</button><button type="button" data-auth="sync" aria-pressed="'+cloud+'">Desde la nube</button></div>';
  h+='<form class="form" id="f-auth" style="margin-top:16px">';
  h+='<label class="f wide">Usuario<input id="au-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" value="'+esc(user||'')+'"></label>';
  h+='<label class="f wide">Clave<input id="au-pass" name="password" type="password" autocomplete="'+(create?'new-password':'current-password')+'"></label>';
  if(create)h+='<label class="f wide">Repetí la clave<input id="au-pass2" name="password2" type="password" autocomplete="new-password"></label><div class="note wide">Usuario de 3 a 30 letras, números, punto, guion o guion bajo. Clave de al menos 8 caracteres.</div>';
  if(cloud)h+='<div class="note wide">Ingresá el mismo usuario y clave que usás en el otro dispositivo para traer tus datos acá. Antes tenés que haber activado «Sincronizar entre dispositivos» en Ajustes y datos desde el otro dispositivo.</div>';
  if(!has&&!create&&!cloud)h+='<div class="note wide">Todavía no hay cuentas en este navegador. Si es tu primera vez, tocá «Crear cuenta»; si tenés un archivo de copia, usá «Restaurar copia».</div>';
  h+='<div class="wide alert" id="au-msg" hidden></div>';
  h+='<div class="wide"><button class="btn block" type="submit" id="au-go">'+(create?'Crear cuenta':(cloud?'Traer mis datos':'Ingresar'))+'</button></div></form>';
  h+='<div class="note secure">'+ic('shield')+'<span>Tus datos se guardan <b>cifrados en este navegador</b>. Solo salen de acá, siempre cifrados con tu clave, si activás la sincronización entre dispositivos. Si olvidás la clave no hay forma de recuperarlos: descargá copias desde Ajustes.</span></div>';
  h+='<div class="note" style="margin-top:12px"><label class="btn ghost sm" for="rs-file" style="cursor:pointer">'+ic('upload')+'Restaurar copia</label><input type="file" id="rs-file" accept=".json,application/json" hidden> <span>si ya tenés un archivo de copia.</span></div>';
  h+='</div></div>';
  el.innerHTML=h;
  el.hidden=false;$('#app').hidden=true;
  authMsg(msg,ok);
}
function startSession(user,key,state){
  session={user:user,key:key};
  S=state;ensureState();
  /* Una sola vez por cuenta: Macro, Bancor y Mercado Pago pasan a ser categorías propias (se guarda una copia antes). */
  var movidos=0,migro=false;
  if(!S.migEnt){
    var raw0=lsGet(DATA_PREFIX+user);if(raw0)lsSet(DATA_PREFIX+user+'-preentidades',raw0);
    movidos=migrarEntidades();S.migEnt=1;migro=true;
  }
  $('#auth').hidden=true;$('#app').hidden=false;
  $('#who').textContent=user;
  $('#avatar').textContent=user.charAt(0).toUpperCase();
  setStatus('Sesión iniciada');
  renderAll();
  if(migro){persist();if(movidos)toast(movidos+(movidos===1?' movimiento pasó':' movimientos pasaron')+' de «Tarjeta» a su categoría (Macro, Bancor o Mercado Pago)','ok')}
  if(typeof syStart==='function')syStart();
}
function submitAuth(e){
  e.preventDefault();
  if(authMode==='sync'){syLoginSubmit();return}
  var u=normUser($('#au-user').value),p=$('#au-pass').value,btn=$('#au-go');
  if(!(window.crypto&&crypto.subtle)){authMsg('Este navegador no tiene el cifrado necesario. Abrí la app con HTTPS en un navegador actualizado.');return}
  if(!/^[a-z0-9._-]{3,30}$/.test(u)){authMsg('El usuario debe tener entre 3 y 30 letras, números, punto, guion o guion bajo.');return}
  var users=getUsers();
  btn.disabled=true;authMsg('');
  if(authMode==='create'){
    if(users[u]){btn.disabled=false;authMsg('Ese usuario ya existe en este navegador. Elegí otro o ingresá.');return}
    if(p.length<8){btn.disabled=false;authMsg('La clave debe tener al menos 8 caracteres.');return}
    if(p!==$('#au-pass2').value){btn.disabled=false;authMsg('Las dos claves no coinciden.');return}
    var salt=crypto.getRandomValues(new Uint8Array(16));
    deriveKey(p,salt).then(function(key){
      return encryptRaw(key,JSON.stringify({ok:1})).then(function(check){
        users[u]={salt:b64(salt),check:check};putUsers(users);
        startSession(u,key,emptyState());
        return saveNow();
      });
    }).catch(function(){btn.disabled=false;authMsg('No se pudo crear la cuenta.')});
  }else{
    var rec=users[u];
    if(!rec){btn.disabled=false;authMsg(Object.keys(users).length?'Usuario o clave incorrectos.':'No hay cuentas en este navegador. Tocá «Crear cuenta» o restaurá una copia.');return}
    deriveKey(p,unb64(rec.salt)).then(function(key){
      return decryptJson(key,rec.check).then(function(){
        var raw=lsGet(DATA_PREFIX+u),pack=raw?JSON.parse(raw):null;
        if(!pack)return {key:key,state:emptyState()};
        return decryptJson(key,pack).then(function(d){
          var ok=d&&d.items&&d.config;
          /* Migración: antes de abrir con el formato nuevo, se guarda una copia intacta (cifrada) del estado anterior. */
          if(ok&&(d.v||0)<STATE_V&&!lsGet(DATA_PREFIX+u+'-pre4'))lsSet(DATA_PREFIX+u+'-pre4',raw);
          return {key:key,state:ok?d:emptyState()};
        });
      });
    }).then(function(r){startSession(u,r.key,r.state)}).catch(function(){btn.disabled=false;authMsg('Usuario o clave incorrectos.')});
  }
}
function restoreFile(file){
  var rd=new FileReader();
  rd.onload=function(){
    try{
      var o=JSON.parse(rd.result);
      if(!o||o.app!=='balance-financiero'||!/^[a-z0-9._-]{3,30}$/.test(o.user||'')||!o.salt||!o.check||!o.data)throw new Error('formato');
      var users=getUsers();
      if(users[o.user]){renderAuth('Ya hay una cuenta «'+o.user+'» en este navegador. Ingresá con ella.',false,o.user);return}
      users[o.user]={salt:o.salt,check:o.check};putUsers(users);
      lsSet(DATA_PREFIX+o.user,JSON.stringify(o.data));
      authMode='login';
      renderAuth('Copia restaurada. Ingresá con la clave de esa cuenta.',true,o.user);
    }catch(err){renderAuth('El archivo no es una copia válida.',false)}
  };
  rd.readAsText(file);
}
function backupPayload(pack){
  var rec=getUsers()[session.user];
  return JSON.stringify({app:'balance-financiero',v:1,user:session.user,salt:rec.salt,check:rec.check,data:pack});
}
function backup(){
  saveNow().then(function(){
    downloadFile('balance-'+session.user+'-'+stamp()+'.json',backupPayload(JSON.parse(lsGet(DATA_PREFIX+session.user)||'null')),'application/json');
    setStatus('Copia cifrada descargada');toast('Copia cifrada descargada','ok');
  });
}
function backupPre4(){
  var raw=lsGet(DATA_PREFIX+session.user+'-pre4');
  if(!raw){toast('No hay copia previa a la actualización');return}
  downloadFile('balance-'+session.user+'-antes-de-v4.json',backupPayload(JSON.parse(raw)),'application/json');
  toast('Copia previa descargada','ok');
}
function logout(){saveNow().then(function(){location.reload()})}
function deleteAccount(){
  var u=session.user,users=getUsers();
  delete users[u];putUsers(users);
  [DATA_PREFIX+u,DATA_PREFIX+u+'-pre4',DATA_PREFIX+u+'-preimport'].forEach(lsDel);
  if(typeof syForget==='function')syForget(u);
  session=null;location.reload();
}

/* ---------- importar / combinar datos (sin duplicar) ---------- */
function itemSig(i){return [i.tipo,normTxt(i.cat),normTxt(i.desc),i.inicio,Math.round(i.monto*100),i.cuotas,normTxt(i.tarjeta)].join('|')}
function normalizeIncoming(d){
  var keep=S;S=d;ensureState();var out=S;S=keep;invalidate();return out;
}
function mergeInto(inc){
  var sigs={},ids={},added=0,skipped=0;
  S.items.forEach(function(i){sigs[itemSig(i)]=1;ids[i.id]=1});
  inc.items.forEach(function(i){
    if(ids[i.id]||sigs[itemSig(i)]){skipped++;return}
    S.items.push(i);ids[i.id]=1;sigs[itemSig(i)]=1;added++;
    Object.keys(inc.conf).forEach(function(k){if(k.split('|')[0]===i.id&&!S.conf[k])S.conf[k]=inc.conf[k]});
  });
  ['ingreso','egreso'].forEach(function(t){inc.cats[t].forEach(function(c){if(!S.cats[t].some(function(x){return x.name.toLowerCase()===c.name.toLowerCase()}))S.cats[t].push(c)})});
  var mids={};S.metas.forEach(function(m){mids[m.id]=1});
  inc.metas.forEach(function(m){if(!mids[m.id])S.metas.push(m)});
  var rids={};S.retiros.forEach(function(t){rids[t.id]=1});
  (inc.retiros||[]).forEach(function(t){if(!rids[t.id]){S.retiros.push(t);rids[t.id]=1}});
  S.cats.egreso.forEach(function(c){var o=inc.cats.egreso.filter(function(x){return x.name===c.name})[0];if(o&&!(c.ini>0)&&o.ini>0)c.ini=o.ini});
  Object.keys(inc.presup.cats).forEach(function(k){if(!(S.presup.cats[k]>0))S.presup.cats[k]=inc.presup.cats[k]});
  if(!(S.presup.global>0))S.presup.global=inc.presup.global;  ensureState();
  return {added:added,skipped:skipped};
}
function snapshotBefore(){var raw=lsGet(DATA_PREFIX+session.user);if(raw)lsSet(DATA_PREFIX+session.user+'-preimport',raw)}
function exportJson(){
  downloadFile('balance-datos-'+session.user+'-'+stamp()+'.json',JSON.stringify({app:'balance-financiero-datos',v:STATE_V,exportado:new Date().toISOString(),data:S},null,1),'application/json');
  toast('Datos exportados sin cifrar. Guardalos en un lugar seguro.','ok');
}
/* Acepta datos sin cifrar o una copia cifrada de ESTA misma cuenta. mode: 'merge' | 'replace' */
function importDataFile(file,mode){
  var rd=new FileReader();
  rd.onload=function(){
    var o;
    try{o=JSON.parse(rd.result)}catch(e){toast('El archivo no es un JSON válido');return}
    function apply(d){
      if(!d||!Array.isArray(d.items)||!d.config){toast('El archivo no tiene el formato de esta app');return}
      var inc=normalizeIncoming(JSON.parse(JSON.stringify(d)));
      snapshotBefore();
      if(mode==='replace'){S=inc;ensureState();persist();renderAll();toast('Datos reemplazados ('+S.items.length+' movimientos)','ok')}
      else{var r=mergeInto(inc);persist();renderAll();toast('Se agregaron '+r.added+' movimientos'+(r.skipped?' y se omitieron '+r.skipped+' repetidos':''),'ok')}
    }
    if(o&&o.app==='balance-financiero-datos')apply(o.data);
    else if(o&&o.app==='balance-financiero'&&o.data){
      var rec=getUsers()[session.user];
      if(o.user!==session.user||!rec||o.salt!==rec.salt){toast('Esa copia cifrada es de otra cuenta. Restaurala desde la pantalla de acceso.');return}
      decryptJson(session.key,o.data).then(apply).catch(function(){toast('No se pudo abrir la copia con tu clave')});
    }else toast('El archivo no es una copia ni un export de esta app');
  };
  rd.readAsText(file);
}
