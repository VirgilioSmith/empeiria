/* öken · Facturación (negocio principal): menos ruido, cantidad escrita en la orden y tarjetas que marcan lo que llevas. */
(()=>{
  const principal=()=>businessTemplate!=='liquor';
  const corto=id=>String(id).length>16?'N.º '+String(id).slice(-6).toUpperCase():String(id);
  window.numeroFactura=id=>principal()?corto(id):String(id);
  addEventListener('load',()=>{
    const panel=$id('pos-producto-panel'),orden=$id('cart-items-container');if(!panel||!orden)return;

    /* Cantidad, precio y «Añadir» solo aparecen cuando hay un producto elegido en la lista o el buscador. */
    const actualizar=posUpdateProduct;
    posUpdateProduct=function(){const r=actualizar.apply(this,arguments);panel.classList.toggle('pos-sin-producto',principal()&&!prodPorId($id('vent-producto').value));return r;};

    const resultados=posRenderProductResults;
    posRenderProductResults=function(){
      const r=resultados.apply(this,arguments);
      if(principal())for(const b of $id('pos-product-results').querySelectorAll('[data-pos-product]')){
        const n=sumBy(carritoPOS.filter(l=>l.productoId===b.dataset.posProduct),l=>l.cantidad);
        if(n){b.dataset.enOrden=n;b.insertAdjacentHTML('afterbegin',`<em class="pos-en-orden" aria-label="${n} en la orden">${n}</em>`);}
      }
      return r;
    };

    const pintar=renderCartPOS;
    renderCartPOS=function(){
      const r=pintar.apply(this,arguments);
      if(principal())orden.querySelectorAll('.pos-cart-stepper>strong').forEach((s,i)=>{
        const it=carritoPOS[i],inp=document.createElement('input');
        inp.type='number';inp.min='1';inp.step='1';inp.inputMode='numeric';inp.value=it.cantidad;inp.dataset.posCant=i;inp.setAttribute('aria-label','Cantidad de '+it.nombre);
        s.replaceWith(inp);
      });
      return r;
    };
    const tope=it=>posRestante(it.productoId)+it.cantidad;
    /* Mientras escribes se actualizan importe y total; al salir del campo se redibuja la orden. */
    orden.addEventListener('input',e=>{
      const c=e.target.closest('[data-pos-cant]');if(!c)return;
      const it=carritoPOS[c.dataset.posCant],n=Number(c.value);
      if(!it||!Number.isInteger(n)||n<1||n>tope(it))return;
      it.cantidad=n;orden.querySelector(`[data-pos-importe="${c.dataset.posCant}"]`).textContent=rd(n*it.precio);
      posTotalOrden();posUpdateCheckout();
    });
    orden.addEventListener('change',e=>{
      const c=e.target.closest('[data-pos-cant]'),it=c&&carritoPOS[c.dataset.posCant];if(!it)return;
      const n=Number(c.value);
      if(Number.isInteger(n)&&n>tope(it)){it.cantidad=tope(it);showToast('Solo hay '+it.cantidad+' disponibles.','error');}
      /* Se espera a que el clic que sacó el foco llegue a su botón antes de redibujar. */
      setTimeout(renderCartPOS,120);
    });
    orden.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-pos-cant]')){e.preventDefault();e.target.blur();}});
    orden.addEventListener('focusin',e=>{if(e.target.matches('[data-pos-cant],[data-pos-precio]'))e.target.select();});

    /* Historial: número corto; el código completo queda al pasar el cursor y la búsqueda lo sigue encontrando. */
    const historial=renderVentas;
    renderVentas=function(){
      const r=historial.apply(this,arguments);
      if(principal())for(const p of document.querySelectorAll('#ventas-body tr>td:first-child>p:first-child')){
        const id=p.textContent;if(id.length>16&&!p.title){p.title=id;p.textContent=corto(id);}
      }
      return r;
    };
    if(principal()){posUpdateProduct();renderCartPOS();}
  });
})();
