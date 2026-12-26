/* Balance financiero · motor de cálculo (sin DOM, se puede probar solo).
   Modelo: cada movimiento («item») empieza en un mes y dura `cuotas` meses;
   cuotas = 0 significa que se repite todos los meses. Cuota n del mes idx = idx − inicio + 1. */
'use strict';

function amountAt(it,idx){
  var s=ym(it.inicio);if(idx<s)return null;
  var n=idx-s+1;if(it.cuotas>0&&n>it.cuotas)return null;
  return {n:n,monto:it.monto};
}

var _mc=null;
function invalidate(){_mc=null}

/* Canal de un movimiento. Si tiene `ef` (la parte en efectivo de cada pago), esa parte va a efectivo y el resto a
   homebanking. Si no, es todo efectivo cuando el medio de pago es Efectivo; todo lo demás (transferencia, débito,
   tarjeta, sin especificar…) es homebanking. */
function canalSplit(it,monto){
  var m=monto==null?it.monto:monto;
  if(+it.ef>0&&it.monto>0){var sh=Math.min(+it.ef,it.monto)/it.monto;return {efectivo:m*sh,banco:m*(1-sh)}}
  return it.pago==='Efectivo'?{efectivo:m,banco:0}:{efectivo:0,banco:m};
}
/* 'efectivo' | 'banco' | 'mixto' (repartido entre los dos) */
function canalOf(it){var s=canalSplit(it,it.monto);return s.banco<0.005?'efectivo':(s.efectivo<0.005?'banco':'mixto')}
var CANALES={all:'General',efectivo:'Efectivo',banco:'Homebanking'};
function canalBox(){return {ingFijo:0,extras:0,gas:0,ah:0,byCat:{},ingBy:{}}}
function canalFin(b){b.ingTot=b.ingFijo+b.extras;b['egr$']=b.gas+b.ah;b.res=b.ingTot-b.gas-b.ah;return b}

