/* öken · Bancos: la institución se crea una vez y de ella cuelgan sus cuentas, tarjetas y préstamos.
   El vínculo es el nombre guardado en `entidad`, así que las cuentas y deudas anteriores aparecen solas. */
(()=>{
const TIPOS=['Banco','Asociación de ahorros y préstamos','Cooperativa','Financiera','Otra institución'];
const DEUDAS={'Tarjeta de crédito':'Tarjeta de crédito','Préstamo bancario':'Préstamo','Financiamiento de proveedor':'Financiamiento de proveedor'};
const DE_BANCO=['Banco','Entidad financiera no bancaria'];
const clave=x=>String(x||'').trim().toLowerCase();
const cuentas=()=>state.balance?.cuentas||[];
const pasivos=()=>state.balance?.pasivos||[];
const esCaja=c=>clave(c.tipo).includes('caja')||clave(c.tipo)==='efectivo';
const deBanco=d=>!d.proveedorId&&!d.proveedorNombre&&(DE_BANCO.includes(tipoAcreedor(d))||d.tipo==='Tarjeta de crédito');

function lista(){
    const m=new Map((state.balance?.bancos||[]).map(b=>[clave(b.nombre),b]));
    for(const n of [...cuentas().filter(c=>!esCaja(c)).map(c=>c.entidad),...pasivos().filter(deBanco).map(d=>d.entidad)])
        if(clave(n)&&!m.has(clave(n)))m.set(clave(n),{nombre:n.trim(),tipo:'Banco'});
    return [...m.values()].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
}
function crear(nombre,tipo){
    nombre=String(nombre||'').trim();
    if(!nombre){showToast('Escribe el nombre del banco.','error');return null;}
    const existe=lista().find(b=>clave(b.nombre)===clave(nombre));
    if(existe){showToast('Ese banco ya estaba creado.','info');return existe;}
    const b={id:uid('BAN-'),nombre:nombre.slice(0,80),tipo:TIPOS.includes(tipo)?tipo:TIPOS[0]};
    (state.balance.bancos||=[]).push(b);
    if(!persistir()){state.balance.bancos.pop();return null;}
    showToast('Banco creado.');return b;
}
const camposNuevo=id=>`<input id="${id}-nombre" maxlength="80" class="input-premium" placeholder="Ej.: Banco Popular" aria-label="Nombre del banco"><select id="${id}-tipo" class="input-premium" aria-label="Tipo de institución">${TIPOS.map(t=>`<option>${t}</option>`).join('')}</select>`;
const opciones=valor=>{
    const l=lista(),falta=valor&&!l.some(b=>clave(b.nombre)===clave(valor));
    return `<option value="">Sin banco</option>${(falta?[{nombre:valor},...l]:l).map(b=>`<option value="${esc(b.nombre)}" ${clave(b.nombre)===clave(valor)?'selected':''}>${esc(b.nombre)}</option>`).join('')}`;
};
/* Convierte el campo de texto de la entidad en un selector de bancos con «+»; el texto sigue siendo lo que se guarda. */
function selector(input,activo){
    if(!input)return;
    let caja=$id(input.id+'-banco');
    if(!caja){
        if(!activo)return;
        input.insertAdjacentHTML('afterend',`<div id="${input.id}-banco" class="ban-campo"><div class="ban-fila"><select class="input-premium" aria-label="Banco">${opciones(input.value)}</select><button type="button" class="secondary-action" aria-label="Crear banco">+ Banco</button></div><div class="ban-nuevo" hidden>${camposNuevo(input.id+'-nb')}<button type="button" class="${BTN_DARK}">Crear</button></div></div>`);
        caja=$id(input.id+'-banco');
        const sel=caja.querySelector('select'),nuevo=caja.querySelector('.ban-nuevo'),[mas,ok]=caja.querySelectorAll('button');
        sel.onchange=()=>{input.value=sel.value;input.dispatchEvent(new Event('input',{bubbles:true}));};
        mas.onclick=()=>{nuevo.hidden=!nuevo.hidden;if(!nuevo.hidden)$id(input.id+'-nb-nombre').focus();};
        const guardar=()=>{const b=crear($id(input.id+'-nb-nombre').value,$id(input.id+'-nb-tipo').value);if(!b)return;sel.innerHTML=opciones(b.nombre);sel.onchange();$id(input.id+'-nb-nombre').value='';nuevo.hidden=true;};
        ok.onclick=guardar;
        $id(input.id+'-nb-nombre').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();guardar();}};
    }
    caja.hidden=!activo;input.hidden=activo;
    if(activo){const sel=caja.querySelector('select');sel.innerHTML=opciones(input.value);}
}

