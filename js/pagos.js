/* öken · Próximos pagos: junta en un solo sitio lo que hay que pagar y cuándo, como los compromisos de viver.
   Usa los mismos cálculos de cortes y cuotas de Pasivos. Solo lee: no registra ni cambia nada. */
(()=>{
const corta=f=>f.split('-').reverse().join('/');
function lista(hoy=hoyISO()){
    const filas=[];
    for(const d of state.balance.pasivos||[]){
        if(d.fecha>hoy)continue;
        const saldo=saldoDeuda(d,hoy);if(!(saldo>0))continue;
        const tipo=reglaViveAlCorte(d,hoy)?.tipo,base={id:d.id,nombre:d.nombre,entidad:d.entidad||'',tarjeta:d.tipo==='Tarjeta de crédito'};
        if(tipo==='tarjeta'){
            const t=VivePasivos.tarjeta(d,hoy);if(!t)continue;
            const vencen=Object.entries(t.dueMap).filter(([,m])=>m>0).sort();
            vencen.forEach(([fecha,monto],i)=>filas.push({...base,fecha,monto,detalle:'Estado de cuenta'+(i===0&&t.minimo>0?' · mínimo '+rd(t.minimo):'')}));
            /* Lo consumido después del corte: se pagará en la fecha del próximo estado. */
            if(!vencen.length&&t.abierto>0&&t.pagoSiguiente)filas.push({...base,fecha:t.pagoSiguiente,monto:t.abierto,detalle:'Corta el '+corta(t.siguiente)+' · va subiendo',abierto:true});
        }else if(tipo==='prestamo'){
            const s=VivePasivos.seguimientoCuotas(d,hoy),c=s?.siguiente;
            if(c)filas.push({...base,fecha:c.fecha,monto:c.estimado,detalle:'Cuota'+(c.fecha<hoy?' · sin confirmar':'')});
        }else{
            const fecha=fechaVencePasivo(d,hoy);
            filas.push({...base,fecha:fecha||'',monto:saldo,detalle:fecha?d.tipo:d.tipo+' · sin fecha'});
        }
    }
    return filas.sort((a,b)=>(a.fecha||'9999').localeCompare(b.fecha||'9999'));
}
const dentro=(filas,dias)=>filas.filter(f=>f.fecha&&diasEntre(hoyISO(),f.fecha)<=dias);
function cuando(f){
    if(!f.fecha)return '';
    const n=diasEntre(hoyISO(),f.fecha);
    return n<0?'Pasó hace '+(-n)+' d':n===0?'Hoy':n===1?'Mañana':'En '+n+' d';
}
function ver(){
    const filas=lista(),mes=cents(sumBy(dentro(filas,30),f=>f.monto)),tienes=cents(sumBy(cuentasBal(),c=>saldoCuenta(c,hoyISO()))),resto=cents(tienes-mes);
    const tarjeta=(t,v,color)=>`<div class="bg-slate-50 rounded-xl p-4"><p class="text-[11px] font-black text-slate-500">${t}</p><p class="text-xl font-black"${color?' style="color:'+color+'"':''}>${v}</p></div>`;
    abrirModal('Próximos pagos',filas.length?`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${tarjeta('A pagar en 30 días',rd(mes))}${tarjeta('Tienes en cuentas',rd(tienes))}${tarjeta(resto<0?'Te faltan':'Te quedan',rd(Math.abs(resto)),resto<0?'#dc2626':'#059669')}</div>
    <div style="margin-top:12px">${filas.map(f=>{const n=f.fecha?diasEntre(hoyISO(),f.fecha):99,color=n<0?'#dc2626':n<=7?'#c2740b':'';
        return `<button type="button" data-pago="${esc(f.id)}" data-tj="${f.tarjeta?1:''}" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;padding:11px 4px;border-bottom:1px solid rgba(100,116,139,.18)"><span style="width:92px;flex:none"><strong class="text-sm" style="display:block;color:${color}">${cuando(f)||'Sin fecha'}</strong><small class="text-[11px] text-slate-500">${f.fecha?corta(f.fecha):''}</small></span><span style="flex:1;min-width:0"><strong class="text-sm" style="display:block">${esc(f.nombre)}</strong><small class="text-[11px] text-slate-500">${esc([f.entidad,f.detalle].filter(Boolean).join(' · '))}</small></span><strong class="text-sm">${rd(f.monto)}</strong></button>`;}).join('')}</div>`
    :'<p class="text-sm text-slate-500" style="text-align:center;padding:28px 0">No tienes pagos pendientes.</p>','max-w-2xl');
    $id('mg-body').insertAdjacentHTML('beforeend','<button type="button" class="annual-link" style="margin-top:12px" onclick="abrirAgendaPasivos()">Ver detalle por tipo (facturado, cuotas, sin fecha)</button>');
    document.querySelectorAll('#mg-body [data-pago]').forEach(b=>b.onclick=()=>b.dataset.tj&&window.Bancos?Bancos.tarjeta(b.dataset.pago):detallePasivo(b.dataset.pago));
}
/* El botón avisa cuántos pagos caen en los próximos 7 días (o ya pasaron). */
function marcar(){
    let n=0;try{n=dentro(lista(),7).filter(f=>!f.abierto).length;}catch(e){}
    document.querySelectorAll('[data-pagos-boton]').forEach(b=>b.innerHTML='Próximos pagos'+(n?' <span style="display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#dc2626;color:#fff;font-size:11px;font-weight:800;margin-left:4px">'+n+'</span>':''));
}
/* Una sola entrada: el botón del antiguo «Calendario de pagos» abre esta lista, y desde ella se ve el detalle por tipo. */
const boton=document.querySelector('[onclick="abrirAgendaPasivos()"]');
if(boton){boton.setAttribute('onclick','Pagos.ver()');boton.dataset.pagosBoton='';boton.textContent='Próximos pagos';}
const dibujar=renderAll;
renderAll=function(...a){const r=dibujar.apply(this,a);marcar();return r;};
window.Pagos={ver,lista};
window.addEventListener('load',marcar);
marcar();
})();