/* 60 meses desde config.inicio. «Real» = monto confirmado, o el planificado si todavía no se confirmó. */
function computeBase(){
  if(_mc)return _mc;
  var c=S.config,start=ym(c.inicio),rows=[],acc=c.ahorro,accR=c.ahorro,fundP=c.ahorro,fundC=c.ahorro,sob=c.sobrante!==false;
  /* Retiros de ahorro: bajan el fondo, pero no cuentan como gasto del mes (se pagan con plata ya ahorrada). */
  var retAt={};(S.retiros||[]).forEach(function(t){var i=ym(t.mes);if(i>=start&&isAh(t.cat))retAt[i]=(retAt[i]||0)+t.monto});
  for(var k=0;k<60;k++){
    var idx=start+k,ret=retAt[idx]||0,ing=[],egr=[],byCat={},byCatR={},ingBy={},ingByR={},extras=0,ingFijo=0,gas=0,ah=0,ingR=0,gasR=0,ahR=0,ahC=0,ahCP=0,nL=0,nC=0,cuo=0,fij=0;
    var can={efectivo:canalBox(),banco:canalBox()};
    S.items.forEach(function(it){
      var a=amountAt(it,idx);if(!a)return;
      var key=it.id+'|'+idxToYm(idx),cf=S.conf[key],real=cf?cf.m:a.monto,sp=canalSplit(it,a.monto);
      var rec={it:it,n:a.n,monto:a.monto,key:key,done:!!cf,real:real,idx:idx,ah:it.tipo==='egreso'&&isAh(it.cat),dia:it.dia>0?it.dia:0,canal:canalOf(it),part:sp};
      nL++;if(cf)nC++;
      var isExtra=it.tipo==='ingreso'&&String(it.cat).toLowerCase()==='extras';
      ['efectivo','banco'].forEach(function(k){
        var p=sp[k],cb=can[k];if(!(p>0))return;
        if(it.tipo==='ingreso'){cb.ingBy[it.cat]=(cb.ingBy[it.cat]||0)+p;if(isExtra)cb.extras+=p;else cb.ingFijo+=p}
        else{cb.byCat[it.cat]=(cb.byCat[it.cat]||0)+p;if(rec.ah)cb.ah+=p;else cb.gas+=p}
      });
      if(it.tipo==='ingreso'){
        ing.push(rec);ingBy[it.cat]=(ingBy[it.cat]||0)+a.monto;ingByR[it.cat]=(ingByR[it.cat]||0)+real;ingR+=real;
        if(isExtra)extras+=a.monto;else ingFijo+=a.monto;
      }else{
        egr.push(rec);byCat[it.cat]=(byCat[it.cat]||0)+a.monto;byCatR[it.cat]=(byCatR[it.cat]||0)+real;
        if(rec.ah){ah+=a.monto;ahR+=real;if(cf){ahC+=real;ahCP+=a.monto}}
        else{gas+=a.monto;gasR+=real;if(it.cuotas>0)cuo+=a.monto;if(isFija('egreso',it.cat))fij+=a.monto}
      }
    });
    canalFin(can.efectivo);canalFin(can.banco);
    var ingTot=ingFijo+extras,res=ingTot-gas-ah,sb=res-c.uso,resR=ingR-gasR-ahR,sbR=resR-c.uso;
    acc+=ah+(sob?sb:Math.min(0,sb))-ret;
    accR+=ahR+(sob?sbR:Math.min(0,sbR))-ret;
    fundP+=ah-ret;fundC+=ahC-ret;
    rows.push({can:can,ret:ret,idx:idx,ing:ing,egr:egr,byCat:byCat,byCatR:byCatR,ingBy:ingBy,ingByR:ingByR,extras:extras,ingFijo:ingFijo,ingTot:ingTot,gas:gas,ah:ah,egr$:gas+ah,res:res,uso:c.uso,sob:sb,acc:acc,
      ingR:ingR,gasR:gasR,ahR:ahR,resR:resR,sobR:sbR,accR:accR,fundP:fundP,fundC:fundC,ahC:ahC,ahCP:ahCP,nL:nL,nC:nC,cuo:cuo,fij:fij});
  }
  /* Deuda en cuotas: lo que falta pagar después del mes actual (convención de la planilla). Sin ahorros. */
  var debt=0,lastIdx=-1;
  S.items.forEach(function(it){
    if(it.tipo!=='egreso'||it.cuotas<=0||isAh(it.cat))return;
    var s=ym(it.inicio),e=s+it.cuotas-1;
    if(e<=NOW)return;
    var from=Math.max(s,NOW+1);
    debt+=(e-from+1)*it.monto;
    if(e>lastIdx)lastIdx=e;
  });
  _mc={rows:rows,debt:debt,lastIdx:lastIdx};
  return _mc;
}
/* La fila de un mes vista por canal: 'all' es la fila general; 'efectivo' o 'banco' trae solo esos movimientos. */
function canalRow(r,c){return c==='efectivo'||c==='banco'?r.can[c]:r}
/* Totales de un período (lista de filas) en general, en efectivo y en homebanking. */
function canalTotales(rows){
  var out={};
  ['all','efectivo','banco'].forEach(function(c){
    var t={ing:0,gas:0,ah:0,res:0};
    rows.forEach(function(r){var v=canalRow(r,c);t.ing+=v.ingTot;t.gas+=v.gas;t.ah+=v.ah;t.res+=v.res});
    out[c]=t;
  });
  return out;
}
function rowAt(idx){var B=computeBase(),r=B.rows[idx-B.rows[0].idx];return r||null}
function modelRange(){var B=computeBase();return [B.rows[0].idx,B.rows[B.rows.length-1].idx]}
function clampIdx(i){var r=modelRange();return Math.max(r[0],Math.min(r[1],i))}

