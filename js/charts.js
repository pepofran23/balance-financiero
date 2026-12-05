/* Balance financiero · gráficos SVG propios (sin librerías). Los colores salen de variables CSS. */
'use strict';

var PALETTE=['var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)','var(--c7)','var(--c8)'];
function niceMax(v){if(v<=0)return 1;var e=Math.pow(10,Math.floor(Math.log10(v))),f=v/e;var n=f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10;return n*e}
function legendHtml(series){return '<div class="legend">'+series.map(function(s){return '<span><i style="background:'+s.color+'"></i>'+esc(s.label)+'</span>'}).join('')+'</div>'}

/* Barras agrupadas. series: [{label,color,get(row)}] */
function bars(rows,series,aria,opt){
  opt=opt||{};
  var W=640,H=opt.h||240,L=54,R=8,T=10,B=26,iw=W-L-R,ih=H-T-B;
  var max=niceMax(Math.max.apply(null,rows.map(function(r){return Math.max.apply(null,series.map(function(s){return s.get(r)||0}))}).concat([1])));
  var n=series.length,gw=iw/rows.length,bw=Math.max(2,Math.min(n>1?13:22,gw*(n>1?.38:.55))),step=Math.ceil(rows.length/9),s='';
  for(var t=0;t<=4;t++){var y=T+ih-ih*t/4;s+='<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(L-6)+'" y="'+(y+3.5)+'" text-anchor="end">'+compact(max*t/4)+'</text>'}
  rows.forEach(function(r,i){
    var cx=L+gw*i+gw/2,x0=cx-(n*bw+(n-1)*2)/2;
    series.forEach(function(se,k){
      var v=se.get(r)||0,h=ih*v/max;
      s+='<rect class="bar-r" x="'+(x0+k*(bw+2))+'" y="'+(T+ih-h)+'" width="'+bw+'" height="'+h+'" rx="2.5" fill="'+se.color+'"><title>'+esc(labL(r.idx))+' · '+esc(se.label)+' '+money(v)+'</title></rect>';
    });
    if(i%step===0)s+='<text x="'+cx+'" y="'+(H-8)+'" text-anchor="middle">'+lab(r.idx)+'</text>';
    if(opt.mark===r.idx)s+='<rect x="'+(cx-gw/2)+'" y="'+T+'" width="'+gw+'" height="'+ih+'" fill="var(--accent)" opacity=".07"/>';
  });
  return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(aria||'Gráfico de barras')+'">'+s+'</svg>';
}
function barChart(rows,mark){
  return bars(rows,[{label:'Ingresos',color:'var(--bar-in)',get:function(r){return r.ingTot}},{label:'Egresos',color:'var(--bar-out)',get:function(r){return r.egr$}}],'Ingresos y egresos por mes',{mark:mark});
}
function lineChart(rows){
  var W=640,H=240,L=54,R=44,T=14,B=26,iw=W-L-R,ih=H-T-B;
  var vals=rows.map(function(r){return r.acc}),mx=Math.max.apply(null,vals),mn=Math.min.apply(null,vals);
  S.metas.forEach(function(m){var i=ym(m.fecha)-rows[0].idx;if(i>=0&&i<rows.length)mx=Math.max(mx,m.monto)});
  var hi=niceMax(Math.max(mx,1)),lo=mn<0?-niceMax(-mn):0,span=hi-lo;
  function X(i){return L+(rows.length===1?iw/2:iw*i/(rows.length-1))}
  function Y(v){return T+ih-ih*(v-lo)/span}
  var s='',step=Math.ceil(rows.length/9);
  for(var t=0;t<=4;t++){var v=lo+span*t/4,y=Y(v);s+='<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(L-6)+'" y="'+(y+3.5)+'" text-anchor="end">'+compact(v)+'</text>'}
  var pts=rows.map(function(r,i){return X(i).toFixed(1)+','+Y(r.acc).toFixed(1)}).join(' ');
  var base=Y(Math.max(lo,0));
  s+='<polygon points="'+X(0)+','+base+' '+pts+' '+X(rows.length-1)+','+base+'" fill="var(--pos)" opacity=".1"/>';
  s+='<polyline class="line-r" points="'+pts+'" fill="none" stroke="var(--pos)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
  rows.forEach(function(r,i){
    if(i%step===0)s+='<text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle">'+lab(r.idx)+'</text>';
    s+='<circle cx="'+X(i)+'" cy="'+Y(r.acc)+'" r="8" fill="transparent"><title>'+esc(labL(r.idx))+' · ahorro '+money(r.acc)+'</title></circle>';
  });
  var last=rows[rows.length-1];
  s+='<circle cx="'+X(rows.length-1)+'" cy="'+Y(last.acc)+'" r="4" fill="var(--pos)"/>';
  s+='<text x="'+(X(rows.length-1)+7)+'" y="'+(Y(last.acc)+3.5)+'" style="fill:var(--ink);font-weight:600">'+compact(last.acc)+'</text>';
  S.metas.forEach(function(m){
    var i=ym(m.fecha)-rows[0].idx;if(i<0||i>=rows.length)return;
    var ok=rows[i].acc>=m.monto,x=X(i),y=Y(m.monto),col=ok?'var(--pos)':'var(--neg)';
    s+='<path d="M'+x+' '+(y-6)+' L'+(x+6)+' '+y+' L'+x+' '+(y+6)+' L'+(x-6)+' '+y+'Z" fill="'+col+'"><title>Meta '+esc(m.nombre)+' · '+money(m.monto)+'</title></path>';
    s+='<text x="'+x+'" y="'+(y-10)+'" text-anchor="middle" style="fill:'+col+';font-weight:600">'+esc(m.nombre)+'</text>';
  });
  return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Ahorro acumulado por mes">'+s+'</svg>';
}
/* series: [{label,color,dash,get(r)->número o null}] */
function multiLine(rows,series,aria){
  var W=640,H=240,L=54,R=48,T=14,B=26,iw=W-L-R,ih=H-T-B,vals=[];
  series.forEach(function(s){rows.forEach(function(r){var v=s.get(r);if(v!=null)vals.push(v)})});
  var mx=Math.max.apply(null,vals.concat([1])),mn=Math.min.apply(null,vals.concat([0]));
  var hi=niceMax(mx),lo=mn<0?-niceMax(-mn):0,span=(hi-lo)||1;
  function X(i){return L+(rows.length===1?iw/2:iw*i/(rows.length-1))}
  function Y(v){return T+ih-ih*(v-lo)/span}
  var s='',step=Math.ceil(rows.length/9),t;
  for(t=0;t<=4;t++){var v=lo+span*t/4,y=Y(v);s+='<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(L-6)+'" y="'+(y+3.5)+'" text-anchor="end">'+compact(v)+'</text>'}
  rows.forEach(function(r,i){if(i%step===0)s+='<text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle">'+lab(r.idx)+'</text>'});
  var ends=[];
  series.forEach(function(se){
    var d='',pen=false,lastI=-1;
    rows.forEach(function(r,i){
      var v=se.get(r);
      if(v==null){pen=false;return}
      d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)+' ';pen=true;lastI=i;
      s+='<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="7" fill="transparent"><title>'+esc(se.label)+' · '+esc(labL(r.idx))+' · '+money(v)+'</title></circle>';
    });
    if(d)s+='<path class="line-r" d="'+d+'" fill="none" stroke="'+se.color+'" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"'+(se.dash?' stroke-dasharray="'+se.dash+'"':'')+'/>';
    if(lastI>=0&&!se.noEnd)ends.push({i:lastI,v:se.get(rows[lastI]),color:se.color});
  });
  var prevY=null;
  ends.forEach(function(e){
    var y=Y(e.v),ty=y+3.5;
    if(prevY!==null&&Math.abs(ty-prevY)<12)ty=prevY+12;
    prevY=ty;
    s+='<circle cx="'+X(e.i)+'" cy="'+y+'" r="4" fill="'+e.color+'"/><text x="'+(X(e.i)+7)+'" y="'+ty+'" style="fill:var(--ink);font-weight:600">'+compact(e.v)+'</text>';
  });
  return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(aria)+'">'+s+'</svg>';
}
/* Anillo. parts: [{label,value,color}] (se ignoran valores ≤ 0). */
function donut(parts,centerTop,centerSub){
  parts=parts.filter(function(p){return p.value>0});
  var tot=sumBy(parts,function(p){return p.value}),R=62,C=2*Math.PI*R,off=0,s='';
  if(!tot)return '<svg class="donut" viewBox="0 0 180 180" role="img" aria-label="Sin datos"><circle cx="90" cy="90" r="'+R+'" fill="none" stroke="var(--line)" stroke-width="20"/><text x="90" y="95" text-anchor="middle" class="dn-sub">Sin datos</text></svg>';
  parts.forEach(function(p){
    var len=C*p.value/tot;
    s+='<circle class="dn-seg" cx="90" cy="90" r="'+R+'" fill="none" stroke="'+p.color+'" stroke-width="20" stroke-dasharray="'+Math.max(0,len-1.5).toFixed(2)+' '+(C-Math.max(0,len-1.5)).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 90 90)"><title>'+esc(p.label)+' · '+money(p.value)+' ('+Math.round(p.value/tot*100)+'%)</title></circle>';
    off+=len;
  });
  s+='<text x="90" y="88" text-anchor="middle" class="dn-top">'+esc(centerTop||'')+'</text><text x="90" y="106" text-anchor="middle" class="dn-sub">'+esc(centerSub||'')+'</text>';
  return '<svg class="donut" viewBox="0 0 180 180" role="img" aria-label="Distribución">'+s+'</svg>';
}
/* Barra de progreso. state: ok | warn | over | pos */
function progress(pct,state){
  var w=Math.max(0,Math.min(100,(pct||0)*100));
  return '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(w)+'"><i class="'+(state||'')+'" style="width:'+w.toFixed(1)+'%"></i></div>';
}
