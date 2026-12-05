/* Balance financiero · vistas B: control de cuotas y gastos fijos con vencimientos. */
'use strict';

/* ---------- cuotas ---------- */
var cu={showEnd:false,tarjeta:'',open:{}}; // open: financiaciones con el detalle desplegado (por defecto todas colapsadas)
function renderCuotas(){
  var TJ=tarjetasEnCuotas();
  if(cu.tarjeta==='__none'?!TJ.none:(cu.tarjeta&&!TJ.cards.some(function(c){return normTxt(c.name)===normTxt(cu.tarjeta)})))cu.tarjeta=''; // la tarjeta elegida ya no existe
  var el=$('#v-cuotas'),all=financiaciones(NOW,cu.tarjeta),list=all.filter(function(f){return cu.showEnd||f.est!=='terminada'}),R=finResumen(NOW,cu.tarjeta),B=computeBase(),h='';
  var ended=all.length-all.filter(function(f){return f.est!=='terminada'}).length;
  h+=pageHead('Cuotas y financiaciones','Cada compra en cuotas alimenta sola los meses futuros del plan. La cuota del mes se cuenta como pagada.','<button class="btn ghost" type="button" data-act="new-card">'+ic('upload')+'Resumen de tarjeta</button><button class="btn" type="button" data-act="new-cuota">'+ic('plus')+'Nueva financiación</button>');
  if(TJ.cards.length){
    var opt=function(v,t){return '<option value="'+esc(v)+'"'+((cu.tarjeta===v||(v!==''&&v!=='__none'&&normTxt(cu.tarjeta)===normTxt(v)))?' selected':'')+'>'+esc(t)+'</option>'};
    h+='<div class="card filters"><div class="fl-row"><label class="f sm">Tarjeta<select id="cu-card">'+opt('','Todas las tarjetas')+TJ.cards.map(function(c){return opt(c.name,c.name+' ('+c.n+')')}).join('')+(TJ.none?opt('__none','Sin tarjeta indicada ('+TJ.none+')'):'')+'</select></label>'+(cu.tarjeta?'<button class="btn ghost sm" type="button" data-act="cu-card-all">Ver todas</button>':'')+'</div></div>';
  }
  h+='<div class="tiles">';
  h+=kpi('card','Cuotas activas',String(R.activas),R.n-R.activas>0?(R.n-R.activas)+' por empezar':'En curso este mes','','acc');
  h+=kpi('clock','Comprometido este mes',moneyX(R.mes),'Suma de las cuotas de '+labL(NOW),'','neg');
  h+=kpi('wallet','Saldo pendiente',moneyX(R.saldo),'Lo que falta pagar después de este mes','');
  h+=kpi('calendar','Terminás de pagar',R.ultimo>=0?esc(labC(R.ultimo)):'—',R.ultimo>=0?'Última cuota en '+esc(labL(R.ultimo)):'No tenés cuotas pendientes','','pos');
  h+='</div>';
  var win=B.rows.filter(function(x){return x.idx>=NOW&&x.idx<NOW+18});
  if(R.n&&win.length)h+='<div class="card"><div class="card-h"><h3>Comprometido por mes</h3><span class="note">Cuotas que ya tenés cargadas, próximos 18 meses'+(cu.tarjeta?' · '+esc(cu.tarjeta==='__none'?'sin tarjeta indicada':cu.tarjeta):'')+'</span></div>'+bars(win,[{label:'En cuotas',color:'var(--bar-out)',get:function(r){return cu.tarjeta?sumBy(r.egr.filter(function(x){return !x.ah&&x.it.cuotas>0&&cardMatch(x.it,cu.tarjeta)}),function(x){return x.monto}):r.cuo}}],'Cuotas comprometidas por mes',{mark:NOW,h:190})+'</div>';
  h+='<div class="toolbar"><h3 class="ptitle sm">Detalle</h3>'+(list.length?'<div class="actions"><button class="btn ghost sm" type="button" data-act="cu-open-all">Desplegar todas</button><button class="btn ghost sm" type="button" data-act="cu-close-all">Colapsar todas</button></div>':'')+'<label class="check"><input type="checkbox" id="cu-end"'+(cu.showEnd?' checked':'')+'> Mostrar terminadas'+(ended?' ('+ended+')':'')+'</label></div>';
  if(!list.length)h+='<div class="card">'+emptyBox('card','Todavía no hay cuotas','Cargá una compra en cuotas con su valor, cuántas son y en cuál vas. Ejemplo: un electrodoméstico en 3 cuotas, hoy en la 2.','<button class="btn" type="button" data-act="new-cuota">Nueva financiación</button>')+'</div>';
  else{
    h+='<div class="cols c-fin">';
    list.forEach(function(f){
      var i=f.it,estPill=f.est==='activa'?pill('En curso','acc'):(f.est==='futura'?pill('Por empezar','warn'):pill('Terminada','pos')),open=!!cu.open[i.id];
      h+='<div class="card fin'+(open?' open':'')+'"><button type="button" class="fin-h fin-tg" data-cutg="'+esc(i.id)+'" aria-expanded="'+open+'"><span class="fin-chev">'+ic('chev')+'</span><span class="fin-t"><b>'+esc(i.desc||i.cat)+'</b><small>'+esc(i.cat)+(i.tarjeta?' · '+esc(i.tarjeta):'')+(i.pago?' · '+esc(i.pago):'')+'</small></span><span class="fin-m">'+money2(i.monto)+'<small>por cuota</small></span></button>';
      h+='<div class="fin-n">'+(f.est==='activa'?'Cuota <b>'+f.actual+'</b> de '+f.N:(f.est==='futura'?'Empieza en <b>'+esc(labL(f.s))+'</b>':'<b>'+f.N+'</b> de '+f.N+' pagadas'))+' '+estPill+'</div>';
      h+=progress(f.pag/f.N,f.est==='terminada'?'pos':'');
      if(!open){h+='</div>';return}
      h+='<dl class="kv"><div><dt>Valor de la cuota</dt><dd>'+money2(i.monto)+'</dd></div><div><dt>Total de la compra</dt><dd>'+money2(f.total)+'</dd></div><div><dt>Pagado</dt><dd>'+money2(f.pagado)+'</dd></div><div><dt>Saldo pendiente</dt><dd class="'+(f.saldo>0?'neg':'pos')+'">'+money2(f.saldo)+'</dd></div><div><dt>Cuotas pagadas</dt><dd>'+f.pag+' de '+f.N+'</dd></div><div><dt>Cuotas pendientes</dt><dd>'+f.pend+'</dd></div><div><dt>Primera cuota</dt><dd>'+esc(labL(f.s))+'</dd></div><div><dt>Última cuota</dt><dd>'+esc(labL(f.fin))+'</dd></div>'+(i.dia?'<div><dt>Vence el día</dt><dd>'+i.dia+'</dd></div>':'')+'<div><dt>Comprometido por mes</dt><dd>'+(f.est==='terminada'?money2(0):money2(i.monto))+'</dd></div></dl>';
      var rows=Math.min(f.N,60),det='';
      for(var k=1;k<=rows;k++){
        var idx=f.s+k-1,key=i.id+'|'+idxToYm(idx),cf=S.conf[key],st=cf?pill('Confirmada','pos'):(idx<NOW?pill('Pagada','mute'):(idx===NOW?pill('Este mes','acc'):pill('Pendiente','warn')));
        det+='<li><span>'+k+'/'+f.N+' · '+esc(labL(idx))+'</span><b>'+moneyX(cf?cf.m:i.monto)+'</b>'+st+'</li>';
      }
      h+='<details class="plan"><summary>Plan de pagos</summary><ul class="rows tight">'+det+'</ul>'+(f.N>rows?'<div class="note">Se muestran las primeras '+rows+' cuotas.</div>':'')+'</details>';
      h+='<div class="actions"><button class="btn ghost sm" type="button" data-edit="'+esc(i.id)+'">'+ic('edit')+'Editar</button><button class="btn ghost sm danger" type="button" data-del="'+esc(i.id)+'">Borrar</button></div></div>';
    });
    h+='</div>';
  }
  el.innerHTML=h;
}