function viewRange(first){
  var v=S.view||{},from=v.desde?ym(v.desde):first,to=v.hasta?ym(v.hasta):first+S.config.meses-1;
  from=Math.max(first,Math.min(from,first+59));to=Math.max(first,Math.min(to,first+59));
  if(to<from){var t=from;from=to;to=t}
  return [from,to];
}
function compute(){
  var B=computeBase(),all=B.rows,first=all[0].idx,rg=viewRange(first);
  var rows=all.slice(rg[0]-first,rg[1]-first+1),catSet={},ingTot={};
  rows.forEach(function(r){
    Object.keys(r.byCat).forEach(function(k){catSet[k]=1});
    Object.keys(r.ingBy).forEach(function(k){ingTot[k]=(ingTot[k]||0)+r.ingBy[k]});
  });
  var order=allCats('egreso');
  var cats=Object.keys(catSet).sort(function(a,b){
    var aa=isAh(a)?1:0,ab=isAh(b)?1:0;if(aa!==ab)return aa-ab;
    var ia=order.indexOf(a),ib=order.indexOf(b);if(ia<0)ia=99;if(ib<0)ib=99;return ia-ib||a.localeCompare(b);
  });
  var ingCats=Object.keys(ingTot).map(function(k){return {cat:k,total:ingTot[k]}}).sort(function(a,b){return b.total-a.total});
  return {all:all,rows:rows,cats:cats,ingCats:ingCats,debt:B.debt,lastIdx:B.lastIdx,first:first,from:rg[0],to:rg[1]};
}
function sumBy(rows,f){return rows.reduce(function(s,r){return s+f(r)},0)}

/* ---------- financiaciones (cuotas) ---------- */
/* Convención de la planilla: la cuota del mes cuenta como pagada. Cuota 2 de 3 → pagadas 2, pendientes 1. */
function finOf(it,ref){
  var s=ym(it.inicio),N=it.cuotas,fin=s+N-1,n=ref-s+1,pag=Math.max(0,Math.min(N,n)),pend=N-pag;
  var est=n<1?'futura':(n>N?'terminada':'activa');
  return {it:it,s:s,N:N,fin:fin,actual:est==='activa'?n:null,pag:pag,pend:pend,total:N*it.monto,pagado:pag*it.monto,saldo:pend*it.monto,cuotaMes:est==='activa'?it.monto:0,est:est};
}
/* «Tarjeta o entidad» de una financiación: la que se indicó; si no hay, se reconoce Préstamos (por categoría)
   y Mercado Pago (por categoría o descripción). Mercado Pago y los préstamos no son tarjetas, pero se pagan en
   cuotas y se filtran igual. */
