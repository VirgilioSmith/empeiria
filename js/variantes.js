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
  return {partes,agrupar,resumir,colores};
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
  css.textContent='.gasto-clasificacion{display:none}form:has(#egre-categoria>option:checked:not(:first-child)) .gasto-concepto{display:none}';
  document.head.appendChild(css);
})();
