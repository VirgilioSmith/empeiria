/* öken · Comparativos: el mes día a día frente al anterior.
   Usa los mismos cálculos de Resumen y la comparación híbrida (dashboardComparison). */
(()=>{
const corto=n=>{const a=Math.abs(n),s=n<0?'−':'';return s+(a>=1e6?(a/1e6).toFixed(2).replace(/\.?0+$/,'')+' M':a>=1e3?Math.round(a/1e3)+' mil':String(Math.round(a)));};
const nombre=m=>MESES[Number(m.slice(5))-1];
const tope=v=>{if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));return [1,1.2,1.6,2,2.5,3,4,5,6,8,10].map(x=>x*p).find(x=>x>=v);};
const rejilla=(max,min)=>[max,(max+min)/2,min].map(v=>`<span>${corto(v)}</span>`).join('');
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
    const x=i=>((i+.5)/d.dias*100).toFixed(2),y=v=>((max-v)/(max-min)*100).toFixed(2),gasto=k==='egr'?' ev-gasto':'';
    const ult=hoy.reduce((a,v,i)=>v==null?a:i,-1);
    let dibujo;
    if(modo==='dia'){
        /* Barras: el mes anterior ancho y gris detrás; este mes delgado y en color delante. */
        const barra=(v,i,ancho,clase)=>v==null||!v?'':`<i class="ev-barra ${clase}" style="left:${((i+.5-ancho/2)/d.dias*100).toFixed(2)}%;width:${(ancho/d.dias*100).toFixed(2)}%;top:${y(Math.max(v,0))}%;height:${(Math.abs(v)/(max-min)*100).toFixed(2)}%"></i>`;
        dibujo=prev.map((v,i)=>barra(v,i,.84,'ev-b-antes')).join('')+hoy.map((v,i)=>barra(v,i,.46,'ev-b-ahora'+gasto)).join('')+(min<0?`<i class="ev-cero" style="top:${y(0)}%"></i>`:'');
    }else{
        const puntos=s=>s.map((v,i)=>v==null?null:x(i)+','+y(v)).filter(Boolean),pp=puntos(prev),ph=puntos(hoy);
        dibujo=`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${pp.length?`<path class="ev-antes-area" d="M${pp[0].split(',')[0]},${y(0)} L${pp.join(' L')} L${pp.at(-1).split(',')[0]},${y(0)} Z"/><polyline class="ev-antes" points="${pp.join(' ')}"/>`:''}<polyline class="ev-ahora${gasto}" points="${ph.join(' ')}"/></svg>${ult>=0?`<b class="${gasto}" style="left:${x(ult)}%;top:${y(hoy[ult])}%"></b>`:''}`;
    }
    const marcas=[1,8,15,22,d.dias].map(n=>`<span style="left:${x(n-1)}%">${n}</span>`).join('');
    return `<figure class="ev-mini" data-k="${k}"><figcaption><b>${titulo}</b><strong>${valor(k,d.total[k])}</strong></figcaption>
      <div class="ev-cifras"><p class="home-variation">${dashboardVariation(d.total[k],d.totalPrev[k],d.cmp.flowLabel,k==='egr',undefined,dinero?rd:v=>Math.round(v).toLocaleString('es-DO'))}</p><span>Antes: <b>${valor(k,d.totalPrev[k])}</b></span></div>
      <div class="ev-plot"><div class="ev-eje" aria-hidden="true">${rejilla(max,min)}</div><div class="ev-linea"><div class="ev-lienzo" tabindex="0" role="img" aria-label="${titulo} ${modo==='dia'?'por día':'acumulado'}: ${valor(k,d.total[k])} frente a ${valor(k,d.totalPrev[k])}. Usa las flechas para recorrer los días.">
        ${dibujo}<i class="ev-guia" hidden></i><output class="ev-globo" hidden></output></div>
        <div class="ev-dias" aria-hidden="true">${marcas}</div></div></div></figure>`;
}
function pintarMes(){
    const caja=$id('compare-panel');if(!caja||$id('view-dashboard').dataset.financialView!=='comparativos')return;
    cache=calcularMes();
    if(!cache){caja.innerHTML='<p class="ev-vacio">Ese período aún no ha comenzado.</p>';return;}
    const d=cache;
    caja.innerHTML=`<header><div><h4>${esc(nombre(d.mes))} día a día</h4><p class="ev-leyenda"><i class="ev-ing"></i>${esc(nombre(d.mes))}<i class="ev-gris"></i>${d.cmp.method==='comparable'?'Mes comparable (−28 días)':'Mes anterior'} · ${esc(d.cmp.range)}</p></div>
      <div class="ev-modo" role="group" aria-label="Forma de la gráfica">${[['dia','Por día'],['acum','Acumulado']].map(([k,t])=>`<button type="button" data-modo="${k}" aria-pressed="${modo===k}">${t}</button>`).join('')}</div></header>
      <div class="ev-seis">${SERIES.map(s=>grafica(s,d)).join('')}</div>`;
    caja.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{modo=b.dataset.modo;pintarMes();$id('compare-panel').querySelector(`[data-modo="${modo}"]`).focus();});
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
renderAnnual=function(){const r=base.apply(this,arguments);pintarMes();return r;};
})();
