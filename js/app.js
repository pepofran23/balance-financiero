/* Balance financiero · navegación, eventos y arranque. Se carga al final. */
'use strict';

var TABS=[
  ['dashboard','Inicio','grid'],['movimientos','Movimientos','list'],['cuotas','Cuotas','card'],['fijos','Gastos fijos','calendar'],
  ['balance','Balance','scale'],['real','Plan vs real','trend'],['ahorros','Ahorros','coins'],['colchon','Colchón','shield'],['metas','Metas','target'],
  ['informes','Informes','pie'],['datos','Ajustes y datos','sliders']
];
var BOTTOM=['dashboard','movimientos','cuotas','real'];
var RENDER={dashboard:renderDashboard,movimientos:renderMov,cuotas:renderCuotas,fijos:renderFijos,balance:renderBalance,real:renderReal,ahorros:renderAhorros,colchon:renderColchon,metas:renderMetas,informes:renderInformes,datos:renderDatos};
function currentTab(){var h=(location.hash||'').slice(1);return RENDER[h]?h:'dashboard'}
function buildNav(){
  $$('[data-ic]').forEach(function(e){e.innerHTML=ic(e.getAttribute('data-ic'))});
  $('#nav').innerHTML=TABS.map(function(t){return '<a href="#'+t[0]+'" data-tab="'+t[0]+'">'+ic(t[2])+'<span>'+t[1]+'</span></a>'}).join('');
  $('#bottom').innerHTML=TABS.filter(function(t){return BOTTOM.indexOf(t[0])>-1}).map(function(t){return '<a href="#'+t[0]+'" data-tab="'+t[0]+'">'+ic(t[2])+'<span>'+t[1].replace('Plan vs real','Plan')+'</span></a>'}).join('')+'<button type="button" data-act="menu">'+ic('more')+'<span>Más</span></button>';
}
var lastTab=null;
function renderAll(){
  var t=currentTab();
  TABS.forEach(function(k){
    var v=$('#v-'+k[0]);if(v)v.classList.toggle('on',k[0]===t);
  });
  $$('[data-tab]').forEach(function(a){if(a.getAttribute('data-tab')===t)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  var meta=TABS.filter(function(x){return x[0]===t})[0];
  $('#pagetitle').textContent=meta[1];document.title=meta[1]+' · Balance financiero';
  document.body.classList.remove('nav-open');
  RENDER[t]();
  if(form.open)renderModal();
  if(lastTab!==t){window.scrollTo(0,0);lastTab=t}
}
function toggleTg(tg){
  var p=tg.indexOf(':'),k=tg.slice(0,p),v=tg.slice(p+1);
  if(k==='bal'){openMonths[v]=!openMonths[v];renderBalance()}
  else if(k==='real'){openReal[v]=!openReal[v];renderReal()}
  else if(k==='ah'){openAh[v]=!openAh[v];renderAhorros()}
  else if(k==='grp'){openCats[v]=!openCats[v];renderMovTable()}
}
function setWindow(n){
  var C=compute(),to=Math.min(C.first+59,C.from+n-1);
  S.view={desde:idxToYm(C.from),hasta:idxToYm(to)};
  persist();renderBalance();
}
function sugerir(t){SUGERIDAS[t].forEach(function(c){if(!S.cats[t].some(function(x){return x.name===c.name}))S.cats[t].push(Object.assign({},c))})}
function repQuick(q){
  var rg=modelRange();
  if(q==='6'){rep.from=NOW-5;rep.to=NOW}
  else if(q==='12'){rep.from=NOW;rep.to=NOW+11}
  else{rep.from=Math.floor(NOW/12)*12;rep.to=rep.from+11}
  rep.from=Math.max(rg[0],rep.from);rep.to=Math.min(rg[1],rep.to);
  renderInformes();
}

/* ---------- clicks ---------- */
document.addEventListener('click',function(e){
  var t=e.target,b;
  if(!t.closest)return;
  if((b=t.closest('[data-close]'))){closeForm();return}
  if((b=t.closest('[data-auth]'))){authMode=b.getAttribute('data-auth');renderAuth();return}
  if(t.id==='scrim'){document.body.classList.remove('nav-open');return}
  if((b=t.closest('[data-goreal]'))){openReal[b.getAttribute('data-goreal')]=true;rv.mode='mes';return}
  if((b=t.closest('[data-goreal-bud]'))){rv.mode='pres';return}
  if((b=t.closest('[data-conf]'))){confirmLine(b.getAttribute('data-conf'));return}
  if((b=t.closest('[data-unconf]'))){delete S.conf[b.getAttribute('data-unconf')];persist();renderAll();return}
  if((b=t.closest('[data-cm]'))){var q=b.getAttribute('data-cm').split('|');confirmMonth(+q[0],q[1],q[2]==='1');return}
  if((b=t.closest('[data-qc]'))){quickConfirm(b.getAttribute('data-qc'));return}
  if((b=t.closest('[data-per]'))){var a=b.getAttribute('data-per');setPeriod(a==='prev'?selIdx-1:(a==='next'?selIdx+1:NOW));return}
  if((b=t.closest('[data-tipo]'))){
    if(form.id)return;
    captureForm();var o=form;form=blankForm(b.getAttribute('data-tipo'),'',o.inicio,o.modo);
    ['desc','monto','cuotas','dia','pago','canal','ef','tarjeta'].forEach(function(k){form[k]=o[k]});form.open=true;renderModal();return;
  }
  if((b=t.closest('[data-modo]'))){
    captureForm();form.modo=b.getAttribute('data-modo');form.dup=false;form.dupOk=false;form.err='';
    if(form.modo==='cuotas'&&form.total===''&&parseAmount(form.monto)>0)form.total=fmtIn(parseAmount(form.monto)*(parseInt(form.cuotas,10)||1));
    renderModal();return;
  }
  if((b=t.closest('[data-canal]'))){
    captureForm();form.canal=b.getAttribute('data-canal');
    if(form.canal!=='efectivo'&&form.pago==='Efectivo')form.pago='';
    form.dup=false;form.dupOk=false;form.err='';renderModal();return;
  }
  if((b=t.closest('[data-mvmode]'))){mv.mode=b.getAttribute('data-mvmode');renderMov();return}
  if((b=t.closest('[data-rvmode]'))){rv.mode=b.getAttribute('data-rvmode');renderReal();return}
  if((b=t.closest('[data-filt]'))){mv.tipo=b.getAttribute('data-filt');renderMov();return}
  if((b=t.closest('[data-win]'))){setWindow(+b.getAttribute('data-win'));return}
  if((b=t.closest('[data-rpq]'))){repQuick(b.getAttribute('data-rpq'));return}
  if((b=t.closest('[data-export]'))){var ex=b.getAttribute('data-export').split('|');doExport(ex[0],ex[1]);return}
  if((b=t.closest('[data-addcat]'))){
    var k=b.getAttribute('data-addcat'),ix=k.indexOf('|');
    openCats[k]=true;newForm(k.slice(0,ix),k.slice(ix+1));return;
  }
  if((b=t.closest('[data-cutg]'))){var cid=b.getAttribute('data-cutg');cu.open[cid]=!cu.open[cid];renderCuotas();var nb=document.querySelector('[data-cutg="'+cid+'"]');if(nb)nb.focus();return}
  if((b=t.closest('[data-edit]'))){startEdit(b.getAttribute('data-edit'));return}
  if((b=t.closest('[data-del]'))){var id=b.getAttribute('data-del');armDelete(b,'i',id,function(){deleteItem(id)});return}
  if((b=t.closest('[data-editmeta]'))){
    var m=S.metas.filter(function(x){return x.id===b.getAttribute('data-editmeta')})[0];if(!m)return;
    mf={id:m.id,nombre:m.nombre,monto:fmtIn(m.monto),fecha:m.fecha,acum:m.acum?fmtIn(m.acum):'',mensual:m.mensual?fmtIn(m.mensual):'',cat:m.cat||''};
    renderMetas();window.scrollTo({top:0,behavior:'smooth'});return;
  }
  if((b=t.closest('[data-delmeta]'))){var mid=b.getAttribute('data-delmeta');armDelete(b,'m',mid,function(){S.metas=S.metas.filter(function(m){return m.id!==mid});persist();renderAll();toast('Meta borrada')});return}
  if((b=t.closest('[data-aporte]'))){
    var gm=S.metas.filter(function(x){return x.id===b.getAttribute('data-aporte')})[0],inp=document.getElementById('ap-'+b.getAttribute('data-aporte')),v=inp?parseAmount(inp.value):NaN;
    if(!gm)return;
    if(!(v>0)){toast('Escribí un monto mayor a cero');return}
    gm.aportes.push({id:uid(),fecha:idxToYm(NOW),monto:v});persist();renderAll();toast('Aporte registrado','ok');return;
  }
  if((b=t.closest('[data-delap]'))){
    var pr=b.getAttribute('data-delap').split('|'),mm=S.metas.filter(function(x){return x.id===pr[0]})[0];
    if(mm){mm.aportes=mm.aportes.filter(function(a){return a.id!==pr[1]});persist();renderAll()}return;
  }
  if((b=t.closest('[data-delcat]'))){
    var pp=b.getAttribute('data-delcat').split('|'),tt=pp[0],ii=+pp[1],c=S.cats[tt][ii];
    var n=S.items.filter(function(x){return x.tipo===tt&&x.cat===c.name}).length+(tt==='egreso'?S.retiros.filter(function(x){return x.cat===c.name}).length:0);
    if(n>0){toast('No se puede borrar «'+c.name+'»: tiene '+n+(n===1?' movimiento':' movimientos')+'. Borralos primero.');return}
    armDelete(b,'c',tt+ii,function(){S.cats[tt].splice(ii,1);persist();renderMov()});return;
  }
  if((b=t.closest('[data-act]'))){
    var act=b.getAttribute('data-act');
    if(act==='csv')doExport('balance','csv');
    else if(act==='menu')document.body.classList.toggle('nav-open');
    else if(act==='new-mov')newForm('egreso','');
    else if(act==='new-card')openResumenes();
    else if(act==='cu-card-all'){cu.tarjeta='';renderCuotas()}
    else if(act==='cu-open-all'){financiaciones(NOW,cu.tarjeta).forEach(function(f){cu.open[f.it.id]=true});renderCuotas()}
    else if(act==='cu-close-all'){cu.open={};renderCuotas()}
    else if(act==='new-cuota'){
      var tj=S.cats.egreso.filter(function(c){return !c.ahorro&&cu.tarjeta&&cu.tarjeta!=='__none'&&normTxt(c.name)===normTxt(cu.tarjeta)})[0]||
        S.cats.egreso.filter(function(c){return !c.ahorro&&(entCanon(c.name)||/tarjeta/i.test(c.name))})[0];
      newForm('egreso',tj?tj.name:'','cuotas');
    }
    else if(act==='new-fijo'){var fj=S.cats.egreso.filter(function(c){return c.fija&&!c.ahorro})[0];newForm('egreso',fj?fj.name:'','mensual')}
    else if(act==='suggest-all'){sugerir('ingreso');sugerir('egreso');persist();renderAll();toast('Categorías sugeridas agregadas','ok')}
    else if(act==='suggest-cats'){sugerir(b.getAttribute('data-t'));persist();renderMov()}
    else if(act==='create-cat')createCat();
    else if(act==='cancel-cat'){form.creating=false;renderModal()}
    else if(act==='dup-ok'){form.dupOk=true;form.dup=false;submitMov()}
    else if(act==='cancel-meta'){mf={id:null,nombre:'',monto:'',fecha:null,acum:'',mensual:'',cat:''};renderMetas()}
    else if(act==='add-cat')addCatFromManager(b.getAttribute('data-t'));
    else if(act==='open-all'){['egreso','ingreso'].forEach(function(tp){S.cats[tp].forEach(function(c){openCats[tp+'|'+c.name]=true})});renderMovTable()}
    else if(act==='close-all'){openCats={};renderMovTable()}
    else if(act==='import')doImport();
    else if(act==='clear-conf')armDelete(b,'clearconf','all',function(){S.conf={};persist();renderAll();toast('Confirmaciones borradas')});
    else if(act==='backup')backup();
    else if(act==='backup-pre4')backupPre4();
    else if(act==='export-json')exportJson();
    else if(act==='logout')logout();
    else if(act==='del-acct')armDelete(b,'acct','x',deleteAccount);
    return;
  }
  if(t.closest('#nav a'))document.body.classList.remove('nav-open');
  var tr=t.closest('tr[data-tg]');
  if(tr)toggleTg(tr.getAttribute('data-tg'));
});
document.addEventListener('keydown',function(e){
  var el=e.target;if(!el||!el.matches)return;
  if(e.key==='Escape'){if(cc.open){closeResumenes();return}if(form.open){closeForm();return}document.body.classList.remove('nav-open');return}
  if(e.key==='Tab'&&form.open){
    var f=$$('#modal button:not([disabled]),#modal input:not([disabled]),#modal select:not([disabled])').filter(function(x){return x.offsetParent!==null});
    if(f.length){
      if(e.shiftKey&&el===f[0]){e.preventDefault();f[f.length-1].focus()}
      else if(!e.shiftKey&&el===f[f.length-1]){e.preventDefault();f[0].focus()}
    }
  }
  if(e.key==='Enter'&&el.matches('input.cin')){
    e.preventDefault();
    if(el.id.indexOf('ci-')===0){var btn=el.parentElement.querySelector('[data-conf]');if(btn)btn.click()}
    else if(el.id.indexOf('ap-')===0){var ab=el.parentElement.querySelector('[data-aporte]');if(ab)ab.click()}
    else el.blur();
    return;
  }
  if(e.key!=='Enter'&&e.key!==' ')return;
  if(el.matches('tr[data-tg]')){e.preventDefault();toggleTg(el.getAttribute('data-tg'))}
});
document.addEventListener('input',function(e){
  var id=e.target.id;
  if(id==='f-q'){mv.q=e.target.value;renderMovTable();return}
  if(id==='mv-q'){
    mv.q=e.target.value;var pos=e.target.selectionStart;renderMvList();
    var n=$('#mv-q');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}return;
  }
  if(id==='f-monto'||id==='f-cuotas'||id==='f-dia'||id==='f-ef'){updatePreview();return}
  if(id==='f-newname'){form.newName=e.target.value;return}
  if(id==='i-text'){imp.text=e.target.value;renderImportPreview();return}
  if(id==='i-cat'){imp.cat=e.target.value;renderImportPreview();return}
});
document.addEventListener('change',function(e){
  var el=e.target,id=el.id,v;
  if(id==='rs-file'){if(el.files&&el.files[0])restoreFile(el.files[0]);return}
  if(id==='imp-mode'){impMode=el.value;return}
  if(id==='imp-file'){
    if(el.files&&el.files[0]){
      var file=el.files[0],doit=function(){importDataFile(file,impMode)};
      if(impMode==='replace'&&!confirm('Esto reemplaza todos tus datos actuales por los del archivo. Antes se guarda una copia automática. ¿Continuar?'))return;
      doit();
    }
    el.value='';return;
  }
  /* formulario de movimiento */
  if(id.indexOf('f-')===0&&form.dup){form.dup=false;form.dupOk=false;form.err='';if(id!=='f-cat'&&id!=='f-pago'&&id!=='f-cuotas'&&id!=='f-inicio'&&id!=='f-actual'&&id!=='f-total'&&id!=='f-monto'){renderModal()}}
  if(id==='f-cat'){
    if(el.value==='__new'){captureForm();form.creating=true;form.newName='';form.newFija=false;form.newAh=false;renderModal();var nn=$('#f-newname');if(nn)nn.focus();return}
    captureForm();if(!form.id&&form.modo!=='cuotas')form.modo=isFija(form.tipo,form.cat)?'mensual':(form.modo==='mensual'?'unico':form.modo);renderModal();return;
  }
  if(id==='f-pago'||id==='f-cuotas'){captureForm();if(form.modo==='cuotas'&&parseAmount(form.monto)>0&&parseInt(form.cuotas,10)>0)form.total=fmtIn(parseAmount(form.monto)*parseInt(form.cuotas,10));renderModal();return}
  if(id==='f-inicio'){captureForm();renderModal();return}
  if(id==='f-actual'){captureForm();var ac=parseInt(form.actual,10);if(ac>=1)form.inicio=idxToYm(NOW-ac+1);renderModal();return}
  if(id==='f-monto'){captureForm();if(form.modo==='cuotas'&&parseAmount(form.monto)>0&&parseInt(form.cuotas,10)>0){form.monto=fmtIn(parseAmount(form.monto));form.total=fmtIn(parseAmount(form.monto)*parseInt(form.cuotas,10));renderModal()}return}
  if(id==='f-total'){captureForm();var tt=parseAmount(form.total),nc=parseInt(form.cuotas,10);if(tt>0&&nc>0){form.monto=fmtIn(Math.round(tt/nc*100)/100);form.total=fmtIn(tt);renderModal()}return}
  if(id==='f-later'||id==='f-dia'||id==='f-desc'||id==='f-tarjeta'||id==='f-ef'){updatePreview();return}
  if(id==='f-newfija'){form.newFija=el.checked;return}
  if(id==='f-newah'){form.newAh=el.checked;return}
  /* período */
  if(id==='per-m'||id==='per-y'){var y=+$('#per-y').value,m=+$('#per-m').value;setPeriod(y*12+m);return}
  if(id==='mv-scope'){mv.scope=el.value;renderMvList();return}
  if(id==='mv-tipo'){mv.tipo=el.value;renderMvList();return}
  if(id==='mv-cat'){mv.cat=el.value;renderMvList();return}
  if(id==='mv-pago'){mv.pago=el.value;renderMvList();return}
  if(id==='cu-end'){cu.showEnd=el.checked;renderCuotas();return}
  if(id==='cu-card'){cu.tarjeta=el.value;renderCuotas();return}
  if(id==='rp-from'||id==='rp-to'){rep.from=+$('#rp-from').value;rep.to=+$('#rp-to').value;renderInformes();return}
  if(id==='rp-a'||id==='rp-b'){rep.a=+$('#rp-a').value;rep.b=+$('#rp-b').value;renderInformes();return}
  /* presupuesto */
  if(id==='bud-global'){v=el.value.trim()===''?0:parseAmount(el.value);if(isNaN(v)||v<0){toast('El presupuesto tiene que ser un número mayor o igual a cero');return}S.presup.global=v;persist();renderReal();return}
  if(el.getAttribute&&el.getAttribute('data-lim')){
    var nm=el.getAttribute('data-lim');v=el.value.trim()===''?0:parseAmount(el.value);
    if(isNaN(v)||v<0){toast('El límite tiene que ser un número mayor o igual a cero');return}
    if(v>0)S.presup.cats[nm]=v;else delete S.presup.cats[nm];
    persist();renderReal();return;
  }
  /* categorías */
  if(el.getAttribute&&el.getAttribute('data-cn')){renameCat(el);return}
  if(el.getAttribute&&el.getAttribute('data-cf')){var p=el.getAttribute('data-cf').split('|');S.cats[p[0]][+p[1]].fija=el.checked;persist();renderMov();return}
  if(el.getAttribute&&el.getAttribute('data-ca')){S.cats.egreso[+el.getAttribute('data-ca')].ahorro=el.checked;persist();renderMov();return}
  if(id==='w-desde'||id==='w-hasta'){S.view={desde:$('#w-desde').value,hasta:$('#w-hasta').value};persist();renderBalance();return}
  if(id==='i-tipo'){imp.tipo=el.value;renderDatos();return}
  if(id==='i-replace'){imp.replace=el.checked;renderImportPreview();return}
  var c=S.config;
  if(id==='c-inicio'){c.inicio=el.value;S.view=null;persist();renderAll()}
  else if(id==='c-ahorro'){var a=parseAmount(el.value);if(!isNaN(a)){c.ahorro=a;persist();renderAll()}}
  else if(id==='c-uso'){var u=parseAmount(el.value);if(!isNaN(u)&&u>=0){c.uso=u;persist();renderAll()}}
  else if(id==='c-meses'){c.meses=+el.value;S.view=null;persist();renderAll()}
  else if(id==='c-sobrante'){c.sobrante=el.value==='1';persist();renderAll()}
});
document.addEventListener('submit',function(e){
  if(e.target.id==='f-auth'){submitAuth(e);return}
  if(e.target.id==='f-mov'){submitMov(e);return}
  if(e.target.id==='f-meta'){submitMeta(e);return}
});
window.addEventListener('hashchange',function(){if(session)renderAll()});
buildNav();
renderAuth();
