'use strict';
Object.assign(LIB,{docx:'docx-preview@0.3.3/dist/docx-preview.min.js',dxf:'dxf@5.2.0/dist/dxf.js'});
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
// Vista previa sin scripts; el navegador la guarda como PDF desde Imprimir
function preview(html){const i=document.createElement('iframe');i.sandbox='allow-same-origin allow-modals';i.srcdoc='<meta charset="utf-8"><style>body{font:13px sans-serif;margin:0}table{border-collapse:collapse;page-break-after:always}td{border:1px solid #999;padding:3px}svg{width:100%;height:auto;max-height:95vh}.docx-wrapper{background:#fff!important;padding:0!important}.docx-wrapper>section{box-shadow:none!important;margin:0!important}@page{margin:10mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>'+html;
 open_([['Guardar como PDF (elige "Guardar como PDF")',()=>i.contentWindow.print()]]);$('view').append(i)}
async function wordPdf(){await need('zip');await need('docx');const box=document.createElement('div'),styles=document.createElement('div');
 await docx.renderAsync(await files[0].arrayBuffer(),box,styles,{useBase64URL:true});preview(styles.innerHTML+box.innerHTML)}
async function excelPdf(){await need('xl');const f=files[0],w=/\.csv$/i.test(f.name)?XLSX.read(await f.text(),{type:'string',raw:true}):XLSX.read(await f.arrayBuffer());
 preview(w.SheetNames.map(s=>'<h3>'+esc(s)+'</h3>'+XLSX.utils.sheet_to_html(w.Sheets[s])).join(''))}
async function svgOf(f){if(!/\.dxf$/i.test(f.name))throw Error('Elige un archivo .dxf (en AutoCAD: Guardar como DXF)');await need('dxf');return new dxf.Helper(await f.text()).toSVG()}
const dxfSvg=()=>each(async f=>save(await svgOf(f),base(f)+'.svg','image/svg+xml'));
const dxfPdf=async()=>preview(await svgOf(files[0]));
async function pptText(){await need('zip');await each(async f=>{const z=await JSZip.loadAsync(await f.arrayBuffer()),num=n=>+n.match(/\d+/)[0];
 const names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>num(a)-num(b));if(!names.length)throw Error('Elige un archivo .pptx');
 let out='';for(const n of names){const x=new DOMParser().parseFromString(await z.file(n).async('string'),'text/xml');out+='--- Diapositiva '+num(n)+' ---\n'+[...x.getElementsByTagName('a:p')].map(p=>p.textContent).filter(Boolean).join('\n')+'\n\n'}
 save(out,base(f)+'.txt','text/plain')})}

CATS[1][4].unshift(['A PDF (con diseño)',wordPdf]);CATS[2][4].unshift(['A PDF',excelPdf]);
CATS[5][2]='Audio, video, AutoCAD (DXF), PowerPoint y comprimidos.';
CATS[5][4].push(['DXF a PDF',dxfPdf],['DXF a SVG',dxfSvg],['PowerPoint a texto',pptText]);

const header=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{try{await fn()}catch(e){$('msg').textContent=e.message}};$('inst').before(b)};
const askUrl=q=>{let u=(prompt(q)||'').trim();if(!u)throw Error('Cancelado');if(!/^https?:\/\//i.test(u))u='https://'+u;return new URL(u)};
header('Web a PDF',async()=>{const u=askUrl('Pega el enlace de la página');$('msg').textContent='Creando PDF de la página…';$('out').textContent='';
 const r=await fetch('api/web2pdf?url='+encodeURIComponent(u.href));
 if(!r.ok||!(r.headers.get('content-type')||'').includes('pdf'))throw Error('No se pudo. Esta función solo trabaja con la app publicada en Vercel.');
 save(await r.blob(),u.hostname+'.pdf','application/pdf');$('msg').textContent='Listo.'});
header('Abrir enlace',async()=>{const u=askUrl('Enlace directo a un archivo (termina en .mp4, .pdf, .jpg…)');$('msg').textContent='Descargando…';
 const r=await fetch(u.href).catch(()=>null);if(!r||!r.ok||(r.headers.get('content-type')||'').includes('text/html'))throw Error('Ese enlace no es un archivo directo o el sitio no permite descargarlo.');
 const b=await r.blob();take([new File([b],decodeURIComponent(u.pathname.split('/').pop())||'archivo',{type:b.type})])});

// Resalta el círculo mientras se arrastra un archivo
addEventListener('dragover',()=>$('drop').style.strokeWidth=8);
for(const t of['drop','dragend','dragleave'])addEventListener(t,()=>$('drop').style.strokeWidth=1);
const take0=take;take=list=>{take0(list);if(/\.(dxf|pptx)$/i.test(files[0]?.name||''))show(5)};
show(cur);
