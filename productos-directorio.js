/* Productos: directorio con búsqueda, stock, costo y margen; margen en vivo al registrar.
   Solo cambia la presentación: los datos y las acciones son los mismos. */
(()=>{
  const wrap=$id('tabla-catalogo-wrap');if(!wrap)return;
  const V={q:'',macro:'',orden:'clasificacion'};
  const limpio=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const margen=(precio,costo)=>precio>0&&costo>0?100*(precio-costo)/precio:null;

  wrap.innerHTML=`<div class="pd-card">
    <div class="pd-tools">
      <input id="pd-q" type="search" class="input-premium" placeholder="Buscar producto, atributo o clasificación" aria-label="Buscar producto">
      <select id="pd-macro" class="input-premium" aria-label="Macrocategoría"></select>
      <select id="pd-orden" class="input-premium" aria-label="Ordenar por"><option value="clasificacion">Por clasificación</option><option value="nombre">Por nombre</option><option value="margen">Menor margen primero</option><option value="stock">Menor stock primero</option></select>
      <span id="pd-cuenta" aria-live="polite"></span>
    </div>
    <div class="pd-scroll"><table class="pd-table"><thead><tr><th>Producto</th><th>Clasificación</th><th class="pd-n">Stock</th><th class="pd-n">Costo promedio</th><th class="pd-n">PVP</th><th class="pd-n">Margen</th><th>Acciones</th></tr></thead><tbody id="catalogo-body"></tbody></table></div>
  </div>`;

  function fila({p,niveles,pendientes,stock,disponible,costo,m}){
    const attrs=(p.atributos||[]).map(a=>esc(a.clave)+': '+esc(a.valor)).join(' · ')||esc(p.id);
    return `<tr><td><strong>${esc(p.nombre)}</strong><small>${attrs}</small></td>
      <td class="pd-ruta"><span>${esc(niveles.join(' › ')||'Sin clasificar')}</span>${pendientes?`<em>${pendientes} ${pendientes===1?'nivel pendiente':'niveles pendientes'}</em>`:''}</td>
      <td class="pd-n${stock>0?'':' pd-cero'}">${stock}${disponible<stock?`<small class="pd-cero">Disponible: ${disponible}</small>`:''}</td>
      <td class="pd-n">${costo>0?rd(costo):'—'}</td>
      <td class="pd-n"><strong>${rd(p.precio)}</strong></td>
      <td class="pd-n${m!==null&&m<0?' pd-cero':''}">${m===null?'—':m.toFixed(1)+'%'}</td>
      <td><div class="pd-acciones"><button type="button" class="secondary-action" data-id="${esc(p.id)}" onclick="editarClasificacionProducto(this.dataset.id)">Clasificación</button><button type="button" class="secondary-action pd-borrar" data-id="${esc(p.id)}" onclick="eliminarProducto(this.dataset.id)">Eliminar</button></div></td></tr>`;
  }

  renderCatalogo=function(){
    const todos=state.catalogo.map(p=>{
      const path=Comercial.full(p),niveles=path.filter(x=>x&&!Comercial.isPending(x)),costo=costoPromedio(p.id);
      return {p,niveles,pendientes:path.length-niveles.length,stock:stockDe(p.id),disponible:stockDisponible(p.id),costo,m:margen(p.precio,costo)};
    });
    const macros=[...new Set(todos.map(x=>x.niveles[0]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
    if(!macros.includes(V.macro))V.macro='';
    $id('pd-macro').innerHTML='<option value="">Todas las macrocategorías</option>'+macros.map(m=>`<option${m===V.macro?' selected':''}>${esc(m)}</option>`).join('');
    const q=limpio(V.q.trim());
    const porNombre=(a,b)=>a.p.nombre.localeCompare(b.p.nombre,'es');
    const orden={clasificacion:(a,b)=>ruta(a.p).localeCompare(ruta(b.p),'es')||porNombre(a,b),nombre:porNombre,margen:(a,b)=>(a.m??Infinity)-(b.m??Infinity)||porNombre(a,b),stock:(a,b)=>a.stock-b.stock||porNombre(a,b)}[V.orden];
    const lista=todos.filter(x=>(!V.macro||x.niveles[0]===V.macro)&&(!q||limpio([x.p.nombre,x.p.id,...x.niveles,...(x.p.atributos||[]).map(a=>a.clave+' '+a.valor)].join(' ')).includes(q))).sort(orden);
    $id('pd-cuenta').textContent=`${lista.length} de ${todos.length} productos`;
    $id('catalogo-body').innerHTML=lista.length?lista.map(fila).join(''):`<tr><td colspan="7" class="pd-vacio">${todos.length?'Ningún producto coincide.':'Todavía no hay productos.'}</td></tr>`;
  };

  $id('pd-q').addEventListener('input',e=>{V.q=e.target.value;renderCatalogo();});
  $id('pd-macro').addEventListener('change',e=>{V.macro=e.target.value;renderCatalogo();});
  $id('pd-orden').addEventListener('change',e=>{V.orden=e.target.value;renderCatalogo();});

  // Margen en vivo junto al precio de venta.
  const precio=$id('prod-precio-base'),costo=$id('prod-costo-ref'),form=$id('form-producto');
  if(precio&&costo&&form){
    const nota=document.createElement('p');nota.className='pd-margen';nota.setAttribute('aria-live','polite');precio.insertAdjacentElement('afterend',nota);
    const pintar=()=>{const p=parseFloat(precio.value),c=parseFloat(costo.value),m=margen(p,c);nota.textContent=m===null?'':`Margen ${m.toFixed(1)}% · ${rd(p-c)} por unidad`;nota.classList.toggle('pd-cero',m!==null&&m<0);};
    precio.addEventListener('input',pintar);costo.addEventListener('input',pintar);form.addEventListener('reset',()=>setTimeout(pintar));
  }
  renderCatalogo();
})();
