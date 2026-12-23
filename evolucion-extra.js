/* öken · Evolución financiera: gráficas del año y del mes día a día, bajo la tabla.
   Usa los mismos cálculos de la tabla y de Resumen, y la comparación híbrida (dashboardComparison). */
(()=>{
const corto=n=>{const a=Math.abs(n),s=n<0?'−':'';return s+(a>=1e6?(a/1e6).toFixed(2).replace(/\.?0+$/,'')+' M':a>=1e3?Math.round(a/1e3)+' mil':String(Math.round(a)));};
const nombre=m=>MESES[Number(m.slice(5))-1];
const tope=v=>{if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));return [1,1.2,1.6,2,2.5,3,4,5,6,8,10].map(x=>x*p).find(x=>x>=v);};
const rejilla=(max,min)=>[max,(max+min)/2,min].map(v=>`<span>${corto(v)}</span>`).join('');
function datos(){
    const today=hoyISO(),year=periodo==='ALL'?today.slice(0,4):periodo.slice(0,4),months=annualMonths(year,today);
    const ev=annualEntries(today).filter(x=>months.includes(x.date.slice(0,7)));
    const flujo=annualAcc(ev,months),act=annualAcc(annualActivos(months,today),months),pas=annualAcc(annualPasivos(months,today),months);
    return {today,year,filas:months.map((m,j)=>({m,i:flujo[j].i,e:flujo[j].e,n:cents(flujo[j].i-flujo[j].e),a:act[j].bad?null:act[j].a,p:pas[j].a,parcial:m===today.slice(0,7)})),total:flujo.at(-1)};
}
function barras(filas){
    const max=tope(Math.max(...filas.flatMap(f=>[f.i,f.e])));
    return `<div class="ev-plot"><div class="ev-eje" aria-hidden="true">${rejilla(max,0)}</div><div class="ev-cols" style="grid-template-columns:repeat(${filas.length},minmax(0,1fr))">${filas.map(f=>{const t=`${nombre(f.m)}${f.parcial?' (en curso)':''}: ingresos ${rd(f.i)}, egresos ${rd(f.e)}, neto ${rd(f.n)}`;return `<div class="ev-col" tabindex="0" title="${esc(t)}" aria-label="${esc(t)}"><div class="ev-par"><i class="ev-ing" style="height:${Math.max(0,f.i/max*100)}%"></i><i class="ev-egr" style="height:${Math.max(0,f.e/max*100)}%"></i></div><span>${esc(nombre(f.m).slice(0,3))}</span></div>`;}).join('')}</div></div>`;
}
function linea(filas){
    const pts=filas.map((f,j)=>({f,j,v:f.a==null?null:cents(f.a-f.p)})).filter(x=>x.v!=null);
    if(!pts.length)return '<p class="ev-vacio">No hay historial de inventario verificable para calcular el patrimonio.</p>';
    const max=tope(Math.max(...pts.map(x=>x.v),0)),bajo=Math.min(...pts.map(x=>x.v),0),min=bajo<0?-tope(-bajo):0;
    const x=j=>(j+.5)/filas.length*100,y=v=>(max-v)/(max-min)*100;
    return `<div class="ev-plot"><div class="ev-eje" aria-hidden="true">${rejilla(max,min)}</div><div class="ev-linea"><div class="ev-lienzo"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map(p=>x(p.j)+','+y(p.v)).join(' ')}"/></svg>${pts.map(p=>{const t=`${nombre(p.f.m)}: patrimonio ${rd(p.v)} (activos ${rd(p.f.a)} menos pasivos ${rd(p.f.p)})`;return `<b tabindex="0" style="left:${x(p.j)}%;top:${y(p.v)}%" title="${esc(t)}" aria-label="${esc(t)}"></b>`;}).join('')}</div><div class="ev-meses" style="grid-template-columns:repeat(${filas.length},minmax(0,1fr))">${filas.map(f=>`<span>${esc(nombre(f.m).slice(0,3))}</span>`).join('')}</div></div></div>`;
}
function pintar(){
    const panel=$id('annual-panel');if(!panel)return;
    let caja=$id('ev-extra');
    if(!caja){caja=document.createElement('div');caja.id='ev-extra';panel.append(caja);}
    caja.hidden=annualNav.k!==null;
    if(caja.hidden)return;
    const {filas,year}=datos();
    const anual=filas.some(f=>f.i||f.e)?`<div class="ev-graficas"><figure><figcaption><b>Ingresos, costos y gastos por mes</b><span class="ev-leyenda"><i class="ev-ing"></i>Ingresos<i class="ev-egr"></i>Costos y gastos</span></figcaption>${barras(filas)}</figure><figure><figcaption><b>Patrimonio · activos menos pasivos</b><span class="ev-leyenda">al cierre de cada mes</span></figcaption>${linea(filas)}</figure></div>`:`<p class="ev-vacio">Sin movimientos en ${esc(year)}.</p>`;
    caja.innerHTML=anual+'<section id="ev-mes" aria-label="Este mes día a día"></section>';
    pintarMes();
}

