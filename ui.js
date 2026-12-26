'use strict';
document.head.insertAdjacentHTML('beforeend','<style>#flow{width:min(520px,94vw);height:auto;max-height:92vh;text-align:center;padding:24px}#flow button,#flow a{display:block;width:100%;margin:8px 0;padding:14px;border-radius:12px;font-weight:600}#flow .f{background:var(--c);color:#fff}#flow a{border:2px solid var(--c);color:var(--tx);overflow-wrap:anywhere}#flow progress{width:100%;height:22px;accent-color:var(--c)}#pct{font-size:3.5rem;font-weight:700}</style>');
document.body.insertAdjacentHTML('beforeend','<dialog id="flow"></dialog>');
const flow=$('flow');let working=false;
flow.oncancel=e=>{if(working)e.preventDefault()};
const btn=(text,fn,cls)=>{const b=document.createElement('button');b.textContent=text;b.className=cls||'';b.onclick=fn;return b};
function view(title,...nodes){const h=document.createElement('h2');h.textContent=title;flow.replaceChildren(h,...nodes);if(!flow.open)flow.showModal()}
const back=()=>btn('Elegir otro formato',chooser);
function chooser(){const p=document.createElement('p');p.textContent=$('files').textContent;
 view('¿A qué formato quieres convertir?',p,...CATS[cur][4].map(([label,fn])=>btn(label,()=>run(fn),'f')),btn('Cerrar',()=>flow.close()))}

const run1=run;
run=async fn=>{if(working)return;if(!files.length){flow.close();return run1(fn)}
 working=true;let n=0;const t=document.createElement('div'),bar=document.createElement('progress');t.id='pct';bar.max=100;
 const set=v=>{n=v;bar.value=v;t.textContent=Math.round(v)+'%'};set(0);$('out').textContent='';$('msg').textContent='';view('Convirtiendo…',t,bar);
 // Audio y video informan su avance real; en lo demás el porcentaje es aproximado
 const timer=setInterval(()=>{const m=$('msg').textContent.match(/(\d+)%/);set(m?Math.min(99,+m[1]):n+(95-n)*.04)},150);
 try{await run1(fn)}finally{clearInterval(timer);working=false}
 if($('dlg').open){flow.close();return}
 const msg=$('msg').textContent,links=[...$('out').children];
 if(msg!=='Listo.'){const p=document.createElement('p');p.textContent=msg;view('No se completó',p,back(),btn('Cerrar',()=>flow.close()));return}
 set(100);view('Conversión completa',t,bar,...links.map(a=>a.cloneNode(true)),back(),btn('Cerrar',()=>flow.close()))};
// El editor se abre encima, así que se cierra la ventana de formatos
const take1=take;take=list=>{if(working||!list.length)return;take1(list);if(!$('dlg').open)chooser()};
