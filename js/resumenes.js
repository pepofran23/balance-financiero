/* Balance financiero · lectura de resúmenes de tarjeta (PDF).
   Todo ocurre en este navegador: el PDF se lee con pdf.js (vendor/pdfjs, carga diferida) y no se sube a ningún lado.
   Este archivo es solo la lectura e interpretación (sin DOM salvo la carga del script): pdfLines, parseResumen, buildRows.
   La pantalla de revisión y carga está en resumenes-ui.js. */
'use strict';

/* ---------- 1a. extracción de texto con posiciones ---------- */
var PDFJS_SRC='vendor/pdfjs/pdf.min.js',PDFJS_WORKER='vendor/pdfjs/pdf.worker.min.js',_pdfP=null;
function pdfLoad(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  if(_pdfP)return _pdfP;
  _pdfP=new Promise(function(res,rej){
    var s=document.createElement('script');s.src=PDFJS_SRC;
    s.onload=function(){try{window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER;res(window.pdfjsLib)}catch(e){_pdfP=null;rej(e)}};
    s.onerror=function(){_pdfP=null;rej(new Error('No se pudo cargar el lector de PDF. Revisá tu conexión y probá de nuevo.'))};
    document.head.appendChild(s);
  });
  return _pdfP;
}
/* items de pdf.js → líneas [{text, items:[{s,x,r}]}] ordenadas de arriba hacia abajo */
function groupLines(items){
  var its=items.filter(function(i){return i&&typeof i.str==='string'&&i.str.trim()!==''}).map(function(i){
    return {s:i.str,x:i.transform[4],y:i.transform[5],r:i.transform[4]+(i.width||0)};
  });
  its.sort(function(a,b){return b.y-a.y||a.x-b.x});
  var lines=[];
  its.forEach(function(it){
    var L=lines[lines.length-1];
    if(L&&Math.abs(L.y-it.y)<=2)L.items.push(it);else lines.push({y:it.y,items:[it]});
  });
  return lines.map(function(L){
    L.items.sort(function(a,b){return a.x-b.x});
    var t='',prev=null;
    L.items.forEach(function(it){
      if(prev&&it.x-prev.r>1.0&&!/\s$/.test(t)&&!/^\s/.test(it.s))t+=' ';
      t+=it.s;prev=it;
    });
    return {text:t.replace(/\s+/g,' ').trim(),items:L.items};
  });
}
function pdfLines(buf){
  return pdfLoad().then(function(lib){
    var task=lib.getDocument({data:new Uint8Array(buf)});
    task.onPassword=function(update,reason){
      var pw=window.prompt(reason===2?'La clave no es correcta. Probá de nuevo:':'Este PDF está protegido. Escribí su clave (muchos bancos usan el DNI):');
      if(pw)update(pw);else task.destroy();
    };
    return task.promise;
  }).then(function(doc){
    var acc=[],p=1;
    function next(){
      if(p>doc.numPages)return Promise.resolve(acc);
      return doc.getPage(p++).then(function(pg){return pg.getTextContent()}).then(function(tc){acc=acc.concat(groupLines(tc.items));return next()});
    }
    return next();
  });
}
/* Para pruebas sin PDF: arma líneas desde texto plano (sin posiciones). */
function linesFromText(txt){
  return String(txt).split(/\r?\n/).map(function(s){s=s.replace(/\s+/g,' ').trim();return {text:s,items:[{s:s,x:null,r:null}]}}).filter(function(l){return l.text});
}

