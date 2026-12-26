/* Balance financiero · vistas C: balance, ahorros, plan vs real (con presupuestos) y metas. */
'use strict';

/* ---------- confirmación (plan → real) ---------- */
function ciId(key){return 'ci-'+key.replace(/\W/g,'_')}
function devClass(x){ // desvío de una línea confirmada: bueno o malo según el tipo
  var d=x.real-x.monto;if(Math.abs(d)<0.5)return '';
  var good=x.it.tipo==='ingreso'?d>0:(x.ah?d>0:d<0);
  return good?'pos':'neg';
}
function confLines(list){
  return list.map(function(x){
    var d=x.done?x.real-x.monto:0;
    return '<div class="cl"><div class="cd"><b>'+esc(x.it.desc||x.it.cat)+'</b><small>'+esc(x.it.cat)+' · '+cuotaTxt(x)+(x.dia?' · día '+x.dia:'')+'</small></div><div class="cp">Plan '+moneyX(x.monto)+'</div><div class="ca">'
      +(x.done?'<span class="pill pos">Confirmado</span>'+(Math.abs(d)>=0.5?'<span class="pill '+(devClass(x)==='pos'?'pos':'neg')+'">'+signed(d)+'</span>':''):'')
      +'<input class="cin" id="'+esc(ciId(x.key))+'" inputmode="decimal" aria-label="Monto real de '+esc(x.it.desc||x.it.cat)+'" value="'+esc(fmtIn(x.done?x.real:x.monto))+'">'
      +'<button class="btn sm'+(x.done?' ghost':'')+'" type="button" data-conf="'+esc(x.key)+'">'+(x.done?'Actualizar':'Confirmar')+'</button>'
      +(x.done?'<button class="btn ghost sm" type="button" data-unconf="'+esc(x.key)+'">Deshacer</button>':'')
      +'</div></div>';
  }).join('');
}
function monthPanel(r,scope){
  var groups=scope==='ah'?[['Ahorros',r.egr.filter(function(x){return x.ah})]]:[['Ingresos',r.ing],['Gastos',r.egr.filter(function(x){return !x.ah})],['Ahorros',r.egr.filter(function(x){return x.ah})]];
  var lines=[];groups.forEach(function(g){lines=lines.concat(g[1])});
  var pend=lines.filter(function(x){return !x.done}).length,done=lines.length-pend;
  var h='<div class="cbox">';
  groups.forEach(function(g){if(g[1].length)h+='<h3>'+g[0]+'</h3>'+confLines(g[1])});
  if(!lines.length)h+='<div class="note">No hay movimientos planificados este mes.</div>';
  h+='<div class="actions start" style="margin-top:12px">';
  if(pend)h+='<button class="btn sm" type="button" data-cm="'+r.idx+'|'+scope+'|1">Confirmar lo que falta ('+pend+') como estaba planificado</button>';
  if(done)h+='<button class="btn ghost sm" type="button" data-cm="'+r.idx+'|'+scope+'|0">Deshacer confirmaciones</button>';
  return h+'</div></div>';
}
function confirmLine(key){
  var inp=document.getElementById(ciId(key)),v=inp?parseAmount(inp.value):NaN;
  if(!(v>=0)){toast('Escribí el monto real (puede ser cero)');return}
  S.conf[key]={m:v};persist();renderAll();
}
function quickConfirm(key){
  if(S.conf[key])delete S.conf[key];
  else{
    var p=key.split('|'),it=S.items.filter(function(i){return i.id===p[0]})[0],a=it?amountAt(it,ym(p[1])):null;
    if(!a)return;S.conf[key]={m:a.monto};
  }
  persist();renderAll();
}
function confirmMonth(idx,scope,on){
  var row=rowAt(idx);if(!row)return;
  var lines=scope==='ah'?row.egr.filter(function(x){return x.ah}):row.ing.concat(row.egr);
  lines.forEach(function(x){if(on){if(!x.done)S.conf[x.key]={m:x.monto}}else delete S.conf[x.key]});
  persist();renderAll();
}
function stateOf(r,onlyAh){
  var nL=r.nL,nC=r.nC;
  if(onlyAh){nL=r.egr.filter(function(x){return x.ah}).length;nC=r.egr.filter(function(x){return x.ah&&x.done}).length}
  if(!nL)return '<span class="note">–</span>';
  if(nC===nL)return '<span class="pill pos">Confirmado</span>';
  if(r.idx>NOW)return nC?'<span class="pill warn">'+nC+'/'+nL+'</span>':'<span class="pill mute">Planificado</span>';
  return '<span class="pill warn">Por confirmar '+nC+'/'+nL+'</span>';
}
function pendingPast(rows,onlyAh){
  var n=0,amt=0;
  rows.forEach(function(r){
    if(r.idx>NOW)return;
    r.egr.concat(onlyAh?[]:r.ing).forEach(function(x){if(onlyAh&&!x.ah)return;if(!x.done){n++;amt+=x.monto}});
  });
  return {n:n,amt:amt};
}

