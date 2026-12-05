/* Balance financiero · sincronización entre dispositivos (Supabase).
   Cómo funciona:
   - Los datos que se suben son EXACTAMENTE el mismo paquete cifrado (AES-GCM) que ya se guarda en este
     navegador. La llave se deriva de tu clave y de la sal de la cuenta, y nunca sale del dispositivo.
   - La clave que se usa para entrar al servicio NO es tu clave: es un derivado distinto (PBKDF2 con otra sal),
     así el servidor no puede deducir la llave de cifrado ni tu clave.
   - La clave "anon" de abajo es pública por diseño: lo que protege los datos son las reglas de acceso por fila
     (cada usuario solo ve su propia fila) y el cifrado.
   - Cada subida lleva un número de versión: si otro dispositivo subió antes, no se pisa nada sin preguntar. */
'use strict';

var SYNC_URL='https://muygxhzekmskmpxxsnjt.supabase.co';
var SYNC_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11eWd4aHpla21za21weHhzbmp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MDIxMTksImV4cCI6MjExMjA3ODExOX0.fWeW1r9iSGH_Gt49s9WbTA3aGSU2LKkpqpKPiuEBmd8';
var SYNC_PREFIX='bf-sync-v1-';
var sy={rec:null,busy:false,resolving:false,msg:null,timer:null,suppress:false,dlg:false,lastPull:0,needAuth:false,seq:0,snooze:0,tokP:null};

/* ---------- registro local de la conexión ---------- */
function syKey(u){return SYNC_PREFIX+u}
function syLoad(u){try{return JSON.parse(lsGet(syKey(u))||'null')}catch(e){return null}}
function sySave(){if(sy.rec&&session)lsSet(syKey(session.user),JSON.stringify(sy.rec))}
function syForget(u){lsDel(syKey(u));lsDel(DATA_PREFIX+u+'-presync')}
function syNorm(e){return String(e||'').trim().toLowerCase()}
/* El servicio exige un email, pero la persona entra solo con su usuario: el email interno se arma a partir del usuario
   (huella SHA-256) y usa un dominio que no existe, así nunca recibe correos. */
var SYNC_DOMAIN='bf-sync.local';
function syEmailOf(user){
  return crypto.subtle.digest('SHA-256',enc.encode('bf-user|'+normUser(user))).then(function(h){return 'bf'+syHex(h).slice(0,40)+'@'+SYNC_DOMAIN});
}
function syUserOk(u){return /^[a-z0-9._-]{3,30}$/.test(u)}
function usrErr(m){var e=new Error(m);e.user=true;return e}
function syMsg(t,kind){sy.msg=t?{t:t,k:kind||'info'}:null;syUI()}

/* ---------- clave de acceso al servicio (derivada, distinta de la llave de cifrado) ---------- */
function syHex(buf){var b=new Uint8Array(buf),s='';for(var i=0;i<b.length;i++)s+=('0'+b[i].toString(16)).slice(-2);return s}
function syAuthPass(pass,email){
  return crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']).then(function(km){
    return crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('bf-auth|'+syNorm(email)),iterations:150000,hash:'SHA-256'},km,256);
  }).then(syHex);
}

