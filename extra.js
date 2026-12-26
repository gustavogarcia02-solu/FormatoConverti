'use strict';
LIB.ocr='tesseract.js@5.1.1/dist/tesseract.min.js';
const PDF='application/pdf';
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const blob=(c,t,q)=>new Promise(r=>c.toBlob(r,t,q));
async function render(p,scale){const v=p.getViewport({scale}),c=canvas(v.width,v.height);await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return c}
// "1,3,5-7" -> índices desde 0, en el orden escrito
function range(text,total){const out=[];for(const part of text.split(',')){const m=part.trim().match(/^(\d+)(?:-(\d+))?$/);if(!m)throw Error('Escribe las páginas así: 1,3,5-7');
 for(let n=+m[1];n<=+(m[2]||m[1]);n++){if(n<1||n>total)throw Error('El PDF tiene '+total+' páginas');out.push(n-1)}}return out}
const editPdf=(suffix,fn)=>async()=>{await need('pdf');await each(async f=>{let d=await PDFLib.PDFDocument.load(await f.arrayBuffer());d=await fn(d)||d;save(await d.save(),base(f)+suffix+'.pdf',PDF)})};
async function pick(d,list){const n=await PDFLib.PDFDocument.create();(await n.copyPages(d,list)).forEach(p=>n.addPage(p));return n}
const ask=q=>{const a=prompt(q);if(!a)throw Error('Cancelado');return a};

async function compressPdf(){await need('pdf');await each(async f=>{const d=await PDFLib.PDFDocument.create();
 await pages(f,async p=>{const v=p.getViewport({scale:1}),c=await render(p,1.4),i=await d.embedJpg(await(await blob(c,'image/jpeg',.6)).arrayBuffer());d.addPage([v.width,v.height]).drawImage(i,{x:0,y:0,width:v.width,height:v.height})});
 const out=await d.save();if(out.length>=f.size)throw Error(f.name+' ya está optimizado');save(out,base(f)+'_comprimido.pdf',PDF)})}
async function pdfExcel(){await need('xl');await each(async f=>{const wb=XLSX.utils.book_new();await pages(f,async(p,n)=>{const rows=new Map();
 for(const t of(await p.getTextContent()).items){if(!t.str.trim())continue;const y=Math.round(t.transform[5]/4);if(!rows.has(y))rows.set(y,[]);rows.get(y).push(t)}
 const data=[...rows].sort((a,b)=>b[0]-a[0]).map(([,items])=>{const cells=[];let end=-99;for(const t of items.sort((a,b)=>a.transform[4]-b.transform[4])){const x=t.transform[4];if(x-end>8)cells.push(t.str);else cells[cells.length-1]+=' '+t.str;end=x+t.width}return cells});
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(data),'Página '+n)});save(XLSX.write(wb,{type:'array',bookType:'xlsx'}),base(f)+'.xlsx')})}
async function ocr(){await need('ocr');const w=await Tesseract.createWorker('spa');
 try{await each(async f=>{let text='';if(/\.pdf$/i.test(f.name))await pages(f,async p=>{text+=(await w.recognize(await render(p,2))).data.text+'\n'});else text=(await w.recognize(f)).data.text;save(text,base(f)+'_ocr.txt','text/plain')})}finally{await w.terminate()}}
async function compressImg(){await each(async f=>{const b=await(await image(f,'image/jpeg')).arrayBuffer(),u=await createImageBitmap(new Blob([b])),c=canvas(u.width,u.height);c.getContext('2d').drawImage(u,0,0);
 const out=await blob(c,'image/jpeg',.65);if(out.size>=f.size)throw Error(f.name+' ya está optimizada');save(out,base(f)+'_comprimida.jpg','image/jpeg')})}

