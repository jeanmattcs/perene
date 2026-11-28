import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
try{
 for(const width of [320,375,768,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage();
  const errors=[],api=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/api/'))api.push(r.url())});
  await page.goto(base+'/?view=evidence');
  await page.getByRole('heading',{name:'Decisões que podem ser verificadas.'}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'A');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Experimentar as jornadas');
  await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:/Cartório digital Perene/}).waitFor();
  await page.getByRole('link',{name:'Consultar evidências e limites'}).click();
  await page.getByRole('heading',{name:'Decisões que podem ser verificadas.'}).waitFor();
  assert.equal(api.length,0);assert.deepEqual(errors,[]);
  assert.equal(await context.cookies().then(x=>x.length),0);
  await context.close();
  console.log('PASS anonymous evidence, keyboard navigation, no API/session, viewport '+width);
 }
}finally{await browser.close()}
