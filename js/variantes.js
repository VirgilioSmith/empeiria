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
  /* Quién tiene la mercancía: lo tuyo y lo que lleva cada mensajero. */
  function reparto(pids){
    const M=window.Manos,otros=[];if(!M)return '';
    for(const persona of M.personas()){const n=pids.reduce((t,id)=>t+Math.max(0,M.tiene(persona,id)),0);if(n)otros.push(persona+' '+n);}
    return otros.length?['Conmigo '+pids.reduce((t,id)=>t+M.conmigo(id),0),...otros].join(' · '):'';
  }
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
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-var]');if(!b)return;
    const k=b.dataset.var;abiertos.has(k)?abiertos.delete(k):abiertos.add(k);
    (b.closest('#catalogo-body')?renderCatalogo:renderInventario)();
    document.querySelector(`[data-var="${CSS.escape(k)}"]`)?.focus({preventScroll:true});
  });
  const agrupa=()=>businessTemplate!=='liquor';
  return {partes,agrupar,resumir,colores,reparto,filas,agrupa};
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
  css.textContent='.var-mano{display:block;font-size:10px;font-weight:700;color:#4f46e5;white-space:normal}.var-abrir{display:flex;gap:10px;align-items:flex-start;text-align:left;font:inherit}.var-abrir strong{display:block;font-weight:900}.var-abrir small{display:block;font-size:11px;font-weight:700;color:#64748b;white-space:normal}#inventario-body tr.var-color>td:first-child,#catalogo-body tr.var-color>td:first-child{padding-left:3.4rem!important}.gasto-clasificacion{display:none}form:has(#egre-categoria>option:checked:not(:first-child)) .gasto-concepto{display:none}';
  document.head.appendChild(css);
})();
