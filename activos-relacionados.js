/* öken · Activos relacionados: un principal con mejoras, relacionados y gastos (un solo nivel), y su venta.
   Cada mejora o relacionado es un activo normal con `principalId`; el principal nunca incluye su valor,
   así que los totales patrimoniales no cuentan nada dos veces. Los gastos son egresos con `activoRelacionadoId`. */
(()=>{
const lista=()=>state.balance?.activos||[];
const buscar=id=>lista().find(a=>a.id===id);
const principalDe=a=>a?.principalId?buscar(a.principalId):null;
const hijosDe=id=>lista().filter(a=>a.principalId===id);
const gastosDe=id=>(state.egresos||[]).filter(e=>e.activoRelacionadoId===id);
const vendido=(a,corte=hoyISO())=>!!a?.venta&&a.venta.fecha<=corte;
const enlazable=a=>a&&!a.gestionDeposit&&!a.principalId&&!a.venta;

/* Una tasación del principal reemplaza las mejoras anteriores a ella. */
function incluidaDesde(a,corte){
    if(a?.relacion!=='mejora')return null;
    const v=(principalDe(a)?.valoraciones||[]).filter(x=>x.fecha>=a.fecha&&x.fecha<=corte).map(x=>x.fecha).sort()[0];
    return v||null;
}
const cambiosBase=cambiosValor;
/* Desde la venta el activo deja de depreciarse y de valer. */
cambiosValor=function(a,corte){const hasta=incluidaDesde(a,corte)||corte;return cambiosBase(a,a.venta&&a.venta.fecha<hasta?a.venta.fecha:hasta);};
const valorBase=valorActivo;
valorActivo=function(a,corte=hoyISO()){return vendido(a,corte)||incluidaDesde(a,corte)?0:valorBase(a,corte);};

/* ── Registro ── */
let pendiente=null;
const abrirBase=abrirActivo;
abrirActivo=function(principalId='',relacion='relacionado'){
    abrirBase();
    const opciones=lista().filter(enlazable);
    if(!opciones.length)return;
    $id('act-nombre').closest('label').insertAdjacentHTML('afterend',
        `<div class="grid grid-cols-2 gap-3"><label class="text-xs font-bold text-slate-500">Parte de<select id="act-principal" class="input-premium" onchange="ActivosRel.sync()"><option value="">Ninguno · activo principal</option>${opciones.map(a=>`<option value="${esc(a.id)}">${esc(a.nombre)}</option>`).join('')}</select></label><label class="text-xs font-bold text-slate-500">Relación<select id="act-relacion" class="input-premium" onchange="ActivosRel.sync()"><option value="relacionado">Relacionado · tiene vida propia</option><option value="mejora">Mejora · ya es parte de él</option></select></label></div>`);
    $id('act-principal').value=typeof principalId==='string'?principalId:'';
    $id('act-relacion').value=relacion;
    sync();
};
function sync(){
    const p=buscar($id('act-principal')?.value),rel=$id('act-relacion');
    if(!rel)return;
    rel.disabled=!p;
    if(p&&rel.value==='mejora'&&$id('act-modo')){
        const c=condicionValor(p);
        $id('act-modo').value=c.modo;$id('act-tasa').value=c.tasa;syncModoActivo('act');
    }
}
const guardarBase=guardarActivo;
guardarActivo=function(e){
    const p=buscar($id('act-principal')?.value),relacion=$id('act-relacion')?.value==='mejora'?'mejora':'relacionado';
    if(p&&relacion==='mejora'&&$id('act-fecha').value<p.fecha){e.preventDefault();return showToast('La mejora no puede ser anterior al activo principal.','error');}
    const antes=new Set(lista().map(a=>a.id));
    guardarBase(e);
    const nuevo=lista().find(a=>!antes.has(a.id));
    if(!nuevo||!p)return;
    nuevo.principalId=p.id;nuevo.relacion=relacion;
    if(!persistir()){delete nuevo.principalId;delete nuevo.relacion;return;}
    renderAll();renderActivos();ver(p.id);
};

/* ── Enlaces ── */
function vincular(principalId){
    const a=buscar($id('rel-vincular')?.value),p=buscar(principalId);
    if(!enlazable(a)||!enlazable(p)||a===p||hijosDe(a.id).length)return showToast('Elige un activo sin relaciones.','error');
    a.principalId=p.id;a.relacion='relacionado';
    if(!persistir()){delete a.principalId;delete a.relacion;return;}
    renderAll();renderActivos();ver(p.id);
}
function desvincular(id){
    const a=buscar(id);if(!a?.principalId)return;
    const {principalId,relacion}=a;
    delete a.principalId;delete a.relacion;
    if(!persistir()){Object.assign(a,{principalId,relacion});return;}
    renderAll();renderActivos();ver(principalId);
}

/* ── Gastos que solo mantienen el activo ── */
function abrirGasto(id){
    const p=buscar(id);if(!p)return;
    const cuentas=cuentasBal().map(c=>`<option value="${esc(c.id)}">${esc(c.nombre)} · disponible ${rd(saldoCuenta(c))}</option>`).join('');
    abrirModal('Gasto · '+p.nombre,`<form onsubmit="ActivosRel.guardarGasto(event,this.dataset.id)" data-id="${esc(id)}" class="space-y-4"><label class="block text-xs font-bold text-slate-500">Concepto<input id="rel-concepto" required maxlength="150" placeholder="Ej.: pintura, reparación, protector" class="input-premium"></label><div class="grid grid-cols-2 gap-3"><label class="text-xs font-bold text-slate-500">Monto (DOP)<input id="rel-monto" type="number" min="0.01" step="0.01" required class="input-premium"></label><label class="text-xs font-bold text-slate-500">Fecha<input id="rel-fecha" type="date" required max="${hoyISO()}" value="${hoyISO()}" class="input-premium"></label></div><label class="block text-xs font-bold text-slate-500">Pagar desde<select id="rel-cuenta" class="input-premium"><option value="">Solo registrar el egreso (no descontar de una cuenta)</option>${cuentas}</select></label><p class="text-xs text-slate-500">Se registra como gasto operativo. No aumenta el valor del activo.</p><button type="submit" class="${BTN_DARK} w-full">Guardar gasto</button></form>`,'max-w-xl');
}
function guardarGasto(e,id){
    e.preventDefault();
    const p=buscar(id),concepto=$id('rel-concepto').value.trim(),monto=cents(Number($id('rel-monto').value)),fecha=$id('rel-fecha').value,cid=$id('rel-cuenta').value;
    if(!p||!concepto||!(monto>0)||!fechaBalanceValida(fecha)||fecha<p.fecha)return showToast('Indica concepto, monto y una fecha desde que tienes el activo.','error');
    const eid=uid('EGR-');let cta=null;
    if(cid){
        cta=cuentasBal().find(c=>c.id===cid);
        const mov={id:uid('CTA-MOV-'),tipo:'EGRESO',monto,fecha,concepto:concepto+' · '+p.nombre,refTipo:'gasto de activo',refId:eid,creadoEn:new Date().toISOString()};
        if(!cta||!cuentaMovValido(cta,[mov]))return showToast('Fondos insuficientes en la cuenta en esa fecha (o la fecha es anterior a su apertura).','error');
        cta.movimientos.push(mov);
    }
    state.egresos.push({id:eid,fecha,concepto:concepto+' · '+p.nombre,monto,categoria_gasto:'Gastos operativos',subcategoriaGasto:'Mantenimiento de activos',clasificacionComercial:Comercial.object([]),metodoPago:cta?cta.tipo:'Efectivo',cuentaId:cta?cta.id:null,activoRelacionadoId:p.id});
    if(!persistir()){state.egresos.pop();if(cta)cta.movimientos.pop();return;}
    updateMonthFilterOptions();renderAll();renderActivos();ver(p.id);showToast('Gasto registrado.');
}
const eliminarBase=eliminarEgreso;
eliminarEgreso=function(id){
    const g=(state.egresos||[]).find(e=>e.id===id);
    eliminarBase(id);
    if(!g?.activoRelacionadoId||!g.cuentaId||state.egresos.some(e=>e.id===id))return;
    const c=cuentasBal().find(x=>x.id===g.cuentaId);if(!c)return;
    c.movimientos=(c.movimientos||[]).filter(m=>m.refId!==id);
    persistir();renderAll();
};

/* ── Venta (baja en cuentas, modelo del costo) ──
   Resultado = precio − gastos de venta − valor en libros (costo − depreciación).
   El dinero recibido es entrada de efectivo, no ingreso por ventas. */
const libros=(a,fecha)=>cents(Number(a.costo)-depAcumulada(a,fecha));
const incluidos=(a,fecha,marcados)=>hijosDe(a.id).filter(h=>!h.venta&&h.fecha<=fecha&&(h.relacion==='mejora'||marcados.includes(h.id)));
const marcadosForm=()=>[...document.querySelectorAll('[data-rel-incluir]:checked')].map(x=>x.value);
const textoResultado=n=>n>0?'Ganancia en venta de activos':n<0?'Pérdida en venta de activos':'Sin ganancia ni pérdida';

function abrirVenta(id){
    const a=buscar(id);if(!a||a.venta||a.gestionDeposit||a.relacion==='mejora')return;
    const hijos=hijosDe(id).filter(h=>!h.venta),sueltos=hijos.filter(h=>h.relacion!=='mejora'),mejoras=hijos.filter(h=>h.relacion==='mejora');
    const cuentas=cuentasBal().map(c=>`<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('');
    const deuda=a.deudaId?(state.balance.pasivos||[]).find(d=>d.id===a.deudaId):null;
    abrirModal('Vender · '+a.nombre,`<form onsubmit="ActivosRel.guardarVenta(event,this.dataset.id)" data-id="${esc(id)}" oninput="ActivosRel.resumenVenta(this.dataset.id)" class="space-y-4"><div class="grid grid-cols-2 gap-3"><label class="text-xs font-bold text-slate-500">¿En cuánto lo vendiste? (DOP)<input id="ven-precio" type="number" min="0" step="0.01" required class="input-premium"></label><label class="text-xs font-bold text-slate-500">Gastos de la venta (comisión, traspaso)<input id="ven-gastos" type="number" min="0" step="0.01" required value="0" class="input-premium"></label><label class="text-xs font-bold text-slate-500">Fecha de la venta<input id="ven-fecha" type="date" required min="${esc(a.fecha)}" max="${hoyISO()}" value="${hoyISO()}" class="input-premium"></label><label class="text-xs font-bold text-slate-500">El dinero entró a<select id="ven-cuenta" class="input-premium">${cuentas}<option value="">No registrar en ninguna cuenta</option></select></label></div><label class="block text-xs font-bold text-slate-500">Comprador (opcional)<input id="ven-comprador" maxlength="150" class="input-premium"></label>${sueltos.length?`<fieldset class="text-xs font-bold text-slate-500"><legend>¿Qué relacionados se van en esta venta?</legend>${sueltos.map(h=>`<label class="flex items-center gap-2 mt-1"><input type="checkbox" data-rel-incluir value="${esc(h.id)}">${esc(h.nombre)}</label>`).join('')}<p class="mt-1 font-normal">Los que no marques quedan como activos independientes.</p></fieldset>`:''}${mejoras.length?`<p class="text-xs text-slate-500">Las mejoras se van con él: ${esc(mejoras.map(h=>h.nombre).join(', '))}.</p>`:''}${deuda&&saldoDeuda(deuda)>0?`<p class="text-xs font-bold text-amber-700">Este activo se financió con ${esc(deuda.nombre)}, que aún debe ${rd(saldoDeuda(deuda))}. La venta no paga la deuda; registra el pago en Pasivos.</p>`:''}<div id="ven-resumen" class="rounded-xl bg-slate-50 p-3 text-sm" aria-live="polite"></div><button type="submit" class="${BTN_DARK} w-full">Registrar venta</button></form>`,'max-w-xl');
    resumenVenta(id);
}
function calculo(id){
    const a=buscar(id),fecha=$id('ven-fecha').value||hoyISO(),precio=cents(Number($id('ven-precio').value)),gastos=cents(Number($id('ven-gastos').value));
    const grupo=[a,...incluidos(a,fecha,marcadosForm())],valorLibros=cents(sumBy(grupo,x=>libros(x,fecha))),neto=cents(precio-gastos);
    return {a,fecha,precio,gastos,neto,grupo,valorLibros,resultado:cents(neto-valorLibros)};
}
function resumenVenta(id){
    const c=calculo(id),linea=(l,v,cl='')=>`<p class="flex justify-between gap-3 ${cl}"><span>${l}</span><strong>${v}</strong></p>`;
    $id('ven-resumen').innerHTML=linea('Dinero que recibes',rd(c.neto))+linea('Valor en libros (costo − depreciación)',rd(c.valorLibros))
        +($id('ven-precio').value===''?'':linea(textoResultado(c.resultado),rd(Math.abs(c.resultado)),c.resultado<0?'text-rose-600':'text-emerald-700'));
}
function guardarVenta(e,id){
    e.preventDefault();
    const c=calculo(id),{a,fecha,precio,gastos,neto,grupo,resultado,valorLibros}=c;
    if(!a||a.venta)return;
    if($id('ven-precio').value===''||!(precio>=0)||!(gastos>=0)||gastos>precio||precio>1e12||!fechaBalanceValida(fecha)||grupo.some(x=>fecha<x.fecha))return showToast('Revisa el precio, los gastos (no mayores que el precio) y la fecha.','error');
    if((state.egresos||[]).some(g=>grupo.some(x=>x.id===g.activoRelacionadoId)&&g.fecha>fecha))return showToast('Hay gastos de este activo posteriores a la fecha de venta.','error');
    const antes=JSON.stringify(state),cid=$id('ven-cuenta').value;
    let cta=null;
    if(cid&&neto>0){
        cta=cuentasBal().find(x=>x.id===cid);
        const mov={id:uid('CTA-MOV-'),tipo:'INGRESO',monto:neto,fecha,concepto:'Venta de activo · '+a.nombre,refTipo:'venta de activo',refId:a.id,creadoEn:new Date().toISOString()};
        if(!cta||!cuentaMovValido(cta,[mov]))return showToast('La fecha es anterior a la apertura de la cuenta.','error');
        cta.movimientos.push(mov);
    }
    const ids=grupo.map(x=>x.id),quedan=hijosDe(a.id).filter(h=>!h.venta&&!ids.includes(h.id));
    a.venta={fecha,precio,gastos,neto,valorLibros,resultado,comprador:$id('ven-comprador').value.trim(),cuentaId:cta?cta.id:null,incluidos:ids.slice(1),liberados:quedan.map(h=>({id:h.id,relacion:h.relacion}))};
    for(const h of grupo.slice(1))h.venta={fecha,precio:0,gastos:0,neto:0,valorLibros:libros(h,fecha),resultado:0,incluidoEn:a.id};
    for(const h of quedan){delete h.principalId;delete h.relacion;}
    if(!persistir()){state=JSON.parse(antes);return;}
    cerrarModal();updateMonthFilterOptions();renderAll();renderActivos();showToast('Venta registrada · '+textoResultado(resultado)+(resultado?' '+rd(Math.abs(resultado)):'')+'.');
}
function anularVenta(id){
    const a=buscar(id);if(!a?.venta||a.venta.incluidoEn)return;
    if(!confirm('¿Anular la venta de '+a.nombre+'? Vuelve a tus activos y se retira la entrada de dinero.'))return;
    const antes=JSON.stringify(state),v=a.venta;
    if(v.cuentaId){
        const c=cuentasBal().find(x=>x.id===v.cuentaId);
        if(c){
            c.movimientos=c.movimientos.filter(m=>!(m.refId===a.id&&m.refTipo==='venta de activo'));
            if(!cuentaMovValido(c,[])){state=JSON.parse(antes);return showToast('Ese dinero ya se usó en '+c.nombre+'; la cuenta quedaría en negativo.','error');}
        }
    }
    for(const x of [a,...(v.incluidos||[]).map(buscar).filter(Boolean)])delete x.venta;
    for(const l of v.liberados||[]){const h=buscar(l.id);if(h&&!h.principalId&&!h.venta){h.principalId=a.id;h.relacion=l.relacion;}}
    if(!persistir()){state=JSON.parse(antes);return;}
    updateMonthFilterOptions();renderAll();renderActivos();verVendidos();showToast('Venta anulada.','info');
}
function verVendidos(){
    const ventas=lista().filter(a=>a.venta&&!a.venta.incluidoEn).sort((a,b)=>b.venta.fecha.localeCompare(a.venta.fecha));
    const filas=ventas.map(a=>{const v=a.venta,n=(v.incluidos||[]).length;return `<tr><td><strong>${esc(a.nombre)}</strong><p class="text-xs text-slate-500">${esc([v.fecha,v.comprador,n?'+ '+n+' incluido(s)':''].filter(Boolean).join(' · '))}</p></td><td class="money">${rd(v.neto)}</td><td class="money">${rd(v.valorLibros)}</td><td class="money ${v.resultado<0?'text-rose-600':'text-emerald-700'}">${v.resultado<0?'− ':''}${rd(Math.abs(v.resultado))}</td><td class="money">${boton('Anular','anularVenta',a.id)}</td></tr>`;}).join('')||'<tr><td colspan="5">Aún no has vendido activos.</td></tr>';
    abrirModal('Activos vendidos',`<div class="overflow-auto custom-scrollbar max-h-[55vh]"><table class="w-full refine-table text-left"><thead><tr><th>Activo</th><th class="money">Recibido</th><th class="money">Valor en libros</th><th class="money">Ganancia / pérdida</th><th></th></tr></thead><tbody>${filas}</tbody><tfoot><tr><td><strong>Total</strong></td><td class="money"><strong>${rd(sumBy(ventas,a=>a.venta.neto))}</strong></td><td></td><td class="money"><strong>${rd(cents(sumBy(ventas,a=>a.venta.resultado)))}</strong></td><td></td></tr></tfoot></table></div>`,'max-w-4xl');
}

/* Los vendidos salen del directorio y de los totales a partir de su fecha de venta. */
const directorioBase=datosDirectorioActivos;
datosDirectorioActivos=function(T,ls,ctas,productos){return directorioBase(T,ls.filter(a=>!vendido(a,T.corte)),ctas,productos);};
const totalesBase=balanceTotales;
balanceTotales=function(corte){
    const T=totalesBase(corte),fuera=lista().filter(a=>a.fecha<=corte&&vendido(a,corte));
    if(fuera.length){T.costo=cents(T.costo-sumBy(fuera,a=>a.costo));T.dep=cents(T.dep-sumBy(fuera,a=>depAcumulada(a,corte)));}
    return T;
};

/* ── Vistas ── */
const conjunto=(p,corte)=>cents([p,...hijosDe(p.id).filter(h=>h.fecha<=corte)].reduce((s,a)=>s+valorActivo(a,corte),0));
const etiqueta=(a,corte)=>a.relacion!=='mejora'?'Relacionado':incluidaDesde(a,corte)?'Mejora · incluida en la tasación':'Mejora';
const fila=(nombre,tipo,valor,accion='')=>`<tr><td>${nombre}</td><td class="text-xs text-slate-500">${tipo}</td><td class="money">${valor}</td><td class="money">${accion}</td></tr>`;
const boton=(texto,fn,id)=>`<button type="button" class="secondary-action" data-id="${esc(id)}" onclick="ActivosRel.${fn}(this.dataset.id)">${texto}</button>`;
const tabla=(filas,pie)=>`<div class="overflow-auto custom-scrollbar max-h-[50vh]"><table class="w-full refine-table text-left"><thead><tr><th>Activo</th><th>Tipo</th><th class="money">Valor actual</th><th></th></tr></thead><tbody>${filas}</tbody><tfoot>${pie}</tfoot></table></div>`;

function ver(id){
    const p=buscar(id);if(!p)return;
    const corte=corteBalance(),hijos=hijosDe(p.id).filter(h=>h.fecha<=corte&&!vendido(h,corte)),gastos=gastosDe(p.id).filter(g=>g.fecha<=corte);
    const libres=lista().filter(a=>enlazable(a)&&a.id!==p.id&&!hijosDe(a.id).length);
    const filas=fila(`<strong>${esc(p.nombre)}</strong>`,'Principal · valor propio',rd(valorActivo(p,corte)))
        +hijos.map(h=>fila('↳ '+esc(h.nombre),etiqueta(h,corte),rd(valorActivo(h,corte)),(h.relacion==='mejora'?'':boton('Vender','abrirVenta',h.id)+' ')+boton('Separar','desvincular',h.id))).join('');
    const gastosHtml=gastos.length?`<h4 class="font-black text-sm mt-2">Gastos · no suman valor</h4><div class="overflow-auto custom-scrollbar max-h-[20vh]"><table class="w-full refine-table text-left"><tbody>${gastos.sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(g=>fila(esc(g.concepto),esc(g.fecha),rd(g.monto))).join('')}</tbody><tfoot>${fila('<strong>Total gastado</strong>','',`<strong>${rd(sumBy(gastos,g=>g.monto))}</strong>`)}</tfoot></table></div>`:'';
    abrirModal('Composición · '+p.nombre,`<div class="space-y-3">${tabla(filas,fila('<strong>Valor del conjunto</strong>','',`<strong id="rel-total">${rd(conjunto(p,corte))}</strong>`))}${gastosHtml}<div class="flex flex-wrap gap-2"><button type="button" class="secondary-action" data-id="${esc(id)}" onclick="abrirActivo(this.dataset.id,'mejora')">+ Mejora</button><button type="button" class="secondary-action" data-id="${esc(id)}" onclick="abrirActivo(this.dataset.id,'relacionado')">+ Relacionado</button>${boton('+ Gasto','abrirGasto',id)}${boton('Vender','abrirVenta',id)}${boton('Ver todos','verTodos','')}</div>${libres.length?`<div class="flex items-end gap-2"><label class="text-xs font-bold text-slate-500 flex-1">Vincular un activo ya registrado<select id="rel-vincular" class="input-premium">${libres.map(a=>`<option value="${esc(a.id)}">${esc(a.nombre)}</option>`).join('')}</select></label>${boton('Vincular','vincular',id)}</div>`:''}</div>`,'max-w-3xl');
}
function verTodos(){
    const corte=corteBalance(),visibles=lista().filter(a=>a.fecha<=corte&&!vendido(a,corte));
    // Un relacionado cuyo principal aún no existe al corte se muestra suelto, para no omitirlo.
    const raices=visibles.filter(a=>!a.principalId||!visibles.some(p=>p.id===a.principalId));
    const filas=raices.map(p=>{
        const hijos=visibles.filter(h=>h.principalId===p.id);
        return fila(`<strong>${esc(p.nombre)}</strong>`,esc(p.tipo)+(hijos.length?' · conjunto '+rd(conjunto(p,corte)):''),rd(valorActivo(p,corte)),p.gestionDeposit?'':boton('Abrir','ver',p.id))
            +hijos.map(h=>fila('↳ '+esc(h.nombre),etiqueta(h,corte),rd(valorActivo(h,corte)))).join('');
    }).join('')||fila('No hay activos al corte.','','');
    abrirModal('Todos los activos',tabla(filas,fila('<strong>Total</strong>','',`<strong id="rel-total">${rd(cents(visibles.reduce((s,a)=>s+valorActivo(a,corte),0)))}</strong>`)),'max-w-3xl');
}

/* ── Directorio ── */
const detalleBase=tablaDetalleActivo;
tablaDetalleActivo=function(g,T){
    const r=detalleBase.apply(this,arguments);
    if(g.nombre==='Inventario'||g.nombre==='Efectivo y cuentas')return r;
    const t=document.createElement('tbody');t.innerHTML=r.body;
    for(const tr of t.querySelectorAll('tr[data-foco]')){
        const a=buscar(tr.dataset.foco);if(!a||a.gestionDeposit)continue;
        const p=principalDe(a),n=hijosDe(a.id).length;
        const nota=p?(a.relacion==='mejora'?'Mejora de ':'Relacionado con ')+p.nombre:n?n+(n===1?' relacionado':' relacionados'):'';
        if(nota)tr.cells[0].insertAdjacentHTML('beforeend',`<p class="text-xs font-bold text-indigo-600">${esc(nota)}</p>`);
        const valor=tr.querySelector('td:nth-child(5)'),marca=valor?.querySelector('p');
        if(incluidaDesde(a,T.corte)){
            if(marca){marca.className='text-xs';marca.textContent='Incluida en la tasación';}
            tr.querySelector('[onclick^="abrirCondicionActivo"],[onclick^="abrirValoracion"]')?.remove();
        }
        // La plusvalía del principal no incluye lo que ya se invirtió en las mejoras que la tasación absorbió.
        const absorbido=sumBy(hijosDe(a.id).filter(h=>h.fecha<=T.corte&&incluidaDesde(h,T.corte)),h=>cents(h.costo-depAcumulada(h,T.corte)));
        if(absorbido&&marca){
            const plus=cents(valorActivo(a,T.corte)-(a.costo-depAcumulada(a,T.corte))-absorbido);
            marca.className='text-xs '+(plus>=0?'text-emerald-700':'text-rose-600');
            marca.textContent=(plus>=0?'Plusvalía ':'Minusvalía ')+rd(Math.abs(plus));
        }
        tr.cells[tr.cells.length-1].insertAdjacentHTML('beforeend',boton('Composición','ver',p?p.id:a.id)+(a.relacion==='mejora'||a.venta?'':boton('Vender','abrirVenta',a.id)));
    }
    return {...r,body:t.innerHTML};
};
const renderBase=renderActivos;
renderActivos=function(){
    const r=renderBase.apply(this,arguments),titulo=$id('activos-titulo');
    if(titulo&&!$id('rel-todos'))titulo.insertAdjacentHTML('afterend','<button id="rel-todos" type="button" class="secondary-action" onclick="ActivosRel.verTodos()">Ver todos los activos</button><button type="button" class="secondary-action" onclick="ActivosRel.verVendidos()">Vendidos</button>');
    return r;
};

window.ActivosRel={abrirVenta,resumenVenta,guardarVenta,anularVenta,verVendidos,sync,ver,verTodos,vincular,desvincular,abrirGasto,guardarGasto};
})();
