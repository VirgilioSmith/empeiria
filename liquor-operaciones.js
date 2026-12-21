/* empeiría · operación de tienda. Módulo exclusivo de la demostración Liquor store.
   Los registros operativos no sustituyen al Kardex, POS ni a los movimientos financieros. */
(()=>{
'use strict';
const groups=['Apertura','Durante el turno','Cierre'];
const sections=[['turno','Turno'],['recepcion','Recepción'],['incidencias','Incidencias'],['mantenimiento','Mantenimiento'],['auditorias','Auditorías'],['procedimientos','Procedimientos']];
const types=['Inventario / merma','Recepción','Caja','Servicio','Seguridad','Mantenimiento','Otro'];
const auditItems=['Apertura y preparación del local','Mercancía y condiciones de exhibición','Precios y referencias visibles','Recepciones verificadas','Reconciliación de caja y comprobantes','Orden, limpieza y seguridad del local','Pendientes e incidencias con seguimiento'];
const tasks=[
 ['a1','Apertura','Revisar acceso, iluminación y área de venta','08:00'],
 ['a2','Apertura','Verificar fondo inicial de caja','08:05'],
 ['a3','Apertura','Revisar existencias y productos prioritarios','08:15'],
 ['a4','Apertura','Inspeccionar equipos de refrigeración y exhibidores','08:20'],
 ['t1','Durante el turno','Reponer exhibidores desde el almacén','12:00'],
 ['t2','Durante el turno','Revisar facturas, entregas y diferencias de mercancía','16:00'],
 ['t3','Durante el turno','Registrar roturas, faltantes y otras incidencias','18:00'],
 ['c1','Cierre','Revisar ventas, comprobantes y métodos de pago','21:30'],
 ['c2','Cierre','Cuadrar efectivo y dejar pendientes del turno','21:45'],
 ['c3','Cierre','Ordenar área de venta y asegurar el local','22:00']
].map(([id,group,title,due])=>({id,group,title,due,minutes:id==='t1'?15:id==='t2'?20:0,owner:'Responsable de turno',start:'',once:false,active:true}));
const guides=[
 ['Recepción de mercancía','Verificar proveedor y factura. Contar unidades o cajas y comprobar que las presentaciones coincidan. Revisar sellos, roturas o daños. Registrar únicamente las cantidades realmente recibidas en Compras; luego revisar la recepción en Operaciones. Elevar diferencias a Incidencias.'],
 ['Apertura de tienda','Comprobar acceso, iluminación, limpieza y equipos. Registrar el fondo inicial de caja. Revisar faltantes y prioridades de reposición. Completar el checklist antes de comenzar.'],
 ['Venta de mostrador','Seleccionar la referencia y presentación correcta en POS. Confirmar cantidad, disponibilidad y método de pago. Revisar los criterios vigentes de venta responsable. Entregar comprobante según el procedimiento del negocio.'],
 ['Cierre y cuadre de caja','Comparar ventas registradas con comprobantes y operaciones de efectivo. Separar tarjeta y transferencia. Registrar el efectivo contado y justificar diferencias. Dejar pendientes del próximo turno.'],
 ['Roturas y diferencias de inventario','Registrar la incidencia y referencia. Confirmar la cantidad afectada. Si procede, registrar una sola salida en Ajustes de inventario; la incidencia por sí sola no cambia el stock. Documentar la acción correctiva y cerrar.'],
 ['Mantenimiento del local','Inspeccionar visualmente neveras, congeladores, terminal de caja, estantes y accesos. Planificar servicio cuando exista una anomalía. Registrar el trabajo realizado, su responsable y la próxima revisión.']
];
let tab='turno',date='',recepMonth='',recepFilter='Todos',incidentFilter='Abiertas',maintenanceFilter='Programadas';
const el=id=>document.getElementById(id);
const stamp=()=>new Date().toISOString();
const text=x=>esc(String(x??''));
const num=x=>Number(x)||0;
const cents=x=>Math.round(num(x)*100)/100;
const money=x=>rd(cents(x));
const nfmt=x=>Number(x||0).toLocaleString('es-DO');
const iso=()=>hoyISO();
const formatDate=d=>d?d.split('-').reverse().join('/'):'—';
const time=s=>s?new Date(s).toLocaleTimeString('es-DO',{hour:'2-digit',minute:'2-digit'}):'';
const clone=o=>JSON.parse(JSON.stringify(o));
const id=p=>uid('OP-'+p+'-');
const active=()=>typeof businessTemplate!=='undefined'&&businessTemplate==='liquor'&&patrimonioEscritorio();
const current=()=>state.operacionesLiquor;
const value=i=>el(i)?.value?.trim()||'';
const form=(body,footer='Guardar')=>'<form class="ops-form" onsubmit="LiquorOps.submit(event)">'+body+'<div class="ops-form-actions"><button type="button" class="ops-btn" onclick="cerrarModal()">Cancelar</button><button class="ops-btn primary" type="submit">'+text(footer)+'</button></div></form>';
const label=(name,html)=>'<label class="ops-label"><span>'+name+'</span>'+html+'</label>';
const input=(key,val='',attrs='')=>'<input id="'+key+'" value="'+text(val)+'" '+attrs+'>';
const area=(key,val='',attrs='')=>'<textarea id="'+key+'" rows="3" '+attrs+'>'+text(val)+'</textarea>';
const select=(key,options,v='',attrs='')=>'<select id="'+key+'" '+attrs+'>'+options.map(o=>{const [a,b]=Array.isArray(o)?o:[o,o];return '<option value="'+text(a)+'" '+(String(a)===String(v)?'selected':'')+'>'+text(b)+'</option>';}).join('')+'</select>';
const hidden=(key,val)=>input(key,val,'type="hidden"');
const btn=(label,method,extra='',primary=false)=>'<button type="button" class="ops-btn'+(primary?' primary':'')+'" onclick="LiquorOps.'+method+'" '+extra+'>'+label+'</button>';
const action=(label,method,key,extra='')=>btn(label,method+'(this.dataset.id)','data-id="'+text(key)+'" '+extra);
const badge=(v,kind='')=>'<span class="ops-badge '+kind+'">'+text(v)+'</span>';
const empty=(msg)=>'<div class="ops-empty">'+text(msg)+'</div>';
const title=(name,actions='')=>'<div class="ops-panel-head"><h3>'+text(name)+'</h3><div class="ops-actions">'+actions+'</div></div>';
const panel=(name,body,actions='',extra='')=>'<section class="ops-panel '+extra+'">'+title(name,actions)+body+'</section>';
const table=(headers,rows)=>'<div class="ops-table-wrap"><table class="ops-table"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
const td=x=>'<td>'+x+'</td>';
const tr=(cells)=>'<tr>'+cells.map(td).join('')+'</tr>';
const fail=msg=>showToast(msg,'error');
const notify=msg=>showToast(msg);
function commit(edit,message){
 if(!active())return false;
 const old=current(),next=clone(old);
 try{edit(next);}catch(e){fail(e.message||'No se pudo registrar la operación.');return false;}
 state.operacionesLiquor=next;
 if(!guardarLocal()){state.operacionesLiquor=old;fail('No se pudo guardar el registro.');return false;}
 render();if(message)notify(message);return true;
}
function receiptGroups(){
 const map=new Map(),byExpense=new Map(state.egresos.filter(e=>e.categoria_gasto==='Inventario').map(e=>[e.id,e]));
 for(const l of state.compras){
  if(!l.egresoId||!byExpense.has(l.egresoId))continue;
  const e=byExpense.get(l.egresoId),key=String(e.id);
  if(!map.has(key))map.set(key,{id:key,fecha:e.fecha||l.fecha,factura:e.factura||l.factura||key,proveedor:e.proveedorNombre||l.proveedorNombre||'Sin proveedor',monto:num(e.monto),lots:[]});
  map.get(key).lots.push(l);
 }
 return [...map.values()].sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.id.localeCompare(a.id));
}
function assetOptions(){
 return (state.balance?.activos||[]).map(a=>[String(a.id),a.nombre]);
}
function assetName(key){return key?assetOptions().find(a=>a[0]===key)?.[1]||'Activo no disponible':'Equipo / local';}
function incidentRecord({title,category='Otro',priority='Normal',owner='Responsable de turno',due='',notes='',source='',sku='',created=iso()}){
 return {id:id('INC'),title,category,priority,owner,due,notes,source,sku,created,status:'Abierta',history:[{date:stamp(),status:'Abierta',note:notes}]};
}
function auditScore(answers){const checked=answers.filter(x=>x!=='No aplica');return checked.length?Math.round(100*checked.filter(x=>x==='Conforme').length/checked.length):null;}
function cashSales(day){
 const sales=state.ventas.filter(v=>String(v.fecha).slice(0,10)===day);
 const amounts={Efectivo:0,Tarjeta:0,Transferencia:0,Otros:0},counts={Efectivo:0,Tarjeta:0,Transferencia:0,Otros:0};
 for(const v of sales){const method=String(v.metodoPago||'').toLowerCase();const k=method==='efectivo'?'Efectivo':method.includes('tarjeta')?'Tarjeta':method.includes('transferencia')?'Transferencia':'Otros';amounts[k]+=num(v.total);counts[k]++;}
 Object.keys(amounts).forEach(k=>amounts[k]=cents(amounts[k]));
 return {amounts,counts,total:cents(Object.values(amounts).reduce((a,b)=>a+b,0)),orders:sales.length};
}
function calcCash(day,record){const sales=cashSales(day),expected=cents(num(record?.opening)+sales.amounts.Efectivo+num(record?.extraIn)-num(record?.extraOut));return {...sales,expected,difference:record?.counted!=null?cents(record.counted-expected):null};}
function availableTasks(d,store=current()){return store.tasks.filter(t=>(!t.start||t.start<=d)&&(!t.once||t.start===d)&&(!t.archivedAt||t.archivedAt>d));}
function seed(){
 const today=iso(),D={version:1,tasks:clone(tasks),days:{},cash:{},receipts:{},incidents:[],maintenance:[],audits:[],guides:guides.map(([title,body],i)=>({id:'GUIDE-'+i,title,body,updated:today}))};
 const hist=(d,h)=>d+'T'+h+':00';
 for(let i=1;i<=30;i++){const d=sumarDias(today,-i);D.days[d]={};for(const [j,t] of tasks.entries()){if((i*7+j*3)%17!==0)D.days[d][t.id]={done:true,at:hist(d,t.due),note:'',history:[{done:true,at:hist(d,t.due)}]};}
  const sample={opening:5000,extraIn:0,extraOut:0},expected=calcCash(d,sample).expected;D.cash[d]={...sample,counted:Math.max(0,expected+(i%14===0?-100:0)),expectedAtClose:expected,at:hist(d,'22:00'),note:i%14===0?'Diferencia de caja pendiente de revisión (demo).':'Cierre de demostración'};
 }
 D.days[today]={};for(const t of tasks.slice(0,2))D.days[today][t.id]={done:true,at:hist(today,t.due),note:'Demostración',history:[{done:true,at:hist(today,t.due)}]};
 D.cash[today]={opening:5000,extraIn:0,extraOut:0,counted:null,at:hist(today,'08:05'),note:''};
 const rows=receiptGroups().filter(r=>r.fecha>=sumarDias(today,-92));
 rows.slice(1).forEach((r,i)=>{if(i%5!==0)D.receipts[r.id]={checks:['Conforme','Conforme','Conforme'],note:'Recepción revisada (demo)',at:hist(r.fecha,'10:30'),status:'Conforme',signature:receiptSignature(r)};});
 D.incidents.push(incidentRecord({title:'Revisar diferencia de caja del turno anterior',category:'Caja',priority:'Alta',owner:'Encargado',due:today,notes:'Registro de demostración. Comparar comprobantes de efectivo.',created:sumarDias(today,-1)}));
 D.incidents.push(incidentRecord({title:'Revisar embalaje dañado en recepción',category:'Recepción',priority:'Normal',owner:'Almacén',due:sumarDias(today,1),notes:'Registro de demostración. Verificar con el proveedor.',created:sumarDias(today,-2)}));
 const closed=incidentRecord({title:'Revisión de exhibidor completada',category:'Mantenimiento',notes:'Registro de demostración',created:sumarDias(today,-8)});closed.status='Resuelta';closed.history.push({date:hist(sumarDias(today,-5),'14:00'),status:'Resuelta',note:'Inspección completada'});D.incidents.push(closed);
 const assets=assetOptions();
 for(const [needle,name,freq,days] of [['nevera','Revisión y limpieza de nevera',30,1],['congelador','Revisión de congelador',30,-2],['terminal','Inspección de terminal de caja',60,9],['estanter','Revisión de estantes y mostrador',90,15]]){
  const a=assets.find(x=>x[1].toLowerCase().includes(needle));D.maintenance.push({id:id('MT'),assetId:a?.[0]||'',title:name,owner:'Encargado',frequency:freq,due:sumarDias(today,days),history:[{date:sumarDias(today,days-freq),note:'Revisión anterior de demostración',at:hist(sumarDias(today,days-freq),'09:00')}],active:true});
 }
 for(let i=1;i<=4;i++){const d=sumarDias(today,-i*7),answers=auditItems.map((_,j)=>(i+j)%8===0?'No conforme':'Conforme');D.audits.push({id:id('AUD'),title:'Revisión operativa semanal',date:d,owner:'Encargado',answers,note:'Auditoría de demostración',score:auditScore(answers),at:hist(d,'15:30')});}
 return D;
}
function ensure(){if(!active())return false;if(!current()){state.operacionesLiquor=seed();guardarLocal();}date||=iso();recepMonth||=iso().slice(0,7);return true;}
function receiptSignature(r){return r.lots.map(l=>[l.id,l.productoId,l.cantidad,l.costo].join(':')).sort().join('|');}
function receiptStatus(r){const checked=current().receipts[r.id];return checked&&checked.signature===receiptSignature(r)?checked.status:'Pendiente';}
function statusKind(s){return ['Conforme','Resuelta','Completada','Cuadrada'].includes(s)?'good':['Con incidencia','Vencida','Alta','Crítica','Diferencia'].includes(s)?'bad':['Pendiente','En curso','Abierta','Próxima'].includes(s)?'warn':'';}
function kpi(label,val,sub,tone=''){return '<div class="ops-kpi '+tone+'"><span>'+text(label)+'</span><strong>'+text(val)+'</strong><small>'+text(sub)+'</small></div>';}
function dashboard(){
 const o=current(),today=iso(),list=availableTasks(today),done=list.filter(t=>o.days[today]?.[t.id]?.done).length;
 const pending=receiptGroups().filter(r=>r.fecha.startsWith(today.slice(0,7))&&receiptStatus(r)==='Pendiente').length;
 const incidents=o.incidents.filter(i=>i.status!=='Resuelta').length;
 const maint=o.maintenance.filter(m=>m.active!==false&&m.due<=sumarDias(today,7)).length;
 return '<div class="ops-kpis">'+kpi('Cumplimiento de hoy',list.length?Math.round(done/list.length*100)+'%':'—',done+' de '+list.length+' tareas','main')+kpi('Recepciones pendientes',nfmt(pending),'Mes en curso')+kpi('Incidencias abiertas',nfmt(incidents),'Requieren seguimiento',incidents?'attention':'')+kpi('Mantenimiento',nfmt(maint),'Vencidos o próximos 7 días')+'</div>';
}
function render(){
 if(!ensure()||!el('ops-root'))return;
 const views={turno:renderTurno,recepcion:renderReceipts,incidencias:renderIncidents,mantenimiento:renderMaintenance,auditorias:renderAudits,procedimientos:renderGuides};
 const root=el('ops-root');root.innerHTML=dashboard()+'<div class="ops-content">'+views[tab]()+'</div><nav class="ops-tabs" aria-label="Vistas de operaciones">'+sections.map(([key,name])=>'<button type="button" aria-pressed="'+(key===tab)+'" onclick="LiquorOps.setTab(\''+key+'\')">'+name+'</button>').join('')+'</nav>';
 if(window.lucide)lucide.createIcons();
}
function setTab(t){if(sections.some(s=>s[0]===t)){tab=t;render();}}
function setDate(d){if(d&&d<=iso()){date=d;render();}}
function shiftDate(step){setDate(sumarDias(date,step));}
function timerText(until){
 const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));
 return seconds?'⏱ '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Tiempo cumplido';
}
function tickTimers(){const root=el('ops-root');if(!active()||!root||!el('view-operaciones')?.classList.contains('active'))return;root.querySelectorAll('[data-ops-timer]').forEach(span=>{const until=Number(span.dataset.opsTimer);span.textContent=timerText(until);span.classList.toggle('late',until<=Date.now());});}
function setTimer(key,start){
 if(date!==iso())return fail('El temporizador solo se utiliza en el turno actual.');
 const t=current().tasks.find(t=>t.id===key);if(!t?.minutes)return fail('Configura una duración primero.');
 if(commit(o=>{const day=o.days[date]||={},r=day[key]||={done:false,history:[]};if(start){if(r.done)throw Error('La tarea ya está completada.');r.timerUntil=Date.now()+t.minutes*60000;r.history.push({done:false,at:stamp(),event:'Temporizador iniciado'});}else{delete r.timerUntil;r.history.push({done:false,at:stamp(),event:'Temporizador detenido'});}},start?'Temporizador iniciado.':'Temporizador detenido.'))cerrarModal();
}
function renderTurno(){
 const o=current(),today=iso(),list=availableTasks(date),records=o.days[date]||{},complete=list.filter(t=>records[t.id]?.done).length,percent=list.length?Math.round(complete/list.length*100):0;
 const clock=new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false});
 const content=groups.map(g=>{const rows=list.filter(t=>t.group===g);return '<div class="ops-task-group"><h4>'+g+' <span>'+rows.filter(t=>records[t.id]?.done).length+'/'+rows.length+'</span></h4>'+rows.map(t=>{
  const r=records[t.id]||{},timer=r.timerUntil&&!r.done,late=!r.done&&(date<today||(date===today&&t.due&&clock>t.due));return '<div class="ops-task '+(r.done?'done':'')+'"><label class="ops-task-check"><input type="checkbox" data-id="'+text(t.id)+'" '+(r.done?'checked':'')+' onchange="LiquorOps.toggleTask(this.dataset.id,this.checked)"><span><strong>'+text(t.title)+'</strong>'+(r.note?'<small>'+text(r.note)+'</small>':'')+'</span></label><span class="ops-task-due '+(late?'late':'')+'" '+(timer?'data-ops-timer="'+r.timerUntil+'"':'')+'>'+text(timer?timerText(r.timerUntil):r.done?time(r.at)||'Hecha':late?'Vencida · '+(t.due||''):t.due||'Sin hora')+'</span>'+action('Detalle','taskDetail',t.id,'aria-label="Detalle de '+text(t.title)+'"')+'</div>';
 }).join('')+(rows.length?'':empty('Sin tareas'))+'</div>';}).join('');
 const c=o.cash[date],cash=calcCash(date,c),closed=c?.counted!=null,changed=closed&&cents(c.expectedAtClose)!==cash.expected,cls=closed&&cash.difference===0?'good':closed?'bad':'warn';
 const cashBody='<div class="ops-cash"><div class="ops-cash-total"><span>Ventas registradas</span><strong>'+money(cash.total)+'</strong><small>'+cash.orders+' ventas</small></div><div class="ops-cash-methods">'+Object.entries(cash.amounts).map(([k,v])=>'<div><span>'+k+'</span><strong>'+money(v)+'</strong></div>').join('')+'</div><div class="ops-cash-recon"><div><span>Fondo inicial</span><b>'+ (c?money(c.opening):'Sin registrar')+'</b></div><div><span>Entradas / retiros adicionales</span><b>'+money(num(c?.extraIn)-num(c?.extraOut))+'</b></div><div class="ops-cash-emphasis"><span>Efectivo esperado</span><strong>'+money(cash.expected)+'</strong></div><div><span>Efectivo contado</span><b>'+(closed?money(c.counted):'—')+'</b></div><div><span>Diferencia</span><b class="'+cls+'">'+(closed?money(cash.difference):'—')+'</b></div></div>'+(changed?'<div class="ops-alert">Las ventas cambiaron después del cierre. Revisa el cuadre.</div>':'')+(c?.note?'<p class="ops-muted">'+text(c.note)+'</p>':'')+'<div class="ops-cash-footer">'+badge(changed?'Revisar cierre':closed?cash.difference===0?'Cuadrada':'Diferencia':'Pendiente',changed?'warn':cls)+btn(c?'Editar cuadre':'Registrar caja','cashForm()', '',true)+'</div><small class="ops-muted">Control operativo: no crea movimientos contables.</small></div>';
 return '<div class="ops-turno-toolbar"><div class="ops-date">'+btn('‹','shiftDate(-1)','aria-label="Día anterior"')+input('ops-date',date,'type="date" max="'+today+'" onchange="LiquorOps.setDate(this.value)" aria-label="Día de operación"')+btn('›','shiftDate(1)','aria-label="Día siguiente" '+(date>=today?'disabled':''))+btn('Hoy','setDate(\''+today+'\')')+'</div>'+btn('Ir al POS','goPOS()','',true)+'</div><div class="ops-turno-grid">'+panel('Checklist del turno','<div class="ops-progress"><div><strong>'+percent+'%</strong><span>'+complete+' de '+list.length+' completadas</span></div><div class="ops-progress-track"><i style="width:'+percent+'%"></i></div></div><div class="ops-task-list">'+content+'</div>',btn('Nueva tarea','newTask()'),'ops-tasks-panel')+panel('Cuadre de caja',cashBody,'','ops-cash-panel')+'</div>';
}
function toggleTask(key,checked){const task=availableTasks(date).find(t=>t.id===key);if(!task)return;commit(o=>{const day=o.days[date]||=(Object.create(null)),r=day[key]||{history:[]};r.done=!!checked;r.at=stamp();if(r.done)delete r.timerUntil;r.history||=[];r.history.push({done:r.done,at:r.at});day[key]=r;});el('ops-root')?.querySelector('[data-id="'+CSS.escape(key)+'"][type="checkbox"]')?.focus();}
function taskDetail(key){const task=current().tasks.find(t=>t.id===key),r=current().days[date]?.[key];if(!task)return;abrirModal('Detalle de tarea',form(hidden('ops-kind','taskNote')+hidden('ops-key',key)+label('Tarea','<strong>'+text(task.title)+'</strong>')+label('Responsable',input('ops-owner',task.owner,'maxlength="80"'))+label('Hora límite',input('ops-due',task.due,'type="time"'))+label('Temporizador (minutos; 0 = desactivado)',input('ops-minutes',task.minutes||0,'type="number" min="0" max="720" step="1"'))+(date===iso()&&task.minutes&&!r?.done?btn(r?.timerUntil?'Detener temporizador':'Iniciar '+task.minutes+' min','setTimer(this.dataset.id,'+(!r?.timerUntil)+')','data-id="'+text(key)+'"'):'')+label('Observación del día',area('ops-note',r?.note,'maxlength="350"'))+(r?.at?'<p class="ops-muted">Último registro: '+text(new Date(r.at).toLocaleString('es-DO'))+'</p>':'')+(!task.id.match(/^[atc][0-9]$/)?'<label class="ops-label inline"><input type="checkbox" id="ops-archive"> Dejar de programar esta tarea a partir de hoy</label>':'')),'max-w-xl');}
function newTask(){abrirModal('Nueva tarea operativa',form(hidden('ops-kind','newTask')+label('Tarea',input('ops-title','','required maxlength="120"'))+'<div class="ops-form-grid">'+label('Etapa',select('ops-group',groups,'Durante el turno'))+label('Hora límite',input('ops-due','','type="time"'))+'</div>'+label('Responsable',input('ops-owner','Responsable de turno','maxlength="80"'))+label('Temporizador (minutos, opcional)',input('ops-minutes',0,'type="number" min="0" max="720" step="1"'))+label('Frecuencia',select('ops-freq',[['daily','Diaria desde el día seleccionado'],['once','Solo el día seleccionado']],'daily'))),'max-w-xl');}
function cashForm(){const c=current().cash[date]||{};abrirModal('Cuadre de caja · '+formatDate(date),form(hidden('ops-kind','cash')+'<div class="ops-form-grid">'+label('Fondo inicial (RD$)',input('ops-opening',c.opening??'','type="number" required min="0" step="0.01"'))+label('Efectivo contado (RD$)',input('ops-counted',c.counted??'','type="number" min="0" step="0.01"'))+label('Entradas adicionales (RD$)',input('ops-in',c.extraIn??0,'type="number" min="0" step="0.01"'))+label('Retiros adicionales (RD$)',input('ops-out',c.extraOut??0,'type="number" min="0" step="0.01"'))+'</div>'+label('Observación / justificación',area('ops-note',c.note||'','maxlength="350"'))+'<p class="ops-muted">Deja el efectivo contado vacío para guardar únicamente la apertura. Las ventas en efectivo se toman del POS.</p>','Guardar caja'),'max-w-xl');}
function renderReceipts(){
 const all=receiptGroups(),months=[...new Set([iso().slice(0,7),...all.map(r=>r.fecha.slice(0,7))])].sort().reverse(),rows=all.filter(r=>(recepMonth==='ALL'||r.fecha.startsWith(recepMonth))&&(recepFilter==='Todos'||receiptStatus(r)===recepFilter));
 const controls=select('ops-recep-month',[['ALL','Histórico'],...months.map(m=>[m,m.split('-').reverse().join('/')])],recepMonth,'aria-label="Mes de recepción" onchange="LiquorOps.filterReceipts(this.value)"')+select('ops-recep-filter',['Todos','Pendiente','Conforme','Con incidencia'],recepFilter,'aria-label="Estado de recepción" onchange="LiquorOps.filterReceipts(null,this.value)"')+btn('Registrar compra','goPurchase()','',true);
 return panel('Recepciones de inventario',rows.length?table(['Fecha / factura','Proveedor','Referencias','Unidades','Importe','Estado','Acción'],rows.map(r=>tr(['<strong>'+text(r.factura)+'</strong><small>'+formatDate(r.fecha)+'</small>',text(r.proveedor),nfmt(new Set(r.lots.map(l=>l.productoId)).size),'<strong>'+nfmt(r.lots.reduce((a,l)=>a+num(l.cantidad),0))+'</strong>',money(r.monto),badge(receiptStatus(r),statusKind(receiptStatus(r))),action('Revisar','receiptDetail',r.id)]))):empty('No hay recepciones con estos filtros.'),controls,'ops-fill');
}
function filterReceipts(month,filter){if(month!=null)recepMonth=month;if(filter!=null)recepFilter=filter;render();}
function receiptDetail(key){const r=receiptGroups().find(r=>r.id===key);if(!r)return;const saved=current().receipts[key],checks=receiptStatus(r)==='Pendiente'?[]:saved.checks||[],fields=['Cantidad y referencias coinciden','Embalaje, sellos y condición verificados','Factura y proveedor coinciden'];abrirModal('Recepción · '+r.factura,form(hidden('ops-kind','receipt')+hidden('ops-key',key)+'<div class="ops-detail-top"><strong>'+text(r.proveedor)+'</strong><span>'+formatDate(r.fecha)+' · '+money(r.monto)+'</span></div>'+table(['Referencia','Unidades recibidas','Costo unitario'],r.lots.map(l=>tr([text(prodPorId(l.productoId)?.nombre||l.productoId),nfmt(l.cantidad),money(l.costo)])))+fields.map((f,i)=>label(f,select('ops-check-'+i,[['','Seleccionar…'],'Conforme','No conforme'],checks[i]||'','required'))).join('')+label('Observación',area('ops-note',saved?.note||'','maxlength="500"'))+'<p class="ops-muted">La revisión utiliza los lotes registrados en Compras; no duplica existencias ni egresos.</p>','Guardar revisión'),'max-w-3xl');}
function renderIncidents(){
 const all=current().incidents.slice().sort((a,b)=>(a.status==='Resuelta')-(b.status==='Resuelta')||String(b.created).localeCompare(a.created));const rows=all.filter(i=>incidentFilter==='Todas'||(incidentFilter==='Abiertas'?i.status!=='Resuelta':i.status===incidentFilter));
 return panel('Incidencias',rows.length?table(['Incidencia','Tipo','Prioridad','Responsable','Fecha límite','Estado','Acción'],rows.map(i=>tr(['<strong>'+text(i.title)+'</strong><small>'+formatDate(i.created)+(i.source?' · '+text(i.source):'')+'</small>',text(i.category),badge(i.priority,i.priority==='Alta'||i.priority==='Crítica'?'bad':''),text(i.owner||'—'),'<span class="'+(i.due&&i.due<iso()&&i.status!=='Resuelta'?'late':'')+'">'+formatDate(i.due)+'</span>',badge(i.status,statusKind(i.status)),action('Detalle','incidentDetail',i.id)]))):empty('No hay incidencias en esta vista.'),select('ops-inc-filter',['Abiertas','Todas','En curso','Resuelta'],incidentFilter,'aria-label="Estado de incidencia" onchange="LiquorOps.filterIncidents(this.value)"')+btn('Nueva incidencia','incidentDetail(\'\')','',true),'ops-fill');
}
function filterIncidents(v){incidentFilter=v;render();}
function productOptions(){return [['','Sin referencia'],...state.catalogo.map(p=>[String(p.id),p.nombre])];}
function incidentDetail(key){
 const i=current().incidents.find(x=>x.id===key)||{},edit=!!i.id;
 const hist=edit?'<div class="ops-history"><h4>Seguimiento</h4>'+i.history.slice().reverse().map(h=>'<div><strong>'+text(h.status)+'</strong><span>'+text(new Date(h.date).toLocaleString('es-DO'))+'</span><p>'+text(h.note||'—')+'</p></div>').join('')+'</div>':'';
 abrirModal(edit?'Detalle de incidencia':'Nueva incidencia',form(hidden('ops-kind','incident')+hidden('ops-key',key)+label('Incidencia',input('ops-title',i.title,'required maxlength="140"'))+'<div class="ops-form-grid">'+label('Tipo',select('ops-type',types,i.category||'Otro'))+label('Prioridad',select('ops-priority',['Normal','Alta','Crítica'],i.priority||'Normal'))+label('Responsable',input('ops-owner',i.owner||'Responsable de turno','maxlength="80"'))+label('Fecha límite',input('ops-due',i.due,'type="date"'))+'</div>'+label('Producto relacionado',select('ops-sku',productOptions(),i.sku||''))+label(edit?'Nueva acción / observación':'Descripción',area('ops-note','','maxlength="500"'))+(edit?label('Estado',select('ops-status',['Abierta','En curso','Resuelta'],i.status)): '')+hist+(edit&&i.category==='Inventario / merma'?btn('Abrir ajuste de salida','goAdjustment(this.dataset.id)','data-id="'+text(i.id)+'"'):'') ,edit?'Guardar seguimiento':'Registrar incidencia'),'max-w-2xl');
}
function maintenanceStatus(m){return m.active===false?(m.frequency===0&&m.history.length?'Completada':'Archivado'):m.due<iso()?'Vencida':m.due<=sumarDias(iso(),7)?'Próxima':'Programada';}
function renderMaintenance(){
 const rows=current().maintenance.filter(m=>maintenanceFilter==='Histórico'||m.active!==false).sort((a,b)=>a.due.localeCompare(b.due));return panel('Plan de mantenimiento',rows.length?table(['Actividad','Activo relacionado','Responsable','Frecuencia','Próxima fecha','Estado','Acciones'],rows.map(m=>tr(['<strong>'+text(m.title)+'</strong><small>Última revisión: '+formatDate(m.history.at(-1)?.date)+'</small>',text(assetName(m.assetId)),text(m.owner||'—'),m.frequency?m.frequency+' días':'Única',formatDate(m.due),badge(maintenanceStatus(m),statusKind(maintenanceStatus(m))),'<div class="ops-row-actions">'+(m.active!==false?action('Completar','completeMaintenance',m.id):'')+action('Detalle','maintenanceDetail',m.id)+'</div>']))):empty('No hay revisiones programadas.'),select('ops-maint-filter',['Programadas','Histórico'],maintenanceFilter,'aria-label="Vista de mantenimiento" onchange="LiquorOps.filterMaintenance(this.value)"')+btn('Ver activos','goAssets()')+btn('Programar revisión','maintenanceDetail(\'\')','',true),'ops-fill');
}
function filterMaintenance(v){maintenanceFilter=v;render();}
function maintenanceDetail(key){const m=current().maintenance.find(x=>x.id===key)||{};abrirModal(m.id?'Detalle de mantenimiento':'Programar mantenimiento',form(hidden('ops-kind','maintenance')+hidden('ops-key',key)+label('Actividad',input('ops-title',m.title,'required maxlength="140"'))+label('Activo',select('ops-asset',[['','Equipo / local'],...assetOptions()],m.assetId||''))+'<div class="ops-form-grid">'+label('Responsable',input('ops-owner',m.owner||'Encargado','maxlength="80"'))+label('Próxima fecha',input('ops-due',m.due||iso(),'type="date" required'))+label('Repetir cada (días; 0 = única)',input('ops-frequency',m.frequency??30,'type="number" min="0" max="3650" step="1" required'))+'</div>'+(m.id?'<div class="ops-history"><h4>Registros anteriores</h4>'+m.history.slice().reverse().map(h=>'<div><strong>'+formatDate(h.date)+'</strong><p>'+text(h.note)+'</p></div>').join('')+'</div><label class="ops-label inline"><input type="checkbox" id="ops-archive"> Archivar planificación</label>':'')),'max-w-xl');}
function completeMaintenance(key){const m=current().maintenance.find(x=>x.id===key);if(!m)return;abrirModal('Completar mantenimiento',form(hidden('ops-kind','maintComplete')+hidden('ops-key',key)+label('Actividad','<strong>'+text(m.title)+'</strong>')+label('Fecha realizada',input('ops-done',iso(),'type="date" required max="'+iso()+'"'))+label('Trabajo realizado',area('ops-note','','required maxlength="500"'))+(m.frequency?'<p class="ops-muted">Se calculará la siguiente fecha a partir de la revisión realizada.</p>':'') ,'Registrar revisión'),'max-w-xl');}
function renderAudits(){
 const rows=current().audits.slice().sort((a,b)=>b.date.localeCompare(a.date)||String(b.at).localeCompare(String(a.at)));const last=rows[0];const avg=rows.filter(x=>x.score!=null);const header='<div class="ops-audit-overview">'+kpi('Última auditoría',last?.score!=null?last.score+'%':'—',last?formatDate(last.date):'Sin auditorías')+kpi('Cumplimiento promedio',avg.length?Math.round(avg.reduce((s,a)=>s+a.score,0)/avg.length)+'%':'—',avg.length+' auditorías evaluadas')+kpi('No conformidades',nfmt(rows.reduce((s,a)=>s+a.answers.filter(x=>x==='No conforme').length,0)),'Histórico')+'</div>';
 return panel('Historial de auditorías',header+(rows.length?table(['Fecha','Auditoría','Responsable','Cumplimiento','No conformidades','Acción'],rows.map(a=>tr([formatDate(a.date),'<strong>'+text(a.title)+'</strong>',text(a.owner),badge(a.score==null?'No aplica':a.score+'%',a.score===100?'good':a.score==null?'':'warn'),nfmt(a.answers.filter(x=>x==='No conforme').length),action('Detalle','auditDetail',a.id)]))):empty('No hay auditorías registradas.')),btn('Nueva auditoría','newAudit()','',true),'ops-fill');
}
function newAudit(){abrirModal('Nueva auditoría',form(hidden('ops-kind','audit')+label('Nombre',input('ops-title','Revisión operativa','required maxlength="100"'))+'<div class="ops-form-grid">'+label('Fecha',input('ops-audit-date',iso(),'type="date" required max="'+iso()+'"'))+label('Responsable',input('ops-owner','Encargado','maxlength="80"'))+'</div>'+auditItems.map((name,i)=>label(name,select('ops-audit-'+i,[['','Seleccionar…'],'Conforme','No conforme','No aplica'],'','required'))).join('')+label('Observaciones',area('ops-note','','maxlength="500"'))+'<p class="ops-muted">Los puntos no conformes generarán incidencias para su seguimiento, sin modificar inventario ni caja.</p>','Registrar auditoría'),'max-w-2xl');}
function auditDetail(key){const a=current().audits.find(x=>x.id===key);if(!a)return;abrirModal('Detalle de auditoría','<div class="ops-modal-detail"><div class="ops-detail-top"><strong>'+text(a.title)+'</strong><span>'+formatDate(a.date)+' · '+text(a.owner)+'</span>'+badge(a.score==null?'No aplica':a.score+'%',a.score===100?'good':'warn')+'</div>'+table(['Punto de control','Resultado'],auditItems.map((name,i)=>tr([text(name),badge(a.answers[i]||'No aplica',a.answers[i]==='Conforme'?'good':a.answers[i]==='No conforme'?'bad':'')])))+(a.note?'<p class="ops-muted">'+text(a.note)+'</p>':'')+'</div>','max-w-2xl');}
function renderGuides(){const rows=current().guides.filter(g=>!g.archived);return panel('Procedimientos del negocio',rows.length?table(['Procedimiento','Última revisión','Acción'],rows.map(g=>tr(['<strong>'+text(g.title)+'</strong><small class="ops-guide-preview">'+text(g.body)+'</small>',formatDate(g.updated),action('Consultar','guideDetail',g.id)]))):empty('No hay procedimientos activos.'),btn('Nuevo procedimiento','guideDetail(\'\')','',true),'ops-fill');}
function guideDetail(key){const g=current().guides.find(x=>x.id===key)||{};abrirModal(g.id?'Procedimiento':'Nuevo procedimiento',form(hidden('ops-kind','guide')+hidden('ops-key',key)+label('Nombre',input('ops-title',g.title,'required maxlength="120"'))+label('Procedimiento',area('ops-note',g.body||'','required maxlength="3000" style="min-height:170px"'))+(g.id?'<label class="ops-label inline"><input type="checkbox" id="ops-archive"> Archivar procedimiento</label>':'')),'max-w-2xl');}
function submit(e){
 e.preventDefault();const kind=value('ops-kind'),key=value('ops-key'),notes=value('ops-note'),titleVal=value('ops-title'),owner=value('ops-owner')||'Responsable de turno';let ok=false;
 if(kind==='newTask'){if(!titleVal)return fail('Escribe el nombre de la tarea.');ok=commit(o=>{o.tasks.push({id:id('T'),title:titleVal,group:value('ops-group'),owner,due:value('ops-due'),minutes:Math.floor(num(value('ops-minutes'))),once:value('ops-freq')==='once',start:date,active:true});},'Tarea programada.');}
 else if(kind==='taskNote'){ok=commit(o=>{const t=o.tasks.find(x=>x.id===key);if(!t)throw Error('Tarea no disponible.');t.owner=owner;t.due=value('ops-due');t.minutes=Math.floor(num(value('ops-minutes')));if(el('ops-archive')?.checked)t.archivedAt=iso();const day=o.days[date]||={};(day[key]||={done:false,history:[]}).note=notes;},'Tarea actualizada.');}
 else if(kind==='cash'){const opening=value('ops-opening'),counted=value('ops-counted'),extraIn=num(value('ops-in')),extraOut=num(value('ops-out'));if(opening===''||[num(opening),extraIn,extraOut].some(x=>x<0)||counted!==''&&num(counted)<0)return fail('Verifica los importes.');const rec={opening:cents(opening),counted:counted===''?null:cents(counted),extraIn:cents(extraIn),extraOut:cents(extraOut),note:notes,at:stamp()};rec.expectedAtClose=calcCash(date,rec).expected;if(rec.expectedAtClose<0)return fail('Los retiros superan el efectivo esperado.');if(counted!==''&&rec.counted!==rec.expectedAtClose&&!notes)return fail('Justifica la diferencia de caja.');ok=commit(o=>{const prev=o.cash[date];rec.history=[...(prev?.history||[]),...(prev?[{at:prev.at,opening:prev.opening,counted:prev.counted,extraIn:prev.extraIn,extraOut:prev.extraOut,expectedAtClose:prev.expectedAtClose,note:prev.note}]:[])];o.cash[date]=rec;},'Caja registrada.');}
 else if(kind==='receipt'){const r=receiptGroups().find(x=>x.id===key),checks=[0,1,2].map(i=>value('ops-check-'+i));if(!r||checks.some(c=>!['Conforme','No conforme'].includes(c)))return fail('Completa las verificaciones.');const problem=checks.includes('No conforme');if(problem&&!notes)return fail('Describe la diferencia de recepción.');ok=commit(o=>{const prior=o.receipts[key];o.receipts[key]={checks,note:notes,status:problem?'Con incidencia':'Conforme',at:stamp(),signature:receiptSignature(r),history:[...(prior?.history||[]),...(prior?[{checks:prior.checks,note:prior.note,status:prior.status,at:prior.at}]:[])]};if(problem&&!o.incidents.some(i=>i.source==='Recepción '+r.factura&&i.status!=='Resuelta'))o.incidents.push(incidentRecord({title:'Diferencia de recepción · '+r.factura,category:'Recepción',priority:'Alta',owner:'Almacén',due:iso(),notes,source:'Recepción '+r.factura}));},'Recepción revisada.');}
 else if(kind==='incident'){if(!titleVal)return fail('Escribe el nombre de la incidencia.');const status=key?value('ops-status'):'Abierta',category=value('ops-type'),priority=value('ops-priority'),due=value('ops-due'),sku=value('ops-sku');const original=current().incidents.find(x=>x.id===key);if(original&&status==='Resuelta'&&original.status!==status&&!notes)return fail('Documenta la acción correctiva para resolverla.');ok=commit(o=>{const existing=o.incidents.find(x=>x.id===key);if(existing){Object.assign(existing,{title:titleVal,category,priority,owner,due,sku,status});existing.history.push({date:stamp(),status,note:notes});}else o.incidents.push(incidentRecord({title:titleVal,category,priority,owner,due,sku,notes}));},'Incidencia registrada.');}
 else if(kind==='maintenance'){if(!titleVal||!value('ops-due'))return fail('Completa la planificación.');const fields={title:titleVal,assetId:value('ops-asset'),owner,due:value('ops-due'),frequency:Math.floor(num(value('ops-frequency')))};ok=commit(o=>{const m=o.maintenance.find(x=>x.id===key);if(m){Object.assign(m,fields);if(el('ops-archive')?.checked)m.active=false;}else o.maintenance.push({id:id('MT'),...fields,active:true,history:[]});},'Plan de mantenimiento guardado.');}
 else if(kind==='maintComplete'){const done=value('ops-done');if(!done||done>iso()||!notes)return fail('Completa la fecha y el trabajo realizado.');ok=commit(o=>{const m=o.maintenance.find(x=>x.id===key);if(!m)throw Error('Revisión no disponible.');m.history.push({date:done,note:notes,at:stamp()});if(m.frequency>0)m.due=sumarDias(done,m.frequency);else m.active=false;},'Mantenimiento registrado.');}
 else if(kind==='audit'){const answers=auditItems.map((_,i)=>value('ops-audit-'+i)),auditDate=value('ops-audit-date');if(!titleVal||!auditDate||auditDate>iso()||answers.some(a=>!['Conforme','No conforme','No aplica'].includes(a))||!answers.some(a=>a!=='No aplica'))return fail('Completa una auditoría con al menos un punto evaluado.');if(answers.includes('No conforme')&&!notes)return fail('Añade una observación sobre las no conformidades.');ok=commit(o=>{const audit={id:id('AUD'),title:titleVal,date:auditDate,owner,answers,note:notes,score:auditScore(answers),at:stamp()};o.audits.push(audit);answers.forEach((a,i)=>{if(a==='No conforme')o.incidents.push(incidentRecord({title:'Auditoría · '+auditItems[i],category:'Otro',owner,due:iso(),notes,source:'Auditoría '+audit.id}));});},'Auditoría registrada.');}
 else if(kind==='guide'){if(!titleVal||!notes)return fail('Completa el procedimiento.');ok=commit(o=>{const g=o.guides.find(x=>x.id===key);if(g){Object.assign(g,{title:titleVal,body:notes,updated:iso(),archived:!!el('ops-archive')?.checked});}else o.guides.push({id:id('GUIDE'),title:titleVal,body:notes,updated:iso()});},'Procedimiento guardado.');}
 if(ok)cerrarModal();
}
function goPOS(){navigate('ventas');}
function goPurchase(){navigate('finanzas');setGastoType('INVENTARIO');}
function goAssets(){navigate('activos');}
function goAdjustment(key){const item=current().incidents.find(x=>x.id===key);cerrarModal();navigate('inventario');abrirAjusteInventario('SALIDA');if(item?.sku&&prodPorId(item.sku)){el('aj-producto').value=item.sku;syncAjusteLotes();}if(el('aj-concepto'))el('aj-concepto').value='Incidencia '+key+' · '+(item?.title||'');}
if(typeof businessTemplate!=="undefined"&&businessTemplate==="liquor")setInterval(tickTimers,1000);
window.LiquorOps=Object.freeze({render,setTab,setTimer,filterMaintenance,setDate,shiftDate,toggleTask,taskDetail,newTask,cashForm,filterReceipts,receiptDetail,filterIncidents,incidentDetail,maintenanceDetail,completeMaintenance,newAudit,auditDetail,guideDetail,submit,goPOS,goPurchase,goAssets,goAdjustment});
})();