/* ---------- gastos fijos y vencimientos ---------- */
function renderFijos(){
  var el=$('#v-fijos'),h='';
  selIdx=clampIdx(selIdx);
  var r=rowAt(selIdx),due=monthDue(selIdx),t0=today0();
  var fijos=r.egr.filter(function(x){return !x.ah&&isFija('egreso',x.it.cat)});
  var totP=sumBy(fijos,function(x){return x.monto}),paid=fijos.filter(function(x){return x.done}),totPaid=sumBy(paid,function(x){return x.real});
  var pendAmt=sumBy(fijos.filter(function(x){return !x.done}),function(x){return x.monto});
  var dueE=due.filter(function(d){return d.tipo==='egreso'&&!d.x.done});
  var vencidos=dueE.filter(function(d){return d.diff<0}),proximos=dueE.filter(function(d){return d.diff>=0&&d.diff<=7});
  h+=pageHead('Gastos fijos y vencimientos','Alquiler, servicios, seguros, suscripciones, telefonía y otros. Poné el día de vencimiento y los ves en el calendario.',periodBar()+'<button class="btn" type="button" data-act="new-fijo">'+ic('plus')+'Nuevo gasto fijo</button>');
  h+='<div class="tiles">';
  h+=kpi('repeat','Gastos fijos del mes',money(totP),fijos.length+(fijos.length===1?' gasto en categorías fijas':' gastos en categorías fijas'),'','acc');
  h+=kpi('check','Ya pagados',money(totPaid),paid.length+' de '+fijos.length+' confirmados','pos','pos');
  h+=kpi('clock','Falta pagar',money(pendAmt),(fijos.length-paid.length)+(fijos.length-paid.length===1?' sin confirmar':' sin confirmar'),pendAmt>0?'':'pos','neg');
  h+=kpi('alert','Vencimientos',vencidos.length?vencidos.length+' vencidos':proximos.length+' próximos',vencidos.length?'Sin confirmar como pagados':'En los próximos 7 días',vencidos.length?'neg':'', vencidos.length?'neg':'acc');
  h+='</div>';
  if(vencidos.length||proximos.length){
    h+='<div class="alerts">';
    if(vencidos.length)h+='<div class="alert">'+ic('alert')+'<span>Vencidos sin marcar como pagados: '+vencidos.slice(0,4).map(function(d){return esc(d.x.it.desc||d.x.it.cat)+' ('+String(d.dia).padStart(2,'0')+'/'+String(selIdx%12+1).padStart(2,'0')+')'}).join(', ')+(vencidos.length>4?' y '+(vencidos.length-4)+' más':'')+'.</span></div>';
    if(proximos.length)h+='<div class="alert info">'+ic('clock')+'<span>Vencen en los próximos 7 días: '+proximos.slice(0,4).map(function(d){return esc(d.x.it.desc||d.x.it.cat)+' ('+(d.diff===0?'hoy':'en '+d.diff+(d.diff===1?' día':' días'))+')'}).join(', ')+'.</span></div>';
    h+='</div>';
  }
  /* calendario */
  var y=Math.floor(selIdx/12),m=selIdx%12,off=(new Date(y,m,1).getDay()+6)%7,days=dim(selIdx),byDay={};
  due.forEach(function(d){(byDay[d.dia]=byDay[d.dia]||[]).push(d)});
  h+='<div class="card"><div class="card-h"><h3>Calendario de '+esc(labL(selIdx))+'</h3><span class="legend"><span><i style="background:var(--pos)"></i>Pagado / cobro</span><span><i style="background:var(--warn-b)"></i>Próximo</span><span><i style="background:var(--neg)"></i>Vencido</span><span><i style="background:var(--accent)"></i>A tiempo</span></span></div>';
  h+='<div class="cal" role="grid" aria-label="Calendario de vencimientos">'+DIAS.map(function(d){return '<div class="cal-h" role="columnheader">'+d+'</div>'}).join('');
  var k;
  for(k=0;k<off;k++)h+='<div class="cal-c off" aria-hidden="true"></div>';
  for(k=1;k<=days;k++){
    var ds=byDay[k]||[],isT=(idxIsNow(selIdx)&&k===t0.getDate());
    h+='<div class="cal-c'+(isT?' today':'')+(ds.length?' has':'')+'" role="gridcell"><span class="cal-d">'+k+'</span>';
    ds.slice(0,3).forEach(function(d){
      h+='<button type="button" class="cal-e '+d.state+'" data-edit="'+esc(d.x.it.id)+'" title="'+esc((d.x.it.desc||d.x.it.cat)+' · '+moneyX(d.x.monto))+'"><span>'+esc(d.x.it.desc||d.x.it.cat)+'</span></button>';
    });
    if(ds.length>3)h+='<span class="cal-more">+'+(ds.length-3)+' más</span>';
    h+='</div>';
  }
  h+='</div></div>';
  /* lista de vencimientos */
  h+='<div class="cols c-2">';
  h+='<div class="card"><div class="card-h"><h3>Vencimientos del mes</h3><span class="note">'+due.length+(due.length===1?' con fecha':' con fecha')+'</span></div>';
  if(!due.length)h+=emptyBox('calendar','Sin fechas cargadas','Editá un movimiento y poné el día de vencimiento para verlo acá.');
  else h+='<ul class="rows">'+due.map(function(d){
    var x=d.x,egr=d.tipo==='egreso';
    return '<li><span class="date">'+String(d.dia).padStart(2,'0')+'<small>'+MESES[selIdx%12]+'</small></span><div class="rd"><b>'+esc(x.it.desc||x.it.cat)+'</b><small>'+esc(x.it.cat)+' · '+cuotaTxt(x)+(x.it.pago?' · '+esc(x.it.pago):'')+'</small></div><div class="rr"><b class="'+(egr?'':'pos')+'">'+(egr?'':'+')+moneyX(lineAmt(x))+'</b>'+(egr?dueTxt(d):(x.done?pill('Cobrado','pos'):pill('Por cobrar','mute')))+'</div><button class="btn ghost sm" type="button" data-qc="'+esc(x.key)+'">'+(x.done?'Deshacer':(egr?'Marcar pagado':'Marcar cobrado'))+'</button></li>';
  }).join('')+'</ul>';
  h+='</div>';
  /* fijos por categoría */
  var groups={},order=[];
  fijos.forEach(function(x){var c=x.it.cat;if(!groups[c]){groups[c]=[];order.push(c)}groups[c].push(x)});
  h+='<div class="card"><div class="card-h"><h3>Gastos fijos por categoría</h3><span class="note">'+money(totP)+' en total</span></div>';
  if(!order.length)h+=emptyBox('repeat','Sin gastos fijos este mes','Marcá una categoría como fija (por ejemplo Alquiler o Servicios) y cargá su monto mensual.','<button class="btn ghost sm" type="button" data-act="new-fijo">Nuevo gasto fijo</button>');
  else{
    order.sort(function(a,b){return sumBy(groups[b],function(x){return x.monto})-sumBy(groups[a],function(x){return x.monto})});
    h+=order.map(function(c){
      var g=groups[c],tot=sumBy(g,function(x){return x.monto}),dn=g.filter(function(x){return x.done}).length;
      return '<details class="dg" open><summary><span>'+esc(c)+' <small>'+dn+'/'+g.length+' pagados</small></span><b>'+money(tot)+'</b></summary>'+g.map(function(x){
        return '<div class="dl"><span>'+esc(x.it.desc||x.it.cat)+' <small>'+(x.dia?'día '+Math.min(x.dia,days):'sin día')+(x.done?' · ✓ pagado':'')+'</small></span><b>'+moneyX(lineAmt(x))+'</b></div>';
      }).join('')+'</details>';
    }).join('');
    var nodia=fijos.filter(function(x){return !x.dia}).length;
    if(nodia)h+='<div class="note" style="margin-top:8px">'+nodia+(nodia===1?' gasto no tiene':' gastos no tienen')+' día de vencimiento: editalos para verlos en el calendario.</div>';
  }
  h+='</div></div>';
  el.innerHTML=h;
}
function idxIsNow(i){return i===NOW}
