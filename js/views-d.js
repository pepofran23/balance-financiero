/* Balance financiero · vistas D: informes (con exportación) y ajustes y datos. */
'use strict';

/* ---------- exportación ---------- */
function numCsv(n){return typeof n==='number'?n.toFixed(2).replace('.',','):String(n==null?'':n)}
function csvCell(v){var s=numCsv(v);return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function exportData(kind){
  var C=compute(),rg=repRange(),i;
  if(kind==='balance'){
    var head=['Mes','Ingresos','Extras','Gastos','Ahorro','Libre','Caja de uso','Sobrante','Ahorro acumulado','Libre real','Ahorro acumulado real','Ingresos efectivo','Ingresos homebanking','Egresos efectivo','Egresos homebanking','Libre efectivo','Libre homebanking'].concat(C.cats);
    return {name:'balance',head:head,rows:C.rows.map(function(r){
      var a=[idxToYm(r.idx),r.ingFijo,r.extras,r.gas,r.ah,r.res,r.uso,r.sob,r.acc,r.resR,r.accR,r.can.efectivo.ingTot,r.can.banco.ingTot,r.can.efectivo['egr$'],r.can.banco['egr$'],r.can.efectivo.res,r.can.banco.res];
      C.cats.forEach(function(k){a.push(r.byCat[k]||0)});return a;
    })};
  }
  if(kind==='movs'){
    var rows=[];
    for(i=rg[0];i<=rg[1];i++){var r=rowAt(i);if(!r)continue;
      r.ing.concat(r.egr).forEach(function(x){rows.push([idxToYm(i),x.dia||'',x.it.tipo==='ingreso'?'Ingreso':(x.ah?'Ahorro':'Egreso'),x.it.cat,x.it.desc||'',x.it.pago||'',x.it.tarjeta||'',x.it.cuotas>0?x.n+'/'+x.it.cuotas:'mensual',x.monto,x.done?x.real:'',x.done?'Sí':'No',x.part.efectivo,x.part.banco])});
    }
    return {name:'movimientos',head:['Mes','Día','Tipo','Categoría','Descripción','Medio de pago','Tarjeta','Cuota','Monto plan','Monto real','Confirmado','Plan en efectivo','Plan en homebanking'],rows:rows};
  }
  return {name:'cuotas',head:['Descripción','Categoría','Tarjeta','Valor de la cuota','Cantidad de cuotas','Cuota actual','Pagadas','Pendientes','Total de la compra','Saldo pendiente','Primera cuota','Última cuota','Estado'],rows:financiaciones(NOW).map(function(f){
    return [f.it.desc||f.it.cat,f.it.cat,entidadDe(f.it),f.it.monto,f.N,f.actual||'',f.pag,f.pend,f.total,f.saldo,idxToYm(f.s),idxToYm(f.fin),f.est];
  })};
}
function doExport(kind,fmt){
  var d=exportData(kind),file=d.name+'-'+stamp();
  if(fmt==='csv'){
    downloadFile(file+'.csv','﻿'+[d.head].concat(d.rows).map(function(r){return r.map(csvCell).join(';')}).join('\n'),'text/csv;charset=utf-8');
  }else{
    var t='<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>'+d.head.map(function(c){return '<th>'+esc(c)+'</th>'}).join('')+'</tr></thead><tbody>'+d.rows.map(function(r){return '<tr>'+r.map(function(c){return '<td>'+esc(numCsv(c))+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table></body></html>';
    downloadFile(file+'.xls',t,'application/vnd.ms-excel');
  }
  toast('Archivo descargado ('+d.rows.length+' filas)','ok');
}

/* ---------- informes ---------- */
var rep={from:null,to:null,a:null,b:null};
function repRange(){
  var rg=modelRange(),f=rep.from==null?NOW-5:rep.from,t=rep.to==null?NOW+6:rep.to;
  f=Math.max(rg[0],Math.min(f,rg[1]));t=Math.max(rg[0],Math.min(t,rg[1]));
  if(t<f){var x=f;f=t;t=x}
  return [f,t];
}
function renderInformes(){
  var el=$('#v-informes'),B=computeBase(),rg=repRange(),rows=B.rows.filter(function(r){return r.idx>=rg[0]&&r.idx<=rg[1]}),h='';
  var mr=modelRange(),opts=function(sel){var o='';for(var i=mr[0];i<=mr[1];i++)o+='<option value="'+i+'"'+(i===sel?' selected':'')+'>'+esc(labL(i))+'</option>';return o};
  h+=pageHead('Informes','Comparativos del período elegido, deudas y exportación.','');
  h+='<div class="card flat filters"><div class="fl-row"><label class="f sm">Desde<select id="rp-from">'+opts(rg[0])+'</select></label><label class="f sm">Hasta<select id="rp-to">'+opts(rg[1])+'</select></label><div class="seg" role="group" aria-label="Período rápido">'+[['6','Últimos 6'],['12','Próx. 12'],['y','Este año']].map(function(x){return '<button type="button" data-rpq="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div></div></div>';
  var tI=sumBy(rows,function(r){return r.ingR}),tG=sumBy(rows,function(r){return r.gasR}),tA=sumBy(rows,function(r){return r.ahR});
  h+='<div class="tiles">'+kpi('up','Ingresos (real)',money(tI),'Promedio '+money(tI/rows.length)+' por mes','','pos')+kpi('down','Gastos (real)',money(tG),'Promedio '+money(tG/rows.length)+' por mes','','neg')+kpi('coins','Ahorro (real)',money(tA),rows.length+(rows.length===1?' mes':' meses'),'','acc')+kpi('wallet','Resultado',money(tI-tG-tA),'Ingresos − gastos − ahorro',tI-tG-tA>=0?'pos':'neg')+'</div>';
  h+='<div class="cols c-2"><div class="card"><div class="card-h"><h3>Ingresos y egresos por mes</h3></div>'+legendHtml([{label:'Ingresos',color:'var(--bar-in)'},{label:'Egresos',color:'var(--bar-out)'}])+barChart(rows)+'</div>';
  var ser=[{label:'Fondo planificado',color:'var(--accent)',dash:'6 4',get:function(r){return r.fundP}},{label:'Obtenido (confirmado)',color:'var(--pos)',get:function(r){return r.idx<=NOW?r.fundC:null}}];
  h+='<div class="card"><div class="card-h"><h3>Evolución del ahorro</h3></div>'+legendHtml(ser)+multiLine(rows,ser,'Evolución del fondo de ahorro')+'</div></div>';
  /* gastos por categoría */
  var cat={};rows.forEach(function(r){Object.keys(r.byCatR).forEach(function(k){cat[k]=(cat[k]||0)+r.byCatR[k]})});
  var cl=Object.keys(cat).map(function(k){return {label:k,value:cat[k]}}).filter(function(x){return x.value>0}).sort(function(a,b){return b.value-a.value}),tc=sumBy(cl,function(x){return x.value});
  cl.forEach(function(x,i){x.color=PALETTE[i%PALETTE.length]});
  h+='<div class="card"><div class="card-h"><h3>Egresos por categoría</h3><span class="note">'+esc(labL(rg[0]))+' a '+esc(labL(rg[1]))+'</span></div>';
  if(!cl.length)h+=emptyBox('pie','Sin egresos en el período','Cargá egresos o ampliá el período.');
  else h+='<div class="dist">'+donut(cl.slice(0,8),compact(tc),'egresos')+'<div class="scroll flat"><table><thead><tr><th>Categoría</th><th>Total</th><th>%</th><th>Por mes</th></tr></thead><tbody>'+cl.map(function(x){return '<tr><td><i class="sw" style="background:'+x.color+'"></i>'+esc(x.label)+(isAh(x.label)?' '+pill('ahorro','pos'):'')+'</td><td>'+money(x.value)+'</td><td>'+Math.round(x.value/tc*100)+'%</td><td>'+money(x.value/rows.length)+'</td></tr>'}).join('')+'</tbody></table></div></div>';
  h+='</div>';
  /* comparación */
  var a=rep.a==null?clampIdx(NOW-1):clampIdx(rep.a),b=rep.b==null?clampIdx(NOW):clampIdx(rep.b),ra=rowAt(a),rb=rowAt(b);
  var ks={};Object.keys(ra.byCatR).concat(Object.keys(rb.byCatR)).forEach(function(k){ks[k]=1});
  var kl=Object.keys(ks).sort(function(x,y){return (rb.byCatR[y]||0)-(rb.byCatR[x]||0)});
  var dcell=function(va,vb,goodUp){var d=vb-va;if(Math.abs(d)<0.5)return '<span class="note">–</span>';return '<span class="dev '+((goodUp?d>0:d<0)?'pos':'neg')+'">'+signed(d)+(va?' <small>('+(d>0?'+':'')+Math.round(d/Math.abs(va)*100)+'%)</small>':'')+'</span>'};
  h+='<div class="card"><div class="card-h"><h3>Comparación de meses</h3><div class="inline-sel"><select id="rp-a" aria-label="Mes A">'+opts(a)+'</select><span class="note">contra</span><select id="rp-b" aria-label="Mes B">'+opts(b)+'</select></div></div>';
  h+='<div class="scroll flat"><table><thead><tr><th>Concepto</th><th>'+esc(labC(a))+'</th><th>'+esc(labC(b))+'</th><th>Diferencia</th></tr></thead><tbody>';
  h+='<tr class="tot"><td>Ingresos</td><td>'+money(ra.ingR)+'</td><td>'+money(rb.ingR)+'</td><td>'+dcell(ra.ingR,rb.ingR,true)+'</td></tr>';
  kl.forEach(function(k){h+='<tr><td class="ind">'+esc(k)+(isAh(k)?' '+pill('ahorro','pos'):'')+'</td><td>'+money(ra.byCatR[k]||0)+'</td><td>'+money(rb.byCatR[k]||0)+'</td><td>'+dcell(ra.byCatR[k]||0,rb.byCatR[k]||0,isAh(k))+'</td></tr>'});
  h+='<tr class="tot"><td>Gastos</td><td>'+money(ra.gasR)+'</td><td>'+money(rb.gasR)+'</td><td>'+dcell(ra.gasR,rb.gasR,false)+'</td></tr><tr class="tot"><td>Ahorro</td><td>'+money(ra.ahR)+'</td><td>'+money(rb.ahR)+'</td><td>'+dcell(ra.ahR,rb.ahR,true)+'</td></tr><tr class="tot"><td>Queda libre</td><td>'+money(ra.resR)+'</td><td>'+money(rb.resR)+'</td><td>'+dcell(ra.resR,rb.resR,true)+'</td></tr></tbody></table></div></div>';
  /* deudas */
  var R=finResumen(NOW);
  h+='<div class="card"><div class="card-h"><h3>Deudas y cuotas pendientes</h3><a href="#cuotas">Ver detalle</a></div>';
  if(!R.n)h+=emptyBox('card','Sin cuotas pendientes','No tenés financiaciones activas ni por empezar.');
  else{
    h+='<div class="stat2"><div><small>Saldo pendiente total</small><b>'+moneyX(R.saldo)+'</b></div><div><small>Comprometido este mes</small><b>'+moneyX(R.mes)+'</b></div><div><small>Terminás de pagar</small><b>'+(R.ultimo>=0?esc(labL(R.ultimo)):'—')+'</b></div></div>';
    h+='<div class="scroll flat"><table><thead><tr><th>Compra</th><th>Cuota</th><th>Valor</th><th>Pendientes</th><th>Saldo</th><th>Termina</th></tr></thead><tbody>'+R.list.map(function(f){return '<tr><td>'+esc(f.it.desc||f.it.cat)+(f.it.tarjeta?' <small class="note">'+esc(f.it.tarjeta)+'</small>':'')+'</td><td>'+(f.actual?f.actual+'/'+f.N:(f.est==='futura'?'empieza':f.N+'/'+f.N))+'</td><td>'+moneyX(f.it.monto)+'</td><td>'+f.pend+'</td><td><b>'+moneyX(f.saldo)+'</b></td><td>'+esc(labL(f.fin))+'</td></tr>'}).join('')+'</tbody></table></div>';
  }
  h+='</div>';
  /* exportar */
  h+='<div class="card"><div class="card-h"><h3>Exportar</h3><span class="note">El período de arriba se usa para el detalle de movimientos</span></div><div class="exp">';
  [['balance','Balance mes a mes'],['movs','Movimientos del período'],['cuotas','Cuotas y deudas']].forEach(function(x){
    h+='<div class="exp-r"><b>'+x[1]+'</b><div class="actions"><button class="btn ghost sm" type="button" data-export="'+x[0]+'|csv">'+ic('download')+'CSV</button><button class="btn ghost sm" type="button" data-export="'+x[0]+'|xls">'+ic('download')+'Excel</button></div></div>';
  });
  h+='</div></div>';
  el.innerHTML=h;
}

/* ---------- ajustes y datos ---------- */
var imp={tipo:'egreso',cat:'',text:'',replace:false,parsed:null},impMode='merge';
function renderDatos(){
  var c=S.config,el=$('#v-datos'),h=pageHead('Ajustes y datos','Cómo se calcula, copias de seguridad y tu cuenta.','');
  h+='<div class="card"><div class="card-h"><h3>Cómo se calcula</h3></div><div class="form">';
  h+='<label class="f">Calcular desde<select id="c-inicio">'+monthOptions(c.inicio)+'</select></label>';
  h+='<label class="f">Ahorro al empezar ese mes<input id="c-ahorro" inputmode="decimal" value="'+esc(String(c.ahorro).replace('.',','))+'"></label>';
  h+='<label class="f">Caja de uso por mes<input id="c-uso" inputmode="decimal" value="'+esc(String(c.uso).replace('.',','))+'"></label>';
  h+='<label class="f">Meses por defecto en el balance<select id="c-meses">'+[6,12,18,24,36].map(function(n){return '<option'+(n===c.meses?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label>';
  h+='<label class="f">Lo que sobra cada mes<select id="c-sobrante"><option value="1"'+(c.sobrante!==false?' selected':'')+'>Se suma a mi ahorro</option><option value="0"'+(c.sobrante===false?' selected':'')+'>No se suma (solo cuenta si falta)</option></select></label>';
  h+='</div><p class="note" style="margin:10px 0 0">Libre del mes = ingresos − gastos − ahorro planificado. Sobrante = libre − caja de uso. El ahorro total acumulado parte del ahorro inicial y suma los aportes de ahorro de cada mes más el sobrante, según elijas arriba.</p></div>';

  h+=syCard();

  h+='<div class="card"><div class="card-h"><h3>Copias de seguridad</h3><span class="note">'+S.items.length+' movimientos · '+Object.keys(S.conf).length+' confirmaciones · '+S.metas.length+' metas</span></div>';
  h+='<div class="exp">';
  h+='<div class="exp-r"><div><b>Copia cifrada</b><small class="note"> Para restaurar en este u otro navegador con tu usuario y clave.</small></div><div class="actions"><button class="btn ghost sm" type="button" data-act="backup">'+ic('download')+'Descargar</button></div></div>';
  h+='<div class="exp-r"><div><b>Exportar datos sin cifrar (JSON)</b><small class="note"> Útil para pasar datos a otra cuenta. Guardalo en un lugar seguro.</small></div><div class="actions"><button class="btn ghost sm" type="button" data-act="export-json">'+ic('download')+'Descargar</button></div></div>';
  h+='<div class="exp-r"><div><b>Importar datos o copia de esta cuenta</b><small class="note"> «Combinar» agrega lo que falta sin duplicar; «Reemplazar» deja solo lo del archivo (guarda una copia antes).</small></div><div class="actions"><select id="imp-mode" aria-label="Modo de importación"><option value="merge"'+(impMode==='merge'?' selected':'')+'>Combinar</option><option value="replace"'+(impMode==='replace'?' selected':'')+'>Reemplazar</option></select><label class="btn ghost sm" for="imp-file" style="cursor:pointer">'+ic('upload')+'Elegir archivo</label><input type="file" id="imp-file" accept=".json,application/json" hidden></div></div>';
  if(lsGet(DATA_PREFIX+session.user+'-pre4'))h+='<div class="exp-r"><div><b>Copia previa a la actualización</b><small class="note"> Se guardó sola la primera vez que abriste esta cuenta con la versión nueva. Tus datos de antes están intactos.</small></div><div class="actions"><button class="btn ghost sm" type="button" data-act="backup-pre4">'+ic('download')+'Descargar</button></div></div>';
  h+='</div></div>';

  h+='<div class="card"><div class="card-h"><h3>Traer datos de tu planilla</h3></div>';
  h+='<p class="note" style="margin:0 0 10px">En Google Sheets abrí una pestaña (por ejemplo MACRO), copiá las columnas MES, MONTO y CUOTAS con sus títulos y pegalas acá. Cada fila pasa a ser una cuota que se reparte sola en los meses que siguen. Las filas que ya cargaste no se repiten.</p>';
  h+='<div class="form"><label class="f">Tipo<select id="i-tipo"><option value="egreso"'+(imp.tipo==='egreso'?' selected':'')+'>Egreso</option><option value="ingreso"'+(imp.tipo==='ingreso'?' selected':'')+'>Ingreso</option></select></label>';
  h+='<label class="f">Categoría (nombre de la pestaña)<input id="i-cat" list="dl-icats" value="'+esc(imp.cat)+'" placeholder="TARJETA"></label><datalist id="dl-icats">'+allCats(imp.tipo).map(function(k){return '<option value="'+esc(k)+'">'}).join('')+'</datalist>';
  h+='<label class="check"><input type="checkbox" id="i-replace"'+(imp.replace?' checked':'')+'> Reemplazar lo que ya hay en esa categoría</label>';
  h+='<label class="f wide">Pegá acá las filas<textarea id="i-text" placeholder="MES\tMONTO\tCUOTAS&#10;1/11/2026\t6147,96\t5">'+esc(imp.text)+'</textarea></label></div>';
  h+='<div id="i-prev" class="mt"></div></div>';

  h+='<div class="card"><div class="card-h"><h3>Tu cuenta</h3></div>';
  h+='<p class="note" style="margin:0 0 10px">Sesión de <b>'+esc(session.user)+'</b>. Tus datos están cifrados en este navegador y solo salen de acá, siempre cifrados, si activás la sincronización: descargá una copia de vez en cuando, porque sin la clave no se pueden recuperar.</p>';
  h+='<div class="actions start"><button class="btn ghost danger" type="button" data-act="clear-conf">Borrar todas las confirmaciones</button><button class="btn ghost danger" type="button" data-act="del-acct">Borrar mi cuenta de este navegador</button></div></div>';
  h+='<p class="note" style="text-align:center;margin:18px 0 0">Balance financiero · versión 4</p>';
  el.innerHTML=h;
  renderImportPreview();
}
function parseMonthToken(tok){
  tok=String(tok||'').trim().toLowerCase();if(!tok)return null;
  var m,y,mo,start=ym(S.config.inicio);
  if((m=tok.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/)))return m[1]+'-'+String(+m[2]).padStart(2,'0');
  if((m=tok.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/))){
    mo=+m[2];if(mo<1||mo>12)return null;
    if(m[3]){y=+m[3];if(y<100)y+=2000;return y+'-'+String(mo).padStart(2,'0')}
    var cand=Math.floor(start/12)*12+mo-1;while(cand<start-3)cand+=12;return idxToYm(cand);
  }
  if((m=tok.match(/^([a-záéíóú]+)\s+(?:de\s+)?(\d{4})$/))){
    var k=MESES_L.indexOf(m[1]);if(k<0)k=MESES.indexOf(m[1].slice(0,3));if(k<0)return null;
    return m[2]+'-'+String(k+1).padStart(2,'0');
  }
  return null;
}
function parseImport(){
  var lines=imp.text.split(/\r?\n/).filter(function(l){return l.trim()});
  if(!lines.length)return {rows:[],bad:0};
  var sep=lines[0].indexOf('\t')>-1?'\t':(lines[0].indexOf(';')>-1?';':null);
  function cells(l){return sep?l.split(sep):l.split(/\s{2,}/)}
  var head=cells(lines[0]).map(function(x){return x.trim().toLowerCase()});
  var hasHead=head.some(function(x){return x==='mes'||x==='monto'||x==='cuotas'});
  var iM=0,iA=1,iC=2,iD=-1;
  if(hasHead){
    iM=head.indexOf('mes');iA=head.indexOf('monto');
    iC=head.findIndex(function(x){return x==='cuotas'});
    iD=head.findIndex(function(x){return x==='descripcion'||x==='descripción'||x==='detalle'});
    if(iM<0)iM=0;if(iA<0)iA=1;
    lines=lines.slice(1);
  }
  var rows=[],bad=0;
  lines.forEach(function(l){
    var c=cells(l),mes=parseMonthToken(c[iM]),monto=parseAmount(c[iA]);
    var cu=iC>=0&&c[iC]!=null&&String(c[iC]).trim()!==''?parseInt(c[iC],10):1;
    if(!(cu>0))cu=1;
    if(!mes||!(monto>0)){if(String(c[iA]||'').trim()!==''&&!(monto===0))bad++;return}
    rows.push({inicio:mes,monto:monto,cuotas:cu,desc:iD>=0?String(c[iD]||'').trim():''});
  });
  return {rows:rows,bad:bad};
}
function importNew(){ // filas nuevas: sin repetir lo ya cargado (salvo que se reemplace la categoría)
  var p=imp.parsed,cat=imp.cat.trim();if(!p)return [];
  cat=canonCat(imp.tipo,cat);
  var sigs={};
  if(!imp.replace)S.items.forEach(function(i){sigs[itemSig(i)]=1});
  var out=[];
  p.rows.forEach(function(r){
    var it={id:uid(),tipo:imp.tipo,cat:cat,desc:r.desc||cat,inicio:r.inicio,monto:r.monto,cuotas:r.cuotas},sg=itemSig(it);
    if(sigs[sg])return;sigs[sg]=1;out.push(it);
  });
  return out;
}
function renderImportPreview(){
  var box=$('#i-prev');if(!box)return;
  var p=parseImport();imp.parsed=p;
  if(!imp.text.trim()){box.innerHTML='';return}
  if(!p.rows.length){box.innerHTML='<div class="alert">'+ic('alert')+'<span>No encontré filas con mes y monto. Copiá también la fila de títulos (MES, MONTO, CUOTAS).</span></div>';return}
  var cat=imp.cat.trim(),nu=importNew(),dups=p.rows.length-nu.length;
  var h='<div class="note" style="margin-bottom:6px">Vista previa: '+p.rows.length+' filas'+(p.bad?' ('+p.bad+' sin leer)':'')+(dups?' · '+dups+' ya cargadas, se omiten':'')+'. Revisá los meses antes de agregar.</div><div class="scroll flat" style="max-height:260px;overflow:auto"><table><thead><tr><th>Primera cuota</th><th>Monto</th><th>Cuotas</th><th>Termina</th></tr></thead><tbody>';
  p.rows.slice(0,40).forEach(function(r){var s=ym(r.inicio);h+='<tr><td>'+esc(labL(s))+'</td><td>'+moneyX(r.monto)+'</td><td>'+r.cuotas+'</td><td>'+esc(labL(s+r.cuotas-1))+'</td></tr>'});
  h+='</tbody></table></div><div class="actions start mt"><button class="btn" type="button" data-act="import"'+(cat&&nu.length?'':' disabled')+'>Agregar '+nu.length+' filas'+(cat?' a '+esc(cat):'')+'</button>'+(cat?'':'<span class="note" style="align-self:center">Escribí la categoría para continuar</span>')+'</div>';
  box.innerHTML=h;
}
function doImport(){
  var p=imp.parsed,cat=imp.cat.trim();if(!p||!p.rows.length||!cat)return;
  cat=canonCat(imp.tipo,cat);
  var nu=importNew();
  if(imp.replace){
    var gone={};S.items.forEach(function(i){if(i.tipo===imp.tipo&&i.cat.toLowerCase()===cat.toLowerCase())gone[i.id]=1});
    S.items=S.items.filter(function(i){return !gone[i.id]});
    Object.keys(S.conf).forEach(function(k){if(gone[k.split('|')[0]])delete S.conf[k]});
  }
  nu.forEach(function(it){S.items.push(it)});
  imp.text='';ensureState();persist();renderAll();toast('Se agregaron '+nu.length+' filas a '+cat+(p.rows.length-nu.length?' ('+(p.rows.length-nu.length)+' repetidas omitidas)':''),'ok');
}
