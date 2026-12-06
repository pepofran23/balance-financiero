/* Balance financiero · colchón de emergencia: pantalla de la calculadora (el cálculo está en engine.js: colchon()). */
'use strict';

function coNum(x){return String(Math.round(x*10)/10).replace('.',',')}
function coMeses(n){return coNum(n)+(Math.abs(n-1)<0.05?' mes':' meses')}
function coSelect(attr,vals,cur,fmt){
  if(vals.indexOf(cur)<0){vals=vals.concat([cur]).sort(function(a,b){return a-b})}
  return '<select data-co="'+attr+'">'+vals.map(function(v){return '<option value="'+v+'"'+(v===cur?' selected':'')+'>'+fmt(v)+'</option>'}).join('')+'</select>';
}
function coCuando(R){
  if(R.falta<=0.5)return '<b class="pos">¡Ya lo lograste!</b> <small class="note">Tu colchón alcanza para '+coMeses(R.cubre)+'.</small>';
  if(R.llegaEn==null)return '<b>Sin aporte mensual no se puede estimar</b> <small class="note">Escribí cuánto podés guardar por mes.</small>';
  if(R.llegaEn>600)return '<b>Más de 50 años</b> <small class="note">Con ese aporte tarda demasiado: probá con uno mayor.</small>';
  return '<b>'+esc(labL(R.llegaIdx))+'</b> <small class="note">en '+R.llegaEn+(R.llegaEn===1?' mes':' meses')+'</small>';
}
function renderColchon(){
  var el=$('#v-colchon'),R=colchon(),cfg=R.cfg,h='';
  h+=pageHead('Colchón de emergencia','Cuántos meses de gastos esenciales podés pagar con lo que tenés ahorrado, cuánto te falta y en cuánto tiempo llegás.');

  /* estado general */
  var msg={
    'sin-datos':['info','Todavía no hay gastos esenciales para calcular. Elegí abajo qué categorías cuentan (o sumá un monto) y se arma solo.'],
    'sin':['','Hoy no llegás a cubrir ni un mes de gastos esenciales. El primer objetivo es juntar un mes completo.'],
    'inicio':['info','Ya tenés una base: cubrís '+coMeses(R.cubre||0)+' de los '+cfg.meses+' que querés. Falta bastante, pero vas encaminado.'],
    'camino':['info','Vas por buen camino: cubrís '+coMeses(R.cubre||0)+' de los '+cfg.meses+' que querés.'],
    'listo':['ok','Colchón completo: cubrís '+coMeses(R.cubre||0)+' de gastos esenciales y tu objetivo era '+cfg.meses+'.']
  }[R.estado];
  h+='<div class="alerts"><div class="alert '+msg[0]+'">'+ic(R.estado==='listo'?'check':'shield')+'<span>'+msg[1]+'</span></div></div>';

  h+='<div class="tiles">';
  h+=kpi('wallet','Gasto esencial por mes',money(R.mensual),R.g.n>1?'Promedio de '+R.g.n+' meses':'Del mes de '+esc(labL(R.g.from)),'');
  h+=kpi('shield','Tu colchón ideal',money(R.meta),coMeses(cfg.meses)+' de gastos esenciales','acc','acc');
  h+=kpi('coins','Tenés hoy',money(R.have),R.cat?'En «'+esc(R.cat.name)+'»':'Todavía no hay categoría de colchón','pos','pos');
  h+=kpi(R.falta>0.5?'clock':'check',R.falta>0.5?'Te falta':'Cubierto',R.falta>0.5?money(R.falta):'100%',R.cubre==null?'Sin gastos para comparar':'Hoy cubrís '+coMeses(R.cubre),R.falta>0.5?'neg':'pos');
  h+='</div>';

  h+='<div class="card"><div class="card-h"><h3>Tu avance</h3></div>';
  h+='<div class="bigline">'+(R.cubre==null?'–':coNum(R.cubre))+' <small class="note">de '+cfg.meses+' meses cubiertos · '+Math.round(R.pct*100)+'%</small></div>';
  h+=progress(R.pct,R.estado==='listo'?'pos':(R.estado==='sin'?'over':'ok'));
  h+='</div>';

  h+='<div class="cols c-2">';

  /* cuánto cubrir */
  var rec=cfg.ingreso==='variable'?'entre 6 y 12 meses':'entre 3 y 6 meses';
  h+='<div class="card"><div class="card-h"><h3>Cuánto querés cubrir</h3></div>';
  h+='<div class="dl"><span>Meses de gastos a tener guardados</span>'+coSelect('meses',[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24],cfg.meses,function(v){return coMeses(v)})+'</div>';
  h+='<div class="dl"><span>Tus ingresos son</span><select data-co="ingreso"><option value="estable"'+(cfg.ingreso==='estable'?' selected':'')+'>Estables (sueldo fijo)</option><option value="variable"'+(cfg.ingreso==='variable'?' selected':'')+'>Variables o independientes</option></select></div>';
  h+='<p class="note">Lo habitual para ingresos '+(cfg.ingreso==='variable'?'variables':'estables')+' es tener <b>'+rec+'</b> de gastos esenciales. Si dependés de una sola entrada de dinero, tenés personas a cargo o un trabajo inestable, apuntá a la parte alta.</p>';
  var lo=cfg.ingreso==='variable'?6:3,hi=cfg.ingreso==='variable'?12:6;
  if(cfg.meses<lo)h+='<p class="note">Tu objetivo de '+cfg.meses+' '+(cfg.meses===1?'mes':'meses')+' queda por debajo de lo recomendado.</p>';
  else if(cfg.meses>hi)h+='<p class="note">Tu objetivo de '+cfg.meses+' meses está por encima de lo habitual: es más seguro, pero tarda más en juntarse.</p>';
  h+='</div>';

  /* qué gastos cuentan */
  h+='<div class="card"><div class="card-h"><h3>Qué gastos cuentan como esenciales</h3></div>';
  h+='<div class="dl"><span>Tomar los gastos de</span><select data-co="base">'+Object.keys(CO_BASES).map(function(k){return '<option value="'+k+'"'+(k===cfg.base?' selected':'')+'>'+esc(CO_BASES[k].label)+'</option>'}).join('')+'</select></div>';
  if(!R.g.cats.length)h+=emptyBox('list','No hay categorías de egreso','Cargalas en Movimientos y vuelven acá.');
  else R.g.cats.forEach(function(c){
    h+='<label class="dl chkrow"><span><input type="checkbox" data-cocat="'+esc(c.name)+'"'+(c.on?' checked':'')+'> '+esc(c.name)+'</span><b>'+(c.monto>0?money(c.monto):'<span class="note">–</span>')+'</b></label>';
  });
  h+='<div class="dl"><span>Otro gasto esencial por mes <small>que no está cargado (opcional)</small></span><input class="cin" inputmode="decimal" data-co="extra" aria-label="Otro gasto esencial por mes" value="'+(cfg.extra>0?esc(fmtIn(cfg.extra)):'')+'" placeholder="0"></div>';
  h+='<div class="dl"><span><b>Total esencial por mes</b></span><b>'+money(R.mensual)+'</b></div>';
  h+='<p class="note">Marcá solo lo que no podés dejar de pagar (alquiler, comida, servicios, cuotas, salud, transporte). Los ahorros no se cuentan como gasto.</p>';
  h+='<div class="actions start"><button class="btn ghost sm" type="button" data-co-reset="cats">Usar los sugeridos (gastos fijos y cuotas)</button></div>';
  h+='</div>';

  /* el ahorro del colchón: solo su categoría */
  h+='<div class="card"><div class="card-h"><h3>Tu ahorro para el colchón</h3></div>';
  if(!R.cat){
    h+=emptyBox('shield','Todavía no tenés la categoría «'+COLCHON_CAT+'»','El colchón cuenta <b>solo</b> lo que ahorrás en esa categoría; tus otros ahorros no se suman. Creala y cargá ahí tus aportes.','<button class="btn" type="button" data-co-crear>'+ic('plus')+'Crear categoría «'+COLCHON_CAT+'»</button>');
  }else{
    var p=R.pot;
    h+='<div class="dl"><span>Categoría <small>solo se cuenta esta</small></span><b>'+esc(R.cat.name)+'</b></div>';
    h+='<div class="dl"><span>Saldo inicial <small>lo que ya tenés guardado para emergencias</small></span><input class="cin" inputmode="decimal" data-co="ini" aria-label="Saldo inicial del colchón" value="'+esc(fmtIn(p.ini))+'"></div>';
    h+='<div class="dl"><span>+ Aportes confirmados</span><b>'+money(p.aport)+'</b></div>';
    h+='<div class="dl"><span>− Retirado hasta hoy</span><b'+(p.retHoy>0?' class="neg"':'')+'>'+money(p.retHoy)+'</b></div>';
    h+='<div class="dl"><span><b>= Tenés hoy</b></span><b>'+money(p.hoy)+'</b></div>';
    h+='<div class="actions start"><button class="btn ghost sm" type="button" data-addcat="egreso|'+esc(R.cat.name)+'">+ Planificar aporte</button><button class="btn ghost sm" type="button" data-ret="'+esc(R.cat.name)+'">'+ic('download')+'Sacar plata</button></div>';
  }
  h+='<p class="note">Tus otros ahorros (dólares, vacaciones…) y el ahorro sin asignar <b>no</b> forman parte del colchón. Cargá los aportes en la categoría «'+COLCHON_CAT+'» y confirmalos mes a mes en Ahorros.</p></div>';

  /* cómo llegar */
  h+='<div class="card"><div class="card-h"><h3>Cómo llegar</h3></div>';
  h+='<div class="dl"><span>Cuánto podés guardar por mes <small>'+(R.aporteManual?'lo escribiste vos':(R.aporteAuto>0?'ahora usa lo que tenés planificado: '+money(R.aporteAuto):'no tenés aportes planificados'))+'</small></span><input class="cin" inputmode="decimal" data-co="aporte" aria-label="Cuánto podés guardar por mes" value="'+(cfg.aporte>0?esc(fmtIn(cfg.aporte)):'')+'" placeholder="'+(R.aporteAuto>0?esc(fmtIn(Math.round(R.aporteAuto))):'0')+'"></div>';
  h+='<div class="dl"><span>Llegás al colchón completo</span><span>'+coCuando(R)+'</span></div>';
  h+='<div class="dl"><span>Si querés lograrlo en</span>'+coSelect('plazo',[3,6,9,12,18,24,36,48,60],cfg.plazo,function(v){return v+' meses'})+'</div>';
  h+='<div class="dl"><span><b>Tenés que guardar por mes</b></span><b>'+(R.falta>0.5?money(R.necesario):'Nada, ya llegaste')+'</b></div>';
  if(R.falta>0.5&&R.aporte>0)h+='<p class="note">'+(R.aporte>=R.necesario?'Con '+money(R.aporte)+' por mes llegás a tiempo.':'Con '+money(R.aporte)+' por mes te faltarían '+money(R.necesario-R.aporte)+' más por mes para llegar en ese plazo.')+'</p>';
  if(R.aporteManual)h+='<div class="actions start"><button class="btn ghost sm" type="button" data-co-reset="aporte">Volver a usar lo planificado</button></div>';
  h+='</div>';
  h+='</div>';

  /* escenarios */
  h+='<div class="phead sub"><div><h3 class="ptitle sm">Comparar objetivos</h3><p class="psub">Con tus mismos gastos esenciales: cuánto necesitás según cuántos meses quieras cubrir.</p></div></div>';
  h+='<div class="scroll"><table class="bal"><thead><tr><th>Cubrir</th><th>Colchón</th><th>Te falta</th><th>Por mes en '+cfg.plazo+' meses</th><th></th></tr></thead><tbody>';
  R.esc.forEach(function(s){
    h+='<tr'+(s.meses===cfg.meses?' class="now"':'')+'><td><b>'+s.meses+' meses</b></td><td>'+money(s.meta)+'</td><td>'+(s.ok?'<span class="pos">Cubierto</span>':money(s.falta))+'</td><td>'+(s.ok?'<span class="note">–</span>':money(s.mensual))+'</td><td><button class="btn ghost sm" type="button" data-co-meses="'+s.meses+'">Usar este objetivo</button></td></tr>';
  });
  h+='</tbody></table></div>';
  h+='<p class="note">Es una estimación: usa los montos que cargaste y no incluye intereses ni inflación. Revisala cada tanto, porque los gastos cambian.</p>';
  el.innerHTML=h;
}

