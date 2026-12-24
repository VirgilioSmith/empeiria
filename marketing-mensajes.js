/* öken · Marketing (negocio principal): tipo de campaña, mensajes y costo por mensaje, y ventanas propias
   para crear subcampañas y registrar gastos. */
window.MktMensajes=(()=>{
  const principal=()=>businessTemplate!=='liquor';
  const campana=id=>state.campanas.find(c=>c.id===id);
  const actual=()=>campana($id('anuncio-campana-id').value);
  const porMensajes=c=>principal()&&c?.tipo==='mensajes';
  const rotulo='block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1';
  function gastos(id){
    const ads=new Set(state.anuncios.filter(a=>a.campanaId===id).map(a=>a.id));
    return state.egresos.filter(e=>e.campanaId===id||ads.has(e.anuncioId));
  }
  /* Solo entran los gastos que tienen mensajes anotados: así uno sin contar no encarece el promedio. */
  function cuenta(lista){
    const con=lista.filter(e=>Number.isInteger(e.mensajes)),mensajes=sumBy(con,e=>e.mensajes),costo=sumBy(con,costoCampana);
    return {mensajes,costo,porMensaje:mensajes>0?costo/mensajes:null,sinContar:lista.length-con.length};
  }
  const precio=n=>n==null?'—':rd(n);
  /* De cada 100 mensajes, cuántos terminaron en pedido. */
  const conversion=(pedidos,mensajes)=>mensajes>0?pctTxt(100*pedidos/mensajes):'—';
  /* La subcampaña con el mensaje más barato, solo si hay con qué compararla. */
  function masBarata(c){
    const xs=state.anuncios.filter(a=>a.campanaId===c.id).map(a=>({id:a.id,v:cuenta(gastos(c.id).filter(e=>e.anuncioId===a.id)).porMensaje})).filter(x=>x.v!=null).sort((a,b)=>a.v-b.v);
    return xs.length>1&&xs[0].v<xs[1].v?xs[0].id:null;
  }

  /* Tu costo por mensaje y conversión reales, para que el simulador no arranque en blanco. */
  function historial(){
    if(!principal())return null;
    const propias=state.campanas.filter(porMensajes);
    const x=cuenta(propias.flatMap(c=>gastos(c.id)));
    if(!(x.porMensaje>0))return null;
    const pedidos=sumBy(propias,c=>calcularMetricasCampana(c.id).pedidos);
    return {costoMensaje:Math.round(x.porMensaje*100)/100,conversion:pedidos?Math.min(100,Math.round(1000*pedidos/x.mensajes)/10):null};
  }

  /* ── Formulario de campaña: tipo ── */
  function preparar(c){
    if(!principal())return;
    if(!$id('campana-tipo')){
      const d=document.createElement('div');
      d.innerHTML=`<label class="${rotulo}" for="campana-tipo">Tipo de campaña</label><select id="campana-tipo" class="input-premium !py-3.5 !text-sm"><option value="general">General (solo gasto)</option><option value="mensajes">Mensajes (costo por mensaje)</option></select>`;
      $id('campana-objetivo').parentElement.after(d);d.className='col-span-1 md:col-span-2';
    }
    $id('campana-tipo').value=c?.tipo==='mensajes'?'mensajes':'general';
    ordenar(c);
  }
  /* El formulario entero a la vista: nombres cortos, sin el aviso largo y con el cursor en el nombre. */
  function ordenar(c){
    const form=$id('campana-id').form;form.classList.add('mkt-form');
    $id('campana-modal-title').textContent=c?'Editar campaña':'Nueva campaña';
    for(const [id,texto] of [['campana-nombre','Nombre'],['campana-objetivo','Objetivo'],['campana-estado','Estado'],['campana-horas','Horas de trabajo'],['campana-notas','Notas']]){
      const l=$id(id).parentElement.querySelector('label');if(l){l.textContent=texto;l.htmlFor=id;}
    }
    form.querySelector('button[type=submit]').lastChild.textContent=c?' Guardar cambios':' Crear campaña';
    $id('campana-notas').rows=2;
    setTimeout(()=>$id('campana-nombre').focus({preventScroll:true}),20);
  }
  function aplicar(obj){if(principal()&&$id('campana-tipo'))obj.tipo=$id('campana-tipo').value;return true;}

  /* ── Gasto: campo de mensajes ── */
  function leer(){
    if(!porMensajes(actual()))return {};
    const v=$id('iny-mensajes').value,n=Number(v);
    if(v===''||!Number.isInteger(n)||n<0){showToast('Escribe cuántos mensajes llegaron (puede ser 0).','error');return null;}
    return {mensajes:n};
  }
  function costoEscrito(){
    const monto=Number($id('iny-usd').value)||0,usd=$id('iny-moneda').value==='USD';
    const tasa=usd?(Number($id('iny-tasa').value)||window.Tasa?.actual()?.valor||0):1;
    return monto*tasa;
  }
  function calcular(){
    const caja=$id('iny-por-mensaje');if(!caja)return;
    const n=Number($id('iny-mensajes').value),total=costoEscrito();
    caja.textContent=n>0&&total>0?rd(total/n):'—';
  }

  /* ── Ventanas propias (en vez de desplegar dentro de la lista) ── */
  function ventana(id,titulo,form){
    const v=document.createElement('div');v.id=id;v.className='mkt-ventana';v.hidden=true;
    v.innerHTML=`<div class="mkt-ventana-caja rf-sub-form" role="dialog" aria-modal="true" aria-label="${titulo}"><div class="mkt-ventana-titulo"><h4>${titulo}</h4><button type="button" class="secondary-action" data-cerrar aria-label="Cerrar">×</button></div></div>`;
    v.firstElementChild.appendChild(form);
    v.addEventListener('click',e=>{if(e.target===v||e.target.closest('[data-cerrar]'))v.hidden=true;});
    $id('modal-anuncios').appendChild(v);
  }
  let editando=null;
  function modoSubcampana(a){
    editando=a?.id||null;
    const v=$id('mkt-nueva'),titulo=a?'Editar subcampaña':'Nueva subcampaña';
    v.querySelector('h4').textContent=titulo;v.querySelector('[role=dialog]').setAttribute('aria-label',titulo);
    $id('anuncio-nombre').value=a?.nombre||'';$id('anuncio-estado').value=a?.estado||'Activa';
    v.querySelector('button[type=submit]').textContent=a?'Guardar cambios':'Crear subcampaña';
  }
  function guardarSubcampana(){
    const a=state.anuncios.find(x=>x.id===editando),nombre=$id('anuncio-nombre').value.trim();
    if(!a||!nombre)return showToast('Escribe el nombre de la subcampaña.','error');
    const antes={nombre:a.nombre,estado:a.estado};a.nombre=nombre;a.estado=$id('anuncio-estado').value;
    if(!persistir()){Object.assign(a,antes);return;}
    cerrar();renderAnunciosCampana(a.campanaId);renderCampanas();renderCampanasSelects();showToast('Subcampaña actualizada.');
  }
  function abrir(id,sub){
    const v=$id(id);if(!v)return;
    if(id==='mkt-nueva')modoSubcampana(state.anuncios.find(a=>a.id===sub));
    if(id==='mkt-gasto'){
      if(sub)$id('iny-anuncio').value=sub;
      const c=actual(),msj=porMensajes(c);
      $id('iny-bloque-mensajes').hidden=!msj;$id('iny-mensajes').required=msj;calcular();
      if($id('iny-moneda').value==='USD'&&!$id('iny-tasa').value)syncMonedaGasto();
    }
    v.hidden=false;
    setTimeout(()=>v.querySelector(id==='mkt-gasto'?'#iny-usd':'input')?.focus(),30);
  }
  const cerrar=()=>document.querySelectorAll('.mkt-ventana').forEach(v=>v.hidden=true);
  function montar(){
    const modal=$id('modal-anuncios'),cuerpo=modal.querySelector('.overflow-y-auto');
    if($id('mkt-gasto'))return;
    const nueva=cuerpo.querySelector('form[onsubmit="handleCrearAnuncio(event)"]'),gasto=cuerpo.querySelector('form[onsubmit="handleInyeccionMarketing(event)"]');
    if(!nueva||!gasto)return;
    const plegados=[nueva.closest('details'),gasto.closest('details')];
    ventana('mkt-nueva','Nueva subcampaña',nueva);ventana('mkt-gasto','Registrar gasto',gasto);
    plegados.forEach(d=>d?.remove());
    nueva.querySelector('h4')?.parentElement.remove();gasto.querySelector(':scope>h4')?.remove();
    const bloque=document.createElement('div');bloque.id='iny-bloque-mensajes';bloque.className='mkt-mensajes';
    bloque.innerHTML=`<div><label class="${rotulo}" for="iny-mensajes">Mensajes recibidos</label><input type="number" id="iny-mensajes" min="0" step="1" placeholder="Ej: 40" class="input-premium !py-3 !text-sm"></div><div><span class="${rotulo}">Costo por mensaje</span><output id="iny-por-mensaje">—</output></div>`;
    gasto.firstElementChild.after(bloque);
    gasto.addEventListener('input',calcular);gasto.addEventListener('change',()=>setTimeout(calcular));
    const barra=document.createElement('div');barra.className='mkt-acciones';
    barra.innerHTML='<button type="button" class="secondary-action" onclick="MktMensajes.abrir(\'mkt-nueva\')">+ Subcampaña</button><button type="button" class="rs-primary" onclick="MktMensajes.abrir(\'mkt-gasto\')">+ Registrar gasto</button>';
    modal.querySelector('h3').parentElement.querySelector('button').before(barra);
  }

  /* ── Lo que se ve en el gestor ── */
  function celda(tr,texto,antes){const td=document.createElement('td');td.className='money';td.dataset.msj='1';td.textContent=texto;tr.insertBefore(td,antes);}
  function pintar(id){
    const c=campana(id),msj=porMensajes(c),lista=gastos(id);
    /* subcampañas */
    const tabla=$id('anuncios-body').closest('table'),cab=tabla.querySelector('thead tr');
    cab.querySelectorAll('[data-msj]').forEach(x=>x.remove());
    if(msj)for(const t of ['Mensajes','Costo/mensaje']){const th=document.createElement('th');th.className='money';th.dataset.msj='1';th.textContent=t;cab.insertBefore(th,cab.lastElementChild);}
    const subs=state.anuncios.filter(a=>a.campanaId===id).slice().reverse(),barata=msj?masBarata(c):null;
    [...$id('anuncios-body').rows].forEach((tr,i)=>{
      if(tr.cells.length===1){tr.cells[0].colSpan=cab.cells.length;return;}
      const a=subs[i];if(!a)return;
      const acciones=tr.lastElementChild;
      if(a.id===barata){const s=document.createElement('span');s.className='mkt-barata';s.textContent='Mensaje más barato';tr.cells[0].appendChild(s);}
      if(msj){const x=cuenta(lista.filter(e=>e.anuncioId===a.id));celda(tr,String(x.mensajes),acciones);celda(tr,precio(x.porMensaje),acciones);}
      const b=document.createElement('button');b.type='button';b.className='secondary-action mkt-gasto-sub';b.textContent='+ Gasto';
      b.setAttribute('aria-label','Registrar gasto en '+a.nombre);b.onclick=()=>abrir('mkt-gasto',a.id);
      const ed=document.createElement('button');ed.type='button';ed.className='secondary-action mkt-editar-sub';ed.textContent='Editar';
      ed.setAttribute('aria-label','Editar '+a.nombre);ed.onclick=()=>abrir('mkt-nueva',a.id);
      (acciones.firstElementChild?.tagName==='DIV'?acciones.firstElementChild:acciones).prepend(b,ed);
    });
    /* totales */
    $id('mkt-msj-kpis')?.remove();
    if(msj){
      const x=cuenta(lista),d=document.createElement('div');d.id='mkt-msj-kpis';
      const dato=(t,v)=>`<div><p>${t}</p><strong>${v}</strong></div>`;
      const pedidos=calcularMetricasCampana(id).pedidos;
      d.innerHTML=dato('Mensajes',x.mensajes.toLocaleString('en-US'))+dato('Costo por mensaje',precio(x.porMensaje))+dato('Pedidos',pedidos)+dato('Conversión',conversion(pedidos,x.mensajes))+(x.sinContar?dato('Gastos sin mensajes anotados',x.sinContar):'');
      const arriba=$id('rf-sub-kpis');arriba?arriba.after(d):$id('modal-anuncios').querySelector('.overflow-y-auto').prepend(d);
    }
    /* historial: los mensajes se pueden anotar o corregir después */
    const hist=$id('campana-gastos-historial').querySelector('table');if(!hist||!msj)return;
    const th=document.createElement('th');th.className='money';th.textContent='Mensajes';hist.tHead.rows[0].appendChild(th);
    for(const tr of hist.tBodies[0].rows){
      if(tr.cells.length===1){tr.cells[0].colSpan=6;continue;}
      const ref=tr.cells[0].querySelector('p')?.textContent,e=lista.find(x=>x.id===ref),td=document.createElement('td');td.className='money';
      if(e){const inp=document.createElement('input');inp.type='number';inp.min='0';inp.step='1';inp.className='mkt-msj-campo';inp.value=e.mensajes??'';inp.setAttribute('aria-label','Mensajes de '+e.concepto);inp.onchange=()=>anotar(e.id,inp.value,id);td.appendChild(inp);}
      tr.appendChild(td);
    }
  }
  function anotar(gasto,valor,id){
    const e=state.egresos.find(x=>x.id===gasto),n=Number(valor);if(!e)return;
    if(valor!==''&&(!Number.isInteger(n)||n<0)){showToast('Los mensajes deben ser un número entero.','error');return renderAnunciosCampana(id);}
    const antes=e.mensajes;if(valor==='')delete e.mensajes;else e.mensajes=n;
    if(!persistir()){if(antes===undefined)delete e.mensajes;else e.mensajes=antes;return;}
    renderAnunciosCampana(id);renderCampanas();
  }
  function linea(c){
    if(!porMensajes(c))return '';
    const x=cuenta(gastos(c.id));
    return `<p class="mkt-msj-linea">${x.mensajes.toLocaleString('en-US')} mensajes${x.porMensaje==null?'':' · '+rd(x.porMensaje)+' c/u'}</p>`;
  }

  /* Reporte: mensajes, conversión y dólar de cierre. */
  function reporte(id){
    const c=campana(id),panel=$id('rf-report-layout');if(!c||!panel)return;
    const seccion=panel.querySelector('.rf-panel');
    seccion.insertAdjacentHTML('beforebegin',window.CierreCampana?.resumen(c)||'');
    if(!porMensajes(c))return;
    const lista=gastos(id),x=cuenta(lista),pedidos=calcularMetricasCampana(id).pedidos;
    const dato=(t,v)=>`<div><span>${t}</span><strong>${v}</strong></div>`;
    seccion.insertAdjacentHTML('beforebegin',`<section class="rf-panel" id="mkt-reporte-msj"><h4>Mensajes</h4><div class="rf-report-stats">${dato('Mensajes',x.mensajes.toLocaleString('en-US'))+dato('Costo por mensaje',precio(x.porMensaje))+dato('Conversión a pedido',conversion(pedidos,x.mensajes))}</div></section>`);
    const tabla=[...panel.querySelectorAll('table')].pop();if(!tabla)return;
    for(const t of ['Mensajes','Costo/mensaje']){const th=document.createElement('th');th.className='money';th.textContent=t;tabla.tHead.rows[0].appendChild(th);}
    const subs=state.anuncios.filter(a=>a.campanaId===id);
    [...tabla.tBodies[0].rows].forEach((tr,i)=>{
      if(tr.cells.length===1){tr.cells[0].colSpan=8;return;}
      const y=cuenta(lista.filter(e=>e.anuncioId===subs[i]?.id));
      for(const v of [String(y.mensajes),precio(y.porMensaje)]){const td=document.createElement('td');td.className='money';td.textContent=v;tr.appendChild(td);}
    });
  }

  addEventListener('load',()=>{
    if(!principal())return;
    const pintarBase=renderAnunciosCampana;
    renderAnunciosCampana=function(id){const r=pintarBase.apply(this,arguments);montar();pintar(id);return r;};
    const gastar=handleInyeccionMarketing;
    handleInyeccionMarketing=function(e){const n=state.egresos.length;gastar.apply(this,arguments);if(state.egresos.length>n){$id('iny-mensajes').value='';cerrar();}};
    const verReporte=abrirModalReporteCampana;
    abrirModalReporteCampana=function(id){const r=verReporte.apply(this,arguments);reporte(id);return r;};
    const crear=handleCrearAnuncio;
    handleCrearAnuncio=function(e){if(editando){e.preventDefault();return guardarSubcampana();}const n=state.anuncios.length;crear.apply(this,arguments);if(state.anuncios.length>n)cerrar();};
    const cerrarGestor=cerrarModalAnuncios;
    cerrarModalAnuncios=function(){cerrar();return cerrarGestor.apply(this,arguments);};
    /* Escape cierra primero la ventanita, no todo el gestor. */
    addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.mkt-ventana:not([hidden])')){e.stopImmediatePropagation();e.preventDefault();cerrar();}},true);
  });
  return Object.freeze({preparar,aplicar,leer,linea,abrir,cuenta,historial});
})();
