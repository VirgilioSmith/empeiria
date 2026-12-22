/* empeiría · Compras inteligentes: proyección local, determinista y sin modificar transacciones. */
(function(root){
  'use strict';
  const DAY=86400000,EPS=1e-8;
  const date=(v)=>String(v||'').slice(0,10);
  const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
  const num=v=>Number.isFinite(Number(v))?Number(v):0;
  const natural=v=>Math.max(0,Math.floor(num(v)));
  const sum=(a,fn)=>a.reduce((t,x)=>t+fn(x),0);
  const fmt=v=>new Intl.NumberFormat('es-DO',{maximumFractionDigits:1}).format(v);
  const units=v=>fmt(v)+' uds.';
  const dayFormat=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
  const byLot=(a,b)=>date(a.fecha).localeCompare(date(b.fecha))||String(a.creadoEn||'').localeCompare(String(b.creadoEn||''))||String(a.id||'').localeCompare(String(b.id||''));
  const bounded=(v,lo,hi)=>Math.max(lo,Math.min(hi,natural(v)));

  // Demanda histórica: pedidos no anulados, incluidos los agendados que ya descontaron stock.
  function calculate(data,today,lead=7,cover=21){
    lead=bounded(lead,0,90);cover=bounded(cover,1,120);
    const recentStart=shift(today,-27),previousStart=shift(today,-55),previousEnd=shift(today,-28);
    const products=data.catalogo||[],suppliers=(data.proveedores||[]).filter(p=>p.activo!==false),supplierIds=new Set(suppliers.map(p=>p.id));
    const orders=new Map(),lotsBy=new Map(),expenses=new Map((data.egresos||[]).map(e=>[e.id,e]));
    for(const v of data.ventas||[]){
      const d=date(v.fecha);if(!d||d>today||v.anulada||v.fecha_anulacion)continue;
      for(const item of v.detalle||[]){
        const q=natural(item.cantidad);if(!item.productoId||!q)continue;
        const x=orders.get(item.productoId)||{recent:0,previous:0,days:new Set(),last:''};
        if(d>=recentStart){x.recent+=q;x.days.add(d);}else if(d>=previousStart&&d<=previousEnd)x.previous+=q;
        if(d>x.last)x.last=d;orders.set(item.productoId,x);
      }
    }
    for(const l of data.compras||[]){if(!l.productoId||!date(l.fecha)||date(l.fecha)>today)continue;if(!lotsBy.has(l.productoId))lotsBy.set(l.productoId,[]);lotsBy.get(l.productoId).push(l);}
    const results=products.map(p=>{
      const d=orders.get(p.id)||{recent:0,previous:0,days:new Set(),last:''},rate=d.recent/28;
      const lots=(lotsBy.get(p.id)||[]).slice().sort(byLot);
      const physical=sum(lots,l=>natural(l.cantidad_restante));
      const availableLots=lots.filter(l=>natural(l.cantidad_restante)>0&&(!l.vencimiento||date(l.vencimiento)>=today)).map(l=>({remaining:natural(l.cantidad_restante),expiry:date(l.vencimiento)}));
      const available=sum(availableLots,l=>l.remaining),unavailable=Math.max(0,physical-available);
      let expired=0,firstShort=0,beforeShort=0,shortAfter=0,consumedAfter=0;
      // La demanda se proyecta en unidades enteras. No se añaden pedidos pendientes por segunda vez.
      // La fase anterior a la entrega no supone recuperar ventas perdidas. La fase posterior
      // compra solo el faltante para la cobertura elegida y descuenta existencias utilizables.
      for(let i=1;i<=lead+cover;i++){
        const k=i<=lead?i:i-lead,day=shift(today,i);
        let need=Math.ceil(rate*k-EPS)-Math.ceil(rate*(k-1)-EPS),initial=need;
        for(const lot of availableLots){
          if(lot.expiry&&lot.expiry<day){expired+=lot.remaining;lot.remaining=0;}
          if(need<=0)continue;
          const take=Math.min(need,lot.remaining);lot.remaining-=take;need-=take;
        }
        if(need>0&&!firstShort)firstShort=i;
        if(i<=lead)beforeShort+=need;else{shortAfter+=need;consumedAfter+=initial-need;}
      }
      const estimated=Math.max(0,shortAfter),target=Math.ceil(rate*cover-EPS);
      const actualPurchases=lots.filter(l=>l.egresoId||(!l.origen&&natural(l.cantidad)>0)).slice().reverse();
      const last=actualPurchases.find(l=>num(l.costo)>0);
      const supplierLot=actualPurchases.find(l=>supplierIds.has(l.proveedorId||expenses.get(l.egresoId)?.proveedorId));
      const supplier=supplierLot?(supplierLot.proveedorId||expenses.get(supplierLot.egresoId)?.proveedorId):'';
      const cost=last?num(last.costo):num(p.costo)>0?num(p.costo):null;
      const costSource=last?'Última compra registrada':cost!==null?'Costo del catálogo':'Sin costo registrado';
      const risk=rate>0&&(available<=0||beforeShort>0);
      return {id:p.id,name:p.nombre||p.id,recent:d.recent,previous:d.previous,activeDays:d.days.size,lastSale:d.last,rate,physical,available,unavailable,expired,firstShort,beforeShort,consumedAfter,target,estimated,supplier,cost,costSource,risk,lead,cover};
    });
    results.sort((a,b)=>Number(b.risk)-Number(a.risk)||Number(b.estimated>0)-Number(a.estimated>0)||(a.firstShort||999)-(b.firstShort||999)||b.estimated-a.estimated||a.name.localeCompare(b.name,'es'));
    return {results,suppliers:suppliers.slice().sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es')),today,recentStart,previousStart,previousEnd,lead,cover};
  }

  let current=null, quantities=new Map(), assignments=new Map(), showAll=false;
  const get=id=>$id(id), money=v=>rd(v), clean=s=>String(s||'').replace(/[\r\n\t]+/g,' ').trim();
  function situation(r){
    if(!r.rate)return r.unavailable?'Stock no vendible':'Sin rotación';
    if(!r.available)return 'Agotado';
    if(r.beforeShort)return 'Antes de llegada';
    if(r.estimated)return 'Reponer';
    return 'Cubierto';
  }
  function why(r,today){
    if(!r.rate)return 'Sin ventas en los últimos 28 días'+(r.previous?' ('+units(r.previous)+' en los 28 anteriores)':'')+'. No se sugiere compra automática.'+(r.unavailable?' '+units(r.unavailable)+' no vendibles.':'');
    const runout=r.firstShort?'Faltante estimado desde el '+dayFormat(shift(today,r.firstShort))+'.':'Stock suficiente durante el horizonte.';
    const arrival=r.beforeShort?' Faltarían '+units(r.beforeShort)+' antes de la llegada.':'';
    const expiry=r.expired?' '+units(r.expired)+' vencerían antes de utilizarse.':'';
    const target=r.estimated?' Pedir '+units(r.estimated)+' para cubrir '+r.cover+' días tras la llegada (demanda '+units(r.target)+', existencias aprovechables '+units(r.consumedAfter)+').':' No requiere reposición para la cobertura elegida.';
    const evidence=r.activeDays<=2?' Rotación observada en pocos días; revisar.':'';
    return runout+arrival+expiry+target+evidence;
  }
  function selected(){return (current?.results||[]).map(r=>({...r,qty:quantities.get(r.id)||0,vendor:assignments.get(r.id)||''})).filter(r=>r.qty>0);}
  function supplierName(id){return current?.suppliers.find(p=>p.id===id)?.nombre||'Por asignar';}
  function refreshTotals(){
    if(!current||!get('ci-total-products'))return;
    const chosen=selected(),unknown=chosen.filter(r=>r.cost===null).length;
    get('ci-total-products').textContent=fmt(chosen.length);
    get('ci-total-units').textContent=fmt(sum(chosen,r=>r.qty));
    get('ci-total-risk').textContent=fmt(current.results.filter(r=>r.risk).length);
    get('ci-total-value').textContent=chosen.length&&unknown===chosen.length?'—':money(sum(chosen,r=>r.cost===null?0:r.qty*r.cost));
    get('ci-cost-note').textContent=unknown?unknown+' producto(s) sin costo; subtotal de los conocidos':'Referencia al costo registrado';
    get('ci-buy').disabled=!chosen.length;
    get('ci-buy').setAttribute('aria-disabled',String(!chosen.length));
  }
  function options(r){
    const id=assignments.get(r.id)||'';
    return '<option value="">Por asignar</option>'+current.suppliers.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===id?' selected':'')+'>'+esc(p.nombre)+'</option>').join('');
  }
  function renderRows(){
    const host=get('ci-body');if(!host||!current)return;
    const rows=current.results.filter(r=>showAll||r.estimated>0||((quantities.get(r.id)||0)>0));
    get('ci-count').textContent=rows.length+' de '+current.results.length+' productos';
    get('ci-filter').value=showAll?'all':'recommended';
    host.innerHTML=rows.map(r=>{
      const trend=r.previous?((r.recent-r.previous)/r.previous*100):null,trendTxt=trend===null?(r.recent?'Sin base anterior':'Sin ventas'):((trend>0?'+':'')+fmt(trend)+'% vs. 28 ant.');
      const tone=r.risk?'ci-danger':r.estimated?'ci-warn':'ci-neutral';
      const qty=quantities.get(r.id)||0;
      return '<tr><td><strong class="ci-product">'+esc(r.name)+'</strong><small>'+esc(r.id)+'</small></td>'+
        '<td class="money"><strong>'+fmt(r.recent)+'</strong><small>'+fmt(r.rate)+' uds./día</small><small>'+esc(trendTxt)+'</small></td>'+
        '<td class="money"><strong>'+fmt(r.available)+'</strong>'+(r.unavailable?'<small>'+fmt(r.unavailable)+' no vendibles</small>':'')+'</td>'+
        '<td><span class="ci-status '+tone+'">'+situation(r)+'</span><small>'+(r.lastSale?'Última venta '+dayFormat(r.lastSale):'Sin ventas registradas')+'</small></td>'+
        '<td><strong class="ci-rec">'+fmt(r.estimated)+' uds.</strong><small>'+esc(why(r,current.today))+'</small></td>'+
        '<td><select class="input-premium ci-vendor" aria-label="Proveedor de '+esc(r.name)+'" data-id="'+esc(r.id)+'" onchange="CompraIntel.vendor(this)">'+options(r)+'</select>'+(r.supplier?'<small>Último proveedor activo</small>':'<small>Sin proveedor histórico activo</small>')+'</td>'+
        '<td class="money"><input type="number" class="input-premium ci-qty" min="0" max="1000000" step="1" value="'+qty+'" aria-label="Cantidad a comprar de '+esc(r.name)+'" data-id="'+esc(r.id)+'" oninput="CompraIntel.qty(this)" onchange="CompraIntel.qty(this,true)"></td></tr>';
    }).join('')||'<tr><td colspan="7" class="ci-empty">No hay productos que requieran reposición con los parámetros actuales. Puedes revisar todos los productos o ajustar la cobertura.</td></tr>';
    refreshTotals();
  }
  function compute(reset=true){
    const lead=bounded(get('ci-lead')?.value??7,0,90),cover=bounded(get('ci-cover')?.value??21,1,120);
    current=calculate(state,hoyISO(),lead,cover);
    if(reset){quantities=new Map(current.results.map(r=>[r.id,r.estimated]));assignments=new Map(current.results.map(r=>[r.id,r.supplier]));}
    get('ci-lead').value=lead;get('ci-cover').value=cover;
    get('ci-history').textContent='Ventas del '+dayFormat(current.recentStart)+' al '+dayFormat(current.today)+' · Comparación con los 28 días anteriores';
    renderRows();
  }
  function mainView(restore=false){
    const lead=current?.lead??7,cover=current?.cover??21;
    abrirModal('Compras inteligentes',
      '<div class="ci-shell"><div class="ci-controls"><div class="ci-period"><strong>Plan de reposición</strong><small id="ci-history"></small></div><label>Entrega estimada (días)<input id="ci-lead" class="input-premium" type="number" min="0" max="90" step="1" value="'+lead+'"></label><label>Cobertura tras llegada (días)<input id="ci-cover" class="input-premium" type="number" min="1" max="120" step="1" value="'+cover+'"></label><button class="secondary-action" type="button" title="Actualiza el análisis y restablece las cantidades sugeridas" onclick="CompraIntel.recalc()">Recalcular</button></div>'+
      '<div class="ci-kpis"><div><small>Productos a pedir</small><strong id="ci-total-products">—</strong></div><div><small>Unidades a pedir</small><strong id="ci-total-units">—</strong></div><div><small>Riesgo de agotamiento</small><strong id="ci-total-risk">—</strong></div><div><small>Inversión estimada</small><strong id="ci-total-value">—</strong><small id="ci-cost-note"></small></div></div>'+
      '<div class="ci-list-head"><label>Productos <select class="input-premium" id="ci-filter" onchange="CompraIntel.filter(this.value)"><option value="recommended">Recomendados</option><option value="all">Todos</option></select></label><span id="ci-count" role="status"></span></div>'+
      '<div class="ci-table-wrap"><table class="refine-table ci-table"><colgroup><col style="width:16%"><col style="width:10%"><col style="width:8%"><col style="width:13%"><col style="width:29%"><col style="width:16%"><col style="width:8%"></colgroup><thead><tr><th>Producto</th><th class="text-right">Ventas 28 d.</th><th class="text-right">Disponible</th><th>Estado</th><th>Recomendación y fundamento</th><th>Suplidor</th><th class="text-right">Pedir</th></tr></thead><tbody id="ci-body"></tbody></table></div>'+
      '<div class="ci-footer"><div><small>Proyección basada en ventas registradas y lotes vigentes. La entrega y cobertura son supuestos ajustables; no se incluyen compras futuras no registradas ni demanda perdida.</small><small>El importe es referencial. Generar el listado no registra compras, egresos ni modifica stock.</small></div><button id="ci-buy" type="button" class="'+BTN_DARK+'" onclick="CompraIntel.purchase()">Comprar</button></div></div>','compras-intel');
    if(restore){get('ci-history').textContent='Ventas del '+dayFormat(current.recentStart)+' al '+dayFormat(current.today)+' · Comparación con los 28 días anteriores';renderRows();}else compute(true);
  }
  function open(){current=null;showAll=false;mainView(false);}
  function recalc(){
    const ld=get('ci-lead'),cv=get('ci-cover');
    if(!ld.checkValidity()||!cv.checkValidity()||ld.value===''||cv.value===''){showToast('Indica días enteros dentro de los límites.','error');return;}
    compute(true);
  }
  function qty(el,normalize=false){
    const q=bounded(el.value,0,1000000);if(normalize)el.value=q;
    quantities.set(el.dataset.id,q);refreshTotals();
  }
  function vendor(el){assignments.set(el.dataset.id,current.suppliers.some(p=>p.id===el.value)?el.value:'');}
  function filter(v){showAll=v==='all';renderRows();}
  function groupOrders(items){
    const groups=new Map();for(const item of items){const key=item.vendor||'';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    return [...groups].sort((a,b)=>Number(!a[0])-Number(!b[0])||supplierName(a[0]).localeCompare(supplierName(b[0]),'es'));
  }
  function message(name,items){
    return 'Hola'+(name?' '+clean(name):'')+', necesito la siguiente distribución de productos:\n\n'+items.map(r=>'- '+clean(r.name)+' ('+clean(r.id)+'): '+r.qty+' unidades').join('\n')+'\n\nTotal: '+sum(items,r=>r.qty)+' unidades.\nPor favor, confírmame disponibilidad, precio y fecha de entrega. Gracias.';
  }
  function track(i){const group=groupOrders(selected())[i];if(group&&group[0]&&window.Resumen)Resumen.fromPurchase(group[0],group[1]);}
  function purchase(){
    const bad=[...document.querySelectorAll('#ci-body .ci-qty')].find(e=>!e.checkValidity()||e.value==='');
    if(bad){bad.focus();showToast('Verifica las cantidades enteras a pedir.','error');return;}
    const chosen=selected();if(!chosen.length)return;
    const groups=groupOrders(chosen);
    abrirModal('Listado de compra',
      '<div class="ci-shell ci-order"><div class="ci-list-head"><button class="secondary-action" type="button" onclick="CompraIntel.back()">← Volver a recomendaciones</button><strong>'+chosen.length+' productos · '+sum(chosen,r=>r.qty)+' unidades</strong></div>'+
      groups.map(([id,items],i)=>{
        const name=supplierName(id),msg=message(id?name:'',items);
        return '<section class="ci-order-group"><header><div><h4>'+esc(name)+'</h4><small>'+items.length+' productos · '+sum(items,r=>r.qty)+' unidades '+(!id?'· Selecciona un suplidor antes de enviar':'')+'</small></div><button class="secondary-action" type="button" onclick="CompraIntel.copy('+i+')">Copiar listado</button>'+ (id&&window.Resumen?'<button type="button" class="secondary-action" onclick="CompraIntel.track('+i+')">Registrar pedido esperado</button>':'')+'</header><textarea id="ci-message-'+i+'" aria-label="Listado para '+esc(name)+'" readonly rows="'+Math.min(12,items.length+6)+'">'+esc(msg)+'</textarea></section>';
      }).join('')+'<div class="ci-footer"><small>Listados preparados para compartir con cada suplidor. No se han enviado ni registrado como compras.</small><button class="secondary-action" type="button" onclick="cerrarModal()">Cerrar</button></div></div>','compras-intel');
  }
  async function copy(i){
    const el=get('ci-message-'+i);if(!el)return;
    try{await navigator.clipboard.writeText(el.value);showToast('Listado copiado.');}
    catch(e){el.focus();el.select();try{if(document.execCommand('copy')){showToast('Listado copiado.');return;}}catch(_){}showToast('Texto seleccionado: copia con Ctrl/Cmd + C.','info');}
  }
  root.CompraIntel={calculate,open,recalc,qty,vendor,filter,purchase,track,back:()=>mainView(true),copy};
})(window);