/* ---------- 1b. interpretación ---------- */
var MON_ES={ene:0,feb:1,mar:2,abr:3,may:4,jun:5,jul:6,ago:7,sep:8,set:8,oct:9,nov:10,dic:11};
function monEs(s){var k=String(s||'').toLowerCase().slice(0,3);return MON_ES.hasOwnProperty(k)?MON_ES[k]:-1}
function fullYear(y){y=+y;return y<100?2000+y:y}
function moneyRe(){return /(^|[^\d.,])(-?\d+(?:\.\d{3})*,\d{2}-?)(?![\d,])/g}
function moneyVal(s){var neg=/^-|-$/.test(s),v=parseFloat(String(s).replace(/[-.]/g,'').replace(',','.'));return neg?-v:v}
/* montos de una línea, con el borde derecho aproximado de cada uno (si hay posiciones) */
function moneyTokens(L){
  var out=[];
  L.items.forEach(function(it){
    var re=moneyRe(),m,len=Math.max(1,it.s.length),cw=it.x!=null&&it.r!=null?(it.r-it.x)/len:null;
    while((m=re.exec(it.s))){
      var raw=m[2],end=m.index+m[1].length+raw.length;
      out.push({raw:raw,v:moneyVal(raw),r:cw!=null?it.x+end*cw:null});
    }
  });
  return out;
}
function findAnchors(lines){
  for(var i=0;i<lines.length;i++){
    var l=lines[i];if(!/FECHA/i.test(l.text))continue;
    var P=null,D=null;
    l.items.forEach(function(it){var t=it.s.trim().toUpperCase();if(t==='PESOS')P=it;else if(/^D[ÓO]LARES$/.test(t))D=it});
    if(P&&D&&P.r!=null&&D.r!=null)return {p:P.r,d:D.r};
  }
  return null;
}
function colOf(r,a){
  var gap=Math.max(1,a.d-a.p),mid=(a.p+a.d)/2;
  if(r>=mid&&r<=a.d+gap*0.9)return 'd';
  if(r<mid&&r>=a.p-gap*0.75)return 'p';
  return 'x';
}
/* → {p: monto en pesos | null, d: monto en dólares | null} */
function pickAmounts(tok,anc){
  if(!tok.length)return {p:null,d:null};
  if(anc&&tok.every(function(t){return t.r!=null})){
    var p=null,d=null;
    tok.forEach(function(t){var c=colOf(t.r,anc);if(c==='p'&&p==null)p=t.v;else if(c==='d'&&d==null)d=t.v});
    return {p:p,d:d};
  }
  var vs=tok.map(function(t){return t.v});
  if(vs.length>=2&&vs[vs.length-1]===0)return {p:vs[vs.length-2],d:0};
  return {p:vs[vs.length-1],d:null};
}
function cleanDesc(s,cu){
  s=String(s);if(cu)s=s.replace(cu[0],' ');
  s=s.replace(moneyRe(),'$1 ').replace(/\$/g,' ').replace(/\(\s*\)/g,' ').replace(/(^|\s)%(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
  return s.slice(0,80);
}
function dateEs(d,mon,yy){var m=monEs(mon);return m<0?null:{y:fullYear(yy),m:m,d:+d}}
function dIdx(f){return f.y*12+f.m}

/* lines → resumen interpretado. No toca el estado de la app. */
function parseResumen(lines){
  var R={ok:false,errs:[],banco:'',marca:'',ult4:'',cierre:null,vto:null,saldo:null,pagoMin:null,aVencer:[],consumos:[],cargos:[],creditos:[],usd:[],totalConsumos:null,checks:{}};
  var T=lines.map(function(l){return l.text}).join('\n'),m,i;
  if(/BANCOR|PROVINCIA DE C[OÓ]RDOBA|CORDOBESA/i.test(T))R.banco='Bancor';
  else if(/MACRO/i.test(T))R.banco='Macro';
  if(/\bVISA\b/i.test(T))R.marca='Visa';
  else if(/MASTERCARD|MASTER CARD|\bMC\d{4}\b/i.test(T))R.marca='Mastercard';
  else if(/AMERICAN EXPRESS|AMEX/i.test(T))R.marca='American Express';
  if((m=/Tarjeta\s+(\d{4})\s+Total\s+Consumos/i.exec(T)))R.ult4=m[1];
  /* fechas y totales de la cabecera */
  if((m=/CIERRE\s+ACTUAL:?\s*(\d{1,2})\s+([A-Za-zÁÉÍÓÚáéíóú]{3,10})\s+(\d{2,4})/i.exec(T)))R.cierre=dateEs(m[1],m[2],m[3]);
  var vi=T.search(/VENCIMIENTO/i),seg=vi>=0?T.slice(vi):T;
  m=/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2})\s+(-?\d[\d.]*,\d{2})\s+(-,--|-?\d[\d.]*,\d{2})\s+(-?\d[\d.]*,\d{2})/.exec(seg)||/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2})\s+(-?\d[\d.]*,\d{2})\s+(-,--|-?\d[\d.]*,\d{2})\s+(-?\d[\d.]*,\d{2})/.exec(T);
  if(m){R.vto=dateEs(m[1],m[2],m[3]);R.saldo=moneyVal(m[4]);R.pagoMin=moneyVal(m[6])}
  for(i=0;i<lines.length;i++){
    var tx=lines[i].text,tk;
    if(/^SALDO\s+ACTUAL/i.test(tx)&&(tk=moneyTokens(lines[i])).length){R.saldo=tk[0].v}
    else if(/^PAGO\s+M[IÍ]NIMO\b/i.test(tx)&&(tk=moneyTokens(lines[i])).length){R.pagoMin=tk[0].v}
  }
  /* «Cuotas a vencer»: lo que el banco proyecta para los próximos cierres */
  var ci=-1;
  lines.forEach(function(l,k){if(ci<0&&/Cuotas\s+a\s+vencer/i.test(l.text))ci=k});
  if(ci>=0){
    var blob='';
    for(i=ci;i<Math.min(lines.length,ci+5);i++){if(/FECHA\s+COMPROBANTE/i.test(lines[i].text))break;blob+=' '+lines[i].text}
    var ms=[],am=[],re=/([A-Za-zéÉ]{3,10})\/(\d{2})\b/g,x;
    while((x=re.exec(blob))){if(monEs(x[1])>=0)ms.push(fullYear(x[2])*12+monEs(x[1]))}
    re=/\$(\d+(?:\.\d{3})*,\d{2})/g;
    while((x=re.exec(blob)))am.push(moneyVal(x[1]));
    if(ms.length&&ms.length===am.length)R.aVencer=ms.map(function(k,j){return {idx:k,monto:am[j]}});
  }
  /* detalle de movimientos */
  var start=0;
  lines.forEach(function(l,k){if(!start&&/FECHA\s+COMPROBANTE/i.test(l.text))start=k+1});
  var anc=findAnchors(lines);
  for(i=start;i<lines.length;i++){
    var L=lines[i],t=L.text;
    if(/^SALDO\s+ACTUAL/i.test(t))break;
    if(/Total\s+Consumos/i.test(t)){var a0=pickAmounts(moneyTokens(L),anc);if(a0.p!=null)R.totalConsumos=(R.totalConsumos||0)+a0.p;continue}
    var dm=/^(\d{2})\.(\d{2})\.(\d{2})\s+(.+)$/.exec(t);if(!dm)continue;
    var fecha={y:fullYear(dm[3]),m:+dm[2]-1,d:+dm[1]},rest=dm[4],tok=moneyTokens(L),am2=pickAmounts(tok,anc);
    if(/^(SU\s+PAGO|PAGO\b|TRANSFERENCIA|SALDO\b)/i.test(rest))continue; // pagos y movimientos del saldo anterior
    var cm=/^(\d{3,9}[A-Z]?\*?)\s+(.*)$/.exec(rest);
    if(cm){
      var body=cm[2],cu=/(?:\bC\.|\bCuota\s+|\bCta\.?\s*)(\d{1,3})\s*\/\s*(\d{1,3})/i.exec(body),desc=cleanDesc(body,cu);
      var isUsd=/\bUSD\b|U\$S/i.test(body);
      if(am2.p==null||(isUsd&&!anc)){R.usd.push({fecha:fecha,desc:desc.replace(/\bUSD\b/ig,'').trim(),usd:am2.d!=null?am2.d:(tok.length?tok[tok.length-1].v:0)});continue}
      if(am2.p<0){R.creditos.push({fecha:fecha,desc:desc,monto:-am2.p});continue}
      var k=cu?+cu[1]:0,n=cu?+cu[2]:0;
      if(cu&&!(k>=1&&n>=k&&n<=360)){k=0;n=0}
      R.consumos.push({fecha:fecha,comp:cm[1],desc:desc||'Consumo',k:k,n:n,monto:am2.p});
    }else{
      if(am2.p==null)continue;
      if(am2.p<0){R.creditos.push({fecha:fecha,desc:cleanDesc(rest),monto:-am2.p});continue}
      R.cargos.push({fecha:fecha,desc:cleanDesc(rest)||'Cargo',monto:am2.p});
    }
  }
  /* controles */
  var sumC=R.consumos.reduce(function(s,c){return s+c.monto},0);
  if(R.totalConsumos!=null)R.checks.total={suma:sumC,resumen:R.totalConsumos,ok:Math.abs(sumC-R.totalConsumos)<0.06};
  if(R.aVencer.length){
    var esp=R.consumos.filter(function(c){return c.n>0&&c.k<c.n}).reduce(function(s,c){return s+c.monto},0),nx=R.aVencer[0].monto;
    R.checks.cuotas={esperado:esp,resumen:nx,ok:Math.abs(esp-nx)<=Math.max(0.5,nx*0.002)};
  }
  if(!R.vto)R.errs.push('No encontré la fecha de vencimiento.');
  if(R.saldo==null)R.errs.push('No encontré el saldo del resumen.');
  if(!R.consumos.length&&!R.cargos.length)R.errs.push('No encontré movimientos en el detalle.');
  R.ok=!R.errs.length;
  return R;
}

