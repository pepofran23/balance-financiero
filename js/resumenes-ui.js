/* Balance financiero · pantalla para cargar resúmenes de tarjeta (usa resumenes.js). */
'use strict';

var cc={open:false,busy:false,err:'',docs:[],catDef:'',catCargo:''};
var CC_PAGO='Tarjeta de crédito';

function ccCatsGasto(){return S.cats.egreso.filter(function(c){return !c.ahorro}).map(function(c){return c.name})}
/* Categoría de un resumen: cada banco tiene la suya (Macro, Bancor…). Se puede cambiar por resumen; cc.catDef/catCargo
   solo sirven para forzar una categoría común. */
function ccCatOf(d,kind){
  var forced=kind==='cargo'?cc.catCargo:cc.catDef;
  return String(forced||d.cat||d.tarjeta||(d.R&&d.R.banco)||'Tarjeta').trim().slice(0,40);
}
function openResumenes(){
  cc={open:true,busy:false,err:'',docs:[],catDef:'',catCargo:''};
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
        cc.docs.push({name:f.name,R:R,tarjeta:cardNameFor(R),mes:'vto',modo:'detalle',sel:{},rm:{}});
      }).catch(function(e){
        cc.docs.push({name:f.name,fail:/password/i.test(e&&e.name+' '+e.message)?'No se pudo abrir: falta la clave del PDF.':'No se pudo leer este archivo ('+(e&&e.message||'error')+').'});
      });
    });
  },Promise.resolve()).then(function(){cc.busy=false;renderResumenes()});
}

