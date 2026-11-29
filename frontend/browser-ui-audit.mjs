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
 await page.goto(base+'/');await page.getByRole('heading',{name:'Planeje hoje. Proteja quem você ama.'}).waitFor();await scan('home');await scan('home',320);
 await page.goto(base+'/?view=verify');await scan('verify-empty',320);
 for(const [variant,title,width] of [['original','Documento íntegro',320],['altered','Documento diferente do original',1440]]){
  const pdf=await ctx.request.get(base+'/api/v1/verification/sample/'+variant);
  assert.equal(pdf.status(),200);
  await page.locator('input[type=file]').setInputFiles({name:'perene-'+variant+'-9e6dc404-5a7d-4e0d-a632-6f6db5881a71.pdf',mimeType:'application/pdf',buffer:await pdf.body()});
  await page.getByRole('button',{name:'Verificar documento',exact:true}).click();
  await page.getByRole('heading',{name:title,exact:true}).waitFor();await scan('verify-'+variant,width);
 }
 await page.goto(base+'/?view=succession');await page.getByRole('heading',{name:'Nenhum processo aberto'}).waitFor();await scan('no-session',320);
 await page.goto(base+'/?view=registry&fresh=1');await page.getByRole('button',{name:/Fam.lia Almeida/}).click();await page.getByRole('button',{name:'Publicar nova versão'}).waitFor();await scan('registry-draft',320);
 await page.getByRole('button',{name:'Publicar nova versão'}).click();await page.getByText(/Instru..o 1 publicada/).waitFor();await scan('registry-published');
 await page.getByRole('navigation',{name:'Seções do registro'}).getByRole('button',{name:/Documentos/}).click();await page.getByRole('link',{name:/Abrir comprovante/}).first().click();await page.getByRole('heading',{name:/Termo de instru/}).waitFor();await scan('act',320);
 await page.goto(base+'/?view=succession');
 const quiet=()=>page.locator('#process-content[aria-busy="false"]').waitFor();
 await quiet();
 const nav=page.getByRole('navigation',{name:'Seções do processo'});
 const role=async(name)=>{const c=await ctx.request.get(base+'/api/v1/demo/context').then(r=>r.json());await page.getByRole('button',{name:'Trocar personagem'}).click();await page.locator('select').selectOption(c.actors.find(a=>a.role===name).id);await page.getByRole('button',{name:'Confirmar personagem'}).click();await quiet();};
 await page.getByRole('button',{name:'Ativar orientação'}).first().click();await scan('guided-overview',320);
 await role('ADVISOR');await nav.getByRole('button',{name:/^Pessoas/}).click();await page.getByRole('button',{name:'Comunicar evento fictício'}).click();await quiet();
 await nav.getByRole('button',{name:/^Documentos/}).click();await page.getByRole('button',{name:'Enviar comprovante fictício'}).click();await quiet();
 await role('OPERATOR');await scan('operator-overview',320);
 for(const [name,section] of [['people','Pessoas'],['review','Análise do caso'],['receiving','Recebimento'],['history','Histórico']]){
  await nav.getByRole('button',{name:new RegExp('^'+section)}).click();await scan('operator-'+name,320);
 }
 await nav.getByRole('button',{name:/^Documentos/}).click();await page.getByText('O que revisar',{exact:true}).first().click();await page.getByText(/Assinatura e digest conferidos/).waitFor();await scan('operator-document',320);
 await page.getByRole('button',{name:'Conferir PDF registrado'}).click();await page.getByRole('status').getByText('Documento íntegro, aguardando revisão',{exact:true}).waitFor();await scan('operator-document-check',320);
 await nav.getByRole('button',{name:/^Histórico/}).click();await page.getByRole('heading',{name:'Dossiê sucessório'}).waitFor();await page.getByRole('heading',{name:'3. Conferência dos documentos'}).waitFor();await scan('dossier',320);
 await page.getByRole('link',{name:'Conferir documento',exact:true}).first().click();
 await page.getByText(/Assinatura e digest conferidos/).waitFor();
 assert.ok(new URL(page.url()).searchParams.get('document'));
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Aprovar',exact:true}).click();await quiet();
 await page.getByText(/Revisão registrada em/).waitFor();
 await page.getByRole('button',{name:'Conferir PDF registrado'}).click();await page.getByRole('status').getByText('Documento íntegro, revisão registrada',{exact:true}).waitFor();await scan('approved-document',320);
 await page.getByRole('button',{name:'Trocar personagem'}).click();await scan('role-switch',320);
 await page.goto(base+'/?view=evidence');await page.getByRole('main').waitFor();await scan('evidence',320);
 assert.deepEqual(errors,[]); assert.equal(results.filter(r=>r.overflow||r.violations.length).length,0,"Review axe-results.json");
} finally {await writeFile(resolve(dir,'axe-results.json'),JSON.stringify(results,null,2));await browser.close()}
