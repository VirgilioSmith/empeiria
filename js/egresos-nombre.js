/* öken · En pantalla se dice «egreso» (tienda general). Solo cambia el texto visible: las categorías y
   registros guardados conservan su nombre, así los cálculos y el historial no se tocan. */
(()=>{
if(typeof businessTemplate!=='undefined'&&businessTemplate==='liquor')return;
const RE=/\bgasto(s?)\b/gi;
/* «gasto» y «egreso» comparten género: basta respetar las mayúsculas. */
const decir=t=>String(t).replace(RE,(m,s)=>(m===m.toUpperCase()?'EGRESO':m[0]==='G'?'Egreso':'egreso')+s);
const ATRIBUTOS=['placeholder','title','aria-label','label','data-label'];
const fuera=e=>!e||e.closest('script,style,textarea,[contenteditable=true]');
function texto(n){
    const p=n.parentElement;RE.lastIndex=0;if(fuera(p)||!RE.test(n.nodeValue))return;
    /* Una opción sin value usa su texto como dato: se fija antes de cambiar lo que se lee. */
    if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',p.value);
    n.nodeValue=decir(n.nodeValue);
}
function atributos(e){for(const a of ATRIBUTOS){const v=e.getAttribute(a);if(v===null)continue;const d=decir(v);if(d!==v)e.setAttribute(a,d);}}
function recorrer(raiz){
    if(raiz.nodeType===3)return texto(raiz);
    if(raiz.nodeType!==1||fuera(raiz))return;
    const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    for(let n=raiz;n;n=w.nextNode())n.nodeType===3?texto(n):atributos(n);
}
new MutationObserver(cambios=>{for(const c of cambios){
    if(c.type==='childList')c.addedNodes.forEach(recorrer);
    else if(c.type==='characterData')texto(c.target);
    else if(!fuera(c.target))atributos(c.target);
}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATRIBUTOS});
recorrer(document.body);
const preguntar=window.confirm.bind(window);window.confirm=m=>preguntar(decir(m));
window.decirEgreso=decir;
})();