/* ---------- filas propuestas ---------- */
function ccKey(r){return r.kind==='cargo'?'g':(r.kind==='total'?'t':'c'+r.j)}
function ccSig(it,tarjeta){return [normTxt(it.desc),it.inicio,Math.round(it.monto*100),it.cuotas,normTxt(tarjeta)].join('|')}
/* ¿Ya hay algo igual (mismo comercio, mes, monto y cuotas) o parecido (solo cuotas: mismo monto y cantidad, mes ±1)? */
function ccDupInfo(r,tarjeta){
  var cents=Math.round(r.monto*100),key=ccSig(r,tarjeta),exact=[],par=[];
  S.items.forEach(function(it){
    if(it.tipo!=='egreso')return;
    if(ccSig(it,it.tarjeta)===key)exact.push(it.id);
    /* «parecido» solo para cuotas: un pago único repetido (una suscripción, por ejemplo) es normal que se repita mes a mes */
    else if(r.cuotas>1&&Math.round(it.monto*100)===cents&&it.cuotas===r.cuotas&&Math.abs(ym(it.inicio)-ym(r.inicio))<=1&&(it.tarjeta||it.pago===CC_PAGO||/tarjeta/i.test(it.cat)||entidadDe(it)))par.push(it.id);
  });
  return {dup:exact.length?'igual':(par.length?'parecido':''),exact:exact,par:par};
}
function ccDup(r,tarjeta){return ccDupInfo(r,tarjeta).dup}
function ccRows(d){
  var rows=buildRows(d.R,{mes:d.mes,modo:d.modo,tarjeta:d.tarjeta,catDef:ccCatOf(d,'compra'),catCargo:ccCatOf(d,'cargo')}),first=modelRange()[0];
  rows.forEach(function(r){
    var k=ccKey(r);r.key=k;
    r.cat=ccCatOf(d,r.kind==='cargo'?'cargo':'compra');
    r.info=ccDupInfo(r,d.tarjeta);r.dup=r.info.dup;
    r.fuera=ym(r.inicio)+r.cuotas-1<first;
    r.on=d.sel.hasOwnProperty(k)?d.sel[k]:(!r.dup&&!r.fuera);
    if(r.dup==='igual')r.on=false;
  });
  return rows;
}
/* Lo que ya estaba planificado para esta tarjeta en el mes del resumen: el resumen trae el monto real, así que se quita para no duplicar la deuda. */
function ccPlanned(d,rows){
  var P=payIdxOf(d.R,d.mes),ymP=idxToYm(P),tj=normTxt(d.tarjeta),skip={},whole={},out=[];
  rows.forEach(function(r){r.info.exact.forEach(function(id){skip[id]=1});if(r.on)r.info.par.forEach(function(id){whole[id]=1})});
  S.items.forEach(function(it){
    if(it.tipo!=='egreso'||isAh(it.cat)||skip[it.id])return;
    var a=amountAt(it,P);if(!a)return;
    if(S.conf[it.id+'|'+ymP])return; // ya confirmado con el monto real: no se toca
    var strong=!!it.tarjeta&&normTxt(it.tarjeta)===tj,weak=!it.tarjeta&&(it.pago===CC_PAGO||it.cat===ccCatOf(d,'compra')||it.cat===ccCatOf(d,'cargo'));
    if(!strong&&!whole[it.id]&&!weak)return;
    var w=!!whole[it.id]&&!ccHasConf(it);
    out.push({id:it.id,it:it,monto:a.monto,whole:w,how:w?'serie':(it.cuotas===1?'borra':'mes'),on:d.rm.hasOwnProperty(it.id)?d.rm[it.id]:true,P:P});
  });
  return out;
}
function ccHasConf(it){return Object.keys(S.conf).some(function(k){return k.split('|')[0]===it.id})}
/* ops: [{id,P,whole}] → quita esos montos. Borra el movimiento si era de un solo mes (o reemplazo de toda la serie); si no, corta solo ese mes. */
function ccApplyRemovals(ops){
  var n=0,sum=0,pieces={};
  ops.sort(function(a,b){return a.P-b.P}).forEach(function(op){
    var ids=[op.id].concat(pieces[op.id]||[]),it=S.items.filter(function(x){return ids.indexOf(x.id)>-1&&amountAt(x,op.P)})[0];
    if(!it)return;
    var a=amountAt(it,op.P),s=ym(it.inicio),end=it.cuotas>0?s+it.cuotas-1:null;
    if(it.cuotas===1||(op.whole&&!ccHasConf(it))){
      S.items=S.items.filter(function(x){return x.id!==it.id});
    }else{
      var before=s<op.P?op.P-s:0,after=end===null||end>op.P;
      if(before&&after){
        var nu=Object.assign({},it,{id:uid(),inicio:idxToYm(op.P+1),cuotas:end===null?0:end-op.P});
        Object.keys(S.conf).forEach(function(k){var p=k.split('|');if(p[0]===it.id&&ym(p[1])>op.P){S.conf[nu.id+'|'+p[1]]=S.conf[k];delete S.conf[k]}});
        it.cuotas=before;S.items.push(nu);(pieces[op.id]=pieces[op.id]||[]).push(nu.id);
      }else if(before){it.cuotas=before}
      else{it.inicio=idxToYm(op.P+1);it.cuotas=end===null?0:end-op.P}
    }
    n++;sum+=a.monto;
  });
  return {n:n,sum:sum};
}
function ccFmtFull(f){return f?f.d+' '+MESES_L[f.m].slice(0,3)+' '+f.y:''}
function ccTotals(){
  var n=0,sum=0,rn=0,rsum=0;
  cc.docs.forEach(function(d){
    if(!d.R)return;
    var rows=ccRows(d);
    rows.forEach(function(r){if(r.on){n++;sum+=r.monto}});
    ccPlanned(d,rows).forEach(function(p){if(p.on){rn++;rsum+=p.monto}});
  });
  return {n:n,sum:sum,rn:rn,rsum:rsum};
}

