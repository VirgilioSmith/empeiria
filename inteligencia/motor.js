/* öken Intelligence · motor de priorización: decide qué hallazgos corresponden a la pantalla y en qué orden. */
(function(root){
  'use strict';
  const PESO={critico:4,atencion:3,oportunidad:2.2,positivo:1.6,info:1};
  /* Pantalla y subvista → dominios que le corresponden (el primero manda). */
  function dominios(ctx){
    const v=ctx.vista,sub=ctx.sub;
    return ({resumen:['inicio'],dashboard:['finanzas'],general:['general'],ventas:['ventas'],inventario:['inventario'],catalogo:['comercial'],
      finanzas:sub==='compra'?['compras']:['egresos'],gastos:['egresos'],activos:['activos','contabilidad'],pasivos:['pasivos'],proveedores:['proveedores'],
      crm:['clientes'],campanas:['marketing'],metas:['metas'],agenda:['agenda'],operaciones:['operaciones'],territorio:['territorio']})[v]||[];
  }
  function puntuar(h,ctx,doms){
    let p=(PESO[h.prio]||1)*10+Math.log10(1+Math.max(0,h.impacto||0));
    if(h.dominios[0]===doms[0])p+=8;
    if(ctx.vista==='dashboard'&&ctx.sub==='anual'&&h.tipo==='Histórica')p+=15;
    if(ctx.vista==='dashboard'&&ctx.sub==='resultado'&&(h.tipo==='Diagnóstica'||h.tipo==='Comparativa'))p+=4;
    const foco=ctx.foco?.nombre;if(foco&&ctx.foco.tipo!=='clasificacion'&&(h.titulo.includes(foco)||String(h.id).includes(foco)))p+=30;
    if(ctx.foco?.tipo==='producto'&&h.id.startsWith('pro.foco'))p+=100;
    if(ctx.foco?.tipo==='egreso'&&h.id.startsWith('egr.foco'))p+=100;
    return p;
  }
  function seleccionar(hallazgos,ctx,memoria,hoy){
    const doms=dominios(ctx),ocultos=memoria?.hide||{},vistos=new Set();
    return hallazgos.filter(h=>h.dominios.some(d=>doms.includes(d))&&!(h.prio!=='critico'&&ocultos[h.id]>=hoy))
      .map(h=>({...h,puntos:puntuar(h,ctx,doms)})).sort((a,b)=>b.puntos-a.puntos)
      .filter(h=>!vistos.has(h.titulo)&&vistos.add(h.titulo)).slice(0,ctx.vista==='resumen'?12:10);
  }
  const api={dominios,seleccionar,puntuar};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OkenMotor=api;
})(typeof window!=='undefined'?window:globalThis);
