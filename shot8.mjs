import puppeteer from 'puppeteer-core';
const B='https://unmask-shield.pages.dev/'; const S='/downloads/autopsy/shots/'; const w=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
const pg=await b.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(String(e)));
await pg.setViewport({width:1440,height:900}); await pg.goto(B,{waitUntil:'networkidle0'}); await w(600);
await pg.screenshot({path:S+'live7-home.png'});
for (const st of ['idle','scanning','suspicious','scam','safe']) { await pg.evaluate(s=>document.dispatchEvent(new CustomEvent('unmask:state',{detail:{state:s}})),st); await w(600); await (await pg.$('#panel-analyze .mascot-slot')).screenshot({path:S+`s-${st}.png`}); }
await pg.evaluate(()=>document.querySelector('details.samplefold').open=true);
await pg.click('#samples .chip'); await pg.waitForSelector('.verdict'); await w(2200); await pg.evaluate(()=>window.scrollTo(0,0)); await w(300); await pg.screenshot({path:S+'live7-result.png'});
await pg.click('#tab-upi'); await w(300); await pg.screenshot({path:S+'live7-upi.png'});
const m=await b.newPage(); await m.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2}); await m.goto(B,{waitUntil:'networkidle0'}); await w(600); await m.screenshot({path:S+'live7-mobile.png'});
console.log('errs',errs); await b.close();
