/* öken · Envío adicional (negocio principal): lo que pongo yo de mi margen para el repartidor.
   Es interno: no entra en la factura ni en el total a cobrar. Se guarda en la orden y queda
   como gasto de envío, que se quita solo si la venta se anula o la entrega se cancela. */
window.EnvioInterno=(()=>{
  const activo=()=>businessTemplate!=='liquor';
  const cents=n=>Math.round(n*100)/100;
  const CATEGORIA='Gastos de logística';
  const conEnvio=()=>!!$id('vent-has-agenda')?.checked&&$id('vent-tipo-entrega').value!=='Pickup';
  const escrito=()=>Number($id('vent-envio-adicional')?.value||0);
  const problema=()=>activo()&&conEnvio()&&!(escrito()>=0&&Number.isFinite(escrito()))?'El envío adicional no puede ser negativo.':'';
  /* Lo que se guarda en la orden. Sin envío no queda repartidor ni monto. */
  function venta(tipoEntrega,agendada,ganancia){
    if(!activo()||!agendada)return {};
    if(tipoEntrega==='Pickup')return {repartidor:''};
    const n=cents(escrito());
    return n>0?{envioAdicional:n,ganancia:cents(ganancia-n)}:{};
  }

  /* ── Gasto de envío: uno por orden con adicional ── */
  function sincronizar(){
    if(!activo())return ()=>{};
    const antes=state.egresos||[],quiero=new Map();
    for(const v of state.ventas||[])if(v.envioAdicional>0&&v.estado_entrega!=='Cancelada')quiero.set('ENV-'+v.id,v);
    const resto=antes.filter(e=>!e.ventaEnvio||quiero.has(e.id)).map(e=>e.ventaEnvio&&e.categoria_gasto!==CATEGORIA?{...e,categoria_gasto:CATEGORIA}:e),hay=new Set(resto.map(e=>e.id));
    const cambiados=resto.some(e=>e.ventaEnvio&&!antes.includes(e));
    const nuevos=[...quiero].filter(([id])=>!hay.has(id)).map(([id,v])=>({id,ventaEnvio:v.id,fecha:String(v.fecha).slice(0,10),creadoEn:v.creadoEn,concepto:'Envío adicional · '+v.id,monto:v.envioAdicional,categoria_gasto:CATEGORIA,metodoPago:'Efectivo',proveedorId:null,proveedorNombre:''}));
    if(!nuevos.length&&!cambiados&&resto.length===antes.length)return ()=>{};
    state.egresos=[...resto,...nuevos];
    return ()=>{state.egresos=antes;};
  }

  /* ── Formulario: repartidor, a cobrar y adicional juntos; se ocultan sin envío ── */
  function montar(){
    const panel=$id('panel-envio-costo'),rep=$id('vent-agenda-repartidor')?.parentElement,cobrar=$id('vent-costo-envio');
    if(!panel||!rep||!cobrar||$id('vent-envio-adicional'))return;
    const rotulo=panel.querySelector('label');rotulo.textContent='Envío a cobrar (RD$)';rotulo.htmlFor='vent-costo-envio';
    const fila=document.createElement('div');fila.className='envio-montos';
    const a=document.createElement('div'),b=document.createElement('div');a.append(rotulo,cobrar);
    b.innerHTML='<label for="vent-envio-adicional" class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Envío adicional (tuyo)</label><input type="number" id="vent-envio-adicional" min="0" step="0.01" value="0" class="input-premium !py-3 !text-sm">';
    fila.append(a,b);
    const pago=document.createElement('p');pago.id='vent-envio-pago';pago.setAttribute('aria-live','polite');
    panel.append(rep,fila,pago);
    $id('vent-agenda-prioridad').parentElement.classList.add('col-span-2');
    const pintar=()=>{
      const c=Number(cobrar.value)||0,n=Math.max(0,escrito());
      pago.innerHTML=`<span>Al repartidor</span><strong>${rd(c+n)}</strong><small>${rd(c)} del cliente + ${rd(n)} tuyos</small>`;
    };
    panel.addEventListener('input',()=>{pintar();posUpdateCheckout();});
    $id('form-venta').addEventListener('reset',()=>setTimeout(pintar));
    pintar();
  }

  /* ── Detalle interno de la orden ── */
  function detalle(id){
    $id('agenda-modal-envio-interno')?.remove();
    const v=state.ventas.find(x=>x.id===id)||state.ventasAnuladas?.find(x=>x.id===id),base=$id('agenda-modal-rep')?.parentElement;
    if(!v||!base||!(Territorio.shipment(v)===true))return;
    const cobrado=Number(v.costoEnvio)||0,mio=Number(v.envioAdicional)||0,d=document.createElement('div');d.id='agenda-modal-envio-interno';
    const fila=(t,n)=>`<div class="flex justify-between"><span class="text-slate-500 font-bold">${t}</span><span class="font-black text-slate-800">${rd(n)}</span></div>`;
    d.innerHTML=fila('Envío cobrado:',cobrado)+fila('Envío adicional (tuyo):',mio)+fila('Al repartidor:',cobrado+mio);
    base.after(d);
  }

  function bloqueado(id){
    const e=(state.egresos||[]).find(x=>x.id===id);if(!e?.ventaEnvio)return false;
    showToast('Viene de la venta '+e.ventaEnvio+'. Para quitarlo, anula esa venta.','error');return true;
  }
  addEventListener('load',()=>{
    if(!activo())return;
    montar();
    const caja=window.Caja?.sincronizar;
    if(caja)window.Caja.sincronizar=()=>{const a=sincronizar(),b=caja();return ()=>{b();a();};};
    const abrir=abrirModalAgenda;abrirModalAgenda=function(id){const r=abrir.apply(this,arguments);detalle(id);return r;};
    const borrar=eliminarEgreso;eliminarEgreso=function(id){if(bloqueado(id))return;return borrar.apply(this,arguments);};
    const quitar=eliminarRegistro;eliminarRegistro=function(tipo,id){if(tipo==='EGRESO'&&bloqueado(id))return;return quitar.apply(this,arguments);};
  });
  return Object.freeze({venta,problema,sincronizar});
})();
