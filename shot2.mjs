import puppeteer from 'puppeteer-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root='/downloads/autopsy/unmask';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,s)=>{let p=q.url.split('?')[0]; if(p==='/')p='/index.html'; const f=path.join(root,p); if(!f.startsWith(root)||!fs.existsSync(f)){s.writeHead(404);return s.end();} s.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'}); s.end(fs.readFileSync(f));}).listen(8767);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
const S='/downloads/autopsy/shots/'; const w=ms=>new Promise(r=>setTimeout(r,ms));
const pg=await b.newPage(); await pg.setViewport({width:1440,height:900});
await pg.goto('http://localhost:8767/'); await w(500);
for (const st of ['idle','scanning','suspicious','scam','safe']) {
  await pg.evaluate(s=>document.dispatchEvent(new CustomEvent('unmask:state',{detail:{state:s}})),st); await w(700);
  const el=await pg.$('#panel-analyze .mascot-slot'); await el.screenshot({path:S+`m-${st}.png`});
}
await pg.click('#samples .chip'); await pg.waitForSelector('.verdict'); await w(1800); await pg.evaluate(()=>window.scrollTo(0,300)); await w(300); await pg.screenshot({path:S+'p-scamtop.png'});
const m=await b.newPage(); await m.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2}); await m.goto('http://localhost:8767/'); await w(800); await m.screenshot({path:S+'p-mobile.png'});
await b.close(); srv.close();
