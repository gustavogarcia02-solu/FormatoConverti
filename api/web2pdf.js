const chromium=require('@sparticuz/chromium'),puppeteer=require('puppeteer-core'),dns=require('dns').promises,net=require('net');
// Bloquea direcciones internas para que nadie use el servidor contra redes privadas
const priv=ip=>net.isIPv4(ip)?/^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(ip+'.'):!/^[23]/.test(ip);
async function allowed(url){const u=new URL(url);if(u.protocol==='data:'||u.protocol==='blob:')return true;if(!/^https?:$/.test(u.protocol))return false;
 const a=await dns.lookup(u.hostname.replace(/^\[|\]$/g,''),{all:true});return a.every(x=>!priv(x.address))}
module.exports=async(req,res)=>{let browser;try{const url=String(req.query.url||'');if(!await allowed(url))return res.status(400).send('Enlace no permitido');
 browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
 const page=await browser.newPage();await page.setRequestInterception(true);
 page.on('request',async r=>{try{(await allowed(r.url()))?r.continue():r.abort()}catch(e){r.abort()}});
 await page.setViewport({width:1280,height:900});await page.goto(url,{waitUntil:'networkidle2',timeout:40000});
 // Recorre la página para que aparezcan las animaciones e imágenes diferidas
 await page.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight&&y<30000;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}scrollTo(0,0)});
 await new Promise(r=>setTimeout(r,1000));await page.emulateMediaType('screen');
 const pdf=await page.pdf({format:'A4',printBackground:true,scale:.6});res.setHeader('Content-Type','application/pdf');res.end(Buffer.from(pdf));
}catch(e){res.status(500).send('No se pudo convertir la página')}finally{if(browser)await browser.close()}};
module.exports.config={maxDuration:60};
