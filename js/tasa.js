/* öken · Tasa del dólar (RD$ por US$1), como en viver: se consulta sola cada 6 horas y se puede fijar a mano.
   Solo propone la tasa en los formularios: cada movimiento guarda la suya y lo ya registrado no cambia.
   Es una referencia; la de compra o venta de tu banco puede ser distinta. */
(()=>{
const CACHE='oken_tasa',CADA=6*36e5,VIEJA=14*864e5;
/* Campos donde se escribe la tasa de una operación. */
const CAMPOS=['cta-cambio','tr-cambio','tj-usd-cambio','usd-cambio','cusd-tasa','iny-tasa','sim-tasa'];
let buscando=false,error='',intento=0;
const guardada=()=>{try{return JSON.parse(localStorage.getItem(CACHE));}catch(e){return null;}};
const valida=(v,fecha)=>Number.isFinite(v)&&v>30&&v<150&&Date.now()-Date.parse(fecha+'T23:59:59Z')<VIEJA;
function actual(){
    if(state.tasaManual?.valor>0)return {valor:state.tasaManual.valor,fecha:state.tasaManual.fecha,fuente:'Puesta por ti',manual:true};
    return guardada();
}
const dia=f=>f?f.split('-').reverse().join('/'):'';
async function pedir(url){
    const c=new AbortController(),t=setTimeout(()=>c.abort(),9500);
    try{const r=await fetch(url,{cache:'no-store',signal:c.signal,headers:{Accept:'application/json'}});if(!r.ok)throw Error();return await r.json();}
    finally{clearTimeout(t);}
}
const FUENTES=[
    async()=>{const d=await pedir('https://api.frankfurter.dev/v2/rate/USD/DOP');return {valor:Number(d.rate),fecha:d.date,fuente:'Frankfurter'};},
    async()=>{const d=await pedir('https://open.er-api.com/v6/latest/USD');return {valor:Number(d.rates?.DOP),fecha:new Date(d.time_last_update_utc).toISOString().slice(0,10),fuente:'ExchangeRate-API'};}
];
async function actualizar(forzar){
    const c=guardada();
    if(buscando||(!forzar&&((c&&Date.now()-c.consultada<CADA)||Date.now()-intento<6e4)))return;
    buscando=true;error='';intento=Date.now();refrescar();
    let nueva=null;
    for(const f of FUENTES){try{const q=await f();if(valida(q.valor,q.fecha)){nueva=q;break;}}catch(e){}}
    if(nueva){try{localStorage.setItem(CACHE,JSON.stringify({...nueva,consultada:Date.now()}));}catch(e){}}
    else error='No se pudo consultar ahora. Se mantiene la última.';
    buscando=false;refrescar();
}
const texto=()=>{const t=actual();return t?'US$ '+t.valor.toFixed(2):'Tasa US$';};
function refrescar(){
    document.querySelectorAll('[data-tasa-boton]').forEach(b=>b.textContent=texto());
    const p=document.getElementById('tasa-panel');if(p)p.innerHTML=panel();
}
function panel(){
    const t=actual();
    return `<p class="text-[11px] font-black text-slate-500">US$1 =</p><p class="text-4xl font-black" id="tasa-valor">${t?'RD$ '+t.valor.toFixed(2):'—'}</p>
    <p class="text-xs font-bold text-slate-500 mt-1">${buscando?'Consultando…':t?esc(t.fuente)+' · '+dia(t.fecha)+(t.manual?'':' · se actualiza sola'):'Todavía sin tasa.'}</p>
    ${error?`<p class="text-xs font-bold" style="color:#dc2626">${error}</p>`:''}
    <form class="flex gap-2 mt-4" onsubmit="Tasa.fijar(event)"><input id="tasa-manual" type="number" min="1" step="0.01" required class="input-premium" placeholder="Poner a mano (la de tu banco)"><button type="submit" class="secondary-action">Usar esta</button></form>
    <button type="button" class="secondary-action mt-3" onclick="Tasa.automatica()">${t?.manual?'Volver a la automática':'Actualizar ahora'}</button>
    <p class="text-[11px] text-slate-500 mt-3">Se propone al registrar en dólares. Los movimientos ya guardados conservan su tasa.</p>`;
}
function ver(){abrirModal('Tasa del dólar','<div id="tasa-panel">'+panel()+'</div>','max-w-md');actualizar(false);}
function fijar(e){
    e.preventDefault();const v=Number(document.getElementById('tasa-manual').value);
    if(!(v>0))return;
    const antes=state.tasaManual;state.tasaManual={valor:v,fecha:hoyISO()};
    if(!persistir()){state.tasaManual=antes;return showToast('No se pudo guardar la tasa.','error');}
    refrescar();showToast('Tasa guardada.');
}
function automatica(){
    if(state.tasaManual){const antes=state.tasaManual;delete state.tasaManual;if(!persistir()){state.tasaManual=antes;return;}}
    actualizar(true);
}
/* Propone la tasa al abrir un formulario en dólares; se puede escribir otra. */
function proponer(el){
    const t=actual();if(!t||el.dataset.tasaPuesta)return;
    el.dataset.tasaPuesta='1';
    if(el.id==='iny-tasa'&&(el.disabled||el.value))return;
    el.value=t.valor.toFixed(2);
    el.title=t.fuente+' · '+dia(t.fecha);
    el.dispatchEvent(new Event('input',{bubbles:true}));
}
new MutationObserver(cambios=>{
    if(!cambios.some(c=>c.addedNodes.length))return;
    for(const id of CAMPOS){const el=id!=='iny-tasa'&&document.getElementById(id);if(el)proponer(el);}
}).observe(document.body||document.documentElement,{childList:true,subtree:true});
document.addEventListener('focusin',e=>{if(e.target.id==='iny-tasa'){delete e.target.dataset.tasaPuesta;proponer(e.target);}});
document.addEventListener('change',e=>{if(e.target.id!=='iny-moneda'||e.target.value!=='USD')return;const el=document.getElementById('iny-tasa');setTimeout(()=>{delete el.dataset.tasaPuesta;proponer(el);});});
window.Tasa={ver,fijar,automatica,actual,actualizar,boton:()=>`<button type="button" class="secondary-action" data-tasa-boton onclick="Tasa.ver()">${texto()}</button>`};
window.addEventListener('load',()=>{refrescar();actualizar(false);});
window.addEventListener('online',()=>actualizar(false));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)actualizar(false);});
setInterval(()=>{if(!document.hidden)actualizar(false);},36e5);
/* También desde Ajustes. */
window.addEventListener('DOMContentLoaded',()=>{
    const base=abrirModal;
    abrirModal=function(titulo,...resto){
        base(titulo,...resto);
        if(titulo!=='Ajustes de negocios')return;
        /* Ajustes en orden: preferencias, mi cuenta y, al final y aparte, borrar los datos. */
        const cuerpo=document.getElementById('mg-body'),cuenta=cuerpo.querySelector('.nube-cuenta'),linea='margin-top:18px;padding-top:14px;border-top:1px solid var(--line)';
        const d=document.createElement('div');d.className='aj-preferencias';d.style.cssText=linea;
        d.innerHTML='<p class="text-xs font-bold text-slate-500">Preferencias</p><div class="flex flex-wrap gap-2 mt-2" style="align-items:center"><span class="text-xs font-bold text-slate-500">Tasa del dólar</span>'+Tasa.boton()+'</div>';
        const recorrido=document.getElementById('ver-recorrido');if(recorrido)d.lastElementChild.appendChild(recorrido);
        cuerpo.insertBefore(d,cuenta);
        const borrar=[...(cuenta?.querySelectorAll('button')||[])].find(b=>b.textContent==='Borrar todos mis datos');
        if(borrar){const z=document.createElement('div');z.className='aj-borrar';z.style.cssText=linea;z.appendChild(borrar);cuenta.appendChild(z);}
    };
});
})();