function coSet(patch){S.colchon=colchonNorm(Object.assign({},S.colchon,patch));persist();renderColchon()}
document.addEventListener('change',function(e){
  var el=e.target;if(!el.getAttribute)return;
  var k=el.getAttribute('data-co'),v;
  if(k){
    if(k==='meses'||k==='plazo'){coSet(k==='meses'?{meses:parseInt(el.value,10)}:{plazo:parseInt(el.value,10)});return}
    if(k==='base'||k==='ingreso'){var p={};p[k]=el.value;coSet(p);return}
    if(k==='ini'){
      var cc=colchonCat();v=el.value.trim()===''?0:parseAmount(el.value);
      if(!cc)return;
      if(isNaN(v)||v<0){toast('El saldo inicial tiene que ser un número mayor o igual a cero');renderColchon();return}
      cc.ini=v;invalidate();persist();renderColchon();return;
    }
    if(k==='extra'||k==='aporte'){
      v=el.value.trim()===''?0:parseAmount(el.value);
      if(isNaN(v)||v<0){toast('Escribí un número mayor o igual a cero');renderColchon();return}
      var q={};q[k]=v;coSet(q);return;
    }
  }
  var cn=el.getAttribute('data-cocat');
  if(cn!==null){
    var cur=S.colchon.cats||colchonCatsDef(),set=cur.filter(function(x){return x!==cn});
    if(el.checked)set.push(cn);
    coSet({cats:set});return;
  }
});
document.addEventListener('click',function(e){
  var t=e.target;if(!t.closest)return;
  var b;
  if((b=t.closest('[data-co-crear]'))){colchonCrearCat();persist();renderColchon();toast('Categoría «'+COLCHON_CAT+'» creada. Cargá tus aportes con «Planificar aporte».','ok');return}
  if((b=t.closest('[data-co-reset]'))){coSet(b.getAttribute('data-co-reset')==='cats'?{cats:null}:{aporte:0});return}
  if((b=t.closest('[data-co-meses]'))){coSet({meses:parseInt(b.getAttribute('data-co-meses'),10)})}
});
