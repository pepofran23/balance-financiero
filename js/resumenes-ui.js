/* Balance financiero · pantalla para cargar resúmenes de tarjeta (usa resumenes.js). */
'use strict';

var cc={open:false,busy:false,err:'',docs:[],catDef:'',catCargo:''};
var CC_PAGO='Tarjeta de crédito';

function ccCatsGasto(){return S.cats.egreso.filter(function(c){return !c.ahorro}).map(function(c){return c.name})}
function ccDefaultCat(){var t=S.cats.egreso.filter(function(c){return !c.ahorro&&/tarjeta/i.test(c.name)})[0];return t?t.name:'Tarjeta'}
function openResumenes(){
  cc={open:true,busy:false,err:'',docs:[],catDef:ccDefaultCat(),catCargo:''};
  cc.catCargo=cc.catDef;
  renderResumenes();
}
function closeResumenes(){
  cc.open=false;var m=$('#modal2');if(m){m.hidden=true;m.innerHTML=''}
  if(!form.open)document.body.classList.remove('modal-open');
}

/* ---------- lectura de archivos ---------- */
function readBuf(file){
  return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result)};r.onerror=function(){rej(new Error('No se pudo abrir el archivo.'))};r.readAsArrayBuffer(file)});
}
function cardNameFor(R){
  var base=R.banco||R.marca||'Tarjeta',nb=normTxt(base),hit=usedCards().filter(function(c){return normTxt(c).indexOf(nb)>-1})[0];
  return hit||base;
}
function loadResumenFiles(files){
  var list=Array.prototype.slice.call(files||[]).filter(function(f){return f});
  if(!list.length)return;
  cc.busy=true;cc.err='';renderResumenes();
  list.reduce(function(chain,f){
    return chain.then(function(){
      if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf'){cc.docs.push({name:f.name,fail:'No es un PDF.'});return}
      return readBuf(f).then(pdfLines).then(function(lines){
        var R=parseResumen(lines);
        if(!R.ok){cc.docs.push({name:f.name,fail:'No pude interpretar este resumen. '+R.errs.join(' ')+' Si es de otro banco, mandame el PDF y lo sumo.'});return}
        cc.docs.push({name:f.name,R:R,tarjeta:cardNameFor(R),mes:'vto',modo:'detalle',sel:{},over:{}});
      }).catch(function(e){
        cc.docs.push({name:f.name,fail:/password/i.test(e&&e.name+' '+e.message)?'No se pudo abrir: falta la clave del PDF.':'No se pudo leer este archivo ('+(e&&e.message||'error')+').'});
      });
    });
  },Promise.resolve()).then(function(){cc.busy=false;renderResumenes()});
}

/* ---------- filas propuestas ---------- */
function ccKey(r){return r.kind==='cargo'?'g':(r.kind==='total'?'t':'c'+r.j)}
function ccRows(d){
  var rows=buildRows(d.R,{mes:d.mes,modo:d.modo,tarjeta:d.tarjeta,catDef:cc.catDef,catCargo:cc.catCargo}),first=modelRange()[0];
  rows.forEach(function(r){
    var k=ccKey(r);r.key=k;
    r.cat=d.over[k]||(r.kind==='cargo'?cc.catCargo:((S.cardMap&&S.cardMap[normTxt(r.desc)])||cc.catDef));
    r.dup=ccDup(r,d.tarjeta);
    r.fuera=ym(r.inicio)+r.cuotas-1<first;
    r.on=d.sel.hasOwnProperty(k)?d.sel[k]:(!r.dup&&!r.fuera);
    if(r.dup==='igual')r.on=false;
  });
  return rows;
}
function ccDup(r,tarjeta){
  var cents=Math.round(r.monto*100),key=[normTxt(r.desc),r.inicio,cents,r.cuotas,normTxt(tarjeta)].join('|'),loose=false,i,it;
  for(i=0;i<S.items.length;i++){
    it=S.items[i];if(it.tipo!=='egreso')continue;
    if([normTxt(it.desc),it.inicio,Math.round(it.monto*100),it.cuotas,normTxt(it.tarjeta)].join('|')===key)return 'igual';
    /* «parecido» solo para cuotas: un pago único repetido (una suscripción, por ejemplo) es normal que se repita mes a mes */
    if(r.cuotas>1&&Math.round(it.monto*100)===cents&&it.cuotas===r.cuotas&&Math.abs(ym(it.inicio)-ym(r.inicio))<=1&&(it.tarjeta||it.pago===CC_PAGO||/tarjeta/i.test(it.cat)))loose=true;
  }
  return loose?'parecido':'';
}
function ccFmtDate(f){return f?String(f.d).padStart(2,'0')+'/'+String(f.m+1).padStart(2,'0'):''}
function ccFmtFull(f){return f?f.d+' '+MESES_L[f.m].slice(0,3)+' '+f.y:''}
function ccTotals(){
  var n=0,sum=0;
  cc.docs.forEach(function(d){if(!d.R)return;ccRows(d).forEach(function(r){if(r.on){n++;sum+=r.monto}})});
  return {n:n,sum:sum};
}