/* ---------- balance (proyección y matriz mensual) ---------- */
var openMonths={};
var balCanal='all'; // 'all' | 'efectivo' | 'banco'
function balSeg(){
  return '<div class="cnl"><span class="k">Ver el balance en:</span><div class="seg" role="group" aria-label="Ver por efectivo u homebanking">'+['all','efectivo','banco'].map(function(c){return '<button type="button" data-bcanal="'+c+'" aria-pressed="'+(balCanal===c)+'">'+CANALES[c]+'</button>'}).join('')+'</div></div>';
}
/* Cuadro del período: general, efectivo y homebanking lado a lado. */
function balCmp(rows){
  var T=canalTotales(rows),cols=['all','efectivo','banco'],h;
  h='<div class="card"><div class="card-h"><h3>General, efectivo y homebanking</h3></div><div class="sub">Totales del período elegido. Todo lo que no es efectivo (transferencia, débito, tarjeta o sin medio de pago) cuenta como homebanking.</div>';
  h+='<div class="scroll"><table class="cmp"><thead><tr><th></th>'+cols.map(function(c){return '<th>'+CANALES[c]+'</th>'}).join('')+'</tr></thead><tbody>';
  [['ing','Ingresos'],['gas','Gastos'],['ah','Ahorro']].forEach(function(f){h+='<tr><td>'+f[1]+'</td>'+cols.map(function(c){return '<td>'+money(T[c][f[0]])+'</td>'}).join('')+'</tr>'});
  h+='<tr><td>Egresos en total <small class="note">gastos + ahorro</small></td>'+cols.map(function(c){return '<td>'+money(T[c].gas+T[c].ah)+'</td>'}).join('')+'</tr>';
  h+='<tr class="tot"><td>Queda libre</td>'+cols.map(function(c){var v=T[c].res;return '<td class="'+(v>=0?'pos':'neg')+'">'+money(v)+'</td>'}).join('')+'</tr></tbody></table></div>';
  ['efectivo','banco'].forEach(function(c){
    if(T[c].res<-0.5)h+='<p class="note neg" style="margin:8px 0 0">En '+CANALES[c].toLowerCase()+' los egresos superan a los ingresos por '+money(-T[c].res)+'.'+(c==='efectivo'?' Vas a necesitar sacar efectivo del banco.':' Vas a necesitar pasar plata de efectivo al banco.')+'</p>';
  });
  return h+'</div>';
}
function renderBalance(){
  var C=compute(),rows=C.rows,c=S.config,el=$('#v-balance'),cn=balCanal,V=function(r){return canalRow(r,cn)},tag=cn==='all'?'':' · '+CANALES[cn];
  var first=rows[0],last=rows[rows.length-1],f0=V(first);
  var worst=rows.reduce(function(a,b){return V(b).res<V(a).res?b:a});
  var negs=rows.filter(function(r){return r.sob<0});
  var h=pageHead('Balance','Proyección de ingresos, gastos y ahorro mes a mes, en general y por efectivo y homebanking. Tocá un mes para ver su detalle.','<button class="btn ghost" type="button" data-act="csv">'+ic('download')+'Descargar CSV</button>');
  var totIng=sumBy(rows,function(r){return V(r).ingTot}),totGas=sumBy(rows,function(r){return V(r).gas}),totAh=sumBy(rows,function(r){return V(r).ah}),totRes=sumBy(rows,function(r){return V(r).res});
  var monthOpts=function(sel){return C.all.map(function(r){return '<option value="'+idxToYm(r.idx)+'"'+(r.idx===sel?' selected':'')+'>'+esc(labL(r.idx))+'</option>'}).join('')};
  h+=balSeg();
  h+='<div class="card proj"><div class="toolbar tight"><h3 class="ptitle sm">Ingresos proyectados'+esc(tag)+'</h3>';
  h+='<label class="inl">Desde <select id="w-desde">'+monthOpts(C.from)+'</select></label><label class="inl">Hasta <select id="w-hasta">'+monthOpts(C.to)+'</select></label>';
  h+='<div class="seg" role="group" aria-label="Período rápido">'+[3,6,12,24].map(function(n){return '<button type="button" data-win="'+n+'">'+n+' meses</button>'}).join('')+'</div></div>';
  h+='<div class="projgrid"><div><div class="k">Total de ingresos de '+esc(labL(first.idx))+' a '+esc(labL(last.idx))+'</div><div class="big pos">'+money(totIng)+'</div><div class="s">'+rows.length+(rows.length===1?' mes':' meses')+' · promedio '+money(totIng/rows.length)+' por mes</div></div>';
  h+='<div><div class="k">Gastos del período</div><div class="big">'+money(totGas)+'</div><div class="s">Promedio '+money(totGas/rows.length)+' por mes</div></div>';
  h+='<div><div class="k">Ahorro planificado</div><div class="big acc">'+money(totAh)+'</div><div class="s">Egreso destinado a ahorrar</div></div>';
  h+='<div><div class="k">Queda libre'+esc(tag)+'</div><div class="big '+(totRes>=0?'pos':'neg')+'">'+money(totRes)+'</div><div class="s">Ingresos − gastos − ahorro</div></div></div>';
  var ingCats=cn==='all'?C.ingCats:(function(){
    var o={};rows.forEach(function(r){var b=V(r).ingBy;Object.keys(b).forEach(function(k){o[k]=(o[k]||0)+b[k]})});
    return Object.keys(o).filter(function(k){return o[k]>0}).map(function(k){return {cat:k,total:o[k]}}).sort(function(a,b){return b.total-a.total});
  })();
  if(ingCats.length){
    h+='<div class="brk"><div class="k" style="margin-bottom:6px;font-size:12.5px;color:var(--muted)">De dónde vienen los ingresos'+esc(tag)+'</div>';
    ingCats.forEach(function(x){var pc=totIng>0?x.total/totIng*100:0;h+='<div class="brk-row"><span>'+esc(x.cat)+'</span>'+progress(pc/100,'pos')+'<b>'+money(x.total)+'</b><small>'+Math.round(pc)+'%</small></div>'});
    h+='</div>';
  }else{h+='<div class="note">No hay ingresos'+(cn==='all'?'':' en '+CANALES[cn].toLowerCase())+' cargados en este período. Agregalos en Movimientos.</div>'}
  h+='</div>';
  h+=balCmp(rows);
  if(negs.length)h+='<div class="alerts"><div class="alert">'+ic('alert')+'<span>En '+negs.slice(0,3).map(function(r){return labL(r.idx)}).join(', ')+(negs.length>3?' y '+(negs.length-3)+' meses más':'')+' tus gastos, tu ahorro y tu caja de uso superan lo que ingresa. Mirá el detalle del mes en la tabla.</span></div></div>';
  h+='<div class="tiles" style="margin-top:14px">';
  h+=kpi('wallet','Libre en '+labL(first.idx)+tag,money(f0.res),'Ingresa '+money(f0.ingTot)+' · gastos '+money(f0.gas)+' · ahorro '+money(f0.ah),f0.res>=0?'pos':'neg');
  h+=kpi('coins','Ahorro total proyectado a '+labL(last.idx),money(last.acc),'Parte de '+money(c.ahorro)+', suma tus ahorros planificados'+(c.sobrante!==false?' y lo que sobra':'')+' (general)','','pos');
  h+=kpi('card','Deuda en cuotas pendiente',money(C.debt),(C.lastIdx>=0?'Sin cuotas desde '+esc(labL(C.lastIdx+1)):'No tenés cuotas pendientes')+' (después de este mes)','','neg');
  h+=kpi('alert','Mes más ajustado'+tag,esc(labL(worst.idx)),'Libre '+money(V(worst).res),V(worst).res>=0?'':'neg');
  h+='</div>';
  var barRows=rows.map(function(r){var v=V(r);return Object.assign({},r,{ingTot:v.ingTot,'egr$':v['egr$']})});
  h+='<div class="cols c-2"><div class="card"><div class="card-h"><h3>Ingresos y egresos'+esc(tag)+'</h3></div><div class="sub">Lo que entra y lo que sale, ahorro incluido</div>'+legendHtml([{label:'Ingresos',color:'var(--bar-in)'},{label:'Egresos',color:'var(--bar-out)'}])+barChart(barRows)+'</div>';
  h+='<div class="card"><div class="card-h"><h3>Ahorro acumulado</h3></div><div class="sub">Plan después de gastos, ahorros y caja de uso (general). Los rombos son tus metas.</div>'+lineChart(rows)+'</div></div>';
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Balance mes a mes'+esc(tag)+'</h3></div></div>';
  var cats=cn==='all'?C.cats:C.cats.filter(function(k){return rows.some(function(r){return V(r).byCat[k]>0})});
  h+='<div class="scroll"><table class="bal"><thead><tr><th>Mes</th><th>Ingresos</th><th>Extras</th><th>Gastos</th><th>Ahorro</th><th>Libre'+(cn==='all'?' general':'')+'</th>';
  if(cn==='all')h+='<th>Libre efectivo</th><th>Libre homebanking</th><th>Caja de uso</th><th>Sobrante</th><th>Ahorro acumulado</th>';
  cats.forEach(function(k,i){h+='<th'+(i===0?' class="sep"':'')+'>'+esc(k)+(isAh(k)?' <span class="pill mute">ahorro</span>':'')+'</th>'});
  h+='</tr></thead><tbody>';
  var span=6+(cn==='all'?5:0)+cats.length,lib=function(v){return '<td class="'+(v>=0?'pos':'neg')+'"><b>'+money(v)+'</b></td>'};
  rows.forEach(function(r){
    var open=!!openMonths[r.idx],full=r.nL>0&&r.nC===r.nL,v=V(r);
    h+='<tr class="row'+(open?' open':'')+(r.idx===NOW?' now':'')+'" data-tg="bal:'+r.idx+'" tabindex="0" role="button" aria-expanded="'+open+'"><td><span class="chev">'+ic('chev')+'</span>'+esc(labL(r.idx))+(full?' <span class="pos" title="Mes confirmado">✓</span>':'')+'</td><td>'+money(v.ingFijo)+'</td><td>'+(v.extras?money(v.extras):'<span class="note">–</span>')+'</td><td>'+money(v.gas)+'</td><td>'+(v.ah?money(v.ah):'<span class="note">–</span>')+'</td>'+lib(v.res);
    if(cn==='all')h+=lib(r.can.efectivo.res)+lib(r.can.banco.res)+'<td>'+money(r.uso)+'</td><td class="'+(r.sob>=0?'pos':'neg')+'">'+money(r.sob)+'</td><td><b>'+money(r.acc)+'</b></td>';
    cats.forEach(function(k,i){var x=v.byCat[k];h+='<td'+(i===0?' class="sep"':'')+'>'+(x?money(x):'<span class="note">–</span>')+'</td>'});
    h+='</tr>';
    if(open){
      var fl=function(list){return cn==='all'?list:list.filter(function(x){return x.part[cn]>0.005}).map(function(x){return Object.assign({},x,{monto:x.part[cn],real:x.monto>0?x.real*x.part[cn]/x.monto:x.real})})},li=fl(r.ing),le=fl(r.egr);
      h+='<tr class="detail"><td colspan="'+span+'"><div class="dbox"><div><h3>Ingresos'+esc(tag)+'</h3>';
      h+=li.length?detailGroups(li,true):'<div class="note">Sin ingresos cargados</div>';
      h+='</div><div><h3>Egresos'+esc(tag)+' <small class="note">tocá una categoría para abrirla</small></h3>';
      h+=le.length?detailGroups(le,false):'<div class="note">Sin egresos cargados</div>';
      h+='</div><div style="grid-column:1/-1"><a href="#real" data-goreal="'+r.idx+'">Confirmar este mes en Plan vs real →</a></div></div></td></tr>';
    }
  });
  h+='</tbody></table></div>';
  el.innerHTML=h;
}
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-bcanal]');
  if(b){balCanal=b.getAttribute('data-bcanal');renderBalance()}
});
function detailLine(x){
  return '<div class="dl"><span>'+esc(x.it.desc||x.it.cat)+' <small>'+esc(x.it.cat)+' · '+cuotaTxt(x)+(x.done?' · ✓ confirmado':'')+'</small></span><b>'+moneyX(x.done?x.real:x.monto)+'</b></div>';
}
function detailGroups(list,openAll){
  var g={},order=[];
  list.forEach(function(x){var k=x.it.cat;if(!g[k]){g[k]=[];order.push(k)}g[k].push(x)});
  var sum=function(a){return a.reduce(function(s,x){return s+x.monto},0)};
  order.sort(function(a,b){return sum(g[b])-sum(g[a])});
  return order.map(function(k){
    return '<details class="dg"'+(openAll?' open':'')+'><summary><span>'+esc(k)+(isAh(k)?' <span class="pill mute">ahorro</span>':'')+' <small>'+g[k].length+(g[k].length===1?' movimiento':' movimientos')+'</small></span><b>'+money(sum(g[k]))+'</b></summary>'+g[k].map(detailLine).join('')+'</details>';
  }).join('');
}

