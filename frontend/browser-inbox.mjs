import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const dir=resolve('../local-data/browser-inbox');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PERENE_CHROMIUM});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await context.newPage(),errors=[],http=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.url().includes('/api/v1/'))http.push(r.status())});
const base=process.env.PERENE_BROWSER_BASE??'http://127.0.0.1:5080';
const visible=async s=>page.getByText(s,{exact:false}).first().waitFor({state:'visible',timeout:15000});
const shot=async s=>page.screenshot({path:resolve(dir,s+'.png'),fullPage:true});
const role=async s=>{
 const options=await page.locator('select option').allTextContents();
 const idx=options.findIndex(x=>x.includes(s));assert.ok(idx>=0,options);
 await page.locator('select').selectOption({index:idx});
 await visible('Perfil alterado.');
};
try{
 await page.goto(base+'/?view=registry&fresh=1');
 await page.getByRole('button',{name:/Família Almeida/}).click();
 await page.getByRole('button',{name:'Publicar nova versão'}).click();
 await visible('Instrução 1 publicada.');
 await page.getByRole('link',{name:'Acompanhar sucessão'}).click();
 await page.locator('select').waitFor();
 await role('Assessor');await page.getByRole('button',{name:'Comunicar evento fictício'}).click();await visible('Evento comunicado.');
 await page.getByRole('button',{name:'Enviar prova incompleta'}).click();await visible('Evidência enviada para revisão.');
 await role('Operador documental');await visible('Comprovante fictício incompleto');
 const card=page.locator('aside .history').filter({hasText:'Comprovante fictício incompleto'});
 assert.equal(await card.getByRole('button',{name:'Aprovar',exact:true}).isDisabled(),true);
 await card.getByText('O que revisar',{exact:true}).click();await visible('A evidência não pode ser aprovada.');
 await shot('01-review-incomplete');
 await card.getByRole('button',{name:'Rejeitar',exact:true}).click();await visible('Evidência rejeitada.');
 await role('Assessor');await page.getByRole('button',{name:'Enviar comprovante fictício',exact:true}).click();await visible('Evidência enviada para revisão.');
 await role('Operador documental');const complete=page.locator('aside .history').filter({hasText:'Comprovante fictício completo'}); await complete.getByText('O que revisar',{exact:true}).click(); await complete.getByText('Assinatura e digest conferidos no navegador.').waitFor(); await complete.getByRole('checkbox').check(); await complete.getByRole('button',{name:'Aprovar',exact:true}).click();await visible('Evidência aprovada.');
 await page.locator('.history').filter({has:page.getByText('Clara Almeida',{exact:true})}).getByRole('button',{name:'Enviar convite'}).click();
 await visible('Convite entregue à caixa fictícia');
 await role('Clara Almeida');
 await visible('Comunicação sucessória da instituição fictícia');
 await visible('Antes de revelar o patrimônio');
 assert.equal(await page.getByText(/Reserva:.*cotas fictícias/).count(),0);
 await shot('02-private-inbox');
 await page.getByRole('button',{name:'Aceitar convite'}).click();await visible('Reivindicação iniciada.');
 await page.getByRole('button',{name:'Enviar identidade fictícia'}).click();await visible('Evidência enviada para revisão.');
 await page.getByRole('button',{name:'Enviar documento fictício'}).click();await visible('Evidência enviada para revisão.');
 await role('Operador documental');
 for(const kind of ['Prova de identidade','Documento complementar']){
  const proof=page.locator('aside .history').filter({hasText:kind});
  await proof.getByText('O que revisar',{exact:true}).click(); await proof.getByText('Assinatura e digest conferidos no navegador.').waitFor(); await proof.getByRole('checkbox').check(); await proof.getByRole('button',{name:'Aprovar',exact:true}).click();await visible('Evidência aprovada.');
 }
 await role('Clara Almeida');await visible('Identidade verificada');await visible('Reserva:');
 await shot('03-verified');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);assert.equal(http.filter(s=>s>=400).length,0,http);
 console.log(JSON.stringify({test:'private-inbox-and-review',uiOnly:true,apiResponses:http.length,errors:0}));
}catch(e){await shot('failure');console.error((await page.locator('body').innerText()).slice(-3500));throw e}finally{await browser.close()}
