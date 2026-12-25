/* öken Intelligence: cálculo, reglas y priorización con datos simulados (sin navegador). */
const assert=require('assert');
const C=require('../inteligencia/calculo.js'),R=require('../inteligencia/reglas.js'),M=require('../inteligencia/motor.js');
const f={rd:v=>'RD$ '+Number(v).toFixed(2)};
const vacio=extra=>({today:'2026-12-22',month:'2026-12',from:'2026-12-01',to:'2026-12-22',priorFrom:'2026-11-03',priorTo:'2026-11-24',partial:true,
  now:{ing:0,egr:0,neto:0},prior:{ing:0,egr:0,neto:0},lines:[],priorLines:[],allLines:[],meses:[],products:[],stock:new Map(),compra:[],gastos:[],pagos:[],lotes:[],
  ventasHist:[],porCobrar:[],obligaciones:[],campanas:[],pasivos:[],activos:[],cuentas:[],entregas:[],contactos:[],meta:null,operaciones:null,...extra});

assert.strictEqual(C.median([3,1,2]),2);
assert.strictEqual(C.change(120,100),20);
assert.strictEqual(C.change(10,0),null,'sin base no hay porcentaje');
assert.ok(C.mannKendall([1,2,3,4,5,6,7,8,9,10]).p<.05);
assert.strictEqual(C.mannKendall([1,2,3]),null,'historial corto: no hay tendencia');

assert.deepStrictEqual(R.run(vacio(),f),[],'sin datos no se inventa nada');

const perdida=R.run(vacio({now:{ing:100,egr:300,neto:-200},prior:{ing:400,egr:200,neto:200}}),f);
assert.ok(perdida.some(h=>h.id==='res.neto:negativo'&&h.prio==='critico'));
assert.ok(perdida.every(h=>h.titulo&&h.tipo&&h.confianza&&h.naturaleza));

const stock=R.run(vacio({products:[{id:'a',nombre:'A',precio:100}],stock:new Map([['a',0]]),
  compra:[{id:'a',name:'A',rate:2,available:0,recent:56,previous:50,estimated:40,cost:60,cover:21,lead:7,risk:true,firstShort:1,beforeShort:14}],balance:{efectivo:1000}}),f);
assert.ok(stock.some(h=>h.id==='inv.agotados'&&h.prio==='critico'));
const rep=stock.find(h=>h.id==='com.reposicion');
assert.ok(rep.titulo.includes('RD$ 2400.00')&&rep.prio==='atencion','la reposición que supera el efectivo pide atención');

const gasto=(fecha,monto,concepto)=>({id:fecha+concepto,fecha,monto,concepto,categoria_gasto:'Gastos operativos'});
const alquiler=R.run(vacio({gastos:[gasto('2026-09-01',30000,'Alquiler'),gasto('2026-10-01',30000,'Alquiler'),gasto('2026-11-01',30000,'Alquiler'),gasto('2026-12-01',30000,'Alquiler'),
  ...Array.from({length:10},(_,i)=>gasto('2026-11-0'+(i%9+1),500,'Varios '+i))]}),f);
assert.ok(!alquiler.some(h=>h.id.startsWith('egr.atipico')),'un pago mensual igual no es inusual');

const todos=[...perdida,...stock];
const en=(vista,sub='')=>M.seleccionar(todos,{vista,sub},{hide:{}},'2026-12-22');
assert.ok(en('inventario').length&&en('inventario').every(h=>h.dominios.includes('inventario')));
assert.ok(!en('pasivos').some(h=>h.id.startsWith('inv.')),'cada pantalla recibe lo suyo');
assert.strictEqual(en('resumen')[0].prio,'critico','lo crítico va primero');
const oculto={hide:{'com.reposicion':'2026-12-30','inv.agotados':'2026-12-30'}};
const tras=M.seleccionar(todos,{vista:'inventario',sub:''},oculto,'2026-12-22');
assert.ok(!tras.some(h=>h.id==='com.reposicion'),'lo ocultado no vuelve');
assert.ok(tras.some(h=>h.id==='inv.agotados'),'lo crítico no se oculta');
/* Umbrales propios: la misma subida avisa en una categoría estable y no en una que siempre oscila. */
const sube=hist=>R.run(vacio({now:{ing:1000,egr:0,neto:1000},meses:hist.map((_,i)=>({month:'2026-0'+(i+3),ing:1000,egr:0,neto:1000})),
  pagos:[...hist.map((m,i)=>({fecha:'2026-0'+(i+3)+'-05',monto:m,categoria:'Luz'})),{fecha:'2026-11-05',monto:1000,categoria:'Luz'},{fecha:'2026-12-05',monto:1300,categoria:'Luz'}]}),f).some(h=>h.id==='egr.desviacion:Luz');
assert.ok(sube([1000,1010,990,1000,1005,995]),'en una categoría estable, +30% avisa');
assert.ok(!sube([1000,1600,900,1500,800,1400]),'en una que siempre oscila, +30% es normal');
/* Una cifra imposible no llega a la pantalla. */
const roto=R.run(vacio({balance:{pasivos:100,endeudamiento:NaN,efectivo:0},pasivos:[{nombre:'X',saldo:100,vencido:0,vence30:0}]}),f);
assert.ok(!roto.some(h=>/NaN/.test(h.titulo)));
console.log('inteligencia: OK');
