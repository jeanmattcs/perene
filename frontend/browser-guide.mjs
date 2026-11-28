import {chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';import {resolve} from 'node:path';
const mode=process.argv[2]??'A',base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const dir=resolve('../local-data/browser-guide');await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const context=await browser.newContext({viewport:mode==='A'?{width:1440,height:900}:{width:390,height:844},isMobile:mode==='B',hasTouch:mode==='B'});
const page=await context.newPage(),errors=[],http=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/api/v1/'))http.push({status:r.status(),url:r.url()})});
const visible=async s=>page.getByText(s,{exact:false}).first().waitFor({state:'visible',timeout:20000});
const shot=async s=>page.screenshot({path:resolve(dir,mode+'-'+s+'.png'),fullPage:true});
const start=Date.now();
try{
 await page.goto(base+'/?view=demo');await visible('O patrimônio continua.');await shot('01-entry');
 await page.getByRole('button',{name:mode==='A'?'Preparar família Almeida':'Preparar família Duarte'}).click();
 await page.getByRole('link',{name:'Abrir cenário preparado'}).waitFor({timeout:60000});
 const preparedMs=Date.now()-start;await shot('02-prepared');
 await page.getByRole('link',{name:'Abrir cenário preparado'}).click();await page.getByRole('button',{name:'Trocar personagem'}).waitFor();
 const initial=await context.request.get(base+'/api/v1/demo/context');const actors=(await initial.json()).actors;
 const tab=async name=>page.getByRole('navigation',{name:'Seções do processo'}).getByRole('button',{name:new RegExp('^'+name)}).click();
 const select=async actor=>{await page.getByRole('button',{name:'Trocar personagem'}).click();await page.locator('select').selectOption(actor.id);await page.getByRole('button',{name:'Confirmar personagem'}).click();await visible('Perfil alterado.')};
 if(mode==='A'){
  await page.getByRole('button',{name:'Autorizar esta cotação'}).first().waitFor({timeout:20000});
  assert.equal(await page.getByRole('button',{name:'Autorizar esta cotação'}).count(),2);
  await shot('03-financial');
  for(const [person,receipt] of [['Clara','Comprovante de Portabilidade'],['Miguel','Comprovante de Resgate']]){
   const row=page.locator('.settlement .history').filter({hasText:person});await row.getByRole('button',{name:'Autorizar esta cotação'}).click();await visible('Autorização financeira registrada.');
   await select(actors.find(a=>a.name.startsWith(person)));await tab('Recebimento');await page.getByRole('button',{name:'Confirmar e executar simulação'}).click();await visible(receipt);await shot(person);
   if(person==='Clara'){await select(actors.find(a=>a.role==='FINANCIAL_AUTHORIZER'));await tab('Recebimento');}
  }
  await select(actors.find(a=>a.role==='HOLDER'));await page.getByRole('heading',{name:'Recebimento concluído',exact:true}).waitFor();await page.getByRole('heading',{name:'O que foi recebido'}).waitFor();await shot('06-overview-complete');await page.getByRole('button',{name:'Ver comprovantes',exact:false}).click();await page.getByRole('heading',{name:'Histórico e comprovantes'}).waitFor();await page.getByRole('link',{name:'Registro patrimonial'}).click();
  await page.getByRole('navigation',{name:'Seções do registro'}).getByRole('button',{name:/Histórico/}).click();await page.getByText('Ver quem fez o quê e quando',{exact:true}).click();await visible('Cotação autorizada');await visible('Saída simulada executada');await shot('05-audit');
 }else{
  await visible('Recebimento direto vedado');await visible('Conta supervisionada');await shot('03-opinions');
  await select(actors.find(a=>a.role==='HOLDER'));await tab('Recebimento');await page.getByRole('button',{name:'Abrir contestação'}).click();await visible('Caso bloqueado por contestação.');await tab('Visão geral');await page.getByRole('heading',{name:'O processo está em revisão'}).waitFor();await shot('04-dispute');
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);assert.equal(http.filter(x=>x.status>=400).length,0,JSON.stringify(http.filter(x=>x.status>=400)));
 console.log(JSON.stringify({mode,preparedMs,totalMs:Date.now()-start,apiResponses:http.length,errors:0,rateLimit:0,fullBrowser:true}));
}catch(e){await shot('failure');console.error((await page.locator('body').innerText()).slice(-4000));throw e}finally{await browser.close()}
