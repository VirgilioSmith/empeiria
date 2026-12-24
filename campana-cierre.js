/* öken · Cierre de campaña en dólares (negocio principal). Al finalizar una campaña queda guardado el dólar
   con el que se cerró, y con él se calculan lo invertido, la ganancia y el ROI de la campaña.
   No cambia lo ya pagado: cada gasto conserva la tasa de su día en las finanzas. */
window.CierreCampana=(()=>{
  const principal=()=>businessTemplate!=='liquor';
  const dia=f=>f?f.split('-').reverse().join('/'):'';
  const cents=n=>Math.round(n*100)/100;
  function dolares(id){
    const ads=new Set(state.anuncios.filter(a=>a.campanaId===id).map(a=>a.id));
    const g=state.egresos.filter(e=>(e.campanaId===id||ads.has(e.anuncioId))&&Number(e.monto_usd)>0);
    return {usd:cents(sumBy(g,e=>Number(e.monto_usd))),dop:cents(sumBy(g,e=>Number(e.monto)))};
  }
  function costo(e){
    const pagado=Number(e.monto)||0,usd=Number(e.monto_usd);
    if(!principal()||!(usd>0))return pagado;
    const id=e.campanaId||state.anuncios.find(a=>a.id===e.anuncioId)?.campanaId,tasa=state.campanas.find(c=>c.id===id)?.cierre?.tasa;
    return tasa>0?cents(usd*tasa):pagado;
  }
  function campos(){
    let caja=$id('campana-cierre');if(caja)return caja;
    caja=document.createElement('div');caja.id='campana-cierre';caja.className='grid grid-cols-2 gap-4 hidden';
    const rotulo='block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1';
    caja.innerHTML=`<div><label class="${rotulo}" for="campana-cierre-tasa">Dólar de cierre (RD$)</label><input type="number" id="campana-cierre-tasa" min="1" step="0.01" placeholder="Automático" class="input-premium !py-3.5 !text-sm"></div><div><label class="${rotulo}" for="campana-cierre-fecha">Fecha de cierre</label><input type="date" id="campana-cierre-fecha" class="input-premium !py-3.5 !text-sm"></div>`;
    $id('campana-horas').parentElement.before(caja);
    $id('campana-estado').addEventListener('change',mostrar);
    return caja;
  }
  function mostrar(){
    const caja=campos(),cerrar=$id('campana-estado').value==='Finalizada';
    caja.classList.toggle('hidden',!cerrar);if(!cerrar)return;
    const tasa=$id('campana-cierre-tasa'),fecha=$id('campana-cierre-fecha');
    fecha.max=hoyISO();fecha.value||=hoyISO();
    // Se propone la tasa automática; puedes escribir la que te aplicó el banco.
    if(!tasa.value){const t=Tasa.actual();if(t)tasa.value=t.valor.toFixed(2);else Tasa.actualizar(false);}
  }
  function preparar(c){
    if(!principal())return;
    campos();
    $id('campana-cierre-tasa').value=c?.cierre?.tasa??'';$id('campana-cierre-fecha').value=c?.cierre?.fecha??'';
    mostrar();
  }
  /* Antes de guardar la campaña: fija o retira el cierre según el estado. */
  function aplicar(obj){
    if(!principal())return true;
    if(obj.estado==='Activa'||obj.estado==='Pausada'){delete obj.cierre;return true;}
    if(obj.estado!=='Finalizada')return true;
    const escrita=$id('campana-cierre-tasa')?.value||'',fecha=$id('campana-cierre-fecha')?.value||hoyISO();
    // Sin tasa escrita se usa la automática. Si luego pones la tuya, aunque ya esté cerrada, vale la tuya.
    const tasa=escrita?Number(escrita):Tasa.actual()?.valor||0;
    if(fecha>hoyISO()){showToast('La fecha de cierre no puede ser futura.','error');return false;}
    if(tasa>0&&Number.isFinite(tasa)){const automatica=!escrita||(obj.cierre?.automatica&&cents(tasa)===obj.cierre.tasa);obj.cierre={fecha,tasa:cents(tasa),...(automatica?{automatica:true}:{})};return true;}
    if(dolares(obj.id).usd>0){showToast('Indica el dólar con el que cierras la campaña.','error');return false;}
    delete obj.cierre;return true;
  }
  const etiqueta=c=>principal()&&c.cierre?`<p class="text-[10px] font-bold text-slate-500 mt-1 whitespace-nowrap">Cierre US$ ${c.cierre.tasa.toFixed(2)}</p>`:'';
  function resumen(c){
    if(!principal()||!c?.cierre)return '';
    const {usd,dop}=dolares(c.id),alCierre=cents(usd*c.cierre.tasa),dif=cents(alCierre-dop);
    const dato=(t,v)=>`<div><p class="text-[10px] font-black text-slate-500 uppercase">${t}</p><p class="font-black">${v}</p></div>`;
    return `<div id="campana-cierre-resumen" style="display:flex;flex-wrap:wrap;gap:10px 36px;flex:none;padding:12px 16px;border:1px solid var(--line);border-radius:14px">${dato('Cerrada el '+dia(c.cierre.fecha),'US$1 = '+rd(c.cierre.tasa)+(c.cierre.automatica?' · automática':''))}${usd?dato('Gastado en dólares','US$ '+formatMoney(usd))+dato('Pagado',rd(dop))+dato('Al dólar de cierre',rd(alCierre))+dato('Diferencia',(dif>0?'+':dif<0?'−':'')+rd(Math.abs(dif))):''}</div>`;
  }
  /* El cierre se ve arriba del gestor de la campaña. */
  addEventListener('load',()=>{
    const base=renderAnunciosCampana;
    renderAnunciosCampana=function(id){
      const r=base.apply(this,arguments);
      $id('campana-cierre-resumen')?.remove();
      const html=resumen(state.campanas.find(c=>c.id===id)),arriba=$id('rf-sub-kpis');
      if(html)arriba?arriba.insertAdjacentHTML('afterend',html):$id('modal-anuncios').querySelector('.overflow-y-auto').insertAdjacentHTML('afterbegin',html);
      return r;
    };
  });
  return Object.freeze({preparar,aplicar,etiqueta,resumen,dolares,costo});
})();
