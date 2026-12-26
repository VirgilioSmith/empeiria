/* öken · Registrar gasto (tienda general): la categoría y el concepto se eligen, no se escriben. */
(()=>{
if(businessTemplate==='liquor')return;
/* Los alquileres y la nómina llevan el mismo nombre que sus registros propios, para que sumen juntos. */
const CONCEPTOS=['Alquileres','Gastos de nómina','Electricidad','Agua','Internet y teléfono','Mantenimiento y limpieza','Materiales y suministros','Impuestos y permisos','Comisiones bancarias','Otros gastos operativos'];
window.GastoForm={CONCEPTOS};
const rotulo=c=>c.replace(/^Gastos (de )?/,'').replace(/^./,x=>x.toUpperCase());
const concepto=$id('egre-concepto'),categoria=$id('egre-categoria'),tab=$id('tab-egreso-operativo');
if(!concepto||!categoria||!tab)return;
tab.textContent='Gasto';
const titulo=$id('form-egreso')?.parentElement.querySelector('h3');
if(titulo)titulo.lastChild.textContent=' Registrar gasto';

/* El campo de siempre sigue guardando el dato; lo que se ve es la lista. */
const lista=document.createElement('select');lista.id='egre-concepto-lista';lista.setAttribute('aria-label','Concepto');
lista.className='input-premium !bg-white appearance-none !py-4 !text-base shadow-sm w-full';
const llenar=extra=>{const todos=extra&&!CONCEPTOS.includes(extra)?[extra,...CONCEPTOS]:CONCEPTOS;
    lista.replaceChildren(new Option('Elige el concepto',''),...todos.map(c=>new Option(c,c)));lista.value=extra||'';};
llenar('');
const propio=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
/* Una obligación recurrente escribe su propio nombre: se añade a la lista y queda elegido. */
Object.defineProperty(concepto,'value',{get(){return propio.get.call(this)},set(v){propio.set.call(this,v);llenar(String(v||''));}});
lista.addEventListener('change',()=>propio.set.call(concepto,lista.value));
concepto.type='hidden';concepto.required=false;concepto.after(lista);

const botones=document.createElement('div');botones.id='egre-tipos';botones.className='jn-segment';botones.setAttribute('role','group');botones.setAttribute('aria-label','Tipo de gasto');
categoria.hidden=true;categoria.after(botones);
const etiqueta=categoria.closest('.w-full:not(select):not(div.flex)')?.querySelector('label')||categoria.parentElement.parentElement.querySelector('label');
if(etiqueta)etiqueta.textContent='Tipo de gasto';
function pintar(){
    botones.innerHTML=CATS_GASTO.map(c=>`<button type="button" data-tipo="${esc(c)}" aria-pressed="${c===categoria.value}">${esc(rotulo(c))}</button>`).join('');
    const operativo=categoria.value===CATS_GASTO[0];
    concepto.parentElement.hidden=!operativo;
    const directos=$id('gg-oper-direct');if(directos)directos.hidden=!operativo;
    const aviso=$id('egre-aviso-marketing');if(aviso)aviso.hidden=categoria.value!==CATS_GASTO[1];
}
botones.addEventListener('click',e=>{const b=e.target.closest('[data-tipo]');if(!b)return;categoria.value=b.dataset.tipo;categoria.dispatchEvent(new Event('change',{bubbles:true}));});
categoria.addEventListener('change',pintar);
/* La categoría también cambia por código (obligaciones, teléfono): los botones la siguen. */
const elegida=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
Object.defineProperty(categoria,'value',{get(){return elegida.get.call(this)},set(v){elegida.set.call(this,v);pintar();}});
const listas=renderSelectCategoriasGastos;renderSelectCategoriasGastos=function(){const r=listas.apply(this,arguments);pintar();return r;};
const vista=setGastoType;setGastoType=function(){const r=vista.apply(this,arguments);pintar();return r;};

const css=document.createElement('style');
css.textContent='#bloque-gasto-operativo:not(.hidden){display:flex;flex-direction:column}#bloque-gasto-operativo>#gg-oper-direct{order:9;margin-top:1.5rem}#egre-tipos{display:flex;width:100%}#egre-tipos button{flex:1;padding:12px 10px;font-size:var(--fs-sm,.85rem)}#bloque-gasto-operativo [hidden]{display:none!important}';
document.head.appendChild(css);
pintar();
})();
