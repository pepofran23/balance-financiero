/* Balance financiero · vistas A: piezas compartidas, inicio (dashboard) y movimientos (con el formulario). */
'use strict';

/* ---------- piezas compartidas ---------- */
var selIdx=NOW; // mes elegido en el selector de período
function moneyX(n){return Math.abs(n-Math.round(n))>0.004?money2(n):money(n)}
function pill(txt,cls){return '<span class="pill '+(cls||'')+'">'+txt+'</span>'}
function pageHead(title,sub,actions){
  return '<div class="phead"><div><h2 class="ptitle">'+esc(title)+'</h2>'+(sub?'<p class="psub">'+sub+'</p>':'')+'</div><div class="pact">'+(actions||'')+'</div></div>';
}
function kpi(icon,label,value,sub,cls,tone){
  return '<div class="tile"><div class="tile-h"><span class="chip '+(tone||'')+'">'+ic(icon)+'</span><span class="k">'+esc(label)+'</span></div><div class="v '+(cls||'')+'">'+value+'</div><div class="s">'+(sub||'')+'</div></div>';
}
function deltaChip(cur,prev,goodUp){
  if(prev==null||Math.abs(prev)<0.5)return '';
  var d=(cur-prev)/Math.abs(prev);if(Math.abs(d)<0.005)return '<span class="delta">= igual que el mes anterior</span>';
  var good=goodUp?d>0:d<0;
  return '<span class="delta '+(good?'pos':'neg')+'">'+ic(d>0?'up':'down')+Math.abs(Math.round(d*100))+'% vs mes anterior</span>';
}
function periodBar(min){
  var rg=modelRange(),lo=min==null?rg[0]:Math.max(rg[0],min),y0=Math.floor(lo/12),y1=Math.floor(rg[1]/12),mo='',yo='',i;
  for(i=(Math.floor(selIdx/12)===y0?lo%12:0);i<12;i++)mo+='<option value="'+i+'"'+(i===selIdx%12?' selected':'')+'>'+MESES_L[i].charAt(0).toUpperCase()+MESES_L[i].slice(1)+'</option>';
  for(i=y0;i<=y1;i++)yo+='<option value="'+i+'"'+(i===Math.floor(selIdx/12)?' selected':'')+'>'+i+'</option>';
  return '<div class="period" role="group" aria-label="Período"><button class="icon-btn" type="button" data-per="prev" aria-label="Mes anterior"'+(selIdx<=lo?' disabled':'')+'>'+ic('left')+'</button>'
    +'<select id="per-m" aria-label="Mes">'+mo+'</select><select id="per-y" aria-label="Año">'+yo+'</select>'
    +'<button class="icon-btn" type="button" data-per="next" aria-label="Mes siguiente"'+(selIdx>=rg[1]?' disabled':'')+'>'+ic('right')+'</button>'
    +(selIdx!==NOW?'<button class="btn ghost sm" type="button" data-per="today">Hoy</button>':'')+'</div>';
}
function setPeriod(i){selIdx=clampIdx(i);if(currentTab()==='movimientos'&&!mv.past)selIdx=Math.max(selIdx,NOW);renderAll()}
function dayTxt(idx,dia){return dia>0?String(Math.min(dia,dim(idx))).padStart(2,'0')+'/'+String(idx%12+1).padStart(2,'0'):'–'}
function dueTxt(d){
  if(d.state==='pagado')return pill('Pagado','pos');
  if(d.diff<0)return pill('Vencido hace '+(-d.diff)+(d.diff===-1?' día':' días'),'neg');
  if(d.diff===0)return pill('Vence hoy','neg');
  if(d.diff<=7)return pill('Vence en '+d.diff+(d.diff===1?' día':' días'),'warn');
  return pill('En '+d.diff+' días','mute');
}
function lineAmt(x){return x.done?x.real:x.monto}
function cuotaTxt(x){return x.it.cuotas>0?(x.it.cuotas===1?'pago único':'cuota '+x.n+' de '+x.it.cuotas):'mensual'}
function emptyBox(icon,title,text,btn){
  return '<div class="emptybox">'+ic(icon)+'<b>'+esc(title)+'</b><span>'+text+'</span>'+(btn||'')+'</div>';
}