var ENTIDADES=['Macro','Bancor','Mercado Pago','Préstamos'];
function sinAcentos(s){return normTxt(s).normalize('NFD').replace(/[̀-ͯ]/g,'')}
/* Nombre canónico si el texto es exactamente una de las entidades (sin importar mayúsculas, acentos ni singular/plural). */
function entCanon(s){
  var k=sinAcentos(s).replace(/ /g,'');if(k==='prestamo')k='prestamos';
  for(var n=0;n<ENTIDADES.length;n++)if(sinAcentos(ENTIDADES[n]).replace(/ /g,'')===k)return ENTIDADES[n];
  return '';
}
/* Entidad que menciona un texto libre (Macro, Bancor o Mercado Pago), aunque tenga más palabras. */
function entEn(s){
  var k=sinAcentos(s);
  if(/mercado ?pago/.test(k))return 'Mercado Pago';
  if(/\bbancor\b/.test(k))return 'Bancor';
  if(/\bmacro\b/.test(k))return 'Macro';
  return '';
}
function entidadDe(i){
  var t=String(i.tarjeta||'').trim();
  if(t)return entCanon(t)||t;
  var c=entCanon(i.cat);if(c)return c;
  return entEn(i.desc)==='Mercado Pago'?'Mercado Pago':'';
}
/* Pasa a categorías propias (Macro, Bancor, Mercado Pago) lo que estaba en «Tarjeta». Devuelve cuántos movimientos movió. */
function migrarEntidades(){
  var n=0;
  S.items.forEach(function(i){
    if(i.tipo!=='egreso'||isAh(i.cat)||!/tarjeta/i.test(i.cat))return;
    var e=entEn(i.tarjeta)||entEn(i.desc);
    if(!e)return;
    i.cat=e;n++;
  });
  var names=S.cats.egreso.map(function(c){return c.name}),at=names.length;
  names.forEach(function(nm,k){if(/tarjeta/i.test(nm)&&k<at)at=k});
  ['Macro','Bancor','Mercado Pago'].forEach(function(e){
    if(S.items.some(function(i){return i.tipo==='egreso'&&i.cat===e})&&!S.cats.egreso.some(function(c){return c.name===e})){S.cats.egreso.splice(at++,0,{name:e,fija:false,ahorro:false})}
  });
  S.cats.egreso=S.cats.egreso.filter(function(c){
    return !(/^tarjeta$/i.test(c.name)&&!S.items.some(function(i){return i.cat===c.name})&&!(S.presup.cats[c.name]>0));
  });
  return n;
}
/* Filtro: undefined/'' = todas, '__none' = las que no tienen tarjeta ni entidad, o el nombre elegido. */
function cardMatch(i,tarjeta){
  if(!tarjeta)return true;
  if(tarjeta==='__none')return !entidadDe(i);
  return normTxt(entidadDe(i))===normTxt(tarjeta);
}
/* Tarjetas que aparecen en las financiaciones, con cuántas tiene cada una. */
function tarjetasEnCuotas(){
  var o={},none=0,out=[];
  S.items.forEach(function(i){
    if(i.tipo!=='egreso'||!(i.cuotas>0)||isAh(i.cat))return;
    var n=entidadDe(i);
    if(!n){none++;return}
    var k=normTxt(n);if(!o[k])o[k]={name:n,n:0};o[k].n++;
  });
  Object.keys(o).forEach(function(k){out.push(o[k])});
  out.sort(function(a,b){return a.name.localeCompare(b.name)});
  return {cards:out,none:none};
}
function financiaciones(ref,tarjeta){
  if(ref==null)ref=NOW;
  return S.items.filter(function(i){return i.tipo==='egreso'&&i.cuotas>0&&!isAh(i.cat)&&cardMatch(i,tarjeta)}).map(function(i){return finOf(i,ref)})
    .sort(function(a,b){var o={activa:0,futura:1,terminada:2};return o[a.est]-o[b.est]||a.fin-b.fin});
}
function finResumen(ref,tarjeta){
  var list=financiaciones(ref,tarjeta).filter(function(f){return f.est!=='terminada'});
  var act=list.filter(function(f){return f.est==='activa'});
  return {n:list.length,activas:act.length,mes:sumBy(act,function(f){return f.cuotaMes}),saldo:sumBy(list,function(f){return f.saldo}),
    ultimo:list.reduce(function(m,f){return Math.max(m,f.fin)},-1),list:list};
}

/* ---------- vencimientos ---------- */
function dueDate(idx,dia){return dia>0?new Date(Math.floor(idx/12),idx%12,Math.min(dia,dim(idx))):null}
function dueState(done,diff){return done?'pagado':(diff<0?'vencido':(diff<=7?'proximo':'ok'))}
/* Líneas de un mes con día de vencimiento, ordenadas por día. */
function monthDue(idx){
  var r=rowAt(idx),t0=today0(),out=[];
  if(!r)return out;
  r.egr.concat(r.ing).forEach(function(x){
    if(!(x.dia>0))return;
    var dt=dueDate(idx,x.dia),diff=Math.round((dt-t0)/864e5);
    out.push({x:x,dt:dt,dia:Math.min(x.dia,dim(idx)),diff:diff,tipo:x.it.tipo,state:x.it.tipo==='egreso'?dueState(x.done,diff):(x.done?'pagado':'cobro')});
  });
  return out.sort(function(a,b){return a.dia-b.dia});
}
/* Egresos sin confirmar que vencen en los próximos `days` días (o ya vencieron este mes o el anterior). */
function upcoming(days){
  var out=[];
  [NOW-1,NOW,NOW+1].forEach(function(idx){
    monthDue(idx).forEach(function(d){
      if(d.tipo!=='egreso'||d.x.done)return;
      if(d.diff<0&&idx<NOW-1)return;
      if(d.diff<=days)out.push(d);
    });
  });
  return out.sort(function(a,b){return a.dt-b.dt});
}

