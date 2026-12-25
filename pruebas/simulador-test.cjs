const vm=require('vm'),fs=require('fs');const ctx={window:{},cents:n=>Math.round(n*100)/100};vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/simulador.js','utf8'),ctx);
let ok=0,mal=0,s=7;const r=(a,b)=>a+(s=(s*16807)%2147483647)/2147483647*(b-a);
for(let i=0;i<2000;i++){const d={precio:r(50,5000),costo:r(0,3000),otros:r(0,300),presupuesto:r(1,500),costoMensaje:r(.1,20),conversion:r(.5,100),tasa:i%2?r(55,65):1};
const x=ctx.window.Simulador.calcular(d),m=d.presupuesto/d.costoMensaje,v=m*d.conversion/100,inv=d.presupuesto*d.tasa,gan=v*(d.precio-d.costo-d.otros)-inv;
const igual=(a,b)=>Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b));
let bien=igual(x.mensajes,m)&&igual(x.ventas,v)&&igual(x.ganancia,gan)&&igual(x.ingresos-x.costos-x.inversion,gan)&&igual(x.porVenta,inv/v);
if(x.conversionMinima!==null){const e=ctx.window.Simulador.calcular({...d,conversion:x.conversionMinima});bien=bien&&Math.abs(e.ganancia)<1e-4;const f=ctx.window.Simulador.calcular({...d,costoMensaje:x.mensajeMaximo});bien=bien&&Math.abs(f.ganancia)<1e-4;}
bien?ok++:mal++;}
console.log('simulador: casos correctos',ok,'descuadres',mal);process.exitCode=mal?1:0;