// Ventana común para el editor y el lector
document.head.insertAdjacentHTML('beforeend','<style>dialog{width:min(900px,96vw);height:92vh;border:0;border-radius:16px;padding:12px;background:var(--card);color:var(--tx)}dialog[open]{display:flex;flex-direction:column;gap:8px}#bar{display:flex;flex-wrap:wrap;gap:6px}#bar button{background:var(--bg)}#view{flex:1;overflow:auto;text-align:center}#view canvas,#view img{max-width:100%}#view iframe{width:100%;height:100%;border:0;background:#fff}#ed{touch-action:none;cursor:crosshair}</style>');
document.body.insertAdjacentHTML('beforeend','<dialog id="dlg"><div id="bar"></div><div id="view"></div></dialog>');
function open_(tools){$('bar').replaceChildren(...[...tools,['Cerrar',()=>$('dlg').close()]].map(([t,fn])=>{const b=document.createElement('button');b.textContent=t;b.onclick=async()=>{try{await fn()}catch(e){alert(e.message||e)}};return b}));$('view').textContent='';if(!$('dlg').open)$('dlg').showModal()}

async function editor(){const f=files[0],img=await createImageBitmap(f);let c=canvas(img.width,img.height),sel=null,start=null;const past=[];c.getContext('2d').drawImage(img,0,0);
 const paint=()=>{c.id='ed';$('view').replaceChildren(c);c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=pos(e);snap=c.getContext('2d').getImageData(0,0,c.width,c.height);sel=null};
  c.onpointermove=e=>{if(!start)return;const p=pos(e),x=c.getContext('2d');x.putImageData(snap,0,0);sel=[Math.min(start[0],p[0]),Math.min(start[1],p[1]),Math.abs(p[0]-start[0]),Math.abs(p[1]-start[1])];x.strokeStyle='#e0245e';x.lineWidth=Math.max(2,c.width/300);x.strokeRect(...sel)};
  c.onpointerup=()=>start=null};
 let snap;const pos=e=>{const r=c.getBoundingClientRect(),k=c.width/r.width,cl=(v,m)=>Math.max(0,Math.min(m,v));return[cl((e.clientX-r.left)*k,c.width),cl((e.clientY-r.top)*k,c.height)]};
 const clean=()=>{if(sel){c.getContext('2d').putImageData(snap,0,0)}};
 const change=(w,h,draw)=>{clean();past.push(c);const n=canvas(w,h);draw(n.getContext('2d'),c,n);c=n;sel=null;paint()};
 open_([['Recortar',()=>{if(!sel||sel[2]<5||sel[3]<5)throw Error('Primero arrastra sobre la imagen para marcar el área');const s=sel;change(s[2],s[3],(x,o)=>x.drawImage(o,...s,0,0,s[2],s[3]))}],
 ['Girar',()=>change(c.height,c.width,(x,o,n)=>{x.translate(n.width,0);x.rotate(Math.PI/2);x.drawImage(o,0,0)})],
 ['Voltear',()=>change(c.width,c.height,(x,o)=>{x.scale(-1,1);x.drawImage(o,-o.width,0)})],
 ['Tamaño',()=>{const w=+ask('Ancho nuevo en píxeles (actual: '+c.width+')');if(!(w>0&&w<=8000))throw Error('Usa un número entre 1 y 8000');change(w,c.height*w/c.width,(x,o,n)=>x.drawImage(o,0,0,n.width,n.height))}],
 ['Blanco y negro',()=>change(c.width,c.height,(x,o)=>{x.drawImage(o,0,0);const d=x.getImageData(0,0,o.width,o.height),a=d.data;for(let i=0;i<a.length;i+=4)a[i]=a[i+1]=a[i+2]=.3*a[i]+.59*a[i+1]+.11*a[i+2];x.putImageData(d,0,0)})],
 ['Quitar fondo',async()=>{clean();sel=null;$('view').textContent='Quitando el fondo… la primera vez tarda porque descarga el modelo.';
  try{const m=await import(N+'@imgly/background-removal@1.4.5/+esm'),out=await(m.removeBackground||m.default)(await blob(c,'image/png')),i=await createImageBitmap(out);change(i.width,i.height,x=>x.drawImage(i,0,0))}finally{paint()}}],
 ['Deshacer',()=>{if(past.length){c=past.pop();sel=null;paint()}}],
 ...['png','jpeg'].map(t=>['Guardar '+(t==='png'?'PNG':'JPG'),async()=>{clean();sel=null;const o=canvas(c.width,c.height),x=o.getContext('2d');if(t==='jpeg'){x.fillStyle='#fff';x.fillRect(0,0,o.width,o.height)}x.drawImage(c,0,0);
  $('out').textContent='';save(await blob(o,'image/'+t,.92),base(f)+'_editada.'+(t==='png'?'png':'jpg'),'image/'+t);$('dlg').close()}])]);
 paint()}