/* ---------- inicio ---------- */
function renderDashboard(){
  var el=$('#v-dashboard'),B=computeBase();
  selIdx=clampIdx(selIdx);
  var r=rowAt(selIdx),prev=rowAt(selIdx-1),h='';
  var win=B.rows.filter(function(x){return x.idx>=selIdx-5&&x.idx<=selIdx+6});
  h+=pageHead('Resumen de '+labL(selIdx),'Todo lo que ves es un plan hasta que lo confirmás mes a mes.',periodBar()+'<button class="btn" type="button" data-act="new-mov">'+ic('plus')+'Nuevo movimiento</button>');
  if(!S.items.length){
    h+='<div class="card hero"><h3>Empecemos</h3><ol class="steps"><li><b>Creá tus categorías</b> o agregá las sugeridas con un toque.</li><li><b>Cargá tus movimientos</b>: ingresos, gastos fijos y compras en cuotas. La app los reparte en los meses siguientes.</li><li><b>Poné tu ahorro actual</b> y tu caja de uso en Ajustes.</li><li><b>Confirmá cada mes</b> en Plan vs real lo que pasó de verdad.</li></ol><div class="actions"><button class="btn" type="button" data-act="suggest-all">Cargar categorías sugeridas</button><button class="btn ghost" type="button" data-act="new-mov">Nuevo movimiento</button></div></div>';
  }
  h+='<div class="tiles">';
  h+=kpi('wallet','Saldo disponible',money(r.resR),'Ingresos − egresos − ahorro del mes. '+deltaChip(r.resR,prev?prev.resR:null,true),r.resR>=0?'pos':'neg',r.resR>=0?'pos':'neg');
  h+=kpi('up','Ingresos del mes',money(r.ingR),'Plan '+money(r.ingTot)+' · '+deltaChip(r.ingR,prev?prev.ingR:null,true),'','pos');
  h+=kpi('down','Egresos del mes',money(r.gasR),'Plan '+money(r.gas)+' · '+deltaChip(r.gasR,prev?prev.gasR:null,false),'','neg');
  h+=kpi('coins','Ahorros acumulados',money(r.fundP),'Confirmado '+money(r.fundC)+' · aporte del mes '+money(r.ah),'','acc');
  h+='</div>';
  /* alertas */
  var al=[],negs=B.rows.filter(function(x){return x.idx>=selIdx&&x.idx<selIdx+6&&x.sob<0});
  if(negs.length)al.push('En '+negs.slice(0,3).map(function(x){return labL(x.idx)}).join(', ')+(negs.length>3?' y '+(negs.length-3)+' más':'')+' lo planificado supera lo que ingresa.');
  var bud=budgetFor(r),over=bud.rows.filter(function(x){return x.state==='over'});
  if(bud.global.state==='over')al.push('Superaste el presupuesto mensual por '+money(-bud.global.left)+'.');
  if(over.length)al.push('Superaste el límite en '+over.slice(0,3).map(function(x){return x.cat}).join(', ')+(over.length>3?' y '+(over.length-3)+' categorías más':'')+'.');
  var up=upcoming(7),venc=up.filter(function(d){return d.diff<0}),prox=up.filter(function(d){return d.diff>=0});
  if(venc.length)al.push(venc.length+(venc.length===1?' vencimiento sin confirmar como pagado':' vencimientos sin confirmar como pagados')+'.');
  if(prox.length)al.push(prox.length+(prox.length===1?' vencimiento':' vencimientos')+' en los próximos 7 días.');
  if(al.length)h+='<div class="alerts">'+al.map(function(t){return '<div class="alert">'+ic('alert')+'<span>'+esc(t)+'</span></div>'}).join('')+'</div>';

  h+='<div class="cols c-2-1">';
  h+='<div class="card"><div class="card-h"><h3>Evolución de ingresos y egresos</h3><span class="note">12 meses alrededor de '+esc(labL(selIdx))+'</span></div>'+legendHtml([{label:'Ingresos',color:'var(--bar-in)'},{label:'Egresos (con ahorro)',color:'var(--bar-out)'}])+barChart(win,selIdx)+'</div>';
  /* distribución */
  var cats=Object.keys(r.byCatR).map(function(k){return {label:k,value:r.byCatR[k]}}).filter(function(x){return x.value>0}).sort(function(a,b){return b.value-a.value});
  var top=cats.slice(0,7),rest=sumBy(cats.slice(7),function(x){return x.value});if(rest>0)top.push({label:'Otras',value:rest});
  top.forEach(function(x,i){x.color=PALETTE[i%PALETTE.length]});
  var totE=sumBy(top,function(x){return x.value});
  h+='<div class="card"><div class="card-h"><h3>Distribución por categoría</h3><span class="note">Egresos de '+esc(labL(selIdx))+'</span></div>';
  if(!top.length)h+=emptyBox('pie','Sin egresos este mes','Cargá un egreso para ver cómo se reparte.');
  else{
    h+='<div class="dist">'+donut(top,compact(totE),'egresos')+'<ul class="dlist">'+top.map(function(x){return '<li><i style="background:'+x.color+'"></i><span>'+esc(x.label)+'</span><b>'+money(x.value)+'</b><small>'+Math.round(x.value/totE*100)+'%</small></li>'}).join('')+'</ul></div>';
  }
  h+='</div></div>';

  h+='<div class="cols c-3">';
  /* presupuesto */
  h+='<div class="card"><div class="card-h"><h3>Presupuesto mensual</h3><a href="#real" data-goreal-bud="1">Editar</a></div>';
  if(!(bud.global.limit>0)&&!bud.rows.some(function(x){return x.limit>0}))h+=emptyBox('target','Sin presupuesto','Definí un tope mensual y límites por categoría.','<a class="btn ghost sm" href="#real" data-goreal-bud="1">Definir presupuesto</a>');
  else{
    if(bud.global.limit>0){var g=bud.global;h+='<div class="bud-top"><b>'+money(g.real)+'</b><span class="note"> de '+money(g.limit)+'</span> '+pill(pctTxt(g.pct),g.state==='over'?'neg':(g.state==='warn'?'warn':'pos'))+'</div>'+progress(g.pct,g.state)+'<div class="note">'+(g.left>=0?'Te quedan '+money(g.left):'Te pasaste por '+money(-g.left)+'')+'</div>'}
    h+='<ul class="mini">'+bud.rows.filter(function(x){return x.limit>0}).slice(0,4).map(function(x){return '<li><div class="mini-h"><span>'+esc(x.cat)+'</span><small>'+money(x.real)+' / '+money(x.limit)+'</small></div>'+progress(x.pct,x.state)+'</li>'}).join('')+'</ul>';
  }
  h+='</div>';
  /* vencimientos */
  var vlist=upcoming(30).slice(0,6);
  h+='<div class="card"><div class="card-h"><h3>Próximos vencimientos</h3><a href="#fijos">Ver calendario</a></div>';
  if(!vlist.length)h+=emptyBox('calendar','Nada por vencer','Los egresos con día de vencimiento aparecen acá.');
  else h+='<ul class="rows">'+vlist.map(function(d){return '<li><span class="date">'+String(d.dia).padStart(2,'0')+'<small>'+MESES[d.dt.getMonth()]+'</small></span><div class="rd"><b>'+esc(d.x.it.desc||d.x.it.cat)+'</b><small>'+esc(d.x.it.cat)+'</small></div><div class="rr"><b>'+moneyX(d.x.monto)+'</b>'+dueTxt(d)+'</div></li>'}).join('')+'</ul>';
  h+='</div>';
  /* cuotas */
  var fr=finResumen(selIdx);
  h+='<div class="card"><div class="card-h"><h3>Cuotas pendientes</h3><a href="#cuotas">Ver todas</a></div>';
  if(!fr.n)h+=emptyBox('card','Sin cuotas pendientes','Cargá una compra en cuotas para seguirla acá.','<button class="btn ghost sm" type="button" data-act="new-cuota">Nueva financiación</button>');
  else{
    h+='<div class="stat2"><div><small>Comprometido en '+esc(labL(selIdx))+'</small><b>'+moneyX(fr.mes)+'</b></div><div><small>Saldo pendiente</small><b>'+moneyX(fr.saldo)+'</b></div></div>';
    h+='<ul class="mini">'+fr.list.slice(0,3).map(function(f){return '<li><div class="mini-h"><span>'+esc(f.it.desc||f.it.cat)+'</span><small>'+(f.actual?f.actual+'/'+f.N:(f.est==='futura'?'empieza '+lab(f.s):f.N+'/'+f.N))+'</small></div>'+progress(f.pag/f.N,'pos')+'</li>'}).join('')+'</ul>';
    h+='<div class="note">'+(fr.ultimo>=0?'Terminás de pagar en '+esc(labL(fr.ultimo)):'')+'</div>';
  }
  h+='</div></div>';

  h+='<div class="cols c-2">';
  /* últimos movimientos */
  var lines=r.ing.concat(r.egr).sort(function(a,b){return (b.dia||0)-(a.dia||0)||b.monto-a.monto}).slice(0,8);
  h+='<div class="card"><div class="card-h"><h3>Movimientos de '+esc(labL(selIdx))+'</h3><a href="#movimientos">Ver todos</a></div>';
  if(!lines.length)h+=emptyBox('list','Sin movimientos este mes','Agregá un ingreso o un egreso para empezar.','<button class="btn ghost sm" type="button" data-act="new-mov">Nuevo movimiento</button>');
  else h+='<ul class="rows">'+lines.map(function(x){var inc=x.it.tipo==='ingreso';return '<li><span class="dot '+(inc?'pos':(x.ah?'acc':'neg'))+'">'+ic(inc?'up':(x.ah?'coins':'down'))+'</span><div class="rd"><b>'+esc(x.it.desc||x.it.cat)+'</b><small>'+esc(x.it.cat)+' · '+dayTxt(x.idx,x.dia)+(x.it.pago?' · '+esc(x.it.pago):'')+' · '+cuotaTxt(x)+'</small></div><div class="rr"><b class="'+(inc?'pos':'')+'">'+(inc?'+':'−')+moneyX(lineAmt(x))+'</b>'+(x.done?pill('Confirmado','pos'):pill('Plan','mute'))+'</div></li>'}).join('')+'</ul>';
  h+='</div>';
  h+='<div class="card"><div class="card-h"><h3>Ahorro acumulado</h3><span class="note">Plan</span></div>'+lineChart(win)+'</div></div>';
  el.innerHTML=h;
}