/* ---------- ahorros ---------- */
var openAh={};
function renderAhorros(){
  var C=compute(),rows=C.rows,el=$('#v-ahorros'),c=S.config;
  var ahCats=catList('egreso').filter(function(x){return x.ahorro});
  var first=rows[0],last=rows[rows.length-1];
  var planW=sumBy(rows,function(r){return r.ah}),obtW=sumBy(rows,function(r){return r.ahC});
  var past=rows.filter(function(r){return r.idx<=NOW}),planPast=sumBy(past,function(r){return r.ah}),obtPast=sumBy(past,function(r){return r.ahC});
  var pend=pendingPast(rows,true),P=ahorroPots();
  var h=pageHead('Ahorros','Cada categoría de ahorro es un ahorro aparte. Lo planificado se carga en Movimientos y se confirma acá cuando lo depositás; si sacás plata de un ahorro, registralo y te muestra lo que queda.','<button class="btn ghost" type="button" data-ret="">'+ic('download')+'Sacar plata de un ahorro</button><button class="btn" type="button" data-addcat="egreso|'+esc((ahCats[0]||{name:''}).name)+'">'+ic('plus')+'Planificar ahorro</button>');
  h+='<div class="tiles">';
  h+=kpi('wallet','Disponible en tus ahorros hoy',money(P.hoyTotal),'Lo confirmado más tu ahorro inicial, menos lo que retiraste'+(P.retTotal>0?' ('+money(P.retTotal)+' retirados en total)':''),'acc','acc');
  h+=kpi('coins','Ahorro planificado',money(planW),'De '+esc(labL(first.idx))+' a '+esc(labL(last.idx)),'acc','acc');
  h+=kpi('check','Ahorro obtenido (confirmado)',money(obtW),planPast>0?Math.round(obtPast/planPast*100)+'% de lo planificado hasta este mes':'Todavía no hay meses vencidos con ahorro planificado','pos','pos');
  h+=kpi('trend','Fondo proyectado a '+labL(last.idx),money(last.fundP),'Parte de '+money(c.ahorro)+' (ahorro actual) más tus aportes planificados, menos tus retiros','');
  h+=kpi('clock','Por confirmar hasta este mes',pend.n?money(pend.amt):'Al día',pend.n?pend.n+(pend.n===1?' aporte sin confirmar':' aportes sin confirmar'):'No tenés aportes vencidos sin confirmar',pend.n?'':'pos');
  h+='</div>';
  var ser=[{label:'Planificado',color:'var(--accent)',dash:'6 4',get:function(r){return r.fundP}},{label:'Obtenido (confirmado)',color:'var(--pos)',get:function(r){return r.idx<=NOW?r.fundC:null}}];
  if(planW>0||obtW>0)h+='<div class="card"><div class="card-h"><h3>Fondo de ahorro</h3></div><div class="sub">Ahorro actual más aportes. El obtenido solo cuenta lo que confirmaste.</div>'+legendHtml(ser)+multiLine(rows,ser,'Fondo de ahorro planificado y obtenido')+'</div>';
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Cada ahorro</h3><p class="psub">Lo que tenés hoy en cada uno: saldo inicial más lo que ya confirmaste, menos lo que sacaste.</p></div></div>';
  if(!ahCats.length){h+='<div class="card">'+emptyBox('coins','No tenés categorías de ahorro','Marcá una categoría de egreso como «ahorro» en Movimientos → Categorías.')+'</div>'}
  else{
    h+='<div class="cols c-2">';
    P.pots.forEach(function(p){
      var ct=p.cat,pl=0,ob=0;
      rows.forEach(function(r){r.egr.forEach(function(x){if(x.it.cat===ct.name){pl+=x.monto;if(x.done)ob+=x.real}})});
      var pc=pl>0?Math.min(1,ob/pl):0;
      h+='<div class="card pot"><div class="meta-h"><h3>'+esc(ct.name)+'</h3><span class="note">'+p.n+(p.n===1?' aporte':' aportes')+' · '+p.rets.length+(p.rets.length===1?' retiro':' retiros')+'</span></div>';
      h+='<div class="bigline'+(p.hoy<0?' neg':'')+'">'+money(p.hoy)+' <small class="note">disponible hoy</small></div>';
      h+='<div class="dl"><span>Saldo inicial <small>lo que ya tenías ahorrado</small></span><input class="cin" inputmode="decimal" data-potini="'+esc(ct.name)+'" aria-label="Saldo inicial de '+esc(ct.name)+'" value="'+esc(fmtIn(p.ini))+'"></div>';
      h+='<div class="dl"><span>+ Aportes confirmados</span><b>'+money(p.aport)+'</b></div>';
      h+='<div class="dl"><span>− Retirado hasta hoy</span><b'+(p.retHoy>0?' class="neg"':'')+'>'+money(p.retHoy)+'</b></div>';
      h+='<div class="dl"><span><b>= Queda hoy</b></span><b>'+money(p.hoy)+'</b></div>';
      h+='<div class="dl"><span>Proyectado a '+esc(labL(P.end))+' <small>con lo planificado y los retiros</small></span><b>'+money(p.proy)+'</b></div>';
      h+='<div style="margin-top:8px">'+progress(pc,'pos')+'<div class="note">Aportes: obtenido '+money(ob)+' de '+money(pl)+' planificado ('+Math.round(pc*100)+'%)</div></div>';
      h+='<div class="actions start" style="margin-top:10px"><button class="btn ghost sm" type="button" data-ret="'+esc(ct.name)+'">'+ic('download')+'Sacar plata</button><button class="btn ghost sm" type="button" data-addcat="egreso|'+esc(ct.name)+'">+ Planificar</button></div></div>';
    });
    h+='</div>';
    if(Math.abs(P.sinAsignar)>=0.5)h+='<p class="note">'+(P.sinAsignar>0?'Te quedan <b>'+money(P.sinAsignar)+'</b> de tu ahorro inicial (Ajustes y datos) sin asignar a un ahorro en particular: pasalos a un saldo inicial de arriba para que cada ahorro muestre lo suyo.':'Los saldos iniciales de arriba suman <b>'+money(-P.sinAsignar)+'</b> más que tu ahorro inicial de Ajustes y datos.')+'</p>';
  }
  var allRets=[];P.pots.forEach(function(p){p.rets.forEach(function(t){allRets.push({t:t,pot:p})})});
  allRets.sort(function(a,b){return ym(b.t.mes)-ym(a.t.mes)});
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Retiros de ahorro</h3><p class="psub">Plata que sacaste de un ahorro. No cuenta como gasto del mes: solo baja ese ahorro.</p></div></div>';
  if(!allRets.length)h+='<div class="card">'+emptyBox('coins','Todavía no sacaste plata de ningún ahorro','Cuando lo hagas, registralo con «Sacar plata de un ahorro» y vas a ver lo que queda.')+'</div>';
  else{
    h+='<div class="scroll"><table class="bal"><thead><tr><th>Mes</th><th>Ahorro</th><th>Motivo</th><th>Retiro</th><th>Queda en ese ahorro</th><th></th></tr></thead><tbody>';
    allRets.forEach(function(x){
      var i=ym(x.t.mes),q=ahorroSaldoAt(x.pot.cat,i,false);
      h+='<tr><td>'+esc(labL(i))+(i>NOW?' <span class="pill mute">Planificado</span>':'')+'</td><td>'+esc(x.pot.name)+'</td><td>'+esc(x.t.desc||'–')+'</td><td><b class="neg">−'+money(x.t.monto)+'</b></td><td>'+(q<0?'<b class="neg">'+money(q)+'</b>':money(q))+'</td><td><button class="icon-btn danger" type="button" data-delret="'+esc(x.t.id)+'" aria-label="Borrar retiro">'+ic('trash')+'</button></td></tr>';
    });
    h+='</tbody></table></div>';
  }
  var ahRows=rows.filter(function(r){return r.ret>0||r.egr.some(function(x){return x.ah})});
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Aportes mes a mes</h3><p class="psub">Tocá un mes para confirmar lo que depositaste.</p></div></div>';
  if(!ahRows.length){h+='<div class="card">'+emptyBox('coins','Todavía no planificaste ahorros','Cargá un egreso en una categoría de ahorro.')+'</div>'}
  else{
    h+='<div class="scroll"><table class="bal"><thead><tr><th>Mes</th><th>Estado</th><th>Planificado</th><th>Obtenido</th><th>Diferencia</th><th>Retiros</th><th>Fondo planificado</th><th>Fondo obtenido</th></tr></thead><tbody>';
    ahRows.forEach(function(r){
      var open=!!openAh[r.idx],lines=r.egr.filter(function(x){return x.ah}),done=lines.filter(function(x){return x.done}),obt=r.ahC,planDone=r.ahCP,diff=obt-planDone;
      h+='<tr class="row'+(open?' open':'')+(r.idx===NOW?' now':'')+'" data-tg="ah:'+r.idx+'" tabindex="0" role="button" aria-expanded="'+open+'"><td><span class="chev">'+ic('chev')+'</span>'+esc(labL(r.idx))+'</td><td>'+stateOf(r,true)+'</td><td>'+money(r.ah)+'</td><td>'+(done.length?'<b>'+money(obt)+'</b>':'<span class="note">–</span>')+'</td><td>'+(done.length&&Math.abs(diff)>=0.5?'<span class="dev '+(diff>0?'pos':'neg')+'">'+signed(diff)+'</span>':'<span class="note">–</span>')+'</td><td>'+(r.ret>0?'<b class="neg">−'+money(r.ret)+'</b>':'<span class="note">–</span>')+'</td><td>'+money(r.fundP)+'</td><td>'+(r.idx<=NOW?money(r.fundC):'<span class="note">–</span>')+'</td></tr>';
      if(open)h+='<tr class="detail"><td colspan="8">'+monthPanel(r,'ah')+'</td></tr>';
    });
    h+='</tbody></table></div>';
  }
  el.innerHTML=h;
}