/* ---------- presupuesto ---------- */
function budgetFor(r){
  var P=S.presup,lim=P.cats||{},names={},rows=[];
  Object.keys(r.byCat).forEach(function(k){if(!isAh(k))names[k]=1});
  Object.keys(lim).forEach(function(k){if(lim[k]>0)names[k]=1});
  Object.keys(names).forEach(function(k){
    var limit=lim[k]>0?lim[k]:0,plan=r.byCat[k]||0,real=r.byCatR[k]||0,pct=limit>0?real/limit:null;
    rows.push({cat:k,limit:limit,plan:plan,real:real,pct:pct,left:limit>0?limit-real:null,state:pct==null?'sin':(pct>1?'over':(pct>=.8?'warn':'ok'))});
  });
  rows.sort(function(a,b){return (b.pct==null?-1:b.pct)-(a.pct==null?-1:a.pct)||b.real-a.real});
  var g=P.global>0?P.global:0,gp=g>0?r.gasR/g:null;
  return {rows:rows,global:{limit:g,plan:r.gas,real:r.gasR,pct:gp,left:g>0?g-r.gasR:null,state:gp==null?'sin':(gp>1?'over':(gp>=.8?'warn':'ok'))}};
}

/* ---------- ahorros: saldo de cada ahorro y retiros ---------- */
/* Saldo de un ahorro (categoría de ahorro) hasta el mes idx: saldo inicial + aportes − retiros.
   Un aporte cuenta si está confirmado (con su monto real) o si es de un mes futuro (planificado);
   un aporte vencido y sin confirmar todavía no cuenta. Con all=true cuenta también esos (proyección). */
function ahorroSaldoAt(c,idx,all){
  var B=computeBase(),start=B.rows[0].idx,s=+c.ini||0;
  B.rows.forEach(function(r){
    if(r.idx>idx)return;
    r.egr.forEach(function(x){
      if(x.it.cat!==c.name)return;
      if(x.done)s+=x.real;else if(all||r.idx>NOW)s+=x.monto;
    });
  });
  (S.retiros||[]).forEach(function(t){var i=ym(t.mes);if(t.cat===c.name&&i>=start&&i<=idx)s-=t.monto});
  return s;
}
function retirosDe(name){
  var start=computeBase().rows[0].idx;
  return (S.retiros||[]).filter(function(t){return t.cat===name&&ym(t.mes)>=start}).sort(function(a,b){return ym(a.mes)-ym(b.mes)});
}
/* Un registro por ahorro con lo que hay hoy, lo retirado y lo proyectado; más lo que no está asignado a ningún ahorro. */
function ahorroPots(){
  var B=computeBase(),end=B.rows[B.rows.length-1].idx,pots=[],sumIni=0,hoyTot=0,proyTot=0,retTot=0;
  S.cats.egreso.filter(function(c){return c.ahorro}).forEach(function(c){
    var rets=retirosDe(c.name),retHoy=0,retAll=0,aport=0,n=0;
    rets.forEach(function(t){retAll+=t.monto;if(ym(t.mes)<=NOW)retHoy+=t.monto});
    B.rows.forEach(function(r){r.egr.forEach(function(x){if(x.it.cat===c.name){n++;if(x.done&&r.idx<=NOW)aport+=x.real}})});
    var p={cat:c,name:c.name,ini:+c.ini||0,aport:aport,n:n,rets:rets,retHoy:retHoy,retAll:retAll,hoy:ahorroSaldoAt(c,NOW,false),proy:ahorroSaldoAt(c,end,true)};
    sumIni+=p.ini;hoyTot+=p.hoy;proyTot+=p.proy;retTot+=retAll;pots.push(p);
  });
  var sin=S.config.ahorro-sumIni;
  return {pots:pots,sinAsignar:sin,hoyTotal:hoyTot+sin,proyTotal:proyTot+sin,retTotal:retTot,end:end};
}

