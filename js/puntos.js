/* öken · Puntos de entrega de cada negocio (ventas sin envío). Se guardan con sus datos.
   «En la tienda» siempre está. Quitar un punto no cambia las ventas ya registradas. */
const PUNTO_TIENDA='En la tienda';
const PUNTOS_CONOCIDOS=Object.freeze(['Galería 360','Megacentro','Sirena San Isidro','Olé de Ciudad Juan Bosch']);
function puntosEntrega(){
  /* Sin lista propia todavía: la tienda y los puntos que sus ventas ya usan. */
  const lista=Array.isArray(state.puntosEntrega)?state.puntosEntrega.filter(p=>p&&p.nombre)
    :[...new Set((state.ventas||[]).map(v=>v.puntoEntrega).filter(Boolean))].map(nombre=>({nombre}));
  return [lista.find(p=>p.nombre===PUNTO_TIENDA)||{nombre:PUNTO_TIENDA},...lista.filter(p=>p.nombre!==PUNTO_TIENDA)];
}
const puntoEntregaValido=p=>puntosEntrega().some(x=>x.nombre===p);
function puntoEntregaOpciones(actual='',placeholder='Seleccionar punto de entrega…'){
  const nombres=puntosEntrega().map(p=>p.nombre);
  if(actual&&!nombres.includes(actual))nombres.push(actual); // el de una venta anterior, aunque ya se haya quitado
  return `<option value="">${esc(placeholder)}</option>`+nombres.map(p=>`<option value="${esc(p)}" ${p===actual?'selected':''}>${esc(p)}</option>`).join('');
}
function guardarPuntos(lista){
  const antes=state.puntosEntrega;state.puntosEntrega=lista;
  if(!persistir()){state.puntosEntrega=antes;showToast('No se pudo guardar el punto.','error');return false;}
  syncPuntoEntrega();renderCartPOS();return true;
}
function abrirPuntos(editar=''){
  const lista=puntosEntrega(),actual=lista.find(p=>p.nombre===editar);
  const filas=lista.map((p,i)=>`<li class="flex items-center gap-3 py-2 border-b border-slate-100"><div class="flex-1"><p class="font-black text-sm">${esc(p.nombre)}</p><p class="text-[11px] text-slate-500">${esc(p.provincia?Territorio.label(p):'Sin ubicación')}</p></div><button type="button" class="secondary-action" onclick="abrirPuntos(puntosEntrega()[${i}].nombre)">Ubicación</button>${p.nombre===PUNTO_TIENDA?'':`<button type="button" class="secondary-action" style="color:#dc2626" onclick="quitarPunto(${i})">Quitar</button>`}</li>`).join('');
  const faltan=PUNTOS_CONOCIDOS.filter(n=>!lista.some(p=>p.nombre===n));
  abrirModal('Mis puntos de entrega',`<div class="space-y-4"><ul id="puntos-lista">${filas}</ul>
    <form class="space-y-3" onsubmit="guardarPunto(event)"><label class="block text-xs font-bold text-slate-500">${actual?'Punto':'Nuevo punto'}<input id="pto-nombre" class="input-premium mt-1" maxlength="60" required value="${esc(actual?.nombre||'')}" ${actual?'readonly':''} placeholder="Ej: Plaza central"></label>${Territorio.fields('pto',actual||{})}<button type="submit" class="${BTN_DARK} w-full">${actual?'Guardar ubicación':'Añadir punto'}</button></form>
    ${faltan.length===PUNTOS_CONOCIDOS.length?'<button type="button" class="text-xs font-bold underline text-slate-600" onclick="anadirPuntosConocidos()">Añadir Galería 360, Megacentro, Sirena San Isidro y Olé</button>':''}</div>`,'max-w-xl');
  Territorio.configure('pto',actual||{});
}
function guardarPunto(e){
  e.preventDefault();
  const nombre=$id('pto-nombre').value.trim().replace(/\s+/g,' '),lugar=Territorio.read('pto'),editando=$id('pto-nombre').readOnly;
  if(!nombre||nombre.startsWith('__'))return showToast('Escribe el nombre del punto.','error');
  if(!editando&&puntosEntrega().some(p=>p.nombre.toLowerCase()===nombre.toLowerCase()))return showToast('Ya tienes un punto con ese nombre.','error');
  const punto=lugar.provincia?{nombre,...lugar}:{nombre},lista=puntosEntrega();
  const i=lista.findIndex(p=>p.nombre===nombre);if(i>=0)lista[i]=punto;else lista.push(punto);
  if(guardarPuntos(lista)){showToast(editando?'Ubicación guardada.':'Punto añadido.');abrirPuntos();}
}
function quitarPunto(i){if(guardarPuntos(puntosEntrega().filter((_,k)=>k!==i)))abrirPuntos();}
function anadirPuntosConocidos(){
  const lista=puntosEntrega();
  for(const nombre of PUNTOS_CONOCIDOS)if(!lista.some(p=>p.nombre===nombre))lista.push({nombre,...(Territorio.pickupLocation(nombre)||{})});
  if(guardarPuntos(lista))abrirPuntos();
}