/* ---------- pantalla ---------- */
function ccOpts(list,sel){
  var seen={},o='';
  list.concat(sel&&list.indexOf(sel)<0?[sel]:[]).forEach(function(n){if(seen[n])return;seen[n]=1;o+='<option value="'+esc(n)+'"'+(n===sel?' selected':'')+'>'+esc(n)+'</option>'});
  return o;
}
function ccDocHtml(d,di){
  var R=d.R,rows=ccRows(d),h='',cats=ccCatsGasto();
  var P=payIdxOf(R,d.mes);
  h+='<div class="card flat cc-doc"><div class="card-h"><h3>'+esc((R.banco||'Tarjeta')+(R.marca?' · '+R.marca:'')+(R.ult4?' ····'+R.ult4:''))+'</h3><span class="note">'+esc(d.name)+'</span></div>';
  h+='<p class="note cc-info">Cierre '+esc(ccFmtFull(R.cierre))+' · Vence '+esc(ccFmtFull(R.vto))+' · Saldo <b>'+money2(R.saldo)+'</b>'+(R.pagoMin!=null?' · Pago mínimo '+money2(R.pagoMin):'')+'</p>';
  h+='<div class="cc-chips">';
  if(R.checks.total)h+='<span class="pill '+(R.checks.total.ok?'pos':'warn')+'">'+(R.checks.total.ok?'Los consumos suman '+money2(R.checks.total.resumen)+', igual que el resumen':'Los consumos suman '+money2(R.checks.total.suma)+' y el resumen dice '+money2(R.checks.total.resumen))+'</span>';
  if(R.checks.cuotas)h+='<span class="pill '+(R.checks.cuotas.ok?'pos':'warn')+'">'+(R.checks.cuotas.ok?'Las cuotas que siguen coinciden con «Cuotas a vencer» ('+money2(R.checks.cuotas.resumen)+')':'Las cuotas que siguen dan '+money2(R.checks.cuotas.esperado)+' y el resumen anuncia '+money2(R.checks.cuotas.resumen))+'</span>';
  h+='</div>';
  h+='<div class="fl-row mt"><label class="f sm">Tarjeta<input data-ccf="'+di+'|tarjeta" list="dl-cards2" value="'+esc(d.tarjeta)+'" maxlength="30"></label>';
  h+='<label class="f sm">Imputar al mes de<select data-ccf="'+di+'|mes"><option value="vto"'+(d.mes==='vto'?' selected':'')+'>Vencimiento · '+esc(labL(payIdxOf(R,'vto')))+'</option>'+(R.cierre?'<option value="cierre"'+(d.mes==='cierre'?' selected':'')+'>Cierre · '+esc(labL(payIdxOf(R,'cierre')))+'</option>':'')+'</select></label>';
  h+='<div class="f sm"><span>Cómo cargarlo</span><div class="seg" role="group" aria-label="Cómo cargarlo"><button type="button" data-ccmodo="'+di+'|detalle" aria-pressed="'+(d.modo==='detalle')+'">Detalle por consumo</button><button type="button" data-ccmodo="'+di+'|total" aria-pressed="'+(d.modo==='total')+'">Un solo egreso</button></div></div></div>';
  h+='<div class="scroll flat mt"><table class="lst cc-tbl"><thead><tr><th></th><th>Fecha</th><th>Detalle</th><th>Cuota</th><th>Categoría</th><th class="r">Monto</th><th></th></tr></thead><tbody>';
  rows.forEach(function(r){
    var st=r.dup==='igual'?'<span class="pill mute">Ya cargado</span>':(r.dup==='parecido'?'<span class="pill warn" title="Hay un movimiento con el mismo monto y cuotas en estas fechas">Parecido a uno cargado</span>':(r.fuera?'<span class="pill warn" title="Termina antes del inicio de tu plan">Fuera del plan</span>':'<span class="pill pos">Nuevo</span>'));
    var cuota=r.kind==='cuota'?r.k+'/'+r.n+'<small class="note"> desde '+esc(labL(ym(r.inicio)))+'</small>':(r.kind==='unico'?'<span class="note">1 pago</span>':'<span class="note">—</span>');
    var det=esc(r.desc)+(r.kind==='cargo'?'<small class="note" title="'+esc(r.partes.map(function(p){return p.desc+' '+money2(p.monto)}).join('\n'))+'"> · '+r.partes.length+(r.partes.length===1?' concepto':' conceptos')+'</small>':'');
    h+='<tr><td><input type="checkbox" data-ccrow="'+di+'|'+r.key+'" aria-label="Cargar"'+(r.on?' checked':'')+(r.dup==='igual'?' disabled':'')+'></td><td>'+(r.fecha?ccFmtDate(r.fecha):'')+'</td><td>'+det+'</td><td>'+cuota+'</td>';
    h+='<td><select class="cc-cat" data-cccat="'+di+'|'+r.key+'" aria-label="Categoría">'+ccOpts(cats,r.cat)+'</select></td><td class="r">'+money2(r.monto)+'</td><td>'+st+'</td></tr>';
  });
  h+='</tbody></table></div>';
  var notes=[];
  if(d.modo==='total')notes.push('Se carga un solo egreso con el saldo del resumen ('+money2(R.saldo)+') en '+labL(P)+'. Las compras en cuotas no se abren en «Cuotas».');
  else{
    var det2=R.consumos.reduce(function(s,c){return s+c.monto},0)+R.cargos.reduce(function(s,c){return s+c.monto},0),dif=R.saldo-det2;
    notes.push('Cada cuota se carga como una financiación que empezó en su cuota 1 y llega hasta la última, así el resumen del mes que viene no se duplica.');
    if(Math.abs(dif)>=1)notes.push('El saldo del resumen ('+money2(R.saldo)+') difiere en '+money2(dif)+' de lo detallado: puede ser un pago parcial, saldo anterior o consumos en dólares.');
  }
  if(R.usd.length)notes.push('Consumos en dólares sin cargar: '+R.usd.map(function(u){return esc(u.desc)+' (U$S '+u.usd.toLocaleString('es-AR',{minimumFractionDigits:2})+')'}).join(', ')+'.');
  if(R.creditos.length)notes.push('Créditos o devoluciones sin cargar: '+R.creditos.map(function(u){return esc(u.desc)+' ('+money2(u.monto)+')'}).join(', ')+'.');
  h+=notes.map(function(n){return '<p class="note mt">'+n+'</p>'}).join('');
  return h+'</div>';
}
function renderResumenes(){
  var box=$('#modal2');if(!box)return;
  if(!cc.open){box.hidden=true;box.innerHTML='';return}
  var prev=box.querySelector('.modal'),top=prev?prev.scrollTop:0,h='',has=cc.docs.length>0;
  h+='<div class="modal-back" data-cc="close"></div><div class="modal wide2" role="dialog" aria-modal="true" aria-labelledby="cc-title"><div class="modal-h"><h2 id="cc-title">Cargar resumen de tarjeta</h2><button class="icon-btn" type="button" data-cc="close" aria-label="Cerrar">'+ic('x')+'</button></div><div class="modal-b">';
  if(!has||cc.busy){
    h+='<p class="note">Elegí el PDF del resumen de tu tarjeta (probado con Bancor y Macro). Se lee en este navegador: el archivo no se sube a ningún servidor. Podés elegir varios a la vez.</p>';
  }
  h+='<label class="drop" id="cc-drop">'+ic('upload')+'<b>'+(cc.busy?'Leyendo el resumen…':(has?'Agregar otro PDF':'Elegir PDF o arrastrarlo acá'))+'</b><span class="note">Solo archivos .pdf</span><input type="file" id="cc-file" accept="application/pdf,.pdf" multiple'+(cc.busy?' disabled':'')+'></label>';
  if(cc.err)h+='<div class="alert mt" role="alert">'+esc(cc.err)+'</div>';
  cc.docs.forEach(function(d,di){
    if(d.fail)h+='<div class="alert mt" role="alert"><div><b>'+esc(d.name)+'</b><br>'+esc(d.fail)+'</div></div>';
  });
  var okDocs=cc.docs.filter(function(d){return d.R});
  if(okDocs.length&&!cc.busy){
    var cats=ccCatsGasto();
    h+='<div class="fl-row mt"><label class="f sm grow">Categoría de los consumos<input id="cc-catdef" list="dl-cats2" value="'+esc(cc.catDef)+'" maxlength="40"></label><label class="f sm grow">Categoría de impuestos e intereses<input id="cc-catcargo" list="dl-cats2" value="'+esc(cc.catCargo)+'" maxlength="40"></label></div>';
    h+='<datalist id="dl-cats2">'+cats.map(function(c){return '<option value="'+esc(c)+'">'}).join('')+'</datalist><datalist id="dl-cards2">'+usedCards().map(function(c){return '<option value="'+esc(c)+'">'}).join('')+'</datalist>';
    cc.docs.forEach(function(d,di){if(d.R)h+=ccDocHtml(d,di)});
    var T=ccTotals();
    h+='<div class="cc-foot"><span>Se van a cargar <b>'+T.n+'</b> '+(T.n===1?'movimiento':'movimientos')+' por <b>'+money2(T.sum)+'</b></span><div class="actions end"><button class="btn ghost" type="button" data-cc="close">Cancelar</button><button class="btn" type="button" data-cc="import"'+(T.n?'':' disabled')+'>Cargar al plan</button></div></div>';
  }else if(has&&!cc.busy){
    h+='<div class="actions end mt"><button class="btn ghost" type="button" data-cc="close">Cerrar</button></div>';
  }
  h+='</div></div>';
  box.innerHTML=h;box.hidden=false;document.body.classList.add('modal-open');
  var m=box.querySelector('.modal');if(m)m.scrollTop=top;
}