/* ── Deuda ── */
const syncAcreedorBase=syncAcreedorPasivo;
syncAcreedorPasivo=function(){
    syncAcreedorBase();
    selector($id('pas-entidad'),DE_BANCO.includes($id('pas-acreedor-tipo')?.value));
};
const syncTipoBase=syncPasivoTipo;
syncPasivoTipo=function(){
    syncTipoBase();
    if($id('pas-acreedor-tipo')&&$id('pas-tipo').value==='Tarjeta de crédito'){$id('pas-acreedor-tipo').value='Banco';syncAcreedorPasivo();}
};

/* ── Cuenta ── */
const abrirCuentaBase=abrirCuenta;
abrirCuenta=function(){
    abrirCuentaBase();
    const tipo=$id('cta-tipo'),sync=()=>selector($id('cta-entidad'),!esCaja({tipo:tipo.value}));
    tipo.addEventListener('change',sync);sync();
};

/* ── Activo comprado sin pagar (tarjeta o préstamo nuevo) ── */
const NUEVA='__nueva__';
const abrirActivoBase=abrirActivo;
abrirActivo=function(...args){
    abrirActivoBase(...args);
    const sel=$id('act-deuda');if(!sel)return;
    sel.insertAdjacentHTML('beforeend',`<option value="${NUEVA}">+ Nueva tarjeta o préstamo…</option>`);
    $id('act-deuda-wrap').insertAdjacentHTML('afterend',`<div id="act-nueva" class="ban-deuda" hidden><label class="text-xs font-bold text-slate-500">¿Con qué lo compraste?<select id="act-nueva-tipo" class="input-premium">${Object.entries(DEUDAS).map(([v,t])=>`<option value="${esc(v)}">${t}</option>`).join('')}</select></label><label class="text-xs font-bold text-slate-500">Banco<input id="act-nueva-entidad" class="input-premium" maxlength="80"></label><label class="text-xs font-bold text-slate-500">Nombre de la tarjeta o préstamo<input id="act-nueva-nombre" class="input-premium" maxlength="150" placeholder="Ej.: Visa Platinum"></label><label class="text-xs font-bold text-slate-500">Fecha límite de pago (opcional)<input id="act-nueva-vence" type="date" class="input-premium"></label></div>`);
    selector($id('act-nueva-entidad'),true);
    const sync=()=>{$id('act-nueva').hidden=$id('act-origen').value!=='financiado'||sel.value!==NUEVA;};
    sel.addEventListener('change',sync);
    $id('act-origen').addEventListener('change',()=>{if($id('act-origen').value==='financiado'&&!pasivos().length)sel.value=NUEVA;sync();});
    sync();
};
const guardarActivoBase=guardarActivo;
guardarActivo=function(e){
    const sel=$id('act-deuda');
    if($id('act-origen')?.value!=='financiado'||sel?.value!==NUEVA)return guardarActivoBase(e);
    e.preventDefault();
    const tipo=$id('act-nueva-tipo').value,entidad=$id('act-nueva-entidad').value.trim(),fecha=$id('act-fecha').value;
    const nombre=$id('act-nueva-nombre').value.trim()||[DEUDAS[tipo],entidad].filter(Boolean).join(' ');
    if(!fechaBalanceValida(fecha))return showToast('Indica la fecha de la compra.','error');
    const vence=$id('act-nueva-vence').value||null;
    if(vence&&(!fechaVencimientoValida(vence)||vence<fecha))return showToast('El pago no puede vencer antes de la compra.','error');
    /* Si ya existe esa tarjeta, la compra se suma a ella. */
    let d=pasivos().find(x=>x.tipo===tipo&&clave(x.nombre)===clave(nombre)&&clave(x.entidad)===clave(entidad)&&x.fecha<=fecha),creada=false;
    if(!d){
        d={id:uid('PAS-'),nombre,tipo,entidad,fecha,vencimiento:vence,tasaAnual:null,proveedorId:null,proveedorNombre:'',acreedorTipo:entidad?'Banco':'Sin clasificar',movimientos:[]};
        state.balance.pasivos.push(d);creada=true;
    }
    sel.insertAdjacentHTML('beforeend',`<option value="${esc(d.id)}">${esc(d.nombre)}</option>`);sel.value=d.id;
    const antes=new Set((state.balance.activos||[]).map(a=>a.id));
    guardarActivoBase(e);
    if(!(state.balance.activos||[]).some(a=>!antes.has(a.id))){
        if(creada)state.balance.pasivos=pasivos().filter(x=>x!==d);
        sel.querySelector(`option[value="${d.id}"]`)?.remove();sel.value=NUEVA;
    }
};