/* ---------- pantalla ---------- */
function ccDocHtml(d,di){
  var R=d.R,rows=ccRows(d),plan=ccPlanned(d,rows),h='',P=payIdxOf(R,d.mes);
  h+='<div class="card flat cc-doc"><div class="card-h"><h3>'+esc((R.banco||'Tarjeta')+(R.marca?' · '+R.marca:'')+(R.ult4?' ····'+R.ult4:''))+'</h3><span class="note">'+esc(d.name)+'</span></div>';
  h+='<p class="note cc-info">Cierre '+esc(ccFmtFull(R.cierre))+' · Vence '+esc(ccFmtFull(R.vto))+' · Saldo <b>'+money2(R.saldo)+'</b>'+(R.pagoMin!=null?' · Pago mínimo '+money2(R.pagoMin):'')+'</p>';
  h+='<div class="cc-chips">';
  if(R.checks.total)h+='<span class="pill '+(R.checks.total.ok?'pos':'warn')+'">'+(R.checks.total.ok?'Los consumos suman '+money2(R.checks.total.resumen)+', igual que el resumen':'Los consumos suman '+money2(R.checks.total.suma)+' y el resumen dice '+money2(R.checks.total.resumen))+'</span>';
  if(R.checks.cuotas)h+='<span class="pill '+(R.checks.cuotas.ok?'pos':'warn')+'">'+(R.checks.cuotas.ok?'Las cuotas que siguen coinciden con «Cuotas a vencer» ('+money2(R.checks.cuotas.resumen)+')':'Las cuotas que siguen dan '+money2(R.checks.cuotas.esperado)+' y el resumen anuncia '+money2(R.checks.cuotas.resumen))+'</span>';
  h+='</div>';
  h+='<div class="fl-row mt"><label class="f sm">Tarjeta<input data-ccf="'+di+'|tarjeta" list="dl-cards2" value="'+esc(d.tarjeta)+'" maxlength="30"></label>';
  h+='<label class="f sm">Categoría<input data-ccf="'+di+'|cat" list="dl-cats2" value="'+esc(ccCatOf(d,'compra'))+'" maxlength="40"></label>';
  h+='<label class="f sm">Se cobra en<select data-ccf="'+di+'|mes"><option value="vto"'+(d.mes==='vto'?' selected':'')+'>Vencimiento · '+esc(labL(payIdxOf(R,'vto')))+'</option>'+(R.cierre?'<option value="cierre"'+(d.mes==='cierre'?' selected':'')+'>Cierre · '+esc(labL(payIdxOf(R,'cierre')))+'</option>':'')+'</select></label>';
  h+='<div class="f sm"><span>Cómo cargarlo</span><div class="seg" role="group" aria-label="Cómo cargarlo"><button type="button" data-ccmodo="'+di+'|detalle" aria-pressed="'+(d.modo==='detalle')+'">Cuota por cuota</button><button type="button" data-ccmodo="'+di+'|total" aria-pressed="'+(d.modo==='total')+'">Un solo egreso</button></div></div></div>';
  h+='<div class="scroll flat mt"><table class="lst cc-tbl"><thead><tr><th></th><th>Detalle</th><th class="r">Cuotas</th><th class="r">Monto</th><th>Primera</th><th>Última</th><th></th></tr></thead><tbody>';
  rows.forEach(function(r){
    var st=r.dup==='igual'?'<span class="pill mute">Ya cargado</span>':(r.dup==='parecido'?'<span class="pill warn" title="Hay un movimiento con el mismo monto y cuotas en estas fechas: si lo cargás, se reemplaza">Parecido a uno cargado</span>':(r.fuera?'<span class="pill warn" title="Termina antes del inicio de tu plan">Fuera del plan</span>':''));
    var s=ym(r.inicio),det=esc(r.desc)+(r.kind==='cargo'?'<small class="note" title="'+esc(r.partes.map(function(p){return p.desc+' '+money2(p.monto)}).join('\n'))+'"> · '+r.partes.length+(r.partes.length===1?' concepto':' conceptos')+'</small>':'');
    var nC=r.cuotas===1?'1':'<b>'+r.cuotas+'</b>'+(r.kind==='cuota'?'<small class="note"> (va por la '+r.k+')</small>':'');
    h+='<tr><td><input type="checkbox" data-ccrow="'+di+'|'+r.key+'" aria-label="Cargar"'+(r.on?' checked':'')+(r.dup==='igual'?' disabled':'')+'></td><td>'+det+'</td><td class="r">'+nC+'</td><td class="r">'+money2(r.monto)+'</td><td>'+esc(lab(s))+'</td><td>'+esc(lab(s+r.cuotas-1))+'</td><td>'+st+'</td></tr>';
  });
  h+='</tbody></table></div>';
  if(plan.length){
    h+='<div class="cc-plan"><h4>Ya planificado para '+esc(labL(P))+'</h4><p class="note">El resumen trae lo que realmente cobra el banco. Para no duplicar la deuda, estos montos se quitan de <b>'+esc(labL(P))+'</b> al cargarlo.</p>';
    h+='<div class="scroll flat"><table class="lst cc-tbl"><thead><tr><th></th><th>Detalle</th><th>Categoría</th><th class="r">Monto de ese mes</th><th>Qué pasa</th></tr></thead><tbody>';
    plan.forEach(function(p){
      var what=p.how==='borra'?'Se borra':(p.how==='serie'?'Se reemplaza toda la serie':(p.it.cuotas>0?'Se quita solo ese mes':'Se quita solo ese mes (sigue los demás)'));
      h+='<tr><td><input type="checkbox" data-ccplan="'+di+'|'+esc(p.id)+'" aria-label="Quitar del plan"'+(p.on?' checked':'')+'></td><td>'+esc(p.it.desc||p.it.cat)+(p.it.cuotas>1?'<small class="note"> · '+p.it.cuotas+' cuotas</small>':(p.it.cuotas===0?'<small class="note"> · todos los meses</small>':''))+'</td><td>'+esc(p.it.cat)+'</td><td class="r">'+money2(p.monto)+'</td><td>'+what+'</td></tr>';
    });
    h+='</tbody></table></div></div>';
  }
  var notes=[];
  if(d.modo==='total')notes.push('Se carga un solo egreso con el saldo del resumen ('+money2(R.saldo)+') en '+labL(P)+'. Las compras en cuotas no se abren en «Cuotas».');
  else{
    var det2=R.consumos.reduce(function(s,c){return s+c.monto},0)+R.cargos.reduce(function(s,c){return s+c.monto},0),dif=R.saldo-det2;
    notes.push('Cada compra en cuotas se carga completa, de la primera a la última, así el resumen del mes que viene no se duplica.');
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
  cc.docs.forEach(function(d){
    if(d.fail)h+='<div class="alert mt" role="alert"><div><b>'+esc(d.name)+'</b><br>'+esc(d.fail)+'</div></div>';
  });
  var okDocs=cc.docs.filter(function(d){return d.R});
  if(okDocs.length&&!cc.busy){
    h+='<datalist id="dl-cats2">'+ccCatsGasto().map(function(c){return '<option value="'+esc(c)+'">'}).join('')+'</datalist><datalist id="dl-cards2">'+usedCards().map(function(c){return '<option value="'+esc(c)+'">'}).join('')+'</datalist>';
    cc.docs.forEach(function(d,di){if(d.R)h+=ccDocHtml(d,di)});
    var T=ccTotals();
    h+='<div class="cc-foot"><span>Se van a cargar <b>'+T.n+'</b> '+(T.n===1?'movimiento':'movimientos')+' por <b>'+money2(T.sum)+'</b>'+(T.rn?' y a quitar <b>'+T.rn+'</b> '+(T.rn===1?'monto planificado':'montos planificados')+' ('+money2(T.rsum)+')':'')+'</span><div class="actions end"><button class="btn ghost" type="button" data-cc="close">Cancelar</button><button class="btn" type="button" data-cc="import"'+(T.n?'':' disabled')+'>Cargar al plan</button></div></div>';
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
  var added=0,sum=0,tarj={},news=[],ops={};
  /* 1) se decide todo con el plan tal como está */
  cc.docs.forEach(function(d){
    if(!d.R)return;
    var tarjeta=String(d.tarjeta||'').trim()||(d.R.banco||'Tarjeta'),rows=ccRows(d),def=ccCanon(ccCatOf(d,'compra')),car=ccCanon(ccCatOf(d,'cargo'))||def;
    rows.forEach(function(r){
      if(!r.on)return;
      var cat=r.kind==='cargo'?car:def,it={id:uid(),tipo:'egreso',cat:cat,desc:r.desc.slice(0,80),inicio:r.inicio,monto:r.monto,cuotas:r.cuotas,pago:CC_PAGO,tarjeta:tarjeta};
      if(r.kind==='total'&&r.dia>0)it.dia=r.dia;
      news.push(it);sum+=r.monto;tarj[tarjeta]=1;
    });
    ccPlanned(d,rows).forEach(function(p){if(p.on){var k=p.id+'|'+p.P;ops[k]={id:p.id,P:p.P,whole:p.whole}}});
  });
  /* 2) se quita lo planificado de esos meses y se agregan los movimientos reales */
  var rem=ccApplyRemovals(Object.keys(ops).map(function(k){return ops[k]}));
  news.forEach(function(it){S.items.push(it);added++});
  ensureState();persist();closeResumenes();renderAll();
  toast('Se cargaron '+added+(added===1?' movimiento':' movimientos')+' de '+Object.keys(tarj).join(' y ')+' por '+money2(sum)+(rem.n?' y se quitaron '+rem.n+(rem.n===1?' monto planificado':' montos planificados')+' ('+money2(rem.sum)+') para no duplicar':''),'ok');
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
    if(d){d.modo=p[1];d.sel={};d.rm={};renderResumenes()}
  }
});
document.addEventListener('change',function(e){
  var el=e.target,v;if(!cc.open||!el||!el.getAttribute)return;
  if(el.id==='cc-file'){var fs=el.files;loadResumenFiles(fs);el.value='';return}
  if(el.id==='cc-catdef'){v=el.value.trim();if(v){cc.catDef=v;renderResumenes()}return}
  if(el.id==='cc-catcargo'){v=el.value.trim();if(v){cc.catCargo=v;renderResumenes()}return}
  var f=el.getAttribute('data-ccf');
  if(f){var q=f.split('|'),d=cc.docs[+q[0]];if(d){d[q[1]]=el.value;if(q[1]==='tarjeta'&&!el.value.trim())d.tarjeta=d.R.banco||'Tarjeta';d.sel={};d.rm={};renderResumenes()}return}
  var rw=el.getAttribute('data-ccrow');
  if(rw){var r=rw.split('|'),dd=cc.docs[+r[0]];if(dd){dd.sel[r[1]]=el.checked;renderResumenes()}return}
  var pl=el.getAttribute('data-ccplan');
  if(pl){var i=pl.indexOf('|'),d3=cc.docs[+pl.slice(0,i)];if(d3){d3.rm[pl.slice(i+1)]=el.checked;renderResumenes()}}
});
document.addEventListener('dragover',function(e){if(cc.open&&e.target.closest&&e.target.closest('#cc-drop')){e.preventDefault();e.target.closest('#cc-drop').classList.add('over')}});
document.addEventListener('dragleave',function(e){var z=e.target.closest&&e.target.closest('#cc-drop');if(z)z.classList.remove('over')});
document.addEventListener('drop',function(e){
  var z=cc.open&&e.target.closest&&e.target.closest('#cc-drop');
  if(z){e.preventDefault();z.classList.remove('over');if(e.dataTransfer&&e.dataTransfer.files.length)loadResumenFiles(e.dataTransfer.files)}
});
