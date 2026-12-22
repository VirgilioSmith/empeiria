/* öken · Evolución financiera: lecturas del año y gráficas bajo la tabla.
   Usa los mismos cálculos de la tabla (annualEntries, annualActivos, annualPasivos). */
(()=>{
const corto=n=>{const a=Math.abs(n),s=n<0?'−':'';return s+(a>=1e6?(a/1e6).toFixed(2).replace(/\.?0+$/,'')+' M':a>=1e3?Math.round(a/1e3)+' mil':String(Math.round(a)));};
const nombre=m=>MESES[Number(m.slice(5))-1];
const tope=v=>{if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));return [1,1.2,1.6,2,2.5,3,4,5,6,8,10].map(x=>x*p).find(x=>x>=v);};
const tile=(l,v,nota,cl='')=>`<div class="ev-tile"><small>${l}</small><strong class="${cl}">${v}</strong><span>${nota}</span></div>`;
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
    const {filas,total,year}=datos();
    if(!filas.some(f=>f.i||f.e)){caja.innerHTML=`<p class="ev-vacio">Sin movimientos en ${esc(year)}.</p>`;return;}
    const cerrados=filas.filter(f=>!f.parcial&&(f.i||f.e)),base=cerrados.length?cerrados:filas;
    const mejor=base.reduce((a,b)=>b.n>a.n?b:a),peor=base.reduce((a,b)=>b.n<a.n?b:a);
    const neto=cents(total.i-total.e),conSaldo=filas.filter(f=>f.a!=null),ult=conSaldo.at(-1),pri=conSaldo[0];
    const pat=ult?cents(ult.a-ult.p):null,cambio=ult&&pri!==ult?cents(pat-(pri.a-pri.p)):null;
    const signo=n=>n<0?'text-rose-600':'text-emerald-700';
    caja.innerHTML=`<div class="ev-tiles">${tile('Margen neto del año',total.i?pctTxt(neto/total.i*100):'—','de cada RD$ 100 ingresados',signo(neto))}${tile('Neto promedio al mes',rd(cents(sumBy(base,f=>f.n)/base.length)),base.length+(base.length===1?' mes':' meses')+(cerrados.length?' cerrados':''))}${tile('Mejor mes',nombre(mejor.m),'Neto '+rd(mejor.n))}${tile('Mes más bajo',nombre(peor.m),'Neto '+rd(peor.n))}${tile('Patrimonio al cierre',pat==null?'—':rd(pat),cambio==null?'Activos menos pasivos':(cambio<0?'− ':'+ ')+rd(Math.abs(cambio))+' desde '+nombre(pri.m).toLowerCase())}</div>
    <div class="ev-graficas"><figure><figcaption><b>Ingresos, costos y gastos por mes</b><span class="ev-leyenda"><i class="ev-ing"></i>Ingresos<i class="ev-egr"></i>Costos y gastos</span></figcaption>${barras(filas)}</figure><figure><figcaption><b>Patrimonio · activos menos pasivos</b><span class="ev-leyenda">al cierre de cada mes</span></figcaption>${linea(filas)}</figure></div>`;
}
const base=renderAnnual;
renderAnnual=function(){const r=base.apply(this,arguments);pintar();return r;};
})();