/* ---------- 1c. propuesta de movimientos ---------- */
function round2(x){return Math.round(x*100)/100}
function payIdxOf(R,mes){var f=(mes==='cierre'&&R.cierre)?R.cierre:R.vto;return dIdx(f)}
/* Una fila por consumo (o una sola con el total). La cuota k/n que figura en el mes de pago P empezó en P−(k−1). */
function buildRows(R,o){
  var P=payIdxOf(R,o.mes),rows=[];
  if(o.modo==='total'){
    rows.push({kind:'total',desc:'Resumen '+(o.tarjeta||'tarjeta')+' · '+labC(P),cat:o.catDef,inicio:idxToYm(P),monto:round2(R.saldo),cuotas:1,k:0,n:0,dia:R.vto?R.vto.d:0});
    return rows;
  }
  R.consumos.forEach(function(c,j){
    var rec=c.n>0;
    rows.push({kind:rec?'cuota':'unico',j:j,fecha:c.fecha,desc:c.desc,cat:null,inicio:idxToYm(rec?P-(c.k-1):P),monto:round2(c.monto),cuotas:rec?c.n:1,k:c.k,n:c.n});
  });
  if(R.cargos.length){
    var tot=R.cargos.reduce(function(s,c){return s+c.monto},0);
    rows.push({kind:'cargo',desc:'Impuestos e intereses · '+(o.tarjeta||'tarjeta')+' · '+labC(P),cat:o.catCargo,inicio:idxToYm(P),monto:round2(tot),cuotas:1,k:0,n:0,partes:R.cargos});
  }
  return rows;
}
