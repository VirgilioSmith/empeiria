/* öken · La factura por WhatsApp (tienda general). Dibuja la misma factura como imagen, con sus colores y
   su arte de temporada, y la comparte. Si el cliente tiene teléfono, además se le puede escribir directo. */
(()=>{
const dinero=n=>'RD$ '+Number(n||0).toLocaleString('es-DO',{minimumFractionDigits:2,maximumFractionDigits:2});
const fechaDe=s=>String(s.fecha||'').slice(0,10).split('-').reverse().join('/');
const numero=s=>window.numeroFactura?numeroFactura(s.id):String(s.id);
const envio=s=>Number(s.costoEnvio)>0?Number(s.costoEnvio):0;
/* Número para wa.me: los de 10 cifras son de República Dominicana y llevan el 1 delante. */
function telefono(s){
    const c=(state.clientes||[]).find(c=>c.id===s.clienteId),d=String(c?.telefono||'').replace(/\D/g,'');
    return d.length===10?'1'+d:d.length>=11&&d.length<=15?d:'';
}
function texto(s,d){
    return [`*${d.marca}* · Factura ${numero(s)}`,`Fecha: ${fechaDe(s)}`,s.anulada?'*FACTURA ANULADA*':'',s.demostracion?'Demostración · sin validez fiscal':'','',
        ...(s.detalle||[]).map(r=>`${r.cantidad} × ${r.nombre} — ${dinero(r.cantidad*r.precio)}`),envio(s)?`Envío — ${dinero(envio(s))}`:'',`*Total: ${dinero(s.total)}*`,'','¡Gracias por su compra!']
        .filter((l,i,a)=>l!==''||a[i-1]!=='').join('\n');
}
const cargar=src=>new Promise(ok=>{if(!src)return ok(null);const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src;});

async function imagen(s,d,html){
    /* El fondo es el que se ve en pantalla: arte de temporada, camuflaje o color. Sin la factura abierta, se monta aparte. */
    let aparte=null;
    if(html){aparte=document.createElement('div');aparte.style.cssText='position:fixed;left:-10000px;top:0;width:600px';aparte.innerHTML=html;document.body.append(aparte);}
    const papel=(aparte||document.querySelector('#modal-generico'))?.querySelector('.fe-paper');
    const url=papel?getComputedStyle(papel).backgroundImage.match(/^url\("(.+)"\)$/)?.[1]:null;aparte?.remove();
    const fondo=await cargar(url);
    await document.fonts.ready;
    const W=1080,M=54,X=M+52,R=W-M-52,c=document.createElement('canvas'),g=c.getContext('2d');
    const color=/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#13151C',acento=/^#[0-9a-f]{6}$/i.test(d.acento)?d.acento:'#A1A1AA';
    const letra=(px,peso=400)=>{g.font=`${peso} ${px}px "Open Sans",system-ui,sans-serif`;};
    const lineas=(t,ancho)=>{const out=[];let l='';for(const p of String(t).split(/\s+/)){const n=l?l+' '+p:p;if(l&&g.measureText(n).width>ancho){out.push(l);l=p;}else l=n;}return [...out,l];};
    letra(30,700);
    const filas=(s.detalle||[]).map(r=>({r,nombre:lineas(r.nombre,520)}));
    const aviso=s.anulada?'Factura anulada':s.demostracion?'Demostración · sin validez fiscal':'';
    const H=M+230+(aviso?60:0)+230+70+filas.reduce((n,f)=>n+f.nombre.length*40+74,0)+(envio(s)?60:0)+240+M;
    c.width=W;c.height=H;
    const pintar=(x,y,w,h)=>{
        g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle=color;g.fillRect(x,y,w,h);
        if(fondo){const a=420,b=a*(fondo.height||a)/(fondo.width||a);for(let j=0;j<H;j+=b)for(let i=0;i<W;i+=a)g.drawImage(fondo,i,j,a,b);}
        g.restore();
    };
    const escribir=(t,x,y,px,peso,tinta,al='left')=>{letra(px,peso);g.fillStyle=tinta;g.textAlign=al;g.fillText(t,x,y);};
    pintar(0,0,W,H);
    g.fillStyle='#fff';g.fillRect(M,M,W-M*2,H-M*2);
    let y=M;
    pintar(M,y,W-M*2,190);g.fillStyle='rgba(0,0,0,.45)';g.fillRect(M,y,W-M*2,190);g.fillStyle=acento;g.fillRect(M,y+190,W-M*2,6);
    let px=50;letra(px,800);while(px>26&&g.measureText(d.marca).width>540)letra(--px,800);
    escribir(d.marca,X,y+138,px,800,'#fff');escribir('Factura digital',R,y+108,32,700,'#fff','right');escribir(numero(s),R,y+146,24,400,'#fff','right');
    y+=240;
    if(aviso){escribir(aviso,W/2,y+8,26,700,'#be123c','center');y+=60;}
    const dato=(t,v,x,yy)=>{escribir(t,x,yy,21,400,'#5b616d');letra(29,700);escribir(lineas(v,400)[0],x,yy+40,29,700,'#13151c');};
    dato('FECHA DE VENTA',fechaDe(s),X,y);dato('CLIENTE',s.cliente||'Consumidor final',W/2+20,y);
    dato('MÉTODO DE PAGO',s.metodoPago||'—',X,y+104);if(s.ncf)dato('NCF',s.ncf,W/2+20,y+104);
    y+=210;
    g.fillStyle='#f3f3f4';g.fillRect(X-16,y,R-X+32,62);
    escribir('PRODUCTO',X,y+40,21,700,'#555b65');escribir('IMPORTE',R,y+40,21,700,'#555b65','right');y+=62;
    for(const {r,nombre} of filas){
        nombre.forEach((l,i)=>escribir(l,X,y+46+i*40,30,700,'#13151c'));
        escribir(dinero(r.cantidad*r.precio),R,y+46,30,700,'#13151c','right');
        y+=nombre.length*40+74;
        escribir(`${r.cantidad} × ${dinero(r.precio)}`,X,y-28,24,400,'#5b616d');g.fillStyle='#e4e4e7';g.fillRect(X-16,y-2,R-X+32,2);
    }
    if(envio(s)){escribir('Envío',X,y+44,28,400,'#13151c');escribir(dinero(envio(s)),R,y+44,28,700,'#13151c','right');y+=60;}
    y+=36;g.fillStyle=color;g.fillRect(X-16,y,R-X+32,5);
    escribir('Total',X,y+70,42,800,'#13151c');escribir(dinero(s.total),R,y+70,42,800,'#13151c','right');
    escribir('¡Gracias por su compra!',W/2,y+150,27,400,'#5b616d','center');
    const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
    return blob&&new File([blob],'Factura-'+String(s.id).replace(/[^a-z0-9_-]/gi,'')+'.png',{type:'image/png'});
}
const chat=(tel,t)=>window.open('https://wa.me/'+tel+'?text='+encodeURIComponent(t),'_blank','noopener');
function bajar(f){const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}

function montar(s,d){
    if(businessTemplate==='liquor')return;
    const barra=document.querySelector('#modal-generico .fe-invoice-tools');if(!barra||barra.querySelector('[data-wa]'))return;
    const tel=telefono(s),boton=(clave,rotulo)=>{const b=document.createElement('button');b.type='button';b.className='secondary-action';b.dataset.wa=clave;b.textContent=rotulo;barra.append(b);return b;};
    /* La imagen se prepara al abrir: el teléfono solo deja compartir en el mismo toque. */
    let archivo=null;const lista=imagen(s,d).then(f=>archivo=f).catch(()=>null);
    const comparte=f=>!!f&&!!navigator.canShare?.({files:[f]});
    const tactil=matchMedia('(pointer:coarse)').matches;
    boton('imagen','Enviar por WhatsApp').onclick=async()=>{
        if(tactil&&comparte(archivo))return navigator.share({files:[archivo],text:'Factura '+numero(s)+' · '+d.marca}).catch(e=>{if(e?.name!=='AbortError')chat(tel,texto(s,d));});
        /* En la PC WhatsApp no admite adjuntar solo: se abre el chat con el detalle y se baja la imagen. */
        chat(tel,texto(s,d));
        const f=archivo||await lista;if(f){bajar(f);showToast('La imagen de la factura quedó en tus descargas para adjuntarla.');}
    };
    if(tel&&tactil)boton('chat','Escribir a su número').onclick=()=>chat(tel,texto(s,d));
}
const adjuntable=f=>!!f&&!!navigator.canShare?.({files:[f]});
/* Comparte la imagen ya preparada (en el mismo toque). Donde no se puede adjuntar, abre el chat y baja la imagen. */
function enviar(s,d,archivo){
    if(adjuntable(archivo))return navigator.share({files:[archivo]}).catch(e=>{if(e?.name!=='AbortError')chat(telefono(s),texto(s,d));});
    chat(telefono(s),texto(s,d));
    if(archivo){bajar(archivo);showToast('La imagen de la factura quedó en tus descargas para adjuntarla.');}
}
window.FacturaWhatsApp={montar,texto,telefono,imagen,enviar};
})();