/* ---------- colchón de emergencia ---------- */
/* Cuántos meses de gastos esenciales querés tener guardados, contra lo que tenés hoy en los ahorros que elegís. */
var CO_BASES={
  real3:{label:'Lo que gasté los últimos 3 meses (real)',from:-2,to:0,real:true},
  plan3:{label:'Lo que tengo planificado este mes y los 2 siguientes',from:0,to:2,real:false},
  plan12:{label:'Lo que tengo planificado en los próximos 12 meses',from:0,to:11,real:false}
};
function colchonNorm(o){
  o=o&&typeof o==='object'?o:{};
  var m=parseInt(o.meses,10),pz=parseInt(o.plazo,10);
  return {
    meses:m>=1&&m<=24?m:6,
    base:CO_BASES[o.base]?o.base:'plan3',
    cats:Array.isArray(o.cats)?o.cats.map(String):null,
    extra:+o.extra>0?+o.extra:0,
    aporte:+o.aporte>0?+o.aporte:0,
    plazo:pz>=1&&pz<=120?pz:12,
    ingreso:o.ingreso==='variable'?'variable':'estable'
  };
}
/* Categorías de egreso (sin ahorros) que se proponen como esenciales: las fijas y las de pago en cuotas a entidades; si no hay, todas. */
function colchonCatsDef(){
  var all=S.cats.egreso.filter(function(c){return !c.ahorro}),def=all.filter(function(c){return c.fija||entCanon(c.name)});
  return (def.length?def:all).map(function(c){return c.name});
}
/* Gasto esencial por mes: promedio de las categorías elegidas en el período de la base, más un extra fijo. */
function colchonGastos(cfg){
  cfg=colchonNorm(cfg||S.colchon);
  var B=computeBase(),rg=modelRange(),b=CO_BASES[cfg.base];
  var from=Math.max(rg[0],NOW+b.from),to=Math.min(rg[1],NOW+b.to);
  if(to<from){from=to=clampIdx(NOW)}
  var n=to-from+1,names=S.cats.egreso.filter(function(c){return !c.ahorro}).map(function(c){return c.name});
  var sel=cfg.cats?names.filter(function(x){return cfg.cats.indexOf(x)>-1}):colchonCatsDef(),sums={};
  names.forEach(function(x){sums[x]=0});
  B.rows.forEach(function(r){
    if(r.idx<from||r.idx>to)return;
    var src=b.real?r.byCatR:r.byCat;
    names.forEach(function(x){sums[x]+=src[x]||0});
  });
  var cats=names.map(function(x){return {name:x,monto:sums[x]/n,on:sel.indexOf(x)>-1}});
  var sub=cats.reduce(function(s,c){return s+(c.on?c.monto:0)},0);
  return {from:from,to:to,n:n,cats:cats,sub:sub,extra:cfg.extra,total:sub+cfg.extra};
}
/* El colchón se arma solo con una categoría de ahorro propia («Colchón de emergencia»): los demás ahorros no cuentan. */
var COLCHON_CAT='Colchón de emergencia';
function colchonEsNombre(name){var k=sinAcentos(name).replace(/ /g,'');return k==='colchondeemergencia'||k==='colchon'||k==='fondodeemergencia'}
function colchonCat(){return S.cats.egreso.filter(function(c){return c.ahorro&&colchonEsNombre(c.name)})[0]||null}
/* Crea la categoría de ahorro del colchón (o, si existe una con ese nombre que no era de ahorro, la pasa a ahorro). */
function colchonCrearCat(){
  var c=colchonCat();if(c)return c;
  c=S.cats.egreso.filter(function(x){return colchonEsNombre(x.name)})[0];
  if(c)c.ahorro=true;else{c={name:COLCHON_CAT,fija:false,ahorro:true,ini:0};S.cats.egreso.push(c)}
  invalidate();return c;
}
function colchon(cfg){
  cfg=colchonNorm(cfg||S.colchon);
  var g=colchonGastos(cfg),mensual=g.total,meta=mensual*cfg.meses;
  var cat=colchonCat(),pot=null;
  if(cat)ahorroPots().pots.forEach(function(p){if(p.cat===cat)pot=p});
  var have=Math.max(0,pot?pot.hoy:0);
  /* Aporte que ya tenés planificado al colchón, por mes, en los próximos 12 meses. */
  var rg=modelRange(),aEnd=Math.min(rg[1],NOW+12),aN=Math.max(0,aEnd-NOW),plan=0;
  if(cat)computeBase().rows.forEach(function(r){
    if(r.idx<=NOW||r.idx>aEnd)return;
    r.egr.forEach(function(x){if(x.it.cat===cat.name)plan+=x.monto});
  });
  var aporteAuto=aN>0?plan/aN:0,aporte=cfg.aporte>0?cfg.aporte:aporteAuto;
  var cubre=mensual>0?have/mensual:null,falta=Math.max(0,meta-have);
  var llegaEn=falta<=0.5?0:(aporte>0?Math.ceil(falta/aporte):null);
  var estado=mensual<=0?'sin-datos':(cubre<1?'sin':(cubre<cfg.meses/2?'inicio':(cubre<cfg.meses?'camino':'listo')));
  var escen=[3,6,9,12].map(function(m){
    var mt=mensual*m,f=Math.max(0,mt-have);
    return {meses:m,meta:mt,falta:f,mensual:f/cfg.plazo,ok:f<=0.5};
  });
  return {cfg:cfg,g:g,mensual:mensual,meta:meta,cat:cat,pot:pot,have:have,cubre:cubre,falta:falta,pct:meta>0?Math.min(1,have/meta):0,
    aporteAuto:aporteAuto,aporte:aporte,aporteManual:cfg.aporte>0,llegaEn:llegaEn,llegaIdx:llegaEn==null?null:NOW+llegaEn,
    necesario:falta/cfg.plazo,estado:estado,esc:escen};
}

