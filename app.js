'use strict';
const $=id=>document.getElementById(id), N='https://cdn.jsdelivr.net/npm/';
const LIB={pdf:'pdf-lib@1.17.1/dist/pdf-lib.min.js',js:'pdfjs-dist@3.11.174/build/pdf.min.js',zip:'jszip@3.10.1/dist/jszip.min.js',
word:'mammoth@1.6.0/mammoth.browser.min.js',xl:'xlsx@0.18.5/dist/xlsx.full.min.js',ff:'@ffmpeg/ffmpeg@0.11.6/dist/ffmpeg.min.js',sz:'7z-wasm@1.1.0/7zz.umd.js'};
const loaded={};
const need=(...k)=>Promise.all(k.map(n=>loaded[n]||(loaded[n]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=N+LIB[n];s.onload=ok;s.onerror=()=>{delete loaded[n];no(Error('Sin internet para cargar el motor'))};document.head.append(s)}))));
let files=[];
const base=f=>f.name.replace(/\.[^.]+$/,'');
function save(data,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:type||'application/octet-stream'}));a.download=name;a.textContent='Descargar '+name;$('out').append(a)}
const each=async fn=>{for(const f of files)await fn(f)};

async function image(f,type){const u=URL.createObjectURL(f),i=new Image();i.src=u;await i.decode();
 const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');
 if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(i,0,0);URL.revokeObjectURL(u);
 const b=await new Promise(r=>c.toBlob(r,type,.92));if(!b||b.type!==type)throw Error('Este navegador no crea ese formato');return b}
const toImg=(type,ext)=>()=>each(async f=>save(await image(f,type),base(f)+'.'+ext,type));
const embed=async(d,f)=>d.embedJpg(await(await image(f,'image/jpeg')).arrayBuffer());
async function imgPdf(){await need('pdf');const d=await PDFLib.PDFDocument.create();
 await each(async f=>{const i=await embed(d,f);d.addPage([i.width,i.height]).drawImage(i,{x:0,y:0,width:i.width,height:i.height})});
 save(await d.save(),'imagenes.pdf','application/pdf')}
async function dni(){if(files.length!==2)throw Error('Elige 2 fotos: primero el frente y luego el reverso');
 await need('pdf');const d=await PDFLib.PDFDocument.create(),p=d.addPage([595.28,841.89]);
 for(let n=0;n<2;n++){const i=await embed(d,files[n]),s=i.scaleToFit(243,153);p.drawImage(i,{x:(595.28-s.width)/2,y:n?420:610,width:s.width,height:s.height})}
 save(await d.save(),'dni_a4.pdf','application/pdf')}

async function merge(){await need('pdf');const d=await PDFLib.PDFDocument.create();
 await each(async f=>{const s=await PDFLib.PDFDocument.load(await f.arrayBuffer());(await d.copyPages(s,s.getPageIndices())).forEach(p=>d.addPage(p))});
 save(await d.save(),'unido.pdf','application/pdf')}
async function split(){await need('pdf','zip');await each(async f=>{const s=await PDFLib.PDFDocument.load(await f.arrayBuffer()),z=new JSZip();
 for(const n of s.getPageIndices()){const d=await PDFLib.PDFDocument.create();d.addPage((await d.copyPages(s,[n]))[0]);z.file('pagina_'+(n+1)+'.pdf',await d.save())}
 save(await z.generateAsync({type:'blob'}),base(f)+'_paginas.zip')})}
async function pages(f,fn){await need('js');pdfjsLib.GlobalWorkerOptions.workerSrc=N+'pdfjs-dist@3.11.174/build/pdf.worker.min.js';
 const d=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;for(let n=1;n<=d.numPages;n++)await fn(await d.getPage(n),n)}
async function pdfImg(){await need('zip');await each(async f=>{const z=new JSZip();await pages(f,async(p,n)=>{const v=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;
 await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;z.file('pagina_'+n+'.jpg',c.toDataURL('image/jpeg',.9).split(',')[1],{base64:true})});
 save(await z.generateAsync({type:'blob'}),base(f)+'_imagenes.zip')})}