/* ---------- sacar plata de un ahorro ---------- */
function retClose(){var el=document.getElementById('modal4');if(el){el.hidden=true;el.innerHTML=''}}
function retInfo(){
  var sel=$('#rt-cat'),mes=$('#rt-mes'),mon=$('#rt-monto'),out=$('#rt-info');if(!sel||!mes||!out)return;
  var c=S.cats.egreso.filter(function(x){return x.name===sel.value})[0];if(!c)return;
  var i=ym(mes.value),disp=ahorroSaldoAt(c,i,false),v=parseAmount(mon.value),t='En «'+c.name+'» hay '+money(disp)+' disponible a '+labL(i)+'.',warn=false;
  if(v>0){var q=disp-v;t+=' Después de sacar '+money(v)+' queda '+money(q)+'.';warn=q<0}
  out.className='wide alert'+(warn?'':' info');out.textContent=t;
}
function retOpen(pre){
  var pots=S.cats.egreso.filter(function(c){return c.ahorro});
  if(!pots.length){toast('Primero marcá una categoría de egreso como «ahorro» en Movimientos → Categorías');return}
  var el=document.getElementById('modal4');
  if(!el){el=document.createElement('div');el.id='modal4';document.body.appendChild(el)}
  var rg=modelRange(),cur=idxToYm(Math.min(rg[1],Math.max(rg[0],NOW))),pick=pots.some(function(c){return c.name===pre})?pre:pots[0].name;
  var meses=computeBase().rows.map(function(r){return '<option value="'+idxToYm(r.idx)+'"'+(idxToYm(r.idx)===cur?' selected':'')+'>'+esc(labL(r.idx))+'</option>'}).join('');
  var h='<div class="modal-back" data-retclose></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="rt-title"><div class="modal-h"><h2 id="rt-title">Sacar plata de un ahorro</h2><button class="icon-btn" type="button" data-retclose aria-label="Cerrar">'+ic('x')+'</button></div><div class="modal-b">';
  h+='<form class="form" id="f-ret"><label class="f wide">Ahorro<select id="rt-cat">'+pots.map(function(c){return '<option'+(c.name===pick?' selected':'')+'>'+esc(c.name)+'</option>'}).join('')+'</select></label>';
  h+='<label class="f">Mes<select id="rt-mes">'+meses+'</select></label><label class="f">Monto<input id="rt-monto" inputmode="decimal" placeholder="0" autocomplete="off"></label>';
  h+='<label class="f wide">Motivo <small>(opcional)</small><input id="rt-desc" maxlength="80" placeholder="Ej: vacaciones, arreglo del auto" autocomplete="off"></label>';
  h+='<div class="wide alert info" id="rt-info"></div><div class="wide note">No cuenta como gasto del mes: solo baja ese ahorro. Si es un gasto que querés ver en tus egresos, cargalo también en Movimientos.</div>';
  h+='<div class="wide actions end"><button class="btn ghost" type="button" data-retclose>Cancelar</button><button class="btn" type="submit">Registrar retiro</button></div></form></div></div>';
  el.innerHTML=h;el.hidden=false;retInfo();
  var f=$('#rt-monto');if(f)f.focus();
}
function retSubmit(){
  var cat=$('#rt-cat').value,mes=$('#rt-mes').value,v=parseAmount($('#rt-monto').value),desc=$('#rt-desc').value.trim().slice(0,80);
  var c=S.cats.egreso.filter(function(x){return x.name===cat&&x.ahorro})[0];
  if(!c){toast('Elegí un ahorro');return}
  if(!(v>0)){toast('Escribí cuánto sacaste (mayor a cero)');return}
  var disp=ahorroSaldoAt(c,ym(mes),false);
  if(v>disp+0.005&&!confirm('Estás sacando '+money(v)+' y en «'+cat+'» hay '+money(disp)+' disponible a '+labL(ym(mes))+'. El ahorro quedaría en negativo (puede ser que falte confirmar aportes). ¿Registrarlo igual?'))return;
  S.retiros.push({id:uid(),cat:cat,mes:mes,monto:Math.round(v*100)/100,desc:desc});
  persist();retClose();renderAll();
  toast('Retiro registrado. En «'+cat+'» queda '+money(ahorroSaldoAt(c,ym(mes),false)),'ok');
}
document.addEventListener('click',function(e){
  var t=e.target;if(!t.closest)return;
  var b;
  if((b=t.closest('[data-retclose]'))){retClose();return}
  if((b=t.closest('[data-ret]'))){retOpen(b.getAttribute('data-ret'));return}
  if((b=t.closest('[data-delret]'))){var id=b.getAttribute('data-delret');armDelete(b,'r',id,function(){S.retiros=S.retiros.filter(function(x){return x.id!==id});persist();renderAll();toast('Retiro borrado')})}
});
document.addEventListener('submit',function(e){if(e.target.id==='f-ret'){e.preventDefault();retSubmit()}});
document.addEventListener('input',function(e){if(e.target.id==='rt-monto')retInfo()});
document.addEventListener('change',function(e){
  var el=e.target;
  if(el.id==='rt-cat'||el.id==='rt-mes'){retInfo();return}
  var pn=el.getAttribute&&el.getAttribute('data-potini');
  if(pn){
    var c=S.cats.egreso.filter(function(x){return x.name===pn})[0],v=el.value.trim()===''?0:parseAmount(el.value);
    if(!c)return;
    if(isNaN(v)||v<0){toast('El saldo inicial tiene que ser un número mayor o igual a cero');renderAhorros();return}
    c.ini=v;persist();renderAhorros();
  }
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){var m=document.getElementById('modal4');if(m&&!m.hidden)retClose()}});