/* ---------- red ---------- */
function syReq(method,path,body,token,extra){
  var h={'apikey':SYNC_KEY,'Authorization':'Bearer '+(token||SYNC_KEY),'Content-Type':'application/json'};
  if(extra)for(var k in extra)h[k]=extra[k];
  return fetch(SYNC_URL+path,{method:method,headers:h,body:body?JSON.stringify(body):undefined,cache:'no-store'}).then(function(r){
    return r.text().then(function(t){
      var j=null;try{j=t?JSON.parse(t):null}catch(e){}
      if(!r.ok){
        var er=new Error((j&&(j.msg||j.message||j.error_description))||('HTTP '+r.status));
        er.status=r.status;er.code=(j&&(j.error_code||j.code))||'';throw er;
      }
      return j;
    });
  },function(){var er=new Error('Sin conexión');er.offline=true;throw er});
}
function syTokens(j){return {access:j.access_token,refresh:j.refresh_token,exp:Math.floor(Date.now()/1000)+(j.expires_in||3600),uid:j.user&&j.user.id}}
function syApplyTokens(t){sy.rec.access=t.access;sy.rec.refresh=t.refresh;sy.rec.exp=t.exp;if(t.uid)sy.rec.uid=t.uid;sySave()}
function syToken(){
  var r=sy.rec;
  if(r.access&&r.exp-60>Date.now()/1000)return Promise.resolve(r.access);
  if(sy.tokP)return sy.tokP;
  sy.tokP=syReq('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:r.refresh}).then(function(j){
    sy.tokP=null;syApplyTokens(syTokens(j));return sy.rec.access;
  },function(e){sy.tokP=null;if(!e.offline)sy.needAuth=true;throw e});
  return sy.tokP;
}
function syRemote(light){
  return syToken().then(function(tk){
    return syReq('GET','/rest/v1/bf_datos?select='+(light?'version':'version,salt,data,updated_at'),null,tk);
  }).then(function(a){return a&&a[0]||null});
}
/* ver=0 inserta; si no, actualiza solo si la versión de la nube sigue siendo ver. Devuelve la fila o null si hubo choque. */
function syWrite(payload,salt,ver){
  return syToken().then(function(tk){
    var row={salt:salt,data:payload};
    if(!ver){
      row.user_id=sy.rec.uid;row.version=1;
      return syReq('POST','/rest/v1/bf_datos',row,tk,{Prefer:'return=representation'}).then(function(a){return a&&a[0]||null},function(e){if(e.status===409)return null;throw e});
    }
    row.version=ver+1;row.updated_at=new Date().toISOString();
    return syReq('PATCH','/rest/v1/bf_datos?user_id=eq.'+sy.rec.uid+'&version=eq.'+ver,row,tk,{Prefer:'return=representation'}).then(function(a){return a&&a[0]||null});
  });
}
function syPayload(){
  var u=session.user,rec=getUsers()[u];
  return {user:u,check:rec.check,pack:JSON.parse(lsGet(DATA_PREFIX+u))};
}
function syFail(e){
  if(e&&e.user)syMsg(e.message,'warn');
  else if(e&&e.offline)syMsg('Sin conexión. Se enviará cuando vuelva internet.','warn');
  else if(sy.needAuth)syMsg('Hay que volver a ingresar tu clave para seguir sincronizando.','warn');
  else syMsg('No se pudo sincronizar: '+((e&&e.message)||'error desconocido'),'warn');
}

/* ---------- enviar y traer ---------- */
function syPush(){
  if(!sy.rec||!session||sy.busy)return Promise.resolve();
  clearTimeout(sy.timer);
  sy.busy=true;syMsg('Enviando…');
  var seq0=sy.seq;
  return saveNow().then(function(){
    return syWrite(syPayload(),getUsers()[session.user].salt,sy.rec.version);
  }).then(function(row){
    if(!row)return syRemote().then(function(full){return full?syConflict(full,null):null});
    sy.rec.version=row.version;sy.rec.dirty=(sy.seq!==seq0);sy.rec.last=Date.now();sySave();
    if(sy.rec.dirty)sy.timer=setTimeout(syPush,1500);
    syMsg('Sincronizado '+hora(),'ok');
  }).catch(syFail).then(function(){sy.busy=false;syUI()});
}
function hora(){return new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}
function syPull(){
  if(!sy.rec||!session||sy.busy||sy.resolving)return Promise.resolve();
  sy.busy=true;sy.lastPull=Date.now();
  var next=null;
  return syRemote(true).then(function(l){
    var r=sy.rec;
    if(!l){r.version=0;r.dirty=true;sySave();next='push';return}
    if(l.version===r.version){if(r.dirty)next='push';else{r.last=Date.now();sySave();syMsg('Sincronizado '+hora(),'ok')}return}
    return syRemote().then(function(full){
      if(l.version>r.version&&!r.dirty)return syApplyRemote(full,null);
      return syConflict(full,null);
    });
  }).catch(syFail).then(function(){sy.busy=false;syUI();if(next==='push')return syPush()});
}
function syTouch(){
  if(!sy.rec||sy.suppress)return;
  sy.seq++;
  if(!sy.rec.dirty){sy.rec.dirty=true;sySave()}
  clearTimeout(sy.timer);sy.timer=setTimeout(syPush,3000);
  syUI();
}
function syStart(){
  sy.rec=syLoad(session.user);sy.needAuth=false;sy.msg=null;sy.busy=false;sy.snooze=0;
  if(sy.rec)syPull();
}