async function pdfWord(){await need('zip');const esc=s=>s.replace(/[\x00-\x08\x0B-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
 await each(async f=>{let body='';await pages(f,async p=>{let line='';for(const t of(await p.getTextContent()).items){line+=t.str;if(t.hasEOL){body+='<w:p><w:r><w:t xml:space="preserve">'+esc(line)+'</w:t></w:r></w:p>';line=''}}
 if(line)body+='<w:p><w:r><w:t>'+esc(line)+'</w:t></w:r></w:p>'});
 if(!body)throw Error('El PDF no tiene texto (parece escaneado)');const z=new JSZip(),S='http://schemas.openxmlformats.org/';
 z.file('[Content_Types].xml','<Types xmlns="'+S+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 z.file('_rels/.rels','<Relationships xmlns="'+S+'package/2006/relationships"><Relationship Id="r1" Type="'+S+'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 z.file('word/document.xml','<w:document xmlns:w="'+S+'wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>');
 save(await z.generateAsync({type:'blob'}),base(f)+'.docx')})}

async function textPdf(text,name){await need('pdf');const d=await PDFLib.PDFDocument.create(),font=await d.embedFont('Helvetica');let p,y=0;
 const put=l=>{if(y<50){p=d.addPage([595,842]);y=800}p.drawText(l,{x:45,y,size:11,font});y-=15};
 for(const par of text.replace(/\t/g,'   ').split(/\r?\n/)){let l='';for(let ch of par){try{font.encodeText(ch)}catch(e){ch='?'}
  if(font.widthOfTextAtSize(l+ch,11)>505){const k=l.lastIndexOf(' ');put(k>0?l.slice(0,k):l);l=k>0?l.slice(k+1):''}l+=ch}put(l)}
 save(await d.save(),name+'.pdf','application/pdf')}
const word=fn=>async()=>{await need('word');await each(async f=>fn(f,{arrayBuffer:await f.arrayBuffer()}))};
const sheet=fn=>async()=>{await need('xl');await each(async f=>{const csv=/\.csv$/i.test(f.name);const w=csv?XLSX.read(await f.text(),{type:'string',raw:true}):XLSX.read(await f.arrayBuffer());await fn(f,w)})};

// Un motor nuevo por archivo: reutilizarlo hace fallar la segunda conversión
const media=(ext,type,args)=>async()=>{await need('ff');await each(async f=>{
 const ff=FFmpeg.createFFmpeg({mainName:'main',corePath:N+'@ffmpeg/core-st@0.11.1/dist/ffmpeg-core.js'});await ff.load();
 ff.setProgress(({ratio})=>{if(ratio>0&&ratio<=1)$('msg').textContent='Convirtiendo '+Math.round(ratio*100)+'%'});
 const i='in.'+f.name.split('.').pop(),o='out.'+ext;ff.FS('writeFile',i,new Uint8Array(await f.arrayBuffer()));
 await ff.run('-i',i,...args,o);save(ff.FS('readFile',o),base(f)+'.'+ext,type);try{ff.exit()}catch(e){}})};
async function zip(){await need('zip');const z=new JSZip();files.forEach((f,n)=>z.file(z.file(f.name)?n+'_'+f.name:f.name,f));save(await z.generateAsync({type:'blob',compression:'DEFLATE'}),'archivos.zip')}
async function unpack(){await need('sz');await each(async f=>{const z=await SevenZip({locateFile:n=>N+'7z-wasm@1.1.0/'+n}),name='in.'+f.name.split('.').pop();
 z.FS.writeFile(name,new Uint8Array(await f.arrayBuffer()));z.callMain(['x',name,'-o/out','-y','-p-']);let total=0;
 const walk=dir=>{for(const n of z.FS.readdir(dir)){if(n==='.'||n==='..')continue;const p=dir+'/'+n;if(z.FS.isDir(z.FS.stat(p).mode))walk(p);else{save(z.FS.readFile(p),n);total++}}};
 try{walk('/out')}catch(e){}if(!total)throw Error('No se pudo abrir (dañado o con contraseña)')})}

const CATS=[
['PDF','#d9595b','Une, divide o convierte tus PDF.','.pdf',[['Unir PDF',merge],['Dividir',split],['A imágenes JPG',pdfImg],['A Word (solo texto)',pdfWord]]],
['Word','#3f73d8','Documentos .docx.','.docx',[['A PDF (solo texto)',word(async(f,b)=>textPdf((await mammoth.extractRawText(b)).value,base(f)))],['A texto',word(async(f,b)=>save((await mammoth.extractRawText(b)).value,base(f)+'.txt','text/plain'))],['A página web',word(async(f,b)=>save('<meta charset="utf-8">'+(await mammoth.convertToHtml(b)).value,base(f)+'.html','text/html'))]]],
['Excel','#27935f','Hojas de cálculo y CSV.','.xlsx,.xls,.csv,.ods',[['A CSV',sheet((f,w)=>w.SheetNames.forEach(s=>save('\ufeff'+XLSX.utils.sheet_to_csv(w.Sheets[s]),base(f)+'_'+s+'.csv','text/csv')))],['A Excel .xlsx',sheet((f,w)=>save(XLSX.write(w,{type:'array',bookType:'xlsx'}),base(f)+'.xlsx'))],['A JSON',sheet((f,w)=>save(JSON.stringify(Object.fromEntries(w.SheetNames.map(s=>[s,XLSX.utils.sheet_to_json(w.Sheets[s])])),null,1),base(f)+'.json','application/json'))]]],
['Imágenes','#c97a14','Fotos JPG, PNG, WEBP, GIF o BMP.','image/*',[['A JPG',toImg('image/jpeg','jpg')],['A PNG',toImg('image/png','png')],['A WEBP',toImg('image/webp','webp')],['A PDF',imgPdf]]],
['DNI','#8560d6','Elige 2 fotos (frente y reverso) para imprimirlas en una hoja A4.','image/*',[['Crear A4',dni]]],
['Otros','#5b6b7c','Audio, video y comprimidos.','',[['Audio a MP3',media('mp3','audio/mpeg',['-vn','-b:a','192k'])],['Video a MP4',media('mp4','video/mp4',['-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-c:a','aac'])],['Crear ZIP',zip],['Abrir RAR / 7Z / ZIP',unpack]]]];
let cur=0,busy=false;
const pt=(r,a)=>(220+r*Math.sin(a))+' '+(220-r*Math.cos(a));
$('wheel').innerHTML=CATS.map((c,n)=>{const a=n*Math.PI/3,b=a+Math.PI/3,[x,y]=pt(158,a+Math.PI/6).split(' ');
 return `<path tabindex="0" role="button" aria-label="${c[0]}" data-n="${n}" fill="${c[1]}" d="M${pt(215,a)}A215 215 0 0 1 ${pt(215,b)}L${pt(105,b)}A105 105 0 0 0 ${pt(105,a)}Z"/><text x="${x}" y="${+y+7}">${c[0]}</text>`}).join('')+
 '<circle id="drop" cx="220" cy="220" r="92"/><text class="mid" x="220" y="215">Suelta tu archivo</text><text class="mid" x="220" y="238">o toca aquí</text>';
function show(n){cur=n;const[t,color,help,accept,ops]=CATS[n];$('title').textContent=t;$('help').textContent=help;$('pick').accept=accept;
 document.documentElement.style.setProperty('--c',color);document.querySelectorAll('path').forEach((p,i)=>p.classList.toggle('on',i===n));
 $('ops').replaceChildren(...ops.map(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(fn);return b}))}
async function run(fn){if(busy)return;if(!files.length){$('pick').click();return}busy=true;$('out').textContent='';$('msg').textContent='Procesando…';
 try{await fn();$('msg').textContent='Listo.'}catch(e){$('msg').textContent='No se pudo convertir: '+(e.message||e)}busy=false}
function take(list){if(busy||!list.length)return;files=[...list];$('files').textContent=files.map(f=>f.name).join(', ');$('out').textContent='';$('msg').textContent='Ahora elige una conversión.';
 const e=files[0].name.split('.').pop().toLowerCase();const n=e==='pdf'?0:e==='docx'?1:/^(xlsx|xls|csv|ods)$/.test(e)?2:/^(jpe?g|png|webp|gif|bmp)$/.test(e)?3:5;
 if(!(n===3&&cur===4))show(n)}
$('wheel').onclick=e=>{if(e.target.id==='drop')$('pick').click();else if(e.target.dataset.n)show(+e.target.dataset.n)};
$('wheel').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.n){e.preventDefault();show(+e.target.dataset.n)}};
$('pick').onchange=e=>{take(e.target.files);e.target.value=''};
ondragover=e=>e.preventDefault();ondrop=e=>{e.preventDefault();take(e.dataTransfer.files)};
document.onpaste=e=>take(e.clipboardData.files);
$('theme').onclick=()=>document.body.parentNode.classList.toggle('dark');
let prompt_;addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e});
$('inst').onclick=()=>{if(prompt_){prompt_.prompt();prompt_=null}else $('msg').textContent='En el menú del navegador elige "Instalar app" o "Añadir a pantalla de inicio".'};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
show(0);
