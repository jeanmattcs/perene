import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const dir=resolve('../local-data/browser-pitch');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();
  const errors=[],api=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/'))api.push(r.url())});
  await page.goto(base+'/?view=pitch');await page.getByRole('heading',{name:/O patrim.nio continua/}).waitFor();
  assert.equal(await page.locator('.pitch-slide').count(),5);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal((await context.cookies()).length,0);assert.deepEqual(api,[]);assert.deepEqual(errors,[]);
  if(width===1440){const file=resolve(dir,'pitch.pdf');await page.pdf({path:file,format:'A4',printBackground:true});assert.equal((await readFile(file)).subarray(0,4).toString(),'%PDF');}
  await page.screenshot({path:resolve(dir,width+'.png'),fullPage:true});
  await page.getByRole('link',{name:'Abrir demonstração'}).click();await page.getByRole('heading',{name:/O patrim.nio continua/}).waitFor();
  await context.close();console.log('PASS public pitch, no session/API, viewport '+width);
 }
}finally{await browser.close()}