/* ---------- movimientos ---------- */
var mv={mode:'mes',scope:'mes',tipo:'todos',cat:'',pago:'',q:'',cmode:'meses',cdesde:NOW,chasta:NOW+2,past:false};
/* Movimientos arranca en el mes en curso; los meses anteriores solo aparecen si lo pedís (para editar). */
function mvMin(){var a=modelRange()[0];return mv.past?a:Math.max(a,NOW)}
var openCats={};
function renderMov(){
  var el=$('#v-movimientos'),h='';
  selIdx=Math.max(clampIdx(selIdx),mvMin());
  h+=pageHead('Movimientos','Ingresos, egresos, cuotas y ahorros. Editá una serie y cambia desde el mes que elijas.','<button class="btn ghost" type="button" data-act="new-card">'+ic('upload')+'Resumen de tarjeta</button><button class="btn" type="button" data-act="new-mov">'+ic('plus')+'Nuevo movimiento</button>');
  h+='<div class="toolbar"><div class="seg" role="group" aria-label="Vista"><button type="button" data-mvmode="mes" aria-pressed="'+(mv.mode==='mes')+'">Lista</button><button type="button" data-mvmode="cat" aria-pressed="'+(mv.mode==='cat')+'">Por categoría</button></div><label class="inl" title="Por defecto se muestra desde el mes en curso"><input type="checkbox" id="mv-past"'+(mv.past?' checked':'')+'> Ver meses anteriores (para editar)</label></div>';
  if(mv.mode==='mes')h+='<div id="mv-list"></div>';
  else{
    h+=mcToolbar();
    h+='<div class="toolbar"><div class="seg" role="group" aria-label="Filtrar">';
    [['todos','Todos'],['egreso','Egresos'],['ahorro','Ahorros'],['ingreso','Ingresos']].forEach(function(x){h+='<button type="button" data-filt="'+x[0]+'" aria-pressed="'+(mv.tipo===x[0])+'">'+x[1]+'</button>'});
    h+='</div><button class="btn ghost sm" type="button" data-act="open-all">Abrir todas</button><button class="btn ghost sm" type="button" data-act="close-all">Cerrar todas</button><label class="inl">Buscar <input id="f-q" value="'+esc(mv.q)+'" placeholder="categoría o texto"></label></div>';
    h+='<div class="scroll" id="mov-table"></div>';
  }
  h+=renderCatManager();
  el.innerHTML=h;
  if(mv.mode==='mes')renderMvList();else renderMovTable();
}
function lineTipo(x){return x.it.tipo==='ingreso'?'ingreso':(x.ah?'ahorro':'egreso')}
function mvLines(){
  var rg=modelRange(),lo=mvMin(),a,b;
  if(mv.scope==='mes'){a=b=Math.max(selIdx,lo)}
  else if(mv.scope==='anio'){var y=Math.floor(selIdx/12);a=Math.max(lo,y*12);b=Math.min(rg[1],y*12+11)}
  else{a=lo;b=rg[1]}
  var q=normTxt(mv.q),out=[];
  for(var i=a;i<=b;i++){
    var r=rowAt(i);if(!r)continue;
    r.ing.concat(r.egr).forEach(function(x){
      var t=lineTipo(x);
      if(mv.tipo!=='todos'&&mv.tipo!==t)return;
      if(mv.cat&&x.it.cat!==mv.cat)return;
      if(mv.pago==='__efectivo'||mv.pago==='__banco'){if(!(x.part[mv.pago==='__efectivo'?'efectivo':'banco']>0.005))return}
      else if(mv.pago&&(x.it.pago||'')!==mv.pago)return;
      if(q&&normTxt(x.it.cat+' '+(x.it.desc||'')+' '+(x.it.tarjeta||'')).indexOf(q)<0)return;
      out.push(x);
    });
  }
  return out.sort(function(p,q2){return p.idx-q2.idx||((p.dia||99)-(q2.dia||99))||q2.monto-p.monto});
}
function renderMvList(){
  var box=$('#mv-list');if(!box)return;
  var lines=mvLines(),h='',multi=mv.scope!=='mes';
  var allCatsNames=allCats('ingreso').concat(allCats('egreso').filter(function(n){return allCats('ingreso').indexOf(n)<0}));
  h+='<div class="filters card flat">';
  h+='<div class="fl-row">'+(mv.scope==='mes'?periodBar(mvMin()):'<span class="note">'+(mv.scope==='anio'?'Año '+Math.floor(selIdx/12):(mv.past?'Todos los meses calculados':'Desde '+esc(labL(mvMin()))+' en adelante'))+'</span>')+'</div>';
  h+='<div class="fl-row"><label class="f sm">Período<select id="mv-scope"><option value="mes"'+(mv.scope==='mes'?' selected':'')+'>Un mes</option><option value="anio"'+(mv.scope==='anio'?' selected':'')+'>Todo el año</option><option value="todo"'+(mv.scope==='todo'?' selected':'')+'>Todos los meses</option></select></label>';
  h+='<label class="f sm">Tipo<select id="mv-tipo">'+[['todos','Todos'],['ingreso','Ingresos'],['egreso','Egresos'],['ahorro','Ahorros']].map(function(x){return '<option value="'+x[0]+'"'+(mv.tipo===x[0]?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select></label>';
  h+='<label class="f sm">Categoría<select id="mv-cat"><option value="">Todas</option>'+allCatsNames.map(function(n){return '<option'+(mv.cat===n?' selected':'')+'>'+esc(n)+'</option>'}).join('')+'</select></label>';
  h+='<label class="f sm">Medio de pago<select id="mv-pago"><option value="">Todos</option><option value="__efectivo"'+(mv.pago==='__efectivo'?' selected':'')+'>Solo efectivo</option><option value="__banco"'+(mv.pago==='__banco'?' selected':'')+'>Solo homebanking</option>'+PAGOS.map(function(n){return '<option'+(mv.pago===n?' selected':'')+'>'+esc(n)+'</option>'}).join('')+'</select></label>';
  h+='<label class="f sm grow">Buscar<input id="mv-q" value="'+esc(mv.q)+'" placeholder="descripción, categoría o tarjeta"></label></div></div>';
  var ti=0,te=0,ta=0;
  lines.forEach(function(x){var v=lineAmt(x),t=lineTipo(x);if(t==='ingreso')ti+=v;else if(t==='ahorro')ta+=v;else te+=v});
  h+='<div class="sumbar"><span>'+lines.length+(lines.length===1?' movimiento':' movimientos')+'</span><span>Ingresos <b class="pos">'+money(ti)+'</b></span><span>Egresos <b class="neg">'+money(te)+'</b></span><span>Ahorro <b class="acc">'+money(ta)+'</b></span><span>Neto <b class="'+(ti-te-ta>=0?'pos':'neg')+'">'+money(ti-te-ta)+'</b></span></div>';
  if(!lines.length)h+='<div class="card">'+emptyBox('list','No hay movimientos con estos filtros','Probá con otro mes o limpiá los filtros.','<button class="btn ghost sm" type="button" data-act="new-mov">Nuevo movimiento</button>')+'</div>';
  else{
    var lim=300,shown=lines.slice(0,lim);
    h+='<div class="scroll"><table class="mov lst"><thead><tr><th>'+(multi?'Mes · día':'Día')+'</th><th>Descripción</th><th>Categoría</th><th>Medio</th><th>Cuota</th><th>Monto</th><th>Estado</th><th></th></tr></thead><tbody>';
    shown.forEach(function(x){
      var t=lineTipo(x),inc=t==='ingreso';
      h+='<tr><td>'+(multi?esc(lab(x.idx))+' · ':'')+(x.dia>0?String(Math.min(x.dia,dim(x.idx))).padStart(2,'0'):'–')+'</td><td class="l"><b>'+esc(x.it.desc||x.it.cat)+'</b>'+(x.it.tarjeta?'<small class="note"> '+esc(x.it.tarjeta)+'</small>':'')+'</td><td class="l">'+esc(x.it.cat)+' '+(t==='ahorro'?pill('ahorro','pos'):'')+'</td><td class="l">'+(x.canal==='mixto'?'Efectivo '+moneyX(x.part.efectivo)+' + Homebanking '+moneyX(x.part.banco):(x.it.pago?esc(x.it.pago):'<span class="note">Homebanking</span>'))+'</td><td>'+(x.it.cuotas>0?(x.it.cuotas===1?'único':x.n+'/'+x.it.cuotas):pill('mensual','mute'))+'</td><td class="'+(inc?'pos':'')+'"><b>'+(inc?'+':'−')+moneyX(lineAmt(x))+'</b>'+(x.done&&Math.abs(x.real-x.monto)>=0.5?'<small class="note"> plan '+moneyX(x.monto)+'</small>':'')+'</td><td>'+(x.done?pill('Confirmado','pos'):pill('Plan','mute'))+'</td>';
      h+='<td><div class="actions"><button class="icon-btn" type="button" data-qc="'+esc(x.key)+'" title="'+(x.done?'Deshacer confirmación':'Confirmar como planificado')+'" aria-label="'+(x.done?'Deshacer confirmación':'Confirmar')+'">'+ic(x.done?'x':'check')+'</button><button class="icon-btn" type="button" data-edit="'+esc(x.it.id)+'" title="Editar" aria-label="Editar">'+ic('edit')+'</button><button class="icon-btn danger" type="button" data-del="'+esc(x.it.id)+'" title="Borra toda la serie" aria-label="Borrar">'+ic('trash')+'</button></div></td></tr>';
    });
    h+='</tbody></table></div>';
    if(lines.length>lim)h+='<div class="note" style="margin-top:8px">Se muestran los primeros '+lim+'. Acotá el período o filtrá para ver el resto.</div>';
    h+='<div class="note" style="margin-top:8px">Editar o borrar afecta a toda la serie (todas las cuotas o todos los meses del movimiento). Para cambiar solo un mes, confirmalo con otro monto en Plan vs real.</div>';
  }
  box.innerHTML=h;
}
function itemRow(i){
  var f=i.cuotas>0?finOf(i,NOW):null,s=ym(i.inicio),cuota,pend='–',resta='–',fin='–';
  if(!f){cuota=pill('mensual','mute')}
  else{
    fin=esc(labL(f.fin));
    if(f.est==='futura'){cuota=pill('empieza','warn');pend=f.pend;resta=moneyX(f.saldo)}
    else if(f.est==='terminada'){cuota=pill('terminada','pos');pend=0;resta=money(0)}
    else{cuota=f.actual+' / '+f.N;pend=f.pend;resta=moneyX(f.saldo)}
  }
  return '<tr><td class="ind">'+esc(i.desc||i.cat)+(i.tarjeta?' <small class="note">'+esc(i.tarjeta)+'</small>':'')+'</td><td>'+moneyX(i.monto)+'</td><td>'+esc(labL(s))+'</td><td>'+cuota+'</td><td>'+fin+'</td><td>'+pend+'</td><td>'+resta+'</td><td><div class="actions"><button class="icon-btn" type="button" data-edit="'+esc(i.id)+'" title="Editar" aria-label="Editar">'+ic('edit')+'</button><button class="icon-btn danger" type="button" data-del="'+esc(i.id)+'" title="Borrar" aria-label="Borrar">'+ic('trash')+'</button></div></td></tr>';
}
/* Rango de meses elegido para «Por categoría» (dentro del modelo y de hasta 24 meses). */
function mcRange(){
  var rg=modelRange(),a=Math.max(mvMin(),Math.min(mv.cdesde,rg[1])),b=Math.max(a,Math.min(mv.chasta,rg[1])),cut=false;
  if(b-a>23){b=a+23;cut=true}
  return {a:a,b:b,cut:cut};
}
function mcToolbar(){
  var rg=modelRange(),R=mcRange(),opts=function(sel){var o='';for(var i=mvMin();i<=rg[1];i++)o+='<option value="'+i+'"'+(i===sel?' selected':'')+'>'+esc(labL(i))+'</option>';return o};
  var h='<div class="toolbar"><div class="seg" role="group" aria-label="Cómo verlo"><button type="button" data-cmode="meses" aria-pressed="'+(mv.cmode!=='detalle')+'">Por meses</button><button type="button" data-cmode="detalle" aria-pressed="'+(mv.cmode==='detalle')+'">Detalle de cuotas</button></div>';
  if(mv.cmode!=='detalle'){
    h+='<label class="inl">Desde <select id="mc-desde" aria-label="Desde qué mes">'+opts(R.a)+'</select></label><label class="inl">Hasta <select id="mc-hasta" aria-label="Hasta qué mes">'+opts(R.b)+'</select></label>';
    h+='<div class="seg" role="group" aria-label="Período rápido">'+[['now','Este mes'],['3','3 meses'],['6','6 meses'],['12','12 meses'],['year','Todo el año']].map(function(x){return '<button type="button" data-mcq="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>';
  }
  return h+'</div>';
}
/* «Por categoría» mirando los meses que elijas: una columna por mes (real si ya lo confirmaste, plan si no) y el total. */
function renderMovMeses(box){
  var R=mcRange(),idxs=[],i,q=normTxt(mv.q),any=false;
  for(i=R.a;i<=R.b;i++)idxs.push(i);
  var N=idxs.length,zero=function(){var z=[];for(var k=0;k<N;k++)z.push(0);return z};
  var byItem={},byCat={},sec={gas:zero(),ah:zero(),ing:zero()};
  idxs.forEach(function(ix,k){
    var r=rowAt(ix);if(!r)return;
    r.ing.concat(r.egr).forEach(function(x){
      var it=x.it;if(q&&normTxt(it.cat+' '+(it.desc||'')+' '+(it.tarjeta||'')).indexOf(q)<0)return;
      var v=lineAmt(x),ck=it.tipo+'|'+it.cat;
      (byItem[it.id]=byItem[it.id]||zero())[k]+=v;
      (byCat[ck]=byCat[ck]||zero())[k]+=v;
      sec[it.tipo==='ingreso'?'ing':(x.ah?'ah':'gas')][k]+=v;
    });
  });
  var sum=function(a){return a.reduce(function(s,v){return s+v},0)};
  var cells=function(a){return a.map(function(v,k){return '<td class="r'+(idxs[k]===NOW?' now':'')+'">'+(v?money(v):'<span class="note">–</span>')+'</td>'}).join('')+'<td class="r"><b>'+(sum(a)?money(sum(a)):'–')+'</b></td>'};
  var span=N+3;
  var h='<table class="mov mc"><thead><tr><th>Categoría</th>'+idxs.map(function(ix){return '<th class="r'+(ix===NOW?' now':'')+'">'+esc(lab(ix))+'</th>'}).join('')+'<th class="r">Total</th><th></th></tr></thead><tbody>';
  [['egreso',false,'Egresos · Gastos','gas'],['egreso',true,'Egresos · Ahorros','ah'],['ingreso',null,'Ingresos','ing']].forEach(function(s){
    var t=s[0];
    if(mv.tipo!=='todos'&&mv.tipo!==t&&!(mv.tipo==='ahorro'&&s[1]===true))return;
    if(mv.tipo==='egreso'&&s[1]===true)return;
    var groups=catList(t).filter(function(c){return (s[1]===null||!!c.ahorro===s[1])&&byCat[t+'|'+c.name]});
    if(!groups.length)return;
    any=true;
    h+='<tr class="sec"><td>'+s[2]+'</td>'+sec[s[3]].map(function(v,k){return '<td class="r'+(idxs[k]===NOW?' now':'')+'">'+money(v)+'</td>'}).join('')+'<td class="r"><b>'+money(sum(sec[s[3]]))+'</b></td><td></td></tr>';
    groups.forEach(function(c){
      var key=t+'|'+c.name,open=q?true:!!openCats[key],its=S.items.filter(function(i){return i.tipo===t&&i.cat===c.name&&byItem[i.id]}).sort(function(a,b){return ym(a.inicio)-ym(b.inicio)});
      h+='<tr class="grp'+(open?' open':'')+'" data-tg="grp:'+esc(key)+'" tabindex="0" role="button" aria-expanded="'+open+'"><td><span class="chev">'+ic('chev')+'</span><b>'+esc(c.name)+'</b> '+(c.fija?'<span class="pill mute">fija</span> ':'')+(c.ahorro?'<span class="pill pos">ahorro</span> ':'')+'<small class="note">'+its.length+(its.length===1?' movimiento':' movimientos')+'</small></td>'+cells(byCat[key])+'<td><div class="actions"><button class="btn ghost sm" type="button" data-addcat="'+esc(key)+'">+ Agregar</button></div></td></tr>';
      if(open)its.forEach(function(i){
        h+='<tr><td class="ind">'+esc(i.desc||i.cat)+(i.tarjeta?' <small class="note">'+esc(i.tarjeta)+'</small>':'')+' <small class="note">'+(i.cuotas>0?(i.cuotas===1?'pago único':i.cuotas+' cuotas'):'mensual')+'</small></td>'+cells(byItem[i.id])+'<td><div class="actions"><button class="icon-btn" type="button" data-edit="'+esc(i.id)+'" title="Editar" aria-label="Editar">'+ic('edit')+'</button><button class="icon-btn danger" type="button" data-del="'+esc(i.id)+'" title="Borrar" aria-label="Borrar">'+ic('trash')+'</button></div></td></tr>';
      });
    });
  });
  if(any&&mv.tipo==='todos'&&!q){
    var libre=sec.ing.map(function(v,k){return v-sec.gas[k]-sec.ah[k]});
    h+='<tr class="sec tot"><td>Queda libre <small>ingresos − gastos − ahorro</small></td>'+libre.map(function(v,k){return '<td class="r '+(v>=0?'pos':'neg')+(idxs[k]===NOW?' now':'')+'"><b>'+money(v)+'</b></td>'}).join('')+'<td class="r '+(sum(libre)>=0?'pos':'neg')+'"><b>'+money(sum(libre))+'</b></td><td></td></tr>';
  }
  if(!any){box.innerHTML='<div class="empty">'+(!S.cats.ingreso.length&&!S.cats.egreso.length?'Todavía no hay categorías. Creá la primera desde «Nuevo movimiento» o agregá las sugeridas más abajo.':'No hay movimientos en '+(N===1?'este mes':'estos meses')+' con estos filtros.')+'</div>';return}
  box.innerHTML=h+'</tbody></table>'+(R.cut?'<div class="note" style="margin-top:8px">Se muestran 24 meses como máximo, desde '+esc(labL(R.a))+'.</div>':'')+'<div class="note" style="margin-top:8px">Cada mes muestra lo real si ya lo confirmaste y lo planificado si no. Tocá una categoría para ver sus movimientos.</div>';
}
function renderMovTable(){
  var box=$('#mov-table');if(!box)return;
  if(mv.cmode!=='detalle'){renderMovMeses(box);return}
  var q=normTxt(mv.q),any=false;
  var h='<table class="mov"><thead><tr><th>Descripción</th><th>Monto</th><th>Desde</th><th>Cuota hoy</th><th>Termina</th><th>Pendientes</th><th>Resta</th><th></th></tr></thead><tbody>';
  [['egreso',false,'Egresos · Gastos'],['egreso',true,'Egresos · Ahorros'],['ingreso',null,'Ingresos']].forEach(function(sec){
    var t=sec[0];
    if(mv.tipo!=='todos'&&mv.tipo!==t&&!(mv.tipo==='ahorro'&&sec[1]===true))return;
    if(mv.tipo==='egreso'&&sec[1]===true)return;
    var list=catList(t).filter(function(c){return sec[1]===null||!!c.ahorro===sec[1]});
    var groups=list.map(function(c){
      return {cat:c.name,fija:c.fija,ah:!!c.ahorro,items:S.items.filter(function(i){return i.tipo===t&&i.cat===c.name&&(mv.past||!(i.cuotas>0&&finOf(i,NOW).est==='terminada'))&&(!q||normTxt(i.cat+' '+(i.desc||'')+' '+(i.tarjeta||'')).indexOf(q)>-1)}).sort(function(a,b){return ym(a.inicio)-ym(b.inicio)})};
    });
    if(q)groups=groups.filter(function(g){return g.items.length});
    if(!groups.length)return;
    any=true;
    var totNow=0;
    groups.forEach(function(g){g.items.forEach(function(i){var a=amountAt(i,NOW);if(a)totNow+=a.monto})});
    h+='<tr class="sec"><td colspan="8">'+sec[2]+'<small>este mes '+money(totNow)+'</small></td></tr>';
    groups.forEach(function(g){
      var key=t+'|'+g.cat,open=q?true:!!openCats[key],nowAmt=0,resta=0;
      g.items.forEach(function(i){var a=amountAt(i,NOW);if(a)nowAmt+=a.monto;if(i.cuotas>0)resta+=finOf(i,NOW).saldo});
      h+='<tr class="grp'+(open?' open':'')+'" data-tg="grp:'+esc(key)+'" tabindex="0" role="button" aria-expanded="'+open+'"><td><span class="chev">'+ic('chev')+'</span><b>'+esc(g.cat)+'</b> '+(g.fija?'<span class="pill mute">fija</span> ':'')+(g.ah?'<span class="pill pos">ahorro</span> ':'')+'<small class="note">'+g.items.length+(g.items.length===1?' movimiento':' movimientos')+'</small></td><td>'+money(nowAmt)+'</td><td colspan="4"><small class="note">este mes</small></td><td>'+(resta?money(resta):'–')+'</td><td><div class="actions"><button class="btn ghost sm" type="button" data-addcat="'+esc(key)+'">+ Agregar</button></div></td></tr>';
      if(open){
        if(g.items.length)g.items.forEach(function(i){h+=itemRow(i)});
        else h+='<tr><td colspan="8" class="ind note" style="text-align:left">Sin movimientos en esta categoría</td></tr>';
      }
    });
  });
  if(!any){box.innerHTML='<div class="empty">'+(!S.cats.ingreso.length&&!S.cats.egreso.length?'Todavía no hay categorías. Creá la primera desde «Nuevo movimiento» o agregá las sugeridas más abajo.':'No hay movimientos que coincidan.')+'</div>';return}
  box.innerHTML=h+'</tbody></table>';
}
document.addEventListener('click',function(e){
  var t=e.target;if(!t.closest)return;
  var b=t.closest('[data-cmode]');
  if(b){mv.cmode=b.getAttribute('data-cmode');renderMov();return}
  b=t.closest('[data-mcq]');
  if(b){
    var k=b.getAttribute('data-mcq'),rg=modelRange();
    if(k==='now'){mv.cdesde=mv.chasta=NOW}
    else if(k==='year'){var y=Math.floor(NOW/12);mv.cdesde=Math.max(mvMin(),y*12);mv.chasta=Math.min(rg[1],y*12+11)}
    else{mv.cdesde=NOW;mv.chasta=Math.min(rg[1],NOW+parseInt(k,10)-1)}
    renderMov();
  }
});
document.addEventListener('change',function(e){
  var id=e.target.id;
  if(id==='mv-past'){mv.past=e.target.checked;if(!mv.past){selIdx=Math.max(selIdx,NOW);mv.cdesde=Math.max(mv.cdesde,NOW);mv.chasta=Math.max(mv.chasta,mv.cdesde)}renderMov();return}
  if(id==='mc-desde'){mv.cdesde=parseInt(e.target.value,10);if(mv.chasta<mv.cdesde)mv.chasta=mv.cdesde;renderMov()}
  else if(id==='mc-hasta'){mv.chasta=parseInt(e.target.value,10);if(mv.cdesde>mv.chasta)mv.cdesde=mv.chasta;renderMov()}
});
function renderCatManager(){
  var h='<div class="phead sub"><div><h3 class="ptitle sm">Categorías</h3><p class="psub">Renombralas, marcá cuáles son fijas (se repiten todos los meses) o de ahorro, o creá nuevas.</p></div></div><div class="cols c-2">';
  ['ingreso','egreso'].forEach(function(t){
    h+='<div class="card"><div class="card-h"><h3>'+(t==='ingreso'?'Ingresos':'Egresos')+'</h3><span class="note">'+S.cats[t].length+' categorías</span></div>';
    if(!S.cats[t].length)h+='<div class="crow"><span class="note">Todavía no hay categorías.</span><button type="button" class="btn ghost sm" data-act="suggest-cats" data-t="'+t+'">Agregar sugeridas</button></div>';
    S.cats[t].forEach(function(c,i){
      h+='<div class="crow"><input type="text" id="cn-'+t+'-'+i+'" data-cn="'+t+'|'+i+'" value="'+esc(c.name)+'" aria-label="Nombre de la categoría"><label><input type="checkbox" id="cf-'+t+'-'+i+'" data-cf="'+t+'|'+i+'"'+(c.fija?' checked':'')+'> fija</label>'+(t==='egreso'?'<label><input type="checkbox" id="ca-flag-'+i+'" data-ca="'+i+'"'+(c.ahorro?' checked':'')+'> ahorro</label>':'')+'<button type="button" class="icon-btn danger" data-delcat="'+t+'|'+i+'" title="Borrar categoría" aria-label="Borrar categoría">'+ic('trash')+'</button></div>';
    });
    h+='<div class="crow add"><input type="text" id="ca-'+t+'" placeholder="Nueva categoría" aria-label="Nueva categoría de '+(t==='ingreso'?'ingresos':'egresos')+'"><label><input type="checkbox" id="caf-'+t+'"> fija</label>'+(t==='egreso'?'<label><input type="checkbox" id="caa-'+t+'"> ahorro</label>':'')+'<button type="button" class="btn sm" data-act="add-cat" data-t="'+t+'">Agregar</button></div></div>';
  });
  return h+'</div>';
}

/* ---------- formulario de movimiento (ventana) ---------- */
var form=blankForm('egreso');
function blankForm(tipo,cat,inicio,modo){
  var c=cat||'';
  if(!c&&typeof S!=='undefined'&&S.cats){var l=S.cats[tipo]||[];c=(l[0]||{}).name||''}
  var m=modo||(c&&S.cats&&isFija(tipo,c)?'mensual':'unico');
  return {open:false,id:null,orig:null,tipo:tipo,cat:c,desc:'',inicio:inicio||idxToYm(NOW),monto:'',modo:m,cuotas:'3',actual:'1',total:'',dia:'',pago:'',canal:'banco',ef:'',tarjeta:'',later:true,creating:false,newName:'',newFija:false,newAh:false,err:'',dup:false,dupOk:false};
}
function isRecEdit(){return !!(form.id&&form.orig&&form.orig.cuotas<=0)}
function monthOptions(sel){
  var o='';for(var i=ym('2023-01');i<=ym('2035-12');i++){o+='<option value="'+idxToYm(i)+'"'+(idxToYm(i)===sel?' selected':'')+'>'+esc(labL(i))+'</option>'}
  return o;
}
function captureForm(){
  var g=function(id){return $('#'+id)};
  if(g('f-cat')&&g('f-cat').value!=='__new')form.cat=g('f-cat').value;
  ['desc','inicio','monto','cuotas','actual','total','dia','pago','ef','tarjeta'].forEach(function(k){if(g('f-'+k))form[k]=g('f-'+k).value});
  if(g('f-later'))form.later=g('f-later').checked;
}
function nCuotas(){var n=parseInt(form.cuotas,10);return form.modo==='unico'?1:(form.modo==='mensual'?0:n)}
function usedCards(){var o={},out=[];ENTIDADES.concat(S.items.map(function(i){return entidadDe(i)})).forEach(function(n){if(n&&!o[normTxt(n)]){o[normTxt(n)]=1;out.push(n)}});return out}
function openForm(f){form=f;form.open=true;renderModal();var first=$('#f-monto')||$('#f-newname');if(first)first.focus()}
function closeForm(){form.open=false;$('#modal').hidden=true;$('#modal').innerHTML='';document.body.classList.remove('modal-open')}
function renderModal(){
  var box=$('#modal');
  if(!form.open){box.hidden=true;box.innerHTML='';return}
  var rec=isRecEdit(),h='',cats=catList(form.tipo).slice(),isCu=form.modo==='cuotas',lock=form.id?' disabled':'';
  if(form.cat&&!cats.some(function(c){return c.name===form.cat}))cats.push({name:form.cat,fija:false,ahorro:false});
  var opt=function(list){return list.map(function(c){return '<option value="'+esc(c.name)+'"'+(c.name===form.cat?' selected':'')+'>'+esc(c.name)+(c.fija?' (fija)':'')+'</option>'}).join('')};
  h+='<div class="modal-back" data-close="1"></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-title"><div class="modal-h"><h2 id="m-title">'+(form.id?'Editar movimiento':'Nuevo movimiento')+'</h2><button class="icon-btn" type="button" data-close="1" aria-label="Cerrar">'+ic('x')+'</button></div>';
  h+='<form class="form modal-b" id="f-mov" autocomplete="off" novalidate>';
  h+='<div class="wide"><div class="seg full" role="group" aria-label="Tipo"><button type="button" data-tipo="egreso"'+lock+' aria-pressed="'+(form.tipo==='egreso')+'">Egreso</button><button type="button" data-tipo="ingreso"'+lock+' aria-pressed="'+(form.tipo==='ingreso')+'">Ingreso</button></div></div>';
  if(form.creating){
    h+='<label class="f wide">Nombre de la nueva categoría<input id="f-newname" value="'+esc(form.newName)+'" placeholder="Por ejemplo: Comisiones" maxlength="40"></label>';
    h+='<label class="check wide"><input type="checkbox" id="f-newfija"'+(form.newFija?' checked':'')+'> Es fija (se repite todos los meses)</label>';
    if(form.tipo==='egreso')h+='<label class="check wide"><input type="checkbox" id="f-newah"'+(form.newAh?' checked':'')+'> Es de ahorro (plata que separo)</label>';
    h+='<div class="wide actions start"><button class="btn" type="button" data-act="create-cat">Crear categoría</button><button class="btn ghost" type="button" data-act="cancel-cat">Cancelar</button></div>';
  }else{
    h+='<div class="wide"><div class="seg full" role="group" aria-label="Modalidad"><button type="button" data-modo="unico" aria-pressed="'+(form.modo==='unico')+'">Pago único</button><button type="button" data-modo="cuotas" aria-pressed="'+(isCu)+'">En cuotas</button><button type="button" data-modo="mensual" aria-pressed="'+(form.modo==='mensual')+'">Todos los meses</button></div></div>';
    var catOpts=form.tipo==='egreso'?'<optgroup label="Gastos">'+opt(cats.filter(function(c){return !c.ahorro}))+'</optgroup><optgroup label="Ahorros">'+opt(cats.filter(function(c){return c.ahorro}))+'</optgroup>':opt(cats);
    h+='<label class="f">Categoría<select id="f-cat">'+(form.cat?'':'<option value="" selected disabled>Elegí una categoría…</option>')+catOpts+'<option value="__new">+ Crear categoría nueva…</option></select></label>';
    h+='<label class="f">Descripción<input id="f-desc" value="'+esc(form.desc)+'" placeholder="Opcional" maxlength="80"></label>';
    h+='<label class="f">'+(isCu?'Valor de cada cuota':(form.modo==='mensual'?'Monto mensual':'Monto'))+'<input id="f-monto" inputmode="decimal" value="'+esc(form.monto)+'" placeholder="0,00"></label>';
    h+='<label class="f">'+(isCu?'Mes de la primera cuota':(form.modo==='mensual'?(rec?'Nuevo monto desde':'Empieza en'):'Mes del movimiento'))+'<select id="f-inicio">'+monthOptions(form.inicio)+'</select></label>';
    if(isCu){
      var n=parseInt(form.cuotas,10),cur=NOW-ym(form.inicio)+1;
      h+='<label class="f">Cantidad de cuotas<input id="f-cuotas" type="number" min="1" max="360" step="1" value="'+esc(form.cuotas)+'"></label>';
      h+='<label class="f">Cuota actual (hoy)<input id="f-actual" type="number" min="1" max="360" step="1" value="'+(cur>=1&&(!(n>0)||cur<=n)?cur:'')+'" placeholder="'+(cur<1?'empieza más adelante':(cur>n?'ya terminó':''))+'"></label>';
      h+='<label class="f">Total de la compra<input id="f-total" inputmode="decimal" value="'+esc(form.total)+'" placeholder="se calcula solo"></label>';
    }
    h+='<label class="f">'+(form.tipo==='ingreso'?'Día de cobro':'Día de vencimiento')+' <small>(opcional)</small><input id="f-dia" type="number" min="1" max="31" step="1" value="'+esc(form.dia)+'" placeholder="1 a 31"></label>';
    var cnl=form.canal==='efectivo'||form.canal==='mixto'?form.canal:'banco',enEf=cnl==='efectivo';
    h+='<div class="wide"><div class="f-lab">'+(form.tipo==='ingreso'?'¿Cómo lo cobrás?':'¿Cómo lo pagás?')+'</div><div class="seg full" role="group" aria-label="Efectivo u homebanking">'+[['efectivo','Efectivo'],['banco','Homebanking'],['mixto','Repartido']].map(function(x){return '<button type="button" data-canal="'+x[0]+'" aria-pressed="'+(cnl===x[0])+'">'+x[1]+'</button>'}).join('')+'</div></div>';
    if(cnl==='mixto')h+='<label class="f wide">Parte en efectivo <small>(de '+(isCu?'cada cuota':'cada pago')+'; el resto va a homebanking)</small><input id="f-ef" inputmode="decimal" value="'+esc(form.ef)+'" placeholder="0,00"><small id="f-efrest" class="note"></small></label>';
    if(!enEf)h+='<label class="f">Medio de pago <small>(opcional)</small><select id="f-pago"><option value="">Sin especificar</option>'+PAGOS.filter(function(p){return p!=='Efectivo'}).map(function(p){return '<option'+(form.pago===p?' selected':'')+'>'+esc(p)+'</option>'}).join('')+'</select></label>';
    if(form.tipo==='egreso'&&(isCu||form.pago==='Tarjeta de crédito'))h+='<label class="f">Tarjeta o entidad <small>(opcional)</small><input id="f-tarjeta" list="dl-cards" value="'+esc(form.tarjeta)+'" placeholder="Ej: Visa, Mercado Pago, Préstamos" maxlength="30"></label><datalist id="dl-cards">'+usedCards().map(function(c){return '<option value="'+esc(c)+'">'}).join('')+'</datalist>';
    if(rec&&form.modo==='mensual')h+='<label class="check wide"><input type="checkbox" id="f-later"'+(form.later?' checked':'')+'> Aplicar también a todos los meses siguientes de «'+esc(form.cat)+'»</label>';
    h+='<div class="preview wide" id="f-prev"></div>';
    h+='<div class="alert wide" id="f-err" role="alert"'+(form.err?'':' hidden')+'>'+esc(form.err)+'</div>';
    h+='<div class="wide actions end"><button class="btn ghost" type="button" data-close="1">Cancelar</button>'+(form.dup?'<button class="btn warn" type="button" data-act="dup-ok">Agregar igual</button>':'<button class="btn" type="submit">'+(form.id?'Guardar cambios':'Agregar al plan')+'</button>')+'</div>';
  }
  h+='</form></div>';
  box.innerHTML=h;box.hidden=false;document.body.classList.add('modal-open');
  if(!form.dup)form.err=''; // el error se muestra una vez; el aviso de duplicado queda hasta que se decida
  updatePreview();
}
function updatePreview(){
  var p=$('#f-prev');if(!p)return;
  captureForm();
  var fr=$('#f-efrest');
  if(fr){var m0=parseAmount(form.monto),e0=parseAmount(form.ef);fr.textContent=(m0>0&&e0>0)?(e0<m0?'Resto en homebanking: '+moneyX(m0-e0):'La parte en efectivo tiene que ser menor al monto total.'):'';}
  var monto=parseAmount(form.monto),rec=isRecEdit(),verb=form.tipo==='ingreso'?'cobrás ':(isAh(form.cat)?'ahorrás ':'pagás '),s=ym(form.inicio),V=verb.charAt(0).toUpperCase()+verb.slice(1);
  if(!(monto>0)){p.textContent=form.modo==='mensual'?'Cargá el monto mensual. Se repite todos los meses desde el mes que elijas.':(form.modo==='cuotas'?'Cargá el valor de una cuota y la cantidad de cuotas. Acá vas a ver el total, cuántas pagaste y cuánto falta.':'Cargá el monto del movimiento.');return}
  if(form.modo==='unico'){p.textContent=V+moneyX(monto)+' en '+labL(s)+(form.dia?' (día '+form.dia+')':'')+'.';return}
  if(form.modo==='mensual'){
    var t='Desde '+labL(s)+' '+verb+moneyX(monto)+' todos los meses, sin fecha de fin.';
    if(rec)t+=' Los meses anteriores quedan como estaban'+(form.later?' y los cambios posteriores de «'+form.cat+'» pasan a este monto.':'.');
    p.textContent=t;return;
  }
  var n=parseInt(form.cuotas,10);
  if(!(n>=1)){p.textContent='Indicá la cantidad de cuotas.';return}
  var f=finOf({inicio:form.inicio,monto:monto,cuotas:n},NOW);
  p.textContent=V+moneyX(monto)+' por mes durante '+n+(n===1?' mes':' meses')+', de '+labL(s)+' a '+labL(s+n-1)+'. Total '+moneyX(monto*n)+'. '
    +(f.est==='activa'?'Hoy vas por la cuota '+f.actual+' de '+n+': pagadas '+f.pag+', pendientes '+f.pend+', saldo '+moneyX(f.saldo)+'.':(f.est==='futura'?'Todavía no empezó.':'Ya terminó de pagarse.'));
}
function validateForm(){
  captureForm();
  var cat=canonCat(form.tipo,form.cat),monto=parseAmount(form.monto),errs=[];
  if(!cat)errs.push('Elegí o creá una categoría.');
  if(!(monto>0))errs.push('El monto tiene que ser mayor a cero.');
  if(!/^\d{4}-\d{2}$/.test(form.inicio||''))errs.push('Elegí el mes.');
  if(form.modo==='cuotas'){
    var n=parseInt(form.cuotas,10);
    if(!(n>=1&&n<=360)||String(n)!==String(form.cuotas).trim())errs.push('La cantidad de cuotas tiene que ser un número entero entre 1 y 360.');
  }
  if(form.canal==='mixto'){var ef=parseAmount(form.ef);if(!(ef>0&&ef<monto))errs.push('Repartido: la parte en efectivo tiene que ser mayor a cero y menor al monto; el resto va a homebanking.')}
  if(String(form.dia).trim()!==''){var d=+form.dia;if(!(d>=1&&d<=31&&Math.floor(d)===d))errs.push('El día tiene que estar entre 1 y 31.')}
  if(String(form.desc).length>80)errs.push('La descripción es demasiado larga (máximo 80 caracteres).');
  return {errs:errs,cat:cat,monto:monto};
}
function dupOf(rec){return S.items.some(function(i){return i.id!==rec.id&&itemSig(i)===itemSig(rec)})}
function submitMov(e){
  if(e)e.preventDefault();
  var v=validateForm();
  if(v.errs.length){form.err=v.errs.join(' ');form.dup=false;var er=$('#f-err');if(er){er.textContent=form.err;er.hidden=false}return}
  var base={tipo:form.tipo,cat:v.cat,desc:form.desc.trim(),inicio:form.inicio,monto:Math.round(v.monto*100)/100,cuotas:nCuotas()};
  var orig=form.orig,rec=Object.assign({},orig||{},base,{id:form.id||uid()});
  ['dia','pago','tarjeta','ef'].forEach(function(k){delete rec[k]});
  if(String(form.dia).trim()!=='')rec.dia=+form.dia;
  if(form.canal==='efectivo')rec.pago='Efectivo';
  else{
    if(form.pago&&form.pago!=='Efectivo')rec.pago=form.pago;
    if(form.canal==='mixto')rec.ef=Math.round(parseAmount(form.ef)*100)/100;
  }
  if(form.tarjeta&&form.tipo==='egreso'&&(form.modo==='cuotas'||form.pago==='Tarjeta de crédito'))rec.tarjeta=form.tarjeta.trim();
  if(!form.id&&!form.dupOk&&dupOf(rec)){form.dup=true;form.err='Ya cargaste un movimiento igual (misma categoría, descripción, mes, monto y cuotas). Si es otro distinto, agregalo igual.';renderModal();return}
  var msg='Movimiento agregado al plan';
  if(form.id&&orig){
    if(orig.cuotas<=0&&rec.cuotas<=0){
      var n=applyRecurringEdit(orig,rec,form.later);
      msg='Cambio aplicado desde '+labL(ym(rec.inicio))+(n?' y a '+n+(n===1?' cambio posterior':' cambios posteriores'):'');
    }else{S.items=S.items.map(function(i){return i.id===orig.id?rec:i});msg='Cambios guardados'}
  }else S.items.push(rec);
  ensureState();
  var keepTipo=form.tipo,keepCat=v.cat,keepIni=form.inicio;
  form=blankForm(keepTipo,keepCat,keepIni);
  closeForm();persist();renderAll();toast(msg,'ok');
}
function applyRecurringEdit(orig,rec,later){
  var os=ym(orig.inicio),ns=ym(rec.inicio),changed=0;
  if(ns>os){
    S.items=S.items.map(function(i){return i.id===orig.id?Object.assign({},orig,{cuotas:ns-os}):i});
    rec.id=uid();S.items.push(rec);
    Object.keys(S.conf).forEach(function(k){ // las confirmaciones de los meses nuevos pasan al tramo nuevo
      var p=k.split('|');
      if(p[0]===orig.id&&ym(p[1])>=ns){S.conf[rec.id+'|'+p[1]]=S.conf[k];delete S.conf[k]}
    });
  }else{
    S.items=S.items.map(function(i){return i.id===orig.id?rec:i});
  }
  if(later){
    S.items.forEach(function(i){
      if(i.id!==rec.id&&i.id!==orig.id&&i.tipo===rec.tipo&&i.cat===rec.cat&&i.cuotas<=0&&ym(i.inicio)>ns){i.monto=rec.monto;changed++}
    });
  }
  return changed;
}
function startEdit(id){
  var i=S.items.filter(function(x){return x.id===id})[0];if(!i)return;
  var rec=i.cuotas<=0,modo=rec?'mensual':(i.cuotas===1?'unico':'cuotas');
  var f=blankForm(i.tipo,i.cat,rec?idxToYm(Math.max(ym(i.inicio),NOW)):i.inicio,modo);
  Object.assign(f,{id:i.id,orig:i,desc:i.desc||'',monto:String(i.monto).replace('.',','),cuotas:String(i.cuotas>0?i.cuotas:3),total:i.cuotas>1?fmtIn(i.monto*i.cuotas):'',dia:i.dia?String(i.dia):'',pago:i.pago||'',canal:canalOf(i),ef:canalOf(i)==='mixto'?fmtIn(+i.ef):'',tarjeta:i.tarjeta||''});
  openForm(f);
}
function newForm(tipo,cat,modo){
  var usesPeriod=['dashboard','fijos','movimientos','real'].indexOf(currentTab())>-1;
  openForm(blankForm(tipo||'egreso',cat||'',idxToYm(usesPeriod?selIdx:NOW),modo));
}
function createCat(){
  var inp=$('#f-newname'),name=inp?inp.value.trim():'';
  if(!name){toast('Escribí el nombre de la categoría');return}
  var fija=$('#f-newfija').checked,ah=$('#f-newah')?$('#f-newah').checked:false,ex=canonCat(form.tipo,name),exists=S.cats[form.tipo].some(function(c){return c.name===ex});
  if(!exists){var nc={name:name,fija:fija};if(form.tipo==='egreso')nc.ahorro=ah;S.cats[form.tipo].push(nc)}
  form.cat=exists?ex:name;form.creating=false;
  if(!form.id&&isFija(form.tipo,form.cat))form.modo='mensual';
  persist();renderModal();
}
function addCatFromManager(t){
  var inp=$('#ca-'+t),name=inp.value.trim();
  if(!name){toast('Escribí el nombre de la categoría');return}
  if(S.cats[t].some(function(c){return c.name.toLowerCase()===name.toLowerCase()})){toast('Ya existe una categoría con ese nombre');return}
  var nc={name:name,fija:$('#caf-'+t).checked};
  if(t==='egreso')nc.ahorro=$('#caa-'+t).checked;
  S.cats[t].push(nc);
  persist();renderMov();
}
function renameCat(el){
  var p=el.getAttribute('data-cn').split('|'),t=p[0],i=+p[1],list=S.cats[t],old=list[i].name,nn=el.value.trim();
  if(!nn){el.value=old;return}
  if(nn===old)return;
  if(list.some(function(c,j){return j!==i&&c.name.toLowerCase()===nn.toLowerCase()})){el.value=old;toast('Ya existe una categoría con ese nombre');return}
  list[i].name=nn;
  S.items.forEach(function(x){if(x.tipo===t&&x.cat===old)x.cat=nn});
  if(t==='egreso')S.retiros.forEach(function(x){if(x.cat===old)x.cat=nn});
  if(t==='egreso'){if(S.presup.cats[old]!=null){S.presup.cats[nn]=S.presup.cats[old];delete S.presup.cats[old]}S.metas.forEach(function(m){if(m.cat===old)m.cat=nn})}
  persist();renderMov();
}
var delArm=null,delTimer=null;
function armDelete(btn,kind,id,doIt){
  var key=kind+id;
  if(delArm===key){clearTimeout(delTimer);delArm=null;doIt();return}
  var orig=btn.innerHTML;
  delArm=key;btn.classList.add('armed');btn.innerHTML=btn.classList.contains('icon-btn')?ic('alert'):'¿Seguro?';
  clearTimeout(delTimer);delTimer=setTimeout(function(){delArm=null;btn.classList.remove('armed');btn.innerHTML=orig},3000);
}
function deleteItem(id){
  S.items=S.items.filter(function(i){return i.id!==id});
  Object.keys(S.conf).forEach(function(k){if(k.split('|')[0]===id)delete S.conf[k]});
  persist();renderAll();toast('Movimiento borrado');
}
