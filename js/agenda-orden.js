/* öken · Agenda (negocio principal): reagendar y cancelar desde la misma orden.
   «Cancelar orden» anula la venta: devuelve las unidades al inventario y el dinero a la cuenta. */
(function(){
  if(businessTemplate==='liquor')return;
  const orden=()=>state.ventas.find(x=>x.id===$id('agenda-orden-id').value);
  function montar(){
    const selector=$id('agenda-modal-estado'),bloque=selector.parentElement,guardar=document.querySelector('#modal-agenda button[onclick="guardarEstadoAgenda()"]');
    const fecha=document.createElement('div');fecha.id='agenda-reagendar';
    fecha.innerHTML='<div><label for="agenda-nueva-fecha">Fecha de entrega</label><input type="date" id="agenda-nueva-fecha" class="input-premium"></div><div><label for="agenda-nueva-hora">Hora</label><input type="time" id="agenda-nueva-hora" class="input-premium"></div>';
    bloque.before(fecha);
    const cobro=document.createElement('p');cobro.id='agenda-modal-total';$id('agenda-modal-orden').after(cobro);
    const cancelar=document.createElement('button');cancelar.type='button';cancelar.id='agenda-cancelar-orden';cancelar.textContent='Cancelar orden';
    cancelar.onclick=()=>{const id=orden()?.id;if(!id)return;anularVenta(id);if(!state.ventas.some(x=>x.id===id))cerrarModalAgenda();};
    guardar.after(cancelar);
  }
  function pintar(){
    const v=orden();if(!v)return;
    $id('agenda-modal-orden').textContent='ORDEN: '+(window.numeroFactura?.(v.id)||v.id);
    const abierta=agendaEstado(v)==='Planificada',selector=$id('agenda-modal-estado');
    const lleva=(v.detalle||[]).map(d=>d.cantidad+'× '+d.nombre).join(', ');
    $id('agenda-modal-total').innerHTML=`<strong>${abierta?'Total ':''}${rd(v.total)}</strong><span title="${esc(lleva)}">${esc(lleva)}</span>`;
    /* La fecha nueva ya es el reagendado, y cancelar tiene su botón. */
    for(const o of [...selector.options])if(o.value==='Reprogramada'||(o.value==='Cancelada'&&agendaEstado(v)!=='Cancelada'))o.remove();
    $id('agenda-reagendar').hidden=!abierta;$id('agenda-cancelar-orden').hidden=!abierta;
    $id('agenda-modal-fecha').parentElement.hidden=abierta;
    $id('agenda-nueva-fecha').value=String(v.fecha_entrega||'').slice(0,10);
    $id('agenda-nueva-hora').value=v.hora_entrega||'';
  }
  function reagendar(){
    const v=orden();if(!v||agendaEstado(v)!=='Planificada')return false;
    const fecha=$id('agenda-nueva-fecha').value,hora=$id('agenda-nueva-hora').value;
    if(fecha===String(v.fecha_entrega||'').slice(0,10)&&hora===(v.hora_entrega||''))return false;
    if(!fecha){showToast('Elige la nueva fecha de entrega.','error');return true;}
    if(fecha<String(v.fecha).slice(0,10)){showToast('La entrega no puede ser antes de la venta.','error');return true;}
    const antes={...v},entregada=$id('agenda-modal-estado').value==='Entregada';
    v.fecha_entrega=fecha;v.hora_entrega=hora;v.estado_entrega=entregada?'Entregada':'Reprogramada';
    if(entregada)v.fecha_entregada_real=new Date().toISOString();
    v.historial_estados=[...(v.historial_estados||[]),{estado:v.estado_entrega,fecha:new Date().toISOString(),nota:'Reagendada para '+fecha+(hora?' '+hora:'')}];
    if(!persistir()){Object.keys(v).forEach(k=>delete v[k]);Object.assign(v,antes);return true;}
    renderAll();renderAgenda();cerrarModalAgenda();
    showToast('Orden reagendada para el '+fecha.split('-').reverse().join('/')+'.');
    return true;
  }
  window.addEventListener('load',()=>{
    montar();
    const abrir=abrirModalAgenda;abrirModalAgenda=function(id){const r=abrir.apply(this,arguments);pintar();return r;};
    /* La Cronología abre en lo que falta por entregar, no en el día 1. */
    const vista=setAgendaView;setAgendaView=function(tipo){
      const r=vista.apply(this,arguments);
      if(tipo==='TIMELINE')requestAnimationFrame(()=>{
        const caja=$id('agenda-view-timeline'),marca=caja.querySelector('.agenda-card-tag.plan')?.closest('.agenda-desk-card');if(!marca)return;
        let s=marca.parentElement;while(s&&s!==caja&&s.scrollHeight<=s.clientHeight+2)s=s.parentElement;
        if(s)s.scrollTop+=marca.getBoundingClientRect().top-s.getBoundingClientRect().top-8;
      });
      return r;
    };
    const guardar=guardarEstadoAgenda;guardarEstadoAgenda=function(){
      /* Un pago escrito y sin «Guardar» también se guarda. */
      const pago=$id('agenda-envio-pagado');
      if(pago&&pago.value!==''&&pago.value!==pago.defaultValue&&!window.EnvioInterno?.confirmar(orden()?.id))return;
      return reagendar()?undefined:guardar.apply(this,arguments);
    };
  });
})();