/* ---------- cargar al plan ---------- */
function ccCanon(name){
  name=String(name||'').trim().slice(0,40);if(!name)return '';
  var c=canonCat('egreso',name);
  if(!S.cats.egreso.some(function(x){return x.name===c}))S.cats.egreso.push({name:c,fija:false,ahorro:false});
  return c;
}
function importResumenes(){
  if(!ccTotals().n)return;
  snapshotBefore();
  S.cardMap=S.cardMap||{};
  var added=0,sum=0,tarj={},def=ccCanon(cc.catDef),car=ccCanon(cc.catCargo)||def;
  cc.docs.forEach(function(d){
    if(!d.R)return;
    var tarjeta=String(d.tarjeta||'').trim()||(d.R.banco||'Tarjeta');
    ccRows(d).forEach(function(r){
      if(!r.on)return;
      var cat=ccCanon(r.cat)||(r.kind==='cargo'?car:def),it={id:uid(),tipo:'egreso',cat:cat,desc:r.desc.slice(0,80),inicio:r.inicio,monto:r.monto,cuotas:r.cuotas,pago:CC_PAGO,tarjeta:tarjeta};
      if(r.kind==='total'&&r.dia>0)it.dia=r.dia;
      S.items.push(it);added++;sum+=r.monto;tarj[tarjeta]=1;
      if(r.kind==='cuota'||r.kind==='unico')S.cardMap[normTxt(r.desc)]=cat;
    });
  });
  ensureState();persist();closeResumenes();renderAll();
  toast('Se cargaron '+added+(added===1?' movimiento':' movimientos')+' de '+Object.keys(tarj).join(' y ')+' por '+money2(sum),'ok');
}

