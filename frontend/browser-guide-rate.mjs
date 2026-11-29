import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
try{
 const page=await browser.newPage();
 let attempts=0;
 await page.route('**/api/v1/demo/sessions',async route=>{
  if(++attempts===1)await route.fulfill({status:429,contentType:'application/json',headers:{'Retry-After':'2'},body:JSON.stringify({code:'RATE_LIMITED',message:'Limite temporario'})});
  else await route.continue();
 });
 await page.goto(base+'/');
 const start=page.getByRole('button',{name:'Iniciar com orientação',exact:true}).first();
 await start.click();await page.getByText(/Nova tentativa dispon.vel em/).waitFor();assert.equal(await start.isDisabled(),true);
 assert.equal(attempts,1);
 await start.click({timeout:10000});await page.getByRole('button',{name:'Publicar nova versão'}).waitFor();
 assert.equal(attempts,2);
 assert.equal(await page.getByRole('region',{name:'Orientação da demonstração'}).count(),1);
 console.log('PASS 429 creation cooldown and manual retry into unchanged registry');
}finally{await browser.close();}
