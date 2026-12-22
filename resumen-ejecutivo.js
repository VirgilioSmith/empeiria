/* empeiría · inicio ejecutivo, prioridades con datos existentes y seguimiento no contable. */
(()=>{
'use strict';
const $=id=>document.getElementById(id), today=()=>hoyISO(), date=f=>String(f||'').slice(0,10), fmt=f=>f?date(f).split('-').reverse().slice(0,2).join('/'):'Sin fecha', n=x=>Number(x)||0, count=x=>new Intl.NumberFormat('es-DO').format(x);
const pc=()=>matchMedia('(min-width:1024px)').matches;
const button=(label,fn,primary=false)=>`<button type="button" class="${primary?'rs-primary':'secondary-action'}" onclick="${fn}">${esc(label)}</button>`;
const idButton=(label,fn,id,primary=false)=>`<button type="button" class="${primary?'rs-primary':'secondary-action'}" data-id="${esc(id)}" onclick="Resumen.${fn}(this.dataset.id)">${esc(label)}</button>`;
const icon=name=>`<i data-lucide="${name}" aria-hidden="true"></i>`;
const empty=label=>`<p class="rs-empty">${esc(label)}</p>`;
const signed=n=>n>0?'pos':n<0?'neg':'';
let lastModel=null, orderItems=[];
function data(){
 if(state.resumenEjecutivo&&Array.isArray(state.resumenEjecutivo.pedidos))return state.resumenEjecutivo;
 const o={version:1,desdeCobros:today(),cobros:{},pedidos:[],estrategias:[]};
 if(modoDemo&&state.demoInfo?.simulado){
   const suppliers=(state.proveedores||[]).filter(p=>p.activo!==false),prods=(state.catalogo||[]).slice(0,6);
   if(suppliers.length&&prods.length){o.pedidos=[0,1].map(i=>({id:'RS-DEMO-OC-'+i,proveedorId:suppliers[i%suppliers.length].id,referencia:'Pedido demo '+(i+1),fecha:sumarDias(today(),-2),esperada:sumarDias(today(),i?4:1),items:prods.slice(i*3,i*3+3).map((p,j)=>({productoId:p.id,cantidad:12*(j+1)})),estado:'Por recibir',nota:'Seguimiento simulado; no contabilizado',demo:true})).filter(o=>o.items.length);}
 }
 state.resumenEjecutivo=o;
 if(!storageBlocked)guardarLocal();
 return o;
}
function transact(fn){
 const before=JSON.stringify(data());try{fn(data());if(!guardarLocal())throw Error('No se pudo guardar.');return true;}catch(e){state.resumenEjecutivo=JSON.parse(before);showToast(esc(e.message),'error');return false;}
}
const byDate=(a,b)=>String(a.fecha||a.esperada||'9999').localeCompare(String(b.fecha||b.esperada||'9999'))||String(a.hora||'23:59').localeCompare(String(b.hora||'23:59'));
function financial(t){
 const cmp=dashboardComparison(t.slice(0,7),t),old=segPath;let cur,prev;
 try{segPath=[];cur=dashboardIntervalResult(cmp.start,cmp.currentEnd);prev=dashboardIntervalResult(cmp.priorStart,cmp.priorEnd);}finally{segPath=old;}
 return {cmp,cur,prev};
}
function model(){
 const t=today(),d=data(),agenda=businessModuleVisible('agenda'),allSales=(state.ventas||[]).filter(v=>date(v.fecha)<=t&&!v.anulada&&!v.fecha_anulacion&&agendaEstado(v)!=='Cancelada');
 // Las ventas entregadas antiguas no se interpretan como deuda: falta evidencia de cobro.
 const cod=allSales.filter(v=>String(v.metodoPago||'').toLowerCase()==='contraentrega'||String(v.tipoEntrega||'').toLowerCase()==='contraentrega');
 const unpaid=cod.filter(v=>!d.cobros[v.id]&&(agendaEstado(v)!=='Entregada'||date(v.fecha_entrega||v.fecha)>=d.desdeCobros)).sort((a,b)=>String(a.fecha_entrega||a.fecha).localeCompare(String(b.fecha_entrega||b.fecha)));
 const deliveries=agenda?allSales.filter(v=>v.is_agendada&&v.fecha_entrega&&agendaEstado(v)==='Planificada').sort((a,b)=>byDate({fecha:a.fecha_entrega,hora:a.hora_entrega},{fecha:b.fecha_entrega,hora:b.hora_entrega})):[];
 const contacts=agenda?agendaContactos().filter(c=>c.estado!=='Contactado').sort(byDate):[];
 const calc=CompraIntel.calculate(state,t,7,21);
 const stock=calc.results.filter(r=>r.risk||r.available<=5).sort((a,b)=>a.available-b.available||Number(b.risk)-Number(a.risk)||a.name.localeCompare(b.name,'es'));
 const orders=d.pedidos.filter(x=>x.estado==='Por recibir').sort((a,b)=>String(a.esperada).localeCompare(String(b.esperada)));
 const plans=d.estrategias.filter(x=>x.estado!=='Completada').sort((a,b)=>String(a.vence).localeCompare(String(b.vence)));
 const op=businessModuleVisible('operaciones')&&typeof LiquorOps?.resumenInicio==='function'?LiquorOps.resumenInicio():null;
 return {t,agenda,financial:financial(t),unpaid,deliveries,contacts,stock,orders,plans,op};
}
const overdue=(f,t)=>f&&f<t;
const badge=(label,cls='')=>`<span class="rs-badge ${cls}">${esc(label)}</span>`;
const row=(title,sub,right,cls='')=>`<div class="rs-row ${cls}"><div class="rs-row-info"><strong title="${esc(title)}">${esc(title)}</strong>${sub?`<small title="${esc(sub)}">${esc(sub)}</small>`:''}</div><div class="rs-row-end">${right}</div></div>`;
const panel=(name,ic,num,body,footer='')=>`<section class="rs-panel"><header><h3 class="rs-panel-title">${icon(ic)}${esc(name)}</h3>${num!==null?`<span class="rs-count">${esc(num)}</span>`:''}</header><div class="rs-list">${body}</div>${footer?`<footer>${footer}</footer>`:''}</section>`;
const provider=o=>state.proveedores.find(p=>p.id===o.proveedorId)?.nombre||o.proveedorNombre||'Proveedor';
const orderQty=o=>sumBy(o.items,i=>i.cantidad);
function stockRow(r){const label=!r.available?'Agotado':r.risk?'Riesgo de agotamiento':'Stock bajo';return row(r.name,label+(r.firstShort?' · faltante en '+r.firstShort+' d.':''),badge(count(r.available)+' uds.',r.available<=5?'danger':'warn'));}
function collectionRow(v){return row(v.cliente||'Consumidor final',agendaEstado(v)==='Entregada'?'Entrega realizada · confirmar cobro':('Contraentrega · '+fmt(v.fecha_entrega||v.fecha)),`<strong>${rd(v.total)}</strong>${idButton('Confirmar','cobrar',v.id)}`);}
function deliveryRow(v,t){const f=v.fecha_entrega;return row(v.cliente||'Consumidor final',`${fmt(f)} · ${v.hora_entrega||'Sin hora'} · ${puntoEntregaDe(v)||agendaEnvioTxt(v)}`,idButton(overdue(f,t)?'Vencida':'Ver','entrega',v.id));}
function contactRow(c,t){const f=c.fecha;return row(agendaContactoNombre(c),[fmt(f),c.hora,agendaContactoTelefono(c),c.nota].filter(Boolean).join(' · '),idButton(overdue(f,t)?'Vencido':'Seguimiento','contacto',c.id));}
function incomingRow(o,t){return row(provider(o),`${o.referencia||'Pedido'} · ${count(orderQty(o))} uds.`,`${badge(fmt(o.esperada),overdue(o.esperada,t)?'danger':'')}${idButton('Ver','pedidoDetalle',o.id)}`);}
function planRow(x,t){return row(x.titulo,x.meta||x.accion,`${badge(fmt(x.vence),overdue(x.vence,t)?'danger':'')}${idButton('Ver','estrategia',x.id)}`);}
function signals(m){const out=[];if(m.contacts.some(x=>x.fecha<=m.t))out.push({title:'Cerrar seguimientos pendientes',area:'Comercial',meta:'Contactar a '+m.contacts.filter(x=>x.fecha<=m.t).length+' clientes pendientes',accion:'Revisar la agenda y confirmar el próximo paso con cada cliente.'});if(m.stock.length)out.push({title:'Prevenir agotamientos',area:'Inventario',meta:'Revisar '+m.stock.length+' referencias prioritarias',accion:'Validar existencias y preparar reposición según demanda.'});if(m.unpaid.length)out.push({title:'Confirmar cobros contraentrega',area:'Finanzas',meta:'Revisar '+rd(sumBy(m.unpaid,v=>v.total))+' en órdenes',accion:'Verificar entregas y confirmar los cobros efectivamente recibidos.'});if(m.deliveries.some(v=>v.fecha_entrega<=m.t))out.push({title:'Cumplir entregas pendientes',area:'Logística',meta:'Resolver '+m.deliveries.filter(v=>v.fecha_entrega<=m.t).length+' entregas de hoy o vencidas',accion:'Confirmar lugar, horario y responsable.'});if(m.financial.cur?.neto<m.financial.prev?.neto)out.push({title:'Recuperar el resultado neto',area:'Finanzas',meta:'Revisar variación del resultado neto',accion:'Analizar los ingresos y egresos por categoría frente al período comparable.'});if(!out.length)out.push({title:'Revisar el desempeño del mes',area:'Finanzas',meta:'Definir la próxima prioridad del negocio',accion:'Consultar resultados financieros y establecer un objetivo medible.'});return out;}
function render(){
 if(!pc()||!$('resumen-root')||!$('view-resumen').classList.contains('active'))return;
 const m=lastModel=model(), {t,financial:f}=m, sl=signals(m),all=(key)=>button('Ver todos',`Resumen.lista('${key}')`),openModule=(title,v)=>button(title,`navigate('${v}')`);
 const kpis=[['Ingresos','ing','trending-up',false],['Egresos','egr','wallet',true],['Neto','neto','chart-no-axes-combined',false]].map(([l,k,ic,reverse])=>`<button type="button" class="rs-metric" onclick="Resumen.finanzas()" aria-label="${esc(l)} · Ver Inteligencia Financiera"><span>${icon(ic)}${l}</span><strong>${rd(f.cur?.[k]||0)}</strong><span class="rs-var">${dashboardVariation(f.cur?.[k],f.prev?.[k],f.cmp?.flowLabel,reverse).replace(/<span>%([−\d.]+)<\/span>/,'<span>$1%</span>')}</span></button>`).join('');
 const attention=[
   panel('Por cobrar','wallet',m.unpaid.length,(m.unpaid.length?`<div class="rs-cash-amount">${rd(sumBy(m.unpaid,v=>v.total))}<small>Contraentrega por confirmar</small></div>`+m.unpaid.slice(0,2).map(collectionRow).join(''):empty('No hay cobros contraentrega pendientes.')),all('cobros')),
   panel('Stock prioritario','warehouse',m.stock.length,m.stock.slice(0,3).map(stockRow).join('')||empty('Sin referencias prioritarias.'),button('Compras inteligentes','CompraIntel.open()')+all('stock')),
   ...(m.agenda?[panel('Entregas y citas','calendar-clock',m.deliveries.length,m.deliveries.slice(0,3).map(v=>deliveryRow(v,t)).join('')||empty('Sin entregas planificadas.'),all('entregas')+openModule('Agenda','agenda')),panel('Por contactar','phone-call',m.contacts.length,m.contacts.slice(0,3).map(c=>contactRow(c,t)).join('')||empty('No hay seguimientos pendientes.'),button('+ Seguimiento',"Resumen.nuevoContacto()")+all('contactos'))]:[]),
   panel('Recepciones esperadas','truck',m.orders.length,m.orders.slice(0,3).map(o=>incomingRow(o,t)).join('')||empty('No hay pedidos de compra por recibir.'),button('+ Pedido','Resumen.pedido()')+all('pedidos')),
   panel('Estrategia','target',m.plans.length,m.plans.length?m.plans.slice(0,3).map(x=>planRow(x,t)).join(''):`<div class="rs-suggestion"><small>Prioridad sugerida</small><strong>${esc(sl[0].title)}</strong><span>${esc(sl[0].meta)}</span>${button('Crear estrategia','Resumen.sugerida(0)',true)}</div>`,button('+ Estrategia','Resumen.estrategia()')+all('estrategias'))
 ];
 if(m.op){const op=m.op;attention.push(panel('Operaciones','clipboard-check',null,row('Tareas del turno',op.done+' de '+op.total+' completadas',badge(op.total?Math.round(op.done/op.total*100)+'%':'—'))+row('Recepciones por revisar','Compras registradas del mes',badge(count(op.pending)))+row('Incidencias abiertas','Requieren seguimiento',badge(count(op.incidents),op.incidents?'warn':'')),openModule('Tareas y protocolos','operaciones')+button('Recepción','Resumen.recepcion()')));}
 $('resumen-root').innerHTML=`<div class="rs-date"><span>${esc(mesLabel(t.slice(0,7)))}</span><span>${esc(new Date(t+'T12:00:00').toLocaleDateString('es-DO',{weekday:'long',day:'numeric',month:'long'}))}</span></div><div class="rs-metrics">${kpis}</div><div class="rs-grid">${attention.join('')}</div>`;
 window.lucide?.createIcons();
}
function finanzas(){segPath=[];if($('month-filter')?.querySelector('option[value="'+today().slice(0,7)+'"]')){periodo=today().slice(0,7);$('month-filter').value=periodo;}navigate('dashboard');}
function goAgenda(){cerrarModal();navigate('agenda');}
function entrega(id){goAgenda();const v=state.ventas.find(v=>v.id===id);if(!v)return;$('agenda-date-filter').value=v.fecha_entrega||today();renderAgenda();abrirModalAgenda(id);}
function contacto(id){goAgenda();abrirContactoAgenda(id);}
function nuevoContacto(){goAgenda();abrirContactoAgenda();}
function recepcion(){cerrarModal();navigate('operaciones');LiquorOps.setTab('recepcion');}
function listModal(title,body,extra=''){abrirModal(title,`<div class="rs-modal">${extra}<div class="rs-modal-list">${body}</div></div>`,'max-w-5xl');window.lucide?.createIcons();}
function lista(key){const m=model();if(key==='cobros'){const paid=state.ventas.filter(v=>data().cobros[v.id]);listModal('Cobros contraentrega',m.unpaid.map(collectionRow).join('')||empty('Sin cobros por confirmar.'),`<div class="rs-modal-note">Confirmación de cobro independiente de la venta; no registra otro ingreso.</div>`+(paid.length?`<details class="rs-receipt-history"><summary>Cobros confirmados (${paid.length})</summary>${paid.map(v=>row(v.cliente||v.id,fmt(data().cobros[v.id].fecha),rd(v.total)+' '+idButton('Reabrir','reabrirCobro',v.id))).join('')}</details>`:''));}
 else if(key==='stock')listModal('Stock prioritario',m.stock.map(stockRow).join('')||empty('Sin referencias prioritarias.'),`<div class="rs-modal-note">Disponible para vender; incluye alertas de reposición del análisis de ventas de 28 días.</div>${button('Compras inteligentes','CompraIntel.open()')}`);
 else if(key==='entregas')listModal('Entregas y citas',m.deliveries.map(v=>deliveryRow(v,m.t)).join('')||empty('Sin entregas planificadas.'));
 else if(key==='contactos')listModal('Contactos y seguimientos',m.contacts.map(c=>contactRow(c,m.t)).join('')||empty('Sin contactos pendientes.'),button('+ Seguimiento','Resumen.nuevoContacto()'));
 else if(key==='pedidos'){const other=data().pedidos.filter(o=>o.estado!=='Por recibir');listModal('Pedidos de compra y recepciones',m.orders.map(o=>incomingRow(o,m.t)).join('')||empty('Sin pedidos esperados.'),button('+ Pedido','Resumen.pedido()',true)+(other.length?`<details class="rs-receipt-history"><summary>Historial (${other.length})</summary>${other.map(o=>row(provider(o),o.referencia||'Pedido',badge(o.estado)+idButton('Ver','pedidoDetalle',o.id))).join('')}</details>`:''));}
 else if(key==='estrategias'){const sl=signals(m),closed=data().estrategias.filter(x=>x.estado==='Completada');listModal('Estrategia',m.plans.map(x=>planRow(x,m.t)).join('')||empty('Aún no hay estrategias activas.'),button('+ Estrategia','Resumen.estrategia()',true)+`<div class="rs-strategy-ideas"><h3>Prioridades sugeridas</h3>${sl.map((s,i)=>row(s.title,s.meta,button('Crear',`Resumen.sugerida(${i})`))).join('')}</div>`+(closed.length?`<details class="rs-receipt-history"><summary>Completadas (${closed.length})</summary>${closed.map(x=>row(x.titulo,x.meta,idButton('Ver','estrategia',x.id))).join('')}</details>`:''));}
}
function cobrar(id){const v=state.ventas.find(v=>v.id===id);if(!v||!model().unpaid.some(v=>v.id===id))return;if(!confirm('¿Confirmas que recibiste '+rd(v.total)+' de '+(v.cliente||'este cliente')+'? No se registrará un segundo ingreso.'))return;if(transact(d=>{d.cobros[id]={fecha:today(),confirmadoEn:new Date().toISOString()};})){render();if($('modal-generico')&&!$('modal-generico').classList.contains('hidden'))lista('cobros');showToast('Cobro confirmado.');}}
function reabrirCobro(id){if(!confirm('¿Volver a verificar este cobro?'))return;if(transact(d=>delete d.cobros[id])){render();lista('cobros');}}
function input(id,label,value='',type='text',attrs=''){return `<label>${esc(label)}<input id="${id}" class="input-premium" type="${type}" value="${esc(value)}" ${attrs}></label>`;}
function textarea(id,label,value=''){return `<label>${esc(label)}<textarea id="${id}" class="input-premium" rows="3" maxlength="650">${esc(value)}</textarea></label>`;}
function selectedOptions(arr,id){return arr.map(([v,l])=>`<option value="${esc(v)}" ${v===id?'selected':''}>${esc(l)}</option>`).join('');}
function itemsRender(){const host=$('rs-order-items');if(!host)return;host.innerHTML=orderItems.map((x,i)=>`<div class="rs-order-row"><label>Producto<select class="input-premium" aria-label="Producto ${i+1}" onchange="Resumen.item(${i},'productoId',this.value)">${selectedOptions([['','Seleccionar'],...state.catalogo.map(p=>[p.id,p.nombre])],x.productoId)}</select></label><label>Unidades<input class="input-premium" type="number" min="1" max="1000000" step="1" value="${esc(x.cantidad)}" onchange="Resumen.item(${i},'cantidad',this.value)" required></label>${button('Quitar',`Resumen.quitarItem(${i})`)}</div>`).join('');}
let editOrder='';
function pedido(id='',prefill=null){
 const old=data().pedidos.find(o=>o.id===id);if(old&&old.estado!=='Por recibir')return pedidoDetalle(id);
 editOrder=old?.id||'';const o=old||prefill||{};orderItems=(o.items||[{productoId:'',cantidad:1}]).map(x=>({...x}));
 const sup=(state.proveedores||[]).filter(p=>p.activo!==false||p.id===o.proveedorId);
 abrirModal(old?'Editar pedido esperado':'Registrar pedido esperado',`<form class="rs-form" onsubmit="Resumen.guardarPedido(event)"><div class="rs-form-grid"><label>Proveedor<select id="rs-order-supplier" class="input-premium" required>${selectedOptions([['','Seleccionar'],...sup.map(p=>[p.id,p.nombre])],o.proveedorId)}</select></label>${input('rs-order-reference','Referencia',o.referencia||'','text','maxlength="120"')}${input('rs-order-date','Fecha del pedido',o.fecha||today(),'date','required')}${input('rs-order-eta','Llegada prevista',o.esperada||sumarDias(today(),7),'date','required')}</div><div id="rs-order-items"></div>${button('+ Producto','Resumen.agregarItem()')}${textarea('rs-order-note','Notas',o.nota||'')}<p class="rs-modal-note">El seguimiento no registra una compra ni modifica el stock. Registra la entrada de mercancía al recibirla.</p><button class="rs-primary" type="submit">Guardar pedido</button></form>`,'max-w-3xl');itemsRender();
}
function item(i,key,v){if(orderItems[i])orderItems[i][key]=key==='cantidad'?Number(v):v;}
function agregarItem(){orderItems.push({productoId:'',cantidad:1});itemsRender();}
function quitarItem(i){orderItems.splice(i,1);itemsRender();}
function guardarPedido(e){e.preventDefault();const vendor=$('rs-order-supplier').value,ref=$('rs-order-reference').value.trim(),f=$('rs-order-date').value,eta=$('rs-order-eta').value,note=$('rs-order-note').value.trim();
 const items=orderItems.map(x=>({productoId:x.productoId,cantidad:Number(x.cantidad)}));if(!state.proveedores.some(p=>p.id===vendor)||!fechaVencimientoValida(f)||!fechaVencimientoValida(eta)||eta<f||f>today()||!items.length||items.some(x=>!state.catalogo.some(p=>p.id===x.productoId)||!Number.isInteger(x.cantidad)||x.cantidad<=0||x.cantidad>1000000))return showToast('Completa proveedor, fechas y productos válidos.','error');
 const merged=Object.entries(items.reduce((a,x)=>(a[x.productoId]=(a[x.productoId]||0)+x.cantidad,a),Object.create(null))).map(([productoId,cantidad])=>({productoId,cantidad}));
 if(transact(d=>{if(ref&&d.pedidos.some(o=>o.id!==editOrder&&o.proveedorId===vendor&&o.referencia.toLowerCase()===ref.toLowerCase()&&o.estado!=='Cancelado'))throw Error('Ya hay un pedido con esa referencia y proveedor.');const old=d.pedidos.find(o=>o.id===editOrder),v={proveedorId:vendor,referencia:ref,fecha:f,esperada:eta,items:merged,nota:note};if(old)Object.assign(old,v);else d.pedidos.push({id:uid('RS-OC-'),estado:'Por recibir',...v});})){cerrarModal();render();showToast('Pedido esperado guardado.');}}
function pedidoDetalle(id){const o=data().pedidos.find(x=>x.id===id);if(!o)return;listModal('Pedido · '+provider(o),o.items.map(x=>row(prodPorId(x.productoId)?.nombre||x.productoId,'Unidades previstas',count(x.cantidad))).join(''),`<div class="rs-detail-top"><strong>${esc(o.referencia||'Pedido de compra')}</strong>${badge(o.estado)}<span>Fecha prevista: ${fmt(o.esperada)}</span>${o.fechaRecepcion?'<span>Recibido: '+fmt(o.fechaRecepcion)+'</span>':''}</div>${o.nota?`<p class="rs-modal-note">${esc(o.nota)}</p>`:''}${o.estado==='Por recibir'?`<div class="rs-actions">${idButton('Editar','pedido',id)}${button('Registrar entrada','Resumen.registrarEntrada()')}${idButton('Marcar recibido','recibir',id,true)}${idButton('Cancelar pedido','cancelarPedido',id)}</div><p class="rs-modal-note">Marcar recibido cierra el seguimiento; no genera un movimiento de inventario automáticamente.</p>`:''}`);}
function registrarEntrada(){cerrarModal();navigate('finanzas');setGastoType('INVENTARIO');}
function changeOrder(id,status){const o=data().pedidos.find(x=>x.id===id);if(!o||o.estado!=='Por recibir')return;if(!confirm(status==='Recibido'?'¿Confirmas que el pedido llegó? El control de stock se registra por separado en Compras.':'¿Cancelar este pedido esperado?'))return;if(transact(d=>{const x=d.pedidos.find(o=>o.id===id);x.estado=status;x.fechaCierre=today();if(status==='Recibido')x.fechaRecepcion=today();})){render();pedidoDetalle(id);showToast(status==='Recibido'?'Recepción confirmada.':'Pedido cancelado.');}}
function recibir(id){changeOrder(id,'Recibido');}function cancelarPedido(id){changeOrder(id,'Cancelado');}
const areas=['Finanzas','Comercial','Inventario','Logística','Operaciones','General'];let editPlan='';
function estrategia(id='',seed=null){const x=data().estrategias.find(x=>x.id===id)||seed||{};editPlan=x.id||'';abrirModal(editPlan?'Estrategia · '+x.titulo:'Nueva estrategia',`<form class="rs-form" onsubmit="Resumen.guardarEstrategia(event)">${input('rs-plan-title','Estrategia',x.titulo||x.title||'','text','required maxlength="120"')}<div class="rs-form-grid"><label>Área<select id="rs-plan-area" class="input-premium">${selectedOptions(areas.map(a=>[a,a]),x.area||'General')}</select></label>${input('rs-plan-due','Fecha objetivo',x.vence||sumarDias(today(),7),'date','required')}</div>${input('rs-plan-goal','Resultado esperado / métrica',x.meta||'','text','required maxlength="200"')}${textarea('rs-plan-action','Próximo paso',x.accion||'')}<div class="rs-actions"><button type="submit" class="rs-primary">Guardar estrategia</button>${x.id?idButton(x.estado==='Completada'?'Reabrir':'Completar','estadoEstrategia',x.id):''}</div></form>`,'max-w-2xl');}
function sugerida(i){const s=signals(model())[i];if(s)estrategia('',s);}
function guardarEstrategia(e){e.preventDefault();const titulo=$('rs-plan-title').value.trim(),area=$('rs-plan-area').value,vence=$('rs-plan-due').value,meta=$('rs-plan-goal').value.trim(),accion=$('rs-plan-action').value.trim();if(!titulo||!meta||!fechaVencimientoValida(vence)||!areas.includes(area))return showToast('Completa el objetivo y la fecha.','error');if(transact(d=>{const old=d.estrategias.find(x=>x.id===editPlan),v={titulo,area,vence,meta,accion};if(old)Object.assign(old,v);else d.estrategias.push({id:uid('RS-EST-'),estado:'Activa',creada:today(),...v});})){cerrarModal();render();showToast('Estrategia guardada.');}}
function estadoEstrategia(id){if(transact(d=>{const x=d.estrategias.find(x=>x.id===id);if(!x)throw Error('Estrategia no encontrada.');x.estado=x.estado==='Completada'?'Activa':'Completada';x.completada=x.estado==='Completada'?today():null;})){cerrarModal();render();}}
function fromPurchase(supplierId,items){if(!supplierId||!items?.length)return showToast('Selecciona un suplidor y cantidades.','error');pedido('',{proveedorId:supplierId,items:items.map(x=>({productoId:x.id,cantidad:x.qty})),esperada:sumarDias(today(),7)});}
window.Resumen=Object.freeze({render,model,finanzas,lista,entrega,contacto,nuevoContacto,recepcion,cobrar,reabrirCobro,pedido,item,agregarItem,quitarItem,guardarPedido,pedidoDetalle,registrarEntrada,recibir,cancelarPedido,estrategia,sugerida,guardarEstrategia,estadoEstrategia,fromPurchase});
const nav=navigate;navigate=function(view){const r=nav.apply(this,arguments);if(view==='resumen')render();return r;};
window.renderResumen=render;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
})();
