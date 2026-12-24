/* öken · consulta y seguimiento de gastos recurrentes. No genera egresos ni pasivos por anticipado. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),today=()=>hoyISO(),mNow=()=>today().slice(0,7),num=v=>Number(v)||0,fmt=f=>f?f.split('-').reverse().join('/'):'—',money=v=>rd(cents(v));
const b=(label,action,id='',primary=false)=>'<button type="button" class="'+(primary?'rs-primary':'secondary-action')+'" data-id="'+esc(id)+'" onclick="ObligacionesMes.'+action+'(this.dataset.id)">'+esc(label)+'</button>';
const flag=(label,cls='')=>'<span class="rs-badge '+cls+'">'+esc(label)+'</span>';
function store(){
 const s=state.resumenEjecutivo||(state.resumenEjecutivo={version:1,desdeCobros:today(),cobros:{},pedidos:[],estrategias:[]});
 if(!s.gastosRecurrentes)s.gastosRecurrentes={rules:[],links:{},demoPrepared:false};
 const d=s.gastosRecurrentes;
 if(modoDemo&&state.demoInfo?.simulado&&!d.demoPrepared&&!storageBlocked){
  const m=mNow(),end=finMesBalance(m);
  d.rules.push({id:'RS-DEMO-REC-SERV',name:'Servicio de respaldo de internet (demo)',amount:1250,category:'Gastos operativos',provider:'',freq:'Mensual',first:end,end:'',demo:true},{id:'RS-DEMO-REC-LIC',name:'Licencia de gestión (demo)',amount:1850,category:'Gastos operativos',provider:'',freq:'Mensual',first:end,end:'',demo:true});
  d.demoPrepared=true;guardarLocal();
 }
 return d;
}
function save(fn){const d=store(),old=JSON.stringify(d);try{fn(d);if(!guardarLocal())throw Error('No se pudo guardar.');Resumen.render();return true;}catch(e){state.resumenEjecutivo.gastosRecurrentes=JSON.parse(old);showToast(esc(e.message),'error');return false;}}
const valid=fechaVencimientoValida;
function occurrences(r,end){
 const out=[],start=r.first,step={'Semanal':7,'Cada 15 días':15}[r.freq],ms={'Mensual':1,'Trimestral':3,'Anual':12}[r.freq]||1;
 if(!valid(start))return out;
 for(let i=0;i<5200;i++){
  let f;if(step)f=sumarDias(start,i*step);else{const [y,m,d]=start.split('-').map(Number),t=new Date(Date.UTC(y,m-1+i*ms,1));f=t.toISOString().slice(0,7)+'-'+String(Math.min(d,new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate())).padStart(2,'0');}
  if(f>end||(r.end&&f>r.end))break;out.push(f);
 }
 return out;
}
function eligible(e){return e&&!e.gestionKind&&!e.deudaId&&!e.deudaOrigenId&&!e.activoId&&!e.tipoFinanciero&&CATS_GASTO.includes(e.categoria_gasto)&&e.metodoPago!=='Devengado'&&num(e.monto)>0;}
function recurringRow(r,f,cut,d=store()){
 const id=r.id+'|'+f,paidRows=(d.links[id]||[]).map(k=>state.egresos.find(e=>e.id===k)).filter(e=>eligible(e)&&e.fecha<=cut),paid=cents(sumBy(paidRows,e=>e.monto)),pending=Math.max(0,cents(r.amount-paid));
 return {id,source:'recurring',ref:r.id,name:r.name,kind:r.category,detail:state.proveedores.find(p=>p.id===r.provider)?.nombre||'',due:f,expected:r.amount,pending,paid,status:pending===0?'Pagada':paid>0?(f<cut?'Parcial vencida':'Parcial'):f<cut?'Vencida':'Prevista'};
}
function rows(month=mNow()){
 const d=store(),current=month===mNow(),end=finMesBalance(month),cut=current?today():end,start=month+'-01';
 const list=GastosGestion.resumenObligaciones(month,cut);
 const mapped=new Set(Object.values(d.links).flat());
 for(const r of d.rules)for(const f of occurrences(r,end)){
  const x=recurringRow(r,f,cut,d);
  if(f<start&&!(current&&(x.pending>0||(d.links[x.id]||[]).some(k=>state.egresos.find(e=>e.id===k)?.fecha?.startsWith(month)))))continue;
  list.push(x);
 }
 // Existing simulated monthly payments remain historic, not additional debts or accounting entries.
 if(modoDemo&&state.demoInfo?.simulado){
  const names=new Set(['Nómina de caja y tienda','Alquiler del local','Electricidad y refrigeración','Limpieza y suministros','Bolsas y consumibles','Mantenimiento de neveras','Nómina y apoyo comercial','Alquiler de espacio','Servicios y conectividad','Mensajería y entregas','Embalaje y despacho','Mantenimiento de equipos']);
  for(const e of state.egresos.filter(e=>eligible(e)&&/^DM-EGR-/.test(e.id)&&names.has(e.concepto)&&e.fecha.startsWith(month)&&e.fecha<=cut&&!mapped.has(e.id))){
   list.push({id:e.id,source:'expense',name:e.concepto,kind:e.categoria_gasto,detail:'Egreso registrado · demo',due:e.fecha,expected:num(e.monto),pending:0,paid:num(e.monto),status:'Pagada'});
  }
 }
 return list.sort((a,b)=>Number(b.pending>0)-Number(a.pending>0)||a.due.localeCompare(b.due)||a.name.localeCompare(b.name,'es'));
}
const status=x=>flag(x.status,x.pending===0?'':x.due<today()?'danger':'warn');
function row(x,short=false){return '<div class="rs-row"><div class="rs-row-info"><strong title="'+esc(x.name)+'">'+esc(x.name)+'</strong><small>'+esc(fmt(x.due)+' · '+x.status+(short?'':' · '+x.kind))+'</small></div><div class="rs-row-end"><strong>'+money(x.pending||x.expected)+'</strong>'+b('Ver','detail',x.source+'::'+x.id)+'</div></div>';}
/* Préstamos, tarjetas y suplidores no son gastos fijos: viven en Pasivos. Aquí solo se avisa. */
function deudasAparte(listadas){
 if(businessTemplate==='liquor')return '';
 const hoy=today(),ids=new Set(listadas.filter(x=>x.source==='debt').map(x=>x.id));
 const d=(state.balance.pasivos||[]).filter(x=>x.fecha<=hoy&&!ids.has(x.id)).map(x=>importeVencePasivo(x,hoy,sumarDias(hoy,30))).filter(x=>x>0);
 if(!d.length)return '';
 return '<div class="rs-row rs-deudas"><div class="rs-row-info"><strong>Deudas en Pasivos</strong><small>'+d.length+(d.length===1?' vencida o por vencer':' vencidas o por vencer')+' en 30 días</small></div><div class="rs-row-end"><strong>'+money(sumBy(d,x=>x))+'</strong><button type="button" class="secondary-action" onclick="navigate(\'pasivos\')">Ver</button></div></div>';
}
function panel(panelFn){
 const all=rows(),pending=all.filter(x=>x.pending>0),total=sumBy(pending,x=>x.pending);
 const content=pending.length?'<div class="rs-cash-amount">'+money(total)+'<small>Pendiente del mes y vencidos</small></div>'+pending.slice(0,2).map(x=>row(x,true)).join(''):'<p class="rs-empty">'+(deudasAparte(all)?'No hay gastos fijos pendientes.':'No hay obligaciones pendientes.')+'</p>';
 return panelFn('Obligaciones pendientes del mes','calendar-check',pending.length,content+deudasAparte(all),b('+ Recurrente','form')+b('Historial','history')+b('Ver todas','open'));
}
let listMonth='',historyMode=false;
function modal(title,html){abrirModal(title,'<div class="rs-modal">'+html+'</div>','max-w-5xl');if($('modal-generico'))$('modal-generico').dataset.dirty='0';window.lucide?.createIcons();}
function monthOptions(m){const keys=new Set([mNow(),m]);for(const e of state.egresos)if(e.fecha)keys.add(e.fecha.slice(0,7));for(const r of store().rules)for(const f of occurrences(r,today()))keys.add(f.slice(0,7));return [...keys].filter(v=>/^\d{4}-\d{2}$/.test(v)&&v<=mNow()).sort().reverse().map(v=>'<option value="'+esc(v)+'" '+(v===m?'selected':'')+'>'+esc(mesLabel(v))+'</option>').join('');}
function open(m=''){listMonth=m||mNow();historyMode=false;list();}
function history(m=''){listMonth=m||mNow();historyMode=true;list();}
function setMonth(v){listMonth=v;list();}
function list(){
 const all=rows(listMonth),due=all.filter(x=>x.pending>0),paid=all.filter(x=>x.pending===0),shown=historyMode?all:due;
 modal(historyMode?'Historial de obligaciones':'Obligaciones pendientes del mes','<div class="rs-history-tools"><label>Mes <select class="input-premium" onchange="ObligacionesMes.setMonth(this.value)">'+monthOptions(listMonth)+'</select></label>'+b('+ Recurrente','form','',true)+'</div><div class="rs-metrics rs-ob-metrics"><div class="rs-metric"><span>Pendiente</span><strong>'+money(sumBy(due,x=>x.pending))+'</strong></div><div class="rs-metric"><span>Vencido</span><strong>'+money(sumBy(due.filter(x=>x.due<today()),x=>x.pending))+'</strong></div><div class="rs-metric"><span>Pagado</span><strong>'+money(sumBy(all,x=>Math.max(0,x.expected-x.pending)))+'</strong></div></div><div class="rs-modal-list">'+(shown.map(x=>row(x)).join('')||'<p class="rs-empty">Sin obligaciones para este período.</p>')+'</div><div class="rs-actions">'+b('Alquileres','rent')+b('Nómina','payroll')+b('Gastos recurrentes','rules')+(historyMode?b('Pendientes','open',listMonth):b('Historial','history',listMonth))+'</div>');
}
function rent(){GastosGestion.rent();}
function payroll(){GastosGestion.payroll();}
function rules(){modal('Gastos recurrentes',b('+ Recurrente','form','',true)+'<div class="rs-modal-list">'+(store().rules.map(r=>'<div class="rs-row"><div class="rs-row-info"><strong>'+esc(r.name)+'</strong><small>'+esc(r.freq+' · Desde '+fmt(r.first)+(r.end?' · Hasta '+fmt(r.end):''))+'</small></div><div class="rs-row-end"><strong>'+money(r.amount)+'</strong>'+b('Ver','ruleDetail',r.id)+'</div></div>').join('')||'<p class="rs-empty">Sin gastos recurrentes.</p>')+'</div>'+b('Volver','open',listMonth));}
const input=(id,label,val='',type='text',attrs='')=>'<label>'+esc(label)+'<input id="'+id+'" class="input-premium" type="'+type+'" value="'+esc(val)+'" '+attrs+'></label>';
const sel=(id,label,items,v)=>'<label>'+esc(label)+'<select id="'+id+'" class="input-premium">'+items.map(([x,l])=>'<option value="'+esc(x)+'" '+(x===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
function form(){modal('Nuevo gasto recurrente','<form class="rs-form" onsubmit="ObligacionesMes.saveRule(event)">'+input('ob-name','Concepto','','text','required maxlength="120"')+'<div class="rs-form-grid">'+input('ob-amount','Monto previsto (RD$)','','number','required min="0.01" step="0.01"')+sel('ob-cat','Categoría',CATS_GASTO.map(x=>[x,x]),'Gastos operativos')+sel('ob-freq','Frecuencia',['Mensual','Semanal','Cada 15 días','Trimestral','Anual'].map(x=>[x,x]),'Mensual')+input('ob-first','Primer vencimiento',today(),'date','required')+input('ob-end','Último vencimiento (opcional)','','date')+sel('ob-provider','Proveedor',[['','Sin proveedor'],...state.proveedores.filter(p=>p.activo!==false).map(p=>[p.id,p.nombre])],'')+'</div><p class="rs-modal-note">Programa el compromiso. El gasto se registra únicamente cuando efectúes el pago.</p><button class="rs-primary" type="submit">Guardar obligación</button></form>');}
function saveRule(e){e.preventDefault();const name=$('ob-name').value.trim(),amount=Number($('ob-amount').value),category=$('ob-cat').value,first=$('ob-first').value,end=$('ob-end').value,freq=$('ob-freq').value,provider=$('ob-provider').value;if(!name||!Number.isFinite(amount)||amount<=0||amount>1e12||!valid(first)||(end&&(!valid(end)||end<first))||!CATS_GASTO.includes(category))return showToast('Completa los datos del compromiso.','error');if(save(d=>d.rules.push({id:uid('RS-REC-'),name,amount:cents(amount),category,first,end,freq,provider})))open();}
function ruleDetail(id){const r=store().rules.find(x=>x.id===id);if(!r)return;modal(r.name,'<div class="rs-form"><p>'+esc(r.freq+' · '+money(r.amount)+' · Desde '+fmt(r.first))+'</p>'+input('ob-stop','Último vencimiento',r.end||today(),'date','min="'+esc(r.first)+'"')+b('Guardar fecha final','endRule',id)+b('Volver','rules')+'</div>');}
function endRule(id){const f=$('ob-stop').value,r=store().rules.find(x=>x.id===id);if(!r||!valid(f)||f<r.first)return showToast('Fecha inválida.','error');const linkedDates=Object.keys(store().links).filter(k=>k.startsWith(id+'|')&&store().links[k].length).map(k=>k.split('|')[1]);if(linkedDates.some(d=>d>f))return showToast('Hay pagos vinculados después de esa fecha.','error');if(save(()=>r.end=f))rules();}
function find(key){const [source,id]=key.split('::');if(source==='recurring'){const [rid,f]=id.split('|'),r=store().rules.find(x=>x.id===rid);return r&&valid(f)&&occurrences(r,f).includes(f)?recurringRow(r,f,today()):null;}return rows(listMonth||mNow()).find(x=>x.source===source&&x.id===id)||rows().find(x=>x.source===source&&x.id===id);}
function detail(key){const x=find(key);if(!x)return;if(x.source==='debt'){detallePasivo(x.id);return;}if(x.source==='rent'){GastosGestion.contractDetail(x.ref);return;}if(x.source==='payroll'){GastosGestion.payDetail(x.ref);return;}if(x.source==='expense'){abrirHistorialEgresos('ALL',x.due.slice(0,7));return;}
 const d=store(),r=d.rules.find(r=>r.id===x.ref),linked=(d.links[x.id]||[]).map(id=>state.egresos.find(e=>e.id===id)).filter(Boolean);
 const used=new Set(Object.values(d.links).flat()),candidates=state.egresos.filter(e=>eligible(e)&&!used.has(e.id)&&e.fecha<=today()&&e.categoria_gasto===r.category&&(!r.provider||e.proveedorId===r.provider)).slice().sort((a,b)=>b.fecha.localeCompare(a.fecha));
 modal(x.name,'<div class="rs-detail-top">'+status(x)+'<span>Vencimiento: '+fmt(x.due)+'</span></div><div class="rs-ob-metrics rs-metrics"><div class="rs-metric"><span>Previsto</span><strong>'+money(x.expected)+'</strong></div><div class="rs-metric"><span>Pagado</span><strong>'+money(x.expected-x.pending)+'</strong></div><div class="rs-metric"><span>Pendiente</span><strong>'+money(x.pending)+'</strong></div></div><div class="rs-modal-list">'+(linked.map(e=>'<div class="rs-row"><strong>'+esc(e.concepto)+' · '+fmt(e.fecha)+'</strong><div class="rs-row-end">'+money(e.monto)+b('Desvincular','unlink',x.id+'::'+e.id)+'</div></div>').join('')||'<p class="rs-empty">Sin pagos vinculados.</p>')+'</div>'+(x.pending>0?'<div class="rs-form">'+sel('ob-payment','Vincular egreso ya registrado',[['','Seleccionar'],...candidates.map(e=>[e.id,fmt(e.fecha)+' · '+e.concepto+' · '+money(e.monto)])],'')+'<div class="rs-actions">'+b('Vincular pago','link',x.id,true)+b('Registrar egreso','register',x.id)+'</div></div>':'')+b('Volver','open',listMonth));
}
function link(id){const k=$('ob-payment')?.value,x=find('recurring::'+id),d=store(),e=state.egresos.find(x=>x.id===k),r=d.rules.find(r=>r.id===x?.ref);if(!x||!r||!eligible(e)||e.categoria_gasto!==r.category||(r.provider&&e.proveedorId!==r.provider)||Object.values(d.links).flat().includes(k)||num(e.monto)>x.pending+.005)return showToast('Selecciona un egreso no vinculado por un importe que no supere el saldo.','error');if(save(d=>(d.links[id]||=[]).push(k)))detail('recurring::'+id);}
function unlink(key){const [id,eid]=key.split('::');if(!confirm('¿Desvincular el seguimiento? El egreso original no se elimina.'))return;if(save(d=>d.links[id]=(d.links[id]||[]).filter(k=>k!==eid)))detail('recurring::'+id);}
let recording='';
function register(id){const x=find('recurring::'+id);if(!x||x.pending<=0)return;const r=store().rules.find(r=>r.id===x.ref);if($('modal-generico'))$('modal-generico').dataset.dirty='0';cerrarModal();navigate('finanzas');setGastoType('OPERATIVO');$('egre-fecha').value=today();$('egre-categoria').value=r.category;$('egre-concepto').value=x.name;$('egre-monto').value=x.pending;$('egre-proveedor').value=r.provider||'';recording=id;showToast('El gasto quedará vinculado a la obligación al guardarlo.','info');}
const navBase=navigate;navigate=function(view){if(view!=='finanzas')recording='';return navBase.apply(this,arguments);};
// Enlazar dentro de la misma escritura del egreso, no en una segunda transacción.
function vincularRegistroNuevo(e){
 if(!recording||!eligible(e))return;
 const x=find('recurring::'+recording),r=store().rules.find(r=>r.id===x?.ref);
 if(!x||!r||e.concepto!==x.name||e.categoria_gasto!==r.category||(r.provider&&e.proveedorId!==r.provider))return;
 const links=store().links[recording]||=([]);
 if(!links.includes(e.id))links.push(e.id);
}
const submitBase=handleEgresoSubmit;handleEgresoSubmit=function(e){
 if(!recording)return submitBase.apply(this,arguments);
 const id=recording,x=find('recurring::'+id),r=store().rules.find(r=>r.id===x?.ref);
 if(!x||!r||$('egre-tipo-registro').value==='INVENTARIO'||$('egre-categoria').value!==r.category||$('egre-concepto').value.trim()!==x.name||(r.provider&&$('egre-proveedor').value!==r.provider)){recording='';return submitBase.apply(this,arguments);}
 if(Number($('egre-monto').value)>x.pending+.005){e.preventDefault();return showToast('El importe supera el saldo pendiente de la obligación.','error');}
 const before=new Set(state.egresos.map(e=>e.id));const result=submitBase.apply(this,arguments),created=state.egresos.filter(e=>!before.has(e.id)&&eligible(e)&&e.concepto===x.name&&e.categoria_gasto===r.category&&(!r.provider||e.proveedorId===r.provider));
 if(result===true&&created.length===1&&(store().links[id]||[]).includes(created[0].id)){recording='';showToast('Gasto registrado y vinculado a la obligación.');}
 return result;
};
window.ObligacionesMes=Object.freeze({rows,panel,open,history,setMonth,form,saveRule,detail,link,unlink,register,rent,payroll,rules,ruleDetail,endRule,vincularRegistroNuevo});
})();