/* ---------- eventos de esta pantalla ---------- */
document.addEventListener('click',function(e){
  var t=e.target;if(!t.closest)return;
  var b=t.closest('[data-cc]');
  if(b){
    var a=b.getAttribute('data-cc');
    if(a==='close')closeResumenes();else if(a==='import')importResumenes();
    return;
  }
  if((b=t.closest('[data-ccmodo]'))){
    var p=b.getAttribute('data-ccmodo').split('|'),d=cc.docs[+p[0]];
    if(d){d.modo=p[1];d.sel={};renderResumenes()}
  }
});
document.addEventListener('change',function(e){
  var el=e.target,v;if(!cc.open||!el||!el.getAttribute)return;
  if(el.id==='cc-file'){var fs=el.files;loadResumenFiles(fs);el.value='';return}
  if(el.id==='cc-catdef'){v=el.value.trim();if(v){cc.catDef=v;renderResumenes()}return}
  if(el.id==='cc-catcargo'){v=el.value.trim();if(v){cc.catCargo=v;renderResumenes()}return}
  var f=el.getAttribute('data-ccf');
  if(f){var q=f.split('|'),d=cc.docs[+q[0]];if(d){d[q[1]]=el.value;if(q[1]==='tarjeta'&&!el.value.trim())d.tarjeta=d.R.banco||'Tarjeta';d.sel={};renderResumenes()}return}
  var rw=el.getAttribute('data-ccrow');
  if(rw){var r=rw.split('|'),dd=cc.docs[+r[0]];if(dd){dd.sel[r[1]]=el.checked;renderResumenes()}return}
  var ct=el.getAttribute('data-cccat');
  if(ct){var c=ct.split('|'),d3=cc.docs[+c[0]];if(d3){d3.over[c[1]]=el.value;renderResumenes()}}
});
document.addEventListener('dragover',function(e){if(cc.open&&e.target.closest&&e.target.closest('#cc-drop')){e.preventDefault();e.target.closest('#cc-drop').classList.add('over')}});
document.addEventListener('dragleave',function(e){var z=e.target.closest&&e.target.closest('#cc-drop');if(z)z.classList.remove('over')});
document.addEventListener('drop',function(e){
  var z=cc.open&&e.target.closest&&e.target.closest('#cc-drop');
  if(z){e.preventDefault();z.classList.remove('over');if(e.dataTransfer&&e.dataTransfer.files.length)loadResumenFiles(e.dataTransfer.files)}
});
