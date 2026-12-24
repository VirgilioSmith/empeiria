/* Dinero: las ventas, gastos y compras mueven las cuentas.
   Cada registro nuevo guarda su cuenta en `caja`; los movimientos se derivan de los registros al guardar,
   así que anular o eliminar también los revierte. Los registros anteriores (sin `caja`) no se tocan. */
window.Caja=(()=>{
  const dia=f=>String(f||'').slice(0,10);
  const cuenta=id=>cuentasBal().find(c=>c.id===id);
  // La contraentrega entra al confirmar el cobro; las demás ventas, en la fecha de la venta.
  const contra=v=>!!v.mensajero||[v.metodoPago,v.tipoEntrega].some(x=>String(x||'').toLowerCase()==='contraentrega');
  const fechaCobro=v=>contra(v)?dia(state.resumenEjecutivo?.cobros?.[v.id]?.fecha):dia(v.fecha);

  /* La misma regla que «Por cobrar» del Resumen: contraentregas sin confirmar a la fecha de corte.
     Las ya entregadas antes de que existiera la confirmación de cobros se dan por cobradas. */
  function porCobrar(corte){
    const desde=state.resumenEjecutivo?.desdeCobros||hoyISO();
    const pendiente=v=>contra(v)&&dia(v.fecha)<=corte&&!(fechaCobro(v)&&fechaCobro(v)<=corte)&&
      (v.caja||v.mensajero||agendaEstado(v)!=='Entregada'||dia(v.fecha_entrega||v.fecha)>=desde);
    return [...(state.ventas||[]),...(state.ventasAnuladas||[]).filter(v=>dia(v.fecha_anulacion)>corte)].filter(pendiente);
  }
  function cobrar(id){Resumen.cobrar(id);renderAll();renderActivos();}

  function deseados(){
    const m=new Map();
    const poner=(clave,cid,tipo,monto,fecha,concepto,creadoEn)=>{
      const c=cuenta(cid);if(!c||!fecha||fecha<c.fecha||!(Number(monto)>0))return;
      m.set('CAJA-'+clave,{cid,mov:{id:'CAJA-'+clave,tipo,monto:cents(monto),fecha,concepto,refTipo:'caja',refId:clave,creadoEn:creadoEn||fecha+'T12:00:00.000Z'}});
    };
    const venta=v=>{if(v.caja)poner('V-'+v.id,v.caja,'INGRESO',v.total,fechaCobro(v),'Venta · '+v.id,v.creadoEn);};
    (state.ventas||[]).forEach(venta);
    (state.ventasAnuladas||[]).forEach(v=>{venta(v);if(v.caja&&fechaCobro(v))poner('VA-'+v.id,v.caja,'EGRESO',v.total,dia(v.fecha_anulacion),'Devolución · venta anulada '+v.id,v.anuladaEn);});
    (state.egresos||[]).forEach(e=>{if(e.caja)poner('E-'+e.id,e.caja,'EGRESO',e.monto,dia(e.fecha),e.concepto,e.creadoEn);});
    return m;
  }
  /* Ajusta las cuentas a los registros. Devuelve cómo deshacerlo si el guardado falla. */
  function sincronizar(){
    if(!state.balance?.cuentas)return ()=>{};
    const quiero=deseados(),previas=[];
    for(const c of cuentasBal()){
      const actuales=c.movimientos||[],mias=actuales.filter(x=>x.refTipo==='caja');
      const nuevas=[...quiero.values()].filter(x=>x.cid===c.id).map(x=>{const y=mias.find(a=>a.id===x.mov.id);return y&&y.monto===x.mov.monto&&y.fecha===x.mov.fecha&&y.tipo===x.mov.tipo&&y.concepto===x.mov.concepto?y:x.mov;});
      if(nuevas.length===mias.length&&nuevas.every(x=>mias.includes(x)))continue;
      previas.push([c,c.movimientos]);
      c.movimientos=[...actuales.filter(x=>x.refTipo!=='caja'),...nuevas];
    }
    return ()=>previas.forEach(([c,ms])=>c.movimientos=ms);
  }

  const puede=(cid,tipo,monto,fecha)=>{const c=cuenta(cid);return !!c&&cuentaMovValido(c,[{tipo,monto:cents(monto),fecha,creadoEn:new Date().toISOString()}]);};
  /* Para gastos y compras: devuelve {caja} o null (con aviso) si falta la cuenta o no alcanza. */
  function pago(selector,monto,fecha){
    if(!cuentasBal().length)return {};
    const cid=$id(selector)?.value;
    if(!cid){showToast('Elige de qué cuenta sale el dinero.','error');$id(selector)?.focus();return null;}
    if(!puede(cid,'EGRESO',monto,fecha)){showToast('Fondos insuficientes en esa cuenta en la fecha indicada, o la cuenta se abrió después.','error');return null;}
    return {caja:cid};
  }
  function venta(){const cid=$id('pos-cuenta')?.value;return cid?{caja:cid}:{};}
  function puedeAnular(v){return !v.caja||!fechaCobro(v)||!cuenta(v.caja)||puede(v.caja,'EGRESO',v.total,hoyISO());}
  const nombre=id=>cuenta(id)?.nombre||'';

  const guardada=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}};
  const recordar=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
  const selectores=[['pos-cuenta','oken_cuenta_cobro',''],['egre-cuenta','oken_cuenta_pago','Elige la cuenta'],['iny-cuenta','oken_cuenta_pago','Elige la cuenta']];
  function pintar(){
    const cs=cuentasBal();
    for(const [sel,clave,vacio] of selectores){
      const s=$id(sel);if(!s)continue;
      const antes=s.value||guardada(clave);
      s.innerHTML=(vacio?`<option value="">${vacio}</option>`:'')+cs.map(c=>`<option value="${esc(c.id)}">${esc(c.nombre)} · ${rd(saldoCuenta(c))}</option>`).join('');
      s.value=cs.some(c=>c.id===antes)?antes:vacio?(cs.length===1?cs[0].id:''):(cs.find(c=>/caja/i.test(c.tipo+' '+c.nombre))||cs[0])?.id||'';
      s.closest('.caja-campo').hidden=!cs.length;
    }
  }
  function campo(sel,clave,texto){
    const l=document.createElement('label');l.className='caja-campo';
    l.innerHTML=`<span>${texto}</span><select id="${sel}" class="input-premium"></select>`;
    l.querySelector('select').addEventListener('change',e=>recordar(clave,e.target.value));
    return l;
  }
  function montar(){
    const pos=$id('pos-procesar');if(pos&&!$id('pos-cuenta'))pos.before(campo('pos-cuenta','oken_cuenta_cobro','El dinero entra en'));
    const fecha=$id('egre-fecha');
    if(fecha&&!$id('egre-cuenta')){
      const c=campo('egre-cuenta','oken_cuenta_pago','Sale de la cuenta');fecha.closest('.grid').after(c);
      const credito=$id('compra-credito'),tipo=$id('egre-tipo-registro');
      const ver=()=>{c.classList.toggle('caja-oculto',!!credito?.checked&&tipo.value==='INVENTARIO');};
      $id('form-egreso').addEventListener('change',ver);$id('form-egreso').addEventListener('click',()=>setTimeout(ver));
    }
    const iny=$id('iny-fecha');if(iny&&!$id('iny-cuenta'))iny.closest('.grid').append(campo('iny-cuenta','oken_cuenta_pago','Sale de la cuenta'));
    pintar();
  }
  return {sincronizar,pago,venta,puedeAnular,nombre,pintar,montar,porCobrar,cobrar,contra};
})();
Caja.montar();