/* ---------- plan vs real y presupuestos ---------- */
var openReal={},rv={mode:'mes'};
function renderReal(){
  var el=$('#v-real'),h=pageHead('Plan vs real','Real = lo que confirmaste, más lo que todavía no confirmaste tomado al valor planificado.','');
  h+='<div class="toolbar"><div class="seg" role="group" aria-label="Vista"><button type="button" data-rvmode="mes" aria-pressed="'+(rv.mode==='mes')+'">Mes a mes</button><button type="button" data-rvmode="pres" aria-pressed="'+(rv.mode==='pres')+'">Presupuesto</button></div></div>';
  h+=rv.mode==='pres'?budgetHtml():realHtml();
  el.innerHTML=h;
}
function realHtml(){
  var C=compute(),rows=C.rows;
  var P={ing:sumBy(rows,function(r){return r.ingTot}),gas:sumBy(rows,function(r){return r.gas}),ah:sumBy(rows,function(r){return r.ah}),res:sumBy(rows,function(r){return r.res})};
  var R={ing:sumBy(rows,function(r){return r.ingR}),gas:sumBy(rows,function(r){return r.gasR}),ah:sumBy(rows,function(r){return r.ahR}),res:sumBy(rows,function(r){return r.resR})};
  var pend=pendingPast(rows,false);
  var nConfMonths=rows.filter(function(r){return r.nL>0&&r.nC===r.nL}).length;
  var tile=function(icon,k,p,r,goodUp,tone){
    var d=r-p,good=Math.abs(d)<0.5?null:(goodUp?d>0:d<0);
    return kpi(icon,k,money(r),'Plan '+money(p)+' · <span class="dev '+(good===null?'':(good?'pos':'neg'))+'">'+(Math.abs(d)<0.5?'sin desvío':signed(d))+'</span>','',tone);
  };
  var h='<div class="tiles">';
  h+=tile('up','Ingresos',P.ing,R.ing,true,'pos')+tile('down','Gastos',P.gas,R.gas,false,'neg')+tile('coins','Ahorro',P.ah,R.ah,true,'acc')+tile('wallet','Queda libre',P.res,R.res,true,'');
  h+=kpi('check','Confirmación',nConfMonths+' de '+rows.length,pend.n?pend.n+(pend.n===1?' movimiento vencido sin confirmar ('+money(pend.amt)+')':' movimientos vencidos sin confirmar ('+money(pend.amt)+')'):'meses confirmados; nada vencido pendiente',pend.n?'':'pos','');
  h+='</div>';
  var ser=[{label:'Plan',color:'var(--accent)',dash:'6 4',get:function(r){return r.acc}},{label:'Real',color:'var(--pos)',get:function(r){return r.accR}}];
  h+='<div class="card"><div class="card-h"><h3>Ahorro total acumulado: plan contra real</h3></div><div class="sub">Parte de tu ahorro actual y suma aportes y sobrante de cada mes. La línea real se separa del plan cuando confirmás montos distintos.</div>'+legendHtml(ser)+multiLine(rows,ser,'Ahorro acumulado plan contra real')+'</div>';
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Mes a mes</h3><p class="psub">Tocá un mes para confirmar sus movimientos. Los valores en cursiva incluyen movimientos sin confirmar.</p></div></div>';
  h+='<div class="scroll"><table class="bal"><thead><tr><th>Mes</th><th>Estado</th><th>Ingresos plan</th><th>Ingresos real</th><th>Gastos plan</th><th>Gastos real</th><th>Ahorro plan</th><th>Ahorro real</th><th>Libre plan</th><th>Libre real</th><th>Desvío</th><th>Acumulado plan</th><th>Acumulado real</th></tr></thead><tbody>';
  rows.forEach(function(r){
    var open=!!openReal[r.idx],est=r.nC<r.nL?' class="est"':'',dev=r.resR-r.res;
    h+='<tr class="row'+(open?' open':'')+(r.idx===NOW?' now':'')+'" data-tg="real:'+r.idx+'" tabindex="0" role="button" aria-expanded="'+open+'"><td><span class="chev">'+ic('chev')+'</span>'+esc(labL(r.idx))+'</td><td>'+stateOf(r,false)+'</td><td>'+money(r.ingTot)+'</td><td'+est+'>'+money(r.ingR)+'</td><td>'+money(r.gas)+'</td><td'+est+'>'+money(r.gasR)+'</td><td>'+money(r.ah)+'</td><td'+est+'>'+money(r.ahR)+'</td><td>'+money(r.res)+'</td><td'+est+'><b>'+money(r.resR)+'</b></td><td>'+(Math.abs(dev)<0.5?'<span class="note">–</span>':'<span class="dev '+(dev>0?'pos':'neg')+'">'+signed(dev)+'</span>')+'</td><td>'+money(r.acc)+'</td><td'+est+'><b>'+money(r.accR)+'</b></td></tr>';
    if(open)h+='<tr class="detail"><td colspan="13">'+monthPanel(r,'all')+'</td></tr>';
  });
  return h+'</tbody></table></div>';
}
function budgetHtml(){
  selIdx=clampIdx(selIdx);
  var r=rowAt(selIdx),bud=budgetFor(r),g=bud.global,h='';
  var map={};bud.rows.forEach(function(x){map[x.cat]=x});
  var names=catList('egreso').filter(function(c){return !c.ahorro}).map(function(c){return c.name});
  bud.rows.forEach(function(x){if(names.indexOf(x.cat)<0)names.push(x.cat)});
  var warn=bud.rows.filter(function(x){return x.state==='warn'}),over=bud.rows.filter(function(x){return x.state==='over'});
  h+='<div class="toolbar">'+periodBar()+'</div>';
  if(g.state==='over'||over.length||warn.length){
    h+='<div class="alerts">';
    if(g.state==='over')h+='<div class="alert">'+ic('alert')+'<span>Superaste el presupuesto mensual por '+money(-g.left)+'.</span></div>';
    if(over.length)h+='<div class="alert">'+ic('alert')+'<span>Por encima del límite: '+over.map(function(x){return esc(x.cat)+' (+'+money(-x.left)+')'}).join(', ')+'.</span></div>';
    if(warn.length)h+='<div class="alert info">'+ic('clock')+'<span>Cerca del límite (80% o más): '+warn.map(function(x){return esc(x.cat)+' ('+pctTxt(x.pct)+')'}).join(', ')+'.</span></div>';
    h+='</div>';
  }
  h+='<div class="tiles">';
  h+=kpi('target','Presupuesto del mes',g.limit>0?money(g.limit):'Sin definir',g.limit>0?'Tope para gastos (sin ahorro)':'Definilo abajo','','acc');
  h+=kpi('down','Gastado (real)',money(g.real),'Plan '+money(g.plan),'','neg');
  h+=kpi('wallet',g.left!=null&&g.left<0?'Excedido':'Disponible',g.left==null?'—':money(Math.abs(g.left)),g.left==null?'Definí un presupuesto total':(g.left<0?'Te pasaste del tope':'Te queda para gastar'),g.left==null?'':(g.left<0?'neg':'pos'),g.left!=null&&g.left<0?'neg':'pos');
  h+=kpi('pie','Ejecución',g.pct==null?'—':pctTxt(g.pct),g.pct==null?'Sin presupuesto total':'Del presupuesto mensual',g.state==='over'?'neg':(g.state==='warn'?'':'pos'));
  h+='</div>';
  h+='<div class="card"><div class="card-h"><h3>Presupuesto mensual total</h3><span class="note">Se aplica a todos los meses</span></div><div class="form"><label class="f">Tope de gastos por mes<input id="bud-global" class="cin wide-in" inputmode="decimal" value="'+esc(S.presup.global>0?fmtIn(S.presup.global):'')+'" placeholder="Sin tope"></label>';
  if(g.limit>0)h+='<div class="wide">'+progress(g.pct,g.state)+'<div class="note">'+money(g.real)+' de '+money(g.limit)+' ('+pctTxt(g.pct)+')</div></div>';
  h+='</div></div>';
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Límites por categoría</h3><p class="psub">Dejá vacío para no limitar. Los ahorros no cuentan como gasto.</p></div></div>';
  if(!names.length)h+='<div class="card">'+emptyBox('list','No hay categorías de gasto','Creá categorías y cargá egresos para ponerles límite.')+'</div>';
  else{
    h+='<div class="scroll"><table class="bal bud"><thead><tr><th>Categoría</th><th>Límite mensual</th><th>Plan</th><th>Real</th><th>Ejecución</th><th>Estado</th><th>Restante</th></tr></thead><tbody>';
    names.forEach(function(n){
      var x=map[n]||{limit:S.presup.cats[n]||0,plan:0,real:0,pct:null,left:null,state:'sin'};
      var stp=x.state==='over'?pill('Excedido','neg'):(x.state==='warn'?pill('Cerca del límite','warn'):(x.state==='ok'?pill('En rango','pos'):'<span class="note">–</span>'));
      h+='<tr><td>'+esc(n)+'</td><td><input class="cin" data-lim="'+esc(n)+'" inputmode="decimal" aria-label="Límite de '+esc(n)+'" value="'+esc(x.limit>0?fmtIn(x.limit):'')+'" placeholder="–"></td><td>'+money(x.plan)+'</td><td><b>'+money(x.real)+'</b></td><td class="pcell">'+(x.pct==null?'<span class="note">–</span>':progress(x.pct,x.state)+'<small>'+pctTxt(x.pct)+'</small>')+'</td><td>'+stp+'</td><td class="'+(x.left!=null&&x.left<0?'neg':'')+'">'+(x.left==null?'<span class="note">–</span>':money(x.left))+'</td></tr>';
    });
    h+='</tbody></table></div>';
  }
  return h;
}