/* ---------- resolver diferencias ---------- */
function syRemoteState(full,p){
  var rec=getUsers()[session.user],kp;
  if(full.salt===rec.salt)kp=Promise.resolve(session.key);
  else if(p)kp=deriveKey(p,unb64(full.salt));
  else kp=Promise.reject(usrErr('La cuenta en la nube usa otra clave. Desconectá este dispositivo y volvé a activar la sincronización.'));
  return kp.then(function(key){
    return decryptJson(key,full.data.check).then(function(){return decryptJson(key,full.data.pack)}).then(function(d){
      if(!d||!Array.isArray(d.items)||!d.config)throw usrErr('Los datos de la nube no tienen el formato esperado.');
      return {key:key,state:d};
    },function(){throw usrErr('La clave no coincide con la de los datos de la nube.')});
  });
}
function syAdoptCrypto(full,key){var users=getUsers();users[session.user]={salt:full.salt,check:full.data.check};putUsers(users);session.key=key}
function syBackupLocal(){
  var u=session.user,raw=lsGet(DATA_PREFIX+u),rec=getUsers()[u];
  if(raw)lsSet(DATA_PREFIX+u+'-presync',JSON.stringify({salt:rec.salt,check:rec.check,pack:JSON.parse(raw)}));
}
function syApplyRemote(full,p){
  return syRemoteState(full,p).then(function(r){
    syBackupLocal();syAdoptCrypto(full,r.key);
    sy.suppress=true;S=normalizeIncoming(r.state);ensureState();persist();sy.suppress=false;
    sy.rec.version=full.version;sy.rec.dirty=false;sy.rec.last=Date.now();sySave();
    renderAll();syMsg('Datos traídos de la nube '+hora(),'ok');toast('Datos actualizados desde la nube','ok');
  });
}
function syMerge(full,p){
  return syRemoteState(full,p).then(function(r){
    syBackupLocal();syAdoptCrypto(full,r.key);
    var res=mergeInto(normalizeIncoming(r.state));
    sy.suppress=true;persist();sy.suppress=false;
    sy.rec.version=full.version;sy.rec.dirty=true;sySave();
    renderAll();toast('Se combinaron los datos (+'+res.added+' movimientos)','ok');
    return syPush();
  });
}
function syUseMine(full,p){
  var rec=getUsers()[session.user],kp;
  if(full.salt===rec.salt)kp=Promise.resolve();
  else if(p)kp=deriveKey(p,unb64(full.salt)).then(function(key){
    return decryptJson(key,full.data.check).then(function(){syAdoptCrypto(full,key)},function(){throw usrErr('La clave no coincide con la de la nube.')});
  });
  else kp=Promise.reject(usrErr('La cuenta en la nube usa otra clave. Desconectá este dispositivo y volvé a activar la sincronización.'));
  return kp.then(function(){
    syBackupLocal();
    sy.rec.version=full.version;sy.rec.dirty=true;sySave();
    return saveNow();
  }).then(syPush);
}
function syDlgClose(){var el=$('#modal3');if(el){el.hidden=true;el.innerHTML=''}sy.dlg=false}
function syDialog(title,body,btns){
  var el=$('#modal3');
  if(!el){el=document.createElement('div');el.id='modal3';document.body.appendChild(el)}
  var h='<div class="modal-back"></div><div class="modal" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="modal-h"><h2>'+esc(title)+'</h2></div><div class="modal-b">'+body+'<div class="actions end" style="margin-top:18px">';
  btns.forEach(function(b,i){h+='<button type="button" class="btn'+(b.cls?' '+b.cls:'')+'" data-sydlg="'+i+'">'+esc(b.label)+'</button>'});
  h+='</div></div></div>';
  el.innerHTML=h;el.hidden=false;sy.dlg=true;
  Array.prototype.forEach.call(el.querySelectorAll('[data-sydlg]'),function(b){
    b.addEventListener('click',function(){syDlgClose();btns[+b.getAttribute('data-sydlg')].fn()});
  });
  var f=el.querySelector('[data-sydlg]');if(f)f.focus();
}
function syWhen(iso){try{return new Date(iso).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'}).replace(/\.$/,'')}catch(e){return ''}}
/* full: fila de la nube. p: clave (solo al activar). auto: al activar, resolver sin preguntar si un lado está vacío. */
function syConflict(full,p,auto){
  if(sy.dlg)return Promise.resolve();
  if(!auto&&Date.now()<sy.snooze){syMsg('Hay cambios distintos en la nube y en este dispositivo. Resolvelo desde Ajustes y datos.','warn');return Promise.resolve()}
  function run(fn){sy.resolving=true;syMsg('Sincronizando…');fn().catch(syFail).then(function(){sy.resolving=false;syUI()})}
  return syRemoteState(full,p).then(function(r){return r.state},function(){return null}).then(function(rs){
    var mine=S.items.length,theirs=rs?rs.items.length:null;
    if(auto&&rs){
      if(mine===0)return run(function(){return syApplyRemote(full,p)});
      if(theirs===0)return run(function(){return syUseMine(full,p)});
    }
    var body='<p style="margin:0 0 10px">'+(auto?'En la nube ya hay datos guardados con este email.':'Este dispositivo y la nube tienen cambios distintos.')+' Elegí qué hacer:</p>'
      +'<ul class="note" style="margin:0 0 4px;padding-left:18px"><li><b>La nube</b>: '+(theirs===null?'datos de otro dispositivo':theirs+' movimientos')+', actualizada el '+esc(syWhen(full.updated_at))+'.</li><li><b>Este dispositivo</b>: '+mine+' movimientos'+(sy.rec&&sy.rec.dirty?' (con cambios sin enviar)':'')+'.</li></ul>'
      +'<p class="note" style="margin:8px 0 0">Antes de cambiar nada se guarda una copia de lo que hay en este dispositivo.</p>';
    syDialog('Elegí qué datos conservar',body,[
      {label:'Combinar los dos',fn:function(){run(function(){return syMerge(full,p)})}},
      {label:'Usar los de la nube',cls:'ghost',fn:function(){run(function(){return syApplyRemote(full,p)})}},
      {label:'Usar los de este dispositivo',cls:'ghost',fn:function(){run(function(){return syUseMine(full,p)})}},
      {label:'Decidir después',cls:'ghost',fn:function(){sy.snooze=Date.now()+600000;syMsg('Pendiente: elegí qué datos conservar.','warn');if(!sy.rec)return}}
    ]);
  });
}

/* ---------- activar en este dispositivo (cuenta ya abierta) ---------- */
function syEnable(p){
  var rec=getUsers()[session.user],email;
  syMsg('Conectando…');
  return deriveKey(p,unb64(rec.salt)).then(function(k){return decryptJson(k,rec.check)}).then(null,function(){throw usrErr('La clave no es correcta.')})
  .then(function(){return syEmailOf(session.user)})
  .then(function(em){email=em;return syAuthPass(p,email)})
  .then(function(ap){
    return syReq('POST','/auth/v1/signup',{email:email,password:ap}).then(null,function(e){
      if(e.offline)throw e;
      if(e.status===422||e.status===400||/already|registered/i.test(String(e.code)+e.message)){
        return syReq('POST','/auth/v1/token?grant_type=password',{email:email,password:ap}).then(null,function(e2){
          if(e2.offline)throw e2;
          throw usrErr('El usuario «'+session.user+'» ya existe en la nube con otra clave. Usá la misma clave que tiene en tu otro dispositivo, o elegí otro usuario.');
        });
      }
      throw e;
    });
  }).then(function(j){
    if(!j||!j.access_token)throw usrErr('El servicio pidió confirmar el email antes de seguir. Avisá para desactivar esa opción.');
    var t=syTokens(j);
    sy.rec={email:email,uid:t.uid,access:t.access,refresh:t.refresh,exp:t.exp,version:0,dirty:true,last:0};
    sySave();sy.needAuth=false;
    return syRemote();
  }).then(function(full){
    if(!full)return syPush();
    return syConflict(full,p,true);
  });
}
function syReauth(p){
  var r=sy.rec;
  return syAuthPass(p,r.email).then(function(ap){return syReq('POST','/auth/v1/token?grant_type=password',{email:r.email,password:ap})}).then(function(j){
    syApplyTokens(syTokens(j));sy.needAuth=false;syMsg('Reconectado','ok');return syPull();
  },function(e){if(e.offline)throw e;throw usrErr('La clave no es correcta.')});
}
function syDisconnect(){
  var r=sy.rec;if(!r)return;
  clearTimeout(sy.timer);
  if(r.access)syReq('POST','/auth/v1/logout',null,r.access).then(null,function(){});
  syForget(session.user);sy.rec=null;sy.msg=null;sy.needAuth=false;syUI();
  toast('Este dispositivo ya no se sincroniza','ok');
}
function syWipeCloud(){
  syMsg('Borrando…');
  return syToken().then(function(tk){return syReq('DELETE','/rest/v1/bf_datos?user_id=eq.'+sy.rec.uid,null,tk)}).then(function(){
    sy.rec.version=0;sy.rec.dirty=true;sySave();syMsg('Se borraron los datos de la nube. Se volverán a subir en el próximo cambio.','ok');
  });
}

/* ---------- ingresar desde la nube en un dispositivo nuevo ---------- */
function syLoginSubmit(){
  var user=normUser($('#au-user').value),p=$('#au-pass').value,btn=$('#au-go'),email;
  if(!(window.crypto&&crypto.subtle)){authMsg('Este navegador no tiene el cifrado necesario. Abrí la app con HTTPS en un navegador actualizado.');return}
  if(!syUserOk(user)){authMsg('Escribí tu usuario (3 a 30 letras, números, punto, guion o guion bajo).');return}
  if(!p){authMsg('Escribí tu clave.');return}
  btn.disabled=true;authMsg('Conectando…',true);
  var tk=null,row=null,key=null;
  syEmailOf(user).then(function(em){email=em;return syAuthPass(p,email)}).then(function(ap){
    return syReq('POST','/auth/v1/token?grant_type=password',{email:email,password:ap});
  }).then(null,function(e){
    if(e.offline)throw usrErr('Sin conexión a internet.');
    throw usrErr('Usuario o clave incorrectos, o ese usuario todavía no activó la sincronización.');
  }).then(function(j){
    tk=syTokens(j);
    return syReq('GET','/rest/v1/bf_datos?select=version,salt,data,updated_at',null,tk.access);
  }).then(function(a){
    row=a&&a[0];
    if(!row)throw usrErr('Ese email todavía no tiene datos subidos. Activá la sincronización desde el dispositivo donde están tus datos.');
    return deriveKey(p,unb64(row.salt));
  }).then(function(k){
    key=k;
    return decryptJson(key,row.data.check).then(null,function(){throw usrErr('La clave no coincide con la de los datos guardados.')});
  }).then(function(){
    var u=user,users=getUsers();
    if(users[u])throw usrErr('Ya existe el usuario «'+u+'» en este navegador. Ingresá con él en «Ingresar» y activá la sincronización desde Ajustes y datos.');
    return decryptJson(key,row.data.pack).then(function(state){
      if(!state||!Array.isArray(state.items)||!state.config)throw usrErr('Los datos de la nube no tienen el formato esperado.');
      users[u]={salt:row.salt,check:row.data.check};putUsers(users);
      lsSet(DATA_PREFIX+u,JSON.stringify(row.data.pack));
      lsSet(syKey(u),JSON.stringify({email:email,uid:tk.uid,access:tk.access,refresh:tk.refresh,exp:tk.exp,version:row.version,dirty:false,last:Date.now()}));
      startSession(u,key,state);
      toast('Datos traídos de la nube','ok');
    });
  }).catch(function(e){btn.disabled=false;authMsg(e&&e.user?e.message:'No se pudo conectar. Probá de nuevo.')});
}

/* ---------- pantalla de Ajustes ---------- */
function syStatusLine(){
  var r=sy.rec;if(!r)return '';
  var s=r.last?'Última sincronización: '+new Date(r.last).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'}):'Todavía sin sincronizar';
  if(r.dirty)s+=' · hay cambios por enviar';
  return s;
}
function syCardInner(){
  var h='<div class="card-h"><h3>Sincronizar entre dispositivos</h3></div>',r=sy.rec;
  var msg=sy.msg?'<div class="wide alert '+(sy.msg.k==='ok'?'ok':(sy.msg.k==='warn'?'':'info'))+'" role="status">'+esc(sy.msg.t)+'</div>':'';
  if(!r){
    h+='<p class="note" style="margin:0 0 12px">Usá la misma cuenta en tu computadora y en tu celular. Tus datos se suben <b>cifrados con tu clave</b> antes de salir de este dispositivo: el servicio guarda solo datos ilegibles y nunca ve tu clave. Si olvidás la clave, no hay forma de recuperarlos.</p>';
    h+='<form class="form" id="f-sync"><label class="f wide">Tu clave de esta cuenta («'+esc(session.user)+'»)<input id="sy-pass" type="password" autocomplete="current-password"></label>'+msg;
    h+='<div class="wide"><button class="btn" type="submit" id="sy-go">Activar sincronización</button></div></form>';
    h+='<p class="note" style="margin:12px 0 0">Después, en el otro dispositivo tocá «Desde la nube» en la pantalla de acceso e ingresá el mismo usuario y la misma clave.</p>';
    return h;
  }
  h+='<div class="exp"><div class="exp-r"><div><b>Conectado</b> como '+esc(session.user)+'<br><small class="note">'+esc(syStatusLine())+'</small></div><div class="actions"><button class="btn ghost sm" type="button" data-sync="now">Sincronizar ahora</button></div></div>';
  if(msg)h+='<div class="exp-r">'+msg+'</div>';
  if(sy.needAuth)h+='<div class="exp-r"><form class="form" id="f-sync-re" style="width:100%"><label class="f">Volvé a ingresar tu clave<input id="sy-pass" type="password" autocomplete="current-password"></label><div class="wide"><button class="btn sm" type="submit">Reconectar</button></div></form></div>';
  if(lsGet(DATA_PREFIX+session.user+'-presync'))h+='<div class="exp-r"><div><b>Copia previa a la última sincronización</b><small class="note"> Lo que había en este dispositivo antes de traer o combinar datos de la nube.</small></div><div class="actions"><button class="btn ghost sm" type="button" data-sync="dl-pre">'+ic('download')+'Descargar</button></div></div>';
  h+='<div class="exp-r"><div><b>Dejar de sincronizar este dispositivo</b><small class="note"> Tus datos siguen acá y en la nube; solo se corta la conexión.</small></div><div class="actions"><button class="btn ghost sm" type="button" data-sync="off">Desconectar</button></div></div>';
  h+='<div class="exp-r"><div><b>Borrar los datos de la nube</b><small class="note"> No toca los datos de este dispositivo.</small></div><div class="actions"><button class="btn ghost danger sm" type="button" data-sync="wipe">Borrar de la nube</button></div></div></div>';
  return h;
}
function syCard(){return '<div class="card" id="sync-card">'+syCardInner()+'</div>'}
function syUI(){
  var el=document.getElementById('sync-card');if(!el)return;
  var a=document.activeElement;
  if(a&&el.contains(a)&&a.matches&&a.matches('input'))return;
  el.innerHTML=syCardInner();
}
function syDownloadPre(){
  var raw=lsGet(DATA_PREFIX+session.user+'-presync');if(!raw){toast('No hay copia previa');return}
  var o=JSON.parse(raw);
  downloadFile('balance-'+session.user+'-antes-de-sincronizar.json',JSON.stringify({app:'balance-financiero',v:1,user:session.user,salt:o.salt,check:o.check,data:o.pack}),'application/json');
  toast('Copia previa descargada','ok');
}

document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-sync]');if(!b||!session)return;
  var a=b.getAttribute('data-sync');
  if(a==='now'){if(!sy.rec)return;sy.snooze=0;(sy.rec.dirty?syPush():syPull())}
  else if(a==='off'){if(confirm('Este dispositivo dejará de sincronizarse. Tus datos se conservan acá y en la nube. ¿Continuar?'))syDisconnect()}
  else if(a==='wipe'){if(confirm('Se borran los datos guardados en la nube (los de este dispositivo se mantienen). Esto no se puede deshacer. ¿Continuar?'))syWipeCloud().catch(syFail).then(syUI)}
  else if(a==='dl-pre')syDownloadPre();
});
document.addEventListener('submit',function(e){
  var id=e.target.id;
  if(id!=='f-sync'&&id!=='f-sync-re')return;
  e.preventDefault();
  if(!(window.crypto&&crypto.subtle)){syMsg('Este navegador no tiene el cifrado necesario.','warn');return}
  var p=($('#sy-pass')||{}).value||'',btn=e.target.querySelector('button[type=submit]');
  if(id==='f-sync'){
    if(!p){syMsg('Escribí tu clave.','warn');return}
    if(btn)btn.disabled=true;
    syEnable(p).catch(function(err){if(!sy.rec||!sy.rec.uid){sy.rec=null}syFail(err)}).then(function(){if(btn)btn.disabled=false;syUI()});
  }else{
    if(!p){syMsg('Escribí tu clave.','warn');return}
    if(btn)btn.disabled=true;
    syReauth(p).catch(syFail).then(function(){if(btn)btn.disabled=false;syUI()});
  }
});
function syIdle(){var a=document.activeElement;return !(form&&form.open)&&!(a&&a.matches&&a.matches('input,textarea,select'))&&!sy.dlg}
document.addEventListener('visibilitychange',function(){
  if(!session||!sy.rec)return;
  if(document.visibilityState==='visible'){if(Date.now()-sy.lastPull>15000&&syIdle())syPull()}
  else if(sy.rec.dirty)syPush();
});
window.addEventListener('online',function(){if(session&&sy.rec&&sy.rec.dirty)syPush()});
setInterval(function(){
  if(document.visibilityState==='visible'&&session&&sy.rec&&!sy.rec.dirty&&Date.now()-sy.lastPull>60000&&syIdle())syPull();
},30000);
