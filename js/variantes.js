/* öken · Variantes (tienda general). Un producto con colores se llama «Producto y variante – Color»:
   cada color sigue siendo un producto con su existencia y su historial; aquí solo se agrupan. */
window.Variantes=(()=>{
  const partes=nombre=>{const m=String(nombre||'').match(/^(.+)\s+[–—-]\s+(.+)$/);return m?{base:m[1].trim(),color:m[2].trim()}:null;};
  const clave=base=>base.toLocaleLowerCase('es');
  /* Devuelve, en el mismo orden, productos sueltos {p} y grupos {base,hijos:[{p,color}]} de dos o más colores. */
  function agrupar(lista){
    const n={};for(const p of lista){const x=partes(p.nombre);if(x)n[clave(x.base)]=(n[clave(x.base)]||0)+1;}
    const salida=[],grupos={};
    for(const p of lista){
      const x=partes(p.nombre),k=x&&clave(x.base);
      if(!x||n[k]<2){salida.push({p});continue;}
      if(!grupos[k])salida.push(grupos[k]={base:x.base,hijos:[]});
      grupos[k].hijos.push({p,color:x.color});
    }
    return salida;
  }
  /* «2× Gorra Navy – Verde, 1× Gorra Navy – Azul» → «Gorra Navy: 2 Verde, 1 Azul». */
  function resumir(detalle){
    const orden=[],g={};
    for(const d of detalle||[]){const x=partes(d.nombre),k=x?clave(x.base):'·'+orden.length;if(!g[k])orden.push(g[k]={base:x?.base,lineas:[]});g[k].lineas.push({d,color:x?.color});}
    return orden.map(o=>o.base&&o.lineas.length>1?o.base+': '+o.lineas.map(l=>l.d.cantidad+' '+l.color).join(', '):o.lineas.map(l=>l.d.cantidad+'× '+l.d.nombre).join(', ')).join(' · ');
  }
  const colores=texto=>String(texto||'').split(/[,;\n]/).map(c=>c.trim()).filter((c,i,a)=>c&&a.findIndex(x=>clave(x.trim())===clave(c))===i);
  /* Lo tuyo y lo que llevan los mensajeros, todos juntos (el detalle por persona está en «Mensajeros»). */
  function reparto(pids){
    const M=window.Manos;if(!M)return '';
    const fuera=pids.reduce((t,id)=>t+M.enLaCalle(id),0);
    return fuera?'Tú '+pids.reduce((t,id)=>t+M.conmigo(id),0)+' · Mensajero '+fuera:'';
  }
  /* Filtro «Todo · Tú · Mensajero»: cuántas unidades de un producto ve cada quien. */
  const hayMensajeros=()=>!!window.Manos?.personas().length;
  const cantidad=(p,quien)=>quien==='tu'?Manos.conmigo(p.id):quien==='men'?Manos.enLaCalle(p.id):stockDe(p.id);
  const botones=quien=>[['','Todo'],['tu','Tú'],['men','Mensajero']].map(([v,t])=>`<button type="button" data-quien="${v}" aria-pressed="${v===quien}">${t}</button>`).join('');
  /* Tablas de la PC: una fila por producto que se abre en sus colores. */
  const abiertos=new Set();
  function filas(lista,{fila,cabecera,todo}){
    return agrupar(lista).map(g=>{
      if(g.p)return fila(g.p);
      const k=clave(g.base),abierto=todo||abiertos.has(k);
      const boton=`<button type="button" class="var-abrir" data-var="${esc(k)}" aria-expanded="${abierto}"><span aria-hidden="true">${abierto?'▾':'▸'}</span><span><strong>${esc(g.base)}</strong><small>${g.hijos.length} colores</small></span></button>`;
      return cabecera(boton,g.hijos.map(h=>h.p))+(abierto?g.hijos.map(h=>fila(h.p,h.color)).join(''):'');
    }).join('');
  }
  let quienPC='';
  const vistaPC=()=>hayMensajeros()?quienPC:'';
  document.addEventListener('click',e=>{const b=e.target.closest('#inv-quien [data-quien]');if(b){quienPC=b.dataset.quien;renderInventario();}});
  function pintarFiltro(){
    let d=document.getElementById('inv-quien');const caja=document.querySelector('#view-inventario .inv-quick-filters');if(!caja||businessTemplate==='liquor')return;
    if(!d){d=document.createElement('div');d.id='inv-quien';d.className='jn-segment';d.setAttribute('role','group');d.setAttribute('aria-label','Quién tiene la mercancía');caja.appendChild(d);}
    d.hidden=!hayMensajeros();d.innerHTML=botones(vistaPC());
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-var]');if(!b)return;
    const k=b.dataset.var;abiertos.has(k)?abiertos.delete(k):abiertos.add(k);
    (b.closest('#catalogo-body')?renderCatalogo:renderInventario)();
    document.querySelector(`[data-var="${CSS.escape(k)}"]`)?.focus({preventScroll:true});
  });
  const agrupa=()=>businessTemplate!=='liquor';
  return {partes,agrupar,resumir,colores,reparto,hayMensajeros,cantidad,botones,filas,agrupa,vistaPC,pintarFiltro};
})();
(()=>{
  if(businessTemplate==='liquor')return;
  /* Alta: con colores escritos se crea uno por color, cada uno con la cantidad inicial indicada. */
  const nombre=document.getElementById('prod-nombre');
  if(nombre){
    nombre.placeholder='Ej: Gorra táctica Navy Veteran';
    nombre.parentElement.insertAdjacentHTML('beforeend','<div class="mt-3"><label for="prod-colores" class="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">Colores (opcional)</label><input type="text" id="prod-colores" class="input-premium !py-4" placeholder="Verde, Azul, Negro" autocomplete="off"><p class="text-[11px] text-slate-500 mt-1 ml-2">Separados por coma. La cantidad es por cada color.</p></div>');
  }
  /* Gasto: el concepto solo se escribe en los operativos; la clasificación comercial queda en marketing. */
  const concepto=document.getElementById('egre-concepto'),clas=document.getElementById('egre-clasificacion');
  if(concepto){concepto.required=false;concepto.parentElement.classList.add('gasto-concepto');}
  clas?.parentElement.classList.add('gasto-clasificacion');
  const css=document.createElement('style');
  css.textContent='.var-mano{display:block;font-size:10px;font-weight:700;color:#94a3b8;white-space:nowrap}.var-abrir{display:flex;gap:10px;align-items:flex-start;text-align:left;font:inherit}.var-abrir strong{display:block;font-weight:900}.var-abrir small{display:block;font-size:11px;font-weight:700;color:#64748b;white-space:normal}#inventario-body tr.var-color>td:first-child,#catalogo-body tr.var-color>td:first-child{padding-left:3.4rem!important}.gasto-clasificacion{display:none}form:has(#egre-categoria>option:checked:not(:first-child)) .gasto-concepto{display:none}';
  document.head.appendChild(css);
})();

/* El mismo orden en los selectores de producto. */
(()=>{
  if(businessTemplate==='liquor')return;
  /* Selectores: los colores quedan juntos bajo el nombre de su producto. */
  function ordenarSelector(s){
    const sueltas=[...s.children].filter(o=>o.tagName==='OPTION'&&o.value&&prodPorId(o.value));
    if(sueltas.length<2)return;
    const n={};for(const o of sueltas){const x=Variantes.partes(prodPorId(o.value).nombre);if(x)n[x.base]=(n[x.base]||0)+1;}
    if(!Object.values(n).some(v=>v>1))return;
    const valor=s.value,grupos={};
    for(const o of sueltas){
      const base=Variantes.partes(prodPorId(o.value).nombre)?.base;if(!(n[base]>1))continue;
      if(!grupos[base]){grupos[base]=document.createElement('optgroup');grupos[base].label=base;s.insertBefore(grupos[base],o);}
      grupos[base].appendChild(o);
    }
    s.value=valor;
  }
  let turno=0;
  new MutationObserver(()=>{if(!turno)turno=requestAnimationFrame(()=>{turno=0;document.querySelectorAll('select:not(#vent-producto)').forEach(ordenarSelector);});}).observe(document.body,{childList:true,subtree:true});
})();