/* ---------- metas de ahorro ---------- */
/* Aportes de una meta por mes: los cargados a mano más lo confirmado en la categoría de ahorro vinculada, menos lo retirado de ese ahorro. */
function goalDeposits(m){
  var dep={};
  (m.aportes||[]).forEach(function(a){var i=ym(a.fecha);dep[i]=(dep[i]||0)+a.monto});
  if(m.cat){
    computeBase().rows.forEach(function(r){r.egr.forEach(function(x){if(x.done&&x.it.cat===m.cat)dep[r.idx]=(dep[r.idx]||0)+x.real})});
    (S.retiros||[]).forEach(function(t){var i=ym(t.mes);if(t.cat===m.cat&&i<=NOW)dep[i]=(dep[i]||0)-t.monto});
  }
  return dep;
}
function goalInfo(m){
  var dep=goalDeposits(m),keys=Object.keys(dep).map(Number).sort(function(a,b){return a-b});
  var tot=keys.reduce(function(s,k){return s+dep[k]},0),have=(m.acum||0)+tot,rem=Math.max(0,m.monto-have);
  var mensual=m.mensual>0?m.mensual:0,auto=false;
  if(!mensual&&keys.length){var span=Math.max(NOW,keys[keys.length-1])-keys[0]+1;mensual=tot/span;auto=true}
  var fi=ym(m.fecha),est=rem<=0?null:(mensual>0?NOW+Math.ceil(rem/mensual):null);
  var left=fi-NOW,need=rem<=0?0:(left>0?rem/left:rem);
  var state=rem<=0?'lograda':(est==null?'sin-ritmo':(est<=fi?'encamino':'atrasada'));
  return {have:have,rem:rem,pct:m.monto>0?have/m.monto:0,mensual:mensual,auto:auto,est:est,need:need,state:state,dep:dep,keys:keys,tot:tot,fi:fi};
}
/* Serie para el gráfico de evolución: acumulado real y proyección al ritmo mensual. */
function goalSeries(m){
  var g=goalInfo(m),start=Math.min(g.keys.length?g.keys[0]:NOW,NOW-2),end=Math.max(g.fi,g.est||0,NOW+2);
  end=Math.min(end,start+59);
  var rows=[],cum=m.acum||0;
  for(var i=start;i<=end;i++){
    if(i<=NOW)cum+=g.dep[i]||0;
    rows.push({idx:i,real:i<=NOW?cum:null,proy:i>=NOW?g.have+g.mensual*(i-NOW):null,meta:m.monto});
  }
  return rows;
}
