/* öken · Ficha de cada deuda (cifras, plan e historial) y listado de deudas.
   Solo presenta: abonos, cargos, cuotas, cortes y condiciones usan las mismas funciones y reglas de siempre. */
(()=>{
const buscar=id=>(state.balance?.pasivos||[]).find(d=>d.id===id);
const fechaTxt=f=>f?String(f).split('-').reverse().join('/'):'—';
const boton=(texto,onclick,id,cl='secondary-action')=>`<button type="button" class="${cl}" data-id="${esc(id)}" onclick="${onclick}">${texto}</button>`;
const kpi=(l,v,cl='',id='')=>`<div class="ar-kpi ${cl}"><small>${l}</small><strong${id?` id="${id}"`:''}>${v}</strong></div>`;
const costoPago=m=>cents(Number(m.interes||0)+Number(m.seguro||0)+Number(m.comision||0));
const acreedor=d=>d.proveedorNombre||d.entidad||'Sin acreedor';

/* Lo próximo que hay que pagar, según el plan de cuotas, el ciclo de tarjeta o el vencimiento. */
function proximo(d,hoy){
    if(saldoDeuda(d,hoy)<=0)return {monto:null,fecha:null};
    const card=VivePasivos.tarjeta(d,hoy);
    if(card)return {monto:card.minimo,fecha:card.pagoSiguiente,etiqueta:'Pago mínimo estimado'};
    const loan=VivePasivos.prestamo(d,hoy);
    if(loan?.proyectado?.filas?.length)return {monto:loan.proyectado.filas[0].pago,fecha:loan.proxima,etiqueta:'Próxima cuota estimada'};
    const f=fechaVencePasivo(d,hoy);
    return {monto:f?saldoDeuda(d,hoy):null,fecha:f,etiqueta:'Vence el total'};
}
function historial(d,hoy){
    let saldo=0;
    const filas=ordenDeuda((d.movimientos||[]).filter(m=>m.fecha<=hoy)).map(m=>{
        const pago=m.tipo==='PAGO';saldo=cents(saldo+(pago?-m.capital:m.capital));
        const total=pago?cents(m.capital+costoPago(m)):m.capital;
        const partes=pago?['Capital '+rd(m.capital),m.interes?'Interés '+rd(m.interes):'',m.seguro?'Seguro '+rd(m.seguro):'',m.comision?'Comisión '+rd(m.comision):'']:[];
        return `<li class="${pago?'':'money-out'}"><i aria-hidden="true"></i><span><b>${pago?'Abono':m.tipo==='INICIAL'?'Saldo inicial':'Cargo'}</b><br><span class="ar-sub">${fechaTxt(m.fecha)} · ${esc(m.concepto||'')}${m.cuentaId?' · '+esc(nombreCuenta(m.cuentaId)):''}</span>${partes.length?`<br><span class="ar-sub">${partes.filter(Boolean).join(' · ')}</span>`:''}</span><span class="ar-value">${pago?'− ':'+ '}${rd(total)}<br><span class="ar-sub">Saldo ${rd(saldo)}</span></span></li>`;
    }).reverse().join('');
    return filas?`<ol class="ar-time">${filas}</ol>`:'<p class="ar-empty">Sin movimientos todavía.</p>';
}
function ver(id){
    const d=buscar(id);if(!d)return;
    const hoy=hoyISO(),c=cifrasObligaciones([d],hoy),loan=VivePasivos.prestamo(d,hoy),card=VivePasivos.tarjeta(d,hoy),prox=proximo(d,hoy),linked=!!(d.proveedorId||d.proveedorNombre);
    const pagos=(d.movimientos||[]).filter(m=>m.tipo==='PAGO'&&m.fecha<=hoy),costo=cents(sumBy(pagos,costoPago)),avance=c.cargos>0?Math.min(100,Math.round(c.pagos/c.cargos*100)):0;
    const metrica=(l,v)=>`<div class="ar-line"><span>${l}</span><strong>${v}</strong></div>`;
    const plan=loan?`<section class="ar-panel"><h4>Plan de cuotas</h4>${(()=>{const cal=VivePasivos.seguimientoCuotas(d,hoy);return metrica('Cuotas confirmadas',cal.confirmadas+' de '+cal.rows.length)+metrica('Próxima cuota',loan.proyectado.filas.length?rd(loan.proyectado.filas[0].pago):'—')+metrica('Fecha',fechaTxt(loan.proxima))+metrica('Intereses futuros estimados',loan.proyectado.interesTotal==null?'—':rd(loan.proyectado.interesTotal));})()}<div class="ar-top" style="margin-top:12px">${boton('Ver cuotas','verSeguimientoCuotas(this.dataset.id)',id)}${boton('Amortización','verAmortizacionPasivo(this.dataset.id)',id)}</div></section>`
        :card?`<section class="ar-panel"><h4>Ciclo de tarjeta</h4>${metrica('Facturado pendiente',rd(card.facturado))}${metrica('Consumos sin facturar',rd(card.abierto))}${metrica('Pago mínimo estimado',rd(card.minimo))}${metrica('Próximo corte',fechaTxt(card.siguiente))}${metrica('Próximo pago',fechaTxt(card.pagoSiguiente))}${card.fechaPago?metrica('Facturado a pagar el '+fechaTxt(card.fechaPago),rd(card.dueMap[card.fechaPago])):''}${card.interesMes==null?'':metrica('Interés mensual estimado',rd(card.interesMes))}<div class="ar-top" style="margin-top:12px">${boton('Ver cortes','verCortesTarjeta(this.dataset.id)',id)}</div></section>`:'';
    const activos=(state.balance.activos||[]).filter(a=>a.deudaId===d.id);
    const origen=[...activos.map(a=>`<div class="ar-line"><span>Financió el activo</span><button type="button" class="annual-link" data-id="${esc(a.id)}" onclick="${a.gestionDeposit?'cerrarModal();irActivo(this.dataset.id)':'ActivosRel.ver(this.dataset.id)'}">${esc(a.nombre)} ›</button></div>`),d.origenEgresoId?metrica('Origen','Compra de inventario a crédito'):'',d.cuentaDesembolso?metrica('Desembolsado en',esc(nombreCuenta(d.cuentaDesembolso))):''].join('');
    const condiciones=`<details class="balance-rules pas-detail-fold"><summary>Condiciones financieras</summary><form class="space-y-3 pt-3" onsubmit="guardarDetallePasivo(event)"><input id="detalle-pas-id" type="hidden" value="${esc(id)}"><div class="grid grid-cols-2 gap-3">${inputPas('Vencimiento total','detalle-pas-vence','date',fechaVencimientoValida(d.vencimiento)?d.vencimiento:'',`min="${esc(d.fecha)}"`)}${inputPas('Tasa anual (%)','detalle-pas-tasa','number',d.tasaAnual,'min="0" max="500" step="0.01"')}</div>${camposPlanPasivo(d.tipo,d)}<button type="submit" class="ar-primary" style="width:100%">Guardar condiciones</button></form></details>`;
    const datos=`<details class="balance-rules pas-detail-fold"><summary>Datos de la obligación</summary><form class="space-y-3 pt-3" onsubmit="guardarIdentidadPasivo(event)"><input id="ident-pas-id" type="hidden" value="${esc(id)}"><label class="field">Nombre<input id="ident-pas-nombre" class="input-premium" maxlength="150" required value="${esc(d.nombre)}"></label><div class="ar-fields"><label class="field">Tipo de acreedor<select id="ident-pas-tipo" class="input-premium" ${linked?'disabled':''}>${opcionesAcreedor(tipoAcreedor(d))}</select></label><label class="field">Acreedor<input id="ident-pas-entidad" class="input-premium" maxlength="100" ${linked?'disabled':''} value="${esc(d.proveedorNombre||d.entidad||'')}"></label></div><button type="submit" class="ar-primary" style="width:100%">Guardar datos</button></form></details>`;
    const desglose=loan||card||d.origenVive?`<details class="balance-rules pas-detail-fold"><summary>Desglose financiero</summary>${resumenVivePasivo(d)}</details>`:'';
    abrirModal('Ficha · '+d.nombre,`<div class="ar"><div class="ar-top"><span class="ar-chip">${esc(grupoPasivo(d.tipo)==='Préstamos'?'Préstamo':d.tipo)}</span>${estadoPatrimonialPasivo(d,hoy)}<span class="ar-sub">${esc(acreedor(d))} · ${esc(tipoAcreedor(d))} · abierta el ${fechaTxt(d.fecha)}${fechaVencimientoValida(d.vencimiento)?' · vence el '+fechaTxt(d.vencimiento):''}</span></div><div class="ar-kpis">${kpi('Saldo pendiente',rd(c.saldo),'main','pf-saldo')}${kpi('Capital / cargos',rd(c.cargos))}${kpi('Capital pagado',rd(c.pagos))}${kpi('Intereses y cargos pagados',rd(costo))}${kpi(prox.etiqueta||'Próximo pago',prox.monto==null?(c.saldo>0?'Sin fecha':'Liquidada'):rd(prox.monto)+`<br><span class="ar-sub">${fechaTxt(prox.fecha)}</span>`)}</div>${c.cargos>0?`<div><div class="ar-top"><span class="ar-sub">Capital pagado</span><span class="ar-sub ar-push">${avance}%</span></div><div class="ar-bar" role="img" aria-label="${avance}% del capital pagado"><i style="width:${avance}%"></i></div></div>`:''}<div class="ar-dock">${d.gestionKind?'':boton('+ Registrar cargo',"abrirMovimientoPasivo(this.dataset.id,'CARGO')",id)}${boton('Todas las deudas','PasivosFicha.verTodas()',id)}${boton(c.saldo>0?'Abonar':'Interés / comisión',"abrirMovimientoPasivo(this.dataset.id,'PAGO')",id,'ar-primary ar-push')}</div><div class="ar-cols"><section class="ar-panel"><div class="ar-top" style="margin-bottom:6px"><h4 style="margin:0">Historial</h4><span class="ar-push">${boton('Tabla completa','historialPasivo(this.dataset.id)',id)}</span></div>${historial(d,hoy)}</section><div style="display:flex;flex-direction:column;gap:14px;min-width:0">${plan}${origen?`<section class="ar-panel"><h4>Vínculos</h4>${origen}</section>`:''}<section class="ar-panel">${condiciones}${datos}${desglose}</section></div></div></div>`,'max-w-5xl');
}
window.historialDeuda=historial;
/* Las obligaciones de Gastos operativos conservan su detalle propio. */
const detalleAnterior=detallePasivo;
detallePasivo=function(id){const d=buscar(id);if(d?.gestionKind)return detalleAnterior(id);ver(id);};

/* El formulario de abono o cargo permite volver a la ficha. */
const moverBase=abrirMovimientoPasivo;
abrirMovimientoPasivo=function(id,tipo){
    const r=moverBase.apply(this,arguments),campo=$id('dm-id');
    if(campo&&campo.value===id&&!$id('pf-volver'))campo.form.insertAdjacentHTML('afterbegin',`<button type="button" id="pf-volver" class="secondary-action" data-id="${esc(id)}" onclick="detallePasivo(this.dataset.id)">← Volver a la ficha</button>`);
    return r;
};

/* ── Listado ── */
let pestaña='saldo';
function filtrar(texto){
    const q=texto.trim().toLocaleLowerCase('es');
    for(const t of document.querySelectorAll('#pf-tabla tbody'))t.hidden=!!q&&!t.textContent.toLocaleLowerCase('es').includes(q);
}
function verTodas(cual){
    if(cual==='saldo'||cual==='liquidadas')pestaña=cual;else pestaña='saldo';
    const corte=corteBalance(),todas=(state.balance.pasivos||[]).filter(d=>d.fecha<=corte),liq=pestaña==='liquidadas';
    const vis=todas.filter(d=>liq?saldoDeuda(d,corte)<=0:saldoDeuda(d,corte)>0).sort((a,b)=>estadoVencimiento(a,corte).n-estadoVencimiento(b,corte).n||saldoDeuda(b,corte)-saldoDeuda(a,corte));
    const c=cifrasObligaciones(vis,corte);
    const filas=vis.map(d=>{const x=cifrasObligaciones([d],corte);return `<tbody><tr><td><b>${esc(d.nombre)}</b><p class="ar-sub">${esc(acreedor(d))}</p></td><td><span class="ar-chip">${esc(grupoPasivo(d.tipo))}</span></td><td>${estadoPatrimonialPasivo(d,corte)}</td><td class="money">${rd(x.pagos)}</td><td class="money"><b>${rd(x.saldo)}</b></td><td class="money">${boton('Abrir ficha','detallePasivo(this.dataset.id)',d.id)}</td></tr></tbody>`;}).join('')||`<tbody><tr><td colspan="6" class="ar-empty">${liq?'Ninguna deuda liquidada todavía.':'No tienes deudas con saldo.'}</td></tr></tbody>`;
    const pest=[['saldo','Con saldo'],['liquidadas','Liquidadas']].map(([k,t])=>`<button type="button" class="secondary-action" aria-pressed="${k===pestaña}" onclick="PasivosFicha.verTodas('${k}')">${t}</button>`).join('');
    abrirModal(liq?'Deudas liquidadas':'Todas las deudas',`<div class="ar"><div class="ar-top"><div class="ar-tabs">${pest}</div><input type="search" class="input-premium ar-push" style="max-width:280px" placeholder="Buscar deuda o acreedor" aria-label="Buscar deuda" oninput="PasivosFicha.filtrar(this.value)"></div><div class="ar-kpis three">${liq?kpi('Capital pagado',rd(c.pagos),'main'):kpi('Saldo pendiente total',rd(c.saldo),'main','pf-total')}${kpi(liq?'Deudas liquidadas':'Deudas con saldo',vis.length)}${kpi(liq?'Capital / cargos':'Vencidas',liq?rd(c.cargos):vis.filter(d=>importeVencePasivo(d,corte,corte,false)>0).length)}</div><div class="ar-scroll"><table id="pf-tabla" class="refine-table text-left"><thead><tr><th>Deuda</th><th>Grupo</th><th>Estado</th><th class="money">Pagado</th><th class="money">Saldo</th><th></th></tr></thead>${filas}</table></div></div>`,'max-w-4xl');
}

/* ── Directorio: una línea de acciones y acceso al listado ── */
const detalleBase=tablaDetallePasivosDesktop;
tablaDetallePasivosDesktop=function(vis,corte){
    const r=detalleBase.apply(this,arguments),t=document.createElement('tbody');t.innerHTML=r.body;
    for(const tr of t.querySelectorAll('tr[data-foco]')){
        const d=buscar(tr.dataset.foco);if(!d)continue;
        tr.cells[tr.cells.length-1].innerHTML=`<div class="ar-row">${boton('Abrir ficha','detallePasivo(this.dataset.id)',d.id)}${saldoDeuda(d,corte)>0?boton('Abonar',"abrirMovimientoPasivo(this.dataset.id,'PAGO')",d.id):''}</div>`;
    }
    return {...r,body:t.innerHTML};
};
const renderBase=renderPasivos;
renderPasivos=function(){
    const r=renderBase.apply(this,arguments),titulo=$id('pasivos-titulo');
    if(titulo&&!$id('pf-todas'))titulo.insertAdjacentHTML('afterend','<button id="pf-todas" type="button" class="secondary-action" onclick="PasivosFicha.verTodas()">Ver todas las deudas</button>');
    return r;
};
window.PasivosFicha={ver,verTodas,filtrar};
})();