/* ───── El mes día a día, con el mes anterior detrás ───── */
const SERIES=[['ing','Ingresos',true],['egr','Costos y gastos',true],['neto','Neto',true],['uds','Unidades'],['ventas','Ventas'],['cli','Clientes']];
let modo='dia',cache=null;
function medir(desde,hasta){
    const r=dashboardIntervalResult(desde,hasta)||{ing:0,egr:0,neto:0},ids=new Set(),clientes=new Set();let uds=0;
    for(const v of state.ventas){const f=String(v.fecha||'').slice(0,10);if(f<desde||f>hasta)continue;ids.add(v.id||v);
        const c=Territorio.clientKey(v);if(c!==null)clientes.add(c);uds+=sumBy(v.detalle||[],d=>d.cantidad);}
    return {ing:r.ing,egr:r.egr,neto:r.neto,uds,ventas:ids.size,cli:clientes.size};
}
function calcularMes(){
    const today=hoyISO(),mes=periodo==='ALL'?today.slice(0,7):periodo,cmp=dashboardComparison(mes,today);if(!cmp)return null;
    const [y,m]=mes.split('-').map(Number),dias=new Date(Date.UTC(y,m,0)).getUTCDate(),diasAntes=new Date(Date.UTC(y,m-1,0)).getUTCDate();
    /* La misma regla de Resumen: día comparable (−28) o día calendario. */
    const antesDe=d=>{if(cmp.method==='comparable'){const p=dashboardShift(mes+'-'+d,-28);return p.slice(0,7)===cmp.month?p:null;}return Number(d)<=diasAntes?cmp.month+'-'+d:null;};
    const antes=segPath;segPath=[];
    try{
        const lista=Array.from({length:dias},(_,i)=>{const d=String(i+1).padStart(2,'0'),f=mes+'-'+d,p=antesDe(d);
            return {n:i+1,f,p,hoy:f<=cmp.currentEnd?medir(f,f):null,prev:p?medir(p,p):null,acHoy:f<=cmp.currentEnd?medir(cmp.start,f):null,acPrev:p?medir(antesDe('01')||p,p):null};});
        return {mes,cmp,dias,lista,total:medir(cmp.start,cmp.currentEnd),totalPrev:medir(cmp.priorStart,cmp.priorEnd)};
    }finally{segPath=antes;}
}
const valor=(k,v)=>['ing','egr','neto'].includes(k)?rd(v):Math.round(v).toLocaleString('es-DO');
const fecha=f=>Number(f.slice(8,10))+' '+nombre(f.slice(0,7)).slice(0,3).toLowerCase();
function grafica([k,titulo,dinero],d){
    const hoy=d.lista.map(x=>(modo==='dia'?x.hoy:x.acHoy)?.[k]??null),prev=d.lista.map(x=>(modo==='dia'?x.prev:x.acPrev)?.[k]??null);
    const todos=[...hoy,...prev].filter(v=>v!=null),max=tope(Math.max(...todos,0)),bajo=Math.min(...todos,0),min=bajo<0?-tope(-bajo):0;
    const x=i=>((i+.5)/d.dias*100).toFixed(2),y=v=>((max-v)/(max-min)*100).toFixed(2);
    const puntos=s=>s.map((v,i)=>v==null?null:x(i)+','+y(v)).filter(Boolean),pp=puntos(prev),ph=puntos(hoy),ult=hoy.reduce((a,v,i)=>v==null?a:i,-1);
    const marcas=[1,8,15,22,d.dias].map(n=>`<span style="left:${x(n-1)}%">${n}</span>`).join('');
    return `<figure class="ev-mini" data-k="${k}"><figcaption><b>${titulo}</b><strong>${valor(k,d.total[k])}</strong></figcaption>
      <p class="home-variation">${dashboardVariation(d.total[k],d.totalPrev[k],d.cmp.flowLabel,k==='egr',undefined,dinero?rd:v=>Math.round(v).toLocaleString('es-DO'))}</p>
      <div class="ev-plot"><div class="ev-eje" aria-hidden="true">${rejilla(max,min)}</div><div class="ev-linea"><div class="ev-lienzo" tabindex="0" role="img" aria-label="${titulo} por día: ${valor(k,d.total[k])} frente a ${valor(k,d.totalPrev[k])}. Usa las flechas para recorrer los días.">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${pp.length?`<path class="ev-antes-area" d="M${pp[0].split(',')[0]},${y(0)} L${pp.join(' L')} L${pp.at(-1).split(',')[0]},${y(0)} Z"/><polyline class="ev-antes" points="${pp.join(' ')}"/>`:''}<polyline class="ev-ahora ${k==='egr'?'ev-gasto':''}" points="${ph.join(' ')}"/></svg>
        ${ult>=0?`<b class="${k==='egr'?'ev-gasto':''}" style="left:${x(ult)}%;top:${y(hoy[ult])}%"></b>`:''}<i class="ev-guia" hidden></i><output class="ev-globo" hidden></output></div>
        <div class="ev-dias" aria-hidden="true">${marcas}</div></div></div></figure>`;
}
function pintarMes(){
    const caja=$id('ev-mes');if(!caja)return;
    if($id('view-dashboard').dataset.financialView!=='anual')return;
    cache=calcularMes();
    if(!cache){caja.innerHTML='';return;}
    const d=cache;
    caja.innerHTML=`<header><div><h4>${esc(nombre(d.mes))} día a día</h4><p class="ev-leyenda"><i class="ev-ing"></i>${esc(nombre(d.mes))}<i class="ev-gris"></i>${d.cmp.method==='comparable'?'Mes comparable (−28 días)':'Mes anterior'} · ${esc(d.cmp.range)}</p></div>
      <div class="ev-modo" role="group" aria-label="Forma de la gráfica">${[['dia','Por día'],['acum','Acumulado']].map(([k,t])=>`<button type="button" data-modo="${k}" aria-pressed="${modo===k}">${t}</button>`).join('')}</div></header>
      <div class="ev-seis">${SERIES.map(s=>grafica(s,d)).join('')}</div>`;
    caja.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{modo=b.dataset.modo;pintarMes();$id('ev-mes').querySelector(`[data-modo="${modo}"]`).focus();});
    caja.querySelectorAll('.ev-mini').forEach(leer);
}
function leer(fig){
    const k=fig.dataset.k,lienzo=fig.querySelector('.ev-lienzo'),guia=fig.querySelector('.ev-guia'),globo=fig.querySelector('.ev-globo');let dia=-1;
    const ver=i=>{dia=Math.max(0,Math.min(cache.dias-1,i));const x=cache.lista[dia],h=modo==='dia'?x.hoy:x.acHoy,p=modo==='dia'?x.prev:x.acPrev,pos=(dia+.5)/cache.dias*100;
        guia.hidden=globo.hidden=false;guia.style.left=pos+'%';globo.style.left=Math.max(22,Math.min(78,pos))+'%';
        globo.innerHTML=`<span>${fecha(x.f)}: <b>${h?valor(k,h[k]):'—'}</b></span><span>${x.p?fecha(x.p):'Sin día comparable'}: <b>${p?valor(k,p[k]):'—'}</b></span>`;};
    const ocultar=()=>{guia.hidden=globo.hidden=true;};
    lienzo.onpointermove=e=>{const r=lienzo.getBoundingClientRect();ver(Math.floor((e.clientX-r.left)/r.width*cache.dias));};
    lienzo.onpointerleave=lienzo.onblur=ocultar;
    lienzo.onfocus=()=>ver(dia<0?Number(cache.cmp.currentEnd.slice(8,10))-1:dia);
    lienzo.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();ver(dia+(e.key==='ArrowRight'?1:-1));}else if(e.key==='Escape')ocultar();};
}
const base=renderAnnual;
renderAnnual=function(){const r=base.apply(this,arguments);pintar();return r;};
})();