/* ── Vista de bancos ── */
let actual='';
function ver(nombre){
    const l=lista();
    actual=(l.find(b=>clave(b.nombre)===clave(nombre??actual))||l[0])?.nombre||'';
    const hoy=hoyISO(),b=l.find(x=>x.nombre===actual);
    const susCuentas=n=>cuentas().filter(c=>!esCaja(c)&&clave(c.entidad)===clave(n));
    const susDeudas=n=>pasivos().filter(d=>deBanco(d)&&clave(d.entidad)===clave(n));
    const tienes=n=>cents(sumBy(susCuentas(n),c=>saldoCuenta(c,hoy))),debes=n=>cents(sumBy(susDeudas(n),d=>saldoDeuda(d,hoy)));
    const fila=(nombre,detalle,valor,id)=>`<${id?'button type="button" data-deuda="'+esc(id)+'"':'div'} class="ban-prod"><span><strong>${esc(nombre)}</strong><small>${esc(detalle)}</small></span><b>${rd(valor)}</b></${id?'button':'div'}>`;
    const grupo=(titulo,filas,accion,etiqueta)=>`<section><header><h4>${titulo}</h4><button type="button" class="secondary-action" data-nuevo="${accion}">+ ${etiqueta}</button></header>${filas||'<p class="ban-vacio">Ninguno todavía.</p>'}</section>`;
    let detalle='<p class="ban-vacio">Crea tu primer banco para añadirle cuentas, tarjetas y préstamos.</p>';
    if(b){
        const cs=susCuentas(b.nombre),ds=susDeudas(b.nombre),filasDeuda=x=>x.map(d=>fila(d.nombre,d.tipo,saldoDeuda(d,hoy),d.id)).join('');
        detalle=`<div class="ban-resumen"><div><small>${esc(b.tipo)}</small><h3>${esc(b.nombre)}</h3></div><div><small>Tienes</small><strong>${rd(tienes(b.nombre))}</strong></div><div><small>Debes</small><strong>${rd(debes(b.nombre))}</strong></div></div>`
            +grupo('Cuentas',cs.map(c=>fila(c.nombre,c.tipo,saldoCuenta(c,hoy))).join(''),'cuenta','Cuenta')
            +grupo('Tarjetas',filasDeuda(ds.filter(d=>d.tipo==='Tarjeta de crédito')),'tarjeta','Tarjeta')
            +grupo('Préstamos y financiamientos',filasDeuda(ds.filter(d=>d.tipo!=='Tarjeta de crédito')),'prestamo','Préstamo');
    }
    abrirModal('Bancos',`<div class="ban"><aside><div class="ban-lista">${l.map(x=>`<button type="button" data-banco="${esc(x.nombre)}" aria-pressed="${x.nombre===actual}"><strong>${esc(x.nombre)}</strong><small>${((n)=>n+(n===1?' producto':' productos'))(susCuentas(x.nombre).length+susDeudas(x.nombre).length)}</small></button>`).join('')}</div><form class="ban-alta">${camposNuevo('ban')}<button type="submit" class="${BTN_DARK}">+ Crear banco</button></form></aside><div class="ban-detalle">${detalle}</div></div>`,'max-w-4xl');
    const raiz=$id('mg-body').querySelector('.ban');
    raiz.querySelector('.ban-alta').onsubmit=e=>{e.preventDefault();const n=crear($id('ban-nombre').value,$id('ban-tipo').value);if(n)ver(n.nombre);};
    raiz.querySelectorAll('[data-banco]').forEach(x=>x.onclick=()=>ver(x.dataset.banco));
    raiz.querySelectorAll('[data-deuda]').forEach(x=>x.onclick=()=>detallePasivo(x.dataset.deuda));
    raiz.querySelectorAll('[data-nuevo]').forEach(x=>x.onclick=()=>nuevo(x.dataset.nuevo,actual));
}
function nuevo(que,banco){
    if(que==='cuenta'){
        abrirCuenta();
        const tipo=$id('cta-tipo'),o=[...tipo.options].find(o=>!esCaja({tipo:o.value}));
        if(o){tipo.value=o.value;tipo.dispatchEvent(new Event('change'));}
        $id('cta-entidad').value=banco;selector($id('cta-entidad'),true);
        return;
    }
    abrirPasivo();
    $id('pas-tipo').value=que==='tarjeta'?'Tarjeta de crédito':'Préstamo bancario';syncPasivoTipo();
    if($id('pas-acreedor-tipo')){$id('pas-acreedor-tipo').value='Banco';}
    $id('pas-entidad').value=banco;syncAcreedorPasivo();validarRegistroPasivo();
}
window.Bancos={ver,lista,crear};

for(const vista of ['activos','pasivos']){
    const barra=document.querySelector(`#view-${vista} h2.sr-only`)?.parentElement;
    barra?.querySelector('h2').insertAdjacentHTML('afterend','<button type="button" class="secondary-action" onclick="Bancos.ver()">Bancos</button>');
}
})();
