/* öken Intelligence · motor de cálculo: estadística robusta, pura y determinista (sin DOM ni datos propios).
   Métodos tomados de viver Intelligence: mediana/MAD, z robusto, Mann–Kendall y pendiente de Theil–Sen. */
(function(root){
  'use strict';
  const num=v=>Number.isFinite(Number(v))?Number(v):0;
  const sum=(a,f)=>a.reduce((s,x)=>s+num(f?f(x):x),0);
  const mean=a=>a.length?sum(a)/a.length:0;
  const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
  const mad=a=>{if(!a.length)return 0;const m=median(a);return 1.4826*median(a.map(x=>Math.abs(x-m)));};
  function robustZ(x,a){const m=median(a);let s=mad(a);if(!(s>0))s=mean(a.map(v=>Math.abs(v-m)))*1.2533;return s>0?(x-m)/s:0;}
  const change=(now,before)=>Math.abs(before)>.00001?100*(now-before)/Math.abs(before):null;
  const share=(part,total)=>total>0?100*part/total:0;
  function mannKendall(a){
    const n=a.length;if(n<8)return null;let s=0;
    for(let i=0;i<n-1;i++)for(let j=i+1;j<n;j++)s+=Math.sign(a[j]-a[i]);
    const v=n*(n-1)*(2*n+5)/18,z=v>0?(s>0?s-1:s<0?s+1:0)/Math.sqrt(v):0,x=Math.abs(z)/Math.SQRT2,t=1/(1+.3275911*x);
    const erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x);
    return {z,p:Math.max(0,Math.min(1,1-erf)),n};
  }
  function sen(a){const p=[];for(let i=0;i<a.length-1;i++)for(let j=i+1;j<a.length;j++)p.push((a[j]-a[i])/(j-i));return median(p);}
  /* Suma por clave. */
  function by(list,key,value){const m=new Map();for(const x of list){const k=key(x);if(k==null||k==='')continue;m.set(k,(m.get(k)||0)+num(value?value(x):1));}return m;}
  /* Qué claves explican el cambio entre dos períodos, ordenadas por magnitud. */
  function contributions(now,before){
    return [...new Set([...now.keys(),...before.keys()])].map(k=>({k,now:now.get(k)||0,before:before.get(k)||0,delta:(now.get(k)||0)-(before.get(k)||0)}))
      .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  }
  const api={num,sum,mean,median,mad,robustZ,change,share,mannKendall,sen,by,contributions};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OkenCalculo=api;
})(typeof window!=='undefined'?window:globalThis);
