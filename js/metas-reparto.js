/* öken · Reparto de la meta del mes entre productos (negocio principal).
   Se reparte con un toque y cada cantidad se puede cambiar; se guarda igual que antes: {global, productos}. */
(()=>{
  if(businessTemplate==='liquor')return; // en licor la ventana queda como estaba
  let filas=[],mes='';
  const entero=v=>Math.max(0,Math.floor(Number(v)||0));
  const global=()=>entero($id('rm-global').value);
  const suma=()=>sumBy(filas,f=>f.meta);
  const unidades=(pid,ok)=>sumBy(state.ventas.filter(v=>ok(String(v.fecha).slice(0,10))),v=>sumBy((v.detalle||[]).filter(d=>d.productoId===pid),d=>d.cantidad));

  /* Reparte `total` en enteros según los pesos, sin perder ni sobrar unidades. */
  function partes(total,pesos){
    const todo=sumBy(pesos),base=todo?pesos:pesos.map(()=>1),div=sumBy(base);
    const exacto=base.map(p=>total*p/div),r=exacto.map(Math.floor);
    let faltan=total-sumBy(r);
    exacto.map((x,i)=>[x-r[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).forEach(([,i])=>{if(faltan>0){r[i]++;faltan--;}});
    return r;
  }

  abrirModalPlanner=function(){
    mes=mesMetaSeleccionado();
    const guardada=state.metasGlobales?.[mes]||{},desde=sumarDias(hoyISO(),-89);
    filas=[...state.catalogo].sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es')).map(p=>({id:p.id,nombre:p.nombre,ruta:rutaCorta(p),
      meta:entero(guardada.productos?.[p.id]),antes:unidades(p.id,f=>f>=desde&&f<=hoyISO()),va:unidades(p.id,f=>f.startsWith(mes)&&f<=hoyISO())}));
    const cuerpo=filas.map((f,i)=>`<tr class="border-b border-slate-100" data-i="${i}"><td class="py-2 pr-3"><p class="font-bold text-slate-700">${esc(f.nombre)}</p><p class="text-[11px] text-slate-400">${esc(f.ruta)}</p></td>
      <td class="text-right text-slate-500">${f.antes}</td><td class="text-right text-slate-500">${f.va}</td>
      <td class="pl-4"><div class="flex items-center justify-end gap-1"><button type="button" class="secondary-action" data-paso="-1" aria-label="Restar a ${esc(f.nombre)}">−</button><input type="number" min="0" step="1" inputmode="numeric" class="input-premium rm-meta text-center" aria-label="Meta ${esc(f.nombre)}" value="${f.meta||''}" placeholder="0"><button type="button" class="secondary-action" data-paso="1" aria-label="Sumar a ${esc(f.nombre)}">+</button></div></td>
      <td class="text-right text-xs font-bold text-slate-500 rm-pct" style="width:64px"></td></tr>`).join('');
    abrirModal('Repartir meta · '+mesLabel(mes),`<form id="rm-form" novalidate>
      <div class="rm-cifras">
        <label class="text-xs font-bold text-slate-500">Meta del mes (unidades)<input id="rm-global" type="number" min="0" step="1" class="input-premium mt-1" value="${guardada.global||''}" placeholder="Ej: 120"></label>
        <div class="bg-slate-50 rounded-2xl px-4 py-2"><p class="text-xs font-bold text-slate-500">Repartido</p><p class="text-2xl font-black" id="rm-suma"></p></div>
        <div class="bg-slate-50 rounded-2xl px-4 py-2"><p class="text-xs font-bold text-slate-500" id="rm-dif-titulo"></p><p class="text-2xl font-black" id="rm-dif"></p></div>
      </div>
      <div class="flex flex-wrap items-center gap-2 mb-2">
        <button type="button" class="secondary-action" data-accion="ventas">Repartir según ventas</button>
        <button type="button" class="secondary-action" data-accion="iguales">Partes iguales</button>
        <button type="button" class="secondary-action" data-accion="limpiar">Borrar reparto</button>
        <button type="button" class="secondary-action" data-accion="ajustar" id="rm-ajustar" hidden></button>
        <input id="rm-buscar" type="search" class="input-premium" style="margin-left:auto;width:220px" placeholder="Buscar producto" autocomplete="off">
      </div>
      <div class="overflow-auto custom-scrollbar" style="max-height:42vh"><table class="w-full text-sm"><thead><tr class="text-[11px] text-slate-500 border-b border-slate-200"><th class="text-left py-2">Producto</th><th class="text-right">Vendido 90 días</th><th class="text-right">Vendido este mes</th><th class="text-right">Meta</th><th class="text-right">%</th></tr></thead><tbody id="rm-cuerpo">${cuerpo}</tbody></table></div>
      ${filas.length?'':'<p class="text-sm font-bold text-slate-500 text-center py-4">Aún no tienes productos.</p>'}
      <button type="submit" class="${BTN_DARK} w-full mt-4">Guardar meta</button></form>`,'max-w-4xl');
    const form=$id('rm-form');
    form.addEventListener('click',pulsar);form.addEventListener('input',escribir);form.addEventListener('submit',guardar);
    pintar();
  };

  function pintar(){
    const g=global(),s=suma(),dif=g-s;
    $id('rm-suma').textContent=s;
    $id('rm-dif-titulo').textContent=!g?'Falta la meta del mes':dif<0?'Te pasas por':dif?'Falta repartir':'Todo repartido';
    $id('rm-dif').textContent=!g?'—':Math.abs(dif);
    $id('rm-dif').className='text-2xl font-black '+(!g?'':dif<0?'text-rose-600':dif?'text-amber-700':'text-emerald-600');
    const a=$id('rm-ajustar');a.hidden=!s||s===g;a.textContent='Usar '+s+' como meta del mes';
    $id('rm-cuerpo').querySelectorAll('tr').forEach(tr=>{const f=filas[tr.dataset.i];tr.querySelector('.rm-pct').textContent=f.meta&&s?Math.round(f.meta/s*100)+'%':'—';});
  }
  const volcar=()=>$id('rm-cuerpo').querySelectorAll('tr').forEach(tr=>{tr.querySelector('.rm-meta').value=filas[tr.dataset.i].meta||'';});
  const sucio=()=>{const m=$id('modal-generico');if(m)m.dataset.dirty='1';};
  function pulsar(e){
    const b=e.target.closest('button[type=button]');if(!b)return;
    if(b.dataset.paso){const tr=b.closest('tr'),f=filas[tr.dataset.i];f.meta=Math.max(0,f.meta+Number(b.dataset.paso));tr.querySelector('.rm-meta').value=f.meta||'';}
    else{
      const accion=b.dataset.accion;
      if(accion==='limpiar')filas.forEach(f=>f.meta=0);
      else if(accion==='ajustar')$id('rm-global').value=suma()||'';
      else{
        if(!global()){$id('rm-global').focus();return showToast('Escribe primero la meta del mes.','error');}
        if(!filas.length)return;
        if(accion==='ventas'&&!sumBy(filas,f=>f.antes))return showToast('Aún no hay ventas para repartir según ellas. Usa «Partes iguales».','info');
        const r=partes(global(),filas.map(f=>accion==='ventas'?f.antes:1));filas.forEach((f,i)=>f.meta=r[i]);
      }
      volcar();
    }
    sucio();pintar();
  }
  function escribir(e){
    if(e.target.id==='rm-buscar'){const q=e.target.value.trim().toLowerCase();$id('rm-cuerpo').querySelectorAll('tr').forEach(tr=>{const f=filas[tr.dataset.i];tr.hidden=!(f.nombre+' '+f.ruta).toLowerCase().includes(q);});return;}
    if(e.target.classList.contains('rm-meta'))filas[e.target.closest('tr').dataset.i].meta=entero(e.target.value);
    pintar();
  }
  function guardar(e){
    e.preventDefault();
    const productos={};filas.forEach(f=>{if(f.meta>0)productos[f.id]=f.meta;});
    const antes=state.metasGlobales;
    state.metasGlobales={...(antes||{}),[mes]:{global:global()||suma(),productos}};
    if(!persistir()){state.metasGlobales=antes;return showToast('No se pudo guardar la meta.','error');}
    $id('modal-generico').dataset.dirty='0';cerrarModal();renderMetas();showToast('Meta guardada.');
  }

  /* Meta diaria: propone lo que falta del mes repartido entre los días que quedan. */
  function loDelDia(fecha){
    const del=fecha.slice(0,7),plan=state.metasGlobales?.[del];if(!plan?.global)return null;
    const quedan=diasMesMeta(del)-Number(fecha.slice(8,10))+1,antes=f=>f.startsWith(del)&&f<fecha;
    const vendidas=sumBy(ventasContables().filter(v=>antes(String(v.fecha).slice(0,10))),v=>sumBy(v.detalle||[],d=>d.cantidad));
    const global=Math.ceil(Math.max(0,plan.global-vendidas)/quedan);
    const ids=Object.keys(plan.productos||{}).filter(id=>prodPorId(id)),falta=ids.map(id=>Math.max(0,plan.productos[id]-unidades(id,antes)));
    const r=partes(Math.min(global,Math.ceil(sumBy(falta)/quedan)),falta);
    return {global,quedan,productos:Object.fromEntries(ids.map((id,i)=>[id,r[i]]))};
  }
  const diaria=abrirPlannerDiario;
  abrirPlannerDiario=function(){
    diaria.apply(this,arguments);
    const fecha=$id('meta-fecha').value||hoyISO(),p=loDelDia(fecha),campo=$id('dia-global');
    if(!p||!campo)return;
    const b=document.createElement('button');b.type='button';b.id='dia-del-mes';b.className='secondary-action';
    b.textContent='Tomar de la meta del mes · '+p.global+(p.global===1?' unidad':' unidades');
    b.title='Lo que falta del mes, repartido entre '+p.quedan+(p.quedan===1?' día':' días');
    b.addEventListener('click',()=>{
      campo.value=p.global;document.querySelectorAll('.dia-prod').forEach(i=>i.value=p.productos[i.dataset.pid]||0);
      actualizarAsignacion();$id('modal-generico').dataset.dirty='1';
    });
    campo.closest('label').after(b);
  };

  /* Sin meta del mes, el aviso es un botón que la abre. */
  const pintarMetas=renderMetas;
  renderMetas=function(){
    const r=pintarMetas.apply(this,arguments),aviso=$id('metas-pacing-status');
    if(aviso&&!Number(state.metasGlobales?.[mesMetaSeleccionado()]?.global)){
      const b=document.createElement('button');b.type='button';b.id='poner-meta';b.textContent='Poner meta del mes';
      b.style.cssText='font:inherit;color:inherit;text-transform:inherit;text-decoration:underline;cursor:pointer';
      b.addEventListener('click',()=>abrirModalPlanner());aviso.replaceChildren(b);
    }
    return r;
  };
})();
