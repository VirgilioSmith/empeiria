/* öken · Entrar o crear la cuenta, y dejar en este navegador los datos de esa cuenta. */
(()=>{
const $=id=>document.getElementById(id);
let modo='entrar';
/* El enlace del correo llega en la dirección; se lee antes de crear el cliente, que la limpia. */
const enlace=new URLSearchParams(location.hash.slice(1));
const recuperando=enlace.get('type')==='recovery';
const db=Nube.cliente();
const decir=(t,error)=>{$('mensaje').textContent=t;$('mensaje').className=error?'error':'';};
const ocupado=x=>{$('boton').disabled=x;};
const abriendo=x=>document.querySelector('main').classList.toggle('abriendo',x);
if(!recuperando&&Nube.leer('sb-'+OKEN_NUBE.ref+'-auth-token')){abriendo(true);decir('Abriendo tu negocio…');}
const traducir=e=>{
    const t=e?.message||'';
    if(/Invalid login/i.test(t))return 'Correo o contraseña incorrectos.';
    if(/Email not confirmed/i.test(t))return 'Falta confirmar tu correo: abre el enlace que te enviamos.';
    if(/already registered/i.test(t))return 'Ese correo ya tiene cuenta. Usa «Entrar».';
    if(/rate limit|too many/i.test(t))return 'Demasiados intentos. Espera unos minutos.';
    if(/password/i.test(t))return 'La contraseña necesita al menos 8 caracteres.';
    if(/fetch|network/i.test(t))return 'No hay conexión con el servidor. Inténtalo de nuevo.';
    return 'No se pudo completar: '+t;
};
document.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{
    ponerModo(b.dataset.modo);
});
function ponerModo(m){
    modo=m;
    document.querySelectorAll('[data-modo]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.modo===m));
    document.querySelector('nav').hidden=m==='nueva';
    $('l-correo').hidden=m==='nueva';$('correo').required=m!=='nueva';
    $('olvide').hidden=m!=='entrar';
    $('t-clave').textContent=m==='nueva'?'Contraseña nueva':'Contraseña';
    $('l-negocio').hidden=modo!=='crear';$('negocio').required=modo==='crear';
    $('boton').textContent={crear:'Crear cuenta',entrar:'Entrar',nueva:'Guardar y entrar'}[modo];
    $('clave').autocomplete=modo==='entrar'?'current-password':'new-password';
    decir('');
}
$('ver').onchange=()=>{$('clave').type=$('ver').checked?'text':'password';};
$('olvide').onclick=async()=>{
    const email=$('correo').value.trim();
    if(!email||!$('correo').checkValidity()){$('correo').focus();return decir('Escribe tu correo y vuelve a pulsar.',true);}
    $('olvide').disabled=true;
    const r=await db.auth.resetPasswordForEmail(email,{redirectTo:new URL('entrar.html',location.href).href});
    $('olvide').disabled=false;
    if(r.error)return decir(traducir(r.error),true);
    decir('Si ese correo tiene cuenta, te llegará un enlace para poner una contraseña nueva. Revisa también el spam.');
};

/* Un negocio vacío: sin productos ni cifras, solo la caja donde entra el dinero. */
function negocioNuevo(usuario){
    const hoy=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
    const nombre=String(usuario.user_metadata?.negocio||'').trim().slice(0,34)||'Mi negocio';
    const clave='oken_negocio_'+usuario.id.slice(0,8)+'_v1';
    const datos={catalogo:[],compras:[],ventas:[],egresos:[],formAtributos:[{clave:'',valor:''}],categoriasGastos:['Operativo','Marketing','Logística','Nómina','Servicios Públicos','Mantenimiento'],clientes:[],metasGlobales:{},formComprasItems:[],proveedores:[],campanas:[],anuncios:[],
        balance:{activos:[],pasivos:[],cuentas:[{id:'CTA-'+Date.now().toString(36),nombre:'Caja',tipo:'Caja',entidad:'',fecha:hoy,saldoInicial:0,movimientos:[]}]}};
    Nube.escribir(clave,JSON.stringify(datos));
    Nube.escribir(Nube.REGISTRO,JSON.stringify({multi:false,activo:'principal',lista:[{id:'principal',nombre,plantilla:'principal',clave}]}));
    Nube.marcar(clave);Nube.marcar(Nube.REGISTRO);
}
async function preparar(usuario){
    ocupado(true);decir('Cargando tus datos…');
    try{
        const antes=Nube.leer(Nube.UID);
        if(antes&&antes!==usuario.id)Nube.olvidar();
        const nuevaAqui=antes!==usuario.id;
        const v=await db.from('espacios').select('clave');if(v.error)throw v.error;
        if(nuevaAqui){
            /* El índice de negocios de la demostración no es de esta cuenta. */
            Nube.borrar(Nube.REGISTRO);Nube.guardarMeta({ver:{},pend:{}});
        }
        if(v.data.length)await Nube.bajar(nuevaAqui);
        if(!Nube.leer(Nube.REGISTRO))negocioNuevo(usuario);
        Nube.escribir(Nube.UID,usuario.id);
        if(Object.keys(Nube.meta().pend).length&&await Nube.subir()==='conflicto')await Nube.bajar(true);
        location.replace('index.html');
    }catch(e){abriendo(false);ocupado(false);decir(traducir(e),true);}
}
$('f').onsubmit=async e=>{
    e.preventDefault();ocupado(true);decir('');
    const email=$('correo').value.trim(),password=$('clave').value;
    if(modo==='nueva'){
        const u=await db.auth.updateUser({password});
        if(u.error){ocupado(false);return decir(/different/i.test(u.error.message)?'Usa una contraseña distinta a la anterior.':traducir(u.error),true);}
        history.replaceState(null,'',location.pathname);
        return preparar(u.data.user);
    }
    const r=modo==='crear'
        ?await db.auth.signUp({email,password,options:{data:{negocio:$('negocio').value.trim()},emailRedirectTo:new URL('entrar.html',location.href).href}})
        :await db.auth.signInWithPassword({email,password});
    if(r.error){ocupado(false);return decir(traducir(r.error),true);}
    if(!r.data.session){ocupado(false);return decir('Te enviamos un correo para confirmar la cuenta. Ábrelo y luego entra aquí.');}
    preparar(r.data.session.user);
};
db.auth.getSession().then(({data})=>{
    if(recuperando&&data.session){ponerModo('nueva');return $('clave').focus();}
    if(data.session)return preparar(data.session.user);
    abriendo(false);decir('');
    if(enlace.get('error'))decir('Ese enlace ya no sirve. Pide uno nuevo con «¿Olvidaste tu contraseña?».',true);
});
})();
