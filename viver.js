/* öken → viver al momento. Cuando hay conexión, viver trabaja oculto detrás de öken (misma dirección, misma sesión):
   toma lo que se registra, lo guarda en su cuenta y aquí se avisa. Qué se enlaza se decide en viver. */
(()=>{
const RUTA='../viver/index.html',CLAVE='viver_oken';
const info=()=>{try{return JSON.parse(localStorage.getItem(CLAVE));}catch(e){return null;}};
let marco=null,aviso=info()?.serie||0,demora=0,espera=false;
function faltan(i=info()){
    if(!i?.activo)return 0;
    const ids=new Set(i.enlazados),ya=new Set(i.cubiertos);let n=0;
    for(const c of [...(state.balance.cuentas||[]),...(state.balance.pasivos||[])])if(ids.has(c.id))
        for(const m of c.movimientos||[])if(m.tipo!=='INICIAL'&&m.fecha>=i.desde&&m.fecha<=hoyISO()&&!ya.has(m.id))n++;
    return n;
}
function conectar(){
    if(marco||!info()?.activo)return;
    marco=document.createElement('iframe');
    marco.id='viver-puente';marco.src=RUTA+'?puente=1';marco.title='Conexión con viver';marco.tabIndex=-1;marco.setAttribute('aria-hidden','true');
    marco.style.cssText='position:fixed;left:-10000px;top:0;width:1280px;height:800px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(marco);
}
function situacion(){
    const i=info(),n=faltan(i);
    if(!i?.activo)return {texto:'Conectar viver',color:'',i,n};
    if(n&&espera)return {texto:'viver · pasando…',color:'#c2740b',i,n};
    return n?{texto:'viver · '+n+' por pasar',color:'#c2740b',i,n}:{texto:'viver ✓',color:'#059669',i,n};
}
function pintar(){
    const s=situacion();
    document.querySelectorAll('[data-viver-boton]').forEach(b=>{if(b.textContent!==s.texto)b.textContent=s.texto;b.style.color=s.color;});
}
function ver(){
    const s=situacion(),hora=s.i?.ultima?new Date(s.i.ultima).toLocaleString('es-DO',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
    abrirModal('Conexión con viver',`<div style="text-align:center;padding:10px 0"><p class="text-2xl font-black"${s.color?' style="color:'+s.color+'"':''}>${!s.i?.activo?'Sin conectar':s.n?s.n+' por pasar':'Todo al día'}</p>
    <p class="text-sm text-slate-500 mt-2">${s.i?.activo?(hora?'Último traspaso: '+hora:'Todavía no ha pasado ningún movimiento.'):'Elige una vez en viver qué bancos, cuentas y tarjetas pasan.'}</p>
    ${s.n?'<p class="text-sm text-slate-500 mt-1">Si no bajan en un momento, abre viver y revisa que hayas iniciado sesión.</p>':''}
    <a class="secondary-action" style="display:inline-block;margin-top:16px" href="../viver/" target="_blank" rel="noopener">${s.i?.activo?'Abrir viver':'Conectar en viver'}</a>
    ${s.i?.activo?'':'<p class="text-xs text-slate-500 mt-3">En viver: Configuración → Integraciones → Traer movimientos de öken.</p>'}</div>`,'max-w-md');
}
for(const vista of ['activos','pasivos']){
    const h=document.querySelector(`#view-${vista} h2.sr-only`);
    h?.insertAdjacentHTML('afterend','<button type="button" class="secondary-action" data-viver-boton onclick="Viver.ver()">Conectar viver</button>');
}
/* Después de registrar algo: «pasando…» hasta que viver confirma. */
const dibujar=renderAll;
renderAll=function(...a){const r=dibujar.apply(this,a);if(info()?.activo&&faltan()){conectar();espera=true;clearTimeout(demora);demora=setTimeout(()=>{espera=false;pintar();},30000);}pintar();return r;};
window.addEventListener('storage',e=>{
    if(e.key!==CLAVE)return;
    const i=info();
    if(i?.activo)conectar();else if(marco){marco.remove();marco=null;}
    if(i?.serie>aviso)showToast(i.pasaron===1?'Registrado también en viver.':i.pasaron+' movimientos registrados en viver.');
    aviso=i?.serie||0;
    if(!faltan(i))espera=false;
    pintar();
});
window.Viver={ver,faltan};
window.addEventListener('load',()=>{pintar();setTimeout(conectar,2500);});
pintar();
})();