/* ---------- metas de ahorro ---------- */
var mf={id:null,nombre:'',monto:'',fecha:null,acum:'',mensual:'',cat:''};
function renderMetas(){
  if(!mf.fecha)mf.fecha=idxToYm(NOW+12);
  var C=compute(),rows=C.rows,el=$('#v-metas'),h='';
  var ahCats=catList('egreso').filter(function(c){return c.ahorro});
  h+=pageHead('Metas de ahorro','Cada meta lleva lo acumulado, lo que falta y cuándo la alcanzás al ritmo actual.','');
  h+='<div class="card"><div class="card-h"><h3>'+(mf.id?'Editar meta':'Nueva meta')+'</h3></div><form class="form" id="f-meta" autocomplete="off" novalidate>';
  h+='<label class="f">Nombre<input id="m-nombre" value="'+esc(mf.nombre)+'" placeholder="Viaje" maxlength="40"></label>';
  h+='<label class="f">Monto objetivo<input id="m-monto" inputmode="decimal" value="'+esc(mf.monto)+'" placeholder="0"></label>';
  h+='<label class="f">Fecha objetivo<select id="m-fecha">'+monthOptions(mf.fecha)+'</select></label>';
  h+='<label class="f">Ya acumulado<input id="m-acum" inputmode="decimal" value="'+esc(mf.acum)+'" placeholder="0"></label>';
  h+='<label class="f">Aporte mensual estimado <small>(opcional)</small><input id="m-mensual" inputmode="decimal" value="'+esc(mf.mensual)+'" placeholder="se calcula con tus aportes"></label>';
  h+='<label class="f">Categoría de ahorro vinculada <small>(opcional)</small><select id="m-cat"><option value="">Ninguna</option>'+ahCats.map(function(c){return '<option'+(mf.cat===c.name?' selected':'')+'>'+esc(c.name)+'</option>'}).join('')+'</select></label>';
  h+='<div class="alert wide" id="m-err" hidden></div>';
  h+='<div class="wide actions start"><button class="btn" type="submit">'+(mf.id?'Guardar meta':'Agregar meta')+'</button>'+(mf.id?'<button class="btn ghost" type="button" data-act="cancel-meta">Cancelar</button>':'')+'</div></form>';
  h+='<p class="note" style="margin:10px 0 0">Si vinculás una categoría de ahorro, lo que confirmes en Plan vs real suma solo a la meta. También podés registrar aportes a mano en cada meta.</p></div>';
  h+='<div class="cols c-fin" style="margin-top:14px">';
  if(!S.metas.length)h+='<div class="card">'+emptyBox('target','Todavía no cargaste metas','Un viaje, un fondo de emergencia, un auto: ponele monto y fecha.')+'</div>';
  S.metas.slice().sort(function(a,b){return ym(a.fecha)-ym(b.fecha)}).forEach(function(m){
    var g=goalInfo(m),sp={lograda:['Lograda','pos'],encamino:['En camino','pos'],atrasada:['Atrasada','neg'],'sin-ritmo':['Sin ritmo de ahorro','warn']}[g.state];
    var inRange=rows.length&&ym(m.fecha)>=rows[0].idx&&ym(m.fecha)<=rows[rows.length-1].idx,proj=inRange?rows[ym(m.fecha)-rows[0].idx].acc:null;
    h+='<div class="card goal"><div class="meta-h"><h3>'+esc(m.nombre)+'</h3>'+pill(sp[0],sp[1])+'</div><div class="note">Para '+esc(labL(g.fi))+(m.cat?' · vinculada a '+esc(m.cat):'')+'</div>';
    h+='<div class="bigline">'+money(g.have)+' <small class="note">de '+money(m.monto)+'</small></div>'+progress(g.pct,g.state==='lograda'?'pos':(g.state==='atrasada'?'over':''))+'<div class="note">'+Math.round(g.pct*100)+'% completado</div>';
    h+='<dl class="kv"><div><dt>Falta</dt><dd>'+money(g.rem)+'</dd></div><div><dt>Aporte mensual'+(g.auto?' (promedio)':'')+'</dt><dd>'+(g.mensual>0?money(g.mensual):'—')+'</dd></div><div><dt>Fecha estimada</dt><dd>'+(g.state==='lograda'?'Ya la lograste':(g.est!=null?esc(labL(g.est)):'—'))+'</dd></div><div><dt>Necesitás por mes</dt><dd>'+(g.rem>0?money(g.need):'—')+'</dd></div></dl>';
    var sr=goalSeries(m),ser=[{label:'Acumulado',color:'var(--pos)',get:function(r){return r.real}},{label:'Proyección',color:'var(--accent)',dash:'6 4',get:function(r){return r.proy}},{label:'Meta',color:'var(--neg)',dash:'2 4',noEnd:true,get:function(r){return r.meta}}];
    h+=legendHtml(ser)+multiLine(sr,ser,'Evolución de la meta '+m.nombre);
    if(proj!=null)h+='<div class="note">Con tu plan de ahorro general llegarías a '+(proj>=m.monto?'<b class="pos">'+money(proj)+'</b> (sobran '+money(proj-m.monto)+')':'<b class="neg">'+money(proj)+'</b> (faltan '+money(m.monto-proj)+')')+' en esa fecha.</div>';
    h+='<div class="aporte"><input class="cin" id="ap-'+esc(m.id)+'" inputmode="decimal" placeholder="Monto" aria-label="Monto del aporte a '+esc(m.nombre)+'"><button class="btn sm" type="button" data-aporte="'+esc(m.id)+'">Registrar aporte</button></div>';
    var aps=(m.aportes||[]).slice().sort(function(a,b){return ym(b.fecha)-ym(a.fecha)}).slice(0,5);
    if(aps.length)h+='<ul class="rows tight">'+aps.map(function(a){return '<li><span>'+esc(labL(ym(a.fecha)))+'</span><b>'+money(a.monto)+'</b><button class="icon-btn danger" type="button" data-delap="'+esc(m.id)+'|'+esc(a.id)+'" aria-label="Borrar aporte">'+ic('trash')+'</button></li>'}).join('')+'</ul>';
    h+='<div class="actions"><button class="btn ghost sm" type="button" data-editmeta="'+esc(m.id)+'">'+ic('edit')+'Editar</button><button class="btn ghost sm danger" type="button" data-delmeta="'+esc(m.id)+'">Borrar</button></div></div>';
  });
  h+='</div>';
  el.innerHTML=h;
}
function submitMeta(e){
  e.preventDefault();
  var n=$('#m-nombre').value.trim(),m=parseAmount($('#m-monto').value),f=$('#m-fecha').value,ac=$('#m-acum').value.trim()===''?0:parseAmount($('#m-acum').value),me=$('#m-mensual').value.trim()===''?0:parseAmount($('#m-mensual').value),cat=$('#m-cat').value,errs=[];
  mf={id:mf.id,nombre:n,monto:$('#m-monto').value,fecha:f,acum:$('#m-acum').value,mensual:$('#m-mensual').value,cat:cat};
  if(!n)errs.push('Poné un nombre.');
  if(!(m>0))errs.push('El monto objetivo tiene que ser mayor a cero.');
  if(isNaN(ac)||ac<0)errs.push('Lo ya acumulado no puede ser negativo.');
  if(isNaN(me)||me<0)errs.push('El aporte mensual no puede ser negativo.');
  if(!mf.id&&S.metas.some(function(x){return normTxt(x.nombre)===normTxt(n)}))errs.push('Ya tenés una meta con ese nombre.');
  if(errs.length){var er=$('#m-err');er.textContent=errs.join(' ');er.hidden=false;return}
  if(mf.id){S.metas.forEach(function(x){if(x.id===mf.id)Object.assign(x,{nombre:n,monto:m,fecha:f,acum:ac,mensual:me,cat:cat})})}
  else S.metas.push({id:uid(),nombre:n,monto:m,fecha:f,acum:ac,mensual:me,cat:cat,aportes:[]});
  var wasEdit=!!mf.id;
  mf={id:null,nombre:'',monto:'',fecha:f,acum:'',mensual:'',cat:''};
  persist();renderAll();toast(wasEdit?'Meta actualizada':'Meta agregada','ok');
}
