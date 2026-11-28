import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const dir=resolve('../local-data/ui-audit');await mkdir(dir,{recursive:true});
const results=[];
try{
 const ctx=await browser.newContext({bypassCSP:true,viewport:{width:1440,height:900}});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const scan=async(name,width=1440)=>{
  await page.setViewportSize({width,height:900});
  await page.addScriptTag({path:resolve('node_modules/axe-core/axe.min.js')});
  const a=await page.evaluate(async()=>await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  const v=a.violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
  results.push({name,width,overflow,violations:v,incomplete:a.incomplete.map(x=>x.id)});
  console.log(JSON.stringify({name,width,overflow,violations:v.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))}));
  await page.screenshot({path:resolve(dir,name+'-'+width+'.png'),fullPage:true});
 };
 await page.goto(base+'/');await page.getByRole('heading',{name:'Cartório digital Perene'}).waitFor();await scan('home');await scan('home',320);
 await page.goto(base+'/?view=verify');await page.getByRole('button',{name:'Verificar documento original'}).click();await page.getByText('Integridade confirmada no navegador.').waitFor();await scan('verify-valid',320);
 await page.getByRole('button',{name:'Verificar documento adulterado'}).click();await page.getByText(/Adultera.*detectada/).waitFor();await scan('verify-invalid');
 await page.goto(base+'/?view=succession');await page.getByRole('heading',{name:'Nenhum processo aberto'}).waitFor();await scan('no-session',320);
 await page.goto(base+'/?view=registry&fresh=1');await page.getByRole('button',{name:/Fam.lia Almeida/}).click();await page.getByRole('button',{name:'Publicar nova versão'}).waitFor();await scan('registry-draft',320);
 await page.getByRole('button',{name:'Publicar nova versão'}).click();await page.getByText(/Instru..o 1 publicada/).waitFor();await scan('registry-published');
 await page.getByRole('navigation',{name:'Seções do registro'}).getByRole('button',{name:/Documentos/}).click();await page.getByRole('link',{name:/Abrir comprovante/}).first().click();await page.getByRole('heading',{name:/Termo de instru/}).waitFor();await scan('act',320);
 await page.goto(base+'/');await page.getByRole('button',{name:'Preparar família Almeida'}).click();await page.getByRole('link',{name:'Abrir cenário preparado'}).click();await page.getByRole('button',{name:'Autorizar esta cotação'}).first().waitFor();await scan('receiving',320);
 const nav=page.getByRole('navigation',{name:'Seções do processo'});
 for(const [name,section] of [['overview','Visão geral'],['people','Pessoas'],['documents','Documentos'],['review','Análise do caso'],['history','Histórico']]){
  await nav.getByRole('button',{name:new RegExp('^'+section)}).click();await scan('financial-'+name,320);
 }
 await page.getByRole('button',{name:'Trocar personagem'}).click();await scan('role-switch',320);
 const actors=await ctx.request.get(base+'/api/v1/demo/context').then(r=>r.json());
 await page.locator('select').selectOption(actors.actors.find(a=>a.role==='OPERATOR').id);await page.getByRole('button',{name:'Confirmar personagem'}).click();await page.getByText('Perfil alterado.').waitFor();await scan('operator-overview');
 await nav.getByRole('button',{name:/^Documentos/}).click();await page.getByText('O que revisar',{exact:true}).first().click();await scan('operator-document',320);
 await page.goto(base+'/?view=evidence');await page.getByRole('main').waitFor();await scan('evidence',320);
 assert.deepEqual(errors,[]); assert.equal(results.filter(r=>r.overflow||r.violations.length).length,0,"Review axe-results.json");
} finally {await writeFile(resolve(dir,'axe-results.json'),JSON.stringify(results,null,2));await browser.close()}