async function reader(f){open_([]);const v=$('view'),ext=f.name.split('.').pop().toLowerCase();v.textContent='Abriendo…';
 const frame=html=>{const i=document.createElement('iframe');i.sandbox='';i.srcdoc='<meta charset="utf-8"><style>body{font:16px sans-serif;padding:12px}td{border:1px solid #ccc;padding:4px}img{max-width:100%}</style>'+html;v.replaceChildren(i)};
 try{if(ext==='pdf'){v.textContent='';await pages(f,async p=>{if($('dlg').open)v.append(await render(p,1.3))})}
 else if(ext==='docx'){await need('word');frame((await mammoth.convertToHtml({arrayBuffer:await f.arrayBuffer()})).value)}
 else if(/^(xlsx|xls|ods|csv)$/.test(ext)){await need('xl');const w=ext==='csv'?XLSX.read(await f.text(),{type:'string',raw:true}):XLSX.read(await f.arrayBuffer());frame(w.SheetNames.map(s=>XLSX.utils.sheet_to_html(w.Sheets[s])).join('<hr>'))}
 else if(f.type.startsWith('image/')){const i=new Image();i.src=URL.createObjectURL(f);v.replaceChildren(i)}
 else if(/^(txt|md|json|xml|srt|log|html)$/.test(ext))frame('<pre style="white-space:pre-wrap">'+(await f.text()).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</pre>');
 else v.textContent='El lector todavía no abre archivos .'+ext}catch(e){v.textContent='No se pudo abrir: '+e.message}}
const read=document.createElement('button');read.textContent='Leer documento';
read.onclick=()=>{const i=document.createElement('input');i.type='file';i.onchange=()=>reader(i.files[0]);i.click()};$('inst').before(read);

CATS[0][4].push(['Comprimir (queda como imagen)',compressPdf],['A Excel',pdfExcel],['Leer escaneado (OCR)',ocr],
 ['Girar 90°',editPdf('_girado',d=>{d.getPages().forEach(p=>p.setRotation(PDFLib.degrees((p.getRotation().angle+90)%360)))})],
 ['Extraer u ordenar páginas',editPdf('_paginas',d=>pick(d,range(ask('Páginas en el orden que quieras, ej: 3,1,5-7'),d.getPageCount())))],
 ['Borrar páginas',editPdf('_recortado',d=>{const del=range(ask('Páginas a borrar, ej: 2,4-5'),d.getPageCount()),keep=d.getPageIndices().filter(n=>!del.includes(n));if(!keep.length)throw Error('No quedaría ninguna página');return pick(d,keep)})],
 ['Numerar',editPdf('_numerado',d=>{d.getPages().forEach((p,n)=>p.drawText(String(n+1),{x:p.getWidth()/2,y:20,size:11}))})],
 ['Marca de agua',editPdf('_marca',d=>{const t=ask('Texto de la marca de agua');d.getPages().forEach(p=>p.drawText(t,{x:p.getWidth()*.15,y:p.getHeight()*.3,size:48,opacity:.25,rotate:PDFLib.degrees(45)}))})],
 ['Fotos a PDF',async()=>{if(!files.every(f=>f.type.startsWith('image/')))throw Error('Elige solo fotos');await imgPdf()}]);
CATS[3][4].unshift(['Editar: recortar, girar, quitar fondo',editor]);
CATS[3][4].push(['Comprimir',compressImg],['Sacar texto (OCR)',ocr]);

// Avisa si el archivo no corresponde a la categoría
const run0=run;
run=async fn=>{const a=$('pick').accept;if(files.length&&a){const ok=f=>a==='image/*'?f.type.startsWith('image/'):a.split(',').some(x=>f.name.toLowerCase().endsWith(x));
 const mixed=cur===0&&files.every(f=>f.type.startsWith('image/'));if(!mixed&&!files.every(ok)){$('msg').textContent='Ese archivo no sirve aquí. Toca el centro y elige uno de '+CATS[cur][0]+'.';return}}await run0(fn)};
show(cur);
